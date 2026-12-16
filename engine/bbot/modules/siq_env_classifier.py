# SurfaceIQ module: ML environment classification (Prod/UAT/QA/Dev/Test/Sandbox) of every web asset
from bbot.modules.base import BaseModule

from surfaceiq.bbot_bridge import http_event_to_obs
from surfaceiq.engines import environment


class siq_env_classifier(BaseModule):
    watched_events = ["HTTP_RESPONSE"]
    produced_events = ["FINDING"]
    flags = ["passive", "safe", "surfaceiq"]
    meta = {
        "description": "SurfaceIQ: Naive-Bayes environment classifier; flags non-production systems exposed to the internet",
        "author": "SurfaceIQ team",
        "created_date": "2026-12-09",
    }
    per_host_only = True

    async def filter_event(self, event):
        # judge the page itself, not the redirect to it (BBOT applies per_host_only only after this accepts)
        status = event.data.get("status_code") or 0
        if 300 <= status < 400:
            return False, f"redirect ({status})"
        return True

    async def handle_event(self, event):
        env = environment.classify(http_event_to_obs(event))
        if not env["non_prod_exposed"]:
            return
        await self.emit_event(
            {"host": str(event.host), "name": f"{env['environment']} environment exposed", "severity": "MEDIUM",
             "confidence": "HIGH" if env["confidence"] >= 0.8 else "MEDIUM" if env["confidence"] >= 0.5 else "LOW",
             "url": event.data.get("url"),
             "description": f"Classified as {env['environment']} ({env['confidence']:.0%}); drivers: {', '.join(env['drivers'])}"},
            "FINDING", parent=event, tags=[f"env-{env['environment'].lower()}"],
            context=f"{{module}} classified {event.host} as {env['environment']}",
        )
