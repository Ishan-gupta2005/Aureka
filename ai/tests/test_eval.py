import json
from pathlib import Path

from ai.eval import evaluate, rule_env

ROOT = Path(__file__).resolve().parents[2]


def load(p):
    return json.loads((ROOT / p).read_text(encoding="utf-8"))


def test_sample_recall_below_one_on_purpose():
    m = evaluate(load("ai/fixtures/ground_truth.json"), load("data/result.json"))
    assert m["discovery"]["missed"] == ["hr-portal.nimbussfb.example", "treasury-portal.nimbussfb.example"]
    assert 0 < m["discovery"]["recall"] < 1 and m["discovery"]["precision"] == 1.0
    assert m["cve"]["version_match_baseline_reports"] == m["cve"]["model_keeps"] + m["cve"]["model_suppresses"]
    assert m["report_md"].startswith("| Measure | Result | Detail |")


def test_rule_baseline():
    assert rule_env("uat-netbanking.x.dev") == "UAT" and rule_env("dev-loans.x") == "Development"
    assert rule_env("netbanking.x") == "Production"
    # the naive baseline we compare against: fooled by look-alike words and by a .dev TLD
    assert rule_env("devices.x.in") == "Development" and rule_env("hr-portal.example.dev") == "Development"
