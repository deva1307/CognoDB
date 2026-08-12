// public/app.js
//
// Small vanilla-JS app: no build step, so `npm start` is the only thing
// anyone needs to run to see the UI. Handles view switching, data
// fetching, and loading/empty/error states for each panel.

const API = "/api";

// ---------------------------------------------------------------------
// View switching
// ---------------------------------------------------------------------
const navButtons = document.querySelectorAll(".railnav__item");
const panels = document.querySelectorAll("[data-view-panel]");

navButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    navButtons.forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");
    const target = btn.dataset.view;
    panels.forEach((p) => {
      p.hidden = p.id !== `view-${target}`;
    });
  });
});

function goToView(name) {
  document.querySelector(`.railnav__item[data-view="${name}"]`)?.click();
}

// ---------------------------------------------------------------------
// Fetch helper — every failure path (network down, DB unreachable,
// 5xx) resolves to a thrown Error with a user-facing message.
// ---------------------------------------------------------------------
async function apiGet(path) {
  let res;
  try {
    res = await fetch(`${API}${path}`);
  } catch (err) {
    throw new Error("Could not reach the TraceRoot server. Is it running?");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return body;
}

function errorHTML(err) {
  return `<div class="error-state">
    Couldn't load that.
    <code>${escapeHTML(err.message)}</code>
  </div>`;
}

function escapeHTML(str = "") {
  return str.replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

// ---------------------------------------------------------------------
// Database status pill
// ---------------------------------------------------------------------
async function checkHealth() {
  const dot = document.getElementById("db-status-dot");
  const text = document.getElementById("db-status-text");
  try {
    const health = await apiGet("/health");
    if (health.status === "ok") {
      dot.classList.add("is-ok");
      text.textContent = "CognoDB connected";
    } else {
      throw new Error(health.detail || "degraded");
    }
  } catch (err) {
    dot.classList.add("is-down");
    text.textContent = "database unreachable";
  }
}

// ---------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------
async function loadDashboard() {
  const tiles = document.getElementById("overview-tiles");
  const recallList = document.getElementById("recall-list");
  tiles.innerHTML = `<div class="empty-state">Loading counts…</div>`;

  try {
    const { counts, recalls } = await apiGet("/overview");
    const labels = [
      ["farms", "Farms"],
      ["ingredients", "Ingredients"],
      ["suppliers", "Suppliers"],
      ["products", "Products"],
      ["retailers", "Retailers"],
    ];
    tiles.innerHTML = labels
      .map(([key, label]) => `
        <div class="tile">
          <div class="tile__count">${counts?.[key] ?? "—"}</div>
          <div class="tile__label">${label}</div>
        </div>
      `)
      .join("");

    if (!recalls.length) {
      recallList.innerHTML = `<div class="empty-state">No open recall events. Nothing downstream needs attention.</div>`;
      return;
    }

    recallList.innerHTML = recalls
      .map((r) => `
        <div class="recall-row" data-farm-id="${r.farmId}">
          <span class="recall-row__badge">RECALL</span>
          <div class="recall-row__body">
            <div class="recall-row__reason">${escapeHTML(r.reason)}</div>
            <div class="recall-row__meta">${escapeHTML(r.farmName)} · opened ${escapeHTML(r.date)}</div>
          </div>
          <span class="recall-row__arrow">→</span>
        </div>
      `)
      .join("");

    recallList.querySelectorAll(".recall-row").forEach((row) => {
      row.addEventListener("click", () => {
        goToView("recall");
        const select = document.getElementById("farm-select");
        select.value = row.dataset.farmId;
        select.dispatchEvent(new Event("change"));
      });
    });
  } catch (err) {
    tiles.innerHTML = errorHTML(err);
    recallList.innerHTML = "";
  }
}

// ---------------------------------------------------------------------
// Trace view (upstream: product -> farms)
// ---------------------------------------------------------------------
async function populateProductSelect() {
  const select = document.getElementById("product-select");
  try {
    const products = await apiGet("/products");
    products.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = `${p.name} (${p.sku})`;
      select.appendChild(opt);
    });
  } catch (err) {
    select.insertAdjacentHTML("afterend", errorHTML(err));
  }
}

document.getElementById("product-select").addEventListener("change", async (e) => {
  const container = document.getElementById("trace-result");
  const productId = e.target.value;
  if (!productId) {
    container.innerHTML = `<div class="empty-state">Choose a product above to trace its origin.</div>`;
    return;
  }
  container.innerHTML = `<div class="empty-state">Tracing…</div>`;
  try {
    const data = await apiGet(`/products/${productId}/trace`);
    const shared = await apiGet(`/products/${productId}/shared-risk`);

    if (!data.product) {
      container.innerHTML = `<div class="empty-state">No upstream chain found for this product yet.</div>`;
      return;
    }

    container.innerHTML = `
      <div class="result-groups">
        <div class="result-group">
          <h3>Originating farms</h3>
          <ul>${data.farms.map((f) => `<li>${escapeHTML(f.name)}<span class="sub">${escapeHTML(f.region)}, ${escapeHTML(f.country)}</span></li>`).join("") || "<li>—</li>"}</ul>
        </div>
        <div class="result-group">
          <h3>Suppliers involved</h3>
          <ul>${data.suppliers.map((s) => `<li>${escapeHTML(s.name)}<span class="sub">${escapeHTML(s.location)}</span></li>`).join("") || "<li>—</li>"}</ul>
        </div>
        <div class="result-group">
          <h3>Ingredients</h3>
          <ul>${data.ingredients.map((i) => `<li>${escapeHTML(i)}</li>`).join("") || "<li>—</li>"}</ul>
        </div>
      </div>

      <div class="shared-risk">
        <h3>Products sharing upstream exposure</h3>
        <p>Other products that trace back to at least one of the same farms — worth checking together if a recall ever hits one of them.</p>
        ${
          shared.length
            ? shared.map((s) => `
              <div class="shared-risk-row">
                <span>${escapeHTML(s.name)} <span class="sku">${escapeHTML(s.sku)}</span></span>
                <span>${s.sharedFarms.length} shared farm${s.sharedFarms.length === 1 ? "" : "s"}</span>
              </div>
            `).join("")
            : `<div class="empty-state">No other products share a farm with this one.</div>`
        }
      </div>
    `;
  } catch (err) {
    container.innerHTML = errorHTML(err);
  }
});

// ---------------------------------------------------------------------
// Recall simulator (downstream: farm -> retailers)
// ---------------------------------------------------------------------
async function populateFarmSelect() {
  const select = document.getElementById("farm-select");
  try {
    const farms = await apiGet("/farms");
    farms.forEach((f) => {
      const opt = document.createElement("option");
      opt.value = f.id;
      opt.textContent = `${f.name} — ${f.region}`;
      select.appendChild(opt);
    });
  } catch (err) {
    select.insertAdjacentHTML("afterend", errorHTML(err));
  }
}

document.getElementById("farm-select").addEventListener("change", async (e) => {
  const container = document.getElementById("recall-result");
  const farmId = e.target.value;
  if (!farmId) {
    container.innerHTML = `<div class="empty-state">Choose a farm above to simulate its downstream impact.</div>`;
    return;
  }
  container.innerHTML = `<div class="empty-state">Running the 4-hop traversal…</div>`;
  try {
    const data = await apiGet(`/farms/${farmId}/impact`);

    if (!data.farm) {
      container.innerHTML = `<div class="empty-state">This farm has no downstream chain recorded yet.</div>`;
      return;
    }

    const chainHTML = data.paths.length
      ? data.paths[0].map((node, idx) => `
          ${idx > 0 ? '<span class="chain__arrow">→</span>' : ""}
          <div class="chain__stage">
            <span class="chain__stage-label">${node.label}</span>
            <span class="chip chip--${node.label.toLowerCase()}">${escapeHTML(node.name)}</span>
          </div>
        `).join("")
      : "";

    container.innerHTML = `
      <div class="impact-summary">
        <div class="impact-summary__stat">
          <span class="num">${data.productCount}</span>
          <span class="label">Products affected</span>
        </div>
        <div class="impact-summary__stat">
          <span class="num">${data.retailerCount}</span>
          <span class="label">Retailers affected</span>
        </div>
        <div class="impact-summary__stat">
          <span class="num">${data.suppliers.length}</span>
          <span class="label">Suppliers in the chain</span>
        </div>
      </div>

      <p class="panel__hint" style="margin-bottom:6px;">Example traversal path (of ${data.paths.length}):</p>
      <div class="chain">${chainHTML}</div>

      <div class="result-groups">
        <div class="result-group">
          <h3>Affected products</h3>
          <ul>${data.products.map((p) => `<li>${escapeHTML(p.name)}<span class="sub">${escapeHTML(p.sku)}</span></li>`).join("")}</ul>
        </div>
        <div class="result-group">
          <h3>Affected retailers</h3>
          <ul>${data.retailers.map((r) => `<li>${escapeHTML(r.name)}<span class="sub">${escapeHTML(r.region)}</span></li>`).join("")}</ul>
        </div>
        <div class="result-group">
          <h3>Suppliers &amp; ingredients</h3>
          <ul>${data.suppliers.map((s) => `<li>${escapeHTML(s)}</li>`).join("")}</ul>
        </div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = errorHTML(err);
  }
});

// ---------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------
checkHealth();
loadDashboard();
populateProductSelect();
populateFarmSelect();
