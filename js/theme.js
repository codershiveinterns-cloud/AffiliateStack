/**
 * Theme Controller (dark-mode-toggle guidance compliant)
 */
(function () {
  const AS = (window.AffiliateStack = window.AffiliateStack || {});
  const STORAGE_KEY = "color-scheme";

  function getSystemPreference() {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function getMetaElement() {
    return document.querySelector('meta[name="color-scheme"]');
  }

  function getEffectiveTheme() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === "light" || stored === "dark") return stored;
    } catch {
      // Ignore storage read errors when site data is restricted
    }
    return getSystemPreference();
  }

  function updateThemeButtonLabel() {
    const btn = document.querySelector("[data-theme-toggle]");
    if (!btn) return;
    const effective = getEffectiveTheme();
    const nextLabel = effective === "dark" ? "Switch to light theme" : "Switch to dark theme";
    btn.setAttribute("aria-label", nextLabel);
    btn.setAttribute("title", nextLabel);
    const srText = btn.querySelector("[data-theme-sr-text]");
    if (srText) srText.textContent = nextLabel;
  }

  function applyThemeMeta(value) {
    const meta = getMetaElement();
    if (meta) {
      meta.setAttribute("content", value);
    }
    updateThemeButtonLabel();
  }

  function toggleTheme() {
    const currentRendered = getEffectiveTheme();
    const target = currentRendered === "dark" ? "light" : "dark";
    const systemPref = getSystemPreference();

    try {
      if (target === systemPref) {
        localStorage.removeItem(STORAGE_KEY);
        applyThemeMeta("light dark");
      } else {
        localStorage.setItem(STORAGE_KEY, target);
        applyThemeMeta(target);
      }
    } catch {
      applyThemeMeta(target);
    }
  }

  function initTheme() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      applyThemeMeta(stored === "light" || stored === "dark" ? stored : "light dark");
    } catch {
      applyThemeMeta("light dark");
    }

    const toggleBtn = document.querySelector("[data-theme-toggle]");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", toggleTheme);
    }

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", () => {
      updateThemeButtonLabel();
    });

    window.addEventListener("storage", (event) => {
      if (event.key === STORAGE_KEY) {
        const next = event.newValue === "light" || event.newValue === "dark" ? event.newValue : "light dark";
        applyThemeMeta(next);
      }
    });
  }

  AS.theme = { getEffectiveTheme, applyThemeMeta, toggleTheme, initTheme };
})();
