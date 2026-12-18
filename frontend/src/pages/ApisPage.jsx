import { useResult, short } from "../api/siq";
import { Page, Card, Loading, Tag, Th, Td } from "../components/ui";

export default function ApisPage() {
  const d = useResult();
  if (!d) return <Loading />;
  return (
    <Page title="API Inventory" subtitle="REST / SOAP / GraphQL discovered from OpenAPI, WSDL, introspection and gateway signals — diffed against the bank's API catalogue">
      <Card>
        <table className="w-full">
          <thead className="border-b border-slate-800"><tr><Th>API</Th><Th>Type</Th><Th>Documentation</Th><Th>Auth</Th><Th>Environment</Th><Th>Catalogue</Th><Th>Sensitive endpoints</Th><Th>Issues</Th></tr></thead>
          <tbody className="divide-y divide-slate-800">
            {d.apis.map((a, i) => (
              <tr key={i}>
                <Td><p className="font-mono text-xs text-emerald-400">{short(a.host)}</p><p className="font-mono text-xs text-slate-500">{a.path}</p></Td>
                <Td><Tag tone="cyan">{a.type}</Tag> <span className="text-xs text-slate-500">{a.version}</span></Td>
                <Td className="text-xs">{a.documentation}</Td>
                <Td>{a.auth === "none" ? <Tag tone="red">none</Tag> : <span className="text-xs">{a.auth}</span>}</Td>
                <Td className="text-xs">{a.environment}</Td>
                <Td>{a.documented_in_catalogue === null || a.documented_in_catalogue === undefined ? <span title="Load the bank's API catalogue to tell documented from shadow APIs"><Tag>catalogue not loaded</Tag></span> : a.documented_in_catalogue ? <Tag tone="emerald">documented</Tag> : <Tag tone="amber">shadow API</Tag>}</Td>
                <Td><div className="space-y-0.5 font-mono text-[11px] text-slate-300">{a.sensitive_endpoints.map((e) => <p key={e}>{e}</p>)}</div></Td>
                <Td><ul className="space-y-0.5 text-xs text-slate-400">{a.issues.map((x) => <li key={x}>• {x}</li>)}</ul></Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </Page>
  );
}
