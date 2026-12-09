// SurfaceIQ — AU Bank Aureka (UC4) idea-phase deck.   node build_deck.js
const pptxgen = require("pptxgenjs");
const fs = require("fs");
const path = require("path");
const React = require("react");
const RDS = require("react-dom/server");
const sharp = require("sharp");
const fa = require("react-icons/fa");
// Archived V1: the theme helper (apply_theme.js) lived on a local machine and is not part of this repo.
const { applyTheme } = require("./apply_theme.js");

const R = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "result.json"), "utf8"));
const S = R.summary;
const SHOT = (n) => path.join(__dirname, "..", "shots", n + ".png");

const THEME = {
  name: "SurfaceIQ Plum",
  headFontFace: "Calibri",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "141B2D", lt1: "FFFFFF", dk2: "2B1240", lt2: "F5F2F8",
    accent1: "F37021", accent2: "6D2077", accent3: "D93A3F", accent4: "2F7FD8", accent5: "2E9D68", accent6: "8E7CF0",
    hlink: "2F7FD8", folHlink: "6D2077",
  },
};
const HEX = THEME.colors;

(async () => {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_16x9"; // 10 x 5.625
  pres.title = "SurfaceIQ - External Attack Surface and Supply-Chain Intelligence";
  pres.author = "Team Kaali Topi";
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  const C = pres.SchemeColor;

  async function icon(Comp, color = "#FFFFFF", size = 256) {
    const svg = RDS.renderToStaticMarkup(React.createElement(Comp, { color, size: String(size) }));
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    return "image/png;base64," + png.toString("base64");
  }

  // ---------- layouts ----------
  pres.defineSlideMaster({
    title: "TITLE_DARK",
    background: { color: HEX.dk2 },
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 1.55, w: 8.8, h: 1.3, fontSize: 36, bold: true, color: C.background1, align: "left", valign: "bottom", margin: 0 }, text: "" } },
      { placeholder: { options: { name: "body", type: "body", x: 0.6, y: 2.95, w: 8.4, h: 0.9, fontSize: 17, color: "E8DDF0", align: "left", valign: "top", margin: 0 }, text: "" } },
    ],
  });
  pres.defineSlideMaster({
    title: "CONTENT",
    background: { color: HEX.lt1 },
    margin: [0.5, 0.5, 0.5, 0.5],
    objects: [
      { rect: { x: 0, y: 5.3, w: 10, h: 0.325, fill: { color: HEX.lt2 } } },
      { text: { text: "SurfaceIQ  |  AU Bank Aureka  |  UC4 External Attack Surface & Supply-Chain Intelligence", options: { x: 0.5, y: 5.3, w: 8, h: 0.325, fontSize: 9, color: "7A6E88", valign: "middle", margin: 0 } } },
      { placeholder: { options: { name: "title", type: "title", x: 0.5, y: 0.28, w: 9, h: 0.62, fontSize: 22, bold: true, color: C.text2, align: "left", valign: "middle", margin: 0, fit: "shrink" }, text: "" } },
      { placeholder: { options: { name: "kicker", type: "body", x: 0.5, y: 0.02, w: 9, h: 0.28, fontSize: 10, bold: true, color: C.accent1, valign: "bottom", margin: 0, charSpacing: 1 }, text: "" } },
    ],
    slideNumber: { x: 9.1, y: 5.3, w: 0.5, h: 0.325, fontSize: 9, color: "7A6E88", align: "right", valign: "middle" },
  });
  pres.defineSlideMaster({
    title: "CONTENT_DARK",
    background: { color: HEX.dk1 },
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: 0.5, y: 0.28, w: 9, h: 0.62, fontSize: 22, bold: true, color: C.background1, align: "left", valign: "middle", margin: 0, fit: "shrink" }, text: "" } },
      { placeholder: { options: { name: "kicker", type: "body", x: 0.5, y: 0.02, w: 9, h: 0.28, fontSize: 10, bold: true, color: C.accent1, valign: "bottom", margin: 0, charSpacing: 1 }, text: "" } },
      { text: { text: "SurfaceIQ  |  AU Bank Aureka  |  UC4", options: { x: 0.5, y: 5.3, w: 8, h: 0.325, fontSize: 9, color: "8A96B5", valign: "middle", margin: 0 } } },
    ],
    slideNumber: { x: 9.1, y: 5.3, w: 0.5, h: 0.325, fontSize: 9, color: "8A96B5", align: "right", valign: "middle" },
  });

  let n = 0;
  const T = (o) => ({ isTextBox: true, margin: 0, objectName: "t" + n++, ...o });
  function head(slide, kicker, title) {
    slide.addText(kicker.toUpperCase(), { placeholder: "kicker" });
    slide.addText(title, { placeholder: "title" });
  }
  function card(slide, x, y, w, h, fill = C.background2) {
    slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color: fill }, line: { color: fill }, rectRadius: 0.08, objectName: "card" + n++ });
  }
  async function iconDot(slide, x, y, Comp, bg = C.accent2, d = 0.42) {
    slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: bg }, line: { color: bg }, objectName: "dot" + n++ });
    slide.addImage({ data: await icon(Comp), x: x + d * 0.24, y: y + d * 0.24, w: d * 0.52, h: d * 0.52, objectName: "ic" + n++ });
  }
  async function shot(slide, name, x, y, w, crop, maxH = 3.4) {
    const file = path.join(__dirname, "..", "shots", "crop_" + name + ".png");
    const m = await sharp(file).metadata();
    let h = w * m.height / m.width;
    if (h > maxH) { h = maxH; w = h * m.width / m.height; }
    slide.addShape(pres.shapes.RECTANGLE, { x: x - 0.03, y: y - 0.03, w: w + 0.06, h: h + 0.06, fill: { color: "D9D2E3" }, line: { color: "D9D2E3" }, objectName: "frame" + n++ });
    slide.addImage({ path: file, x, y, w, h, objectName: "shot-" + name + n++, altText: "SurfaceIQ prototype: " + name + " view" });
    return { w, h };
  }
  function bullets(slide, items, x, y, w, h, size = 12, color = C.text1) {
    slide.addText(items.map((t, i) => {
      const runs = Array.isArray(t) ? t : [{ text: t }];
      return runs.map((r, j) => ({ text: r.text, options: { bold: !!r.b, color: r.c || color, bullet: j === 0 ? { indent: 12 } : undefined, breakLine: j === runs.length - 1 && i < items.length - 1, paraSpaceAfter: 5 } }));
    }).flat(), T({ x, y, w, h, fontSize: size, valign: "top" }));
  }

  // ================= 1. Title =================
  pres.addSection({ title: "Opening" });
  let s = pres.addSlide({ masterName: "TITLE_DARK", sectionTitle: "Opening" });
  s.addText([{ text: "Surface", options: { color: C.background1 } }, { text: "IQ", options: { color: C.accent1 } }], { placeholder: "title" });
  s.addText("See AU Bank's internet-facing estate the way an attacker does: every asset, API, vendor and exploitable weakness, ranked by real-world risk.", { placeholder: "body" });
  s.addText("AU BANK AUREKA  ·  UC4: EXTERNAL ATTACK SURFACE & THIRD-PARTY SUPPLY-CHAIN INTELLIGENCE", T({ x: 0.6, y: 1.0, w: 8.8, h: 0.35, fontSize: 11, bold: true, color: C.accent1, charSpacing: 1 }));
  s.addShape(pres.shapes.RECTANGLE, { x: 0.6, y: 4.35, w: 8.8, h: 0.01, fill: { color: "5B3A78" }, line: { color: "5B3A78" }, objectName: "rule" });
  s.addText([{ text: "Team Kaali Topi", options: { bold: true, color: C.background1 } }, { text: "   ·   Idea phase submission with a working prototype", options: { color: "C9B8DA" } }], T({ x: 0.6, y: 4.5, w: 8.8, h: 0.35, fontSize: 13 }));
  s.addNotes("SurfaceIQ is a passive External Attack Surface Management and supply-chain intelligence platform built for a bank. We have a working prototype, shown on a fictional bank so we never touch real AU Bank assets without authorisation.");

  // ================= 2. Problem =================
  pres.addSection({ title: "Problem" });
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Problem" });
  head(s, "The problem", "A bank's riskiest assets are the ones it doesn't know about");
  const probs = [
    [fa.FaGhost, "Shadow & forgotten assets", "UAT copies of netbanking, dev builds, old acquired-brand portals and campaign microsites stay on the internet long after the project ends."],
    [fa.FaCodeBranch, "Undocumented APIs", "UPI, IMPS and partner APIs multiply across gateways. Swagger and GraphQL left open on non-prod reveal PAN / account endpoints."],
    [fa.FaLink, "Third-party blind spot", "Payment, KYC, chat, analytics and session-replay scripts execute on the login page. One vendor compromise can skim credentials and OTPs."],
    [fa.FaFilter, "Alert fatigue", "Scanners map every Java stack to Log4Shell. Teams drown in CVEs that don't apply and miss the known-exploited one that does."],
  ];
  for (let i = 0; i < 4; i++) {
    const x = 0.5 + i * 2.29;
    card(s, x, 1.15, 2.12, 2.75);
    await iconDot(s, x + 0.18, 1.33, probs[i][0], i === 3 ? C.accent3 : C.accent2);
    s.addText(probs[i][1], T({ x: x + 0.18, y: 1.85, w: 1.8, h: 0.5, fontSize: 13.5, bold: true, color: C.text2, valign: "top" }));
    s.addText(probs[i][2], T({ x: x + 0.18, y: 2.38, w: 1.8, h: 1.45, fontSize: 10.5, color: C.text1, valign: "top" }));
  }
  card(s, 0.5, 4.08, 9.0, 1.0, "FCEBDD");
  s.addText([
    { text: "Why it matters for AU Small Finance Bank:  ", options: { bold: true, color: C.text2 } },
    { text: "RBI's Master Direction on Outsourcing of IT Services (2023) keeps accountability for vendor risk with the bank; RBI's IT Governance, Risk & Controls Direction (2023) expects an up-to-date asset inventory; CERT-In directions (2022) require incidents to be reported within 6 hours; the DPDP Act 2023 adds penalties for personal-data breaches.", options: { color: C.text1 } },
  ], T({ x: 0.7, y: 4.13, w: 8.6, h: 0.9, fontSize: 10.5, valign: "middle" }));
  s.addNotes("Problem framing. The regulatory references are the bank's own compliance drivers: outsourcing accountability, asset inventory, 6-hour CERT-In reporting, DPDP penalties.");

  // ================= 3. Solution overview =================
  pres.addSection({ title: "Solution" });
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Solution" });
  head(s, "Our solution", "One passive platform that covers all six UC4 tasks");
  const caps = [
    [fa.FaSearch, "1  Discover & attribute", "CT logs, DNS, certificates, ASN, analytics-ID & favicon pivots. ML attribution confidence; shadow assets flagged against the CMDB."],
    [fa.FaLayerGroup, "2  Classify & inventory APIs", "Naive Bayes environment classifier (Prod/UAT/QA/Dev/Test/Sandbox). REST, SOAP and GraphQL inventory vs. the API catalogue."],
    [fa.FaBug, "3  Detect tech & map CVEs", "Version fingerprints with evidence. NVD CVSS + FIRST EPSS + CISA KEV, then an applicability model that suppresses false positives."],
    [fa.FaProjectDiagram, "4  Third-party supply chain", "Vendors from CNAME, NS, MX, SPF, TXT and page scripts. Vendor risk score and explainable supply-chain attack paths."],
    [fa.FaSortAmountDown, "5  Prioritise & monitor", "Transparent 0-100 score (exposure, criticality, severity, exploitability, confidence). Hash-based change diff every scan."],
    [fa.FaChartPie, "6  Dashboard & graph", "Risk queue, interactive attack-surface graph, evidence and confidence on every finding."],
  ];
  for (let i = 0; i < 6; i++) {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 0.5 + col * 3.03, y = 1.12 + row * 2.05;
    card(s, x, y, 2.88, 1.9);
    await iconDot(s, x + 0.18, y + 0.18, caps[i][0], C.accent1, 0.4);
    s.addText(caps[i][1], T({ x: x + 0.7, y: y + 0.18, w: 2.05, h: 0.4, fontSize: 13, bold: true, color: C.text2, valign: "middle" }));
    s.addText(caps[i][2], T({ x: x + 0.18, y: y + 0.7, w: 2.55, h: 1.1, fontSize: 10.5, color: C.text1, valign: "top" }));
  }
  s.addNotes("Each card maps one-to-one to the six tasks in the UC4 problem statement.");

  // ================= 4. Architecture =================
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Solution" });
  head(s, "Architecture", "Passive collectors → explainable engines → graph → dashboard");
  const cols = [
    ["Passive collection", C.accent2, ["CT logs (crt.sh)", "Public DNS: A/CNAME/MX/NS/TXT", "TLS certificate read", "One HTTPS GET per host", "Passive DNS / internet-scan feeds", "CMDB + API catalogue", "CloudSecure cloud inventory"]],
    ["Intelligence engines", C.accent1, ["Attribution model", "Environment classifier", "Tech fingerprinting", "CVE applicability", "API inventory", "Third-party mapper", "Exposure checks"]],
    ["Graph & risk", C.accent4, ["Knowledge graph", "Attack paths", "Blast radius", "Vendor concentration", "Explainable 0-100 risk", "Hash-based change diff"]],
    ["Outputs", C.accent5, ["Dashboard + graph", "REST API (FastAPI)", "Alerts on new risk", "Evidence for audit", "RBI / CERT-In reporting"]],
  ];
  for (let i = 0; i < 4; i++) {
    const x = 0.5 + i * 2.32, w = 2.0;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.1, w, h: 0.45, fill: { color: cols[i][1] }, line: { color: cols[i][1] }, rectRadius: 0.06, objectName: "colh" + i });
    s.addText(cols[i][0], T({ x, y: 1.1, w, h: 0.45, fontSize: 12.5, bold: true, color: C.background1, align: "center", valign: "middle" }));
    card(s, x, 1.62, w, 2.9);
    bullets(s, cols[i][2], x + 0.12, 1.72, w - 0.2, 2.75, 10.5);
    if (i < 3) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + w + 0.06, y: 2.85, w: 0.2, h: 0.32, fill: { color: "B9A9C9" }, line: { color: "B9A9C9" }, objectName: "arr" + i });
  }
  s.addText([
    { text: "Guardrail: ", options: { bold: true, color: C.accent3 } },
    { text: "live discovery runs only for domains in the AUTHORISED_TARGETS allow-list (HTTP 403 otherwise). No port scans, brute force or exploit attempts. Stack: Python, FastAPI, networkx, async workers reused from our CloudSecure project.", options: { color: C.text1 } },
  ], T({ x: 0.5, y: 4.65, w: 9, h: 0.55, fontSize: 10.5, valign: "middle" }));
  s.addNotes("Architecture. Everything to the left is passive. CloudSecure (our earlier CSPM project) contributes the change-hashing, backoff and graph analytics patterns, and its cloud inventory gives an inside-out view for attribution.");

  // ================= 5. Discovery & attribution =================
  pres.addSection({ title: "Prototype" });
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Prototype" });
  head(s, "Task 1 · Discovery & attribution", "AI attribution builds a confidence-scored inventory");
  bullets(s, [
    [{ text: "9 correlation signals ", b: true }, { text: "(seed suffix, certificate O, shared SANs, analytics/GTM ID, favicon hash, ASN, WHOIS registrant, brand token, cloud-inventory match) feed a logistic model." }],
    [{ text: "Pivots find what lists miss: ", b: true }, { text: "a shared GTM / UA ID linked an acquired-brand domain no one had in the CMDB." }],
    [{ text: "Inside-out + outside-in: ", b: true }, { text: "CloudSecure's AWS inventory confirms which public IPs and buckets are really the bank's." }],
    [{ text: "Look-alikes separated: ", b: true }, { text: "brand + bank favicon but no infrastructure link = phishing, not an asset. A same-name travel company is correctly marked unrelated." }],
    [{ text: "Analyst confirm/reject ", b: true }, { text: "feedback is used to re-fit the weights." }],
  ], 0.5, 1.12, 3.9, 3.6, 11);
  await shot(s, "assets", 4.6, 1.12, 4.9);
  const st = [[S.assets_owned, "assets attributed"], [S.shadow_assets, "shadow assets"], [S.lookalikes, "phishing look-alike"]];
  st.forEach(([v, l], i) => {
    s.addText(String(v), T({ x: 0.5 + i * 1.3, y: 4.45, w: 1.2, h: 0.45, fontSize: 26, bold: true, color: i === 2 ? C.accent3 : C.accent1 }));
    s.addText(l, T({ x: 0.5 + i * 1.3, y: 4.9, w: 1.25, h: 0.3, fontSize: 9.5, color: "6B5F7A" }));
  });
  s.addNotes("Numbers are from the prototype run on the synthetic bank Nimbus SFB.");

  // ================= 6. Environment + API =================
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Prototype" });
  head(s, "Task 2 · Environments & API inventory", "Exposed non-prod hosts and undocumented APIs, found and ranked");
  card(s, 0.5, 1.12, 4.3, 1.75);
  await iconDot(s, 0.68, 1.27, fa.FaTags, C.accent2, 0.38);
  s.addText("Environment classifier (ML)", T({ x: 1.16, y: 1.27, w: 3.5, h: 0.38, fontSize: 13, bold: true, color: C.text2, valign: "middle" }));
  s.addText("Multinomial Naive Bayes over hostname, title, headers, TLS issuer and page markers. Learns signals like 'stg2', 'build #482', 'debug=true', self-signed internal CA, open Swagger. Each label comes with confidence and its top driver tokens.", T({ x: 0.68, y: 1.72, w: 4.0, h: 1.1, fontSize: 10.5, color: C.text1, valign: "top" }));
  card(s, 0.5, 3.0, 4.3, 2.1);
  await iconDot(s, 0.68, 3.15, fa.FaPlug, C.accent2, 0.38);
  s.addText("API inventory", T({ x: 1.16, y: 3.15, w: 3.5, h: 0.38, fontSize: 13, bold: true, color: C.text2, valign: "middle" }));
  bullets(s, [
    "REST (OpenAPI), SOAP (WSDL), GraphQL (introspection) and gateway / 401 signals",
    "Auth type per API: OAuth2 bearer, API key, WS-Security or none",
    "Diffed against the bank's API catalogue to find undocumented APIs and new endpoints",
    "Sensitive endpoints (PAN, balance, UPI, MPIN reset) raise priority",
  ], 0.68, 3.6, 4.0, 1.45, 10.5);
  await shot(s, "apis", 5.0, 1.12, 4.5);
  const envRows = [["Host", "Environment", "Conf.", "Top drivers"]].concat(
    R.assets.filter(a => a.environment.non_prod_exposed && a.attribution.label !== "lookalike").map(a =>
      [a.host.replace(".nimbussfb.example", ""), a.environment.environment, Math.round(a.environment.confidence * 100) + "%", a.environment.drivers.join(", ")]));
  s.addTable(envRows.map((r, i) => r.map(c => ({ text: c, options: { bold: i === 0, fontSize: 9.5, color: i === 0 ? C.background1 : C.text1,
    fill: { color: i === 0 ? HEX.accent2 : i % 2 ? HEX.lt2 : HEX.lt1 } } }))),
    { x: 5.0, y: 2.5, w: 4.5, colW: [1.35, 1.0, 0.55, 1.6], rowH: 0.27, border: { type: "solid", pt: 0.5, color: "E3DCEA" }, objectName: "envtable" });
  s.addText([
    { text: `${S.non_prod_exposed} `, options: { bold: true, color: C.accent1, fontSize: 20 } }, { text: "non-prod hosts exposed    ", options: { color: C.text1 } },
    { text: `${S.shadow_apis} of ${S.apis} `, options: { bold: true, color: C.accent1, fontSize: 20 } }, { text: "APIs undocumented", options: { color: C.text1 } },
  ], T({ x: 5.0, y: 4.62, w: 4.5, h: 0.45, fontSize: 11, valign: "middle" }));
  s.addNotes("Highlight: a UAT API with no auth exposes /v1/customers/{id}/pan and a Spring actuator /env endpoint. That is the kind of finding that matters to a bank.");

  // ================= 7. Tech + CVE =================
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Prototype" });
  head(s, "Task 3 · Technology & CVE intelligence", "From every CVE that might apply to the few that really do");
  const funnel = [[S.cve_candidates, "CVE candidates from detected tech", C.accent2, 3.6],
                  [S.cve_candidates - S.cve_suppressed, "kept after applicability check", C.accent1, 3.0],
                  [S.cve_kev_applicable, "known-exploited (CISA KEV) and likely to apply", C.accent3, 2.4]];
  funnel.forEach(([v, l, col, w], i) => {
    const x = 0.5 + (3.6 - w) / 2, y = 1.15 + i * 0.78;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h: 0.66, fill: { color: col }, line: { color: col }, rectRadius: 0.06, objectName: "fun" + i });
    s.addText([{ text: String(v) + "  ", options: { bold: true, fontSize: 20 } }, { text: l, options: { fontSize: 9.5 } }], T({ x: x + 0.1, y, w: w - 0.2, h: 0.66, color: C.background1, align: "center", valign: "middle" }));
  });
  bullets(s, [
    [{ text: "Evidence-backed versions: ", b: true }, { text: "Server headers, X-Jenkins, actuator /info, JS file names, SSH banners. Noisy-OR confidence." }],
    [{ text: "Applicability model: ", b: true }, { text: "P(version) x P(detection) x P(preconditions) x distro-backport factor, with written reasons." }],
    [{ text: "Live intel: ", b: true }, { text: "CVSS from NVD, EPSS from FIRST, KEV from CISA (catalogue " + "2026.12.08" + ")." }],
  ], 0.5, 3.6, 3.7, 1.6, 10.5);
  await shot(s, "vulns", 4.4, 1.12, 5.1);
  s.addText("e.g. BIG-IP cookie on netbanking ≠ exposed management UI, so CVE-2022-1388 is suppressed there and flagged on lb-mgmt; Log4Shell on a generic Java stack is suppressed.", T({ x: 4.4, y: 3.95, w: 5.1, h: 0.6, fontSize: 9.5, italic: true, color: "6B5F7A", valign: "top" }));
  s.addNotes("This is the AI/ML false-positive reduction the problem statement asks for. An LLM reasoning step can be added on top of the evidence trail; the prototype uses the deterministic probabilistic model so it is auditable.");

  // ================= 8. Third parties =================
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Prototype" });
  head(s, "Task 4 · Third-party supply chain", "Who can run code, control DNS or read mail for the bank");
  await shot(s, "vendors", 0.5, 1.12, 5.2);
  const tops = R.third_parties.slice(0, 4);
  s.addText("Highest-risk dependencies", T({ x: 5.95, y: 1.1, w: 3.55, h: 0.35, fontSize: 13, bold: true, color: C.text2 }));
  tops.forEach((t, i) => {
    const y = 1.5 + i * 0.68;
    card(s, 5.95, y, 3.55, 0.6);
    s.addText(String(t.risk), T({ x: 6.05, y, w: 0.55, h: 0.6, fontSize: 18, bold: true, color: t.risk >= 80 ? C.accent3 : C.accent1, valign: "middle" }));
    s.addText([{ text: t.vendor, options: { bold: true, color: C.text2, breakLine: true } }, { text: t.category + " · " + t.dependent_assets.length + " asset(s)", options: { color: "6B5F7A", fontSize: 9.5 } }], T({ x: 6.6, y, w: 2.85, h: 0.6, fontSize: 11, valign: "middle" }));
  });
  s.addText([
    { text: "Attack path: ", options: { bold: true, color: C.accent3 } },
    { text: "Session-replay vendor script (new since yesterday) → executes on netbanking login → records keystrokes / OTP fields.", options: { color: C.text1 } },
  ], T({ x: 0.5, y: 4.55, w: 9, h: 0.55, fontSize: 11, valign: "middle" }));
  s.addNotes("Vendor risk = category risk x access mechanism x criticality of dependent assets x concentration. Mechanism ranks script execution and DNS control highest. Maps to RBI outsourcing obligations.");

  // ================= 9. Risk & graph =================
  s = pres.addSlide({ masterName: "CONTENT_DARK", sectionTitle: "Prototype" });
  head(s, "Tasks 5 & 6 · Risk + attack-surface graph", "Ranked by exploitability and business impact, not CVSS");
  await shot(s, "graph", 0.5, 1.1, 4.9, null, 3.2);
  s.addText("Explainable risk score (0-100)", T({ x: 5.65, y: 1.08, w: 3.85, h: 0.35, fontSize: 13.5, bold: true, color: C.accent1 }));
  const fac = [["Severity", "CVSS / finding type", 25], ["Exploitability", "EPSS, CISA KEV", 25], ["Exposure", "internet, login/admin, no-auth, non-prod", 20], ["Business criticality", "CMDB; shadow twins inherit", 20], ["Confidence", "attribution x applicability", 10]];
  fac.forEach(([a, b, w], i) => {
    const y = 1.5 + i * 0.47;
    s.addText(a, T({ x: 5.65, y, w: 1.6, h: 0.22, fontSize: 11, bold: true, color: C.background1 }));
    s.addText(b, T({ x: 5.65, y: y + 0.21, w: 2.6, h: 0.2, fontSize: 9, color: "A9B3CF" }));
    s.addShape(pres.shapes.RECTANGLE, { x: 8.2, y: y + 0.08, w: 1.2 * w / 25, h: 0.2, fill: { color: HEX.accent1 }, line: { color: HEX.accent1 }, objectName: "w" + i });
    s.addText(w + "%", T({ x: 8.2 + 1.2 * w / 25 + 0.05, y: y + 0.02, w: 0.45, h: 0.3, fontSize: 9.5, color: "A9B3CF" }));
  });
  s.addText("Known-exploited + applicable + internet-facing never drops below 85. Every score ships with its breakdown.", T({ x: 5.65, y: 3.88, w: 3.85, h: 0.45, fontSize: 10, italic: true, color: "A9B3CF" }));
  s.addText([
    { text: "Graph-found path:  ", options: { bold: true, color: "FF9AA0" } },
    { text: "Internet → dev-loans (Apache 2.4.49, KEV RCE) → same TLS certificate as netbanking → stolen key lets an attacker impersonate netbanking.", options: { color: C.background1 } },
  ], T({ x: 0.5, y: 4.45, w: 9, h: 0.7, fontSize: 11, valign: "middle" }));
  s.addNotes("The graph links org, assets, IP/ASN, technologies, CVEs, vendors and shared certificates; blast radius and attack paths come from it. CloudSecure used Neo4j + GDS for the same analytics; the prototype uses networkx.");

  // ================= 10. Monitoring =================
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Prototype" });
  head(s, "Task 5 · Continuous monitoring", "Every scan answers: what changed, and does it add risk?");
  await shot(s, "changes", 0.5, 1.12, 5.4);
  s.addText("New risks since yesterday's scan", T({ x: 0.5, y: 3.05, w: 5.4, h: 0.3, fontSize: 12, bold: true, color: C.text2 }));
  R.changes.new_findings.filter((f, i, arr) => arr.findIndex(g => g.host === f.host) === i).slice(0, 3).forEach((f, i) => {
    const y = 3.42 + i * 0.58;
    card(s, 0.5, y, 5.4, 0.5);
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: y + 0.12, w: 0.42, h: 0.26, fill: { color: f.priority === "P1" ? HEX.accent3 : HEX.accent1 }, line: { color: f.priority === "P1" ? HEX.accent3 : HEX.accent1 }, rectRadius: 0.04, objectName: "pb" + i });
    s.addText(f.priority, T({ x: 0.6, y: y + 0.12, w: 0.42, h: 0.26, fontSize: 9.5, bold: true, color: C.background1, align: "center", valign: "middle" }));
    s.addText([{ text: f.host.replace(".nimbussfb.example", "") + "  ", options: { bold: true, color: C.text2 } }, { text: f.title.slice(0, 72), options: { color: C.text1 } }],
      T({ x: 1.12, y, w: 4.2, h: 0.5, fontSize: 9.5, valign: "middle" }));
    s.addText(String(f.score), T({ x: 5.35, y, w: 0.45, h: 0.5, fontSize: 14, bold: true, color: C.accent3, align: "right", valign: "middle" }));
  });
  bullets(s, [
    [{ text: "Normalise + SHA-256 hash ", b: true }, { text: `each asset (reused from CloudSecure). ${S.changes ? R.changes.unchanged_assets : ""} of ${R.changes.assets_compared} assets skipped as unchanged in O(1).` }],
    [{ text: "Field-level diff ", b: true }, { text: "only on changed assets: scripts, headers, endpoints, DNS, certificates, ports." }],
    [{ text: "Alert on new risk, not noise: ", b: true }, { text: `${S.new_findings} new findings since yesterday, including a dangling S3 CNAME (sub-domain takeover), a new look-alike KYC domain and an undocumented /v2/upi endpoint.` }],
    [{ text: "Evidence trail ", b: true }, { text: "per change helps meet CERT-In's 6-hour reporting window." }],
  ], 6.1, 1.12, 3.4, 4.0, 10.5);
  s.addNotes("Sub-domain takeover detection ties to our research work: dangling-CNAME takeover was reproduced in a controlled lab.");

  // ================= 11. AI / evaluation mapping =================
  pres.addSection({ title: "Fit" });
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Fit" });
  head(s, "Coverage of the evaluation criteria", "Every weighted criterion is demonstrable in the prototype");
  const rows = [
    ["Criterion", "Weight", "What SurfaceIQ shows"],
    ["Asset discovery", "15%", "CT, DNS, TLS, ASN, pivots; passive-DNS / historical sources"],
    ["Attribution", "10%", "9-signal logistic model, confidence + evidence, shadow & look-alike"],
    ["Web / API inventory", "10%", "REST / SOAP / GraphQL, auth, catalogue diff, sensitive endpoints"],
    ["Environment classification", "5%", "Naive Bayes, 6 classes, confidence + driver tokens"],
    ["Tech detection", "10%", "Fingerprints with evidence; versions from headers, banners, actuator"],
    ["CVE mapping", "10%", "NVD + EPSS + KEV live; applicability model; distro backports"],
    ["Third-party", "10%", "CNAME / NS / MX / SPF / TXT / scripts; vendor risk; attack paths"],
    ["Risk prioritisation", "10%", "Explainable 0-100 with breakdown; KEV floor"],
    ["AI / ML innovation", "10%", "Attribution model, NB classifier, probabilistic CVE applicability"],
    ["Monitoring + dashboard", "5% + 5%", "Hash diff, new-risk alerts; graph + risk queue + evidence drawer"],
  ];
  s.addTable(rows.map((r, i) => r.map((c, j) => ({ text: c, options: {
    bold: i === 0 || j === 0, color: i === 0 ? C.background1 : j === 1 ? C.accent2 : C.text1,
    fill: { color: i === 0 ? HEX.dk2 : i % 2 ? HEX.lt2 : HEX.lt1 }, fontSize: i === 0 ? 10.5 : 10, valign: "middle",
  } }))), { x: 0.5, y: 1.1, w: 9, colW: [2.2, 0.9, 5.9], rowH: 0.36, border: { type: "solid", pt: 0.5, color: "E3DCEA" }, objectName: "evaltable" });
  s.addNotes("Map directly to the UC4 evaluation table so the judges can tick boxes.");

  // ================= 12. Why us / roadmap =================
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Fit" });
  head(s, "Roadmap & why our team", "A prototype today, a pilot on AU Bank's authorised scope next");
  const phases = [
    ["Now · Idea phase", "Working prototype: all 6 tasks on a synthetic bank; live passive collector behind an allow-list.", C.accent5],
    ["Next · Build phase", "Connect AU-approved scope, CMDB and API gateway export. Real passive-DNS feed. Analyst feedback loop to re-train attribution and environment models.", C.accent1],
    ["Then · Pilot", "Scheduled scans, alert routing (email / SIEM), RBI and CERT-In evidence packs, LLM-assisted triage summaries over the evidence trail.", C.accent2],
  ];
  phases.forEach(([a, b, col], i) => {
    const y = 1.15 + i * 1.02;
    s.addShape(pres.shapes.OVAL, { x: 0.5, y: y + 0.08, w: 0.3, h: 0.3, fill: { color: col }, line: { color: col }, objectName: "ph" + i });
    if (i < 2) s.addShape(pres.shapes.LINE, { x: 0.65, y: y + 0.4, w: 0, h: 0.72, line: { color: "CFC5DA", width: 1.5 }, objectName: "phl" + i });
    s.addText(a, T({ x: 0.95, y: y + 0.03, w: 4.0, h: 0.32, fontSize: 13, bold: true, color: C.text2 }));
    s.addText(b, T({ x: 0.95, y: y + 0.36, w: 4.0, h: 0.62, fontSize: 10.5, color: C.text1, valign: "top" }));
  });
  card(s, 5.3, 1.12, 4.2, 3.95, HEX.dk2);
  s.addText("Why Team Kaali Topi", T({ x: 5.55, y: 1.27, w: 3.8, h: 0.4, fontSize: 14, bold: true, color: C.accent1 }));
  bullets(s, [
    [{ text: "CloudSecure: ", b: true, c: "FFFFFF" }, { text: "our cloud-security posture platform (OPA rules for CIS, CERT-In, RBI, DPDP; Neo4j attack graphs). SurfaceIQ reuses its workers, change hashing and graph analytics.", c: "E8DDF0" }],
    [{ text: "Hands-on research ", b: true, c: "FFFFFF" }, { text: "on sub-domain takeover via dangling DNS, now a built-in detection.", c: "E8DDF0" }],
    [{ text: "Banking-first design: ", b: true, c: "FFFFFF" }, { text: "passive by default, allow-listed scope, explainable scores an auditor can follow.", c: "E8DDF0" }],
  ], 5.55, 1.75, 3.8, 3.2, 10.5, "E8DDF0");
  s.addNotes("Team credibility. Verify each claim matches what the team can show.");

  // ================= 13. Close =================
  pres.addSection({ title: "Close" });
  s = pres.addSlide({ masterName: "TITLE_DARK", sectionTitle: "Close" });
  s.addText("Know your surface before attackers do.", { placeholder: "title" });
  s.addText("SurfaceIQ: discovery → attribution → exploitability → supply chain → one ranked, explainable queue for AU Bank's security team.", { placeholder: "body" });
  s.addText("Team Kaali Topi  ·  Simran Raitani · Varada Dhapre · Janithashri · Shubham Sharma · Ishan Gupta (lead)", T({ x: 0.6, y: 4.5, w: 8.8, h: 0.35, fontSize: 12, color: "C9B8DA" }));
  s.addText("Demo: python -m surfaceiq.pipeline  ·  uvicorn surfaceiq.server:app  (synthetic bank; no real AU Bank assets were scanned)", T({ x: 0.6, y: 4.85, w: 8.8, h: 0.3, fontSize: 9.5, color: "9B87AE" }));
  s.addNotes("Close with the one-line value proposition.");

  const out = path.join(__dirname, "SurfaceIQ_AU_Bank_Aureka_UC4.pptx");
  await pres.writeFile({ fileName: out });
  await applyTheme(out, THEME);
  console.log("wrote", out);
})();
