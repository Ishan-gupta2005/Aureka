import { useEffect, useState } from "react";
import { PlayIcon, ShieldCheckIcon, CpuChipIcon, CircleStackIcon, CommandLineIcon, LockClosedIcon } from "@heroicons/react/24/outline";
import { useResult, loadResult, listSources, switchSource } from "../api/siq";
import { Page, Card, Loading, Tag } from "../components/ui";

const STAGES = [
  { t: "Passive discovery", d: "BBOT engine", Icon: CircleStackIcon, mods: ["crt / certspotter (CT logs)", "passive DNS (otx, hackertarget, rapiddns…)", "dnsresolve · dnscaa · asn", "http (one GET per host) · sslcert", "baddns (dangling CNAME)"] },
  { t: "SurfaceIQ modules", d: "our engine plugins", Icon: CpuChipIcon, mods: ["siq_fingerprint", "siq_cve_intel", "siq_env_classifier", "siq_supply_chain", "output: surfaceiq"] },
  { t: "Intelligence platform", d: "FastAPI + engines", Icon: ShieldCheckIcon, mods: ["attribution model", "API inventory", "exposure checks", "risk scoring", "graph + attack paths", "change diff"] },
];

export default function ScanPage() {
  const d = useResult();
  const [log, setLog] = useState("");
  const [shown, setShown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [target, setTarget] = useState("");
  const [guard, setGuard] = useState(null);
  const [sources, setSources] = useState(null);
  const [srcErr, setSrcErr] = useState(null);
  const refreshSources = () => listSources().then(setSources).catch(() => setSources([]));
  useEffect(() => { refreshSources(); }, []);
  async function pick(s) {
    setSrcErr(null);
    try { await switchSource(s.source, s.domain); refreshSources(); } catch (e) { setSrcErr(e.message); }
  }

  useEffect(() => { fetch("/engine-log.txt").then((r) => r.text()).then(setLog).catch(() => {}); }, []);
  const lines = log.split("\n");
  useEffect(() => {
    if (!log) return;
    setShown(0);
    const id = setInterval(() => setShown((s) => (s >= lines.length ? (clearInterval(id), s) : s + 2)), 60);
    return () => clearInterval(id);
  }, [log]);

  async function rerun() {
    setBusy(true);
    try { await fetch("/api/scan", { method: "POST" }); await loadResult(true); refreshSources(); } catch (_) {}
    setBusy(false);
  }
  async function check() {
    const r = await fetch(`/api/discover?domain=${encodeURIComponent(target)}`).catch(() => null);
    if (!r) return setGuard({ ok: false, msg: "Platform API not reachable (static demo mode)." });
    const j = await r.json().catch(() => ({}));
    setGuard({ ok: r.ok, msg: r.ok ? `${j.observations?.length || 0} hosts discovered passively` : j.detail });
  }
  if (!d) return <Loading />;
  const live = d.source === "live";
  const liveLines = live ? [
    `$ surfaceiq -t ${d.scan.target} -p surfaceiq -om surfaceiq,json -c modules.surfaceiq.api_url=http://<platform>:8090`,
    "",
    `[SUCC] Live scan ${d.scan.id} received ${d.scan.taken_at ? "(" + d.scan.taken_at + ")" : ""}`,
    `[INFO] engine events: ${d.scan.engine_technologies ?? 0} TECHNOLOGY, ${d.scan.engine_findings ?? 0} FINDING`,
    `[INFO] platform analysis: ${d.summary.assets_discovered} hosts, ${d.summary.findings} findings (${d.summary.p1} P1, ${d.summary.p2} P2)`,
    `[INFO] CVE candidates ${d.summary.cve_candidates}, suppressed ${d.summary.cve_suppressed}; third parties ${d.summary.third_parties}`,
    `[INFO] baseline: ${d.scan.previous} → ${d.changes.changes.length} changes, ${d.summary.new_findings} new risks`,
    d.summary.cmdb_loaded ? "" : "[INFO] no CMDB loaded for this domain: shadow-asset status shown as unknown",
    "",
    ...d.assets.slice(0, 40).map((a) => `[DNS_NAME]        ${a.host.padEnd(42)} ${a.environment.environment}  attribution=${a.attribution.label}`),
  ] : null;
  const shownLines = live ? liveLines : lines.slice(0, shown);
  return (
    <Page title="Engine & Scans" subtitle="SurfaceIQ engine = our fork of BBOT (Black Lantern Security) + SurfaceIQ modules, feeding the intelligence platform"
      actions={<button onClick={rerun} disabled={busy} className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-400 disabled:opacity-50"><PlayIcon className="h-4 w-4" />{busy ? "Analysing…" : "Re-run analysis"}</button>}>
      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {STAGES.map((s, i) => (
          <Card key={s.t}>
            <div className="mb-3 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10"><s.Icon className="h-5 w-5 text-emerald-400" /></div>
              <div><p className="text-sm font-semibold text-white">{i + 1}. {s.t}</p><p className="text-xs text-slate-500">{s.d}</p></div>
            </div>
            <div className="flex flex-wrap gap-1.5">{s.mods.map((m) => <Tag key={m} tone={i === 1 ? "emerald" : "slate"}>{m}</Tag>)}</div>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 xl:col-span-2">
          <div className="flex items-center gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2.5">
            <span className="h-3 w-3 rounded-full bg-red-500/80" /><span className="h-3 w-3 rounded-full bg-yellow-500/80" /><span className="h-3 w-3 rounded-full bg-emerald-500/80" />
            <span className="ml-3 flex items-center gap-1.5 text-xs text-slate-400"><CommandLineIcon className="h-4 w-4" />surfaceiq — engine</span>
          </div>
          <pre className="h-[460px] overflow-y-auto whitespace-pre-wrap p-4 font-mono text-[12px] leading-5 text-slate-300">
            {shownLines.map((l, i) => (
              <div key={i} className={l.startsWith("$") ? "text-emerald-400" : /\[(FINDING|VULN)/.test(l) ? "text-orange-300" : /\[TECHNOLOGY\]/.test(l) ? "text-cyan-300" : /\[(SUCC|INFO)\]/.test(l) ? "text-slate-400" : l.includes("SurfaceIQ") ? "text-emerald-300" : ""}>{l || " "}</div>
            ))}
          </pre>
        </div>
        <div className="space-y-4">
          <Card title="Data source" hint="Synthetic demo, or the latest live engine scan per domain">
            {sources === null ? <p className="text-xs text-slate-500">Loading…</p> : sources.length === 0 ? (
              <p className="text-xs text-slate-500">Platform API not reachable (static demo mode).</p>
            ) : (
              <div className="space-y-2">
                {sources.map((s) => (
                  <button key={s.source + (s.domain || "")} onClick={() => pick(s)} disabled={s.active}
                    className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition ${s.active ? "border-emerald-500/50 bg-emerald-500/5 text-white" : "border-slate-700 bg-slate-900/50 text-slate-300 hover:border-slate-600"}`}>
                    <span className="min-w-0"><span className="block truncate">{s.label}</span>
                      {s.scan_id && <span className="block font-mono text-[10px] text-slate-500">{s.scan_id} · {s.findings} findings</span>}</span>
                    {s.active ? <Tag tone="emerald">showing</Tag> : <Tag tone={s.source === "live" ? "amber" : "slate"}>{s.source}</Tag>}
                  </button>
                ))}
                {sources.length === 1 && <p className="text-[11px] text-slate-500">No live scans yet. Run the engine with <span className="font-mono text-slate-400">-c modules.surfaceiq.api_url=…</span> and it appears here.</p>}
                {srcErr && <p className="text-xs text-red-400">{srcErr}</p>}
              </div>
            )}
          </Card>
          <Card title="Authorised scope" hint="Live discovery is refused for anything not on the allow-list">
            <div className="flex gap-2">
              <input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="domain.tld" className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none" />
              <button onClick={check} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 hover:bg-slate-700">Discover</button>
            </div>
            {guard && <p className={`mt-3 flex items-start gap-2 text-xs ${guard.ok ? "text-emerald-400" : "text-red-400"}`}><LockClosedIcon className="h-4 w-4 shrink-0" />{guard.msg}</p>}
          </Card>
          <Card title="Scan history">
            {[d.scan.id, d.scan.previous].filter(Boolean).map((s, i) => (
              <div key={s} className="flex items-center justify-between border-b border-slate-800 py-2 text-sm last:border-0">
                <span className="font-mono text-xs text-slate-300">{s}</span>
                <Tag tone={i === 0 ? "emerald" : "slate"}>{i === 0 ? "current" : "baseline"}</Tag>
              </div>
            ))}
            <p className="mt-3 text-xs text-slate-500">Preset <span className="font-mono text-slate-300">surfaceiq</span>: passive sources + one GET per host; only "safe" modules; invasive, loud and port-scan modules excluded.</p>
          </Card>
        </div>
      </div>
    </Page>
  );
}
