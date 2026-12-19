# Prototype Phase submission (copy into the form)

Every claim below is backed by the code or `docs/EVALUATION.md`. Don't add a claim we can't show.

## Title

SurfaceIQ: AI-Assisted External Attack Surface & Supply-Chain Intelligence for AU Bank

## Description

**SurfaceIQ shows AU Bank its internet-facing estate the way an attacker sees it, and says how sure it is.** From one seed domain it discovers and attributes assets, classifies environments, inventories APIs, fingerprints software versions, judges which CVEs really apply, maps vendors and software dependencies, watches for threats aimed at the bank, and ranks everything with an explainable 0–100 risk score. Every finding carries its evidence, a confidence score and a validation state: *observed*, *inferred* or *contradicted*.

**Proved on our own domain first.** Before touching AU Bank we built a fictional bank, "Perimeter Bank", on a domain we own (`ishan-gupta.dev`), with 9 assets and planted problems. The hidden ones: an HR portal linked from nowhere, a mobile API mentioned only inside a JavaScript file, and an internal endpoint listed in API docs. There's also open GraphQL introspection, plus UAT and dev servers exposing old Tomcat and Apache versions. We know the answer key, so we measured ourselves the way the bank will measure us (`python -m ai.eval`):

| Measure | Result |
|---|---|
| Discovery from the bare domain | **8 of 9** assets (89% recall), **100% precision**, both hidden assets found |
| Attribution | 100% correct; every attributed asset has evidence |
| Environment classification | **100%**, against 25% for a hostname-keyword rule (fooled by the `.dev` TLD) |
| CVE false positives | 6 version-matched CVEs → 4 kept, **2 suppressed with written reasons** (Ghostcat: AJP port not exposed; Log4Shell: no Log4j evidence) |
| Duplicates | 11 duplicate reports merged into single findings |
| Evidence | 100% of findings carry reproducible evidence |

The one miss is a mail-only name with no website and no certificate; passive sources hadn't indexed it. Running the product on a real estate also found and fixed real bugs a synthetic demo never shows. For example, 87 of AU Bank's own CDN and mail targets were being flagged as phishing look-alikes; that's now 0.

**Then AU Bank, in two controlled steps.**

1. **Passive** (no web requests to the bank: certificate logs, passive DNS, app stores, DNS lookups). In under a minute SurfaceIQ found:
   - **126–141** subdomains per run
   - **6** Android apps, including two inherited from the Fincare merger
   - the bank's mail, collaboration and cloud/DNS providers, and its Azure AD tenant
2. **Light** (one page load and the TLS certificate per host, at **1 request per second**, identified in the User-Agent). It found that the bank has moved: almost every `aubank.in` host redirects to the same name under **`au.bank.in`**, RBI's bank-only `.bank.in` registry. SurfaceIQ's threat intelligence had already flagged that domain as the bank's own, so both were scanned. Results:
   - **326** assets attributed across the two domains, and **126** live websites on `au.bank.in`
   - versions identified (nginx, IIS, an API gateway, jQuery, Next.js, F5 BIG-IP)
   - **5** third parties running scripts or serving traffic
   - a version-matching scanner would raise **46 CVE alerts**; SurfaceIQ raises **none**, and holds each one as *unverified* or *unlikely* with its reason

No API probing, port scanning or exploitation was run against the bank.

**Built against the bank's roadmap (phases 0–6):**
- **Scope & safety:** authorised-scope allow-list; a passive-only profile for real targets and a separate lab profile for estates we own; every refusal is audited.
- **APIs:** OpenAPI / WSDL / GraphQL discovery, authenticated JSON APIs, internal endpoints exposed in public documentation.
- **Vulnerabilities:** version fingerprinting with evidence; CVE applicability (version range, preconditions, distro backports); CVSS + EPSS + CISA KEV.
- **Supply chain and vendors:** vendors from DNS records and page scripts, with attack paths. Each vendor's CISA KEV record is shown *for the products the bank actually uses*. Front-end libraries are checked against OSV.dev advisories (including malicious packages), how outdated they are, and their licence.
- **Threat intelligence:** look-alike domains (DNS lookups only), active phishing URLs carrying the brand, and ransomware leak-site claims. Lawful public sources only, and every match is a lead until an analyst corroborates it. It separates signal from noise: parked domains are down-ranked, and `au.bank.in` sits in RBI's bank-only `.bank.in` registry, so it's an ownership question, not an attack.
- **Operations:** duplicate merging, validation states, an analyst workflow (status, owner, note), an audit trail, a board-level PDF report (summary, evidence quality, top risks with validation state, AI verdict and recommended action, threat intel, supply chain, changes, method), and exports to CSV, SIEM (CEF) and Jira / ServiceNow tickets.
- **Continuous monitoring:** scheduled re-scans with threat-intel refresh and AI review; first/last-seen history; "new in the last 48 hours".

**Where the AI is, and where it isn't:**
- **Models:** an attribution model (9 signals), an environment classifier with hostname-position features, and a CVE applicability model.
- **Local LLM analyst:** runs on our own machine (Ollama), so no bank data goes to a third-party AI. It answers whether each CVE applies, whether an asset is ours, and where each new asset came from. It cites the evidence it used, says what it can't confirm, and is cross-checked against a rule engine that answers whenever the model is offline.
- **Look-alike classifier:** labels look-alike domains as impersonation, suspicious, benign or owned, with reasons.

**Honest limitations:**
- Without the bank's CMDB and API catalogue, shadow status shows as *unknown* rather than guessed.
- On AU Bank we ran only passive collection and one rate-limited page load per host. Deeper checks (API documents, ports) wait for explicit authorisation.
- Brand-new assets appear once public certificate logs index them, usually within hours.
- Access control is prototype-grade (role headers plus an audit trail); production would add SSO and RBAC.

Built on BBOT (open-source recon engine, AGPL-3.0), extended with five SurfaceIQ engine modules and an analysis platform.

## Theme

Pick the cybersecurity / attack-surface theme in the dropdown.

## Video URL

Upload `video/SurfaceIQ_demo_final.mp4` as an unlisted YouTube video or a Google Drive link set to "anyone with the link".

## Demo Link

https://surfaceiq-demo.vercel.app (the console on the fictional bank; click **Open Console**, then **Enter demo console**). It's a **static snapshot**: Vercel hosts only the web console, which falls back to a bundled copy of the analysis. Scanning, the API, workflow persistence and the audit trail run on our own machine (FastAPI + the engine in Linux/WSL), so no scanner is exposed on the internet. On the static demo, workflow decisions are saved in your browser and exports are generated in the browser.

## Source Code

`SurfaceIQ_source.zip` (built with `git archive`; it leaves out the videos and the deck files, which are uploaded separately).

## Instructions to Run

**Quickest:** open https://surfaceiq-demo.vercel.app, click **Open Console**, then **Enter demo console**. No setup.

**Run locally** (Python 3.10+, Node 18+):
1. `pip install -r requirements.txt && pip install -e .`
2. `python -m uvicorn --app-dir . surfaceiq.server:app --port 8090` (API)
3. In a second terminal: `npm --prefix frontend install && npm --prefix frontend run dev`
4. Open http://localhost:3100 → **Open Console** → **Enter demo console**.
5. Optional, local AI analyst: install Ollama, run `ollama pull qwen3.5:2b`, then `python -m surfaceiq.ai_enrich demo`. Without it the rule engine answers.
6. Tests: `python -m pytest tests ai/tests` (platform and AI). Engine module tests run in Linux/WSL: `cd engine && python -m pytest bbot/test/test_step_2/module_tests/test_module_siq_*.py`.
7. Score against the test estate's answer key: `python -m ai.eval data/test_estate/ground_truth.json data/live/ishan-gupta.dev/result.json --md` (after a scan of it).

**Run the scan engine** (Linux or WSL, Python 3.12):
1. `python3 -m venv ~/siq-venv && ~/siq-venv/bin/pip install -e engine -e .`
2. `sudo apt-get install -y p7zip-full libssl-dev`
3. Passive only, safe for any domain: `surfaceiq -t <domain> -p engine/bbot/presets/surfaceiq-passive.yml -om surfaceiq,json -y`

Only scan domains you own or are authorised to test. Full details are in `SETUP.md`, `docs/LIVE_DEMO.md` and `docs/TEST_ESTATE.md`.
