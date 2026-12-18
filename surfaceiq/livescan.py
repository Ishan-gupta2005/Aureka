"""
Live scans: turn an engine (BBOT fork) NDJSON scan into a full SurfaceIQ analysis and keep a per-domain history.

data/live/<domain>/
    org.json            organisation context (optional; a default is generated from the domain)
    scan_previous.json  last scan, kept as the monitoring baseline
    scan_current.json   newest scan
    result.json         analysis shown in the console
data/active.json        which result the console shows: {"source": "demo"} or {"source": "live", "domain": "..."}
"""
import json
import re
import tempfile
from collections import Counter
from pathlib import Path

from surfaceiq import pipeline
from surfaceiq.bbot_bridge import ndjson_to_scan
from surfaceiq import ai_enrich, history
from surfaceiq.intel import supply, threat

ROOT = Path(__file__).resolve().parents[1]
LIVE = ROOT / "data" / "live"
ACTIVE = ROOT / "data" / "active.json"
DOMAIN_RX = re.compile(r"^(?=.{1,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$")


def _registrable(host):
    parts = host.lower().strip(".").split(".")
    return ".".join(parts[-2:]) if len(parts) >= 2 else host


def guess_target(scan):
    hosts = [o["host"] for o in scan["observations"] if o.get("host") and not re.match(r"^\d", o["host"])]
    if not hosts:
        raise ValueError("scan contains no host names")
    return Counter(_registrable(h) for h in hosts).most_common(1)[0][0]


def default_ctx(domain):
    label = domain.split(".")[0]
    return {
        "org": {"name": domain, "short": domain, "seed_domains": [domain], "brand_tokens": [label],
                "known_tracking_ids": [], "known_cert_orgs": [], "known_favicon": None, "known_asns": []},
        "cmdb": [], "api_catalogue": [], "cloud_inventory": [],
    }


def ingest_ndjson(text, target=None, authorised=None):
    """Analyse one live engine scan. Returns the new result's summary."""
    with tempfile.NamedTemporaryFile("w", suffix=".ndjson", delete=False, encoding="utf-8") as f:
        f.write(text)
        tmp = f.name
    try:
        scan = ndjson_to_scan(tmp)
    finally:
        Path(tmp).unlink(missing_ok=True)
    if not scan["observations"]:
        raise ValueError("scan contains no observations")
    domain = (target or guess_target(scan)).strip().lower()
    if not DOMAIN_RX.match(domain):
        raise ValueError(f"not a domain name: {domain!r}")
    if authorised and domain not in authorised:
        raise PermissionError(f"{domain} is not in the authorised scope (AUTHORISED_TARGETS)")

    d = LIVE / domain
    d.mkdir(parents=True, exist_ok=True)
    cur, prev = d / "scan_current.json", d / "scan_previous.json"
    if cur.exists():
        cur.replace(prev)
    cur.write_text(json.dumps(scan, default=str))
    hist = history.update(history.load(d / "history.json"), scan)
    history.save(d / "history.json", hist)

    r = reanalyse(domain)
    return {"domain": domain, "scan_id": scan["scan_id"], "summary": r["summary"]}


def reanalyse(domain):
    """(Re-)run the full analysis for the newest live scan of `domain` and make it the console's view."""
    if not DOMAIN_RX.match(domain):
        raise ValueError("not a domain name")
    d = LIVE / domain
    scan = json.loads((d / "scan_current.json").read_text())
    prev = d / "scan_previous.json"
    ctx_file = d / "org.json"
    ctx = json.loads(ctx_file.read_text()) if ctx_file.exists() else default_ctx(domain)
    ctx["source"] = "live"
    r = pipeline.build(scan, json.loads(prev.read_text()) if prev.exists() else pipeline.EMPTY_SCAN, ctx)
    if not ctx.get("cmdb"):
        # Without the bank's CMDB nothing can be called "shadow": mark it unknown instead of flagging every asset.
        for a in r["assets"]:
            a["attribution"]["shadow"] = None
        for n in r["graph"]["nodes"]:
            if n.get("kind") == "asset":
                n["shadow"] = None
        r["summary"]["shadow_assets"] = 0
    r["scan"]["engine_findings"] = len(scan.get("engine_findings", []))
    r["scan"]["engine_technologies"] = len(scan.get("engine_technologies", []))
    r["scan"]["target"] = domain
    threat.attach(r, d / "threat_intel.json")
    supply.attach(r)
    history.attach(r, history.load(d / "history.json"))
    ai_enrich.enrich(r, d / "ai_cache.json", use_llm=False)  # cached LLM answers; rules for anything new
    (d / "result.json").write_text(json.dumps(r, indent=2, default=str))
    set_active("live", domain)
    return r


def set_active(source, domain=None):
    if source not in ("demo", "live") or (source == "live" and not DOMAIN_RX.match(str(domain))):
        raise ValueError("unknown source")
    if source == "live" and not (LIVE / str(domain) / "result.json").exists():
        raise FileNotFoundError(f"no live result for {domain}")
    ACTIVE.write_text(json.dumps({"source": source, "domain": domain if source == "live" else None}))


def active():
    try:
        return json.loads(ACTIVE.read_text())
    except (FileNotFoundError, ValueError):
        return {"source": "demo", "domain": None}


def active_result_path():
    a = active()
    if a["source"] == "live":
        p = LIVE / a["domain"] / "result.json"
        if p.exists():
            return p
    return ROOT / "data" / "result.json"


def sources():
    out = [{"source": "demo", "domain": None, "label": "Synthetic demo bank (nimbussfb.example)"}]
    if LIVE.exists():
        for d in sorted(LIVE.iterdir()):
            p = d / "result.json"
            if p.exists():
                r = json.loads(p.read_text())
                out.append({"source": "live", "domain": d.name, "label": f"Live scan: {d.name}",
                            "scan_id": r["scan"]["id"], "taken_at": r["scan"]["taken_at"],
                            "findings": r["summary"]["findings"]})
    a = active()
    for s in out:
        s["active"] = s["source"] == a["source"] and s["domain"] == a.get("domain")
    return out
