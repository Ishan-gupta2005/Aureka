// Shared bits for showing how sure SurfaceIQ is: validation state and the local AI analyst's answer.
import { CpuChipIcon } from "@heroicons/react/24/outline";
import { Tag } from "./ui";

export const VALIDATION = {
  validated: ["validated", "emerald", "Confirmed by an explicit, authorised safe check."],
  observed: ["observed", "cyan", "Seen directly in a response or DNS record."],
  inferred: ["inferred", "amber", "Deduced from evidence (for example a version inside an affected range); not directly proven."],
  contradicted: ["contradicted", "slate", "Other evidence argues against it; kept and down-ranked with the reason."],
};

export function ValidationTag({ state }) {
  const v = VALIDATION[state] || VALIDATION.inferred;
  return <span title={v[2]}><Tag tone={v[1]}>{v[0]}</Tag></span>;
}

const VERDICT_TONE = { applies: "red", likely: "orange", possible: "amber", unlikely: "slate", owned: "emerald",
  likely_owned: "cyan", lookalike: "red", unrelated: "slate", explained: "violet" };

export function AiBadge({ ai }) {
  if (!ai) return null;
  return <span title={ai.summary}><Tag tone={VERDICT_TONE[ai.verdict] || "violet"}>AI: {String(ai.verdict).replace("_", " ")}</Tag></span>;
}

export function AiPanel({ ai, title = "AI analyst" }) {
  if (!ai) return null;
  const engine = ai.fallback ? "rule engine (local LLM offline)" : `local LLM · ${ai.model || "Ollama"}`;
  return (
    <div className="rounded-xl border border-violet-500/25 bg-violet-500/5 p-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-violet-300"><CpuChipIcon className="h-4 w-4" />{title}</h3>
        <span className="text-[11px] text-slate-500">{engine}</span>
      </div>
      <p className="text-sm text-slate-200"><AiBadge ai={ai} /> <span className="ml-1 text-xs text-slate-400">confidence {Math.round((ai.confidence || 0) * 100)}%</span></p>
      {ai.summary && <p className="mt-2 text-sm text-slate-300">{ai.summary}</p>}
      {ai.reasons?.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-400">{ai.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>}
      {ai.uncertain?.length > 0 && (
        <div className="mt-2 rounded-lg bg-slate-900/60 p-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-300">What it can't confirm</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-slate-400">{ai.uncertain.map((u, i) => <li key={i}>{u}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
