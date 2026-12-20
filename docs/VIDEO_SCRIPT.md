# SurfaceIQ: demo video voice-over (read as written)

For `video/SurfaceIQ_demo_final.mp4` (7:12). Written to be spoken: short sentences, everyday words. Each scene fits its time on screen at a relaxed pace, with a second or two spare.

The time at each heading is when that scene starts. A **bold time** inside a scene is when the picture changes: start that line when you see it.

---

### 0:00 · Landing page

Hi everyone, we're Team Perimeter Zero, and this is SurfaceIQ.

You give it one domain, say a bank's website, and it finds everything that bank exposes on the internet, the way an attacker would. Every server and API it owns, even the forgotten ones, every vendor whose code runs on its pages, and which risks really matter.

### 0:25 · The engine

So let's start with the engine. It's a command-line tool built on BBOT, an open-source recon framework, and we've added our own modules on top: fingerprinting, CVE matching, figuring out if a server is production or test, and mapping vendors.

What you're seeing is a real scan of our own test domain, sped up. On AU Bank we kept it gentle: mostly public records, and just one page load per site, one request a second.

### 1:01 · Our test bank: the real sites

Before touching a real bank, we built a fake one, Perimeter Bank, on a domain we own, with nine sites and planted problems. This is its test net-banking site, and the headers give away an old Tomcat.

**1:15** This one's harder. The mobile API has no page and no link. It only exists inside the site's JavaScript, and SurfaceIQ finds it there.

**1:27** And here, the public API docs list an internal KYC endpoint that was never meant to be published. That's a classic shadow API, and exactly the kind of thing a bank forgets about.

### 1:45 · Same scan, in SurfaceIQ

Here's that same scan inside SurfaceIQ. The assets, what each one is and why we think it's ours. The API list, with that hidden mobile API in it. And the vulnerabilities, where the dev server's old Apache maps to two known CVEs, while two other matches are held back because they don't apply.

### 2:08 · Scorecard

And because we know the answer key, we can score ourselves, the way the bank will score coverage. Starting from the domain name, we found eight of the nine sites, and nothing that wasn't ours. The one we missed only handles email and has no website, and we'd rather show that than hide it. We got ownership and environment right on all eight. A simple keyword rule gets only a quarter. And every finding comes with evidence you can check.

### 2:43 · Made-up bank: dashboard

Our test domain is small, so for the full product we use a made-up bank, Nimbus. From one domain: twenty-six hosts, eleven missing from the asset list, five test systems online, and ten exploited CVEs that really apply. And down here is how confident we are.

### 3:07 · Hidden assets and the attack graph

**3:09** This test net-banking server isn't in the bank's asset list, but SurfaceIQ says it's still the bank's, and shows why: the certificate is in the bank's name, the site icon matches, and it sits on the bank's own network.

**3:26** Now the attack graph. This dev server runs an old Apache with a known bug. Alone, it's just a dev box, but it shares a certificate with net-banking, so net-banking is at risk too. We rank by what a weakness can reach.

### 3:44 · Threat intelligence

Next, threat intelligence. We use public sources, like phishing feeds, ransomware leak sites and certificate logs, to spot domains pretending to be the bank. This one is a fake KYC-update site: it copies the bank's icon, uses urgent wording, and can send email. This one swaps the "m" for an "r" and an "n". No website yet, but we're watching it.

### 4:11 · Supply chain

The other half of the problem is the supply chain. Razorpay's script runs inside the net-banking login page, so if it's tampered with, someone could steal passwords and OTPs. That makes it the top vendor risk. We also check each vendor against CISA's list of actively exploited bugs, and the site's libraries. This jQuery is a major version behind.

### 4:37 · Where the AI is

So where's the AI? Three models make the calls: who owns an asset, is it production or test, and does a CVE really apply. Then there's an AI analyst, a small language model running on our own laptop, so no bank data leaves the machine. It double-checks every CVE and shows its evidence.

**4:59** Here's its verdict, right next to the model's. If the two disagree, a person takes a look.

### 5:13 · Risk queue

Everything ends up in one ranked list. At the top is Ghostcat, on the test net-banking server. It's on CISA's exploited list, very likely to be attacked, and it's a copy of production. Each finding shows its evidence, the AI's opinion, and how to fix it. The analyst marks it as acknowledged, and that's logged.

### 5:37 · Change monitoring and scope

SurfaceIQ runs every day or two. Each scan is compared with the last, and it only alerts on new risk, like this new dev server or this new KYC look-alike.

**5:51** And it won't scan anything outside the approved list. example.com isn't ours, so it's refused.

### 6:00 · Board report

For leadership, there's a board report. One click,

**6:07** and you get a PDF: a summary, how confident we are, the top risks with the AI's view and the fix, plus threat intel and the supply chain.

**6:18** For the security team, the same findings export to CSV, to their SIEM, or into Jira and ServiceNow tickets.

### 6:25 · AU Bank

Finally, the real bank. aubank.in now redirects to au.bank.in, RBI's new domain just for banks, so we scanned both.

**6:34** Using public records and one page load per site, we found nearly two hundred of the bank's assets.

**6:42** A version scanner would flag thirty CVEs here. We flagged none, because without exact versions we can't confirm them, and false alarms just waste an analyst's time.

**6:54** And these are the outside vendors running code on the bank's sites.

### 7:01 · End card

So that's SurfaceIQ: tested on our own domain, shown on a made-up bank, and run carefully on AU Bank. Thanks for watching.

---

## Recording the voice

- Read each scene out loud once before you record it. Pause at every full stop; that's what makes it sound spoken.
- Play the video muted and record your voice while it plays (Clipchamp, OBS or Audacity). If you stumble, re-record just that scene.
- In Clipchamp: drag in the video and the audio, start speaking at about 0:01, and export at 1080p.
- Say these the way they're written here:
  - BBOT: "bee-bot"
  - CISA: "SIS-uh"
  - SIEM: "seem"
  - KYC: "K-Y-C"
  - OTP: "O-T-P"
  - jQuery: "jay-query"
  - aubank.in: "A-U-bank dot in"; au.bank.in: "A-U dot bank dot in"
- If you run long, pause less between sentences rather than speeding up.

## Re-timing

`tools/video/pace.json` sets how long each scene stays up. After changing it, re-run `tools/record_video.js`, which prints each scene's start time, then hold the first frame 8 seconds longer for the team introduction (ffmpeg `tpad=start_duration=8:start_mode=clone`) and add 8 seconds to the printed times.
