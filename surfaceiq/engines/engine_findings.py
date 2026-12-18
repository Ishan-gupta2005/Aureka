"""
Engine findings -> risk queue (roadmap G: duplicate reduction; evaluation gate: validation-state correctness).

The SurfaceIQ engine's own modules report findings that the platform's engines don't compute themselves
(directory listings, takeover-prone DNS, vulnerable JavaScript libraries...). This module scores them with
the same risk model, drops the ones another engine already covers, and counts every duplicate it drops.

Every finding in the queue also gets a validation state:
  observed   the condition was seen directly in a response or record (a listing page, a 401, a schema)
  inferred   deduced from evidence (a version inside an affected range, a vendor relationship)
  validated  confirmed by an explicit safe check (reserved for authorised active validation)
  contradicted  other evidence argues against it (kept, down-ranked, with the reason)
"""
from surfaceiq.engines import risk

# modules whose results the platform recomputes itself, or that feed other inventories
COVERED = {"siq_cve_intel", "siq_env_classifier", "siq_supply_chain", "siq_fingerprint", "siq_api_docs",
           "graphql_introspection"}
ENGINE_SEV = {"CRITICAL": "critical", "HIGH": "high", "MEDIUM": "medium", "LOW": "low"}
ENGINE_CONF = {"CONFIRMED": 0.95, "HIGH": 0.85, "MEDIUM": 0.65, "LOW": 0.45, "UNKNOWN": 0.4}
TYPE_BY_MODULE = {"baddns": "Sub-domain takeover", "retirejs": "Vulnerable component", "excavate": "Misconfiguration"}
EXPLOIT_BY_TYPE = {"Sub-domain takeover": 0.9, "Vulnerable component": 0.5, "Misconfiguration": 0.4}


def _library(f):
    """'Vulnerable JavaScript library detected: jquery v1.12.4 ...' -> ('jquery', '1.12.4')"""
    d = f.get("description") or ""
    if "library detected:" not in d:
        return None
    try:
        name, ver = d.split("library detected:", 1)[1].split()[:2]
        return name.lower(), ver.lstrip("v")
    except ValueError:
        return None


def merge(findings, engine_findings, obs_by, attr, env_by, crit_by):
    """Add engine findings to `findings` (in place). Returns {'added': n, 'duplicates_removed': n}."""
    added = dupes = 0
    cve_libs = {(f["host"], f["title"].split(" — ")[0]) for f in findings if f["type"] == "Vulnerability"}
    vuln_hosts_libs = {}
    for f in findings:
        if f["type"] == "Vulnerability":
            for line in f.get("evidence") or []:
                vuln_hosts_libs.setdefault(f["host"], set()).add(line.lower())
    seen_lib = set()
    for ef in engine_findings or []:
        mod, host = ef.get("module"), ef.get("host")
        sev = ENGINE_SEV.get(str(ef.get("severity", "")).upper())
        if mod == "excavate" and "directory listing" in (ef.get("name") or "").lower():
            sev = "medium"  # INFO to the engine; a browsable directory on a bank host is a real misconfiguration
        if mod in COVERED or not sev or host not in obs_by:
            dupes += mod in COVERED
            continue
        a = attr.get(host) or {}
        if a.get("label") not in ("owned", "likely_owned"):
            continue
        ftype = TYPE_BY_MODULE.get(mod, "Misconfiguration")
        title = ef.get("name") or ef.get("description", "")[:80]
        if mod == "retirejs":
            lib = _library(ef)
            # one finding per library version per host; the CVE engine may already cover it
            if lib in seen_lib or (lib and any(lib[0] in x and lib[1] in x for x in vuln_hosts_libs.get(host, ()))):
                dupes += 1
                continue
            seen_lib.add(lib)
            title = f"Vulnerable JavaScript library: {lib[0]} {lib[1]}" if lib else title
        exp, exp_why = risk.exposure_factor(obs_by[host], env=env_by.get(host))
        conf = round(a.get("confidence", 0.7) * ENGINE_CONF.get(str(ef.get("confidence", "")).upper(), 0.6), 2)
        state, extra = ("inferred" if mod == "baddns" else "observed"), []
        http = obs_by[host].get("http") or {}
        if ftype == "Sub-domain takeover" and http.get("status") == 200 and http.get("title"):
            # a takeover needs the target to be unclaimed; this host serves a live page, so our own evidence contradicts it
            state, conf = "contradicted", round(conf * 0.2, 2)
            extra = [f"contradicted: the host serves a live page (HTTP 200, title {http['title']!r}); "
                     "a takeover needs the target to be unclaimed. Re-check if the site goes down."]
        crit = crit_by.get(host, "medium")
        s = risk.score(severity=risk.SEV[sev], exploitability=EXPLOIT_BY_TYPE.get(ftype, 0.4), exposure=exp,
                       criticality=risk.CRIT[crit], confidence=conf)
        findings.append({
            "id": f"{host}|engine|{mod}|{title[:50]}", "host": host, "type": ftype, "title": title,
            "score": s, "priority": risk.band(s), "evidence": [x for x in (ef.get("description"), ef.get("url")) if x] + extra,
            "confidence": conf, "validation_state": state,
            "source": f"engine:{mod}",
            "breakdown": {"engine severity": ef.get("severity"), "engine confidence": ef.get("confidence"),
                          "exposure": " / ".join(exp_why), "business criticality": crit}})
        added += 1
    return {"added": added, "duplicates_removed": dupes}


def validation_state(f):
    """Default validation state for findings produced by the platform's own engines."""
    if f.get("validation_state"):
        return f["validation_state"]
    t = f.get("type")
    if t in ("Vulnerability", "End-of-life", "Third-party / supply chain"):
        return "inferred"
    return "observed"
