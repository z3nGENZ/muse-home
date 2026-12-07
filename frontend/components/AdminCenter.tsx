"use client";
import { useEffect, useState } from "react";
import { Settings2 } from "lucide-react";
import { api } from "@/lib/api";
import { ServiceBadge, ErrBox } from "./ui";

export default function AdminCenter() {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    api("/api/admin").then(setD).catch((e) => setErr(e.message));
  }, []);
  if (err) return <ErrBox msg={err} />;
  if (!d) return <div className="text-slate-400">Loading…</div>;

  return (
    <div className="space-y-4">
      <div className="grid md:grid-cols-2 gap-4">
        <div className="card">
          <div className="card-title"><Settings2 size={14} /> Service status</div>
          {Object.entries(d.services).map(([k, v]: any) => (
            <ServiceBadge key={k} name={k} state={v as string} />
          ))}
        </div>
        <div className="card">
          <div className="card-title"><Settings2 size={14} /> Authentication</div>
          <div className="text-sm space-y-2">
            <div className="flex justify-between"><span>User</span><span className="text-slate-200">{d.auth.username}</span></div>
            <div className="flex justify-between"><span>Password storage</span><span className="text-slate-300">{d.auth.password_storage}</span></div>
            <div className="flex justify-between"><span>Active sessions</span><span className="text-slate-200">{d.auth.sessions_active}</span></div>
            <div className="flex justify-between"><span>API bind</span><span className="text-slate-200">127.0.0.1 only · Tailscale Serve for remote</span></div>
          </div>
        </div>
      </div>
      <div className="card">
        <div className="card-title">Recent admin actions (audit)</div>
        <pre className="text-xs whitespace-pre-wrap overflow-x-auto max-h-64 overflow-y-auto">{d.recent_actions || "(none yet)"}</pre>
      </div>
      <div className="card">
        <div className="card-title">ADMIN-LOG.md (tail)</div>
        <pre className="text-xs whitespace-pre-wrap overflow-x-auto max-h-64 overflow-y-auto">{d.admin_log || "(empty)"}</pre>
      </div>
      <div className="card">
        <div className="card-title">Backend log (tail)</div>
        <pre className="text-xs whitespace-pre-wrap overflow-x-auto max-h-64 overflow-y-auto">{d.backend_log || "(empty — logs also in journald)"}</pre>
      </div>
    </div>
  );
}
