# Garasi Morasa — Frontend (GitHub Pages)

Aplikasi kasir & operasional **Garasi Morasa Coffee & Roastery**.
Frontend statis (HTML/CSS/JS) yang memanggil backend Google Apps Script lewat `fetch()`.

```
index.html        ← halaman aplikasi (login, kasir, menu QR pelanggan, dll)
css/style.css     ← seluruh tampilan
js/config.js      ← ISI GAS_URL di sini (URL Web App Apps Script, berakhiran /exec)
js/app.js         ← seluruh logika aplikasi
sw.js             ← service worker: aplikasi bisa dipasang & tetap terbuka saat offline (JANGAN dipindah dari folder utama)
manifest.webmanifest ← nama & ikon aplikasi saat dipasang di HP/PC
img/logo.png      ← ikon situs
img/ikon/         ← ikon aplikasi terpasang (192, 512, maskable, iPhone)
```

- Menu digital pelanggan (QR meja): `https://USERNAME.github.io/NAMA-REPO/?menu=KODE`
- Update situs: ubah file → `git add .` → `git commit -m "pesan"` → `git push`

© 2026 Ifrah Hamim. All Rights Reserved.
