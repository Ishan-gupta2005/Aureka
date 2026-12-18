import { useState } from "react";
import { Link } from "react-router-dom";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar as RBar, XAxis, YAxis, Legend } from "recharts";
import {
  GlobeAltIcon, EyeSlashIcon, FireIcon, BugAntIcon, LinkIcon, CodeBracketSquareIcon, BeakerIcon, ArrowRightIcon,
} from "@heroicons/react/24/outline";
import { useResult, short } from "../api/siq";
import { Page, Card, Kpi, Pri, Loading, PRIORITY_HEX, tooltipStyle, Tag } from "../components/ui";
import FindingDrawer from "../components/FindingDrawer";

const ENV_COLORS = { Production: "#10b981", UAT: "#a78bfa", QA: "#f59e0b", Development: "#f97316", Testing: "#38bdf8", Sandbox: "#22d3ee" };

export default function DashboardPage() {
  const d = useResult();
  const [open, setOpen] = useState(null);
  if (!d) return <Loading />;
  const s = d.summary;
  const owned = d.assets.filter((a) => ["owned", "likely_owned"].includes(a.attribution.label));
  const byPri = ["P1", "P2", "P3", "P4"].map((p) => ({ name: p, value: d.findings.filter((f) => f.priority === p).length })).filter((x) => x.value);
  const envCounts = Object.entries(owned.reduce((m, a) => ((m[a.environment.environment] = (m[a.environment.environment] || 0) + 1), m), {}))
    .map(([name, value]) => ({ name, value }));
  const typeCounts = Object.entries(d.findings.reduce((m, f) => ((m[f.type] = (m[f.type] || 0) + 1), m), {}))
    .map(([name, value]) => ({ name: name.replace("Third-party / supply chain", "Supply chain"), value })).sort((a, b) => b.value - a.value);

  return (
    <Page
      title="Attack Surface Dashboard"
      subtitle={`${d.org.name} · seed ${d.org.seed_domains.join(", ")} · ${d.scan.id}`}
      actions={<>
        <Link to="/scan" className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm text-slate-300 transition hover:bg-slate-700">Engine log</Link>
        <Link to="/findings" className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-400">Open risk queue</Link>
      </>}
    >
      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Assets attributed" value={s.assets_owned} sub={`${s.assets_discovered} discovered · ${s.lookalikes} look-alike`} Icon={GlobeAltIcon} />
        <Kpi label="Shadow assets" value={d.source === "live" && !s.cmdb_loaded ? "–" : s.shadow_assets} sub={d.source === "live" && !s.cmdb_loaded ? "unknown until the bank's CMDB is loaded" : "Owned but missing from CMDB"} Icon={EyeSlashIcon} tone="amber" />
        <Kpi label="P1 risks" value={s.p1} sub={`${s.p2} more at P2 · ${s.findings} total`} Icon={FireIcon} tone="red" />
        <Kpi label="KEV CVEs applicable" value={s.cve_kev_applicable} sub={`${s.cve_suppressed} of ${s.cve_candidates} false positives suppressed`} Icon={BugAntIcon} tone="orange" />
      </div>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Non-prod exposed" value={s.non_prod_exposed} sub="UAT / QA / Dev / Sandbox on internet" Icon={BeakerIcon} tone="violet" />
        <Kpi label="APIs discovered" value={s.apis} sub={d.source === "live" && !s.cmdb_loaded ? "catalogue not loaded: shadow status unknown" : `${s.shadow_apis} not in API catalogue`} Icon={CodeBracketSquareIcon} tone="cyan" />
        <Kpi label="Third parties" value={s.third_parties} sub="Script, DNS, mail, hosting, SaaS" Icon={LinkIcon} tone="cyan" />
        <Kpi label="New since last scan" value={s.new_findings} sub={`${s.changes} changes · ${d.changes.unchanged_assets} assets unchanged`} Icon={ArrowRightIcon} tone="orange" />
      </div>

      <Card className="mb-6" title="How sure are we?" hint="Evidence quality, de-duplication and AI review: the bank's core success measures">
        <div className="grid grid-cols-2 gap-4 text-sm lg:grid-cols-5">
          <div><p className="text-2xl font-bold text-cyan-300">{s.findings_observed ?? "–"}</p><p className="text-xs text-slate-500">findings observed directly (response or DNS record)</p></div>
          <div><p className="text-2xl font-bold text-amber-300">{s.findings_inferred ?? "–"}</p><p className="text-xs text-slate-500">inferred from evidence (e.g. version in an affected range)</p></div>
          <div><p className="text-2xl font-bold text-white">{s.duplicates_removed ?? 0}</p><p className="text-xs text-slate-500">duplicate reports merged across engines</p></div>
          <div><p className="text-2xl font-bold text-violet-300">{d.ai_analyst?.tasks ?? 0}</p><p className="text-xs text-slate-500">questions reviewed by the AI analyst · {d.ai_analyst?.by_llm ? `${d.ai_analyst.by_llm} by the local LLM` : "rule engine (LLM offline)"}</p></div>
          <div><p className="text-2xl font-bold text-red-300">{d.threat_intel?.leads?.length ?? 0}</p><p className="text-xs text-slate-500">threat-intel leads · <Link to="/threat-intel" className="text-emerald-400 hover:underline">review</Link></p></div>
        </div>
      </Card>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Risk by priority" hint="Explainable 0–100 score bands">
          <ResponsiveContainer width="100%" height={210}>
            <PieChart>
              <Pie data={byPri} dataKey="value" innerRadius={50} outerRadius={80} paddingAngle={3}>
                {byPri.map((e) => <Cell key={e.name} fill={PRIORITY_HEX[e.name]} />)}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: "#94a3b8" }} />
            </PieChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Assets by environment" hint="Naive-Bayes classifier on hostname, title, headers, TLS">
          <ResponsiveContainer width="100%" height={210}>
            <PieChart>
              <Pie data={envCounts} dataKey="value" innerRadius={50} outerRadius={80} paddingAngle={3}>
                {envCounts.map((e) => <Cell key={e.name} fill={ENV_COLORS[e.name] || "#64748b"} />)}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: "#94a3b8" }} />
            </PieChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Findings by type">
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={typeCounts} layout="vertical" margin={{ left: 10, right: 10 }}>
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="name" width={120} tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#33415555" }} />
              <RBar dataKey="value" fill="#10b981" radius={[0, 4, 4, 0]} barSize={14} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3" title="Top risks" hint="Click for evidence and score breakdown" right={<Link to="/findings" className="text-xs text-emerald-400 hover:text-emerald-300">View all</Link>}>
          <div className="space-y-2">
            {d.findings.slice(0, 7).map((f) => (
              <button key={f.id} onClick={() => setOpen(f)} className="flex w-full items-start gap-3 rounded-lg border border-slate-700/50 bg-slate-900/50 p-3 text-left transition hover:border-emerald-500/40">
                <Pri p={f.priority} score={f.score} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-slate-200">{f.title}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-500"><span className="font-mono text-emerald-400/80">{short(f.host)}</span> · {f.type}</p>
                </div>
              </button>
            ))}
          </div>
        </Card>
        <Card className="xl:col-span-2" title="Attack paths" hint="Graph-derived chains" right={<Link to="/graph" className="text-xs text-emerald-400 hover:text-emerald-300">Open graph</Link>}>
          <div className="space-y-3">
            {d.attack_paths.slice(0, 5).map((p, i) => (
              <div key={i} className="rounded-lg border border-slate-700/50 bg-slate-900/50 p-3">
                <div className="mb-2 flex items-center justify-between"><Tag tone={p.score >= 80 ? "red" : "orange"}>score {p.score}</Tag>
                  {p.critical_assets_reachable?.length > 0 && <Tag tone="violet">reaches {short(p.critical_assets_reachable[0])}</Tag>}</div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {p.chain.map((n, j) => (
                    <span key={j} className="flex items-center gap-1.5">
                      <span className={`rounded px-1.5 py-0.5 ${j === 0 ? "bg-red-500/10 text-red-300" : j === p.chain.length - 1 ? "bg-amber-500/10 text-amber-300" : "bg-slate-700/70 text-slate-200"}`}>{short(n)}</span>
                      {j < p.chain.length - 1 && <ArrowRightIcon className="h-3 w-3 text-slate-500" />}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <FindingDrawer finding={open} onClose={() => setOpen(null)} />
    </Page>
  );
}
