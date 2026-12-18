import { Link } from "react-router-dom";
import {
  ArrowPathIcon, BeakerIcon, BugAntIcon, CheckCircleIcon, CpuChipIcon, FingerPrintIcon, GlobeAltIcon, LinkIcon, ShareIcon, ShieldCheckIcon, ShieldExclamationIcon,
} from "@heroicons/react/24/outline";

const features = [
  { Icon: GlobeAltIcon, title: "Passive discovery", desc: "CT logs, passive DNS, ASN, TLS SANs and one polite GET per host — never brute force." },
  { Icon: FingerPrintIcon, title: "AI attribution", desc: "9-signal model (certificate org, shared SANs, analytics IDs, favicon, ASN, WHOIS, cloud inventory) separates owned, shadow and look-alike assets." },
  { Icon: BeakerIcon, title: "Environment classifier", desc: "Naive-Bayes model labels Prod / UAT / QA / Dev / Test / Sandbox and flags non-production exposed to the internet." },
  { Icon: BugAntIcon, title: "CVE applicability", desc: "NVD CVSS + FIRST EPSS + CISA KEV, then a probabilistic model that suppresses CVEs that don't apply — with written reasons." },
  { Icon: LinkIcon, title: "Supply-chain intelligence", desc: "Vendors from CNAME, NS, MX, SPF, TXT and page scripts, with risk scores and Magecart-style attack paths on login pages." },
  { Icon: ShareIcon, title: "Attack-surface graph", desc: "Org → asset → tech → CVE → vendor graph with blast radius through shared certificates and infrastructure." },
  { Icon: ArrowPathIcon, title: "Continuous monitoring", desc: "Scheduled re-scans, first/last-seen history and hash-based diffs: new assets in the last 48 hours, alerts on new risk, not noise." },
  { Icon: ShieldExclamationIcon, title: "Threat intelligence", desc: "Look-alike domains, brand phishing URLs and ransomware leak-site claims from lawful public sources, each kept as an evidence-backed lead." },
  { Icon: CpuChipIcon, title: "Local AI analyst", desc: "A local LLM explains each verdict with cited evidence and says what it can't confirm. No bank data goes to a third-party AI." },
  { Icon: ShieldCheckIcon, title: "Measured, not claimed", desc: "Scored against a known answer key: recall, precision, false positives and evidence quality, versus rule-based baselines." },
];
const stats = [
  { value: "7 / 7", label: "Roadmap phases covered" },
  { value: "8 / 9", label: "Test-estate assets found from one domain" },
  { value: "0", label: "Web requests to AU Bank in passive mode" },
  { value: "100%", label: "Findings with evidence" },
];
const steps = [
  { num: "01", title: "Scope", desc: "Add authorised seed domains. Anything outside the allow-list is refused." },
  { num: "02", title: "Discover & enrich", desc: "surfaceiq -t <domain> -p surfaceiq runs passive discovery plus our attribution, CVE and supply-chain modules." },
  { num: "03", title: "Prioritise & monitor", desc: "One explainable risk queue, an attack graph and daily change alerts for the security team." },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <nav className="sticky top-0 z-50 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <div className="flex items-center gap-2"><img src="/logo.svg" alt="SurfaceIQ" className="h-9 w-9" /><span className="text-xl font-bold tracking-tight">SurfaceIQ</span></div>
          <div className="hidden items-center gap-8 md:flex">
            <a href="#features" className="text-sm text-slate-300 transition hover:text-white">Features</a>
            <a href="#how-it-works" className="text-sm text-slate-300 transition hover:text-white">How It Works</a>
            <a href="#about" className="text-sm text-slate-300 transition hover:text-white">Built on</a>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm text-slate-300 transition hover:text-white">Sign In</Link>
            <Link to="/login" className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-400">Open Console</Link>
          </div>
        </div>
      </nav>

      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-900/20 via-transparent to-cyan-900/20" />
        <div className="absolute inset-0"><div className="absolute left-1/4 top-1/4 h-96 w-96 rounded-full bg-emerald-500/5 blur-3xl" /><div className="absolute bottom-1/4 right-1/4 h-96 w-96 rounded-full bg-cyan-500/5 blur-3xl" /></div>
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 lg:grid-cols-2 lg:py-28">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-sm text-emerald-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />External Attack Surface & Supply-Chain Intelligence
            </div>
            <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              See your bank{" "}<span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">the way attackers do</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-400">
              Every internet-facing asset, API and vendor — attributed with confidence, mapped to exploitable CVEs and supply-chain paths, and ranked by real business risk.
            </p>
            <div className="mt-10 flex flex-col gap-4 sm:flex-row">
              <Link to="/login" className="rounded-lg bg-emerald-500 px-8 py-3.5 text-center font-semibold text-white shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400">Launch Console</Link>
              <a href="#how-it-works" className="rounded-lg border border-slate-700 bg-slate-800/50 px-8 py-3.5 text-center font-semibold text-slate-300 transition hover:border-slate-600 hover:text-white">How it works</a>
            </div>
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-700/50 bg-slate-900 shadow-2xl shadow-black/50">
            <div className="flex items-center gap-2 border-b border-slate-700/50 px-4 py-3">
              <div className="h-3 w-3 rounded-full bg-red-500/80" /><div className="h-3 w-3 rounded-full bg-yellow-500/80" /><div className="h-3 w-3 rounded-full bg-green-500/80" />
              <span className="ml-2 text-xs text-slate-500">surfaceiq — engine</span>
            </div>
            <div className="p-6 font-mono text-[13px] leading-relaxed">
              <p className="text-slate-500">$ surfaceiq -t nimbussfb.example -p surfaceiq</p>
              <p className="mt-2 text-emerald-400">[*] preset surfaceiq · passive-first · scope: 1 authorised seed</p>
              <p className="text-slate-300">&nbsp;&nbsp;CT logs / passive DNS ...... <span className="text-emerald-400">26 hosts</span></p>
              <p className="text-slate-300">&nbsp;&nbsp;siq_fingerprint ............ <span className="text-cyan-400">37 technologies</span></p>
              <p className="text-slate-300">&nbsp;&nbsp;siq_cve_intel .............. <span className="text-orange-400">18 kept / 5 suppressed</span></p>
              <p className="text-slate-300">&nbsp;&nbsp;siq_env_classifier ......... <span className="text-violet-400">5 non-prod exposed</span></p>
              <p className="text-slate-300">&nbsp;&nbsp;siq_supply_chain ........... <span className="text-violet-400">17 third parties</span></p>
              <p className="mt-2 text-yellow-400">[!] 10 P1 risks · 11 shadow assets · 1 phishing look-alike</p>
              <p className="text-emerald-400">[*] pushed to SurfaceIQ platform → dashboard updated</p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-slate-800 bg-slate-900/50">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-6 py-14 lg:grid-cols-4">
          {stats.map((s) => <div key={s.label} className="text-center"><p className="text-3xl font-bold text-emerald-400 sm:text-4xl">{s.value}</p><p className="mt-2 text-sm text-slate-400">{s.label}</p></div>)}
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-24">
        <div className="text-center"><p className="text-sm font-semibold uppercase tracking-wider text-emerald-400">How It Works</p><h2 className="mt-2 text-3xl font-bold sm:text-4xl">Three Simple Steps</h2></div>
        <div className="mt-16 grid gap-8 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.num} className="relative rounded-2xl border border-slate-800 bg-slate-900/50 p-8 transition hover:border-emerald-500/30">
              <span className="absolute right-6 top-6 text-5xl font-black text-slate-800">{s.num}</span>
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400"><CheckCircleIcon className="h-6 w-6" /></div>
              <h3 className="text-xl font-semibold">{s.title}</h3><p className="mt-2 text-slate-400">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="border-t border-slate-800 bg-slate-900/30">
        <div className="mx-auto max-w-7xl px-6 py-24">
          <div className="text-center"><p className="text-sm font-semibold uppercase tracking-wider text-emerald-400">What We Offer</p><h2 className="mt-2 text-3xl font-bold sm:text-4xl">All six UC4 capabilities, one console</h2></div>
          <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <div key={f.title} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 transition hover:border-emerald-500/30">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400"><f.Icon className="h-7 w-7" /></div>
                <h3 className="text-lg font-semibold">{f.title}</h3><p className="mt-2 text-sm leading-relaxed text-slate-400">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className="mx-auto max-w-7xl px-6 py-24">
        <div className="grid gap-16 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-emerald-400">Built on proven open source</p>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">An engine the security community already trusts</h2>
            <p className="mt-4 leading-relaxed text-slate-400">The SurfaceIQ engine runs on an open-source recon core with 100+ recursive OSINT modules. We add four bank-specific intelligence modules and a full analysis platform on top, so discovery is auditable and there is no lock-in.</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-8">
            <h3 className="text-lg font-semibold">Designed for Indian banks</h3>
            <div className="mt-6 grid grid-cols-2 gap-4">
              {[["RBI Outsourcing", "IT services direction 2023"], ["RBI IT Governance", "Asset inventory & controls"], ["CERT-In", "6-hour incident reporting"], ["DPDP Act", "Personal-data protection 2023"]].map(([n, d]) => (
                <div key={n} className="rounded-xl border border-slate-700 bg-slate-800/50 p-4"><p className="font-semibold text-emerald-400">{n}</p><p className="mt-1 text-xs text-slate-400">{d}</p></div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-800 bg-slate-900/50">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-8 sm:flex-row">
          <div className="flex items-center gap-2"><img src="/logo.svg" alt="SurfaceIQ" className="h-7 w-7" /><span className="font-semibold">SurfaceIQ</span></div>
          <p className="text-sm text-slate-500">Built by Ishan Gupta, Parv Mittal, Aniket Chawardol and Priyansh Kumar for AU Bank Aureka · UC4</p>
        </div>
      </footer>
    </div>
  );
}
