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

// ---- analyst workflow ---------------------------------------------------------------------------------
// Uses the platform API when it is reachable; on the static demo (no API) decisions live in this browser.
export const STATUSES = ["open", "acknowledged", "in_progress", "resolved", "false_positive", "accepted_risk"];
const who = () => ({ "X-SIQ-User": localStorage.getItem("siq_user") || "analyst", "X-SIQ-Role": "analyst" });
const localKey = () => `siq_workflow_${cache?.source === "live" ? cache?.scan?.target : "demo"}`;
const wfListeners = new Set();
let wfCache = null;

export async function loadWorkflow(force = false) {
  if (wfCache && !force) return wfCache;
  try {
    const r = await fetch("/api/workflow");
    if (!r.ok || !(r.headers.get("content-type") || "").includes("json")) throw new Error("no api");
    wfCache = { mode: "api", items: (await r.json()).items };
  } catch (_) {
    wfCache = { mode: "local", items: JSON.parse(localStorage.getItem(localKey()) || "{}") };
  }
  wfListeners.forEach((fn) => fn(wfCache));
  return wfCache;
}

export function useWorkflow() {
  const [wf, setWf] = useState(wfCache);
  useEffect(() => {
    wfListeners.add(setWf);
    loadWorkflow().then(setWf);
    return () => wfListeners.delete(setWf);
  }, []);
  return wf || { mode: "local", items: {} };
}

export async function setFindingStatus(id, status, owner, note) {
  const wf = await loadWorkflow();
  const rec = { status, owner, note, updated_at: new Date().toISOString(), updated_by: who()["X-SIQ-User"] };
  if (wf.mode === "api") {
    const r = await fetch("/api/workflow", { method: "POST", headers: { "Content-Type": "application/json", ...who() },
      body: JSON.stringify({ id, status, owner, note }) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || `HTTP ${r.status}`);
    wf.items[id] = await r.json();
  } else {
    wf.items[id] = rec;
    localStorage.setItem(localKey(), JSON.stringify(wf.items));
  }
  wfCache = { ...wf };
  wfListeners.forEach((fn) => fn(wfCache));
  return wf.items[id];
}

export async function fetchAudit() {
  try {
    const r = await fetch("/api/audit?limit=100");
    if (!r.ok || !(r.headers.get("content-type") || "").includes("json")) return null;
    return r.json();
  } catch (_) {
    return null;
  }
}
