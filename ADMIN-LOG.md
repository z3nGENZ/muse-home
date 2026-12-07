# MUSE HOME — Project Log

Project-level record for the MUSE HOME dashboard. Host administration history
lives in `admin/ADMIN-LOG.md` (not overwritten by this project).

## 2026-12-06 — Initial build & deployment
- Built FastAPI backend + Next.js frontend in ~/muse-home (frontend/, backend/, docker/, config/, scripts/, logs/, backups/, docs/).
- Deployed as systemd services on localhost (backend 8701, frontend 3701); Tailscale Serve for tailnet-only remote access.
- Details and verification results are in admin/ADMIN-LOG.md.
