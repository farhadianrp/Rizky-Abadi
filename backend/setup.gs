/**
 * RIZKY ABADI - Database Setup & Safe Migration (Google Apps Script)
 *
 * Cara pakai:
 * 1. Buat Google Spreadsheet baru.
 * 2. Buka menu Ekstensi > Apps Script.
 * 3. Buat file setup.gs dan code.gs, lalu salin isi masing-masing file.
 * 4. Jalankan fungsi setupDatabase() satu kali dan berikan izin akses.
 *
 * Catatan:
 * - Nama tab sengaja TIDAK memakai karakter underscore (_) sesuai standar ZettBOT.
 * - Aman dijalankan berulang kali (Safe Migrate): tidak menghapus atau menimpa data pengguna.
 * - Data contoh awal hanya diisi jika sheet benar-benar kosong.
 */

var SHEET_NAMES = {
  HARGA: 'DaftarHarga',
  TAMBAHAN: 'OpsiTambahan',
  PENGATURAN: 'Pengaturan'
};

var HEADERS_HARGA = [
  'Kode',
  'Kategori',
  'Nama Item',
  'Spesifikasi Singkat',
  'Satuan',
  'Harga Min',
  'Harga Max',
  'Minimal Order',
  'Aktif',
  'Catatan'
];

var HEADERS_TAMBAHAN = [
  'Kode',
  'Nama Opsi',
  'Tipe Hitung',
  'Biaya Min',
  'Biaya Max',
  'Berlaku Untuk Kategori',
  'Aktif',
  'Catatan'
];

var HEADERS_PENGATURAN = [
  'Kunci',
  'Nilai',
  'Keterangan'
];

/**
 * Mengambil Spreadsheet target:
 * Prioritas 1: Script Property 'SPREADSHEET_ID' (jika menggunakan standalone GAS)
 * Prioritas 2: Active Spreadsheet (jika script terpasang langsung di Google Sheets)
 */
function getTargetSpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var sheetId = props.getProperty('SPREADSHEET_ID');
  if (sheetId) {
    return SpreadsheetApp.openById(sheetId);
  }
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    return active;
  }
  throw new Error('Spreadsheet belum terhubung. Pasang script di dalam Google Sheets atau isi Script Property SPREADSHEET_ID.');
}

/**
 * Helper Safe Migration: memastikan tab tersedia dan header baru ditambahkan di kanan
 * tanpa menggeser atau menghapus data lama.
 */
function ensureSheetWithHeaders_(ss, sheetName, headers) {
  var sheet = ss.getSheetByName(sheetName);
  var isNew = false;

  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    isNew = true;
  }

  var lastCol = sheet.getLastColumn();
  var lastRow = sheet.getLastRow();

  if (lastRow === 0 || lastCol === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    styleHeaderRow_(sheet, headers.length);
    return { sheet: sheet, isEmptyData: true, isNew: isNew };
  }

  // Cek apakah ada header baru yang perlu ditambahkan di sisi paling kanan
  var existingCols = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  if (headers.length > existingCols.length) {
    var missingHeaders = headers.slice(existingCols.length);
    sheet.getRange(1, existingCols.length + 1, 1, missingHeaders.length).setValues([missingHeaders]);
    styleHeaderRow_(sheet, headers.length);
  }

  return { sheet: sheet, isEmptyData: lastRow < 2, isNew: isNew };
}

function styleHeaderRow_(sheet, colCount) {
  var range = sheet.getRange(1, 1, 1, colCount);
  range.setBackground('#181818');
  range.setFontColor('#FFFFFF');
  range.setFontWeight('bold');
  range.setVerticalAlignment('middle');
  sheet.setRowHeight(1, 32);
}

/**
 * Inisialisasi / Safe Migrate seluruh tab database harga.
 * Aman dijalankan ulang kapan saja.
 */
function setupDatabase() {
  var ss = getTargetSpreadsheet_();
  var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');

  // 1. Tab DaftarHarga
  var hargaMeta = ensureSheetWithHeaders_(ss, SHEET_NAMES.HARGA, HEADERS_HARGA);
  if (hargaMeta.isEmptyData) {
    var sampleHarga = [
      ['PGR-01', 'Pagar & Pintu', 'Pagar Minimalis Hollow Standar', 'Rangka hollow galvanis, jarak jeruji standar', 'm2', 425000, 550000, 1, 'YA', '[CONTOH AWAL - SESUAIKAN] Harga per m2 (Panjang x Tinggi)'],
      ['PGR-02', 'Pagar & Pintu', 'Pagar / Pintu Panel WPC', 'Rangka besi hollow hitam dengan isian panel WPC motif kayu', 'm2', 650000, 850000, 1, 'YA', '[CONTOH AWAL - SESUAIKAN] Harga per m2 (Panjang x Tinggi)'],
      ['PGR-03', 'Pagar & Pintu', 'Pintu Dorong / Lipat Resplang', 'Rangka besi hollow galvanis kombinasi plat atau lisplang', 'm2', 500000, 750000, 1, 'YA', '[CONTOH AWAL - SESUAIKAN] Harga per m2 (Panjang x Tinggi)'],
      ['PGR-04', 'Pagar & Pintu', 'Pagar Besi Tempa / Klasik', 'Besi nako/tempa dengan ornamen klasik custom', 'm2', 750000, 1300000, 1, 'YA', '[CONTOH AWAL - SESUAIKAN] Harga per m2 (Panjang x Tinggi)'],
      ['KNP-01', 'Kanopi', 'Kanopi Spandek / Galvalum', 'Rangka hollow galvanis 4x6 dengan atap spandek/galvalum', 'm2', 450000, 600000, 1, 'YA', '[CONTOH AWAL - SESUAIKAN] Harga per m2 (Panjang x Lebar)'],
      ['KNP-02', 'Kanopi', 'Kanopi Spandek Lengkung', 'Rangka roll lengkung custom dengan atap spandek', 'm2', 525000, 700000, 1, 'YA', '[CONTOH AWAL - SESUAIKAN] Harga per m2 (Panjang x Lebar)'],
      ['KNP-03', 'Kanopi', 'Kanopi Alderon Single Layer', 'Rangka hollow galvanis dengan atap uPVC Alderon single layer', 'm2', 600000, 750000, 1, 'YA', '[CONTOH AWAL - SESUAIKAN] Harga per m2 (Panjang x Lebar)'],
      ['KNP-04', 'Kanopi', 'Kanopi Alderon Double Layer', 'Rangka kokoh hollow galvanis dengan atap uPVC twinwall', 'm2', 750000, 950000, 1, 'YA', '[CONTOH AWAL - SESUAIKAN] Harga per m2 (Panjang x Lebar)'],
      ['HRM-01', 'Pintu Harmonika', 'Pintu Harmonika Standar', 'Daun plat standar dengan rangka harmonika untuk garasi/ruko', 'm2', 850000, 1050000, 6, 'YA', '[CONTOH AWAL - SESUAIKAN] Minimal hitung 6 m2'],
      ['HRM-02', 'Pintu Harmonika', 'Pintu Harmonika Tebal / Heavy Duty', 'Plat lebih tebal dengan kunci & rel pengaman ruko/gudang', 'm2', 1100000, 1400000, 6, 'YA', '[CONTOH AWAL - SESUAIKAN] Minimal hitung 6 m2'],
      ['RLG-01', 'Railing & Teralis', 'Railing Tangga / Balkon Minimalis', 'Rangka hollow galvanis pegangan rapi standar tinggi 90-100 cm', 'm1', 450000, 650000, 1, 'YA', '[CONTOH AWAL - SESUAIKAN] Harga per meter lari'],
      ['RLG-02', 'Railing & Teralis', 'Railing Tangga Klasik / Tempa', 'Besi tempa dengan ornamen lengkung & finishing cat khusus', 'm1', 650000, 1100000, 1, 'YA', '[CONTOH AWAL - SESUAIKAN] Harga per meter lari'],
      ['RLG-03', 'Railing & Teralis', 'Teralis Jendela Minimalis', 'Besi nako/hollow pengaman jendela custom per unit', 'unit', 350000, 600000, 1, 'YA', '[CONTOH AWAL - SESUAIKAN] Harga estimasi per daun/jendela standar']
    ];
    hargaMeta.sheet.getRange(2, 1, sampleHarga.length, HEADERS_HARGA.length).setValues(sampleHarga);
    hargaMeta.sheet.getRange(2, 6, sampleHarga.length, 2).setNumberFormat('#,##0');
    hargaMeta.sheet.getRange(2, 8, sampleHarga.length, 1).setNumberFormat('#,##0.##');
    hargaMeta.sheet.autoResizeColumns(1, HEADERS_HARGA.length);
  }

  // 2. Tab OpsiTambahan
  var tambahanMeta = ensureSheetWithHeaders_(ss, SHEET_NAMES.TAMBAHAN, HEADERS_TAMBAHAN);
  if (tambahanMeta.isEmptyData) {
    var sampleTambahan = [
      ['OPT-01', 'Bongkar & angkut material lama', 'tetap', 250000, 750000, 'SEMUA', 'YA', '[CONTOH AWAL - SESUAIKAN] Biaya borongan menyesuaikan kondisi lapangan'],
      ['OPT-02', 'Cat finishing khusus / anti karat ekstra', 'per_satuan', 45000, 85000, 'SEMUA', 'YA', '[CONTOH AWAL - SESUAIKAN] Tambahan per m2/m1/unit'],
      ['OPT-03', 'Pondasi tiang / bobok rel tambahan', 'tetap', 350000, 900000, 'Kanopi', 'YA', '[CONTOH AWAL - SESUAIKAN] Jika belum ada tumpuan tiang'],
      ['OPT-04', 'Kunci pengaman ekstra / gembok tanam', 'tetap', 175000, 350000, 'Pintu Harmonika', 'YA', '[CONTOH AWAL - SESUAIKAN] Opsional keamanan tambahan']
    ];
    tambahanMeta.sheet.getRange(2, 1, sampleTambahan.length, HEADERS_TAMBAHAN.length).setValues(sampleTambahan);
    tambahanMeta.sheet.getRange(2, 4, sampleTambahan.length, 2).setNumberFormat('#,##0');
    tambahanMeta.sheet.autoResizeColumns(1, HEADERS_TAMBAHAN.length);
  }

  // 3. Tab Pengaturan
  var settingMeta = ensureSheetWithHeaders_(ss, SHEET_NAMES.PENGATURAN, HEADERS_PENGATURAN);
  if (settingMeta.isEmptyData) {
    var sampleSetting = [
      ['WHATSAPP', '6287776363120', 'Nomor WhatsApp tujuan (format internasional tanpa + atau spasi)'],
      ['CATATAN_ESTIMASI', 'Angka di atas adalah estimasi awal berdasarkan ukuran kasar Anda. Harga pasti ditetapkan setelah survei, pengukuran presisi, dan pemilihan ketebalan material.', 'Teks disclaimer di bawah hasil kalkulator'],
      ['VERSI_HARGA', nowStr, 'Tanggal pembaruan daftar harga (ubah manual jika harga diperbarui)']
    ];
    settingMeta.sheet.getRange(2, 1, sampleSetting.length, HEADERS_PENGATURAN.length).setValues(sampleSetting);
    settingMeta.sheet.autoResizeColumns(1, HEADERS_PENGATURAN.length);
  }

  // Hapus Sheet1 bawaan hanya jika masih kosong dan tab baru sudah ada
  var defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 1 && defaultSheet.getLastRow() === 0) {
    ss.deleteSheet(defaultSheet);
  }

  SpreadsheetApp.flush();
  return 'Setup selesai. Tab siap: ' + SHEET_NAMES.HARGA + ', ' + SHEET_NAMES.TAMBAHAN + ', ' + SHEET_NAMES.PENGATURAN;
}

/**
 * Helper opsional: jika Anda memakai standalone Apps Script (bukan menempel di Sheet),
 * panggil simpanSpreadsheetId('ID_SPREADSHEET_ANDA') satu kali.
 */
function simpanSpreadsheetId(spreadsheetId) {
  if (!spreadsheetId || typeof spreadsheetId !== 'string') {
    throw new Error('Masukkan Spreadsheet ID yang valid.');
  }
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', spreadsheetId.trim());
  return 'SPREADSHEET_ID berhasil disimpan.';
}
