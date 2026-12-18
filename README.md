# SurfaceIQ — External Attack Surface & Supply-Chain Intelligence (AU Bank Aureka · UC4)

Passive EASM prototype: discovers and attributes a bank's internet-facing assets, classifies environments,
inventories APIs, detects technologies, maps CVEs (with NVD CVSS, FIRST EPSS, CISA KEV and an applicability
model that cuts false positives), maps third-party supply-chain dependencies, ranks everything with an
explainable 0-100 risk score, draws an attack-surface graph and diffs every scan against the previous one.

> **Demo data is fictional.** "Nimbus Small Finance Bank" on `nimbussfb.example` (RFC 2606 reserved domain).
> No real AU Bank asset was scanned. Live discovery (`/api/discover`) only runs for domains listed in
> `AUTHORISED_TARGETS`, and is passive: CT logs, public DNS, one TLS handshake and one HTTPS GET per host.

## Submission

- Deck: [deck/SurfaceIQ_Aureka_UC4.pdf](deck/SurfaceIQ_Aureka_UC4.pdf) (`.pptx` alongside)
- Prototype video: [video/SurfaceIQ_demo_final.mp4](video/SurfaceIQ_demo_final.mp4)
- Screenshots: [deck/shots/](deck/shots/)

## Run

Full setup for teammates (console, engine, deck, video): **[SETUP.md](SETUP.md)**. Quick start:

```
pip install -r requirements.txt
python tools/make_demo_data.py         # synthetic bank: 2 scan snapshots + CMDB + API catalogue + cloud inventory
python tools/refresh_intel.py          # optional: re-pull CVSS/EPSS/KEV (cached in data/intel_cache.json)
python -m surfaceiq.pipeline           # run all engines -> data/result.json
uvicorn surfaceiq.server:app --port 8090    # API (+ legacy dashboard) at http://localhost:8090
npm --prefix frontend install && npm --prefix frontend run dev   # web console at http://localhost:3100
```

Deck: `deck/build_deck_v5.js` → `deck/SurfaceIQ_Aureka_UC4.pptx` (`npm install` in `deck/`, then
`NODE_PATH=./node_modules node build_deck_v5.js`). Older decks are in `deck/archive/`.

## Map to the bank's roadmap

| Phase / workstream | What SurfaceIQ does | Where |
|---|---|---|
| 0 Scope & foundations | Authorised-scope allow-list; passive-only profile for real targets, a separate lab profile for estates we own; evidence on every finding | `engine/bbot/presets/surfaceiq-*.yml`, `AUTHORISED_TARGETS` |
| 1 Discover & inventory | Certificate logs, passive DNS, archives, app stores; attribution model (9 signals); environment classifier with hostname-position features | `engine/`, `engines/attribution.py`, `engines/environment.py` |
| 1 / B Web & API intelligence | OpenAPI / WSDL / GraphQL discovery, authenticated JSON APIs, internal endpoints exposed in public docs | `engine/bbot/modules/siq_api_docs.py`, `engines/apis.py` |
| 2 Fingerprint & assess | Versions from headers, scripts and banners; CVE applicability (range, preconditions, backports) with written reasons | `siq_fingerprint`, `engines/techdetect.py`, `engines/vulns.py` |
| 3 / D / E Supply chain & vendors | Vendors from DNS records and page scripts, attack paths; vendor KEV record by product; library advisories, malicious packages, outdated versions and licences | `engines/thirdparty.py`, `intel/supply.py` |
| 4 / F Threat intelligence | Look-alike domains (DNS only), brand phishing URLs, ransomware leak-site claims, each kept as a lead with source, time and confidence | `intel/threat.py` |
| 5 / G Prioritise & operate | Explainable 0–100 risk score, duplicate merging, validation state, analyst workflow, audit trail, CSV / SIEM (CEF) / Jira / ServiceNow exports | `engines/risk.py`, `engines/engine_findings.py`, `ops.py` |
| 6 / H Validate & AI | Evaluation harness with rule baselines; local LLM analyst and look-alike classifier with rule fallback | `ai/eval`, `ai/analyst`, `ai/lookalike`, `ai_enrich.py` |
| Continuous monitoring | Scheduled re-scans, first/last-seen history, new-asset view, change diff | `scheduler.py`, `history.py`, `engines/monitor.py` |

Scorecard on our own test estate: [docs/EVALUATION.md](docs/EVALUATION.md).

## Honest status

| Piece | Status |
|---|---|
| Engine, analysis platform, console | Working end to end on real scans of our own test estate and passive scans of AU Bank's public domain |
| Discovery quality | 8/9 assets of a known estate found from the bare domain (including both hidden ones), 100% precision |
| CVSS / EPSS / KEV, vendor KEV, library advisories | Real data from NVD, FIRST, CISA, OSV.dev and npm, cached |
| AI | Local models only (Ollama). Rule engines answer when the model is offline, and say so |
| Active checks on AU Bank | Not run: waiting for written authorisation of the scope |
| CMDB / API catalogue | Not available to us: shadow status shows as *unknown* rather than guessed |
| Access control | Prototype role headers and audit trail; production would put SSO and RBAC in front |
