"""
AI enrichment (roadmap H: AI/ML and explainability).

Runs the team's local AI services over an analysis result and stores their answers next to it:
  ai.analyst    verdict + grounded reasons + what it can't confirm, for
                - every CVE judged on an owned asset (cross-checks the applicability model)
                - attributions that aren't clear-cut (likely_owned / lookalike)
                - assets that are new since the previous scan (provenance narrative)
  ai.lookalike  label + score for every look-alike domain lead from threat intelligence

Local only: the services call Ollama on localhost or fall back to their rule engines. Answers are cached
by task content, so re-analysing a scan never re-runs the model for an unchanged question.

CLI:  python -m surfaceiq.ai_enrich demo            # the synthetic bank (data/result.json + public demo copy)
      python -m surfaceiq.ai_enrich ishan-gupta.dev # a live scan in data/live/<domain>/
      add --rules-only to skip the LLM
"""
import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MAX_TASKS = {"cve_applicability": 16, "attribution": 10, "provenance": 8}


def _key(task):
    return hashlib.sha1(json.dumps(task, sort_keys=True, default=str).encode()).hexdigest()[:16]


def _org(result):
    o = result.get("org") or {}
    return {"name": o.get("name"), "seed_domains": o.get("seed_domains") or [],
            "brand_keywords": [t for t in (o.get("brand_tokens") or []) if t] or [str(o.get("short") or "").lower()]}


def _asset_evidence(a):
    ev = list(a["attribution"].get("evidence") or [])
    ev += [f"discovered via {s}" for s in a.get("sources") or []]
    if a.get("title"):
        ev.append(f"page title = {a['title']!r}")
    tls = a.get("tls") or {}
    for k in ("subject_o", "issuer"):
        if tls.get(k):
            ev.append(f"certificate {k}={tls[k]!r}")
    for rr, vals in (a.get("dns") or {}).items():
        vals = [vals] if isinstance(vals, str) else vals
        ev.append(f"DNS {rr} = {', '.join(map(str, vals))}")
    return ev


def build_tasks(result):
    org, tasks = _org(result), []
    owned = [a for a in result["assets"] if a["attribution"]["label"] in ("owned", "likely_owned")]
    # CVEs: the applicability model's judgements, most severe first
    cves = sorted(((a, v) for a in owned for v in a["cves"]), key=lambda av: -(av[1].get("cvss") or 0))
    for a, v in cves[:MAX_TASKS["cve_applicability"]]:
        tech = next((t for t in a["technologies"] if t["product"] == v["product"]), None)
        ev = ([f"technology {tech['product']} version={tech.get('version')} confidence={tech['confidence']}"] if tech else [])
        ev += [f"technology evidence: {e}" for e in (tech or {}).get("evidence", [])]
        ev += [f"open port {p}" for p in a.get("ports") or []]
        ev += [f"model note: {r}" for r in v.get("reasoning") or []]
        tasks.append({"task": "cve_applicability", "id": f"cve:{a['host']}:{v['cve']}", "org": org, "asset": {"host": a["host"]},
                      "cve": {k: v.get(k) for k in ("cve", "title", "product", "cvss", "epss", "kev")}, "evidence": ev})
    # attribution: only the uncertain ones
    unsure = [a for a in result["assets"] if a["attribution"]["label"] in ("likely_owned", "lookalike")]
    for a in unsure[:MAX_TASKS["attribution"]]:
        tasks.append({"task": "attribution", "id": f"attr:{a['host']}", "org": org, "asset": {"host": a["host"]},
                      "evidence": _asset_evidence(a)})
    # provenance: assets new since the previous scan
    new_hosts = [c["host"] for c in (result.get("changes") or {}).get("changes", []) if c.get("type") == "new_asset"]
    by_host = {a["host"]: a for a in result["assets"]}
    for h in [h for h in new_hosts if h in by_host][:MAX_TASKS["provenance"]]:
        a = by_host[h]
        change = next((c for c in result["changes"]["changes"] if c["host"] == h), None)
        tasks.append({"task": "provenance", "id": f"prov:{h}", "org": org, "asset": {"host": h},
                      "evidence": _asset_evidence(a) + [f"environment={a['environment']['environment']} (confidence {a['environment']['confidence']})"],
                      "change": change})
    return tasks


def lookalike_candidates(result):
    """Look-alike leads that are still open questions, with whatever the scan itself saw of the domain.
    Leads already settled by stronger evidence (shared nameservers, bank-only registry, parked) are left alone."""
    ti = result.get("threat_intel") or {}
    assets = {a["host"]: a for a in result["assets"]}
    out = []
    for lead in ti.get("leads", []):
        if lead["type"] != "lookalike_domain" or lead.get("verdict") not in (None, "suspicious"):
            continue
        ev = " ".join(lead.get("evidence") or [])
        a = assets.get(lead["indicator"]) or {}
        feats = (a.get("attribution") or {}).get("features") or {}
        out.append({"domain": lead["indicator"], "source": "dnstwist", "first_seen": lead.get("first_seen"),
                    "page_title": a.get("title"), "cert_org": (a.get("tls") or {}).get("subject_o"),
                    "favicon_matches_org": bool(feats.get("f_favicon")), "registered": True,
                    "mx": "mail servers" in ev, "_lead": lead["id"]})
    return out


def enrich(result, cache_path, use_llm=True):
    """Run (or reuse cached) AI answers and attach them to `result` in place."""
    from ai import analyst, lookalike, _llm  # local services (team-owned, in ai/)
    cache_path = Path(cache_path)
    cache = json.loads(cache_path.read_text(encoding="utf-8")) if cache_path.exists() else {}
    llm_up = use_llm and _llm.available()
    tasks = build_tasks(result)
    todo = [t for t in tasks if _key(t) not in cache or (llm_up and cache[_key(t)].get("fallback"))]
    if todo:
        for t, out in zip(todo, analyst.run(todo, use_llm=llm_up)):
            cache[_key(t)] = out
    answers = {t["id"]: cache[_key(t)] for t in tasks}
    # attach to findings / assets
    for f in result["findings"]:
        if f["type"] == "Vulnerability":
            cve_id = f["title"].split(" — ")[0].split(" ")[0]
            a = answers.get(f"cve:{f['host']}:{cve_id}")
            if a:
                f["ai"] = {k: a.get(k) for k in ("verdict", "confidence", "summary", "reasons", "uncertain", "model", "fallback")}
    for a in result["assets"]:
        for kind in ("attr", "prov"):
            x = answers.get(f"{kind}:{a['host']}")
            if x:
                a.setdefault("ai", {})["attribution" if kind == "attr" else "provenance"] = {
                    k: x.get(k) for k in ("verdict", "confidence", "summary", "reasons", "uncertain", "model", "fallback")}
    # look-alike classifier on threat-intel leads (clear labels from earlier runs first)
    for lead in (result.get("threat_intel") or {}).get("leads", []):
        lead.pop("ai", None)
    cands = lookalike_candidates(result)
    if cands:
        org = _org(result)
        labels = lookalike.run({"org": org, "owned_domains": org["seed_domains"], "candidates": [{k: v for k, v in c.items() if k != "_lead"} for c in cands]})
        by_lead = {c["_lead"]: lab for c, lab in zip(cands, labels)}
        for lead in result["threat_intel"]["leads"]:
            if lead["id"] in by_lead:
                lab = by_lead[lead["id"]]
                lead["ai"] = {"label": lab.get("label"), "score": lab.get("score"), "reasons": lab.get("reasons"),
                              "fallback": lab.get("fallback")}
    used = [a for a in answers.values()]
    result["ai_analyst"] = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "model": next((a.get("model") for a in used if not a.get("fallback") and a.get("model")), None),
        "llm_available": llm_up, "tasks": len(tasks),
        "by_llm": sum(1 for a in used if not a.get("fallback")), "by_rules": sum(1 for a in used if a.get("fallback")),
        "disagreements": sum(1 for a in used if a.get("uncertain") and any("rule" in u.lower() for u in a.get("uncertain") or [])),
    }
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    cache_path.write_text(json.dumps(cache, indent=1, default=str), encoding="utf-8")
    return result


def main():
    import os
    # batch runs on a CPU-only laptop: a long prompt can take minutes; a timeout would switch the whole batch
    # to rules (the analyst treats it as "Ollama went away"). Interactive callers keep the service default.
    os.environ.setdefault("SIQ_LLM_TIMEOUT", "600")
    ap = argparse.ArgumentParser(description="Attach local AI analyst answers to an analysis result")
    ap.add_argument("target", help="'demo' or a live domain")
    ap.add_argument("--rules-only", action="store_true")
    a = ap.parse_args()
    if a.target == "demo":
        paths, cache = [ROOT / "data" / "result.json", ROOT / "frontend" / "public" / "demo-result.json"], ROOT / "data" / "demo" / "ai_cache.json"
    else:
        paths, cache = [ROOT / "data" / "live" / a.target / "result.json"], ROOT / "data" / "live" / a.target / "ai_cache.json"
    r = json.loads(paths[0].read_text(encoding="utf-8"))
    enrich(r, cache, use_llm=not a.rules_only)
    for p in paths:
        p.write_text(json.dumps(r, indent=2, default=str), encoding="utf-8")
    print(json.dumps(r["ai_analyst"], indent=2))


if __name__ == "__main__":
    main()
