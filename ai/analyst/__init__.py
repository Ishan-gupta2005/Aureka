"""SurfaceIQ LLM analyst (CONTRACTS.md section 1).

``run(tasks)`` answers each task with a verdict, confidence, grounded reasons and
evidence indexes. The answer-key fields (``baseline``, ``expected``) are stripped
before anything else looks at a task.

Flow per task:
  1. rule answer (always computed; it is the fallback and the cross-check)
  2. if Ollama is up: ask the local LLM, validate, retry once if invalid
  3. if the LLM and the rules disagree, keep the LLM verdict but lower its
     confidence and say so in ``uncertain``, citing the evidence the rules used
  4. if Ollama is down or the reply is still invalid: rule answer, fallback=true
"""
from __future__ import annotations

from .. import _llm
from . import llm, rules

ANSWER_KEY_FIELDS = ("baseline", "expected")
ALLOWED_VERDICTS = {t: list(v) for t, v in llm.VERDICTS.items()}
DISAGREEMENT_CAP = 0.5
_LOOKALIKE_WORDS = ("impersonat", "look-alike", "lookalike", "phish", "imitat", "not the org", "fake")


def strip_answer_key(task: dict) -> dict:
    return {k: v for k, v in task.items() if k not in ANSWER_KEY_FIELDS}


def _fallback(task: dict, rule: dict, note: str | None = None) -> dict:
    out = dict(rule, model="rules", fallback=True)
    if note:
        out["uncertain"] = out["uncertain"] + [note]
    return out


def _merge(task: dict, rule: dict, reply: dict, model: str) -> dict:
    out = {"id": task.get("id"), "task": task.get("task"), **reply, "model": model, "fallback": False}
    if task.get("task") == "provenance":
        attr = rules.attribution(task)
        text = (out["summary"] + " " + " ".join(out["reasons"])).lower()
        if attr["verdict"] == "lookalike" and not any(w in text for w in _LOOKALIKE_WORDS):
            out["confidence"] = min(out["confidence"], DISAGREEMENT_CAP)
            out["uncertain"] = out["uncertain"] + [
                f"Rule check: this host looks like an impersonation, not an org asset "
                f"(evidence {attr['evidence_used']}); the narrative may overstate ownership"]
            out["evidence_used"] = sorted(set(out["evidence_used"]) | set(attr["evidence_used"]))
        elif attr["verdict"] in ("owned", "likely_owned") and any(w in text for w in _LOOKALIKE_WORDS):
            out["confidence"] = min(out["confidence"], DISAGREEMENT_CAP)
            out["uncertain"] = out["uncertain"] + [
                f"Rule check: this host is {attr['verdict'].replace('_', ' ')} by the org "
                f"(evidence {attr['evidence_used']}); the narrative's impersonation claim is not supported"]
            out["evidence_used"] = sorted(set(out["evidence_used"]) | set(attr["evidence_used"]))
    elif out["verdict"] != rule["verdict"]:
        out["confidence"] = min(out["confidence"], DISAGREEMENT_CAP)
        out["uncertain"] = out["uncertain"] + [
            f"Rule-based check disagrees and says '{rule['verdict']}': {rule['reasons'][0]} "
            f"(evidence {rule['evidence_used']})"]
        out["evidence_used"] = sorted(set(out["evidence_used"]) | set(rule["evidence_used"]))
    return out


def _error_result(task: dict, exc: Exception) -> dict:
    return {
        "id": task.get("id"), "task": task.get("task"),
        "verdict": (ALLOWED_VERDICTS.get(task.get("task")) or ["unknown"])[-1],
        "confidence": 0.0, "reasons": ["Analyst error; no verdict could be formed"],
        "evidence_used": [], "uncertain": [f"Internal error: {type(exc).__name__}"],
        "summary": "No verdict: the analyst failed on this task.",
        "model": "rules", "fallback": True,
    }


def run(payload, use_llm: bool = True) -> list:
    tasks = payload.get("tasks", []) if isinstance(payload, dict) else list(payload or [])
    clean = [strip_answer_key(t) for t in tasks if isinstance(t, dict)]
    model = _llm.model_name()
    llm_on = use_llm and bool(clean) and _llm.available(model)
    results = []
    for task in clean:
        try:
            rule = rules.answer(task)
        except Exception as exc:  # never crash the pipeline
            results.append(_error_result(task, exc))
            continue
        if not llm_on or task.get("task") not in llm.VERDICTS:
            results.append(_fallback(task, rule))
            continue
        try:
            reply, errors = llm.ask(task, model=model)
        except _llm.LLMError:
            llm_on = False  # Ollama went away mid-run; don't wait on it again
            results.append(_fallback(task, rule, "Local LLM became unavailable; rule-based answer used"))
            continue
        except Exception as exc:
            results.append(_fallback(task, rule, f"LLM step failed ({type(exc).__name__}); rule-based answer used"))
            continue
        if reply is None:
            results.append(_fallback(task, rule, f"LLM reply invalid twice ({errors[-1]}); rule-based answer used"))
        else:
            results.append(_merge(task, rule, reply, model))
    return results
