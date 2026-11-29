# Pembaruan Garasi Morasa · versi 2026.11.30.5

Tiga fitur baru: **aplikasi bisa dipasang (PWA)**, **printer thermal Bluetooth/USB + laci uang**, dan **rekonsiliasi kas per shift**.

---

## 1. Pasang pembaruan

### A. Backend (Google Apps Script) — WAJIB, karena ada fungsi kas laci baru
1. Buka editor Apps Script proyek Garasi Morasa.
2. Ganti **seluruh isi `Code.gs`** dengan file `Code.gs` yang baru.
3. Simpan, lalu **Deploy → Kelola deployment → ✏️ Edit → Versi: Versi baru → Deploy**.
   URL `/exec` tetap sama, jadi `js/config.js` tidak perlu diubah.
4. Sheet baru **SesiKas** dan **MutasiKas** dibuat otomatis saat fitur kas pertama kali dipakai. Data lama tidak berubah.

### B. Frontend (GitHub/Vercel)
Salin isi ZIP ke folder repo (yang berisi `index.html`). **Jangan timpa `js/config.js`.**

File yang berubah/baru:
```
index.html                 (berubah)
css/style.css              (berubah)
js/app.js                  (berubah)
sw.js                      (BARU — harus di folder utama, sejajar index.html)
manifest.webmanifest       (BARU)
img/ikon/ikon-192.png      (BARU)
img/ikon/ikon-512.png      (BARU)
img/ikon/ikon-maskable-512.png (BARU)
img/ikon/apple-touch-icon.png  (BARU)
```
Lalu di terminal (dari folder repo):
```
git status
git add .
git commit -m "PWA, printer thermal, kas laci per shift"
git push
```
Pastikan `js/config.js` **tidak** muncul di `git status`. Kalau muncul: `git checkout -- js/config.js`.

---

## 2. Pasang aplikasi di HP / tablet / PC (PWA)
- **Android (Chrome):** buka aplikasi → menu **Lainnya** → **Pasang aplikasi** (atau menu ⋮ Chrome → *Instal aplikasi*).
- **PC (Chrome/Edge):** tombol **Pasang** di pojok kanan atas, atau ikon instal di bilah alamat.
- **iPhone/iPad (Safari):** tombol Bagikan → **Tambah ke Layar Utama**.

Setelah dipasang, aplikasi terbuka seperti aplikasi biasa (tanpa bilah alamat). Bila internet mati lalu halaman dimuat ulang,
aplikasi tetap terbuka dengan data terakhir dan transaksi masuk antrean offline seperti biasa.
Catatan: login baru tetap butuh internet (demi keamanan, sesi login tidak disimpan permanen).

## 3. Printer struk
Buka **Printer** (pojok kanan atas di PC, atau **Lainnya → Printer struk** di HP). Pengaturan tersimpan per perangkat.

| Cara mencetak | Untuk | Keterangan |
|---|---|---|
| Dialog cetak | Semua perangkat | Seperti sebelumnya (jendela cetak browser) |
| Bluetooth | Chrome di Android / PC | Printer thermal 58/80 mm (ESC/POS). Nyalakan Bluetooth & lokasi. **iPhone tidak didukung.** |
| USB | Chrome/Edge di PC | Printer struk USB. Bila printer sudah memakai driver Windows, pakai *Dialog cetak*. |

- **Hubungkan printer** → pilih nama printer → **Cetak tes**.
- **Cetak struk otomatis setelah lunas**: struk langsung keluar setelah pembayaran.
- **Buka laci uang saat bayar tunai**: laci uang (yang tersambung ke printer lewat kabel RJ11) terbuka otomatis.
- Bila printer gagal, struk otomatis dialihkan ke dialog cetak supaya pelayanan tidak terhenti.

## 4. Kas laci (rekonsiliasi kas per shift)
Menu **Operasional & Jam Kerja** → kartu **Kas laci**.
1. **Buka laci kas**: hitung uang di laci, isi **modal awal**.
2. Selama shift: penjualan **tunai** dan pelunasan kasbon tunai otomatis dihitung ke laci.
   - **Catat kas** → *Kas masuk* (tambah uang kecil), *Kas keluar* (belanja kecil), *Setoran* (uang diserahkan ke Owner/bank).
   - Di menu **Pengeluaran**, centang **Dibayar dari laci kas** agar pengeluaran itu ikut mengurangi kas laci.
3. **Tutup kas**: isi jumlah lembar/keping per pecahan (total terhitung otomatis) atau langsung isi total.
   - Bila uang fisik berbeda dari catatan sistem, **catatan selisih wajib diisi**.
   - Laporan tutup kas bisa dicetak (printer thermal atau dialog cetak).

**Rumus:** Kas seharusnya = modal awal + penjualan tunai + pelunasan kasbon tunai + kas masuk − kas keluar − setoran.
**Selisih** = uang fisik − kas seharusnya.

- **Kasir menghitung "buta"**: kasir tidak melihat angka *kas seharusnya* sebelum laci ditutup, agar hasil hitung jujur.
  Admin/Owner melihat semua angka secara langsung.
- Riwayat semua sesi ada di tab **Kas laci** (ikut Excel & PDF). Semua buka/tutup/hapus catatan kas tercatat di jejak audit.
- Satu laci kas per cafe. Saat selesai shift atau tutup cafe dengan laci masih terbuka, aplikasi mengingatkan untuk menghitung kas dulu.
