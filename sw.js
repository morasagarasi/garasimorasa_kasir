/* Garasi Morasa — Service Worker
   Tujuan: aplikasi bisa dipasang (PWA) dan tetap terbuka saat internet mati.
   - Halaman (index.html): ambil dari jaringan dulu; bila offline/lambat → salinan terakhir.
   - Berkas aplikasi (css/js/gambar) memakai alamat ber-versi (?v=...) → disimpan & dipakai dari cache.
   - Pustaka luar (font Google, Chart.js) disimpan agar tampilan & grafik tetap utuh saat offline.
   - Permintaan ke server Google Apps Script TIDAK PERNAH disentuh (data selalu langsung ke server). */
const VERSI_SW = '2026.11.30.26';
const CACHE_APP = 'gm-app-v1';
const CACHE_LUAR = 'gm-luar-v1';
const KERANGKA = ['./', 'css/style.css', 'js/config.js', 'js/app.js', 'img/logo.png', 'manifest.webmanifest',
  'img/ikon/ikon-192.png', 'img/ikon/ikon-512.png'];
const LUAR_DIIZINKAN = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE_APP).then(function (c) {
    // Satu per satu: bila satu berkas gagal, sisanya tetap tersimpan
    return Promise.all(KERANGKA.map(function (u) {
      return fetch(u, { cache: 'no-store' }).then(function (r) { if (r.ok) return c.put(u === './' ? './' : u, r); }).catch(function () { /* dicoba lagi nanti */ });
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) {
    return Promise.all(k.filter(function (n) { return n.indexOf('gm-') === 0 && n !== CACHE_APP && n !== CACHE_LUAR; })
      .map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (e) {
  if (e.data === 'versi' && e.source) e.source.postMessage({ versiSW: VERSI_SW });
});

function denganBatas(janji, ms) {
  return new Promise(function (ok, gagal) {
    const t = setTimeout(function () { gagal(new Error('lambat')); }, ms);
    janji.then(function (r) { clearTimeout(t); ok(r); }, function (er) { clearTimeout(t); gagal(er); });
  });
}

// Simpan berkas ber-versi; salinan versi lama dengan nama berkas yang sama dibuang agar cache tidak membengkak
function simpanBerversi(cache, req, res) {
  const url = new URL(req.url);
  return cache.keys().then(function (daftar) {
    return Promise.all(daftar.filter(function (k) {
      const u = new URL(k.url);
      return u.origin === url.origin && u.pathname === url.pathname && u.search !== url.search;
    }).map(function (k) { return cache.delete(k); }));
  }).then(function () { return cache.put(req, res); });
}

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Server data (Apps Script) & foto Drive: selalu langsung, tidak di-cache
  if (/(^|\.)script\.google(usercontent)?\.com$/.test(url.hostname)) return;

  // Pustaka luar yang diizinkan (CORS): pakai cache, perbarui di belakang
  if (url.origin !== self.location.origin) {
    if (LUAR_DIIZINKAN.indexOf(url.hostname) < 0) return;
    e.respondWith(caches.open(CACHE_LUAR).then(function (c) {
      return c.match(req).then(function (ada) {
        const segar = fetch(req).then(function (r) { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; });
        return ada || segar;
      });
    }));
    return;
  }

  // Pengecekan versi baru oleh aplikasi: selalu ke jaringan
  if (url.searchParams.has('cekversi')) return;

  // Halaman aplikasi: jaringan dulu (maks. 6 detik), lalu salinan terakhir
  if (req.mode === 'navigate' || url.pathname === '/' || /\/index\.html$/.test(url.pathname)) {
    e.respondWith(denganBatas(fetch(req, { cache: 'no-store' }), 6000).then(function (r) {
      if (r.ok) { const salin = r.clone(); caches.open(CACHE_APP).then(function (c) { c.put('./', salin); }); }
      return r;
    }).catch(function () {
      return caches.match('./').then(function (ada) { return ada || fetch(req); });
    }));
    return;
  }

  // js/config.js (alamat server) bisa diubah tanpa ganti versi: jaringan dulu, lalu salinan terakhir
  if (/\/js\/config\.js$/.test(url.pathname)) {
    e.respondWith(denganBatas(fetch(req, { cache: 'no-store' }), 6000).then(function (r) {
      if (r.ok) { const salin = r.clone(); caches.open(CACHE_APP).then(function (c) { simpanBerversi(c, req, salin); }); }
      return r;
    }).catch(function () {
      return caches.open(CACHE_APP).then(function (c) { return c.match(req, { ignoreSearch: true }); }).then(function (lama) { return lama || Response.error(); });
    }));
    return;
  }

  // Berkas aplikasi: cache dulu (alamat ber-versi), lalu jaringan; offline → versi apa pun yang tersimpan
  e.respondWith(caches.open(CACHE_APP).then(function (c) {
    return c.match(req).then(function (ada) {
      if (ada) return ada;
      return fetch(req).then(function (r) {
        if (r.ok && r.type === 'basic') simpanBerversi(c, req, r.clone());
        return r;
      }).catch(function () {
        return c.match(req, { ignoreSearch: true }).then(function (lama) { return lama || Response.error(); });
      });
    });
  }));
});
