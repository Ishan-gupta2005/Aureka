import argparse
import json
import sys

from ai.eval import evaluate

ap = argparse.ArgumentParser(prog="python -m ai.eval", description="Score a SurfaceIQ result against a known answer key")
ap.add_argument("ground_truth")
ap.add_argument("result")
ap.add_argument("--md", action="store_true", help="print only the Markdown table")
a = ap.parse_args()
m = evaluate(json.load(open(a.ground_truth, encoding="utf-8")), json.load(open(a.result, encoding="utf-8")))
sys.stdout.write(m["report_md"] + "\n" if a.md else json.dumps(m, indent=2) + "\n")
