/**
 * Konfigurasi Integrasi Google Apps Script & WhatsApp
 * Lihat backend/PANDUAN-DEPLOY.md untuk cara mendapatkan GAS_API_URL.
 */
window.RIZKY_CONFIG = {
  // Tempel URL Web App Google Apps Script Anda (berakhiran /exec) di sini:
  GAS_API_URL: "",

  // Nomor WhatsApp default (digunakan jika sheet Pengaturan belum terbaca):
  WHATSAPP_NUMBER: "628123542753",

  // Lama cache daftar harga di browser (5 menit):
  CACHE_TTL_MS: 5 * 60 * 1000
};
