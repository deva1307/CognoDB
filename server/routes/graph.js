// server/routes/graph.js
//
// All routes are thin: validate input, call a parameterised Cypher query,
// shape the response. No business logic lives in the Cypher strings
// beyond the traversal itself (see server/queries/cypher.js).

const express = require("express");
const { runQuery } = require("../db");
const cypher = require("../queries/cypher");

const router = express.Router();

// Wraps a route handler so any thrown/rejected error (including a
// database that's unreachable) becomes a clean JSON error response
// instead of crashing the process or hanging the request.
function safe(handler) {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (err) {
      const isConnRefused =
        /ServiceUnavailable|ECONNREFUSED|routing|WebSocket/i.test(err.message || "");
      res.status(isConnRefused ? 503 : 500).json({
        error: isConnRefused
          ? "Cannot reach the CognoDB database. Check that your instance is running and your .env credentials are correct."
          : "Something went wrong running that query.",
        detail: err.message,
      });
    }
  };
}

router.get("/overview", safe(async (req, res) => {
  const [counts] = await runQuery(cypher.overviewCounts);
  const recalls = await runQuery(cypher.listRecalls);
  res.json({ counts, recalls });
}));

router.get("/farms", safe(async (req, res) => {
  res.json(await runQuery(cypher.listFarms));
}));

router.get("/products", safe(async (req, res) => {
  res.json(await runQuery(cypher.listProducts));
}));

router.get("/search", safe(async (req, res) => {
  const term = (req.query.q || "").trim();
  if (term.length < 2) return res.json([]);
  res.json(await runQuery(cypher.searchByName, { term }));
}));

// Downstream recall-impact analysis for a given farm (4-hop traversal).
router.get("/farms/:id/impact", safe(async (req, res) => {
  const [summary] = await runQuery(cypher.recallImpactFromFarm, { farmId: req.params.id });
  const paths = await runQuery(cypher.recallImpactPaths, { farmId: req.params.id });
  if (!summary) {
    return res.json({
      farm: null,
      ingredients: [], suppliers: [], products: [], retailers: [],
      retailerCount: 0, productCount: 0, paths: [],
    });
  }
  res.json({ ...summary, paths: paths.map((p) => p.chain) });
}));

// Upstream trace for a given product, back to originating farms (3-hop).
router.get("/products/:id/trace", safe(async (req, res) => {
  const [result] = await runQuery(cypher.traceProductToFarms, { productId: req.params.id });
  res.json(result || { product: null, farms: [], suppliers: [], ingredients: [] });
}));

// Products that share upstream farm exposure with this one, without
// necessarily sharing an ingredient directly.
router.get("/products/:id/shared-risk", safe(async (req, res) => {
  res.json(await runQuery(cypher.sharedRiskProducts, { productId: req.params.id }));
}));

module.exports = router;
