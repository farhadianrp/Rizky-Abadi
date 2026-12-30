(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;

  /* ---------- Cross-OS Smooth Scrolling Engine (Scrollbar-Drag Safe) ----------
     - Anchor links & Back-to-top: eased smooth scroll with navbar offset.
     - Mouse wheel (Windows/Linux discrete wheel): gentle inertia interpolation.
     - Native OS scrollbar drag, macOS trackpad & touch screens: NEVER hijacked.
       Any external scroll jump immediately cancels JS scroll animation so
       holding/dragging the scrollbar (even outside the track) never glitches.
  --------------------------------------------------------------------------- */
  var smoothScrollAnim = null;
  var wheelRafId = null;
  var wheelTargetY = window.scrollY;
  var wheelRunning = false;
  var lastProgrammaticY = -1;
  var writingScroll = false;

  function clampScrollY(y) {
    var maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    return Math.max(0, Math.min(maxScroll, y));
  }

  function setScrollProgrammatic(y) {
    var clamped = clampScrollY(y);
    lastProgrammaticY = Math.round(clamped);
    writingScroll = true;
    window.scrollTo(0, clamped);
    writingScroll = false;
  }

  function cancelSmoothAnimations() {
    if (smoothScrollAnim !== null) {
      cancelAnimationFrame(smoothScrollAnim);
      smoothScrollAnim = null;
    }
    if (wheelRafId !== null) {
      cancelAnimationFrame(wheelRafId);
      wheelRafId = null;
    }
    wheelRunning = false;
    lastProgrammaticY = -1;
    wheelTargetY = window.scrollY;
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

    var duration = durationMs || Math.min(780, Math.max(400, Math.abs(diff) * 0.42));
    var startTime = performance.now();

    function step(now) {
      var progress = Math.min(1, (now - startTime) / duration);
      var eased = 1 - Math.pow(1 - progress, 3);
      setScrollProgrammatic(startY + diff * eased);
      if (progress < 1) {
        smoothScrollAnim = requestAnimationFrame(step);
      } else {
        smoothScrollAnim = null;
        lastProgrammaticY = -1;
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
    if (!wheelRunning) return;
    var current = window.scrollY;
    var diff = wheelTargetY - current;
    if (Math.abs(diff) < 0.75) {
      setScrollProgrammatic(wheelTargetY);
      wheelRunning = false;
      wheelRafId = null;
      lastProgrammaticY = -1;
      return;
    }
    setScrollProgrammatic(current + diff * 0.16);
    wheelRafId = requestAnimationFrame(runWheelInertia);
  }

  if (!reduceMotion && !isCoarsePointer) {
    window.addEventListener("wheel", function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (isInsideScrollableBox(e.target)) return;

      // Preserve native macOS trackpad high-frequency smooth deltas
      var isLikelyTrackpad = e.deltaMode === 0 && Math.abs(e.deltaY) < 48 && !Number.isInteger(e.deltaY / 100);
      if (isLikelyTrackpad) {
        cancelSmoothAnimations();
        return;
      }

      e.preventDefault();
      if (smoothScrollAnim !== null) {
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
        wheelRafId = requestAnimationFrame(runWheelInertia);
      }
    }, { passive: false });

    // Cancel immediately on any manual scroll input (scrollbar drag, keyboard, focus loss)
    window.addEventListener("keydown", function (e) {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].indexOf(e.key) !== -1) {
        cancelSmoothAnimations();
      }
    });
    window.addEventListener("pointerdown", cancelSmoothAnimations, { passive: true });
    window.addEventListener("mouseup", cancelSmoothAnimations, { passive: true });
    window.addEventListener("blur", cancelSmoothAnimations, { passive: true });
    window.addEventListener("touchstart", cancelSmoothAnimations, { passive: true });
    document.addEventListener("mouseleave", cancelSmoothAnimations, { passive: true });
  }

  // Smooth anchor navigation (auto-opens #estimasi if targeted)
  document.addEventListener("click", function (e) {
    var anchor = e.target.closest('a[href^="#"]');
    if (!anchor) return;
    var href = anchor.getAttribute("href");
    if (!href || href === "#") return;
    var target = document.querySelector(href);
    if (!target) return;

    e.preventDefault();
    if (href === "#estimasi" && typeof window.openRizkyEstimator === "function") {
      window.openRizkyEstimator();
    }
    var navHeight = nav ? nav.offsetHeight : 76;
    var rect = target.getBoundingClientRect();
    var top = href === "#beranda" ? 0 : (window.scrollY + rect.top - navHeight - 6);
    smoothScrollTo(top);
  });

  /* ---------- Nav & Back-to-top + External Scroll Guard ---------- */
  var nav = document.getElementById("nav");
  var backTop = document.getElementById("backTop");
  var scrollUiPending = false;

  function updateScrollUi() {
    scrollUiPending = false;
    var y = window.scrollY;
    if (nav) {
      nav.classList.toggle("is-solid", y > 24);
    }
    if (backTop) {
      backTop.classList.toggle("is-visible", y > 520);
    }
  }

  if (backTop) {
    backTop.addEventListener("click", function () {
      smoothScrollTo(0, 680);
    });
  }

  window.addEventListener("scroll", function () {
    // Critical scrollbar-drag glitch guard: if scrollY changed outside our RAF write, abort JS scroll immediately
    if (!writingScroll && (wheelRunning || smoothScrollAnim !== null)) {
      if (lastProgrammaticY === -1 || Math.abs(Math.round(window.scrollY) - lastProgrammaticY) > 3) {
        cancelSmoothAnimations();
      }
    }

    if (!scrollUiPending) {
      scrollUiPending = true;
      requestAnimationFrame(updateScrollUi);
    }
  }, { passive: true });
  updateScrollUi();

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
      { threshold: 0.06, rootMargin: "0px 0px -24px 0px" }
    );

    revealEls.forEach(function (el) {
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
