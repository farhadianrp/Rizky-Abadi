(function () {
  "use strict";

  var CACHE_KEY = "rizky_abadi_price_cache_v1";
  var config = window.RIZKY_CONFIG || {};
  var DEFAULT_WA = String(config.WHATSAPP_NUMBER || "628123542753").replace(/\D+/g, "");
  var CACHE_TTL = Number(config.CACHE_TTL_MS) > 0 ? Number(config.CACHE_TTL_MS) : 5 * 60 * 1000;

  var root = document.getElementById("estimasi");
  if (!root) return;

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
  var categorySelect = document.getElementById("estCategory");
  var itemSelect = document.getElementById("estItem");
  var itemSpec = document.getElementById("estItemSpec");
  var itemRate = document.getElementById("estItemRate");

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

  // Ringkasan kanan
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
  var cart = [];
  var cartSeq = 1;
  var activeFetch = false;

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
    return cleaned || "628123542753";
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
      // Abaikan jika storage penuh atau diblokir browser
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

  /* ---------- Data Fetching (GAS native / Fetch JSON / JSONP fallback) ---------- */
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
          // Fallback JSONP apabila GAS Web App diblokir kebijakan CORS browser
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

  /* ---------- Render Dropdown & Form ---------- */
  function getUniqueCategories() {
    var seen = {};
    var list = [];
    priceData.items.forEach(function (item) {
      if (!seen[item.kategori]) {
        seen[item.kategori] = true;
        list.push(item.kategori);
      }
    });
    return list;
  }

  function getSelectedItem() {
    var kode = itemSelect.value;
    for (var i = 0; i < priceData.items.length; i++) {
      if (priceData.items[i].kode === kode) return priceData.items[i];
    }
    return null;
  }

  function populateCategories() {
    var prev = categorySelect.value;
    var cats = getUniqueCategories();
    categorySelect.innerHTML = "";
    cats.forEach(function (cat) {
      var opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      categorySelect.appendChild(opt);
    });
    if (prev && cats.indexOf(prev) !== -1) {
      categorySelect.value = prev;
    }
    populateItems();
  }

  function populateItems() {
    var cat = categorySelect.value;
    var prevItem = itemSelect.value;
    var filtered = priceData.items.filter(function (it) { return it.kategori === cat; });

    itemSelect.innerHTML = "";
    filtered.forEach(function (it) {
      var opt = document.createElement("option");
      opt.value = it.kode;
      opt.textContent = it.nama;
      itemSelect.appendChild(opt);
    });

    if (prevItem) {
      var exists = filtered.some(function (it) { return it.kode === prevItem; });
      if (exists) itemSelect.value = prevItem;
    }

    updateItemDetails();
    populateAddons();
    updateLiveSummary();
  }

  function updateItemDetails() {
    var item = getSelectedItem();
    if (!item) {
      itemSpec.textContent = "";
      itemRate.textContent = "";
      return;
    }

    itemSpec.textContent = item.spesifikasi || "Pengerjaan custom sesuai kondisi lokasi.";
    var rateLine = formatRange(item.hargaMin, item.hargaMax) + " / " + unitDisplay(item.satuan);
    if (item.minOrder > 1) {
      rateLine += " (min. " + formatNumberId(item.minOrder) + " " + unitDisplay(item.satuan) + ")";
    }
    itemRate.textContent = rateLine;

    var catLower = String(item.kategori || "").toLowerCase();
    var isVertical = catLower.indexOf("pagar") !== -1 || catLower.indexOf("pintu") !== -1 || catLower.indexOf("harmonika") !== -1;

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

      dimHelper.textContent = "Dihitung per meter persegi (m²): " + dimLabelPrimary.textContent + " dikali " + dimLabelSecondary.textContent + ".";
    } else if (item.satuan === "m1") {
      dimGroupPrimary.hidden = false;
      dimGroupSecondary.hidden = true;
      dimLabelPrimary.textContent = "Panjang total jalur";
      dimUnitPrimary.textContent = "meter";
      dimInputPrimary.step = "0.1";
      dimInputPrimary.min = "0.1";
      dimInputPrimary.placeholder = "Mis. 5";
      dimHelper.textContent = "Dihitung per meter lari (m¹) mengikuti panjang pegangan atau jalur.";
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
      summaryTitle.textContent = "Total estimasi (" + cart.length + " item)";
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

    populateCategories();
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

  /* ---------- Event Binding ---------- */
  categorySelect.addEventListener("change", function () {
    setFormError("");
    showFeedback("", false);
    populateItems();
  });

  itemSelect.addEventListener("change", function () {
    setFormError("");
    showFeedback("", false);
    updateItemDetails();
    populateAddons();
    updateLiveSummary();
  });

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
      setFormError("Lengkapi ukuran terlebih dahulu (angka lebih besar dari 0).");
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
      loadPriceData(true);
    });
  }

  if (retryBtn) {
    retryBtn.addEventListener("click", function () {
      loadPriceData(true);
    });
  }

  // Mulai muat data harga dari cache atau backend
  loadPriceData(false);
})();
