"""SurfaceIQ look-alike / phishing classifier (CONTRACTS.md section 2).

Labels each candidate domain ``owned``, ``impersonation``, ``suspicious`` or
``benign``. ``score`` is the THREAT level in [0, 1]: higher means more dangerous,
so the threat-intel view can sort by it (owned and unregistered domains are near 0).

Rules only, by design: the rules are the method, not a degraded fallback, so
``fallback`` is false. The ``expected`` field (answer key) is never read.
"""
from __future__ import annotations

from . import signals as sigs

ANSWER_KEY_FIELDS = ("expected", "baseline")
LABELS = ("owned", "impersonation", "suspicious", "benign")


def _strip(c: dict) -> dict:
    return {k: v for k, v in c.items() if k not in ANSWER_KEY_FIELDS}


def _score(base: float, bonus: int, step: float, cap: float) -> float:
    return round(min(cap, base + step * bonus), 2)


def classify(candidate: dict, org: dict, owned_domains: list[str], disabled=()) -> dict:
    """Classify one candidate. ``disabled`` switches off signal groups (ablation only)."""
    full = sigs.compute(candidate, org, owned_domains)
    s = sigs.disable(full, disabled)
    d = sigs.clean_domain(candidate.get("domain"))
    title = candidate.get("page_title")
    reasons: list[str] = []

    def out(label, score):
        return {"domain": d, "label": label, "score": score, "reasons": reasons,
                "signals": full, "fallback": False}

    # 1. Owned: exact or a true subdomain (never a substring match).
    if s["owned"]:
        reasons.append(f"{d} is an owned domain or a subdomain of one")
        if s["cert_org_matches_org"]:
            reasons.append(f"Certificate organisation is the org's: '{s['cert_org']}'")
        if s["favicon_match"]:
            reasons.append("Favicon matches the org's")
        return out("owned", 0.0)

    lure = s["urgency_language"] or s["credential_lure"]
    lure_words = s["urgency_words"] + s["lure_words"]

    # Reasons that apply whatever the label turns out to be.
    if s["embeds_owned_domain"]:
        reasons.append(f"Embeds the owned domain '{s['embeds_owned_domain']}' but is registered under "
                       f"someone else's domain")
    if s["brand_in_domain"]:
        reasons.append(f"Domain name stuffs the brand '{s['closest_owned_label']}' with other words")
    if s["homoglyph"]:
        reasons.append(f"Homoglyph look-alike: '{sigs.registrable_label(d)}' reads as "
                       f"'{s['closest_owned_label']}' (edit distance {s['normalized_distance']} after "
                       f"normalising look-alike letters, {s['edit_distance']} before)")
    elif s["close_lookalike"]:
        n = s["edit_distance"]
        reasons.append(f"Only {n} edit{'s' if n != 1 else ''} away from '{s['closest_owned_label']}'")
    if s["favicon_match"]:
        reasons.append("Favicon matches the org's, on a domain the org does not own")
    if s["strong_brand_in_title"]:
        reasons.append(f"Page title uses the org's brand: '{title}'")
    elif s["brand_in_title"]:
        words = ", ".join(f"'{w}'" for w in s["brand_words_in_title"])
        reasons.append(f"Page title '{title}' contains only the common word {words}, "
                       f"not the org's distinctive name")
    if lure:
        reasons.append("Title uses urgency / credential-lure words: " + ", ".join(lure_words))
    if s["phishing_feed"]:
        reasons.append(f"Listed in the {s['phishing_feed']} phishing feed")
    if s["cert_org_other"]:
        reasons.append(f"Certificate belongs to a different organisation: '{s['cert_org']}'")

    # 2. Impersonation: brand reuse plus a sign of intent.
    imp = [
        s["favicon_match"] and s["brand_in_title"],
        bool(s["embeds_owned_domain"]) and (s["favicon_match"] or s["brand_in_title"] or lure),
        bool(s["phishing_feed"]) and (s["favicon_match"] or s["brand_in_title"]
                                      or s["brand_in_domain"] or bool(s["embeds_owned_domain"])),
        s["strong_brand_in_title"] and lure and not s["cert_org_other"],
        s["brand_in_domain"] and lure and not s["cert_org_other"],
    ]
    if any(imp):
        support = sum(map(bool, [s["favicon_match"], s["brand_in_title"], lure, s["phishing_feed"],
                                 s["embeds_owned_domain"], s["brand_in_domain"], s["homoglyph"]]))
        if not s["cert_org"]:
            reasons.append("No organisation named in the certificate, so the operator is unidentified")
        return out("impersonation", _score(0.75, support, 0.04, 0.99))

    # 3. Suspicious: resembles the org and is live, but no clear attack yet.
    live = s["registered"] is True or bool(s["mx"]) or s["live_page"]
    resembles = s["close_lookalike"] or s["homoglyph"] or s["brand_in_domain"] or bool(s["embeds_owned_domain"])
    if not s["cert_org_other"] and (
            (resembles and live) or s["phishing_feed"] or s["favicon_match"] or s["strong_brand_in_title"]):
        if s["registered"] is True:
            reasons.append("Domain is registered")
        if s["mx"]:
            reasons.append("Has MX records, so it can send or receive email (spear-phishing risk)")
        if not s["live_page"]:
            reasons.append("No live page seen yet; watch for one")
        bonus = sum(map(bool, [s["homoglyph"], s["mx"], s["live_page"], s["registered"] is True]))
        return out("suspicious", _score(0.45, bonus, 0.06, 0.7))

    # 4. Benign.
    if resembles and s["registered"] is False:
        reasons.append("Not registered; keep watching in case someone registers it")
        return out("benign", 0.15)
    if not (s["favicon_match"] or s["strong_brand_in_title"] or resembles):
        reasons.append("No favicon, distinctive brand name or domain similarity links it to the org")
    return out("benign", 0.05)


def run(payload) -> list:
    if isinstance(payload, list):
        payload = {"candidates": payload}
    payload = payload or {}
    org = payload.get("org") or {}
    owned = payload.get("owned_domains") or org.get("seed_domains") or []
    results = []
    for c in payload.get("candidates") or []:
        if not isinstance(c, dict):
            continue
        c = _strip(c)
        try:
            results.append(classify(c, org, owned))
        except Exception as exc:  # never crash the pipeline
            results.append({"domain": sigs.clean_domain(c.get("domain")), "label": "suspicious",
                            "score": 0.5, "reasons": [f"Classifier error ({type(exc).__name__}); "
                                                      "needs manual review"],
                            "signals": {}, "fallback": True})
    return results
