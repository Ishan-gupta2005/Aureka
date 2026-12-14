# SurfaceIQ: setup guide

How to get SurfaceIQ running on your own machine. The demo uses a fictional bank (`nimbussfb.example`), so nothing here scans a real system.

## 1. Prerequisites

| Tool | Version | Needed for |
|---|---|---|
| Git | any recent | cloning |
| Python | 3.10 or newer (tested on 3.13) | API and analysis pipeline |
| Node.js | 18 or newer (tested on 24) | web console, deck |
| WSL Ubuntu (Windows) or Linux/macOS | Python 3.12 | **optional:** the `surfaceiq` scan engine |

## 2. Clone

```bash
git clone https://github.com/Ishan-gupta2005/Aureka.git
cd Aureka
```

## 3. Run the demo console (most people only need this)

You need two terminals, both opened in the repo root.

**Terminal 1: API (port 8090)**

```bash
python -m venv .venv
# Windows:   .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
pip install -e .
python -m uvicorn --app-dir . surfaceiq.server:app --port 8090
```

**Terminal 2: web console (port 3100)**

```bash
npm --prefix frontend install
npm --prefix frontend run dev
```

Open http://localhost:3100, click **Open Console**, then **Enter demo console**. The login is a prototype placeholder, and no credentials are needed.

The console proxies `/api/*` to `http://127.0.0.1:8090`. To point it at another API, set `VITE_PROXY_TARGET` before `npm run dev`. If the API is down, the console falls back to the bundled `frontend/public/demo-result.json`.

## 4. Regenerate the demo data (optional)

```bash
python tools/make_demo_data.py        # synthetic bank: 2 scans, CMDB, API catalogue, cloud inventory
python tools/refresh_intel.py         # optional: re-pull CVSS / EPSS / KEV into data/intel_cache.json (needs internet)
python -m surfaceiq.pipeline          # run all engines -> data/result.json
python tools/make_engine_replay.py    # engine console log shown on the Engine & Scans page
```

Then copy `data/result.json` to `frontend/public/demo-result.json` so the bundled fallback matches.

## 5. Run the tests

```bash
python -m pytest tests/test_ingest.py
```

All 6 tests should pass. If pytest crashes while loading an unrelated global plugin, set `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1` first (PowerShell: `$env:PYTEST_DISABLE_PLUGIN_AUTOLOAD=1`).

## 6. The scan engine (optional, Linux or WSL only)

`engine/` is our fork of the open-source BBOT recon engine (AGPL-3.0), with four SurfaceIQ modules (`siq_*`) and a `surfaceiq` CLI. It doesn't run natively on Windows.

```bash
python3 -m venv ~/siq-venv
~/siq-venv/bin/pip install -e engine -e .
source ~/siq-venv/bin/activate
surfaceiq --help
```

Before the first real scan, run `sudo apt-get install p7zip-full libssl-dev`. **Only scan domains the team owns or has written permission to test.** Live-scan steps, WSL networking notes and the scope allow-list (`AUTHORISED_TARGETS`) are in [docs/LIVE_DEMO.md](docs/LIVE_DEMO.md).

## 7. Rebuild the deck (optional)

```bash
cd deck
npm install
NODE_PATH=./node_modules node build_deck_v5.js
```

This writes `deck/SurfaceIQ_Aureka_UC4.pptx` from `data/result.json` and the screenshots in `deck/shots/`. To get the PDF, export it from PowerPoint.

## 8. Re-record the demo video (optional)

Start the API and console (section 3) first. Then:

```bash
npm install --no-save playwright-core ffmpeg-static
node tools/record_video.js video_work video/SurfaceIQ_prototype_demo.mp4
```

This needs Google Chrome installed. `video_work/` and draft videos are git-ignored. Only `video/SurfaceIQ_demo_final.mp4` is tracked.

## 9. Repo map

| Path | What it is |
|---|---|
| `surfaceiq/` | Intelligence platform: FastAPI server, pipeline, engines (attribution, environment, APIs, CVE, supply chain, risk, graph, monitoring) |
| `frontend/` | React + Vite + Tailwind web console |
| `engine/` | Scan engine (BBOT fork + `siq_*` modules) |
| `data/` | Demo inputs (`data/demo/`), intel cache, pipeline output `result.json` |
| `tools/` | Demo data generators, intel refresh, engine replay, video recorder |
| `tests/` | Ingest tests + fixture scans of the fictional `siqlab.example` |
| `deck/` | Final deck (`SurfaceIQ_Aureka_UC4.pptx/.pdf`), its build script, screenshots; old versions in `deck/archive/` |
| `video/` | Final demo video |
| `docs/` | Live-demo guide and video script |
| `web/` | Legacy V1 dashboard (served by the API at `/`), superseded by `frontend/` |

## 10. Common problems

- **Port 3100 or 8090 already in use:** stop the other process, or change `server.port` in `frontend/vite.config.js` / `--port` for uvicorn. If you change the API port, also set `VITE_PROXY_TARGET`.
- **Console shows data but "Re-run analysis" fails:** the API isn't running. Start terminal 1.
- **`surfaceiq` not found:** activate `~/siq-venv` first.
- **Git warns about LF/CRLF on Windows:** this is harmless.
