"""
CVE mapping + AI-style applicability judgement (Task 3).

Step 1 (candidate generation, what naive scanners stop at): every CVE whose product matches a detected
technology becomes a candidate — even when the version is unknown or the CVE needs a configuration
that may not exist.

Step 2 (applicability model): each candidate gets an applicability probability built from evidence:
  P = P(version matches) x P(tech detection correct) x prod(P(precondition holds)) x backport factor
and a human-readable reasoning trail. Low-probability candidates are kept but suppressed from the
risk queue (false-positive reduction), so analysts can still see *why* they were dropped.

Enrichment: CVSS (NVD), EPSS (FIRST) and KEV (CISA) from data/intel_cache.json.
"""
import json
from pathlib import Path

from surfaceiq.intel.cve_kb import CVE_KB, EOL_KB
from surfaceiq.engines.techdetect import parse_version, version_in_range

_CACHE = Path(__file__).resolve().parents[2] / "data" / "intel_cache.json"


def load_intel():
    if _CACHE.exists():
        return json.loads(_CACHE.read_text()).get("cves", {})
    return {}


def _observable_precondition(pid, obs, techs):
    http = obs.get("http") or {}
    markers = " ".join(http.get("body_markers") or []) + " " + " ".join(http.get("scripts") or [])
    if pid == "port_8009_open":
        return 8009 in (obs.get("ports") or []), "TCP 8009 (AJP) observed open in passive internet-scan data" \
            if 8009 in (obs.get("ports") or []) else "TCP 8009 (AJP) not observed open"
    if pid == "ssl_vpn_portal":
        ok = "/remote/login" in markers
        return ok, "SSL-VPN login portal (/remote/login) is internet-facing" if ok else "No SSL-VPN portal observed"
    if pid == "mgmt_interface_exposed":
        ok = "/tmui/" in markers
        return ok, ("BIG-IP TMUI management login is internet-facing" if ok
                    else "Only a BIG-IP persistence cookie seen; management interface NOT exposed")
    if pid == "glibc_linux":
        ok = any(t.get("distro", "").startswith("ubuntu") for t in techs)
        return ok, "Banner shows Ubuntu (glibc-based Linux)" if ok else "OS not identified"
    return None, "not externally observable"


def _debian_suffix_tuple(pkg):
    # "1:8.9p1-3ubuntu0.6" -> (3, 0, 6)
    return parse_version(pkg.split("-", 1)[1]) if pkg and "-" in pkg else None


def judge(obs, techs, intel):
    by_product = {t["product"]: t for t in techs}
    runtime_java = any(t["product"] in ("java:servlet_container", "apache:tomcat") for t in techs)
    results = []
    for entry in CVE_KB:
        tech = by_product.get(entry["product"])
        inferred = False
        if tech is None and "java" in entry.get("inferred_from", []) and runtime_java:
            inferred = True
        if tech is None and not inferred:
            continue

        reasons, p = [], 1.0
        version = tech.get("version") if tech else None
        support = False  # any positive evidence beyond "the product name was seen"
        if inferred:
            p *= 0.15
            reasons.append("Candidate only because a Java stack was detected; no Log4j evidence at all")
        elif version:
            inr = any(version_in_range(version, lo, hi) for lo, hi in entry["ranges"])
            if not inr:
                continue  # version observed and outside every affected range -> not a candidate
            p *= 0.95
            reasons.append(f"Observed version {version} is inside the affected range")
        else:
            unbounded = all(lo is None and hi is None for lo, hi in entry["ranges"])
            p *= 0.6 if unbounded else 0.35
            reasons.append("Product detected but version not observable" +
                           ("" if unbounded else " — cannot confirm affected range"))

        if tech:
            p *= max(tech["confidence"], 0.5)
            reasons.append(f"Technology detection confidence {tech['confidence']:.2f}")

        for pre in entry.get("preconditions", []):
            if pre["observable"]:
                ok, why = _observable_precondition(pre["id"], obs, techs)
                if ok is True:
                    support = True
                    reasons.append(f"Precondition met: {why}")
                elif ok is False:
                    p *= 0.12
                    reasons.append(f"Precondition NOT met: {why}")
                else:
                    p *= 0.75
                    reasons.append(f"Precondition unknown: {pre['desc']}")
            else:
                p *= pre.get("prior", 0.8)
                reasons.append(f"Cannot verify externally (prior {pre.get('prior', 0.8)}): {pre['desc']}")

        fixed = (entry.get("distro_fixed") or {}).get((tech or {}).get("distro"))
        if fixed and tech.get("package_version"):
            have, need = _debian_suffix_tuple(tech["package_version"]), _debian_suffix_tuple(fixed)
            if have and need and have >= need:
                p *= 0.05
                reasons.append(f"Distro backport: package {tech['package_version']} >= fixed {fixed}")
            else:
                reasons.append(f"Distro package {tech['package_version']} is older than the vendor fix {fixed}")

        p = round(min(p, 0.99), 2)
        verdict = ("applies" if p >= 0.7 else "likely" if p >= 0.4 else "possible" if p >= 0.15 else "unlikely")
        bounded = not all(lo is None and hi is None for lo, hi in entry["ranges"])
        if tech and not version and bounded and not support and verdict != "unlikely":
            # a version-specific CVE on nothing but a product name ("Server: Apache") is noise, not a finding
            verdict = "unverified"
            reasons.append("Not raised as a finding: without a version the affected range can't be checked, and no other "
                           "evidence supports it. Re-checked automatically when a version is observed.")
        i = intel.get(entry["cve"], {})
        results.append({
            "cve": entry["cve"], "title": entry["title"], "product": entry["product"], "version": version,
            "cvss": i.get("cvss"), "cvss_vector": i.get("cvss_vector"), "epss": i.get("epss"),
            "epss_percentile": i.get("epss_percentile"), "kev": i.get("kev", False),
            "kev_ransomware": i.get("kev_ransomware"),
            "applicability": p, "verdict": verdict, "suppressed": verdict in ("unlikely", "unverified"),
            "reasoning": reasons,
        })
    return results


def eol(techs):
    out = []
    for t in techs:
        for ver, note in (EOL_KB.get(t["product"]) or {}).items():
            if t.get("version") and str(t["version"]).startswith(ver):
                out.append({"product": t["product"], "version": t["version"], "note": note})
    return out
