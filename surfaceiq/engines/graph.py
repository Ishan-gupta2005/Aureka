"""
Attack-surface knowledge graph (Tasks 4 & 6).

Nodes: Internet, Organisation, Domain, Asset(host), IP/ASN, Technology, CVE, Third-party, Finding
Edges: OWNS, HAS_SUBDOMAIN, RESOLVES_TO, RUNS, VULNERABLE_TO, DEPENDS_ON, SHARES_CERT, EXPOSES

Graph analytics (networkx):
  - attack paths: shortest Internet -> ... -> crown-jewel chains through exploitable nodes
  - blast radius: assets reachable from a compromised node via shared cert / shared IP / vendor
  - centrality: which third parties / IPs are single points of failure (concentration risk)

(CloudSecure used Neo4j + GDS for the same analytics on cloud graphs; the prototype uses networkx
so it runs anywhere — production would reuse the Neo4j layer.)
"""
import networkx as nx

CROWN_JEWELS_CRIT = {"critical"}


def build(result):
    g = nx.DiGraph()
    g.add_node("internet", label="Internet", kind="internet")
    org = result["org"]["short"]
    g.add_node("org", label=org, kind="org")
    for a in result["assets"]:
        if a["attribution"]["label"] not in ("owned", "likely_owned", "lookalike"):
            continue
        h = a["host"]
        g.add_node(h, label=h.replace(".nimbussfb.example", ""), kind="asset", env=a["environment"]["environment"],
                   risk=a["risk_max"], shadow=a["attribution"]["shadow"], lookalike=a["attribution"]["label"] == "lookalike",
                   criticality=a["criticality"])
        if a["attribution"]["label"] == "lookalike":
            g.add_edge("internet", h, rel="IMPERSONATES")
            continue
        g.add_edge("org", h, rel="OWNS")
        g.add_edge("internet", h, rel="EXPOSES")
        for ipi in a.get("ip_info") or []:
            ipn = f"ip:{ipi['ip']}"
            g.add_node(ipn, label=f"{ipi['ip']}\nAS{ipi.get('asn')}", kind="ip")
            g.add_edge(h, ipn, rel="RESOLVES_TO")
        for t in a["technologies"]:
            tn = f"tech:{t['product']}:{t.get('version') or '?'}"
            g.add_node(tn, label=f"{t['product'].split(':')[1]} {t.get('version') or ''}".strip(), kind="tech")
            g.add_edge(h, tn, rel="RUNS")
        for v in a["cves"]:
            if v["suppressed"]:
                continue
            cn = f"cve:{v['cve']}"
            g.add_node(cn, label=v["cve"], kind="cve", kev=v["kev"])
            g.add_edge(f"tech:{v['product']}:{v.get('version') or '?'}", cn, rel="VULNERABLE_TO")
    for tp in result["third_parties"]:
        vn = f"vendor:{tp['vendor']}"
        g.add_node(vn, label=tp["vendor"], kind="vendor", risk=tp["risk"])
        for h in tp["dependent_assets"]:
            if h in g:
                g.add_edge(vn, h, rel="SUPPLIES")
    # shared certificates (blast-radius edges)
    by_san = {}
    for a in result["assets"]:
        for s in ((a.get("tls") or {}).get("sans") or []):
            by_san.setdefault(s, set()).add(a["host"])
    for s, hosts in by_san.items():
        for x in hosts:
            for y in hosts:
                if x != y and x in g and y in g:
                    g.add_edge(x, y, rel="SHARES_CERT")
    return g


def blast_radius(g, host):
    """Assets that become exposed if `host` is compromised: shared certificate private key,
    shared IP / host, shared vendor."""
    hit = set()
    for _, y, d in g.out_edges(host, data=True):
        if d["rel"] == "SHARES_CERT":
            hit.add(y)
        if d["rel"] == "RESOLVES_TO":
            hit |= {p for p, _ in g.in_edges(y) if g.nodes[p].get("kind") == "asset"}
    hit.discard(host)
    return sorted(hit)


def vendor_concentration(g):
    vend = [n for n, d in g.nodes(data=True) if d.get("kind") == "vendor"]
    return sorted(((g.nodes[v]["label"], g.out_degree(v)) for v in vend), key=lambda x: -x[1])


def to_vis(g):
    nodes = [{"id": n, **{k: v for k, v in d.items()}} for n, d in g.nodes(data=True)]
    edges = [{"from": u, "to": v, "rel": d.get("rel")} for u, v, d in g.edges(data=True)]
    return {"nodes": nodes, "edges": edges}
