import { useMemo, useState } from "react";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { useResult, useWorkflow, short } from "../api/siq";
import { Page, Card, Pri, Loading, Tag, Bar, Th, Td } from "../components/ui";
import { ValidationTag, AiBadge } from "../components/Insight";
import FindingDrawer from "../components/FindingDrawer";

export default function FindingsPage() {
  const d = useResult();
  const [q, setQ] = useState("");
  const [pri, setPri] = useState("ALL");
  const [type, setType] = useState("ALL");
  const [open, setOpen] = useState(null);
  const [status, setStatus] = useState("ALL");
  const wf = useWorkflow();
  const st = (f) => wf.items[f.id]?.status || "open";
  const rows = useMemo(() => (d?.findings || []).filter((f) =>
    (pri === "ALL" || f.priority === pri) && (type === "ALL" || f.type === type) && (status === "ALL" || st(f) === status) &&
    (!q || (f.title + f.host).toLowerCase().includes(q.toLowerCase()))), [d, q, pri, type, status, wf]);
  if (!d) return <Loading />;
  const types = [...new Set(d.findings.map((f) => f.type))];
  const newIds = new Set(d.changes.new_findings.map((f) => f.id));
  return (
    <Page title="Risk Queue" subtitle="Every finding ranked by exploitability × exposure × business criticality, with evidence and confidence">
      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative">
            <MagnifyingGlassIcon className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search host or finding…"
              className="w-72 rounded-lg border border-slate-700 bg-slate-900 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none" />
          </div>
          {["ALL", "P1", "P2", "P3", "P4"].map((p) => (
            <button key={p} onClick={() => setPri(p)} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${pri === p ? "bg-emerald-500 text-white" : "bg-slate-800 text-slate-400 hover:text-white"}`}>{p}</button>
          ))}
          <select value={type} onChange={(e) => setType(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white">
            <option value="ALL">All types</option>
            {types.map((t) => <option key={t}>{t}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white">
            <option value="ALL">Any status</option>
            {["open", "acknowledged", "in_progress", "resolved", "false_positive", "accepted_risk"].map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
          </select>
          <span className="ml-auto text-xs text-slate-500">{rows.length} findings{d.summary.duplicates_removed ? ` · ${d.summary.duplicates_removed} duplicates merged` : ""}</span>
        </div>
        <table className="w-full">
          <thead className="border-b border-slate-800"><tr><Th>Priority</Th><Th>Asset</Th><Th>Finding</Th><Th>Type</Th><Th>Validation</Th><Th>Confidence</Th><Th>Status</Th></tr></thead>
          <tbody className="divide-y divide-slate-800">
            {rows.map((f) => (
              <tr key={f.id} onClick={() => setOpen(f)} className="cursor-pointer transition hover:bg-slate-800/60">
                <Td><Pri p={f.priority} score={f.score} /></Td>
                <Td className="font-mono text-xs text-emerald-400">{short(f.host)}</Td>
                <Td><span className="text-slate-200">{f.title}</span>{newIds.has(f.id) && <span className="ml-2"><Tag tone="amber">NEW</Tag></span>}{f.ai && <span className="ml-2"><AiBadge ai={f.ai} /></span>}
                  <p className="mt-0.5 max-w-xl truncate text-xs text-slate-500">{f.evidence[0]}</p></Td>
                <Td><Tag>{f.type}</Tag></Td>
                <Td><ValidationTag state={f.validation_state} /></Td>
                <Td><div className="flex items-center gap-2"><Bar value={f.confidence} w="w-16" /><span className="text-xs text-slate-400">{Math.round(f.confidence * 100)}%</span></div></Td>
                <Td><Tag tone={st(f) === "resolved" ? "emerald" : st(f) === "open" ? "slate" : st(f) === "false_positive" ? "slate" : "cyan"}>{st(f).replace("_", " ")}</Tag></Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <FindingDrawer finding={open} onClose={() => setOpen(null)} />
    </Page>
  );
}
