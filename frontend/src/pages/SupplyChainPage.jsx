import { useState } from "react";
import { ResponsiveContainer, BarChart, Bar as RBar, XAxis, YAxis, Tooltip, Cell } from "recharts";
import { ArrowRightIcon } from "@heroicons/react/24/outline";
import { useResult, short } from "../api/siq";
import { Page, Card, Loading, Tag, Bar, tooltipStyle } from "../components/ui";

export default function SupplyChainPage() {
  const d = useResult();
  const [sel, setSel] = useState(0);
  if (!d) return <Loading />;
  const tp = d.third_parties;
  const v = tp[sel];
  return (
    <Page title="Third-Party & Supply-Chain Intelligence" subtitle="Vendors that run code on our pages, control our DNS, receive our mail or host our sub-domains">
      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Vendor risk" hint="category risk × access mechanism × dependent-asset criticality × concentration">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={tp.map((t) => ({ name: t.vendor, risk: t.risk }))} margin={{ bottom: 60 }}>
              <XAxis dataKey="name" angle={-35} textAnchor="end" interval={0} tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} domain={[0, 100]} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#33415555" }} />
              <RBar dataKey="risk" isAnimationActive={false} radius={[4, 4, 0, 0]} onClick={(_, i) => setSel(i)}>
                {tp.map((t, i) => <Cell key={i} cursor="pointer" stroke={i === sel ? "#e2e8f0" : "none"} strokeWidth={2} fill={t.risk >= 80 ? "#ef4444" : t.risk >= 60 ? "#f97316" : "#475569"} />)}
              </RBar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title={v.vendor} hint={`${v.category} · risk ${v.risk}`}>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Supply-chain attack paths</p>
          <div className="space-y-3">
            {v.paths.map((p, i) => (
              <div key={i} className="rounded-lg border border-slate-700/50 bg-slate-900/50 p-3">
                <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs">
                  {p.chain.map((n, j) => (
                    <span key={j} className="flex items-center gap-1.5">
                      <span className={`rounded px-1.5 py-0.5 ${j === 0 ? "bg-violet-500/15 text-violet-300" : j === p.chain.length - 1 ? "bg-amber-500/10 text-amber-300" : "bg-slate-700/70 text-slate-200"}`}>{short(n)}</span>
                      {j < p.chain.length - 1 && <ArrowRightIcon className="h-3 w-3 text-slate-500" />}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-slate-300">{p.impact}</p>
                <p className="mt-1 font-mono text-[11px] text-slate-500">{p.evidence}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <Card title="All dependencies">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {tp.map((t, i) => (
            <button key={t.vendor} onClick={() => setSel(i)} className={`rounded-lg border p-3 text-left transition ${i === sel ? "border-emerald-500/50 bg-emerald-500/5" : "border-slate-700/50 bg-slate-900/50 hover:border-slate-600"}`}>
              <div className="flex items-center justify-between">
                <p className="font-medium text-slate-200">{t.vendor}</p>
                <span className={`text-sm font-bold ${t.risk >= 80 ? "text-red-400" : t.risk >= 60 ? "text-orange-400" : "text-slate-400"}`}>{t.risk}</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">{t.category}</p>
              <div className="mt-2"><Bar value={t.risk / 100} w="w-full" color={t.risk >= 80 ? "bg-red-500" : t.risk >= 60 ? "bg-orange-500" : "bg-slate-500"} /></div>
              <div className="mt-2 flex flex-wrap gap-1">{t.dependent_assets.map((h) => <Tag key={h}>{short(h)}</Tag>)}</div>
            </button>
          ))}
        </div>
      </Card>
    </Page>
  );
}
