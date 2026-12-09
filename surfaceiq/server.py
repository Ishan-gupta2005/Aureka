"""
FastAPI service.

    uvicorn surfaceiq.server:app --port 8090     ->  http://localhost:8090

Endpoints
  GET  /                    dashboard
  GET  /api/result          full analysis (assets, findings, graph, changes)
  GET  /api/findings        prioritised findings (?priority=P1)
  POST /api/scan            re-run the analysis for the active source (demo or latest live scan)
  POST /api/ingest          engine output module posts a finished scan (NDJSON body) -> full analysis
  GET  /api/sources         demo + every analysed live domain;  POST /api/source?source=live&domain=  switch
  GET  /api/discover?domain passive discovery (CT logs + DNS) — ONLY for domains in AUTHORISED_TARGETS
"""
import json
import os
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse

from surfaceiq import pipeline
from surfaceiq.collectors import live
from surfaceiq import livescan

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
    return FileResponse(ROOT / "web" / "index.html")


@app.get("/api/result")
def result():
    return _result()


@app.get("/api/findings")
def findings(priority: str | None = None):
    f = _result()["findings"]
    return [x for x in f if not priority or x["priority"] == priority]


@app.post("/api/scan")
def scan():
    """Re-run the analysis for whatever the console is showing (demo snapshots, or the latest live scan)."""
    a = livescan.active()
    if a["source"] == "live":
        return livescan.reanalyse(a["domain"])["summary"]
    return pipeline.run()["summary"]


@app.get("/api/discover")
def discover(domain: str):
    domain = domain.strip().lower()
    if domain not in AUTHORISED:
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
        raise HTTPException(403, "Target is not in the authorised scope (AUTHORISED_TARGETS).")
    try:
        return livescan.ingest_ndjson(text, target, AUTHORISED or None)
    except PermissionError as e:
        raise HTTPException(403, str(e))
    except ValueError as e:
        raise HTTPException(400, str(e))


@app.get("/api/sources")
def sources():
    return livescan.sources()


@app.post("/api/source")
def set_source(source: str, domain: str | None = None):
    try:
        livescan.set_active(source, domain)
    except (ValueError, FileNotFoundError) as e:
        raise HTTPException(404, str(e))
    return livescan.active()
