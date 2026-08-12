# Deployment Guide – TraceRoot CognoDB Supply Chain App

This guide walks through deploying TraceRoot to a free hosting platform (Render) and submitting to Wexa AI.

## Step 1: Push to GitHub

### 1.1 Create a new repository on GitHub
1. Go to [github.com/new](https://github.com/new)
2. Repository name: `traceroot-cognodb` (or your preferred name)
3. Description: "A food supply-chain traceability explorer powered by CognoDB and Neo4j"
4. Choose **Public** (so evaluators can review your code)
5. Click "Create repository"
6. Copy the HTTPS URL (e.g., `https://github.com/your-username/traceroot-cognodb.git`)

### 1.2 Push from your local machine
```bash
cd c:\Users\aDmin\Downloads\traceroot-cognodb-app\cognodb-supply-chain

# Add GitHub remote
git remote add origin https://github.com/YOUR-USERNAME/traceroot-cognodb.git

# Rename branch to main (if needed)
git branch -M main

# Push to GitHub
git push -u origin main
```

After pushing, verify your repo is visible at `https://github.com/YOUR-USERNAME/traceroot-cognodb`

---

## Step 2: Deploy to Render (Free Tier)

### 2.1 Sign up for Render
1. Go to [render.com](https://render.com)
2. Click "Get Started" and sign up with GitHub (recommended)
3. Authorize Render to access your GitHub account

### 2.2 Create a new Web Service
1. In Render dashboard, click **New +** → **Web Service**
2. Select your `traceroot-cognodb` GitHub repository
3. Fill in the form:
   - **Name**: `traceroot` (or similar)
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
4. Click **Advanced** and add environment variables:
   - **COGNODB_URI**: `bolt+s://<your-instance-id>.databases.cognodb.cloud`
   - **COGNODB_USER**: `root` (or your CognoDB user)
   - **COGNODB_PASSWORD**: Your generated CognoDB password
   - **PORT**: `4000`
5. Click **Create Web Service**

### 2.3 Wait for deployment
- Render will build and deploy automatically
- Your app will be live at: `https://traceroot-xxxxx.onrender.com` (check the dashboard)
- Keep this URL — you'll need it for submission
- **Important**: Render's free tier spins down after 15 minutes of inactivity. Keep your instance running by visiting the link periodically, or upgrade to a paid plan if needed.

---

## Step 3: Verify the Deployment

1. Open your Render app URL in a browser
2. Check the status pill in the header:
   - ✓ Green dot = CognoDB connected
   - ✗ Red dot = Database unreachable
3. Test each view:
   - **Overview**: Should show farm, ingredient, supplier, product, and retailer counts
   - **Trace a Product**: Select a product and trace it upstream to farms
   - **Recall Simulator**: Pick a farm and see the downstream impact

If the database is unreachable, verify your CognoDB credentials in Render's environment variables.

---

## Step 4: Take Screenshots for README

Once deployment is live, take screenshots of each view and save to `/screenshots/`:

1. **Overview tab** (`01-overview.png`):
   - Shows the dashboard with tiles and recall events

2. **Trace tab** (`02-trace-product.png`):
   - Shows product selection and upstream trace results

3. **Recall tab** (`03-recall-simulator.png`):
   - Shows farm selection and downstream impact results

Then update the README's screenshots section:
```markdown
## Screenshots

### Overview Dashboard
![Overview](screenshots/01-overview.png)

### Product Trace (Upstream)
![Trace](screenshots/02-trace-product.png)

### Recall Simulator (Downstream)
![Recall Simulator](screenshots/03-recall-simulator.png)
```

---

## Step 5: Submission to Wexa AI

### 5.1 Email Details

**To:** hr@wexa.ai  
**Subject:** `CognoDB Assignment 2 – [Your Name]`

### 5.2 Email Body Template

```
Dear Wexa AI Team,

I'm submitting my TraceRoot CognoDB supply chain application.

**GitHub Repository:**
https://github.com/YOUR-USERNAME/traceroot-cognodb

**Live Demo:**
https://traceroot-xxxxx.onrender.com

**Summary:**
TraceRoot is a food supply-chain traceability and recall-impact explorer backed by CognoDB.
The application lets food-safety teams trace products upstream to their origin farms and 
simulate downstream recall impacts across retailers.

Key features:
- Graph data model: 6 node types, 5 relationship types with properties
- Realistic seed data: 8 farms, 9 ingredients, 6 suppliers, 9 products, 5 retailers
- Multi-hop Cypher queries: 4-hop downstream traversal, 3-hop upstream trace, and variable-length 
  shared-risk queries
- Polished web UI: Clean dark theme, loading/error states, database status indicator
- Production-ready architecture: Environment-driven config, graceful error handling, parameterized queries

The application demonstrates:
✓ Thoughtful graph data model with diagram
✓ Realistic seed data and idempotent loading script
✓ Multi-hop traversals and SQL-awkward queries
✓ Parameterized queries via official Neo4j driver (no string concatenation)
✓ Polished UX with proper loading and error states
✓ Well-structured codebase with clear separation of concerns
✓ Hosted demo on Render's free tier
✓ Clear end-to-end use case documentation

**Instance Status:**
My CognoDB instance will remain running until I hear back from you.

Thanks for the opportunity to work on this!

[Your Name]
```

### 5.3 Send the Email

1. Copy the template above
2. Fill in your details: GitHub URL, Render demo URL, your name
3. Send to **hr@wexa.ai**
4. Keep your Render instance running while you wait for feedback

---

## Post-Submission

**Keep your CognoDB instance running** until Wexa AI responds (they may want to test your app live).

If you need to update your code after submission:
1. Push changes to GitHub: `git commit -am "Update" && git push`
2. Render will automatically redeploy
3. No action needed on your end

---

## Troubleshooting

### Deployment fails with "Cannot find module"
→ Ensure `package.json` exists and dependencies are listed. Run `npm install` locally first.

### "Database unreachable" in production
→ Check your CognoDB credentials in Render's environment variables. Make sure `COGNODB_URI`, `COGNODB_USER`, and `COGNODB_PASSWORD` are set correctly.

### Render spins down my instance
→ Free tier hibernates after 15 minutes. Visit the app URL to wake it up. Consider a paid plan for production.

### Need to update credentials
→ In Render dashboard: Settings → Environment Variables → Edit and restart the service.

---

**Good luck with your submission!**
