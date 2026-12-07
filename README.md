# MUSE HOME — Personal Server Dashboard

Premium home-server management dashboard: **FastAPI backend + Next.js 14 frontend**,
running as systemd services, reachable on the LAN/Tailscale only.

Modules: Overview, Docker Manager, Monitor, Network Center, GitHub Manager,
Terminal (allowlist), Backup Center, Admin Center, Live View (tmux + desktop stills).

Run: `docker compose -f docker/docker-compose.yml up` or the systemd units in `config/`.
