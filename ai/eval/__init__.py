"""
Evaluation harness (CONTRACTS §3; roadmap §4 evaluation gates, §5 success measures, H: comparison with rule baselines).

    python -m ai.eval <ground_truth.json> <result.json> [--md]

Ground truth: {"assets": [{"host", "owned", "environment"}], "notes": {...}} (answer key of an estate we control).
Measures
  discovery      recall / precision of owned assets, missed + extra hosts, duplicate rate
  attribution    accuracy on discovered ground-truth hosts; share of attributed assets with evidence
  environment    accuracy (+ per class) of the classifier vs a hostname-keyword rule baseline
  cve            what a version-matching scanner would report vs what the applicability model keeps
  findings       share with reproducible evidence, validation-state mix
"""
import json
import re
from collections import Counter

ENV_RULE = [("uat", "UAT"), ("preprod", "UAT"), ("stg", "UAT"), ("staging", "UAT"), ("qa", "QA"), ("dev", "Development"),
            ("test", "Testing"), ("sandbox", "Sandbox"), ("sbx", "Sandbox")]


def rule_env(host):
    """Baseline: environment from keywords anywhere in the hostname (what a regex-based tool does)."""
    h = host.lower()
    for kw, env in ENV_RULE:
        if re.search(rf"(?<![a-z]){kw}", h):
            return env
    return "Production"


def _pct(n, d):
    return round(n / d, 3) if d else None


def evaluate(truth, result):
    gt = {a["host"].lower(): a for a in truth["assets"]}
    gt_owned = {h for h, a in gt.items() if a.get("owned")}
    assets = result["assets"]
    hosts = [a["host"].lower() for a in assets]
    by_host = {a["host"].lower(): a for a in assets}
    found_owned = {h for h, a in by_host.items() if a["attribution"]["label"] in ("owned", "likely_owned")}
    seeds = {s.lower() for s in (truth.get("org") or {}).get("seed_domains", [])}
    tp = found_owned & gt_owned
    extra = sorted(found_owned - gt_owned - seeds)
    out = {"discovery": {"recall": _pct(len(tp), len(gt_owned)), "precision": _pct(len(tp), len(tp) + len(extra)),
                         "found": len(tp), "expected": len(gt_owned), "missed": sorted(gt_owned - found_owned), "extra": extra,
                         "duplicate_rate": _pct(len(hosts) - len(set(hosts)), len(hosts))}}
    # attribution on ground-truth hosts we discovered at all
    seen = [h for h in gt if h in by_host]
    correct = sum(1 for h in seen if (by_host[h]["attribution"]["label"] in ("owned", "likely_owned")) == bool(gt[h].get("owned")))
    owned_assets = [by_host[h] for h in found_owned]
    out["attribution"] = {"accuracy": _pct(correct, len(seen)), "evaluated": len(seen),
                          "with_evidence": _pct(sum(1 for a in owned_assets if a["attribution"].get("evidence")), len(owned_assets)),
                          "confusion": dict(Counter(f"{'owned' if gt[h].get('owned') else 'not_owned'}->{by_host[h]['attribution']['label']}" for h in seen))}
    # environment: model vs rule baseline, only where a page was observed (otherwise there's nothing to classify)
    env_rows = [(h, gt[h]["environment"], by_host[h]["environment"]["environment"]) for h in seen
                if gt[h].get("environment") and by_host[h].get("title") is not None]
    per = {}
    for cls in sorted({t for _, t, _ in env_rows} | {p for _, _, p in env_rows}):
        tp_c = sum(1 for _, t, p in env_rows if t == cls and p == cls)
        per[cls] = {"precision": _pct(tp_c, sum(1 for _, _, p in env_rows if p == cls)),
                    "recall": _pct(tp_c, sum(1 for _, t, _ in env_rows if t == cls))}
    out["environment"] = {"evaluated": len(env_rows),
                          "model_accuracy": _pct(sum(1 for _, t, p in env_rows if t == p), len(env_rows)),
                          "rule_baseline_accuracy": _pct(sum(1 for h, t, _ in env_rows if rule_env(h) == t), len(env_rows)),
                          "per_class": per,
                          "errors": [{"host": h, "truth": t, "model": p, "rule": rule_env(h)} for h, t, p in env_rows if t != p or rule_env(h) != t]}
    cves = [v for a in owned_assets for v in a["cves"]]
    out["cve"] = {"version_match_baseline_reports": len(cves), "model_keeps": sum(1 for v in cves if not v["suppressed"]),
                  "model_suppresses": sum(1 for v in cves if v["suppressed"]),
                  "reduction": _pct(sum(1 for v in cves if v["suppressed"]), len(cves)),
                  "suppressed": [{"host": a["host"], "cve": v["cve"], "why": (v.get("reasoning") or [""])[-1]}
                                 for a in owned_assets for v in a["cves"] if v["suppressed"]]}
    f = result.get("findings", [])
    out["findings"] = {"total": len(f), "with_evidence": _pct(sum(1 for x in f if x.get("evidence")), len(f)),
                       "validation_state": dict(Counter(x.get("validation_state", "unknown") for x in f)),
                       "duplicates_merged": (result.get("summary") or {}).get("duplicates_removed")}
    out["report_md"] = report_md(out)
    return out


def _fmt(x):
    return "–" if x is None else f"{x:.0%}" if isinstance(x, float) else str(x)


def report_md(m):
    d, a, e, c, f = m["discovery"], m["attribution"], m["environment"], m["cve"], m["findings"]
    rows = [
        ("Discovery recall", f"{_fmt(d['recall'])} ({d['found']}/{d['expected']})", "missed: " + (", ".join(d["missed"]) or "none")),
        ("Discovery precision", _fmt(d["precision"]), "extra: " + (", ".join(d["extra"]) or "none")),
        ("Duplicate rate", _fmt(d["duplicate_rate"]), f"{f['duplicates_merged'] or 0} duplicate reports merged across engines"),
        ("Attribution accuracy", f"{_fmt(a['accuracy'])} (n={a['evaluated']})", f"attributed assets with evidence: {_fmt(a['with_evidence'])}"),
        ("Environment accuracy: model", f"{_fmt(e['model_accuracy'])} (n={e['evaluated']})", f"rule baseline (hostname keywords): {_fmt(e['rule_baseline_accuracy'])}"),
        ("CVE reports: version-match baseline", str(c["version_match_baseline_reports"]), f"model keeps {c['model_keeps']}, suppresses {c['model_suppresses']} ({_fmt(c['reduction'])} fewer to triage)"),
        ("Findings with reproducible evidence", _fmt(f["with_evidence"]), "validation: " + ", ".join(f"{k} {v}" for k, v in f["validation_state"].items())),
    ]
    return "\n".join(["| Measure | Result | Detail |", "|---|---|---|"] + [f"| {r[0]} | {r[1]} | {r[2]} |" for r in rows])


def run(truth, result):
    return evaluate(truth, result)
