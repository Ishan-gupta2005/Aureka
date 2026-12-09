"""
Asset attribution & shadow-asset detection (Task 1).

Every discovered candidate gets a probability that it belongs to the organisation, from a
logistic model over correlation features (the same signals EASM analysts pivot on manually):

  f_suffix      host is under a seed apex domain
  f_cert_org    TLS certificate subject O matches the organisation
  f_cert_san    certificate SANs overlap names already attributed
  f_tracking    shares an analytics / GTM ID with attributed assets
  f_favicon     same favicon hash as the organisation's sites
  f_asn         hosted in the organisation's own ASN
  f_registrant  WHOIS registrant organisation matches
  f_brand       brand token in the name (alone this is weak - phishers use it too)
  f_cloud_inv   resolves to an endpoint/IP in the organisation's cloud inventory (CloudSecure inside-out)

Weights are hand-initialised (prototype) and designed to be re-fit with analyst feedback
(confirm / reject buttons) using logistic regression.

Labels:  owned (>=0.8) | likely_owned (0.55-0.8) | lookalike (brand match, no infra link) | unrelated
Shadow asset = attributed (owned/likely) but absent from the CMDB.
"""
import math

WEIGHTS = {
    "f_suffix": 2.6, "f_cert_org": 2.2, "f_cert_san": 1.8, "f_tracking": 2.4, "f_favicon": 1.2,
    "f_asn": 1.6, "f_registrant": 2.8, "f_brand": 0.6, "f_cloud_inv": 2.0,
}
BIAS = -2.4


def _sigmoid(x):
    return 1 / (1 + math.exp(-x))


def _features(obs, org, attributed_names, cloud_endpoints):
    host = obs["host"]
    tls = obs.get("tls") or {}
    http = obs.get("http") or {}
    dns = obs.get("dns") or {}
    f, ev = {}, []
    f["f_suffix"] = any(host == d or host.endswith("." + d) for d in org["seed_domains"])
    if f["f_suffix"]:
        ev.append("subdomain of seed domain")
    f["f_cert_org"] = bool(tls.get("subject_o")) and tls["subject_o"] in org["known_cert_orgs"]
    if f["f_cert_org"]:
        ev.append(f"certificate O='{tls['subject_o']}'")
    overlap = set(tls.get("sans") or []) & attributed_names - {host}
    f["f_cert_san"] = bool(overlap)
    if overlap:
        ev.append(f"certificate SAN shared with {sorted(overlap)[0]}")
    tids = set(http.get("tracking_ids") or []) & set(org["known_tracking_ids"])
    f["f_tracking"] = bool(tids)
    if tids:
        ev.append(f"analytics ID {sorted(tids)[0]} matches organisation")
    f["f_favicon"] = http.get("favicon") == org["known_favicon"]
    if f["f_favicon"]:
        ev.append("favicon hash matches organisation")
    asns = {i.get("asn") for i in obs.get("ip_info") or []}
    f["f_asn"] = bool(asns & set(org["known_asns"]))
    if f["f_asn"]:
        ev.append("hosted in organisation ASN")
    reg = (obs.get("whois") or {}).get("registrant_org")
    f["f_registrant"] = reg in org["known_cert_orgs"]
    if f["f_registrant"]:
        ev.append(f"WHOIS registrant '{reg}'")
    f["f_brand"] = any(t in host for t in org["brand_tokens"])
    ips = {i.get("ip") for i in obs.get("ip_info") or []}
    f["f_cloud_inv"] = bool((ips | {dns.get("CNAME")}) & cloud_endpoints)
    if f["f_cloud_inv"]:
        ev.append("matches CloudSecure cloud inventory (inside-out)")
    return f, ev


def _impersonates(obs, org):
    title = ((obs.get("http") or {}).get("title") or "").lower()
    return org["short"].lower() in title or org["name"].lower() in title


def attribute(observations, org, cmdb, cloud_inventory):
    cloud_endpoints = set()
    for r in cloud_inventory:
        for k in ("public_ip", "public_endpoint", "public_dns"):
            if r.get(k):
                cloud_endpoints.add(r[k])
    cmdb_hosts = {c["host"] for c in cmdb}
    # Two passes: second pass lets SAN overlap use names attributed in the first pass
    attributed = set(org["seed_domains"])
    results = {}
    for _ in range(2):
        for obs in observations:
            f, ev = _features(obs, org, attributed, cloud_endpoints)
            z = BIAS + sum(WEIGHTS[k] for k, v in f.items() if v)
            p = round(_sigmoid(z), 2)
            infra_link = any(f[k] for k in ("f_suffix", "f_cert_org", "f_cert_san", "f_tracking", "f_asn",
                                            "f_registrant", "f_cloud_inv"))
            if p >= 0.8:
                label = "owned"
            elif p >= 0.55:
                label = "likely_owned"
            elif f["f_brand"] and not infra_link and (f["f_favicon"] or _impersonates(obs, org)):
                label = "lookalike"   # brand + bank favicon/name, but no infrastructure link -> impersonation
            else:
                label = "unrelated"
            if label in ("owned", "likely_owned"):
                attributed.add(obs["host"])
            results[obs["host"]] = {
                "confidence": p, "label": label, "evidence": ev, "features": f,
                "in_cmdb": obs["host"] in cmdb_hosts,
                "shadow": label in ("owned", "likely_owned") and obs["host"] not in cmdb_hosts,
            }
    return results
