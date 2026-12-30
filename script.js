// Prevent browser from auto-scrolling to a previous position on reload
if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

// Theme management (light / dark mode)
const THEME_STORAGE_KEY = "theme";
let themeTransitionTimer = null;
let themeTransitionSequence = 0;

function getStoredTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "dark" || saved === "light" ? saved : null;
  } catch {
    return null;
  }
}

const DEFAULT_THEME = "light";

function syncThemeToggleButtons(theme) {
  const isDark = theme === "dark";
  const label = isDark ? "Ativar modo claro" : "Ativar modo escuro";
  document.querySelectorAll(".theme-toggle").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(isDark));
    btn.setAttribute("aria-label", label);
    btn.setAttribute("title", label);
  });
}

function prefersReducedMotion() {
  return Boolean(
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function applyTheme(theme, { animate = false } = {}) {
  const root = document.documentElement;
  const commitTheme = () => {
    root.setAttribute("data-theme", theme);
    syncThemeToggleButtons(theme);
  };

  if (!animate || prefersReducedMotion()) {
    commitTheme();
    return;
  }

  const runCssFallbackTransition = () => {
    root.classList.remove("theme-view-transitioning");
    root.classList.add("theme-transitioning");
    // Flush current computed styles before mutating data-theme so all color properties interpolate smoothly
    void root.offsetHeight;
    commitTheme();
    window.clearTimeout(themeTransitionTimer);
    themeTransitionTimer = window.setTimeout(() => {
      root.classList.remove("theme-transitioning");
    }, 460);
  };

  if (typeof document.startViewTransition === "function") {
    const sequence = ++themeTransitionSequence;
    window.clearTimeout(themeTransitionTimer);
    root.classList.remove("theme-transitioning");

    try {
      const transition = document.startViewTransition(() => {
        // Snap element-level CSS transitions off for the snapshot so the new theme renders cleanly at 100%
        root.classList.add("theme-view-transitioning");
        commitTheme();
      });

      const cleanup = () => {
        if (sequence === themeTransitionSequence) {
          root.classList.remove("theme-view-transitioning");
        }
      };

      if (transition && transition.finished && typeof transition.finished.finally === "function") {
        transition.finished.catch(() => {}).finally(cleanup);
      } else {
        window.setTimeout(cleanup, 460);
      }
      return;
    } catch {
      root.classList.remove("theme-view-transitioning");
    }
  }

  runCssFallbackTransition();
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

// Mobile navigation drawer toggle & backdrop scrim
let mobileMenuBackdrop = null;

function ensureMobileMenuBackdrop() {
  if (mobileMenuBackdrop && document.body.contains(mobileMenuBackdrop)) {
    return mobileMenuBackdrop;
  }
  mobileMenuBackdrop = document.createElement("div");
  mobileMenuBackdrop.className = "mobile-menu-backdrop";
  mobileMenuBackdrop.setAttribute("aria-hidden", "true");
  mobileMenuBackdrop.addEventListener("click", closeMenu);
  const header = document.querySelector(".site-header");
  if (header) {
    header.appendChild(mobileMenuBackdrop);
  } else {
    document.body.appendChild(mobileMenuBackdrop);
  }
  return mobileMenuBackdrop;
}

function toggleMenu() {
  const navMenu = document.querySelector(".nav-menu");
  const hamburger = document.querySelector(".hamburger");
  const header = document.querySelector(".site-header");
  if (!navMenu) return;

  const backdrop = ensureMobileMenuBackdrop();
  const isOpen = navMenu.classList.toggle("active");
  backdrop.classList.toggle("active", isOpen);
  if (header) header.classList.toggle("is-menu-open", isOpen);

  if (hamburger) {
    hamburger.classList.toggle("active", isOpen);
    hamburger.setAttribute("aria-expanded", String(isOpen));
    hamburger.setAttribute("aria-label", isOpen ? "Fechar menu de navegação" : "Abrir menu de navegação");
  }
  document.body.style.overflow = isOpen ? "hidden" : "";

  if (isOpen) {
    const closeBtn = navMenu.querySelector(".close-menu-btn");
    if (closeBtn) {
      window.setTimeout(() => closeBtn.focus(), 60);
    }
  }
}

function closeMenu() {
  const navMenu = document.querySelector(".nav-menu");
  const hamburger = document.querySelector(".hamburger");
  const header = document.querySelector(".site-header");
  const wasOpen = navMenu && navMenu.classList.contains("active");

  if (navMenu) navMenu.classList.remove("active");
  if (mobileMenuBackdrop) mobileMenuBackdrop.classList.remove("active");
  if (header) header.classList.remove("is-menu-open");
  if (hamburger) {
    hamburger.classList.remove("active");
    hamburger.setAttribute("aria-expanded", "false");
    hamburger.setAttribute("aria-label", "Abrir menu de navegação");
  }
  document.body.style.overflow = "";

  if (wasOpen && hamburger && window.innerWidth <= 860) {
    hamburger.focus();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  // Initialize theme state (defaults to light unless user explicitly chose dark)
  const initialTheme = getStoredTheme() || DEFAULT_THEME;
  applyTheme(initialTheme);

  document.querySelectorAll(".theme-toggle").forEach((btn) => {
    btn.addEventListener("click", toggleTheme);
  });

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

  // Close mobile menu on Escape or when resizing to desktop width
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMenu();
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 860) {
      closeMenu();
    }
  });

  // Portfolio case category filter
  const filterBar = document.querySelector(".filter-bar");
  const filterIndicator = filterBar ? filterBar.querySelector(".filter-indicator") : null;
  const filterButtons = document.querySelectorAll(".filter-btn");
  const caseCards = document.querySelectorAll(".case-card");

  if (filterButtons.length > 0 && caseCards.length > 0) {
    const syncFilterIndicator = (activeBtn, { instant = false } = {}) => {
      if (!filterBar || !filterIndicator || !activeBtn) return;
      if (instant) filterBar.classList.add("is-indicator-instant");
      const left = activeBtn.offsetLeft;
      const width = activeBtn.offsetWidth;
      if (width > 0) {
        filterIndicator.style.width = `${width}px`;
        filterIndicator.style.transform = `translate3d(${left}px, 0, 0)`;
        filterBar.classList.add("has-indicator");
      }
      if (instant) {
        void filterIndicator.offsetWidth;
        filterBar.classList.remove("is-indicator-instant");
      }
    };

    const initialActiveBtn = filterBar ? filterBar.querySelector(".filter-btn.is-active") : filterButtons[0];
    syncFilterIndicator(initialActiveBtn, { instant: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        const current = filterBar ? filterBar.querySelector(".filter-btn.is-active") : null;
        syncFilterIndicator(current, { instant: true });
      });
    }
    window.addEventListener(
      "resize",
      () => {
        const current = filterBar ? filterBar.querySelector(".filter-btn.is-active") : null;
        syncFilterIndicator(current, { instant: true });
      },
      { passive: true }
    );

    const syncCaseGridSymmetry = () => {
      const visibleRegularCards = Array.from(caseCards).filter(
        (card) => !card.classList.contains("is-hidden") && !card.classList.contains("is-featured")
      );
      caseCards.forEach((card) => card.classList.remove("is-spanning"));
      if (visibleRegularCards.length > 0 && visibleRegularCards.length % 2 === 1) {
        visibleRegularCards[visibleRegularCards.length - 1].classList.add("is-spanning");
      }
    };

    syncCaseGridSymmetry();

    filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const selected = btn.getAttribute("data-filter") || "all";
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        filterButtons.forEach((b) => {
          b.classList.toggle("is-active", b === btn);
          b.setAttribute("aria-pressed", String(b === btn));
        });
        syncFilterIndicator(btn, { instant: reducedMotion });

        let visibleIndex = 0;
        caseCards.forEach((card) => {
          const categories = (card.getAttribute("data-category") || "").split(" ");
          const visible = selected === "all" || categories.includes(selected);
          card.classList.toggle("is-hidden", !visible);
          card.classList.remove("is-filter-entering");
          card.style.removeProperty("--filter-delay");

          if (visible) {
            if (card.classList.contains("case-reveal")) {
              card.classList.remove("case-reveal", "is-visible");
              card.style.removeProperty("--reveal-delay");
            }
            if (!reducedMotion) {
              const delay = Math.min(visibleIndex, 4) * 55;
              card.style.setProperty("--filter-delay", `${delay}ms`);
              void card.offsetWidth;
              card.classList.add("is-filter-entering");
              card.addEventListener(
                "animationend",
                () => {
                  card.classList.remove("is-filter-entering");
                  card.style.removeProperty("--filter-delay");
                },
                { once: true }
              );
            }
            visibleIndex += 1;
          }
        });

        syncCaseGridSymmetry();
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

    // Dedicated scroll fade-in observer for project case cards with row-aware stagger
    const projectCards = Array.from(document.querySelectorAll(".cases-grid .case-card"));
    if (projectCards.length > 0) {
      let regularPairIndex = 0;
      projectCards.forEach((card) => {
        const isFullWidth =
          card.classList.contains("is-featured") || card.classList.contains("is-spanning");
        const step = isFullWidth ? 0 : (regularPairIndex % 2) * 110;
        if (!isFullWidth) regularPairIndex += 1;
        card.style.setProperty("--reveal-delay", `${step}ms`);
      });

      const caseObserver = new IntersectionObserver(
        (entries, obs) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;

            const card = entry.target;
            obs.unobserve(card);
            card.classList.add("is-visible");

            let cleaned = false;
            const finishReveal = () => {
              if (cleaned) return;
              cleaned = true;
              card.classList.remove("case-reveal", "is-visible");
              card.style.removeProperty("--reveal-delay");
            };

            card.addEventListener(
              "transitionend",
              (ev) => {
                if (ev.target === card && ev.propertyName === "opacity") {
                  finishReveal();
                }
              }
            );
            window.setTimeout(finishReveal, 1100);
          });
        },
        {
          threshold: 0.14,
          rootMargin: "0px 0px -60px 0px",
        }
      );

      projectCards.forEach((card) => {
        const rect = card.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.85 && rect.bottom > 0) {
          card.style.removeProperty("--reveal-delay");
          return;
        }
        card.classList.add("case-reveal");
        caseObserver.observe(card);
      });
    }

    const revealSelectors = [
      ".section-header",
      ".about-gallery-marquee",
      ".about-prose",
      ".education-block",
      ".experience-row",
      ".community-showcase",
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
      ".experience-list .experience-row",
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

  // Interactive 2-column Communities & Initiatives showcase
  initCommunityShowcase();

  // Site-wide editorial scroll parallax across hero, case media, portrait and subpages
  initScrollParallax();

  // Playful floating logo sticker tooltips on experience company names
  initExperienceLogoTooltips();

  // Desktop / Mobile switcher for embedded live website previews in case studies
  initLivePreviewSwitchers();

  // Lazy loading for videos (deferred source hydration + pause when offscreen) and images
  initLazyMedia();

  // Semantic word-by-word micro-interactions on the hero headline
  initHeroSemanticHover();

  // Interactive Figma Inspect + subtle 3D tilt hover on the hero portrait
  initHeroPortraitInspect();

  // One-click copy email button with immediate feedback
  initCopyEmailButtons();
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

function initHeroSemanticHover() {
  const title = document.querySelector(".hero-title");
  if (!title || title.dataset.semanticInit === "true") return;
  title.dataset.semanticInit = "true";

  const interactiveWords = title.querySelectorAll(".hero-fx");
  if (!interactiveWords.length) return;

  // 1. Live pixel readout inside the Figma bounding box on "produtos digitais"
  const produtosEl = title.querySelector(".hero-fx-produtos");
  const sizeBadge = produtosEl ? produtosEl.querySelector(".hero-figma-size") : null;
  const syncFigmaDimensions = () => {
    if (!produtosEl || !sizeBadge) return;
    const rect = produtosEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      sizeBadge.textContent = `${Math.round(rect.width)} × ${Math.round(rect.height)}`;
    }
  };
  if (produtosEl) {
    produtosEl.addEventListener("pointerenter", syncFigmaDimensions);
    produtosEl.addEventListener("focus", syncFigmaDimensions);
    syncFigmaDimensions();
    window.addEventListener("resize", syncFigmaDimensions, { passive: true });
  }

  // 2. Optical clarity focus state when hovering or focusing "claros"
  const clarosEl = title.querySelector(".hero-fx-claros");
  const setClarityFocus = (active) => {
    title.classList.toggle("is-clarity-focus", active);
  };
  if (clarosEl) {
    clarosEl.addEventListener("pointerenter", () => setClarityFocus(true));
    clarosEl.addEventListener("pointerleave", () => {
      if (!clarosEl.classList.contains("is-active")) setClarityFocus(false);
    });
    clarosEl.addEventListener("focus", () => setClarityFocus(true));
    clarosEl.addEventListener("blur", () => {
      if (!clarosEl.classList.contains("is-active")) setClarityFocus(false);
    });
  }

  // 3. Elastic cursor-following sticker tilt on "humanos"
  const humanosEl = title.querySelector(".hero-fx-humanos");
  if (humanosEl) {
    humanosEl.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || prefersReducedMotion()) return;
      const rect = humanosEl.getBoundingClientRect();
      if (!rect.width) return;
      const ratio = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
      humanosEl.style.setProperty("--tip-x", `${(ratio * 10).toFixed(1)}px`);
      humanosEl.style.setProperty("--tip-rot", `${(-3 + ratio * 6).toFixed(2)}deg`);
    });
    humanosEl.addEventListener("pointerleave", () => {
      humanosEl.style.removeProperty("--tip-x");
      humanosEl.style.removeProperty("--tip-rot");
    });
  }

  // 4. Tactile click toggle for the mini switch on "fáceis de usar"
  const faceisEl = title.querySelector(".hero-fx-faceis");
  if (faceisEl) {
    const switchLabel = faceisEl.querySelector(".hero-switch-label");
    faceisEl.addEventListener("click", (event) => {
      const isDesktopHover = window.matchMedia && window.matchMedia("(hover: hover)").matches;
      if (!isDesktopHover) return;
      event.stopPropagation();
      const isOff = faceisEl.classList.toggle("is-switch-off");
      if (switchLabel) {
        switchLabel.textContent = isOff ? "Complexo?" : "Simples";
      }
    });
    faceisEl.addEventListener("pointerleave", () => {
      faceisEl.classList.remove("is-switch-off");
      if (switchLabel) switchLabel.textContent = "Simples";
    });
  }

  // 5. Touch-friendly tap-to-preview on mobile devices
  const clearAllActive = (except = null) => {
    interactiveWords.forEach((word) => {
      if (word !== except) word.classList.remove("is-active");
    });
    if (!except || except !== clarosEl) {
      setClarityFocus(false);
    }
  };

  interactiveWords.forEach((word) => {
    word.addEventListener("click", (event) => {
      if (window.matchMedia && window.matchMedia("(hover: hover)").matches) return;
      event.stopPropagation();
      const willOpen = !word.classList.contains("is-active");
      clearAllActive(willOpen ? word : null);
      word.classList.toggle("is-active", willOpen);
      if (word === produtosEl && willOpen) syncFigmaDimensions();
      if (word === clarosEl) setClarityFocus(willOpen);
    });
  });

  document.addEventListener("click", () => clearAllActive());
}

function initCopyEmailButtons() {
  const buttons = document.querySelectorAll(".copy-email-btn");
  if (buttons.length === 0) return;

  const statusRegion = document.getElementById("copy-email-status");

  const copyFallback = (text) => {
    const temp = document.createElement("textarea");
    temp.value = text;
    temp.setAttribute("readonly", "");
    temp.style.position = "fixed";
    temp.style.opacity = "0";
    document.body.appendChild(temp);
    temp.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    document.body.removeChild(temp);
    return ok;
  };

  buttons.forEach((btn) => {
    let resetTimer = null;
    const defaultLabelEl = btn.querySelector(".copy-label-default");
    const copiedLabelEl = btn.querySelector(".copy-label-copied");

    btn.addEventListener("click", async () => {
      const email = btn.getAttribute("data-email") || "carvalho.guilhermer@gmail.com";
      let copied = false;

      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        try {
          await navigator.clipboard.writeText(email);
          copied = true;
        } catch {
          copied = copyFallback(email);
        }
      } else {
        copied = copyFallback(email);
      }

      if (!copied) {
        window.location.href = `mailto:${email}`;
        return;
      }

      btn.classList.remove("is-copied");
      void btn.offsetWidth;
      btn.classList.add("is-copied");
      if (defaultLabelEl) defaultLabelEl.setAttribute("aria-hidden", "true");
      if (copiedLabelEl) copiedLabelEl.setAttribute("aria-hidden", "false");
      if (statusRegion) {
        statusRegion.textContent = "";
        window.requestAnimationFrame(() => {
          statusRegion.textContent = `Endereço ${email} copiado para a área de transferência.`;
        });
      }

      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        btn.classList.remove("is-copied");
        if (defaultLabelEl) defaultLabelEl.removeAttribute("aria-hidden");
        if (copiedLabelEl) copiedLabelEl.setAttribute("aria-hidden", "true");
        if (statusRegion) statusRegion.textContent = "";
      }, 2200);
    });
  });
}

function initLazyMedia() {
  // Ensure below-the-fold images use native lazy loading while keeping LCP hero image eager
  document.querySelectorAll("img").forEach((img) => {
    if (!img.hasAttribute("loading") && img.getAttribute("fetchpriority") !== "high") {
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
    range: 20,
    scale: 1.08,
    desktopOnly: true,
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

function initCommunityShowcase() {
  const showcases = document.querySelectorAll("[data-community-showcase]");
  if (showcases.length === 0) return;

  showcases.forEach((showcase) => {
    const tabs = Array.from(showcase.querySelectorAll("[data-community-tab]"));
    const panels = Array.from(showcase.querySelectorAll("[data-community-panel]"));
    if (tabs.length === 0 || panels.length === 0) return;

    const activate = (id, { focusTab = false } = {}) => {
      tabs.forEach((tab) => {
        const isTarget = tab.getAttribute("data-community-tab") === id;
        tab.classList.toggle("is-active", isTarget);
        tab.setAttribute("aria-selected", String(isTarget));
        tab.setAttribute("tabindex", isTarget ? "0" : "-1");
        if (isTarget && focusTab) tab.focus();
      });

      panels.forEach((panel) => {
        const isTarget = panel.getAttribute("data-community-panel") === id;
        panel.classList.toggle("is-active", isTarget);
        panel.setAttribute("aria-hidden", String(!isTarget));
      });
    };

    tabs.forEach((tab, index) => {
      const id = tab.getAttribute("data-community-tab");
      if (!id) return;

      tab.addEventListener("click", () => activate(id));

      tab.addEventListener("pointerenter", (event) => {
        if (event.pointerType !== "mouse") return;
        activate(id);
      });

      tab.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
          return;
        }
        event.preventDefault();
        const delta = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1;
        const nextIndex = (index + delta + tabs.length) % tabs.length;
        const nextId = tabs[nextIndex].getAttribute("data-community-tab");
        if (nextId) activate(nextId, { focusTab: true });
      });
    });
  });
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

function initExperienceLogoTooltips() {
  const triggers = document.querySelectorAll(".exp-org-trigger");
  if (!triggers.length) return;

  const closeAll = (except = null) => {
    triggers.forEach((el) => {
      if (el !== except) el.classList.remove("is-open");
    });
  };

  triggers.forEach((trigger) => {
    const baseTilt = parseFloat(trigger.style.getPropertyValue("--tip-base-tilt")) || -3;

    trigger.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || prefersReducedMotion()) return;
      const rect = trigger.getBoundingClientRect();
      if (!rect.width) return;
      const ratio = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
      const shiftX = (ratio * 10).toFixed(1);
      const tilt = (baseTilt + ratio * 5.5).toFixed(2);
      trigger.style.setProperty("--tip-x", `${shiftX}px`);
      trigger.style.setProperty("--tip-rot", `${tilt}deg`);
    });

    trigger.addEventListener("pointerleave", () => {
      trigger.style.removeProperty("--tip-x");
      trigger.style.removeProperty("--tip-rot");
    });

    trigger.addEventListener("click", (event) => {
      // Allow tap-to-reveal on touch devices without interfering with desktop mouse hover
      if (window.matchMedia && window.matchMedia("(hover: hover)").matches) return;
      event.stopPropagation();
      const willOpen = !trigger.classList.contains("is-open");
      closeAll(trigger);
      trigger.classList.toggle("is-open", willOpen);
    });
  });

  document.addEventListener("click", () => closeAll());
}

function initHeroPortraitInspect() {
  const frame = document.querySelector(".hero-portrait-frame");
  if (!frame) return;

  const sizeEl = frame.querySelector("[data-portrait-size]");
  const coordsEl = frame.querySelector("[data-portrait-coords]");

  const updateSize = () => {
    if (!sizeEl) return;
    const rect = frame.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      sizeEl.textContent = `${Math.round(rect.width)} × ${Math.round(rect.height)}`;
    }
  };

  updateSize();
  window.addEventListener("resize", updateSize, { passive: true });

  frame.addEventListener("pointerenter", (event) => {
    updateSize();
    if (event.pointerType === "mouse") {
      frame.classList.add("is-pointer-active");
    }
  });

  frame.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    const rect = frame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const relX = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));

    frame.style.setProperty("--mx", `${(relX * 100).toFixed(1)}%`);
    frame.style.setProperty("--my", `${(relY * 100).toFixed(1)}%`);

    if (!prefersReducedMotion()) {
      const tiltY = ((relX - 0.5) * 9).toFixed(2);
      const tiltX = ((0.5 - relY) * 9).toFixed(2);
      frame.style.setProperty("--tilt-x", `${tiltX}deg`);
      frame.style.setProperty("--tilt-y", `${tiltY}deg`);
    }

    if (coordsEl) {
      const px = Math.round(relX * rect.width);
      const py = Math.round(relY * rect.height);
      coordsEl.textContent = `X ${px} · Y ${py} · R 20px`;
    }
  });

  frame.addEventListener("pointerleave", () => {
    frame.classList.remove("is-pointer-active");
    frame.style.removeProperty("--tilt-x");
    frame.style.removeProperty("--tilt-y");
    frame.style.removeProperty("--mx");
    frame.style.removeProperty("--my");
  });

  // Allow tap-to-toggle Inspect mode on touch devices
  frame.addEventListener("click", (event) => {
    if (window.matchMedia && window.matchMedia("(hover: hover)").matches) return;
    event.stopPropagation();
    updateSize();
    frame.classList.toggle("is-inspecting");
  });

  document.addEventListener("click", (event) => {
    if (!frame.contains(event.target)) {
      frame.classList.remove("is-inspecting");
    }
  });
}

// Ensure pageshow (bfcache / iframe reload) also starts cleanly at top when no hash is present
window.addEventListener("pageshow", () => {
  if (!window.location.hash) {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }
});
