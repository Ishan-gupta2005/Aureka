import { useState } from "react";
import {
  FireIcon, GlobeAltIcon, LinkIcon, ShieldExclamationIcon, ChevronDownIcon, ChevronRightIcon,
} from "@heroicons/react/24/outline";
import { useResult } from "../api/siq";
import { Page, Card, Kpi, Loading, Tag, Bar, Th, Td } from "../components/ui";

const TYPE = {
  phishing_url: ["Phishing URL", "red"],
  lookalike_domain: ["Look-alike domain", "orange"],
  ransomware_mention: ["Ransomware claim", "violet"],
  malware_url: ["Malware URL", "red"],
};
const SEV = { HIGH: "red", MEDIUM: "orange", LOW: "amber", INFO: "slate" };

export default function ThreatIntelPage() {
  const d = useResult();
  const [open, setOpen] = useState(null);
  const [type, setType] = useState("all");
  const [triage, setTriage] = useState({}); // analyst decisions, kept in the browser for the prototype
  if (!d) return <Loading />;
  const ti = d.threat_intel;
  if (!ti) {
    return (
      <Page title="Threat Intelligence" subtitle="Who is targeting the organisation right now">
        <Card title="No threat-intelligence run for this data source yet">
          <p className="text-sm text-slate-400">Run <code className="text-emerald-400">python -m surfaceiq.intel.threat &lt;domain&gt; --brand &lt;name&gt; --out data/live/&lt;domain&gt;/threat_intel.json</code>, then re-analyse the scan.</p>
        </Card>
      </Page>
    );
  }
  const leads = ti.leads.filter((l) => type === "all" || l.type === type);
  const count = (t) => ti.leads.filter((l) => l.type === t).length;
  const types = [...new Set(ti.leads.map((l) => l.type))];
  return (
    <Page title="Threat Intelligence"
      subtitle={`Who is targeting ${d.org?.name || "the organisation"} right now · lawful public sources only · every match is a lead until corroborated`}>
      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Open leads" value={ti.leads.length} sub={`${ti.summary.high} high severity`} Icon={ShieldExclamationIcon} tone="red" />
        <Kpi label="Phishing URLs using the brand" value={count("phishing_url")} sub="OpenPhish · PhishTank · Phishing.Database" Icon={LinkIcon} tone="orange" />
        <Kpi label="Registered look-alike domains" value={count("lookalike_domain")} sub="domain permutations, DNS only" Icon={GlobeAltIcon} tone="amber" />
        <Kpi label="Ransomware leak-site mentions" value={count("ransomware_mention")} sub="victim claims or third-party mentions" Icon={FireIcon} tone="violet" />
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Leads" hint="Sorted by severity, then confidence. Click a lead for its evidence."
          right={
            <div className="flex gap-1.5">
              {["all", ...types].map((t) => (
                <button key={t} onClick={() => setType(t)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${type === t ? "bg-emerald-500 text-white" : "bg-slate-800 text-slate-400 hover:text-white"}`}>
                  {t === "all" ? "All" : TYPE[t]?.[0] || t}
                </button>
              ))}
            </div>
          }>
          <div className="overflow-x-auto">
          {/* min width keeps the Lead column readable on narrow windows; the wrapper scrolls sideways instead */}
          <table className="w-full min-w-[54rem] table-fixed text-left text-sm">
            <colgroup><col className="w-[20rem]" /><col className="w-32" /><col className="w-20" /><col className="w-28" /><col className="w-28" /><col className="w-32" /></colgroup>
            <thead><tr><Th>Lead</Th><Th>Type</Th><Th>Severity</Th><Th>Confidence</Th><Th>Source</Th><Th>Status</Th></tr></thead>
            <tbody>
              {leads.map((l) => {
                const isOpen = open === l.id;
                const st = triage[l.id] || "lead";
                return [
                  <tr key={l.id} onClick={() => setOpen(isOpen ? null : l.id)} className="cursor-pointer border-t border-slate-800 hover:bg-slate-800/40">
                    <Td>
                      <div className="flex items-start gap-1.5">
                        {isOpen ? <ChevronDownIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" /> : <ChevronRightIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />}
                        <div className="min-w-0">
                          <p className="break-words text-slate-200">{l.title}</p>
                          <p className="truncate font-mono text-xs text-slate-500" title={l.indicator}>{l.indicator}</p>
                          {l.ai && <p className="mt-1 text-[11px] text-violet-300" title={(l.ai.reasons || []).join("; ")}>AI classifier: {l.ai.label} · threat {Math.round((l.ai.score || 0) * 100)}%</p>}
                        </div>
                      </div>
                    </Td>
                    <Td><Tag tone={TYPE[l.type]?.[1] || "slate"}>{TYPE[l.type]?.[0] || l.type}</Tag></Td>
                    <Td><Tag tone={SEV[l.severity] || "slate"}>{l.severity}</Tag></Td>
                    <Td><div className="flex items-center gap-2"><Bar value={l.confidence} w="w-16" color="bg-violet-500" /><span className="text-xs text-slate-400">{Math.round(l.confidence * 100)}%</span></div></Td>
                    <Td className="text-xs text-slate-400">{l.source}</Td>
                    <Td><Tag tone={st === "corroborated" ? "red" : st === "dismissed" ? "slate" : "amber"}>{st === "lead" ? "lead · unverified" : st}</Tag></Td>
                  </tr>,
                  isOpen && (
                    <tr key={l.id + "-x"} className="bg-slate-900/60">
                      <td colSpan={6} className="px-4 pb-4 pt-2">
                        <ul className="mb-3 list-disc space-y-1 break-words pl-5 text-xs text-slate-300">
                          {l.evidence.map((e, i) => <li key={i}>{e}</li>)}
                        </ul>
                        {l.ai?.reasons?.length > 0 && (
                          <div className="mb-3 rounded-lg border border-violet-500/20 bg-violet-500/5 p-2 text-xs">
                            <p className="font-semibold text-violet-300">AI look-alike classifier: {l.ai.label} (threat {Math.round((l.ai.score || 0) * 100)}%)</p>
                            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-400">{l.ai.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          {l.first_seen && <span>first seen {String(l.first_seen).slice(0, 10)}</span>}
                          <span>observed {String(l.observed_at).slice(0, 16).replace("T", " ")} UTC</span>
                          {l.source_url && <a href={l.source_url} target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">source</a>}
                          <span className="ml-auto flex gap-2">
                            <button onClick={(e) => { e.stopPropagation(); setTriage({ ...triage, [l.id]: "corroborated" }); }} className="rounded bg-red-500/15 px-2 py-1 text-red-300 hover:bg-red-500/25">Corroborated</button>
                            <button onClick={(e) => { e.stopPropagation(); setTriage({ ...triage, [l.id]: "dismissed" }); }} className="rounded bg-slate-700/60 px-2 py-1 text-slate-300 hover:bg-slate-700">Dismiss</button>
                          </span>
                        </div>
                      </td>
                    </tr>
                  ),
                ];
              })}
            </tbody>
          </table>
          </div>
          {!leads.length && <p className="py-6 text-center text-sm text-slate-500">No leads of this type.</p>}
        </Card>

        <div className="space-y-4">
          <Card title="Sources checked" hint={`Run ${String(ti.generated_at).slice(0, 16).replace("T", " ")} UTC · terms: ${(ti.sources.terms || []).join(", ")}`}>
            <ul className="space-y-2 text-xs">
              {Object.entries(ti.sources).filter(([k]) => k !== "terms").map(([k, v]) => (
                <li key={k} className="flex items-start justify-between gap-3">
                  <span className="text-slate-300">{k}</span>
                  <span className={String(v).startsWith("ok") ? "text-emerald-400" : String(v).startsWith("skipped") ? "text-slate-500" : "text-orange-400"}>{String(v)}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Rules we follow" hint="AU Bank roadmap §6 guardrails">
            <ul className="list-disc space-y-1.5 pl-4 text-xs text-slate-400">
              <li>Lawful, public sources only: no purchased breach data, no leaked credentials, no logins to criminal sites.</li>
              <li>Look-alike checks use DNS only; nothing is fetched from suspect sites.</li>
              <li>Every match is a lead until an analyst corroborates it; source, timestamp, confidence and evidence are kept.</li>
              <li>A ransomware post that mentions the bank is a supplier signal, not proof of a breach.</li>
            </ul>
          </Card>
        </div>
      </div>
    </Page>
  );
}
