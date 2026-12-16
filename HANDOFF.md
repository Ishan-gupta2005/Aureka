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
| `docs/WEBINAR_2026-12-14.md` | Bank's UC4 explainer webinar: key requirements + full transcript |
| `docs/CONTRACTS.md`, `ai/` | Input/output contracts and sample fixtures for the decoupled AI services (GitHub issues #1–#4) |
| `docs/TEST_ESTATE.md` | Fake bank on `ishan-gupta.dev` with a known answer key; which scan profile to use where |
| `engine/bbot/presets/surfaceiq-passive.yml` / `surfaceiq-lab.yml` | Passive-only profile (safe for the real AU Bank seed) / active lab profile (our own domains only) |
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
8. The deck's "AUREKA · AU Small Finance Bank · UC4" header is text only, with no logos used. Team names are now correct: Ishan Gupta, Parv Mittal, Aniket Chawardol, Priyansh Kumar.

## 5. Next phase: after the 2026-12-14 webinar (START HERE)

**Status (2026-12-14):** the idea-phase submission is pushed (deck v5, video, screenshots). The bank's webinar changed the goal: the final product must run on **AU Bank's real public estate from a single seed domain**, and discovery is scored as **coverage %** against the bank's own asset list. Notes and full transcript: [docs/WEBINAR_2026-12-14.md](docs/WEBINAR_2026-12-14.md).

**Decided 2026-12-17:** passive-only on the real AU Bank seed now (`surfaceiq-passive` profile); full and active testing on our own `ishan-gupta.dev` test estate first; local models only (Ollama; AWS account is on the free plan, which blocks Bedrock); threat intel is the headline. One teammate builds the AI services in `ai/` from GitHub issues #1–#4; two teammates update the PPT; ~4 days to the next deadline.

**Still waiting on:** `Bank_EASM_Product_Roadmap.docx`, which HackerEarth will share. When it arrives:
1. Save it as `docs/Bank_EASM_Product_Roadmap.docx`.
2. Read its sections 3 (capability maturity), 4 (evaluation gates), 5 (success measures) and 6 (guardrails). Update this plan to match.
3. Confirm the **authorised scope** in writing: the exact seed domain, and whether active validation is allowed.
4. **Do not scan any real AU Bank asset before step 3.** Until then, build and test on a domain or lab we own.

### Gap analysis against the webinar

| Phase | Ask | SurfaceIQ today | Work needed |
|---|---|---|---|
| 0–1 Discover | Seed domain → all assets, including APKs and cloud; coverage % | Passive engine; only ever run on synthetic data | **Real engine run** (see known gap 1). Make recall as high as possible: CT logs, passive DNS, permutations, favicon/analytics pivots, APK and mobile-API discovery. Scope allow-list |
| Continuous | Rescan every 1–2 days; "new in last 2 days"; AI provenance note per new asset | Hash-based scan diff; no scheduler | Scheduler (port CloudSecure Celery Beat, or APScheduler); dashboard panel; provenance field on assets |
| 2 Fingerprint | Versions → CVEs, API type, misconfigurations, ports | `siq_fingerprint`, CVE applicability (13-CVE knowledge base) | Merge engine findings (known gap 2); grow the CVE knowledge base; misconfiguration checks as rules |
| 3 Supply chain | SaaS tenants (`au.<vendor>.com` + logo), vendor misconfigs, compromised libraries | Vendor mapping, script and CNAME vendors | **Logo/favicon matching** as an attribution signal; per-vendor misconfiguration checks; JS library → OSV/advisory mapping |
| 4 Threat intel (**new**) | Leaked credentials and assets on the dark web, IOCs (panel is "really interested") | **Built 2026-12-17:** `surfaceiq/intel/threat.py` + console page (look-alikes, brand phishing URLs, ransomware leak-site claims). Real-target output stays in ignored `data/live/<domain>/threat_intel.json`; treat real claims as sensitive and never commit them | New `threat_intel` engine and page. Lawful sources only; matches are leads until corroborated; keep source, timestamp and confidence |
| 5 Safe exploitation (**new**) | AI validates a finding with one harmless proof, then stops | None | Port CloudSecure's `active_validator.py` pattern (see below). Demo **only** on our own DVWA / Juice Shop lab |
| 6 Validate | Precision and recall, FP/FN, coverage, freshness, explainability | CVE suppression with reasons | Evaluation harness on a lab with a known asset list; confidence shown everywhere |
| LLM | Explanations, triage, provenance | None | **Bedrock (ap-south-1) or a local Hugging Face/Ollama model only.** No direct third-party API that keeps data. Deterministic fallback |

**Operating rules from the bank.** Scans must be throttled and human-like, or the team gets blocked. Exploitation never deletes or disrupts anything.

### Team split (2 people)

| Recon and security | AI and platform |
|---|---|
| Phases 0–2: real engine run, discovery recall, throttling, scope allow-list | Scheduler, "new assets" panel, change alerts |
| Phase 3: logo attribution, SaaS misconfigs, library supply chain | Phase 4: threat-intel engine and page |
| Phase 5: safe validator + vulnerable lab | LLM layer (Bedrock/local): provenance notes, explanations, triage |
| | Phase 6: evaluation harness and metrics in the UI |

Agree the data contract first: the NDJSON event shape and the `result.json` schema.

### Reuse from CloudSecure (`D:\Interview Prep\Cloud-Secure`)

Already reused: `common/hashing.py`, `common/throttle.py`, and the React UI. Do **not** copy its `.env`.

| File | Use |
|---|---|
| `backend-fastapi/worker/jobs/rule_engine/active_validator.py` | Safe-probe pattern: read-only, tagged, 5 s timeout, 1 probe per resource per scan, 20 per minute, true/false-positive classification. Becomes `surfaceiq/engines/validator.py` with HTTP probes (Phase 5 + FP reduction) |
| `backend-fastapi/worker/celery_app.py` (`beat_schedule`) | Periodic scans for continuous monitoring |
| `backend-fastapi/worker/jobs/inventory/config_drift.py` | "What changed" logic |
| `backend-fastapi/worker/jobs/rule_engine/` (OPA/Rego) + RBI/DPDP mapping | Exposure and misconfiguration rules mapped to RBI guidelines |
| `backend-fastapi/worker/jobs/attack_engine/`, `app/services/gds_service.py` | Neo4j attack paths (shortest path from the internet) if networkx stops scaling |
| `IaC_backend/app/services/ai_service.py` (Sarvam AI) | Indian LLM option. Check its data-retention terms first; Bedrock Mumbai is the safer default |

### Still open from the prototype phase
- Register or own a test domain, then do the real engine run and fix `siq_*.handle_event` (known gap 1).
- Merge engine `FINDING`/`TECHNOLOGY` events into the risk queue (known gap 2).
- CMDB/API-catalogue import for live domains, and engine module tests.
- Packaging: `docker-compose.yml` (engine + API + console).
- Retire the V1 dashboard at `/`; SSO/RBAC; SIEM export.

## Before making the repo public (planned 2026-12-20)

The repo is private until then; the submission's Repository URL stays blank until it's public.

- [ ] Remove `docs/WEBINAR_2026-12-14.md`: it's the bank's own webinar transcript.
- [ ] Trim `HANDOFF.md` to a public-facing status: drop team task splits, AWS/account notes and internal planning.
- [ ] Close or delete the internal task issues (#1–#4), or check their text is fine to publish.
- [ ] Confirm no real AU Bank scan output is tracked: `git ls-files | grep -i aubank` should return docs only. `data/live/` is ignored, and screenshots are kept in `D:\Desktop\Aureka_PPT_assets` outside the repo.
- [ ] Rerun the secret scan: `git grep -nIE "AKIA[0-9A-Z]{16}|ghp_|gho_|sk-|PRIVATE KEY"`.
- [ ] Keep the engine's AGPL-3.0 `LICENSE` and BBOT credit, and add a top-level LICENSE note for our code.
- [ ] Old commits stay visible once public; anything sensitive in history needs a rewrite first.
- [ ] Then: GitHub → Settings → General → Change visibility → Public, and add the URL to the submission.

## 6. Environment gotchas (original dev machine)

- **Windows + Git Bash + PowerShell.** The global Python 3.13 numpy segfaults, so avoid importing it, and set `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1` for pytest.
- **WSL DNS.** The WSL DNS proxy was down. `/etc/resolv.conf` was pointed at 1.1.1.1/8.8.8.8 (backup at `/etc/resolv.conf.siq-backup`); `wsl --shutdown` restores the default.
- **Vite proxy.** It matches `^/api/` only. A plain `/api` prefix also swallowed the `/apis` page route.
- **`GraphCanvas.jsx`.** `nodes` and `edges` must stay memoised; an unmemoised array caused an infinite render loop.
- **pptxgenjs.** Lines need non-negative width and height (use `beginArrowType` for leftward arrows), or PowerPoint refuses the file.
