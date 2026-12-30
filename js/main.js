(function () {
  const AS = (window.AffiliateStack = window.AffiliateStack || {});
  const { SOFTWARE_CATALOG, CATEGORIES, DEMO_REVIEWS, BLOG_POSTS, EXCLUDED_PROGRAMS } = AS.data;
  const { initTheme } = AS.theme;
  const {
    getRootPrefix,
    toggleWishlist,
    syncWishlistUI,
    initWishlistModal,
    recordRecentlyViewed,
    getRecentlyViewedItems,
    isWishlisted
  } = AS.wishlist;
  const { toggleCompare, clearCompare, syncCompareUI, initComparePage, getCompareIds } = AS.compare;
  const { initGlobalSearch } = AS.search;
  const { initExploreFilters } = AS.filters;
  const { initReviewsPage, getAllReviews, renderReviewCard } = AS.reviews;

  const SUPPORT_EMAIL = "support@affiliatestack.site";

  function buildMailtoUrl(subject, lines) {
    const body = lines.filter(Boolean).join("\n");
    return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function redirectToDefaultEmail(subject, lines) {
    const mailtoUrl = buildMailtoUrl(subject, lines);
    const link = document.createElement("a");
    link.href = mailtoUrl;
    link.style.display = "none";
    document.body.append(link);
    link.click();
    link.remove();
    return mailtoUrl;
  }

  AS.email = { buildMailtoUrl, redirectToDefaultEmail };

  let toastRegion;
  let liveAnnouncer;

  function ensureNotificationRegions() {
    if (!toastRegion) {
      toastRegion = document.getElementById("toast-region");
      if (!toastRegion) {
        toastRegion = document.createElement("div");
        toastRegion.id = "toast-region";
        toastRegion.className = "toast-region";
        toastRegion.setAttribute("role", "region");
        toastRegion.setAttribute("aria-label", "Notifications");
        document.body.append(toastRegion);
      }
    }
    if (!liveAnnouncer) {
      liveAnnouncer = document.createElement("div");
      liveAnnouncer.className = "visually-hidden";
      liveAnnouncer.setAttribute("aria-live", "polite");
      document.body.append(liveAnnouncer);
    }
  }

  function showToast(message) {
    ensureNotificationRegions();
    const prevFocused = document.activeElement;

    const toast = document.createElement("div");
    toast.className = "toast-item";
    toast.setAttribute("popover", "manual");

    const textSpan = document.createElement("span");
    textSpan.textContent = message;

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "toast-close";
    closeBtn.setAttribute("aria-label", "Dismiss notification");
    closeBtn.textContent = "×";

    toast.append(textSpan, closeBtn);
    toastRegion.append(toast);

    const supportsPopover = Object.hasOwn(HTMLElement.prototype, "popover");
    if (supportsPopover && typeof toast.showPopover === "function") {
      toast.showPopover();
    } else {
      toast.classList.add(":popover-open");
    }

    liveAnnouncer.textContent = "";
    requestAnimationFrame(() => {
      liveAnnouncer.textContent = message;
    });

    let dismissTimer;
    const dismiss = () => {
      clearTimeout(dismissTimer);
      if (supportsPopover && typeof toast.hidePopover === "function" && toast.matches(":popover-open")) {
        toast.hidePopover();
      } else {
        toast.classList.remove(":popover-open");
      }
      toast.remove();
      if (toastRegion.contains(prevFocused) || document.activeElement === document.body) {
        if (prevFocused && typeof prevFocused.focus === "function") {
          prevFocused.focus({ preventScroll: true });
        }
      }
    };

    closeBtn.addEventListener("click", dismiss);

    const scheduleDismiss = () => {
      clearTimeout(dismissTimer);
      dismissTimer = setTimeout(() => {
        if (!toast.matches(":focus-within")) {
          dismiss();
        }
      }, 4200);
    };

    toast.addEventListener("focusin", () => clearTimeout(dismissTimer));
    toast.addEventListener("focusout", scheduleDismiss);
    scheduleDismiss();
  }

  function setupAccessibleValidation(form) {
    if (!form) return;

    const linkError = (el, shown) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
      else el.removeAttribute("aria-describedby");
    };

    const syncField = (el) => {
      if (!el.matches?.("input, select, textarea")) return;
      const supportsUserInvalid = CSS.supports("selector(:user-invalid)");
      const invalid = supportsUserInvalid ? el.matches(":user-invalid") : el.classList.contains("user-invalid-fallback");
      el.setAttribute("aria-invalid", invalid ? "true" : "false");
      linkError(el, invalid);
    };

    form.querySelectorAll("input, select, textarea").forEach((el) => {
      el.setAttribute("aria-invalid", "false");
    });

    form.addEventListener(
      "blur",
      (e) => {
        const el = e.target;
        if (!el.matches?.("input, select, textarea")) return;
        if (!CSS.supports("selector(:user-invalid)")) {
          el.classList.toggle("user-invalid-fallback", !el.validity.valid);
        }
        syncField(el);
      },
      true
    );

    form.addEventListener("input", (e) => {
      const el = e.target;
      if (!el.matches?.("input, select, textarea")) return;
      if (!CSS.supports("selector(:user-invalid)") && el.classList.contains("user-invalid-fallback")) {
        el.classList.toggle("user-invalid-fallback", !el.validity.valid);
      }
      syncField(el);
    });

    form.addEventListener(
      "invalid",
      (e) => {
        const el = e.target;
        if (!CSS.supports("selector(:user-invalid)")) {
          el.classList.add("user-invalid-fallback");
        }
        syncField(el);
      },
      true
    );

    form.addEventListener("reset", () => {
      setTimeout(() => {
        form.querySelectorAll("input, select, textarea").forEach((el) => {
          el.classList.remove("user-invalid-fallback");
          el.setAttribute("aria-invalid", "false");
          linkError(el, false);
        });
      });
    });
  }

  function getProgramBadgeClass(type) {
    if (type === "Referral Program") return "badge-referral";
    if (type === "Partner Program") return "badge-partner";
    return "badge-affiliate";
  }

  function renderSoftwareCards(container, items, options = {}) {
    if (!container) return;
    const prefix = getRootPrefix();
    const compareIds = getCompareIds();
    const showAffiliateActions = Boolean(options.showAffiliateActions);

    container.innerHTML = items
      .map((item) => {
        const saved = isWishlisted(item.id);
        const inCompare = compareIds.includes(item.id);
        const detailHref = `${prefix}software/software-detail.html?id=${encodeURIComponent(item.id)}`;
        const badgeClass = getProgramBadgeClass(item.programType);

        return `
        <article class="software-card">
          <div style="display:grid;gap:0.9rem;">
            <div class="card-head">
              <div class="card-brand">
                <img src="${prefix}${item.logo}" alt="${item.name} logo" width="48" height="48" class="software-logo" loading="lazy">
                <div class="card-title-group">
                  <h3><a href="${detailHref}">${item.name}</a></h3>
                  <div class="card-category-label">${item.category}</div>
                </div>
              </div>
              <div class="card-icon-actions">
                <button
                  type="button"
                  class="wishlist-btn ${saved ? "is-saved" : ""}"
                  data-wishlist-btn="${item.id}"
                  aria-pressed="${saved ? "true" : "false"}"
                  aria-label="${saved ? "Remove from saved shortlist" : "Save to shortlist"}"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
                  </svg>
                </button>
              </div>
            </div>

            <p class="card-description">${item.shortDesc}</p>

            <div class="card-meta-row">
              <span class="badge ${badgeClass}">${item.programType}</span>
              <span class="badge badge-neutral">${item.programNetwork}</span>
              <span class="stars" title="${item.ratingSource}">★ ${item.rating.toFixed(1)}</span>
            </div>

            <div class="card-facts">
              <div class="card-fact">
                <span>Pricing Model</span>
                <strong>${item.pricingModel}</strong>
              </div>
              <div class="card-fact">
                <span>Trial / Free Tier</span>
                <strong>${item.freeTrial ? "Available" : "Guarantee / Paid"}</strong>
              </div>
            </div>
          </div>

          <div class="card-actions">
            <a href="${detailHref}" class="btn btn-primary btn-sm">View Details</a>
            <button
              type="button"
              class="btn btn-outline btn-sm ${inCompare ? "is-active" : ""}"
              data-compare-btn="${item.id}"
              aria-pressed="${inCompare ? "true" : "false"}"
            >${inCompare ? "In Compare" : "Compare"}</button>
            ${
              showAffiliateActions
                ? `<a href="${item.officialUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">Official Site</a>
                   <a href="${item.affiliateUrl}" target="_blank" rel="noopener noreferrer nofollow sponsored" class="btn btn-ghost btn-sm">${item.programType}</a>`
                : ""
            }
          </div>
        </article>`;
      })
      .join("");

    container.querySelectorAll("[data-wishlist-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        toggleWishlist(btn.getAttribute("data-wishlist-btn"), showToast);
      });
    });

    container.querySelectorAll("[data-compare-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        toggleCompare(btn.getAttribute("data-compare-btn"), showToast);
      });
    });
  }

  function initMobileDrawer() {
    const drawer = document.getElementById("mobile-drawer");
    const openBtn = document.getElementById("drawer-open-btn");
    const closeBtn = document.getElementById("drawer-close-btn");
    if (!drawer || !openBtn || !closeBtn) return;

    openBtn.addEventListener("click", () => {
      drawer.showModal();
      openBtn.setAttribute("aria-expanded", "true");
    });

    const close = () => {
      drawer.close();
      openBtn.setAttribute("aria-expanded", "false");
    };

    closeBtn.addEventListener("click", close);
    drawer.addEventListener("click", (event) => {
      if (event.target === drawer) close();
    });
    drawer.addEventListener("close", () => {
      openBtn.setAttribute("aria-expanded", "false");
    });
  }

  function initNewsletterForms() {
    document.querySelectorAll("[data-newsletter-form]").forEach((form) => {
      setupAccessibleValidation(form);
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (!form.checkValidity()) {
          const firstInvalid = form.querySelector(":invalid");
          if (firstInvalid) firstInvalid.focus();
          return;
        }
        const emailInput = form.querySelector('input[type="email"]');
        const email = emailInput ? emailInput.value.trim() : "";
        try {
          localStorage.setItem("affiliatestack_newsletter_email", email);
        } catch {
          // ignore storage error
        }
        redirectToDefaultEmail("Newsletter Subscription Request", [
          "Hello AffiliateStack Team,",
          "",
          "Please subscribe my email to weekly verified software & affiliate program updates:",
          `Subscriber Email: ${email}`
        ]);
        form.reset();
        showToast(`Opening your email app for ${email}...`);
      });
    });
  }

  function initHomePage() {
    const featuredEl = document.getElementById("home-featured-grid");
    const trendingEl = document.getElementById("home-trending-grid");
    const ratedEl = document.getElementById("home-rated-grid");
    const recentEl = document.getElementById("home-recent-grid");
    const reviewsEl = document.getElementById("home-reviews-grid");
    const recentlyViewedEl = document.getElementById("home-recently-viewed");

    if (featuredEl) {
      renderSoftwareCards(
        featuredEl,
        SOFTWARE_CATALOG.filter((s) => s.featured).slice(0, 6)
      );
    }
    if (trendingEl) {
      renderSoftwareCards(
        trendingEl,
        SOFTWARE_CATALOG.filter((s) => s.trending).slice(0, 4)
      );
    }
    if (ratedEl) {
      renderSoftwareCards(
        ratedEl,
        [...SOFTWARE_CATALOG].sort((a, b) => b.rating - a.rating || b.popularityScore - a.popularityScore).slice(0, 4)
      );
    }
    if (recentEl) {
      renderSoftwareCards(
        recentEl,
        [...SOFTWARE_CATALOG].sort((a, b) => b.addedOrder - a.addedOrder).slice(0, 4)
      );
    }
    if (reviewsEl) {
      reviewsEl.innerHTML = DEMO_REVIEWS.slice(0, 3).map(renderReviewCard).join("");
    }
    if (recentlyViewedEl) {
      const viewed = getRecentlyViewedItems();
      const wrap = document.getElementById("recently-viewed-section");
      if (viewed.length && wrap) {
        wrap.hidden = false;
        renderSoftwareCards(recentlyViewedEl, viewed.slice(0, 4));
      }
    }
  }

  function initCategoriesPage() {
    const navEl = document.getElementById("categories-jump-nav");
    const sectionsEl = document.getElementById("categories-sections");
    if (!navEl || !sectionsEl) return;

    navEl.innerHTML = CATEGORIES.map(
      (cat, idx) =>
        `<a href="#cat-${cat.slug}" class="chip">${idx + 1}. ${cat.name}</a>`
    ).join("");

    sectionsEl.innerHTML = CATEGORIES.map((cat, idx) => {
      const matches = SOFTWARE_CATALOG.filter(
        (s) => s.category === cat.name || (s.secondaryCategories && s.secondaryCategories.includes(cat.name))
      );
      return `
        <section id="cat-${cat.slug}" class="section" style="padding-block:2.5rem;border-bottom:1px solid var(--border-color);">
          <div class="section-head">
            <div>
              <span class="section-eyebrow">Category ${String(idx + 1).padStart(2, "0")}</span>
              <h2 class="section-title">${cat.name}</h2>
              <p class="section-subtitle">${cat.summary}</p>
            </div>
            <a href="explore.html?category=${encodeURIComponent(cat.name)}" class="btn btn-outline btn-sm">Filter in Explore (${matches.length})</a>
          </div>
          <div class="card-grid" data-category-grid="${cat.slug}"></div>
        </section>`;
    }).join("");

    CATEGORIES.forEach((cat) => {
      const grid = sectionsEl.querySelector(`[data-category-grid="${cat.slug}"]`);
      const matches = SOFTWARE_CATALOG.filter(
        (s) => s.category === cat.name || (s.secondaryCategories && s.secondaryCategories.includes(cat.name))
      );
      renderSoftwareCards(grid, matches, { showAffiliateActions: true });
    });

    if (window.location.hash) {
      const target = document.getElementById(window.location.hash.slice(1));
      if (target) {
        setTimeout(() => target.scrollIntoView({ behavior: "smooth" }), 50);
      }
    }
  }

  function initDetailPage() {
    const root = document.getElementById("software-detail-root");
    if (!root) return;

    const params = new URLSearchParams(window.location.search);
    const id = params.get("id") || "semrush";
    const software = SOFTWARE_CATALOG.find((s) => s.id === id) || SOFTWARE_CATALOG[0];

    recordRecentlyViewed(software.id);
    document.title = `${software.name} Affiliate Program & Review | AffiliateStack`;

    const breadcrumbName = document.getElementById("detail-breadcrumb-name");
    if (breadcrumbName) breadcrumbName.textContent = software.name;

    const badgeClass = getProgramBadgeClass(software.programType);
    const saved = isWishlisted(software.id);
    const inCompare = getCompareIds().includes(software.id);
    const relatedReviews = getAllReviews().filter((r) => r.softwareId === software.id);
    const similarItems = SOFTWARE_CATALOG.filter(
      (s) => s.id !== software.id && (s.category === software.category || s.secondaryCategories?.includes(software.category))
    ).slice(0, 3);

    root.innerHTML = `
      <div class="detail-hero">
        <div style="display:grid;gap:1.5rem;">
          <div class="form-card" style="display:grid;gap:1.1rem;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:1rem;">
              <div style="display:flex;align-items:center;gap:1rem;">
                <img src="../${software.logo}" alt="${software.name} logo" width="64" height="64" class="software-logo" style="width:64px;height:64px;">
                <div>
                  <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.5rem;margin-bottom:0.35rem;">
                    <span class="badge ${badgeClass}">${software.programType}</span>
                    <span class="badge badge-neutral">${software.programStatus}</span>
                  </div>
                  <h1 style="margin:0;font-family:var(--font-display);font-size:clamp(1.65rem,3vw,2.35rem);">${software.name}</h1>
                  <div class="card-category-label">${software.category} · Network: ${software.programNetwork} · <span class="stars">★ ${software.rating.toFixed(1)}</span> (${software.ratingSource})</div>
                </div>
              </div>
              <button type="button" class="btn btn-outline btn-sm ${saved ? "is-saved" : ""}" data-wishlist-btn="${software.id}" aria-pressed="${saved ? "true" : "false"}">
                ${saved ? "Saved in Shortlist" : "Save to Shortlist"}
              </button>
            </div>
            <p style="margin:0;font-size:1.02rem;color:var(--text-secondary);">${software.detailedDesc}</p>
          </div>

          <div class="disclosure-banner">
            <strong>Affiliate Disclosure:</strong>
            <span>Outbound program and product links on AffiliateStack point directly to verified vendor domains. If you apply to or purchase through partner links, AffiliateStack may earn a referral fee at no added cost to you. Always confirm current rates and eligibility inside the vendor's official portal.</span>
          </div>

          <div class="form-card">
            <h2 style="margin:0 0 0.9rem;font-size:1.25rem;">Key Features &amp; Capabilities</h2>
            <div class="chip-list">
              ${software.features.map((f) => `<span class="chip">${f}</span>`).join("")}
            </div>
            <h3 style="margin:1.5rem 0 0.75rem;font-size:1.05rem;">Supported Platforms</h3>
            <div class="chip-list">
              ${software.platforms.map((p) => `<span class="chip">${p}</span>`).join("")}
            </div>
          </div>

          <div class="pros-cons-grid">
            <div class="form-card pros-box">
              <h4>Strengths &amp; Pros</h4>
              <ul>${software.pros.map((p) => `<li>${p}</li>`).join("")}</ul>
            </div>
            <div class="form-card cons-box">
              <h4>Trade-offs &amp; Cons</h4>
              <ul>${software.cons.map((c) => `<li>${c}</li>`).join("")}</ul>
            </div>
          </div>

          <div class="form-card">
            <h2 style="margin:0 0 0.9rem;font-size:1.25rem;">Interface &amp; Workflow Previews</h2>
            <p class="card-category-label" style="margin-bottom:0.9rem;">Architectural UI previews representing workspace layout and evaluation flow.</p>
            <div class="detail-screenshots">
              ${software.screenshots.map((src, idx) => `<img src="../${src}" alt="${software.name} architectural preview ${idx + 1}" loading="lazy">`).join("")}
            </div>
          </div>

          <div class="form-card">
            <div class="section-head" style="margin-bottom:1rem;">
              <div>
                <h2 style="margin:0;font-size:1.25rem;">Reviews for ${software.name}</h2>
                <p class="card-category-label" style="margin:0.25rem 0 0;">Demo sample reviews are clearly marked and stored locally for frontend testing.</p>
              </div>
              <a href="../reviews.html" class="btn btn-outline btn-sm">Write a Review</a>
            </div>
            <div style="display:grid;gap:1rem;">
              ${
                relatedReviews.length
                  ? relatedReviews.map(renderReviewCard).join("")
                  : `<p class="section-subtitle">No demo or local reviews posted yet for ${software.name}. Visit the Reviews page to submit a local test entry.</p>`
              }
            </div>
          </div>
        </div>

        <aside class="detail-sidebar" aria-label="Program and pricing details">
          <h2 style="margin:0;font-size:1.15rem;">Official Program Summary</h2>
          <div class="card-facts" style="grid-template-columns:1fr;">
            <div class="card-fact">
              <span>Program Type</span>
              <strong>${software.programType} (${software.programNetwork})</strong>
            </div>
            <div class="card-fact">
              <span>Pricing Model</span>
              <strong>${software.pricingModel}</strong>
              <div class="card-category-label" style="margin-top:0.25rem;">${software.pricingSummary}</div>
            </div>
            <div class="card-fact">
              <span>Free Trial / Free Tier</span>
              <strong>${software.freeTrial ? "Verified Availability" : "Money-Back / Paid"}</strong>
              <div class="card-category-label" style="margin-top:0.25rem;">${software.freeTrialDetails}</div>
            </div>
            <div class="card-fact">
              <span>Commission &amp; Approval Terms</span>
              <div class="card-category-label" style="margin-top:0.2rem;">${software.commissionInfo}</div>
            </div>
          </div>

          <a href="${software.affiliateUrl}" target="_blank" rel="noopener noreferrer nofollow sponsored" class="btn btn-primary btn-lg">
            Join ${software.programType}
          </a>
          <a href="${software.officialUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-dark">
            Visit Official Website
          </a>
          <button type="button" class="btn btn-outline ${inCompare ? "is-active" : ""}" data-compare-btn="${software.id}" aria-pressed="${inCompare ? "true" : "false"}">
            ${inCompare ? "In Compare" : "Add to Compare"}
          </button>
          <a href="../compare.html?ids=${encodeURIComponent(software.id)},${encodeURIComponent(similarItems[0]?.id || "hubspot")}" class="btn btn-ghost">
            Compare Side-by-Side
          </a>
        </aside>
      </div>

      ${
        similarItems.length
          ? `<section class="section" style="padding-bottom:0;">
              <div class="section-head">
                <div>
                  <span class="section-eyebrow">Related Programs</span>
                  <h2 class="section-title">Similar Verified Software</h2>
                </div>
              </div>
              <div class="card-grid" id="detail-similar-grid"></div>
            </section>`
          : ""
      }
    `;

    root.querySelectorAll("[data-wishlist-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const added = toggleWishlist(software.id, showToast);
        btn.textContent = added ? "Saved in Shortlist" : "Save to Shortlist";
      });
    });

    root.querySelectorAll("[data-compare-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        toggleCompare(software.id, showToast);
      });
    });

    const similarGrid = document.getElementById("detail-similar-grid");
    if (similarGrid && similarItems.length) {
      renderSoftwareCards(similarGrid, similarItems);
    }
  }

  function initBlogPage() {
    const grid = document.getElementById("blog-grid");
    const reader = document.getElementById("blog-reader");
    if (!grid || !reader) return;

    const renderPost = (post) => {
      const related = post.relatedIds.map((id) => SOFTWARE_CATALOG.find((s) => s.id === id)).filter(Boolean);
      reader.hidden = false;
      reader.innerHTML = `
        <article class="form-card" style="display:grid;gap:1rem;">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.75rem;">
            <span class="badge badge-affiliate">${post.category}</span>
            <span class="card-category-label">${post.published} · ${post.readTime}</span>
          </div>
          <h2 style="margin:0;font-family:var(--font-display);font-size:clamp(1.4rem,2.4vw,1.9rem);">${post.title}</h2>
          <img src="${post.image}" alt="${post.title}" class="blog-cover ${post.imageFit === "contain" ? "is-contain" : ""}" style="max-height:280px;">
          ${post.sections.map((p) => `<p style="margin:0;color:var(--text-secondary);">${p}</p>`).join("")}
          ${
            post.buyNowUrl || post.readMoreUrl
              ? `<div class="disclosure-banner">
                  <strong>Affiliate Link Disclosure:</strong>
                  <span>${post.disclosureText || "Clicking Buy Now redirects to the official 2Checkout storefront for this product. We may earn a commission at no extra cost to you."}</span>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:0.75rem;align-items:center;">
                  ${
                    post.readMoreUrl
                      ? `<a href="${post.readMoreUrl}" target="_blank" rel="noopener noreferrer nofollow sponsored" class="btn btn-outline btn-lg">${post.readMoreLabel || "Read More"}</a>`
                      : ""
                  }
                  ${
                    post.buyNowUrl
                      ? `<a href="${post.buyNowUrl}" target="_blank" rel="noopener noreferrer nofollow sponsored" class="btn btn-primary btn-lg">${post.buyNowLabel || "Buy Now"}</a>`
                      : ""
                  }
                </div>`
              : ""
          }
          ${
            related.length
              ? `<div style="padding-top:0.75rem;border-top:1px solid var(--border-color);">
                  <strong style="display:block;margin-bottom:0.6rem;">Verified Programs Referenced in This Guide:</strong>
                  <div class="chip-list">
                    ${related
                      .map(
                        (sw) => `<a href="software/software-detail.html?id=${encodeURIComponent(sw.id)}" class="chip">${sw.name} (${sw.programType})</a>`
                      )
                      .join("")}
                  </div>
                </div>`
              : ""
          }
        </article>`;
      reader.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    grid.innerHTML = BLOG_POSTS.map(
      (post) => `
      <article class="blog-card">
        <img src="${post.image}" alt="${post.title}" class="blog-cover ${post.imageFit === "contain" ? "is-contain" : ""}" loading="lazy">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
          <span class="badge badge-affiliate">${post.category}</span>
          <span class="card-category-label">${post.readTime}</span>
        </div>
        <h3 style="margin:0;font-size:1.1rem;">${post.title}</h3>
        <p style="margin:0;color:var(--text-secondary);font-size:0.92rem;">${post.excerpt}</p>
        <div style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-top:auto;">
          <button type="button" class="btn btn-outline btn-sm" data-read-post="${post.id}">Read Editorial Guide</button>
          ${
            post.readMoreUrl
              ? `<a href="${post.readMoreUrl}" target="_blank" rel="noopener noreferrer nofollow sponsored" class="btn btn-outline btn-sm">${post.readMoreLabel || "Read More"}</a>`
              : ""
          }
          ${
            post.buyNowUrl
              ? `<a href="${post.buyNowUrl}" target="_blank" rel="noopener noreferrer nofollow sponsored" class="btn btn-primary btn-sm">${post.buyNowLabel || "Buy Now"}</a>`
              : ""
          }
        </div>
      </article>`
    ).join("");

    grid.querySelectorAll("[data-read-post]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const post = BLOG_POSTS.find((p) => p.id === btn.getAttribute("data-read-post"));
        if (post) renderPost(post);
      });
    });

    const params = new URLSearchParams(window.location.search);
    const slug = params.get("post");
    if (slug) {
      const match = BLOG_POSTS.find((p) => p.slug === slug || p.id === slug);
      if (match) renderPost(match);
    }
  }

  function initAboutPage() {
    const excludedBody = document.getElementById("excluded-programs-body");
    if (!excludedBody) return;
    excludedBody.innerHTML = EXCLUDED_PROGRAMS.map(
      (item) => `
      <tr>
        <th scope="row">${item.name}</th>
        <td data-label="Current Status"><span class="badge badge-neutral">${item.status}</span></td>
        <td data-label="Verification Finding">${item.note}</td>
      </tr>`
    ).join("");
  }

  function initSubmitSoftwarePage() {
    const form = document.getElementById("submit-software-form");
    const statusBox = document.getElementById("submit-confirmation");
    const listWrap = document.getElementById("local-submissions-list");
    if (!form) return;

    const SUBMISSIONS_KEY = "affiliatestack_submissions";
    setupAccessibleValidation(form);

    const renderSubmissions = () => {
      if (!listWrap) return;
      let saved = [];
      try {
        const raw = localStorage.getItem(SUBMISSIONS_KEY);
        saved = raw ? JSON.parse(raw) : [];
      } catch {
        saved = [];
      }
      if (!Array.isArray(saved) || !saved.length) {
        listWrap.innerHTML = `<p class="card-category-label">No pending submissions stored in this browser yet.</p>`;
        return;
      }
      listWrap.innerHTML = saved
        .map(
          (sub) => `
          <div class="compare-slot-card">
            <div style="display:flex;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
              <strong>${sub.name}</strong>
              <span class="badge badge-partner">Pending Manual Verification</span>
            </div>
            <div class="card-category-label">${sub.category} · ${sub.programType} · ${sub.pricingModel}</div>
            <div class="card-category-label">Website: ${sub.officialUrl} | Program: ${sub.affiliateUrl}</div>
          </div>`
        )
        .join("");
    };

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!form.checkValidity()) {
        const firstInvalid = form.querySelector(":invalid");
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      const data = new FormData(form);
      const entry = {
        id: `sub-${Date.now()}`,
        name: String(data.get("softwareName")).trim(),
        officialUrl: String(data.get("officialUrl")).trim(),
        affiliateUrl: String(data.get("affiliateUrl")).trim(),
        programType: String(data.get("programType")),
        category: String(data.get("category")),
        description: String(data.get("description")).trim(),
        logoUrl: String(data.get("logoUrl")).trim(),
        pricingModel: String(data.get("pricingModel")),
        contactEmail: String(data.get("contactEmail")).trim(),
        submittedAt: new Date().toISOString()
      };

      try {
        const raw = localStorage.getItem(SUBMISSIONS_KEY);
        const existing = raw ? JSON.parse(raw) : [];
        const updated = [entry, ...(Array.isArray(existing) ? existing : [])];
        localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(updated));
      } catch {
        // Storage unavailable
      }

      const mailtoUrl = redirectToDefaultEmail(`Software Program Submission: ${entry.name}`, [
        "Hello AffiliateStack Team,",
        "",
        "Please review the following software submission:",
        `Software Name: ${entry.name}`,
        `Category: ${entry.category}`,
        `Official Website: ${entry.officialUrl}`,
        `Affiliate / Partner Program URL: ${entry.affiliateUrl}`,
        `Program Type: ${entry.programType}`,
        `Pricing Model: ${entry.pricingModel}`,
        `Logo URL: ${entry.logoUrl || "Not provided"}`,
        `Partner Contact Email: ${entry.contactEmail}`,
        "",
        "Description:",
        entry.description
      ]);

      if (statusBox) {
        const safeName = AS.reviews.escapeHTML(entry.name);
        statusBox.hidden = false;
        statusBox.innerHTML = `
          <div>
            <strong>Opening Your Default Email App for ${safeName}</strong>
            <p style="margin:0.4rem 0 0.65rem;">Your software details have been prefilled into your system email client addressed to ${SUPPORT_EMAIL} and saved locally in this browser.</p>
            <a href="${mailtoUrl}" class="btn btn-primary btn-sm">Open Email App Again</a>
          </div>`;
      }

      form.reset();
      renderSubmissions();
      showToast(`Opening your email app with ${entry.name} details prefilled.`);
    });

    renderSubmissions();
  }

  function initContactPage() {
    const form = document.getElementById("contact-form");
    const statusBox = document.getElementById("contact-confirmation");
    if (!form) return;

    const CONTACT_KEY = "affiliatestack_contact_messages";
    setupAccessibleValidation(form);

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!form.checkValidity()) {
        const firstInvalid = form.querySelector(":invalid");
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      const data = new FormData(form);
      const entry = {
        id: `msg-${Date.now()}`,
        name: String(data.get("name")).trim(),
        email: String(data.get("email")).trim(),
        subject: String(data.get("subject")).trim(),
        message: String(data.get("message")).trim(),
        sentAt: new Date().toISOString()
      };

      try {
        const raw = localStorage.getItem(CONTACT_KEY);
        const existing = raw ? JSON.parse(raw) : [];
        const updated = [entry, ...(Array.isArray(existing) ? existing : [])];
        localStorage.setItem(CONTACT_KEY, JSON.stringify(updated));
      } catch {
        // Storage unavailable
      }

      const mailtoUrl = redirectToDefaultEmail(`Contact Inquiry: ${entry.subject}`, [
        "Hello AffiliateStack Team,",
        "",
        `Name: ${entry.name}`,
        `Email: ${entry.email}`,
        `Subject: ${entry.subject}`,
        "",
        "Message:",
        entry.message
      ]);

      if (statusBox) {
        const safeName = AS.reviews.escapeHTML(entry.name);
        statusBox.hidden = false;
        statusBox.innerHTML = `
          <div>
            <strong>Opening Your Default Email App</strong>
            <p style="margin:0.4rem 0 0.65rem;">Thank you, ${safeName}. Your message details have been prefilled in your system email client addressed to ${SUPPORT_EMAIL} and saved locally in this browser.</p>
            <a href="${mailtoUrl}" class="btn btn-primary btn-sm">Open Email App Again</a>
          </div>`;
      }

      form.reset();
      showToast("Opening your email app with message details prefilled.");
    });
  }

  /* --------------------------------------------------------------------------
     Cookie Storage & Consent Popup Banner + Preferences Dialog
     -------------------------------------------------------------------------- */
  function initCookieConsent() {
    const COOKIE_NAME = "affiliatestack_cookie_consent";
    const MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 180 days
    const prefix = getRootPrefix();

    const readCookieValue = (name) => {
      try {
        const pair = document.cookie
          .split("; ")
          .find((row) => row.startsWith(`${name}=`));
        return pair ? decodeURIComponent(pair.split("=").slice(1).join("=")) : null;
      } catch {
        return null;
      }
    };

    const writeCookie = (name, value, maxAgeSeconds = MAX_AGE_SECONDS) => {
      try {
        document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax`;
      } catch {
        // Fallback handled via localStorage for restricted contexts
      }
    };

    const deleteCookie = (name) => {
      try {
        document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
      } catch {
        // Ignore
      }
    };

    const getStoredConsent = () => {
      try {
        const fromCookie = readCookieValue(COOKIE_NAME);
        if (fromCookie) return JSON.parse(fromCookie);
        const fromStorage = localStorage.getItem(COOKIE_NAME);
        if (fromStorage) return JSON.parse(fromStorage);
      } catch {
        return null;
      }
      return null;
    };

    const saveConsent = (prefs) => {
      const payload = {
        essential: true,
        preferences: Boolean(prefs.preferences),
        analytics: Boolean(prefs.analytics),
        updatedAt: new Date().toISOString()
      };
      const serialized = JSON.stringify(payload);
      writeCookie(COOKIE_NAME, serialized);
      if (payload.preferences) {
        writeCookie("affiliatestack_pref_cookies", "enabled");
      } else {
        deleteCookie("affiliatestack_pref_cookies");
      }
      if (payload.analytics) {
        writeCookie("affiliatestack_analytics_cookies", "enabled");
      } else {
        deleteCookie("affiliatestack_analytics_cookies");
      }
      try {
        localStorage.setItem(COOKIE_NAME, serialized);
      } catch {
        // Storage unavailable
      }
      return payload;
    };

    AS.cookies = { getStoredConsent, saveConsent };

    const dialog = document.createElement("dialog");
    dialog.id = "cookie-dialog";
    dialog.className = "wishlist-dialog";
    dialog.setAttribute("aria-labelledby", "cookie-dialog-title");
    dialog.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.85rem;">
        <h2 id="cookie-dialog-title" style="margin:0;font-size:1.2rem;">Cookie Preferences</h2>
        <button type="button" class="icon-btn" data-cookie-dialog-close aria-label="Close cookie preferences">&times;</button>
      </div>
      <p style="margin:0 0 1rem;font-size:0.9rem;color:var(--text-secondary);">
        Manage how AffiliateStack uses browser cookies and local storage. Read full details in our
        <a href="${prefix}privacy-policy.html" style="color:var(--accent);font-weight:600;text-decoration:underline;">Privacy Policy</a>.
      </p>
      <div style="display:grid;gap:0.75rem;margin-bottom:1.25rem;">
        <div class="cookie-option-card">
          <div>
            <strong>Essential Cookies &amp; Storage</strong>
            <span>Required for theme override, shortlist, comparison tray, and saving your cookie consent choice.</span>
          </div>
          <input type="checkbox" checked disabled aria-label="Essential cookies always active">
        </div>
        <label class="cookie-option-card" for="cookie-pref-toggle" style="cursor:pointer;">
          <div>
            <strong>Preference Cookies</strong>
            <span>Remembers recently viewed software tools and directory layout preferences across visits.</span>
          </div>
          <input type="checkbox" id="cookie-pref-toggle">
        </label>
        <label class="cookie-option-card" for="cookie-analytics-toggle" style="cursor:pointer;">
          <div>
            <strong>Analytics &amp; Measurement Cookies</strong>
            <span>Helps evaluate category popularity and page performance without selling personal data.</span>
          </div>
          <input type="checkbox" id="cookie-analytics-toggle">
        </label>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:0.5rem;justify-content:flex-end;">
        <button type="button" class="btn btn-outline btn-sm" data-cookie-reject>Reject Optional</button>
        <button type="button" class="btn btn-dark btn-sm" data-cookie-save>Save Preferences</button>
        <button type="button" class="btn btn-primary btn-sm" data-cookie-accept>Accept All</button>
      </div>
    `;
    document.body.append(dialog);

    const banner = document.createElement("aside");
    banner.id = "cookie-banner";
    banner.className = "cookie-banner";
    banner.setAttribute("aria-label", "Cookie consent notice");
    banner.innerHTML = `
      <div class="cookie-banner-head">
        <h2>We Use Cookies</h2>
        <span class="badge badge-affiliate">Privacy Control</span>
      </div>
      <p>
        AffiliateStack uses essential cookies to keep your shortlist, theme, and comparison tray working, plus optional preference and measurement cookies. View our
        <a href="${prefix}privacy-policy.html">Privacy Policy</a>.
      </p>
      <div class="cookie-banner-actions">
        <button type="button" class="btn btn-primary btn-sm" data-cookie-accept>Accept All</button>
        <button type="button" class="btn btn-outline btn-sm" data-cookie-reject>Reject Optional</button>
        <button type="button" class="btn btn-ghost btn-sm" data-cookie-open-settings>Cookie Settings</button>
      </div>
    `;

    const existing = getStoredConsent();
    banner.hidden = Boolean(existing);
    document.body.append(banner);

    const prefCheckbox = dialog.querySelector("#cookie-pref-toggle");
    const analyticsCheckbox = dialog.querySelector("#cookie-analytics-toggle");

    const openSettingsDialog = () => {
      const current = getStoredConsent() || { preferences: true, analytics: false };
      prefCheckbox.checked = Boolean(current.preferences);
      analyticsCheckbox.checked = Boolean(current.analytics);
      dialog.showModal();
    };

    const handleDecision = (prefs, toastMsg) => {
      saveConsent(prefs);
      banner.hidden = true;
      if (dialog.open) dialog.close();
      showToast(toastMsg);
    };

    document.querySelectorAll("[data-cookie-accept]").forEach((btn) => {
      btn.addEventListener("click", () => {
        handleDecision({ preferences: true, analytics: true }, "Accepted all cookies.");
      });
    });

    document.querySelectorAll("[data-cookie-reject]").forEach((btn) => {
      btn.addEventListener("click", () => {
        handleDecision({ preferences: false, analytics: false }, "Saved essential-only cookie preference.");
      });
    });

    dialog.querySelector("[data-cookie-save]").addEventListener("click", () => {
      handleDecision(
        { preferences: prefCheckbox.checked, analytics: analyticsCheckbox.checked },
        "Saved your custom cookie preferences."
      );
    });

    dialog.querySelector("[data-cookie-dialog-close]").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });

    banner.querySelector("[data-cookie-open-settings]").addEventListener("click", openSettingsDialog);

    const footerButtons = document.querySelectorAll("[data-open-cookie-settings]");
    if (footerButtons.length) {
      footerButtons.forEach((btn) => btn.addEventListener("click", openSettingsDialog));
    } else {
      const footerBottom = document.querySelector(".footer-bottom");
      if (footerBottom) {
        const footerBtn = document.createElement("button");
        footerBtn.type = "button";
        footerBtn.className = "footer-cookie-btn";
        footerBtn.setAttribute("data-open-cookie-settings", "");
        footerBtn.textContent = "Cookie Settings";
        footerBtn.addEventListener("click", openSettingsDialog);
        footerBottom.append(footerBtn);
      }
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initMobileDrawer();
    initGlobalSearch();
    initWishlistModal(showToast);
    initNewsletterForms();

    const trayClearBtn = document.querySelector("[data-tray-clear]");
    if (trayClearBtn) {
      trayClearBtn.addEventListener("click", () => {
        clearCompare();
        showToast("Cleared comparison selection.");
      });
    }

    initHomePage();
    initExploreFilters(renderSoftwareCards, showToast);
    initCategoriesPage();
    initDetailPage();
    initComparePage(showToast);
    initReviewsPage(showToast, setupAccessibleValidation);
    initBlogPage();
    initAboutPage();
    initSubmitSoftwarePage();
    initContactPage();
    initCookieConsent();

    syncWishlistUI();
    syncCompareUI();
  });
})();
