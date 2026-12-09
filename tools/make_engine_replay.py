"""
Replay the SurfaceIQ engine modules over the synthetic Nimbus SFB scan and write:
  data/demo/engine_replay.ndjson   - BBOT-format events (what `surfaceiq -t nimbussfb.example -p surfaceiq` emits)
  frontend/public/engine-log.txt   - console transcript shown on the Engine & Scans page

The target is fictional (nimbussfb.example), so this is a replay of our module logic on synthetic
observations, not a network scan. For a live run see docs/LIVE_DEMO.md.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from surfaceiq.engines import techdetect, vulns, environment  # noqa: E402

SEV = lambda c: "CRITICAL" if c >= 9 else "HIGH" if c >= 7 else "MEDIUM" if c >= 4 else "LOW"


def main():
    scan = json.loads((ROOT / "data/demo/scan_current.json").read_text())
    intel = vulns.load_intel()
    ts = "2026-12-09T09:10:02"
    ev, log = [], []
    w = log.append
    emit = lambda t, host, data, mod, tags=(): ev.append({"type": t, "host": host, "data": data, "module": mod, "tags": list(tags), "timestamp": ts})
    w("$ surfaceiq -t nimbussfb.example -p surfaceiq -om surfaceiq,json")
    w("")
    w("  SurfaceIQ  External Attack Surface & Supply-Chain Intelligence | Team Kaali Topi")
    w("  engine: BBOT 3.1.0 by Black Lantern Security (AGPL-3.0) | passive-first, authorised targets only")
    w("")
    w("[INFO] Loaded preset: surfaceiq  (flags: subdomain-enum; required: safe; excluded: invasive, loud, portscan)")
    w("[INFO] Scope: 1 authorised seed -> nimbussfb.example")
    w("[INFO] Modules: crt, certspotter, otx, hackertarget, rapiddns, dnscaa, asn, http, sslcert, baddns,")
    w("[INFO]          siq_fingerprint, siq_cve_intel, siq_env_classifier, siq_supply_chain | output: surfaceiq, json")
    w("[SUCC] Starting scan siq_nimbus_2026-12-09")
    emit("SCAN", None, {"name": "scan-2026-12-09T0910Z"}, "scan")
    nt = nf = 0
    for o in scan["observations"]:
        h = o["host"]
        src = (o.get("sources") or ["crt"])[0]
        emit("DNS_NAME", h, h, src)
        w(f"[DNS_NAME]        {h:<42} {src}")
        for ip in o.get("ip_info") or []:
            w(f"[IP_ADDRESS]      {ip['ip']:<42} AS{ip.get('asn', '?')} {ip.get('as_org', '')[:28]}")
        if not o.get("http"):
            continue
        w(f"[URL]             https://{h}/{'':<20} http  [{o['http'].get('status')}]")
        techs = techdetect.detect(o)
        for t in techs:
            if t["confidence"] < 0.5:
                continue
            nt += 1
            ver = t.get("version") or ""
            emit("TECHNOLOGY", h, {"host": h, "technology": f"{t['product']} {ver}".strip()}, "siq_fingerprint", [f"siq-confidence-{int(t['confidence']*100)}"])
            w(f"[TECHNOLOGY]      {h:<42} siq_fingerprint  {t['product']} {ver}  conf={t['confidence']:.2f}")
        env = environment.classify(o)
        if env["non_prod_exposed"]:
            nf += 1
            emit("FINDING", h, {"host": h, "severity": "MEDIUM", "name": f"{env['environment']} environment exposed", "confidence": "HIGH"}, "siq_env_classifier")
            w(f"[FINDING]         {h:<42} siq_env_classifier  {env['environment']} exposed (p={env['confidence']:.2f}, drivers={','.join(env['drivers'][:3])})")
        for j in vulns.judge(o, techs, intel):
            if j["suppressed"]:
                w(f"[INFO]            {h:<42} siq_cve_intel  suppressed {j['cve']} ({j['reasoning'][-1][:60]})")
                continue
            nf += 1
            sev = SEV(j["cvss"] or 0)
            emit("FINDING", h, {"host": h, "severity": sev, "name": f"{j['cve']} {j['title']}", "cves": [j["cve"]],
                               "confidence": "HIGH" if j["verdict"] == "applies" else "MEDIUM",
                               "description": f"EPSS {j['epss']} KEV {j['kev']} | " + "; ".join(j["reasoning"])}, "siq_cve_intel")
            w(f"[FINDING]         {h:<42} siq_cve_intel  {sev} {j['cve']} {j['verdict']} {int(j['applicability']*100)}%{'  KEV' if j['kev'] else ''}")
        for s in (o["http"].get("scripts") or []):
            if s.startswith("http"):
                vendor = s.split("/")[2]
                emit("FINDING", h, {"host": h, "severity": "INFO", "name": f"Third-party dependency: {vendor}"}, "siq_supply_chain", ["supply-chain"])
                w(f"[FINDING]         {h:<42} siq_supply_chain  script from {vendor}")
    w(f"[SUCC] Scan finished: {len(scan['observations'])} hosts, {nt} technologies, {nf} findings")
    w("[INFO] output/surfaceiq: wrote surfaceiq.ndjson -> POST http://127.0.0.1:8090/api/ingest")
    w("[SUCC] SurfaceIQ platform: attribution, risk scoring, graph and change diff updated")
    out = ROOT / "data/demo/engine_replay.ndjson"
    out.write_text("\n".join(json.dumps(e) for e in ev), encoding="utf-8")
    (ROOT / "frontend/public/engine-log.txt").write_text("\n".join(log), encoding="utf-8")
    print(len(ev), "events,", len(log), "log lines")


if __name__ == "__main__":
    main()
