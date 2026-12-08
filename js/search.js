(function () {
  const AS = (window.AffiliateStack = window.AffiliateStack || {});
  const { getRootPrefix } = AS.wishlist;

  function initGlobalSearch() {
    const prefix = getRootPrefix();

    document.querySelectorAll("[data-global-search-form]").forEach((form) => {
      form.addEventListener("submit", (event) => {
        const input = form.querySelector('input[type="search"]');
        const query = input ? input.value.trim() : "";
        const onExplore = window.location.pathname.endsWith("/explore.html") || window.location.pathname === "/explore.html";

        if (onExplore && window.__applyExploreQuery) {
          event.preventDefault();
          window.__applyExploreQuery(query);
          return;
        }

        event.preventDefault();
        const target = query ? `${prefix}explore.html?q=${encodeURIComponent(query)}` : `${prefix}explore.html`;
        window.location.href = target;
      });
    });
  }

  AS.search = { initGlobalSearch };
})();
