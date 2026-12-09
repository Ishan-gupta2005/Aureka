"""
Configuration / exposure findings that are not CVEs: dangling DNS (sub-domain takeover), exposed
admin & CI interfaces, exposed non-production, secrets-leaking endpoints, certificate & TLS hygiene,
end-of-life stacks, brand look-alikes (phishing).
"""
from datetime import date

TAKEOVER_FINGERPRINTS = [
    ("s3", ["NoSuchBucket", "The specified bucket does not exist"]),
    ("azure", ["404 Web Site not found"]),
    ("github-pages", ["There isn't a GitHub Pages site here"]),
    ("heroku", ["No such app"]),
]
ADMIN_CATEGORIES = {"admin interface", "ci/cd", "load balancer"}
TODAY = date(2026, 12, 9)


def find(obs, techs, env, attr):
    host = obs["host"]
    http = obs.get("http") or {}
    tls = obs.get("tls") or {}
    markers = " ".join(http.get("body_markers") or [])
    out = []

    def add(kind, title, severity, evidence, confidence):
        out.append({"host": host, "kind": kind, "title": title, "severity": severity,
                    "evidence": evidence, "confidence": confidence})

    if attr["label"] == "lookalike":
        if "login-form" in markers or "otp" in markers:
            add("brand_impersonation", "Look-alike domain hosting a credential/OTP form (likely phishing)", "critical",
                [f"title: {http.get('title')}", "brand token in name, no infrastructure link to the bank",
                 "same favicon as the bank" if http.get("favicon") else ""], 0.9)
        return out

    cname = (obs.get("dns") or {}).get("CNAME") or ""
    for provider, fps in TAKEOVER_FINGERPRINTS:
        hit = [fp for fp in fps if fp in markers]
        if hit:
            add("subdomain_takeover", f"Dangling CNAME to deprovisioned {provider.upper()} resource — sub-domain takeover possible",
                "critical", [f"CNAME -> {cname}", f"response contains '{hit[0]}'"], 0.95)

    for t in techs:
        if t["category"] in ADMIN_CATEGORIES:
            extra = "management login" if "/tmui/" in markers else "login"
            if t["product"] == "f5:big-ip" and "/tmui/" not in markers:
                continue
            add("exposed_admin", f"{t['product'].split(':')[1].title()} {extra} exposed to the internet", "high",
                t["evidence"][:2], t["confidence"])

    if env["non_prod_exposed"]:
        add("nonprod_exposed", f"{env['environment']} environment reachable from the internet", "high",
            [f"classifier drivers: {', '.join(env['drivers'])}"], env["confidence"])

    for p in http.get("paths") or []:
        if p.get("leak"):
            add("secret_leak", p["leak"], "critical", [f"GET {p['path']} -> HTTP {p['status']}"], 0.9)

    if tls:
        try:
            exp = date.fromisoformat(tls["not_after"])
            if exp < TODAY:
                add("cert_expired", f"TLS certificate expired on {tls['not_after']}", "medium", [f"issuer: {tls['issuer']}"], 0.99)
            elif (exp - TODAY).days <= 30:
                add("cert_expiring", f"TLS certificate expires in {(exp - TODAY).days} days", "low", [f"not_after: {tls['not_after']}"], 0.99)
        except (KeyError, ValueError):
            pass
        weak = [p for p in tls.get("protocols", []) if p in ("TLSv1.0", "TLSv1.1", "SSLv3")]
        if weak:
            add("weak_tls", f"Deprecated TLS protocols enabled: {', '.join(weak)}", "medium", ["TLS handshake support list"], 0.95)
        if tls.get("self_signed") and env["environment"] == "Production":
            add("self_signed", "Self-signed / private-CA certificate on an internet-facing host", "low", [f"issuer: {tls['issuer']}"], 0.9)
    return out
