(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;

  /* ---------- Cross-OS Smooth Scrolling Engine ----------
     - Anchor links & Back-to-top: eased custom scroll with navbar offset.
     - Mouse wheel (Windows/Linux discrete wheel): silky inertia interpolation.
     - macOS trackpad & touch screens: native scroll preserved (no double-inertia).
  ------------------------------------------------------- */
  var smoothScrollAnim = null;
  var wheelTargetY = window.scrollY;
  var wheelRunning = false;

  function clampScrollY(y) {
    var maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    return Math.max(0, Math.min(maxScroll, y));
  }

  function cancelSmoothAnimations() {
    if (smoothScrollAnim) {
      cancelAnimationFrame(smoothScrollAnim);
      smoothScrollAnim = null;
    }
    wheelRunning = false;
  }

  function smoothScrollTo(targetY, durationMs) {
    var dest = clampScrollY(targetY);
    if (reduceMotion) {
      window.scrollTo(0, dest);
      return;
    }

    cancelSmoothAnimations();
    var startY = window.scrollY;
    var diff = dest - startY;
    if (Math.abs(diff) < 2) return;

    var duration = durationMs || Math.min(820, Math.max(420, Math.abs(diff) * 0.45));
    var startTime = performance.now();

    function step(now) {
      var progress = Math.min(1, (now - startTime) / duration);
      // easeOutCubic
      var eased = 1 - Math.pow(1 - progress, 3);
      window.scrollTo(0, startY + diff * eased);
      if (progress < 1) {
        smoothScrollAnim = requestAnimationFrame(step);
      } else {
        smoothScrollAnim = null;
        wheelTargetY = window.scrollY;
      }
    }

    smoothScrollAnim = requestAnimationFrame(step);
  }

  function isInsideScrollableBox(el) {
    var node = el;
    while (node && node !== document.body && node !== document.documentElement) {
      if (node.tagName === "SELECT" || node.tagName === "TEXTAREA") return true;
      var style = window.getComputedStyle(node);
      var overflowY = style.overflowY;
      if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight + 2) {
        return true;
      }
      node = node.parentElement;
    }
    return false;
  }

  function runWheelInertia() {
    var current = window.scrollY;
    var diff = wheelTargetY - current;
    if (Math.abs(diff) < 0.6) {
      window.scrollTo(0, wheelTargetY);
      wheelRunning = false;
      return;
    }
    window.scrollTo(0, current + diff * 0.14);
    requestAnimationFrame(runWheelInertia);
  }

  if (!reduceMotion && !isCoarsePointer) {
    window.addEventListener("wheel", function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (isInsideScrollableBox(e.target)) return;

      // Preserve native macOS trackpad high-frequency small deltas (deltaMode 0 & small pixel step)
      var isLikelyTrackpad = e.deltaMode === 0 && Math.abs(e.deltaY) < 48 && !Number.isInteger(e.deltaY / 100);
      if (isLikelyTrackpad) {
        wheelTargetY = window.scrollY;
        wheelRunning = false;
        return;
      }

      e.preventDefault();
      if (smoothScrollAnim) {
        cancelAnimationFrame(smoothScrollAnim);
        smoothScrollAnim = null;
      }

      var deltaPx = e.deltaY;
      if (e.deltaMode === 1) deltaPx *= 36;
      else if (e.deltaMode === 2) deltaPx *= window.innerHeight * 0.85;

      if (!wheelRunning) {
        wheelTargetY = window.scrollY;
      }
      wheelTargetY = clampScrollY(wheelTargetY + deltaPx);

      if (!wheelRunning) {
        wheelRunning = true;
        requestAnimationFrame(runWheelInertia);
      }
    }, { passive: false });

    // Cancel wheel interpolation if user grabs scrollbar or uses keyboard arrows/space
    window.addEventListener("keydown", function (e) {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].indexOf(e.key) !== -1) {
        cancelSmoothAnimations();
      }
    });
    window.addEventListener("mousedown", cancelSmoothAnimations, { passive: true });
    window.addEventListener("touchstart", cancelSmoothAnimations, { passive: true });
  }

  // Smooth anchor navigation
  document.addEventListener("click", function (e) {
    var anchor = e.target.closest('a[href^="#"]');
    if (!anchor) return;
    var href = anchor.getAttribute("href");
    if (!href || href === "#") return;
    var target = document.querySelector(href);
    if (!target) return;

    e.preventDefault();
    var navHeight = nav ? nav.offsetHeight : 76;
    var rect = target.getBoundingClientRect();
    var top = href === "#beranda" ? 0 : (window.scrollY + rect.top - navHeight - 6);
    smoothScrollTo(top);
  });

  /* ---------- Nav: solid state on scroll ---------- */
  var nav = document.getElementById("nav");
  var backTop = document.getElementById("backTop");

  function updateNav() {
    if (!nav) return;
    if (window.scrollY > 24) {
      nav.classList.add("is-solid");
    } else {
      nav.classList.remove("is-solid");
    }
  }

  function updateBackTop() {
    if (!backTop) return;
    backTop.classList.toggle("is-visible", window.scrollY > 520);
  }

  if (backTop) {
    backTop.addEventListener("click", function () {
      smoothScrollTo(0, 700);
    });
  }

  window.addEventListener("scroll", function () {
    updateNav();
    updateBackTop();
  }, { passive: true });
  updateNav();
  updateBackTop();

  /* ---------- Nav: mobile menu (supports Escape & focus return) ---------- */
  var toggle = document.getElementById("navToggle");
  var links = document.getElementById("navLinks");

  function closeMobileMenu(returnFocus) {
    if (!nav || !toggle) return;
    if (!nav.classList.contains("is-open")) return;
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Buka menu navigasi");
    if (returnFocus) toggle.focus();
  }

  if (toggle && links) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Tutup menu navigasi" : "Buka menu navigasi");
    });

    links.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        closeMobileMenu(false);
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeMobileMenu(true);
      }
    });
  }

  /* ---------- Portfolio filter with fade transition ---------- */
  var filterButtons = document.querySelectorAll(".filter-btn");
  var cards = document.querySelectorAll(".porto-card");
  var FADE_MS = 280;

  filterButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      filterButtons.forEach(function (b) {
        b.classList.remove("is-active");
        b.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("is-active");
      btn.setAttribute("aria-pressed", "true");

      var filter = btn.getAttribute("data-filter");

      cards.forEach(function (card) {
        var match = filter === "all" || card.getAttribute("data-category") === filter;

        if (match) {
          if (card.classList.contains("is-hidden")) {
            card.classList.add("is-fading");
            card.classList.remove("is-hidden");
          }
          requestAnimationFrame(function () {
            requestAnimationFrame(function () {
              card.classList.remove("is-fading");
            });
          });
        } else if (!card.classList.contains("is-hidden")) {
          card.classList.add("is-fading");
          setTimeout(function () {
            if (card.classList.contains("is-fading")) {
              card.classList.add("is-hidden");
              card.classList.remove("is-fading");
            }
          }, reduceMotion ? 0 : FADE_MS);
        }
      });
    });
  });

  /* ---------- FAQ: smooth open/close ---------- */
  document.querySelectorAll(".faq__item").forEach(function (item) {
    var summary = item.querySelector("summary");
    var content = item.querySelector("p");
    if (!summary || !content || !content.animate) return;

    summary.addEventListener("click", function (e) {
      if (reduceMotion) return;
      e.preventDefault();
      if (item.hasAttribute("data-animating")) return;
      item.setAttribute("data-animating", "");

      if (item.open) {
        var closeAnim = content.animate(
          [
            { maxHeight: content.scrollHeight + "px", paddingBottom: "22px", opacity: 1 },
            { maxHeight: "0px", paddingBottom: "0px", opacity: 0 }
          ],
          { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
        );
        closeAnim.onfinish = function () {
          item.open = false;
          item.removeAttribute("data-animating");
        };
      } else {
        item.open = true;
        var openAnim = content.animate(
          [
            { maxHeight: "0px", paddingBottom: "0px", opacity: 0 },
            { maxHeight: content.scrollHeight + "px", paddingBottom: "22px", opacity: 1 }
          ],
          { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
        );
        openAnim.onfinish = function () {
          item.removeAttribute("data-animating");
        };
      }
    });
  });

  /* ---------- Smooth Staggered Scroll Entrance Animations ---------- */
  var staggerGroups = document.querySelectorAll("[data-stagger]");
  var stepMs = window.innerWidth < 768 ? 55 : 75;
  staggerGroups.forEach(function (group) {
    var children = group.querySelectorAll(":scope > .reveal");
    children.forEach(function (child, idx) {
      var capped = Math.min(idx, 7);
      child.style.setProperty("--reveal-delay", (capped * stepMs) + "ms");
    });
  });

  var revealEls = document.querySelectorAll(".reveal");

  if ("IntersectionObserver" in window && !reduceMotion) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.06, rootMargin: "0px 0px -28px 0px" }
    );

    revealEls.forEach(function (el) {
      // Reveal above-the-fold hero items smoothly right away
      var rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92 && rect.bottom > 0) {
        requestAnimationFrame(function () {
          el.classList.add("is-visible");
        });
      } else {
        observer.observe(el);
      }
    });
  } else {
    revealEls.forEach(function (el) {
      el.classList.add("is-visible");
    });
  }
})();
