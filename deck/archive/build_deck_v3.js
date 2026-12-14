// SurfaceIQ — Aureka UC4 idea-phase pitch (v3, 15 slides, dark console style).
// Build: cd deck && NODE_PATH=./node_modules node build_deck_v3.js
const pptxgen = require("pptxgenjs");
const React = require("react");
const RDS = require("react-dom/server");
const sharp = require("sharp");
const JSZip = require("jszip");
const fa = require("react-icons/fa");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const R = JSON.parse(fs.readFileSync(path.join(ROOT, "data/result.json"), "utf8"));
const S = R.summary;
const TECH = R.assets.reduce((n, a) => n + a.technologies.length, 0);
const KEPT = S.cve_candidates - S.cve_suppressed;
const UNCHANGED = R.changes.unchanged_assets;
const SHOT = (n) => path.join(__dirname, "shots", n + ".png");

const BG = "0B1220", PANEL = "131C2E", PANEL2 = "1B2740", LINE = "2A3A57";
const INK = "F1F5F9", MUTED = "9FB0C7", DIM = "6B7C96";
const EM = "10B981", RED = "F0524F", AMBER = "F59E0B", VIOLET = "A78BFA", CYAN = "38BDF8";
const HF = "Arial", BF = "Calibri";
const TEAM = ["Ishan Gupta", "Parv Mittal", "Aniket Chawardol", "Priyansh Kumar"];
const W = 13.333, H = 7.5;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.title = "SurfaceIQ - Aureka UC4";
pres.author = TEAM.join(", ");
pres.company = "SurfaceIQ";
pres.theme = { headFontFace: HF, bodyFontFace: BF };

const T = (o) => ({ isTextBox: true, fontFace: BF, margin: 0, color: INK, valign: "top", ...o });

async function icon(Comp, color) {
  const svg = RDS.renderToStaticMarkup(React.createElement(Comp, { color: "#" + color, size: "256" }));
  return "image/png;base64," + (await sharp(Buffer.from(svg)).png().toBuffer()).toString("base64");
}
async function iconDot(s, x, y, Comp, color, d = 0.6) {
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color, transparency: 80 }, line: { color, width: 1 } });
  s.addImage({ data: await icon(Comp, color), x: x + d * 0.27, y: y + d * 0.27, w: d * 0.46, h: d * 0.46 });
}
// crop in source pixels (screenshots are 2400x1500)
async function crop(name, l, t, w, h) {
  const buf = await sharp(SHOT(name)).extract({ left: l, top: t, width: w, height: h }).png().toBuffer();
  return { data: "image/png;base64," + buf.toString("base64"), ar: w / h };
}
const full = (name) => ({ path: SHOT(name), ar: 1.6 });
const MAIN = (name) => crop(name, 385, 0, 2015, 1500); // console without the sidebar

pres.defineSlideMaster({
  title: "DARK",
  background: { color: BG },
  objects: [
    { text: { text: "SurfaceIQ  ·  Aureka UC4", options: { x: 0.6, y: 7.08, w: 4, h: 0.22, fontFace: BF, fontSize: 9, color: DIM, margin: 0 } } },
  ],
  slideNumber: { x: 12.25, y: 7.06, w: 0.5, h: 0.25, fontFace: BF, fontSize: 9, color: DIM, align: "right" },
});

function frame(kicker, title, section) {
  const s = pres.addSlide({ masterName: "DARK", sectionTitle: section });
  s.addText(kicker.toUpperCase(), T({ x: 0.6, y: 0.42, w: 9, h: 0.26, fontSize: 11, bold: true, color: EM, charSpacing: 3 }));
  s.addText(title, T({ x: 0.6, y: 0.72, w: 12.1, h: 0.75, fontFace: HF, fontSize: 28, bold: true, valign: "middle" }));
  return s;
}
function card(s, x, y, w, h, fill = PANEL, line = LINE) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.1, fill: { color: fill }, line: { color: line, width: 0.75 } });
}
function shot(s, img, x, y, w) {
  const h = w / img.ar;
  s.addShape(pres.shapes.RECTANGLE, { x: x - 0.03, y: y - 0.03, w: w + 0.06, h: h + 0.06, fill: { color: LINE }, line: { color: LINE },
    shadow: { type: "outer", color: "000000", opacity: 0.5, blur: 12, offset: 4, angle: 90 } });
  const o = { x, y, w, h };
  if (img.path) o.path = img.path; else o.data = img.data;
  s.addImage(o);
  return h;
}
function demoNote(s, text = "Screens are the running prototype on a fictional bank, Nimbus SFB (nimbussfb.example). No real bank was scanned.") {
  s.addText(text, T({ x: 3.4, y: 7.08, w: 8.6, h: 0.22, fontSize: 9, color: DIM, align: "right" }));
}
function chip(s, text, x, y, w, color, h = 0.36, fs = 12) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.06, fill: { color, transparency: 82 }, line: { color, width: 0.75 } });
  s.addText(text, T({ x, y, w, h, fontSize: fs, bold: true, color, align: "center", valign: "middle" }));
}
function arrowR(s, x, y, w, color = MUTED) {
  s.addShape(pres.shapes.LINE, { x, y, w, h: 0, line: { color, width: 1.75, endArrowType: "triangle" } });
}
function arrowD(s, x, y, h, color = MUTED) {
  s.addShape(pres.shapes.LINE, { x, y, w: 0, h, line: { color, width: 1.75, endArrowType: "triangle" } });
}
// right-hand callout: big number / label + sentence
function callout(s, x, y, w, head, body, color = EM, h = 1.35) {
  card(s, x, y, w, h);
  s.addText(head, T({ x: x + 0.25, y: y + 0.16, w: w - 0.5, h: 0.42, fontFace: HF, fontSize: 17, bold: true, color, valign: "middle" }));
  s.addText(body, T({ x: x + 0.25, y: y + 0.6, w: w - 0.5, h: h - 0.7, fontSize: 14, color: MUTED }));
}

(async () => {
  let s;
  const logo = "image/png;base64," + (await sharp(path.join(ROOT, "frontend/public/logo.svg"), { density: 600 }).resize(512, 512).png().toBuffer()).toString("base64");

  // 1 ── Title
  pres.addSection({ title: "Story" });
  s = pres.addSlide({ masterName: "DARK", sectionTitle: "Story" });
  s.addImage({ data: logo, x: 0.6, y: 1.0, w: 0.7, h: 0.7 });
  s.addText("AUREKA  ·  USE CASE 4", T({ x: 1.45, y: 1.0, w: 5, h: 0.7, fontSize: 12, bold: true, color: EM, charSpacing: 3, valign: "middle" }));
  s.addText("SurfaceIQ", T({ x: 0.6, y: 1.95, w: 6.2, h: 1.05, fontFace: HF, fontSize: 60, bold: true, valign: "middle" }));
  s.addText("See your bank the way attackers do", T({ x: 0.6, y: 3.05, w: 6.2, h: 0.55, fontFace: HF, fontSize: 24, bold: true, color: EM, valign: "middle" }));
  s.addText("External attack surface and third-party supply-chain intelligence, where every finding carries its evidence and a confidence score.",
    T({ x: 0.6, y: 3.8, w: 5.7, h: 1.0, fontSize: 16, color: MUTED }));
  s.addText("TEAM", T({ x: 0.6, y: 5.25, w: 3, h: 0.25, fontSize: 10, bold: true, color: DIM, charSpacing: 3 }));
  s.addText(TEAM.join("   ·   "), T({ x: 0.6, y: 5.52, w: 6.2, h: 0.35, fontSize: 15, bold: true }));
  s.addText("AU Small Finance Bank  ·  Aureka hackathon  ·  Idea-phase submission", T({ x: 0.6, y: 5.95, w: 6.2, h: 0.3, fontSize: 12, color: MUTED }));
  shot(s, full("dashboard"), 6.95, 1.55, 5.8);
  s.addText("The running prototype console (demo data: a fictional bank)", T({ x: 6.95, y: 5.3, w: 5.8, h: 0.28, fontSize: 10, color: DIM, align: "center" }));

  // 2 ── Problem
  s = frame("The problem", "A bank's internet surface changes faster than its inventory", "Story");
  const probs = [
    [fa.FaEyeSlash, AMBER, "Assets appear outside the inventory", "UAT builds, campaign microsites and old portals go live without reaching the CMDB. Nobody patches what nobody lists."],
    [fa.FaHandshake, RED, "Vendors run inside the bank's pages", "Payment, chat and analytics scripts execute on login pages. Their compromise becomes the bank's breach."],
    [fa.FaBullhorn, VIOLET, "Scanners match versions, not reality", "A version match is not an exploitable flaw. Patch windows go to CVEs that cannot apply here."],
  ];
  for (let i = 0; i < 3; i++) {
    const [ic, col, h, b] = probs[i];
    const x = 0.6 + i * 4.11;
    card(s, x, 1.75, 3.9, 2.9);
    await iconDot(s, x + 0.3, 2.0, ic, col, 0.7);
    s.addText(h, T({ x: x + 0.3, y: 2.82, w: 3.3, h: 0.66, fontFace: HF, fontSize: 16, bold: true, valign: "middle" }));
    s.addText(b, T({ x: x + 0.3, y: 3.56, w: 3.35, h: 1.0, fontSize: 13.5, color: MUTED }));
  }
  card(s, 0.6, 4.85, 12.12, 1.85, PANEL2);
  s.addText("30%", T({ x: 0.9, y: 4.95, w: 2.6, h: 1.1, fontFace: HF, fontSize: 66, bold: true, color: RED, valign: "middle" }));
  s.addText("of breaches involved a third party, double the share of the year before.", T({ x: 3.6, y: 4.98, w: 4.0, h: 1.05, fontSize: 17, bold: true, valign: "middle" }));
  s.addText("Verizon, 2025 Data Breach Investigations Report", T({ x: 0.9, y: 6.2, w: 6.5, h: 0.28, fontSize: 11, color: DIM }));
  s.addShape(pres.shapes.LINE, { x: 7.7, y: 5.05, w: 0, h: 1.35, line: { color: LINE, width: 1 } });
  s.addText("100,000+", T({ x: 8.25, y: 4.95, w: 4.2, h: 0.62, fontFace: HF, fontSize: 32, bold: true, color: AMBER, valign: "middle" }));
  s.addText("websites were exposed when one third-party script domain (polyfill.io) changed hands and began injecting malware.", T({ x: 8.25, y: 5.55, w: 4.35, h: 0.6, fontSize: 12, color: MUTED }));
  s.addText("Sansec research, June 2024", T({ x: 8.25, y: 6.2, w: 4.2, h: 0.28, fontSize: 11, color: DIM }));

  // 3 ── What one seed domain reveals
  s = frame("What the prototype shows", "One seed domain, no credentials: what an outsider sees", "Story");
  const tiles = [
    [S.assets_discovered, "hosts discovered", INK], [S.shadow_assets, "shadow assets, not in the CMDB", AMBER],
    [S.non_prod_exposed, "UAT / QA / Dev systems on the internet", VIOLET], [S.third_parties, "third-party vendors in the path", CYAN],
    [S.cve_kev_applicable, "known-exploited CVEs that apply", RED], [S.lookalikes, "phishing look-alike domain", RED],
  ];
  tiles.forEach(([n, l, col], i) => {
    const x = 0.6 + (i % 2) * 2.55, y = 1.75 + Math.floor(i / 2) * 1.62;
    card(s, x, y, 2.4, 1.47);
    s.addText(String(n), T({ x: x + 0.2, y: y + 0.12, w: 2.0, h: 0.72, fontFace: HF, fontSize: 40, bold: true, color: col, valign: "middle" }));
    s.addText(l, T({ x: x + 0.2, y: y + 0.85, w: 2.05, h: 0.55, fontSize: 12, color: MUTED }));
  });
  shot(s, full("dashboard"), 5.95, 1.78, 6.75);
  s.addText("Counts are produced by the prototype pipeline on a fictional bank, Nimbus SFB (nimbussfb.example). No real bank was scanned.",
    T({ x: 5.95, y: 6.12, w: 6.75, h: 0.5, fontSize: 11, color: DIM }));

  // 4 ── Our angle
  s = frame("Our angle", "Every finding has to prove itself before it reaches an analyst", "Story");
  const ang = [
    ["1", "Whose is it?", "Attribution with confidence", "A model scores each host as owned, shadow or look-alike and lists the signals behind the call.", `${S.assets_owned} owned  ·  ${S.shadow_assets} shadow  ·  ${S.lookalikes} look-alike`, EM],
    ["2", "Does it really apply?", "CVE applicability, not version matching", "Each CVE is checked against preconditions and distro backports. Those that cannot apply are suppressed with a written reason.", `${S.cve_candidates} candidates  →  ${S.cve_suppressed} suppressed`, AMBER],
    ["3", "Who else can reach it?", "Vendors as attack paths", "Each vendor is traced from its access mechanism (script, DNS, mail, hosting) to the bank asset and the customer impact.", `${S.third_parties} vendors  ·  ${R.attack_paths.length} attack paths`, CYAN],
  ];
  ang.forEach(([n, q, h, b, proof, col], i) => {
    const x = 0.6 + i * 4.11;
    card(s, x, 1.75, 3.9, 3.6);
    s.addShape(pres.shapes.OVAL, { x: x + 0.3, y: 2.0, w: 0.6, h: 0.6, fill: { color: col }, line: { color: col } });
    s.addText(n, T({ x: x + 0.3, y: 2.0, w: 0.6, h: 0.6, fontFace: HF, fontSize: 20, bold: true, color: BG, align: "center", valign: "middle" }));
    s.addText(q, T({ x: x + 1.05, y: 2.0, w: 2.7, h: 0.6, fontFace: HF, fontSize: 19, bold: true, valign: "middle" }));
    s.addText(h, T({ x: x + 0.3, y: 2.85, w: 3.3, h: 0.35, fontSize: 14, bold: true, color: col }));
    s.addText(b, T({ x: x + 0.3, y: 3.25, w: 3.3, h: 1.35, fontSize: 14.5, color: MUTED }));
    chip(s, proof, x + 0.3, 4.72, 3.3, col, 0.4, 12);
  });
  card(s, 0.6, 5.6, 12.12, 0.95, PANEL2);
  await iconDot(s, 0.85, 5.78, fa.FaCodeBranch, EM, 0.58);
  s.addText([
    { text: "Feasible because we did not rebuild discovery. ", options: { bold: true, color: INK } },
    { text: "The engine is a fork of BBOT, an open-source recon engine by Black Lantern Security (AGPL-3.0). Our work is the intelligence on top.", options: { color: MUTED } },
  ], T({ x: 1.65, y: 5.6, w: 10.85, h: 0.95, fontSize: 14.5, valign: "middle" }));

  // 5 ── Architecture
  pres.addSection({ title: "How it works" });
  s = frame("How it works", "A trusted open-source engine, our intelligence layer, one console", "How it works");
  const stages = [
    ["Seed domain", "Authorised scope", ["One domain the bank owns", "Allow-list enforced"], DIM, 0.6, 2.0],
    ["SurfaceIQ Engine", "BBOT 3.1.0 fork  ·  surfaceiq CLI", ["CT logs, passive DNS, ASN, TLS", "One GET per host", "siq_fingerprint", "siq_cve_intel", "siq_env_classifier", "siq_supply_chain"], EM, 3.1, 3.15],
    ["Intelligence Platform", "Python  ·  FastAPI", ["Attribution  ·  Environment", "API inventory", "CVE applicability", "Third-party map", "Risk scoring", "Graph and attack paths", "Change diff"], CYAN, 6.75, 3.15],
    ["Console", "React  ·  10 pages", ["Dashboard", "Inventories", "Attack graph", "Risk queue", "Reports (PDF, CSV)"], VIOLET, 10.4, 2.32],
  ];
  stages.forEach(([h, sub, items, col, x, w], i) => {
    card(s, x, 1.8, w, 3.3, PANEL, col);
    s.addText(h, T({ x: x + 0.2, y: 1.95, w: w - 0.4, h: 0.38, fontFace: HF, fontSize: 16, bold: true, color: col === DIM ? INK : col, valign: "middle" }));
    s.addText(sub, T({ x: x + 0.2, y: 2.33, w: w - 0.4, h: 0.3, fontSize: 11, color: DIM }));
    s.addText(items.map((t, j) => ({ text: t, options: { breakLine: j < items.length - 1, paraSpaceAfter: 4, color: t.startsWith("siq_") ? EM : MUTED, fontFace: t.startsWith("siq_") ? "Consolas" : BF } })),
      T({ x: x + 0.2, y: 2.75, w: w - 0.4, h: 2.65, fontSize: 13 }));
    if (i < 3) arrowR(s, x + w + 0.07, 3.45, stages[i + 1][4] - x - w - 0.14, INK);
  });
  card(s, 6.75, 5.4, 3.15, 0.95, PANEL2);
  s.addText("Threat intel feeds", T({ x: 6.95, y: 5.48, w: 2.8, h: 0.3, fontSize: 13, bold: true }));
  s.addText("NVD CVSS  ·  FIRST EPSS  ·  CISA KEV", T({ x: 6.95, y: 5.82, w: 2.8, h: 0.4, fontSize: 13, color: MUTED }));
  s.addShape(pres.shapes.LINE, { x: 8.32, y: 5.12, w: 0, h: 0.28, line: { color: MUTED, width: 1.5, beginArrowType: "triangle" } });
  card(s, 0.6, 5.4, 5.65, 0.95, PANEL2);
  await iconDot(s, 0.8, 5.59, fa.FaShieldAlt, EM, 0.56);
  s.addText([
    { text: "Passive-first by design. ", options: { bold: true, color: INK } },
    { text: "Only modules flagged safe run; invasive, loud and port-scan modules are excluded.", options: { color: MUTED } },
  ], T({ x: 1.52, y: 5.44, w: 4.6, h: 0.87, fontSize: 13, valign: "middle" }));
  const refusal = await crop("scan-scope", 1733, 722, 632, 290);
  s.addImage({ data: refusal.data, x: 10.4, y: 5.35, w: 2.32, h: 2.32 / refusal.ar });
  s.addText("Out-of-scope domain refused in the console", T({ x: 10.0, y: 6.47, w: 2.72, h: 0.25, fontSize: 9.5, color: DIM, align: "right" }));

  // 6 ── Console: assets & attribution
  pres.addSection({ title: "Live console" });
  s = frame("Live console  ·  Discover and attribute", "Owned, shadow or look-alike, each with its evidence", "Live console");
  shot(s, await MAIN("assets"), 0.6, 1.75, 6.7);
  callout(s, 7.7, 1.75, 5.02, `${S.assets_owned} of ${S.assets_discovered} hosts attributed`, `${S.shadow_assets} of them are missing from the bank's CMDB. One more is a look-alike domain posing as the bank.`, EM, 1.5);
  callout(s, 7.7, 3.4, 5.02, "9 signals, one confidence score", "Certificate organisation, shared SANs, analytics IDs, favicon hash, ASN and more feed a logistic model.", CYAN, 1.5);
  callout(s, 7.7, 5.05, 5.02, `${S.non_prod_exposed} non-production systems exposed`, "A classifier reads hostname, page title, headers and TLS to flag UAT, QA and Dev hosts on the internet.", VIOLET, 1.5);
  demoNote(s);

  // 7 ── Console: CVE applicability
  s = frame("Live console  ·  Map vulnerabilities", "A version match is a question, not a finding", "Live console");
  shot(s, await MAIN("vulnerabilities-suppressed"), 0.6, 1.75, 6.7);
  const fun = [[S.cve_candidates, "CVE candidates from version matching", MUTED, 5.02], [KEPT, "kept after the applicability check", AMBER, 4.1], [S.cve_kev_applicable, "known-exploited (CISA KEV) and applicable", RED, 3.4]];
  fun.forEach(([n, l, col, w], i) => {
    const y = 1.75 + i * 1.02;
    card(s, 7.7, y, w, 0.88, PANEL, col);
    s.addText(String(n), T({ x: 7.85, y, w: 0.95, h: 0.88, fontFace: HF, fontSize: 30, bold: true, color: col === MUTED ? INK : col, align: "center", valign: "middle" }));
    s.addText(l, T({ x: 8.85, y, w: w - 1.25, h: 0.88, fontSize: 13, color: MUTED, valign: "middle" }));
  });
  card(s, 7.7, 4.9, 5.02, 1.75, PANEL2);
  s.addText(`${S.cve_suppressed} suppressed, each with a written reason`, T({ x: 7.95, y: 5.02, w: 4.55, h: 0.35, fontSize: 14, bold: true, color: EM }));
  s.addText("Example: Log4Shell was a candidate only because a Java stack was detected. No Log4j evidence, so it is struck out, not hidden.",
    T({ x: 7.95, y: 5.4, w: 4.55, h: 0.8, fontSize: 12.5, color: MUTED }));
  s.addText("P = P(version) × P(detection) × Π P(precondition) × backport", T({ x: 7.95, y: 6.22, w: 4.7, h: 0.3, fontFace: "Consolas", fontSize: 9, color: CYAN }));
  demoNote(s);

  // 8 ── Console: supply chain
  s = frame("Live console  ·  Third parties", "The vendor on the login page is part of the attack surface", "Live console");
  shot(s, await MAIN("supply-chain"), 0.6, 1.75, 6.7);
  const chain = [["Payment-gateway vendor", VIOLET], ["runs JavaScript inside the page", MUTED], ["netbanking login", AMBER], ["customer credentials and OTP", RED]];
  chain.forEach(([t, col], i) => {
    const y = 1.75 + i * 0.78;
    chip(s, t, 7.7, y, 5.02, col, 0.5, 14);
    if (i < 3) arrowD(s, 10.21, y + 0.53, 0.22, MUTED);
  });
  callout(s, 7.7, 4.95, 5.02, `${S.third_parties} vendors found from the outside`, "Seen in scripts, DNS, mail and hosting records. Risk = category × access mechanism × asset criticality × concentration.", CYAN, 1.7);
  demoNote(s);

  // 9 ── Console: attack graph
  s = frame("Live console  ·  Attack surface graph", "From a forgotten dev server to netbanking in one path", "Live console");
  shot(s, await crop("graph-path", 400, 130, 1985, 1370), 0.6, 1.75, 6.7);
  const hops = [["Internet", MUTED], ["dev-loans (shadow, Development)", AMBER], ["CVE-2021-41773, known exploited", RED], ["shared TLS certificate key", VIOLET], ["netbanking (Critical)", RED]];
  hops.forEach(([t, col], i) => {
    const y = 1.75 + i * 0.66;
    chip(s, t, 7.7, y, 5.02, col, 0.44, 13);
    if (i < 4) arrowD(s, 10.21, y + 0.46, 0.18, MUTED);
  });
  callout(s, 7.7, 5.15, 5.02, `${R.graph.nodes.length} nodes, ${R.graph.edges.length} links, ${R.attack_paths.length} attack paths`, "Organisation, assets, technologies, CVEs and vendors in one graph. Selecting a path shows its blast radius.", EM, 1.5);
  demoNote(s);

  // 10 ── Console: prioritise + monitor
  s = frame("Live console  ·  Prioritise and monitor", "A queue that explains itself, a diff that flags new risk", "Live console");
  const drawer = await crop("findings-drawer", 1562, 0, 838, 1125);
  shot(s, drawer, 0.6, 1.75, 3.4);
  shot(s, await MAIN("monitoring"), 4.3, 1.75, 4.75);
  callout(s, 9.35, 1.75, 3.37, `${S.findings} findings, ${S.p1} at P1`, "Scored 0 to 100 from severity, EPSS, KEV, exposure, business criticality and confidence.", RED, 2.1);
  callout(s, 9.35, 4.05, 3.37, `${S.changes} changes, ${S.new_findings} new risks`, `${UNCHANGED} unchanged assets were skipped by hash. A new look-alike domain and a dangling CNAME were caught.`, AMBER, 2.25);
  s.addText("Why this score: every input is shown", T({ x: 0.6, y: 6.42, w: 3.4, h: 0.25, fontSize: 10.5, color: DIM, align: "center" }));
  s.addText("Change timeline between two scans", T({ x: 4.3, y: 5.4, w: 4.75, h: 0.25, fontSize: 10.5, color: DIM, align: "center" }));
  demoNote(s);

  // 11 ── AI/ML explained simply
  pres.addSection({ title: "Why it matters" });
  s = frame("AI / ML, explained simply", "Six models, each answering one plain question", "Why it matters");
  const ml = [
    [fa.FaFingerprint, EM, "Is this host ours?", "Asset attribution", "Logistic model over 9 correlation signals. Output: owned, shadow or look-alike, with confidence."],
    [fa.FaFlask, VIOLET, "Prod or a forgotten UAT?", "Environment classification", "Naive Bayes over hostname, page title, headers and TLS. Output: environment and its drivers."],
    [fa.FaLayerGroup, CYAN, "What runs here?", "Technology identification", "Evidence-weighted fingerprints from headers, cookies and page banners. Output: product, version, confidence."],
    [fa.FaBug, AMBER, "Can this CVE really fire?", "CVE applicability", "Probability from version, detection confidence, preconditions and backports. Low scores are suppressed with reasons."],
    [fa.FaSortAmountDown, RED, "What do we fix first?", "Risk prioritisation", "Explainable 0 to 100 score: severity, EPSS, KEV, exposure, business criticality, confidence."],
    [fa.FaProjectDiagram, EM, "Where can attackers go?", "Attack-path analysis", "Graph traversal over assets, technologies, CVEs, vendors and shared certificates. Output: paths and blast radius."],
  ];
  for (let i = 0; i < 6; i++) {
    const [ic, col, q, name, body] = ml[i];
    const x = 0.6 + (i % 3) * 4.11, y = 1.75 + Math.floor(i / 3) * 2.3;
    card(s, x, y, 3.9, 2.12);
    await iconDot(s, x + 0.25, y + 0.22, ic, col, 0.58);
    s.addText(q, T({ x: x + 1.0, y: y + 0.18, w: 2.75, h: 0.36, fontFace: HF, fontSize: 14, bold: true, valign: "middle" }));
    s.addText(name.toUpperCase(), T({ x: x + 1.0, y: y + 0.55, w: 2.75, h: 0.25, fontSize: 9.5, bold: true, color: col, charSpacing: 2 }));
    s.addText(body, T({ x: x + 0.25, y: y + 0.98, w: 3.4, h: 1.05, fontSize: 12.5, color: MUTED }));
  }
  s.addText([
    { text: "No LLM in the loop today. ", options: { bold: true, color: INK } },
    { text: "Every score is reproducible and shows its inputs. LLM triage summaries over the stored evidence are on the roadmap.", options: { color: MUTED } },
  ], T({ x: 0.6, y: 6.45, w: 12.1, h: 0.35, fontSize: 13, valign: "middle" }));

  // 12 ── Coverage of the UC4 evaluation criteria
  s = frame("Coverage", "Every UC4 evaluation area maps to a working screen", "Why it matters");
  const cov = [
    ["Evaluation area", "Weight", "Where it lives in the prototype", "Prototype result (fictional bank)"],
    ["External asset discovery", "15%", "Engine & Scans, Assets", `${S.assets_discovered} hosts from 1 seed domain`],
    ["Asset attribution", "10%", "Assets & Attribution", `${S.assets_owned} owned, ${S.shadow_assets} shadow, ${S.lookalikes} look-alike`],
    ["Website / API inventory", "10%", "API Inventory", `${S.apis} APIs (REST, SOAP, GraphQL), ${S.shadow_apis} not in the catalogue`],
    ["Environment classification", "5%", "Assets & Attribution", `${S.non_prod_exposed} non-production systems exposed`],
    ["Technology and version detection", "10%", "Assets, CVE Intelligence", `${TECH} technology detections with evidence`],
    ["CVE mapping accuracy", "10%", "CVE Intelligence", `${S.cve_candidates} candidates, ${S.cve_suppressed} suppressed, ${S.cve_kev_applicable} KEV-applicable`],
    ["Third-party discovery", "10%", "Supply Chain", `${S.third_parties} vendors with attack paths`],
    ["Risk prioritisation", "10%", "Risk Queue", `${S.findings} findings ranked, ${S.p1} at P1`],
    ["AI/ML innovation", "10%", "Across all pages", "6 explainable models, evidence on every finding"],
    ["Continuous monitoring", "5%", "Change Monitoring", `${S.changes} changes, ${S.new_findings} new risks since last scan`],
    ["Dashboard and visualisation", "5%", "Dashboard, Attack Graph", `10 console pages, ${R.attack_paths.length} attack paths on the graph`],
  ];
  s.addTable(cov.map((r, i) => r.map((c, j) => ({ text: c, options: {
    bold: i === 0 || j === 0, color: i === 0 ? BG : j === 1 ? EM : j === 0 ? INK : MUTED, align: j === 1 ? "center" : "left",
    fill: { color: i === 0 ? EM : i % 2 ? PANEL : PANEL2 }, fontSize: 12.5, fontFace: BF, valign: "middle",
  } }))), { x: 0.6, y: 1.72, w: 12.12, colW: [3.2, 0.9, 3.3, 4.72], rowH: 0.41, border: { type: "solid", pt: 0.5, color: LINE } });

  // 13 ── Impact for AU Bank
  s = frame("Impact for AU Bank", "From an unknown surface to a ranked, evidenced work list", "Why it matters");
  const imp = [
    [fa.FaListAlt, EM, "One live inventory", "Internet-facing assets, APIs and vendors in one place, refreshed on every scan."],
    [fa.FaFilter, AMBER, "Patch effort where it counts", "CVEs that cannot apply are suppressed with a reason, so teams start with what is exploitable."],
    [fa.FaHandshake, CYAN, "Vendor risk with evidence", "Supports reviews under RBI's Master Direction on Outsourcing of IT Services (2023)."],
    [fa.FaClock, RED, "Faster incident response", "The change timeline and evidence trail support CERT-In's 6-hour reporting window."],
  ];
  for (let i = 0; i < 4; i++) {
    const [ic, col, h, b] = imp[i];
    const y = 1.75 + i * 1.22;
    card(s, 0.6, y, 6.6, 1.08);
    await iconDot(s, 0.82, y + 0.24, ic, col, 0.6);
    s.addText(h, T({ x: 1.65, y: y + 0.12, w: 5.4, h: 0.34, fontFace: HF, fontSize: 15, bold: true, valign: "middle" }));
    s.addText(b, T({ x: 1.65, y: y + 0.47, w: 5.4, h: 0.55, fontSize: 12.5, color: MUTED }));
  }
  card(s, 7.5, 1.75, 5.22, 4.74, PANEL2);
  s.addText("Built to fit a bank", T({ x: 7.8, y: 1.92, w: 4.6, h: 0.4, fontFace: HF, fontSize: 16, bold: true, color: EM, valign: "middle" }));
  const fit = [
    ["Safe to run on production. ", "Passive sources plus one GET per host, the same traffic as a browser."],
    ["Scope is enforced. ", "Live discovery is refused for any domain not on the allow-list."],
    ["Auditable and on-premises. ", "Open-source engine, no data leaves the bank."],
    ["Ready for existing workflows. ", "Board PDF and findings CSV for GRC or SIEM import."],
  ];
  s.addText(fit.map(([a, b], i) => [
    { text: a, options: { bold: true, color: INK, bullet: { indent: 16 }, paraSpaceAfter: 10 } },
    { text: b, options: { color: MUTED, breakLine: i < fit.length - 1 } },
  ]).flat(), T({ x: 7.8, y: 2.4, w: 4.65, h: 2.65, fontSize: 13.5 }));
  const rec = await crop("findings-drawer", 1597, 960, 767, 148);
  s.addImage({ data: rec.data, x: 7.8, y: 5.12, w: 4.62, h: 4.62 / rec.ar });
  s.addText("From the console: each finding ends in a recommended action", T({ x: 7.8, y: 6.08, w: 4.62, h: 0.25, fontSize: 10, color: DIM, align: "center" }));
  s.addText("Regulatory references are listed on the closing slide. Outcomes describe intended use; they have not been measured at AU Bank.",
    T({ x: 0.6, y: 6.62, w: 12.1, h: 0.25, fontSize: 10, color: DIM }));

  // 14 ── Roadmap
  s = frame("Roadmap", "What works today, what comes next", "Why it matters");
  const road = [
    ["Built", "Prototype, working today", ["Engine fork with 4 modules and CLI", "Platform with attribution, CVE, vendor, risk, graph and diff engines", "10-page console", "Live ingest of engine-format scans, with diff"], EM],
    ["Next", "Finals build", ["Full live scan on a domain we own", "Engine findings merged into the risk queue", "Scheduled scans, Docker packaging", "CMDB and API-catalogue import"], AMBER],
    ["Pilot", "With AU Bank, authorised scope", ["SSO and role-based access", "SIEM export, vendor-register sync", "Larger CVE knowledge base (13 CVEs today)", "LLM triage summaries from stored evidence"], VIOLET],
  ];
  road.forEach(([h, sub, items, col], i) => {
    const x = 0.6 + i * 2.72;
    card(s, x, 1.75, 2.57, 4.3, PANEL, col);
    chip(s, h.toUpperCase(), x + 0.2, 1.95, 1.1, col, 0.34, 11);
    s.addText(sub, T({ x: x + 0.2, y: 2.4, w: 2.2, h: 0.5, fontSize: 12.5, bold: true }));
    s.addText(items.map((t, j) => ({ text: t, options: { bullet: { indent: 12 }, breakLine: j < items.length - 1, paraSpaceAfter: 7 } })),
      T({ x: x + 0.2, y: 3.0, w: 2.2, h: 2.95, fontSize: 12.5, color: MUTED }));
    if (i < 2) arrowR(s, x + 2.59, 2.12, 0.11, MUTED);
  });
  // concept mock-up (not built)
  const mx = 8.85, mw = 3.87;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: mx, y: 1.75, w: mw, h: 4.3, rectRadius: 0.1, fill: { color: "0F172A" }, line: { color: VIOLET, width: 1.25, dashType: "dash" } });
  chip(s, "ROADMAP / CONCEPT  ·  NOT BUILT", mx + 0.2, 1.93, 3.47, VIOLET, 0.34, 10.5);
  s.addText("AI analyst summary", T({ x: mx + 0.25, y: 2.42, w: 3.4, h: 0.32, fontFace: HF, fontSize: 14, bold: true }));
  chip(s, "P1 94", mx + 0.25, 2.85, 0.75, RED, 0.3, 10.5);
  s.addText("uat-netbanking  ·  CVE-2020-1938", T({ x: mx + 1.1, y: 2.85, w: 2.6, h: 0.3, fontFace: "Consolas", fontSize: 10, color: EM, valign: "middle" }));
  card(s, mx + 0.25, 3.3, 3.37, 1.6, PANEL);
  s.addText("SUMMARY, FROM STORED EVIDENCE ONLY", T({ x: mx + 0.4, y: 3.4, w: 3.1, h: 0.22, fontSize: 8.5, bold: true, color: DIM, charSpacing: 1 }));
  s.addText("A UAT copy of internet banking is reachable from the internet and runs Tomcat 9.0.30 with the AJP port open. This flaw is known to be exploited. Remove internet exposure first, then patch.",
    T({ x: mx + 0.4, y: 3.66, w: 3.1, h: 1.2, fontSize: 11.5, color: MUTED }));
  chip(s, "Create ticket", mx + 0.25, 5.03, 1.6, EM, 0.32, 11);
  chip(s, "Export evidence", mx + 2.02, 5.03, 1.6, CYAN, 0.32, 11);
  s.addText("Illustration of a planned feature. Text is written by hand from the prototype's evidence for this finding.", T({ x: mx + 0.25, y: 5.45, w: 3.4, h: 0.5, fontSize: 9.5, italic: true, color: DIM }));
  s.addText([
    { text: "Known gap today: ", options: { bold: true, color: INK } },
    { text: "the engine has not yet run a full scan end to end on a live domain. The engine log in the demo is a replay of our module logic over synthetic observations.", options: { color: MUTED } },
  ], T({ x: 0.6, y: 6.25, w: 12.12, h: 0.55, fontSize: 12.5, valign: "middle" }));

  // 15 ── Team, credits, sources
  pres.addSection({ title: "Close" });
  s = frame("Team and credits", "SurfaceIQ: see your bank the way attackers do", "Close");
  TEAM.forEach((n, i) => {
    const x = 0.6 + i * 3.08;
    card(s, x, 1.75, 2.88, 1.75);
    const ini = n.split(" ").map((p) => p[0]).join("");
    const col = [EM, CYAN, AMBER, VIOLET][i];
    s.addShape(pres.shapes.OVAL, { x: x + 1.04, y: 1.93, w: 0.8, h: 0.8, fill: { color: col, transparency: 80 }, line: { color: col, width: 1.25 } });
    s.addText(ini, T({ x: x + 1.04, y: 1.93, w: 0.8, h: 0.8, fontFace: HF, fontSize: 18, bold: true, color: col, align: "center", valign: "middle" }));
    s.addText(n, T({ x: x + 0.1, y: 2.88, w: 2.68, h: 0.4, fontFace: HF, fontSize: 15, bold: true, align: "center", valign: "middle" }));
  });
  card(s, 0.6, 3.75, 5.0, 2.9, PANEL2);
  s.addText("Credits and ground rules", T({ x: 0.85, y: 3.9, w: 4.5, h: 0.35, fontFace: HF, fontSize: 14, bold: true, color: EM, valign: "middle" }));
  const cr = [
    "Engine: fork of BBOT 3.1.0 by Black Lantern Security, licensed AGPL-3.0 (github.com/blacklanternsecurity/bbot)",
    "Threat intelligence: NIST NVD (CVSS), FIRST EPSS, CISA KEV",
    "All demo data is a fictional bank. No AU Bank or third-party asset was scanned.",
  ];
  s.addText(cr.map((t, j) => ({ text: t, options: { bullet: { indent: 12 }, breakLine: j < cr.length - 1, paraSpaceAfter: 7 } })),
    T({ x: 0.85, y: 4.32, w: 4.55, h: 2.2, fontSize: 12.5, color: MUTED }));
  card(s, 5.85, 3.75, 6.87, 2.9);
  s.addText("Sources", T({ x: 6.1, y: 3.9, w: 6.3, h: 0.35, fontFace: HF, fontSize: 14, bold: true, color: EM, valign: "middle" }));
  const refs = [
    "Verizon, 2025 Data Breach Investigations Report (third-party involvement in 30% of breaches)",
    "Sansec, polyfill.io supply-chain attack affecting 100,000+ websites, June 2024",
    "Reserve Bank of India, Master Direction on Outsourcing of Information Technology Services, April 2023",
    "CERT-In, Directions under section 70B(6) of the IT Act, 28 April 2022 (6-hour incident reporting)",
    "All other figures are output of the SurfaceIQ prototype on fictional demo data",
  ];
  s.addText(refs.map((t, j) => ({ text: t, options: { bullet: { type: "number" }, breakLine: j < refs.length - 1, paraSpaceAfter: 5 } })),
    T({ x: 6.1, y: 4.32, w: 6.4, h: 2.25, fontSize: 11.5, color: MUTED }));

  const out = path.join(__dirname, "SurfaceIQ_Aureka_UC4.pptx");
  await pres.writeFile({ fileName: out });
  // PowerPoint 2010 rejects ZIP directory entries; repack without them.
  const zip = await JSZip.loadAsync(fs.readFileSync(out));
  const clean = new JSZip();
  for (const [name, f] of Object.entries(zip.files)) if (!f.dir) clean.file(name, await f.async("nodebuffer"), { createFolders: false });
  fs.writeFileSync(out, await clean.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  console.log("wrote", out);
})();
