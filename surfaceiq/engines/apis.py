"""
API inventory (Task 2): REST / SOAP / GraphQL discovered from passively observable documentation
endpoints (OpenAPI/Swagger, WSDL, GraphQL introspection), gateway headers and 401 challenges.

Each API records type, version, documentation, auth mechanism and exposure, and is compared to the
bank's documented API catalogue -> undocumented ("shadow") APIs and undocumented endpoints.
"""
import json

# Well-known places APIs publish their documentation (used by the engine's siq_api_docs module).
DOC_PATHS = ["/openapi.json", "/swagger.json", "/v3/api-docs", "/v2/api-docs", "/api-docs", "/swagger/v1/swagger.json",
             "/api/openapi.json", "/.well-known/openapi.json", "/?wsdl"]


def parse_doc(path, body):
    """An API documentation document (OpenAPI/Swagger JSON or WSDL) -> API-inventory path entry, else None."""
    body = body or ""
    if "<wsdl:definitions" in body or ("<definitions" in body and "wsdl" in body.lower()):
        return {"path": path, "doc": "wsdl", "status": 200, "version": None, "title": None, "endpoints": []}
    if not body.lstrip().startswith("{"):
        return None
    try:
        spec = json.loads(body)
    except ValueError:
        return None
    if not isinstance(spec, dict) or not ({"openapi", "swagger"} & set(spec)) or not isinstance(spec.get("paths"), dict):
        return None
    info = spec.get("info") or {}
    return {"path": path, "doc": "openapi", "status": 200, "version": info.get("version"), "title": info.get("title"),
            "spec_version": spec.get("openapi") or spec.get("swagger"), "endpoints": sorted(spec["paths"])[:200],
            "servers": [x.get("url") for x in spec.get("servers") or [] if isinstance(x, dict)][:5]}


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
    # without the bank's API catalogue nothing can be called "shadow": documented stays None (unknown)
    have_catalogue = bool(catalogue)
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
            elif path.startswith(("/v1", "/v2", "/api")) or p.get("api_hint"):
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
            if not have_catalogue:
                documented = None  # unknown, not "shadow"
            elif not documented:
                issues.append("Not in the bank's API catalogue (shadow API)")
            internal = sorted(e for e in endpoints if "/internal" in e.lower() or "/admin" in e.lower())
            if doc and internal:
                issues.append(f"Internal endpoint(s) listed in public documentation: {', '.join(internal[:3])}")
            if p.get("leak"):
                issues.append(p["leak"])
            apis.append({
                "host": obs["host"], "path": path, "type": typ, "version": version,
                "documentation": doc or "none", "auth": auth, "endpoints": endpoints,
                "sensitive_endpoints": sensitive, "documented_in_catalogue": documented,
                "environment": env_by_host.get(obs["host"]), "issues": issues,
                "evidence": p.get("evidence") or f"GET {path} -> HTTP {p.get('status')} ({p.get('content_type')})",
                "confidence": 0.95 if doc else 0.7,
            })
        # actuator leak not attached to an API doc
        for p in http.get("paths") or []:
            if p.get("leak") and not any(a["host"] == obs["host"] and a["path"] == p["path"] for a in apis):
                pass
    return apis
