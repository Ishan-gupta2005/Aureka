"""
Build a test scan in the exact NDJSON format the engine (BBOT 3 fork) writes, using BBOT's own event classes.
Run inside the engine's venv (WSL):

    ~/siq-venv/bin/python tools/make_bbot_fixture.py tests/fixtures/siqlab_scan.ndjson [variant]

The target `siqlab.example` is fictional; nothing is scanned. `variant=2` adds changes for the monitoring diff.
"""
import json
import sys

from bbot.core.event import make_event

D = "siqlab.example"
CERT = {"issuer": "Sectigo RSA Domain Validation", "sans": [D, f"www.{D}", f"netbanking.{D}"], "not_after": "2027-05-01"}
HOSTS = {
    D: dict(ip="203.0.113.10", dns={"MX": [f"{D.replace('.', '-')}.mail.protection.outlook.com"], "NS": ["ns1.cloudflare.com"],
             "TXT": ["v=spf1 include:spf.protection.outlook.com include:sendgrid.net -all"]},
            hdr={"server": "cloudflare"}, title="SIQ Lab Bank",
            body='<script src="https://www.googletagmanager.com/gtm.js?id=GTM-SIQLAB1"></script><script src="/js/jquery-1.12.4.min.js"></script>'),
    f"netbanking.{D}": dict(ip="203.0.113.11", hdr={"server": "nginx/1.18.0", "set_cookie": "JSESSIONID=abc; Path=/"}, title="SIQ Lab Netbanking - Login",
            body='<form><input type="password" name="pin"></form><script src="https://checkout.razorpay.com/v1/checkout.js"></script>'),
    f"uat-netbanking.{D}": dict(ip="198.51.100.20", hdr={"server": "Apache-Coyote/1.1"}, title="UAT - Netbanking",
            body="<h3>Apache Tomcat/9.0.30</h3>", ports=[443, 8009]),
    f"dev-api.{D}": dict(ip="198.51.100.21", hdr={"server": "Apache/2.4.49 (Unix)", "x_powered_by": "Express"}, title="dev api",
            body='{"status":"UP"} springdoc /v3/api-docs'),
    f"jenkins-qa.{D}": dict(ip="198.51.100.22", hdr={"server": "Jetty(10.0.13)", "x_jenkins": "2.441"}, title="Dashboard [Jenkins]", body="Jenkins"),
    f"status.{D}": dict(cname="siqlab.statuspage.io", ip="203.0.113.50", hdr={"server": "nginx"}, title="SIQ Lab Status", body=""),
}


def build(variant=1):
    hosts = json.loads(json.dumps(HOSTS))
    if variant == 2:
        hosts[f"promo.{D}"] = dict(cname="siqlab-promo.s3.amazonaws.com", ip="52.95.1.1", hdr={"server": "AmazonS3"},
                                   title="", body="<Code>NoSuchBucket</Code> The specified bucket does not exist")
        hosts[f"netbanking.{D}"]["body"] += '<script src="https://static.hotjar.com/c/hotjar-1.js"></script>'
    scan = make_event({"name": f"siqlab_scan_{variant}", "id": f"SCAN:siqlab{variant}", "target": {"seeds": [D]}}, "SCAN", dummy=True)
    scan._scope_distance = 0
    out = [scan.json()]
    for host, h in hosts.items():
        dn = make_event(host, "DNS_NAME", parent=scan, dummy=True)
        dn.resolved_hosts = {h["ip"]}
        children = {"A": {h["ip"]}, **{k: set(v) for k, v in h.get("dns", {}).items()}}
        if h.get("cname"):
            children["CNAME"] = {h["cname"]}
        dn._dns_children = children
        out.append(dn.json())
        for port in h.get("ports", [443]):
            out.append(make_event(f"{host}:{port}", "OPEN_TCP_PORT", parent=dn, dummy=True).json())
        raw = "HTTP/1.1 200 OK\r\n" + "".join(f"{k.replace('_', '-').title()}: {v}\r\n" for k, v in h["hdr"].items())
        body = f"<html><head><title>{h['title']}</title></head><body>{h['body']}</body></html>"
        out.append(make_event({"url": f"https://{host}/", "method": "GET", "status_code": 200, "host": host, "path": "/", "title": h["title"],
                               "header": h["hdr"], "raw_header": raw, "body": body, "cert_info": CERT},
                              "HTTP_RESPONSE", parent=dn, dummy=True).json())
    return out


if __name__ == "__main__":
    path = sys.argv[1]
    variant = int(sys.argv[2]) if len(sys.argv) > 2 else 1
    with open(path, "w", encoding="utf-8") as f:
        for e in build(variant):
            f.write(json.dumps(e) + "\n")
    print("wrote", path)
