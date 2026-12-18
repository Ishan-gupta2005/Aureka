"""Tests for ai/lookalike. Rules only: no Ollama needed (or contacted)."""
import copy
import json
from pathlib import Path

import pytest

import ai.lookalike as lookalike
from ai.lookalike import ablation, signals

FIXTURE = Path(__file__).resolve().parents[1] / "fixtures" / "lookalike_candidates.json"
KEYS = {"domain", "label", "score", "reasons", "signals", "fallback"}


@pytest.fixture
def payload():
    return json.loads(FIXTURE.read_text(encoding="utf-8"))


def by_domain(results):
    return {r["domain"]: r for r in results}


def test_all_six_labelled_correctly(payload):
    out = lookalike.run(payload)
    assert [r["label"] for r in out] == [c["expected"] for c in payload["candidates"]]


def test_output_shape_matches_contract(payload):
    out = lookalike.run(payload)
    assert [r["domain"] for r in out] == [c["domain"] for c in payload["candidates"]]
    for r in out:
        assert set(r) == KEYS
        assert r["label"] in lookalike.LABELS
        assert isinstance(r["score"], float) and 0.0 <= r["score"] <= 1.0
        assert r["reasons"] and all(isinstance(x, str) and x for x in r["reasons"])
        assert r["fallback"] is False
        for k in ("edit_distance", "brand_in_title", "urgency_language"):
            assert k in r["signals"]
        json.dumps(r)  # serialisable


def test_score_is_threat_level(payload):
    r = by_domain(lookalike.run(payload))
    imp = [r["nimbussfb-kyc-update.example"]["score"], r["nimbussfb.example.login-secure.example"]["score"]]
    assert min(imp) > r["nirnbussfb.example"]["score"] > r["nimbusfb.example"]["score"]
    assert r["nimbusfb.example"]["score"] >= r["nimbus-travel.example"]["score"]
    assert r["loans.nimbussfb.example"]["score"] == 0.0


def test_embedded_owned_domain_is_not_owned():
    owned = ["nimbussfb.example"]
    assert not signals.is_owned("nimbussfb.example.login-secure.example", owned)
    assert not signals.is_owned("evilnimbussfb.example", owned)
    assert signals.is_owned("nimbussfb.example", owned)
    assert signals.is_owned("a.b.nimbussfb.example", owned)
    assert signals.embeds_owned("nimbussfb.example.login-secure.example", owned) == "nimbussfb.example"
    assert signals.embeds_owned("nimbussfb-example.attacker.example", owned) == "nimbussfb.example"


def test_homoglyphs_and_levenshtein():
    assert signals.levenshtein("kitten", "sitting") == 3
    assert signals.levenshtein("", "abc") == 3
    assert signals.levenshtein("nimbusfb", "nimbussfb") == 1
    assert signals.normalise_homoglyphs("nirnbussfb") == "nimbussfb"
    assert signals.normalise_homoglyphs("nimbu5sfb") == "nimbussfb"


def test_generic_brand_word_is_not_enough(payload):
    r = by_domain(lookalike.run(payload))["nimbus-travel.example"]
    assert r["label"] == "benign"
    assert r["signals"]["brand_in_title"] and not r["signals"]["strong_brand_in_title"]
    assert any("Nimbus Travels Pvt Ltd" in x for x in r["reasons"])


def test_reasons_are_grounded_in_input(payload):
    for c, r in zip(payload["candidates"], lookalike.run(payload)):
        text = " ".join(r["reasons"])
        if r["label"] == "owned":
            continue
        if c.get("page_title") and r["signals"]["brand_in_title"]:
            assert c["page_title"] in text
        if r["signals"]["phishing_feed"]:
            assert c["source"] in text
        if r["signals"]["cert_org_other"]:
            assert c["cert_org"] in text


def test_answer_key_is_never_read(payload):
    clean = copy.deepcopy(payload)
    for c in clean["candidates"]:
        c.pop("expected")
    poisoned = copy.deepcopy(payload)
    for c in poisoned["candidates"]:
        c["expected"] = "owned"
    assert lookalike.run(clean) == lookalike.run(payload) == lookalike.run(poisoned)


def test_domain_case_and_trailing_dot(payload):
    p = copy.deepcopy(payload)
    p["candidates"] = [dict(p["candidates"][5], domain="LOANS.NimbusSFB.example.")]
    [r] = lookalike.run(p)
    assert r["label"] == "owned" and r["domain"] == "loans.nimbussfb.example"


def test_bad_input_never_crashes(payload):
    assert lookalike.run({}) == []
    assert lookalike.run(None) == []
    out = lookalike.run({"org": payload["org"], "candidates": [{}, {"domain": None}, "junk",
                                                                  {"domain": "x", "page_title": 5}]})
    assert len(out) == 3
    for r in out:
        assert r["label"] in lookalike.LABELS and 0.0 <= r["score"] <= 1.0
    # A bare list of candidates (no org block) still works.
    assert len(lookalike.run(payload["candidates"])) == 6


def test_ablation_runs_and_full_model_is_perfect(payload):
    off = ablation.ablate(payload)
    assert off[0]["group"] == "(none)" and off[0]["correct"] == 6
    assert {r["group"] for r in off[1:]} == set(signals.GROUPS)
    only = ablation.ablate(payload, only=True)
    assert all(r["correct"] < 6 for r in only)  # no single signal group is enough on its own
