# SurfaceIQ: demo video voice-over

For `video/SurfaceIQ_demo_final.mp4` (7:03). Each scene stays on screen as long as its lines take at an unhurried pace, about 140 words a minute. The **bold times** are cues: when that picture appears, you should be on that line.

**How to use it.** Read each block a couple of times, then say it in your own words while the video plays. Get the numbers and names right; the exact wording doesn't matter. "You" means the AU Bank panel: you're answering what they asked for in the brief and the webinar. Italic lines are delivery notes, not to be read out.

---

### 0:00 · Landing page

The brief: start from one seed domain, the bank's website, and find everything the bank exposes on the internet. That includes what nobody remembers putting there, and the vendors whose code runs on its pages. That's SurfaceIQ.

*Say it like you're explaining the problem to a colleague, not announcing it.*

### 0:17 · The engine, from the command line

Underneath is a command-line engine. We forked BBOT, an open-source recon framework, and added our own modules for fingerprinting, CVE matching, environment classification and the supply chain. This is a real run on our own test domain, sped up, with the lab profile we only point at domains we own. On AU Bank we stayed passive, plus one page load per host, at one request a second. You told us noisy scanning gets teams blocked, so we built for that from day one.

*Slow down on "one page load per host, one request a second". That's the part the panel cares about.*

### 0:53 · Our test bank: the real sites

Before touching the bank, we wanted an answer key. So we built a fake bank, Perimeter Bank, on a domain we own, with nine assets and planted problems.

**0:54, UAT site.** This is its UAT net-banking site. It's live, and the headers give away Tomcat 9.0.30, on a box that shouldn't be public at all.

**1:07, app.js.** A harder one: the mobile API has no page and no link. It exists only as this string inside the site's JavaScript, and SurfaceIQ finds it there.

**1:19, API docs.** And the public API docs list an internal KYC endpoint that isn't in the published spec. That's a classic shadow API.

*Point at things as you talk ("this string here"), and pause after each example.*

### 1:37 · Same scan, in the console

Here's the same scan in the console. The assets, with what each one is and why it's ours. The API inventory, with that hidden mobile API. And the vulnerabilities: the dev server's Apache maps to the 2021 path-traversal CVEs, and two of the six candidates are held back because they don't apply.

### 2:00 · Scorecard

Because we know the answer key, we can score ourselves the way you said you'll score us. From the bare domain we found eight of the nine assets, with no false ones. The miss is a mail-only host with no website, and we'd rather show that than hide it. Ownership and environment were right on all eight, where a keyword rule gets the environment right a quarter of the time. And every finding comes with evidence you can reproduce.

*Own the miss. Saying it plainly is what makes the 100% believable.*

### 2:35 · Fictional bank: dashboard

Our test domain is small, so to show the whole product we use a fictional bank, Nimbus. From one seed: twenty-six hosts, eleven shadow assets missing from the CMDB, five non-production systems online, and ten known-exploited CVEs that actually apply.

**2:43, scroll.** This strip is how sure we are: observed versus inferred, and the duplicates we merged.

### 2:59 · Shadow assets and the attack graph

**3:01, asset evidence.** This UAT net-banking host isn't in the CMDB, but the attribution model says it's the bank's, and shows why: the certificate names the bank, the favicon matches, and it sits in the bank's own network.

**3:18, attack graph.** Here, a dev loans server runs an Apache with a path-traversal bug. Alone, that's a dev box. But it shares a TLS key with net-banking, so net-banking is in the blast radius. We rank by what a weakness can reach, not just its CVE score.

*That last sentence is the one to land.*

### 3:36 · Threat intelligence

Threat intel is what the panel said it cared about most. We use lawful public sources: OpenPhish, PhishTank, ransomware.live, certificate logs, and dnstwist for look-alike domains. This KYC-update domain copies the bank's favicon, uses urgency words, and has mail servers. This one swaps the "m" for "r-n". No page yet, but it can already send email, so we keep watching it.

*Let the last line breathe.*

### 4:03 · Supply chain

The supply chain is the other half of the brief. Razorpay's script runs inside the net-banking login page. If it's ever tampered with, someone skims credentials and OTPs, so it's the top vendor risk.

**4:06, scroll.** We also check vendors against CISA's known-exploited list, and the site's JavaScript libraries: this jQuery is 1.12, a major version behind, with known XSS issues.

### 4:29 · Where the AI is

So where's the AI? Three models make the calls: who owns an asset, what environment it is, and whether a CVE really applies. Then there's an LLM analyst, a small Qwen model running locally through Ollama, because findings can't go to a provider that keeps them. It gives a second opinion on every CVE and new asset, cites its evidence, and says what it can't confirm.

**4:51, CVE page.** Here it is next to the model's verdict. When the two disagree, a human looks.

*Be precise: the models decide, the LLM explains. Don't oversell it.*

### 5:05 · Risk queue

Everything lands in one ranked queue.

**5:13, drawer opens.** On top is Ghostcat on the UAT net-banking server: it's on CISA's known-exploited list, its exploit score is near the maximum, and it's a copy of production. You get the evidence, observed or inferred, the AI's view, and a concrete fix. The analyst acknowledges it, and that's audited.

### 5:29 · Change monitoring and scope

You asked for scans every day or two, with a view of what's new. Each scan is compared with the last, and we alert only on new risk: a new dev server, a new KYC look-alike, each with how it was found.

**5:43, Engine & Scans.** And anything outside the authorised scope is refused. example.com isn't ours.

### 5:52 · Board report

For leadership there's a board report. One click,

**5:59, PDF pages.** and it's a PDF: the summary, how sure we are, the top risks with the AI's view and the fix, then threat intel and the supply chain.

**6:10, audit trail.** For the security team, the same findings go out as CSV, as SIEM events, or as Jira and ServiceNow tickets.

### 6:17 · AU Bank

Then the real bank. The first thing we found was a migration: aubank.in now redirects to au.bank.in, the RBI's bank-only domain, so we scanned both.

**6:26, dashboard.** From passive sources plus one page per host, we mapped close to two hundred of the bank's assets and a hundred and twenty-six live sites.

**6:34, CVEs.** Version matching threw up thirty CVE candidates, and we raised none: without exact versions we can't confirm them, and thirty false alarms would cost your team more than they're worth.

**6:46, supply chain.** And these are the vendors on its pages.

*Calm and confident: raising zero is a deliberate choice, not a failure.*

### 6:53 · End card

That's SurfaceIQ: tested on our own estate, shown on a fictional bank, and run carefully on AU Bank. Thank you.

---

## Recording the voice

- Play the video muted and record your voice while it plays (Clipchamp, OBS or Audacity). If you stumble, re-record just that scene.
- In Clipchamp: drag in the video and the audio, start speaking at about 0:01, and export at 1080p.
- Keep the room quiet and the microphone about a hand's width away. A phone headset is fine.
- If you're running long, drop a clause rather than rushing. Every scene ends with a second or two of slack.
- Don't add AU Bank host names, or other sensitive details. The video leaves them out on purpose.

## Re-timing

`tools/video/pace.json` sets how long each scene stays up (a multiplier on its pauses). Change a scene's number and re-run `tools/record_video.js`. It prints every scene's start time, so the cues above can be updated.
