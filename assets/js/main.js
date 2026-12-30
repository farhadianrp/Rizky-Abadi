(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
    backTop.classList.toggle("is-visible", window.scrollY > 600);
  }

  if (backTop) {
    backTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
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
          { duration: 240, easing: "ease" }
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
          { duration: 280, easing: "ease" }
        );
        openAnim.onfinish = function () {
          item.removeAttribute("data-animating");
        };
      }
    });
  });

  /* ---------- Reveal on scroll ---------- */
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
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    revealEls.forEach(function (el) { observer.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("is-visible"); });
  }
})();
