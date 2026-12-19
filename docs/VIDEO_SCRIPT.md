# SurfaceIQ: prototype video script (about 90 seconds)

> The submitted video (`video/SurfaceIQ_demo_final.mp4`, about 4 min 55 s: a recorded CLI run, the real test-estate sites mapped to SurfaceIQ findings, the evaluation scorecard, the product on a fictional bank (shadow assets, attack graph, threat intel, supply chain, where the AI is, the AI analyst, change monitoring, scope refusal, the board PDF report, exports and audit), then AU Bank: its real redirects to au.bank.in and the passive + light scan) is based on a recording from `tools/record_video.js`, which follows this shot list. The table below is the voice-over version for a manual recording.

Record at 1440×900 or larger, browser zoom 100%. Before recording, open http://localhost:3100 in a fresh tab.

| Time | Screen | Voice-over |
|---|---|---|
| 0:00–0:08 | Landing page hero and terminal | "Thirty percent of breaches now involve a third party. SurfaceIQ shows a bank its internet-facing surface and supply chain the way an attacker sees them." |
| 0:08–0:20 | WSL terminal: `surfaceiq --help` banner, then the **Engine & Scans** page with the log streaming | "Our `surfaceiq` engine pairs an open-source recon core with four bank-intelligence modules. It is passive-first and only uses safe modules." |
| 0:20–0:32 | **Dashboard**: hover the KPIs | "From one seed domain of a fictional bank: twenty-six hosts, eleven shadow assets missing from the CMDB, five non-production systems on the internet, and ten known-exploited CVEs that actually apply." |
| 0:32–0:44 | **Assets**: click `uat-netbanking`, show attribution evidence | "Every asset is attributed by a model with a confidence score and the evidence behind it: certificate org, shared SANs, analytics IDs, ASN." |
| 0:44–0:56 | **CVE Intelligence**: toggle *show suppressed* | "A version scanner reports twenty-three CVEs. Our applicability model checks preconditions and distro backports, and suppresses five, each with a written reason." |
| 0:56–1:08 | **Supply Chain**: click Razorpay, show the path | "The supply chain is built in. A payment script on the netbanking login page is the top vendor risk, because a compromise there skims credentials and OTPs." |
| 1:08–1:18 | **Attack Graph**: click the score-85 path (dev-loans) | "The graph links a dev server running a vulnerable Apache to netbanking through a shared TLS certificate. That's the blast radius." |
| 1:18–1:26 | **Change Monitoring** | "Each scan diffs by hash and alerts only on new risk: here, a sub-domain takeover and a new look-alike KYC domain." |
| 1:26–1:30 | **Engine & Scans**: type `example.com`, click Discover, show the 403 | "And it refuses anything outside the authorised scope. SurfaceIQ." |

Recording tips: use Windows **Win+Alt+R** (Xbox Game Bar) or OBS, then trim in Clipchamp. Hide the bookmarks bar and close other tabs.
