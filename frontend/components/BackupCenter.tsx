"use client";
import { useEffect, useState } from "react";
import { Archive, Plus, RotateCcw } from "lucide-react";
import { api, fmtBytes } from "@/lib/api";
import { ErrBox } from "./ui";

export default function BackupCenter() {
  const [items, setItems] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = () => api("/api/backups").then((r) => setItems(r.backups)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  const create = async () => {
    setMsg("Creating backup…");
    try {
      const r = await api("/api/backups/create", { method: "POST" });
      setMsg(`Created ${r.backup}`);
      load();
    } catch (e: any) { setErr(e.message); }
  };
  const restore = async (name: string, location: string) => {
    if (location !== "backups") { setMsg("Only admin configuration backups can be staged for restore."); return; }
    if (!confirm(`Stage a restore of "${name}"? Files go to a staging folder — live config is NOT overwritten.`)) return;
    try {
      const r = await api("/api/backups/restore", { method: "POST", body: JSON.stringify({ name, confirm: true }) });
      setMsg(`Staged to ${r.staged_to}. ${r.note}`);
    } catch (e: any) { setErr(e.message); }
  };

  if (err) return <ErrBox msg={err} />;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2"><Archive className="text-electric-400" /> Backups</h2>
        <button className="btn-blue" onClick={create}><Plus size={14} /> Create config backup</button>
      </div>
      {msg && <div className="card text-sm text-slate-300">{msg}</div>}
      <div className="grid gap-3">
        {items.map((b, i) => (
          <div key={i} className="card flex flex-wrap items-center gap-2 fade-up">
            <div>
              <div className="text-slate-200 font-medium">{b.name}</div>
              <div className="text-xs text-slate-500">{b.location} · {fmtBytes(b.size)} · {new Date(b.mtime * 1000).toLocaleString()}</div>
            </div>
            <button className="btn-ghost ml-auto" onClick={() => restore(b.name, b.location)}><RotateCcw size={14} /> Restore (staged)</button>
          </div>
        ))}
        {items.length === 0 && <div className="card text-slate-400 text-sm">No backups found.</div>}
      </div>
    </div>
  );
}
