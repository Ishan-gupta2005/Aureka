import { useEffect, useState } from "react";
import { XMarkIcon, ShieldExclamationIcon } from "@heroicons/react/24/outline";
import { Pri } from "./ui";
import { ValidationTag, AiPanel, VALIDATION } from "./Insight";
import { useWorkflow, setFindingStatus, STATUSES } from "../api/siq";

function Workflow({ f }) {
  const wf = useWorkflow();
  const cur = wf.items[f.id] || {};
  const [owner, setOwner] = useState(cur.owner || "");
  const [note, setNote] = useState(cur.note || "");
  const [err, setErr] = useState(null);
  useEffect(() => { setOwner(cur.owner || ""); setNote(cur.note || ""); }, [f.id, cur.owner, cur.note]);
  const save = (status) => setFindingStatus(f.id, status, owner || null, note || null).then(() => setErr(null)).catch((e) => setErr(e.message));
  return (
    <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Workflow</h3>
        <span className="text-[11px] text-slate-500">{wf.mode === "api" ? "saved to the platform · audited" : "demo: saved in this browser"}</span>
      </div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {STATUSES.map((s) => (
          <button key={s} onClick={() => save(s)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${(cur.status || "open") === s ? "bg-emerald-500 text-white" : "bg-slate-800 text-slate-400 hover:text-white"}`}>
            {s.replace("_", " ")}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input value={owner} onChange={(e) => setOwner(e.target.value)} onBlur={() => owner !== (cur.owner || "") && save(cur.status || "open")}
          placeholder="Owner (team or person)" className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white placeholder-slate-600" />
        <input value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== (cur.note || "") && save(cur.status || "open")}
          placeholder="Note" className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white placeholder-slate-600" />
      </div>
      {cur.updated_at && <p className="mt-2 text-[11px] text-slate-500">last change {String(cur.updated_at).slice(0, 16).replace("T", " ")} by {cur.updated_by || "analyst"}</p>}
      {err && <p className="mt-2 text-xs text-red-400">{err}</p>}
    </div>
  );
}

export default function FindingDrawer({ finding, onClose }) {
  if (!finding) return null;
  const f = finding;
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/50" onClick={onClose}>
      <div className="h-full w-[560px] overflow-y-auto border-l border-slate-800 bg-slate-950 p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-500/10">
              <ShieldExclamationIcon className="h-5 w-5 text-red-400" />
            </div>
            <div>
              <Pri p={f.priority} score={f.score} />
              <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">{f.type} · confidence {Math.round(f.confidence * 100)}% <ValidationTag state={f.validation_state} /></p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white">
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>
        <h2 className="text-lg font-semibold text-white">{f.title}</h2>
        <p className="mt-1 font-mono text-sm text-emerald-400">{f.host}</p>
        {f.validation_state && <p className="mt-2 text-xs text-slate-500">{VALIDATION[f.validation_state]?.[2]}</p>}
        {f.ai && <div className="mt-4"><AiPanel ai={f.ai} title="AI analyst: does this CVE really apply?" /></div>}

        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Evidence</h3>
          <ul className="space-y-2">
            {f.evidence.map((e, i) => (
              <li key={i} className="flex gap-2 text-sm text-slate-300">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                <span>{e}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900 p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Why this score</h3>
          <dl className="grid grid-cols-[170px_1fr] gap-x-3 gap-y-2 text-sm">
            {Object.entries(f.breakdown || {}).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-slate-500">{k}</dt>
                <dd className="text-slate-200">{String(v)}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mt-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-400">Recommended action</h3>
          <p className="text-sm text-slate-300">{recommend(f)}</p>
        </div>
        <Workflow f={f} />
      </div>
    </div>
  );
}

function recommend(f) {
  const t = f.type;
  if (t === "Vulnerability") return "Patch or isolate the component; if it is non-production, remove internet exposure first. Track against RBI patch-management timelines.";
  if (t === "Sub-domain takeover") return "Delete the dangling DNS record (or re-claim the cloud resource) today; then monitor CT logs for certificates issued on this name.";
  if (t === "Brand / phishing") return "Initiate takedown with the registrar/host, block the domain on email gateways, and alert customers via official channels.";
  if (t === "Third-party / supply chain") return "Review vendor contract & due diligence (RBI outsourcing direction), enforce Subresource Integrity / CSP on login pages, and limit the script to non-sensitive pages.";
  if (t === "API exposure") return "Put the API behind the gateway with authentication, remove public documentation from non-prod, and register it in the API catalogue.";
  if (t === "Data exposure") return "Disable or restrict the endpoint, rotate any secrets it exposed, and review access logs for prior access.";
  if (t === "Vulnerable component") return "Upgrade the library to a fixed release, pin it with Subresource Integrity, and add it to the dependency inventory with an owner.";
  if (f.validation_state === "contradicted") return "Likely a false positive (see the contradicting evidence). Confirm, then mark it false positive so it stops resurfacing.";
  if (/directory listing/i.test(f.title)) return "Disable directory indexing on the web server and remove build artefacts or logs from the web root.";
  if (t === "End-of-life") return "Plan migration off the unsupported stack; until then, restrict access and add compensating WAF rules.";
  return "Restrict internet exposure (VPN / IP allow-list) and add the asset to the CMDB with an owner.";
}
