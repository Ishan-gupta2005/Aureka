// Recommended action per finding: shared by the finding drawer and the board report.
export function recommend(f) {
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
