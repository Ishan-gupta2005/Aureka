"""
Build sample inputs for the decoupled AI services in ai/ from data/result.json
(the synthetic Nimbus SFB bank). The AI services are developed against these files without
running the engine or the API. Re-run after the pipeline changes:

    python tools/make_ai_fixtures.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "ai" / "fixtures"
R = json.loads((ROOT / "data" / "result.json").read_text(encoding="utf-8"))
BY_HOST = {a["host"]: a for a in R["assets"]}
ORG = {"name": "Nimbus Small Finance Bank", "seed_domains": ["nimbussfb.example"],
       "brand_keywords": ["nimbus", "nimbussfb", "nimbus sfb"]}


def dump(name, obj):
    (OUT / name).write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("wrote", OUT / name)


def asset_evidence(a):
    """Everything the analyst may cite about one asset, as plain strings."""
    ev = list(a["attribution"]["evidence"])
    ev += [f"discovered via {s}" for s in a["sources"]]
    if a.get("title"):
        ev.append(f"page title = {a['title']!r}")
    tls = a.get("tls") or {}
    if tls.get("subject_o"):
        ev.append(f"certificate O={tls['subject_o']!r}")
    if tls.get("issuer"):
        ev.append(f"certificate issuer={tls['issuer']!r}")
    for rr, vals in (a.get("dns") or {}).items():
        vals = [vals] if isinstance(vals, str) else vals  # CNAME is stored as a single string
        ev.append(f"DNS {rr} = {', '.join(map(str, vals))}")
    return ev


def attribution_task(host):
    a = BY_HOST[host]
    return {"task": "attribution", "id": f"attr:{host}", "org": ORG, "asset": {"host": host},
            "evidence": asset_evidence(a),
            "baseline": {"label": a["attribution"]["label"], "confidence": a["attribution"]["confidence"]}}


def cve_task(host, cve_id):
    a = BY_HOST[host]
    v = next(c for c in a["cves"] if c["cve"] == cve_id)
    tech = next((t for t in a["technologies"] if t["product"] == v["product"]), None)
    ev = [f"technology {tech['product']} version={tech['version']} confidence={tech['confidence']}"] if tech else []
    ev += [f"technology evidence: {e}" for e in (tech or {}).get("evidence", [])]
    ev += [f"open port {p}" for p in (a.get("ports") or [])]
    ev += [f"model note: {r}" for r in v["reasoning"]]
    return {"task": "cve_applicability", "id": f"cve:{host}:{cve_id}", "org": ORG, "asset": {"host": host},
            "cve": {k: v[k] for k in ("cve", "title", "product", "cvss", "epss", "kev")},
            "evidence": ev,
            "baseline": {"verdict": v["verdict"], "applicability": v["applicability"], "suppressed": v["suppressed"]}}


def provenance_task(host):
    a = BY_HOST[host]
    return {"task": "provenance", "id": f"prov:{host}", "org": ORG, "asset": {"host": host},
            "evidence": asset_evidence(a) + [f"environment={a['environment']['environment']} "
                                             f"(confidence {a['environment']['confidence']})"],
            "change": next((c for c in R["changes"]["changes"] if c["host"] == host), None)}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    dump("analyst_tasks.json", [
        attribution_task("nimbussfb.example"),
        attribution_task("mail.nimbussfb.example"),
        attribution_task("nimbussfb-kyc-update.example"),
        attribution_task("nimbus-travel.example"),
        cve_task("netbanking.nimbussfb.example", "CVE-2021-44228"),
        cve_task("netbanking.nimbussfb.example", "CVE-2022-1388"),
        cve_task("uat-netbanking.nimbussfb.example", "CVE-2020-1938"),
        cve_task("vpn.nimbussfb.example", "CVE-2018-13379"),
        cve_task("grafana.nimbussfb.example", "CVE-2021-43798"),
        provenance_task("dev-loans.nimbussfb.example"),
        provenance_task("nimbussfb-kyc-update.example"),
    ])

    # Look-alike / impersonation candidates. Labels in "expected" are the answer key.
    dump("lookalike_candidates.json", {
        "org": ORG,
        "owned_domains": ["nimbussfb.example"],
        "candidates": [
            {"domain": "nimbussfb-kyc-update.example", "source": "ct_log", "first_seen": "2026-12-08",
             "page_title": "Nimbus SFB - Update your KYC to avoid account block", "cert_org": None,
             "favicon_matches_org": True, "expected": "impersonation"},
            {"domain": "nimbus-travel.example", "source": "ct_log", "first_seen": "2026-11-02",
             "page_title": "Nimbus Travels - Holiday Packages", "cert_org": "Nimbus Travels Pvt Ltd",
             "favicon_matches_org": False, "expected": "benign"},
            {"domain": "nimbussfb.example.login-secure.example", "source": "openphish", "first_seen": "2026-12-07",
             "page_title": "Sign in to Nimbus Net Banking", "cert_org": None,
             "favicon_matches_org": True, "expected": "impersonation"},
            {"domain": "nirnbussfb.example", "source": "dnstwist", "first_seen": None,
             "page_title": None, "cert_org": None, "registered": True, "mx": True,
             "favicon_matches_org": False, "expected": "suspicious"},
            {"domain": "nimbusfb.example", "source": "dnstwist", "first_seen": None,
             "page_title": None, "cert_org": None, "registered": False,
             "favicon_matches_org": False, "expected": "benign"},
            {"domain": "loans.nimbussfb.example", "source": "ct_log", "first_seen": "2025-04-10",
             "page_title": "Nimbus SFB Loans", "cert_org": "Nimbus Small Finance Bank Ltd",
             "favicon_matches_org": True, "expected": "owned"},
        ],
    })

    # Ground truth for the evaluation harness: what really exists (the answer key).
    truth = [{"host": a["host"], "owned": a["attribution"]["label"] in ("owned", "likely_owned"),
              "environment": a["environment"]["environment"]} for a in R["assets"]]
    # Two assets the scan never found, so recall is below 100% on purpose.
    truth += [{"host": "hr-portal.nimbussfb.example", "owned": True, "environment": "Production"},
              {"host": "treasury-portal.nimbussfb.example", "owned": True, "environment": "Production"}]
    dump("ground_truth.json", {"org": ORG, "assets": truth})

    dump("logo_candidates.json", {
        "org": ORG,
        "reference_logos": ["ai/fixtures/logos/org_logo.png", "ai/fixtures/logos/org_favicon.ico"],
        "candidates": [
            {"id": "nimbus.freshdesk.example", "screenshot": "ai/fixtures/logos/cand_saas_tenant.png", "expected": True},
            {"id": "nimbussfb-kyc-update.example", "screenshot": "ai/fixtures/logos/cand_phish.png", "expected": True},
            {"id": "nimbus-travel.example", "screenshot": "ai/fixtures/logos/cand_unrelated.png", "expected": False},
        ],
        "note": "Image files are not in git yet: drop sample PNGs here (see ai/README.md).",
    })


if __name__ == "__main__":
    main()
