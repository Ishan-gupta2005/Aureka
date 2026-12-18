"""Live-scan analysis pieces added for the prototype phase: API documents, engine findings, history."""
import json

from surfaceiq import history
from surfaceiq.bbot_bridge import _api_hint, _response_rank
from surfaceiq.engines import engine_findings
from surfaceiq.engines.apis import inventory, parse_doc

OPENAPI = json.dumps({"openapi": "3.0.3", "info": {"title": "Bank API", "version": "2.3.1"},
                      "paths": {"/v1/rates": {}, "/v1/internal/kyc": {}}})


def test_parse_doc_openapi_wsdl_and_noise():
    d = parse_doc("/openapi.json", OPENAPI)
    assert d["doc"] == "openapi" and d["version"] == "2.3.1" and d["endpoints"] == ["/v1/internal/kyc", "/v1/rates"]
    assert parse_doc("/?wsdl", "<wsdl:definitions name='x'/>")["doc"] == "wsdl"
    assert parse_doc("/openapi.json", '{"hello": "world"}') is None and parse_doc("/x", "<html>") is None


def test_api_hints_from_responses():
    doc = _api_hint({"status_code": 200, "path": "/openapi.json", "url": "https://a.x/openapi.json", "body": OPENAPI})
    assert doc["doc"] == "openapi" and "fetched from https://a.x/openapi.json" in doc["evidence"]
    auth = _api_hint({"status_code": 401, "path": "/", "url": "https://m.x/", "content_type": "application/json"})
    assert auth["api_hint"] and auth["status"] == 401
    assert _api_hint({"status_code": 401, "path": "/", "content_type": "text/html"}) is None


def test_inventory_without_catalogue_is_unknown_not_shadow():
    obs = [{"host": "api.x", "http": {"headers": {}, "paths": [parse_doc("/openapi.json", OPENAPI)]}}]
    api = inventory(obs, [], {"api.x": "Production"})[0]
    assert api["documented_in_catalogue"] is None
    assert not any("shadow" in i for i in api["issues"])
    assert any("/v1/internal/kyc" in i for i in api["issues"])


def test_real_page_beats_redirect():
    assert _response_rank({"status_code": 200, "path": "/"}) > _response_rank({"status_code": 308, "path": "/"})


def _merge(engine, http=None, existing=None):
    obs = {"h.x": {"host": "h.x", "http": http or {}}}
    attr = {"h.x": {"label": "owned", "confidence": 0.9}}
    findings = list(existing or [])
    stats = engine_findings.merge(findings, engine, obs, attr, {"h.x": "Production"}, {"h.x": "high"})
    return findings, stats


def test_covered_modules_are_counted_as_duplicates():
    f, st = _merge([{"host": "h.x", "module": "siq_cve_intel", "severity": "HIGH", "name": "CVE"}])
    assert not f and st == {"added": 0, "duplicates_removed": 1}


def test_directory_listing_promoted_and_observed():
    f, _ = _merge([{"host": "h.x", "module": "excavate", "severity": "INFO", "confidence": "UNKNOWN",
                    "name": "HTTP response (body) contains a directory listing", "description": "listing"}])
    assert f[0]["validation_state"] == "observed" and f[0]["type"] == "Misconfiguration"


def test_takeover_on_live_site_is_contradicted():
    f, _ = _merge([{"host": "h.x", "module": "baddns", "severity": "HIGH", "confidence": "MEDIUM",
                    "name": "BadDNS Github Pages", "description": "dangling CNAME"}], http={"status": 200, "title": "Careers"})
    assert f[0]["validation_state"] == "contradicted" and "live page" in f[0]["evidence"][-1]


def test_retirejs_deduplicated_against_cve_engine():
    cve = {"id": "h.x|cve|CVE-2020-11022", "host": "h.x", "type": "Vulnerability", "title": "CVE-2020-11022 — jQuery XSS",
           "evidence": ["Observed version 1.12.4 is inside the affected range", "technology jquery:jquery 1.12.4"]}
    lib = {"host": "h.x", "module": "retirejs", "severity": "MEDIUM", "confidence": "HIGH",
           "description": "Vulnerable JavaScript library detected: jquery v1.12.4 Severity: MEDIUM"}
    f, st = _merge([lib, lib], existing=[cve])
    assert len(f) == 1 and st["duplicates_removed"] == 2


def test_new_assets_relative_to_baseline():
    h = history.update({}, {"taken_at": "2026-12-08T02:00:00Z", "observations": [{"host": "a.x"}]})
    h = history.update(h, {"taken_at": "2026-12-09T02:00:00Z", "observations": [{"host": "a.x"}, {"host": "b.x"}]})
    r = {"scan": {"taken_at": "2026-12-09T02:00:00Z"}, "summary": {},
         "assets": [{"host": x, "attribution": {"label": "owned"}, "environment": {"environment": "Production"}} for x in ("a.x", "b.x")]}
    history.attach(r, h)
    assert [n["host"] for n in r["new_assets"]] == ["b.x"] and r["assets"][0]["first_seen"].startswith("2026-12-08")
