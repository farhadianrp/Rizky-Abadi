# Panduan Deploy: Google Spreadsheet + Apps Script + Hosting Rumahweb

Arsitektur yang digunakan adalah **Hybrid**:
- **Landing page & seluruh gambar** tetap berada di hosting **Rumahweb** (`public_html`).
- **Database item & harga** berada di **Google Spreadsheet** yang diakses melalui **Google Apps Script Web App**.

## Langkah 1: Siapkan Google Spreadsheet & Apps Script

1. Buka Google Drive dan buat **Google Spreadsheet** baru (misal beri nama: `Database Harga Rizky Abadi`).
2. Di dalam Spreadsheet tersebut, klik menu **Ekstensi > Apps Script**.
3. Di editor Apps Script:
   - Ganti isi file bawaan `Code.gs` dengan isi file [`backend/code.gs`](code.gs).
   - Klik ikon `+` (Tambahkan file > Skrip), beri nama `setup`, lalu salin isi file [`backend/setup.gs`](setup.gs).
   - Simpan (Ctrl + S).
4. Pilih fungsi **`setupDatabase`** pada dropdown di bagian atas editor, lalu klik **Jalankan**.
5. Saat muncul permintaan izin akses:
   - Klik **Tinjau izin** > pilih akun Google Anda > **Lanjutan** > **Buka ... (tidak aman)** > **Izinkan**.
6. Kembali ke Google Spreadsheet Anda. Pastikan 3 tab berikut sudah muncul otomatis:
   - `DaftarHarga`
   - `OpsiTambahan`
   - `Pengaturan`

## Langkah 2: Sesuaikan Harga Asli Usaha Anda

Data yang otomatis dibuat oleh `setupDatabase()` masih ditandai `[CONTOH AWAL - SESUAIKAN]`.
- Ubah **Harga Min**, **Harga Max**, **Minimal Order**, dan **Spesifikasi Singkat** sesuai tarif riil Rizky Abadi.
- Jangan menghapus atau mengubah urutan kolom (Kolom A sampai J).
- Untuk menyembunyikan item sementara tanpa menghapus baris, ubah kolom **Aktif** menjadi `TIDAK`.
- Anda bisa menambah baris item baru kapan saja di bawah baris terakhir. Pastikan **Kode** unik dan **Satuan** memakai salah satu dari: `m2`, `m1`, atau `unit`.

## Langkah 3: Deploy sebagai Web App API

1. Di editor Apps Script, klik **Deploy > Deployment baru**.
2. Klik ikon roda gigi di sebelah "Pilih jenis" lalu pilih **Aplikasi web**.
3. Atur konfigurasi:
   - **Deskripsi:** `API Harga Rizky Abadi v1`
   - **Jalankan sebagai:** `Saya` (email Anda)
   - **Yang memiliki akses:** **`Siapa saja`** *(wajib agar pengunjung website bisa membaca daftar harga tanpa login Google)*
4. Klik **Deploy**, lalu salin **URL Aplikasi web** (berakhiran `/exec`).
5. Uji URL tersebut di tab browser baru dengan menambahkan `?action=prices` di belakangnya, contoh:
   `https://script.google.com/macros/s/XXXX/exec?action=prices`
   Jika berhasil, browser akan menampilkan data JSON `{"ok":true,"data":{...}}`.

> Penting: Setiap kali Anda mengubah kode `code.gs` di masa depan, buat versi baru lewat **Deploy > Kelola deployment > Edit > Versi baru**. Jika hanya mengubah **angka harga di Google Sheets**, Anda **tidak perlu** deploy ulang.

## Langkah 4: Hubungkan ke Landing Page & Upload ke Rumahweb

1. Buka file [`assets/js/config.js`](../assets/js/config.js).
2. Tempel URL `/exec` tadi ke dalam `GAS_API_URL`, contoh:
   ```js
   window.RIZKY_CONFIG = {
     GAS_API_URL: "https://script.google.com/macros/s/XXXX/exec",
     WHATSAPP_NUMBER: "6287776363120",
     CACHE_TTL_MS: 5 * 60 * 1000
   };
   ```
3. Simpan file.
4. Upload file `index.html` dan folder `assets/` ke folder `public_html` di cPanel Rumahweb. (Folder `backend/` dan file `.md` tidak perlu di-upload ke `public_html`.)

## Cara Mengganti Foto di Masa Depan

Masuk ke cPanel Rumahweb > **File Manager** > `public_html/assets/img/`, lalu ganti file pada folder section yang diinginkan:
- `brand/` (logo & favicon)
- `hero/` (foto utama atas)
- `layanan/` (4 foto kartu layanan)
- `portofolio/` (9 foto galeri proyek)
- `keunggulan/` (foto section "Kenapa Rizky Abadi")
