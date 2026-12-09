"""
Third-party discovery & supply-chain attack paths (Task 4).

Dependencies are discovered passively from: CNAME delegation, NS/MX records, SPF includes,
TXT domain-verification tokens, third-party scripts loaded by pages, and CDN/WAF headers.

Each third party gets a risk score from:
  category risk (how much a compromise of that *type* of vendor can hurt a bank)
  x access mechanism (script execution in our page > DNS control > data processor > hosting)
  x dependent-asset criticality (max criticality of assets that rely on it)
  x concentration (how many assets depend on it)

Supply-chain attack paths are generated as explainable chains:
  vendor -> mechanism -> our asset -> business impact
"""
import re

PROVIDERS = [
    # pattern, source, vendor, category
    (r"edgekey\.net$|akamai", "cname", "Akamai", "CDN / WAF"),
    (r"cloudflare", "header", "Cloudflare", "CDN / WAF"),
    (r"awsdns", "ns", "AWS Route 53", "DNS provider"),
    (r"\.amazonaws\.com$", "cname", "Amazon Web Services", "Cloud hosting"),
    (r"mail\.protection\.outlook\.com$|outlook\.office365\.com$", "mx", "Microsoft 365", "Email / collaboration"),
    (r"spf\.protection\.outlook\.com", "spf", "Microsoft 365", "Email / collaboration"),
    (r"sendgrid\.net", "spf", "Twilio SendGrid", "Email delivery"),
    (r"_spf\.freshdesk\.com", "spf", "Freshdesk", "CRM / helpdesk"),
    (r"\.freshdesk\.com$", "cname", "Freshdesk", "CRM / helpdesk"),
    (r"freshchat\.com", "script", "Freshchat", "Customer chat widget"),
    (r"\.darwinbox\.in$", "cname", "Darwinbox", "HR platform"),
    (r"\.statuspage\.io$", "cname", "Atlassian Statuspage", "Status page"),
    (r"atlassian-domain-verification", "txt", "Atlassian", "Collaboration SaaS"),
    (r"googletagmanager\.com", "script", "Google Tag Manager", "Analytics / tag manager"),
    (r"hotjar\.com", "script", "Hotjar", "Session-replay analytics"),
    (r"checkout\.razorpay\.com", "script", "Razorpay", "Payment gateway"),
    (r"cdn\.jsdelivr\.net", "script", "jsDelivr (open-source CDN)", "Open-source component CDN"),
    (r"vkyc-partner\.example", "cname", "Video-KYC vendor", "KYC / identity verification"),
    (r"google-site-verification", "txt", "Google", "Search / web services"),
]

CATEGORY_RISK = {
    "Payment gateway": 0.95, "KYC / identity verification": 0.95, "DNS provider": 0.9,
    "Session-replay analytics": 0.85, "Analytics / tag manager": 0.8, "Customer chat widget": 0.75,
    "CDN / WAF": 0.75, "Email / collaboration": 0.7, "CRM / helpdesk": 0.7, "Email delivery": 0.6,
    "Cloud hosting": 0.7, "Open-source component CDN": 0.7, "HR platform": 0.5, "Collaboration SaaS": 0.5,
    "Status page": 0.3, "Search / web services": 0.2,
}
MECHANISM = {
    "script": ("Executes JavaScript inside our page", 1.0),
    "ns": ("Controls DNS for the whole domain", 1.0),
    "cname": ("Serves content on our sub-domain", 0.8),
    "header": ("Terminates TLS / proxies traffic", 0.85),
    "mx": ("Receives all inbound email", 0.75),
    "spf": ("Authorised to send email as our domain", 0.6),
    "txt": ("Holds a verified account for our domain", 0.4),
}
CRIT = {"critical": 1.0, "high": 0.8, "medium": 0.55, "low": 0.3}

IMPACT = {
    "script": "{vendor} script runs on {host}{login}; a compromise of the vendor or its CDN lets an attacker "
              "inject code that skims credentials/OTPs or session tokens (Magecart-style).",
    "ns": "Compromise of the {vendor} account lets an attacker repoint every sub-domain (netbanking, api) "
          "to attacker infrastructure and obtain valid certificates.",
    "cname": "{host} is served by {vendor}; if the vendor account/tenant is taken over or de-provisioned, "
             "content on our domain is attacker-controlled (sub-domain takeover / phishing on a trusted name).",
    "header": "{vendor} terminates TLS for {host}; a vendor-side compromise or misconfiguration exposes traffic in clear.",
    "mx": "All inbound email (incl. OTP/alerts replies, vendor invoices) flows through {vendor}; account takeover "
          "enables BEC and data exfiltration.",
    "spf": "{vendor} may send mail as our domain; a compromised {vendor} account can send authentic-looking phishing.",
    "txt": "A verified {vendor} account exists for our domain; whoever controls it inherits domain trust.",
}


def _signals(obs):
    dns = obs.get("dns") or {}
    http = obs.get("http") or {}
    if dns.get("CNAME"):
        yield "cname", dns["CNAME"]
    for n in dns.get("NS") or []:
        yield "ns", n
    for m in dns.get("MX") or []:
        yield "mx", m
    for t in dns.get("TXT") or []:
        if t.startswith("v=spf1"):
            for inc in re.findall(r"include:(\S+)", t):
                yield "spf", inc
        else:
            yield "txt", t
    for s in http.get("scripts") or []:
        if s.startswith("http"):
            yield "script", s
    for k, v in (http.get("headers") or {}).items():
        if k.lower() == "server":
            yield "header", v.lower()


def discover(observations, attribution, criticality):
    vendors = {}
    for obs in observations:
        if attribution[obs["host"]]["label"] not in ("owned", "likely_owned"):
            continue
        is_login = "login-form" in ((obs.get("http") or {}).get("body_markers") or [])
        for src, val in _signals(obs):
            for rx, s, vendor, cat in PROVIDERS:
                if s != src or not re.search(rx, val):
                    continue
                v = vendors.setdefault(vendor, {"vendor": vendor, "category": cat, "links": []})
                key = (obs["host"], src)
                if key not in {(l["host"], l["mechanism"]) for l in v["links"]}:
                    v["links"].append({"host": obs["host"], "mechanism": src, "evidence": f"{src}: {val}",
                                       "on_login_page": is_login})
    out = []
    for v in vendors.values():
        hosts = {l["host"] for l in v["links"]}
        crit = max(CRIT.get(criticality.get(h, "medium"), 0.55) for h in hosts)
        mech = max(MECHANISM[l["mechanism"]][1] for l in v["links"])
        login_boost = 1.1 if any(l["on_login_page"] for l in v["links"]) else 1.0
        conc = min(1.0, 0.85 + 0.05 * len(hosts))
        score = CATEGORY_RISK.get(v["category"], 0.5) * mech * crit * conc * login_boost
        v["dependent_assets"] = sorted(hosts)
        v["risk"] = round(min(score, 1.0) * 100)
        v["paths"] = []
        for l in v["links"]:
            tmpl = IMPACT[l["mechanism"]]
            v["paths"].append({
                "chain": [v["vendor"], MECHANISM[l["mechanism"]][0], l["host"]],
                "impact": tmpl.format(vendor=v["vendor"], host=l["host"],
                                      login=" (customer login page)" if l["on_login_page"] else ""),
                "criticality": criticality.get(l["host"], "medium"),
                "evidence": l["evidence"],
            })
        out.append(v)
    return sorted(out, key=lambda x: -x["risk"])
