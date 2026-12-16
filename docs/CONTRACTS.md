# AI service contracts

The AI/ML pieces of SurfaceIQ are **separate services** in `ai/`. Each one takes JSON in and returns JSON out, so it can be built and tested without running the engine, the API or the console. The core pipeline (`surfaceiq/`) calls them later. Don't change files outside `ai/` without agreeing it first.

## Rules for every service

1. **Layout.** Each service lives in `ai/<name>/`, with `run(payload: dict) -> dict | list` in `ai/<name>/__init__.py` and a CLI: `python -m ai.<name> <input.json> > <output.json>`.
2. **Local only.** No cloud LLM or paid API calls. LLMs run through **Ollama** at `http://localhost:11434`. The model name comes from the env var `SIQ_LLM_MODEL` (default `qwen2.5:3b`). It must run on a CPU-only laptop with 8 GB RAM, so use models of 3–4B parameters at most.
3. **Graceful fallback.** If Ollama isn't running, return a deterministic answer (rules or heuristics) with `"fallback": true`. Never crash the pipeline.
4. **Grounded.** Every reason must point at evidence that was in the input. Never state facts that weren't given. If the evidence isn't enough, say so with low confidence: the bank asked us to *expose uncertainty rather than overstate conclusions*.
5. **Confidence** is always a float between 0 and 1.
6. **Tests.** Put them in `ai/tests/test_<name>.py` and run them against the files in `ai/fixtures/`. They must pass without Ollama running, using the fallback.
7. **Dependencies.** Add them to `ai/requirements.txt`, and prefer small ones. Remember: the laptop has ~29 GB of free disk in total.

Sample inputs come from `python tools/make_ai_fixtures.py`, built from the synthetic bank in `data/result.json`. Fields named `expected` or `baseline` are the answer key or the current non-AI result. Services must not read them; they're for tests and for comparison.

---

## 1. `ai/analyst`: LLM analyst (priority 1)

Answers one question per task, grounded in the evidence given.

**Input:** a list of tasks (see `ai/fixtures/analyst_tasks.json`). The `task` field is one of three types:

| `task` | Question | Extra input fields |
|---|---|---|
| `attribution` | Does this asset belong to the org? | `asset.host`, `evidence[]` |
| `cve_applicability` | Does this CVE really apply to this asset? | `cve{cve,title,product,cvss,epss,kev}`, `evidence[]` |
| `provenance` | Where did this new asset come from, and why is it exposed? | `evidence[]`, `change` (may be null) |

Every task also has `id` and `org{name, seed_domains[], brand_keywords[]}`.

**Output:** one result per task, in the same order:

```json
{
  "id": "cve:uat-netbanking.nimbussfb.example:CVE-2020-1938",
  "task": "cve_applicability",
  "verdict": "applies",
  "confidence": 0.9,
  "reasons": ["Tomcat 9.0.30 is inside the affected range", "AJP port 8009 is open"],
  "evidence_used": [0, 4],
  "uncertain": ["Cannot confirm the AJP connector has no secret configured"],
  "summary": "One sentence an analyst can paste into a ticket.",
  "model": "qwen2.5:3b",
  "fallback": false
}
```

`verdict` values by task:
- `attribution`: `owned`, `likely_owned`, `lookalike` or `unrelated`
- `cve_applicability`: `applies`, `possible` or `unlikely`
- `provenance`: always `explained`. For provenance, `summary` holds the narrative ("found via X, hosted at Y, exposed because Z").

`evidence_used` holds **indexes into the input `evidence` list**. A test checks that every index is valid, and that is how we prove the answer is grounded.

**Done when:** the CLI runs on the sample tasks with and without Ollama; tests pass; the verdicts agree with `baseline` on most tasks, and every disagreement is explained in `reasons`.

## 2. `ai/lookalike`: impersonation and phishing classifier (priority 1; feeds the threat-intel headline)

Decides whether a domain that resembles the bank's is an attack, a harmless coincidence, or actually the bank's own.

**Input:** `ai/fixtures/lookalike_candidates.json` with `org`, `owned_domains[]`, and `candidates[]`. Each candidate has `domain`, `source` (`ct_log`, `dnstwist` or `openphish`), `first_seen`, `page_title`, `cert_org`, `favicon_matches_org`, and optionally `registered` and `mx`.

**Output:**

```json
[{"domain": "nimbussfb-kyc-update.example", "label": "impersonation", "score": 0.93,
  "reasons": ["Page title asks users to update KYC under the bank's brand", "Favicon matches the bank's"],
  "signals": {"edit_distance": 7, "brand_in_title": true, "urgency_language": true},
  "fallback": false}]
```

`label` is one of `impersonation`, `suspicious`, `benign` or `owned`. Suggested signals:
- string similarity to owned domains (edit distance, homoglyphs, keyword stuffing)
- brand and urgency words in the page title
- favicon match
- whether the domain has a certificate or MX records
- optionally, an LLM reading the page title

**Done when:** it labels all 6 sample candidates correctly, has tests, and has a short note on what each signal contributes.

## 3. `ai/eval`: evaluation harness (priority 2)

Measures SurfaceIQ against a known answer key. The bank scores us on coverage, precision/recall, false positives, freshness and explainability, so we measure these ourselves first.

**Input:** `python -m ai.eval <ground_truth.json> <result.json>`. Ground truth is `{"assets": [{host, owned, environment}]}` (sample: `ai/fixtures/ground_truth.json`). The result is a normal `data/result.json`.

**Output:**

```json
{"discovery": {"recall": 0.93, "precision": 1.0, "missed": ["hr-portal..."], "extra": []},
 "attribution": {"accuracy": 0.96, "confusion": {"owned->unrelated": 0}},
 "environment": {"accuracy": 0.88, "per_class": {"Production": {"precision": 0.9, "recall": 0.95}}},
 "cve_suppression": {"suppressed": 5, "kept": 18},
 "report_md": "…a short Markdown table, for the deck…"}
```

**Done when:** it runs on the sample files (recall comes out below 1.0 on purpose: two assets are missing) and prints a Markdown summary we can paste into the PPT. The real ground truth will be our test estate on `ishan-gupta.dev`.

## 4. `ai/logo_match`: brand logo matching (priority 3, stretch)

Is the bank's logo on this page? This is how we attribute SaaS tenants like `au.<vendor>.com`, as the panel described, and how we catch phishing pages.

**Input:** `ai/fixtures/logo_candidates.json` with `reference_logos[]` (image paths) and `candidates[]{id, screenshot}`. Screenshots will come from the engine's `gowitness` module.

**Output:** `[{"id": "...", "match": true, "score": 0.87, "method": "clip+phash", "box": [x, y, w, h] | null, "fallback": false}]`

Start with perceptual hashes and template matching (cheap), and add a small CLIP model only if needed. Sample images aren't in git yet: make a fake bank logo, plus 3 screenshots (one containing the logo, one phishing page reusing it, one unrelated) and save them under `ai/fixtures/logos/`.
