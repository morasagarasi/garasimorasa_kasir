# Panduan Migrasi — Garasi Morasa ke GitHub Pages + Apps Script API

**Hasil akhir**
- **Backend** tetap di Google Apps Script dan Google Sheets yang sama. Data lama tidak dipindah dan tidak berubah.
- **Frontend** pindah ke GitHub Pages, misalnya `https://USERNAME.github.io/garasi-morasa/`. Aplikasi tampil penuh tanpa bingkai Google, lebih cepat, dan unduhan Excel berjalan normal.

---

## Sebelum mulai (penting)

1. **Kirim dulu semua data offline.** Di setiap HP/laptop kasir, pastikan indikator "… belum terkirim" sudah hilang. Situs baru memakai alamat lain, jadi antrean offline di alamat lama tidak ikut pindah.
2. **Simpan backup.** Simpan salinan Code.gs, Index.html, Style.html, dan Script.html yang lama, lalu buat salinan spreadsheet lewat **File → Buat salinan**.

---

## BAGIAN A — Backend (Google Apps Script)

1. Buka spreadsheet Garasi Morasa → **Ekstensi → Apps Script**.
2. Buka file **Code.gs**, hapus seluruh isinya, lalu tempel isi **Code.gs** yang baru. Simpan dengan Ctrl+S.
3. File **Index**, **Style**, dan **Script** di proyek Apps Script tidak dipakai lagi. Boleh dihapus (klik ⋮ → Hapus) atau dibiarkan.
4. Jalankan setup **satu kali**:
   - Di dropdown fungsi (bagian atas editor), pilih **setupAppEnvironment** → klik **▶ Jalankan**.
   - Kalau diminta izin, klik **Tinjau izin** → pilih akun → **Izinkan**.
   - Buka **Log eksekusi** dan pastikan muncul ✅ "Setup selesai".
   - Fungsi ini **memakai spreadsheet yang sama**. Tidak ada data yang dihapus atau dibuat ganda, dan aman kalau tidak sengaja dijalankan lagi.
5. Deploy ulang **di deployment yang sudah ada**, supaya URL /exec tetap sama dan QR lama tetap berfungsi:
   - **Deploy → Kelola deployment → ✏️ Edit**.
   - **Versi: Versi baru**.
   - **Jalankan sebagai: Saya (Me)**.
   - **Siapa yang memiliki akses: Siapa saja (Anyone)**.
   - Klik **Deploy**, lalu **salin URL aplikasi web** yang berakhiran `/exec`.
6. Uji: buka URL `/exec` itu di browser. Yang muncul adalah teks seperti `{"ok":true,"data":{"app":"Garasi Morasa API",…}}`. Itu berarti backend sudah benar. Halaman aplikasi tidak lagi tampil di alamat ini.

---

## BAGIAN B — Frontend (GitHub Pages)

1. Ekstrak **garasi-morasa-frontend.zip**. Folder hasil ekstraksi (isinya langsung `index.html`, `css`, `img`, `js`) adalah **folder proyek**. Di folder inilah nanti `git init` dijalankan.
2. Buka `js/config.js` dengan Notepad, lalu ganti `https://script.google.com/macros/s/XXXX/exec` dengan URL `/exec` dari Bagian A langkah 5. Simpan.
3. Upload ke GitHub **lewat terminal** (bukan tombol "Upload files" di web) dengan urutan berikut:
   - Install Git dan atur identitas: `git config --global user.name "…"` dan `git config --global user.email "…"`.
   - Buat repository **Public** baru, misalnya `garasi-morasa`, **tanpa** README.
   - Di folder proyek, pastikan `dir` menampilkan `index.html`, lalu jalankan:
     ```
     git init
     git add .
     git commit -m "Upload pertama"
     git branch -M main
     git remote add origin https://github.com/USERNAME/garasi-morasa.git
     git push -u origin main
     ```
   - Saat diminta **Password**, tempel **Personal Access Token**, bukan password akun. Buat token di `https://github.com/settings/tokens` dengan centang **repo**. Saat token ditempel, layar memang tetap kosong. Itu normal.
4. Di repository GitHub, buka **Settings → Pages**:
   - **Source:** Deploy from a branch.
   - **Branch:** `main` dan `/ (root)` → Save.
   - Centang **Enforce HTTPS**.
5. Tunggu 1–2 menit sampai muncul "Your site is live at …".

---

## BAGIAN C — Sambungkan dan uji

1. Buka alamat GitHub Pages, lalu login dengan akun yang sama seperti sebelumnya.
2. **Pengaturan → Toko & pajak → Link aplikasi untuk QR meja**: isi alamat GitHub Pages, misalnya `https://USERNAME.github.io/garasi-morasa/`, lalu Simpan.
   - QR yang **sudah tercetak** (link Apps Script lama) otomatis dialihkan ke situs baru, jadi tidak wajib cetak ulang.
   - QR yang dicetak setelah ini langsung memakai alamat GitHub Pages.
3. Uji cepat:
   - Login.
   - Buka cafe.
   - Buat satu pesanan, lalu bayar.
   - Cek Tiket Dapur.
   - Scan satu QR meja dengan HP.
   - Ekspor Excel dari menu Laporan.
4. Pasang di semua perangkat kasir dan dapur. Buka alamat GitHub Pages, lalu di HP pilih **Tambahkan ke Layar Utama** supaya bisa dibuka seperti aplikasi.

---

## Cara update nanti

- **Frontend:** ganti file di folder proyek, lalu jalankan:
  ```
  git add .
  git commit -m "Deskripsi perubahan"
  git push
  ```
  Tunggu 1–2 menit, lalu tekan Ctrl+Shift+R di browser.
- **Backend:** tempel Code.gs baru, lalu **Deploy → Kelola deployment → Edit → Versi baru → Deploy**. URL /exec tetap sama, jadi `config.js` tidak perlu diubah.

---

## Masalah yang sering terjadi

| Gejala | Penyebab & solusi |
|---|---|
| "Alamat server (GAS_URL) belum diisi…" | `js/config.js` belum diisi URL /exec. Isi, lalu push lagi. |
| "Server tidak mengirim data yang benar…" | Akses Web App bukan **Anyone**, atau URL yang dipakai adalah link /dev. Deploy ulang sesuai Bagian A langkah 5. |
| Muncul "Offline" terus padahal internet ada | Biasanya URL /exec salah atau akses bukan Anyone. Buka URL /exec di browser: harus tampil teks `{"ok":true…}`. |
| Situs 404 | `index.html` tidak berada di root repository (folder yang di-push salah), atau Pages belum diaktifkan. |
| Tampilan polos tanpa warna | Folder `css/` atau `js/` tidak ikut ter-upload (biasanya karena upload lewat web). Push ulang lewat terminal. |
| Perubahan tidak muncul | Cache browser. Tekan Ctrl+Shift+R. |
| QR lama membuka halaman berisi teks JSON | Link aplikasi di Pengaturan belum diisi alamat GitHub Pages (Bagian C langkah 2). |

© 2026 Ifrah Hamim. All Rights Reserved.
