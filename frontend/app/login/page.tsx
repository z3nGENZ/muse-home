"use client";
import { useEffect } from "react";

// Login was removed at the owner's instruction: access is gated by the
// private Tailscale network. This page simply forwards to the dashboard.
export default function LoginPage() {
  useEffect(() => {
    window.location.href = "/";
  }, []);
  return <div className="p-8 text-slate-400">Redirecting to MUSE HOME…</div>;
}
