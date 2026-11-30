// Prevent browser from auto-scrolling to a previous position on reload
if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

// Theme management (light / dark mode)
const THEME_STORAGE_KEY = "theme";
let themeTransitionTimer = null;

function getStoredTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "dark" || saved === "light" ? saved : null;
  } catch {
    return null;
  }
}

function getSystemTheme() {
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function syncThemeToggleButtons(theme) {
  const isDark = theme === "dark";
  const label = isDark ? "Ativar modo claro" : "Ativar modo escuro";
  document.querySelectorAll(".theme-toggle").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(isDark));
    btn.setAttribute("aria-label", label);
    btn.setAttribute("title", label);
  });
}

function applyTheme(theme, { animate = false } = {}) {
  const root = document.documentElement;
  if (animate) {
    root.classList.add("theme-transitioning");
    window.clearTimeout(themeTransitionTimer);
    themeTransitionTimer = window.setTimeout(() => {
      root.classList.remove("theme-transitioning");
    }, 240);
  }
  root.setAttribute("data-theme", theme);
  syncThemeToggleButtons(theme);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  const next = current === "dark" ? "light" : "dark";
  applyTheme(next, { animate: true });
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

// Mobile navigation menu toggle
function toggleMenu() {
  const navMenu = document.querySelector(".nav-menu");
  const hamburger = document.querySelector(".hamburger");
  if (!navMenu) return;

  const isOpen = navMenu.classList.toggle("active");
  if (hamburger) {
    hamburger.classList.toggle("active", isOpen);
    hamburger.setAttribute("aria-expanded", String(isOpen));
  }
  document.body.style.overflow = isOpen ? "hidden" : "";
}

function closeMenu() {
  const navMenu = document.querySelector(".nav-menu");
  const hamburger = document.querySelector(".hamburger");
  if (navMenu) navMenu.classList.remove("active");
  if (hamburger) {
    hamburger.classList.remove("active");
    hamburger.setAttribute("aria-expanded", "false");
  }
  document.body.style.overflow = "";
}

document.addEventListener("DOMContentLoaded", () => {
  // Initialize theme state and bind toggle buttons
  const initialTheme = getStoredTheme() || document.documentElement.getAttribute("data-theme") || getSystemTheme();
  applyTheme(initialTheme);

  document.querySelectorAll(".theme-toggle").forEach((btn) => {
    btn.addEventListener("click", toggleTheme);
  });

  if (window.matchMedia) {
    const colorSchemeQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleSystemThemeChange = (event) => {
      if (!getStoredTheme()) {
        applyTheme(event.matches ? "dark" : "light", { animate: true });
      }
    };
    if (typeof colorSchemeQuery.addEventListener === "function") {
      colorSchemeQuery.addEventListener("change", handleSystemThemeChange);
    }
  }

  // Guarantee page starts at top when loaded without an explicit hash
  if (!window.location.hash) {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }

  // Close mobile menu when clicking a navigation link
  document.querySelectorAll(".nav-menu a").forEach((item) => {
    item.addEventListener("click", closeMenu);
  });

  // Close mobile menu on Escape
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMenu();
    }
  });

  // Portfolio case category filter
  const filterButtons = document.querySelectorAll(".filter-btn");
  const caseCards = document.querySelectorAll(".case-card");

  if (filterButtons.length > 0 && caseCards.length > 0) {
    filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const selected = btn.getAttribute("data-filter") || "all";

        filterButtons.forEach((b) => {
          b.classList.toggle("is-active", b === btn);
          b.setAttribute("aria-pressed", String(b === btn));
        });

        caseCards.forEach((card) => {
          const categories = (card.getAttribute("data-category") || "").split(" ");
          const visible = selected === "all" || categories.includes(selected);
          card.classList.toggle("is-hidden", !visible);

          if (visible && card.classList.contains("reveal-on-scroll")) {
            card.style.setProperty("--reveal-delay", "0ms");
            requestAnimationFrame(() => {
              card.classList.add("is-visible");
            });
          }
        });

        window.dispatchEvent(new CustomEvent("portfolio:layoutchange"));
      });
    });
  }

  // Enable smooth scrolling and initialize Intersection Observer after initial top paint
  requestAnimationFrame(() => {
    if (!window.location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
    document.documentElement.classList.add("smooth-scroll");

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion || !("IntersectionObserver" in window)) return;

    const revealSelectors = [
      ".section-header",
      ".case-card",
      ".about-photo-frame",
      ".about-prose",
      ".experience-row",
      ".community-card",
      ".contact-panel",
      ".case-hero-media",
      ".case-section",
      ".case-gallery-2col img",
      ".case-gallery-stack img",
      ".case-embed-wrap",
      ".next-project-bar",
    ];

    const revealElements = Array.from(
      document.querySelectorAll(revealSelectors.join(", "))
    );

    if (revealElements.length === 0) return;

    const staggerGroups = [
      ".cases-grid .case-card",
      ".experience-list .experience-row",
      ".community-grid .community-card",
      ".case-gallery-2col img",
    ];

    staggerGroups.forEach((selector) => {
      document.querySelectorAll(selector).forEach((el, index) => {
        const step = (index % 4) * 70;
        el.style.setProperty("--reveal-delay", `${step}ms`);
      });
    });

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;

          const el = entry.target;
          el.classList.add("is-visible");
          obs.unobserve(el);

          const cleanup = (ev) => {
            if (ev.propertyName !== "opacity") return;
            el.classList.remove("reveal-on-scroll", "is-visible");
            el.style.removeProperty("--reveal-delay");
            el.removeEventListener("transitionend", cleanup);
          };
          el.addEventListener("transitionend", cleanup);
        });
      },
      {
        threshold: 0.1,
        rootMargin: "0px 0px -48px 0px",
      }
    );

    revealElements.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92 && rect.bottom > 0) {
        return;
      }
      el.classList.add("reveal-on-scroll");
      observer.observe(el);
    });
  });

  // Floating Back to Top button (appears only after scrolling past the hero section)
  initBackToTop();

  // Scroll-driven reading progress bar at the top of the viewport
  initScrollProgress();

  // Scroll-driven kinetic animation on community/initiative logos
  initCommunityLogoScroll();

  // Site-wide editorial scroll parallax across hero, case media, portrait and subpages
  initScrollParallax();

  // Desktop / Mobile switcher for embedded live website previews in case studies
  initLivePreviewSwitchers();

  // Lazy loading for videos (deferred source hydration + pause when offscreen) and images
  initLazyMedia();
});

function initLivePreviewSwitchers() {
  document.querySelectorAll(".live-preview-wrap").forEach((wrap) => {
    const stage = wrap.querySelector(".live-preview-stage");
    const buttons = wrap.querySelectorAll(".viewport-btn");
    if (!stage || buttons.length === 0) return;

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.getAttribute("data-viewport") === "mobile" ? "mobile" : "desktop";
        stage.setAttribute("data-mode", mode);
        buttons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
      });
    });
  });
}

function initLazyMedia() {
  // Ensure every image uses native lazy loading and async decoding
  document.querySelectorAll("img").forEach((img) => {
    if (!img.hasAttribute("loading")) {
      img.setAttribute("loading", "lazy");
    }
    if (!img.hasAttribute("decoding")) {
      img.setAttribute("decoding", "async");
    }
  });

  const lazyVideos = Array.from(document.querySelectorAll("video[data-lazy-video]"));
  if (lazyVideos.length === 0) return;

  const hydrateVideo = (video) => {
    if (video.dataset.lazyLoaded === "true") return;
    let updated = false;

    if (video.dataset.src) {
      video.src = video.dataset.src;
      video.removeAttribute("data-src");
      updated = true;
    }

    video.querySelectorAll("source[data-src]").forEach((source) => {
      source.src = source.dataset.src;
      source.removeAttribute("data-src");
      updated = true;
    });

    if (updated) {
      video.dataset.lazyLoaded = "true";
      video.preload = "metadata";
      video.load();
    }
  };

  const tryPlay = (video) => {
    if (video.paused) {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {});
      }
    }
  };

  if (!("IntersectionObserver" in window)) {
    lazyVideos.forEach((video) => {
      hydrateVideo(video);
      tryPlay(video);
    });
    return;
  }

  // Hydrate video sources slightly before they enter the viewport
  const loadObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const video = entry.target;
        hydrateVideo(video);
        observer.unobserve(video);
      });
    },
    { rootMargin: "240px 0px" }
  );

  // Play only while visible in the viewport; pause when offscreen to save CPU/battery
  const playbackObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const video = entry.target;
        if (entry.isIntersecting) {
          hydrateVideo(video);
          tryPlay(video);
        } else if (!video.paused) {
          video.pause();
        }
      });
    },
    { threshold: 0.05 }
  );

  lazyVideos.forEach((video) => {
    loadObserver.observe(video);
    playbackObserver.observe(video);
  });
}

function initScrollParallax() {
  const reducedMotionQuery =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reducedMotionQuery && reducedMotionQuery.matches) return;

  const layers = [];

  const register = (selector, config) => {
    document.querySelectorAll(selector).forEach((el) => {
      const anchor = config.anchor ? el.closest(config.anchor) || el : el;
      const scale = config.scale || 1;
      el.setAttribute("data-parallax-active", "true");
      if (scale !== 1) {
        el.style.setProperty("--parallax-scale", String(scale));
      }
      layers.push({
        el,
        anchor,
        mode: config.mode || "viewport",
        range: config.range,
        mobileRange: config.mobileRange ?? Math.round(config.range * 0.55),
        desktopOnly: Boolean(config.desktopOnly),
        current: 0,
        target: 0,
      });
    });
  };

  // Homepage hero depth planes
  register(".hero-copy", { anchor: ".hero", mode: "hero", range: -20, desktopOnly: true });
  register(".hero-portrait-frame", { anchor: ".hero", mode: "hero", range: 16, desktopOnly: true });
  register(".hero-portrait-frame img", {
    anchor: ".hero-portrait-frame",
    mode: "hero",
    range: 24,
    mobileRange: 14,
    scale: 1.14,
  });

  // Cases grid cover media parallax + layered MUTA cover
  register(".case-media:not(.case-media-muta) > img, .case-media > video", {
    anchor: ".case-media",
    mode: "viewport",
    range: 16,
    mobileRange: 10,
    scale: 1.14,
  });
  register(".case-media-muta .muta-cover-logo", {
    anchor: ".case-media-muta",
    mode: "viewport",
    range: -10,
    mobileRange: -6,
  });
  register(".case-media-muta .muta-cover-art", {
    anchor: ".case-media-muta",
    mode: "viewport",
    range: 14,
    mobileRange: 8,
  });

  // About portrait window parallax
  register(".about-photo-frame img", {
    anchor: ".about-photo-frame",
    mode: "viewport",
    range: 20,
    mobileRange: 12,
    scale: 1.14,
  });

  // Editorial section index numbers
  register(".section-index", {
    anchor: ".section-header",
    mode: "viewport",
    range: -8,
    desktopOnly: true,
  });

  // Case study subpages hero media, MUTA showcase, and section labels
  register(".case-hero-media:not(.case-hero-muta) > img, .case-hero-media > video", {
    anchor: ".case-hero-media",
    mode: "viewport",
    range: 18,
    mobileRange: 8,
    scale: 1.1,
  });
  register(".case-hero-muta .muta-showcase-logo", {
    anchor: ".case-hero-muta",
    mode: "viewport",
    range: -12,
    mobileRange: -6,
  });
  register(".case-hero-muta .muta-showcase-art", {
    anchor: ".case-hero-muta",
    mode: "viewport",
    range: 18,
    mobileRange: 10,
  });
  register(".case-section-label", {
    anchor: ".case-section",
    mode: "viewport",
    range: -12,
    desktopOnly: true,
  });

  if (layers.length === 0) return;

  let rafId = null;

  const computeTargets = () => {
    const vh = window.innerHeight || 1;
    const isMobile = window.innerWidth <= 960;
    const scrollY = window.scrollY || document.documentElement.scrollTop || 0;

    for (let i = 0; i < layers.length; i += 1) {
      const layer = layers[i];
      const range = isMobile ? (layer.desktopOnly ? 0 : layer.mobileRange) : layer.range;
      if (range === 0) {
        layer.target = 0;
        continue;
      }

      const rect = layer.anchor.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        layer.target = 0;
        continue;
      }

      if (layer.mode === "hero") {
        const travel = Math.max(rect.height, vh * 0.72);
        const progress = Math.max(0, Math.min(1, scrollY / travel));
        layer.target = progress * range;
      } else {
        if (rect.bottom < -220 || rect.top > vh + 220) {
          continue;
        }
        const center = rect.top + rect.height * 0.5;
        const normalized = (vh * 0.5 - center) / (vh * 0.65);
        const clamped = Math.max(-1, Math.min(1, normalized));
        layer.target = clamped * range;
      }
    }
  };

  const renderFrame = () => {
    let keepRunning = false;

    for (let i = 0; i < layers.length; i += 1) {
      const layer = layers[i];
      const delta = layer.target - layer.current;

      if (Math.abs(delta) > 0.06) {
        layer.current += delta * 0.14;
        keepRunning = true;
      } else {
        layer.current = layer.target;
      }

      layer.el.style.setProperty("--parallax-y", `${layer.current.toFixed(2)}px`);
    }

    if (keepRunning) {
      rafId = requestAnimationFrame(renderFrame);
    } else {
      rafId = null;
    }
  };

  const schedule = () => {
    computeTargets();
    if (rafId === null) {
      rafId = requestAnimationFrame(renderFrame);
    }
  };

  // Snap immediately to initial positions on load so there is zero initial drift
  computeTargets();
  layers.forEach((layer) => {
    layer.current = layer.target;
    layer.el.style.setProperty("--parallax-y", `${layer.current.toFixed(2)}px`);
  });

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  window.addEventListener("portfolio:layoutchange", schedule);
}

function initCommunityLogoScroll() {
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReducedMotion) return;

  const cards = Array.from(document.querySelectorAll(".community-card"));
  if (cards.length === 0) return;

  const items = cards
    .map((card, index) => ({
      card,
      motionEl: card.querySelector(".community-logo-motion"),
      direction: index % 2 === 0 ? 1 : -1,
    }))
    .filter((item) => item.motionEl);

  if (items.length === 0) return;

  let ticking = false;

  const updateLogos = () => {
    ticking = false;
    const viewportHeight = window.innerHeight || 1;
    const viewportCenter = viewportHeight * 0.5;

    items.forEach(({ card, motionEl, direction }) => {
      const rect = card.getBoundingClientRect();
      if (rect.bottom < -120 || rect.top > viewportHeight + 120) return;

      const cardCenter = rect.top + rect.height * 0.5;
      const rawProgress = (viewportCenter - cardCenter) / (viewportHeight * 0.65);
      const progress = Math.max(-1, Math.min(1, rawProgress));

      const translateY = progress * -18;
      const rotateDeg = progress * 4 * direction;
      const scale = 1.04 - Math.abs(progress) * 0.09;

      motionEl.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0) rotate(${rotateDeg.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
    });
  };

  const scheduleUpdate = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(updateLogos);
  };

  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate, { passive: true });
  updateLogos();
}

function initScrollProgress() {
  let container = document.getElementById("scroll-progress");
  if (!container) {
    container = document.createElement("div");
    container.id = "scroll-progress";
    container.className = "scroll-progress";
    container.setAttribute("role", "progressbar");
    container.setAttribute("aria-label", "Progresso de leitura");
    container.setAttribute("aria-valuemin", "0");
    container.setAttribute("aria-valuemax", "100");
    container.setAttribute("aria-valuenow", "0");
    container.innerHTML = '<div class="scroll-progress-bar"></div>';
    document.body.prepend(container);
  }

  const bar = container.querySelector(".scroll-progress-bar");
  if (!bar) return;

  let ticking = false;

  const updateProgress = () => {
    ticking = false;
    const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
    const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = scrollableHeight > 0 ? Math.min(1, Math.max(0, scrollTop / scrollableHeight)) : 0;

    bar.style.transform = `scaleX(${ratio})`;
    container.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));
  };

  const scheduleUpdate = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(updateProgress);
  };

  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate, { passive: true });

  if ("ResizeObserver" in window) {
    const bodyResizeObserver = new ResizeObserver(scheduleUpdate);
    bodyResizeObserver.observe(document.body);
  }

  updateProgress();
}

function initBackToTop() {
  const hero = document.querySelector(".hero, .case-hero");
  if (!hero) return;

  let backToTopBtn = document.getElementById("back-to-top");
  if (!backToTopBtn) {
    backToTopBtn = document.createElement("button");
    backToTopBtn.type = "button";
    backToTopBtn.id = "back-to-top";
    backToTopBtn.className = "back-to-top";
    backToTopBtn.setAttribute("aria-label", "Voltar ao topo");
    backToTopBtn.setAttribute("title", "Voltar ao topo");
    backToTopBtn.setAttribute("aria-hidden", "true");
    backToTopBtn.setAttribute("tabindex", "-1");
    backToTopBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6" /></svg>';
    document.body.appendChild(backToTopBtn);
  }

  const header = document.querySelector(".site-header");
  let ticking = false;

  const updateVisibility = () => {
    ticking = false;
    const headerHeight = header ? header.offsetHeight : 0;
    const passedHero = hero.getBoundingClientRect().bottom <= headerHeight;

    backToTopBtn.classList.toggle("is-visible", passedHero);
    backToTopBtn.setAttribute("aria-hidden", String(!passedHero));
    backToTopBtn.setAttribute("tabindex", passedHero ? "0" : "-1");
  };

  const scheduleUpdate = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(updateVisibility);
  };

  if ("IntersectionObserver" in window) {
    const heroObserver = new IntersectionObserver(scheduleUpdate, {
      threshold: [0],
    });
    heroObserver.observe(hero);
  }

  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate, { passive: true });
  updateVisibility();

  backToTopBtn.addEventListener("click", () => {
    const prefersReducedMotion =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  });
}

// Ensure pageshow (bfcache / iframe reload) also starts cleanly at top when no hash is present
window.addEventListener("pageshow", () => {
  if (!window.location.hash) {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }
});
