# Submission Checklist – TraceRoot CognoDB

Use this checklist to verify everything is ready before emailing hr@wexa.ai.

## ✓ Code & Architecture

- [ ] Git repository initialized and committed
- [ ] `.env` file properly git-ignored (check `.gitignore`)
- [ ] Connection credentials read from environment variables (`server/db.js`)
- [ ] No hardcoded URIs, passwords, or secrets in source code
- [ ] Clear project structure:
  - `server/` — Backend (Express, DB connection, routes)
  - `public/` — Frontend (HTML, CSS, vanilla JS)
  - `scripts/` — Data loading (seed.js, seed-data.json)
  - `.env.example` — Template for configuration
  - `package.json` — Dependencies and scripts
  - `README.md` — Documentation

## ✓ Data Model

- [ ] Graph model documented in README with Mermaid diagram
- [ ] 6 node types: Farm, Ingredient, Supplier, Product, Retailer, Recall
- [ ] 5 relationship types: HARVESTS, PROCESSED_BY, SUPPLIES_INGREDIENT_TO, DISTRIBUTED_TO, TRIGGERED_BY
- [ ] Realistic seed data: 8 farms, 9 ingredients, 6 suppliers, 9 products, 5 retailers
- [ ] Seed script (`scripts/seed.js`) uses idempotent MERGE (safe to re-run)

## ✓ Queries & Operations

- [ ] All Cypher queries parameterized (no string concatenation)
- [ ] Multi-hop traversals included:
  - `recallImpactFromFarm` — 4 hops downstream
  - `traceProductToFarms` — 3 hops upstream
  - `sharedRiskProducts` — Variable-length, SQL-awkward query
- [ ] Queries documented in `server/queries/cypher.js`
- [ ] REST API routes in `server/routes/graph.js`

## ✓ User Interface

- [ ] Web app runs without build step (`npm start` only)
- [ ] Three main views:
  - Overview: Dashboard with counts and recall events
  - Trace: Select product → see upstream farms
  - Recall Simulator: Select farm → see downstream retailers
- [ ] Polished UX:
  - [ ] Clean dark theme with proper color contrast
  - [ ] Loading states for all API calls
  - [ ] Error states with helpful messages
  - [ ] Database status indicator (green/red dot)
  - [ ] Readable typography (Space Grotesk, Inter, IBM Plex Mono)

## ✓ Error Handling

- [ ] Server starts even if database unreachable (warning, no crash)
- [ ] API returns 503 status with clear message when DB down
- [ ] Frontend gracefully handles network errors
- [ ] Empty states shown when no data available

## ✓ Documentation

- [ ] README includes:
  - Use case: food supply-chain traceability
  - Why graph database: explains advantages over SQL
  - Data model diagram (Mermaid)
  - Setup instructions (create CognoDB instance, .env, npm install)
  - Run instructions (npm run seed, npm start)
  - Query explanations (what each query does)
  - Project structure overview
  - Screenshots of UI (if available)
- [ ] `.env.example` has clear comments for each variable
- [ ] DEPLOYMENT.md covers:
  - GitHub push instructions
  - Render free-tier deployment
  - Environment variables setup
  - Verification steps
- [ ] Code is readable and well-commented
  - `server/db.js` — Database wrapper explained
  - `server/queries/cypher.js` — Each query has comment explaining its purpose
  - `public/app.js` — View switching and fetch logic documented

## ✓ GitHub Repository

- [ ] Repository created and public
- [ ] All source code pushed (except `.env`)
- [ ] `.env` is in `.gitignore` and not committed
- [ ] `.gitignore` includes: `node_modules/`, `.env`, `.DS_Store`, `*.log`
- [ ] Repository README is visible and up-to-date
- [ ] Commit history is clean (no accidental large files)

## ✓ Deployment

- [ ] CognoDB instance created at console.cognodb.com
- [ ] CognoDB credentials saved securely (not in git)
- [ ] Render account created at render.com
- [ ] Web Service deployed to Render
- [ ] Environment variables set in Render:
  - `COGNODB_URI`
  - `COGNODB_USER`
  - `COGNODB_PASSWORD`
  - `PORT=4000`
- [ ] Live demo URL verified and working
- [ ] Database connection tested (status pill shows green when live)
- [ ] Each view tested:
  - Overview loads counts
  - Trace product works
  - Recall simulator works

## ✓ Submission Preparation

- [ ] GitHub repository URL ready: `https://github.com/USERNAME/traceroot-cognodb`
- [ ] Render demo URL ready: `https://traceroot-xxxxx.onrender.com`
- [ ] Email template prepared with:
  - Recipient: `hr@wexa.ai`
  - Subject: `CognoDB Assignment 2 – [Your Name]`
  - GitHub and demo URLs included
  - Brief summary of application and features
- [ ] CognoDB instance confirmed running (will remain active)
- [ ] Within 48-hour deadline from assignment receipt

## ✓ Final Verification

Run these steps before sending the email:

```bash
# 1. Verify local app works
cd cognodb-supply-chain
npm start
# Check http://localhost:4000 in browser

# 2. Verify git setup
git log --oneline
# Should show your commit(s)

git remote -v
# Should show your GitHub origin

# 3. Verify code pushed
# Visit https://github.com/YOUR-USERNAME/traceroot-cognodb
# Should see your files

# 4. Verify deployment
# Visit your Render URL
# Should see the TraceRoot UI with status indicator
```

## Submission

Once all items above are checked:

1. Open your email client
2. New email to: `hr@wexa.ai`
3. Subject: `CognoDB Assignment 2 – [Your Full Name]`
4. Include:
   - GitHub repository URL
   - Live demo URL
   - Brief summary (use template in DEPLOYMENT.md)
5. Send
6. **Keep instance running** until you hear back

---

**You're ready to submit!** 🎉

If you have questions or issues, refer to DEPLOYMENT.md for troubleshooting.
