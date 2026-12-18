import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { useEffect, useState } from "react";
import { DocumentArrowDownIcon, TableCellsIcon, ShieldCheckIcon, ServerStackIcon, TicketIcon, ClipboardDocumentListIcon } from "@heroicons/react/24/outline";
import { useResult, useWorkflow, fetchAudit } from "../api/siq";
import { Page, Card, Loading, Tag, Th, Td } from "../components/ui";

// SIEM / ITSM formats. The platform API serves the same exports (/api/export/...); on the static demo
// they are produced here from the loaded result.
const CEF_SEV = { P1: 10, P2: 7, P3: 5, P4: 3 };
const cefEsc = (v) => String(v ?? "").replace(/\\/g, "\\\\").replace(/=/g, "\\=").replace(/\n/g, " ");
function toCef(findings) {
  return findings.map((f) => {
    const ext = { dhost: f.host, cat: f.type, cs1Label: "validation", cs1: f.validation_state, cs2Label: "confidence", cs2: f.confidence,
      cn1Label: "riskScore", cn1: f.score, msg: (f.evidence[0] || "").slice(0, 300) };
    return `CEF:0|SurfaceIQ|EASM|0.3|${f.type.replace(/\|/g, "/")}|${f.title.replace(/\|/g, "/")}|${CEF_SEV[f.priority] || 3}|` +
      Object.entries(ext).map(([k, v]) => `${k}=${cefEsc(v)}`).join(" ");
  }).join("\n") + "\n";
}
function toTickets(findings, wf, fmt) {
  return findings.filter((f) => ["P1", "P2"].includes(f.priority) && !["resolved", "false_positive", "accepted_risk"].includes(wf[f.id]?.status))
    .map((f) => {
      const desc = [`Asset: ${f.host}`, `Risk score: ${f.score} (${f.priority})`, `Validation: ${f.validation_state}`, "Evidence:", ...f.evidence.map((e) => `- ${e}`)].join("\n");
      return fmt === "servicenow"
        ? { short_description: `[SurfaceIQ ${f.priority}] ${f.title}`.slice(0, 160), description: desc, urgency: f.priority === "P1" ? "1" : "2",
            impact: f.priority === "P1" ? "1" : "2", category: "security", cmdb_ci: f.host, correlation_id: f.id }
        : { fields: { project: { key: "SEC" }, issuetype: { name: "Bug" }, summary: `[SurfaceIQ ${f.priority}] ${f.title}`.slice(0, 250), description: desc,
            labels: ["surfaceiq"], priority: { name: f.priority === "P1" ? "Highest" : "High" } }, surfaceiq_id: f.id };
    });
}

function AuditTrail() {
  const [rows, setRows] = useState(undefined);
  useEffect(() => { fetchAudit().then(setRows); }, []);
  return (
    <Card title="Audit trail" hint="Append-only record of scans, scope refusals, source switches, workflow changes and exports">
      {rows === undefined ? <p className="text-sm text-slate-500">Loading…</p> : rows === null ? (
        <p className="text-sm text-slate-500">The audit trail is kept by the platform API (<code className="text-emerald-400">data/audit.log</code>). This static demo has no API, so there is nothing to show here.</p>
      ) : !rows.length ? <p className="text-sm text-slate-500">No audited actions yet.</p> : (
        <table className="w-full">
          <thead className="border-b border-slate-800"><tr><Th>Time (UTC)</Th><Th>Actor</Th><Th>Action</Th><Th>Target</Th><Th>Outcome</Th></tr></thead>
          <tbody className="divide-y divide-slate-800">
            {rows.slice(0, 50).map((r, i) => (
              <tr key={i}>
                <Td className="font-mono text-xs text-slate-400">{String(r.ts).slice(0, 19).replace("T", " ")}</Td>
                <Td className="text-xs text-slate-300">{r.actor}</Td>
                <Td className="text-xs text-slate-200">{r.action}</Td>
                <Td className="max-w-xs truncate font-mono text-xs text-slate-400" title={r.target}>{r.target || "–"}</Td>
                <Td><Tag tone={r.outcome === "denied" ? "red" : "emerald"}>{r.outcome}</Tag></Td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
}

export default function ReportsPage() {
  const d = useResult();
  const wf = useWorkflow();
  if (!d) return <Loading />;
  const csv = () => {
    const rows = [["id", "priority", "score", "host", "type", "title", "confidence", "validation_state", "status", "owner", "evidence"]].concat(
      d.findings.map((f) => [f.id, f.priority, f.score, f.host, f.type, f.title, f.confidence, f.validation_state, wf.items[f.id]?.status || "open", wf.items[f.id]?.owner || "", f.evidence.join(" | ")]));
    download("surfaceiq-findings.csv", rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n"), "text/csv");
  };
  const pdf = () => {
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(18); doc.text("SurfaceIQ - External Attack Surface Report", 14, 16);
    doc.setFontSize(10);
    doc.text(`${d.org.name} | scan ${d.scan.id} | generated ${new Date().toLocaleString()}`, 14, 23);
    const s = d.summary;
    doc.text(`Assets ${s.assets_owned} (shadow ${s.shadow_assets}) | P1 ${s.p1} | P2 ${s.p2} | KEV applicable ${s.cve_kev_applicable} | third parties ${s.third_parties} | new since last scan ${s.new_findings}`, 14, 29);
    autoTable(doc, { startY: 34, head: [["Pri", "Score", "Asset", "Type", "Finding", "Evidence"]],
      body: d.findings.map((f) => [f.priority, f.score, f.host, f.type, f.title, f.evidence.slice(0, 2).join("; ")]),
      styles: { fontSize: 7 }, headStyles: { fillColor: [16, 185, 129] } });
    doc.save("surfaceiq-report.pdf");
  };
  const items = [
    { t: "Executive / board PDF", d: "Risk summary, P1/P2 queue with evidence — audit-ready", Icon: DocumentArrowDownIcon, f: pdf },
    { t: "Findings CSV", d: "Every finding with score, confidence and evidence for SIEM / GRC import", Icon: TableCellsIcon, f: csv },
    { t: "SIEM feed (CEF)", d: "One Common Event Format line per finding, for Splunk, QRadar or ArcSight", Icon: ServerStackIcon,
      f: () => download("surfaceiq-findings.cef", toCef(d.findings), "text/plain") },
    { t: "Jira tickets", d: "Ready-to-POST issues for open P1/P2 findings (skips resolved, false positive, accepted)", Icon: TicketIcon,
      f: () => download("surfaceiq-jira-issues.json", JSON.stringify(toTickets(d.findings, wf.items, "jira"), null, 2), "application/json") },
    { t: "ServiceNow incidents", d: "Incident payloads with CMDB CI and correlation ID for open P1/P2 findings", Icon: ClipboardDocumentListIcon,
      f: () => download("surfaceiq-servicenow-incidents.json", JSON.stringify(toTickets(d.findings, wf.items, "servicenow"), null, 2), "application/json") },
    { t: "CERT-In incident evidence pack", d: "Timeline of changes + new-risk evidence to support the 6-hour reporting window", Icon: ShieldCheckIcon,
      f: () => download("surfaceiq-certin-evidence.json", JSON.stringify({ org: d.org.name, scan: d.scan, changes: d.changes }, null, 2), "application/json") },
  ];
  return (
    <Page title="Reports" subtitle="Exports for the CISO, auditors and RBI / CERT-In obligations">
      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {items.map((x) => (
          <Card key={x.t}>
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10"><x.Icon className="h-5 w-5 text-emerald-400" /></div>
            <p className="font-semibold text-white">{x.t}</p>
            <p className="mt-1 text-sm text-slate-400">{x.d}</p>
            <button onClick={x.f} className="mt-4 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-400">Download</button>
          </Card>
        ))}
      </div>
      <AuditTrail />
    </Page>
  );
}
