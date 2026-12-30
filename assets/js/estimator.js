(function () {
  "use strict";

  var CACHE_KEY = "rizky_abadi_price_cache_v2";
  var config = window.RIZKY_CONFIG || {};
  var DEFAULT_WA = String(config.WHATSAPP_NUMBER || "6287776363120").replace(/\D+/g, "");
  var CACHE_TTL = Number(config.CACHE_TTL_MS) > 0 ? Number(config.CACHE_TTL_MS) : 5 * 60 * 1000;

  var root = document.getElementById("estimasi");
  if (!root) return;

  // Main collapsible estimator panel
  var mainToggle = document.getElementById("estMainToggle");
  var mainToggleLabel = document.getElementById("estMainToggleLabel");
  var mainPanel = document.getElementById("estPanel");

  // Referensi elemen UI
  var stateLoading = document.getElementById("estLoading");
  var stateError = document.getElementById("estError");
  var errorTitle = document.getElementById("estErrorTitle");
  var errorDesc = document.getElementById("estErrorDesc");
  var retryBtn = document.getElementById("estRetryBtn");
  var stateEmpty = document.getElementById("estEmpty");
  var workbench = document.getElementById("estWorkbench");

  var refreshBtn = document.getElementById("estRefreshBtn");
  var updatedInfo = document.getElementById("estUpdatedInfo");
  var form = document.getElementById("estForm");

  // Milestone stepper elements
  var stepItems = {
    1: document.getElementById("estMilestone1"),
    2: document.getElementById("estMilestone2"),
    3: document.getElementById("estMilestone3"),
    4: document.getElementById("estMilestone4")
  };

  // Collapsible Step 1 & Step 2 dropdown triggers + visual grids
  var catTrigger = document.getElementById("estCatTrigger");
  var catTriggerArt = document.getElementById("estCatTriggerArt");
  var catTriggerTitle = document.getElementById("estCatTriggerTitle");
  var catTriggerSub = document.getElementById("estCatTriggerSub");
  var catPanel = document.getElementById("estCatPanel");
  var categoryGrid = document.getElementById("estCategoryGrid");

  var modelTrigger = document.getElementById("estModelTrigger");
  var modelTriggerTitle = document.getElementById("estModelTriggerTitle");
  var modelTriggerSub = document.getElementById("estModelTriggerSub");
  var modelPanel = document.getElementById("estModelPanel");
  var modelGrid = document.getElementById("estModelGrid");

  var selectedSummaryBar = document.getElementById("estSelectedInfo");
  var itemSpec = document.getElementById("estItemSpec");
  var itemRate = document.getElementById("estItemRate");

  // Dimensions & visual guide
  var dimGuideDiagram = document.getElementById("estDimDiagram");
  var dimGuideCaption = document.getElementById("estDimCaption");
  var dimPresetsWrap = document.getElementById("estDimPresets");
  var dimGroupPrimary = document.getElementById("estDimPrimaryGroup");
  var dimLabelPrimary = document.getElementById("estDimPrimaryLabel");
  var dimInputPrimary = document.getElementById("estDimPrimary");
  var dimUnitPrimary = document.getElementById("estDimPrimaryUnit");

  var dimGroupSecondary = document.getElementById("estDimSecondaryGroup");
  var dimLabelSecondary = document.getElementById("estDimSecondaryLabel");
  var dimInputSecondary = document.getElementById("estDimSecondary");
  var dimUnitSecondary = document.getElementById("estDimSecondaryUnit");

  var dimHelper = document.getElementById("estDimHelper");
  var formError = document.getElementById("estFormError");
  var addonsWrap = document.getElementById("estAddonsWrap");
  var addonsList = document.getElementById("estAddonsList");
  var addItemBtn = document.getElementById("estAddItemBtn");
  var resetBtn = document.getElementById("estResetBtn");

  // Ringkasan kanan (Langkah 4)
  var summaryTitle = document.getElementById("estSummaryTitle");
  var summaryEmpty = document.getElementById("estSummaryEmpty");
  var summaryLive = document.getElementById("estSummaryLive");
  var liveLabel = document.getElementById("estLiveLabel");
  var liveVolume = document.getElementById("estLiveVolume");
  var liveMinNote = document.getElementById("estLiveMinNote");
  var liveBaseCost = document.getElementById("estLiveBaseCost");
  var liveAddonRow = document.getElementById("estLiveAddonRow");
  var liveAddonCost = document.getElementById("estLiveAddonCost");

  var cartWrap = document.getElementById("estCartWrap");
  var cartList = document.getElementById("estCartList");
  var clearCartBtn = document.getElementById("estClearCartBtn");

  var totalValue = document.getElementById("estTotalValue");
  var disclaimerText = document.getElementById("estDisclaimer");
  var waSendBtn = document.getElementById("estWaBtn");
  var feedbackEl = document.getElementById("estFeedback");

  // State aplikasi
  var memoryCache = null;
  var priceData = { items: [], addons: [], settings: {}, updatedAt: "" };
  var selectedCategory = "";
  var selectedItemKode = "";
  var cart = [];
  var cartSeq = 1;
  var activeFetch = false;
  var hasLoadedOnce = false;

  /* ---------- Collapsible Helpers ---------- */
  function setDropdownOpen(trigger, panel, open) {
    if (!trigger || !panel) return;
    trigger.setAttribute("aria-expanded", open ? "true" : "false");
    panel.hidden = !open;
  }

  function setMainEstimatorOpen(open) {
    if (!mainToggle || !mainPanel) return;
    mainToggle.setAttribute("aria-expanded", open ? "true" : "false");
    mainPanel.hidden = !open;
    if (mainToggleLabel) {
      mainToggleLabel.textContent = open ? "Tutup Simulasi Biaya" : "Buka Simulasi Biaya";
    }
    if (open && !hasLoadedOnce) {
      hasLoadedOnce = true;
      loadPriceData(false);
    }
  }

  // Expose opener so clicking Hero CTA or Nav "Simulasi Harga" opens automatically
  window.openRizkyEstimator = function () {
    setMainEstimatorOpen(true);
  };

  if (mainToggle) {
    mainToggle.addEventListener("click", function () {
      var currentlyOpen = mainToggle.getAttribute("aria-expanded") === "true";
      setMainEstimatorOpen(!currentlyOpen);
    });
  }

  if (catTrigger && catPanel) {
    catTrigger.addEventListener("click", function () {
      var isOpen = catTrigger.getAttribute("aria-expanded") === "true";
      setDropdownOpen(catTrigger, catPanel, !isOpen);
      if (!isOpen) setDropdownOpen(modelTrigger, modelPanel, false);
    });
  }

  if (modelTrigger && modelPanel) {
    modelTrigger.addEventListener("click", function () {
      var isOpen = modelTrigger.getAttribute("aria-expanded") === "true";
      setDropdownOpen(modelTrigger, modelPanel, !isOpen);
      if (!isOpen) setDropdownOpen(catTrigger, catPanel, false);
    });
  }

  /* ---------- Flat Vector Architectural Illustrations (Category) ---------- */
  function getCategoryIllustrationSvg(categoryName) {
    var name = String(categoryName || "").toLowerCase();

    if (name.indexOf("pagar") !== -1) {
      return '<svg viewBox="0 0 120 76" fill="none" aria-hidden="true">' +
        '<rect x="6" y="64" width="108" height="4" rx="1" fill="#DDD9D3"/>' +
        '<rect x="10" y="16" width="10" height="48" fill="#181818"/>' +
        '<rect x="100" y="16" width="10" height="48" fill="#181818"/>' +
        '<rect x="24" y="22" width="72" height="38" fill="#F7F5F2" stroke="#181818" stroke-width="2.5"/>' +
        '<line x1="36" y1="22" x2="36" y2="60" stroke="#3F3D3A" stroke-width="2"/>' +
        '<line x1="48" y1="22" x2="48" y2="60" stroke="#3F3D3A" stroke-width="2"/>' +
        '<line x1="60" y1="22" x2="60" y2="60" stroke="#D62A1E" stroke-width="2.5"/>' +
        '<line x1="72" y1="22" x2="72" y2="60" stroke="#3F3D3A" stroke-width="2"/>' +
        '<line x1="84" y1="22" x2="84" y2="60" stroke="#3F3D3A" stroke-width="2"/>' +
        '<rect x="24" y="22" width="72" height="5" fill="#D62A1E"/>' +
        '<circle cx="34" cy="63" r="3" fill="#181818"/>' +
        '<circle cx="86" cy="63" r="3" fill="#181818"/>' +
      '</svg>';
    }

    if (name.indexOf("kanopi") !== -1) {
      return '<svg viewBox="0 0 120 76" fill="none" aria-hidden="true">' +
        '<rect x="8" y="64" width="104" height="4" rx="1" fill="#DDD9D3"/>' +
        '<rect x="14" y="14" width="14" height="50" fill="#E7E5E2" stroke="#181818" stroke-width="2"/>' +
        '<polygon points="24,18 108,30 106,36 24,25" fill="#D62A1E"/>' +
        '<line x1="26" y1="25" x2="104" y2="36" stroke="#181818" stroke-width="2.5"/>' +
        '<line x1="48" y1="28" x2="48" y2="38" stroke="#3F3D3A" stroke-width="2"/>' +
        '<line x1="74" y1="32" x2="74" y2="41" stroke="#3F3D3A" stroke-width="2"/>' +
        '<line x1="28" y1="36" x2="102" y2="42" stroke="#76716B" stroke-width="1.8"/>' +
        '<rect x="96" y="36" width="5" height="28" fill="#181818"/>' +
        '<rect x="54" y="33" width="4" height="31" fill="#3F3D3A"/>' +
        '<path d="M96 44 L86 35" stroke="#181818" stroke-width="2"/>' +
      '</svg>';
    }

    if (name.indexOf("harmonika") !== -1 || name.indexOf("folding") !== -1) {
      return '<svg viewBox="0 0 120 76" fill="none" aria-hidden="true">' +
        '<rect x="12" y="10" width="96" height="58" fill="#F7F5F2" stroke="#181818" stroke-width="2.5"/>' +
        '<rect x="12" y="10" width="96" height="7" fill="#181818"/>' +
        '<rect x="14" y="17" width="12" height="50" fill="#E7E5E2" stroke="#181818" stroke-width="1.5"/>' +
        '<rect x="26" y="17" width="12" height="50" fill="#FFFFFF" stroke="#181818" stroke-width="1.5"/>' +
        '<rect x="38" y="17" width="12" height="50" fill="#E7E5E2" stroke="#181818" stroke-width="1.5"/>' +
        '<rect x="50" y="17" width="12" height="50" fill="#FFFFFF" stroke="#181818" stroke-width="1.5"/>' +
        '<path d="M62 24 L74 36 L62 48 L74 60 M74 24 L62 36 L74 48 L62 60" stroke="#D62A1E" stroke-width="2.2" stroke-linecap="square"/>' +
        '<path d="M74 24 L86 36 L74 48 L86 60 M86 24 L74 36 L86 48 L74 60" stroke="#D62A1E" stroke-width="2.2" stroke-linecap="square"/>' +
        '<rect x="88" y="17" width="18" height="50" fill="#DDD9D3" stroke="#181818" stroke-width="1.5"/>' +
        '<rect x="55" y="39" width="3" height="10" fill="#D62A1E"/>' +
      '</svg>';
    }

    if (name.indexOf("railing") !== -1 || name.indexOf("teralis") !== -1) {
      return '<svg viewBox="0 0 120 76" fill="none" aria-hidden="true">' +
        '<path d="M12 64 H32 V54 H50 V44 H68 V34 H86 V24 H108" stroke="#181818" stroke-width="2.5" fill="none"/>' +
        '<path d="M12 64 H108 V68 H12 Z" fill="#DDD9D3"/>' +
        '<line x1="20" y1="42" x2="104" y2="12" stroke="#D62A1E" stroke-width="3.5" stroke-linecap="square"/>' +
        '<line x1="22" y1="42" x2="22" y2="64" stroke="#181818" stroke-width="2.5"/>' +
        '<line x1="38" y1="36" x2="38" y2="54" stroke="#3F3D3A" stroke-width="2"/>' +
        '<line x1="56" y1="29" x2="56" y2="44" stroke="#3F3D3A" stroke-width="2"/>' +
        '<line x1="74" y1="23" x2="74" y2="34" stroke="#3F3D3A" stroke-width="2"/>' +
        '<line x1="94" y1="16" x2="94" y2="24" stroke="#181818" stroke-width="2.5"/>' +
        '<line x1="22" y1="50" x2="94" y2="24" stroke="#76716B" stroke-width="1.5"/>' +
      '</svg>';
    }

    return '<svg viewBox="0 0 120 76" fill="none" aria-hidden="true">' +
      '<rect x="16" y="14" width="88" height="48" fill="#F7F5F2" stroke="#181818" stroke-width="2.5"/>' +
      '<line x1="16" y1="14" x2="104" y2="62" stroke="#D62A1E" stroke-width="2"/>' +
      '<line x1="104" y1="14" x2="16" y2="62" stroke="#3F3D3A" stroke-width="2"/>' +
      '<rect x="52" y="30" width="16" height="16" fill="#FFFFFF" stroke="#181818" stroke-width="2"/>' +
    '</svg>';
  }

  /* ---------- Flat Vector Dimension Guide Sketch ---------- */
  function getDimensionDiagram(satuan, isVertical) {
    if (satuan === "m2" && isVertical) {
      return {
        svg: '<svg viewBox="0 0 140 82" fill="none" aria-hidden="true">' +
          '<rect x="26" y="14" width="84" height="44" fill="#FFFFFF" stroke="#181818" stroke-width="2"/>' +
          '<line x1="40" y1="14" x2="40" y2="58" stroke="#DDD9D3" stroke-width="1.5"/>' +
          '<line x1="54" y1="14" x2="54" y2="58" stroke="#DDD9D3" stroke-width="1.5"/>' +
          '<line x1="68" y1="14" x2="68" y2="58" stroke="#DDD9D3" stroke-width="1.5"/>' +
          '<line x1="82" y1="14" x2="82" y2="58" stroke="#DDD9D3" stroke-width="1.5"/>' +
          '<line x1="96" y1="14" x2="96" y2="58" stroke="#DDD9D3" stroke-width="1.5"/>' +
          '<path d="M26 68 H110" stroke="#D62A1E" stroke-width="2"/>' +
          '<path d="M26 64 V72 M110 64 V72" stroke="#D62A1E" stroke-width="2"/>' +
          '<path d="M16 14 V58" stroke="#181818" stroke-width="2"/>' +
          '<path d="M12 14 H20 M12 58 H20" stroke="#181818" stroke-width="2"/>' +
          '<text x="68" y="79" text-anchor="middle" fill="#A80F08" font-size="9" font-weight="700">PANJANG (m)</text>' +
          '<text x="118" y="39" fill="#181818" font-size="8.5" font-weight="700">TINGGI</text>' +
        '</svg>',
        caption: "Ukur lebar/panjang bukaan (kiri ke kanan) dan tinggi pagar/pintu (bawah ke atas)."
      };
    }

    if (satuan === "m2") {
      return {
        svg: '<svg viewBox="0 0 140 82" fill="none" aria-hidden="true">' +
          '<polygon points="28,22 106,12 122,48 44,58" fill="#FFFFFF" stroke="#181818" stroke-width="2"/>' +
          '<line x1="48" y1="19" x2="64" y2="55" stroke="#DDD9D3" stroke-width="1.5"/>' +
          '<line x1="68" y1="17" x2="84" y2="53" stroke="#DDD9D3" stroke-width="1.5"/>' +
          '<line x1="88" y1="14" x2="104" y2="50" stroke="#DDD9D3" stroke-width="1.5"/>' +
          '<path d="M44 66 L122 56" stroke="#D62A1E" stroke-width="2"/>' +
          '<path d="M22 25 L38 61" stroke="#181818" stroke-width="2"/>' +
          '<text x="86" y="77" text-anchor="middle" fill="#A80F08" font-size="9" font-weight="700">PANJANG (m)</text>' +
          '<text x="4" y="47" fill="#181818" font-size="8.5" font-weight="700">LEBAR</text>' +
        '</svg>',
        caption: "Ukur panjang dan lebar area atap yang ingin dinaungi kanopi (dalam meter)."
      };
    }

    if (satuan === "m1") {
      return {
        svg: '<svg viewBox="0 0 140 82" fill="none" aria-hidden="true">' +
          '<path d="M18 58 H42 V46 H66 V34 H90 V22 H122" stroke="#DDD9D3" stroke-width="2.5"/>' +
          '<line x1="22" y1="46" x2="118" y2="12" stroke="#181818" stroke-width="3"/>' +
          '<line x1="26" y1="54" x2="122" y2="20" stroke="#D62A1E" stroke-width="2" stroke-dasharray="4 3"/>' +
          '<text x="72" y="75" text-anchor="middle" fill="#A80F08" font-size="9" font-weight="700">PANJANG JALUR PEGANGAN (m)</text>' +
        '</svg>',
        caption: "Cukup ukur total panjang jalur pegangan tangga atau balkon (tinggi sudah standar 90-100 cm)."
      };
    }

    return {
      svg: '<svg viewBox="0 0 140 82" fill="none" aria-hidden="true">' +
        '<rect x="24" y="14" width="38" height="46" fill="#FFFFFF" stroke="#181818" stroke-width="2"/>' +
        '<line x1="36" y1="14" x2="36" y2="60" stroke="#D62A1E" stroke-width="1.5"/>' +
        '<line x1="50" y1="14" x2="50" y2="60" stroke="#D62A1E" stroke-width="1.5"/>' +
        '<rect x="78" y="14" width="38" height="46" fill="#FFFFFF" stroke="#181818" stroke-width="2"/>' +
        '<line x1="90" y1="14" x2="90" y2="60" stroke="#D62A1E" stroke-width="1.5"/>' +
        '<line x1="104" y1="14" x2="104" y2="60" stroke="#D62A1E" stroke-width="1.5"/>' +
        '<text x="70" y="75" text-anchor="middle" fill="#A80F08" font-size="9" font-weight="700">HITUNG JUMLAH UNIT / DAUN</text>' +
      '</svg>',
      caption: "Masukkan berapa jumlah unit atau daun jendela/pintu yang ingin dibuat."
    };
  }

  function getDimensionPresets(item) {
    var cat = String(item.kategori || "").toLowerCase();
    if (item.satuan === "m2") {
      if (cat.indexOf("harmonika") !== -1) {
        return [
          { label: "Ruko 1 pintu (3m x 2,5m)", p: "3", s: "2.5" },
          { label: "Garasi lebar (4m x 2,5m)", p: "4", s: "2.5" }
        ];
      }
      if (cat.indexOf("pagar") !== -1 || cat.indexOf("pintu") !== -1) {
        return [
          { label: "Rumah tipe 36/45 (4m x 1,5m)", p: "4", s: "1.5" },
          { label: "Rumah lebar (6m x 1,8m)", p: "6", s: "1.8" }
        ];
      }
      return [
        { label: "Carport 1 mobil (4m x 3m)", p: "4", s: "3" },
        { label: "Carport lebar (5m x 4m)", p: "5", s: "4" }
      ];
    }
    if (item.satuan === "m1") {
      return [
        { label: "Tangga 1 lantai (4,5m)", p: "4.5", s: "" },
        { label: "Balkon depan (6m)", p: "6", s: "" }
      ];
    }
    return [
      { label: "2 unit jendela", p: "2", s: "" },
      { label: "4 unit jendela", p: "4", s: "" }
    ];
  }

  /* ---------- Formatter & Helper ---------- */
  function formatRupiah(num) {
    var rounded = Math.round(Number(num) || 0);
    return "Rp " + rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  function formatRange(minVal, maxVal) {
    var lo = Math.round(Number(minVal) || 0);
    var hi = Math.round(Number(maxVal) || lo);
    if (hi <= lo) return formatRupiah(lo);
    return formatRupiah(lo) + " - " + formatRupiah(hi);
  }

  function formatNumberId(num) {
    var n = Number(num) || 0;
    var fixed = Math.round(n * 100) / 100;
    return fixed.toString().replace(".", ",");
  }

  function unitDisplay(unit) {
    if (unit === "m2") return "m²";
    if (unit === "m1") return "m lari";
    return "unit";
  }

  function parseDimension(val) {
    var raw = String(val || "").trim().replace(",", ".");
    if (!raw) return 0;
    var n = Number(raw);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function getWaNumber() {
    var fromSheet = priceData.settings && priceData.settings.WHATSAPP;
    var cleaned = String(fromSheet || DEFAULT_WA).replace(/\D+/g, "");
    return cleaned || "6287776363120";
  }

  function showFeedback(msg, isError) {
    if (!feedbackEl) return;
    feedbackEl.textContent = msg || "";
    feedbackEl.classList.toggle("is-error", Boolean(isError));
    feedbackEl.hidden = !msg;
  }

  function setFormError(msg) {
    if (!formError) return;
    formError.textContent = msg || "";
    formError.hidden = !msg;
  }

  function setPanelState(mode) {
    stateLoading.hidden = mode !== "loading";
    stateError.hidden = mode !== "error";
    stateEmpty.hidden = mode !== "empty";
    workbench.hidden = mode !== "ready";
  }

  function setBusy(busy) {
    activeFetch = busy;
    if (refreshBtn) {
      refreshBtn.disabled = busy;
      refreshBtn.setAttribute("aria-busy", busy ? "true" : "false");
    }
    if (retryBtn) {
      retryBtn.disabled = busy;
    }
  }

  /* ---------- Milestone Stepper ---------- */
  function updateMilestones(calc) {
    var hasCat = Boolean(selectedCategory);
    var hasModel = Boolean(getSelectedItem());
    var hasCalcOrCart = Boolean((calc && calc.valid) || cart.length > 0);

    function setStepState(stepEl, status) {
      if (!stepEl) return;
      stepEl.classList.remove("is-active", "is-done");
      if (status === "done") stepEl.classList.add("is-done");
      if (status === "active") stepEl.classList.add("is-active");
    }

    setStepState(stepItems[1], hasCat ? "done" : "active");
    setStepState(stepItems[2], hasModel ? "done" : (hasCat ? "active" : ""));
    setStepState(stepItems[3], hasCalcOrCart ? "done" : (hasModel ? "active" : ""));
    setStepState(stepItems[4], hasCalcOrCart ? "active" : "");
  }

  /* ---------- Cache ---------- */
  function readLocalCache() {
    try {
      var raw = window.localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.savedAt || !parsed.payload) return null;
      if (Date.now() - parsed.savedAt > CACHE_TTL) return null;
      return parsed.payload;
    } catch (e) {
      return null;
    }
  }

  function writeLocalCache(payload) {
    memoryCache = payload;
    try {
      window.localStorage.setItem(CACHE_KEY, JSON.stringify({
        savedAt: Date.now(),
        payload: payload
      }));
    } catch (e) {
      // Abaikan jika storage penuh
    }
  }

  function clearCache() {
    memoryCache = null;
    try {
      window.localStorage.removeItem(CACHE_KEY);
    } catch (e) {
      // Abaikan
    }
  }

  /* ---------- Data Fetching ---------- */
  function appendQuery(baseUrl, params) {
    var sep = baseUrl.indexOf("?") === -1 ? "?" : "&";
    return baseUrl + sep + params;
  }

  function fetchViaJsonp(apiUrl) {
    return new Promise(function (resolve, reject) {
      var cbName = "rizkyPriceCb_" + Date.now() + "_" + Math.floor(Math.random() * 10000);
      var script = document.createElement("script");
      var settled = false;
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("Waktu koneksi ke server harga habis. Silakan coba lagi."));
      }, 15000);

      function cleanup() {
        clearTimeout(timer);
        if (script.parentNode) script.parentNode.removeChild(script);
        try {
          delete window[cbName];
        } catch (e) {
          window[cbName] = undefined;
        }
      }

      window[cbName] = function (res) {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(res);
      };

      script.onerror = function () {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("Tidak dapat terhubung ke endpoint Google Apps Script."));
      };

      script.src = appendQuery(apiUrl, "action=prices&callback=" + encodeURIComponent(cbName));
      script.async = true;
      document.head.appendChild(script);
    });
  }

  function fetchFromGasApi(apiUrl) {
    var url = appendQuery(apiUrl, "action=prices");

    if (typeof window.fetch !== "function") {
      return fetchViaJsonp(apiUrl);
    }

    return new Promise(function (resolve, reject) {
      var controller = typeof window.AbortController === "function" ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (controller) controller.abort();
      }, 12000);

      var opts = { method: "GET", redirect: "follow" };
      if (controller) opts.signal = controller.signal;

      fetch(url, opts)
        .then(function (resp) {
          clearTimeout(timer);
          if (!resp.ok) throw new Error("Server mengembalikan status " + resp.status);
          return resp.json();
        })
        .then(resolve)
        .catch(function () {
          clearTimeout(timer);
          fetchViaJsonp(apiUrl).then(resolve).catch(reject);
        });
    });
  }

  function fetchFromGasScriptRun() {
    return new Promise(function (resolve, reject) {
      try {
        window.google.script.run
          .withSuccessHandler(resolve)
          .withFailureHandler(function (err) {
            reject(new Error(err && err.message ? err.message : "Gagal memanggil Apps Script."));
          })
          .getPriceDatabase();
      } catch (e) {
        reject(e);
      }
    });
  }

  function loadPriceData(forceRefresh) {
    if (activeFetch) return;

    if (!forceRefresh) {
      if (memoryCache) {
        applyPriceData(memoryCache);
        return;
      }
      var cached = readLocalCache();
      if (cached) {
        memoryCache = cached;
        applyPriceData(cached);
        return;
      }
    } else {
      clearCache();
    }

    var apiUrl = String(config.GAS_API_URL || "").trim();
    var hasGasRuntime = typeof window.google !== "undefined" && window.google.script && window.google.script.run;

    if (!hasGasRuntime && !apiUrl) {
      setPanelState("error");
      errorTitle.textContent = "Database harga belum dihubungkan";
      errorDesc.textContent = "Admin perlu mengisi URL Web App Google Apps Script pada file assets/js/config.js. Sementara itu, Anda tetap bisa konsultasi perkiraan biaya langsung via WhatsApp.";
      if (retryBtn) retryBtn.textContent = "Cek Ulang Koneksi";
      return;
    }

    setBusy(true);
    setPanelState("loading");
    showFeedback("", false);

    var promise = hasGasRuntime ? fetchFromGasScriptRun() : fetchFromGasApi(apiUrl);

    promise
      .then(function (response) {
        if (!response || response.ok !== true || !response.data) {
          throw new Error(response && response.message ? response.message : "Format data dari database tidak sesuai.");
        }
        writeLocalCache(response.data);
        applyPriceData(response.data);
        if (forceRefresh) {
          showFeedback("Daftar harga berhasil diperbarui dari Google Spreadsheet.", false);
        }
      })
      .catch(function (err) {
        setPanelState("error");
        errorTitle.textContent = "Gagal memuat daftar harga";
        errorDesc.textContent = (err && err.message ? err.message : "Terjadi gangguan koneksi.") + " Anda dapat mencoba lagi atau langsung berkonsultasi via WhatsApp.";
        if (retryBtn) retryBtn.textContent = "Coba Muat Ulang";
      })
      .finally(function () {
        setBusy(false);
      });
  }

  /* ---------- Render Visual Categories & Models inside Collapsible Dropdowns ---------- */
  function getUniqueCategories() {
    var counts = {};
    var list = [];
    priceData.items.forEach(function (item) {
      if (!counts[item.kategori]) {
        counts[item.kategori] = 0;
        list.push(item.kategori);
      }
      counts[item.kategori] += 1;
    });
    return list.map(function (cat) {
      return { name: cat, count: counts[cat] };
    });
  }

  function getSelectedItem() {
    for (var i = 0; i < priceData.items.length; i++) {
      if (priceData.items[i].kode === selectedItemKode) return priceData.items[i];
    }
    return null;
  }

  function renderCategories() {
    var cats = getUniqueCategories();
    if (!selectedCategory || !cats.some(function (c) { return c.name === selectedCategory; })) {
      selectedCategory = cats.length > 0 ? cats[0].name : "";
    }

    var activeCatObj = null;
    categoryGrid.innerHTML = "";
    cats.forEach(function (cat) {
      if (cat.name === selectedCategory) activeCatObj = cat;

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "est-cat-card" + (cat.name === selectedCategory ? " is-selected" : "");
      btn.setAttribute("data-category", cat.name);
      btn.setAttribute("aria-pressed", cat.name === selectedCategory ? "true" : "false");

      var art = document.createElement("span");
      art.className = "est-cat-card__art";
      art.innerHTML = getCategoryIllustrationSvg(cat.name);

      var title = document.createElement("span");
      title.className = "est-cat-card__name";
      title.textContent = cat.name;

      var count = document.createElement("span");
      count.className = "est-cat-card__count";
      count.textContent = cat.count + " pilihan model";

      btn.appendChild(art);
      btn.appendChild(title);
      btn.appendChild(count);
      categoryGrid.appendChild(btn);
    });

    if (activeCatObj) {
      if (catTriggerArt) catTriggerArt.innerHTML = getCategoryIllustrationSvg(activeCatObj.name);
      if (catTriggerTitle) catTriggerTitle.textContent = activeCatObj.name;
      if (catTriggerSub) catTriggerSub.textContent = activeCatObj.count + " pilihan model tersedia";
    }

    renderModels();
  }

  function renderModels() {
    var filtered = priceData.items.filter(function (it) { return it.kategori === selectedCategory; });
    var stillValid = filtered.some(function (it) { return it.kode === selectedItemKode; });
    if (!stillValid) {
      selectedItemKode = filtered.length > 0 ? filtered[0].kode : "";
    }

    modelGrid.innerHTML = "";
    filtered.forEach(function (it) {
      var isSelected = it.kode === selectedItemKode;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "est-model-card" + (isSelected ? " is-selected" : "");
      btn.setAttribute("data-kode", it.kode);
      btn.setAttribute("aria-pressed", isSelected ? "true" : "false");

      var top = document.createElement("span");
      top.className = "est-model-card__top";

      var nameEl = document.createElement("span");
      nameEl.className = "est-model-card__name";
      nameEl.textContent = it.nama;

      var rateEl = document.createElement("span");
      rateEl.className = "est-model-card__rate";
      rateEl.textContent = formatRange(it.hargaMin, it.hargaMax) + " / " + unitDisplay(it.satuan);

      top.appendChild(nameEl);
      top.appendChild(rateEl);

      var specEl = document.createElement("span");
      specEl.className = "est-model-card__spec";
      var specText = it.spesifikasi || "Pengerjaan custom sesuai kondisi lapangan.";
      if (it.minOrder > 1) {
        specText += " (Minimal hitung " + formatNumberId(it.minOrder) + " " + unitDisplay(it.satuan) + ")";
      }
      specEl.textContent = specText;

      btn.appendChild(top);
      btn.appendChild(specEl);
      modelGrid.appendChild(btn);
    });

    updateItemDetails();
    populateAddons();
    updateLiveSummary();
  }

  function updateItemDetails() {
    var item = getSelectedItem();
    if (!item) {
      if (selectedSummaryBar) selectedSummaryBar.hidden = true;
      return;
    }

    var rateLine = formatRange(item.hargaMin, item.hargaMax) + " / " + unitDisplay(item.satuan);
    if (item.minOrder > 1) {
      rateLine += " (min. " + formatNumberId(item.minOrder) + " " + unitDisplay(item.satuan) + ")";
    }

    if (modelTriggerTitle) modelTriggerTitle.textContent = item.nama;
    if (modelTriggerSub) modelTriggerSub.textContent = rateLine;

    if (selectedSummaryBar) selectedSummaryBar.hidden = false;
    itemSpec.textContent = item.spesifikasi || "Pengerjaan custom sesuai lokasi.";
    itemRate.textContent = rateLine;

    var catLower = String(item.kategori || "").toLowerCase();
    var isVertical = catLower.indexOf("pagar") !== -1 || catLower.indexOf("pintu") !== -1 || catLower.indexOf("harmonika") !== -1;

    var guide = getDimensionDiagram(item.satuan, isVertical);
    if (dimGuideDiagram) dimGuideDiagram.innerHTML = guide.svg;
    if (dimGuideCaption) dimGuideCaption.textContent = guide.caption;

    if (dimPresetsWrap) {
      dimPresetsWrap.innerHTML = "";
      var presets = getDimensionPresets(item);
      presets.forEach(function (pr) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "est-preset-btn";
        btn.setAttribute("data-p", pr.p);
        btn.setAttribute("data-s", pr.s);
        btn.textContent = pr.label;
        dimPresetsWrap.appendChild(btn);
      });
    }

    if (item.satuan === "m2") {
      dimGroupPrimary.hidden = false;
      dimGroupSecondary.hidden = false;
      dimLabelPrimary.textContent = isVertical ? "Panjang / Lebar bukaan" : "Panjang area";
      dimUnitPrimary.textContent = "meter";
      dimInputPrimary.step = "0.1";
      dimInputPrimary.min = "0.1";
      dimInputPrimary.placeholder = "Mis. 4";

      dimLabelSecondary.textContent = isVertical ? "Tinggi" : "Lebar area";
      dimUnitSecondary.textContent = "meter";
      dimInputSecondary.step = "0.1";
      dimInputSecondary.min = "0.1";
      dimInputSecondary.placeholder = isVertical ? "Mis. 1,5" : "Mis. 3";

      dimHelper.textContent = "Rumus luas (m²): " + dimLabelPrimary.textContent + " dikali " + dimLabelSecondary.textContent + ".";
    } else if (item.satuan === "m1") {
      dimGroupPrimary.hidden = false;
      dimGroupSecondary.hidden = true;
      dimLabelPrimary.textContent = "Panjang total jalur";
      dimUnitPrimary.textContent = "meter";
      dimInputPrimary.step = "0.1";
      dimInputPrimary.min = "0.1";
      dimInputPrimary.placeholder = "Mis. 5";
      dimHelper.textContent = "Rumus meter lari (m¹): panjang jalur pegangan dikali tarif per meter.";
    } else {
      dimGroupPrimary.hidden = false;
      dimGroupSecondary.hidden = true;
      dimLabelPrimary.textContent = "Jumlah";
      dimUnitPrimary.textContent = "unit";
      dimInputPrimary.step = "1";
      dimInputPrimary.min = "1";
      dimInputPrimary.placeholder = "Mis. 2";
      dimHelper.textContent = "Dihitung per unit atau per daun jendela/pintu.";
    }
  }

  function populateAddons() {
    var item = getSelectedItem();
    addonsList.innerHTML = "";
    if (!item || !priceData.addons || priceData.addons.length === 0) {
      addonsWrap.hidden = true;
      return;
    }

    var relevant = priceData.addons.filter(function (ad) {
      var target = String(ad.kategori || "SEMUA").trim().toLowerCase();
      return target === "semua" || target === String(item.kategori || "").trim().toLowerCase();
    });

    if (relevant.length === 0) {
      addonsWrap.hidden = true;
      return;
    }

    addonsWrap.hidden = false;
    relevant.forEach(function (ad) {
      var label = document.createElement("label");
      label.className = "est-addon";

      var input = document.createElement("input");
      input.type = "checkbox";
      input.value = ad.kode;
      input.className = "est-addon__check";
      input.addEventListener("change", function () {
        setFormError("");
        updateLiveSummary();
      });

      var textWrap = document.createElement("span");
      textWrap.className = "est-addon__text";

      var nameEl = document.createElement("span");
      nameEl.className = "est-addon__name";
      nameEl.textContent = ad.nama;

      var priceEl = document.createElement("span");
      priceEl.className = "est-addon__price";
      var suffix = ad.tipe === "per_satuan" ? " / " + unitDisplay(item.satuan) : " (biaya tetap)";
      priceEl.textContent = formatRange(ad.biayaMin, ad.biayaMax) + suffix;

      textWrap.appendChild(nameEl);
      textWrap.appendChild(priceEl);
      label.appendChild(input);
      label.appendChild(textWrap);
      addonsList.appendChild(label);
    });
  }

  function getSelectedAddons() {
    var checks = addonsList.querySelectorAll(".est-addon__check:checked");
    var codes = {};
    for (var i = 0; i < checks.length; i++) {
      codes[checks[i].value] = true;
    }
    return priceData.addons.filter(function (ad) { return Boolean(codes[ad.kode]); });
  }

  /* ---------- Kalkulasi ---------- */
  function calculateCurrent() {
    var item = getSelectedItem();
    if (!item) return null;

    var p = parseDimension(dimInputPrimary.value);
    var s = item.satuan === "m2" ? parseDimension(dimInputSecondary.value) : 1;

    if (p <= 0 || (item.satuan === "m2" && s <= 0)) {
      return { valid: false, item: item };
    }

    var rawVolume = item.satuan === "m2" ? (p * s) : p;
    var appliedMin = rawVolume < item.minOrder;
    var billedVolume = appliedMin ? item.minOrder : rawVolume;

    var baseMin = billedVolume * item.hargaMin;
    var baseMax = billedVolume * item.hargaMax;

    var selectedAddons = getSelectedAddons();
    var addonMin = 0;
    var addonMax = 0;
    var addonLines = [];

    selectedAddons.forEach(function (ad) {
      var factor = ad.tipe === "per_satuan" ? billedVolume : 1;
      var aMin = ad.biayaMin * factor;
      var aMax = ad.biayaMax * factor;
      addonMin += aMin;
      addonMax += aMax;
      addonLines.push({
        nama: ad.nama,
        min: aMin,
        max: aMax
      });
    });

    var sizeText = "";
    if (item.satuan === "m2") {
      sizeText = formatNumberId(p) + " m x " + formatNumberId(s) + " m";
    } else if (item.satuan === "m1") {
      sizeText = formatNumberId(p) + " m";
    } else {
      sizeText = formatNumberId(p) + " unit";
    }

    return {
      valid: true,
      item: item,
      sizeText: sizeText,
      rawVolume: rawVolume,
      billedVolume: billedVolume,
      appliedMin: appliedMin,
      baseMin: baseMin,
      baseMax: baseMax,
      addons: addonLines,
      addonMin: addonMin,
      addonMax: addonMax,
      totalMin: baseMin + addonMin,
      totalMax: baseMax + addonMax
    };
  }

  function updateTotalsDisplay(liveCalc) {
    var sumMin = 0;
    var sumMax = 0;
    var hasCart = cart.length > 0;

    if (hasCart) {
      cart.forEach(function (entry) {
        sumMin += entry.totalMin;
        sumMax += entry.totalMax;
      });
      summaryTitle.textContent = "Ringkasan estimasi (" + cart.length + " item)";
    } else if (liveCalc && liveCalc.valid) {
      sumMin = liveCalc.totalMin;
      sumMax = liveCalc.totalMax;
      summaryTitle.textContent = "Ringkasan estimasi";
    } else {
      summaryTitle.textContent = "Ringkasan estimasi";
    }

    if (sumMin > 0 || sumMax > 0) {
      totalValue.textContent = formatRange(sumMin, sumMax);
      waSendBtn.disabled = false;
    } else {
      totalValue.textContent = "Belum ada hitungan";
      waSendBtn.disabled = true;
    }
  }

  function updateLiveSummary() {
    var calc = calculateCurrent();
    var hasCart = cart.length > 0;

    if (calc && calc.valid) {
      summaryEmpty.hidden = true;
      summaryLive.hidden = false;
      liveLabel.textContent = calc.item.nama + " (" + calc.sizeText + ")";
      liveVolume.textContent = formatNumberId(calc.billedVolume) + " " + unitDisplay(calc.item.satuan);

      if (calc.appliedMin) {
        liveMinNote.hidden = false;
        liveMinNote.textContent = "Ukuran terukur " + formatNumberId(calc.rawVolume) + " " + unitDisplay(calc.item.satuan) + ", berlaku minimal hitung " + formatNumberId(calc.item.minOrder) + " " + unitDisplay(calc.item.satuan) + ".";
      } else {
        liveMinNote.hidden = true;
      }

      liveBaseCost.textContent = formatRange(calc.baseMin, calc.baseMax);

      if (calc.addons.length > 0) {
        liveAddonRow.hidden = false;
        liveAddonCost.textContent = formatRange(calc.addonMin, calc.addonMax);
      } else {
        liveAddonRow.hidden = true;
      }
    } else {
      summaryLive.hidden = true;
      summaryEmpty.hidden = hasCart;
    }

    updateTotalsDisplay(calc);
    updateMilestones(calc);
  }

  function renderCart() {
    cartList.innerHTML = "";
    if (cart.length === 0) {
      cartWrap.hidden = true;
      updateLiveSummary();
      return;
    }

    cartWrap.hidden = false;
    cart.forEach(function (entry) {
      var li = document.createElement("li");
      li.className = "est-cart__item";

      var info = document.createElement("div");
      info.className = "est-cart__info";

      var title = document.createElement("p");
      title.className = "est-cart__name";
      title.textContent = entry.item.nama;

      var meta = document.createElement("p");
      meta.className = "est-cart__meta";
      var metaText = entry.sizeText + " (" + formatNumberId(entry.billedVolume) + " " + unitDisplay(entry.item.satuan) + ")";
      if (entry.addons.length > 0) {
        metaText += " + " + entry.addons.length + " tambahan";
      }
      meta.textContent = metaText;

      var price = document.createElement("p");
      price.className = "est-cart__price";
      price.textContent = formatRange(entry.totalMin, entry.totalMax);

      info.appendChild(title);
      info.appendChild(meta);
      info.appendChild(price);

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "est-cart__remove";
      delBtn.setAttribute("data-id", String(entry.id));
      delBtn.setAttribute("aria-label", "Hapus " + entry.item.nama + " dari daftar estimasi");
      delBtn.textContent = "Hapus";

      li.appendChild(info);
      li.appendChild(delBtn);
      cartList.appendChild(li);
    });

    updateLiveSummary();
  }

  function applyPriceData(data) {
    priceData = {
      items: Array.isArray(data.items) ? data.items : [],
      addons: Array.isArray(data.addons) ? data.addons : [],
      settings: data.settings || {},
      updatedAt: data.updatedAt || ""
    };

    if (priceData.items.length === 0) {
      setPanelState("empty");
      return;
    }

    setPanelState("ready");

    if (updatedInfo) {
      var versi = priceData.settings.VERSI_HARGA;
      if (versi) {
        updatedInfo.textContent = "Tarif diperbarui: " + versi;
      } else if (priceData.updatedAt) {
        updatedInfo.textContent = "Data disinkronkan: " + priceData.updatedAt;
      } else {
        updatedInfo.textContent = "Terhubung ke database harga";
      }
    }

    if (disclaimerText && priceData.settings.CATATAN_ESTIMASI) {
      disclaimerText.textContent = priceData.settings.CATATAN_ESTIMASI;
    }

    renderCategories();
    renderCart();
  }

  /* ---------- WhatsApp Message Builder ---------- */
  function buildWhatsappUrl() {
    var entries = cart.length > 0 ? cart.slice() : [];
    var current = calculateCurrent();
    if (entries.length === 0 && current && current.valid) {
      entries.push(current);
    }
    if (entries.length === 0) return "";

    var lines = [];
    lines.push("Halo Rizky Abadi, saya sudah mencoba simulasi estimasi di website dengan rincian berikut:");
    lines.push("");

    var grandMin = 0;
    var grandMax = 0;

    entries.forEach(function (en, idx) {
      grandMin += en.totalMin;
      grandMax += en.totalMax;
      var prefix = entries.length > 1 ? (idx + 1) + ". " : "- ";
      lines.push(prefix + en.item.nama + " (" + en.item.kategori + ")");
      lines.push("   Ukuran: " + en.sizeText + " (volume hitung: " + formatNumberId(en.billedVolume) + " " + unitDisplay(en.item.satuan) + ")");
      if (en.appliedMin) {
        lines.push("   Catatan: berlaku minimal order " + formatNumberId(en.item.minOrder) + " " + unitDisplay(en.item.satuan));
      }
      if (en.addons.length > 0) {
        var addonNames = en.addons.map(function (a) { return a.nama; }).join(", ");
        lines.push("   Tambahan: " + addonNames);
      }
      lines.push("   Estimasi: " + formatRange(en.totalMin, en.totalMax));
    });

    lines.push("");
    lines.push("Total estimasi awal: " + formatRange(grandMin, grandMax));
    lines.push("Mohon info ketersediaan jadwal survei dan penawaran resminya. Terima kasih.");

    var encoded = encodeURIComponent(lines.join("\n"));
    return "https://wa.me/" + getWaNumber() + "?text=" + encoded;
  }

  /* ---------- Event Delegation & Binding ---------- */
  categoryGrid.addEventListener("click", function (e) {
    var card = e.target.closest(".est-cat-card");
    if (!card) return;
    selectedCategory = card.getAttribute("data-category") || "";
    setFormError("");
    showFeedback("", false);
    renderCategories();
    setDropdownOpen(catTrigger, catPanel, false);
  });

  modelGrid.addEventListener("click", function (e) {
    var card = e.target.closest(".est-model-card");
    if (!card) return;
    selectedItemKode = card.getAttribute("data-kode") || "";
    setFormError("");
    showFeedback("", false);
    renderModels();
    setDropdownOpen(modelTrigger, modelPanel, false);
  });

  if (dimPresetsWrap) {
    dimPresetsWrap.addEventListener("click", function (e) {
      var btn = e.target.closest(".est-preset-btn");
      if (!btn) return;
      dimInputPrimary.value = btn.getAttribute("data-p") || "";
      dimInputSecondary.value = btn.getAttribute("data-s") || "";
      setFormError("");
      updateLiveSummary();
    });
  }

  dimInputPrimary.addEventListener("input", function () {
    setFormError("");
    updateLiveSummary();
  });

  dimInputSecondary.addEventListener("input", function () {
    setFormError("");
    updateLiveSummary();
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    addItemBtn.click();
  });

  addItemBtn.addEventListener("click", function () {
    var calc = calculateCurrent();
    if (!calc || !calc.valid) {
      setFormError("Lengkapi ukuran terlebih dahulu (angka lebih besar dari 0), atau pilih salah satu contoh ukuran.");
      dimInputPrimary.focus();
      return;
    }

    calc.id = cartSeq++;
    cart.push(calc);
    setFormError("");
    dimInputPrimary.value = "";
    dimInputSecondary.value = "";
    var checks = addonsList.querySelectorAll(".est-addon__check");
    for (var i = 0; i < checks.length; i++) checks[i].checked = false;

    renderCart();
    showFeedback(calc.item.nama + " ditambahkan ke daftar estimasi.", false);
  });

  resetBtn.addEventListener("click", function () {
    dimInputPrimary.value = "";
    dimInputSecondary.value = "";
    var checks = addonsList.querySelectorAll(".est-addon__check");
    for (var i = 0; i < checks.length; i++) checks[i].checked = false;
    setFormError("");
    showFeedback("", false);
    updateLiveSummary();
  });

  cartList.addEventListener("click", function (e) {
    var btn = e.target.closest(".est-cart__remove");
    if (!btn) return;
    var targetId = Number(btn.getAttribute("data-id"));
    cart = cart.filter(function (entry) { return entry.id !== targetId; });
    renderCart();
    showFeedback("Item dihapus dari daftar estimasi.", false);
  });

  clearCartBtn.addEventListener("click", function () {
    cart = [];
    renderCart();
    showFeedback("Daftar estimasi dikosongkan.", false);
  });

  waSendBtn.addEventListener("click", function () {
    var url = buildWhatsappUrl();
    if (!url) {
      setFormError("Masukkan ukuran atau tambahkan minimal 1 item terlebih dahulu.");
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  });

  if (refreshBtn) {
    refreshBtn.addEventListener("click", function () {
      hasLoadedOnce = true;
      loadPriceData(true);
    });
  }

  if (retryBtn) {
    retryBtn.addEventListener("click", function () {
      hasLoadedOnce = true;
      loadPriceData(true);
    });
  }

  // Kondisi awal tertutup; buka otomatis jika URL langsung mengarah ke #estimasi
  if (window.location.hash === "#estimasi") {
    setMainEstimatorOpen(true);
  }
})();
