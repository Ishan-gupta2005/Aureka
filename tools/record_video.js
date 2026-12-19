// Records the SurfaceIQ prototype walkthrough (no captions, no voice) as JPEG frames via the
// Chrome DevTools screencast, then encodes a 1080p MP4 with ffmpeg.
// Needs: console on :3100, API on :8090, and `npm i playwright-core ffmpeg-static` (Chrome installed).
// Usage: node tools/record_video.js <workdir> <out.mp4>
const { chromium } = require("playwright-core");
const ffmpeg = require("ffmpeg-static");
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const work = path.resolve(process.argv[2] || "video_work");
const out = path.resolve(process.argv[3] || "SurfaceIQ_prototype_demo.mp4");
const BASE = "http://localhost:3100";
fs.mkdirSync(path.join(work, "frames"), { recursive: true });
for (const f of fs.readdirSync(path.join(work, "frames"))) fs.unlinkSync(path.join(work, "frames", f));

const OVERLAY = `
(() => {
  if (window.__siq) return; window.__siq = true;
  const boot = () => {
  const st = document.createElement("style");
  st.textContent = \`
    #siq-cap{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:99999;max-width:1180px;
      background:rgba(2,6,23,.94);border:1px solid rgba(16,185,129,.55);border-radius:14px;padding:14px 26px;
      color:#f1f5f9;font:600 23px/1.35 'Segoe UI',system-ui,sans-serif;text-align:center;
      box-shadow:0 12px 40px rgba(0,0,0,.6);opacity:0;transition:opacity .35s}
    #siq-cap small{display:block;margin-top:4px;font:400 15px/1.3 'Segoe UI',system-ui,sans-serif;color:#94a3b8}
    #siq-cap b{color:#34d399}
    #siq-cur{position:fixed;z-index:100000;width:22px;height:22px;border-radius:50%;margin:-11px 0 0 -11px;
      background:rgba(52,211,153,.35);border:2px solid #34d399;pointer-events:none;left:-50px;top:-50px;transition:transform .15s}
    #siq-cur.down{transform:scale(.6);background:rgba(52,211,153,.8)}
    #siq-end{position:fixed;inset:0;z-index:100001;background:#0b1220;display:flex;flex-direction:column;align-items:center;
      justify-content:center;gap:18px;color:#f1f5f9;font-family:'Segoe UI',system-ui,sans-serif;opacity:0;transition:opacity .6s;pointer-events:none}
    #siq-end h1{font:800 76px/1 'Segoe UI',sans-serif;margin:0} #siq-end h2{font:700 30px/1.2 'Segoe UI',sans-serif;color:#34d399;margin:0}
    #siq-end p{font:400 20px/1.4 'Segoe UI',sans-serif;color:#9fb0c7;margin:0} #siq-end .t{font:600 24px/1.4 'Segoe UI',sans-serif;color:#f1f5f9;margin-top:22px}
  \`;
  document.head.appendChild(st);
  for (const id of ["siq-cap", "siq-cur", "siq-end"]) { const d = document.createElement("div"); d.id = id; document.body.appendChild(d); }
  addEventListener("mousemove", (e) => { const c = document.getElementById("siq-cur"); c.style.left = e.clientX + "px"; c.style.top = e.clientY + "px"; }, true);
  addEventListener("mousedown", () => document.getElementById("siq-cur").classList.add("down"), true);
  addEventListener("mouseup", () => document.getElementById("siq-cur").classList.remove("down"), true);
  window.__cap = (html) => { const c = document.getElementById("siq-cap"); if (!html) { c.style.opacity = 0; return; } c.innerHTML = html; c.style.opacity = 1; };
  window.__end = (html) => { const e = document.getElementById("siq-end"); e.innerHTML = html; e.style.opacity = 1; };
  };
  if (document.body) boot(); else addEventListener("DOMContentLoaded", boot);
})();`;

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.2 });
  await ctx.addInitScript(OVERLAY);
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  const frames = [];
  let n = 0;
  cdp.on("Page.screencastFrame", async (f) => {
    const file = path.join(work, "frames", `f${String(n++).padStart(6, "0")}.jpg`);
    fs.writeFileSync(file, Buffer.from(f.data, "base64"));
    frames.push({ file, t: f.metadata.timestamp });
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });

  let mx = 800, my = 450;
  const wait = (ms) => p.waitForTimeout(ms);
  const cap = async () => {}; // captions disabled: the recording is a clean screen capture
  const moveTo = async (x, y) => {
    const steps = 28, sx = mx, sy = my;
    for (let i = 1; i <= steps; i++) { const k = i / steps, e = k * k * (3 - 2 * k); await p.mouse.move(sx + (x - sx) * e, sy + (y - sy) * e); await wait(16); }
    mx = x; my = y;
  };
  const click = async (sel, opts = {}) => {
    const loc = typeof sel === "string" ? p.locator(sel).first() : sel;
    await loc.scrollIntoViewIfNeeded();
    const b = await loc.boundingBox();
    await moveTo(b.x + (opts.dx ?? b.width / 2), b.y + (opts.dy ?? b.height / 2));
    await wait(250); await p.mouse.down(); await wait(110); await p.mouse.up(); await wait(opts.after ?? 700);
  };
  const scroll = async (total, ms = 1800) => {
    const steps = Math.round(ms / 30);
    for (let i = 0; i < steps; i++) { await p.evaluate((d) => document.querySelector("main")?.scrollBy(0, d), total / steps); await wait(30); }
  };
  const nav = async (label) => { await cap(""); return click(`aside a:has-text("${label}"), nav a:has-text("${label}")`, { after: 900 }); };
  const scene = async (name, fn) => { try { await fn(); console.log("ok  ", name); } catch (e) { console.log("FAIL", name, String(e).split("\n")[0]); } };

  await p.goto(BASE + "/", { waitUntil: "networkidle" });
  await wait(600);
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 2 });

  await scene("landing", async () => {
    await moveTo(900, 520);
    await cap("<b>SurfaceIQ</b>: external attack surface and supply-chain intelligence for banks", "Prototype walkthrough. Demo data is a fictional bank, Nimbus SFB. No real bank is scanned.");
    await wait(5000);
    await click('a:has-text("Open Console")', { after: 1000 });
    await click('button:has-text("Enter demo console")', { after: 1500 });
  });

  await scene("engine", async () => {
    await nav("Engine & Scans");
    await cap();
    await moveTo(760, 560); await wait(6000);
    await cap("Anything outside the <b>authorised scope</b> is refused");
    await click('input[placeholder="domain.tld"]', { after: 300 });
    await p.keyboard.type("example.com", { delay: 90 });
    await click('button:has-text("Discover")', { after: 3200 });
  });

  await scene("dashboard", async () => {
    await nav("Dashboard");
    await cap("From <b>one seed domain</b>: 26 hosts, 11 shadow assets missing from the CMDB,<br>5 non-production systems exposed, 10 known-exploited CVEs that apply");
    await moveTo(700, 300); await wait(900); await moveTo(1500, 300); await wait(2400);
    await scroll(330, 1200); await moveTo(900, 420); await wait(3600); // "How sure are we?" strip
    await scroll(420, 1400); await wait(2200);
  });

  await scene("assets", async () => {
    await nav("Assets & Attribution");
    await cap("Every asset is <b>attributed by a model</b>: a confidence score and the evidence behind it");
    await click("text=uat-netbanking.nimbussfb.example", { after: 1200 });
    await moveTo(1380, 330); await wait(3600);
    await cap("<b>11 shadow assets</b>: owned by the bank, but missing from its inventory");
    await click('button:has-text("Shadow (not in CMDB)")', { after: 3200 });
  });

  await scene("apis", async () => {
    await nav("API Inventory");
    await cap("<b>6 APIs</b> found across REST, SOAP and GraphQL. 5 are not in the bank's API catalogue");
    await moveTo(900, 420); await wait(4200);
  });

  await scene("cves", async () => {
    await nav("CVE Intelligence");
    await cap("A version-matching scanner reports <b>23 CVEs</b>. Each is scored for whether it really applies here");
    await moveTo(1200, 520); await wait(3000);
    await scroll(1500, 2600);
    await cap("<b>5 are suppressed</b>, each with a written reason. Struck out, not hidden");
    await moveTo(1250, 640); await wait(4200);
  });

  await scene("supply", async () => {
    await nav("Supply Chain");
    await cap("<b>17 third parties</b> mapped from scripts, DNS, mail and hosting records");
    await moveTo(760, 330); await wait(3200);
    await cap("Top vendor risk: a <b>payment script on the netbanking login page</b>. If compromised, it can skim credentials and OTPs");
    await click('button:has-text("Razorpay")', { after: 600 });
    await moveTo(1380, 330); await wait(3400);
    await click('button:has-text("Microsoft 365")', { after: 600 });
    await scroll(-2000, 400); await moveTo(1380, 520); await wait(3600); // vendor KEV record
    await scroll(700, 1800); await moveTo(800, 500); await wait(4200);  // software dependencies
  });

  await scene("threat", async () => {
    await nav("Threat Intelligence");
    await moveTo(760, 300); await wait(3200);
    await click("tbody tr >> nth=0", { after: 900 });
    await moveTo(900, 520); await wait(4200);
    await click("tbody tr >> nth=2", { after: 900 });
    await moveTo(900, 600); await wait(4200);
  });

  await scene("graph", async () => {
    await nav("Attack Graph");
    await cap("One <b>attack-surface graph</b>: organisation, assets, technologies, CVEs and vendors");
    await moveTo(820, 520); await wait(3000);
    await cap("A forgotten dev server reaches <b>netbanking</b> through a shared TLS certificate: blast radius 4");
    await click(p.locator('button:has-text("dev-loans")').first(), { after: 5200 });
  });

  await scene("risk", async () => {
    await nav("Risk Queue");
    await cap("<b>53 findings</b> ranked 0 to 100 by severity, exploitability, exposure and business criticality");
    await moveTo(900, 420); await wait(3000);
    await cap("Each finding shows <b>why it scored that way</b> and what to do next");
    await click("tbody tr >> nth=0", { after: 1200 });
    await moveTo(1300, 420); await wait(4200);                      // validation state + AI analyst
    await p.evaluate(() => document.querySelector(".fixed.inset-0 > div")?.scrollBy(0, 900)); await wait(1200);
    await click('.fixed.inset-0 button:has-text("acknowledged")', { after: 900 });
    await click('.fixed.inset-0 input[placeholder^="Owner"]', { after: 200 });
    await p.keyboard.type("netbanking-ops", { delay: 70 }); await p.keyboard.press("Tab"); await wait(1800);
    await p.keyboard.press("Escape");
    await p.mouse.click(200, 450); await wait(600);                   // close the drawer
  });

  await scene("monitoring", async () => {
    await nav("Change Monitoring");
    await cap("<b>Scan-to-scan diff</b>: 8 changes, 7 new risks. Alerts fire on new risk, not on every change", "Caught here: a look-alike KYC domain and a dangling CNAME open to sub-domain takeover.");
    await moveTo(1250, 420); await wait(6500);
  });

  await scene("reports", async () => {
    await nav("Reports");
    await cap("Board PDF and findings CSV exports for GRC or SIEM import");
    await moveTo(820, 360); await wait(2600); await moveTo(1300, 600); await wait(2200);
    await scroll(700, 1600); await wait(3600);                         // audit trail
  });

  await scene("live-estate", async () => {
    await nav("Engine & Scans");
    await click('button:has-text("ishan-gupta.dev")', { after: 2200 });
    await nav("Dashboard"); await moveTo(900, 300); await wait(4200);
    await nav("API Inventory"); await moveTo(900, 380); await wait(4200);
    await nav("CVE Intelligence"); await moveTo(1200, 520); await wait(4600);
  });

  await scene("live-aubank", async () => {
    // AU Bank: passive discovery + one rate-limited page load per host. The threat-intel page is deliberately not shown.
    await nav("Engine & Scans");
    await click('button:has-text("aubank.in")', { after: 2400 });
    await nav("Dashboard"); await moveTo(900, 300); await wait(4200);
    await nav("Assets & Attribution"); await moveTo(800, 420); await wait(3600);
    await nav("CVE Intelligence"); await moveTo(1200, 300); await wait(2600);
    await scroll(900, 2000); await moveTo(1250, 560); await wait(3800);   // 16 candidates, none raised, each with its reason
    await nav("Supply Chain"); await moveTo(900, 420); await wait(3600);
    await nav("Engine & Scans");
    await click('button:has-text("Synthetic")', { after: 1500 }).catch(() => {});
  });

  await scene("end", async () => {
    await cap("");
    await p.evaluate(() => window.__end(
      `<h1>SurfaceIQ</h1><h2>See your bank the way attackers do</h2>
       <p class="t">Ishan Gupta &nbsp;·&nbsp; Parv Mittal &nbsp;·&nbsp; Aniket Chawardol &nbsp;·&nbsp; Priyansh Kumar</p>
       <p>AU Small Finance Bank &nbsp;·&nbsp; Aureka hackathon &nbsp;·&nbsp; Use Case 4</p>
       <p>Shown: a fictional bank, a live scan of our own test estate, and AU Bank (passive + one rate-limited page load per host).</p>`));
    await wait(700);
    await wait(6000); // keeps frames flowing on the end card
  });

  const tEnd = Date.now() / 1000;
  await cdp.send("Page.stopScreencast");
  await browser.close();

  // concat list with per-frame durations
  const lines = [];
  for (let i = 0; i < frames.length; i++) {
    const d = i + 1 < frames.length ? frames[i + 1].t - frames[i].t : Math.max(tEnd - frames[i].t, 1.5);
    lines.push(`file '${frames[i].file.replace(/\\/g, "/")}'`, `duration ${Math.max(d, 0.001).toFixed(4)}`);
  }
  lines.push(`file '${frames[frames.length - 1].file.replace(/\\/g, "/")}'`);
  const list = path.join(work, "frames.txt");
  fs.writeFileSync(list, lines.join("\n"));
  const total = tEnd - frames[0].t;
  console.log(`frames: ${frames.length}, duration ≈ ${total.toFixed(1)}s (wall ${(tEnd - frames[0].t).toFixed(1)}s)`);
  execFileSync(ffmpeg, ["-y", "-f", "concat", "-safe", "0", "-i", list,
    "-vf", "scale=1920:1080:flags=lanczos,fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "18",
    "-movflags", "+faststart", out], { stdio: ["ignore", "ignore", "inherit"] });
  console.log("wrote", out);
})();
