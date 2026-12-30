/**
 * RIZKY ABADI - Backend API Harga & Estimasi (Google Apps Script)
 *
 * Arsitektur Hybrid (Rekomendasi untuk Hosting Rumahweb):
 * - Frontend HTML/CSS/JS & aset gambar per section dihosting di Rumahweb.
 * - File code.gs + setup.gs ini di-deploy sebagai Web App API di Google Apps Script.
 * - Mendukung output JSON standar dan JSONP (?action=prices&callback=fn) agar bebas
 *   kendala CORS saat dipanggil dari domain Rumahweb.
 * - Tetap kompatibel jika suatu saat dijalankan langsung melalui HtmlService Apps Script.
 */

var COL_HARGA = {
  KODE: 0,        // Kolom A
  KATEGORI: 1,    // Kolom B
  NAMA: 2,        // Kolom C
  SPESIFIKASI: 3, // Kolom D
  SATUAN: 4,      // Kolom E (m2 | m1 | unit)
  HARGA_MIN: 5,   // Kolom F
  HARGA_MAX: 6,   // Kolom G
  MIN_ORDER: 7,   // Kolom H
  AKTIF: 8,       // Kolom I (YA | TIDAK)
  CATATAN: 9      // Kolom J
};

var COL_TAMBAHAN = {
  KODE: 0,        // Kolom A
  NAMA: 1,        // Kolom B
  TIPE: 2,        // Kolom C (per_satuan | tetap)
  BIAYA_MIN: 3,   // Kolom D
  BIAYA_MAX: 4,   // Kolom E
  KATEGORI: 5,    // Kolom F (SEMUA atau nama kategori)
  AKTIF: 6,       // Kolom G (YA | TIDAK)
  CATATAN: 7      // Kolom H
};

var COL_PENGATURAN = {
  KUNCI: 0,       // Kolom A
  NILAI: 1,       // Kolom B
  KETERANGAN: 2   // Kolom C
};

/**
 * Parser angka aman (anti-NaN) untuk nilai Rupiah atau desimal format lokal Indonesia.
 * Contoh: "Rp 450.000" -> 450000, "1,5" -> 1.5, 6 -> 6.
 */
function parseNumberSafe_(raw) {
  if (typeof raw === 'number') {
    return isFinite(raw) ? raw : 0;
  }
  if (raw === null || raw === undefined) {
    return 0;
  }
  var cleaned = String(raw).trim();
  if (!cleaned) {
    return 0;
  }
  // Hapus simbol mata uang & spasi
  cleaned = cleaned.replace(/rp/gi, '').replace(/\s+/g, '');
  // Jika ada titik dan koma sekaligus, asumsikan format Indonesia: 1.250.000,50
  if (cleaned.indexOf('.') !== -1 && cleaned.indexOf(',') !== -1) {
    cleaned = cleaned.replace(/\./g, '').replace(/,/g, '.');
  } else if (cleaned.indexOf('.') !== -1) {
    // Jika pola ribuan (mis. 450.000 atau 1.200.000), hapus titik
    if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
      cleaned = cleaned.replace(/\./g, '');
    }
  } else if (cleaned.indexOf(',') !== -1) {
    if (/^-?\d{1,3}(,\d{3})+$/.test(cleaned)) {
      cleaned = cleaned.replace(/,/g, '');
    } else {
      cleaned = cleaned.replace(/,/g, '.');
    }
  }
  var num = Number(cleaned);
  return isFinite(num) ? num : 0;
}

function isRowActive_(flag) {
  var val = String(flag || '').trim().toUpperCase();
  return val === 'YA' || val === 'YES' || val === 'TRUE' || val === '1' || val === 'AKTIF';
}

function normalizeUnit_(unitRaw) {
  var val = String(unitRaw || '').trim().toLowerCase();
  if (val === 'm2' || val === 'm²' || val === 'meter persegi') return 'm2';
  if (val === 'm1' || val === 'm¹' || val === 'm' || val === 'meter lari') return 'm1';
  return 'unit';
}

function normalizeAddonType_(typeRaw) {
  var val = String(typeRaw || '').trim().toLowerCase();
  if (val === 'per_satuan' || val === 'per satuan' || val === 'satuan' || val === 'per_meter') {
    return 'per_satuan';
  }
  return 'tetap';
}

function safeSpreadsheet_() {
  if (typeof getTargetSpreadsheet_ === 'function') {
    return getTargetSpreadsheet_();
  }
  var props = PropertiesService.getScriptProperties();
  var sheetId = props.getProperty('SPREADSHEET_ID');
  if (sheetId) return SpreadsheetApp.openById(sheetId);
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  throw new Error('Spreadsheet belum terhubung. Pastikan setup.gs ada di project Apps Script.');
}

function buildJsonResponse_(payload, callbackName) {
  var jsonText = JSON.stringify(payload);
  var cb = callbackName ? String(callbackName).trim() : '';

  // Validasi nama fungsi JSONP ketat agar aman dari injeksi script
  if (cb && /^[a-zA-Z_$][0-9a-zA-Z_$.]{0,60}$/.test(cb)) {
    return ContentService
      .createTextOutput(cb + '(' + jsonText + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return ContentService
    .createTextOutput(jsonText)
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Fungsi publik untuk mengambil seluruh data harga, opsi tambahan, dan pengaturan.
 * Dapat dipanggil baik lewat doGet() API maupun google.script.run.getPriceDatabase().
 */
function getPriceDatabase() {
  try {
    var ss = safeSpreadsheet_();
    var sheetHarga = ss.getSheetByName('DaftarHarga');
    var sheetTambahan = ss.getSheetByName('OpsiTambahan');
    var sheetPengaturan = ss.getSheetByName('Pengaturan');

    if (!sheetHarga) {
      throw new Error('Tab DaftarHarga belum ditemukan. Jalankan fungsi setupDatabase() terlebih dahulu.');
    }

    // 1. Baca DaftarHarga (indeks kolom, tanpa ketergantungan teks header)
    var items = [];
    var hargaLastRow = sheetHarga.getLastRow();
    if (hargaLastRow >= 2) {
      var hargaCols = Math.max(sheetHarga.getLastColumn(), 10);
      var displayRows = sheetHarga.getRange(2, 1, hargaLastRow - 1, hargaCols).getDisplayValues();
      var valueRows = sheetHarga.getRange(2, 1, hargaLastRow - 1, hargaCols).getValues();

      for (var i = 0; i < displayRows.length; i++) {
        var rowD = displayRows[i];
        var rowV = valueRows[i];
        var kode = String(rowD[COL_HARGA.KODE] || '').trim();
        var nama = String(rowD[COL_HARGA.NAMA] || '').trim();
        var kategori = String(rowD[COL_HARGA.KATEGORI] || '').trim();

        if (!kode && !nama) continue;
        if (!isRowActive_(rowD[COL_HARGA.AKTIF])) continue;

        var hMin = parseNumberSafe_(rowV[COL_HARGA.HARGA_MIN]);
        var hMax = parseNumberSafe_(rowV[COL_HARGA.HARGA_MAX]);
        if (hMin <= 0 && hMax > 0) hMin = hMax;
        if (hMax < hMin) hMax = hMin;

        var minOrder = parseNumberSafe_(rowV[COL_HARGA.MIN_ORDER]);
        if (minOrder < 1) minOrder = 1;

        items.push({
          kode: kode,
          kategori: kategori || 'Lainnya',
          nama: nama,
          spesifikasi: String(rowD[COL_HARGA.SPESIFIKASI] || '').trim(),
          satuan: normalizeUnit_(rowD[COL_HARGA.SATUAN]),
          hargaMin: Math.round(hMin),
          hargaMax: Math.round(hMax),
          minOrder: minOrder,
          catatan: String(rowD[COL_HARGA.CATATAN] || '').trim()
        });
      }
    }

    // 2. Baca OpsiTambahan
    var addons = [];
    if (sheetTambahan && sheetTambahan.getLastRow() >= 2) {
      var addCols = Math.max(sheetTambahan.getLastColumn(), 8);
      var addD = sheetTambahan.getRange(2, 1, sheetTambahan.getLastRow() - 1, addCols).getDisplayValues();
      var addV = sheetTambahan.getRange(2, 1, sheetTambahan.getLastRow() - 1, addCols).getValues();

      for (var j = 0; j < addD.length; j++) {
        var rD = addD[j];
        var rV = addV[j];
        var aKode = String(rD[COL_TAMBAHAN.KODE] || '').trim();
        var aNama = String(rD[COL_TAMBAHAN.NAMA] || '').trim();
        if (!aKode && !aNama) continue;
        if (!isRowActive_(rD[COL_TAMBAHAN.AKTIF])) continue;

        var bMin = parseNumberSafe_(rV[COL_TAMBAHAN.BIAYA_MIN]);
        var bMax = parseNumberSafe_(rV[COL_TAMBAHAN.BIAYA_MAX]);
        if (bMin <= 0 && bMax > 0) bMin = bMax;
        if (bMax < bMin) bMax = bMin;

        addons.push({
          kode: aKode,
          nama: aNama,
          tipe: normalizeAddonType_(rD[COL_TAMBAHAN.TIPE]),
          biayaMin: Math.round(bMin),
          biayaMax: Math.round(bMax),
          kategori: String(rD[COL_TAMBAHAN.KATEGORI] || 'SEMUA').trim(),
          catatan: String(rD[COL_TAMBAHAN.CATATAN] || '').trim()
        });
      }
    }

    // 3. Baca Pengaturan
    var settings = {};
    if (sheetPengaturan && sheetPengaturan.getLastRow() >= 2) {
      var setRows = sheetPengaturan.getRange(2, 1, sheetPengaturan.getLastRow() - 1, 3).getDisplayValues();
      for (var k = 0; k < setRows.length; k++) {
        var key = String(setRows[k][COL_PENGATURAN.KUNCI] || '').trim().toUpperCase();
        var val = String(setRows[k][COL_PENGATURAN.NILAI] || '').trim();
        if (key) {
          settings[key] = val;
        }
      }
    }

    var updatedAt = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');

    return {
      ok: true,
      data: {
        items: items,
        addons: addons,
        settings: settings,
        updatedAt: updatedAt
      }
    };
  } catch (err) {
    return {
      ok: false,
      message: err && err.message ? String(err.message) : 'Gagal membaca database harga.'
    };
  }
}

/**
 * Entry point Web App Google Apps Script.
 * - ?action=prices -> mengembalikan JSON/JSONP daftar harga & opsi tambahan.
 * - Tanpa parameter -> jika ada file HTML 'index' di Apps Script, tampilkan dengan
 *   viewport meta tag & XFrameOptionsMode.ALLOWALL; jika tidak, tampilkan status JSON API.
 */
function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  var action = String(params.action || '').trim().toLowerCase();
  var callback = params.callback || '';

  if (action === 'prices' || action === 'harga') {
    return buildJsonResponse_(getPriceDatabase(), callback);
  }

  // Jika proyek Apps Script memang diunggah bersama file index.html
  if (!action) {
    try {
      return HtmlService.createTemplateFromFile('index')
        .evaluate()
        .setTitle('Rizky Abadi - Spesialis Pagar, Kanopi & Metalworks')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
        .addMetaTag('viewport', 'width=device-width, initial-scale=1');
    } catch (templateErr) {
      // Mode API-only untuk hosting Rumahweb
      return buildJsonResponse_({
        ok: true,
        service: 'Rizky Abadi Price API',
        usage: 'Gunakan parameter ?action=prices untuk mengambil database harga.',
        timestamp: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss')
      }, callback);
    }
  }

  return buildJsonResponse_({
    ok: false,
    message: 'Parameter action tidak dikenali. Gunakan ?action=prices'
  }, callback);
}
