"""
Continuous monitoring: re-scan authorised targets on an interval (the bank asked for every 1–2 days).

Each cycle, per target:
  1. run the engine with the passive profile (or the lab profile for targets we own)
  2. ingest the scan: full analysis, diff against the previous scan, asset history (first/last seen)
  3. refresh threat intelligence (look-alikes, phishing feeds, ransomware claims)
  4. AI review of anything new (local LLM, cached; rules when the model is offline)
Every step is written to the audit trail; a failed target never stops the others.

  python -m surfaceiq.scheduler --target aubank.in --every 24h            # loop
  python -m surfaceiq.scheduler --target ishan-gupta.dev --profile lab --once

Only targets listed in AUTHORISED_TARGETS (or passed explicitly by an operator) are scanned.
On Windows the engine runs inside WSL (it is Linux-only).
"""
import argparse
import json
import os
import re
import shlex
import subprocess
import time
from datetime import datetime, timezone

from surfaceiq import ai_enrich, livescan, ops
from surfaceiq.intel import threat

PROFILES = {"passive": "engine/bbot/presets/surfaceiq-passive.yml", "lab": "engine/bbot/presets/surfaceiq-lab.yml"}
# apkpure/jadx/trufflehog download and decompile apps (disk-heavy); gowitness needs Chromium, whose one-time install
# asks for sudo and would block an unattended run. Run them by hand where those are available.
HEAVY = "apkpure,jadx,trufflehog,gowitness"


def _engine(cmd):
    """Run a shell command in the engine's environment (WSL on Windows)."""
    if os.name == "nt":
        return subprocess.run(["wsl.exe", "-e", "bash", "-lc", cmd], capture_output=True, text=True, timeout=3 * 3600)
    return subprocess.run(["bash", "-lc", cmd], capture_output=True, text=True, timeout=3 * 3600)


def own_nameservers(domain):
    """The organisation's nameservers: look-alikes sharing them are most likely its own defensive registrations."""
    try:
        import dns.resolver
        return [str(r.target).rstrip(".").lower() for r in dns.resolver.resolve(domain, "NS", lifetime=10)]
    except Exception:
        return []


def scan_once(target, profile="passive", brands=()):
    if not re.fullmatch(r"[a-z0-9.-]+\.[a-z]{2,}", target):
        raise ValueError(f"not a domain: {target!r}")
    name = f"siq_{target.replace('.', '_')}_{datetime.now(timezone.utc):%Y%m%d%H%M}"
    repo = "/mnt/" + os.getcwd()[0].lower() + os.getcwd()[2:].replace("\\", "/") if os.name == "nt" else os.getcwd()
    ops.audit("scheduler", "scan.start", target, {"profile": profile, "name": name})
    r = _engine(f"source ~/siq-venv/bin/activate && cd {shlex.quote(repo)} && surfaceiq -t {target} -p {PROFILES[profile]} "
                f"-em {HEAVY} -n {name} -om json,surfaceiq --ignore-failed-deps -y --no-color < /dev/null > /dev/null 2>&1; "
                f"cat ~/.bbot/scans/{name}/surfaceiq.ndjson")
    if r.returncode != 0 or not r.stdout.strip():
        ops.audit("scheduler", "scan.failed", target, {"stderr": r.stderr[-500:]}, outcome="error")
        raise RuntimeError(f"engine produced no output for {target}")
    res = livescan.ingest_ndjson(r.stdout, target, None)
    ops.audit("scheduler", "scan.ingested", target, {"scan_id": res["scan_id"], "assets": res["summary"].get("assets_discovered"),
                                                     "new_assets": res["summary"].get("new_assets")})
    d = livescan.LIVE / target
    try:
        ti = threat.collect(target, brands, owned_ns=own_nameservers(target))
        (d / "threat_intel.json").write_text(json.dumps(ti, indent=2, ensure_ascii=False), encoding="utf-8")
        ops.audit("scheduler", "threat_intel.refreshed", target, ti["summary"])
    except Exception as e:  # threat feeds being down must not lose the scan
        ops.audit("scheduler", "threat_intel.failed", target, {"error": str(e)[:300]}, outcome="error")
    r2 = livescan.reanalyse(target)
    ai_enrich.enrich(r2, d / "ai_cache.json", use_llm=True)
    (d / "result.json").write_text(json.dumps(r2, indent=2, default=str), encoding="utf-8")
    ops.audit("scheduler", "ai.reviewed", target, r2.get("ai_analyst"))
    return r2["summary"]


def parse_every(s):
    m = re.fullmatch(r"(\d+)([hm])", s)
    if not m:
        raise ValueError("--every like 24h or 90m")
    return int(m.group(1)) * (3600 if m.group(2) == "h" else 60)


def main():
    ap = argparse.ArgumentParser(description="SurfaceIQ continuous monitoring")
    ap.add_argument("--target", action="append", required=True)
    ap.add_argument("--profile", choices=PROFILES, default="passive")
    ap.add_argument("--brand", action="append", default=[])
    ap.add_argument("--every", default="24h")
    ap.add_argument("--once", action="store_true")
    a = ap.parse_args()
    authorised = {d.strip().lower() for d in os.getenv("AUTHORISED_TARGETS", "").split(",") if d.strip()}
    if authorised:
        refused = [t for t in a.target if t not in authorised]
        for t in refused:
            ops.audit("scheduler", "scan.refused", t, {"reason": "not in AUTHORISED_TARGETS"}, outcome="denied")
        a.target = [t for t in a.target if t in authorised]
    while True:
        for t in a.target:
            try:
                print(t, scan_once(t, a.profile, a.brand))
            except Exception as e:
                print(t, "failed:", e)
        if a.once:
            break
        time.sleep(parse_every(a.every))


if __name__ == "__main__":
    main()
