// server/index.js
//
// Entry point. Serves the static frontend from /public and the JSON API
// under /api. Verifies the CognoDB connection at boot so a misconfigured
// .env fails loudly and immediately, not on the first click in the UI.

require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");
const { verifyConnectivity } = require("./db");
const graphRoutes = require("./routes/graph");

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

app.get("/api/health", async (req, res) => {
  try {
    await verifyConnectivity();
    res.json({ status: "ok", database: "connected" });
  } catch (err) {
    res.status(503).json({ status: "degraded", database: "unreachable", detail: err.message });
  }
});

app.use("/api", graphRoutes);

// Any unmatched /api route -> JSON 404 instead of falling through to the SPA.
app.use("/api", (req, res) => res.status(404).json({ error: "Not found" }));

app.listen(PORT, async () => {
  console.log(`TraceRoot server listening on http://localhost:${PORT}`);
  try {
    await verifyConnectivity();
    console.log("CognoDB connection verified.");
  } catch (err) {
    console.warn(
      `Warning: could not reach CognoDB at startup (${err.message}). ` +
        "The server is still running — check your .env and instance status. " +
        "API calls will return a 503 with a clear message until the database is reachable."
    );
  }
});
