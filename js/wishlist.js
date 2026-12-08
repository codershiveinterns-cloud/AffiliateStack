(function () {
  const AS = (window.AffiliateStack = window.AffiliateStack || {});
  const { SOFTWARE_CATALOG } = AS.data;

  const WISHLIST_KEY = "affiliatestack_wishlist";
  const RECENT_KEY = "affiliatestack_recent";

  function getRootPrefix() {
    return window.location.pathname.includes("/software/") ? "../" : "";
  }

  function getWishlistIds() {
    try {
      const raw = localStorage.getItem(WISHLIST_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveWishlistIds(ids) {
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(ids));
    } catch {
      // Storage unavailable
    }
  }

  function isWishlisted(id) {
    return getWishlistIds().includes(id);
  }

  function syncWishlistUI() {
    const ids = getWishlistIds();
    document.querySelectorAll("[data-wishlist-count]").forEach((el) => {
      el.textContent = String(ids.length);
      el.setAttribute("data-count", String(ids.length));
    });

    document.querySelectorAll("[data-wishlist-btn]").forEach((btn) => {
      const id = btn.getAttribute("data-wishlist-btn");
      const saved = ids.includes(id);
      btn.classList.toggle("is-saved", saved);
      btn.setAttribute("aria-pressed", saved ? "true" : "false");
      btn.setAttribute("aria-label", saved ? "Remove from saved shortlist" : "Save to shortlist");
    });
  }

  function toggleWishlist(id, notify) {
    const ids = getWishlistIds();
    const exists = ids.includes(id);
    const next = exists ? ids.filter((item) => item !== id) : [...ids, id];
    saveWishlistIds(next);
    syncWishlistUI();

    const software = SOFTWARE_CATALOG.find((s) => s.id === id);
    if (notify && software) {
      notify(exists ? `Removed ${software.name} from saved tools.` : `Saved ${software.name} to your shortlist.`);
    }
    return !exists;
  }

  function recordRecentlyViewed(id) {
    if (!SOFTWARE_CATALOG.some((s) => s.id === id)) return;
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const list = raw ? JSON.parse(raw) : [];
      const filtered = Array.isArray(list) ? list.filter((x) => x !== id) : [];
      const next = [id, ...filtered].slice(0, 6);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // Storage unavailable
    }
  }

  function getRecentlyViewedItems() {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const ids = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(ids)) return [];
      return ids.map((id) => SOFTWARE_CATALOG.find((s) => s.id === id)).filter(Boolean);
    } catch {
      return [];
    }
  }

  function initWishlistModal(notify) {
    const openBtn = document.querySelector("[data-open-wishlist]");
    const dialog = document.getElementById("wishlist-dialog");
    if (!openBtn || !dialog) return;

    const listEl = dialog.querySelector("[data-wishlist-items]");
    const closeBtn = dialog.querySelector("[data-close-wishlist]");

    const renderModalItems = () => {
      const ids = getWishlistIds();
      const prefix = getRootPrefix();
      const items = ids.map((id) => SOFTWARE_CATALOG.find((s) => s.id === id)).filter(Boolean);

      if (!items.length) {
        listEl.innerHTML = `<p class="section-subtitle">No software tools saved yet. Click the heart button on any software card to save it here.</p>`;
        return;
      }

      listEl.innerHTML = items
        .map(
          (item) => `
          <div class="compare-slot-card" style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;margin-bottom:0.65rem;">
            <div style="display:flex;align-items:center;gap:0.75rem;">
              <img src="${prefix}${item.logo}" alt="" width="36" height="36" class="software-logo" style="width:36px;height:36px;">
              <div>
                <strong><a href="${prefix}software/software-detail.html?id=${encodeURIComponent(item.id)}">${item.name}</a></strong>
                <div class="card-category-label">${item.category} · ${item.programType}</div>
              </div>
            </div>
            <button type="button" class="btn btn-outline btn-sm" data-remove-wishlist="${item.id}">Remove</button>
          </div>`
        )
        .join("");

      listEl.querySelectorAll("[data-remove-wishlist]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.getAttribute("data-remove-wishlist");
          toggleWishlist(id, notify);
          renderModalItems();
        });
      });
    };

    openBtn.addEventListener("click", () => {
      renderModalItems();
      dialog.showModal();
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", () => dialog.close());
    }

    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) {
        dialog.close();
      }
    });
  }

  AS.wishlist = {
    getRootPrefix,
    getWishlistIds,
    saveWishlistIds,
    isWishlisted,
    toggleWishlist,
    recordRecentlyViewed,
    getRecentlyViewedItems,
    syncWishlistUI,
    initWishlistModal
  };
})();
