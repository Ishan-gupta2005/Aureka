"""Workflow, audit, RBAC and exports (surfaceiq.ops)."""
import csv
import io
import json
from pathlib import Path

import pytest

from surfaceiq import ops

RESULT = json.loads((Path(__file__).resolve().parents[1] / "data" / "result.json").read_text(encoding="utf-8"))


@pytest.fixture(autouse=True)
def isolated(tmp_path, monkeypatch):
    monkeypatch.setattr(ops, "WORKFLOW", tmp_path / "workflow.json")
    monkeypatch.setattr(ops, "AUDIT", tmp_path / "audit.log")


def test_roles():
    assert not ops.can("viewer", "workflow") and ops.can("analyst", "workflow") and ops.can("admin", "scope")
    assert not ops.can(None, "export") and not ops.can("intruder", "workflow")


def test_workflow_roundtrip_is_audited():
    fid = RESULT["findings"][0]["id"]
    ops.set_status("demo", fid, "acknowledged", owner="netbanking-team", actor="asha")
    ops.set_status("demo", fid, "resolved", actor="ravi")
    rec = ops.workflow("demo")[fid]
    assert rec["status"] == "resolved" and rec["owner"] == "netbanking-team" and rec["updated_by"] == "ravi"
    trail = ops.audit_tail()
    assert [a["detail"]["from"] for a in trail] == ["acknowledged", "open"] and trail[0]["actor"] == "ravi"


def test_invalid_status_rejected():
    with pytest.raises(ValueError):
        ops.set_status("demo", "x", "done-ish")


def test_exports_cover_every_finding():
    rows = list(csv.reader(io.StringIO(ops.findings_csv(RESULT, {}))))
    assert rows[0][:3] == ["id", "priority", "score"] and len(rows) == len(RESULT["findings"]) + 1
    cef = ops.findings_cef(RESULT).splitlines()
    assert len(cef) == len(RESULT["findings"]) and all(l.startswith("CEF:0|SurfaceIQ|EASM|") for l in cef)


def test_tickets_skip_closed_findings():
    high = [f for f in RESULT["findings"] if f["priority"] in ("P1", "P2")]
    closed = {high[0]["id"]: {"status": "resolved"}}
    jira = ops.tickets(RESULT, closed, "jira")
    assert len(jira) == len(high) - 1 and all(t["fields"]["summary"].startswith("[SurfaceIQ P") for t in jira)
    assert all("correlation_id" in t for t in ops.tickets(RESULT, {}, "servicenow"))
