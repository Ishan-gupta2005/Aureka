"""
End-to-end pipeline:  observations -> attribution -> environment -> tech -> CVE applicability ->
API inventory -> exposures -> third parties -> risk -> graph & attack paths -> change monitoring.

    python -m surfaceiq.pipeline            # runs on the demo bank, writes data/result.json
"""
import json
from pathlib import Path

from surfaceiq.intel import threat
from surfaceiq.engines import engine_findings as engine_fx
from surfaceiq.engines import apis, attribution, environment, exposures, graph, monitor, risk, techdetect, thirdparty, vulns

ROOT = Path(__file__).resolve().parents[1]
DEMO = ROOT / "data" / "demo"


def analyse(scan, ctx, intel):
    org, cmdb = ctx["org"], ctx["cmdb"]
    obs_list = scan["observations"]
    obs_by = {o["host"]: o for o in obs_list}
    cmdb_by = {c["host"]: c for c in cmdb}
    attr = attribution.attribute(obs_list, org, cmdb, ctx["cloud_inventory"])

    assets, findings = [], []
    env_by, crit_by = {}, {}
    for o in obs_list:
        a = attr[o["host"]]
        env = environment.classify(o)
        techs = techdetect.detect(o)
        cves = vulns.judge(o, techs, intel) if a["label"] != "lookalike" else []
        crit, crit_why = risk.infer_criticality(o["host"], cmdb_by, obs_by)
        env_by[o["host"]], crit_by[o["host"]] = env["environment"], crit
        assets.append({"host": o["host"], "sources": o.get("sources", []), "attribution": a, "environment": env,
                       "technologies": techs, "cves": cves, "eol": vulns.eol(techs), "criticality": crit,
                       "criticality_reason": crit_why, "ip_info": o.get("ip_info"), "ports": o.get("ports"),
                       "tls": o.get("tls"), "dns": o.get("dns"), "title": (o.get("http") or {}).get("title")})

        if a["label"] not in ("owned", "likely_owned", "lookalike"):
            continue
        conf_attr = a["confidence"] if a["label"] != "lookalike" else 0.9
        for v in cves:
            if v["suppressed"]:
                continue
            exp, exp_why = risk.exposure_factor(o, env=env["environment"])
            sev = (v["cvss"] or 5) / 10
            expl = max(v["epss"] or 0, 1.0 if v["kev"] else 0)
            conf = conf_attr * v["applicability"]
            s = risk.score(severity=sev, exploitability=expl, exposure=exp, criticality=risk.CRIT[crit],
                           confidence=conf, kev_applicable=v["kev"] and v["verdict"] == "applies")
            findings.append({
                "id": f"{o['host']}|cve|{v['cve']}", "host": o["host"], "type": "Vulnerability",
                "title": f"{v['cve']} — {v['title']}", "score": s, "priority": risk.band(s),
                "evidence": v["reasoning"], "confidence": round(conf, 2),
                "breakdown": {"severity (CVSS)": v["cvss"], "EPSS": v["epss"], "CISA KEV": v["kev"],
                              "exposure": " / ".join(exp_why), "business criticality": f"{crit} ({crit_why})",
                              "applicability": f"{v['verdict']} ({v['applicability']})"}})
        for e in exposures.find(o, techs, env, a):
            exp, exp_why = risk.exposure_factor(o, kind=e["kind"], env=env["environment"])
            expl = {"subdomain_takeover": 0.9, "brand_impersonation": 0.95, "secret_leak": 0.85,
                    "exposed_admin": 0.6, "nonprod_exposed": 0.5}.get(e["kind"], 0.3)
            c = ("critical" if e["kind"] == "brand_impersonation" else
                 "high" if e["kind"] == "subdomain_takeover" and risk.CRIT[crit] < risk.CRIT["high"] else crit)
            conf = conf_attr * e["confidence"]
            s = risk.score(severity=risk.SEV[e["severity"]], exploitability=expl, exposure=exp,
                           criticality=risk.CRIT[c], confidence=conf)
            findings.append({
                "id": f"{o['host']}|{e['kind']}|{e['title'][:40]}", "host": o["host"],
                "type": {"brand_impersonation": "Brand / phishing", "subdomain_takeover": "Sub-domain takeover",
                         "secret_leak": "Data exposure"}.get(e["kind"], "Misconfiguration"),
                "title": e["title"], "score": s, "priority": risk.band(s), "evidence": [x for x in e["evidence"] if x],
                "confidence": round(conf, 2),
                **({"validation_state": "inferred",
                    "title": e["title"].replace("reachable from the internet", "published in public DNS (no page observed)"),
                    "evidence": [x for x in e["evidence"] if x] + ["no web page was observed on this host: the environment is "
                                                                   "inferred from its name and DNS only"]}
                   if e["kind"] == "nonprod_exposed" and not (o.get("http") or {}).get("status") else {}),
                "breakdown": {"severity": e["severity"], "exploitability (est.)": expl,
                              "exposure": " / ".join(exp_why), "business criticality": f"{c} ({crit_why})"}})
        for eo in vulns.eol([t for t in techs]):
            s = risk.score(severity=0.6, exploitability=0.5, exposure=0.7, criticality=risk.CRIT[crit], confidence=conf_attr)
            findings.append({"id": f"{o['host']}|eol|{eo['product']}", "host": o["host"], "type": "End-of-life",
                             "title": f"End-of-life software: {eo['product'].split(':')[1]} {eo['version']}",
                             "score": s, "priority": risk.band(s), "evidence": [eo["note"]], "confidence": conf_attr,
                             "breakdown": {"business criticality": f"{crit} ({crit_why})"}})

    owned_obs = [o for o in obs_list if attr[o["host"]]["label"] in ("owned", "likely_owned")]
    api_inv = apis.inventory(owned_obs, ctx["api_catalogue"], env_by)
    for api in api_inv:
        if not api["issues"]:
            continue
        sev = 0.9 if any("no authentication" in i.lower() or "secret" in i.lower() for i in api["issues"]) else 0.6
        exp, exp_why = risk.exposure_factor(obs_by[api["host"]], env=api["environment"])
        s = risk.score(severity=sev, exploitability=0.6 if api["sensitive_endpoints"] else 0.35, exposure=exp,
                       criticality=risk.CRIT[crit_by[api["host"]]], confidence=api["confidence"])
        findings.append({"id": f"{api['host']}|api|{api['path']}", "host": api["host"], "type": "API exposure",
                         "title": f"{api['type']} API {api['path']}: {api['issues'][0]}", "score": s,
                         "priority": risk.band(s), "evidence": [api["evidence"]] + api["issues"][1:] +
                         ([f"sensitive endpoints: {', '.join(api['sensitive_endpoints'])}"] if api["sensitive_endpoints"] else []),
                         "confidence": api["confidence"],
                         "breakdown": {"auth": api["auth"], "environment": api["environment"],
                                       "documented": api["documented_in_catalogue"], "exposure": " / ".join(exp_why)}})

    tps = thirdparty.discover(obs_list, attr, crit_by)
    for tp in tps:
        if tp["risk"] < 55:
            continue
        top = max(tp["paths"], key=lambda p: risk.CRIT.get(p["criticality"], 0.5))
        s = round(tp["risk"] * 0.95)
        findings.append({"id": f"vendor|{tp['vendor']}", "host": top["chain"][-1], "type": "Third-party / supply chain",
                         "title": f"{tp['vendor']} ({tp['category']}) — {top['chain'][1].lower()} on {top['chain'][-1]}",
                         "score": s, "priority": risk.band(s), "evidence": [p["evidence"] + " -> " + p["chain"][-1] for p in tp["paths"]][:4],
                         "confidence": 0.9, "breakdown": {"vendor risk": tp["risk"], "dependent assets": len(tp["dependent_assets"]),
                                                          "impact": top["impact"]}})

    merged = engine_fx.merge(findings, scan.get("engine_findings"), obs_by, attr, env_by, crit_by)

    # de-duplicate (same id) keep highest score
    best = {}
    for f in findings:
        if f["id"] not in best or f["score"] > best[f["id"]]["score"]:
            best[f["id"]] = f
    dedup = {"engine_findings_added": merged["added"],
             "duplicates_removed": merged["duplicates_removed"] + len(findings) - len(best)}
    findings = sorted(best.values(), key=lambda f: -f["score"])
    for f in findings:
        f["validation_state"] = engine_fx.validation_state(f)
    for a in assets:
        a["risk_max"] = max([f["score"] for f in findings if f["host"] == a["host"]] or [0])
        a["finding_count"] = sum(1 for f in findings if f["host"] == a["host"])
    return {"assets": assets, "findings": findings, "apis": api_inv, "third_parties": tps, "dedup": dedup}


def attack_paths(result, g):
    paths, seen = [], set()
    assets = {a["host"]: a for a in result["assets"]}
    for f in result["findings"][:40]:
        a = assets.get(f["host"])
        if not a or f["priority"] not in ("P1", "P2") or f["host"] in seen:
            continue
        seen.add(f["host"])
        br = graph.blast_radius(g, f["host"]) if f["host"] in g else []
        crit_reach = [h for h in br if assets.get(h, {}).get("criticality") == "critical"]
        if f["type"] == "Third-party / supply chain":
            chain = [f["title"].split(" (")[0], "trusted code/DNS path", f["host"], "customer credentials / OTP"]
        elif f["type"] == "Brand / phishing":
            chain = ["Attacker", f["host"], "SMS/email lure to customers", "credential + OTP theft"]
        elif f["type"] == "Sub-domain takeover":
            chain = ["Attacker", f"claims {(a['dns'] or {}).get('CNAME')}", f["host"], "phishing / cookie theft on bank domain"]
        else:
            step = f["title"].split(" — ")[0][:72]
            chain = ["Internet", f["host"], step] + (["shared TLS certificate key", crit_reach[0]] if crit_reach else [])
        paths.append({"finding": f["id"], "score": f["score"], "chain": chain, "blast_radius": br,
                      "critical_assets_reachable": crit_reach, "title": f["title"]})
    return paths[:8]


EMPTY_SCAN = {"scan_id": "(no previous scan)", "taken_at": None, "observations": []}


def run(prev_path=DEMO / "scan_previous.json", curr_path=DEMO / "scan_current.json", ctx_path=DEMO / "org.json",
        out_path=ROOT / "data" / "result.json"):
    ctx = json.loads(Path(ctx_path).read_text())
    curr = json.loads(Path(curr_path).read_text())
    prev = json.loads(Path(prev_path).read_text()) if prev_path and Path(prev_path).exists() else EMPTY_SCAN
    r = build(curr, prev, ctx)
    threat.attach(r, Path(curr_path).parent / "threat_intel.json")
    from surfaceiq.intel import supply
    from surfaceiq import history
    supply.attach(r)
    history.attach(r, history.update(history.update({}, prev), curr))
    from surfaceiq import ai_enrich
    ai_enrich.enrich(r, Path(curr_path).parent / "ai_cache.json", use_llm=False)
    Path(out_path).write_text(json.dumps(r, indent=2, default=str))
    return r


def build(curr, prev, ctx):
    """Analyse the current scan against the previous one (or an empty baseline) for one organisation."""
    intel = vulns.load_intel()
    r = analyse(curr, ctx, intel)
    rp = analyse(prev, ctx, intel)
    r["org"] = ctx["org"]
    r["scan"] = {"id": curr["scan_id"], "taken_at": curr["taken_at"], "previous": prev["scan_id"]}
    g = graph.build(r)
    r["graph"] = graph.to_vis(g)
    r["attack_paths"] = attack_paths(r, g)
    r["vendor_concentration"] = graph.vendor_concentration(g)
    ch = monitor.diff(prev["observations"], curr["observations"])
    prev_ids = {f["id"] for f in rp["findings"]}
    ch["new_findings"] = [f for f in r["findings"] if f["id"] not in prev_ids]
    ch["resolved_findings"] = [f for f in rp["findings"] if f["id"] not in {x["id"] for x in r["findings"]}]
    r["changes"] = ch
    owned = [a for a in r["assets"] if a["attribution"]["label"] in ("owned", "likely_owned")]
    cves_all = [v for a in owned for v in a["cves"]]
    r["summary"] = {
        "assets_discovered": len(r["assets"]), "assets_owned": len(owned),
        "shadow_assets": sum(1 for a in owned if a["attribution"]["shadow"]),
        "lookalikes": sum(1 for a in r["assets"] if a["attribution"]["label"] == "lookalike"),
        "non_prod_exposed": sum(1 for a in owned if a["environment"]["non_prod_exposed"]),
        "apis": len(r["apis"]), "shadow_apis": sum(1 for x in r["apis"] if x["documented_in_catalogue"] is False),
        "third_parties": len(r["third_parties"]),
        "engine_findings_added": r["dedup"]["engine_findings_added"], "duplicates_removed": r["dedup"]["duplicates_removed"],
        "findings_observed": sum(1 for f in r["findings"] if f["validation_state"] == "observed"),
        "findings_inferred": sum(1 for f in r["findings"] if f["validation_state"] == "inferred"),
        "cve_candidates": len(cves_all), "cve_suppressed": sum(1 for v in cves_all if v["suppressed"]),
        "cve_kev_applicable": sum(1 for v in cves_all if v["kev"] and v["verdict"] in ("applies", "likely")),
        "findings": len(r["findings"]), "p1": sum(1 for f in r["findings"] if f["priority"] == "P1"),
        "p2": sum(1 for f in r["findings"] if f["priority"] == "P2"),
        "changes": len(ch["changes"]), "new_findings": len(ch["new_findings"]),
        "cmdb_loaded": bool(ctx.get("cmdb")),
    }
    r["source"] = ctx.get("source", "demo")
    return r


if __name__ == "__main__":
    res = run()
    print(json.dumps(res["summary"], indent=2))
    for f in res["findings"][:15]:
        print(f"{f['priority']} {f['score']:>3}  {f['host']:<38} {f['title'][:90]}")
