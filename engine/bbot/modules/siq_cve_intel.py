# SurfaceIQ module: CVE intelligence with exploit context (NVD CVSS + FIRST EPSS + CISA KEV) and an
# applicability model that suppresses false positives instead of flooding analysts.
from bbot.modules.base import BaseModule

from surfaceiq.engines import vulns


def _sev(cvss):
    if cvss is None:
        return "MEDIUM"
    return "CRITICAL" if cvss >= 9 else "HIGH" if cvss >= 7 else "MEDIUM" if cvss >= 4 else "LOW"


class siq_cve_intel(BaseModule):
    watched_events = ["TECHNOLOGY"]
    produced_events = ["FINDING"]
    flags = ["passive", "safe", "surfaceiq"]
    meta = {
        "description": "SurfaceIQ: map fingerprinted versions to CVEs, enrich with CVSS/EPSS/KEV, judge applicability",
        "author": "Team Kaali Topi",
        "created_date": "2026-12-09",
    }

    async def setup(self):
        self.intel = vulns.load_intel()
        return True

    async def handle_event(self, event):
        cpe = (event.data.get("cpe") or "").split(":")
        if len(cpe) < 4:
            return
        tech = {"product": f"{cpe[2]}:{cpe[3]}", "version": cpe[4] if len(cpe) > 4 else None, "confidence": 0.9,
                "category": "", "evidence": [event.data.get("technology")]}
        for v in vulns.judge({"host": str(event.host)}, [tech], self.intel):
            if v["suppressed"]:
                self.verbose(f"suppressed {v['cve']} on {event.host}: {v['reasoning'][-1]}")
                continue
            kev = " [CISA KEV: known exploited]" if v["kev"] else ""
            epss = f" EPSS {v['epss']:.2%}." if v.get("epss") is not None else ""
            await self.emit_event(
                {"host": str(event.host), "name": f"{v['cve']} ({v['verdict']})", "severity": _sev(v["cvss"]),
                 "confidence": "HIGH" if v["verdict"] == "applies" else "MEDIUM" if v["verdict"] == "likely" else "LOW",
                 "cves": [v["cve"]], "url": event.data.get("url"),
                 "description": f"{v['title']}. CVSS {v['cvss']}.{epss}{kev} Applicability {v['applicability']:.0%}: "
                                + "; ".join(v["reasoning"])},
                "FINDING", parent=event,
                context=f"{{module}} judged {v['cve']} as {v['verdict']} for {event.data.get('technology')}",
            )
