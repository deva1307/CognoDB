// server/queries/cypher.js
//
// Every Cypher statement the app runs lives here, in one place, so the
// data model and the query surface can be reviewed together. All queries
// are parameterised — nothing is string-concatenated into Cypher text.

module.exports = {
  // ---------------------------------------------------------------------
  // Dashboard / overview
  // ---------------------------------------------------------------------

  // Simple counts per label, used for the dashboard's summary tiles.
  overviewCounts: `
    MATCH (f:Farm)       WITH count(f) AS farms
    MATCH (i:Ingredient) WITH farms, count(i) AS ingredients
    MATCH (s:Supplier)   WITH farms, ingredients, count(s) AS suppliers
    MATCH (p:Product)    WITH farms, ingredients, suppliers, count(p) AS products
    MATCH (r:Retailer)   WITH farms, ingredients, suppliers, products, count(r) AS retailers
    RETURN farms, ingredients, suppliers, products, retailers
  `,

  listFarms: `
    MATCH (f:Farm)
    RETURN f.id AS id, f.name AS name, f.region AS region, f.country AS country
    ORDER BY f.name
  `,

  listProducts: `
    MATCH (p:Product)
    RETURN p.id AS id, p.name AS name, p.sku AS sku, p.category AS category
    ORDER BY p.name
  `,

  // ---------------------------------------------------------------------
  // The multi-hop traceability chain:
  //   (Farm) -[:HARVESTS]-> (Ingredient) -[:PROCESSED_BY]-> (Supplier)
  //          -[:SUPPLIES_INGREDIENT_TO]-> (Product) -[:DISTRIBUTED_TO]-> (Retailer)
  // ---------------------------------------------------------------------

  // RECALL IMPACT (downstream, 4 hops): "If this farm has a contamination
  // event, which retailers currently have affected product on shelves,
  // and via which ingredients/suppliers/products did the risk travel?"
  //
  // A relational schema would need this as a chain of four self-joins
  // (or a recursive CTE) across farm_ingredient, ingredient_supplier,
  // supplier_product and product_retailer junction tables, re-run for
  // every farm. Here it is one bounded variable-length-free pattern match.
  recallImpactFromFarm: `
    MATCH path = (f:Farm {id: $farmId})
                  -[:HARVESTS]->(i:Ingredient)
                  -[:PROCESSED_BY]->(s:Supplier)
                  -[:SUPPLIES_INGREDIENT_TO]->(p:Product)
                  -[:DISTRIBUTED_TO]->(r:Retailer)
    RETURN
      f.name AS farm,
      collect(DISTINCT i.name)  AS ingredients,
      collect(DISTINCT s.name)  AS suppliers,
      collect(DISTINCT {id: p.id, name: p.name, sku: p.sku}) AS products,
      collect(DISTINCT {id: r.id, name: r.name, region: r.region}) AS retailers,
      count(DISTINCT r) AS retailerCount,
      count(DISTINCT p) AS productCount
  `,

  // Same recall-impact question, but returns every individual path so the
  // UI can render the actual traversal (farm → ingredient → supplier →
  // product → retailer) rather than just the aggregate counts.
  recallImpactPaths: `
    MATCH path = (f:Farm {id: $farmId})
                  -[:HARVESTS]->(:Ingredient)
                  -[:PROCESSED_BY]->(:Supplier)
                  -[:SUPPLIES_INGREDIENT_TO]->(:Product)
                  -[:DISTRIBUTED_TO]->(:Retailer)
    RETURN
      [n IN nodes(path) | {label: head(labels(n)), id: n.id, name: n.name}] AS chain
    LIMIT 200
  `,

  // UPSTREAM TRACE (3 hops, reverse direction): "For this product, which
  // farms and suppliers ultimately fed into it?" — the recall question
  // asked from the product's side, e.g. to answer a customer complaint.
  traceProductToFarms: `
    MATCH (p:Product {id: $productId})
          <-[:SUPPLIES_INGREDIENT_TO]-(s:Supplier)
          <-[:PROCESSED_BY]-(i:Ingredient)
          <-[:HARVESTS]-(f:Farm)
    RETURN
      p.name AS product,
      collect(DISTINCT {id: f.id, name: f.name, region: f.region, country: f.country}) AS farms,
      collect(DISTINCT {id: s.id, name: s.name, location: s.location}) AS suppliers,
      collect(DISTINCT i.name) AS ingredients
  `,

  // SHARED-RISK QUERY (variable length, awkward in SQL): "Which other
  // products share a farm or supplier with this one, within 4 hops, even
  // though they don't share an ingredient directly?" This is the kind of
  // "any path within N hops" question that needs a recursive CTE plus
  // cycle-guarding in a relational engine; here it's a single pattern.
  sharedRiskProducts: `
    MATCH (p:Product {id: $productId})<-[:SUPPLIES_INGREDIENT_TO]-(:Supplier)
          <-[:PROCESSED_BY]-(:Ingredient)<-[:HARVESTS]-(f:Farm)
    MATCH (f)-[:HARVESTS]->(:Ingredient)-[:PROCESSED_BY]->(:Supplier)
          -[:SUPPLIES_INGREDIENT_TO]->(other:Product)
    WHERE other.id <> $productId
    RETURN DISTINCT other.id AS id, other.name AS name, other.sku AS sku,
           collect(DISTINCT f.name) AS sharedFarms
    ORDER BY size(sharedFarms) DESC
    LIMIT 25
  `,

  // ---------------------------------------------------------------------
  // Search
  // ---------------------------------------------------------------------
  searchByName: `
    MATCH (n)
    WHERE (n:Farm OR n:Ingredient OR n:Supplier OR n:Product OR n:Retailer)
      AND toLower(n.name) CONTAINS toLower($term)
    RETURN head(labels(n)) AS label, n.id AS id, n.name AS name
    ORDER BY n.name
    LIMIT 20
  `,

  // ---------------------------------------------------------------------
  // Recall events (seeded scenarios used to pre-populate the demo)
  // ---------------------------------------------------------------------
  listRecalls: `
    MATCH (rec:Recall)-[:TRIGGERED_BY]->(f:Farm)
    RETURN rec.id AS id, rec.reason AS reason, rec.date AS date,
           f.id AS farmId, f.name AS farmName
    ORDER BY rec.date DESC
  `,
};
