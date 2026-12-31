# PRD: Landing Page Rizky Abadi (Bengkel Las & Kontraktor)

Dokumen ini disusun otomatis oleh **ZettBOT** (Jalur B: Projek Eksisting) sebagai dokumentasi resmi sistem berjalan sekaligus *Single Source of Truth*.

================================================================================
ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT SISTEM BERJALAN)
================================================================================

### 1. Nama Projek & Problem Statement
- **Nama Projek:** Landing Page Rizky Abadi (General Contractor & Trading, sejak 1998)
- **Permasalahan:** Calon pelanggan membutuhkan gambaran jelas mengenai layanan fabrikasi dan konstruksi besi (pagar, kanopi, pintu harmonika, railing, teralis), bukti dokumentasi proyek asli, alur kerja yang transparan, serta jalur konsultasi cepat via WhatsApp.

### 2. Peran Pengguna
- **Pengunjung / Calon Klien (Publik):** Membaca informasi layanan, memfilter portofolio proyek, mempelajari alur kerja serta FAQ, dan menghubungi admin melalui WhatsApp (`0812 3542 753`).
- **Admin / Pemilik Usaha (Internal):** Mengelola aset gambar landing page pada hosting dan memperbarui daftar layanan/harga di tahap pengembangan berikutnya.

### 3. Arsitektur & Lingkungan Kerja (Saat Ini)
- **Jenis:** Static Landing Page (HTML, CSS, Vanilla JS)
- **Struktur File Saat Ini (Modular):**
  - `index.html`: Seluruh markup halaman utama (Navigasi, Hero, Trust Strip, Layanan, Portofolio, Tentang Kami, Kenapa Kami, Proses, FAQ, CTA Akhir, Footer, Back to Top, Floating WhatsApp).
  - `assets/css/styles.css`: Token desain, layout responsif, komponen tombol/kartu/filter/FAQ, animasi reveal.
  - `assets/js/main.js`: Perilaku navbar scroll, menu mobile, filter portofolio, akordeon FAQ halus, tombol kembali ke atas, dan IntersectionObserver reveal.
  - `assets/img/`: 15 berkas gambar bercampur dalam satu folder datar.
  - `.claude/launch.json`: Konfigurasi server statis lokal (port 8317).
- **Target Hosting:** Rumahweb (saat ini belum memiliki backend atau database).

### 4. Alur Kerja Aplikasi (Saat Ini)
1. Pengunjung membuka halaman utama dan melihat identitas visual Rizky Abadi (Hero merah split dengan kolase foto proyek).
2. Pengunjung menelusuri keunggulan singkat (Sejak 1998, Custom Ukuran & Desain, Pengerjaan Presisi, Konsultasi Gratis).
3. Pengunjung melihat 4 kategori layanan utama dan dapat langsung menekan tautan konsultasi WhatsApp per kategori.
4. Pengunjung memfilter 9 kartu dokumentasi portofolio (`Semua`, `Pagar & Pintu`, `Kanopi`, `Railing`).
5. Pengunjung membaca cerita singkat perusahaan (`Since 1998`), alasan memilih Rizky Abadi, 5 langkah proses kerja, dan 6 pertanyaan FAQ.
6. Pengunjung menekan CTA konsultasi WhatsApp di navbar, hero, portofolio, CTA akhir, footer, atau tombol WhatsApp mengambang.

### 5. Desain Basis Data (Saat Ini)
Belum ada basis data aktif. Seluruh konten masih tertulis langsung di dalam `index.html`.

### 6. Aturan Validasi & Logika Khusus (Saat Ini)
- Tidak ada formulir atau kalkulator input di halaman saat ini.
- Animasi transisi menghormati preferensi `prefers-reduced-motion`.
- Seluruh foto portofolio saat ini memiliki dimensi 960x720 (rasio 4:3); foto `about-worker.jpg` 1080x810 (4:3); `hero-collage.jpg` 1383x1200; logo penuh 866x240; `logo-mark.png` 512x512; `favicon.png` 96x96.

### 7. Rencana Antarmuka (Saat Ini)
- Palet warna utama: Merah Rizky (`#D62A1E`), Merah Gelap (`#A80F08`), Merah Terang (`#E83A2D`), Charcoal (`#181818`), Abu Gelap (`#3A3A3A`), Off-White (`#F7F5F2`), Abu Terang (`#E7E5E2`), Putih (`#FFFFFF`).
- Tipografi: `Plus Jakarta Sans` (Google Fonts).
- Navigasi tetap (fixed header) transparan di atas hero, berubah solid putih saat digulir.

### 8. Kriteria Pengujian (Sistem Berjalan)
- Navigasi anchor menuju section yang tersedia berjalan mulus.
- Filter portofolio menampilkan/menyembunyikan kartu sesuai kategori.
- Menu mobile terbuka dan tertutup dengan benar.
- Akordeon FAQ membuka dan menutup dengan animasi halus.
- Tautan WhatsApp mengarah ke `https://wa.me/628123542753`.

================================================================================
ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)
================================================================================

- **Status Arsitektur Aktif:** **Hybrid (Rumahweb + Google Apps Script API + Google Sheets)**.
  - Frontend (`index.html`, `assets/css/styles.css`, `assets/js/config.js`, `assets/js/main.js`, `assets/js/estimator.js`) dan seluruh aset gambar di-deploy di hosting Rumahweb (`public_html`).
  - Backend (`backend/code.gs` & `backend/setup.gs`) di-deploy sebagai Google Apps Script Web App API (`?action=prices`, mendukung JSON & JSONP fallback lintas domain, serta kompatibel dengan `HtmlService` + `google.script.run` jika dijalankan di dalam Apps Script).
- **Struktur Aset Gambar (Terpisah per Section):**
  - `assets/img/brand/`: `favicon.png`, `logo-full.png`, `logo-full-white.png`, `logo-mark.png`
  - `assets/img/hero/`: `hero-collage.jpg`
  - `assets/img/layanan/`: salinan mandiri `pagar-pintu.jpg`, `kanopi.jpg`, `pintu-harmonika.jpg`, `railing-teralis.jpg`
  - `assets/img/portofolio/`: 9 foto `porto-*.jpg`
  - `assets/img/keunggulan/`: `about-worker.jpg`
  - Panduan penggantian foto tersedia di `assets/img/README.md`.
- **Skema Database Aktif (Google Sheets, tanpa underscore pada nama tab, pembacaan berbasis indeks `COL`):**
  - **`DaftarHarga`**: `Kode (A)`, `Kategori (B)`, `Nama Item (C)`, `Spesifikasi Singkat (D)`, `Satuan (E: m2/m1/unit)`, `Harga Min (F)`, `Harga Max (G)`, `Minimal Order (H)`, `Aktif (I: YA/TIDAK)`, `Catatan (J)`.
  - **`OpsiTambahan`**: `Kode (A)`, `Nama Opsi (B)`, `Tipe Hitung (C: per_satuan/tetap)`, `Biaya Min (D)`, `Biaya Max (E)`, `Berlaku Untuk Kategori (F)`, `Aktif (G: YA/TIDAK)`, `Catatan (H)`.
  - **`Pengaturan`**: `Kunci (A)`, `Nilai (B)`, `Keterangan (C)` (`WHATSAPP`, `CATATAN_ESTIMASI`, `VERSI_HARGA`).
- **Logika Bisnis & Formula Hitung Estimasi Aktif:**
  - Section `#estimasi` menggantikan posisi section Trust tepat di bawah Hero (`#beranda`) dengan latar **putih bersih**, headline rata tengah **"Mau Cek Harga?"** (tanpa eyebrow, tanpa deskripsi, tanpa garis pinggir merah), dan tombol kecil **"Buka Simulasi Biaya"** di bawahnya (otomatis terbuka juga saat klik CTA Hero atau menu `Simulasi Harga`).
  - Seluruh dropdown (`#estPanel` utama, `#estCatPanel` Langkah 1, dan `#estModelPanel` Langkah 2) menggunakan animasi transisi CSS Grid (`grid-template-rows: 0fr -> 1fr`) + `inert` saat tertutup agar halus dan ramah keyboard.
  - Alur 4 langkah dengan **badge nomor bulat merah menonjol** (`1`, `2`, `3`, `4`) tanpa bar milestone horizontal:
    1. **Pilih jenis pekerjaan:** dropdown buka-tutup halus berisi grid kartu kategori dengan **ilustrasi flat vector SVG custom** (`Pagar & Pintu`, `Kanopi`, `Pintu Harmonika`, `Railing & Teralis`, plus fallback metalworks).
    2. **Pilih model & bahan:** dropdown buka-tutup halus berisi daftar kartu model beserta spesifikasi dan tarif satuan.
    3. **Masukkan perkiraan ukuran:** sketsa flat vector panduan arah ukur, tombol contoh ukuran cepat, input dimensi, dan opsi tambahan.
    4. **Ringkasan estimasi:** panel kanan sticky dengan rincian biaya, keranjang multi-item, total kisaran, dan tombol kirim WhatsApp.
  - Rumus: `m2` (`Panjang x Lebar/Tinggi`), `m1` (`Panjang total jalur`), `unit` (`Jumlah`), minimal order otomatis, opsi tambahan (`tetap` / `per_satuan`), WA tujuan **`08777-6363-120`** (`6287776363120`, atau mengikuti sel `WHATSAPP` di tab `Pengaturan` Spreadsheet).
  - Client-side caching di memori + `localStorage` (`TTL 5 menit`) dengan tombol `Muat ulang harga`; tanpa harga dummy di frontend (state `Loading`, `Error`, `Empty`).
- **Standar UI, UX, Motion & SEO Aktif:**
  - Identitas visual: `#D62A1E`, `#A80F08`, `#181818`, `#F7F5F2`, `Plus Jakarta Sans`, `tabular-nums`.
  - Dial: `ENERGY 2 / RHYTHM 3 / MOTION 2`.
  - **R-37 Owner Override:** Gaya tombol **glassmorphism** (R-10) merah Rizky & putih kaca murni tanpa warna hitam/charcoal + hover simpel **tanpa outer glow** (R-13 PASS bersih); seluruh state lolos kontras WCAG AA >= 4.5:1.
  - Navbar transparan di awal dengan treatment **dual logo tanpa background** (`logo-full-white.png` di atas hero merah -> `logo-full.png` saat scroll solid), sedangkan **hanya area menu** (`.nav__links`) memiliki background rectangle putih dan diposisikan **rata kanan (mepet kanan)** tanpa tombol WhatsApp.
  - Seluruh headline section dioptimalkan maksimal 2 baris di desktop, tablet, dan mobile (360px+).
  - Hero mobile diturunkan tepat di bawah header (`padding-top: var(--nav-h)`) dengan jarak rapat ke headline (`20px-24px`).
  - Footer bawah menampilkan `© 2026 Rizky Abadi - General Contractor & Trading. Seluruh foto adalah dokumentasi proyek kami` di kiri dan `Built by ROSND` di kanan.
  - Smooth scrolling lintas-OS yang aman terhadap drag scrollbar OS serta animasi entrance scroll berurutan.
  - SEO lengkap area **Surabaya, Sidoarjo, Gresik, Malang, Lamongan, dan sekitarnya** (meta tags, OG, Twitter Card, JSON-LD `HomeAndConstructionBusiness` + `FAQPage`, `robots.txt`, `sitemap.xml`).
- **Log Pembaruan Resmi:**
  - **Revisi #1 (Selesai):** Perapihan 19 aset gambar ke folder per section, backend Google Sheets + GAS, fitur Simulasi Estimasi Harga awal, dan penyempurnaan aksesibilitas.
  - **Revisi #2 (Selesai):** Ikon SVG eyebrow per section, update WA, `Back to top` sejajar `Konsultasi GRATIS`, smooth scroll lintas-OS, paket SEO Jawa Timur, dan entrance animation berurutan.
  - **Revisi #3 (Selesai):** Perbaikan glitch saat menyeret scrollbar keluar track (guard `lastProgrammaticY` + hapus `will-change` permanen).
  - **Revisi #4 (Selesai):** Tombol glassmorphism merah/putih tanpa hitam, `#estimasi` di bawah Hero, badge angka bulat `1-4` termasuk Ringkasan Estimasi, headline maks 2 baris, footer + `Built by ROSND`, hero mobile, format WA `08777-6363-120`.
  - **Revisi #5 (Selesai, Mode Express):** Hapus section Trust & bar milestone 4 kotak; `#estimasi` berlatar putih rata tengah `"Mau Cek Harga?"` + tombol kecil; animasi dropdown halus CSS Grid pada panel utama + Langkah 1 & 2; hapus outer glow di semua tombol; navbar transparan dengan dual logo tanpa background + kotak rectangle putih khusus area menu rata kanan.
