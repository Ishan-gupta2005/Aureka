"""
Builds the demo dataset: raw *passive* observations for a fictional bank, "Nimbus Small Finance Bank"
(domain `nimbussfb.example` — `.example` is reserved by RFC 2606, so nothing real is targeted).

Two snapshots are produced (previous scan and current scan) so the monitoring engine can show
"what changed". Every engine in the platform consumes exactly this schema; the live collector
(`surfaceiq/collectors/live.py`) produces the same schema from CT logs, DNS and one HTTPS GET.
"""
import copy
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "demo"

ORG = {
    "name": "Nimbus Small Finance Bank Ltd",
    "short": "Nimbus SFB",
    "seed_domains": ["nimbussfb.example"],
    "brand_tokens": ["nimbus", "nsfb", "nimbussfb"],
    "known_tracking_ids": ["GTM-NSFB01", "UA-55501-1"],
    "known_cert_orgs": ["Nimbus Small Finance Bank Ltd"],
    "known_favicon": "9f2b1c7e",
    "known_asns": [64512],  # bank's own data-centre ASN (private range, demo)
}

# What the bank's CMDB / asset register says it owns (anything else we find is "shadow")
CMDB = [
    {"host": "nimbussfb.example", "owner": "Digital", "criticality": "high", "function": "public website"},
    {"host": "www.nimbussfb.example", "owner": "Digital", "criticality": "high", "function": "public website"},
    {"host": "netbanking.nimbussfb.example", "owner": "Retail Banking", "criticality": "critical", "function": "internet banking"},
    {"host": "api.nimbussfb.example", "owner": "Digital", "criticality": "critical", "function": "open banking / mobile API"},
    {"host": "loans.nimbussfb.example", "owner": "Lending", "criticality": "high", "function": "loan origination"},
    {"host": "kyc.nimbussfb.example", "owner": "Operations", "criticality": "critical", "function": "video KYC"},
    {"host": "vpn.nimbussfb.example", "owner": "IT Infra", "criticality": "critical", "function": "remote access"},
    {"host": "mail.nimbussfb.example", "owner": "IT Infra", "criticality": "medium", "function": "email"},
    {"host": "careers.nimbussfb.example", "owner": "HR", "criticality": "low", "function": "careers"},
    {"host": "support.nimbussfb.example", "owner": "Customer Service", "criticality": "medium", "function": "helpdesk"},
    {"host": "status.nimbussfb.example", "owner": "IT Infra", "criticality": "low", "function": "status page"},
    {"host": "assets.nimbussfb.example", "owner": "Digital", "criticality": "medium", "function": "static assets"},
    {"host": "sftp.nimbussfb.example", "owner": "Treasury", "criticality": "high", "function": "partner file exchange"},
]

# The API catalogue the bank has documented (anything else = undocumented / shadow API)
API_CATALOGUE = [
    {"host": "api.nimbussfb.example", "base": "/v1", "type": "REST", "spec": "/openapi.json"},
]

# Inside-out view exported from CloudSecure (our CSPM) for the bank's AWS account
CLOUD_INVENTORY = [
    {"arn": "arn:aws:s3:::nimbus-static-assets", "type": "AWS::S3::Bucket", "region": "ap-south-1",
     "public_endpoint": "nimbus-static-assets.s3.ap-south-1.amazonaws.com"},
    {"arn": "arn:aws:ec2:ap-south-1:111122223333:instance/i-0abc1234", "type": "AWS::EC2::Instance", "region": "ap-south-1",
     "public_ip": "13.200.10.21", "tags": {"env": "uat", "app": "api"}},
    {"arn": "arn:aws:ec2:ap-south-1:111122223333:instance/i-0def5678", "type": "AWS::EC2::Instance", "region": "ap-south-1",
     "public_ip": "13.200.10.45", "tags": {"env": "prod", "app": "api-gateway"}},
    {"arn": "arn:aws:elasticloadbalancing:ap-south-1:111122223333:loadbalancer/app/loans-prod/1a2b", "type": "AWS::ElasticLoadBalancingV2::LoadBalancer",
     "region": "ap-south-1", "public_dns": "loans-prod-123.ap-south-1.elb.amazonaws.com"},
]

AKAMAI = {"asn": 20940, "as_org": "Akamai International B.V.", "cloud": "akamai"}
AWS = {"asn": 16509, "as_org": "AMAZON-02", "cloud": "aws", "region": "ap-south-1"}
DC = {"asn": 64512, "as_org": "NIMBUS-SFB-DC (demo)", "cloud": "on-prem"}
CF = {"asn": 13335, "as_org": "CLOUDFLARE", "cloud": "cloudflare"}


def ip(addr, base):
    return {"ip": addr, **base}


def tls(sans, issuer="DigiCert Global G2 TLS RSA SHA256 2020 CA1", org="Nimbus Small Finance Bank Ltd",
        not_after="2027-03-14", protocols=("TLSv1.2", "TLSv1.3"), self_signed=False):
    return {"issuer": issuer, "subject_o": org, "sans": list(sans), "not_after": not_after,
            "protocols": list(protocols), "self_signed": self_signed}


MAIN_SANS = ["nimbussfb.example", "www.nimbussfb.example", "netbanking.nimbussfb.example", "loans.nimbussfb.example"]

CURRENT = [
    {
        "host": "nimbussfb.example", "sources": ["seed"],
        "dns": {"A": ["23.45.10.11"], "MX": ["nimbussfb-example.mail.protection.outlook.com"],
                "NS": ["ns-512.awsdns-00.net", "ns-1024.awsdns-00.org"],
                "TXT": ["v=spf1 include:spf.protection.outlook.com include:sendgrid.net include:_spf.freshdesk.com -all",
                        "atlassian-domain-verification=Zx81", "google-site-verification=abc123"]},
        "ip_info": [ip("23.45.10.11", AKAMAI)], "ports": [80, 443],
        "tls": tls(MAIN_SANS),
        "http": {"status": 200, "title": "Nimbus Small Finance Bank | Savings, FD, Loans",
                 "headers": {"Server": "AkamaiGHost", "Strict-Transport-Security": "max-age=31536000"},
                 "cookies": [], "scripts": ["https://www.googletagmanager.com/gtm.js?id=GTM-NSFB01",
                                            "/static/js/jquery-1.12.4.min.js", "https://cdn.jsdelivr.net/npm/bootstrap@4.6.0/dist/js/bootstrap.min.js"],
                 "tracking_ids": ["GTM-NSFB01"], "favicon": "9f2b1c7e", "paths": []},
    },
    {
        "host": "www.nimbussfb.example", "sources": ["ct_log"],
        "dns": {"CNAME": "www.nimbussfb.example.edgekey.net", "A": ["23.45.10.11"]},
        "ip_info": [ip("23.45.10.11", AKAMAI)], "ports": [80, 443], "tls": tls(MAIN_SANS),
        "http": {"status": 200, "title": "Nimbus Small Finance Bank | Savings, FD, Loans",
                 "headers": {"Server": "AkamaiGHost"}, "cookies": [],
                 "scripts": ["https://www.googletagmanager.com/gtm.js?id=GTM-NSFB01", "/static/js/jquery-1.12.4.min.js"],
                 "tracking_ids": ["GTM-NSFB01"], "favicon": "9f2b1c7e", "paths": []},
    },
    {
        "host": "netbanking.nimbussfb.example", "sources": ["ct_log"],
        "dns": {"CNAME": "netbanking.nimbussfb.example.edgekey.net", "A": ["23.45.10.12"]},
        "ip_info": [ip("23.45.10.12", AKAMAI)], "ports": [443], "tls": tls(MAIN_SANS),
        "http": {"status": 200, "title": "Nimbus SFB Internet Banking - Login",
                 "headers": {"Server": "AkamaiGHost", "X-Frame-Options": "DENY"},
                 "cookies": ["JSESSIONID", "BIGipServerpool_netbanking"],
                 "scripts": ["/nb/js/login.bundle.js", "https://static.hotjar.com/c/hotjar-3311.js?sv=6",
                             "https://wchat.freshchat.com/js/widget.js", "https://checkout.razorpay.com/v1/checkout.js"],
                 "body_markers": ["login-form", "password"], "tracking_ids": [], "favicon": "9f2b1c7e", "paths": []},
    },
    {
        "host": "api.nimbussfb.example", "sources": ["ct_log"],
        "dns": {"A": ["13.200.10.45"]}, "ip_info": [ip("13.200.10.45", AWS)], "ports": [443],
        "tls": tls(["api.nimbussfb.example"], not_after="2027-01-20"),
        "http": {"status": 401, "title": "", "headers": {"Via": "kong/3.4.2", "WWW-Authenticate": "Bearer realm=\"nimbus\""},
                 "cookies": [], "scripts": [], "tracking_ids": [], "favicon": None,
                 "paths": [
                     {"path": "/openapi.json", "status": 200, "content_type": "application/json", "doc": "openapi", "version": "3.0.1",
                      "endpoints": ["/v1/accounts", "/v1/accounts/{id}/balance", "/v1/payments/imps", "/v1/payments/upi"]},
                     {"path": "/v2/upi/collect", "status": 401, "content_type": "application/json", "doc": None},
                 ]},
    },
    {
        "host": "api-uat.nimbussfb.example", "sources": ["ct_log", "cloud_inventory"],
        "dns": {"A": ["13.200.10.21"]}, "ip_info": [ip("13.200.10.21", AWS)], "ports": [443, 8080],
        "tls": tls(["api-uat.nimbussfb.example"], issuer="R11 (Let's Encrypt)", org=None, not_after="2026-12-30"),
        "http": {"status": 200, "title": "Swagger UI",
                 "headers": {"Server": "nginx/1.18.0"}, "cookies": [], "scripts": ["/swagger-ui/swagger-ui-bundle.js"],
                 "body_markers": ["Whitelabel Error Page", "springdoc"], "tracking_ids": [], "favicon": None,
                 "paths": [
                     {"path": "/v3/api-docs", "status": 200, "content_type": "application/json", "doc": "openapi", "version": "3.0.1",
                      "endpoints": ["/v1/accounts", "/v1/customers/search", "/v1/customers/{id}/pan", "/internal/reset-mpin"]},
                     {"path": "/graphql", "status": 200, "content_type": "application/json", "doc": "graphql-introspection"},
                     {"path": "/actuator/env", "status": 200, "content_type": "application/json", "doc": None,
                      "leak": "Spring Boot actuator exposes environment (may include secrets)"},
                     {"path": "/actuator/info", "status": 200, "content_type": "application/json", "doc": None,
                      "info": {"spring-boot": "2.6.3", "spring-framework": "5.3.15"}},
                 ], "auth_observed": "none"},
    },
    {
        "host": "uat-netbanking.nimbussfb.example", "sources": ["ct_log"],
        "dns": {"A": ["10.20.30.40", "203.0.113.25"]}, "ip_info": [ip("203.0.113.25", DC)], "ports": [443, 8009, 8443],
        "tls": tls(["uat-netbanking.nimbussfb.example"], issuer="Nimbus Internal CA", self_signed=True, not_after="2025-08-01"),
        "http": {"status": 200, "title": "UAT - Nimbus Internet Banking",
                 "headers": {"Server": "Apache-Coyote/1.1"}, "cookies": ["JSESSIONID"],
                 "scripts": ["/nb/js/login.bundle.js"], "body_markers": ["Apache Tomcat/9.0.30", "login-form"],
                 "tracking_ids": [], "favicon": "9f2b1c7e", "paths": []},
    },
    {
        "host": "loans.nimbussfb.example", "sources": ["ct_log"],
        "dns": {"CNAME": "loans-prod-123.ap-south-1.elb.amazonaws.com", "A": ["13.200.11.9"]},
        "ip_info": [ip("13.200.11.9", AWS)], "ports": [443], "tls": tls(MAIN_SANS + ["dev-loans.nimbussfb.example"]),
        "http": {"status": 200, "title": "Nimbus Loans - Apply Online",
                 "headers": {"Server": "nginx", "X-Powered-By": "Next.js"}, "cookies": [],
                 "scripts": ["/_next/static/chunks/main.js", "https://www.googletagmanager.com/gtm.js?id=GTM-NSFB01"],
                 "tracking_ids": ["GTM-NSFB01"], "favicon": "9f2b1c7e", "paths": []},
    },
    {
        "host": "dev-loans.nimbussfb.example", "sources": ["ct_log"],
        "dns": {"A": ["13.200.11.77"]}, "ip_info": [ip("13.200.11.77", AWS)], "ports": [80, 443],
        "tls": tls(MAIN_SANS + ["dev-loans.nimbussfb.example"]),
        "http": {"status": 200, "title": "Loans - DEV build #482",
                 "headers": {"Server": "Apache/2.4.49 (Unix)"}, "cookies": [],
                 "scripts": ["/js/app.js"], "body_markers": ["debug=true"], "tracking_ids": ["GTM-NSFB01"],
                 "favicon": "9f2b1c7e", "paths": [{"path": "/robots.txt", "status": 200, "content_type": "text/plain", "doc": None}]},
    },
    {
        "host": "kyc.nimbussfb.example", "sources": ["ct_log"],
        "dns": {"CNAME": "nimbussfb.vkyc-partner.example"}, "ip_info": [ip("104.18.2.3", CF)], "ports": [443],
        "tls": tls(["kyc.nimbussfb.example"], issuer="Cloudflare Inc ECC CA-3", org=None),
        "http": {"status": 200, "title": "Video KYC - Nimbus SFB", "headers": {"Server": "cloudflare"},
                 "cookies": [], "scripts": ["https://sdk.vkyc-partner.example/v3/vkyc.js"], "tracking_ids": [],
                 "favicon": "9f2b1c7e", "paths": []},
    },
    {
        "host": "vpn.nimbussfb.example", "sources": ["ct_log"],
        "dns": {"A": ["203.0.113.10"]}, "ip_info": [ip("203.0.113.10", DC)], "ports": [443, 10443],
        "tls": tls(["vpn.nimbussfb.example"], issuer="Fortinet CA", org=None, self_signed=True, not_after="2027-06-01"),
        "http": {"status": 200, "title": "Please Login", "headers": {"Server": "xxxxxxxx-xxxxx"},
                 "cookies": ["SVPNCOOKIE"], "scripts": ["/remote/fgt_lang?lang=en"], "body_markers": ["/remote/login"],
                 "tracking_ids": [], "favicon": None, "paths": []},
    },
    {
        "host": "mail.nimbussfb.example", "sources": ["dns"],
        "dns": {"CNAME": "outlook.office365.com"}, "ip_info": [], "ports": [], "tls": None, "http": None,
    },
    {
        "host": "careers.nimbussfb.example", "sources": ["ct_log"],
        "dns": {"CNAME": "nimbussfb.darwinbox.in"}, "ip_info": [ip("13.126.1.1", AWS)], "ports": [443],
        "tls": tls(["*.darwinbox.in"], issuer="Amazon RSA 2048 M02", org=None),
        "http": {"status": 200, "title": "Careers at Nimbus SFB", "headers": {}, "cookies": [], "scripts": [],
                 "tracking_ids": [], "favicon": None, "paths": []},
    },
    {
        "host": "support.nimbussfb.example", "sources": ["ct_log"],
        "dns": {"CNAME": "nimbussfb.freshdesk.com"}, "ip_info": [ip("52.66.1.1", AWS)], "ports": [443],
        "tls": tls(["*.freshdesk.com"], issuer="Amazon RSA 2048 M01", org=None),
        "http": {"status": 200, "title": "Nimbus SFB Support", "headers": {}, "cookies": ["_helpkit_session"],
                 "scripts": [], "tracking_ids": [], "favicon": None, "paths": []},
    },
    {
        "host": "status.nimbussfb.example", "sources": ["ct_log"],
        "dns": {"CNAME": "nimbussfb.statuspage.io"}, "ip_info": [], "ports": [443],
        "tls": tls(["*.statuspage.io"], issuer="Amazon RSA 2048 M03", org=None),
        "http": {"status": 200, "title": "Nimbus SFB Status", "headers": {}, "cookies": [], "scripts": [],
                 "tracking_ids": [], "favicon": None, "paths": []},
    },
    {
        "host": "assets.nimbussfb.example", "sources": ["ct_log"],
        "dns": {"CNAME": "nimbus-static-assets.s3.ap-south-1.amazonaws.com"}, "ip_info": [ip("52.219.1.1", AWS)], "ports": [443],
        "tls": None,
        "http": {"status": 403, "title": "", "headers": {"Server": "AmazonS3"}, "cookies": [], "scripts": [],
                 "body_markers": ["AccessDenied"], "tracking_ids": [], "favicon": None, "paths": []},
    },
    {
        "host": "promo-diwali.nimbussfb.example", "sources": ["ct_log", "passive_dns"],
        "dns": {"CNAME": "nimbus-diwali-2025.s3-website.ap-south-1.amazonaws.com"}, "ip_info": [ip("52.219.2.2", AWS)],
        "ports": [80], "tls": None,
        "http": {"status": 404, "title": "", "headers": {"Server": "AmazonS3"}, "cookies": [], "scripts": [],
                 "body_markers": ["NoSuchBucket", "The specified bucket does not exist"], "tracking_ids": [],
                 "favicon": None, "paths": []},
    },
    {
        "host": "grafana.nimbussfb.example", "sources": ["ct_log"],
        "dns": {"A": ["13.200.12.5"]}, "ip_info": [ip("13.200.12.5", AWS)], "ports": [443, 3000],
        "tls": tls(["grafana.nimbussfb.example"], issuer="R11 (Let's Encrypt)", org=None),
        "http": {"status": 200, "title": "Grafana", "headers": {}, "cookies": ["grafana_session"],
                 "scripts": ["/public/build/app.js"], "body_markers": ["\"version\":\"8.3.0\"", "login"],
                 "tracking_ids": [], "favicon": None, "paths": []},
    },
    {
        "host": "jenkins-qa.nimbussfb.example", "sources": ["ct_log"],
        "dns": {"A": ["203.0.113.30"]}, "ip_info": [ip("203.0.113.30", DC)], "ports": [443, 8080],
        "tls": tls(["jenkins-qa.nimbussfb.example"], issuer="Nimbus Internal CA", self_signed=True),
        "http": {"status": 403, "title": "Sign in [Jenkins]", "headers": {"X-Jenkins": "2.441", "X-Hudson": "1.395"},
                 "cookies": ["JSESSIONID.4f3a"], "scripts": [], "tracking_ids": [], "favicon": None, "paths": []},
    },
    {
        "host": "partner-api.nimbussfb.example", "sources": ["ct_log"],
        "dns": {"A": ["203.0.113.40"]}, "ip_info": [ip("203.0.113.40", DC)], "ports": [443],
        "tls": tls(["partner-api.nimbussfb.example"]),
        "http": {"status": 200, "title": "", "headers": {"Server": "Microsoft-IIS/10.0", "X-AspNet-Version": "4.0.30319"},
                 "cookies": [], "scripts": [], "tracking_ids": [], "favicon": None,
                 "paths": [{"path": "/services/NeftService.svc?wsdl", "status": 200, "content_type": "text/xml", "doc": "wsdl",
                            "endpoints": ["InitiateNeft", "GetNeftStatus", "ValidateBeneficiary"]}],
                 "auth_observed": "ws-security"},
    },
    {
        "host": "sandbox-api.nimbussfb.example", "sources": ["ct_log"],
        "dns": {"A": ["13.200.10.60"]}, "ip_info": [ip("13.200.10.60", AWS)], "ports": [443],
        "tls": tls(["sandbox-api.nimbussfb.example"], issuer="R11 (Let's Encrypt)", org=None),
        "http": {"status": 200, "title": "Nimbus Developer Sandbox", "headers": {"Via": "kong/3.4.2"}, "cookies": [],
                 "scripts": [], "tracking_ids": [], "favicon": "9f2b1c7e",
                 "paths": [{"path": "/openapi.json", "status": 200, "content_type": "application/json", "doc": "openapi", "version": "3.0.1",
                            "endpoints": ["/v1/accounts", "/v1/payments/upi"]}], "auth_observed": "api-key"},
    },
    {
        "host": "old-portal.nimbussfb.example", "sources": ["ct_log", "historical_dns"],
        "dns": {"A": ["203.0.113.50"]}, "ip_info": [ip("203.0.113.50", DC)], "ports": [80, 443],
        "tls": tls(["old-portal.nimbussfb.example"], issuer="Thawte RSA CA 2018", not_after="2024-02-01",
                   protocols=("TLSv1.0", "TLSv1.1", "TLSv1.2")),
        "http": {"status": 200, "title": "Nimbus Microfinance - Customer Portal",
                 "headers": {"Server": "Microsoft-IIS/7.5", "X-Powered-By": "ASP.NET", "X-AspNet-Version": "2.0.50727"},
                 "cookies": ["ASP.NET_SessionId"], "scripts": ["/js/jquery-1.4.2.min.js"], "tracking_ids": ["UA-55501-1"],
                 "favicon": None, "paths": []},
    },
    {
        "host": "sftp.nimbussfb.example", "sources": ["ct_log", "passive_scan"],
        "dns": {"A": ["203.0.113.60"]}, "ip_info": [ip("203.0.113.60", DC)], "ports": [22],
        "banners": {"22": "SSH-2.0-OpenSSH_8.9p1 Ubuntu-3ubuntu0.6"}, "tls": None, "http": None,
    },
    {
        "host": "lb-mgmt.nimbussfb.example", "sources": ["passive_dns"],
        "dns": {"A": ["203.0.113.70"]}, "ip_info": [ip("203.0.113.70", DC)], "ports": [443],
        "tls": tls(["lb-mgmt.nimbussfb.example"], issuer="localhost.localdomain", org=None, self_signed=True),
        "http": {"status": 200, "title": "BIG-IP&reg;- Redirect", "headers": {"Server": "Apache"},
                 "cookies": ["BIGipServer"], "scripts": ["/tmui/tmui/login/images/logo_f5.png"],
                 "body_markers": ["/tmui/login.jsp"], "tracking_ids": [], "favicon": None, "paths": []},
    },
    # Historical / acquired brand domain found by pivoting on the shared analytics ID
    {
        "host": "nimbusmicrofin.example", "sources": ["tracking_id_pivot", "reverse_whois"],
        "whois": {"registrant_org": "Nimbus Small Finance Bank Ltd"},
        "dns": {"A": ["203.0.113.50"]}, "ip_info": [ip("203.0.113.50", DC)], "ports": [80, 443],
        "tls": tls(["nimbusmicrofin.example", "old-portal.nimbussfb.example"], issuer="Thawte RSA CA 2018",
                   not_after="2024-02-01", protocols=("TLSv1.0", "TLSv1.1", "TLSv1.2")),
        "http": {"status": 200, "title": "Nimbus Microfinance", "headers": {"Server": "Microsoft-IIS/7.5"}, "cookies": [],
                 "scripts": [], "tracking_ids": ["UA-55501-1"], "favicon": None, "paths": []},
    },
    # Look-alike candidates from CT logs: brand-similar but NOT the bank's infrastructure
    {
        "host": "nimbussfb-kyc-update.example", "sources": ["ct_log_brand_watch"],
        "whois": {"registrant_org": "REDACTED FOR PRIVACY"},
        "dns": {"A": ["198.51.100.66"]}, "ip_info": [{"ip": "198.51.100.66", "asn": 64999, "as_org": "BULLETPROOF-HOST (demo)", "cloud": "other"}],
        "ports": [80, 443], "tls": tls(["nimbussfb-kyc-update.example"], issuer="R11 (Let's Encrypt)", org=None),
        "http": {"status": 200, "title": "Nimbus SFB - Update your KYC to avoid account block",
                 "headers": {"Server": "nginx"}, "cookies": [], "scripts": [], "body_markers": ["login-form", "otp"],
                 "tracking_ids": [], "favicon": "9f2b1c7e", "paths": []},
    },
    {
        "host": "nimbus-travel.example", "sources": ["ct_log_brand_watch"],
        "whois": {"registrant_org": "Nimbus Travels Pvt Ltd"},
        "dns": {"A": ["192.0.2.80"]}, "ip_info": [{"ip": "192.0.2.80", "asn": 64998, "as_org": "SHARED-HOSTING (demo)", "cloud": "other"}],
        "ports": [80, 443], "tls": tls(["nimbus-travel.example"], issuer="R11 (Let's Encrypt)", org=None),
        "http": {"status": 200, "title": "Nimbus Travels - Holiday Packages", "headers": {"Server": "LiteSpeed"},
                 "cookies": [], "scripts": [], "tracking_ids": ["GTM-TRVL99"], "favicon": "11aa22bb", "paths": []},
    },
]


def previous_from(current):
    prev = copy.deepcopy(current)
    by = {h["host"]: h for h in prev}
    # dev-loans did not exist last scan (new shadow asset)
    prev.remove(by["dev-loans.nimbussfb.example"])
    # Hotjar was NOT on the netbanking login page last scan (new 3rd-party script on a critical page)
    by["netbanking.nimbussfb.example"]["http"]["scripts"] = [
        s for s in by["netbanking.nimbussfb.example"]["http"]["scripts"] if "hotjar" not in s]
    # Promo bucket still existed last scan -> CNAME is newly dangling
    by["promo-diwali.nimbussfb.example"]["http"] = {
        "status": 200, "title": "Diwali Dhamaka FD Offer", "headers": {"Server": "AmazonS3"}, "cookies": [],
        "scripts": [], "tracking_ids": ["GTM-NSFB01"], "favicon": "9f2b1c7e", "paths": []}
    # Jenkins was on an older build; new undocumented v2 UPI endpoint not seen before
    by["jenkins-qa.nimbussfb.example"]["http"]["headers"]["X-Jenkins"] = "2.426"
    by["api.nimbussfb.example"]["http"]["paths"] = by["api.nimbussfb.example"]["http"]["paths"][:1]
    # API cert renewed since last scan
    by["api.nimbussfb.example"]["tls"]["not_after"] = "2026-01-20"
    # look-alike phishing domain registered since last scan
    prev.remove(by["nimbussfb-kyc-update.example"])
    return prev


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "org.json").write_text(json.dumps(
        {"org": ORG, "cmdb": CMDB, "api_catalogue": API_CATALOGUE, "cloud_inventory": CLOUD_INVENTORY}, indent=2))
    (OUT / "scan_previous.json").write_text(json.dumps(
        {"scan_id": "scan-2026-12-08T02:00Z", "taken_at": "2026-12-08T02:00:00Z", "observations": previous_from(CURRENT)}, indent=2))
    (OUT / "scan_current.json").write_text(json.dumps(
        {"scan_id": "scan-2026-12-09T02:00Z", "taken_at": "2026-12-09T02:00:00Z", "observations": CURRENT}, indent=2))
    print("demo data written to", OUT)


if __name__ == "__main__":
    main()
