"use client";
import { useEffect, useState } from "react";
import { Cpu, MemoryStick, HardDrive, Clock, Server, Thermometer, Activity } from "lucide-react";
import { api, fmtBytes, fmtUptime } from "@/lib/api";
import { Bar, Stat, ServiceBadge, ErrBox } from "./ui";

export default function Overview() {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState("");

  const load = () => api("/api/overview").then(setD).catch((e) => setErr(e.message));
  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);

  if (err) return <ErrBox msg={err} />;
  if (!d) return <div className="text-slate-400">Loading…</div>;
  const tempStr = Object.entries(d.temps || {}).map(([k, v]) => `${k}: ${v}°C`).join(" · ");

  return (
    <div className="space-y-4">
      <div className="card fade-up bg-gradient-to-br from-navy-850 to-navy-900">
        <div className="flex flex-wrap items-center gap-3">
          <Server className="text-electric-400" size={28} />
          <div>
            <div className="text-xl font-bold text-white">{d.hostname}</div>
            <div className="text-sm text-slate-400">{d.os} · kernel {d.kernel} · {d.arch}</div>
          </div>
          <span className="badge bg-emerald-500/15 text-emerald-400 ml-auto">● Healthy</span>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="CPU" value={`${d.cpu_percent}%`} sub={`${d.cpu_model} · ${d.cpu_cores}C/${d.cpu_threads}T`} icon={<Cpu size={18} />} />
        <Stat label="RAM" value={`${d.mem.percent}%`} sub={`${fmtBytes(d.mem.used)} / ${fmtBytes(d.mem.total)}`} icon={<MemoryStick size={18} />} />
        <Stat label="Disk /" value={`${d.disk.percent}%`} sub={`${fmtBytes(d.disk.used)} / ${fmtBytes(d.disk.total)}`} icon={<HardDrive size={18} />} />
        <Stat label="Uptime" value={fmtUptime(d.uptime_seconds)} sub={`Swap ${d.swap.percent}% used`} icon={<Clock size={18} />} />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="card">
          <div className="card-title"><Activity size={14} /> Resource usage</div>
          <div className="space-y-4 text-sm">
            <div>
              <div className="flex justify-between mb-1"><span>CPU</span><span>{d.cpu_percent}%</span></div>
              <Bar value={d.cpu_percent} />
            </div>
            <div>
              <div className="flex justify-between mb-1"><span>Memory</span><span>{d.mem.percent}%</span></div>
              <Bar value={d.mem.percent} color="bg-violet-500" />
            </div>
            <div>
              <div className="flex justify-between mb-1"><span>Disk</span><span>{d.disk.percent}%</span></div>
              <Bar value={d.disk.percent} color="bg-accent-500" />
            </div>
            <div>
              <div className="flex justify-between mb-1"><span>Swap</span><span>{d.swap.percent}%</span></div>
              <Bar value={d.swap.percent} color="bg-slate-500" />
            </div>
          </div>
          {tempStr && (
            <div className="mt-4 flex items-center gap-2 text-sm text-slate-300">
              <Thermometer size={15} className="text-accent-400" /> {tempStr}
            </div>
          )}
        </div>
        <div className="card">
          <div className="card-title"><Activity size={14} /> Services</div>
          {Object.entries(d.services).map(([k, v]: any) => (
            <ServiceBadge key={k} name={k} state={v as string} />
          ))}
        </div>
      </div>
    </div>
  );
}
