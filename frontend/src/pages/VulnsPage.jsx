import { useState } from "react";
import { FunnelIcon, BugAntIcon, ShieldCheckIcon, FireIcon } from "@heroicons/react/24/outline";
import { useResult, short } from "../api/siq";
import { Page, Card, Loading, Tag, Bar, Kpi, Th, Td } from "../components/ui";
import { AiBadge } from "../components/Insight";

export default function VulnsPage() {
  const d = useResult();
  const [showSup, setShowSup] = useState(true);
  if (!d) return <Loading />;
  const aiBy = Object.fromEntries(d.findings.filter((f) => f.ai).map((f) => [`${f.host}|${f.title.split(" — ")[0]}`, f.ai]));
  const rows = d.assets.flatMap((a) => a.cves.map((v) => ({ ...v, host: a.host, ai: aiBy[`${a.host}|${v.cve}`] }))).sort((a, b) => b.applicability - a.applicability);
  const s = d.summary;
  return (
    <Page title="CVE Intelligence" subtitle="Versions fingerprinted with evidence → CVE candidates → applicability model → only what is really exploitable here">
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="CVE candidates" value={s.cve_candidates} sub="What a version-matching scanner reports" Icon={BugAntIcon} tone="cyan" />
        <Kpi label="Suppressed as false positive" value={s.cve_suppressed} sub="Preconditions unmet / distro backport / no evidence" Icon={FunnelIcon} />
        <Kpi label="Known exploited (KEV) & applicable" value={s.cve_kev_applicable} sub="CISA KEV + verdict applies/likely" Icon={FireIcon} tone="red" />
        <Kpi label="Threat intel feeds" value="3" sub="NVD CVSS · FIRST EPSS · CISA KEV (live)" Icon={ShieldCheckIcon} tone="violet" />
      </div>
      <Card title="Applicability engine" hint="P(applies) = P(version) × P(detection) × Π P(precondition) × backport factor — every judgement carries its reasons"
        right={<label className="flex items-center gap-2 text-xs text-slate-400"><input type="checkbox" checked={showSup} onChange={(e) => setShowSup(e.target.checked)} className="accent-emerald-500" />show suppressed</label>}>
        <table className="w-full">
          <thead className="border-b border-slate-800"><tr><Th>Asset</Th><Th>CVE</Th><Th>CVSS</Th><Th>EPSS</Th><Th>KEV</Th><Th>Verdict</Th><Th>AI analyst</Th><Th>Reasoning</Th></tr></thead>
          <tbody className="divide-y divide-slate-800">
            {rows.filter((v) => showSup || !v.suppressed).map((v, i) => (
              <tr key={i} className={v.suppressed ? "opacity-50" : ""}>
                <Td className="font-mono text-xs text-emerald-400">{short(v.host)}</Td>
                <Td><p className={`font-medium text-slate-200 ${v.suppressed ? "line-through" : ""}`}>{v.cve}</p><p className="text-xs text-slate-500">{v.title}</p></Td>
                <Td><span className={v.cvss >= 9 ? "font-semibold text-red-400" : v.cvss >= 7 ? "text-orange-400" : "text-yellow-400"}>{v.cvss ?? "–"}</span></Td>
                <Td>{v.epss != null ? `${(v.epss * 100).toFixed(1)}%` : "–"}</Td>
                <Td>{v.kev ? <Tag tone="red">KEV</Tag> : <span className="text-slate-600">–</span>}</Td>
                <Td><p className={`text-xs font-semibold uppercase ${v.verdict === "applies" ? "text-red-400" : v.verdict === "likely" ? "text-orange-400" : v.verdict === "possible" ? "text-yellow-400" : "text-slate-500"}`}>{v.verdict} {Math.round(v.applicability * 100)}%</p>
                  <div className="mt-1"><Bar value={v.applicability} w="w-20" color={v.suppressed ? "bg-slate-500" : v.applicability >= 0.7 ? "bg-red-500" : "bg-orange-500"} /></div></Td>
                <Td>{v.ai ? <div title={v.ai.summary}><AiBadge ai={v.ai} /><p className="mt-1 max-w-[14rem] text-[11px] text-slate-500">{v.ai.summary}</p></div> : <span className="text-xs text-slate-600">–</span>}</Td>
                <Td><ul className="space-y-0.5 text-xs text-slate-400">{v.reasoning.map((r, j) => <li key={j}>• {r}</li>)}</ul></Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </Page>
  );
}
