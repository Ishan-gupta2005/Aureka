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
  window.__url = (text) => { let u = document.getElementById("siq-url"); if (!u) { u = document.createElement("div"); u.id = "siq-url";
    u.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:100002;background:#0f172a;color:#e2e8f0;font:600 15px/1 Consolas,monospace;padding:9px 16px;border-bottom:2px solid #10b981";
    document.body.appendChild(u); } u.textContent = "\u{1F512} " + text; };
  window.__card = (title, lines) => { let c = document.getElementById("siq-card"); if (!c) { c = document.createElement("div"); c.id = "siq-card";
    c.style.cssText = "position:fixed;right:24px;bottom:24px;z-index:100002;max-width:640px;background:rgba(2,6,23,.95);border:1px solid #10b981;border-radius:12px;padding:14px 18px;color:#e2e8f0;font:14px/1.5 Consolas,monospace;box-shadow:0 12px 40px #0009";
    document.body.appendChild(c); } c.innerHTML = "<div style='color:#34d399;font:700 13px Segoe UI,sans-serif;margin-bottom:6px;text-transform:uppercase;letter-spacing:.05em'>" + title + "</div>" + lines.map((l) => "<div>" + l + "</div>").join(""); };
  };
  if (document.body) boot(); else addEventListener("DOMContentLoaded", boot);
})();`;

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.2, acceptDownloads: true });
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
  // pacing: every dwell (wait) in a scene is stretched by that scene's factor from tools/video/pace.json, so the
  // picture stays up as long as the voice-over needs; pointer motion and scrolling (tick) keep their speed
  const PACE = process.env.SIQ_PACE === "off" ? {} : (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, "video", "pace.json"), "utf8")); } catch { return {}; } })();
  let factor = 1, waited = 0;
  const timeline = [];
  const tick = (ms) => p.waitForTimeout(ms);
  const wait = (ms) => { waited += ms; return p.waitForTimeout(ms * factor); };
  const cap = async () => {}; // captions disabled: the recording is a clean screen capture
  const moveTo = async (x, y) => {
    const steps = 28, sx = mx, sy = my;
    for (let i = 1; i <= steps; i++) { const k = i / steps, e = k * k * (3 - 2 * k); await p.mouse.move(sx + (x - sx) * e, sy + (y - sy) * e); await tick(16); }
    mx = x; my = y;
  };
  const click = async (sel, opts = {}) => {
    const loc = typeof sel === "string" ? p.locator(sel).first() : sel;
    await loc.scrollIntoViewIfNeeded();
    const b = await loc.boundingBox();
    await moveTo(b.x + (opts.dx ?? b.width / 2), b.y + (opts.dy ?? b.height / 2));
    await tick(250); await p.mouse.down(); await tick(110); await p.mouse.up(); await wait(opts.after ?? 700);
  };
  const scroll = async (total, ms = 1800) => {
    const steps = Math.round(ms / 30);
    for (let i = 0; i < steps; i++) { await p.evaluate((d) => document.querySelector("main")?.scrollBy(0, d), total / steps); await tick(30); }
  };
  const nav = async (label) => { await cap(""); return click(`aside a:has-text("${label}"), nav a:has-text("${label}")`, { after: 900 }); };
  // Chrome's screencast can stall after a document swap (setContent) and keep the previous page on screen;
  // restarting it per scene keeps every scene's frames flowing
  const scene = async (name, fn) => {
    await cdp.send("Page.stopScreencast").catch(() => {});
    await cdp.send("Page.startScreencast", SCREENCAST).catch(() => {});
    factor = PACE[name] ?? 1; waited = 0; const t0 = Date.now() / 1000;
    try { await fn(); console.log("ok  ", name); } catch (e) { console.log("FAIL", name, String(e).split("\n")[0]); }
    timeline.push({ name, t0, t1: Date.now() / 1000, waits: waited / 1000, factor });
  };

  await p.goto(BASE + "/", { waitUntil: "networkidle" });
  await wait(600);
  const SCREENCAST = { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 2 };
  await cdp.send("Page.startScreencast", SCREENCAST);

  // full-screen panel; the animated bar keeps Chrome painting frames on an otherwise static page
  const PANEL_TICK = `<style>@keyframes siqtick{from{width:0}to{width:100%}}</style><div style="position:fixed;left:0;bottom:0;height:3px;background:#10b981;animation:siqtick 9s linear infinite"></div>`;
  const panel = async (html) => { await p.setContent(html.replace("</body>", PANEL_TICK + "</body>")); };
  // info card that doesn't depend on the page's init script (works on any document, including SPA navigations)
  const showCard = async (title, lines) => {
    try {
      await p.evaluate(([t, ls]) => {
        let c = document.getElementById("siq-card");
        if (!c) { c = document.createElement("div"); c.id = "siq-card"; document.body.appendChild(c); }
        c.style.cssText = "position:fixed;right:24px;bottom:24px;z-index:2147483646;max-width:660px;background:rgba(2,6,23,.96);border:1px solid #10b981;border-radius:12px;padding:14px 18px;color:#e2e8f0;font:14px/1.55 Consolas,monospace;box-shadow:0 12px 40px #0009";
        c.innerHTML = "<div style='color:#34d399;font:700 13px Segoe UI,sans-serif;margin-bottom:6px;text-transform:uppercase;letter-spacing:.05em'>" + t + "</div>" + ls.map((l) => "<div>" + l + "</div>").join("");
      }, [title, lines]);
    } catch (e) { console.log("card failed:", String(e).split("\n")[0]); }
  };
  // real (non-console) page: show its address, since a headless browser has no address bar
  const site = async (url, opts = {}) => {
    await p.goto(url, { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
    await p.evaluate(() => window.__url(location.href)).catch(() => {});
    await wait(opts.after ?? 1500);
  };
  const consoleAt = async (path) => { await p.goto(BASE + path, { waitUntil: "networkidle" }); await wait(900); };
  // switch the data source through the API without opening Engine & Scans: that page's log lists the live scan's
  // host names, and the real bank's individual hosts stay out of the video
  const quietSource = async (source, domain) => {
    const q = new URLSearchParams({ source, ...(domain ? { domain } : {}) });
    const r = await ctx.request.post(`${BASE}/api/source?${q}`);
    if (!r.ok()) throw new Error(`source switch failed: HTTP ${r.status()}`);
  };
  const source = async (match) => { await consoleAt("/scan"); await click(`button:has-text("${match}")`, { after: 2200 }).catch(() => {}); };

  await scene("landing", async () => {
    await moveTo(900, 520); await wait(4200);
    await click('a:has-text("Open Console")', { after: 1000 });
    await click('button:has-text("Enter demo console")', { after: 1200 });
  });

  await scene("cli", async () => {
    // a recorded engine run on our own test domain (real output, replayed ~3x faster)
    await p.goto("file:///" + path.resolve(__dirname, "video", "cli_replay.html").replace(/\\/g, "/"));
    await p.waitForFunction(() => window.__done === true, null, { timeout: 120000 }).catch(() => {});
    await wait(2500);
  });

  await scene("estate-sites", async () => {
    // the real test-estate sites, and what the scanner sees on them
    await site("https://uat-netbanking.ishan-gupta.dev/", { after: 1200 });
    await p.evaluate(async () => {
      const r = await fetch(location.href, { cache: "no-store" });
      window.__card("What the scanner sees", [`HTTP ${r.status}`, `X-Powered-By: ${r.headers.get("x-powered-by")}`, "title: " + document.title,
        "&rarr; SurfaceIQ: <b>Tomcat 9.0.30</b>, <b>UAT environment exposed</b>"]);
    }).catch(() => {});
    await wait(5200);
    await site("https://netbanking.ishan-gupta.dev/app.js", { after: 600 });
    for (let i = 0; i < 4; i++) {          // re-render the real file as a readable code view, highlight the hidden API
      try {
        await p.evaluate(async () => {
          const src = await (await fetch(location.href, { cache: "no-store" })).text();
          const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
          document.body.innerHTML = `<pre style="margin:0;padding:70px 40px;font:22px/1.6 Consolas,monospace;white-space:pre-wrap;background:#fff;color:#1f2937">${
            esc(src).replace(/mobile-api\.ishan-gupta\.dev[^']*/, (m) => `<mark style="background:#fbbf24;color:#111;padding:2px 4px">${m}</mark>`)}</pre>`;
          window.__url(location.href);
          window.__card("Hidden API", ["mobile-api.ishan-gupta.dev has no page and no link:", "it appears only inside this JavaScript file",
            "&rarr; SurfaceIQ found it and inventoried it (401: needs auth)"]);
        });
        if (await p.evaluate(() => !!document.querySelector("mark"))) break;
      } catch (e) { console.log("app.js view retry:", String(e).split("\n")[0]); }
      await wait(700);
    }
    await wait(5200);
    await site("https://api-docs.ishan-gupta.dev/", { after: 3500 });
    await showCard("Internal endpoint in public docs", ["/v1/internal/kyc is listed here,", "but missing from the public API spec", "&rarr; SurfaceIQ flags it on the API inventory"]);
    await moveTo(700, 500); await wait(5200);
  });

  await scene("estate-console", async () => {
    await consoleAt("/dashboard"); await wait(400);
    await source("ishan-gupta.dev");
    await consoleAt("/assets"); await moveTo(800, 400); await wait(3400);
    await consoleAt("/apis"); await moveTo(900, 380); await wait(4200);
    await consoleAt("/vulnerabilities"); await moveTo(1200, 520); await wait(4600);
  });

  await scene("eval", async () => {
    // the scorecard against the test estate's answer key (real output of python -m ai.eval)
    const txt = fs.readFileSync(path.join(__dirname, "video", "eval_estate.txt"), "utf8").trim().split(/\r?\n/);
    const cmd = txt[0], rows = txt.slice(1).filter((l) => l.startsWith("|") && !/^\|---/.test(l)).map((l) => l.split("|").slice(1, -1).map((c) => c.trim()));
    const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    await panel(`<html><body style="margin:0;background:#0b1020;color:#cbd5e1;font:20px/1.6 Consolas,monospace;padding:50px 60px">
      <div style="color:#34d399;margin-bottom:26px">${esc(cmd)}</div>
      <table style="border-collapse:collapse;width:100%;font:21px/1.5 'Segoe UI',sans-serif">${rows.map((r, i) => `<tr style="border-bottom:1px solid #1f2a44">${
        r.map((c, j) => `<${i ? "td" : "th"} style="padding:12px 16px;text-align:left;${i ? "" : "color:#64748b;font-size:15px;text-transform:uppercase"}${j === 1 && i ? ";color:#34d399;font-weight:700" : ""}">${esc(c)}</${i ? "td" : "th"}>`).join("")}</tr>`).join("")}</table>
      <div style="margin-top:24px;color:#64748b;font-size:15px">Scored against the known answer key of our own test estate (9 assets)</div></body></html>`);
    await wait(800); await moveTo(900, 450); await wait(7000);
  });

  await scene("demo-dashboard", async () => {
    await source("Synthetic");
    await consoleAt("/dashboard"); await moveTo(900, 300); await wait(2600);
    await scroll(330, 1200); await moveTo(900, 420); await wait(3400);
  });

  await scene("shadow-graph", async () => {
    await nav("Assets & Attribution");
    await click('button:has-text("Shadow (not in CMDB)")', { after: 900 });
    await click("text=uat-netbanking.nimbussfb.example", { after: 900 }); await moveTo(1380, 330); await wait(3600);
    await nav("Attack Graph"); await moveTo(820, 520); await wait(2200);
    await click(p.locator('button:has-text("dev-loans")').first(), { after: 4800 });
  });

  await scene("threat", async () => {
    await nav("Threat Intelligence");
    await moveTo(760, 300); await wait(2400);
    await click("tbody tr >> nth=0", { after: 900 }); await moveTo(900, 520); await wait(3600);
    await click("tbody tr >> nth=2", { after: 900 }); await moveTo(900, 600); await wait(3400);
  });

  await scene("supply", async () => {
    await nav("Supply Chain");
    await click('button:has-text("Razorpay")', { after: 600 }); await moveTo(1380, 330); await wait(3000);
    await scroll(700, 1600); await moveTo(800, 500); await wait(3600);
  });

  await scene("ai", async () => {
    // where the AI is, then the CVE page where the local LLM analyst's verdict sits next to the applicability model
    const items = [
      ["Attribution model", "9 signals (certificate org &amp; SANs, analytics IDs, favicon, ASN, DNS links) decide what belongs to the bank"],
      ["Environment classifier", "Naive Bayes with hostname-position features: Prod / UAT / QA / Dev / Test / Sandbox"],
      ["CVE applicability model", "version range &times; detection confidence &times; preconditions &times; backports: does this CVE really apply?"],
      ["Local LLM analyst", "qwen3.5:2b running on our machine (no bank data leaves it): a second opinion on every CVE, uncertain attributions and new assets, citing its evidence and saying what it can't confirm"],
      ["Look-alike classifier", "scores domains that imitate the bank: homoglyphs, brand and urgency words, favicon reuse"]];
    await panel(`<html><body style="margin:0;background:#0b1020;color:#e2e8f0;font-family:Segoe UI,sans-serif;padding:70px 90px">
      <div style="color:#34d399;font:700 16px Segoe UI;letter-spacing:.08em;text-transform:uppercase">Where the AI is</div>
      <div style="font:800 40px Segoe UI;margin:10px 0 34px">Models decide, the local LLM explains, rules cross-check</div>
      ${items.map(([t, d], i) => `<div style="display:flex;gap:22px;margin-bottom:22px;align-items:flex-start">
        <div style="min-width:44px;height:44px;border-radius:10px;background:${i === 3 ? "#7c3aed" : "#10b98126"};color:${i === 3 ? "#fff" : "#34d399"};font:700 20px Segoe UI;display:flex;align-items:center;justify-content:center">${i + 1}</div>
        <div><div style="font:700 23px Segoe UI">${t}</div><div style="font:18px/1.5 Segoe UI;color:#94a3b8">${d}</div></div></div>`).join("")}
      </body></html>`);
    await wait(800); await moveTo(800, 480); await wait(8200);
    await consoleAt("/vulnerabilities"); await moveTo(1180, 470); await wait(4200);
  });

  await scene("risk", async () => {
    await nav("Risk Queue"); await moveTo(900, 420); await wait(1800);
    await click("tbody tr >> nth=0", { after: 1200 });
    await moveTo(1300, 420); await wait(4200);
    await p.evaluate(() => document.querySelector(".fixed.inset-0 > div")?.scrollBy(0, 900)); await wait(1000);
    await click('.fixed.inset-0 button:has-text("acknowledged")', { after: 900 });
    await p.keyboard.press("Escape"); await p.mouse.click(200, 450); await wait(500);
  });

  await scene("monitoring-scope", async () => {
    await nav("Change Monitoring"); await moveTo(900, 360); await wait(3800);   // new assets (48 h) with AI provenance
    await scroll(600, 1400); await wait(2400);
    await nav("Engine & Scans");                                               // anything outside the allow-list is refused
    await click('input[placeholder="domain.tld"]', { after: 300 });
    await p.keyboard.type("example.com", { delay: 80 });
    await click('button:has-text("Discover")', { after: 3200 });
  });

  await scene("reports", async () => {
    await nav("Reports"); await moveTo(820, 360); await wait(1600);
    // download the board PDF exactly as a user would, then show its real pages
    const pdfPath = path.join(work, "board-report.pdf");
    const btn = p.locator('button:has-text("Download")').first();
    const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 20000 }), click(btn, { after: 600 })]);
    await dl.saveAs(pdfPath);
    const pages = JSON.parse(execFileSync("python", ["-c",
      "import sys,json,base64,pymupdf as m;d=m.open(sys.argv[1]);print(json.dumps([base64.b64encode(pg.get_pixmap(dpi=110).tobytes('png')).decode() for pg in d][:3]))",
      pdfPath], { maxBuffer: 64 * 1024 * 1024 }).toString());
    await panel(`<html><body style="margin:0;background:#1e293b;padding:34px 40px">
      <div style="color:#94a3b8;font:15px Segoe UI,sans-serif;margin-bottom:14px">${dl.suggestedFilename()} &middot; downloaded from the Reports page</div>
      <div id="pages" style="display:flex;gap:26px">${pages.map((b) => `<img src="data:image/png;base64,${b}" style="width:560px;box-shadow:0 10px 30px #0008;background:#fff">`).join("")}</div></body></html>`);
    await wait(1000); await moveTo(500, 500); await wait(4200);
    for (let i = 0; i < 30; i++) { await p.evaluate(() => window.scrollBy(0, 12)); await tick(40); }
    await wait(3000);
    await p.goBack().catch(() => {});
    await consoleAt("/reports"); await scroll(700, 1400); await wait(2600);   // audit trail
  });

  await scene("aubank", async () => {
    // AU Bank: the old domain redirects to the new RBI .bank.in domain; then SurfaceIQ's view (passive + light scan)
    // the redirect evidence: real answers from AU Bank (one HEAD request each, captured with curl)
    const proof = fs.readFileSync(path.join(__dirname, "video", "redirect_proof.txt"), "utf8");
    await panel(`<html><body style="margin:0;background:#0b1020;color:#cbd5e1;font:22px/1.7 Consolas,monospace;padding:60px 70px">
      <div style="color:#64748b;font-size:15px;margin-bottom:18px">AU Bank, real responses (captured with curl, one request each)</div>
      <pre style="margin:0">${proof.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/^(\$.*)$/gm, '<span style="color:#34d399">$1</span>')
        .replace(/(Location: \S+)/g, '<span style="background:#fbbf24;color:#111">$1</span>')}</pre></body></html>`);
    await wait(800);
    await showCard("Real target: AU Bank", ["aubank.in now redirects to <b>au.bank.in</b>,", "RBI's bank-only .bank.in registry", "&rarr; SurfaceIQ's threat intel had flagged it as the bank's own;", "both domains were scanned"]);
    await wait(6200);
    await quietSource("live", "au.bank.in");
    await consoleAt("/dashboard"); await moveTo(900, 300); await wait(4000);
    // the asset list is skipped on purpose: individual findings on the real bank stay out of a public video
    await consoleAt("/vulnerabilities"); await moveTo(1200, 300); await wait(2200); await scroll(900, 1800); await wait(3000);
    await consoleAt("/supply-chain"); await moveTo(900, 420); await wait(3400);
    await quietSource("demo");
  });

  await scene("end", async () => {
    await cap("");
    await p.evaluate(() => window.__end(
      `<h1>SurfaceIQ</h1><h2>See your bank the way attackers do</h2>
       <p class="t">Ishan Gupta &nbsp;·&nbsp; Parv Mittal &nbsp;·&nbsp; Aniket Chawardol &nbsp;·&nbsp; Priyansh Kumar</p>
       <p>AU Small Finance Bank &nbsp;·&nbsp; Aureka hackathon &nbsp;·&nbsp; Use Case 4</p>
       <p>Shown: a live scan of our own test estate, a fictional demo bank, and AU Bank (passive + one rate-limited page load per host).</p>`));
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
  // scene timeline in video time, for the voice-over script
  const tl = timeline.map((s) => ({ name: s.name, start: +(s.t0 - frames[0].t).toFixed(1), length: +(s.t1 - s.t0).toFixed(1), waits: +s.waits.toFixed(1), factor: s.factor }));
  fs.writeFileSync(path.join(work, "timeline.json"), JSON.stringify(tl, null, 1));
  for (const s of tl) console.log(`scene ${s.name.padEnd(17)} ${s.start.toFixed(1).padStart(6)}s  +${s.length}s  (dwell ${s.waits}s x${s.factor})`);
  console.log(`frames: ${frames.length}, duration ≈ ${total.toFixed(1)}s (wall ${(tEnd - frames[0].t).toFixed(1)}s)`);
  execFileSync(ffmpeg, ["-y", "-f", "concat", "-safe", "0", "-i", list,
    "-vf", "scale=1920:1080:flags=lanczos,fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "18",
    "-movflags", "+faststart", out], { stdio: ["ignore", "ignore", "inherit"] });
  console.log("wrote", out);
})();
