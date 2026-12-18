"""
Asset history (continuous monitoring): when each asset was first and last seen across scans.

Feeds "new in the last 48 hours" and the time-to-detection measure (roadmap §5: time from external change
to detection). Stored per organisation in history.json next to its scans.
"""
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path


def _ts(s):
    if not s:
        return datetime.now(timezone.utc)
    return datetime.fromisoformat(str(s).replace("Z", "+00:00"))


def update(history, scan):
    """Record every host of `scan` (first_seen kept, last_seen moved forward). Returns the history."""
    t = _ts(scan.get("taken_at")).isoformat(timespec="seconds")
    for o in scan.get("observations", []):
        h = history.setdefault(o["host"], {"first_seen": t, "last_seen": t, "scans": 0})
        h["first_seen"] = min(h["first_seen"], t)
        h["last_seen"] = max(h["last_seen"], t)
        h["scans"] += 1
    return history


def attach(result, history, window_hours=48):
    """Add first/last seen to each asset and list the assets that appeared within `window_hours` of the scan."""
    now = _ts(result["scan"].get("taken_at"))
    # "new" = appeared after the first (baseline) scan and within the window; a first-ever scan has nothing to compare
    baseline = min((_ts(h["first_seen"]) for h in history.values()), default=now)
    cutoff = max(now - timedelta(hours=window_hours), baseline + timedelta(seconds=1))
    new = []
    for a in result["assets"]:
        h = history.get(a["host"])
        if not h:
            continue
        a["first_seen"], a["last_seen"] = h["first_seen"], h["last_seen"]
        if _ts(h["first_seen"]) >= cutoff and a["attribution"]["label"] in ("owned", "likely_owned", "lookalike"):
            new.append({"host": a["host"], "first_seen": h["first_seen"], "label": a["attribution"]["label"],
                        "environment": a["environment"]["environment"], "risk_max": a.get("risk_max", 0),
                        "sources": a.get("sources", [])})
    result["new_assets"] = sorted(new, key=lambda x: (-x["risk_max"], x["host"]))
    result["summary"]["new_assets_window_h"] = window_hours
    result["summary"]["new_assets"] = len(new)
    return result


def load(path):
    p = Path(path)
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def save(path, history):
    Path(path).write_text(json.dumps(history, indent=1), encoding="utf-8")
