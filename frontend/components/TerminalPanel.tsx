"use client";
import { useEffect, useState } from "react";
import { TerminalSquare, Play } from "lucide-react";
import { api } from "@/lib/api";
import { ErrBox } from "./ui";

export default function TerminalPanel() {
  const [commands, setCommands] = useState<any[]>([]);
  const [sel, setSel] = useState("");
  const [out, setOut] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    api("/api/terminal/commands").then((r) => {
      setCommands(r.commands);
      if (r.commands.length) setSel(r.commands[0].id);
    }).catch((e) => setErr(e.message));
  }, []);

  const runCmd = async () => {
    setOut("Running…");
    try {
      const r = await api("/api/terminal/run", { method: "POST", body: JSON.stringify({ command_id: sel }) });
      setOut(r.output || "(no output)");
    } catch (e: any) { setErr(e.message); }
  };

  if (err) return <ErrBox msg={err} />;
  return (
    <div className="space-y-4">
      <div className="card">
        <div className="card-title"><TerminalSquare size={14} /> Restricted terminal</div>
        <p className="text-xs text-slate-400 mb-3">
          Only allowlisted, read-only administrative commands can run here. There is no free-form shell,
          no root access, and every run is logged.
        </p>
        <div className="flex flex-wrap gap-2">
          <select className="input flex-1 min-w-[220px]" value={sel} onChange={(e) => setSel(e.target.value)}>
            {commands.map((c) => (
              <option key={c.id} value={c.id}>{c.id} — {c.preview}</option>
            ))}
          </select>
          <button className="btn-blue" onClick={runCmd}><Play size={14} /> Run</button>
        </div>
      </div>
      {out && <pre className="card text-xs whitespace-pre-wrap overflow-x-auto max-h-[480px] overflow-y-auto font-mono">{out}</pre>}
    </div>
  );
}
