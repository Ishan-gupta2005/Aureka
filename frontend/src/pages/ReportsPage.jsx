import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { DocumentArrowDownIcon, TableCellsIcon, ShieldCheckIcon } from "@heroicons/react/24/outline";
import { useResult } from "../api/siq";
import { Page, Card, Loading } from "../components/ui";

function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
}

export default function ReportsPage() {
  const d = useResult();
  if (!d) return <Loading />;
  const csv = () => {
    const rows = [["priority", "score", "host", "type", "title", "confidence", "evidence"]].concat(
      d.findings.map((f) => [f.priority, f.score, f.host, f.type, f.title, f.confidence, f.evidence.join(" | ")]));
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
    { t: "CERT-In incident evidence pack", d: "Timeline of changes + new-risk evidence to support the 6-hour reporting window", Icon: ShieldCheckIcon,
      f: () => download("surfaceiq-certin-evidence.json", JSON.stringify({ org: d.org.name, scan: d.scan, changes: d.changes }, null, 2), "application/json") },
  ];
  return (
    <Page title="Reports" subtitle="Exports for the CISO, auditors and RBI / CERT-In obligations">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {items.map((x) => (
          <Card key={x.t}>
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10"><x.Icon className="h-5 w-5 text-emerald-400" /></div>
            <p className="font-semibold text-white">{x.t}</p>
            <p className="mt-1 text-sm text-slate-400">{x.d}</p>
            <button onClick={x.f} className="mt-4 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-400">Download</button>
          </Card>
        ))}
      </div>
    </Page>
  );
}
