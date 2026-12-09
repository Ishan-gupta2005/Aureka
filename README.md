# SurfaceIQ — External Attack Surface & Supply-Chain Intelligence (AU Bank Aureka · UC4)

Passive EASM prototype: discovers and attributes a bank's internet-facing assets, classifies environments,
inventories APIs, detects technologies, maps CVEs (with NVD CVSS, FIRST EPSS, CISA KEV and an applicability
model that cuts false positives), maps third-party supply-chain dependencies, ranks everything with an
explainable 0-100 risk score, draws an attack-surface graph and diffs every scan against the previous one.

> **Demo data is fictional.** "Nimbus Small Finance Bank" on `nimbussfb.example` (RFC 2606 reserved domain).
> No real AU Bank asset was scanned. Live discovery (`/api/discover`) only runs for domains listed in
> `AUTHORISED_TARGETS`, and is passive: CT logs, public DNS, one TLS handshake and one HTTPS GET per host.

## Run

```
pip install -r requirements.txt
python tools/make_demo_data.py         # synthetic bank: 2 scan snapshots + CMDB + API catalogue + cloud inventory
python tools/refresh_intel.py          # optional: re-pull CVSS/EPSS/KEV (cached in data/intel_cache.json)
python -m surfaceiq.pipeline           # run all engines -> data/result.json
uvicorn surfaceiq.server:app --port 8090    # dashboard at http://localhost:8090
python tools/build_static.py           # or: self-contained dist/dashboard.html (no server)
```

Deck: `deck/build_deck.js` → `deck/SurfaceIQ_AU_Bank_Aureka_UC4.pptx` (`npm install` in `deck/`, then
`NODE_PATH=./node_modules node build_deck.js`).

## Map to UC4 tasks

| Task | Module |
|---|---|
| 1 Discovery & attribution | `collectors/live.py`, `engines/attribution.py` (logistic model, 9 signals, shadow vs CMDB, look-alikes) |
| 2 Environment & API inventory | `engines/environment.py` (Naive Bayes), `engines/apis.py` (REST/SOAP/GraphQL, auth, catalogue diff) |
| 3 Tech & CVE | `engines/techdetect.py`, `engines/vulns.py`, `intel/cve_kb.py`, `tools/refresh_intel.py` |
| 4 Third parties | `engines/thirdparty.py` (CNAME/NS/MX/SPF/TXT/scripts, vendor risk, attack paths) |
| 5 Risk & monitoring | `engines/risk.py`, `engines/monitor.py` (reuses CloudSecure `common/hashing.py`) |
| 6 Dashboard & graph | `engines/graph.py` (networkx), `web/index.html` (vis-network) |

## Honest status

| Piece | Status |
|---|---|
| All engines, risk scoring, graph, change diff, dashboard | Implemented, run on synthetic data |
| CVSS / EPSS / KEV values | Real, fetched live from NVD, FIRST, CISA |
| Live passive collector | Implemented, minimally tested; ports/ASN need a passive-scan feed (e.g. Shodan/Censys) |
| ML models | Hand-initialised weights / small seed corpus; designed to retrain from analyst feedback |
| LLM triage | Planned (not in prototype) |
| Reused from CloudSecure | `common/hashing.py`, `common/throttle.py` (copied unchanged), backoff pattern |
