# SurfaceIQ: setup guide

How to get SurfaceIQ running on your own machine. The demo uses a fictional bank (`nimbussfb.example`), so nothing here scans a real system.

## 1. Prerequisites

| Tool | Version | Needed for |
|---|---|---|
| Git | any recent | cloning |
| Python | 3.10 or newer (tested on 3.13) | API and analysis pipeline |
| Node.js | 18 or newer (tested on 24) | web console |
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
python -m pytest tests ai/tests
```

All tests should pass. If pytest crashes while loading an unrelated global plugin, set `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1` first (PowerShell: `$env:PYTEST_DISABLE_PLUGIN_AUTOLOAD=1`).

## 6. The scan engine (optional, Linux or WSL only)

`engine/` is our fork of the open-source BBOT recon engine (AGPL-3.0), with five SurfaceIQ modules (`siq_*`) and a `surfaceiq` CLI. It doesn't run natively on Windows.

```bash
python3 -m venv ~/siq-venv
~/siq-venv/bin/pip install -e engine -e .
source ~/siq-venv/bin/activate
surfaceiq --help
```

Before the first real scan, run `sudo apt-get install p7zip-full libssl-dev`. **Only scan domains the team owns or has written permission to test.** Live-scan steps, WSL networking notes and the scope allow-list (`AUTHORISED_TARGETS`) are in [docs/LIVE_DEMO.md](docs/LIVE_DEMO.md).

## 6a. Local AI analyst (optional, recommended)

The AI services in `ai/` run fully locally. Without a model they fall back to their rule engines, and everything still works.

1. Install Ollama from https://ollama.com.
2. Pull the model: `ollama pull qwen3.5:2b`. It's about 2 GB and runs on a CPU-only laptop. To use a different model, set `SIQ_LLM_MODEL`.
3. Review a result with the AI analyst: `python -m surfaceiq.ai_enrich demo`, or `python -m surfaceiq.ai_enrich <live-domain>`. Answers are cached, so re-analysis never re-runs the model for an unchanged question.

## 6b. Threat intelligence, supply-chain intelligence, monitoring and evaluation

```bash
# threat intel for a domain: look-alikes (DNS only), phishing feeds, ransomware leak-site claims
python -m surfaceiq.intel.threat <domain> --brand "<brand name>" --out data/live/<domain>/threat_intel.json
# vendor KEV records + library advisories (needs internet; results cached in data/intel/)
python -m surfaceiq.intel.supply refresh data/result.json
# continuous monitoring: scan, analyse, threat intel and AI review every 24 h (engine in WSL on Windows)
python -m surfaceiq.scheduler --target <domain> --every 24h
# score a result against an answer key (recall, precision, false positives, rule baselines)
python -m ai.eval data/test_estate/ground_truth.json data/live/ishan-gupta.dev/result.json --md
```

Real-target outputs live in `data/live/` and are git-ignored. **Never commit real bank data.**

The API writes an audit trail to `data/audit.log`, and analyst workflow decisions to `data/workflow.json`; both are git-ignored. Write calls need the headers `X-SIQ-User` and `X-SIQ-Role: analyst`.

Engine module tests (in Linux/WSL): `cd engine && python -m pytest bbot/test/test_step_2/module_tests/test_module_siq_*.py`.

## 7. Re-record the demo video (optional)

Start the API and console (section 3) first. Then:

```bash
npm install --no-save playwright-core ffmpeg-static
node tools/record_video.js video_work video/SurfaceIQ_prototype_demo.mp4
```

This needs Google Chrome installed. Scene timing comes from `tools/video/pace.json`, and the voice-over is in [docs/VIDEO_SCRIPT.md](docs/VIDEO_SCRIPT.md). `video_work/` and draft videos are git-ignored. Only `video/SurfaceIQ_demo_final.mp4` is tracked.

## 8. Repo map

| Path | What it is |
|---|---|
| `surfaceiq/` | Intelligence platform: FastAPI server, pipeline, engines (attribution, environment, APIs, CVE, supply chain, risk, graph, monitoring) |
| `frontend/` | React + Vite + Tailwind web console |
| `engine/` | Scan engine (BBOT fork + `siq_*` modules) |
| `data/` | Demo inputs (`data/demo/`), intel cache, pipeline output `result.json` |
| `tools/` | Demo data generators, intel refresh, engine replay, video recorder |
| `ai/` | AI services: LLM analyst, look-alike classifier, evaluation harness |
| `lab/estate/` | Our test bank, deployed on a domain we own ([docs/TEST_ESTATE.md](docs/TEST_ESTATE.md)) |
| `tests/` | Platform tests + fixture scans of the fictional `siqlab.example` |
| `video/` | Final demo video |
| `docs/` | Architecture, evaluation, live-demo guide, test estate, AI contracts, video script, screenshots |

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## 9. Common problems

- **Port 3100 or 8090 already in use:** stop the other process, or change `server.port` in `frontend/vite.config.js` / `--port` for uvicorn. If you change the API port, also set `VITE_PROXY_TARGET`.
- **Console shows data but "Re-run analysis" fails:** the API isn't running. Start terminal 1.
- **`surfaceiq` not found:** activate `~/siq-venv` first.
- **Git warns about LF/CRLF on Windows:** this is harmless.
