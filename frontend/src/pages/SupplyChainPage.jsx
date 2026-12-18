import { useState } from "react";
import { ResponsiveContainer, BarChart, Bar as RBar, XAxis, YAxis, Tooltip, Cell } from "recharts";
import { ArrowRightIcon } from "@heroicons/react/24/outline";
import { useResult, short } from "../api/siq";
import { Page, Card, Loading, Tag, Bar, Th, Td, tooltipStyle } from "../components/ui";

function VendorIntel({ intel }) {
  if (!intel) return null;
  return (
    <div className="mt-4 rounded-lg border border-slate-700/50 bg-slate-900/50 p-3">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Vendor security record · CISA KEV {intel.catalog_date && `(${intel.catalog_date})`}</p>
      {intel.kev_total ? (
        <>
          <p className="text-sm text-slate-200"><span className="font-bold text-orange-400">{intel.kev_total}</span> actively exploited vulnerabilities in the products we rely on
            · <span className="text-orange-300">{intel.kev_last_12m}</span> in the last 12 months · <span className="text-red-300">{intel.kev_ransomware}</span> used by ransomware</p>
          <p className="mt-1 text-[11px] text-slate-500">Products: {intel.products.join(", ")}</p>
          <ul className="mt-1 space-y-0.5 text-[11px] text-slate-400">{intel.recent.map((e) => <li key={e.cve}>{e.date_added} · <span className="text-slate-300">{e.cve}</span> · {e.name}</li>)}</ul>
        </>
      ) : <p className="text-xs text-slate-400">No CISA KEV entries for this vendor's products. Absence of evidence: keep monitoring advisories.</p>}
    </div>
  );
}

function Dependencies({ deps }) {
  if (!deps?.length) return null;
  return (
    <Card className="mb-4" title="Software dependencies on our pages" hint="Front-end libraries found on bank pages · OSV.dev advisories (incl. malicious packages) · npm registry for latest release and licence">
      <table className="w-full">
        <thead className="border-b border-slate-800"><tr><Th>Library</Th><Th>Used on</Th><Th>Known vulnerabilities</Th><Th>Latest</Th><Th>Licence</Th></tr></thead>
        <tbody className="divide-y divide-slate-800">
          {deps.map((x) => (
            <tr key={x.name + x.version}>
              <Td><p className="font-medium text-slate-200">{x.name} <span className="font-mono text-xs text-slate-400">{x.version}</span></p>
                {x.malicious && <Tag tone="red">MALICIOUS PACKAGE</Tag>}</Td>
              <Td><div className="flex flex-wrap gap-1">{x.hosts.map((h) => <Tag key={h}>{short(h)}</Tag>)}</div></Td>
              <Td>{!x.checked ? <span className="text-xs text-slate-500">not checked yet</span> : x.vulns.length ? (
                <div><span className="font-semibold text-orange-400">{x.vulns.length}</span>
                  <ul className="mt-1 space-y-0.5 text-[11px] text-slate-400">{x.vulns.slice(0, 4).map((v) => <li key={v.id}>{v.aliases[0] || v.id} · {v.summary}</li>)}</ul></div>
              ) : <span className="text-xs text-emerald-400">none known</span>}</Td>
              <Td>{x.latest ? <span className={x.outdated ? "text-orange-300" : "text-slate-300"}>{x.latest}{x.outdated && <span className="block text-[11px] text-slate-500">{x.major_versions_behind} major version(s) behind</span>}</span> : "–"}</Td>
              <Td><span className="text-xs text-slate-300">{x.license}</span>{x.license_risk && <span className="block text-[11px] text-amber-300">{x.license_risk}</span>}</Td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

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
          <VendorIntel intel={v.intel} />
        </Card>
      </div>
      <Dependencies deps={d.dependencies} />
      <Card title="All third parties">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {tp.map((t, i) => (
            <button key={t.vendor} onClick={() => setSel(i)} className={`rounded-lg border p-3 text-left transition ${i === sel ? "border-emerald-500/50 bg-emerald-500/5" : "border-slate-700/50 bg-slate-900/50 hover:border-slate-600"}`}>
              <div className="flex items-center justify-between">
                <p className="font-medium text-slate-200">{t.vendor}</p>
                <span className={`text-sm font-bold ${t.risk >= 80 ? "text-red-400" : t.risk >= 60 ? "text-orange-400" : "text-slate-400"}`}>{t.risk}</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">{t.category}{t.intel?.kev_last_12m ? <span className="ml-1 text-orange-300">· {t.intel.kev_last_12m} KEV in 12 months</span> : null}</p>
              <div className="mt-2"><Bar value={t.risk / 100} w="w-full" color={t.risk >= 80 ? "bg-red-500" : t.risk >= 60 ? "bg-orange-500" : "bg-slate-500"} /></div>
              <div className="mt-2 flex flex-wrap gap-1">{t.dependent_assets.map((h) => <Tag key={h}>{short(h)}</Tag>)}</div>
            </button>
          ))}
        </div>
      </Card>
    </Page>
  );
}
