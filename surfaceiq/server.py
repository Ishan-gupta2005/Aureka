"""
FastAPI service.

    uvicorn surfaceiq.server:app --port 8090     ->  http://localhost:8090

Endpoints
  GET  /                    service info (the console is the React app in frontend/)
  GET  /api/result          full analysis (assets, findings, graph, changes)
  GET  /api/findings        prioritised findings (?priority=P1)
  POST /api/scan            re-run the analysis for the active source (demo or latest live scan)
  POST /api/ingest          engine output module posts a finished scan (NDJSON body) -> full analysis
  GET  /api/sources         demo + every analysed live domain;  POST /api/source?source=live&domain=  switch
  GET  /api/discover?domain passive discovery (CT logs + DNS) — ONLY for domains in AUTHORISED_TARGETS
  GET  /api/workflow        analyst status per finding;  POST /api/workflow {id, status, owner, note}
  GET  /api/audit           audit trail (newest first)
  GET  /api/export/findings.csv | /api/export/findings.cef | /api/export/tickets?format=jira|servicenow

Callers identify themselves with X-SIQ-User and X-SIQ-Role (viewer | analyst | admin). Writes need analyst.
This is prototype access control: production puts SSO in front and derives the role from the identity.
"""
import json
import os
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, PlainTextResponse

from surfaceiq import pipeline
from surfaceiq.collectors import live
from surfaceiq import livescan
from surfaceiq import ops

ROOT = Path(__file__).resolve().parents[1]
app = FastAPI(title="SurfaceIQ", version="0.1")
AUTHORISED = {d.strip().lower() for d in os.getenv("AUTHORISED_TARGETS", "").split(",") if d.strip()}


def _result():
    p = livescan.active_result_path()
    if not p.exists():
        pipeline.run()
    return json.loads(p.read_text())


@app.get("/")
def index():
    """The console is the React app (frontend/, port 3100 in development); the V1 dashboard is retired."""
    return {"service": "SurfaceIQ API", "console": "http://localhost:3100", "api_docs": "/docs",
            "endpoints": ["/api/result", "/api/findings", "/api/workflow", "/api/audit", "/api/export/findings.csv"]}


@app.get("/api/result")
def result():
    return _result()


@app.get("/api/findings")
def findings(priority: str | None = None):
    f = _result()["findings"]
    return [x for x in f if not priority or x["priority"] == priority]


def _who(request: Request):
    return request.headers.get("x-siq-user", "anonymous"), request.headers.get("x-siq-role", "viewer")


def _require(request: Request, action):
    user, role = _who(request)
    if not ops.can(role, action):
        ops.audit(user, f"{action}.denied", detail={"role": role}, outcome="denied")
        raise HTTPException(403, f"role '{role}' may not perform '{action}'")
    return user


def _source_key():
    a = livescan.active()
    return a["domain"] if a["source"] == "live" else "demo"


@app.get("/api/workflow")
def get_workflow():
    return {"source": _source_key(), "statuses": list(ops.STATUSES), "items": ops.workflow(_source_key())}


@app.post("/api/workflow")
async def post_workflow(request: Request):
    user = _require(request, "workflow")
    body = await request.json()
    try:
        return ops.set_status(_source_key(), body["id"], body.get("status", "open"), body.get("owner"), body.get("note"), user)
    except (KeyError, ValueError) as e:
        raise HTTPException(400, str(e))


@app.get("/api/audit")
def get_audit(limit: int = 200):
    return ops.audit_tail(min(limit, 1000))


@app.get("/api/export/findings.csv")
def export_csv(request: Request):
    ops.audit(_who(request)[0], "export.csv", _source_key())
    return PlainTextResponse(ops.findings_csv(_result(), ops.workflow(_source_key())), media_type="text/csv",
                             headers={"Content-Disposition": "attachment; filename=surfaceiq_findings.csv"})


@app.get("/api/export/findings.cef")
def export_cef(request: Request):
    ops.audit(_who(request)[0], "export.cef", _source_key())
    return PlainTextResponse(ops.findings_cef(_result()), media_type="text/plain",
                             headers={"Content-Disposition": "attachment; filename=surfaceiq_findings.cef"})


@app.get("/api/export/tickets")
def export_tickets(request: Request, format: str = "jira"):
    ops.audit(_who(request)[0], f"export.tickets.{format}", _source_key())
    return ops.tickets(_result(), ops.workflow(_source_key()), "servicenow" if format == "servicenow" else "jira")


@app.post("/api/scan")
def scan(request: Request):
    """Re-run the analysis for whatever the console is showing (demo snapshots, or the latest live scan)."""
    ops.audit(_who(request)[0], "analysis.rerun", _source_key())
    a = livescan.active()
    if a["source"] == "live":
        return livescan.reanalyse(a["domain"])["summary"]
    return pipeline.run()["summary"]


@app.get("/api/discover")
def discover(domain: str):
    domain = domain.strip().lower()
    if domain not in AUTHORISED:
        ops.audit("console", "discover.refused", domain, {"reason": "not in AUTHORISED_TARGETS"}, outcome="denied")
        raise HTTPException(403, "Domain is not in the authorised scope (set AUTHORISED_TARGETS). "
                                 "SurfaceIQ only performs passive discovery on authorised targets.")
    return live.passive_discover(domain)


@app.post("/api/ingest")
async def ingest(request: Request, target: str | None = None, path: str | None = None):
    """Called by the engine's `surfaceiq` output module when a scan finishes.

    Body: the scan's NDJSON events (preferred, works across machines / WSL), or `?path=` to a file this
    server can read. The scan is analysed in full and the console switches to it.
    """
    text = (await request.body()).decode("utf-8", "replace")
    if not text.strip():
        if not path:
            raise HTTPException(400, "send the NDJSON scan as the request body, or ?path=")
        try:
            text = Path(path).read_text(encoding="utf-8")
        except OSError as e:
            raise HTTPException(400, f"cannot read {path}: {e.strerror}")
    if AUTHORISED and target and target.strip().lower() not in AUTHORISED:
        ops.audit("engine", "ingest.refused", target, {"reason": "not in AUTHORISED_TARGETS"}, outcome="denied")
        raise HTTPException(403, "Target is not in the authorised scope (AUTHORISED_TARGETS).")
    try:
        r = livescan.ingest_ndjson(text, target, AUTHORISED or None)
        ops.audit("engine", "scan.ingested", r["domain"], {"scan_id": r["scan_id"], "assets": r["summary"].get("assets_discovered")})
        return r
    except PermissionError as e:
        raise HTTPException(403, str(e))
    except ValueError as e:
        raise HTTPException(400, str(e))


@app.get("/api/sources")
def sources():
    return livescan.sources()


@app.post("/api/source")
def set_source(request: Request, source: str, domain: str | None = None):
    try:
        livescan.set_active(source, domain)
    except (ValueError, FileNotFoundError) as e:
        raise HTTPException(404, str(e))
    ops.audit(_who(request)[0], "source.switch", domain or source)
    return livescan.active()
