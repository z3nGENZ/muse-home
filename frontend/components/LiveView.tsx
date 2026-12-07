"use client";
import { useEffect, useRef, useState } from "react";
import { MonitorSmartphone, TerminalSquare, Camera } from "lucide-react";
import { getToken } from "@/lib/api";
import { ErrBox } from "./ui";

async function fetchBlobUrl(path: string): Promise<string> {
  const res = await fetch(path, {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

type Sess = { name: string; owner: string };

export default function LiveView() {
  const [mode, setMode] = useState<"shell" | "screen">("shell");
  const [sessions, setSessions] = useState<Sess[]>([]);
  const [session, setSession] = useState<string>("boss");
  const [pane, setPane] = useState("");
  const [imgUrl, setImgUrl] = useState("");
  const [err, setErr] = useState("");
  const [updated, setUpdated] = useState("");
  const preRef = useRef<HTMLPreElement>(null);
  const urlRef = useRef<string>("");

  // Discover live tmux sessions continuously — any shell Muse or Deva
  // opens appears here automatically.
  useEffect(() => {
    let alive = true;
    const loadSessions = async () => {
      try {
        const res = await fetch("/api/shell/sessions");
        if (!res.ok) return;
        const j = await res.json();
        if (!alive) return;
        setSessions(j.sessions || []);
        setSession((cur) =>
          (j.sessions || []).some((s: Sess) => s.name === cur)
            ? cur
            : (j.sessions?.[0]?.name ?? cur));
      } catch {}
    };
    loadSessions();
    const t = setInterval(loadSessions, 3000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    let timer: any;
    const loadShell = async () => {
      try {
        const res = await fetch(`/api/shell/pane?session=${session}`, {
          headers: { Authorization: `Bearer ${getToken()}` },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const j = await res.json();
        if (!alive) return;
        setPane(j.content || "");
        setUpdated(new Date().toLocaleTimeString());
        setErr("");
        requestAnimationFrame(() => {
          if (preRef.current) preRef.current.scrollTop = preRef.current.scrollHeight;
        });
      } catch (e: any) {
        if (alive) setErr(e.message);
      }
    };
    const loadScreen = async () => {
      try {
        const u = await fetchBlobUrl("/api/screen");
        if (!alive) {
          URL.revokeObjectURL(u);
          return;
        }
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = u;
        setImgUrl(u);
        setUpdated(new Date().toLocaleTimeString());
        setErr("");
      } catch (e: any) {
        if (alive) setErr("Screen capture failed — the desktop session may be locked or busy.");
      }
    };
    const tick = () => (mode === "shell" ? loadShell() : loadScreen());
    tick();
    timer = setInterval(tick, 3000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [mode, session]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button className={mode === "shell" ? "btn-blue" : "btn-ghost"} onClick={() => setMode("shell")}>
          <TerminalSquare size={15} /> Live Shell
        </button>
        <button className={mode === "screen" ? "btn-blue" : "btn-ghost"} onClick={() => setMode("screen")}>
          <Camera size={15} /> Desktop Screen
        </button>
        {mode === "shell" && (
          <span className="text-xs text-slate-500">Har khula shell yahan khud aa jata hai — Muse ke bhi, tumhare bhi</span>
        )}
        <span className="text-xs text-slate-500 ml-auto flex items-center gap-1">
          <MonitorSmartphone size={13} /> auto-refresh · updated {updated || "…"}
        </span>
      </div>

      {err && <ErrBox msg={err} />}

      {mode === "shell" && (
        <div className="flex flex-wrap gap-2">
          {sessions.map((s) => (
            <button
              key={s.name}
              onClick={() => setSession(s.name)}
              className={`badge !px-3 !py-1.5 ${
                session === s.name
                  ? "bg-electric-600 text-white"
                  : "bg-navy-800 text-slate-300 border border-navy-700"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${s.owner === "muse" ? "bg-accent-400" : "bg-emerald-400"}`} />
              {s.name}
              <span className="opacity-70">{s.owner === "muse" ? "· Muse" : s.owner === "deva" ? "· tumhara" : ""}</span>
            </button>
          ))}
          {sessions.length === 0 && <span className="text-xs text-slate-500">Koi shell session nahi mila</span>}
        </div>
      )}

      {mode === "shell" ? (
        <pre
          ref={preRef}
          className="card font-mono text-[11px] leading-relaxed sm:text-xs whitespace-pre-wrap break-all overflow-y-auto h-[65vh] !bg-black/60"
        >
          {pane || "Connecting to shell…"}
        </pre>
      ) : (
        <div className="card !p-2">
          {imgUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imgUrl} alt="Host desktop screen" className="w-full h-auto rounded-xl" />
          ) : (
            <div className="text-slate-400 text-sm p-6 text-center">Capturing screen…</div>
          )}
          <p className="text-[11px] text-slate-500 px-2 py-2">
            Live stills of the host desktop, refreshed every 3 seconds. This is the actual screen of the machine Muse works on.
          </p>
        </div>
      )}
    </div>
  );
}
