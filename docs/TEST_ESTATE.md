# Test estate on ishan-gupta.dev

A fake mini-bank we own, so we can run the full engine (including active checks) and measure coverage against a known answer key before touching AU Bank. **Every certificate is logged publicly and forever** (that's how passive discovery finds it), so only use names you're happy to have public. Don't touch the root `ishan-gupta.dev` or `www` if they host your personal site.

Fake bank name for page content: **Perimeter Bank**. Its logo is in `lab/estate/vercel/public/logo.svg`; a PNG copy is `ai/fixtures/logos/org_logo.png` for the logo matcher.

## What's in the repo

Everything is ready in [`lab/estate/`](../lab/estate/), and the answer key is [`data/test_estate/ground_truth.json`](../data/test_estate/ground_truth.json).

| Subdomain | Served by | What SurfaceIQ should find |
|---|---|---|
| `netbanking` | Vercel | Production site; jQuery 1.12.4 (vulnerable JS library); Google Tag Manager (analytics vendor); `/app.js` mentions `mobile-api` |
| `uat-netbanking` | Vercel | Non-prod exposed: "UAT" banner and title, `X-Powered-By: … Apache Tomcat/9.0.30` → Tomcat CVE candidates |
| `dev-loans` | Vercel | Dev environment with directory listing, `Apache/2.4.49` in body → CVE-2021-41773 candidate |
| `hr-portal` | Vercel | **Hidden**: linked from nowhere; only certificate logs reveal it |
| `api` | Vercel | API inventory: `/openapi.json`, `/graphql` with **introspection enabled** (a finding) |
| `api-docs` | Vercel | Swagger UI whose spec lists `/v1/internal/kyc`, which is **missing from the public spec** (shadow API) |
| `mobile-api` | Vercel | **Hidden API**: only referenced inside `netbanking/app.js`; returns 401 JSON |
| `careers` | GitHub Pages | GitHub detected as a hosting vendor (supply chain) |
| `corp` | DNS only | Mail vendor from MX and SPF records; no website |

Every page carries a "TEST SITE · fictional bank" banner, and there are **no login or password fields**. A bank-branded login page on your personal domain could be flagged as phishing by Google Safe Browsing and get the whole domain blocklisted.

## Deploy (about 30 minutes)

**1. Vercel (one project serves all 7 subdomains)**
1. On vercel.com, sign in with GitHub. Choose **Add New → Project**, import `Ishan-gupta2005/Aureka`, and set **Root Directory** to `lab/estate/vercel`. There's no framework and no build command. Deploy.
2. In the project, open **Settings → Domains** and add: `netbanking`, `uat-netbanking`, `dev-loans`, `hr-portal`, `api`, `api-docs` and `mobile-api`, each followed by `.ishan-gupta.dev`.
3. For each domain, Vercel shows a CNAME target (usually `cname.vercel-dns.com`). Add those records in name.com.

`vercel.json` routes by hostname: each subdomain gets its own folder under `public/sites/`, and `api/graphql.js` and `api/mobile.js` serve the two API endpoints.

**2. GitHub Pages (careers)**
1. Create a new **public** repo (e.g. `perimeterbank-careers`) and copy in the files from `lab/estate/github-pages-careers/`, including the `CNAME` file.
2. In the repo, open **Settings → Pages**, deploy from the `main` branch, and set the custom domain to `careers.ishan-gupta.dev`.
3. In name.com, add: CNAME `careers` → `<your-github-username>.github.io`.

**3. DNS-only record (corp)**
In name.com, add MX `corp` → `mx.zoho.in` (priority 10) and TXT `corp` → `v=spf1 include:zoho.in ~all`. No mailbox is needed; the records alone are what we're testing.

**Don't touch** the existing records for the root `ishan-gupta.dev` or `www`. **Don't create** a dangling CNAME (pointing to a service you've deleted): someone else could claim it for real.

**Optional SaaS tenant:** a free-trial helpdesk such as `perimeterbank.freshdesk.com` with our logo. This is the panel's `au.<vendor>.com` + logo case, and our logo matcher should attribute it. Add it to the answer key if you create it.

Certificates are issued automatically (`.dev` requires HTTPS). They show up in certificate logs within minutes to hours, which is what the passive scan reads.

## Run and score

```bash
# WSL. The lab profile is allowed here because we own the domain.
surfaceiq -t ishan-gupta.dev -p engine/bbot/presets/surfaceiq-lab.yml -n siq_estate -om surfaceiq,json -y
# post the NDJSON to the API (see docs/LIVE_DEMO.md), then:
python -m ai.eval data/test_estate/ground_truth.json data/result.json
```

## Profiles

| Profile | Use on | Touches target servers? |
|---|---|---|
| `engine/bbot/presets/surfaceiq-passive.yml` | **Real AU Bank seed** (now) and anything else | No: third-party OSINT + DNS resolution only |
| `engine/bbot/presets/surfaceiq-lab.yml` | **Only** `ishan-gupta.dev` and our DVWA / Juice Shop lab | Yes: one GET per host, TLS, favicon, screenshots, JS libraries, GraphQL introspection |

The lab profile is gentle on purpose (5 DNS threads, 10 s timeouts): it's the same rate we'll use on AU Bank once active checks are authorised in writing.
