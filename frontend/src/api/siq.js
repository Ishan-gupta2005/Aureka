import { useEffect, useState } from "react";

// One analysis snapshot powers every page. Served by the SurfaceIQ platform (FastAPI, /api/result): either the
// synthetic demo bank or the latest live engine scan. Falls back to the bundled demo snapshot when the API is down,
// so the UI also works as a static demo.
let cache = null;
let inflight = null;
let seed = "nimbussfb.example";
const listeners = new Set();

export async function loadResult(force = false) {
  if (cache && !force) return cache;
  if (!inflight || force) {
    inflight = fetch("/api/result")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .catch(() => fetch("/demo-result.json").then((r) => r.json()))
      .then((d) => {
        cache = d;
        inflight = null;
        seed = d?.org?.seed_domains?.[0] || seed;
        listeners.forEach((fn) => fn(d));
        return d;
      });
  }
  return inflight;
}

export function useResult() {
  const [data, setData] = useState(cache);
  useEffect(() => {
    listeners.add(setData);
    loadResult().then(setData);
    return () => listeners.delete(setData);
  }, []);
  return data;
}

export async function listSources() {
  const r = await fetch("/api/sources");
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function switchSource(source, domain) {
  const q = new URLSearchParams({ source, ...(domain ? { domain } : {}) });
  const r = await fetch(`/api/source?${q}`, { method: "POST" });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || `HTTP ${r.status}`);
  return loadResult(true);
}

// Strip the organisation's seed domain from host names for compact display.
export const short = (h = "") => (h === seed ? h : h.replace(new RegExp(`\.${seed.replace(/\./g, "\.")}$`), ""));
