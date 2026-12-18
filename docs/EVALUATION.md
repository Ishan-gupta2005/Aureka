# Evaluation: SurfaceIQ against a known answer key

The bank will measure coverage, precision/recall, false positives, evidence quality and validation state (roadmap §4–5). We measure ourselves first, on **Perimeter Bank**: a fictional bank we built on our own domain `ishan-gupta.dev` with 9 assets, some deliberately hidden ([docs/TEST_ESTATE.md](TEST_ESTATE.md); answer key [data/test_estate/ground_truth.json](../data/test_estate/ground_truth.json)).

**Input:** the bare domain only. No seeded hostnames, no CMDB, no API catalogue.
**Scan:** `surfaceiq-lab` profile, about 50 seconds, on our own estate.
**Reproduce:** `python -m ai.eval data/test_estate/ground_truth.json data/live/ishan-gupta.dev/result.json --md`

| Measure | Result | Detail |
|---|---|---|
| Discovery recall | 89% (8/9) | missed: corp.ishan-gupta.dev |
| Discovery precision | 100% | extra: none |
| Duplicate rate | 0% | 11 duplicate reports merged across engines |
| Attribution accuracy | 100% (n=8) | attributed assets with evidence: 100% |
| Environment accuracy: model | 100% (n=8) | rule baseline (hostname keywords): 25% |
| CVE reports: version-match baseline | 6 | model keeps 4, suppresses 2 (33% fewer to triage) |
| Findings with reproducible evidence | 100% | validation: inferred 4, observed 5, contradicted 1 |

## What the numbers mean

- **Discovery found 8 of 9 assets from the domain alone, including both hidden ones.** `hr-portal` is linked from nowhere and only certificate logs reveal it. `mobile-api` is referenced only inside a JavaScript file and has no page of its own. The one miss, `corp`, is a mail-only name with no website and no certificate; passive DNS databases hadn't indexed it. That's a known limit of passive collection, stated rather than hidden.
- **Environment classification vs a keyword rule.** A hostname-keyword rule labels every host on a `.dev` domain "Development", scoring 25%. Our classifier ignores the TLD, reads where in the hostname a word appears, and uses only the headers that describe software: 100%.
- **CVE false positives.** A version-matching scanner would report 6 CVEs. The applicability model keeps 4 and suppresses 2, each with a written reason. Ghostcat needs AJP port 8009, which isn't exposed. Log4Shell had no Log4j evidence at all.
- **Validation state.** Every finding says whether it was *observed* (seen in a response or DNS record), *inferred* (for example a version inside an affected range) or *contradicted*. A "dangling GitHub Pages" alert on `careers` is contradicted by our own evidence: the site serves a live page. So it's kept, but down-ranked with the reason.
- **Duplicates.** 11 duplicate reports from different engine modules were merged into single findings.

## On the synthetic demo bank (`nimbussfb.example`)

`python -m ai.eval ai/fixtures/ground_truth.json data/result.json --md`. The answer key deliberately includes 2 hosts that exist nowhere in the scan, so recall can't be 100%.

| Measure | Result | Detail |
|---|---|---|
| Discovery recall | 92% (24/26) | missed: hr-portal.nimbussfb.example, treasury-portal.nimbussfb.example |
| Discovery precision | 100% | extra: none |
| Duplicate rate | 0% | 0 duplicate reports merged across engines |
| Attribution accuracy | 100% (n=26) | attributed assets with evidence: 100% |
| Environment accuracy: model | 100% (n=24) | rule baseline (hostname keywords): 100% |
| CVE reports: version-match baseline | 23 | model keeps 18, suppresses 5 (22% fewer to triage) |
| Findings with reproducible evidence | 100% | validation: inferred 29, observed 24 |
