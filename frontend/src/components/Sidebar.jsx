import { NavLink, useNavigate } from "react-router-dom";
import {
  Squares2X2Icon, CommandLineIcon, GlobeAltIcon, ShareIcon, ExclamationTriangleIcon, BugAntIcon,
  CodeBracketSquareIcon, LinkIcon, ArrowPathIcon, DocumentChartBarIcon, ShieldExclamationIcon,
} from "@heroicons/react/24/outline";
import { useAuth } from "../context/AuthContext";
import { useResult } from "../api/siq";

const groups = [
  { label: "Overview", items: [
    { to: "/dashboard", label: "Dashboard", Icon: Squares2X2Icon },
    { to: "/scan", label: "Engine & Scans", Icon: CommandLineIcon },
  ] },
  { label: "Attack surface", items: [
    { to: "/assets", label: "Assets & Attribution", Icon: GlobeAltIcon },
    { to: "/graph", label: "Attack Graph", Icon: ShareIcon },
    { to: "/apis", label: "API Inventory", Icon: CodeBracketSquareIcon },
  ] },
  { label: "Intelligence", items: [
    { to: "/findings", label: "Risk Queue", Icon: ExclamationTriangleIcon },
    { to: "/vulnerabilities", label: "CVE Intelligence", Icon: BugAntIcon },
    { to: "/threat-intel", label: "Threat Intelligence", Icon: ShieldExclamationIcon },
    { to: "/supply-chain", label: "Supply Chain", Icon: LinkIcon },
    { to: "/monitoring", label: "Change Monitoring", Icon: ArrowPathIcon },
    { to: "/reports", label: "Reports", Icon: DocumentChartBarIcon },
  ] },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const d = useResult();
  const live = d?.source === "live";
  const navigate = useNavigate();
  return (
    <aside className="flex h-screen w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-950">
      <div className="flex h-16 items-center gap-2 border-b border-slate-800 px-5">
        <img src="/logo.svg" alt="SurfaceIQ" className="h-8 w-8" />
        <div>
          <span className="block text-lg font-bold leading-tight text-white">SurfaceIQ</span>
          <span className="block text-[10px] uppercase tracking-wider text-slate-500">EASM · Supply-chain intel</span>
        </div>
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {groups.map((g) => (
          <div key={g.label}>
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-600">{g.label}</p>
            <div className="space-y-1">
              {g.items.map(({ to, label, Icon }) => (
                <NavLink key={to} to={to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      isActive ? "bg-emerald-500/10 text-emerald-400" : "text-slate-400 hover:bg-slate-800 hover:text-white"}`}>
                  <Icon className="h-5 w-5" />
                  {label}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <NavLink to="/scan" className={`mx-3 mb-2 block rounded-lg border px-3 py-2 text-[11px] ${live ? "border-amber-500/30 bg-amber-500/5 text-amber-300" : "border-slate-700 bg-slate-800/40 text-slate-400"}`}>
        <span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${live ? "animate-pulse bg-amber-400" : "bg-slate-500"}`} />
        {live ? `Live scan · ${d.scan.target}` : "Synthetic demo bank"}
      </NavLink>
      <div className="mx-3 mb-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-[11px] text-emerald-300">
        <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
        Passive-first · authorised scope only
      </div>
      <div className="border-t border-slate-800 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-800 text-sm font-medium text-emerald-400">
            {(user?.email || "S").charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{user?.email || "analyst"}</p>
            <button onClick={async () => { await logout(); navigate("/login"); }} className="text-xs text-slate-500 transition hover:text-red-400">
              Sign out
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
