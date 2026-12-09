import { useState } from "react";
import { useResult, short } from "../api/siq";
import { Page, Card, Loading, Tag, Pri } from "../components/ui";
import FindingDrawer from "../components/FindingDrawer";

export default function MonitoringPage() {
  const d = useResult();
  const [open, setOpen] = useState(null);
  if (!d) return <Loading />;
  const c = d.changes;
  return (
    <Page title="Change Monitoring" subtitle={`${d.scan.previous} → ${d.scan.id} · normalised observation hashing (reused from CloudSecure) skips unchanged assets in O(1)`}>
      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-800/50 p-5"><p className="text-sm text-slate-400">Assets compared</p><p className="mt-2 text-3xl font-bold text-white">{c.assets_compared}</p><p className="text-xs text-slate-500">{c.unchanged_assets} identical hashes skipped</p></div>
        <div className="rounded-xl border border-slate-800 bg-slate-800/50 p-5"><p className="text-sm text-slate-400">Security-relevant changes</p><p className="mt-2 text-3xl font-bold text-orange-400">{c.changes.length}</p><p className="text-xs text-slate-500">scripts, headers, endpoints, DNS, certs, ports</p></div>
        <div className="rounded-xl border border-slate-800 bg-slate-800/50 p-5"><p className="text-sm text-slate-400">New risks introduced</p><p className="mt-2 text-3xl font-bold text-red-400">{c.new_findings.length}</p><p className="text-xs text-slate-500">{c.resolved_findings.length} resolved since last scan</p></div>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card title="Change timeline">
          <ol className="relative ml-2 border-l border-slate-700">
            {c.changes.map((x, i) => (
              <li key={i} className="mb-4 ml-5">
                <span className={`absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full ${x.type === "new_asset" ? "bg-amber-400" : "bg-violet-400"}`} />
                <div className="flex items-center gap-2"><Tag tone={x.type === "new_asset" ? "amber" : "violet"}>{x.type.replace("_", " ")}</Tag><span className="font-mono text-xs text-emerald-400">{short(x.host)}</span></div>
                <p className="mt-1 text-sm text-slate-300">{x.label || x.detail}</p>
                {x.delta && <p className="mt-0.5 break-all font-mono text-[11px] text-slate-500">{JSON.stringify(x.delta)}</p>}
                {x.hash_before && <p className="mt-0.5 font-mono text-[10px] text-slate-600">sha256 {x.hash_before} → {x.hash_after}</p>}
              </li>
            ))}
          </ol>
        </Card>
        <Card title="New risks since last scan" hint="Alerts fire on new risk, not on every change">
          <div className="space-y-2">
            {c.new_findings.map((f) => (
              <button key={f.id} onClick={() => setOpen(f)} className="flex w-full items-start gap-3 rounded-lg border border-slate-700/50 bg-slate-900/50 p-3 text-left transition hover:border-emerald-500/40">
                <Pri p={f.priority} score={f.score} />
                <div className="min-w-0"><p className="text-sm text-slate-200">{f.title}</p><p className="font-mono text-xs text-emerald-400/80">{short(f.host)}</p></div>
              </button>
            ))}
          </div>
        </Card>
      </div>
      <FindingDrawer finding={open} onClose={() => setOpen(null)} />
    </Page>
  );
}
