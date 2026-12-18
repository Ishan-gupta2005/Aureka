"""Compare analyst output with the fixtures' ``baseline`` (for the PR note).

    python -m ai.analyst.compare <tasks.json>              # runs the analyst, times each task
    python -m ai.analyst.compare <tasks.json> <out.json>   # compares an existing output file

This is a test/reporting tool, so it is allowed to read ``baseline``.
Set SIQ_LLM_MODEL / SIQ_FORCE_CPU=1 to choose the model and force CPU.
"""
import json
import sys
import time

from . import run


def _baseline(task):
    b = task.get("baseline") or {}
    return b.get("label") or b.get("verdict") or "-"


def main(argv=None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    if len(argv) not in (1, 2):
        print(__doc__, file=sys.stderr)
        return 2
    tasks = json.load(open(argv[0], encoding="utf-8"))
    if len(argv) == 2:
        out = json.load(open(argv[1], encoding="utf-8"))
        times = [None] * len(out)
    else:
        out, times = [], []
        for t in tasks:
            t0 = time.perf_counter()
            out += run([t])
            times.append(time.perf_counter() - t0)

    by_id = {r["id"]: r for r in out}
    agree = compared = 0
    print(f"| task | baseline | verdict | conf | model | sec | note |\n|---|---|---|---|---|---|---|")
    for t, sec in zip(tasks, times):
        r = by_id.get(t["id"], {})
        base, verdict = _baseline(t), r.get("verdict", "MISSING")
        if base != "-":
            compared += 1
            agree += base == verdict
        mark = "" if base in ("-", verdict) else "**differs**"
        note = next((u for u in r.get("uncertain", []) if "disagrees" in u or "Rule check" in u), "")
        if r.get("fallback"):
            note = (note + " fallback").strip()
        print(f"| {t['id']} | {base} | {verdict} {mark} | {r.get('confidence', '-')} | {r.get('model', '-')} | "
              f"{'' if sec is None else f'{sec:.1f}'} | {note} |")
    timed = [s for s in times if s is not None]
    print(f"\nAgreement with baseline: {agree}/{compared}")
    if timed:
        print(f"Seconds per task: mean {sum(timed) / len(timed):.1f}, max {max(timed):.1f}, "
              f"total {sum(timed):.1f} ({len(timed)} tasks)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
