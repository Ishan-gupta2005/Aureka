# SurfaceIQ module: evidence-based technology & version fingerprinting (passive: reuses responses BBOT already fetched)
from bbot.modules.base import BaseModule

from surfaceiq.bbot_bridge import http_event_to_obs
from surfaceiq.engines import techdetect


class siq_fingerprint(BaseModule):
    watched_events = ["HTTP_RESPONSE"]
    produced_events = ["TECHNOLOGY"]
    flags = ["passive", "safe", "surfaceiq"]
    meta = {
        "description": "SurfaceIQ: fingerprint technologies + exact versions from headers, cookies, scripts, banners, with evidence and noisy-OR confidence",
        "author": "SurfaceIQ team",
        "created_date": "2026-12-09",
    }
    per_hostport_only = False

    async def handle_event(self, event):
        obs = http_event_to_obs(event)
        for t in techdetect.detect(obs):
            vendor, product = t["product"].split(":", 1)
            ver = t.get("version") or ""
            await self.emit_event(
                {"host": str(event.host), "technology": f"{product} {ver}".strip(), "url": event.data.get("url"),
                 "cpe": f"cpe:/a:{vendor}:{product}" + (f":{ver}" if ver else "")},
                "TECHNOLOGY",
                parent=event,
                tags=[f"siq-confidence-{int(t['confidence'] * 100)}"],
                context=f"{{module}} fingerprinted {product} {ver} (confidence {t['confidence']}) from {'; '.join(t['evidence'][:2])}",
            )
