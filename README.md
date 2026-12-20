# SurfaceIQ: external attack surface and supply-chain intelligence

SurfaceIQ shows a bank its internet-facing estate the way an attacker sees it. From one seed domain it discovers and attributes assets, classifies environments, inventories APIs, fingerprints software versions, judges which CVEs really apply, maps vendors and software dependencies, watches for threats aimed at the bank, and ranks everything with an explainable 0–100 risk score. Every finding carries its evidence, a confidence score and a validation state (*observed*, *inferred* or *contradicted*).

Built by Team Perimeter Zero for AU Small Finance Bank's Aureka hackathon.

- **Live demo (fictional bank):** https://surfaceiq-demo.vercel.app → **Open Console** → **Enter demo console**
- **Demo video:** [video/SurfaceIQ_demo_final.mp4](video/SurfaceIQ_demo_final.mp4)
- **Screenshots:** [docs/screenshots/](docs/screenshots/)

![Dashboard](docs/screenshots/demo_dashboard.png)

## What it was tested on

| Target | How | Result |
|---|---|---|
| **Our own test bank** (`ishan-gupta.dev`, 9 assets with planted problems, known answer key) | Full lab profile | 8 of 9 assets found from the bare domain, 100% precision; environment 100% vs 25% for a keyword rule; 2 of 6 CVE matches correctly held back. Details: [docs/EVALUATION.md](docs/EVALUATION.md) |
| **A fictional bank** ("Nimbus SFB", `nimbussfb.example`) | Synthetic scans + CMDB | The full product, every finding shown in detail. This is the public demo |
| **AU Bank** (`aubank.in`, then `au.bank.in`) | Passive, plus one page load per host at 1 request/second | 326 assets across both domains, 126 live sites, the move to RBI's `.bank.in` registry; 46 version-matched CVE candidates, none raised without an exact version. No API probing, port scans or exploitation |

Real-target output stays local (`data/live/` is git-ignored).

## What's inside

| Capability | What SurfaceIQ does |
|---|---|
| Scope & safety | Authorised-scope allow-list enforced by the API; passive, light and lab scan profiles; every refusal audited |
| Discover & inventory | Certificate logs, passive DNS, archives, app stores; attribution model (9 signals); environment classifier |
| Web & API | OpenAPI / WSDL / GraphQL discovery; internal endpoints exposed in public documentation |
| Fingerprint & assess | Versions from headers, scripts and banners; CVE applicability (range, preconditions, backports) with written reasons; CVSS, EPSS, CISA KEV |
| Supply chain | Vendors from DNS and page scripts with attack paths; vendor KEV record by product; library advisories (OSV.dev), outdated versions and licences |
| Threat intelligence | Look-alike domains (DNS only), brand phishing URLs, ransomware leak-site claims, each kept as a lead with source, time and confidence |
| Prioritise & operate | 0–100 risk score, duplicate merging, validation states, analyst workflow, audit trail, board PDF report, CSV / SIEM (CEF) / Jira / ServiceNow exports |
| AI | Local LLM analyst (Ollama) with cited evidence and a rule fallback; look-alike classifier; evaluation against rule baselines |
| Continuous monitoring | Scheduled re-scans, first and last seen, new assets in 48 h, change diff |

How it fits together, and where each piece lives: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run it

```bash
pip install -r requirements.txt && pip install -e .
python -m uvicorn --app-dir . surfaceiq.server:app --port 8090      # API
npm --prefix frontend install && npm --prefix frontend run dev        # console at http://localhost:3100
```

Then open http://localhost:3100 → **Open Console** → **Enter demo console**. The scan engine (Linux/WSL), the local AI analyst, tests and live scans are covered in **[SETUP.md](SETUP.md)**.

**Only scan domains you own or have written permission to test.**

## Limitations

- Without the bank's CMDB and API catalogue, shadow-asset status shows as *unknown* rather than guessed.
- Passive discovery misses names with no public trace (on our test bank, a mail-only host).
- On AU Bank only passive collection and one rate-limited page load per host were run; deeper checks wait for written authorisation.
- Access control is prototype-grade (role headers plus an audit trail); production would add SSO and RBAC.

## Licence

AGPL-3.0 ([LICENSE](LICENSE)). The scan engine in `engine/` is a fork of [BBOT](https://github.com/blacklanternsecurity/bbot) by Black Lantern Security, also AGPL-3.0.
