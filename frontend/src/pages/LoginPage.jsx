import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const enter = async () => { await login("demo@cloudsecure.local", "demo"); navigate("/dashboard"); };
  return (
    <div className="flex min-h-screen bg-slate-950">
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden border-r border-slate-800 bg-gradient-to-br from-slate-900 via-slate-950 to-emerald-950/40 p-12 lg:flex">
        <div className="flex items-center gap-2"><img src="/logo.svg" alt="SurfaceIQ" className="h-9 w-9" /><span className="text-xl font-bold text-white">SurfaceIQ</span></div>
        <div>
          <h2 className="text-4xl font-bold text-white">Know your surface<br /><span className="text-emerald-400">before attackers do</span></h2>
          <p className="mt-4 max-w-md text-slate-400">Passive discovery, AI attribution, CVE applicability and third-party supply-chain intelligence for banks.</p>
          <div className="mt-10 grid max-w-md grid-cols-2 gap-4">
            {[["6/6", "UC4 tasks"], ["100+", "Discovery modules"], ["3", "Threat-intel feeds"], ["0", "Intrusive probes"]].map(([v, l]) => (
              <div key={l} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4"><p className="text-2xl font-bold text-emerald-400">{v}</p><p className="text-xs text-slate-500">{l}</p></div>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-600">Team Kaali Topi | AU Bank Aureka · UC4</p>
      </div>
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="w-full max-w-md">
          <h1 className="text-2xl font-bold text-white">Welcome back</h1>
          <p className="mt-1 text-sm text-slate-400">Sign in to the SurfaceIQ security console</p>
          <div className="mt-8 space-y-4">
            <div><label className="mb-1 block text-sm text-slate-400">Work email</label>
              <input disabled placeholder="analyst@bank.example" className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-white placeholder-slate-500" /></div>
            <button disabled className="w-full rounded-lg border border-slate-700 bg-slate-800 py-2.5 text-sm text-slate-400">Continue with bank SSO (production)</button>
            <div className="flex items-center gap-3 text-xs text-slate-600"><div className="h-px flex-1 bg-slate-800" />prototype<div className="h-px flex-1 bg-slate-800" /></div>
            <button onClick={enter} className="w-full rounded-lg bg-emerald-500 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400">Enter demo console</button>
          </div>
        </div>
      </div>
    </div>
  );
}
