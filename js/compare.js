(function () {
  const AS = (window.AffiliateStack = window.AffiliateStack || {});
  const { SOFTWARE_CATALOG } = AS.data;
  const { getRootPrefix } = AS.wishlist;

  const COMPARE_KEY = "affiliatestack_compare";
  const MAX_COMPARE = 3;

  function getCompareIds() {
    try {
      const raw = localStorage.getItem(COMPARE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed.filter((id) => SOFTWARE_CATALOG.some((s) => s.id === id)).slice(0, MAX_COMPARE)
        : [];
    } catch {
      return [];
    }
  }

  function saveCompareIds(ids) {
    try {
      localStorage.setItem(COMPARE_KEY, JSON.stringify(ids.slice(0, MAX_COMPARE)));
    } catch {
      // Storage unavailable
    }
  }

  function syncCompareUI() {
    const ids = getCompareIds();
    const prefix = getRootPrefix();

    document.querySelectorAll("[data-compare-count]").forEach((el) => {
      el.textContent = String(ids.length);
      el.setAttribute("data-count", String(ids.length));
    });

    document.querySelectorAll("[data-compare-btn]").forEach((btn) => {
      const id = btn.getAttribute("data-compare-btn");
      const active = ids.includes(id);
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.textContent = active ? "In Compare" : "Compare";
    });

    const tray = document.getElementById("compare-tray");
    if (!tray) return;

    const isComparePage = window.location.pathname.endsWith("/compare.html") || window.location.pathname === "/compare.html";
    if (ids.length === 0 || isComparePage) {
      tray.hidden = true;
      return;
    }

    tray.hidden = false;
    const itemsWrap = tray.querySelector("[data-tray-items]");
    const linkBtn = tray.querySelector("[data-tray-go]");

    itemsWrap.innerHTML = ids
      .map((id) => {
        const sw = SOFTWARE_CATALOG.find((s) => s.id === id);
        if (!sw) return "";
        return `<span class="tray-chip">${sw.name} <button type="button" aria-label="Remove ${sw.name}" data-tray-remove="${sw.id}">&times;</button></span>`;
      })
      .join("");

    itemsWrap.querySelectorAll("[data-tray-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        toggleCompare(btn.getAttribute("data-tray-remove"));
      });
    });

    if (linkBtn) {
      linkBtn.setAttribute("href", `${prefix}compare.html?ids=${encodeURIComponent(ids.join(","))}`);
    }
  }

  function toggleCompare(id, notify) {
    const ids = getCompareIds();
    const exists = ids.includes(id);
    const software = SOFTWARE_CATALOG.find((s) => s.id === id);

    if (!exists && ids.length >= MAX_COMPARE) {
      if (notify) {
        notify("You can compare up to 3 software tools at once. Remove one to add another.");
      }
      return false;
    }

    const next = exists ? ids.filter((item) => item !== id) : [...ids, id];
    saveCompareIds(next);
    syncCompareUI();

    if (notify && software) {
      notify(exists ? `Removed ${software.name} from comparison.` : `Added ${software.name} to comparison (${next.length}/${MAX_COMPARE}).`);
    }
    return !exists;
  }

  function clearCompare() {
    saveCompareIds([]);
    syncCompareUI();
  }

  function initComparePage(notify) {
    const tableContainer = document.getElementById("compare-table-container");
    const slotContainer = document.getElementById("compare-slots");
    if (!tableContainer || !slotContainer) return;

    const params = new URLSearchParams(window.location.search);
    const urlIds = params.get("ids");
    if (urlIds) {
      const valid = urlIds
        .split(",")
        .map((s) => s.trim())
        .filter((id) => SOFTWARE_CATALOG.some((item) => item.id === id))
        .slice(0, MAX_COMPARE);
      if (valid.length >= 2) {
        saveCompareIds(valid);
      }
    }

    if (getCompareIds().length < 2) {
      saveCompareIds(["hostinger", "kinsta"]);
    }

    const renderCompare = () => {
      const selectedIds = getCompareIds();
      const selectedItems = selectedIds.map((id) => SOFTWARE_CATALOG.find((s) => s.id === id)).filter(Boolean);

      slotContainer.innerHTML = [0, 1, 2]
        .map((slotIndex) => {
          const currentId = selectedIds[slotIndex] || "";
          const options = SOFTWARE_CATALOG.map(
            (item) => `<option value="${item.id}" ${item.id === currentId ? "selected" : ""}>${item.name} (${item.category})</option>`
          ).join("");
          return `
            <div class="compare-slot-card">
              <label for="compare-slot-${slotIndex}" style="font-weight:700;font-size:0.88rem;">Software ${slotIndex + 1}${slotIndex === 2 ? " (Optional)" : ""}</label>
              <select id="compare-slot-${slotIndex}" class="control-input" data-slot-select="${slotIndex}">
                <option value="">— Select software —</option>
                ${options}
              </select>
              ${
                currentId && selectedIds.length > 2
                  ? `<button type="button" class="btn btn-outline btn-sm" data-slot-remove="${slotIndex}">Remove from comparison</button>`
                  : ""
              }
            </div>`;
        })
        .join("");

      slotContainer.querySelectorAll("[data-slot-select]").forEach((select) => {
        select.addEventListener("change", (event) => {
          const idx = Number(event.target.getAttribute("data-slot-select"));
          const val = event.target.value;
          const current = getCompareIds();
          const next = [...current];
          if (!val) {
            next.splice(idx, 1);
          } else {
            if (next.includes(val) && next[idx] !== val) {
              if (notify) notify("That software is already selected in another column.");
              renderCompare();
              return;
            }
            next[idx] = val;
          }
          const cleaned = next.filter(Boolean);
          saveCompareIds(cleaned);
          syncCompareUI();
          renderCompare();
        });
      });

      slotContainer.querySelectorAll("[data-slot-remove]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.getAttribute("data-slot-remove"));
          const next = getCompareIds().filter((_, i) => i !== idx);
          saveCompareIds(next);
          syncCompareUI();
          renderCompare();
        });
      });

      if (selectedItems.length < 2) {
        tableContainer.innerHTML = `<div class="form-card"><p>Select at least 2 verified software products above to view a side-by-side comparison.</p></div>`;
        return;
      }

      const rows = [
        { label: "Category", render: (s) => `${s.category}` },
        { label: "Pricing Model", render: (s) => `<strong>${s.pricingModel}</strong><br><span class="card-category-label">${s.pricingSummary}</span>` },
        { label: "Free Trial / Free Tier", render: (s) => s.freeTrialDetails },
        { label: "Main Features", render: (s) => `<ul style="margin:0;padding-inline-start:1.1rem;">${s.features.slice(0, 4).map((f) => `<li>${f}</li>`).join("")}</ul>` },
        { label: "Ease of Use", render: (s) => s.easeOfUse },
        { label: "Supported Platforms", render: (s) => s.platforms.join(", ") },
        { label: "Affiliate Program Availability", render: (s) => s.programStatus },
        { label: "Program Type", render: (s) => `<span class="badge ${s.programType === "Referral Program" ? "badge-referral" : s.programType === "Partner Program" ? "badge-partner" : "badge-affiliate"}">${s.programType}</span>` },
        { label: "Commission & Terms Info", render: (s) => s.commissionInfo },
        { label: "Official Links", render: (s) => `<div style="display:grid;gap:0.45rem;"><a href="${s.officialUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Official Website</a><a href="${s.affiliateUrl}" target="_blank" rel="noopener noreferrer nofollow sponsored" class="btn btn-primary btn-sm">Official ${s.programType}</a></div>` }
      ];

      tableContainer.innerHTML = `
        <div tabindex="0" role="region" aria-labelledby="compare-caption" class="table-wrapper">
          <table class="compare-table">
            <caption id="compare-caption">Side-by-side comparison of ${selectedItems.map((s) => s.name).join(" vs ")}</caption>
            <thead>
              <tr>
                <th scope="col">Evaluation Criteria</th>
                ${selectedItems
                  .map(
                    (s) => `
                    <th scope="col">
                      <div style="display:flex;align-items:center;gap:0.65rem;">
                        <img src="${s.logo}" alt="" width="36" height="36" class="software-logo" style="width:36px;height:36px;">
                        <div>
                          <a href="software/software-detail.html?id=${encodeURIComponent(s.id)}">${s.name}</a>
                          <div class="card-category-label">${s.programNetwork}</div>
                        </div>
                      </div>
                    </th>`
                  )
                  .join("")}
              </tr>
            </thead>
            <tbody>
              ${rows
                .map(
                  (row) => `
                  <tr>
                    <th scope="row">${row.label}</th>
                    ${selectedItems.map((item) => `<td data-label="${item.name}">${row.render(item)}</td>`).join("")}
                  </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>`;
    };

    document.querySelectorAll("[data-preset-compare]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ids = btn.getAttribute("data-preset-compare").split(",").filter(Boolean);
        saveCompareIds(ids);
        syncCompareUI();
        renderCompare();
        if (notify) notify("Updated side-by-side comparison.");
      });
    });

    renderCompare();
  }

  AS.compare = { getCompareIds, saveCompareIds, toggleCompare, clearCompare, syncCompareUI, initComparePage };
})();
