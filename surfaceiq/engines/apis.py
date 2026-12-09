"""
API inventory (Task 2): REST / SOAP / GraphQL discovered from passively observable documentation
endpoints (OpenAPI/Swagger, WSDL, GraphQL introspection), gateway headers and 401 challenges.

Each API records type, version, documentation, auth mechanism and exposure, and is compared to the
bank's documented API catalogue -> undocumented ("shadow") APIs and undocumented endpoints.
"""
SENSITIVE_HINTS = ("pan", "aadhaar", "balance", "payments", "upi", "neft", "imps", "customers", "mpin", "reset")


def _auth(obs, path):
    http = obs.get("http") or {}
    if http.get("auth_observed"):
        return http["auth_observed"]
    www = (http.get("headers") or {}).get("WWW-Authenticate", "")
    if www.lower().startswith("bearer"):
        return "oauth2-bearer"
    if path.get("status") == 401:
        return "required (unknown scheme)"
    return "unknown"


def inventory(observations, catalogue, env_by_host):
    known = {(c["host"], c["base"]) for c in catalogue}
    known_hosts = {c["host"] for c in catalogue}
    apis = []
    for obs in observations:
        http = obs.get("http") or {}
        for p in http.get("paths") or []:
            doc = p.get("doc")
            path = p["path"]
            if doc == "openapi":
                typ = "REST"
            elif doc == "wsdl":
                typ = "SOAP"
            elif doc == "graphql-introspection":
                typ = "GraphQL"
            elif path.startswith(("/v1", "/v2", "/api")):
                typ = "REST"
            else:
                continue
            endpoints = p.get("endpoints") or ([path] if typ == "REST" and not doc else [])
            sensitive = sorted({e for e in endpoints if any(h in e.lower() for h in SENSITIVE_HINTS)})
            version = p.get("version") or ("v2" if "/v2" in path else "v1" if "/v1" in path else None)
            documented = obs["host"] in known_hosts and doc == "openapi"
            if obs["host"] in known_hosts and not doc:
                documented = (obs["host"], "/" + path.strip("/").split("/")[0]) in known
            auth = _auth(obs, p)
            issues = []
            if doc and env_by_host.get(obs["host"]) != "Production":
                issues.append("API documentation publicly exposed on non-production host")
            if typ == "GraphQL":
                issues.append("GraphQL introspection enabled on internet-facing host")
            if auth in ("none", "unknown") and sensitive:
                issues.append("Sensitive endpoints with no authentication observed")
            if not documented:
                issues.append("Not in the bank's API catalogue (shadow API)")
            if p.get("leak"):
                issues.append(p["leak"])
            apis.append({
                "host": obs["host"], "path": path, "type": typ, "version": version,
                "documentation": doc or "none", "auth": auth, "endpoints": endpoints,
                "sensitive_endpoints": sensitive, "documented_in_catalogue": documented,
                "environment": env_by_host.get(obs["host"]), "issues": issues,
                "evidence": f"GET {path} -> HTTP {p.get('status')} ({p.get('content_type')})",
                "confidence": 0.95 if doc else 0.7,
            })
        # actuator leak not attached to an API doc
        for p in http.get("paths") or []:
            if p.get("leak") and not any(a["host"] == obs["host"] and a["path"] == p["path"] for a in apis):
                pass
    return apis
