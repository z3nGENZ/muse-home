"use client";
import { useEffect, useState } from "react";
import { Github, Download, Hammer } from "lucide-react";
import { api } from "@/lib/api";
import { ErrBox } from "./ui";

export default function GitHubManager() {
  const [status, setStatus] = useState<any>(null);
  const [repos, setRepos] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [out, setOut] = useState("");
  const [err, setErr] = useState("");

  const load = () => {
    api("/api/github/status").then(setStatus).catch((e) => setErr(e.message));
    api("/api/github/repos").then((r) => setRepos(r.repos)).catch(() => {});
    api("/api/github/projects").then((r) => setProjects(r.projects)).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  const clone = async (repo: string) => {
    setOut(`Cloning ${repo}…`);
    try {
      await api("/api/github/clone", { method: "POST", body: JSON.stringify({ repo }) });
      setOut(`Cloned ${repo}`);
      load();
    } catch (e: any) { setOut(`Clone failed: ${e.message}`); }
  };
  const build = async (project: string) => {
    setOut(`Building ${project}…`);
    try {
      const r = await api("/api/github/build", { method: "POST", body: JSON.stringify({ project }) });
      setOut(r.output || (r.ok ? "Build OK" : "Build failed"));
    } catch (e: any) { setOut(`Build failed: ${e.message}`); }
  };

  if (err) return <ErrBox msg={err} />;
  return (
    <div className="space-y-4">
      <div className="card">
        <div className="card-title"><Github size={14} /> GitHub CLI</div>
        {status?.authenticated ? (
          <pre className="text-xs whitespace-pre-wrap">{status.detail}</pre>
        ) : (
          <div className="text-sm text-slate-300">
            Not authenticated yet. On the host terminal run: <code className="text-electric-400">gh auth login</code> — then refresh this page. Tokens are never shown here.
          </div>
        )}
      </div>
      {repos.length > 0 && (
        <div className="card overflow-x-auto">
          <div className="card-title">Repositories</div>
          <table className="w-full text-sm">
            <tbody>
              {repos.map((r) => (
                <tr key={r.nameWithOwner} className="border-t border-navy-800">
                  <td className="py-2">
                    <div className="text-slate-200">{r.nameWithOwner} {r.isPrivate && <span className="badge bg-navy-800 text-slate-400 ml-1">private</span>}</div>
                    <div className="text-xs text-slate-500">{r.description || ""}</div>
                  </td>
                  <td className="text-right"><button className="btn-ghost" onClick={() => clone(r.nameWithOwner)}><Download size={14} /> Clone</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {projects.length > 0 && (
        <div className="card">
          <div className="card-title">Cloned projects (~/muse-home/projects)</div>
          {projects.map((p) => (
            <div key={p.name} className="py-2 border-t border-navy-800 first:border-0">
              <div className="flex items-center justify-between">
                <span className="text-slate-200 font-medium">{p.name}</span>
                <button className="btn-ghost" onClick={() => build(p.name)}><Hammer size={14} /> Build</button>
              </div>
              <pre className="text-xs text-slate-500 whitespace-pre-wrap mt-1">{p.git_status}</pre>
            </div>
          ))}
        </div>
      )}
      {out && <pre className="card text-xs whitespace-pre-wrap max-h-80 overflow-y-auto">{out}</pre>}
    </div>
  );
}
