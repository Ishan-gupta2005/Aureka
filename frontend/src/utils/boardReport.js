// Board / CISO report (PDF): what is exposed, what is at risk, how sure we are, and what to do first.
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { recommend } from "./remediation";

const EMERALD = [16, 185, 129], INK = [15, 23, 42], MUTED = [100, 116, 139], LINE = [226, 232, 240];
const PRI = { P1: [220, 38, 38], P2: [234, 88, 12], P3: [202, 138, 4], P4: [100, 116, 139] };

export function boardReport(d, workflow = {}) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 14;
  const s = d.summary, live = d.source === "live";
  const when = new Date().toLocaleString();
  let y = 0;

  const h2 = (text) => { if (y > H - 40) { doc.addPage(); y = 18; } doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(...INK);
    doc.text(text, M, y); doc.setDrawColor(...EMERALD); doc.setLineWidth(0.6); doc.line(M, y + 1.8, M + 18, y + 1.8); y += 7; };
  const para = (text, size = 9.5, color = MUTED) => { doc.setFont("helvetica", "normal"); doc.setFontSize(size); doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, W - 2 * M); doc.text(lines, M, y); y += lines.length * size * 0.42 + 2; };
  const table = (head, body, opts = {}) => { autoTable(doc, { startY: y, head: [head], body, margin: { left: M, right: M },
    styles: { fontSize: 7.6, cellPadding: 1.6, textColor: INK, lineColor: LINE, lineWidth: 0.1, overflow: "linebreak" },
    headStyles: { fillColor: INK, textColor: 255, fontStyle: "bold" }, alternateRowStyles: { fillColor: [248, 250, 252] }, ...opts });
    y = doc.lastAutoTable.finalY + 8; };

  // ---- cover band
  doc.setFillColor(...INK); doc.rect(0, 0, W, 42, "F");
  doc.setTextColor(...EMERALD); doc.setFont("helvetica", "bold"); doc.setFontSize(22); doc.text("SurfaceIQ", M, 17);
  doc.setTextColor(255); doc.setFontSize(13); doc.text("External Attack Surface & Supply-Chain Report", M, 26);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(203, 213, 225);
  doc.text(`${d.org.name}  ·  seed ${d.org.seed_domains.join(", ")}  ·  ${live ? "live scan" : "synthetic demo data"}`, M, 33);
  doc.text(`scan ${d.scan.id}  ·  generated ${when}`, M, 38);
  y = 54;

  // ---- executive summary
  h2("Executive summary");
  const kpis = [
    ["Assets attributed", s.assets_owned, `${s.assets_discovered} discovered`],
    ["Shadow assets", live && !s.cmdb_loaded ? "–" : s.shadow_assets, live && !s.cmdb_loaded ? "CMDB not loaded" : "not in CMDB"],
    ["P1 / P2 risks", `${s.p1} / ${s.p2}`, `${s.findings} findings in total`],
    ["Known-exploited CVEs", s.cve_kev_applicable, `${s.cve_suppressed} of ${s.cve_candidates} candidates suppressed`],
    ["Non-prod exposed", s.non_prod_exposed, "UAT / QA / Dev / Sandbox"],
    ["APIs", s.apis, live && !s.cmdb_loaded ? "catalogue not loaded" : `${s.shadow_apis} not in catalogue`],
    ["Third parties", s.third_parties, `${s.dependencies ?? 0} libraries tracked`],
    ["Threat-intel leads", d.threat_intel?.leads?.length ?? 0, "unverified until corroborated"],
  ];
  const bw = (W - 2 * M - 9) / 4;
  kpis.forEach(([label, value, sub], i) => {
    const x = M + (i % 4) * (bw + 3), yy = y + Math.floor(i / 4) * 22;
    doc.setDrawColor(...LINE); doc.setFillColor(248, 250, 252); doc.roundedRect(x, yy, bw, 19, 2, 2, "FD");
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...MUTED); doc.text(label, x + 3, yy + 5);
    doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.setTextColor(...INK); doc.text(String(value), x + 3, yy + 12.5);
    doc.setFont("helvetica", "normal"); doc.setFontSize(6.8); doc.setTextColor(...MUTED); doc.text(String(sub), x + 3, yy + 16.8);
  });
  y += 49;

  const top = d.findings[0];
  const newA = d.new_assets?.length ?? 0;
  const lead = d.threat_intel?.leads?.[0];
  h2("What matters this week");
  [
    top ? `Highest risk: ${top.title} on ${top.host} (score ${top.score}, ${top.priority}, ${top.validation_state}).` : "No risks were raised for this scope.",
    `${newA} asset(s) appeared since the baseline scan; ${s.new_findings ?? 0} new finding(s) since the last scan.`,
    lead ? `Threat intelligence: ${d.threat_intel.leads.length} lead(s); top lead "${lead.title}" (${lead.source}, confidence ${Math.round(lead.confidence * 100)}%), to corroborate.` :
      "No threat-intelligence leads for this scope.",
  ].forEach((t) => para("•  " + t, 9.5, INK));
  y += 2;

  h2("How sure are we");
  const ai = d.ai_analyst || {};
  para(`${s.findings_observed ?? "–"} findings were observed directly (in a response or DNS record) and ${s.findings_inferred ?? "–"} were inferred from evidence; ` +
    `every finding carries its evidence and a validation state. ${s.duplicates_removed ?? 0} duplicate reports from different engines were merged. ` +
    `${s.cve_suppressed} of ${s.cve_candidates} CVE candidates were suppressed with a written reason (version outside the affected range, precondition not met, or no version to check). ` +
    `${ai.tasks ?? 0} questions were reviewed by the AI analyst${ai.by_llm ? ` (${ai.by_llm} by the local model ${ai.model}; no data left the machine)` : " (rule engine)"}.`);
  y += 2;

  // ---- top risks
  const risky = d.findings.filter((f) => ["P1", "P2"].includes(f.priority)).slice(0, 25);
  h2(`Top risks (${risky.length} at P1/P2)`);
  if (!risky.length) para("No P1 or P2 risks for this scope.");
  else table(["Pri", "Score", "Asset", "Finding", "Validation", "AI analyst", "Status", "Recommended action"],
    risky.map((f) => [f.priority, f.score, f.host, f.title, f.validation_state || "", f.ai ? `${f.ai.verdict} (${Math.round((f.ai.confidence || 0) * 100)}%)` : "–",
      (workflow[f.id]?.status || "open").replace("_", " "), recommend(f)]),
    { columnStyles: { 0: { cellWidth: 9 }, 1: { cellWidth: 11 }, 2: { cellWidth: 30 }, 3: { cellWidth: 44 }, 4: { cellWidth: 17 }, 5: { cellWidth: 18 }, 6: { cellWidth: 15 } },
      didParseCell: (c) => { if (c.section === "body" && c.column.index === 0) { c.cell.styles.textColor = PRI[c.cell.raw] || INK; c.cell.styles.fontStyle = "bold"; } } });

  // ---- threat intel
  const leads = d.threat_intel?.leads || [];
  h2(`Threat intelligence (${leads.length} leads)`);
  if (!leads.length) para("No threat-intelligence run for this scope.");
  else { para("Lawful public sources only. Every match is a lead until an analyst corroborates it; source, time and confidence are kept.");
    table(["Severity", "Type", "Lead", "Source", "Confidence", "AI classifier"],
      leads.slice(0, 15).map((l) => [l.severity, l.type.replace("_", " "), l.title, l.source, `${Math.round(l.confidence * 100)}%`, l.ai ? `${l.ai.label} (${Math.round((l.ai.score || 0) * 100)}%)` : "–"])); }

  // ---- supply chain
  const tps = [...(d.third_parties || [])].sort((a, b) => b.risk - a.risk).slice(0, 12);
  h2(`Supply chain (${d.third_parties?.length ?? 0} third parties)`);
  if (tps.length) table(["Vendor", "Category", "Risk", "Depends on it", "KEV, last 12 months"],
    tps.map((t) => [t.vendor, t.category, t.risk, t.dependent_assets.slice(0, 4).join(", ") + (t.dependent_assets.length > 4 ? ` +${t.dependent_assets.length - 4}` : ""),
      t.intel ? String(t.intel.kev_last_12m) : "–"]));
  const deps = d.dependencies || [];
  if (deps.length) table(["Library", "Version", "Used on", "Known vulnerabilities", "Latest", "Licence"],
    deps.map((x) => [x.name, x.version, x.hosts.slice(0, 3).join(", "), x.checked ? String((x.vulns || []).length) : "not checked", x.latest || "–", x.license || "–"]));

  // ---- changes
  const ch = d.changes?.changes || [];
  h2("Changes since the last scan");
  if (!ch.length) para("No changes since the previous scan.");
  else table(["Change", "Asset", "Detail"], ch.slice(0, 15).map((c) => [c.type.replace("_", " "), c.host, c.label || c.detail || ""]));

  // ---- method
  h2("Method and guardrails");
  ["Scope: only authorised targets; anything outside the allow-list is refused and audited.",
    "Collection: passive first (certificate logs, passive DNS, archives, app stores). Active checks only where explicitly in scope and rate-limited.",
    "Validation states: observed (seen directly), inferred (deduced from evidence), contradicted (other evidence argues against it).",
    "AI: local models only. The analyst cites the evidence it used and states what it cannot confirm; a rule engine answers when the model is offline.",
    "Never: exploitation, brute force, credential use, denial of service, or purchased breach data."].forEach((t) => para("•  " + t, 9, INK));

  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i); doc.setFontSize(7.5); doc.setTextColor(...MUTED);
    doc.text(`SurfaceIQ  ·  ${d.org.name}  ·  confidential`, M, H - 8); doc.text(`page ${i} of ${n}`, W - M, H - 8, { align: "right" });
  }
  return doc;
}
