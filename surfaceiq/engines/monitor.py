"""
Continuous monitoring & change detection (Task 5).

Reuses CloudSecure's change-detection approach unchanged (`surfaceiq/common/hashing.py`): every asset's
observation is normalised (dicts/lists sorted recursively) and SHA-256 hashed. Unchanged hashes are skipped
in O(1); only changed assets get a field-level diff, and only *security-relevant* changes raise alerts.
"""
from surfaceiq.common.hashing import compute_config_hash

WATCH = {
    "http.scripts": "Third-party/first-party scripts changed",
    "http.headers": "Server headers / versions changed",
    "http.paths": "Exposed endpoints changed",
    "http.status": "HTTP status changed",
    "http.title": "Page content changed",
    "dns": "DNS records changed",
    "tls.not_after": "Certificate renewed / replaced",
    "tls.sans": "Certificate SANs changed",
    "ports": "Open ports changed",
}


def _get(o, dotted):
    for p in dotted.split("."):
        o = (o or {}).get(p) if isinstance(o, dict) else None
    return o


def _describe(field, old, new):
    if isinstance(old, list) and isinstance(new, list):
        def k(x):
            return x.get("path") if isinstance(x, dict) else x
        added = [k(x) for x in new if k(x) not in {k(y) for y in old}]
        removed = [k(x) for x in old if k(x) not in {k(y) for y in new}]
        return {"added": added, "removed": removed}
    if isinstance(old, dict) and isinstance(new, dict):
        ch = {k: [old.get(k), new.get(k)] for k in set(old) | set(new) if old.get(k) != new.get(k)}
        return {"changed": ch}
    return {"from": old, "to": new}


def diff(prev_obs, curr_obs):
    prev = {o["host"]: o for o in prev_obs}
    curr = {o["host"]: o for o in curr_obs}
    changes, unchanged = [], 0
    for h in sorted(set(curr) - set(prev)):
        changes.append({"host": h, "type": "new_asset", "detail": "First seen in this scan",
                        "hash": compute_config_hash(h, curr[h])[:12]})
    for h in sorted(set(prev) - set(curr)):
        changes.append({"host": h, "type": "removed_asset", "detail": "No longer observed"})
    for h in sorted(set(prev) & set(curr)):
        hp, hc = compute_config_hash(h, prev[h]), compute_config_hash(h, curr[h])
        if hp == hc:
            unchanged += 1
            continue
        for field, label in WATCH.items():
            o, n = _get(prev[h], field), _get(curr[h], field)
            if o != n:
                changes.append({"host": h, "type": "modified", "field": field, "label": label,
                                "delta": _describe(field, o, n), "hash_before": hp[:12], "hash_after": hc[:12]})
    return {"changes": changes, "unchanged_assets": unchanged, "assets_compared": len(set(prev) & set(curr))}
