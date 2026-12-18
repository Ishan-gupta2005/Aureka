"""
Operations layer (roadmap G: ownership/workflow, integrations; evaluation gate: safety & governance).

  workflow   analyst decisions per finding: status, owner, note (who changed what, when)
  audit      append-only JSONL trail of security-relevant actions (scans, scope refusals, source switches,
             workflow changes, exports)
  exports    CSV for spreadsheets, CEF lines for a SIEM (Splunk/QRadar/ArcSight), and Jira / ServiceNow
             ticket payloads for ITSM
"""
import csv
import io
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORKFLOW = ROOT / "data" / "workflow.json"
AUDIT = ROOT / "data" / "audit.log"
STATUSES = ("open", "acknowledged", "in_progress", "resolved", "false_positive", "accepted_risk")
ROLES = {"viewer": set(), "analyst": {"workflow", "scan", "export"}, "admin": {"workflow", "scan", "export", "scope"}}


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def can(role, action):
    return action in ROLES.get(role or "viewer", set())


# --------------------------------------------------------------------------------------------------- audit
def audit(actor, action, target=None, detail=None, outcome="ok"):
    AUDIT.parent.mkdir(parents=True, exist_ok=True)
    rec = {"ts": now(), "actor": actor or "anonymous", "action": action, "target": target, "outcome": outcome, "detail": detail}
    with AUDIT.open("a", encoding="utf-8") as f:
        f.write(json.dumps(rec, default=str) + "\n")
    return rec


def audit_tail(limit=200):
    if not AUDIT.exists():
        return []
    lines = AUDIT.read_text(encoding="utf-8").splitlines()[-limit:]
    return [json.loads(x) for x in reversed(lines) if x.strip()]


# ------------------------------------------------------------------------------------------------ workflow
def _load():
    return json.loads(WORKFLOW.read_text(encoding="utf-8")) if WORKFLOW.exists() else {}


def workflow(source_key):
    return _load().get(source_key, {})


def set_status(source_key, finding_id, status, owner=None, note=None, actor=None):
    if status not in STATUSES:
        raise ValueError(f"status must be one of {', '.join(STATUSES)}")
    data = _load()
    cur = data.setdefault(source_key, {}).get(finding_id, {})
    rec = {"status": status, "owner": owner if owner is not None else cur.get("owner"),
           "note": note if note is not None else cur.get("note"), "updated_at": now(), "updated_by": actor}
    data[source_key][finding_id] = rec
    WORKFLOW.parent.mkdir(parents=True, exist_ok=True)
    WORKFLOW.write_text(json.dumps(data, indent=1), encoding="utf-8")
    audit(actor, "workflow.update", finding_id, {"source": source_key, "from": cur.get("status", "open"), **rec})
    return rec


# ------------------------------------------------------------------------------------------------- exports
CSV_COLS = ["id", "priority", "score", "host", "type", "title", "confidence", "validation_state", "status", "owner", "evidence"]


def findings_csv(result, wf):
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(CSV_COLS)
    for f in result["findings"]:
        st = wf.get(f["id"], {})
        w.writerow([f["id"], f["priority"], f["score"], f["host"], f["type"], f["title"], f["confidence"],
                    f.get("validation_state"), st.get("status", "open"), st.get("owner") or "", " | ".join(f["evidence"])])
    return buf.getvalue()


def _cef_escape(v):
    return str(v).replace("\\", "\\\\").replace("=", "\\=").replace("\n", " ")


def findings_cef(result):
    """ArcSight Common Event Format, one line per finding: CEF:0|Vendor|Product|Version|SignatureID|Name|Severity|Ext"""
    sev = {"P1": 10, "P2": 7, "P3": 5, "P4": 3}
    out = []
    for f in result["findings"]:
        name = f["title"].replace("|", "/")
        ext = " ".join(f"{k}={_cef_escape(v)}" for k, v in {
            "dhost": f["host"], "cat": f["type"], "cs1Label": "validation", "cs1": f.get("validation_state"),
            "cs2Label": "confidence", "cs2": f["confidence"], "cn1Label": "riskScore", "cn1": f["score"],
            "msg": (f["evidence"] or [""])[0][:300]}.items())
        out.append(f"CEF:0|SurfaceIQ|EASM|0.3|{f['type'].replace('|', '/')}|{name}|{sev.get(f['priority'], 3)}|{ext}")
    return "\n".join(out) + "\n"


def tickets(result, wf, fmt="jira", priorities=("P1", "P2")):
    """Ready-to-POST ticket bodies for the open, high-priority findings."""
    items = []
    for f in result["findings"]:
        if f["priority"] not in priorities or wf.get(f["id"], {}).get("status") in ("resolved", "false_positive", "accepted_risk"):
            continue
        desc = "\n".join([f"Asset: {f['host']}", f"Risk score: {f['score']} ({f['priority']})",
                          f"Validation: {f.get('validation_state')}", "Evidence:"] + [f"- {e}" for e in f["evidence"]])
        if fmt == "servicenow":
            items.append({"short_description": f"[SurfaceIQ {f['priority']}] {f['title']}"[:160], "description": desc,
                          "urgency": "1" if f["priority"] == "P1" else "2", "impact": "1" if f["priority"] == "P1" else "2",
                          "category": "security", "cmdb_ci": f["host"], "correlation_id": f["id"]})
        else:
            items.append({"fields": {"project": {"key": "SEC"}, "issuetype": {"name": "Bug"},
                                     "summary": f"[SurfaceIQ {f['priority']}] {f['title']}"[:250], "description": desc,
                                     "labels": ["surfaceiq", f["type"].lower().replace(" ", "-").replace("/", "")],
                                     "priority": {"name": "Highest" if f["priority"] == "P1" else "High"}},
                          "surfaceiq_id": f["id"]})
    return items
