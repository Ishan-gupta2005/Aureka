"""
Risk prioritisation (Task 5) — a transparent, explainable 0-100 score per finding.

  score = 100 x [ 0.25*Severity + 0.25*Exploitability + 0.20*Exposure + 0.20*BusinessCriticality ]
          x Confidence-adjustment  (+ KEV floor)

  Severity           CVSS/10 for CVEs; mapped severity for misconfig/exposure findings
  Exploitability     max(EPSS, 1.0 if CISA-KEV) — "is anyone exploiting this in the wild?"
  Exposure           internet-facing, admin/login surface, non-prod with real data, unauthenticated
  Business crit.     from the bank's CMDB; shadow assets inherit from their production twin
  Confidence adj.    0.6 + 0.4 x (attribution conf x detection/applicability conf)
  KEV floor          known-exploited + applicable + internet-facing never drops below 85

Every score ships with its breakdown so an analyst (or auditor) can see exactly why it ranked.
"""
import re

SEV = {"critical": 0.95, "high": 0.75, "medium": 0.5, "low": 0.25}
CRIT = {"critical": 1.0, "high": 0.8, "medium": 0.55, "low": 0.3}
ENV_TOKENS = r"^(uat|dev|qa|test|stg|staging|sandbox|preprod|old)-|-(uat|dev|qa|test)(?=\.)"


def infer_criticality(host, cmdb_by_host, observations_by_host):
    if host in cmdb_by_host:
        return cmdb_by_host[host]["criticality"], f"CMDB: {cmdb_by_host[host]['function']}"
    twin = re.sub(ENV_TOKENS, "", host)
    if twin != host and twin in cmdb_by_host:
        return cmdb_by_host[twin]["criticality"], f"inherited from production twin {twin}"
    obs = observations_by_host.get(host, {})
    markers = " ".join(((obs.get("http") or {}).get("body_markers") or []))
    title = ((obs.get("http") or {}).get("title") or "").lower()
    if "login" in markers or "login" in title or "sign in" in title:
        return "high", "not in CMDB; exposes a login surface"
    return "medium", "not in CMDB; default"


def exposure_factor(obs, kind=None, env=None):
    e, why = 0.6, ["internet-facing"]
    markers = " ".join(((obs.get("http") or {}).get("body_markers") or []))
    if "login" in markers or kind in ("exposed_admin",):
        e += 0.2
        why.append("login/admin surface")
    if env and env != "Production":
        e += 0.1
        why.append(f"{env} on internet")
    if (obs.get("http") or {}).get("auth_observed") == "none":
        e += 0.15
        why.append("no authentication")
    return min(e, 1.0), why


def score(*, severity, exploitability, exposure, criticality, confidence, kev_applicable=False):
    base = 0.25 * severity + 0.25 * exploitability + 0.20 * exposure + 0.20 * criticality + 0.10
    adj = 0.6 + 0.4 * confidence
    s = 100 * base * adj
    if kev_applicable:
        s = max(s, 85)
    return round(min(s, 100))


def band(s):
    return "P1" if s >= 80 else "P2" if s >= 60 else "P3" if s >= 40 else "P4"
