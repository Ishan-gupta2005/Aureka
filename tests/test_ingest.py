"""Live-scan ingest: BBOT 3 NDJSON (fixtures built with BBOT's own event classes) -> full analysis + monitoring diff."""
import json
from pathlib import Path

import pytest

from surfaceiq import livescan

FIX = Path(__file__).parent / "fixtures"


@pytest.fixture(autouse=True)
def isolated_store(tmp_path, monkeypatch):
    monkeypatch.setattr(livescan, "LIVE", tmp_path / "live")
    monkeypatch.setattr(livescan, "ACTIVE", tmp_path / "active.json")


def ingest(name, **kw):
    return livescan.ingest_ndjson((FIX / name).read_text(encoding="utf-8"), **kw)


def test_first_scan_is_analysed_and_becomes_active():
    out = ingest("siqlab_scan.ndjson")
    assert out["domain"] == "siqlab.example"
    s = out["summary"]
    assert s["assets_discovered"] == 6 and s["p1"] >= 1 and s["cmdb_loaded"] is False
    assert livescan.active() == {"source": "live", "domain": "siqlab.example"}
    r = json.loads(livescan.active_result_path().read_text())
    assert r["scan"]["taken_at"].endswith("Z")
    assert any("CVE-2020-1938" in f["title"] for f in r["findings"])  # Tomcat banner + AJP 8009 open
    assert all(a["attribution"]["shadow"] is None for a in r["assets"])  # no CMDB -> unknown, not "shadow"


def test_second_scan_is_diffed_against_the_first():
    ingest("siqlab_scan.ndjson")
    r = ingest("siqlab_scan_2.ndjson")
    res = json.loads(livescan.active_result_path().read_text())
    assert res["scan"]["previous"] == "siqlab_scan_1"
    changed = {(c["type"], c["host"]) for c in res["changes"]["changes"]}
    assert ("new_asset", "promo.siqlab.example") in changed
    assert any("Dangling CNAME" in f["title"] for f in res["changes"]["new_findings"])
    assert r["summary"]["new_findings"] == len(res["changes"]["new_findings"])


def test_out_of_scope_scan_is_refused_without_writing():
    with pytest.raises(PermissionError):
        ingest("siqlab_scan.ndjson", authorised={"other.example"})
    assert not (livescan.LIVE / "siqlab.example").exists()


@pytest.mark.parametrize("bad", ["../etc", "a/b.example", "x"])
def test_source_switch_rejects_bad_domains(bad):
    with pytest.raises(ValueError):
        livescan.set_active("live", bad)
