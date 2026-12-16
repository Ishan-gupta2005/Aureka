// Mobile backend referenced only from netbanking's app.js (hidden API SurfaceIQ should find via JS).
module.exports = (req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.status(401).send(JSON.stringify({ service: "perimeter-mobile-api", version: "1.4.2", error: "missing bearer token" }));
};
