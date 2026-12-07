"use client";
import { useEffect, useState } from "react";
import { LineChart } from "lucide-react";
import { api, fmtBytes } from "@/lib/api";
import { Sparkline, ErrBox } from "./ui";

export default function Monitor() {
  const [hist, setHist] = useState<any[]>([]);
  const [mon, setMon] = useState<any>(null);
  const [err, setErr] = useState("");

  const load = () => {
    api("/api/history").then((r) => setHist(r.points)).catch((e) => setErr(e.message));
    api("/api/monitor").then(setMon).catch(() => {});
  };
  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);

  if (err) return <ErrBox msg={err} />;
  const cpu = hist.map((p) => p.cpu);
  const mem = hist.map((p) => p.mem);
  let netRate = "—";
  if (hist.length > 1) {
    const a = hist[hist.length - 2], b = hist[hist.length - 1];
    const dt = Math.max(1, b.ts - a.ts);
    netRate = `↓ ${fmtBytes((b.net_recv - a.net_recv) / dt)}/s · ↑ ${fmtBytes((b.net_sent - a.net_sent) / dt)}/s`;
  }

  return (
    <div className="space-y-4">
      <div className="grid md:grid-cols-2 gap-4">
        <div className="card">
          <div className="card-title"><LineChart size={14} /> CPU history (%)</div>
          <Sparkline data={cpu} stroke="#38bdf8" />
        </div>
        <div className="card">
          <div className="card-title"><LineChart size={14} /> Memory history (%)</div>
          <Sparkline data={mem} stroke="#a78bfa" />
        </div>
      </div>
      <div className="card">
        <div className="card-title">Network traffic</div>
        <div className="text-lg text-white">{netRate}</div>
        {mon && <div className="text-xs text-slate-400 mt-1">Total ↓ {fmtBytes(mon.net.recv)} · ↑ {fmtBytes(mon.net.sent)}</div>}
      </div>
      <div className="card overflow-x-auto">
        <div className="card-title">Top processes</div>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-slate-400 text-xs uppercase">
            <th className="py-1">PID</th><th>Name</th><th>User</th><th>CPU %</th><th>MEM %</th></tr></thead>
          <tbody>
            {(mon?.processes || []).map((p: any) => (
              <tr key={p.pid} className="border-t border-navy-800">
                <td className="py-1.5">{p.pid}</td><td className="text-slate-200">{p.name}</td>
                <td>{p.username}</td><td>{(p.cpu_percent ?? 0).toFixed(1)}</td><td>{(p.memory_percent ?? 0).toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
