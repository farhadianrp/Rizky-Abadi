/**
 * Konfigurasi Integrasi Google Apps Script & WhatsApp
 * Lihat backend/PANDUAN-DEPLOY.md untuk cara mendapatkan GAS_API_URL.
 */
window.RIZKY_CONFIG = {
  // Tempel URL Web App Google Apps Script Anda (berakhiran /exec) di sini:
  GAS_API_URL: "https://script.google.com/macros/s/AKfycbxb8AIs1T5vQeeUFa0hmQB040kJ2t3nZwTF2CYHqX7BV-utLPtE63D0WsJus9XYz9z6/exec",

  // Nomor WhatsApp default (digunakan jika sheet Pengaturan belum terbaca):
  WHATSAPP_NUMBER: "6287776363120",

  // Lama cache daftar harga di browser (5 menit):
  CACHE_TTL_MS: 5 * 60 * 1000
};
