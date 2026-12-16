// Minimal GraphQL endpoint with introspection ENABLED on purpose (a finding SurfaceIQ should report).
const schema = { data: { __schema: {
  queryType: { name: "Query" }, mutationType: { name: "Mutation" }, subscriptionType: null, directives: [],
  types: [
    { kind: "OBJECT", name: "Query", fields: [
      { name: "customer", args: [{ name: "id", type: { kind: "SCALAR", name: "ID" } }], type: { kind: "OBJECT", name: "Customer" } },
      { name: "rates", args: [], type: { kind: "LIST", name: null } } ] },
    { kind: "OBJECT", name: "Customer", fields: [
      { name: "id", args: [], type: { kind: "SCALAR", name: "ID" } },
      { name: "pan", args: [], type: { kind: "SCALAR", name: "String" } },
      { name: "mobile", args: [], type: { kind: "SCALAR", name: "String" } } ] },
    { kind: "OBJECT", name: "Mutation", fields: [
      { name: "updateKyc", args: [{ name: "customerId", type: { kind: "SCALAR", name: "ID" } }], type: { kind: "SCALAR", name: "Boolean" } } ] } ] } } };
module.exports = (req, res) => {
  res.setHeader("Content-Type", "application/json");
  let body = req.body || {};
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const q = (body.query || (req.query && req.query.query) || "");
  if (q.includes("__schema")) return res.status(200).send(JSON.stringify(schema));
  return res.status(200).send(JSON.stringify({ data: { rates: [{ product: "FD 1y", rate: 7.25 }] } }));
};
