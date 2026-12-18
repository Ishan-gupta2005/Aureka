"""Tests for ai/analyst. They must pass with Ollama off (rule-based fallback)."""
import copy
import json
from pathlib import Path

import pytest

import ai.analyst as analyst
from ai import _llm
from ai.analyst import ALLOWED_VERDICTS, rules

FIXTURE = Path(__file__).resolve().parents[1] / "fixtures" / "analyst_tasks.json"
REQUIRED = {"id", "task", "verdict", "confidence", "reasons", "evidence_used",
            "uncertain", "summary", "model", "fallback"}


@pytest.fixture(autouse=True)
def ollama_off(monkeypatch):
    """Make sure no test ever reaches a real Ollama server."""
    def no_network(*a, **k):
        raise AssertionError("tests must not call Ollama")
    monkeypatch.setattr(_llm, "available", lambda *a, **k: False)
    monkeypatch.setattr(_llm, "chat_json", no_network)


@pytest.fixture
def tasks():
    return json.loads(FIXTURE.read_text(encoding="utf-8"))


def baseline_verdict(task):
    b = task.get("baseline") or {}
    return b.get("label") or b.get("verdict")


def test_same_ids_order_and_length(tasks):
    out = analyst.run(tasks)
    assert [r["id"] for r in out] == [t["id"] for t in tasks]


def test_output_shape_matches_contract(tasks):
    for task, r in zip(tasks, analyst.run(tasks)):
        assert set(r) == REQUIRED, r["id"]
        assert r["task"] == task["task"]
        assert r["verdict"] in ALLOWED_VERDICTS[task["task"]]
        assert isinstance(r["confidence"], float) and 0.0 <= r["confidence"] <= 1.0
        assert r["reasons"] and all(isinstance(x, str) and x for x in r["reasons"])
        assert isinstance(r["uncertain"], list)
        assert isinstance(r["summary"], str) and r["summary"]
        assert r["fallback"] is True


def test_evidence_indexes_are_valid(tasks):
    for task, r in zip(tasks, analyst.run(tasks)):
        n = len(task["evidence"])
        assert r["evidence_used"], r["id"]
        assert all(isinstance(i, int) and 0 <= i < n for i in r["evidence_used"]), r["id"]


def test_fallback_reproduces_baseline(tasks):
    for task, r in zip(tasks, analyst.run(tasks)):
        expected = baseline_verdict(task)
        if expected is not None:
            assert r["verdict"] == expected, r["id"]


def test_answer_key_is_never_read(tasks):
    with_key = analyst.run(tasks)
    stripped = [{k: v for k, v in t.items() if k not in ("baseline", "expected")} for t in tasks]
    assert analyst.run(stripped) == with_key
    # Poisoned answer key must not change anything either.
    poisoned = copy.deepcopy(tasks)
    for t in poisoned:
        t["baseline"] = {"label": "unrelated", "verdict": "applies", "confidence": 0.0}
        t["expected"] = "owned"
    assert analyst.run(poisoned) == with_key


def test_provenance_is_explained_with_narrative(tasks):
    out = {r["id"]: r for r in analyst.run(tasks)}
    dev = out["prov:dev-loans.nimbussfb.example"]
    assert dev["verdict"] == "explained"
    assert "ct_log" in dev["summary"] and "13.200.11.77" in dev["summary"]
    assert "Development" in dev["summary"]
    kyc = out["prov:nimbussfb-kyc-update.example"]
    assert "imitates" in kyc["summary"]
    assert any("likely not the org" in u for u in kyc["uncertain"])


def test_split_cname_is_rejoined_without_moving_indexes(tasks):
    mail = next(t for t in tasks if t["id"] == "attr:mail.nimbussfb.example")
    assert rules.clean_evidence(mail["evidence"][2]) == "DNS CNAME = outlook.office365.com"
    r = next(r for r in analyst.run(tasks) if r["id"] == mail["id"])
    assert 2 in r["evidence_used"]
    assert any("outlook.office365.com" in x for x in r["reasons"])
    # Normal multi-value records are left alone.
    ns = "DNS NS = ns-512.awsdns-00.net, ns-1024.awsdns-00.org"
    assert rules.clean_evidence(ns) == ns


def test_generic_brand_word_is_not_impersonation(tasks):
    travel = next(r for r in analyst.run(tasks) if r["id"] == "attr:nimbus-travel.example")
    assert travel["verdict"] == "unrelated"


def test_bad_input_never_crashes():
    weird = [
        {"task": "attribution", "id": "a", "org": {}, "asset": {}, "evidence": []},
        {"task": "cve_applicability", "id": "b", "evidence": ["model note: ???"]},
        {"task": "provenance", "id": "c"},
        {"task": "mystery", "id": "d", "evidence": []},
    ]
    out = analyst.run(weird)
    assert [r["id"] for r in out] == ["a", "b", "c", "d"]
    for r in out:
        assert 0.0 <= r["confidence"] <= 1.0 and r["fallback"] is True


def test_accepts_wrapped_payload(tasks):
    assert analyst.run({"tasks": tasks}) == analyst.run(tasks)


# ------------------------------------------------------- LLM path (mocked)

GHOSTCAT = "cve:uat-netbanking.nimbussfb.example:CVE-2020-1938"


def fake_ollama(monkeypatch, replies):
    """Ollama 'up', returning the given raw replies in order. Records every prompt."""
    calls = []

    def chat_json(messages, schema, **kw):
        calls.append(messages)
        r = replies[len(calls) - 1]
        if isinstance(r, Exception):
            raise r
        return r if isinstance(r, str) else json.dumps(r)

    monkeypatch.setattr(_llm, "available", lambda *a, **k: True)
    monkeypatch.setattr(_llm, "chat_json", chat_json)
    return calls


def good_reply(verdict="applies", used=(0, 6, 8), conf=0.9):
    return {"verdict": verdict, "confidence": conf,
            "reasons": ["Tomcat 9.0.30 is inside the affected range", "AJP port 8009 is open"],
            "evidence_used": list(used), "uncertain": [], "summary": "Ghostcat applies."}


def one(tasks, task_id):
    return [t for t in tasks if t["id"] == task_id]


def test_llm_retry_fixes_malformed_reply(tasks, monkeypatch):
    calls = fake_ollama(monkeypatch, ["{not json", good_reply()])
    [r] = analyst.run(one(tasks, GHOSTCAT))
    assert len(calls) == 2
    assert "invalid" in calls[1][-1]["content"]  # the retry carries the error
    assert r["fallback"] is False and r["verdict"] == "applies"
    assert r["model"] == _llm.model_name() and r["confidence"] == 0.9


def test_llm_invented_index_triggers_retry(tasks, monkeypatch):
    calls = fake_ollama(monkeypatch, [good_reply(used=(0, 42)), good_reply()])
    [r] = analyst.run(one(tasks, GHOSTCAT))
    assert "42" in calls[1][-1]["content"]
    assert r["evidence_used"] == [0, 6, 8] and r["fallback"] is False


def test_llm_invented_ip_is_rejected(tasks, monkeypatch):
    bad = good_reply()
    bad["summary"] = "Ghostcat applies on 10.9.9.9."
    calls = fake_ollama(monkeypatch, [bad, good_reply()])
    [r] = analyst.run(one(tasks, GHOSTCAT))
    assert "10.9.9.9" in calls[1][-1]["content"]
    assert "10.9.9.9" not in r["summary"]


def test_llm_invalid_twice_falls_back_to_rules(tasks, monkeypatch):
    fake_ollama(monkeypatch, [{"verdict": "maybe"}, "[]"])
    [r] = analyst.run(one(tasks, GHOSTCAT))
    assert r["fallback"] is True and r["model"] == "rules"
    assert r["verdict"] == "applies"
    assert any("invalid twice" in u for u in r["uncertain"])


def test_disagreement_lowers_confidence_and_cites_evidence(tasks, monkeypatch):
    fake_ollama(monkeypatch, [good_reply(verdict="possible", conf=0.95)])
    [r] = analyst.run(one(tasks, GHOSTCAT))
    assert r["verdict"] == "possible"  # LLM verdict kept ...
    assert r["confidence"] <= analyst.DISAGREEMENT_CAP  # ... but doubted
    assert any("disagrees" in u and "'applies'" in u for u in r["uncertain"])
    n = len(one(tasks, GHOSTCAT)[0]["evidence"])
    assert all(0 <= i < n for i in r["evidence_used"])


def test_ollama_dying_mid_run_falls_back(tasks, monkeypatch):
    calls = fake_ollama(monkeypatch, [_llm.LLMError("connection refused")] * 20)
    out = analyst.run(tasks)
    assert len(calls) == 1  # gave up after the first failure
    assert all(r["fallback"] is True for r in out)
    assert [r["verdict"] for r in out] == [r["verdict"] for r in analyst.run(tasks, use_llm=False)]


def test_prompt_has_no_answer_key_and_numbers_evidence(tasks, monkeypatch):
    calls = fake_ollama(monkeypatch, [good_reply()] * 2)
    analyst.run(one(tasks, GHOSTCAT))
    prompt = json.dumps(calls[0])
    assert "baseline" not in prompt and "0.92" not in prompt and "suppressed" not in prompt
    assert "[0] technology apache:tomcat" in calls[0][-1]["content"]


def test_prompt_shows_rejoined_cname(tasks, monkeypatch):
    calls = fake_ollama(monkeypatch, [{"verdict": "likely_owned", "confidence": 0.6, "reasons": ["seed"],
                                       "evidence_used": [0], "uncertain": [], "summary": "s"}])
    analyst.run(one(tasks, "attr:mail.nimbussfb.example"))
    assert "[2] DNS CNAME = outlook.office365.com" in calls[0][-1]["content"]


def test_provenance_flags_impersonation_claim_on_owned_asset(tasks, monkeypatch):
    fake_ollama(monkeypatch, [{"verdict": "explained", "confidence": 1.0,
                               "reasons": ["Uses the org's favicon, likely an impersonation"],
                               "evidence_used": [4, 9], "uncertain": [],
                               "summary": "dev-loans is likely an impersonation hosted at 13.200.11.77."}])
    [r] = analyst.run(one(tasks, "prov:dev-loans.nimbussfb.example"))
    assert r["confidence"] <= analyst.DISAGREEMENT_CAP
    assert any("not supported" in u for u in r["uncertain"])


def test_provenance_flags_missing_impersonation_on_lookalike(tasks, monkeypatch):
    fake_ollama(monkeypatch, [{"verdict": "explained", "confidence": 0.9,
                               "reasons": ["Found via brand watch"], "evidence_used": [1, 4],
                               "uncertain": [], "summary": "Found via ct_log_brand_watch, hosted at 198.51.100.66."}])
    [r] = analyst.run(one(tasks, "prov:nimbussfb-kyc-update.example"))
    assert r["confidence"] <= analyst.DISAGREEMENT_CAP
    assert any("impersonation" in u for u in r["uncertain"])
