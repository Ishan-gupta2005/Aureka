# Prototype Phase submission (copy into the form)

Items marked **[UPDATE]** depend on work still in progress. Fill them in or delete them before submitting. Don't submit a claim we can't show.

## Title

SurfaceIQ: AI-Assisted External Attack Surface & Supply-Chain Intelligence for AU Bank

## Description

**SurfaceIQ shows AU Bank its internet-facing estate the way an attacker sees it.** From one seed domain it discovers and attributes assets, classifies environments, fingerprints software versions, maps CVEs with an applicability model that removes false positives, maps third-party dependencies, and ranks everything with an explainable 0–100 risk score. Every finding carries its evidence and a confidence score.

**How we built it responsibly: prove it on our own domain first.** Before touching AU Bank, we built a fictional bank ("Perimeter Bank") on a domain we own, `ishan-gupta.dev`, and planted what a real bank's surface hides:
- a hidden HR portal linked from nowhere, which only certificate logs reveal
- a mobile API referenced only inside a JavaScript file
- an internal API endpoint that appears in the docs but not in the public spec (a shadow API)
- a GraphQL endpoint with introspection open
- a UAT site and a dev site exposing old Tomcat 9.0.30 and Apache 2.4.49
- third-party scripts, hosting and mail providers

We know every asset, so we can measure ourselves the way the bank will measure us. Running SurfaceIQ against it found and fixed real problems a synthetic demo never shows:
- our engine modules weren't reading page bodies in live scans
- `.dev` domains were mislabelled as development environments
- a generic JSON "version" field was credited to Grafana
- 87 of AU Bank's own CDN and mail targets were being flagged as phishing look-alikes; that's now 0

Results on the test estate:
- **Environments:** UAT and Development correctly flagged (97% and 75% confidence)
- **Versions:** Tomcat 9.0.30, Apache 2.4.49, PHP 7.4.3 and jQuery 1.12.4 detected
- **CVEs:** 6 candidates, 4 kept as real, 2 suppressed with written reasons. Ghostcat was suppressed because the AJP port it needs isn't exposed, and Log4Shell because there's no Log4j evidence at all
- **Also found:** the hidden mobile API, the open GraphQL schema, and both third-party script vendors

**[UPDATE]** Discovery coverage against our answer key: __ of 9 assets found (__% recall), __% precision.

**Then AU Bank, passively.** With only `aubank.in` as input, and **without sending a single request to the bank's servers** (certificate logs, passive DNS, app stores and normal DNS lookups only), SurfaceIQ found in 42 seconds:
- **141** `aubank.in` subdomains
- **6** Android apps on Google Play, including two inherited from the Fincare merger, the kind of asset an inventory often forgets
- AU Bank's email, collaboration and cloud/DNS providers, and its Azure AD tenant

Active checks on AU Bank wait for written authorisation of the scope.

**Where the AI is, and what it isn't:**
- **Attribution model:** logistic model over 9 signals (certificate organisation and shared SANs, analytics IDs, favicon, ASN, WHOIS, DNS-record relationships), with the evidence for each decision.
- **Environment classifier:** Naive Bayes over hostname, title and server headers, with hostname-position features; Prod/UAT/QA/Dev/Test/Sandbox.
- **CVE applicability:** P(applies) from version range, detection confidence, preconditions and distro backports. It suppresses CVEs that can't apply here and writes the reason.
- **[UPDATE]** **Local LLM analyst** (runs on our machine; no bank data goes to a third-party AI): explains each verdict with cited evidence and says what it can't confirm.
- **Threat intelligence** (built; the console's Threat Intelligence page): who is targeting the bank right now. Sources:
  registered look-alike domains (domain permutations, DNS lookups only), active phishing URLs carrying the brand
  (OpenPhish, PhishTank, Phishing.Database), and ransomware leak-site claims (ransomware.live public metadata).
  Lawful public sources only, and every match is a lead until an analyst corroborates it. On `aubank.in` it
  separated real signals from noise:
  - parked domains held by a domain marketplace are down-ranked
  - `au.bank.in` sits in RBI's bank-only `.bank.in` registry, so it's an ownership question, not an attack
  - an Itaú phishing kit no longer matches "aubank"

**Safe by design (the bank's guardrails):**
- passive-first, with a separate passive-only scan profile for the real target
- active checks only on targets we own, and rate-limited
- an authorised-scope allow-list: anything outside it is refused
- no brute force, DoS, credential attacks or purchased breach data

**Honest limitations:**
- Without the bank's asset inventory (CMDB), shadow-asset status is "unknown" rather than guessed.
- Passive data can't confirm environments or CVEs; those need authorised active checks.
- Newly issued certificates take hours to appear in public logs, so brand-new assets are found on the next scheduled scan.

Built on BBOT (open-source recon engine, AGPL-3.0), extended with four SurfaceIQ modules and an analysis platform.

## Theme

Pick the cybersecurity / attack-surface theme in the dropdown.

## Video URL

Upload `video/SurfaceIQ_demo_final.mp4` as an unlisted YouTube video or a Google Drive link set to "anyone with the link". **[UPDATE]** Re-record if time allows, to show the live test-estate scan.

## Demo Link

https://surfaceiq-demo.vercel.app (the console on the fictional bank; click **Open Console**, then **Enter demo console**)

## Source Code

`SurfaceIQ_source.zip` (built with `git archive`; it leaves out the videos and the deck files, which are uploaded separately).

## Instructions to Run

**Quickest:** open https://surfaceiq-demo.vercel.app, click **Open Console**, then **Enter demo console**. No setup.

**Run locally** (Python 3.10+, Node 18+):
1. `pip install -r requirements.txt && pip install -e .`
2. `python -m uvicorn --app-dir . surfaceiq.server:app --port 8090` (API)
3. In a second terminal: `npm --prefix frontend install && npm --prefix frontend run dev`
4. Open http://localhost:3100 → **Open Console** → **Enter demo console**.

**Run the scan engine** (Linux or WSL, Python 3.12):
1. `python3 -m venv ~/siq-venv && ~/siq-venv/bin/pip install -e engine -e .`
2. `sudo apt-get install -y p7zip-full libssl-dev`
3. Passive only, safe for any domain: `surfaceiq -t <domain> -p engine/bbot/presets/surfaceiq-passive.yml -om surfaceiq,json -y`

Only scan domains you own or are authorised to test. Full details are in `SETUP.md`, `docs/LIVE_DEMO.md` and `docs/TEST_ESTATE.md`.
