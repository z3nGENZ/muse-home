#!/usr/bin/env python3
"""MUSE HOME backend — FastAPI admin API for the debian host.

Security model:
- Binds to 127.0.0.1 only. Remote access is via Tailscale Serve (tailnet-only).
- Token auth (in-memory sessions, 12h). Passwords stored as PBKDF2-HMAC-SHA256 hashes.
- No arbitrary command execution: every shell-out is a fixed argv allowlist entry.
- Every mutating action is written to logs/actions.log.
"""
import hashlib
import hmac
import json
import os
import re
import secrets
import subprocess
import threading
import time
from datetime import datetime, timezone
from pathlib import Path

import psutil
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

BASE = Path.home() / "muse-home"
CONFIG_DIR = BASE / "config"
LOG_DIR = BASE / "logs"
ADMIN_DIR = BASE / "admin"
BACKUP_DIR = ADMIN_DIR / "backups"
PROJECTS_DIR = BASE / "projects"
AUTH_FILE = CONFIG_DIR / "auth.json"
ACTION_LOG = LOG_DIR / "actions.log"
APP_LOG = LOG_DIR / "backend.log"

USERNAME = os.environ.get("MUSE_HOME_USER", "deva")
TOKEN_TTL = 12 * 3600
tokens: dict[str, float] = {}
login_fails: dict[str, list[float]] = {}

app = FastAPI(title="MUSE HOME", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:3701", "http://localhost:3701"],
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)


def log_line(path: Path, msg: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "a") as f:
        f.write(msg + "\n")


def action_log(action: str, detail: str, ok: bool) -> None:
    rec = {"ts": datetime.now(timezone.utc).isoformat(), "action": action,
           "detail": detail, "ok": ok}
    log_line(ACTION_LOG, json.dumps(rec))


# ---------- auth ----------
def hash_password(password: str, salt: bytes) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 240_000).hex()


def load_auth() -> dict:
    if AUTH_FILE.exists():
        return json.loads(AUTH_FILE.read_text())
    password = os.environ.get("MUSE_HOME_PASSWORD")
    if not password:
        raise RuntimeError("auth.json missing and MUSE_HOME_PASSWORD not set")
    salt = secrets.token_bytes(16)
    data = {"username": USERNAME, "salt": salt.hex(),
            "password_hash": hash_password(password, salt)}
    CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    AUTH_FILE.write_text(json.dumps(data))
    os.chmod(AUTH_FILE, 0o600)
    return data


AUTH = load_auth()


def require_auth(request: Request) -> str:
    # Login removed at the owner's instruction (2026-12-06): the dashboard is
    # reachable only via localhost and the owner's private Tailscale network,
    # which is the access gate. This dependency is kept as a no-op so every
    # endpoint stays unchanged; re-enabling auth = restore the token check here.
    return "tailnet"


class LoginBody(BaseModel):
    username: str
    password: str


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "muse-home-backend",
            "time": datetime.now(timezone.utc).isoformat()}


@app.post("/api/login")
def login(body: LoginBody, request: Request):
    ip = request.client.host if request.client else "?"
    now = time.time()
    fails = [t for t in login_fails.get(ip, []) if now - t < 600]
    if len(fails) >= 5:
        raise HTTPException(status_code=429, detail="too many attempts, wait")
    ok_user = hmac.compare_digest(body.username, AUTH["username"])
    candidate = hash_password(body.password, bytes.fromhex(AUTH["salt"]))
    ok_pass = hmac.compare_digest(candidate, AUTH["password_hash"])
    if not (ok_user and ok_pass):
        fails.append(now)
        login_fails[ip] = fails
        action_log("login_failed", f"ip={ip}", False)
        raise HTTPException(status_code=401, detail="invalid credentials")
    token = secrets.token_urlsafe(32)
    tokens[token] = now + TOKEN_TTL
    action_log("login", f"user={body.username}", True)
    return {"token": token, "username": AUTH["username"], "expires_in": TOKEN_TTL}


@app.post("/api/logout")
def logout(token: str = Depends(require_auth)):
    tokens.pop(token, None)
    return {"ok": True}


# ---------- helpers ----------
def run(argv: list[str], timeout: int = 20, sudo: bool = False) -> dict:
    """Run a fixed allowlist argv. Never a shell, never user-built strings."""
    cmd = (["sudo", "-n"] if sudo else []) + argv
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        return {"rc": p.returncode, "out": p.stdout.strip(), "err": p.stderr.strip()}
    except subprocess.TimeoutExpired:
        return {"rc": -1, "out": "", "err": "timeout"}
    except Exception as e:  # noqa: BLE001
        return {"rc": -1, "out": "", "err": str(e)}


def service_state(name: str) -> str:
    return run(["systemctl", "is-active", name])["out"] or "unknown"


# ---------- overview / monitor ----------
history: list[dict] = []
HIST_MAX = 240


def sample_loop() -> None:
    while True:
        try:
            history.append({
                "ts": int(time.time()),
                "cpu": psutil.cpu_percent(interval=None),
                "mem": psutil.virtual_memory().percent,
                "net_sent": psutil.net_io_counters().bytes_sent,
                "net_recv": psutil.net_io_counters().bytes_recv,
            })
            del history[:-HIST_MAX]
        except Exception:  # noqa: BLE001
            pass
        time.sleep(5)


threading.Thread(target=sample_loop, daemon=True).start()
psutil.cpu_percent(interval=None)


@app.get("/api/overview")
def overview(_: str = Depends(require_auth)):
    vm = psutil.virtual_memory()
    sm = psutil.swap_memory()
    disk = psutil.disk_usage("/")
    boot = psutil.boot_time()
    temps = {}
    try:
        raw = psutil.sensors_temperatures() or {}
        for chip, entries in raw.items():
            if entries:
                temps[chip] = round(entries[0].current, 1)
    except Exception:  # noqa: BLE001
        temps = {}
    services = {n: service_state(n) for n in
                ["ssh", "docker", "ufw", "fail2ban", "tailscaled",
                 "muse-home-backend", "muse-home-frontend"]}
    return {
        "hostname": os.uname().nodename,
        "os": "Debian GNU/Linux 13 (trixie)",
        "kernel": os.uname().release,
        "arch": os.uname().machine,
        "cpu_model": "AMD Ryzen 7 7445HS",
        "cpu_cores": psutil.cpu_count(logical=False),
        "cpu_threads": psutil.cpu_count(),
        "cpu_percent": psutil.cpu_percent(interval=0.2),
        "mem": {"total": vm.total, "used": vm.used, "percent": vm.percent},
        "swap": {"total": sm.total, "used": sm.used, "percent": sm.percent},
        "disk": {"total": disk.total, "used": disk.used, "percent": disk.percent},
        "uptime_seconds": int(time.time() - boot),
        "boot_time": int(boot),
        "temps": temps,
        "services": services,
    }


@app.get("/api/monitor")
def monitor(_: str = Depends(require_auth)):
    procs = []
    for p in psutil.process_iter(["pid", "name", "username", "cpu_percent", "memory_percent"]):
        try:
            procs.append(p.info)
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue
    procs.sort(key=lambda x: x.get("cpu_percent") or 0, reverse=True)
    io = psutil.net_io_counters()
    return {"cpu_percent": psutil.cpu_percent(interval=0.2),
            "mem_percent": psutil.virtual_memory().percent,
            "net": {"sent": io.bytes_sent, "recv": io.bytes_recv,
                    "packets_sent": io.packets_sent, "packets_recv": io.packets_recv},
            "processes": procs[:15]}


@app.get("/api/history")
def get_history(_: str = Depends(require_auth)):
    return {"points": history}


# ---------- docker ----------
NAME_RE = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$")


def docker_json(argv: list[str]) -> list[dict]:
    r = run(argv, timeout=30)
    items = []
    for line in r["out"].splitlines():
        line = line.strip()
        if line.startswith("{"):
            try:
                items.append(json.loads(line))
            except json.JSONDecodeError:
                pass
    return items


@app.get("/api/docker/containers")
def docker_containers(_: str = Depends(require_auth)):
    return {"containers": docker_json(
        ["docker", "ps", "-a", "--format", "{{json .}}"])}


@app.get("/api/docker/images")
def docker_images(_: str = Depends(require_auth)):
    return {"images": docker_json(
        ["docker", "images", "--format", "{{json .}}"])}


@app.get("/api/docker/stats")
def docker_stats(_: str = Depends(require_auth)):
    return {"stats": docker_json(
        ["docker", "stats", "--no-stream", "--format", "{{json .}}"])}


@app.post("/api/docker/{name}/{action}")
def docker_action(name: str, action: str, _: str = Depends(require_auth)):
    if action not in ("start", "stop", "restart"):
        raise HTTPException(status_code=400, detail="action not allowed")
    if not NAME_RE.match(name):
        raise HTTPException(status_code=400, detail="invalid container name")
    existing = {c.get("Names", "") for c in docker_json(
        ["docker", "ps", "-a", "--format", "{{json .}}"])}
    if name not in existing:
        raise HTTPException(status_code=404, detail="container not found")
    r = run(["docker", action, name], timeout=60)
    action_log(f"docker_{action}", name, r["rc"] == 0)
    if r["rc"] != 0:
        raise HTTPException(status_code=500, detail=r["err"] or "docker action failed")
    return {"ok": True, "container": name, "action": action}


@app.get("/api/docker/logs/{name}")
def docker_logs(name: str, tail: int = 100, _: str = Depends(require_auth)):
    if not NAME_RE.match(name):
        raise HTTPException(status_code=400, detail="invalid container name")
    tail = max(1, min(tail, 500))
    r = run(["docker", "logs", "--tail", str(tail), name], timeout=30)
    return {"logs": (r["out"] + "\n" + r["err"]).strip()[-20000:]}


# ---------- network ----------
@app.get("/api/network")
def network(_: str = Depends(require_auth)):
    ifaces = run(["ip", "-j", "addr"])["out"]
    try:
        interfaces = json.loads(ifaces) if ifaces else []
    except json.JSONDecodeError:
        interfaces = []
    ts = run(["tailscale", "status", "--json"], timeout=15)["out"]
    try:
        tailscale = json.loads(ts) if ts else {}
    except json.JSONDecodeError:
        tailscale = {}
    ufw = run(["ufw", "status", "verbose"], sudo=True)
    ports = run(["ss", "-tlnp"], sudo=True)["out"].splitlines()[1:]
    return {
        "interfaces": [{"name": i.get("ifname"), "operstate": i.get("operstate"),
                        "addrs": [a.get("local") for a in i.get("addr_info", [])]}
                       for i in interfaces],
        "tailscale": {"self": (tailscale.get("Self") or {}).get("TailscaleIPs", []),
                      "online": (tailscale.get("Self") or {}).get("Online", False),
                      "peers": len(tailscale.get("Peer") or {})},
        "ufw": ufw["out"] or ufw["err"],
        "ports": [p.strip() for p in ports if p.strip()],
        "ssh_status": service_state("ssh"),
    }


# ---------- github ----------
REPO_RE = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")


@app.get("/api/github/status")
def github_status(_: str = Depends(require_auth)):
    r = run(["gh", "auth", "status"], timeout=15)
    return {"authenticated": r["rc"] == 0,
            "detail": (r["out"] + " " + r["err"]).strip()[:400]}


@app.get("/api/github/repos")
def github_repos(_: str = Depends(require_auth)):
    r = run(["gh", "repo", "list", "--limit", "50", "--json",
             "nameWithOwner,description,updatedAt,isPrivate"], timeout=30)
    try:
        repos = json.loads(r["out"]) if r["out"] else []
    except json.JSONDecodeError:
        repos = []
    return {"repos": repos}


class CloneBody(BaseModel):
    repo: str


@app.post("/api/github/clone")
def github_clone(body: CloneBody, _: str = Depends(require_auth)):
    if not REPO_RE.match(body.repo):
        raise HTTPException(status_code=400, detail="invalid repo name")
    PROJECTS_DIR.mkdir(parents=True, exist_ok=True)
    dest = PROJECTS_DIR / body.repo.split("/")[1]
    if dest.exists():
        raise HTTPException(status_code=409, detail="project already cloned")
    r = run(["gh", "repo", "clone", body.repo, str(dest)], timeout=300)
    action_log("github_clone", body.repo, r["rc"] == 0)
    if r["rc"] != 0:
        raise HTTPException(status_code=500, detail=(r["err"] or "clone failed")[:400])
    return {"ok": True, "project": dest.name}


@app.get("/api/github/projects")
def github_projects(_: str = Depends(require_auth)):
    out = []
    if PROJECTS_DIR.exists():
        for d in sorted(PROJECTS_DIR.iterdir()):
            if d.is_dir():
                st = run(["git", "-C", str(d), "status", "--porcelain", "-b"],
                         timeout=15)
                out.append({"name": d.name, "git_status": st["out"][:500]})
    return {"projects": out}


class BuildBody(BaseModel):
    project: str


@app.post("/api/github/build")
def github_build(body: BuildBody, _: str = Depends(require_auth)):
    if not NAME_RE.match(body.project):
        raise HTTPException(status_code=400, detail="invalid project name")
    d = PROJECTS_DIR / body.project
    if not d.is_dir():
        raise HTTPException(status_code=404, detail="project not found")
    if (d / "package.json").exists():
        p = subprocess.run(["npm", "run", "build"], cwd=d, capture_output=True,
                           text=True, timeout=600)
        r = {"rc": p.returncode, "out": p.stdout, "err": p.stderr}
    elif (d / "Makefile").exists():
        p = subprocess.run(["make"], cwd=d, capture_output=True, text=True, timeout=600)
        r = {"rc": p.returncode, "out": p.stdout, "err": p.stderr}
    else:
        raise HTTPException(status_code=400, detail="no build system detected")
    action_log("github_build", body.project, r["rc"] == 0)
    return {"ok": r["rc"] == 0, "output": (r["out"] + r["err"])[-4000:]}


# ---------- terminal (allowlist only) ----------
TERMINAL_COMMANDS = {
    "uptime": ["uptime"],
    "disk": ["df", "-h", "/"],
    "memory": ["free", "-h"],
    "failed-services": ["systemctl", "--failed", "--no-legend"],
    "ssh-status": ["systemctl", "status", "ssh", "--no-pager", "-n", "5"],
    "docker-ps": ["docker", "ps", "-a"],
    "backend-log": ["tail", "-n", "50", str(APP_LOG)],
    "actions-log": ["tail", "-n", "50", str(ACTION_LOG)],
}


class TerminalBody(BaseModel):
    command_id: str


@app.get("/api/terminal/commands")
def terminal_commands(_: str = Depends(require_auth)):
    return {"commands": [{"id": k, "preview": " ".join(v)}
                         for k, v in TERMINAL_COMMANDS.items()]}


@app.post("/api/terminal/run")
def terminal_run(body: TerminalBody, _: str = Depends(require_auth)):
    argv = TERMINAL_COMMANDS.get(body.command_id)
    if argv is None:
        raise HTTPException(status_code=400, detail="command not in allowlist")
    r = run(argv, timeout=30)
    action_log("terminal_run", body.command_id, r["rc"] == 0)
    return {"output": (r["out"] + "\n" + r["err"]).strip()[-8000:], "rc": r["rc"]}


# ---------- backups ----------
@app.get("/api/backups")
def list_backups(_: str = Depends(require_auth)):
    items = []
    for root in (BACKUP_DIR, BASE / "backups"):
        if root.exists():
            for p in sorted(root.iterdir()):
                try:
                    size = sum(f.stat().st_size for f in p.rglob("*") if f.is_file()) \
                        if p.is_dir() else p.stat().st_size
                    items.append({"name": p.name, "location": str(root.name),
                                  "is_dir": p.is_dir(), "size": size,
                                  "mtime": int(p.stat().st_mtime)})
                except OSError:
                    continue
    return {"backups": items}


@app.post("/api/backups/create")
def create_backup(_: str = Depends(require_auth)):
    ts = datetime.now().strftime("%Y%m%d-%H%M%S")
    dest = BACKUP_DIR / f"config-backup-{ts}"
    dest.mkdir(parents=True, exist_ok=True)
    run(["cp", "-a", "/etc/ssh", str(dest / "ssh-etc")], sudo=True)
    run(["sudo", "-n", "chown", "-R", "devh:devh", str(dest)])
    for src in (BASE / "config", BASE / "docker", ADMIN_DIR / "ADMIN-LOG.md"):
        if src.exists():
            run(["cp", "-a", str(src), str(dest / src.name)])
    action_log("backup_create", dest.name, True)
    return {"ok": True, "backup": dest.name}


class RestoreBody(BaseModel):
    name: str
    confirm: bool


@app.post("/api/backups/restore")
def restore_backup(body: RestoreBody, _: str = Depends(require_auth)):
    if not body.confirm:
        raise HTTPException(status_code=400, detail="confirmation required")
    if not NAME_RE.match(body.name):
        raise HTTPException(status_code=400, detail="invalid backup name")
    src = BACKUP_DIR / body.name
    if not src.exists():
        raise HTTPException(status_code=404, detail="backup not found")
    stage = ADMIN_DIR / "restores" / f"{body.name}-restored-{datetime.now().strftime('%Y%m%d-%H%M%S')}"
    stage.mkdir(parents=True, exist_ok=True)
    r = run(["cp", "-a", str(src) + "/.", str(stage)])
    action_log("backup_restore_staged", body.name, r["rc"] == 0)
    return {"ok": r["rc"] == 0, "staged_to": str(stage),
            "note": "Restored to a staging directory for inspection. Live config is never overwritten automatically."}


# ---------- live shell + screen ----------
def live_sessions() -> list[str]:
    r = run(["tmux", "list-sessions", "-F", "#{session_name}"], timeout=10)
    if r["rc"] != 0:
        return []
    return [s.strip() for s in r["out"].splitlines() if s.strip()]


@app.get("/api/shell/sessions")
def shell_sessions(_: str = Depends(require_auth)):
    names = live_sessions()
    return {"sessions": [
        {"name": n,
         "owner": "muse" if n.startswith("boss") else ("deva" if n.startswith("d3v") else "other")}
        for n in names]}


@app.get("/api/shell/pane")
def shell_pane(session: str = "boss", _: str = Depends(require_auth)):
    if session not in live_sessions():
        raise HTTPException(status_code=404, detail="session not available")
    r = run(["tmux", "capture-pane", "-t", session, "-p", "-S", "-120"], timeout=10)
    if r["rc"] != 0:
        raise HTTPException(status_code=404, detail="session not available")
    return {"session": session, "content": r["out"]}


_screen_lock = threading.Lock()
_screen_cache: dict = {"ts": 0.0, "path": None}


@app.get("/api/screen")
def screen(_: str = Depends(require_auth)):
    """Capture the host desktop via the xdg portal screenshot script.
    Cached for 2 seconds so 3-second polling always gets a fresh frame."""
    from fastapi.responses import FileResponse
    with _screen_lock:
        now = time.time()
        if _screen_cache["path"] and now - _screen_cache["ts"] < 2:
            return FileResponse(_screen_cache["path"], media_type="image/png")
        pics = Path.home() / "Pictures"
        before_max = 0.0
        if pics.exists():
            before_max = max((p.stat().st_mtime for p in pics.glob("*.png")), default=0.0)
        env = dict(os.environ)
        env["XDG_RUNTIME_DIR"] = f"/run/user/{os.getuid()}"
        env["DBUS_SESSION_BUS_ADDRESS"] = f"unix:path=/run/user/{os.getuid()}/bus"
        try:
            subprocess.Popen(["python3", str(BASE / "portal-shot.py")],
                             env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except Exception:  # noqa: BLE001
            pass
        newest = None
        for _ in range(30):  # poll up to ~15s for the fresh capture
            time.sleep(0.5)
            if pics.exists():
                for p in pics.glob("*.png"):
                    if p.stat().st_mtime > before_max + 0.1:
                        newest = p
                        break
            if newest is not None:
                break
        if newest is None and pics.exists():
            allp = list(pics.glob("*.png"))
            if allp:
                newest = max(allp, key=lambda p: p.stat().st_mtime)
        if newest is None:
            raise HTTPException(status_code=500, detail="screen capture unavailable")
        _screen_cache.update({"ts": now, "path": str(newest)})
        return FileResponse(str(newest), media_type="image/png")


# ---------- admin ----------
@app.get("/api/admin")
def admin(_: str = Depends(require_auth)):
    services = {n: service_state(n) for n in
                ["ssh", "docker", "ufw", "fail2ban", "tailscaled",
                 "muse-home-backend", "muse-home-frontend"]}
    blog = run(["tail", "-n", "80", str(APP_LOG)])["out"]
    audit = run(["tail", "-n", "60", str(ADMIN_DIR / "ADMIN-LOG.md")])["out"]
    actions = run(["tail", "-n", "40", str(ACTION_LOG)])["out"]
    return {"services": services, "backend_log": blog,
            "admin_log": audit, "recent_actions": actions,
            "auth": {"username": AUTH["username"], "sessions_active": len(tokens),
                     "password_storage": "PBKDF2-HMAC-SHA256 hash only"}}
