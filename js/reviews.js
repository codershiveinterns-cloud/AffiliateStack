(function () {
  const AS = (window.AffiliateStack = window.AffiliateStack || {});
  const { DEMO_REVIEWS, SOFTWARE_CATALOG } = AS.data;

  const REVIEWS_KEY = "affiliatestack_user_reviews";

  function getAllReviews() {
    let userReviews = [];
    try {
      const raw = localStorage.getItem(REVIEWS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) userReviews = parsed;
    } catch {
      userReviews = [];
    }
    return [...userReviews, ...DEMO_REVIEWS];
  }

  function escapeHTML(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function renderReviewCard(review) {
    const sw = SOFTWARE_CATALOG.find((s) => s.id === review.softwareId);
    const swName = sw ? sw.name : review.softwareId;
    const stars = "★".repeat(review.rating) + "☆".repeat(5 - review.rating);

    return `
      <article class="review-card">
        <div class="card-head">
          <div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.5rem;margin-bottom:0.35rem;">
              <span class="stars" aria-label="${review.rating} out of 5 stars">${stars} (${review.rating}/5)</span>
              <span class="badge ${review.isDemo ? "badge-neutral" : "badge-affiliate"}">
                ${review.isDemo ? "Demo Sample Review" : "Local Browser Submission"}
              </span>
            </div>
            <h3 style="margin:0;font-size:1.06rem;">${escapeHTML(review.title)}</h3>
            <div class="card-category-label">${escapeHTML(swName)} · ${escapeHTML(review.author)} (${escapeHTML(review.role)}) · ${escapeHTML(review.date)}</div>
          </div>
        </div>
        <p style="margin:0;color:var(--text-secondary);">${escapeHTML(review.body)}</p>
        <div class="pros-cons-grid">
          <div class="pros-box">
            <h4>Pros</h4>
            <ul>${review.pros.map((p) => `<li>${escapeHTML(p)}</li>`).join("")}</ul>
          </div>
          <div class="cons-box">
            <h4>Cons</h4>
            <ul>${review.cons.map((c) => `<li>${escapeHTML(c)}</li>`).join("")}</ul>
          </div>
        </div>
      </article>`;
  }

  function initReviewsPage(notify, setupAccessibleValidation) {
    const listEl = document.getElementById("reviews-list");
    if (!listEl) return;

    const softwareFilter = document.getElementById("review-software-filter");
    const ratingFilter = document.getElementById("review-rating-filter");
    const sortFilter = document.getElementById("review-sort-filter");
    const form = document.getElementById("write-review-form");
    const selectTarget = document.getElementById("rev-software");

    SOFTWARE_CATALOG.forEach((item) => {
      if (softwareFilter) {
        const opt1 = document.createElement("option");
        opt1.value = item.id;
        opt1.textContent = item.name;
        softwareFilter.appendChild(opt1);
      }
      if (selectTarget) {
        const opt2 = document.createElement("option");
        opt2.value = item.id;
        opt2.textContent = item.name;
        selectTarget.appendChild(opt2);
      }
    });

    const renderList = () => {
      const swVal = softwareFilter?.value || "";
      const minRating = Number(ratingFilter?.value || 0);
      const sortBy = sortFilter?.value || "newest";

      let items = getAllReviews().filter((r) => {
        return (!swVal || r.softwareId === swVal) && (!minRating || r.rating >= minRating);
      });

      if (sortBy === "highest") {
        items = [...items].sort((a, b) => b.rating - a.rating);
      } else if (sortBy === "lowest") {
        items = [...items].sort((a, b) => a.rating - b.rating);
      } else {
        items = [...items].sort((a, b) => b.date.localeCompare(a.date));
      }

      if (!items.length) {
        listEl.innerHTML = `<div class="form-card"><p>No reviews match the selected filters.</p></div>`;
        return;
      }

      listEl.innerHTML = items.map(renderReviewCard).join("");
    };

    [softwareFilter, ratingFilter, sortFilter].forEach((el) => {
      if (el) el.addEventListener("change", renderList);
    });

    if (form) {
      if (setupAccessibleValidation) setupAccessibleValidation(form);
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (!form.checkValidity()) {
          const firstInvalid = form.querySelector(":invalid");
          if (firstInvalid) firstInvalid.focus();
          return;
        }

        const data = new FormData(form);
        const newReview = {
          id: `local-${Date.now()}`,
          softwareId: String(data.get("softwareId")),
          author: String(data.get("author")).trim(),
          role: String(data.get("role")).trim() || "Verified Workspace Reviewer",
          rating: Number(data.get("rating")),
          date: new Date().toISOString().slice(0, 10),
          title: String(data.get("title")).trim(),
          body: String(data.get("body")).trim(),
          pros: String(data.get("pros"))
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          cons: String(data.get("cons"))
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          isDemo: false
        };

        if (!newReview.pros.length) newReview.pros = ["Clear workflow"];
        if (!newReview.cons.length) newReview.cons = ["None noted"];

        try {
          const raw = localStorage.getItem(REVIEWS_KEY);
          const existing = raw ? JSON.parse(raw) : [];
          const updated = [newReview, ...(Array.isArray(existing) ? existing : [])];
          localStorage.setItem(REVIEWS_KEY, JSON.stringify(updated));
        } catch {
          // Storage unavailable
        }

        const sw = SOFTWARE_CATALOG.find((s) => s.id === newReview.softwareId);
        if (AS.email?.redirectToDefaultEmail) {
          AS.email.redirectToDefaultEmail(`Software Review Submission: ${sw ? sw.name : newReview.softwareId}`, [
            "Hello AffiliateStack Team,",
            "",
            `Software: ${sw ? sw.name : newReview.softwareId}`,
            `Reviewer: ${newReview.author}`,
            `Role / Team: ${newReview.role}`,
            `Rating: ${newReview.rating}/5`,
            `Headline: ${newReview.title}`,
            "",
            "Evaluation:",
            newReview.body,
            "",
            `Pros: ${newReview.pros.join(", ")}`,
            `Cons: ${newReview.cons.join(", ")}`
          ]);
        }

        form.reset();
        renderList();
        if (notify) notify("Review saved locally and prefilled in your email app.");
      });
    }

    renderList();
  }

  AS.reviews = { getAllReviews, escapeHTML, renderReviewCard, initReviewsPage };
})();
