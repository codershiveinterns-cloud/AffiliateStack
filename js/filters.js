(function () {
  const AS = (window.AffiliateStack = window.AffiliateStack || {});
  const { SOFTWARE_CATALOG, CATEGORIES } = AS.data;

  function initExploreFilters(renderCards, notify) {
    const grid = document.getElementById("explore-grid");
    if (!grid) return;

    const searchInput = document.getElementById("filter-search");
    const categorySelect = document.getElementById("filter-category");
    const programSelect = document.getElementById("filter-program");
    const trialCheckbox = document.getElementById("filter-trial");
    const pricingSelect = document.getElementById("filter-pricing");
    const sortSelect = document.getElementById("sort-select");
    const countEl = document.getElementById("results-count");
    const clearBtn = document.getElementById("clear-filters-btn");
    const viewGridBtn = document.getElementById("view-grid-btn");
    const viewListBtn = document.getElementById("view-list-btn");

    if (categorySelect && categorySelect.options.length <= 1) {
      CATEGORIES.forEach((cat) => {
        const opt = document.createElement("option");
        opt.value = cat.name;
        opt.textContent = cat.name;
        categorySelect.appendChild(opt);
      });
    }

    const pricingOptions = [...new Set(SOFTWARE_CATALOG.map((s) => s.pricingModel))];
    if (pricingSelect && pricingSelect.options.length <= 1) {
      pricingOptions.forEach((model) => {
        const opt = document.createElement("option");
        opt.value = model;
        opt.textContent = model;
        pricingSelect.appendChild(opt);
      });
    }

    const params = new URLSearchParams(window.location.search);
    if (searchInput && params.get("q")) searchInput.value = params.get("q");
    if (categorySelect && params.get("category")) categorySelect.value = params.get("category");
    if (programSelect && params.get("program")) programSelect.value = params.get("program");
    if (sortSelect && params.get("sort")) sortSelect.value = params.get("sort");
    if (trialCheckbox && params.get("trial") === "true") trialCheckbox.checked = true;

    const applyFilters = () => {
      const q = (searchInput?.value || "").trim().toLowerCase();
      const cat = categorySelect?.value || "";
      const prog = programSelect?.value || "";
      const onlyTrial = Boolean(trialCheckbox?.checked);
      const pricing = pricingSelect?.value || "";
      const sort = sortSelect?.value || "popular";

      let results = SOFTWARE_CATALOG.filter((item) => {
        const matchesSearch =
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.shortDesc.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.features.some((f) => f.toLowerCase().includes(q));

        const matchesCat =
          !cat || item.category === cat || (item.secondaryCategories && item.secondaryCategories.includes(cat));
        const matchesProg = !prog || item.programType === prog;
        const matchesTrial = !onlyTrial || item.freeTrial;
        const matchesPricing = !pricing || item.pricingModel === pricing;

        return matchesSearch && matchesCat && matchesProg && matchesTrial && matchesPricing;
      });

      if (sort === "newest") {
        results = [...results].sort((a, b) => b.addedOrder - a.addedOrder);
      } else if (sort === "rating") {
        results = [...results].sort((a, b) => b.rating - a.rating || b.popularityScore - a.popularityScore);
      } else {
        results = [...results].sort((a, b) => b.popularityScore - a.popularityScore);
      }

      if (countEl) {
        countEl.textContent = `Showing ${results.length} verified ${results.length === 1 ? "program" : "programs"}`;
      }

      if (!results.length) {
        grid.innerHTML = `
          <div class="form-card" style="grid-column:1/-1;text-align:center;">
            <h3>No matching verified programs</h3>
            <p class="section-subtitle" style="margin-inline:auto;">Try broadening your search keywords or resetting active filters.</p>
            <button type="button" class="btn btn-primary" id="empty-reset-btn" style="margin-top:1rem;">Reset all filters</button>
          </div>`;
        const emptyBtn = document.getElementById("empty-reset-btn");
        if (emptyBtn) emptyBtn.addEventListener("click", resetFilters);
        return;
      }

      renderCards(grid, results, { showAffiliateActions: true });
    };

    const resetFilters = () => {
      if (searchInput) searchInput.value = "";
      if (categorySelect) categorySelect.value = "";
      if (programSelect) programSelect.value = "";
      if (trialCheckbox) trialCheckbox.checked = false;
      if (pricingSelect) pricingSelect.value = "";
      if (sortSelect) sortSelect.value = "popular";
      applyFilters();
      if (notify) notify("Cleared all software directory filters.");
    };

    window.__applyExploreQuery = (q) => {
      if (searchInput) searchInput.value = q;
      applyFilters();
    };

    [searchInput, categorySelect, programSelect, trialCheckbox, pricingSelect, sortSelect].forEach((el) => {
      if (!el) return;
      el.addEventListener(el.tagName === "INPUT" && el.type === "search" ? "input" : "change", applyFilters);
    });

    if (clearBtn) {
      clearBtn.addEventListener("click", resetFilters);
    }

    if (viewGridBtn && viewListBtn) {
      viewGridBtn.addEventListener("click", () => {
        grid.classList.remove("is-list-view");
        viewGridBtn.setAttribute("aria-pressed", "true");
        viewListBtn.setAttribute("aria-pressed", "false");
      });
      viewListBtn.addEventListener("click", () => {
        grid.classList.add("is-list-view");
        viewGridBtn.setAttribute("aria-pressed", "false");
        viewListBtn.setAttribute("aria-pressed", "true");
      });
    }

    applyFilters();
  }

  AS.filters = { initExploreFilters };
})();
