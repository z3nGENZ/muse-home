import { ReactNode } from "react";

export function Bar({ value, color = "bg-electric-500" }: { value: number; color?: string }) {
  return (
    <div className="h-2 rounded-full bg-navy-800 overflow-hidden">
      <div
        className={`h-full rounded-full ${color} transition-all duration-500`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export function Stat({ label, value, sub, icon }: { label: string; value: string; sub?: string; icon?: ReactNode }) {
  return (
    <div className="card fade-up">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">{label}</span>
        <span className="text-electric-400">{icon}</span>
      </div>
      <div className="mt-2 text-2xl font-bold text-white truncate">{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-400">{sub}</div>}
    </div>
  );
}

export function Sparkline({ data, stroke = "#38bdf8", height = 56 }: { data: number[]; stroke?: string; height?: number }) {
  if (data.length < 2) return <div className="text-xs text-slate-500">Collecting data…</div>;
  const w = 260;
  const max = 100;
  const pts = data
    .map((v, i) => `${(i / (data.length - 1)) * w},${height - (Math.min(max, v) / max) * (height - 6) - 3}`)
    .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="w-full" style={{ height }}>
      <polyline points={pts} fill="none" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export function ServiceBadge({ name, state }: { name: string; state: string }) {
  const active = state === "active";
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-navy-800 last:border-0">
      <span className="text-sm text-slate-300">{name}</span>
      <span className={`badge ${active ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${active ? "bg-emerald-400" : "bg-red-400"}`} />
        {state}
      </span>
    </div>
  );
}

export function ErrBox({ msg }: { msg: string }) {
  return <div className="card border-red-500/40 text-red-300 text-sm">⚠ {msg}</div>;
}
