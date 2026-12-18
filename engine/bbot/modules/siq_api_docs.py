# SurfaceIQ module: find published API documentation (OpenAPI/Swagger, WSDL) on in-scope web hosts.
# Active but polite: a short list of well-known paths, one host at a time, with a pause between requests.
# Lab profile only; the passive profile excludes every module flagged "active".
#
# FINDING data has a fixed schema, so the document itself travels as a URL the engine fetches normally: the
# HTTP_RESPONSE (with its body) reaches the platform, which parses it with the same surfaceiq.engines.apis.parse_doc.
import asyncio

from bbot.core.config.models import BaseModuleConfig, Field
from bbot.modules.base import BaseModule

from surfaceiq.engines.apis import DOC_PATHS, parse_doc


class siq_api_docs(BaseModule):
    watched_events = ["HTTP_RESPONSE"]
    produced_events = ["FINDING", "URL_UNVERIFIED"]
    flags = ["active", "safe", "surfaceiq"]
    meta = {
        "description": "SurfaceIQ: find exposed API documentation (OpenAPI/Swagger, WSDL) and inventory its endpoints",
        "author": "SurfaceIQ team",
        "created_date": "2026-12-18",
    }
    per_hostport_only = True

    class Config(BaseModuleConfig):
        delay: float = Field(0.5, description="Seconds to wait between requests to the same host")

    async def filter_event(self, event):
        status = event.data.get("status_code") or 0
        if 300 <= status < 400:  # wait for the real page (http:// usually just redirects to https://)
            return False, f"redirect ({status})"
        return True

    async def handle_event(self, event):
        base = event.parsed_url._replace(path="", query="", fragment="").geturl()
        for path in DOC_PATHS:
            await asyncio.sleep(float(self.config.get("delay", 0.5)))
            r = await self.helpers.request(base + path, timeout=10)
            if r is None or r.status_code != 200:
                continue
            api = parse_doc(path, r.text)
            if not api:
                continue
            url = base + path
            await self.emit_event(url, "URL_UNVERIFIED", parent=event, tags=["api-doc"],
                                  context=f"{{module}} found {api['doc']} documentation at {url}")
            await self.emit_event(
                {"host": str(event.host), "url": url, "name": f"API documentation exposed ({api['doc']})",
                 "severity": "LOW", "confidence": "CONFIRMED",
                 "description": f"{api['doc']} document at {path}: {api.get('title') or 'untitled'} "
                                f"v{api.get('version') or '?'}, {len(api['endpoints'])} endpoint(s)"},
                "FINDING", parent=event, context=f"{{module}} found {api['doc']} documentation at {url}")
