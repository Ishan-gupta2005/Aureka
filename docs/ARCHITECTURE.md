# SurfaceIQ: architecture

```
seed domain ──► Scan engine (engine/: BBOT 3.1.0 fork, `surfaceiq` CLI)
                  passive sources, plus one page load and TLS certificate per host (light profile)
                  SurfaceIQ modules: siq_fingerprint · siq_cve_intel · siq_env_classifier
                                     siq_supply_chain · siq_api_docs
                  output module `surfaceiq` ── NDJSON ──►
                Intelligence platform (surfaceiq/: Python + FastAPI, port 8090)
                  bbot_bridge → attribution · environment · API inventory · technology + CVE applicability
                  · exposures · third parties · risk · graph + attack paths · change diff · history
                  + threat intel · supply-chain intel · local AI review · workflow + audit
                  ──► /api/result ──► Console (frontend/: React + Vite + Tailwind, port 3100)
```

Everything runs on one machine. The scan engine needs Linux or WSL; the platform and console run anywhere. The public demo (https://surfaceiq-demo.vercel.app) is a static build of the console with a bundled copy of the analysis, so no scanner is exposed on the internet.

## Scan profiles

| Profile | What it does | Use it on |
|---|---|---|
| `surfaceiq-passive.yml` | Public records only: certificate logs, passive DNS, archives, app stores, DNS lookups. No web requests to the target. | Any authorised domain |
| `surfaceiq-light.yml` | Passive, plus one page load and one TLS handshake per host at one request a second, with an identifying User-Agent | Real targets with permission |
| `surfaceiq-lab.yml` | Active checks (API documents, GraphQL, directory listings) | Domains you own only |

The API refuses any domain that isn't in `AUTHORISED_TARGETS`, and audits the refusal.

## Where the AI is

| Piece | Kind | Code |
|---|---|---|
| Attribution | Logistic model over 9 signals (certificate org and SANs, analytics IDs, favicon, ASN, registrant, DNS links…) | `surfaceiq/engines/attribution.py` |
| Environment | Naive Bayes over host name position, title, headers and certificate | `surfaceiq/engines/environment.py` |
| CVE applicability | Version range × detection confidence × preconditions × distro backports, with a written reason | `surfaceiq/engines/vulns.py` |
| AI analyst | Local LLM (Ollama, default `qwen3.5:2b`) giving a second opinion with cited evidence; a rule engine answers when the model is offline | `ai/analyst`, `surfaceiq/ai_enrich.py` |
| Look-alike classifier | Scores domains imitating the organisation (homoglyphs, brand and urgency words, favicon reuse) | `ai/lookalike` |
| Evaluation | Recall, precision, false positives and rule baselines against an answer key | `ai/eval` |

No scan data is sent to a third-party AI service.

## Repository map

| Path | What it is |
|---|---|
| `engine/` | BBOT fork (AGPL-3.0, upstream commit `806554d`): `surfaceiq` CLI and banner, the `siq_*` modules, the `surfaceiq` output module and the scan profiles in `bbot/presets/` |
| `surfaceiq/engines/` | Attribution, environment, technology detection, CVE applicability, API inventory, exposures, third parties, risk, graph, change diff, finding merge and validation states |
| `surfaceiq/intel/` | CVE knowledge base, threat intelligence (look-alikes, phishing feeds, ransomware leak sites), supply-chain intelligence (vendor KEV records, OSV.dev, npm) |
| `surfaceiq/pipeline.py` | Runs every engine on the fictional demo bank → `data/result.json` |
| `surfaceiq/livescan.py`, `bbot_bridge.py` | Turns an engine scan into a full analysis, with per-domain history in `data/live/<domain>/` (git-ignored) |
| `surfaceiq/server.py` | FastAPI: results, findings, scans, ingest, sources, discovery (allow-listed), workflow, audit and exports |
| `surfaceiq/ops.py` | Analyst workflow, audit trail, roles, CSV / CEF / Jira / ServiceNow exports |
| `surfaceiq/history.py`, `scheduler.py` | First and last seen, new assets in 48 h, scheduled re-scans |
| `surfaceiq/ai_enrich.py` | Runs the AI analyst over a result and caches its answers |
| `ai/` | AI services (analyst, look-alike classifier, evaluation) and their contracts in [CONTRACTS.md](CONTRACTS.md) |
| `frontend/` | Web console. Pages: Dashboard, Engine & Scans, Assets, Attack Graph, API Inventory, Risk Queue, CVE Intelligence, Threat Intelligence, Supply Chain, Change Monitoring, Reports |
| `lab/estate/` | Our test bank ("Perimeter Bank") deployed on a domain we own; answer key in `data/test_estate/ground_truth.json` ([TEST_ESTATE.md](TEST_ESTATE.md)) |
| `data/` | Demo inputs (`data/demo/`), intel caches, the demo result |
| `tools/` | Demo-data generators, intel refresh, engine replay, video recorder and its assets |
| `tests/`, `ai/tests/` | Platform and AI tests; engine module tests live in `engine/bbot/test/.../test_module_siq_*.py` |

## Development notes

- **Windows:** use WSL for the engine. If pytest crashes loading an unrelated global plugin, set `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1`.
- **WSL DNS:** if lookups fail inside WSL, point `/etc/resolv.conf` at a public resolver; `wsl --shutdown` restores the default.
- **Vite proxy:** it matches `^/api/` only. A plain `/api` prefix also catches the `/apis` page route.
- **Attack graph:** `nodes` and `edges` in `GraphCanvas.jsx` must stay memoised, or the graph re-renders forever.
- **BBOT 3 events:** HTTP response bodies are not on `event.data`; the bridge reads them from the `surfaceiq` output module's NDJSON.
