"""
Technology & version detection (Task 3).

Fingerprints are matched against passively observed evidence: HTTP headers, cookies, script URLs,
HTML body markers, TLS issuer and service banners. Every detection records product (normalised to a
CPE-style vendor:product), version (if observed), the exact evidence, and a confidence score.

Confidence reflects evidence strength:
  explicit version banner/header  0.95   | product-only header     0.75
  version in asset path            0.85   | cookie / markup pattern 0.60-0.70
Multiple independent signals for the same product are combined with noisy-OR: 1 - prod(1 - c_i).
"""
import re

# (product, category, source, regex, base_confidence, version_group)
SIGNATURES = [
    ("apache:http_server", "web server", "header:Server", r"^Apache/(\d+\.\d+\.\d+)", 0.95, 1),
    ("apache:http_server", "web server", "header:Server", r"^Apache$", 0.6, None),
    ("f5:nginx", "web server", "header:Server", r"^nginx/(\d+\.\d+\.\d+)", 0.95, 1),
    ("f5:nginx", "web server", "header:Server", r"^nginx$", 0.75, None),
    ("microsoft:iis", "web server", "header:Server", r"^Microsoft-IIS/(\d+\.\d+)", 0.95, 1),
    ("microsoft:asp.net", "framework", "header:X-AspNet-Version", r"^(\d+\.\d+)", 0.9, 1),
    ("microsoft:asp.net", "framework", "header:X-Powered-By", r"^ASP\.NET$", 0.8, None),
    ("vercel:next.js", "framework", "header:X-Powered-By", r"^Next\.js", 0.85, None),
    ("apache:tomcat", "app server", "body", r"Apache Tomcat/(\d+\.\d+\.\d+)", 0.9, 1),
    ("apache:tomcat", "app server", "header:X-Powered-By", r"Apache Tomcat/(\d+\.\d+\.\d+)", 0.9, 1),
    ("php:php", "language", "header:X-Powered-By", r"^PHP/(\d+\.\d+\.\d+)", 0.95, 1),
    ("apache:http_server", "web server", "body", r"<address>Apache/(\d+\.\d+\.\d+)", 0.85, 1),
    ("apache:tomcat", "app server", "header:Server", r"^Apache-Coyote", 0.7, None),
    ("java:servlet_container", "language/runtime", "cookie", r"^JSESSIONID", 0.6, None),
    ("vmware:spring_boot", "framework", "body", r"Whitelabel Error Page|springdoc", 0.75, None),
    ("kong:gateway", "api gateway", "header:Via", r"kong/(\d+\.\d+\.\d+)", 0.95, 1),
    ("akamai:cdn", "cdn/waf", "header:Server", r"^AkamaiGHost", 0.9, None),
    ("cloudflare:cdn", "cdn/waf", "header:Server", r"^cloudflare", 0.9, None),
    ("amazon:s3", "cloud storage", "header:Server", r"^AmazonS3", 0.95, None),
    ("grafana:grafana", "admin interface", "body", r"\"version\":\"(\d+\.\d+\.\d+)\"", 0.85, 1),
    ("grafana:grafana", "admin interface", "cookie", r"^grafana_session", 0.8, None),
    ("jenkins:jenkins", "ci/cd", "header:X-Jenkins", r"^(\d+\.\d+(?:\.\d+)?)", 0.95, 1),
    ("fortinet:fortios", "vpn", "cookie", r"^SVPNCOOKIE", 0.85, None),
    ("fortinet:fortios", "vpn", "body", r"/remote/login", 0.8, None),
    ("f5:big-ip", "load balancer", "cookie", r"^BIGipServer", 0.85, None),
    ("f5:big-ip", "load balancer", "body", r"/tmui/login\.jsp", 0.9, None),
    ("jquery:jquery", "js library", "script", r"jquery-(\d+\.\d+\.\d+)(?:\.min)?\.js", 0.85, 1),
    ("twbs:bootstrap", "js library", "script", r"bootstrap@(\d+\.\d+\.\d+)", 0.85, 1),
    ("openbsd:openssh", "remote access", "banner:22", r"OpenSSH_(\d+\.\d+)p\d", 0.95, 1),
    ("atlassian:statuspage", "saas", "cname", r"\.statuspage\.io$", 0.9, None),
    ("freshworks:freshdesk", "saas", "cname", r"\.freshdesk\.com$", 0.9, None),
]

DISTRO = [(r"Ubuntu-3ubuntu0\.\d+", "ubuntu-22.04")]


def parse_version(v):
    if v is None:
        return None
    parts = re.findall(r"\d+", str(v))
    return tuple(int(p) for p in parts[:4]) if parts else None


def version_in_range(v, lo, hi):
    pv = parse_version(v)
    if pv is None:
        return None
    if lo is not None and pv < parse_version(lo):
        return False
    if hi is not None and pv > parse_version(hi):
        return False
    return True


def _evidence_sources(obs):
    http = obs.get("http") or {}
    for k, v in (http.get("headers") or {}).items():
        yield f"header:{k}", v
    for c in http.get("cookies") or []:
        yield "cookie", c
    for s in http.get("scripts") or []:
        yield "script", s
    for m in http.get("body_markers") or []:
        yield "body", m
    for port, banner in (obs.get("banners") or {}).items():
        yield f"banner:{port}", banner
    if (obs.get("dns") or {}).get("CNAME"):
        yield "cname", obs["dns"]["CNAME"]
    for p in http.get("paths") or []:
        info = p.get("info") or {}
        if "spring-framework" in info:
            yield "actuator", f"spring-framework {info['spring-framework']}"
        if "spring-boot" in info:
            yield "actuator", f"spring-boot {info['spring-boot']}"


# (product, source) pairs that can only *support* a detection, never establish one on their own.
# A bare JSON "version" field is any versioned service; it only means Grafana next to Grafana evidence.
SUPPORTING_ONLY = {("grafana:grafana", "body")}


def detect(obs):
    found = {}
    for source, value in _evidence_sources(obs):
        for product, cat, sig_src, rx, conf, vg in SIGNATURES:
            if sig_src != source:
                continue
            m = re.search(rx, value)
            if not m:
                continue
            t = found.setdefault(product, {"product": product, "category": cat, "version": None,
                                           "evidence": [], "_confs": [], "_sources": set()})
            t["_sources"].add(source)
            if vg and m.group(vg):
                t["version"] = m.group(vg)
            t["evidence"].append(f"{source} = '{value}'")
            t["_confs"].append(conf)
    # Actuator gives exact Spring versions
    for source, value in _evidence_sources(obs):
        if source == "actuator":
            name, ver = value.split()
            prod = "vmware:spring_framework" if name == "spring-framework" else "vmware:spring_boot"
            t = found.setdefault(prod, {"product": prod, "category": "framework", "version": None,
                                        "evidence": [], "_confs": []})
            t["version"] = ver
            t["evidence"].append(f"/actuator/info reports {name} {ver}")
            t["_confs"].append(0.95)
    # Distro detection from banners (used for backport-aware CVE matching)
    distro = None
    for _, banner in (obs.get("banners") or {}).items():
        for rx, name in DISTRO:
            if re.search(rx, banner):
                distro = name
    found = {p: t for p, t in found.items()
             if not t.get("_sources") or not t["_sources"] <= {s for prod, s in SUPPORTING_ONLY if prod == p}}
    out = []
    for t in found.values():
        t.pop("_sources", None)
        p = 1.0
        for c in t.pop("_confs"):
            p *= (1 - c)
        t["confidence"] = round(1 - p, 2)
        if t["product"] == "openbsd:openssh" and distro:
            t["distro"] = distro
            # "SSH-2.0-OpenSSH_8.9p1 Ubuntu-3ubuntu0.6" -> Debian package version "1:8.9p1-3ubuntu0.6"
            t["package_version"] = "1:" + obs["banners"]["22"].split("OpenSSH_")[1].replace(" Ubuntu-", "-")
        out.append(t)
    return sorted(out, key=lambda x: -x["confidence"])
