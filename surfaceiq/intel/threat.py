"""
Threat intelligence (roadmap Phase 4): who is targeting the organisation right now.

Lawful, public sources only. Every item is a *lead* until an analyst corroborates it, and keeps its
source, source URL, timestamp, confidence and evidence (bank guardrail: "treat threat-intelligence
matches as leads until corroborated; preserve source, timestamp, confidence and evidence").

Collectors
  lookalike_domains  registered permutations of the seed domain (dnstwist, DNS lookups only: nothing is
                     fetched from the look-alike sites)
  phishing_feeds     brand matches in OpenPhish (public feed), PhishTank (online-valid) and the
                     Phishing.Database active list
  ransomware_mentions ransomware.live: leak-site claims naming the org, or mentioning it in another
                     victim's post (a third-party / supply-chain signal)
  abusech_urlhaus    optional, needs a free ABUSECH_AUTH_KEY

Never used: paid breach data, leaked credentials, logins to criminal forums.

CLI:  python -m surfaceiq.intel.threat aubank.in --brand aubank --brand "au small finance" [--out file]
"""
import argparse
import hashlib
import json
import os
import re
from datetime import datetime, timezone

import requests

UA = {"User-Agent": "SurfaceIQ-threat-intel/0.1 (+research; contact via project)"}
TIMEOUT = 60
FEEDS = {
    "OpenPhish": "https://raw.githubusercontent.com/openphish/public_feed/refs/heads/main/feed.txt",
    "PhishTank": "https://data.phishtank.com/data/online-valid.csv",
    "Phishing.Database": "https://raw.githubusercontent.com/mitchellkrogza/Phishing.Database/master/phishing-links-ACTIVE.txt",
}
URL_RX = re.compile(r"https?://[^\s,\"']+", re.I)
# Registries restricted to regulated banks (RBI mandate: Indian banks move to .bank.in, registered only via IDRBT).
# A permutation there was registered by a bank, so it is an ownership question, not an impersonation.
# Nameservers of domain-parking / resale marketplaces: a parked look-alike is a risk to watch, not an active campaign.
PARKING_NS = ("sedo.com", "parkingcrew.net", "bodis.com", "above.com", "afternic.com", "dan.com", "parklogic.com",
              "domaincontrol.com.parked", "hugedomains.com", "namebrightdns.com", "uniregistrymarket.link")
RESTRICTED_SUFFIXES = {"bank.in": "RBI-restricted .bank.in registry (IDRBT): only regulated banks can register"}


def _brand_rx(terms):
    """Match brand terms only where they start a word: 'aubank-login' and 'secure.aubank' match, but
    'itaubank' (Itau, a Brazilian bank) does not. Spaces in a term match any separator or none."""
    alts = [r"[\W_]*".join(map(re.escape, t.split())) for t in terms]
    return re.compile(r"(?<![a-z0-9])(?:" + "|".join(alts) + ")", re.I)


def _now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _lead(kind, indicator, title, source, source_url, confidence, severity, evidence, first_seen=None, **extra):
    lid = hashlib.sha1(f"{kind}|{indicator}|{source}".encode()).hexdigest()[:12]
    return {"id": f"TI-{lid}", "type": kind, "indicator": indicator, "title": title, "source": source,
            "source_url": source_url, "first_seen": first_seen, "observed_at": _now(),
            "confidence": round(confidence, 2), "severity": severity, "evidence": evidence,
            "status": "lead", **extra}


def _squash(domain):
    """Domain without its TLD and separators: au.bank.in -> aubank, aubank.in -> aubank. Exact comparison only."""
    labels = domain.lower().strip(".").split(".")
    return re.sub(r"[^a-z0-9]", "", "".join(labels[:-1] if len(labels) > 1 else labels))


def brand_terms(seed, extra=()):
    """Search terms: the seed's registrable label (aubank) plus given brand names, lower-case, >= 5 chars
    so generic short tokens ('au', 'bank') never match half the internet."""
    base = seed.lower().split(".")[0]
    terms = {base, *(t.lower() for t in extra)}
    return sorted(t for t in terms if len(t.replace(" ", "")) >= 5)


# ---------------------------------------------------------------------------------------------- look-alikes
def lookalike_domains(seed, owned_ns=None, threads=20):
    """Registered domains that imitate the seed. DNS only (no web, SMTP or WHOIS traffic)."""
    import dnstwist  # Apache-2.0
    rows = dnstwist.run(domain=seed, registered=True, format="null", threads=threads, nameservers="1.1.1.1,8.8.8.8")
    owned_ns = {n.lower().rstrip(".") for n in (owned_ns or [])}
    leads = []
    for r in rows:
        d = r.get("domain")
        if not d or r.get("fuzzer") == "*original":
            continue
        a, ns = r.get("dns_a") or [], [n.lower().rstrip(".") for n in r.get("dns_ns") or []]
        # "localhost" or a null MX (".") means the domain explicitly cannot receive mail
        mx = [m for m in (r.get("dns_mx") or []) if m.lower().rstrip(".") not in ("", "localhost")]
        parked = next((n for n in ns if any(n.endswith(p) for p in PARKING_NS)), None)
        ev = [f"permutation type: {r.get('fuzzer')}"]
        if a:
            ev.append(f"resolves to {', '.join(a[:3])}")
        if mx:
            ev.append(f"has mail servers ({', '.join(mx[:2])}): can send or receive email as the look-alike")
        if ns:
            ev.append(f"nameservers {', '.join(ns[:2])}")
        restricted = next((why for sfx, why in RESTRICTED_SUFFIXES.items() if d.endswith("." + sfx)), None)
        if restricted:
            leads.append(_lead("lookalike_domain", d, f"{d} is in a bank-only registry: likely the organisation's own (or another bank's) domain",
                               "dnstwist + DNS", None, 0.2, "INFO", ev + [restricted, "check ownership; if it is the organisation's, add it to the scan scope"],
                               verdict="restricted_registry"))
            continue
        if owned_ns and set(ns) & owned_ns:
            # same DNS hosting as the org: most likely a defensive registration by the org itself
            leads.append(_lead("lookalike_domain", d, f"Look-alike {d} shares the organisation's nameservers",
                               "dnstwist + DNS", None, 0.3, "INFO", ev + ["likely a defensive registration"], verdict="probably_owned"))
            continue
        if parked:
            leads.append(_lead("lookalike_domain", d, f"Parked look-alike {d} (held by a domain marketplace)", "dnstwist + DNS", None,
                               0.35, "LOW", ev + [f"nameserver {parked} belongs to a parking / resale service: watch it, and consider buying it defensively"],
                               verdict="parked"))
            continue
        conf = 0.45 + (0.25 if mx else 0) + (0.15 if a else 0)
        sev = "HIGH" if mx and a else "MEDIUM" if (mx or a) else "LOW"
        leads.append(_lead("lookalike_domain", d, f"Registered look-alike domain {d}", "dnstwist + DNS", None,
                           min(conf, 0.85), sev, ev, verdict="suspicious"))
    return leads


# --------------------------------------------------------------------------------------------- phishing feeds
def _fetch_lines(url):
    with requests.get(url, headers=UA, timeout=TIMEOUT, stream=True) as r:
        r.raise_for_status()
        for line in r.iter_lines(decode_unicode=True):
            if line:
                yield line


def phishing_feeds(terms, owned_domains):
    """URLs in public phishing feeds that carry the brand. Owned domains are excluded."""
    owned = {d.lower() for d in owned_domains}
    rx = _brand_rx(terms)
    leads, status = [], {}
    for name, url in FEEDS.items():
        n = 0
        try:
            for line in _fetch_lines(url):
                for u in URL_RX.findall(line) if name == "PhishTank" else [line.strip()]:
                    host = re.sub(r"^https?://", "", u, flags=re.I).split("/")[0].split(":")[0].lower()
                    if not rx.search(u) or host in owned or any(host.endswith("." + d) for d in owned):
                        continue
                    n += 1
                    leads.append(_lead("phishing_url", u, f"Phishing URL using the brand on {host}", name, url, 0.8, "HIGH",
                                       [f"listed in the {name} feed as an active phishing URL", f"matches brand term at a word boundary: {rx.search(u).group(0)!r}"],
                                       host=host))
            status[name] = f"ok, {n} match(es)"
        except Exception as e:  # a feed being down must not stop the others
            status[name] = f"error: {type(e).__name__}"
    return leads, status


# ----------------------------------------------------------------------------------------- ransomware mentions
def ransomware_mentions(terms, org_domains):
    """Leak-site posts that name the org as the victim, or mention it inside another victim's post."""
    leads, status, seen = [], {}, set()
    brand = _brand_rx(terms)
    for t in terms:
        try:
            r = requests.get(f"https://api.ransomware.live/v2/searchvictims/{requests.utils.quote(t)}", headers=UA, timeout=TIMEOUT)
            if r.status_code == 404:  # the API answers 404 for "no victims match"
                status[f"ransomware.live:{t}"] = "ok, 0 result(s)"
                continue
            r.raise_for_status()
            rows = r.json() or []
            status[f"ransomware.live:{t}"] = f"ok, {len(rows)} result(s)"
        except Exception as e:
            status[f"ransomware.live:{t}"] = f"error: {type(e).__name__}"
            continue
        for v in rows:
            key = (v.get("victim"), v.get("group"), v.get("attackdate"))
            if key in seen:
                continue
            seen.add(key)
            victim_dom = (v.get("domain") or "").lower()
            desc = (v.get("description") or "")
            # the victim is the org if its domain is ours, or its name/domain carries the brand at a word boundary
            # (au.bank.in is AU Small Finance Bank on the RBI .bank.in registry, not our seed aubank.in)
            is_victim = (any(victim_dom == d or victim_dom.endswith("." + d) for d in org_domains)
                         or bool(brand.search(v.get("victim") or "")) or bool(brand.search(victim_dom))
                         or (victim_dom and _squash(victim_dom) in {_squash(d) for d in org_domains}))
            snippet = next((desc[max(0, m.start() - 90): m.end() + 90] for m in re.finditer(re.escape(t), desc, re.I)), desc[:180])
            title = (f"Ransomware group '{v.get('group')}' claims the organisation as a victim" if is_victim else
                     f"Ransomware claim against '{v.get('victim')}' mentions the organisation")
            ev = [f"group: {v.get('group')}", f"claimed victim: {v.get('victim')} ({v.get('country') or '?'}, {v.get('activity') or '?'})",
                  f"post excerpt: \"…{snippet.strip()}…\"",
                  ("unverified criminal claim naming the organisation: corroborate with the security team before acting" if is_victim else
                   "unverified criminal claim: corroborate before acting; may indicate a third-party (supplier) breach"),
                  "SurfaceIQ reads the tracker's public metadata only; it never downloads leaked data"]
            leads.append(_lead("ransomware_mention", v.get("victim") or t, title, "ransomware.live", f"https://www.ransomware.live/",
                               0.6 if is_victim else 0.4, "HIGH" if is_victim else "MEDIUM", ev,
                               first_seen=v.get("attackdate") or v.get("discovered"), group=v.get("group"),
                               relation="victim" if is_victim else "mentioned_by_third_party"))
    return leads, status


# ---------------------------------------------------------------------------------------- abuse.ch (optional)
def abusech_urlhaus(terms):
    key = os.getenv("ABUSECH_AUTH_KEY")
    if not key:
        return [], {"URLhaus": "skipped: set ABUSECH_AUTH_KEY (free at auth.abuse.ch)"}
    leads = []
    try:
        r = requests.get("https://urlhaus-api.abuse.ch/v1/urls/recent/", headers={**UA, "Auth-Key": key}, timeout=TIMEOUT)
        r.raise_for_status()
        rx = _brand_rx(terms)
        for u in r.json().get("urls", []):
            if rx.search(u.get("url") or ""):
                leads.append(_lead("malware_url", u["url"], "Malware-distribution URL using the brand", "URLhaus",
                                   u.get("urlhaus_reference"), 0.75, "HIGH", [f"threat: {u.get('threat')}", f"tags: {u.get('tags')}"],
                                   first_seen=u.get("date_added")))
        return leads, {"URLhaus": f"ok, {len(leads)} match(es)"}
    except Exception as e:
        return [], {"URLhaus": f"error: {type(e).__name__}"}


def attach(result, path):
    """Add a saved threat-intelligence run to an analysis result (None when there isn't one)."""
    from pathlib import Path
    p = Path(path)
    result["threat_intel"] = json.loads(p.read_text(encoding="utf-8")) if p.exists() else None
    if result["threat_intel"]:
        result["summary"]["threat_leads"] = len(result["threat_intel"]["leads"])
    return result


# ------------------------------------------------------------------------------------------------------ main
def collect(seed, brands=(), owned_domains=None, owned_ns=None, lookalikes=True):
    terms = brand_terms(seed, brands)
    owned = owned_domains or [seed]
    leads, status = [], {"terms": terms}
    if lookalikes:
        try:
            la = lookalike_domains(seed, owned_ns)
            leads += la
            status["dnstwist"] = f"ok, {len(la)} registered look-alike(s)"
        except Exception as e:
            status["dnstwist"] = f"error: {type(e).__name__}: {e}"
    for fn, args in ((phishing_feeds, (terms, owned)), (ransomware_mentions, (terms, owned)), (abusech_urlhaus, (terms,))):
        l, s = fn(*args)
        leads += l
        status.update(s)
    order = {"HIGH": 0, "MEDIUM": 1, "LOW": 2, "INFO": 3}
    leads.sort(key=lambda x: (order.get(x["severity"], 9), -x["confidence"]))
    return {"seed": seed, "generated_at": _now(), "sources": status, "leads": leads,
            "summary": {"leads": len(leads), "by_type": {t: sum(1 for x in leads if x["type"] == t) for t in sorted({x["type"] for x in leads})},
                        "high": sum(1 for x in leads if x["severity"] == "HIGH")}}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("seed")
    ap.add_argument("--brand", action="append", default=[], help="brand name to match (repeatable)")
    ap.add_argument("--ns", action="append", default=[], help="the org's own nameservers (marks defensive registrations)")
    ap.add_argument("--no-lookalikes", action="store_true")
    ap.add_argument("--out")
    a = ap.parse_args()
    res = collect(a.seed, a.brand, owned_ns=a.ns, lookalikes=not a.no_lookalikes)
    text = json.dumps(res, indent=2, ensure_ascii=False)
    if a.out:
        open(a.out, "w", encoding="utf-8").write(text)
    print(json.dumps({"sources": res["sources"], "summary": res["summary"]}, indent=2))


if __name__ == "__main__":
    main()
