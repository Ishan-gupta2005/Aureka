"""LLM path for the analyst: prompt, JSON validation and one retry.

The model sees only the task's own fields (answer key already stripped) with the
evidence numbered [0]..[n]. Its reply is validated; if invalid, it is asked once
more with the exact error. If that also fails, the caller uses the rule answer.
"""
from __future__ import annotations

import json
import re

from .. import _llm
from .rules import _in_seed, clean_evidence

# Verdict definitions, written as an ordered decision list: small models hedge to
# the middle option unless told which evidence settles each verdict.
VERDICTS = {
    "attribution": {
        "owned": "host is inside a seed domain AND at least one independent proof is in the evidence: "
                 "certificate O= naming the org, a certificate SAN shared with an org host, or an "
                 "analytics ID matching the org",
        "likely_owned": "host is inside a seed domain but none of those independent proofs is present; "
                        "or host is outside the seed domains but one of those proofs is present",
        "lookalike": "host is OUTSIDE the seed domains, has no ownership proof, and reuses the org's brand "
                     "name or favicon. A favicon match outside the seed domains is impersonation, not ownership",
        "unrelated": "host is outside the seed domains and nothing links it to the org except a common word",
    },
    "cve_applicability": {
        "unlikely": "a model note says a precondition is NOT met, or that there is no evidence of the "
                    "affected product",
        "applies": "a model note says the observed version is inside the affected range, and no "
                   "precondition is said to be NOT met",
        "possible": "anything else, e.g. the product is present but its version is not observable",
    },
    "provenance": {
        "explained": "always use this verdict; put the narrative in summary",
    },
}

QUESTIONS = {
    "attribution": "Does the asset {host} belong to the organisation?",
    "cve_applicability": "Does {cve} ({title}, product {product}) really apply to {host}?",
    "provenance": "Where did the new asset {host} come from, where is it hosted, and why is it exposed?",
}

SYSTEM = (
    "You are a security analyst for a bank's attack-surface team. Answer ONLY from the numbered "
    "evidence and the facts given. Never invent hosts, IPs, versions, ports or certificate details. "
    "Choose the verdict the evidence supports; when the evidence is clear, do not retreat to a "
    "middle verdict. Put only what is genuinely missing or unverifiable in uncertain. "
    "Reply with JSON only."
)

NUM_PREDICT = {"provenance": 600}


def schema(task_type: str, n_evidence: int) -> dict:
    """JSON schema passed to Ollama's structured output.

    The array caps matter: without them small models can loop (e.g. counting
    0, 1, 2, ... 101 in evidence_used) until they run out of tokens. Restricting
    evidence_used to the real index range also makes invented indexes impossible
    at generation time (they are still validated afterwards).
    """
    return {
        "type": "object",
        "properties": {
            "verdict": {"type": "string", "enum": list(VERDICTS[task_type])},
            "confidence": {"type": "number"},
            "reasons": {"type": "array", "items": {"type": "string"}, "minItems": 1, "maxItems": 4},
            "evidence_used": {"type": "array", "minItems": 1, "maxItems": max(1, min(n_evidence, 8)),
                              "items": {"type": "integer", "enum": list(range(max(n_evidence, 1)))}},
            "uncertain": {"type": "array", "items": {"type": "string"}, "maxItems": 3},
            "summary": {"type": "string"},
        },
        "required": ["verdict", "confidence", "reasons", "evidence_used", "uncertain", "summary"],
    }


def build_prompt(task: dict) -> str:
    t = task["task"]
    org = task.get("org") or {}
    host = (task.get("asset") or {}).get("host", "?")
    cve = task.get("cve") or {}
    lines = [
        f"Organisation: {org.get('name', '?')}; seed domains: {', '.join(org.get('seed_domains', []))}; "
        f"brand keywords: {', '.join(org.get('brand_keywords', []))}",
        "Question: " + QUESTIONS[t].format(host=host, cve=cve.get("cve", "?"),
                                           title=cve.get("title", ""), product=cve.get("product", "")),
    ]
    if t in ("attribution", "provenance"):
        inside = _in_seed(host, org.get("seed_domains", []))
        lines.append(f"Fact (computed): {host} is {'INSIDE' if inside else 'OUTSIDE'} the seed domains.")
    if t == "cve_applicability":
        lines.append(f"CVE facts: CVSS {cve.get('cvss')}, EPSS {cve.get('epss')}, "
                     f"in CISA KEV: {'yes' if cve.get('kev') else 'no'}")
    if t == "provenance" and task.get("change"):
        ch = task["change"]
        lines.append(f"Change record: {ch.get('type')} - {ch.get('detail')}")
    lines.append("Evidence:")
    lines += [f"[{i}] {clean_evidence(str(e))}" for i, e in enumerate(task.get("evidence") or [])]
    if t == "provenance":
        lines.append("verdict: always 'explained'.")
        lines.append("summary: one or two sentences saying how it was found (the 'discovered via' source), "
                     "where it is hosted (the DNS A or CNAME value), and why it is exposed (use the page "
                     "title and environment). If the host is outside the seed domains and reuses the org's "
                     "brand or favicon, say it is a likely impersonation, not an org asset.")
    else:
        lines.append("Choose the verdict by checking these in order and taking the first that fits:")
        lines += [f"{k}. {v}: {d}" for k, (v, d) in enumerate(VERDICTS[t].items(), 1)]
        lines.append("summary: one sentence an analyst can paste into a ticket.")
    lines.append("reasons: 2-4 points, each under 20 words, each based on cited evidence. "
                 "evidence_used: only the numbers that support the verdict. confidence: 0 to 1.")
    return "\n".join(lines)


_IP = re.compile(r"\b(?:\d{1,3}\.){3}\d{1,3}\b")
_CVE = re.compile(r"\bCVE-\d{4}-\d{4,}\b", re.I)


def _ungrounded(text: str, task: dict) -> list[str]:
    """IPs and CVE ids mentioned in the reply that appear nowhere in the input."""
    source = json.dumps(task, ensure_ascii=False).lower()
    found = _IP.findall(text) + _CVE.findall(text)
    return sorted({x for x in found if x.lower() not in source})


def validate(raw: str, task: dict) -> tuple[dict | None, str | None]:
    """Return (clean_reply, None) if valid, else (None, error message for the retry)."""
    t = task["task"]
    n = len(task.get("evidence") or [])
    try:
        d = json.loads(raw)
    except (json.JSONDecodeError, TypeError) as exc:
        return None, f"Reply was not valid JSON ({exc.msg if hasattr(exc, 'msg') else exc})."
    if not isinstance(d, dict):
        return None, "Reply must be a JSON object."
    if d.get("verdict") not in VERDICTS[t]:
        return None, f"verdict must be one of {list(VERDICTS[t])}, got {d.get('verdict')!r}."
    try:
        conf = float(d.get("confidence"))
    except (TypeError, ValueError):
        return None, "confidence must be a number between 0 and 1."
    if conf != conf:  # NaN
        return None, "confidence must be a number between 0 and 1."
    reasons = [str(r).strip() for r in (d.get("reasons") or []) if str(r).strip()]
    if not reasons:
        return None, "reasons must be a non-empty list of strings."
    used = d.get("evidence_used")
    if not isinstance(used, list) or not used:
        return None, f"evidence_used must be a non-empty list of evidence numbers 0..{n - 1}."
    bad = [i for i in used if not isinstance(i, int) or isinstance(i, bool) or not 0 <= i < n]
    if bad:
        return None, f"evidence_used has invalid numbers {bad}; only 0..{n - 1} exist."
    summary = str(d.get("summary") or "").strip()
    if not summary:
        return None, "summary must be a non-empty sentence."
    uncertain = [str(u).strip() for u in (d.get("uncertain") or []) if str(u).strip()]
    invented = _ungrounded(" ".join(reasons + uncertain + [summary]), task)
    if invented:
        return None, f"The reply mentions {invented}, which are not in the evidence. Use only the evidence."
    return {
        "verdict": d["verdict"],
        "confidence": round(max(0.0, min(1.0, conf)), 2),
        "reasons": reasons,
        "evidence_used": sorted(set(used)),
        "uncertain": uncertain,
        "summary": summary,
    }, None


def ask(task: dict, model: str | None = None) -> tuple[dict | None, list[str]]:
    """Ask the LLM, retrying once on an invalid reply.

    Returns (validated reply or None, list of validation errors seen).
    Raises _llm.LLMError if Ollama itself fails.
    """
    t = task["task"]
    messages = [{"role": "system", "content": SYSTEM},
                {"role": "user", "content": build_prompt(task)}]
    errors = []
    for _ in range(2):
        raw = _llm.chat_json(messages, schema(t, len(task.get("evidence") or [])), model=model, num_predict=NUM_PREDICT.get(t, 500))
        reply, err = validate(raw, task)
        if reply is not None:
            return reply, errors
        errors.append(err)
        messages += [{"role": "assistant", "content": raw},
                     {"role": "user", "content": f"Your reply was invalid: {err} Reply again with corrected JSON only."}]
    return None, errors
