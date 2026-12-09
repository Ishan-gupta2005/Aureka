# SurfaceIQ output module: writes the scan as NDJSON for the SurfaceIQ platform and (optionally) pushes it
# to the platform API so the dashboard updates when the scan finishes.
import json
from contextlib import suppress
from pathlib import Path

from bbot.core.config.models import BaseModuleConfig, Field
from bbot.modules.output.base import BaseOutputModule


class surfaceiq(BaseOutputModule):
    watched_events = ["*"]
    meta = {"description": "Send scan results to the SurfaceIQ platform", "author": "Team Kaali Topi", "created_date": "2026-12-09"}

    class Config(BaseModuleConfig):
        output_file: str = Field("", description="Output NDJSON file")
        api_url: str = Field("", description="SurfaceIQ platform URL, e.g. http://localhost:8090 (optional)")

    _preserve_graph = True

    async def setup(self):
        self._prep_output_dir("surfaceiq.ndjson")
        self.api_url = self.config.get("api_url", "")
        return True

    async def handle_event(self, event):
        self.file.write(json.dumps(event.json()) + "\n")
        self.file.flush()

    async def cleanup(self):
        if getattr(self, "_file", None) is not None:
            with suppress(Exception):
                self.file.close()

    async def report(self):
        self.info(f"SurfaceIQ scan saved to {self.output_file}")
        if not self.api_url:
            return
        # Send the events themselves (not a file path) so the platform can run on another machine or outside WSL.
        body = Path(self.output_file).read_text(encoding="utf-8")
        targets = sorted(str(t) for t in self.scan.target.seeds.inputs) if hasattr(self.scan.target, "seeds") else []
        params = {"target": targets[0]} if len(targets) == 1 else None
        r = await self.helpers.request(f"{self.api_url.rstrip('/')}/api/ingest", method="POST", body=body,
                                       params=params, headers={"Content-Type": "application/x-ndjson"}, timeout=120)
        if r is not None and getattr(r, "status_code", 0) == 200:
            self.success(f"SurfaceIQ platform analysed the scan: {r.json().get('summary')}")
        else:
            self.warning(f"SurfaceIQ platform at {self.api_url} did not accept the scan "
                         f"(HTTP {getattr(r, 'status_code', 'no response')}): {getattr(r, 'text', '')[:200]}")
