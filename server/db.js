// server/db.js
//
// Thin wrapper around the official Neo4j JavaScript driver, pointed at a
// CognoDB Cloud instance. CognoDB speaks openCypher over Bolt 5.x, so the
// standard driver works unmodified — no custom SDK required.
//
// Connection details are read exclusively from environment variables
// (see .env.example) and are never hard-coded or committed.

require("dotenv").config();
const neo4j = require("neo4j-driver");

const { COGNODB_URI, COGNODB_USER, COGNODB_PASSWORD } = process.env;

if (!COGNODB_URI || !COGNODB_USER || !COGNODB_PASSWORD) {
  console.error(
    "[db] Missing CognoDB connection details. Copy .env.example to .env " +
      "and fill in COGNODB_URI / COGNODB_USER / COGNODB_PASSWORD."
  );
}

let driver = null;

/**
 * Lazily creates a singleton driver instance. Throws a descriptive error
 * if connection details are absent, rather than failing deep inside a
 * query with a confusing stack trace.
 */
function getDriver() {
  if (driver) return driver;

  if (!COGNODB_URI || !COGNODB_USER || !COGNODB_PASSWORD) {
    throw new Error("CognoDB connection details are not configured.");
  }

  driver = neo4j.driver(
    COGNODB_URI,
    neo4j.auth.basic(COGNODB_USER, COGNODB_PASSWORD),
    { maxConnectionPoolSize: 20 }
  );

  return driver;
}

/**
 * Verifies connectivity — used at server startup and by the /api/health
 * endpoint so failures surface as a clear message instead of a hang.
 */
async function verifyConnectivity() {
  const d = getDriver();
  await d.verifyConnectivity();
}

/**
 * Runs a single Cypher statement inside a managed session and returns
 * plain-JS records. Every call site passes `params` rather than
 * string-concatenating values into the query text.
 */
async function runQuery(cypher, params = {}) {
  const session = getDriver().session();
  try {
    const result = await session.run(cypher, params);
    return result.records.map((r) => r.toObject());
  } finally {
    await session.close();
  }
}

/**
 * Runs several statements in one write transaction (used by the seed
 * script so a partial failure doesn't leave half-loaded data behind).
 */
async function runInTransaction(work) {
  const session = getDriver().session();
  try {
    return await session.executeWrite(work);
  } finally {
    await session.close();
  }
}

async function close() {
  if (driver) {
    await driver.close();
    driver = null;
  }
}

module.exports = { getDriver, verifyConnectivity, runQuery, runInTransaction, close };
