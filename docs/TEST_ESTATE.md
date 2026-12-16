# Test estate on ishan-gupta.dev

A fake mini-bank we own, so we can run the full engine (including active checks) and measure coverage against a known answer key before touching AU Bank. **Every certificate is logged publicly and forever** (that's how passive discovery finds it), so only use names you're happy to have public. Don't touch the root `ishan-gupta.dev` or `www` if they host your personal site.

Fake bank name for page content: **Perimeter Bank**. Give it a simple logo; the same logo goes into `ai/fixtures/logos/org_logo.png`.

## What to create

Free hosting: **Vercel** (supports custom response headers via `vercel.json`) and **GitHub Pages**. DNS records go in name.com → `ishan-gupta.dev` → DNS.

| Subdomain | Hosting / DNS record | What it tests | Discoverable via |
|---|---|---|---|
| `netbanking` | Vercel, CNAME → `cname.vercel-dns.com` | Production site; loads jQuery 1.12.4 and a third-party analytics script | CT logs |
| `uat-netbanking` | Vercel, CNAME | Non-prod exposed: "UAT" in title, old `X-Powered-By: Apache Tomcat/9.0.30` header (fake, via `vercel.json`) | CT logs |
| `api` | Vercel, CNAME | API inventory: `/openapi.json` and `/graphql` (introspection enabled, dummy schema) | CT logs |
| `api-docs` | GitHub Pages, CNAME → `<user>.github.io` | Exposed Swagger UI listing an endpoint (`/v1/internal/kyc`) that exists nowhere else | CT logs |
| `careers` | GitHub Pages, CNAME | Third-party hosting detected as a vendor | CT logs |
| `dev-loans` | Vercel, CNAME | Dev environment; body shows "Apache/2.4.49" (fake) → CVE-2021-41773 candidate | CT logs |
| `hr-portal` | Vercel, CNAME, **not linked from anywhere** | Hidden asset: only certificate logs reveal it | CT logs only |
| `mobile-api` | Vercel, CNAME, **not linked, no own page** | Endpoint referenced only inside a JS file on `netbanking` | JS crawling (lab profile) |
| `mail` | MX → `mx.zoho.in` (or any free provider), no web | Mail vendor via DNS (supply chain) | DNS |
| `status` | CNAME → a free status-page service | SaaS vendor via CNAME | CT logs / DNS |
| SaaS tenant | Free-trial helpdesk such as `perimeterbank.freshdesk.com`, with our logo | The panel's `au.<vendor>.com` + logo attribution case | Search / CT logs |

**Don't create a dangling CNAME on this domain** to test takeovers: someone else could actually claim it. Takeover detection is tested with the synthetic fixtures instead.

## The answer key

When the estate is live, write `data/test_estate/ground_truth.json` in the same shape as `ai/fixtures/ground_truth.json` (host, owned, environment), listing every subdomain above. Then:

```bash
# WSL; lab profile is allowed here because we own the domain
surfaceiq -t ishan-gupta.dev -p engine/bbot/presets/surfaceiq-lab.yml -om surfaceiq,json -y
# post the NDJSON to the API (see docs/LIVE_DEMO.md), then:
python -m ai.eval data/test_estate/ground_truth.json data/result.json
```

## Profiles

| Profile | Use on | Touches target servers? |
|---|---|---|
| `engine/bbot/presets/surfaceiq-passive.yml` | **Real AU Bank seed** (now) and anything else | No: third-party OSINT + DNS resolution only |
| `engine/bbot/presets/surfaceiq-lab.yml` | **Only** `ishan-gupta.dev` and our DVWA / Juice Shop lab | Yes: one GET per host, TLS, favicon, screenshots, JS libraries, GraphQL introspection |

The lab profile is gentle on purpose (5 DNS threads, 10 s timeouts): it's the same rate we'll use on AU Bank once active checks are authorised in writing.
