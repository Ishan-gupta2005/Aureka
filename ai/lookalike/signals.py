"""Signals for the look-alike classifier. Pure functions, no dependencies.

Every signal comes straight from the candidate's own fields (domain, page_title,
cert_org, favicon_matches_org, source, registered, mx) and the org/owned_domains
block, so each reason the classifier gives can be traced to the input.
"""
from __future__ import annotations

import re

# Two-level public suffixes we may meet in Indian bank estates. Not a full PSL,
# just enough to find the registrable label ("nimbussfb" in nimbussfb.co.in).
TWO_LEVEL_SUFFIXES = {"co.in", "net.in", "org.in", "firm.in", "gen.in", "ind.in",
                      "co.uk", "org.uk", "com.au", "com.sg"}

# Multi-character look-alikes first, then single characters.
HOMOGLYPHS = [("rn", "m"), ("vv", "w"), ("cl", "d"),
              ("0", "o"), ("1", "l"), ("3", "e"), ("5", "s"), ("@", "a")]

URGENCY_WORDS = ("update", "verify", "block", "suspend", "urgent", "expire", "immediately",
                 "avoid", "locked", "limited", "kyc", "re-activate", "reactivate", "deadline")
LURE_WORDS = ("sign in", "sign-in", "login", "log in", "password", "otp", "net banking",
              "netbanking", "pin", "cvv", "credentials", "account")
PHISHING_FEEDS = ("openphish", "phishtank", "urlhaus")

# Signal groups that the ablation can switch off one at a time.
GROUPS = ("similarity", "title_brand", "title_urgency", "favicon", "cert_org", "registration", "feed")


def levenshtein(a: str, b: str) -> int:
    """Classic edit distance (insert, delete, substitute), O(len(a)*len(b))."""
    if a == b:
        return 0
    if not a or not b:
        return len(a) + len(b)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def normalise_homoglyphs(s: str) -> str:
    for src, dst in HOMOGLYPHS:
        s = s.replace(src, dst)
    return s


def clean_domain(d) -> str:
    return str(d or "").strip().lower().rstrip(".")


def registrable_label(domain: str) -> str:
    """'a.b.nimbussfb.co.in' -> 'nimbussfb'; 'login-secure.example' -> 'login-secure'."""
    parts = domain.split(".")
    if len(parts) >= 3 and ".".join(parts[-2:]) in TWO_LEVEL_SUFFIXES:
        return parts[-3]
    return parts[-2] if len(parts) >= 2 else parts[0]


def is_owned(domain: str, owned: list[str]) -> bool:
    """Exact match or a true subdomain. A substring test would be a bug:
    'nimbussfb.example.login-secure.example' contains the owned domain but is not ours."""
    return any(domain == o or domain.endswith("." + o) for o in owned)


def embeds_owned(domain: str, owned: list[str]) -> str | None:
    """Owned domain used as a label sequence (or hyphenated) inside a domain we don't own."""
    dotted = "." + domain + "."
    for o in owned:
        if "." + o + "." in dotted or o.replace(".", "-") in domain:
            return o
    return None


def _brand_tokens(org: dict, owned: list[str]) -> tuple[list[str], list[str]]:
    """Split brand keywords into strong (really identify the org) and generic ones.

    'nimbus' is an ordinary word (Nimbus Travels exists), so on its own it is weak.
    Strong: owned-domain labels, the org name, and multi-word brand keywords.
    """
    name = (org.get("name") or "").lower().strip()
    labels = {registrable_label(o) for o in owned} | {registrable_label(clean_domain(s))
                                                     for s in org.get("seed_domains", [])}
    kws = [k.lower().strip() for k in org.get("brand_keywords", []) if k and k.strip()]
    strong = {t for t in labels | {name} if t}
    strong |= {k for k in kws if k in labels or " " in k}
    generic = [k for k in kws if k not in strong]
    return sorted(strong), sorted(generic)


def _org_core(org: dict) -> str:
    name = (org.get("name") or "").lower()
    return re.sub(r"\b(ltd|limited|pvt|private|inc|llc)\b\.?", "", name).strip(" .,")


def _has_word(text: str, word: str) -> bool:
    return re.search(r"(?<![a-z0-9])" + re.escape(word) + r"(?![a-z0-9])", text) is not None


def compute(candidate: dict, org: dict, owned_domains: list[str]) -> dict:
    """All signals for one candidate, JSON-serialisable."""
    owned = [clean_domain(o) for o in (owned_domains or org.get("seed_domains") or []) if o]
    domain = clean_domain(candidate.get("domain"))
    label = registrable_label(domain) if domain else ""
    strong, generic = _brand_tokens(org, owned)
    owned_labels = sorted({registrable_label(o) for o in owned}) or [""]

    raw = min(levenshtein(label, o) for o in owned_labels)
    norm = min(levenshtein(normalise_homoglyphs(label), normalise_homoglyphs(o)) for o in owned_labels)
    closest = min(owned_labels, key=lambda o: levenshtein(normalise_homoglyphs(label), normalise_homoglyphs(o)))
    threshold = max(1, len(closest) // 4)

    title = str(candidate.get("page_title") or "")
    t = title.lower()
    cert_org = candidate.get("cert_org")
    core = _org_core(org)
    cert_is_org = bool(cert_org) and bool(core) and core in str(cert_org).lower()
    source = str(candidate.get("source") or "").lower()

    return {
        "owned": is_owned(domain, owned),
        "edit_distance": raw,
        "normalized_distance": norm,
        "closest_owned_label": closest,
        "homoglyph": norm < raw,
        "close_lookalike": label not in owned_labels and (norm <= threshold),
        # keyword stuffing, e.g. 'nimbussfb-kyc-update'
        "brand_in_domain": bool(label) and label not in owned_labels
                           and any(s.replace(" ", "") in label for s in strong),
        "embeds_owned_domain": embeds_owned(domain, owned) if not is_owned(domain, owned) else None,
        "brand_in_title": any(_has_word(t, k) for k in strong + generic),
        "strong_brand_in_title": any(_has_word(t, k) for k in strong),
        "brand_words_in_title": [k for k in strong + generic if _has_word(t, k)],
        "urgency_language": any(_has_word(t, w) for w in URGENCY_WORDS),
        "urgency_words": [w for w in URGENCY_WORDS if _has_word(t, w)],
        "credential_lure": any(_has_word(t, w) for w in LURE_WORDS),
        "lure_words": [w for w in LURE_WORDS if _has_word(t, w)],
        "favicon_match": bool(candidate.get("favicon_matches_org")),
        "cert_org": cert_org,
        "cert_org_matches_org": cert_is_org,
        "cert_org_other": bool(cert_org) and not cert_is_org,
        "registered": candidate.get("registered"),  # None = not reported
        "mx": candidate.get("mx"),
        "live_page": bool(title),
        "phishing_feed": source if source in PHISHING_FEEDS else None,
    }


def disable(sig: dict, groups) -> dict:
    """Copy of ``sig`` with whole signal groups switched off (for the ablation)."""
    s = dict(sig)
    groups = set(groups or ())
    if "similarity" in groups:
        s.update(homoglyph=False, close_lookalike=False, brand_in_domain=False, embeds_owned_domain=None)
    if "title_brand" in groups:
        s.update(brand_in_title=False, strong_brand_in_title=False, brand_words_in_title=[])
    if "title_urgency" in groups:
        s.update(urgency_language=False, urgency_words=[], credential_lure=False, lure_words=[])
    if "favicon" in groups:
        s.update(favicon_match=False)
    if "cert_org" in groups:
        s.update(cert_org=None, cert_org_matches_org=False, cert_org_other=False)
    if "registration" in groups:
        s.update(registered=None, mx=None)
    if "feed" in groups:
        s.update(phishing_feed=None)
    return s
