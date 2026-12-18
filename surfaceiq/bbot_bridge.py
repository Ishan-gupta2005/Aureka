"""
Bridge between the SurfaceIQ engine (our BBOT fork) and the SurfaceIQ intelligence platform.

1. `http_event_to_obs()` / `http_to_obs()` : BBOT HTTP_RESPONSE event (or its data) -> SurfaceIQ observation
2. `ndjson_to_scan()` : a whole BBOT NDJSON scan (output.json / surfaceiq.ndjson) -> SurfaceIQ scan snapshot
                        consumed by every platform engine (attribution, environment, CVE, supply chain, risk...)
"""
import json
import re
from urllib.parse import urlparse
from collections import defaultdict

SCRIPT_RX = re.compile(r"<script[^>]+src=[\"']([^\"']+)", re.I)
TRACK_RX = re.compile(r"\b(GTM-[A-Z0-9]{4,}|UA-\d{4,}-\d+|G-[A-Z0-9]{6,})\b")
CANON = {"server": "Server", "x_powered_by": "X-Powered-By", "x_aspnet_version": "X-AspNet-Version", "via": "Via",
         "x_jenkins": "X-Jenkins", "www_authenticate": "WWW-Authenticate", "strict_transport_security": "Strict-Transport-Security",
         "x_frame_options": "X-Frame-Options", "x_hudson": "X-Hudson"}
MARKERS = ["login-form", "password", "otp", "Whitelabel Error Page", "springdoc", "/remote/login", "/tmui/login.jsp",
           "NoSuchBucket", "The specified bucket does not exist", "debug=true", "Apache Tomcat/", "\"version\":\"",
           "<address>Apache/"]
# markers whose following text carries a version, kept as a 40-character snippet instead of the bare marker
SNIPPET_MARKERS = ("Apache Tomcat/", "\"version\":\"", "<address>Apache/")


def http_to_obs(d: dict, body: str | None = None) -> dict:
    """`body` overrides d["body"]: BBOT 3 keeps the response body off the event data (see `http_event_to_obs`)."""
    hdr = d.get("header") or {}
    headers = {CANON.get(k, k.replace("_", "-").title()): v for k, v in hdr.items()}
    cookies = [c.split("=", 1)[0].strip() for c in re.split(r",\s*(?=[A-Za-z0-9_.\-]+=)", hdr.get("set_cookie", "")) if "=" in c]
    body = body if body is not None else (d.get("body") or "")
    markers = []
    for m in MARKERS:
        i = body.find(m)
        if i >= 0:
            markers.append(body[i:i + 40] if m in SNIPPET_MARKERS else m)
    if re.search(r"type=[\"']password", body, re.I):
        markers.append("login-form")
    ci = d.get("cert_info") or {}
    return {
        "host": d.get("host"),
        "http": {"status": d.get("status_code"), "title": d.get("title", ""), "headers": headers, "cookies": cookies,
                 "scripts": SCRIPT_RX.findall(body)[:50], "body_markers": markers,
                 "tracking_ids": sorted(set(TRACK_RX.findall(body))), "favicon": None, "paths": []},
        "tls": ({"issuer": ci.get("issuer"), "subject_o": None, "sans": ci.get("sans") or [], "not_after": ci.get("not_after"),
                 "protocols": [], "self_signed": False} if ci else None),
    }


def http_event_to_obs(event) -> dict:
    """Observation from a live BBOT HTTP_RESPONSE event. In BBOT 3 the body is not in `event.data`
    (it can be spilled to disk); `event.body` is the only reliable way to read it."""
    return http_to_obs(event.data, body=getattr(event, "body", None))


def _response_rank(data: dict) -> tuple:
    """Which HTTP response best describes a host: a real page beats a redirect to it (http:// -> https://
    is a 3xx with no content), and the root page beats deeper paths."""
    status = data.get("status_code") or 0
    return (not 300 <= status < 400, data.get("path") in ("/", ""), status == 200)


def _api_from_finding(module, data):
    """API documentation / schema reported by an engine module, as an API-inventory path entry."""
    if not isinstance(data, dict):
        return None
    if module == "graphql_introspection":
        path = urlparse(data.get("url") or "").path or "/graphql"
        return {"path": path, "doc": "graphql-introspection", "status": 200, "endpoints": [],
                "evidence": f"GraphQL introspection query answered at {data.get('url')}"}
    return None


def _api_hint(data):
    """API evidence in one HTTP response: an API document (OpenAPI/WSDL), or a JSON endpoint that demands
    authentication (401), which is an API even without documentation."""
    from surfaceiq.engines.apis import parse_doc
    if data.get("status_code") == 200 and data.get("body"):
        path = data.get("path") or "/"
        if data.get("url", "").endswith("?wsdl"):
            path = "/?wsdl"
        doc = parse_doc(path, data["body"])
        if doc:
            return {**doc, "evidence": f"{doc['doc']} document fetched from {data.get('url')}"}
    ctype = (data.get("content_type") or "").lower()
    if data.get("status_code") == 401 and "json" in ctype:
        path = data.get("path") or "/"
        return {"path": path, "status": 401, "content_type": ctype, "doc": None, "api_hint": True,
                "evidence": f"{data.get('url')} answers 401 with a JSON body (an authenticated API)"}
    return None


def ndjson_to_scan(path, scan_id=None):
    hosts = defaultdict(lambda: {"sources": set(), "dns": {}, "ip_info": [], "ports": set(), "tls": None, "http": None,
                                 "_paths": {}})
    engine_findings, technologies = [], []
    taken_at = None
    for line in open(path, encoding="utf-8"):
        line = line.strip()
        if not line:
            continue
        e = json.loads(line)
        # BBOT 3 serialises string data as "data" and dict data (HTTP_RESPONSE, FINDING, TECHNOLOGY...) as "data_json"
        t, data, host = e.get("type"), e.get("data_json", e.get("data")), e.get("host")
        taken_at = taken_at or e.get("timestamp")
        if t == "SCAN":
            scan_id = scan_id or (data.get("name") if isinstance(data, dict) else None)
            continue
        if not host:
            continue
        h = hosts[host]
        h["sources"].add(e.get("module", "engine"))
        if t == "DNS_NAME":
            for rtype, vals in (e.get("dns_children") or {}).items():
                vals = sorted(vals)
                h["dns"][rtype] = vals[0] if rtype == "CNAME" else vals
            for ip in e.get("resolved_hosts") or []:
                if re.match(r"^\d+\.\d+\.\d+\.\d+$", ip) and ip not in [x["ip"] for x in h["ip_info"]]:
                    h["ip_info"].append({"ip": ip})
        elif t == "OPEN_TCP_PORT":
            h["ports"].add(int(str(data).rsplit(":", 1)[-1]))
        elif t == "HTTP_RESPONSE" and isinstance(data, dict):
            o = http_to_obs(data)
            rank = _response_rank(data)
            if h["http"] is None or rank > h["_http_rank"]:
                h["http"], h["_http_rank"] = o["http"], rank
            h["tls"] = o["tls"] or h["tls"]
            api = _api_hint(data)
            if api:
                h["_paths"].setdefault(api["path"], api)
        elif t == "TECHNOLOGY":
            technologies.append({"host": host, **data})
        elif t in ("FINDING", "VULNERABILITY"):
            engine_findings.append({"host": host, "module": e.get("module"), **data})
            api = _api_from_finding(e.get("module"), data)
            if api:
                h["_paths"][api["path"]] = {**h["_paths"].get(api["path"], {}), **api}
    if isinstance(taken_at, (int, float)):  # BBOT 3 timestamps are epoch seconds
        from datetime import datetime, timezone
        taken_at = datetime.fromtimestamp(taken_at, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    obs = []
    for host, h in hosts.items():
        h.pop("_http_rank", None)
        paths = list(h.pop("_paths").values())
        if paths:
            h["http"] = {**(h["http"] or {"status": None, "title": "", "headers": {}, "cookies": [], "scripts": [],
                                           "body_markers": [], "tracking_ids": [], "favicon": None}), "paths": paths}
        obs.append({**h, "host": host, "sources": sorted(h["sources"]), "ports": sorted(h["ports"])})
    return {"scan_id": scan_id or "bbot-scan", "taken_at": taken_at, "observations": obs,
            "engine_findings": engine_findings, "engine_technologies": technologies}
