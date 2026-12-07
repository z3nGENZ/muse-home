"use client";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Container, LineChart, Network, Github,
  TerminalSquare, Archive, Settings2, Home, MonitorSmartphone, ShieldCheck,
} from "lucide-react";
import Overview from "@/components/Overview";
import DockerManager from "@/components/DockerManager";
import Monitor from "@/components/Monitor";
import NetworkCenter from "@/components/NetworkCenter";
import GitHubManager from "@/components/GitHubManager";
import TerminalPanel from "@/components/TerminalPanel";
import LiveView from "@/components/LiveView";
import BackupCenter from "@/components/BackupCenter";
import AdminCenter from "@/components/AdminCenter";

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "docker", label: "Docker", icon: Container },
  { id: "monitor", label: "Monitor", icon: LineChart },
  { id: "network", label: "Network", icon: Network },
  { id: "github", label: "GitHub", icon: Github },
  { id: "terminal", label: "Terminal", icon: TerminalSquare },
  { id: "live", label: "Live View", icon: MonitorSmartphone },
  { id: "backups", label: "Backups", icon: Archive },
  { id: "admin", label: "Admin", icon: Settings2 },
] as const;

type TabId = (typeof TABS)[number]["id"];

export default function HomePage() {
  const [tab, setTab] = useState<TabId>("overview");
  const ready = true;

  return (
    <div className="flex min-h-screen">
      {/* Sidebar (desktop) / top bar (mobile) */}
      <aside className="hidden md:flex w-60 flex-col bg-navy-900 border-r border-navy-700/60 p-4 fixed h-full">
        <div className="flex items-center gap-2 px-2 py-3">
          <span className="p-2 rounded-xl bg-electric-600/20 text-electric-400"><Home size={20} /></span>
          <div>
            <div className="font-bold tracking-wide text-white">MUSE <span className="text-accent-400">HOME</span></div>
            <div className="text-[11px] text-slate-500">debian · admin console</div>
          </div>
        </div>
        <nav className="mt-4 space-y-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${
                tab === t.id ? "bg-electric-600 text-white" : "text-slate-300 hover:bg-navy-800"
              }`}
            >
              <t.icon size={17} /> {t.label}
            </button>
          ))}
        </nav>
        <div className="mt-auto px-3 py-2.5 text-xs text-slate-500 flex items-center gap-2">
          <ShieldCheck size={15} className="text-emerald-400" /> Protected by Tailscale — no login needed
        </div>
      </aside>

      <div className="flex-1 md:ml-60">
        {/* Mobile header + tab strip */}
        <header className="md:hidden sticky top-0 z-10 bg-navy-900/95 backdrop-blur border-b border-navy-700/60">
          <div className="flex items-center gap-2 px-4 py-3">
            <span className="p-1.5 rounded-lg bg-electric-600/20 text-electric-400"><Home size={18} /></span>
            <span className="font-bold text-white">MUSE <span className="text-accent-400">HOME</span></span>
            <span className="ml-auto text-emerald-400"><ShieldCheck size={18} /></span>
          </div>
          <nav className="flex gap-1 px-2 pb-2 overflow-x-auto">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs whitespace-nowrap ${
                  tab === t.id ? "bg-electric-600 text-white" : "bg-navy-800 text-slate-300"
                }`}
              >
                <t.icon size={13} /> {t.label}
              </button>
            ))}
          </nav>
        </header>

        <main className="p-4 md:p-6 max-w-6xl mx-auto w-full">
          {tab === "overview" && <Overview />}
          {tab === "docker" && <DockerManager />}
          {tab === "monitor" && <Monitor />}
          {tab === "network" && <NetworkCenter />}
          {tab === "github" && <GitHubManager />}
          {tab === "terminal" && <TerminalPanel />}
          {tab === "live" && <LiveView />}
          {tab === "backups" && <BackupCenter />}
          {tab === "admin" && <AdminCenter />}
          <footer className="mt-8 text-center text-[11px] text-slate-600">
            MUSE HOME · localhost + Tailscale only · all admin actions are logged
          </footer>
        </main>
      </div>
    </div>
  );
}
