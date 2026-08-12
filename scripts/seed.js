// scripts/seed.js
//
// Loads the seed dataset (scripts/seed-data.json) into CognoDB.
// Idempotent: uses MERGE throughout, so running it twice does not create
// duplicates — safe to re-run after tweaking the data file.
//
// Usage:
//   npm run seed

const path = require("path");
const data = require(path.join(__dirname, "seed-data.json"));
const { runInTransaction, verifyConnectivity, close } = require("../server/db");

async function seed() {
  console.log("Connecting to CognoDB...");
  await verifyConnectivity();
  console.log("Connected. Seeding data (this is idempotent — safe to re-run)...\n");

  await runInTransaction(async (tx) => {
    // Constraints first, so re-seeding stays fast and clean.
    const constraints = [
      "CREATE CONSTRAINT farm_id IF NOT EXISTS FOR (n:Farm) REQUIRE n.id IS UNIQUE",
      "CREATE CONSTRAINT ingredient_id IF NOT EXISTS FOR (n:Ingredient) REQUIRE n.id IS UNIQUE",
      "CREATE CONSTRAINT supplier_id IF NOT EXISTS FOR (n:Supplier) REQUIRE n.id IS UNIQUE",
      "CREATE CONSTRAINT product_id IF NOT EXISTS FOR (n:Product) REQUIRE n.id IS UNIQUE",
      "CREATE CONSTRAINT retailer_id IF NOT EXISTS FOR (n:Retailer) REQUIRE n.id IS UNIQUE",
      "CREATE CONSTRAINT recall_id IF NOT EXISTS FOR (n:Recall) REQUIRE n.id IS UNIQUE",
    ];
    for (const c of constraints) await tx.run(c);

    for (const f of data.farms) {
      await tx.run(
        "MERGE (f:Farm {id: $id}) SET f.name = $name, f.region = $region, f.country = $country",
        f
      );
    }
    for (const i of data.ingredients) {
      await tx.run(
        "MERGE (i:Ingredient {id: $id}) SET i.name = $name, i.category = $category",
        i
      );
    }
    for (const s of data.suppliers) {
      await tx.run(
        "MERGE (s:Supplier {id: $id}) SET s.name = $name, s.location = $location",
        s
      );
    }
    for (const p of data.products) {
      await tx.run(
        "MERGE (p:Product {id: $id}) SET p.name = $name, p.sku = $sku, p.category = $category",
        p
      );
    }
    for (const r of data.retailers) {
      await tx.run(
        "MERGE (r:Retailer {id: $id}) SET r.name = $name, r.region = $region",
        r
      );
    }

    for (const h of data.harvests) {
      await tx.run(
        `MATCH (f:Farm {id: $farmId}), (i:Ingredient {id: $ingredientId})
         MERGE (f)-[rel:HARVESTS]->(i)
         SET rel.season = $season`,
        h
      );
    }
    for (const pb of data.processedBy) {
      await tx.run(
        `MATCH (i:Ingredient {id: $ingredientId}), (s:Supplier {id: $supplierId})
         MERGE (i)-[rel:PROCESSED_BY]->(s)
         SET rel.lot = $lot`,
        pb
      );
    }
    for (const sp of data.suppliesIngredientTo) {
      await tx.run(
        `MATCH (s:Supplier {id: $supplierId}), (p:Product {id: $productId})
         MERGE (s)-[rel:SUPPLIES_INGREDIENT_TO]->(p)
         SET rel.date = $date`,
        sp
      );
    }
    for (const pr of data.distributedTo) {
      await tx.run(
        `MATCH (p:Product {id: $productId}), (r:Retailer {id: $retailerId})
         MERGE (p)-[:DISTRIBUTED_TO]->(r)`,
        pr
      );
    }
    for (const rec of data.recalls) {
      await tx.run(
        `MATCH (f:Farm {id: $farmId})
         MERGE (rec:Recall {id: $id})
         SET rec.reason = $reason, rec.date = $date
         MERGE (rec)-[:TRIGGERED_BY]->(f)`,
        rec
      );
    }
  });

  console.log("Seed complete:");
  console.log(`  ${data.farms.length} farms`);
  console.log(`  ${data.ingredients.length} ingredients`);
  console.log(`  ${data.suppliers.length} suppliers`);
  console.log(`  ${data.products.length} products`);
  console.log(`  ${data.retailers.length} retailers`);
  console.log(`  ${data.recalls.length} recall event(s)`);
}

seed()
  .catch((err) => {
    console.error("\nSeed failed:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await close();
  });
