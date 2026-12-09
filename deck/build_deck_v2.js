// SurfaceIQ — AU Bank Aureka UC4 pitch, v2, in the CloudSecure pitch style
// (white canvas, light-blue panels, heavy condensed caps titles, teal bottom bar).
const pptxgen = require("pptxgenjs");
const React = require("react");
const RDS = require("react-dom/server");
const sharp = require("sharp");
const fa = require("react-icons/fa");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const R = JSON.parse(fs.readFileSync(path.join(ROOT, "data/result.json"), "utf8"));
const S = R.summary;
const SHOT = (n) => path.join(__dirname, "shots", n + ".png");

const BLUE = "1E7FC2", TEAL = "1386B3", PANEL = "DCE9F5", PANEL2 = "EEF4FB", INK = "1F2937", MUTED = "4B5563";
const RED = "DC2626", ORANGE = "EA580C", GREEN = "059669", VIOLET = "7C3AED", NAVY = "0F2A44";
const HFONT = "Impact", BFONT = "Calibri";

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
pres.title = "SurfaceIQ - AU Bank Aureka UC4";
pres.author = "Team Kaali Topi";
pres.theme = { headFontFace: HFONT, bodyFontFace: BFONT };

const W = 13.333;
const T = (o) => ({ isTextBox: true, fontFace: BFONT, margin: 0, ...o });

async function icon(Comp, color, size = 256) {
  const svg = RDS.renderToStaticMarkup(React.createElement(Comp, { color: "#" + color, size: String(size) }));
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  return "image/png;base64," + buf.toString("base64");
}
async function iconDot(s, x, y, Comp, color, d = 0.5) {
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color }, line: { color } });
  s.addImage({ data: await icon(Comp, "FFFFFF"), x: x + d * 0.24, y: y + d * 0.24, w: d * 0.52, h: d * 0.52 });
}

pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: "FFFFFF" },
  objects: [
    { rect: { x: 0, y: 7.3, w: W, h: 0.2, fill: { color: TEAL }, line: { color: TEAL } } },
    { text: { text: "AUREKA", options: { x: 10.75, y: 0.28, w: 2.2, h: 0.34, fontFace: HFONT, fontSize: 20, color: BLUE, align: "right", margin: 0 } } },
    { text: { text: "AU Small Finance Bank · UC4", options: { x: 10.25, y: 0.62, w: 2.7, h: 0.22, fontFace: BFONT, fontSize: 9, color: MUTED, align: "right", margin: 0 } } },
    { text: { text: "SurfaceIQ · Team Kaali Topi", options: { x: 0.45, y: 7.02, w: 4, h: 0.22, fontFace: BFONT, fontSize: 9, color: "9CA3AF", margin: 0 } } },
  ],
  slideNumber: { x: 12.45, y: 7.0, w: 0.5, h: 0.25, fontFace: BFONT, fontSize: 9, color: "9CA3AF", align: "right" },
});

function frame(title, section) {
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: section });
  s.addText(title, T({ x: 0.45, y: 0.3, w: 10, h: 0.75, fontFace: HFONT, fontSize: 32, color: "111111", valign: "middle" }));
  return s;
}
function panel(s, x, y, w, h, head, color = PANEL) {
  s.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color }, line: { color } });
  if (head) s.addText(head, T({ x: x + 0.2, y: y + 0.12, w: w - 0.4, h: 0.42, fontSize: 18, bold: true, color: BLUE, align: "center", valign: "middle" }));
}
// items: string | [boldPrefix, rest]
function bullets(s, items, x, y, w, h, fs = 12, opts = {}) {
  const runs = items.map((it, i) => {
    const last = i === items.length - 1;
    if (Array.isArray(it)) {
      return [
        { text: it[0], options: { bold: true, color: opts.boldColor || INK, bullet: { indent: 14 }, paraSpaceAfter: 5 } },
        { text: it[1], options: { color: MUTED, breakLine: !last } },
      ];
    }
    return [{ text: it, options: { color: MUTED, bullet: { indent: 14 }, paraSpaceAfter: 5, breakLine: !last } }];
  }).flat();
  s.addText(runs, T({ x, y, w, h, fontSize: fs, valign: "top" }));
}
function sub(s, text, x, y, w, color = INK, size = 13) {
  s.addText(text, T({ x, y, w, h: 0.32, fontSize: size, bold: true, color, underline: { style: "sng" } }));
}
function shot(s, name, x, y, w) {
  const h = w / 1.6;
  s.addShape(pres.shapes.RECTANGLE, { x: x - 0.03, y: y - 0.03, w: w + 0.06, h: h + 0.06, fill: { color: "CBD5E1" }, line: { color: "CBD5E1" },
    shadow: { type: "outer", color: "000000", opacity: 0.25, blur: 8, offset: 3, angle: 90 } });
  s.addImage({ path: SHOT(name), x, y, w, h });
  return h;
}
function caption(s, text, x, y, w) {
  s.addText(text, T({ x, y, w, h: 0.3, fontSize: 11, italic: true, color: MUTED, align: "center" }));
}

(async () => {
  let s;

  // 1 ── Title
  pres.addSection({ title: "Intro" });
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Intro" });
  s.addText("AUREKA HACKATHON · AU SMALL FINANCE BANK", T({ x: 0.6, y: 0.45, w: 7, h: 0.3, fontSize: 13, bold: true, color: MUTED, charSpacing: 2 }));
  const logo = await sharp(fs.readFileSync(path.join(ROOT, "frontend/public/logo.svg"))).resize(512, 512).png().toBuffer();
  s.addImage({ data: "image/png;base64," + logo.toString("base64"), x: 0.6, y: 1.3, w: 1.25, h: 1.25 });
  s.addText("SURFACEIQ", T({ x: 2.05, y: 1.25, w: 5.2, h: 1.0, fontFace: HFONT, fontSize: 60, color: "111111", valign: "middle" }));
  s.addText("Know your bank's internet-facing surface and supply chain before attackers do.", T({ x: 2.08, y: 2.2, w: 4.9, h: 0.6, fontSize: 15, color: MUTED }));
  s.addText("USE CASE 4 · EXTERNAL ATTACK SURFACE & THIRD-PARTY SUPPLY-CHAIN INTELLIGENCE", T({ x: 0.6, y: 3.2, w: 6.4, h: 0.7, fontFace: HFONT, fontSize: 19, color: BLUE }));
  s.addText([
    { text: "Engine: ", options: { bold: true, color: INK } },
    { text: "our fork of BBOT (Black Lantern Security, AGPL-3.0) with 4 bank-intelligence modules", options: { color: MUTED, breakLine: true } },
    { text: "Platform: ", options: { bold: true, color: INK } },
    { text: "attribution, CVE applicability, supply-chain paths, risk scoring, monitoring", options: { color: MUTED } },
  ], T({ x: 0.6, y: 4.0, w: 6.3, h: 0.8, fontSize: 12.5 }));
  s.addText("TEAM NAME : KAALI TOPI", T({ x: 0.6, y: 5.25, w: 6, h: 0.45, fontFace: HFONT, fontSize: 22, color: "111111" }));
  s.addText("Simran Raitani  |  Varada Dhapre  |  Janithashri  |  Shubham Sharma  |  Ishan Gupta", T({ x: 0.6, y: 5.75, w: 6.6, h: 0.35, fontSize: 13.5, color: INK }));
  shot(s, "dashboard", 7.35, 1.35, 5.55);
  caption(s, "Working prototype · SurfaceIQ console (synthetic bank)", 7.35, 4.88, 5.55);

  // 2 ── Case study
  pres.addSection({ title: "Problem" });
  s = frame("CASE STUDY: VENDORS ARE THE NEW PERIMETER", "Problem");
  const cases = [
    ["30%", "of breaches involved a third party", "Verizon's 2025 Data Breach Investigations Report: third-party involvement doubled from 15% the year before.", RED, fa.FaHandshake],
    ["100,000+", "websites served a hijacked script", "June 2024: after the polyfill.io CDN domain changed owners, it injected malicious redirects into the sites embedding it.", ORANGE, fa.FaCode],
    ["£20m", "fine for a skimmed payment page", "British Airways, 2018: attackers modified a script on its booking pages and skimmed customers' card details. UK ICO fine, 2020.", VIOLET, fa.FaCreditCard],
  ];
  for (let i = 0; i < 3; i++) {
    const x = 0.45 + i * 4.18, [big, lab, body, col, Ic] = cases[i];
    panel(s, x, 1.3, 3.98, 3.85);
    await iconDot(s, x + 0.25, 1.5, Ic, col, 0.55);
    s.addText(big, T({ x: x + 0.25, y: 2.15, w: 3.5, h: 0.85, fontFace: HFONT, fontSize: 44, color: col }));
    s.addText(lab, T({ x: x + 0.25, y: 3.0, w: 3.5, h: 0.4, fontSize: 15, bold: true, color: INK }));
    s.addText(body, T({ x: x + 0.25, y: 3.45, w: 3.5, h: 1.6, fontSize: 14, color: MUTED, valign: "top" }));
  }
  s.addShape(pres.shapes.RECTANGLE, { x: 0.45, y: 5.4, w: 12.4, h: 1.35, fill: { color: NAVY }, line: { color: NAVY } });
  s.addText([
    { text: "The common thread: ", options: { bold: true, color: "7DD3FC" } },
    { text: "each attack started on an internet-facing asset or a vendor's code that sat outside the victim's own inventory. Annual VAPT and CMDB reviews don't see these assets, and they change daily.", options: { color: "FFFFFF" } },
  ], T({ x: 0.75, y: 5.5, w: 11.8, h: 1.15, fontSize: 15, valign: "middle" }));

  // 3 ── Problem statement
  s = frame("PROBLEM STATEMENT", "Problem");
  panel(s, 0.45, 1.25, 6.1, 4.25, "What a bank cannot see today");
  bullets(s, [
    ["Shadow assets: ", "forgotten campaign sites, vendor-hosted sub-domains and cloud buckets missing from the CMDB"],
    ["Exposed non-production: ", "UAT, QA and dev systems reachable from the internet, often with old software"],
    ["Undocumented APIs: ", "UPI, partner and mobile endpoints outside the API catalogue"],
    ["CVE noise: ", "version-matching scanners flag every CVE in a range, whether it applies or not"],
    ["Vendor blind spots: ", "scripts, DNS, mail and CDN providers that can run code or redirect customers"],
    ["Look-alike domains: ", "KYC and \"account update\" phishing sites that impersonate the bank"],
  ], 0.7, 1.8, 5.65, 3.6, 13.5);
  panel(s, 6.75, 1.25, 6.1, 4.25, "Why it matters to AU Bank");
  bullets(s, [
    ["RBI Master Direction on Outsourcing of IT Services (2023): ", "the bank stays accountable for the risk its IT vendors create"],
    ["RBI Master Direction on IT Governance, Risk, Controls & Assurance (2023): ", "expects a current inventory of IT assets"],
    ["CERT-In Directions (April 2022): ", "cyber incidents must be reported within 6 hours"],
    ["DPDP Act 2023: ", "penalties of up to ₹250 crore for failing to protect personal data"],
    ["Customer trust: ", "a digital-first bank's netbanking, UPI and video-KYC journeys are its storefront"],
  ], 7.0, 1.8, 5.65, 3.6, 13.5);
  s.addText("UC4 asks for six capabilities in one platform:", T({ x: 0.45, y: 5.68, w: 8, h: 0.3, fontSize: 13, bold: true, color: INK }));
  const tasks = ["1 Discover & attribute", "2 Classify env. & APIs", "3 Tech & CVE mapping", "4 Third-party supply chain", "5 Prioritise & monitor", "6 Dashboard & graph"];
  tasks.forEach((t, i) => {
    const x = 0.45 + i * 2.08;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 6.08, w: 1.96, h: 0.55, rectRadius: 0.08, fill: { color: BLUE }, line: { color: BLUE } });
    s.addText(t, T({ x, y: 6.08, w: 1.96, h: 0.55, fontSize: 11.5, bold: true, color: "FFFFFF", align: "center", valign: "middle" }));
  });

  // 4 ── Proposed solution overview
  pres.addSection({ title: "Solution" });
  s = frame("PROPOSED SOLUTION & ARCHITECTURE", "Solution");
  s.addText("Like CloudSecure built on proven open-source scanners, SurfaceIQ starts from a recon engine the security community already trusts, then adds the bank-specific intelligence it lacks.",
    T({ x: 0.45, y: 1.12, w: 12.4, h: 0.55, fontSize: 14, color: MUTED }));
  const layers = [
    ["Discovery Engine", "BBOT fork · `surfaceiq` CLI", fa.FaSatelliteDish, BLUE, ["100+ recursive OSINT modules: CT logs, passive DNS, ASN, TLS SANs", "Preset `surfaceiq`: safe modules only; invasive, loud and port-scan modules excluded", "4 new modules: siq_fingerprint, siq_cve_intel, siq_env_classifier, siq_supply_chain", "Output module streams events to the platform"]],
    ["Intelligence Core", "Python · FastAPI", fa.FaBrain, TEAL, ["Attribution model (9 signals) → owned / shadow / look-alike", "Naive Bayes environment classifier (6 classes)", "CVE applicability: NVD CVSS × FIRST EPSS × CISA KEV × preconditions", "Vendor risk + explainable risk score 0-100"]],
    ["Visualisation & Monitoring", "React · Tailwind · Recharts", fa.FaChartPie, VIOLET, ["Console forked from CloudSecure's UI", "Attack-surface graph with attack paths and blast radius", "Hash-based change diff: alert on new risk, not noise", "Board PDF, CSV and CERT-In evidence exports"]],
  ];
  for (let i = 0; i < 3; i++) {
    const x = 0.45 + i * 4.18, [h, st, Ic, col, items] = layers[i];
    panel(s, x, 1.85, 3.98, 4.9);
    await iconDot(s, x + 0.25, 2.05, Ic, col, 0.6);
    s.addText(h, T({ x: x + 1.0, y: 2.03, w: 2.85, h: 0.38, fontSize: 18, bold: true, color: col }));
    s.addText(st, T({ x: x + 1.0, y: 2.4, w: 2.85, h: 0.3, fontSize: 11, color: MUTED }));
    bullets(s, items, x + 0.25, 2.95, 3.5, 3.7, 15);
  }

  // 5 ── Discovery engine
  s = frame("LAYER 1 · DISCOVERY ENGINE (BBOT FORK)", "Solution");
  panel(s, 0.45, 1.2, 7.0, 5.55, "Implementation");
  sub(s, "Fork, rebrand, extend", 0.7, 1.75, 6.5, TEAL);
  bullets(s, [
    ["CLI rebranded: ", "`surfaceiq -t <domain> -p surfaceiq` (banner, entry point, flag `surfaceiq`), with BBOT credited"],
    ["siq_fingerprint: ", "HTTP_RESPONSE → TECHNOLOGY with version, evidence and confidence (headers, cookies, body banners)"],
    ["siq_cve_intel: ", "TECHNOLOGY → FINDING only when the CVE plausibly applies; suppressed CVEs carry the reason"],
    ["siq_env_classifier: ", "labels Prod / UAT / QA / Dev / Test / Sandbox and flags exposed non-prod"],
    ["siq_supply_chain: ", "vendors from CNAME, NS, MX, SPF, TXT and page scripts"],
    ["output/surfaceiq: ", "NDJSON + POST to the platform's /api/ingest"],
  ], 0.7, 2.1, 6.55, 3.0, 13);
  sub(s, "Design principles", 0.7, 5.05, 6.5, TEAL);
  bullets(s, ["Passive-first: one GET per host, same traffic as a browser", "Allow-listed scope only; the API refuses unauthorised domains", "Every event keeps its evidence and source module"], 0.7, 5.4, 6.55, 1.3, 13);
  panel(s, 7.65, 1.2, 5.2, 5.55, "Tech stack");
  const ts = [
    ["Engine", "BBOT 3.1 (Python, asyncio) · AGPL-3.0"],
    ["Passive sources", "crt.sh, CertSpotter, OTX, HackerTarget, RapidDNS, ASN"],
    ["Active (safe)", "http (single GET), sslcert, baddns (dangling CNAME)"],
    ["Threat intel", "NVD CVSS · FIRST EPSS · CISA KEV (refreshed daily)"],
    ["Runtime", "Linux / WSL, Docker-ready; scheduled scans via cron"],
    ["Output", "NDJSON events → SurfaceIQ platform"],
  ];
  ts.forEach(([k, v], i) => {
    const y = 1.8 + i * 0.8;
    s.addText(k, T({ x: 7.9, y, w: 4.7, h: 0.3, fontSize: 13, bold: true, color: INK }));
    s.addText(v, T({ x: 7.9, y: y + 0.3, w: 4.7, h: 0.4, fontSize: 11.5, color: MUTED }));
  });

  // 6 ── Intelligence core
  s = frame("LAYER 2 · INTELLIGENCE CORE (AI / ML)", "Solution");
  const core = [
    ["Asset attribution", fa.FaFingerprint, "Logistic model over 9 signals: certificate org, shared SANs, analytics and tag IDs, favicon hash, ASN, WHOIS, cloud inventory, naming, links. Output: owned / likely / look-alike / unrelated, with confidence and the evidence behind it. Shadow = attributed but missing from the CMDB."],
    ["Environment classifier", fa.FaLayerGroup, "Multinomial Naive Bayes over host name, title, headers and certificate tokens. Six classes with confidence and the tokens that drove the decision. Non-production inherits its production twin's criticality."],
    ["CVE applicability", fa.FaBug, "P(applies) = P(version) × P(detection) × Π P(precondition) × distro-backport factor. Verdicts: applies / likely / possible / suppressed, each with written reasons. CISA KEV raises the floor only when the CVE applies."],
    ["Risk & supply-chain scoring", fa.FaBalanceScale, "Risk = 100 × (0.25 severity + 0.25 exploitability + 0.20 exposure + 0.20 criticality + 0.10) × (0.6 + 0.4 confidence). Vendor risk = category × access mechanism × dependent-asset criticality × concentration."],
  ];
  for (let i = 0; i < 4; i++) {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 0.45 + col * 6.3, y = 1.2 + row * 2.85, [h, Ic, body] = core[i];
    panel(s, x, y, 6.1, 2.65);
    await iconDot(s, x + 0.25, y + 0.22, Ic, [BLUE, TEAL, RED, VIOLET][i], 0.55);
    s.addText(h, T({ x: x + 0.95, y: y + 0.27, w: 4.9, h: 0.45, fontSize: 18, bold: true, color: BLUE, valign: "middle" }));
    s.addText(body, T({ x: x + 0.25, y: y + 0.9, w: 5.6, h: 1.65, fontSize: 15, color: MUTED, valign: "top" }));
  }

  // 7 ── System architecture diagram
  s = frame("SYSTEM ARCHITECTURE", "Solution");
  const box = (x, y, w, h, title, lines, col) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color: "FFFFFF" }, line: { color: col, width: 1.75 } });
    s.addShape(pres.shapes.RECTANGLE, { x: x + 0.02, y: y + 0.02, w: w - 0.04, h: 0.42, fill: { color: col }, line: { color: col } });
    s.addText(title, T({ x, y: y + 0.02, w, h: 0.42, fontSize: 12.5, bold: true, color: "FFFFFF", align: "center", valign: "middle" }));
    s.addText(lines.join("\n"), T({ x: x + 0.12, y: y + 0.52, w: w - 0.24, h: h - 0.6, fontSize: 10.5, color: INK, valign: "top", paraSpaceAfter: 2 }));
  };
  const arrow = (x1, y1, x2, y2, label) => {
    const back = x2 < x1;
    s.addShape(pres.shapes.LINE, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1),
      line: { color: "64748B", width: 1.5, [back ? "beginArrowType" : "endArrowType"]: "triangle" } });
    if (label) s.addText(label, T({ x: Math.min(x1, x2) - 0.2, y: Math.min(y1, y2) - 0.28, w: Math.abs(x2 - x1) + 0.4, h: 0.25, fontSize: 9, italic: true, color: MUTED, align: "center" }));
  };
  panel(s, 0.45, 1.15, 12.4, 5.75, null, PANEL2);
  box(0.7, 1.45, 2.3, 1.55, "Scope", ["Authorised seed domains", "AUTHORISED_TARGETS allow-list", "CMDB + API catalogue"], NAVY);
  box(0.7, 3.35, 2.3, 1.9, "Internet sources", ["CT logs, passive DNS", "ASN / WHOIS", "TLS certificates", "One GET per web root"], "475569");
  box(3.55, 1.45, 2.9, 3.8, "SurfaceIQ Engine (BBOT fork)", ["Recursive event graph", "DNS_NAME → IP → URL → HTTP_RESPONSE", "", "siq_fingerprint → TECHNOLOGY", "siq_cve_intel → FINDING", "siq_env_classifier → FINDING", "siq_supply_chain → FINDING", "baddns → takeover risk", "", "output: surfaceiq (NDJSON)"], BLUE);
  box(7.0, 1.45, 2.9, 3.8, "Intelligence Platform", ["bbot_bridge: events → observations", "Attribution model", "Environment classifier", "API inventory vs catalogue", "CVE applicability + intel cache", "Exposure checks", "Risk scoring · attack paths", "Graph (networkx) · blast radius", "Change diff (SHA-256 hashing)"], TEAL);
  box(10.45, 1.45, 2.15, 1.75, "Threat intel", ["NVD CVSS", "FIRST EPSS", "CISA KEV", "refreshed daily"], ORANGE);
  box(10.45, 3.5, 2.15, 1.75, "Consumers", ["SOC / CISO console", "Board PDF · CSV", "CERT-In evidence", "SIEM (roadmap)"], VIOLET);
  arrow(3.0, 2.2, 3.55, 2.2, "seeds");
  arrow(3.0, 4.3, 3.55, 4.3, "passive");
  arrow(6.45, 3.35, 7.0, 3.35, "/api/ingest");
  arrow(10.45, 2.35, 9.9, 2.35, "");
  arrow(9.9, 4.35, 10.45, 4.35, "REST");
  s.addShape(pres.shapes.RECTANGLE, { x: 0.7, y: 5.55, w: 11.9, h: 1.1, fill: { color: "FFFFFF" }, line: { color: "CBD5E1" } });
  s.addText([
    { text: "Reused from CloudSecure: ", options: { bold: true, color: BLUE } },
    { text: "React console and graph canvas, config hashing for change detection, rate-limit throttling, and the open-source-engine-plus-platform design.  ", options: { color: INK } },
    { text: "New for UC4: ", options: { bold: true, color: TEAL } },
    { text: "the BBOT fork and its 4 modules, attribution, environment, CVE-applicability and supply-chain models, attack paths, API inventory.", options: { color: INK } },
  ], T({ x: 0.9, y: 5.6, w: 11.5, h: 1.0, fontSize: 12, valign: "middle" }));

  // 8 ── Coverage of UC4 evaluation criteria
  s = frame("UC4 COVERAGE & EVALUATION MAPPING", "Solution");
  const rows = [
    ["Criterion", "Weight", "How SurfaceIQ delivers it", "Shown in demo"],
    ["Asset discovery", "15%", "BBOT passive sources (CT, DNS, ASN, TLS) + recursive pivots", `${S.assets_discovered} hosts from 1 seed`],
    ["Attribution", "10%", "9-signal model with confidence and evidence; shadow + look-alike", `${S.shadow_assets} shadow, ${S.lookalikes} look-alike`],
    ["Web / API inventory", "10%", "REST / SOAP / GraphQL, auth, diff against the API catalogue", `${S.shadow_apis} of ${S.apis} APIs undocumented`],
    ["Environment classification", "5%", "Naive Bayes, 6 classes, driver tokens", `${S.non_prod_exposed} non-prod exposed`],
    ["Technology detection", "10%", "siq_fingerprint: versions from headers, banners, cookies", "evidence per technology"],
    ["CVE mapping", "10%", "Live NVD + EPSS + KEV; applicability model; backports", `${S.cve_candidates} candidates → ${S.cve_suppressed} suppressed`],
    ["Third-party risk", "10%", "CNAME / NS / MX / SPF / TXT / scripts → vendor risk + paths", `${S.third_parties} vendors scored`],
    ["Risk prioritisation", "10%", "Explainable 0-100 with breakdown; KEV floor", `${S.p1} P1 · ${S.p2} P2`],
    ["AI / ML innovation", "10%", "Attribution, NB classifier, probabilistic CVE applicability", "confidence on every finding"],
    ["Monitoring + dashboard", "5% + 5%", "Hash diff, new-risk alerts; graph, risk queue, reports", `${S.changes} changes → ${S.new_findings} new risks`],
  ];
  s.addTable(rows.map((r, i) => r.map((c, j) => ({ text: c, options: {
    bold: i === 0 || j === 0, color: i === 0 ? "FFFFFF" : j === 1 ? BLUE : j === 3 ? TEAL : INK,
    fill: { color: i === 0 ? BLUE : i % 2 ? PANEL : "FFFFFF" }, fontSize: i === 0 ? 12 : 11.5, fontFace: BFONT, valign: "middle",
  } }))), { x: 0.45, y: 1.2, w: 12.4, colW: [2.6, 1.1, 5.6, 3.1], rowH: 0.5, border: { type: "solid", pt: 0.5, color: "C7D7EA" } });

  // 9 ── UVP wheel
  s = frame("UNIQUE VALUE PROPOSITION", "Solution");
  const cx = 6.67, cy = 4.05;
  s.addShape(pres.shapes.OVAL, { x: cx - 2.55, y: cy - 2.55, w: 5.1, h: 5.1, fill: { color: PANEL }, line: { color: PANEL } });
  s.addShape(pres.shapes.OVAL, { x: cx - 1.25, y: cy - 1.25, w: 2.5, h: 2.5, fill: { color: BLUE }, line: { color: "FFFFFF", width: 3 } });
  s.addText([{ text: "SurfaceIQ", options: { fontFace: HFONT, fontSize: 24, breakLine: true } }, { text: "attacker's view, bank's context", options: { fontSize: 11 } }],
    T({ x: cx - 1.15, y: cy - 0.6, w: 2.3, h: 1.2, color: "FFFFFF", align: "center", valign: "middle" }));
  const uvp = [
    ["Explainable, not a black box", "Every finding shows evidence, confidence and the score breakdown", fa.FaSearchPlus],
    ["Fewer false positives", "CVE applicability suppresses what can't apply, with the reason", fa.FaFilter],
    ["Supply chain built in", "Vendors that run code, own DNS or read mail, with attack paths", fa.FaLink],
    ["Safe by design", "Passive-first, allow-listed scope, safe-only engine modules", fa.FaShieldAlt],
    ["Open-source engine", "Community-tested BBOT core; no lock-in, auditable, on-prem", fa.FaCodeBranch],
    ["Made for Indian banks", "Evidence for RBI outsourcing, IT governance and CERT-In 6-hour reporting", fa.FaUniversity],
  ];
  for (let i = 0; i < 6; i++) {
    const a = (-90 + i * 60) * Math.PI / 180;
    const ix = cx + Math.cos(a) * 1.9 - 0.3, iy = cy + Math.sin(a) * 1.9 - 0.3;
    await iconDot(s, ix, iy, uvp[i][2], [BLUE, TEAL, VIOLET, GREEN, ORANGE, RED][i], 0.6);
    const left = Math.cos(a) < -0.1, right = Math.cos(a) > 0.1;
    const tx = right ? cx + 2.75 : left ? cx - 2.75 - 3.4 : cx - 1.7;
    const ty = i === 0 ? 1.05 : i === 3 ? 6.62 - 0.15 : cy + Math.sin(a) * 2.1 - 0.45;
    if (i === 0 || i === 3) {
      s.addText([{ text: uvp[i][0] + "  ", options: { bold: true, color: BLUE } }, { text: uvp[i][1], options: { color: MUTED } }],
        T({ x: i === 0 ? cx + 0.5 : cx + 0.5, y: i === 0 ? 1.15 : 6.25, w: 5.0, h: 0.6, fontSize: 12, valign: "middle" }));
    } else {
      s.addText([{ text: uvp[i][0], options: { bold: true, color: BLUE, breakLine: true, fontSize: 14 } }, { text: uvp[i][1], options: { color: MUTED } }],
        T({ x: tx, y: ty, w: 3.4, h: 0.9, fontSize: 12, align: left ? "right" : "left", valign: "middle" }));
    }
  }

  // 10 ── Market opportunity
  pres.addSection({ title: "Market" });
  s = frame("MARKET OPPORTUNITY", "Market");
  const mk = [
    ["Global attack-surface management", "US$14.7 B", "by 2034 · 30.6% CAGR (2026-34)", "Polaris Market Research"],
    ["Asia-Pacific ASM growth", "31.6%", "CAGR 2024-2031", "KBV Research via ResearchAndMarkets"],
    ["Breaches with a third party", "30%", "doubled from 15% a year earlier", "Verizon DBIR 2025"],
  ];
  mk.forEach(([h, v, d, src], i) => {
    const x = 0.75 + i * 4.1;
    panel(s, x, 1.25, 3.75, 2.15);
    s.addText(h, T({ x: x + 0.15, y: 1.38, w: 3.45, h: 0.5, fontSize: 15, bold: true, color: INK, align: "center" }));
    s.addText(v, T({ x: x + 0.15, y: 1.88, w: 3.45, h: 0.7, fontFace: HFONT, fontSize: 34, color: BLUE, align: "center" }));
    s.addText(d, T({ x: x + 0.15, y: 2.6, w: 3.45, h: 0.3, fontSize: 12, bold: true, color: INK, align: "center" }));
    s.addText(src, T({ x: x + 0.15, y: 2.95, w: 3.45, h: 0.3, fontSize: 10, italic: true, color: MUTED, align: "center" }));
  });
  s.addText("Who needs it first: regulated Indian financial institutions with large digital estates and many vendors", T({ x: 0.45, y: 3.7, w: 12.4, h: 0.35, fontSize: 15, bold: true, color: INK }));
  const seg = [
    ["Banks & SFBs", "RBI outsourcing + IT governance directions", "Primary", fa.FaUniversity],
    ["NBFCs & fintech", "UPI, lending and KYC APIs; many SaaS vendors", "Primary", fa.FaMobileAlt],
    ["Insurers", "IRDAI cyber guidelines; agent and partner portals", "Secondary", fa.FaUmbrella],
    ["Payment & capital-market firms", "SEBI CSCRF; exposed trading & payment APIs", "Secondary", fa.FaChartLine],
    ["MSSPs", "Multi-tenant EASM for their BFSI clients", "Channel", fa.FaUsers],
  ];
  for (let i = 0; i < 5; i++) {
    const x = 0.45 + i * 2.5, [h, d, tag, Ic] = seg[i];
    panel(s, x, 4.2, 2.35, 2.45, null, PANEL2);
    s.addImage({ data: await icon(Ic, BLUE), x: x + 0.95, y: 4.35, w: 0.45, h: 0.45 });
    s.addText(h, T({ x: x + 0.1, y: 4.9, w: 2.15, h: 0.5, fontSize: 13, bold: true, color: INK, align: "center", valign: "middle" }));
    s.addText(d, T({ x: x + 0.1, y: 5.4, w: 2.15, h: 0.65, fontSize: 10.5, color: MUTED, align: "center" }));
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.62, y: 6.13, w: 1.1, h: 0.32, rectRadius: 0.1, fill: { color: tag === "Primary" ? BLUE : "94A3B8" }, line: { color: "FFFFFF" } });
    s.addText(tag, T({ x: x + 0.62, y: 6.13, w: 1.1, h: 0.32, fontSize: 10, bold: true, color: "FFFFFF", align: "center", valign: "middle" }));
  }

  // 11 ── Benchmark + pricing
  s = frame("COMPETITIVE BENCHMARKING & PRICING", "Market");
  const Y = "●", P = "◐", N = "○";
  const bench = [
    ["Capability", "Open-source recon (BBOT, Amass)", "Global EASM suites", "Security-rating vendors", "SurfaceIQ"],
    ["Passive asset discovery", Y, Y, P, Y],
    ["Attribution with confidence + evidence", N, P, P, Y],
    ["CVE applicability (suppresses false positives)", N, P, N, Y],
    ["Supply-chain attack paths (scripts, DNS, mail)", N, P, P, Y],
    ["Explainable risk score", N, P, P, Y],
    ["Indian regulatory evidence (RBI, CERT-In)", N, N, N, Y],
    ["Self-hosted, open engine, no lock-in", Y, N, N, Y],
  ];
  s.addTable(bench.map((r, i) => r.map((c, j) => ({ text: c, options: {
    bold: i === 0 || j === 0 || j === 4, color: i === 0 ? "FFFFFF" : j === 4 ? GREEN : j === 0 ? INK : "475569",
    fill: { color: i === 0 ? (j === 4 ? TEAL : BLUE) : j === 4 ? "E6F4F1" : i % 2 ? PANEL : "FFFFFF" },
    fontSize: i === 0 ? 11 : j === 0 ? 11 : 15, align: j === 0 ? "left" : "center", valign: "middle", fontFace: BFONT,
  } }))), { x: 0.45, y: 1.2, w: 7.9, colW: [2.9, 1.25, 1.25, 1.25, 1.25], rowH: [0.62, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], border: { type: "solid", pt: 0.5, color: "C7D7EA" } });
  s.addText("● full   ◐ partial / varies by product   ○ not a focus.  Categories, not named vendors: capabilities differ by product and edition.", T({ x: 0.45, y: 5.4, w: 7.9, h: 0.5, fontSize: 10, italic: true, color: MUTED }));
  panel(s, 8.6, 1.2, 4.25, 5.5, "Indicative pricing (annual)");
  const tiers = [
    ["Community", "Free", "Open-source engine + CLI, single domain, JSON / CSV output"],
    ["Bank", "per monitored root domain", "Console, daily monitoring, CVE + supply-chain intelligence, reports"],
    ["Enterprise / MSSP", "custom", "On-prem, SSO / RBAC, SIEM + ticketing, multi-tenant, regulatory packs"],
  ];
  tiers.forEach(([n, p, d], i) => {
    const y = 1.85 + i * 1.55;
    s.addShape(pres.shapes.RECTANGLE, { x: 8.8, y, w: 3.85, h: 1.4, fill: { color: "FFFFFF" }, line: { color: i === 1 ? BLUE : "C7D7EA", width: i === 1 ? 2 : 0.75 } });
    s.addText(n, T({ x: 8.95, y: y + 0.1, w: 2.2, h: 0.35, fontSize: 14, bold: true, color: INK }));
    s.addText(p, T({ x: 10.9, y: y + 0.1, w: 1.65, h: 0.35, fontSize: 11, bold: true, color: BLUE, align: "right" }));
    s.addText(d, T({ x: 8.95, y: y + 0.5, w: 3.6, h: 0.8, fontSize: 11, color: MUTED, valign: "top" }));
  });

  // 12-14 ── MVP demonstration
  pres.addSection({ title: "MVP" });
  s = frame("MVP DEMONSTRATION · ENGINE → DASHBOARD", "MVP");
  shot(s, "scan", 0.45, 1.25, 6.1);
  caption(s, "`surfaceiq -t nimbussfb.example -p surfaceiq`: engine modules streaming events", 0.45, 5.15, 6.1);
  shot(s, "dashboard", 6.75, 1.25, 6.1);
  caption(s, "Dashboard: attributed assets, P1 risks, KEV-applicable CVEs, vendors, changes", 6.75, 5.15, 6.1);
  s.addText(`Demo target is a fictional bank (Nimbus Small Finance Bank, nimbussfb.example): ${S.assets_discovered} hosts, ${S.findings} findings, ${S.p1} P1. No AU Bank asset was scanned.`,
    T({ x: 0.45, y: 5.65, w: 12.4, h: 0.5, fontSize: 13, bold: true, color: INK, align: "center" }));

  s = frame("MVP DEMONSTRATION · ATTACK GRAPH & ASSETS", "MVP");
  shot(s, "graph", 0.45, 1.25, 6.1);
  caption(s, "Attack-surface graph: asset → tech → CVE → vendor, ranked attack paths", 0.45, 5.15, 6.1);
  shot(s, "assets", 6.75, 1.25, 6.1);
  caption(s, "Attribution: confidence, evidence and model features per asset", 6.75, 5.15, 6.1);
  bullets(s, R.attack_paths.slice(0, 3).map((p) => [`Score ${p.score}: `, p.chain.map((c) => c.replace(".nimbussfb.example", "").replace(/ \(may.*$/, "")).join(" → ")]), 0.6, 5.6, 12.2, 1.2, 12);

  s = frame("MVP DEMONSTRATION · CVE & SUPPLY CHAIN", "MVP");
  shot(s, "vulnerabilities", 0.45, 1.25, 6.1);
  caption(s, `CVE applicability: ${S.cve_candidates} candidates, ${S.cve_suppressed} suppressed with reasons, ${S.cve_kev_applicable} KEV-applicable`, 0.45, 5.15, 6.1);
  shot(s, "supply-chain", 6.75, 1.25, 6.1);
  caption(s, `Supply chain: ${S.third_parties} vendors scored; payment-gateway script on netbanking is top risk`, 6.75, 5.15, 6.1);
  s.addText("Live threat intel: NVD CVSS, FIRST EPSS and the CISA KEV catalogue are fetched and cached; e.g. CVE-2021-41773 (Apache path traversal) has EPSS 0.9999 and is on KEV.",
    T({ x: 0.45, y: 5.65, w: 12.4, h: 0.6, fontSize: 12.5, color: INK, align: "center" }));

  s = frame("MVP DEMONSTRATION · MONITORING & RISK QUEUE", "MVP");
  shot(s, "monitoring", 0.45, 1.25, 6.1);
  caption(s, `Change monitoring: ${R.changes.unchanged_assets} of ${R.changes.assets_compared} assets skipped by hash; ${S.new_findings} new risks since yesterday`, 0.45, 5.15, 6.1);
  shot(s, "findings", 6.75, 1.25, 6.1);
  caption(s, "Risk queue: one ranked list with evidence, confidence and NEW tags", 6.75, 5.15, 6.1);
  s.addText("New since the last scan: a dangling CNAME (sub-domain takeover), a new look-alike KYC domain and an undocumented /v2/upi endpoint.",
    T({ x: 0.45, y: 5.65, w: 12.4, h: 0.6, fontSize: 12.5, color: INK, align: "center" }));

  // 16 ── Responsible by design
  s = frame("SAFE & RESPONSIBLE BY DESIGN", "MVP");
  const safe = [
    ["Authorised scope only", "Live discovery is refused (HTTP 403) for any domain not in AUTHORISED_TARGETS.", fa.FaLock],
    ["Passive-first engine", "Preset requires BBOT's `safe` flag and excludes invasive, loud and port-scan modules.", fa.FaShieldAlt],
    ["No exploitation", "Applicability is inferred from observed evidence; nothing is sent to test a vulnerability.", fa.FaBan],
    ["Synthetic demo data", "The prototype runs on a fictional bank; no AU Bank or third-party asset was scanned.", fa.FaFlask],
    ["Evidence + confidence", "Every finding states what was seen, where and how sure we are, for audit and appeal.", fa.FaClipboardCheck],
    ["Open licence honoured", "The engine stays open source under AGPL-3.0, with BBOT credited in the CLI banner.", fa.FaBalanceScale],
  ];
  for (let i = 0; i < 6; i++) {
    const col = i % 3, row = Math.floor(i / 3), x = 0.45 + col * 4.18, y = 1.25 + row * 2.75, [h, d, Ic] = safe[i];
    panel(s, x, y, 3.98, 2.5);
    await iconDot(s, x + 0.25, y + 0.25, Ic, [BLUE, TEAL, RED, VIOLET, GREEN, ORANGE][i], 0.6);
    s.addText(h, T({ x: x + 1.0, y: y + 0.3, w: 2.85, h: 0.5, fontSize: 16, bold: true, color: BLUE, valign: "middle" }));
    s.addText(d, T({ x: x + 0.25, y: y + 1.05, w: 3.5, h: 1.3, fontSize: 16, color: MUTED, valign: "top" }));
  }

  // 17 ── Roadmap
  pres.addSection({ title: "Roadmap" });
  s = frame("ROADMAP & FUTURE SCOPE", "Roadmap");
  const phases = [
    ["Phase 1 · Idea (now)", "Prototype", ["BBOT fork + 4 SurfaceIQ modules", "Intelligence core with all 6 UC4 tasks", "Console on synthetic bank", "Live passive discovery behind allow-list"], BLUE],
    ["Phase 2 · Build", "Pilot-ready", ["Live runs on AU Bank-authorised domains", "Scheduled scans + alert routing (email, SIEM)", "CMDB & API-gateway connectors", "Analyst feedback to retrain attribution"], TEAL],
    ["Phase 3 · Pilot", "With AU Bank", ["Vendor register sync; RBI outsourcing evidence", "CERT-In incident evidence packs", "SSO / RBAC, on-prem deployment", "LLM triage summaries over the evidence trail"], VIOLET],
    ["Phase 4 · Scale", "Product", ["Multi-tenant for NBFCs, insurers, MSSPs", "Brand-protection takedown workflow", "Code-repo & mobile-app surface", "Contribute modules back upstream"], GREEN],
  ];
  s.addShape(pres.shapes.LINE, { x: 0.8, y: 1.6, w: 11.8, h: 0, line: { color: "94A3B8", width: 2, dashType: "dash" } });
  for (let i = 0; i < 4; i++) {
    const x = 0.45 + i * 3.13, [h, st, items, col] = phases[i];
    s.addShape(pres.shapes.OVAL, { x: x + 1.3, y: 1.38, w: 0.45, h: 0.45, fill: { color: col }, line: { color: "FFFFFF", width: 2 } });
    s.addText(String(i + 1), T({ x: x + 1.3, y: 1.38, w: 0.45, h: 0.45, fontSize: 14, bold: true, color: "FFFFFF", align: "center", valign: "middle" }));
    panel(s, x, 2.05, 2.95, 4.65);
    s.addShape(pres.shapes.RECTANGLE, { x, y: 2.05, w: 2.95, h: 0.08, fill: { color: col }, line: { color: col } });
    s.addText(h, T({ x: x + 0.2, y: 2.25, w: 2.6, h: 0.4, fontSize: 15, bold: true, color: col }));
    s.addText(st, T({ x: x + 0.2, y: 2.65, w: 2.6, h: 0.3, fontSize: 11, italic: true, color: MUTED }));
    bullets(s, items, x + 0.2, 3.1, 2.6, 3.5, 14.5);
  }

  // 18 ── Expected outcomes + innovation
  s = frame("EXPECTED OUTCOMES & INNOVATION", "Roadmap");
  panel(s, 0.45, 1.2, 5.4, 5.55, "Expected outcomes for AU Bank");
  bullets(s, [
    ["One live inventory ", "of every internet-facing asset, API and vendor, refreshed daily"],
    ["Shadow and non-prod exposure ", "found before attackers find it"],
    ["Patch effort on what applies: ", "CVEs that cannot apply are suppressed with a reason"],
    ["Vendor risk you can evidence ", "for RBI outsourcing reviews and audits"],
    ["Faster incident reporting: ", "change timeline and evidence support CERT-In's 6-hour window"],
    ["Phishing look-alikes ", "flagged for takedown early"],
  ], 0.7, 1.8, 4.95, 4.8, 16);
  const inn = [
    ["Innovation", "What is new"],
    ["Engine-as-a-base", "Production recon engine forked and extended with bank-intelligence modules, not rebuilt"],
    ["Probabilistic CVE applicability", "Version × detection × preconditions × backports, with written reasons"],
    ["Explainable attribution", "Confidence plus the signals behind it, separating owned, shadow and look-alike"],
    ["Supply-chain attack paths", "Vendor → mechanism (script, DNS, mail) → bank asset → customer impact"],
    ["Blast radius", "Shared certificates and infrastructure link a weak dev host to netbanking"],
    ["Noise-free monitoring", "Hash-skip unchanged assets; alert only on new risk"],
  ];
  s.addTable(inn.map((r, i) => r.map((c, j) => ({ text: c, options: {
    bold: i === 0 || j === 0, color: i === 0 ? "FFFFFF" : j === 0 ? BLUE : INK,
    fill: { color: i === 0 ? BLUE : i % 2 ? PANEL : "FFFFFF" }, fontSize: i === 0 ? 13 : 13, valign: "middle", fontFace: BFONT,
  } }))), { x: 6.05, y: 1.2, w: 6.8, colW: [2.4, 4.4], rowH: 0.78, border: { type: "solid", pt: 0.5, color: "C7D7EA" } });

  // 19 ── References
  s = frame("REFERENCES", "Roadmap");
  const refs = [
    "BBOT, Black Lantern Security, github.com/blacklanternsecurity/bbot (AGPL-3.0), version 3.1.0",
    "Verizon, 2025 Data Breach Investigations Report: third-party involvement in 30% of breaches",
    "Sansec / public reporting, polyfill.io supply-chain attack affecting 100,000+ websites, June 2024",
    "UK Information Commissioner's Office, British Airways penalty notice (£20m), October 2020",
    "Reserve Bank of India, Master Direction on Outsourcing of Information Technology Services, April 2023",
    "Reserve Bank of India, Master Direction on IT Governance, Risk, Controls and Assurance Practices, November 2023",
    "CERT-In, Directions under section 70B(6) of the IT Act, 28 April 2022 (6-hour incident reporting)",
    "Digital Personal Data Protection Act, 2023 (Government of India)",
    "NIST National Vulnerability Database (CVSS) · FIRST Exploit Prediction Scoring System (EPSS) · CISA Known Exploited Vulnerabilities catalogue",
    "Polaris Market Research, Attack Surface Management Market report · KBV Research, Asia Pacific Attack Surface Management Market (via ResearchAndMarkets)",
  ];
  panel(s, 0.45, 1.2, 12.4, 5.55);
  s.addText(refs.map((r, i) => ({ text: r, options: { bullet: { type: "number" }, breakLine: i < refs.length - 1, paraSpaceAfter: 7 } })),
    T({ x: 0.75, y: 1.45, w: 11.8, h: 5.1, fontSize: 15, color: INK, valign: "top" }));

  // 20 ── Thank you
  pres.addSection({ title: "Close" });
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Close" });
  s.addImage({ data: "image/png;base64," + logo.toString("base64"), x: 5.92, y: 1.3, w: 1.5, h: 1.5 });
  s.addText("THANK YOU", T({ x: 0.5, y: 3.0, w: 12.33, h: 1.1, fontFace: HFONT, fontSize: 64, color: "111111", align: "center" }));
  s.addText("SurfaceIQ · Team Kaali Topi", T({ x: 0.5, y: 4.15, w: 12.33, h: 0.5, fontFace: HFONT, fontSize: 22, color: BLUE, align: "center" }));
  s.addText("Know your bank's internet-facing surface and supply chain before attackers do.", T({ x: 0.5, y: 4.75, w: 12.33, h: 0.4, fontSize: 15, color: MUTED, align: "center" }));

  const out = path.join(__dirname, "SurfaceIQ_AU_Bank_Aureka_UC4_v2.pptx");
  await pres.writeFile({ fileName: out });
  console.log("wrote", out);
})();
