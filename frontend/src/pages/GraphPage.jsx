import { useMemo, useState } from "react";
import { ArrowRightIcon } from "@heroicons/react/24/outline";
import GraphCanvas from "../components/GraphCanvas";
import { useResult, short } from "../api/siq";
import { Page, Card, Loading, Tag } from "../components/ui";

const TYPE = (n) => {
  if (n.kind === "asset") return n.lookalike ? "Look-alike" : n.shadow ? "Shadow asset" : "Asset";
  if (n.kind === "cve") return n.kev ? "KEV CVE" : "CVE";
  return { internet: "Internet", org: "Organisation", ip: "IP / ASN", tech: "Technology", vendor: "Third party" }[n.kind] || n.kind;
};

export default function GraphPage() {
  const d = useResult();
  const [layers, setLayers] = useState({ ip: false, tech: true, vendor: true });
  const [sel, setSel] = useState(null);
  const [node, setNode] = useState(null);

  const graph = useMemo(() => {
    if (!d) return null;
    const keep = (n) => !(n.kind === "ip" && !layers.ip) && !(n.kind === "tech" && !layers.tech) && !(n.kind === "vendor" && !layers.vendor);
    const nodes = d.graph.nodes.filter(keep).map((n) => ({ ...n, type: TYPE(n), label: n.label }));
    const ids = new Set(nodes.map((n) => n.id));
    const edges = d.graph.edges.filter((e) => ids.has(e.from) && ids.has(e.to)).map((e) => ({ source: e.from, target: e.to, relationship: e.rel }));
    return { nodes, edges };
  }, [d, layers]);

  const pathGraph = useMemo(() => {
    if (!d || sel == null || !d.attack_paths[sel]) return null;
    const p = d.attack_paths[sel];
    const host = d.findings.find((f) => f.id === p.finding)?.host;
    const E = d.graph.edges;
    const pn = new Set(["internet", host]);
    const pe = [{ source: "internet", target: host }];
    const cve = p.finding.split("|cve|")[1];
    if (cve) {
      for (const e of E.filter((e) => e.from === host && e.rel === "RUNS")) {
        if (E.some((x) => x.from === e.to && x.to === `cve:${cve}`)) {
          pn.add(e.to); pn.add(`cve:${cve}`);
          pe.push({ source: host, target: e.to }, { source: e.to, target: `cve:${cve}` });
        }
      }
    }
    for (const c of p.critical_assets_reachable || []) { pn.add(c); pe.push({ source: host, target: c }); }
    const vendor = E.find((e) => e.to === host && e.rel === "SUPPLIES" && p.chain[0] && e.from === `vendor:${p.chain[0]}`);
    if (vendor) { pn.add(vendor.from); pe.push({ source: vendor.from, target: host }); }
    return { violated: true, nodes: [...pn].map((id) => ({ id })), edges: pe };
  }, [d, sel]);

  if (!d) return <Loading />;
  return (
    <Page title="Attack-Surface Graph" subtitle="Organisation → assets → IP/ASN → technology → CVE, with third-party suppliers and shared certificates (blast radius)">
      <div className="grid grid-cols-1 gap-4 2xl:grid-cols-4">
        <Card className="2xl:col-span-3" right={
          <div className="flex gap-2">{[["tech", "Technologies"], ["vendor", "Third parties"], ["ip", "IP / ASN"]].map(([k, l]) => (
            <button key={k} onClick={() => setLayers({ ...layers, [k]: !layers[k] })} className={`rounded-lg px-3 py-1.5 text-xs font-medium ${layers[k] ? "bg-emerald-500/15 text-emerald-400" : "bg-slate-800 text-slate-500"}`}>{l}</button>))}</div>}
          title="Knowledge graph" hint="Drag to pan, scroll to zoom, click a node">
          <GraphCanvas graphData={graph} attackPathGraph={pathGraph} selectedAttack={sel == null ? null : d.attack_paths[sel]?.title} onNodeClick={setNode} width={1100} height={640} />
          {node && <div className="mt-3 rounded-lg border border-slate-700 bg-slate-900 p-3 text-sm text-slate-300"><Tag tone="emerald">{node.type}</Tag> <span className="ml-2 font-mono">{node.id}</span>
            {node.risk != null && <span className="ml-3 text-slate-400">risk {node.risk} · env {node.env} · criticality {node.criticality}</span>}</div>}
        </Card>
        <Card title="Attack paths" hint="Select to highlight on the graph">
          <div className="space-y-2">
            {d.attack_paths.map((p, i) => (
              <button key={i} onClick={() => setSel(sel === i ? null : i)} className={`w-full rounded-lg border p-3 text-left transition ${sel === i ? "border-red-500/50 bg-red-500/5" : "border-slate-700/50 bg-slate-900/50 hover:border-slate-600"}`}>
                <div className="mb-1.5 flex items-center justify-between"><Tag tone={p.score >= 80 ? "red" : "orange"}>score {p.score}</Tag>
                  {p.blast_radius?.length > 0 && <span className="text-[11px] text-slate-500">blast radius {p.blast_radius.length}</span>}</div>
                <div className="flex flex-wrap items-center gap-1 text-[11px]">
                  {p.chain.map((n, j) => <span key={j} className="flex items-center gap-1"><span className="rounded bg-slate-700/70 px-1.5 py-0.5 text-slate-200">{short(n)}</span>{j < p.chain.length - 1 && <ArrowRightIcon className="h-3 w-3 text-slate-500" />}</span>)}
                </div>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </Page>
  );
}
