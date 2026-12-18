"""Deterministic, rule-based answers for the analyst tasks.

This is the fallback used whenever the LLM is unavailable or returns junk, and
the reference the LLM answer is cross-checked against. Every reason points at
an index in the task's ``evidence`` list. Indexes always refer to the evidence
exactly as given (duplicates included), never to a cleaned-up copy.
"""
from __future__ import annotations

import re

FREE_CA_MARKERS = ("let's encrypt", "zerossl", "buypass")
URGENCY_WORDS = ("update", "kyc", "verify", "block", "suspend", "urgent", "expire",
                 "login", "sign in", "password", "otp", "reward", "refund")
STRONG_OWNERSHIP = ("certificate O=", "certificate SAN shared with", "analytics ID")


# ---------------------------------------------------------------- helpers

def clean_evidence(item: str) -> str:
    """Repair evidence text without changing its meaning.

    Known input bug: a DNS value that was a plain string got joined character
    by character (``DNS CNAME = o, u, t, l, ...``). Rejoin it so a reader (or
    the LLM) sees ``outlook.office365.com``. Anything else is returned as is.
    """
    m = re.match(r"^(DNS \w+ = )(.*)$", item)
    if m:
        parts = m.group(2).split(", ")
        if len(parts) > 3 and all(len(p) == 1 for p in parts):
            return m.group(1) + "".join(parts)
    return item


def _find(evidence: list[str], pred) -> list[int]:
    return [i for i, e in enumerate(evidence) if pred(e)]


def _first(evidence: list[str], prefix: str) -> int | None:
    hits = _find(evidence, lambda e: e.startswith(prefix))
    return hits[0] if hits else None


def _value(evidence: list[str], idx: int | None, prefix: str) -> str:
    if idx is None:
        return ""
    v = clean_evidence(evidence[idx])[len(prefix):].strip()
    return v.strip("'\"")


def _in_seed(host: str, seeds: list[str]) -> bool:
    host = host.lower().rstrip(".")
    return any(host == s.lower() or host.endswith("." + s.lower()) for s in seeds)


def _strong_brand_tokens(org: dict) -> list[str]:
    """Brand words that really identify the org (not generic words like 'nimbus')."""
    name = (org.get("name") or "").lower()
    seeds = [s.split(".")[0].lower() for s in org.get("seed_domains", [])]
    kws = [k.lower() for k in org.get("brand_keywords", [])]
    # A keyword is "strong" if it is the seed label, the org name, or a multi-word
    # brand. A single common word that is only a prefix of the name is weak.
    strong = {name, *seeds}
    strong.update(k for k in kws if k in seeds or " " in k)
    return sorted(t for t in strong if t)


def _org_core_name(org: dict) -> str:
    name = (org.get("name") or "").lower()
    return re.sub(r"\b(ltd|limited|pvt|private|inc|llc)\b\.?", "", name).strip(" .,")


def _lc(text: str) -> str:
    return text[:1].lower() + text[1:]


def _join(items: list[str]) -> str:
    return items[0] if len(items) == 1 else ", ".join(items[:-1]) + " and " + items[-1]


def _result(task, verdict, confidence, reasons, used, uncertain, summary):
    return {
        "id": task.get("id"),
        "task": task.get("task"),
        "verdict": verdict,
        "confidence": round(max(0.0, min(1.0, float(confidence))), 2),
        "reasons": reasons,
        "evidence_used": sorted(set(used)),
        "uncertain": uncertain,
        "summary": summary,
    }


# ------------------------------------------------------------ attribution

def attribution_signals(task: dict) -> dict:
    """Evidence indexes for each attribution signal. Shared with provenance."""
    ev = task.get("evidence") or []
    org = task.get("org") or {}
    host = (task.get("asset") or {}).get("host", "")
    core = _org_core_name(org)
    strong_brand = _strong_brand_tokens(org)
    weak_brand = [k.lower() for k in org.get("brand_keywords", []) if k.lower() not in strong_brand]

    def cert_o_matches(e):
        return e.startswith("certificate O=") and core and core in e.lower()

    def cert_o_other(e):
        return e.startswith("certificate O=") and not cert_o_matches(e)

    title_idx = _first(ev, "page title =")
    title = _value(ev, title_idx, "page title =").lower()
    issuer_idx = _first(ev, "certificate issuer=")
    issuer = _value(ev, issuer_idx, "certificate issuer=").lower()

    return {
        "host": host,
        "in_seed": _in_seed(host, org.get("seed_domains", [])),
        "seed_ev": _find(ev, lambda e: e == "subdomain of seed domain"),
        "cert_o": _find(ev, cert_o_matches),
        "cert_o_other": _find(ev, cert_o_other),
        "san": _find(ev, lambda e: e.startswith("certificate SAN shared with")),
        "analytics": _find(ev, lambda e: e.startswith("analytics ID") and "matches organisation" in e),
        "favicon": _find(ev, lambda e: e.startswith("favicon hash matches")),
        "title_idx": title_idx,
        "title": _value(ev, title_idx, "page title ="),
        "strong_brand_in_title": any(t in title for t in strong_brand) or (core and core in title),
        "weak_brand_in_title": any(t in title for t in weak_brand),
        "urgency_in_title": [w for w in URGENCY_WORDS if w in title],
        "issuer_idx": issuer_idx,
        "free_cert": any(m in issuer for m in FREE_CA_MARKERS),
    }


def attribution(task: dict) -> dict:
    s = attribution_signals(task)
    host = s["host"]
    seeds = ", ".join(task.get("org", {}).get("seed_domains", []))
    reasons, used, uncertain = [], [], []

    strong = []
    if s["cert_o"]:
        strong.append("certificate organisation matches the org")
        used += s["cert_o"]
    if s["san"]:
        strong.append("certificate SAN is shared with an org host")
        used += s["san"]
    if s["analytics"]:
        strong.append("analytics ID matches the org")
        used += s["analytics"]

    # 1. Owned: inside the seed domain plus independent ownership signals.
    if s["in_seed"] and strong:
        where = "is the seed domain" if host in task["org"]["seed_domains"] else f"is inside the seed domain {seeds}"
        reasons.append(f"{host} {where}")
        used += s["seed_ev"]
        reasons += [r[0].upper() + r[1:] for r in strong]
        if s["favicon"]:
            reasons.append("Favicon hash matches the org")
            used += s["favicon"]
        conf = min(0.97, 0.75 + 0.08 * len(strong))
        return _result(task, "owned", conf, reasons, used, uncertain,
                       f"{host} is owned by the org: it {where}, and {_join(strong)}.")

    # 2. Likely owned: inside the seed domain but nothing else ties it to the org.
    if s["in_seed"]:
        reasons.append(f"{host} is inside the seed domain {seeds}")
        used += s["seed_ev"]
        if s["favicon"]:
            reasons.append("Favicon hash matches the org")
            used += s["favicon"]
        uncertain.append("No certificate organisation, shared SAN or analytics ID ties it to the org")
        cname = _first(task.get("evidence") or [], "DNS CNAME =")
        if cname is not None:
            target = _value(task["evidence"], cname, "DNS CNAME =")
            reasons.append(f"Points (CNAME) to {target}, a third-party service")
            used.append(cname)
            uncertain.append(f"Cannot confirm the {target} tenant behind the CNAME belongs to the org")
        return _result(task, "likely_owned", 0.7, reasons, used, uncertain,
                       f"{host} is likely owned (it is under {seeds}) but has no "
                       f"independent ownership evidence.")

    # 3. Outside the seed domain but with strong ownership evidence.
    if strong:
        reasons += [r[0].upper() + r[1:] for r in strong]
        reasons.append(f"{host} is outside the seed domain {seeds}")
        uncertain.append("Domain is outside the seed; confirm registration with the org")
        return _result(task, "likely_owned", 0.65, reasons, used, uncertain,
                       f"{host} is outside {seeds} but {_join(strong)}; likely an org asset.")

    # 4. Look-alike: brand/favicon reuse on a domain the org does not control.
    imperson = []
    if s["favicon"]:
        imperson.append("Favicon hash matches the org's, on a domain outside the seed")
        used += s["favicon"]
    if s["strong_brand_in_title"]:
        imperson.append(f"Page title uses the org's brand: '{s['title']}'")
        used.append(s["title_idx"])
    if imperson:
        reasons.append(f"{host} is outside the seed domain {seeds}")
        reasons += imperson
        if s["urgency_in_title"]:
            reasons.append("Title uses urgency / account-action words: " + ", ".join(s["urgency_in_title"]))
            used.append(s["title_idx"])
        if s["free_cert"]:
            reasons.append("Certificate is from a free CA, not the org's usual issuer")
            used.append(s["issuer_idx"])
        conf = min(0.95, 0.55 + 0.12 * len(imperson) + 0.08 * bool(s["urgency_in_title"])
                   + 0.06 * s["free_cert"])
        if not s["cert_o_other"]:
            uncertain.append("No certificate organisation is given, so the operator is unknown")
        return _result(task, "lookalike", conf, reasons, used, uncertain,
                       f"{host} looks like an impersonation of the org: it reuses the brand "
                       f"outside {seeds} with no ownership evidence.")

    # 5. Unrelated.
    reasons.append(f"{host} is outside the seed domain {seeds}")
    reasons.append("No certificate, analytics ID or favicon link to the org")
    if s["weak_brand_in_title"] and s["title_idx"] is not None:
        reasons.append(f"Title shares only a generic word with the brand: '{s['title']}'")
        used.append(s["title_idx"])
    if s["cert_o_other"]:
        reasons.append("Certificate belongs to a different organisation")
        used += s["cert_o_other"]
    uncertain.append("Absence of evidence: only passive signals were checked")
    return _result(task, "unrelated", 0.75, reasons, used, uncertain,
                   f"{host} is probably unrelated to the org; nothing beyond a shared word links it.")


# ------------------------------------------------------- CVE applicability

def cve_applicability(task: dict) -> dict:
    ev = task.get("evidence") or []
    cve = task.get("cve") or {}
    cid, title = cve.get("cve", "?"), cve.get("title", "")
    host = (task.get("asset") or {}).get("host", "")
    reasons, used, uncertain = [], [], []

    notes = {i: e[len("model note:"):].strip() for i, e in enumerate(ev) if e.startswith("model note:")}
    not_met = [i for i, n in notes.items() if re.search(r"precondition not met", n, re.I)]
    no_ev = [i for i, n in notes.items() if re.search(r"\bno\b.*\bevidence at all\b", n, re.I)]
    met = [i for i, n in notes.items() if re.match(r"precondition met", n, re.I)]
    in_range = [i for i, n in notes.items() if "inside the affected range" in n.lower()]
    no_version = [i for i, n in notes.items() if "version not observable" in n.lower()]
    cannot = [i for i, n in notes.items() if n.lower().startswith("cannot verify")]
    tech = next((i for i, e in enumerate(ev)
                 if e.startswith("technology ") and not e.startswith("technology evidence")), None)

    def note(i):
        return notes[i].rstrip(".")

    # Ports named in a precondition note ("TCP 8009 ...") are supporting evidence.
    for i in met + not_met:
        for port in re.findall(r"\b(\d{2,5})\b", notes[i]):
            used += _find(ev, lambda e, p=port: e == f"open port {p}")

    for i in cannot:
        uncertain.append(note(i))
        used.append(i)

    if not_met or no_ev:
        verdict = "unlikely"
        for i in not_met + no_ev:
            reasons.append(note(i))
            used.append(i)
        if no_version:
            reasons.append(note(no_version[0]))
            used += no_version
        if tech is not None:
            used.append(tech)
        conf = 0.85 if not_met else 0.8
        summary = f"{cid} ({title}) is unlikely to apply to {host}: {_lc(note((not_met + no_ev)[0]))}."
    elif in_range:
        verdict = "applies"
        if tech is not None:
            used.append(tech)
        version = re.search(r"version=(\S+)", ev[tech]).group(1) if tech is not None else None
        if version and version != "None":
            used += _find(ev, lambda e: e.startswith("technology evidence") and version in e)
        for i in in_range + met:
            reasons.append(note(i))
            used.append(i)
        if met:
            conf = 0.9
        else:
            conf = 0.8
            uncertain.append("No precondition check was given; exposure of the vulnerable component is assumed")
        summary = f"{cid} ({title}) applies to {host}: {_lc(note(in_range[0]))}" + \
                  (f"; {_lc(note(met[0]))}." if met else ".")
    elif no_version:
        verdict = "possible"
        if tech is not None:
            used.append(tech)
        reasons.append(note(no_version[0]))
        used += no_version
        for i in met:
            reasons.append(note(i))
            used.append(i)
        uncertain.append("Version not observed, so the affected range cannot be confirmed")
        conf = 0.6
        summary = f"{cid} ({title}) may apply to {host}: the product is present but its version is unknown."
    else:
        verdict = "possible"
        if tech is not None:
            reasons.append(f"Product evidence: {ev[tech]}")
            used.append(tech)
        else:
            reasons.append("No version or precondition evidence was given for this CVE")
        uncertain.append("Not enough evidence to confirm or rule out the CVE")
        conf = 0.4
        summary = f"{cid} ({title}) cannot be confirmed or ruled out on {host} from the evidence given."

    if cve.get("kev"):
        reasons.append(f"{cid} is in CISA KEV (actively exploited); CVSS {cve.get('cvss')}")
    return _result(task, verdict, conf, reasons, used, uncertain, summary)


# --------------------------------------------------------------- provenance

def provenance(task: dict) -> dict:
    ev = task.get("evidence") or []
    host = (task.get("asset") or {}).get("host", "")
    change = task.get("change") or {}
    reasons, used, uncertain = [], [], []

    via = _find(ev, lambda e: e.startswith("discovered via "))
    sources = [ev[i][len("discovered via "):] for i in via]
    a_idx = _first(ev, "DNS A =")
    cname_idx = _first(ev, "DNS CNAME =")
    issuer_idx = _first(ev, "certificate issuer=")
    title_idx = _first(ev, "page title =")
    env_idx = _first(ev, "environment=")

    parts = []
    if sources:
        found = f"found via {', '.join(sources)}"
        if change.get("type") == "new_asset":
            found += " (first seen in this scan)"
        reasons.append(f"Discovered via {', '.join(sources)}")
        used += via
        parts.append(found)
    else:
        uncertain.append("No discovery source is recorded")

    if a_idx is not None:
        hosted = f"hosted at {_value(ev, a_idx, 'DNS A =')}"
        used.append(a_idx)
    elif cname_idx is not None:
        hosted = f"hosted at {_value(ev, cname_idx, 'DNS CNAME =')} (CNAME)"
        used.append(cname_idx)
    else:
        hosted = ""
        uncertain.append("No DNS A or CNAME record is given, so the hosting is unknown")
    if hosted:
        reasons.append(hosted[0].upper() + hosted[1:])
        if issuer_idx is not None:
            hosted += f" with a certificate from {_value(ev, issuer_idx, 'certificate issuer=')}"
            used.append(issuer_idx)
        parts.append(hosted)

    # Is this the org's own asset or someone imitating it?
    attr = attribution(task)
    title = _value(ev, title_idx, "page title =")
    env = _value(ev, env_idx, "environment=")
    if attr["verdict"] == "lookalike":
        why = f"exposed because it imitates the org's brand ('{title}') outside its domains"
        reasons.append("Attribution rules mark it as a look-alike, not an org asset")
        used += attr["evidence_used"]
        if env_idx is not None:
            uncertain.append(f"The '{env.split(' (')[0]}' environment label assumes an org asset; this host is likely not the org's")
            used.append(env_idx)
    else:
        bits = []
        if env_idx is not None:
            bits.append(f"it is a {env.split(' (')[0]} environment")
            reasons.append(f"Environment classified as {env}")
            used.append(env_idx)
        if title_idx is not None:
            bits.append(f"serves '{title}' publicly")
            used.append(title_idx)
        why = "exposed because " + " that ".join(bits) if bits else ""
        if env.lower().startswith(("development", "dev", "uat", "test", "staging")):
            reasons.append("A non-production build is reachable from the internet")
        if not bits:
            uncertain.append("No title or environment is given, so why it is exposed is unclear")
    if why:
        parts.append(why)

    conf = 0.9 - 0.2 * len(uncertain)
    summary = f"{host} was " + "; ".join(parts) + "." if parts else f"{host}: no provenance evidence given."
    return _result(task, "explained", conf, reasons, used, uncertain, summary)


HANDLERS = {"attribution": attribution, "cve_applicability": cve_applicability, "provenance": provenance}


def answer(task: dict) -> dict:
    """Rule answer for one task. Unknown task types get a safe, low-confidence reply."""
    fn = HANDLERS.get(task.get("task"))
    if fn is None:
        return _result(task, "unknown", 0.0, ["Unsupported task type"], [],
                       [f"Task type {task.get('task')!r} is not supported"], "Unsupported task type.")
    return fn(task)
