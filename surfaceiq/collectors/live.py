"""
Live passive collector (authorised targets only).

Passive / non-intrusive by design:
  - Certificate-Transparency logs (crt.sh) for sub-domain enumeration — no packets to the target
  - Public DNS resolution (A, AAAA, CNAME, MX, NS, TXT)
  - At most ONE HTTPS GET of '/' per host and a TLS handshake to read the certificate — the same
    traffic as a normal browser visit. No port scans, no brute force, no exploit attempts.
Requests are rate-limited with CloudSecure's jittered exponential backoff pattern.

Output matches the demo observation schema, so every engine works unchanged on live data.
"""
import random
import socket
import ssl
import time

import dns.resolver
import requests

UA = {"User-Agent": "SurfaceIQ-passive/0.1 (authorised EASM assessment)"}


def _backoff(fn, attempts=4):
    for i in range(attempts):
        try:
            return fn()
        except Exception:
            if i == attempts - 1:
                raise
            time.sleep(2 ** i + random.uniform(0, 1))  # same jittered backoff as CloudSecure throttle.py


def ct_subdomains(domain):
    def q():
        r = requests.get("https://crt.sh/", params={"q": f"%.{domain}", "output": "json"}, headers=UA, timeout=25)
        r.raise_for_status()
        return r.json()
    names = set()
    try:
        for row in _backoff(q):
            for n in row.get("name_value", "").splitlines():
                n = n.strip().lower().lstrip("*.")
                if n.endswith(domain):
                    names.add(n)
    except Exception as e:
        return {"error": f"CT log source unavailable: {e}", "names": [domain]}
    return {"names": sorted(names | {domain})}


def dns_records(host):
    out = {}
    res = dns.resolver.Resolver()
    res.lifetime = 4
    for rt in ("A", "CNAME", "MX", "NS", "TXT"):
        try:
            ans = res.resolve(host, rt)
            vals = [a.to_text().strip('"').rstrip(".") for a in ans]
            out[rt] = vals[0] if rt == "CNAME" else vals
        except Exception:
            pass
    return out


def tls_cert(host):
    ctx = ssl.create_default_context()
    try:
        with socket.create_connection((host, 443), timeout=5) as s, ctx.wrap_socket(s, server_hostname=host) as t:
            c = t.getpeercert()
            subj = dict(x[0] for x in c.get("subject", []))
            iss = dict(x[0] for x in c.get("issuer", []))
            return {"issuer": iss.get("organizationName") or iss.get("commonName"), "subject_o": subj.get("organizationName"),
                    "sans": [v for k, v in c.get("subjectAltName", []) if k == "DNS"], "not_after": c.get("notAfter"),
                    "protocols": [t.version()], "self_signed": False}
    except Exception:
        return None


def http_fingerprint(host):
    try:
        r = requests.get(f"https://{host}/", headers=UA, timeout=8, allow_redirects=True)
    except Exception:
        return None
    import re
    title = re.search(r"<title[^>]*>(.*?)</title>", r.text, re.I | re.S)
    scripts = re.findall(r"<script[^>]+src=[\"']([^\"']+)", r.text, re.I)
    return {"status": r.status_code, "title": (title.group(1).strip() if title else ""),
            "headers": {k: v for k, v in r.headers.items() if k in ("Server", "X-Powered-By", "Via", "X-AspNet-Version",
                                                                  "Strict-Transport-Security", "WWW-Authenticate")},
            "cookies": [c.name for c in r.cookies], "scripts": scripts[:30],
            "tracking_ids": sorted(set(re.findall(r"(GTM-[A-Z0-9]+|UA-\d+-\d+|G-[A-Z0-9]{6,})", r.text))), "paths": []}


def passive_discover(domain, limit=40):
    ct = ct_subdomains(domain)
    obs = []
    for h in ct["names"][:limit]:
        obs.append({"host": h, "sources": ["ct_log"], "dns": dns_records(h), "ip_info": [], "ports": [],
                    "tls": tls_cert(h), "http": http_fingerprint(h)})
        time.sleep(0.5)
    return {"domain": domain, "ct_error": ct.get("error"), "observations": obs}
