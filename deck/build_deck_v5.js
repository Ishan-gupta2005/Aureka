// SurfaceIQ — AU Bank Aureka UC4 pitch, v5.
// White canvas, heavy caps titles, big real screenshots with hand-marked annotations,
// and infographics drawn from the prototype's own data (data/result.json).
const pptxgen = require("pptxgenjs");
const sharp = require("sharp");
const JSZip = require("jszip");
const fs = require("fs");
const React = require("react");
const RDS = require("react-dom/server");
const fa = require("react-icons/fa");
async function icon(Comp, color, size = 256) {
  const svg = RDS.renderToStaticMarkup(React.createElement(Comp, { color: "#" + color, size: String(size) }));
  return "image/png;base64," + (await sharp(Buffer.from(svg)).png().toBuffer()).toString("base64");
}
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const R = JSON.parse(fs.readFileSync(path.join(ROOT, "data/result.json"), "utf8"));
const S = R.summary;
const SHOT = (n) => path.join(__dirname, "shots", n + ".png");

const BLUE = "1E7FC2", TEAL = "1386B3", INK = "111827", BODY = "374151", MUTED = "6B7280", LINE = "9CA3AF";
const PEN = "D6263F", AMBER = "F5B93A", PALE = "EAF2FA";
const HFONT = "Impact", BFONT = "Calibri", MONO = "Consolas";
const W = 13.333;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.title = "SurfaceIQ - AU Bank Aureka UC4";
pres.author = "Ishan Gupta, Parv Mittal, Aniket Chawardol, Priyansh Kumar";
pres.theme = { headFontFace: HFONT, bodyFontFace: BFONT };
const T = (o) => ({ isTextBox: true, fontFace: BFONT, margin: 0, ...o });

pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: "FFFFFF" },
  objects: [
    { rect: { x: 0, y: 7.38, w: W, h: 0.12, fill: { color: TEAL }, line: { color: TEAL } } },
    { text: { text: "AUREKA", options: { x: 10.75, y: 0.3, w: 2.13, h: 0.34, fontFace: HFONT, fontSize: 20, color: BLUE, align: "right", margin: 0 } } },
    { text: { text: "AU Small Finance Bank · Use Case 4", options: { x: 9.9, y: 0.64, w: 2.98, h: 0.22, fontFace: BFONT, fontSize: 9, color: MUTED, align: "right", margin: 0 } } },
    { text: { text: "SurfaceIQ", options: { x: 0.45, y: 7.05, w: 3, h: 0.22, fontFace: BFONT, fontSize: 9, color: LINE, margin: 0 } } },
  ],
  slideNumber: { x: 12.38, y: 7.03, w: 0.5, h: 0.25, fontFace: BFONT, fontSize: 9, color: LINE, align: "right" },
});
pres.defineSlideMaster({ title: "PLAIN", background: { color: "FFFFFF" },
  objects: [{ rect: { x: 0, y: 7.38, w: W, h: 0.12, fill: { color: TEAL }, line: { color: TEAL } } }] });

function frame(title, section) {
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: section });
  s.addText(title, T({ x: 0.45, y: 0.3, w: 9.3, h: 0.75, fontFace: HFONT, fontSize: 32, color: "111111", valign: "middle" }));
  return s;
}

// ── hand-drawn marks (rendered once to PNG, placed as pictures) ─────────────
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const PPI = 220, SW = 5.5;
const png = async (svg) => "image/png;base64," + (await sharp(Buffer.from(svg)).png().toBuffer()).toString("base64");
let seedN = 7;

// ── callouts: amber outline + numbered badge on the screenshot, matching badge in the margin ──
const HL = "F5B93A";
function badge(s, n, x, y) {
  s.addShape(pres.shapes.OVAL, { x, y, w: 0.34, h: 0.34, fill: { color: HL }, line: { color: "111111", width: 0.75 } });
  s.addText(String(n), T({ x, y, w: 0.34, h: 0.34, fontSize: 12, bold: true, color: "111111", align: "center", valign: "middle" }));
}
async function ellipse(s, x, y, w, h) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x - 0.05, y: y - 0.05, w: w + 0.1, h: h + 0.1, rectRadius: 0.06, fill: { color: "FFFFFF", transparency: 100 }, line: { color: HL, width: 2.25 } });
}
async function arrow(s, x1, y1, x2, y2) {
  if (s.__n !== undefined) return; // numbered slides use badges, not leader lines
  s.addShape(pres.shapes.LINE, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), flipH: x2 < x1, flipV: y2 < y1, line: { color: "111111", width: 1, endArrowType: "triangle" } });
}
async function underline(s, x, y, w) {
  s.addShape(pres.shapes.LINE, { x, y: y + 0.04, w, h: 0, line: { color: HL, width: 2.25 } });
  if (s.__n !== undefined) { s.__n++; badge(s, s.__n, x - 0.4, y - 0.15); }
}
const note = (s, text, x, y, w, o = {}) => {
  if (s.__n !== undefined) {
    badge(s, s.__n, x, y + 0.02);
    return s.addText(text, T({ x: x + 0.47, y, w: w - 0.47, h: o.h || 0.7, fontSize: 14, bold: true, color: INK, valign: "top" }));
  }
  return s.addText(text, T({ x, y, w, h: o.h || 0.7, fontSize: o.size ? Math.min(o.size, 18) : 13.5, italic: true, bold: (o.size || 0) >= 18, color: BLUE, valign: "top", align: o.align || "left" }));
};

// screenshot with a thin frame; returns geometry so marks can be placed by fraction
function shot(s, name, x, y, w, o = {}) {
  const h = w / 1.6;
  s.addShape(pres.shapes.RECTANGLE, { x: x - 0.04, y: y - 0.04, w: w + 0.08, h: h + 0.08, fill: { color: "FFFFFF" }, line: { color: "D1D5DB", width: 0.75 }, rotate: o.rotate || 0,
    shadow: { type: "outer", color: "000000", opacity: 0.22, blur: 10, offset: 3, angle: 90 } });
  s.addImage({ path: SHOT(name), x, y, w, h, rotate: o.rotate || 0 });
  return { x, y, w, h };
}
// mark a region given as fractions of the screenshot, with the next number
async function mark(s, g, [fx, fy, fw, fh]) {
  const e = { x: g.x + fx * g.w, y: g.y + fy * g.h, w: fw * g.w, h: fh * g.h };
  await ellipse(s, e.x, e.y, e.w, e.h);
  s.__n = (s.__n || 0) + 1;
  badge(s, s.__n, e.x - 0.3, e.y - 0.26);
  return e;
}
async function pointAt() {}

(async () => {
  let s;
  const logo = "image/png;base64," + (await sharp(fs.readFileSync(path.join(ROOT, "frontend/public/logo.svg"))).resize(512, 512).png().toBuffer()).toString("base64");
  const short = (h) => h.replace(".nimbussfb.example", "");

  // 1 ── Title ───────────────────────────────────────────────────────────────
  pres.addSection({ title: "Intro" });
  s = pres.addSlide({ masterName: "PLAIN", sectionTitle: "Intro" });
  s.addText("AUREKA HACKATHON  ·  AU SMALL FINANCE BANK  ·  USE CASE 4", T({ x: 0.6, y: 0.55, w: 7, h: 0.3, fontSize: 12, bold: true, color: MUTED, charSpacing: 2 }));
  s.addImage({ data: logo, x: 0.6, y: 1.55, w: 0.95, h: 0.95 });
  s.addText("SURFACEIQ", T({ x: 0.6, y: 2.6, w: 6, h: 1.25, fontFace: HFONT, fontSize: 80, color: "111111", valign: "middle" }));
  s.addText("See your bank the way an attacker does: every internet-facing asset, API and vendor, before they find it.", T({ x: 0.62, y: 3.95, w: 5.3, h: 0.95, fontSize: 18, color: BODY, valign: "top" }));
  s.addText("External attack surface and third-party supply-chain intelligence", T({ x: 0.62, y: 5.0, w: 5.6, h: 0.35, fontSize: 13, bold: true, color: BLUE }));
  s.addText("TEAM PERIMETER ZERO", T({ x: 0.62, y: 5.85, w: 5, h: 0.3, fontSize: 11, bold: true, color: MUTED, charSpacing: 1.5 }));
  s.addText("Ishan Gupta   ·   Parv Mittal   ·   Aniket Chawardol   ·   Priyansh Kumar", T({ x: 0.62, y: 6.25, w: 6.4, h: 0.35, fontSize: 14, bold: true, color: INK }));
  shot(s, "graph", 7.75, 0.75, 4.3, { rotate: 3 });
  shot(s, "vulnerabilities", 8.55, 3.75, 4.2, { rotate: -2.5 });
  shot(s, "dashboard", 6.55, 2.05, 5.5, { rotate: -1.5 });
  note(s, "idea + a working proof of concept", 7.3, 6.62, 4.6, { size: 15, h: 0.4 });
  await arrow(s, 11.25, 6.75, 11.75, 6.3, 0.3);

  // 2 ── Case study: polyfill.io ───────────────────────────────────────────
  pres.addSection({ title: "Problem" });
  s = frame("CASE STUDY: THE COST OF ONE BORROWED SCRIPT", "Problem");
  s.addText("The polyfill.io supply-chain attack, 2024", T({ x: 0.45, y: 1.08, w: 12.4, h: 0.4, fontSize: 19, bold: true, italic: true, color: BLUE, align: "center", underline: { style: "sng" } }));
  const PANEL = "DCE9F5", PANEL2 = "EEF4FB";
  const cs = [
    ["The Trigger", fa.FaExchangeAlt, "A trusted domain changes hands", "In February 2024 the polyfill.io domain, a script service embedded by websites worldwide, was sold to a new owner."],
    ["The Failure", fa.FaEyeSlash, "Nobody was watching the script", "Sites kept loading code straight from that domain. Few had a list of the third-party scripts running on their own pages."],
    ["The Exposure", fa.FaBug, "100,000+ websites affected", "By June 2024 the script was injecting malicious code that redirected mobile visitors to other sites (Sansec)."],
  ];
  for (let i = 0; i < 3; i++) {
    const y = 1.75 + i * 1.42, [lab, Ic, head, body] = cs[i];
    s.addShape(pres.shapes.RECTANGLE, { x: 0.45, y, w: 2.75, h: 1.2, fill: { color: PANEL }, line: { color: PANEL } });
    s.addImage({ data: await icon(Ic, BLUE), x: 0.65, y: y + 0.33, w: 0.54, h: 0.54 });
    s.addText(lab, T({ x: 1.35, y, w: 1.8, h: 1.2, fontSize: 17, bold: true, color: INK, valign: "middle" }));
    s.addShape(pres.shapes.RIGHT_ARROW, { x: 3.38, y: y + 0.44, w: 0.42, h: 0.32, fill: { color: "FFFFFF" }, line: { color: "111111", width: 1 } });
    s.addShape(pres.shapes.RECTANGLE, { x: 3.98, y, w: 3.55, h: 1.2, fill: { color: PANEL2 }, line: { color: PANEL2 } });
    s.addText(head, T({ x: 4.13, y: y + 0.1, w: 3.25, h: 0.32, fontSize: 14, bold: true, color: INK, valign: "middle" }));
    s.addText(body, T({ x: 4.13, y: y + 0.44, w: 3.25, h: 0.72, fontSize: 11.5, color: BODY, valign: "top" }));
  }
  // prevention column
  s.addShape(pres.shapes.RECTANGLE, { x: 7.85, y: 1.75, w: 2.35, h: 1.2, fill: { color: PANEL }, line: { color: PANEL } });
  s.addImage({ data: await icon(fa.FaShieldAlt, BLUE), x: 8.75, y: 1.88, w: 0.5, h: 0.5 });
  s.addText("The Prevention", T({ x: 7.85, y: 2.42, w: 2.35, h: 0.42, fontSize: 17, bold: true, color: INK, align: "center", valign: "middle" }));
  s.addShape(pres.shapes.RECTANGLE, { x: 7.85, y: 3.17, w: 2.35, h: 2.62, fill: { color: PANEL2 }, line: { color: PANEL2 } });
  s.addText("Know every script on every page", T({ x: 8.0, y: 3.27, w: 2.05, h: 0.6, fontSize: 14, bold: true, color: INK, align: "center", valign: "middle" }));
  s.addText([
    { text: "An inventory of third-party scripts, per page, would have shown who was exposed within minutes.", options: { bullet: { indent: 12 }, breakLine: true, paraSpaceAfter: 6 } },
    { text: "Scripts on login and payment pages deserve the closest watch.", options: { bullet: { indent: 12 } } },
  ], T({ x: 8.0, y: 3.92, w: 2.08, h: 1.8, fontSize: 11.5, color: BODY, valign: "top" }));
  s.addShape(pres.shapes.RIGHT_ARROW, { x: 10.3, y: 2.19, w: 0.42, h: 0.32, fill: { color: "FFFFFF" }, line: { color: "111111", width: 1 } });
  // SurfaceIQ column
  s.addImage({ data: logo, x: 11.53, y: 1.72, w: 0.72, h: 0.72 });
  s.addText("SurfaceIQ", T({ x: 10.85, y: 2.5, w: 2.05, h: 0.4, fontSize: 18, bold: true, color: INK, align: "center", valign: "middle" }));
  s.addShape(pres.shapes.DOWN_ARROW, { x: 11.73, y: 2.93, w: 0.3, h: 0.24, fill: { color: "FFFFFF" }, line: { color: "111111", width: 1 } });
  s.addShape(pres.shapes.RECTANGLE, { x: 10.85, y: 3.17, w: 2.05, h: 2.62, fill: { color: PANEL2 }, line: { color: PANEL2 } });
  s.addText("Supply-chain mapping", T({ x: 10.95, y: 3.27, w: 1.85, h: 0.6, fontSize: 14, bold: true, color: INK, align: "center", valign: "middle" }));
  s.addText([
    { text: `Finds every vendor from scripts, DNS and mail records: ${S.third_parties} in our demo.`, options: { bullet: { indent: 12 }, breakLine: true, paraSpaceAfter: 6 } },
    { text: "Ranks them by what they can touch.", options: { bullet: { indent: 12 } } },
  ], T({ x: 10.95, y: 3.92, w: 1.85, h: 1.25, fontSize: 11.5, color: BODY, valign: "top" }));
  s.addText("SPOT THE NEXT ONE EARLY", T({ x: 10.9, y: 5.2, w: 1.95, h: 0.5, fontSize: 12.5, bold: true, color: "059669", align: "center", valign: "middle" }));
  // not a one-off
  s.addShape(pres.shapes.LINE, { x: 0.45, y: 6.08, w: 12.45, h: 0, line: { color: "D1D5DB", width: 1 } });
  s.addText([
    { text: "Not a one-off:  ", options: { bold: true, color: INK } },
    { text: "30%", options: { bold: true, color: BLUE } },
    { text: " of breaches involved a third party, double the year before (Verizon DBIR 2025).   ", options: { color: BODY } },
    { text: "£20m", options: { bold: true, color: BLUE } },
    { text: " fine after a modified script skimmed British Airways' payment page (UK ICO, 2020).", options: { color: BODY } },
  ], T({ x: 0.45, y: 6.17, w: 12.45, h: 0.38, fontSize: 12.5, valign: "middle" }));
  s.addText("Reference: sansec.io/research/polyfill-supply-chain-attack", T({ x: 0.45, y: 6.62, w: 9, h: 0.26, fontSize: 10, color: MUTED, underline: { style: "sng" } }));

  // 3 ── Problem statement ──────────────────────────────────────────────────
  s = frame("PROBLEM STATEMENT", "Problem");
  s.addText("A bank's internet-facing surface is bigger than its own records say, and it changes every day.", T({ x: 0.45, y: 1.08, w: 12.4, h: 0.4, fontSize: 16, color: BODY }));
  const blind = [
    ["Shadow assets", "Forgotten campaign sites and vendor-hosted sub-domains that never reached the inventory.", fa.FaGhost],
    ["Exposed test systems", "UAT, QA and dev copies reachable from the internet, often on old software.", fa.FaFlask],
    ["Undocumented APIs", "Partner, UPI and mobile endpoints that sit outside the API catalogue.", fa.FaCode],
    ["CVE noise", "Scanners flag every CVE in a version range, whether it can apply or not.", fa.FaBug],
    ["Vendor blind spots", "Script, DNS, mail and CDN providers that can run code or redirect customers.", fa.FaLink],
    ["Look-alike domains", "Fake KYC and login pages that impersonate the bank.", fa.FaMask],
  ];
  for (let i = 0; i < 6; i++) {
    const x = 0.45 + (i % 3) * 4.2, y = 1.7 + Math.floor(i / 3) * 1.62, [h, b, Ic] = blind[i];
    s.addShape(pres.shapes.RECTANGLE, { x, y, w: 4.0, h: 1.45, fill: { color: PANEL }, line: { color: PANEL } });
    s.addImage({ data: await icon(Ic, BLUE), x: x + 0.22, y: y + 0.22, w: 0.5, h: 0.5 });
    s.addText(h, T({ x: x + 0.9, y: y + 0.17, w: 2.95, h: 0.6, fontSize: 18, bold: true, color: INK, valign: "middle" }));
    s.addText(b, T({ x: x + 0.22, y: y + 0.82, w: 3.6, h: 0.58, fontSize: 12, color: BODY, valign: "top" }));
  }
  s.addText("WHY TODAY'S CHECKS MISS THEM", T({ x: 0.45, y: 5.12, w: 6, h: 0.3, fontSize: 11, bold: true, color: MUTED, charSpacing: 1.5 }));
  [["Annual VAPT", "is a snapshot. The surface changes daily."],
   ["The CMDB", "lists only what teams remembered to register."],
   ["Version-matching scanners", "raise every CVE, so the real ones drown."]].forEach(([b, r], i) => {
    s.addText([{ text: b + " ", options: { bold: true, color: INK } }, { text: r, options: { color: BODY } }], T({ x: 0.45 + i * 4.2, y: 5.5, w: 3.9, h: 0.75, fontSize: 14.5, valign: "top" }));
  });
  s.addShape(pres.shapes.LINE, { x: 0.45, y: 6.35, w: 12.4, h: 0, line: { color: "D1D5DB", width: 1 } });
  s.addText("UC4 asks for one platform that closes all six. That is what we propose.", T({ x: 0.45, y: 6.45, w: 12.4, h: 0.4, fontSize: 14.5, bold: true, color: BLUE }));

  // 4 ── How it works: the numbers from one seed ─────────────────────────────
  pres.addSection({ title: "Solution" });
  s = frame("ONE SEED DOMAIN IN, ONE RANKED LIST OUT", "Solution");
  s.addShape(pres.shapes.RECTANGLE, { x: 0.45, y: 2.55, w: 2.0, h: 0.6, fill: { color: "111111" }, line: { color: "111111" } });
  s.addText("nimbussfb.example", T({ x: 0.45, y: 2.55, w: 2.0, h: 0.6, fontFace: MONO, fontSize: 11.5, color: "FFFFFF", align: "center", valign: "middle" }));
  s.addText("the only input", T({ x: 0.45, y: 3.2, w: 2.0, h: 0.3, fontSize: 12, color: MUTED, align: "center" }));
  const steps = [
    ["DISCOVER", String(S.assets_discovered), "hosts found passively", "CT logs, passive DNS, TLS certificates. One GET per host."],
    ["ATTRIBUTE", String(S.shadow_assets), "shadow assets", `${S.assets_owned} are the bank's. ${S.shadow_assets} of them are missing from its inventory.`],
    ["CHECK", String(S.cve_candidates - S.cve_suppressed), `of ${S.cve_candidates} CVEs can apply`, `${S.cve_suppressed} struck out with a written reason. ${S.cve_kev_applicable} known-exploited ones flagged.`],
    ["MAP VENDORS", String(S.third_parties), "third parties", "From page scripts, DNS, mail and hosting records."],
    ["RANK", String(S.findings), "findings, scored 0-100", `${S.p1} need action first (P1).`],
  ];
  for (let i = 0; i < steps.length; i++) {
    const x = 2.95 + i * 2.05, [k, big, lab, body] = steps[i];
    s.addText(k, T({ x, y: 1.75, w: 1.9, h: 0.3, fontSize: 12, bold: true, color: BLUE, charSpacing: 1.5 }));
    s.addText(big, T({ x, y: 2.1, w: 1.95, h: 1.2, fontFace: HFONT, fontSize: 66, color: "111111", align: "left", valign: "middle" }));
    s.addText(lab, T({ x, y: 3.35, w: 1.85, h: 0.55, fontSize: 14, bold: true, color: INK, valign: "top" }));
    s.addText(body, T({ x, y: 3.95, w: 1.8, h: 1.3, fontSize: 12, color: BODY, valign: "top" }));
    s.addShape(pres.shapes.CHEVRON, { x: x - 0.42, y: 2.5, w: 0.24, h: 0.42, fill: { color: BLUE }, line: { color: BLUE } });
  }
  s.addShape(pres.shapes.LINE, { x: 0.45, y: 5.6, w: 12.4, h: 0, line: { color: "D1D5DB", width: 1 } });
  s.addText([
    { text: "Three things stay true at every step:  ", options: { bold: true, color: INK } },
    { text: "it only looks, it never attacks  ·  it only runs on domains the bank has authorised  ·  every result shows its evidence and how sure we are.", options: { color: BODY } },
  ], T({ x: 0.45, y: 5.8, w: 12.4, h: 0.7, fontSize: 14, valign: "top" }));

  // 3 ── What the inventory misses (real demo hosts) ─────────────────────────
  s = frame("WHAT THE BANK'S OWN INVENTORY MISSES", "Solution");
  s.addText("The demo result, host by host. Every box is something SurfaceIQ found from the one seed domain.", T({ x: 0.45, y: 1.1, w: 9, h: 0.35, fontSize: 15, color: BODY }));
  const inv = R.assets.filter((a) => ["owned", "likely_owned"].includes(a.attribution.label) && !a.attribution.shadow);
  const sh = R.assets.filter((a) => a.attribution.shadow).sort((a, b) => b.risk_max - a.risk_max);
  const other = R.assets.filter((a) => !["owned", "likely_owned"].includes(a.attribution.label));
  const chipPos = {};
  const group = (label, items, x0, cols, style) => {
    s.addText(label, T({ x: x0, y: 1.7, w: cols * 2.0, h: 0.5, fontSize: 14, bold: true, color: INK, valign: "top" }));
    items.forEach((a, i) => {
      const x = x0 + (i % cols) * 1.98, y = 2.3 + Math.floor(i / cols) * 0.56, st = style(a);
      s.addShape(pres.shapes.RECTANGLE, { x, y, w: 1.86, h: 0.44, fill: { color: st.fill }, line: { color: st.line, width: 1, dashType: st.dash || "solid" } });
      s.addText(short(a.host), T({ x: x + 0.05, y, w: 1.76, h: 0.44, fontFace: MONO, fontSize: short(a.host).length > 16 ? 8.5 : 10.5, color: st.text, align: "center", valign: "middle" }));
      chipPos[a.host] = { x, y, w: 1.86, h: 0.44 };
    });
  };
  group(`In the bank's inventory  (${inv.length})`, inv, 0.45, 2, () => ({ fill: "FFFFFF", line: LINE, text: BODY }));
  group(`The bank's, but NOT in its inventory  (${sh.length})`, sh, 4.75, 2, () => ({ fill: AMBER, line: "C98A00", text: "111111" }));
  group(`Not the bank's  (${other.length})`, other, 9.05, 1, (a) => a.attribution.label === "lookalike" ? { fill: PEN, line: PEN, text: "FFFFFF" } : { fill: "FFFFFF", line: LINE, text: MUTED, dash: "dash" });
  const cu = chipPos["uat-netbanking.nimbussfb.example"], ck = chipPos["nimbussfb-kyc-update.example"];
  note(s, "a test copy of netbanking, open to the internet", 4.75, 5.68, 6, { size: 13.5, h: 0.4 });
  await arrow(s, 4.62, 5.85, cu.x - 0.08, cu.y + cu.h / 2 + 0.05, -0.04);
  note(s, "fake KYC page", 11.1, 1.95, 2.0, { h: 0.4 });
  await arrow(s, 11.6, 2.33, ck.x + ck.w + 0.05, ck.y + 0.15, 0.3);
  s.addText([
    { text: "Why it matters to AU Bank:  ", options: { bold: true, color: INK } },
    { text: "RBI's 2023 Master Directions keep the bank accountable for its IT vendors and expect a current asset inventory. CERT-In gives 6 hours to report an incident.", options: { color: BODY } },
  ], T({ x: 0.45, y: 6.3, w: 12.4, h: 0.6, fontSize: 13.5, valign: "top" }));

  // 5 ── The AI, in plain questions ──────────────────────────────────────────
  s = frame("THE AI, AS FOUR PLAIN QUESTIONS", "Solution");
  const uat = R.assets.find((a) => a.host.startsWith("uat-netbanking")), dev = R.assets.find((a) => a.host.startsWith("dev-loans"));
  const ghost = uat.cves.find((c) => c.cve === "CVE-2020-1938");
  const pct = (v) => Math.round(v * 100) + "%";
  const q = [
    ["Is this asset really ours?", "Attribution model, 9 signals: certificate owner, shared certificates, analytics IDs, favicon, network, WHOIS…",
      `uat-netbanking  →  owned, ${pct(uat.attribution.confidence)}`, "certificate org + favicon + bank's network"],
    ["Is it production or a test box?", "Naive Bayes classifier over the host name, page title, headers and certificate.",
      `dev-loans  →  Development, ${pct(dev.environment.confidence)}`, `because of: ${dev.environment.drivers.slice(0, 2).join(", ")}`],
    ["Can this CVE actually hit us?", "P(applies) = version match × detection confidence × preconditions × vendor back-ports.",
      `CVE-2020-1938 on uat-netbanking  →  applies, ${pct(ghost.applicability)}`, "CVE-2021-44228 on netbanking  →  12%, struck out"],
    ["What do we fix first?", "Risk 0 to 100 from severity, exploitability, exposure and business criticality, scaled by confidence.",
      `uat-netbanking  →  ${uat.risk_max} (P1)`, "the score breakdown is shown on every finding"],
  ];
  s.addText("THE QUESTION", T({ x: 0.45, y: 1.3, w: 3, h: 0.3, fontSize: 11, bold: true, color: MUTED, charSpacing: 1.5 }));
  s.addText("HOW THE MODEL ANSWERS IT", T({ x: 4.05, y: 1.3, w: 4, h: 0.3, fontSize: 11, bold: true, color: MUTED, charSpacing: 1.5 }));
  s.addText("FROM OUR DEMO RUN", T({ x: 8.55, y: 1.3, w: 4, h: 0.3, fontSize: 11, bold: true, color: MUTED, charSpacing: 1.5 }));
  q.forEach(([qq, how, ex1, ex2], i) => {
    const y = 1.72 + i * 1.22;
    s.addShape(pres.shapes.LINE, { x: 0.45, y, w: 12.4, h: 0, line: { color: i ? "D1D5DB" : "111111", width: i ? 0.75 : 1.5 } });
    s.addText(qq, T({ x: 0.45, y: y + 0.15, w: 3.4, h: 0.95, fontSize: 19, bold: true, color: INK, valign: "top" }));
    s.addText(how, T({ x: 4.05, y: y + 0.17, w: 4.2, h: 0.95, fontSize: 13, color: BODY, valign: "top" }));
    s.addShape(pres.shapes.RECTANGLE, { x: 8.55, y: y + 0.17, w: 4.3, h: 0.42, fill: { color: PALE }, line: { color: PALE } });
    s.addText(ex1, T({ x: 8.65, y: y + 0.17, w: 4.15, h: 0.42, fontFace: MONO, fontSize: 10.5, color: INK, valign: "middle" }));
    s.addText(ex2, T({ x: 8.65, y: y + 0.66, w: 4.15, h: 0.35, fontFace: i === 2 ? MONO : BFONT, fontSize: i === 2 ? 10.5 : 12, color: i === 2 ? MUTED : BODY, strike: i === 2 ? "sngStrike" : undefined, valign: "middle" }));
  });
  note(s, "Log4Shell: a version-matching scanner would call this critical. No Log4j evidence, so it's struck out.", 0.45, 6.72, 10.6, { size: 12.5, h: 0.35 });

  // 6 ── Architecture ────────────────────────────────────────────────────────
  s = frame("SYSTEM ARCHITECTURE", "Solution");
  const NAVY = "1F2A5C", PILL = "E3EEF9";
  const space = async (x, y, w, h, title, Ic, pills) => {
    s.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: "FFFFFF" }, line: { color: "111111", width: 1.25, dashType: "sysDot" } });
    const tw = Math.min(w - 0.3, 0.75 + title.length * 0.105);
    s.addShape(pres.shapes.RECTANGLE, { x: x + 0.15, y: y - 0.19, w: tw, h: 0.38, fill: { color: BLUE }, line: { color: BLUE } });
    s.addImage({ data: await icon(Ic, "FFFFFF"), x: x + 0.24, y: y - 0.11, w: 0.22, h: 0.22 });
    s.addText(title, T({ x: x + 0.54, y: y - 0.19, w: tw - 0.55, h: 0.38, fontSize: 12, bold: true, color: "FFFFFF", valign: "middle" }));
    const ph = (h - 0.42 - 0.14 * pills.length) / pills.length;
    for (let i = 0; i < pills.length; i++) {
      const [name, sub, PIc] = pills[i], py = y + 0.36 + i * (ph + 0.14);
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.15, y: py, w: w - 0.3, h: ph, rectRadius: 0.12, fill: { color: PILL }, line: { color: PILL } });
      s.addImage({ data: await icon(PIc, NAVY), x: x + 0.27, y: py + ph / 2 - 0.15, w: 0.3, h: 0.3 });
      s.addText([{ text: name, options: { bold: true, color: INK, fontSize: 11.5, breakLine: !!sub } }].concat(sub ? [{ text: sub, options: { color: BODY, fontSize: 9.5 } }] : []),
        T({ x: x + 0.68, y: py, w: w - 0.9, h: ph, valign: "middle" }));
    }
  };
  const flow = (x1, y1, x2, y2, label) => {
    s.addShape(pres.shapes.LINE, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), flipH: x2 < x1, flipV: y2 < y1, line: { color: NAVY, width: 1.75, endArrowType: "triangle" } });
    if (label) s.addText(label, T({ x: Math.min(x1, x2) - 0.25, y: Math.min(y1, y2) - 0.3, w: Math.abs(x2 - x1) + 0.5, h: 0.26, fontSize: 9.5, color: INK, align: "center", valign: "bottom" }));
  };
  await space(0.45, 1.5, 2.65, 2.2, "Bank Space", fa.FaUniversity, [
    ["Seed domains", "authorised allow-list", fa.FaLock], ["CMDB + API catalogue", "what the bank knows", fa.FaClipboardList]]);
  await space(0.45, 4.2, 2.65, 2.6, "Public Internet", fa.FaGlobe, [
    ["CT logs · passive DNS", null, fa.FaSearch], ["TLS · ASN · WHOIS", null, fa.FaCertificate], ["Web roots", "one GET per host", fa.FaWindowMaximize]]);
  await space(3.85, 1.5, 2.85, 5.3, "Discovery Layer", fa.FaSatelliteDish, [
    ["SurfaceIQ CLI", "surfaceiq -t <domain>", fa.FaTerminal], ["Recon core", "recursive, passive-first", fa.FaProjectDiagram],
    ["siq_fingerprint", "technology + version", fa.FaFingerprint], ["siq_cve_intel", "candidate CVEs", fa.FaBug],
    ["siq_env_classifier", "prod / UAT / dev", fa.FaLayerGroup], ["siq_supply_chain", "vendors per host", fa.FaLink]]);
  await space(7.45, 1.5, 2.85, 5.3, "Intelligence Layer", fa.FaBrain, [
    ["Attribution model", "9 signals, with evidence", fa.FaUserCheck], ["CVE applicability", "version × preconditions", fa.FaFilter],
    ["API inventory", "vs the bank's catalogue", fa.FaCode], ["Risk scoring", "explainable 0-100", fa.FaBalanceScale],
    ["Graph + attack paths", "blast radius", fa.FaShareAlt], ["Change diff", "SHA-256 per asset", fa.FaHistory]]);
  await space(11.05, 1.5, 1.85, 2.2, "Threat Intel", fa.FaRss, [
    ["NVD CVSS", null, fa.FaDatabase], ["FIRST EPSS", null, fa.FaChartLine], ["CISA KEV", null, fa.FaExclamationTriangle]]);
  await space(11.05, 4.2, 1.85, 2.6, "Console", fa.FaDesktop, [
    ["React dashboard", null, fa.FaChartPie], ["Attack graph", null, fa.FaShareAlt], ["PDF · CSV", null, fa.FaFileAlt]]);
  flow(3.1, 2.6, 3.85, 2.6, "seeds");
  flow(3.1, 5.5, 3.85, 5.5, "passive");
  flow(6.7, 4.15, 7.45, 4.15, "events");
  flow(11.05, 2.6, 10.3, 2.6, "daily");
  flow(10.3, 5.5, 11.05, 5.5, "REST");

  // 7 ── Unique value proposition ────────────────────────────────────────────
  s = frame("UNIQUE VALUE PROPOSITION", "Solution");
  {
    const cx = 6.67, cy = 6.15, rx = 4.7, ry = 3.75, pad = 0.1;
    const Wp = (rx * 2 + pad * 2) * PPI, Hp = (ry + pad * 2) * PPI;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Wp}" height="${Hp}"><path d="M${(pad + rx - rx * Math.cos(12 * Math.PI / 180)) * PPI} ${(pad + ry - ry * Math.sin(12 * Math.PI / 180)) * PPI} A${rx * PPI} ${ry * PPI} 0 0 1 ${(pad + rx + rx * Math.cos(12 * Math.PI / 180)) * PPI} ${(pad + ry - ry * Math.sin(12 * Math.PI / 180)) * PPI}" fill="none" stroke="#111111" stroke-width="7" stroke-linecap="round"/></svg>`;
    s.addImage({ data: await png(svg), x: cx - rx - pad, y: cy - ry - pad, w: rx * 2 + pad * 2, h: ry + pad * 2 });
    const uvp = [
      [168, "SAFE BY DESIGN", "passive-first, authorised scope only", fa.FaShieldAlt, "E11D48"],
      [140, "EVIDENCE ON EVERY FINDING", "confidence and score breakdown shown", fa.FaSearchPlus, "64748B"],
      [90, "SUPPLY-CHAIN ATTACK PATHS", "vendor → script, DNS or mail → bank asset", fa.FaProjectDiagram, "16A34A"],
      [40, "FEWER FALSE POSITIVES", "CVEs that cannot apply are struck out", fa.FaFilter, "A855F7"],
      [12, "BUILT FOR INDIAN BANKS", "evidence for RBI and CERT-In reviews", fa.FaUniversity, "F97316"],
    ];
    for (const [deg, lab, sub, Ic, col] of uvp) {
      const t = deg * Math.PI / 180, x = cx + rx * Math.cos(t), y = cy - ry * Math.sin(t), d = 0.95;
      s.addShape(pres.shapes.OVAL, { x: x - d / 2, y: y - d / 2, w: d, h: d, fill: { color: "FFFFFF" }, line: { color: col, width: 2.5 } });
      s.addImage({ data: await icon(Ic, col), x: x - 0.22, y: y - 0.22, w: 0.44, h: 0.44 });
      const side = deg === 140 ? "left" : deg === 40 ? "right" : "center";
      const lx = side === "left" ? x + 0.62 : side === "right" ? x - 0.62 - 2.9 : Math.max(0.3, Math.min(W - 3.5, x - 1.6));
      const lw = side === "center" ? 3.2 : 2.9, ly = side === "center" ? y + 0.55 : y - 0.06;
      s.addText(lab, T({ x: lx, y: ly, w: lw, h: 0.36, fontFace: HFONT, fontSize: 16, color: "111111", align: side, valign: "middle" }));
      s.addText(sub, T({ x: lx, y: ly + 0.35, w: lw, h: 0.3, fontSize: 11.5, color: BODY, align: side, valign: "middle" }));
    }
    s.addShape(pres.shapes.CLOUD, { x: cx - 1.75, y: 4.55, w: 3.5, h: 1.6, fill: { color: "FFFFFF" }, line: { color: "111111", width: 2 } });
    s.addText("SURFACEIQ", T({ x: cx - 1.75, y: 4.6, w: 3.5, h: 1.6, fontFace: HFONT, fontSize: 24, color: BLUE, align: "center", valign: "middle" }));
  }

  // ── Demo slides ────────────────────────────────────────────────────────────
  pres.addSection({ title: "Proof of concept" });
  const demo = (title, name, side, head, body) => {
    const sl = frame(title, "Proof of concept");
    sl.__n = 0;
    const left = side === "L", g = shot(sl, name, left ? 0.5 : 4.45, 1.3, 8.35);
    const cx = left ? 9.25 : 0.45, cw = left ? 3.6 : 3.65;
    sl.addText(head, T({ x: cx, y: 1.3, w: cw, h: 1.25, fontSize: 21, bold: true, color: INK, valign: "top" }));
    sl.addText(body, T({ x: cx, y: 2.6, w: cw, h: 1.1, fontSize: 13.5, color: BODY, valign: "top" }));
    return { sl, g, cx, cw, ax: left ? cx - 0.08 : cx + cw + 0.05 };
  };
  let d, e;

  // 7 ── Dashboard
  d = demo("PROOF OF CONCEPT · THE DASHBOARD", "dashboard", "L", "What one domain turned into", "Real console, fictional bank (Nimbus SFB). No AU Bank asset was scanned.");
  e = await mark(d.sl, d.g, [0.79, 0.165, 0.2, 0.08]);
  note(d.sl, "10 known-exploited CVEs that really apply", d.cx, 3.6, d.cw, { h: 0.8 });
  await pointAt(d.sl, d.ax + 0.5, 3.55, e, -0.3);
  e = await mark(d.sl, d.g, [0.375, 0.165, 0.135, 0.08]);
  note(d.sl, "11 hosts the bank owns but has no record of", d.cx, 4.65, d.cw, { h: 0.8 });
  await pointAt(d.sl, d.ax, 4.95, e, 0.12);
  e = await mark(d.sl, d.g, [0.185, 0.905, 0.47, 0.085]);
  note(d.sl, "a payment script on the login page, ranked second", d.cx, 5.75, d.cw, { h: 0.8 });
  await pointAt(d.sl, d.ax, 6.1, e, -0.15);

  // 8 ── CVE applicability
  d = demo("PROOF OF CONCEPT · FEWER FALSE ALARMS", "vulnerabilities-suppressed", "R", `${S.cve_candidates} CVEs matched by version. ${S.cve_suppressed} cannot apply here.`, "They stay on screen, struck out, with the reason written next to them. Nothing is hidden from the analyst.");
  e = await mark(d.sl, d.g, [0.27, 0.545, 0.115, 0.215]);
  note(d.sl, "Log4Shell, flagged three times by version matching", d.cx, 3.95, d.cw, { h: 0.8 });
  await pointAt(d.sl, d.ax, 4.3, e, -0.2);
  await underline(d.sl, d.g.x + 0.672 * d.g.w, d.g.y + 0.582 * d.g.h, 0.255 * d.g.w);
  note(d.sl, "…but no Log4j was actually seen, so it drops out of the queue", d.cx, 5.2, d.cw, { h: 1.1 });
  await arrow(d.sl, d.ax, 5.45, d.g.x + 0.665 * d.g.w, d.g.y + 0.6 * d.g.h, 0.2);

  // 9 ── Supply chain
  d = demo("PROOF OF CONCEPT · THIRD-PARTY RISK", "supply-chain", "L", `${S.third_parties} vendors, ranked by what they can touch`, "Found from page scripts, DNS, mail and hosting records. The score depends on how the vendor reaches the bank, not on who the vendor is.");
  e = await mark(d.sl, d.g, [0.212, 0.165, 0.055, 0.245]);
  note(d.sl, "top risk: a payment script that runs inside the netbanking login page", d.cx, 4.0, d.cw, { h: 1.1 });
  await pointAt(d.sl, d.ax, 4.35, e, 0.25);
  e = await mark(d.sl, d.g, [0.73, 0.2, 0.245, 0.17]);
  note(d.sl, "…and the attack path, spelled out", d.cx, 5.4, d.cw, { h: 0.5 });
  await pointAt(d.sl, d.ax + 0.5, 5.35, e, -0.3);

  // 10 ── Attack graph
  d = demo("PROOF OF CONCEPT · THE ATTACK GRAPH", "graph-path", "L", "A forgotten dev box becomes a path to netbanking", `${R.graph.nodes.length} nodes: assets, technologies, CVEs and vendors. Shared certificates link hosts that look unrelated.`);
  e = await mark(d.sl, d.g, [0.8, 0.765, 0.18, 0.13]);
  note(d.sl, "dev-loans → Apache CVE → shared TLS key → netbanking", d.cx, 4.0, d.cw, { h: 1.1 });
  await pointAt(d.sl, d.ax + 0.4, 4.85, e, 0.3);
  e = await mark(d.sl, d.g, [0.455, 0.53, 0.125, 0.09]);
  note(d.sl, "the same path, lit up on the graph", d.cx, 5.9, d.cw, { h: 0.6 });
  await pointAt(d.sl, d.ax, 6.1, e, 0.2);

  // 11 ── Monitoring
  d = demo("PROOF OF CONCEPT · WHAT CHANGED OVERNIGHT", "monitoring", "L", `${S.changes} changes, ${S.new_findings} new risks`, "Each asset is hashed. Unchanged ones are skipped, and an alert fires only when a change adds risk.");
  e = await mark(d.sl, d.g, [0.595, 0.305, 0.385, 0.075]);
  note(d.sl, "a new look-alike domain with a KYC login form", d.cx, 3.8, d.cw, { h: 0.8 });
  await pointAt(d.sl, d.ax, 4.1, e, 0.2);
  e = await mark(d.sl, d.g, [0.595, 0.63, 0.385, 0.07]);
  note(d.sl, "a promo page was taken down but its DNS still points at the empty bucket: takeover risk", d.cx, 4.85, d.cw, { h: 1.4 });
  await pointAt(d.sl, d.ax, 5.3, e, -0.15);

  // 12 ── Safe by design
  s = frame("IT LOOKS. IT NEVER TOUCHES.", "Proof of concept");
  const crop = await sharp(SHOT("scan-scope")).extract({ left: 1735, top: 722, width: 630, height: 290 }).png().toBuffer();
  const cw = 6.2, ch = cw * 290 / 630;
  s.addShape(pres.shapes.RECTANGLE, { x: 0.46, y: 1.56, w: cw + 0.08, h: ch + 0.08, fill: { color: "FFFFFF" }, line: { color: "D1D5DB", width: 0.75 }, shadow: { type: "outer", color: "000000", opacity: 0.22, blur: 10, offset: 3, angle: 90 } });
  s.addImage({ data: "image/png;base64," + crop.toString("base64"), x: 0.5, y: 1.6, w: cw, h: ch });
  await ellipse(s, 0.75, 1.6 + ch * 0.62, cw - 0.45, ch * 0.34);
  note(s, "we typed a domain that wasn't on the allow-list. The engine refused.", 0.9, 4.95, 5.6, { size: 15, h: 0.9 });
  await arrow(s, 2.2, 4.9, 2.6, 1.6 + ch + 0.1, -0.2);
  const safe = [
    ["Authorised scope only.", "Any domain outside the bank's allow-list is rejected before a single request is sent."],
    ["Passive first.", "Public records plus one ordinary page request per host. No port scans, no brute force."],
    ["No exploitation.", "Whether a CVE applies is inferred from what was observed. Nothing is fired at a system to test it."],
    ["Fictional demo bank.", "Everything in this deck ran on synthetic data. No AU Bank or third-party asset was scanned."],
  ];
  safe.forEach(([h, b], i) => {
    const y = 1.5 + i * 1.3;
    s.addText(String(i + 1), T({ x: 7.35, y, w: 0.6, h: 0.9, fontFace: HFONT, fontSize: 40, color: BLUE, valign: "top" }));
    s.addText(h, T({ x: 8.05, y: y + 0.05, w: 4.8, h: 0.4, fontSize: 18, bold: true, color: INK }));
    s.addText(b, T({ x: 8.05, y: y + 0.47, w: 4.75, h: 0.7, fontSize: 13.5, color: BODY, valign: "top" }));
  });

  // 13 ── UC4 coverage
  pres.addSection({ title: "Fit and plan" });
  s = frame("HOW IT MAPS TO THE UC4 CRITERIA", "Fit and plan");
  const rows = [
    ["Criterion", "Weight", "How SurfaceIQ covers it", "In the demo"],
    ["Asset discovery", "15%", "Passive sources (CT, DNS, ASN, TLS) with recursive pivots", `${S.assets_discovered} hosts from 1 seed`],
    ["Attribution", "10%", "9-signal model with confidence and evidence", `${S.shadow_assets} shadow, ${S.lookalikes} look-alike`],
    ["Web / API inventory", "10%", "REST, SOAP and GraphQL, compared with the API catalogue", `${S.shadow_apis} of ${S.apis} APIs undocumented`],
    ["Environment classification", "5%", "Naive Bayes, 6 classes, shows the tokens it used", `${S.non_prod_exposed} non-prod exposed`],
    ["Technology detection", "10%", "Versions from headers, banners and cookies", "evidence on each technology"],
    ["CVE mapping", "10%", "NVD + EPSS + KEV, then the applicability model", `${S.cve_candidates} candidates, ${S.cve_suppressed} struck out`],
    ["Third-party risk", "10%", "DNS, mail and script vendors, with attack paths", `${S.third_parties} vendors scored`],
    ["Risk prioritisation", "10%", "Explainable 0 to 100 score", `${S.p1} P1, ${S.p2} P2`],
    ["AI / ML innovation", "10%", "Attribution, classifier, probabilistic CVE applicability", "confidence on every finding"],
    ["Monitoring + dashboard", "5% + 5%", "Hash-based diff, graph, risk queue, reports", `${S.changes} changes, ${S.new_findings} new risks`],
  ];
  s.addTable(rows.map((r, i) => r.map((c, j) => ({ text: c, options: {
    bold: i === 0 || j === 0 || (j === 3 && i > 0), color: i === 0 ? "111111" : j === 3 ? BLUE : j === 0 ? INK : BODY,
    fill: { color: i === 0 ? "DCE9F5" : "FFFFFF" }, fontSize: 12, fontFace: BFONT, valign: "middle",
  } }))), { x: 0.45, y: 1.3, w: 12.4, colW: [2.75, 1.05, 5.5, 3.1], rowH: 0.49, border: { type: "solid", pt: 0.75, color: "111111" } });

  // Limitations and challenges
  s = frame("LIMITATIONS & CHALLENGES", "Fit and plan");
  const lim = [
    ["Limitation", "What it means today", "How we plan to handle it"],
    ["Hand-set model weights", "The attribution weights and CVE priors are set by us, not yet learned from data.", "Re-fit them from analyst-confirmed labels during the build phase."],
    ["Outside-in view only", "Some findings cannot be confirmed from outside, so they are marked \"possible\", not \"applies\".", "Keep the confidence visible, and confirm against the bank's own CMDB and scanner data. No active testing."],
    ["Synthetic data so far", "The proof of concept ran on a fictional bank, not at real internet scale.", "Pilot on domains AU Bank authorises and measure precision with its security team."],
    ["Depends on public sources", "CT logs and passive DNS can be incomplete or rate-limited.", "Several sources per signal, caching, and scheduled scans that retry."],
  ];
  s.addTable(lim.map((r, i) => r.map((c, j) => ({ text: c, options: {
    bold: i === 0 || j === 0, color: i === 0 ? BLUE : j === 0 ? INK : BODY, align: i === 0 || j === 0 ? "center" : "left",
    fill: { color: "FFFFFF" }, fontSize: i === 0 ? 14 : 13, fontFace: BFONT, valign: "middle",
  } }))), { x: 0.45, y: 1.35, w: 12.4, colW: [2.7, 4.7, 5.0], rowH: [0.6, 1.05, 1.05, 1.05, 1.05], border: { type: "solid", pt: 1.5, color: "111111" } });
  s.addText("We would rather show these now than have them found later.", T({ x: 0.45, y: 6.35, w: 12.4, h: 0.4, fontSize: 13.5, italic: true, color: MUTED }));

  // 14 ── Roadmap
  s = frame("FROM IDEA TO A PILOT WITH AU BANK", "Fit and plan");
  const phases = [
    ["Idea phase", "now", ["Concept and architecture", "Proof of concept on a fictional bank", "All six UC4 tasks demonstrated"]],
    ["Build", "next", ["Runs on domains AU Bank authorises", "Scheduled scans, alerts to SIEM", "CMDB and API-gateway connectors"]],
    ["Pilot", "with AU Bank", ["Vendor register sync", "RBI and CERT-In evidence packs", "SSO, role-based access, on-prem"]],
    ["Scale", "later", ["NBFCs, insurers, MSSPs", "Look-alike takedown workflow", "Code-repo and mobile-app surface"]],
  ];
  s.addShape(pres.shapes.LINE, { x: 0.9, y: 2.2, w: 11.6, h: 0, line: { color: "111111", width: 2 } });
  phases.forEach(([h, when, items], i) => {
    const x = 0.6 + i * 3.1;
    s.addShape(pres.shapes.OVAL, { x: x + 0.2, y: 2.03, w: 0.34, h: 0.34, fill: { color: i === 0 ? BLUE : "FFFFFF" }, line: { color: i === 0 ? BLUE : "111111", width: 2 } });
    s.addText(h, T({ x: x + 0.2, y: 2.6, w: 2.7, h: 0.5, fontFace: HFONT, fontSize: 26, color: "111111" }));
    s.addText(when, T({ x: x + 0.2, y: 3.1, w: 2.7, h: 0.3, fontSize: 12, italic: true, color: MUTED }));
    s.addText(items.map((t, k) => ({ text: t, options: { breakLine: k < items.length - 1, paraSpaceAfter: 6 } })), T({ x: x + 0.2, y: 3.5, w: 2.65, h: 1.4, fontSize: 13.5, color: BODY, valign: "top" }));
  });
  note(s, "we are here", 1.6, 1.3, 2.2, { size: 15, h: 0.4 });
  await arrow(s, 1.55, 1.55, 1.05, 1.95, 0.3);
  s.addShape(pres.shapes.LINE, { x: 0.45, y: 5.25, w: 12.4, h: 0, line: { color: "D1D5DB", width: 1 } });
  s.addText("WHAT AU BANK WOULD GET", T({ x: 0.45, y: 5.4, w: 5, h: 0.3, fontSize: 11, bold: true, color: MUTED, charSpacing: 1.5 }));
  [["One live inventory", "of every internet-facing asset, API and vendor."],
   ["Patch effort on what applies,", "not on every version match."],
   ["Evidence for regulators:", "vendor risk for RBI reviews, timelines for CERT-In."]].forEach(([b, r], i) => {
    s.addText([{ text: b + " ", options: { bold: true, color: INK } }, { text: r, options: { color: BODY } }], T({ x: 0.45 + i * 4.2, y: 5.8, w: 3.9, h: 0.9, fontSize: 15, valign: "top" }));
  });

  // 15 ── References
  s = frame("REFERENCES", "Fit and plan");
  const refs = [
    "Verizon, 2025 Data Breach Investigations Report: third-party involvement in 30% of breaches",
    "Sansec and public reporting, polyfill.io supply-chain attack affecting 100,000+ websites, June 2024",
    "UK Information Commissioner's Office, British Airways penalty notice (£20m), October 2020",
    "Reserve Bank of India, Master Direction on Outsourcing of Information Technology Services, April 2023",
    "Reserve Bank of India, Master Direction on IT Governance, Risk, Controls and Assurance Practices, November 2023",
    "CERT-In, Directions under section 70B(6) of the IT Act, 28 April 2022 (6-hour incident reporting)",
    "NIST National Vulnerability Database (CVSS), FIRST Exploit Prediction Scoring System (EPSS), CISA Known Exploited Vulnerabilities catalogue",
  ];
  s.addText(refs.map((r, i) => ({ text: r, options: { bullet: { type: "number" }, breakLine: i < refs.length - 1, paraSpaceAfter: 9 } })), T({ x: 0.6, y: 1.4, w: 11.8, h: 4.2, fontSize: 15, color: BODY, valign: "top" }));
  s.addText("All product numbers in this deck come from our proof-of-concept run on a fictional bank, Nimbus Small Finance Bank (nimbussfb.example).", T({ x: 0.6, y: 6.0, w: 11.8, h: 0.5, fontSize: 13, italic: true, color: MUTED }));

  // Thank you / team / demo link
  pres.addSection({ title: "Team" });
  s = pres.addSlide({ masterName: "PLAIN", sectionTitle: "Team" });
  s.addImage({ data: logo, x: 0.6, y: 0.8, w: 0.95, h: 0.95 });
  s.addText("THANK YOU", T({ x: 0.6, y: 1.85, w: 8, h: 1.3, fontFace: HFONT, fontSize: 84, color: "111111", valign: "middle" }));
  s.addText("SurfaceIQ: see your bank the way an attacker does.", T({ x: 0.62, y: 3.15, w: 8, h: 0.45, fontSize: 19, color: BODY }));
  s.addShape(pres.shapes.RECTANGLE, { x: 0.62, y: 3.85, w: 12.1, h: 0.85, fill: { color: PANEL }, line: { color: PANEL } });
  s.addImage({ data: await icon(fa.FaPlayCircle, BLUE), x: 0.82, y: 4.05, w: 0.45, h: 0.45 });
  s.addText([
    { text: "Watch the PoC demo:  ", options: { bold: true, color: INK } },
    { text: "drive.google.com/file/d/1SIWzYdn_FI5FoWksObBB4ggfM4ZY-e5k/view", options: { color: BLUE, underline: { style: "sng" }, hyperlink: { url: "https://drive.google.com/file/d/1SIWzYdn_FI5FoWksObBB4ggfM4ZY-e5k/view" } } },
  ], T({ x: 1.45, y: 3.85, w: 11.1, h: 0.85, fontSize: 15, valign: "middle" }));
  s.addShape(pres.shapes.LINE, { x: 0.62, y: 5.1, w: 12.1, h: 0, line: { color: "111111", width: 1.5 } });
  s.addText("TEAM PERIMETER ZERO", T({ x: 0.62, y: 5.25, w: 5, h: 0.3, fontSize: 11, bold: true, color: MUTED, charSpacing: 1.5 }));
  ["Ishan Gupta", "Parv Mittal", "Aniket Chawardol", "Priyansh Kumar"].forEach((n, i) => {
    s.addText(n, T({ x: 0.62 + i * 3.05, y: 5.6, w: 2.95, h: 0.5, fontFace: HFONT, fontSize: 25, color: "111111" }));
  });
  s.addText("AU Small Finance Bank · Aureka hackathon · Use Case 4", T({ x: 0.62, y: 6.2, w: 8, h: 0.3, fontSize: 12, color: MUTED }));

  const out = path.join(__dirname, "SurfaceIQ_Aureka_UC4.pptx");
  await pres.writeFile({ fileName: out });
  // PowerPoint 2010 rejects ZIP directory entries; repack without them.
  const zip = await JSZip.loadAsync(fs.readFileSync(out));
  const clean = new JSZip();
  for (const [name, f] of Object.entries(zip.files)) if (!f.dir) clean.file(name, await f.async("nodebuffer"), { createFolders: false });
  fs.writeFileSync(out, await clean.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  console.log("wrote", out);
})();
