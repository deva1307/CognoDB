# TraceRoot

**A food supply-chain traceability and recall-impact explorer, backed by CognoDB.**

Given a farm, TraceRoot answers: *if this farm had a contamination event today, which
products contain its ingredients, which suppliers touched them, and which retailers
currently have them on shelves?* Given a product, it answers the reverse question:
*where did this actually come from?*

---

## 1. The use case

Food recalls are a chain-of-custody problem: raw ingredients from a farm pass through
one or more suppliers, get blended into finished products, and ship out to retailers.
When a farm is implicated in a contamination event, a food-safety team needs the full
downstream blast radius — fast, and complete, or people get sick.

TraceRoot models that chain as a graph and exposes two operations a food-safety analyst
actually needs:

- **Recall simulator** — pick a farm, see every ingredient, supplier, product and
  retailer downstream (a 4-hop traversal).
- **Product trace** — pick a product, see every supplier and farm upstream (a 3-hop
  traversal), plus which *other* products share upstream exposure even if they don't
  share an ingredient directly.

## 2. Why a graph database?

The domain is a chain, not a table. The traceability question always looks like *"walk
outward N steps from this one node, through several different relationship types, and
collect everything you touch."*

In a relational schema this data would live in five entity tables plus four junction
tables (`farm_ingredient`, `ingredient_supplier`, `supplier_product`,
`product_retailer`). Answering "what's downstream of this farm" means joining across
all four junction tables in sequence — a query that has to be rewritten if the chain
ever grows a fifth hop (e.g. adding a distribution-center stage), and that most teams
end up implementing as a recursive CTE with manual depth-tracking and cycle-guards
because the join count isn't known until you're writing the query.

In CognoDB, the same question is one bounded pattern match:

```cypher
MATCH (f:Farm {id: $farmId})
      -[:HARVESTS]->(:Ingredient)
      -[:PROCESSED_BY]->(:Supplier)
      -[:SUPPLIES_INGREDIENT_TO]->(:Product)
      -[:DISTRIBUTED_TO]->(:Retailer)
RETURN ...
```

Two things fall out of this for free:

1. **The traversal *is* the schema.** Adding a new stage to the supply chain (say,
   `DistributionCenter`) means adding one more relationship type to the pattern, not
   redesigning a junction table and rewriting every join.
2. **The "shared risk" query becomes tractable at all.** "Which other products touch
   any of the same upstream farms as this one, even without sharing an ingredient
   directly?" is a variable-topology traversal — hard to express, and slow, as chained
   `EXISTS` subqueries in SQL. In Cypher it's a second pattern match reusing the same
   node.

The relational alternative isn't impossible, just structurally worse for this
question: more joins than the schema's "natural" shape suggests, index-heavy junction
tables that exist purely to support the walk, and a query that has to be re-derived
by hand every time the chain's depth changes. A graph database earns its place
whenever the interesting question is about the *shape* of connections rather than
aggregates over rows — this is that case.

## 3. Data model

```mermaid
graph LR
    Farm -- HARVESTS --> Ingredient
    Ingredient -- PROCESSED_BY --> Supplier
    Supplier -- SUPPLIES_INGREDIENT_TO --> Product
    Product -- DISTRIBUTED_TO --> Retailer
    Recall -- TRIGGERED_BY --> Farm

    style Farm fill:#C1432A,color:#fff
    style Ingredient fill:#D99A3D,color:#111
    style Supplier fill:#6FB39A,color:#111
    style Product fill:#6B8FB3,color:#fff
    style Retailer fill:#9B7FC9,color:#fff
    style Recall fill:#7a1f11,color:#fff
```

| Label | Key properties |
|---|---|
| `Farm` | `id`, `name`, `region`, `country` |
| `Ingredient` | `id`, `name`, `category` |
| `Supplier` | `id`, `name`, `location` |
| `Product` | `id`, `name`, `sku`, `category` |
| `Retailer` | `id`, `name`, `region` |
| `Recall` | `id`, `reason`, `date` |

| Relationship | Direction | Properties |
|---|---|---|
| `(:Farm)-[:HARVESTS]->(:Ingredient)` | Farm → Ingredient | `season` |
| `(:Ingredient)-[:PROCESSED_BY]->(:Supplier)` | Ingredient → Supplier | `lot` |
| `(:Supplier)-[:SUPPLIES_INGREDIENT_TO]->(:Product)` | Supplier → Product | `date` |
| `(:Product)-[:DISTRIBUTED_TO]->(:Retailer)` | Product → Retailer | — |
| `(:Recall)-[:TRIGGERED_BY]->(:Farm)` | Recall → Farm | — |

`id` fields carry a uniqueness constraint (created by `scripts/seed.js`) — everything
else is queried by pattern, never by scanning.

## 4. The queries (all in `server/queries/cypher.js`)

| Query | Hops | What it answers |
|---|---|---|
| `recallImpactFromFarm` / `recallImpactPaths` | 4 | Downstream recall blast radius from a farm |
| `traceProductToFarms` | 3 | Upstream origin of a product |
| `sharedRiskProducts` | 4 (double-sided) | Other products exposed to the same farm, even without a shared ingredient |
| `overviewCounts` | 0 | Dashboard tiles |
| `searchByName` | 0 | Free-text search across all five entity types |

Every query is parameterised (`$farmId`, `$productId`, `$term`, …) and run through the
official `neo4j-driver`, which is what CognoDB's Bolt/openCypher endpoint speaks
natively — no string concatenation anywhere in the codebase.

## 5. Project structure

```
traceroot/
├── server/
│   ├── index.js          # Express entrypoint, static file serving, startup health check
│   ├── db.js              # neo4j-driver connection (env-driven, graceful failure)
│   ├── routes/graph.js     # REST API — thin handlers over the query library
│   └── queries/cypher.js  # every Cypher statement, documented
├── scripts/
│   ├── seed.js            # idempotent MERGE-based data loader
│   └── seed-data.json     # realistic seed dataset (8 farms → 9 products → 5 retailers)
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js              # vanilla JS — no build step required
├── .env.example
└── package.json
```

## 6. Setup & run

### 6.1 Create your CognoDB instance

1. Sign up at [console.cognodb.com/signup](https://console.cognodb.com/signup) (no
   credit card needed for the free tier).
2. Create a free **c0** instance and pick a region — it provisions in under a minute.
3. Copy the connection URI (`bolt+s://<instance-id>.databases.cognodb.cloud`) and the
   generated password for the `cognodb` user — **the password is shown once**, so save
   it immediately.

### 6.2 Configure and run locally

```bash
git clone <this-repo-url>
cd traceroot
cp .env.example .env        # then fill in COGNODB_URI / COGNODB_USER / COGNODB_PASSWORD
npm install
npm run seed                 # loads the seed dataset — idempotent, safe to re-run
npm start                    # serves the app at http://localhost:4000
```

Connection details are read only from environment variables (`server/db.js`) and `.env`
is git-ignored — nothing sensitive is ever committed.

If the database is unreachable, the server still starts, logs a clear warning, and the
API returns a `503` with a human-readable message instead of hanging or crashing (see
`server/routes/graph.js`'s `safe()` wrapper and the status pill in the top bar).

### 6.3 Deploying the demo

Any free Node hosting tier works (Render, Railway, Fly.io, etc.) — set the same three
environment variables there, point the build at `npm start`, and keep the CognoDB
instance running so the hosted demo can reach it.

## 7. Screenshots

_See `/screenshots` — add captures of the Overview, Trace, and Recall Simulator views
here after running the app locally against your seeded instance._

## 8. Notes on AI-assisted development

This codebase was built with AI assistance. Every file is small and single-purpose by
design specifically so it can be walked through line by line — the query library
(`server/queries/cypher.js`) in particular is documented inline with *why* each query
is shaped the way it is, not just what it returns.
