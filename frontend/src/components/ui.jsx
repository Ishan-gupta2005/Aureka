// Shared SurfaceIQ UI primitives in the CloudSecure design language (slate + emerald, rounded-xl cards).
export const PRIORITY = {
  P1: "bg-red-500/15 text-red-400 ring-red-500/30",
  P2: "bg-orange-500/15 text-orange-400 ring-orange-500/30",
  P3: "bg-yellow-500/15 text-yellow-400 ring-yellow-500/30",
  P4: "bg-slate-500/15 text-slate-300 ring-slate-500/30",
};
export const PRIORITY_HEX = { P1: "#ef4444", P2: "#f97316", P3: "#eab308", P4: "#94a3b8" };

export function Page({ title, subtitle, actions, children }) {
  return (
    <div className="min-h-screen bg-slate-900 p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">{title}</h1>
          {subtitle && <p className="text-sm text-slate-400">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-3">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function Card({ title, hint, right, children, className = "" }) {
  return (
    <div className={`rounded-xl border border-slate-800 bg-slate-800/50 p-5 ${className}`}>
      {(title || right) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            {title && <h3 className="text-sm font-medium text-slate-300">{title}</h3>}
            {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
          </div>
          {right}
        </div>
      )}
      {children}
    </div>
  );
}

export function Kpi({ label, value, sub, Icon, tone = "emerald" }) {
  const tones = {
    emerald: ["bg-emerald-500/10", "text-emerald-400", "text-white"],
    red: ["bg-red-500/10", "text-red-400", "text-red-400"],
    orange: ["bg-orange-500/10", "text-orange-400", "text-orange-400"],
    cyan: ["bg-cyan-500/10", "text-cyan-400", "text-white"],
    violet: ["bg-violet-500/10", "text-violet-400", "text-violet-300"],
    amber: ["bg-amber-500/10", "text-amber-400", "text-amber-300"],
  }[tone];
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-800/50 p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{label}</p>
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${tones[0]}`}>
          {Icon && <Icon className={`h-5 w-5 ${tones[1]}`} />}
        </div>
      </div>
      <p className={`mt-3 text-3xl font-bold ${tones[2]}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

export function Pri({ p, score }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ${PRIORITY[p] || PRIORITY.P4}`}>
      {p}
      {score != null && <span className="font-bold">{score}</span>}
    </span>
  );
}

export function Tag({ children, tone = "slate" }) {
  const t = {
    slate: "bg-slate-700/60 text-slate-300",
    emerald: "bg-emerald-500/10 text-emerald-400",
    red: "bg-red-500/10 text-red-400",
    orange: "bg-orange-500/10 text-orange-400",
    amber: "bg-amber-500/10 text-amber-300",
    violet: "bg-violet-500/10 text-violet-300",
    cyan: "bg-cyan-500/10 text-cyan-300",
  }[tone];
  return <span className={`inline-block rounded px-2 py-0.5 text-[11px] font-medium ${t}`}>{children}</span>;
}

export function Bar({ value, color = "bg-emerald-500", w = "w-24" }) {
  return (
    <div className={`h-1.5 ${w} overflow-hidden rounded-full bg-slate-700`}>
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.round(Math.min(1, value) * 100)}%` }} />
    </div>
  );
}

export function Loading() {
  return (
    <div className="flex h-screen items-center justify-center bg-slate-900">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
    </div>
  );
}

export function Th({ children, className = "" }) {
  return <th className={`px-3 py-2.5 text-left text-xs font-medium uppercase tracking-wide text-slate-500 ${className}`}>{children}</th>;
}
export function Td({ children, className = "" }) {
  return <td className={`px-3 py-3 align-top text-sm text-slate-300 ${className}`}>{children}</td>;
}

export const tooltipStyle = {
  backgroundColor: "#1e293b",
  border: "1px solid #334155",
  borderRadius: "8px",
  color: "#e2e8f0",
  fontSize: "12px",
};
