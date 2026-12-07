"use client";
import { useEffect, useState } from "react";
import { Network, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import { ErrBox } from "./ui";

export default function NetworkCenter() {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    api("/api/network").then(setD).catch((e) => setErr(e.message));
  }, []);
  if (err) return <ErrBox msg={err} />;
  if (!d) return <div className="text-slate-400">Loading…</div>;

  return (
    <div className="space-y-4">
      <div className="grid md:grid-cols-2 gap-4">
        <div className="card">
          <div className="card-title"><Network size={14} /> Interfaces</div>
          {d.interfaces.map((i: any) => (
            <div key={i.name} className="py-1.5 border-b border-navy-800 last:border-0">
              <div className="flex justify-between text-sm">
                <span className="text-slate-200 font-medium">{i.name}</span>
                <span className={`badge ${i.operstate === "UP" || i.operstate === "UNKNOWN" ? "bg-emerald-500/15 text-emerald-400" : "bg-slate-500/20 text-slate-400"}`}>{i.operstate}</span>
              </div>
              <div className="text-xs text-slate-400">{(i.addrs || []).join(", ") || "—"}</div>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="card-title"><ShieldCheck size={14} /> Tailscale & SSH</div>
          <div className="text-sm space-y-2">
            <div className="flex justify-between"><span>Tailscale online</span>
              <span className={`badge ${d.tailscale.online ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"}`}>{d.tailscale.online ? "online" : "offline"}</span></div>
            <div className="flex justify-between"><span>Tailnet IPs</span><span className="text-slate-300">{(d.tailscale.self || []).join(", ")}</span></div>
            <div className="flex justify-between"><span>Peers</span><span className="text-slate-300">{d.tailscale.peers}</span></div>
            <div className="flex justify-between"><span>SSH service</span>
              <span className={`badge ${d.ssh_status === "active" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"}`}>{d.ssh_status}</span></div>
            <div className="text-xs text-slate-500">SSH auth: public key only (password auth disabled)</div>
          </div>
        </div>
      </div>
      <div className="card">
        <div className="card-title"><ShieldCheck size={14} /> UFW firewall</div>
        <pre className="text-xs whitespace-pre-wrap overflow-x-auto">{d.ufw}</pre>
      </div>
      <div className="card">
        <div className="card-title">Listening ports</div>
        <pre className="text-xs whitespace-pre-wrap overflow-x-auto">{(d.ports || []).join("\n")}</pre>
      </div>
    </div>
  );
}
