"""
Pull live threat-intel for every CVE in the knowledge base and cache it:
  - CVSS v3.x base score + vector  -> NVD API 2.0
  - EPSS probability + percentile  -> FIRST EPSS API
  - Known Exploited (KEV) flag      -> CISA KEV JSON feed

Usage:  python tools/refresh_intel.py
Writes: data/intel_cache.json   (the platform runs offline from this cache)
"""
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from surfaceiq.intel.cve_kb import CVE_KB  # noqa: E402

NVD = "https://services.nvd.nist.gov/rest/json/cves/2.0"
EPSS = "https://api.first.org/data/v1/epss"
KEV = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json"
UA = {"User-Agent": "surfaceiq-prototype/0.1"}


def nvd_cvss(cve: str) -> dict:
    r = requests.get(NVD, params={"cveId": cve}, headers=UA, timeout=30)
    r.raise_for_status()
    vulns = r.json().get("vulnerabilities") or []
    if not vulns:
        return {}
    metrics = vulns[0]["cve"].get("metrics", {})
    for key in ("cvssMetricV31", "cvssMetricV30"):
        for m in metrics.get(key, []):
            d = m["cvssData"]
            return {"cvss": d["baseScore"], "cvss_vector": d["vectorString"], "cvss_severity": d["baseSeverity"],
                    "cvss_source": m.get("source")}
    return {}


def main():
    cves = [e["cve"] for e in CVE_KB]
    out = {"fetched_at": datetime.now(timezone.utc).isoformat(), "cves": {c: {} for c in cves}}

    kev = requests.get(KEV, headers=UA, timeout=60).json()
    kev_map = {v["cveID"]: v for v in kev["vulnerabilities"]}
    out["kev_catalog_version"] = kev.get("catalogVersion")

    epss = requests.get(EPSS, params={"cve": ",".join(cves)}, headers=UA, timeout=30).json()
    for row in epss.get("data", []):
        out["cves"][row["cve"]].update({"epss": float(row["epss"]), "epss_percentile": float(row["percentile"]),
                                         "epss_date": row.get("date")})

    for c in cves:
        k = kev_map.get(c)
        out["cves"][c]["kev"] = bool(k)
        if k:
            out["cves"][c]["kev_date_added"] = k.get("dateAdded")
            out["cves"][c]["kev_ransomware"] = k.get("knownRansomwareCampaignUse")
        for attempt in range(3):
            try:
                out["cves"][c].update(nvd_cvss(c))
                break
            except Exception as e:  # NVD rate limit: 5 req / 30 s without key
                print(f"NVD retry {c}: {e}")
                time.sleep(8)
        print(c, out["cves"][c])
        time.sleep(6.5)

    path = ROOT / "data" / "intel_cache.json"
    path.parent.mkdir(exist_ok=True)
    path.write_text(json.dumps(out, indent=2))
    print("wrote", path)


if __name__ == "__main__":
    main()
