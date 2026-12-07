"use client";
import { useEffect, useState } from "react";
import { Container, Play, Square, RotateCcw, FileText, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";
import { ErrBox } from "./ui";

export default function DockerManager() {
  const [containers, setContainers] = useState<any[]>([]);
  const [images, setImages] = useState<any[]>([]);
  const [stats, setStats] = useState<Record<string, any>>({});
  const [logs, setLogs] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");

  const load = () => {
    api("/api/docker/containers").then((r) => setContainers(r.containers)).catch((e) => setErr(e.message));
    api("/api/docker/images").then((r) => setImages(r.images)).catch(() => {});
    api("/api/docker/stats").then((r) => {
      const m: Record<string, any> = {};
      r.stats.forEach((s: any) => (m[s.Name] = s));
      setStats(m);
    }).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  const act = async (name: string, action: string) => {
    setBusy(name + action);
    try {
      await api(`/api/docker/${encodeURIComponent(name)}/${action}`, { method: "POST" });
      load();
    } catch (e: any) { setErr(e.message); }
    setBusy("");
  };
  const showLogs = async (name: string) => {
    try {
      const r = await api(`/api/docker/logs/${encodeURIComponent(name)}?tail=120`);
      setLogs(`── ${name} ──\n${r.logs || "(no logs)"}`);
    } catch (e: any) { setErr(e.message); }
  };

  if (err) return <ErrBox msg={err} />;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2"><Container className="text-electric-400" /> Containers</h2>
        <button className="btn-ghost" onClick={load}><RefreshCw size={14} /> Refresh</button>
      </div>
      {containers.length === 0 && <div className="card text-slate-400 text-sm">No containers yet. Run one with docker, it will appear here.</div>}
      <div className="grid gap-3">
        {containers.map((c) => {
          const running = (c.State || "").toLowerCase() === "running";
          const st = stats[c.Names];
          return (
            <div key={c.ID} className="card fade-up">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${running ? "bg-emerald-400" : "bg-slate-500"}`} />
                <span className="font-semibold text-white">{c.Names}</span>
                <span className="text-xs text-slate-400">{c.Image}</span>
                <span className="badge bg-navy-800 text-slate-300 ml-auto">{c.Status}</span>
              </div>
              {st && running && (
                <div className="mt-2 text-xs text-slate-400">CPU {st.CPUPerc} · MEM {st.MemUsage} ({st.MemPerc}) · NET {st.NetIO}</div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {!running && <button className="btn-blue" disabled={!!busy} onClick={() => act(c.Names, "start")}><Play size={14} /> Start</button>}
                {running && <button className="btn-ghost" disabled={!!busy} onClick={() => act(c.Names, "stop")}><Square size={14} /> Stop</button>}
                <button className="btn-ghost" disabled={!!busy} onClick={() => act(c.Names, "restart")}><RotateCcw size={14} /> Restart</button>
                <button className="btn-ghost" onClick={() => showLogs(c.Names)}><FileText size={14} /> Logs</button>
              </div>
            </div>
          );
        })}
      </div>
      {logs && <pre className="card text-xs overflow-x-auto whitespace-pre-wrap max-h-96 overflow-y-auto">{logs}</pre>}
      <h2 className="text-lg font-semibold pt-2">Images</h2>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-slate-400 text-xs uppercase">
            <th className="py-1">Repository</th><th>Tag</th><th>Size</th><th>Created</th></tr></thead>
          <tbody>
            {images.map((i, k) => (
              <tr key={k} className="border-t border-navy-800">
                <td className="py-1.5 text-slate-200">{i.Repository}</td><td>{i.Tag}</td><td>{i.Size}</td><td className="text-slate-400">{i.CreatedSince}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
