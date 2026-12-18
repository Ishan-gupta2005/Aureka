"""
Supply-chain intelligence (roadmap D: dependencies, E: third-party vendor security).

  vendor_intel   for every third-party vendor: its record in CISA's Known Exploited Vulnerabilities catalogue
                 (total, added in the last 12 months, linked to ransomware, the most recent entries)
  dependencies   for every front-end library found on the bank's pages: known vulnerabilities and
                 malicious-package advisories (OSV.dev), how far behind the latest release it is, and its licence

Network access happens only in `refresh` (cached in data/intel/); analysis reads the caches, so it is
offline, fast and reproducible.

CLI:  python -m surfaceiq.intel.supply refresh [result.json ...]
"""
import json
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[2]
INTEL = ROOT / "data" / "intel"
KEV_INDEX = INTEL / "kev_vendors.json"
DEPS_CACHE = INTEL / "deps_cache.json"
KEV_URL = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json"
UA = {"User-Agent": "SurfaceIQ-supply-intel/0.1"}

# vendor (as named by the third-party engine) -> (CISA KEV vendorProject names, regex on the KEV product name).
# The product filter matters: "Google Tag Manager" must not inherit every Chrome and Android bug Google has had.
VENDOR_KEV = {"Microsoft 365": (["microsoft"], r"^exchange|exchange server|office|outlook|sharepoint|teams|365|onedrive"),
              "Atlassian": (["atlassian"], r"confluence|jira|bitbucket"),
              "Atlassian Statuspage": (["atlassian"], r"statuspage"),
              "Akamai": (["akamai"], None), "Cloudflare": (["cloudflare"], None),
              "Amazon Web Services": (["amazon", "aws"], r"aws|web services|s3|ec2"),
              "AWS Route 53": (["amazon", "aws"], r"route ?53"),
              "Google": (["google"], r"workspace|gmail|search|cloud"),
              "Google Tag Manager": (["google"], r"tag manager"),
              "Twilio SendGrid": (["twilio"], r"sendgrid"), "Freshdesk": (["freshworks"], None),
              "Freshchat": (["freshworks"], None), "jsDelivr (open-source CDN)": (["jsdelivr"], None),
              "Fortinet": (["fortinet"], None), "Zoho": (["zoho", "zohocorp"], None)}
NPM_NAME = {"jquery:jquery": "jquery", "twbs:bootstrap": "bootstrap", "angularjs:angular.js": "angular",
            "lodash:lodash": "lodash", "momentjs:moment": "moment", "vuejs:vue": "vue", "facebook:react": "react"}
COPYLEFT = re.compile(r"\b(A?GPL|SSPL|EUPL|OSL)\b", re.I)


def _load(p):
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


# ---------------------------------------------------------------------------------------------- vendors
def vendor_intel(tps, index=None):
    index = index if index is not None else _load(KEV_INDEX)
    if not index:
        return
    entries_by_vendor = index.get("vendors", {})
    as_of = datetime.fromisoformat(index["catalog_date"]) if index.get("catalog_date") else datetime.now(timezone.utc)
    cutoff = (as_of - timedelta(days=365)).date().isoformat()
    for tp in tps:
        keys, product_rx = VENDOR_KEV.get(tp["vendor"], ([tp["vendor"].split()[0].lower()], None))
        rows = [e for k in keys for v, es in entries_by_vendor.items() if v == k or v.startswith(k + " ") for e in es
                if not product_rx or re.search(product_rx, e["product"], re.I)]
        rows = sorted({e["cve"]: e for e in rows}.values(), key=lambda e: e["date_added"], reverse=True)
        tp["intel"] = {"kev_total": len(rows), "kev_last_12m": sum(1 for e in rows if e["date_added"] >= cutoff),
                       "kev_ransomware": sum(1 for e in rows if e.get("ransomware") == "Known"),
                       "recent": rows[:3], "products": sorted({e["product"] for e in rows})[:6],
                       "catalog_date": index.get("catalog_date"), "source": "CISA KEV"}


def refresh_kev():
    cat = requests.get(KEV_URL, headers=UA, timeout=120).json()
    vendors = {}
    for v in cat.get("vulnerabilities", []):
        vendors.setdefault(v["vendorProject"].strip().lower(), []).append(
            {"cve": v["cveID"], "product": v["product"], "name": v["vulnerabilityName"], "date_added": v["dateAdded"],
             "ransomware": v.get("knownRansomwareCampaignUse")})
    INTEL.mkdir(parents=True, exist_ok=True)
    KEV_INDEX.write_text(json.dumps({"catalog_date": cat.get("dateReleased", "")[:10], "count": cat.get("count"),
                                     "vendors": vendors}, separators=(",", ":")), encoding="utf-8")
    return len(vendors)


# ----------------------------------------------------------------------------------------- dependencies
def _libs(result):
    libs = {}
    for a in result["assets"]:
        if a["attribution"]["label"] not in ("owned", "likely_owned"):
            continue
        for t in a["technologies"]:
            name = NPM_NAME.get(t["product"])
            if name and t.get("version"):
                libs.setdefault((name, t["version"]), set()).add(a["host"])
    return libs


def _major(v):
    m = re.match(r"(\d+)", str(v or ""))
    return int(m.group(1)) if m else None


def dependencies(result, cache=None):
    cache = cache if cache is not None else _load(DEPS_CACHE)
    out = []
    for (name, ver), hosts in sorted(_libs(result).items()):
        c = cache.get(f"npm:{name}@{ver}")
        if not c:
            out.append({"name": name, "version": ver, "ecosystem": "npm", "hosts": sorted(hosts), "checked": False})
            continue
        vulns = c.get("vulns", [])
        lic = c.get("license") or "unknown"
        latest = c.get("latest")
        behind = (_major(latest) - _major(ver)) if _major(latest) is not None and _major(ver) is not None else None
        out.append({"name": name, "version": ver, "ecosystem": "npm", "hosts": sorted(hosts), "checked": True,
                    "vulns": vulns, "malicious": any(v["id"].startswith("MAL-") for v in vulns),
                    "latest": latest, "major_versions_behind": behind, "outdated": bool(behind and behind > 0),
                    "license": lic, "license_risk": "copyleft: review before bundling" if COPYLEFT.search(lic) else None,
                    "checked_at": c.get("checked_at")})
    return out


def refresh_deps(results):
    cache = _load(DEPS_CACHE)
    for r in results:
        for (name, ver) in _libs(r):
            q = requests.post("https://api.osv.dev/v1/query", json={"package": {"name": name, "ecosystem": "npm"}, "version": ver},
                              headers=UA, timeout=60).json()
            meta = requests.get(f"https://registry.npmjs.org/{name}/latest", headers=UA, timeout=60).json()
            cache[f"npm:{name}@{ver}"] = {
                "vulns": [{"id": v["id"], "aliases": [a for a in v.get("aliases", []) if a.startswith("CVE-")],
                           "summary": (v.get("summary") or "")[:200],
                           "severity": (v.get("database_specific") or {}).get("severity")} for v in q.get("vulns", [])],
                "latest": meta.get("version"), "license": meta.get("license") if isinstance(meta.get("license"), str) else None,
                "checked_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
    INTEL.mkdir(parents=True, exist_ok=True)
    DEPS_CACHE.write_text(json.dumps(cache, indent=1), encoding="utf-8")
    return len(cache)


def attach(result):
    """Add vendor KEV records and dependency intelligence to a result (offline, from the caches)."""
    vendor_intel(result["third_parties"])
    deps = dependencies(result)
    result["dependencies"] = deps
    s = result["summary"]
    s["dependencies"] = len(deps)
    s["dependencies_vulnerable"] = sum(1 for d in deps if d.get("vulns"))
    s["dependencies_outdated"] = sum(1 for d in deps if d.get("outdated"))
    s["vendors_with_recent_kev"] = sum(1 for t in result["third_parties"] if (t.get("intel") or {}).get("kev_last_12m"))
    return result


if __name__ == "__main__":
    if sys.argv[1:2] == ["refresh"]:
        paths = sys.argv[2:] or [str(ROOT / "data" / "result.json")]
        print("KEV vendors indexed:", refresh_kev())
        print("dependency cache entries:", refresh_deps([json.loads(Path(p).read_text(encoding="utf-8")) for p in paths]))
    else:
        print(__doc__)
