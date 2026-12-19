"""
Build tools/video/cli_replay.html: a terminal that replays a *recorded* SurfaceIQ engine run (captured line by
line with timestamps by capture_cli.py) at compressed speed, for the demo video. Nothing is invented: every
line shown is a line the engine printed; only verbose [INFO] chatter and out-of-scope infrastructure are skipped.

    python tools/video/make_cli_replay.py
"""
import html
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
KEEP = re.compile(r"^\[(SUCC|DNS_NAME|URL|TECHNOLOGY|FINDING)\]")


def rows(path, filt):
    s = json.loads((HERE / path).read_text(encoding="utf-8"))
    out = []
    for t, line in s["rows"]:
        line = re.sub(r"\x1b\[[0-9;]*m", "", line)
        if filt and not filt(line):
            continue
        out.append([t, line[:170]])
    return s["cmd"], out


def keep_scan(line):
    if line.startswith("[INFO]"):
        return "Loaded" in line and "scan modules" in line or "Scan seeded" in line
    if not KEEP.match(line):
        return False
    if line.startswith("[DNS_NAME]") and ("distance-1" in line or "in-scope" not in line):
        return False
    return not line.startswith("[SUCC] Setup succeeded")


_, help_rows = rows("cli_help.json", None)
_, scan_rows = rows("cli_scan.json", keep_scan)
data = {
    "help": {"cmd": "surfaceiq --help", "rows": [[0.05 * i, l] for i, (_, l) in enumerate(help_rows)]},
    "scan": {"cmd": "surfaceiq -t ishan-gupta.dev -p surfaceiq-lab -om surfaceiq,json",
             "rows": [[round(t * 0.3, 2), l] for t, l in scan_rows]},   # 3.3x faster than real time
}
page = """<!doctype html><html><head><meta charset="utf-8"><title>SurfaceIQ CLI</title><style>
body{margin:0;background:#0b1020;font:15px/1.5 Consolas,'Cascadia Mono',monospace;color:#cbd5e1}
.win{margin:28px auto;width:94%;max-width:1700px;border:1px solid #1f2a44;border-radius:10px;overflow:hidden;box-shadow:0 20px 60px #0008}
.bar{background:#111a2e;padding:10px 14px;color:#64748b;font-size:13px}.bar b{color:#e2e8f0}
.dot{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:6px}
#t{padding:16px 20px;height:760px;overflow:hidden;white-space:pre}
.p{color:#34d399}.c{color:#f8fafc}.DNS_NAME{color:#7dd3fc}.URL{color:#a5b4fc}.TECHNOLOGY{color:#5eead4}
.FINDING{color:#fbbf24}.SUCC{color:#4ade80}.INFO{color:#64748b}.crit{color:#f87171}
.foot{padding:8px 14px;background:#111a2e;color:#64748b;font-size:12px}
</style></head><body><div class="win"><div class="bar"><span class="dot" style="background:#ef4444"></span><span class="dot" style="background:#f59e0b"></span><span class="dot" style="background:#22c55e"></span>
<b>surfaceiq</b> &mdash; WSL Ubuntu &middot; engine on our own test domain</div><div id="t"></div>
<div class="foot">Recorded run of the SurfaceIQ engine (every line is real output; replayed about 3x faster, verbose [INFO] lines hidden)</div></div>
<script>
const D = __DATA__;
const T = document.getElementById("t");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function add(text, cls) { const s = document.createElement("div"); s.className = cls || ""; s.textContent = text;
  T.appendChild(s); while (T.scrollHeight > T.clientHeight && T.firstChild) T.removeChild(T.firstChild); }
async function type(cmd) { const line = document.createElement("div"); line.innerHTML = '<span class="p">$ </span><span class="c"></span>';
  T.appendChild(line); const c = line.querySelector(".c"); for (const ch of cmd) { c.textContent += ch; await sleep(38); } await sleep(500); }
function cls(l) { const m = l.match(/^\\[(\\w+)\\]/); let k = m ? m[1] : ""; if (/Severity: \\[(CRITICAL|HIGH)\\]/.test(l)) k += " crit"; return k; }
async function play(block) { await type(block.cmd); let prev = 0;
  for (const [t, l] of block.rows) { await sleep(Math.min(Math.max((t - prev) * 1000, 25), 1400)); prev = t; add(l, cls(l)); } }
window.__done = false;
(async () => { await sleep(800); await play(D.help); await sleep(1500); add(""); await play(D.scan); await sleep(1200); window.__done = true; })();
</script></body></html>"""
(HERE / "cli_replay.html").write_text(page.replace("__DATA__", json.dumps(data)), encoding="utf-8")
print("help lines", len(data["help"]["rows"]), "| scan lines", len(data["scan"]["rows"]), "| replay ~%ds" % data["scan"]["rows"][-1][0])
