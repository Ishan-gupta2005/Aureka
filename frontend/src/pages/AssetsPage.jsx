import { useMemo, useState } from "react";
import { useResult } from "../api/siq";
import { AiPanel } from "../components/Insight";
import { Page, Card, Loading, Tag, Bar, Th, Td } from "../components/ui";

const LABEL_TONE = { owned: "emerald", likely_owned: "cyan", lookalike: "red", unrelated: "slate" };
const ENV_TONE = { Production: "emerald", UAT: "violet", QA: "amber", Development: "orange", Testing: "cyan", Sandbox: "cyan" };

export default function AssetsPage() {
  const d = useResult();
  const [filter, setFilter] = useState("all");
  const [sel, setSel] = useState(null);
  const rows = useMemo(() => (d?.assets || []).filter((a) =>
    filter === "all" || (filter === "shadow" && a.attribution.shadow) || (filter === "nonprod" && a.environment.non_prod_exposed && a.attribution.label !== "lookalike") ||
    (filter === "lookalike" && a.attribution.label === "lookalike")).sort((a, b) => b.risk_max - a.risk_max), [d, filter]);
  if (!d) return <Loading />;
  const a = sel && d.assets.find((x) => x.host === sel);
  return (
    <Page title="Assets & Attribution" subtitle="Outside-in discovery fused with the CMDB and cloud inventory (inside-out)">
      <div className="mb-4 flex gap-2">
        {[["all", "All assets"], ["shadow", "Shadow (not in CMDB)"], ["nonprod", "Non-prod exposed"], ["lookalike", "Look-alikes"]].map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${filter === k ? "bg-emerald-500 text-white" : "bg-slate-800 text-slate-400 hover:text-white"}`}>{l}</button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 2xl:grid-cols-3">
        <Card className="2xl:col-span-2">
          <table className="w-full">
            <thead className="border-b border-slate-800"><tr><Th>Asset</Th><Th>Attribution</Th><Th>Environment</Th><Th>Criticality</Th><Th>Technologies</Th><Th>Risk</Th></tr></thead>
            <tbody className="divide-y divide-slate-800">
              {rows.map((x) => (
                <tr key={x.host} onClick={() => setSel(x.host)} className={`cursor-pointer transition hover:bg-slate-800/60 ${sel === x.host ? "bg-slate-800/60" : ""}`}>
                  <Td><p className="font-mono text-xs text-emerald-400">{x.host}</p><p className="mt-0.5 text-[11px] text-slate-500">{x.sources.join(" · ")}</p></Td>
                  <Td><div className="flex items-center gap-2"><Tag tone={LABEL_TONE[x.attribution.label]}>{x.attribution.label.replace("_", " ")}</Tag>{x.attribution.shadow && <Tag tone="amber">shadow</Tag>}</div>
                    <div className="mt-1.5 flex items-center gap-2"><Bar value={x.attribution.confidence} w="w-16" /><span className="text-xs text-slate-400">{Math.round(x.attribution.confidence * 100)}%</span></div></Td>
                  <Td><Tag tone={ENV_TONE[x.environment.environment]}>{x.environment.environment}</Tag><p className="mt-1 text-[11px] text-slate-500">{Math.round(x.environment.confidence * 100)}% · {x.environment.drivers.slice(0, 2).join(", ")}</p></Td>
                  <Td className="capitalize">{x.criticality}</Td>
                  <Td><div className="flex max-w-[220px] flex-wrap gap-1">{x.technologies.slice(0, 3).map((t) => <Tag key={t.product}>{t.product.split(":")[1]} {t.version || ""}</Tag>)}</div></Td>
                  <Td><span className={`font-bold ${x.risk_max >= 80 ? "text-red-400" : x.risk_max >= 60 ? "text-orange-400" : "text-slate-400"}`}>{x.risk_max || "–"}</span></Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card title={a ? a.host : "Asset detail"} hint={a ? a.title || "" : "Select an asset to see why we attributed it"}>
          {a ? (
            <div className="space-y-4 text-sm">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Attribution evidence</p>
                <ul className="space-y-1.5">{a.attribution.evidence.map((e) => <li key={e} className="flex gap-2 text-slate-300"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />{e}</li>)}</ul>
                {!a.attribution.evidence.length && <p className="text-slate-500">No infrastructure link to the organisation.</p>}
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Model features</p>
                <div className="flex flex-wrap gap-1.5">{Object.entries(a.attribution.features).map(([k, v]) => <Tag key={k} tone={v ? "emerald" : "slate"}>{k.replace("f_", "")}</Tag>)}</div>
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Network</p>
                <p className="text-slate-300">{(a.ip_info || []).map((i) => `${i.ip} · AS${i.asn} ${i.as_org}`).join(", ") || "–"}</p>
                <p className="mt-1 text-slate-400">Ports: {(a.ports || []).join(", ") || "–"} {a.dns?.CNAME && <>· CNAME <span className="font-mono text-xs">{a.dns.CNAME}</span></>}</p>
              </div>
              {a.tls && <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">TLS certificate</p>
                <p className="text-slate-300">{a.tls.issuer} · expires {a.tls.not_after}{a.tls.self_signed && " · self-signed"}</p>
                <p className="mt-1 text-xs text-slate-500">SANs: {a.tls.sans.join(", ")}</p>
              </div>}
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Technologies (evidence)</p>
                {a.technologies.map((t) => <p key={t.product} className="text-xs text-slate-400"><span className="text-slate-200">{t.product} {t.version}</span> · {Math.round(t.confidence * 100)}% · {t.evidence[0]}</p>)}
              </div>
              {a.ai?.attribution && <AiPanel ai={a.ai.attribution} title="AI analyst: is this ours?" />}
              {a.ai?.provenance && <AiPanel ai={a.ai.provenance} title="AI analyst: where did this new asset come from?" />}
              <p className="text-xs text-slate-500">Business criticality: <span className="capitalize text-slate-300">{a.criticality}</span> — {a.criticality_reason}</p>
            </div>
          ) : <p className="text-sm text-slate-500">Attribution uses 9 correlation signals (certificate org & SANs, analytics IDs, favicon hash, ASN, WHOIS, cloud inventory…) in a logistic model.</p>}
        </Card>
      </div>
    </Page>
  );
}
