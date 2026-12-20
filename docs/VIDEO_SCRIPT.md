# SurfaceIQ: demo video voice-over (read as written)

For `video/SurfaceIQ_demo_final.mp4` (7:12). Read the lines exactly as written. Each scene is timed for a calm pace, about 140 words a minute, with a second or two spare at the end.

The time at each heading is when that scene starts. A **bold time** inside a scene is when the picture changes: be on that line by then. "You" means the AU Bank panel.

---

### 0:00 · Landing page

Hi, we're Team Perimeter Zero: Ishan Gupta, Parv Mittal, Aniket Chawardol and Priyansh Kumar.

AU Bank's brief: start from one seed domain, the bank's website, and find everything the bank exposes on the internet. That includes what nobody remembers putting there, and the vendors whose code runs on its pages. That's what SurfaceIQ does.

### 0:25 · The engine, from the command line

Underneath is a command-line engine. We forked BBOT, an open-source recon framework, and added our own modules for fingerprinting, CVE matching, environment classification and the supply chain.

This is a real run on our own test domain, sped up, with the lab profile we only point at domains we own. On AU Bank we stayed passive, plus one page load per host, at one request a second. You told us noisy scanning gets teams blocked, so we built for that from day one.

### 1:01 · Our test bank: the real sites

Before touching the bank, we wanted an answer key. So we built a fake bank, Perimeter Bank, on a domain we own, with nine assets and planted problems.

**1:02** This is its UAT net-banking site. It's live, and the headers give away Tomcat 9.0.30, on a box that shouldn't be public at all.

**1:15** A harder one: the mobile API has no page and no link. It exists only as this string inside the site's JavaScript, and SurfaceIQ finds it there.

**1:27** And the public API docs list an internal KYC endpoint that isn't in the published spec. That's a classic shadow API.

### 1:45 · Same scan, in the console

Here's the same scan in the console. The assets, with what each one is and why it's ours. The API inventory, with that hidden mobile API. And the vulnerabilities: the dev server's Apache maps to the 2021 path-traversal CVEs, and two of the six candidates are held back because they don't apply.

### 2:08 · Scorecard

Because we know the answer key, we can score ourselves the way you said you'll score us. From the bare domain we found eight of the nine assets, with no false ones. The one we missed is a mail-only host with no website, and we'd rather show that than hide it. Ownership and environment were right on all eight, where a simple keyword rule manages only a quarter. And every finding comes with evidence you can reproduce.

### 2:43 · Fictional bank: dashboard

Our test domain is small, so to show the whole product we use a fictional bank, Nimbus. From one seed: twenty-six hosts, eleven shadow assets missing from the CMDB, five non-production systems online, and ten known-exploited CVEs that actually apply.

**2:51** This strip shows how sure we are: observed versus inferred, and the duplicates we merged.

### 3:07 · Shadow assets and the attack graph

**3:09** This UAT net-banking host isn't in the CMDB, but the attribution model says it's the bank's, and shows why: the certificate names the bank, the favicon matches, and it sits in the bank's own network.

**3:26** In the attack graph, a dev loans server runs an Apache with a path-traversal bug. Alone, that's a dev box. But it shares a TLS key with net-banking, so net-banking is in the blast radius. We rank by what a weakness can reach, not just its CVE score.

### 3:44 · Threat intelligence

The panel said threat intel matters most. We use lawful public sources: OpenPhish, PhishTank, ransomware.live, certificate logs, and dnstwist for look-alike domains.

This KYC-update domain copies the bank's favicon, uses urgency words, and has mail servers. This one swaps the "m" for an "r" and an "n". No page yet, but it can already send email, so we watch it.

### 4:11 · Supply chain

The supply chain is the other half of the brief. Razorpay's script runs inside the net-banking login page. If it's tampered with, someone skims credentials and OTPs, so it's the top vendor risk.

**4:14** We also check vendors against CISA's known-exploited list, and the site's JavaScript libraries: this jQuery is 1.12, a major version behind, with known XSS issues.

### 4:37 · Where the AI is

So where's the AI? Three models make the calls: who owns an asset, what environment it is, and whether a CVE really applies. Then there's an LLM analyst, a small Qwen model running locally through Ollama, because findings can't go to a provider that keeps them. It gives a second opinion on every CVE and new asset, cites its evidence, and says what it can't confirm.

**4:59** Here it is, next to the model's verdict. When the two disagree, a person takes a look.

### 5:13 · Risk queue

Everything lands in one ranked queue.

**5:21** On top is Ghostcat on the UAT net-banking server. It's on CISA's known-exploited list, its exploit score is near the maximum, and it's a copy of production. You get the evidence, observed or inferred, the AI's view, and a concrete fix. The analyst acknowledges it, and that's audited.

### 5:37 · Change monitoring and scope

You asked for scans every day or two, showing what's new. Each scan is compared with the last, and we alert only on new risk: a new dev server and a new KYC look-alike, each with how it was found.

**5:51** And anything outside the authorised scope is refused. example.com isn't ours.

### 6:00 · Board report

For leadership there's a board report. One click,

**6:07** and it's a PDF: the summary, how sure we are, the top risks with the AI's view and the fix, then threat intel and the supply chain.

**6:18** For the security team, the same findings go out as CSV, as SIEM events, or as Jira and ServiceNow tickets.

### 6:25 · AU Bank

Then the real bank. The first thing we found was a migration: aubank.in now redirects to au.bank.in, the RBI's bank-only domain, so we scanned both.

**6:34** From passive sources plus one page per host, we mapped nearly two hundred bank assets and a hundred and twenty-six live sites.

**6:42** Version matching threw up thirty CVE candidates, and we raised none: without exact versions we can't confirm them, and thirty false alarms would only cost your team time.

**6:54** And these are the vendors on its pages.

### 7:01 · End card

That's SurfaceIQ: tested on our own estate, shown on a fictional bank, and run carefully on AU Bank. Thank you.

---

## Recording the voice

- Play the video muted and record your voice while it plays (Clipchamp, OBS or Audacity). If you stumble, re-record just that scene.
- In Clipchamp: drag in the video and the audio, start speaking at about 0:01, and export at 1080p.
- Pronunciation: "Ollama" is oh-LAH-ma, "Qwen" is "chwen", and "dnstwist" is "D-N-S twist". Say "au.bank.in" as "A-U dot bank dot in".
- If you run long, pause less between sentences rather than speeding up.

## Re-timing

`tools/video/pace.json` sets how long each scene stays up. After changing it, re-run `tools/record_video.js`, which prints each scene's start time, then hold the first frame 8 seconds longer for the team introduction (ffmpeg `tpad=start_duration=8:start_mode=clone`) and add 8 seconds to the printed times.
