# SurfaceIQ module: third-party / supply-chain dependency discovery from DNS delegation, mail, SPF, TXT
# verification records and third-party scripts on pages (Magecart-style exposure on login pages).
import re

from bbot.modules.base import BaseModule

from surfaceiq.bbot_bridge import http_event_to_obs
from surfaceiq.engines.thirdparty import CATEGORY_RISK, MECHANISM, PROVIDERS


class siq_supply_chain(BaseModule):
    watched_events = ["DNS_NAME", "HTTP_RESPONSE"]
    produced_events = ["FINDING"]
    flags = ["passive", "safe", "surfaceiq"]
    meta = {
        "description": "SurfaceIQ: map vendors that serve, script, resolve or send mail for the organisation",
        "author": "SurfaceIQ team",
        "created_date": "2026-12-09",
    }
    scope_distance_modifier = 0

    async def setup(self):
        self.seen = set()
        return True

    async def _match(self, event, mech, value, login_page=False):
        for rx, src, vendor, cat in PROVIDERS:
            if src != mech or not re.search(rx, value):
                continue
            key = (str(event.host), vendor, mech)
            if key in self.seen:
                return
            self.seen.add(key)
            score = CATEGORY_RISK.get(cat, 0.5) * MECHANISM[mech][1] * (1.1 if login_page else 1.0)
            sev = "HIGH" if score >= 0.8 else "MEDIUM" if score >= 0.55 else "LOW"
            await self.emit_event(
                {"host": str(event.host), "name": f"Third-party dependency: {vendor}", "severity": sev, "confidence": "HIGH",
                 "description": f"{vendor} ({cat}) - {MECHANISM[mech][0]}{' on a login page' if login_page else ''}. Evidence: {mech} = {value}"},
                "FINDING", parent=event, tags=["supply-chain", f"vendor-{vendor.lower().replace(' ', '-')}"],
                context=f"{{module}} found {vendor} via {mech}",
            )

    async def handle_event(self, event):
        if event.type == "DNS_NAME":
            for rtype, mech in (("CNAME", "cname"), ("NS", "ns"), ("MX", "mx")):
                for v in await self.helpers.dns.resolve(event.host, rtype):
                    await self._match(event, mech, str(v).rstrip("."))
            for txt in await self.helpers.dns.resolve(event.host, "TXT"):
                txt = str(txt).strip('"')
                if txt.startswith("v=spf1"):
                    for inc in re.findall(r"include:(\S+)", txt):
                        await self._match(event, "spf", inc)
                else:
                    await self._match(event, "txt", txt)
        else:
            obs = http_event_to_obs(event)
            login = "login-form" in obs["http"]["body_markers"]
            for s in obs["http"]["scripts"]:
                if s.startswith("http"):
                    await self._match(event, "script", s, login)
