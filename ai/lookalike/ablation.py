"""Ablation for the look-alike classifier, two ways:

  * leave-one-out: switch off one signal group, count how many candidates stay correct
  * only-one: keep a single signal group on (all others off), to see what it can do alone

    python -m ai.lookalike.ablation ai/fixtures/lookalike_candidates.json

This is a reporting tool, so it is allowed to read ``expected``. Prints a
Markdown table for the PR and the deck.
"""
import json
import sys

from . import _strip, classify
from .signals import GROUPS


def ablate(payload: dict, only: bool = False) -> list[dict]:
    org = payload.get("org") or {}
    owned = payload.get("owned_domains") or org.get("seed_domains") or []
    cands = [c for c in payload.get("candidates", []) if "expected" in c]
    rows = []
    for off in (None, *GROUPS):
        if only:
            disabled = GROUPS if off is None else tuple(g for g in GROUPS if g != off)
        else:
            disabled = () if off is None else (off,)
        wrong = []
        for c in cands:
            got = classify(_strip(c), org, owned, disabled=disabled)["label"]
            if got != c["expected"]:
                wrong.append(f"{c['domain']} -> {got} (want {c['expected']})")
        rows.append({"group": off or ("(all off)" if only else "(none)"), "correct": len(cands) - len(wrong),
                     "total": len(cands), "wrong": wrong})
    return rows


def main(argv=None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    if len(argv) != 1:
        print(__doc__, file=sys.stderr)
        return 2
    payload = json.load(open(argv[0], encoding="utf-8"))
    for only, head in ((False, "signal group switched OFF"), (True, "ONLY this signal group on")):
        print(f"| {head} | correct | what is wrong |\n|---|---|---|")
        for r in ablate(payload, only=only):
            print(f"| {r['group']} | {r['correct']}/{r['total']} | {'; '.join(r['wrong']) or '-'} |")
        print()
    return 0


if __name__ == "__main__":
    sys.exit(main())
