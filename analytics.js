// Portfolio interaction tracking for Google Analytics 4 (G-01FX4KY50Q) & GTM (GTM-T3VS7KKV)
(function initPortfolioAnalytics() {
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
  }

  function track(eventName, params) {
    window.gtag("event", eventName, params || {});
  }

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const filterBtn = target.closest(".filter-btn");
    if (filterBtn) {
      track("case_filter", {
        filter_category: filterBtn.getAttribute("data-filter") || "all",
      });
      return;
    }

    const copyBtn = target.closest(".copy-email-btn");
    if (copyBtn) {
      track("email_copy", {
        location: "contact_panel",
      });
      return;
    }

    const themeBtn = target.closest(".theme-toggle");
    if (themeBtn) {
      const nextTheme = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      track("theme_toggle", { theme: nextTheme });
      return;
    }

    const link = target.closest("a[href]");
    if (!link) return;

    const href = link.getAttribute("href") || "";

    if (/\.pdf(\?.*)?$/i.test(href)) {
      const location = link.closest(".site-header")
        ? "header"
        : link.closest(".contact-bento")
          ? "contact_bento"
          : "page";
      track("cv_download", {
        file_name: href.split("/").pop() || "cv.pdf",
        link_location: location,
      });
      return;
    }

    if (link.classList.contains("case-card-link") || link.classList.contains("next-project-link")) {
      const titleEl = link.querySelector(".case-title") || link;
      track("case_open", {
        case_title: (titleEl.textContent || "").trim(),
        case_url: href,
      });
      return;
    }

    if (href.includes("wa.me/")) {
      track("contact_click", { channel: "whatsapp" });
    } else if (href.includes("linkedin.com")) {
      track("contact_click", { channel: "linkedin" });
    } else if (href.includes("behance.net")) {
      track("contact_click", { channel: "behance" });
    } else if (href.includes("instagram.com")) {
      track("contact_click", { channel: "instagram" });
    } else if (href.startsWith("mailto:")) {
      track("contact_click", { channel: "email" });
    }
  });
})();
