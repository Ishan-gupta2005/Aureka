# SurfaceIQ: handoff

**Read this first.** It covers what was built, what is verified, what is not, and what to do next. It is written for a teammate (or a coding agent) picking the project up cold.

## 1. Context

- **Event:** AU Small Finance Bank's *Aureka* hackathon, **Use Case 4: External Attack Surface Management + third-party supply-chain intelligence.** The idea-phase submission is a PPT, plus screenshots and a prototype video.
- **Team:** Ishan Gupta, Parv Mittal, Aniket Chawardol, Priyansh Kumar (no team name). This team also built *CloudSecure*, a CSPM tool that wrapped open-source scanners (Prowler) behind its own CLI and UI. SurfaceIQ deliberately repeats that pattern: **fork a trusted open-source engine, rebrand its CLI, add our own intelligence modules, and put a CloudSecure-style console on top.**
- **What UC4 asks for:** six capabilities, all covered:
  1. discover and attribute assets
  2. classify environments and inventory APIs
  3. detect technologies and map CVEs
  4. third-party supply chain
  5. prioritise risk and monitor changes
  6. dashboard and graph

### Ground rules (keep them)

- **Passive-first, authorised targets only.** Never scan AU Bank or any third party without written permission. The demo uses a fictional bank, *Nimbus Small Finance Bank*, on `nimbussfb.example` (RFC 2606 reserved).
- **Don't overclaim.** Every number in the deck is either produced by the prototype or cited (see the references slide). Don't add unverified figures; CloudSecure's "350+ rules" and "70%" were dropped for that reason.
- **Licence.** The engine is a fork of **BBOT by Black Lantern Security, AGPL-3.0**. The engine folder and our `siq_*` modules must stay AGPL. BBOT is credited in the CLI banner and the deck; keep it that way.

## 2. Architecture

```
seed domain ──► SurfaceIQ Engine (engine/, BBOT 3.1.0 fork, `surfaceiq` CLI, preset `surfaceiq`)
                  passive sources + one GET per host + our modules:
                  siq_fingerprint · siq_cve_intel · siq_env_classifier · siq_supply_chain
                  output module `surfaceiq` ──POST NDJSON──►
                Intelligence Platform (surfaceiq/, Python + FastAPI, port 8090)
                  bbot_bridge → attribution · environment · API inventory · tech/CVE applicability
                  · exposures · third parties · risk · graph/attack paths · change diff
                  ──► /api/result ──► Console (frontend/, React + Vite + Tailwind, port 3100)
                Threat intel: NVD CVSS · FIRST EPSS · CISA KEV (cached in data/intel_cache.json)
```

### Repository map

| Path | What it is |
|---|---|
| `engine/` | BBOT fork, upstream commit `806554d`. Our changes are below. |
| `engine/bbot/cli.py`, `pyproject.toml`, `bbot/core/flags.py` | SurfaceIQ banner, `surfaceiq` entry point, `surfaceiq` flag |
| `engine/bbot/modules/siq_*.py` | Our 4 engine modules (they reuse `surfaceiq.engines.*`) |
| `engine/bbot/modules/output/surfaceiq.py` | Writes `surfaceiq.ndjson` and POSTs it to `/api/ingest` |
| `engine/bbot/presets/surfaceiq.yml` | Requires `safe` modules; excludes `invasive`, `loud`, `portscan` |
| `surfaceiq/engines/` | The models: `attribution.py` (logistic, 9 signals), `environment.py` (Naive Bayes), `techdetect.py`, `vulns.py` (CVE applicability), `thirdparty.py`, `exposures.py`, `risk.py`, `graph.py`, `monitor.py` |
| `surfaceiq/pipeline.py` | `analyse()`, `build(curr, prev, ctx)`, `run()` for the demo → `data/result.json` |
| `surfaceiq/livescan.py` | Live scans: ingest NDJSON → per-domain history in `data/live/<domain>/` → active source |
| `surfaceiq/bbot_bridge.py` | BBOT events → SurfaceIQ observations. BBOT 3 puts dict data under `data_json`. |
| `surfaceiq/server.py` | FastAPI: `/api/result`, `/api/findings`, `/api/scan`, `/api/ingest`, `/api/sources`, `/api/source`, `/api/discover` (allow-listed) |
| `surfaceiq/intel/cve_kb.py` | 13 CVEs with ranges, preconditions and priors; end-of-life data |
| `frontend/` | Fork of CloudSecure's React UI. Pages: Dashboard, Engine & Scans, Assets, Attack Graph, API Inventory, Risk Queue, CVE Intelligence, Supply Chain, Change Monitoring, Reports. |
| `tools/` | `make_demo_data.py` (synthetic bank), `refresh_intel.py`, `make_engine_replay.py` (console log + NDJSON), `make_bbot_fixture.py` (test scans built with BBOT's event classes) |
| `tests/` | `test_ingest.py` (6 tests) + `fixtures/siqlab_scan*.ndjson` (fictional `siqlab.example`) |
| `deck/build_deck_v5.js` | **Current deck** (15 slides, dark console style) → `deck/SurfaceIQ_Aureka_UC4.pptx/.pdf`. Older V1/V2 decks and scripts are in `deck/archive/`. |
| `tools/record_video.js` | Scripted, captioned screen recording of the console (1080p). Needs `playwright-core`, `ffmpeg-static` and Chrome. The submitted cut is `video/SurfaceIQ_demo_final.mp4`; drafts are git-ignored. |
| `deck/shots/` | Console screenshots used in the deck |
| `docs/LIVE_DEMO.md`, `docs/VIDEO_SCRIPT.md` | How to run a live demo; a 90-second video shot list |
| `web/index.html`, `dist/dashboard.html` | **Legacy V1 dashboard.** The API still serves it at `/`. Superseded by `frontend/`. |

## 3. How to run

```powershell
pip install -r requirements.txt; pip install -e .
```

```powershell
python -m uvicorn --app-dir . surfaceiq.server:app --port 8090
```

```powershell
npm --prefix frontend install; npm --prefix frontend run dev
```

Open http://localhost:3100, click **Open Console**, then **Enter demo console**. The demo login is prototype-only.

**Regenerate the demo:**

```powershell
python tools/make_demo_data.py; python -m surfaceiq.pipeline; python tools/make_engine_replay.py
```

Then copy `data/result.json` to `frontend/public/demo-result.json`. That bundled copy is the fallback when the API is down.

**Engine (WSL Ubuntu, Python 3.12):**

```bash
python3 -m venv ~/siq-venv && ~/siq-venv/bin/pip install -e engine -e .
surfaceiq --help
```

The first real scan needs `sudo apt-get install p7zip-full libssl-dev`; BBOT installs these core dependencies itself. Live-scan steps are in `docs/LIVE_DEMO.md`.

**Tests:**

```powershell
python -m pytest tests/test_ingest.py
```

On this Windows machine, add `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1` (the global numpy is broken).

**Deck:**

```bash
cd deck && npm install && NODE_PATH=./node_modules node build_deck_v5.js
```

The script strips the ZIP folder entries itself (PowerPoint 2010 needs that). Export the PDF from PowerPoint.

## 4. Status: verified vs not

**Verified**
- Demo pipeline: 26 hosts; 24 owned, 11 shadow, 1 look-alike; 5 non-prod exposed; 6 APIs (5 undocumented); 17 vendors; 23 CVE candidates → 5 suppressed, 10 KEV-applicable; 53 findings (10 P1); 8 changes → 7 new risks.
- All 10 console pages render, with no console errors.
- Engine in WSL: the `surfaceiq` CLI, banner, preset resolution, and imports of all 4 `siq_*` modules plus the output module.
- Live ingest over HTTP using BBOT-format scans:
  - full analysis, then a diff against the previous scan (caught a new dangling-CNAME host and a new third-party script)
  - out-of-scope refusal
  - switching between live and demo in the console
  - 6 pytest tests pass
- The deck validates and opens in PowerPoint 2010. The PDF is exported.

**Not verified / known gaps**
1. **No real engine scan has run end to end.** It is blocked on root-installed packages in WSL. The `siq_*` modules' `handle_event` paths have **never run inside a live BBOT scan**; only imports and the shared engine logic are tested. Highest-priority risk.
2. **The platform recomputes from raw HTTP_RESPONSE/DNS events.** Engine-side `FINDING`/`TECHNOLOGY` events (including BBOT's own `baddns`) are only counted, not merged into the risk queue.
3. **Engine & Scans log for the demo is a replay** (`tools/make_engine_replay.py`) of our module logic over synthetic observations. It is labelled that way in the docs; say so if a judge asks.
4. **Networking:** with WSL's default NAT, the engine can't reach a Windows-hosted API on `127.0.0.1`. Use mirrored networking or `curl` the NDJSON (see `docs/LIVE_DEMO.md`).
5. **Auth is demo-only** (hard-coded token from CloudSecure's `AuthContext`). There is no RBAC.
6. **No LLM features.** No API key was available. Any "AI analyst / triage summary" must be optional and labelled honestly.
7. `web/index.html` (V1) is still served at the API root and could confuse people. Retire it or redirect to the console.
8. **Unconfirmed deck details:**
   - the team-member names on the title slide were copied from the CloudSecure pitch
   - the "AUREKA · AU Small Finance Bank · UC4" header is text only, with no logos used

## 5. Next steps (in priority order)

1. **Real engine run.** On a machine with sudo:
   - install `p7zip-full libssl-dev`
   - register a cheap domain (or use one the team owns) with a few sub-domains
   - run `surfaceiq -t <domain> -p surfaceiq -om surfaceiq,json -c modules.surfaceiq.api_url=...`
   - fix whatever breaks in `siq_*.handle_event`, then record the live part of the video
2. **Merge engine findings into the platform.** Map `baddns` and `siq_*` FINDING events into `findings` (dedupe by host + type) instead of only counting them. Add tests using `tools/make_bbot_fixture.py`.
3. **Record the prototype video** using `docs/VIDEO_SCRIPT.md`. Final pass on the deck: names, wording, slide order.
4. **CMDB and API-catalogue import** for live domains: a small upload or edit UI that writes `data/live/<domain>/org.json`. This enables shadow-asset and shadow-API detection on live scans.
5. **Engine tests:** run each `siq_*` module through BBOT's module test harness (`bbot/test/test_step_2/module_tests/`).
6. **Packaging:** a `docker-compose.yml` (engine + API + console) and a scheduled-scan runner (cron / APScheduler) for continuous monitoring.
7. **Optional, clearly labelled LLM triage:** a summary per P1 finding generated *only* from the stored evidence, with a deterministic fallback when no API key is set.
8. **Production hardening:** SSO/RBAC, SIEM export, retire the V1 dashboard, more CVE knowledge-base coverage (currently 13 CVEs), an attribution feedback loop.

## 6. Environment gotchas (original dev machine)

- **Windows + Git Bash + PowerShell.** The global Python 3.13 numpy segfaults, so avoid importing it, and set `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1` for pytest.
- **WSL DNS.** The WSL DNS proxy was down. `/etc/resolv.conf` was pointed at 1.1.1.1/8.8.8.8 (backup at `/etc/resolv.conf.siq-backup`); `wsl --shutdown` restores the default.
- **Vite proxy.** It matches `^/api/` only. A plain `/api` prefix also swallowed the `/apis` page route.
- **`GraphCanvas.jsx`.** `nodes` and `edges` must stay memoised; an unmemoised array caused an infinite render loop.
- **pptxgenjs.** Lines need non-negative width and height (use `beginArrowType` for leftward arrows), or PowerPoint refuses the file.
