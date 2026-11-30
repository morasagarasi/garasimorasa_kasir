(function () {
'use strict';

// ===== BLOK: SCRIPT_CORE =====
const $ = function (id) { return document.getElementById(id); };
const $$ = function (sel, akar) { return Array.prototype.slice.call((akar || document).querySelectorAll(sel)); };
const PUBLIK_FN = ['login', 'menuPublik', 'pesanDariQR', 'statusPesananPublik'];
const URL_CHART = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';
const URL_QR = 'https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&data=';

const S = {
  token: '', pengguna: null, pengaturan: {}, pilihan: {}, master: {}, peta: {}, pesananAktif: [], pesananLokal: [],
  dashboard: null, urlApp: '', selisih: 0, menu: '', qrMenunggu: 0, offline: false, grafik: {}
};

function esc(v) {
  return String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function num(v) { const n = Number(v); return isFinite(n) ? n : 0; }
function rp(n) { return 'Rp ' + Math.round(num(n)).toLocaleString('id-ID'); }   // negatif: "Rp -99.100"
function ribu(n) { return Math.round(num(n)).toLocaleString('id-ID'); }
function bacaRupiah(v) { return Number(String(v || '').replace(/[^\d]/g, '')) || 0; }
function pad(n) { return ('0' + n).slice(-2); }
function uuid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 3 | 8)).toString(16);
  });
}
function keDate(s) {
  const m = String(s || '').match(/(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  return m ? new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) : null;
}
function tglDari(v) { return String(v || '').slice(0, 10); }
function tglStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function waktuStr(d) { return tglStr(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
function kini() { return new Date(Date.now() + S.selisih); }
function hariIni() { return tglStr(kini()); }
function geserHari(tgl, n) { const d = keDate(tgl); d.setDate(d.getDate() + n); return tglStr(d); }
function fmtTanggal(s, panjang) {
  const d = keDate(s);
  if (!d) return '-';
  return d.toLocaleDateString('id-ID', panjang ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short' });
}
function fmtJam(s) { const d = keDate(s); return d ? pad(d.getHours()) + ':' + pad(d.getMinutes()) : ''; }
function fmtWaktu(s) { const d = keDate(s); return d ? pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) : '-'; }
function menitSejak(s) { const d = keDate(s); return d ? Math.max(0, Math.floor((kini() - d) / 60000)) : 0; }
function durasi(s) { const m = menitSejak(s); return m < 60 ? m + ' mnt' : Math.floor(m / 60) + ' j ' + (m % 60) + ' mnt'; }
function durasiPendek(s) { const m = menitSejak(s); return m < 60 ? m + 'm' : Math.floor(m / 60) + 'j ' + (m % 60) + 'm'; }
// Nominal ringkas untuk label kecil: 93.500 → "Rp 93,5 rb", 1.250.000 → "Rp 1,25 jt"
function rpRibu(n) {
  n = num(n);
  const f = function (x, d) { return String(Math.round(x * Math.pow(10, d)) / Math.pow(10, d)).replace('.', ','); };
  if (n >= 1000000) return 'Rp ' + f(n / 1000000, 2) + ' jt';
  if (n >= 1000) return 'Rp ' + f(n / 1000, 1) + ' rb';
  return 'Rp ' + n;
}
function inisial(nama) { return String(nama || '?').trim().split(/\s+/).slice(0, 2).map(function (x) { return x.charAt(0); }).join('').toUpperCase(); }
function jumlah(daftar, fn) { return daftar.reduce(function (a, x) { return a + num(fn(x)); }, 0); }
function nomorWA(hp) { let h = String(hp || '').replace(/\D/g, ''); if (h.indexOf('0') === 0) h = '62' + h.slice(1); return h; }

const simpanLokal = {
  ambil: function (k, awal) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : awal; } catch (e) { return awal; } },
  taruh: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* penyimpanan penuh atau diblokir */ } },
  hapus: function (k) { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } }
};
const sesiLokal = {
  ambil: function (k) { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } },
  taruh: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* abaikan */ } },
  hapus: function (k) { try { sessionStorage.removeItem(k); } catch (e) { /* abaikan */ } }
};

function toast(pesan, jenis) {
  const el = document.createElement('div');
  el.className = 'toast-item toast-' + (jenis || 'info');
  el.textContent = pesan;
  $('toast').appendChild(el);
  setTimeout(function () { el.remove(); }, jenis === 'error' ? 6000 : 3500);
}

let jumlahMuat = 0;
function muat(aktif) {
  jumlahMuat = Math.max(0, jumlahMuat + (aktif ? 1 : -1));
  $('bar-muat').hidden = jumlahMuat === 0;
}
function tombolMuat(btn, aktif) {
  if (!btn) return;
  btn.classList.toggle('memuat', aktif);
  btn.disabled = aktif;
}

// ---------- Komunikasi ke backend (Google Apps Script REST API) ----------
// POST text/plain berisi {fn, args} → tidak memicu CORS preflight. Balasan: {ok, data} atau {ok:false, pesan}.
const GAS_URL = String((window.GM_CONFIG && window.GM_CONFIG.GAS_URL) || '').trim();
// Pemanggilan latar (pantau berkala, tiket dapur otomatis, status pesanan pelanggan) tidak menampilkan
// garis muat oranye di atas layar, supaya halaman tidak terlihat "loading terus".
let panggilanLatar = false;
function panggilLatar() {
  panggilanLatar = true;
  try { return panggil.apply(null, arguments); } finally { panggilanLatar = false; }
}
function panggil(fn) {
  const args = Array.prototype.slice.call(arguments, 1);
  const pakaiBar = !panggilanLatar;
  return new Promise(function (resolve, reject) {
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(GAS_URL)) {
      reject(new Error('Alamat server (GAS_URL) belum diisi dengan benar di js/config.js.'));
      return;
    }
    const argumen = PUBLIK_FN.indexOf(fn) > -1 ? args : [S.token].concat(args);
    if (pakaiBar) muat(true);
    const kendali = window.AbortController ? new AbortController() : null;
    const batasWaktu = setTimeout(function () { if (kendali) kendali.abort(); }, 90000);
    fetch(GAS_URL, {
      method: 'POST', redirect: 'follow', cache: 'no-store',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn: fn, args: argumen }),
      signal: kendali ? kendali.signal : undefined
    }).then(function (res) {
      return res.text().then(function (teks) {
        try { return JSON.parse(teks); } catch (e) {
          const err = new Error('Server tidak mengirim data yang benar (HTTP ' + res.status + '). Pastikan Web App di-deploy dengan akses "Anyone" dan URL di js/config.js sudah benar.');
          err.server = true;
          throw err;
        }
      });
    }).then(function (r) {
      clearTimeout(batasWaktu);
      if (pakaiBar) muat(false);
      setOnline(true);
      if (!r) { reject(new Error('Tidak ada jawaban dari server.')); return; }
      if (r.ok) { resolve(r.data); return; }
      const pesan = String(r.pesan || 'Terjadi kesalahan.');
      if (pesan.indexOf('SESI:') === 0) sesiHabis(pesan.replace('SESI:', '').trim());
      const e = new Error(pesan.replace(/^(SESI|TUTUP|ALASAN|GANTI|PIN):\s*/, ''));
      if (pesan.indexOf('GANTI:') === 0) e.ganti = true;
      if (pesan.indexOf('ALASAN:') === 0) e.alasan = true;
      if (pesan.indexOf('PIN:') === 0) e.pin = true;
      e.server = true;
      if (pesan.indexOf('TUTUP:') === 0) { e.tutup = true; if (typeof segarkanStatusOps === 'function') setTimeout(segarkanStatusOps, 0); }
      reject(e);
    }).catch(function (err) {
      clearTimeout(batasWaktu);
      if (pakaiBar) muat(false);
      if (err && err.server) { reject(err); return; }
      // fetch gagal total (tanpa jawaban) = jaringan putus / server tak terjangkau → data boleh diantre offline
      const jaringan = !navigator.onLine || (err && (err.name === 'TypeError' || err.name === 'AbortError'));
      if (jaringan) setOnline(false);
      const e = new Error(jaringan ? 'Koneksi terputus. Periksa internet Anda.' : 'Server bermasalah: ' + (err && err.message ? err.message : err));
      e.jaringan = jaringan;
      reject(e);
    });
  });
}

// Gambar yang gagal dimuat (foto terhapus/tidak ada akses) disembunyikan → gambar bawaan di belakangnya terlihat.
// Ditangani terpusat (bukan atribut onerror) agar aman dengan Content Security Policy.
document.addEventListener('error', function (e) { const t = e.target; if (t && t.tagName === 'IMG' && t.hasAttribute('data-hilang-gagal')) t.remove(); }, true);

// ---------- Pemberitahuan versi baru ----------
// Tab yang dibiarkan terbuka lama bisa masih memakai file lama. Saat aplikasi dibuka lagi (atau tiap 30 menit),
// halaman dicek ulang ke server; bila versinya berbeda, muncul tawaran "Muat ulang".
const VERSI_APP = (function () {
  const s = document.currentScript, m = s && s.src ? s.src.match(/[?&]v=([^&#]+)/) : null;
  return m ? decodeURIComponent(m[1]) : '';
})();
function cekVersiBaru() {
  if (!VERSI_APP || !navigator.onLine || !/^https?:$/.test(location.protocol) || $('banner-versi')) return;
  fetch(location.pathname + '?cekversi=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (h) {
    const m = h.match(/js\/app\.js\?v=([^"'&]+)/);
    if (m && m[1] !== VERSI_APP) tampilVersiBaru(m[1]);
  }).catch(function () { /* coba lagi nanti */ });
}
function tampilVersiBaru(v) {
  const el = document.createElement('div');
  el.id = 'banner-versi';
  el.className = 'banner-versi';
  el.setAttribute('role', 'status');
  el.innerHTML = '<span>Versi baru aplikasi tersedia (' + esc(v) + ').</span><button type="button" class="tombol tombol-kecil">Muat ulang</button>';
  el.querySelector('button').addEventListener('click', function () { location.reload(); });
  document.body.appendChild(el);
}
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') cekVersiBaru(); });
setInterval(cekVersiBaru, 30 * 60 * 1000);
setTimeout(cekVersiBaru, 8000);

// Alamat situs ini tanpa ?menu=… (dipakai untuk QR bila Link aplikasi belum diisi)
function alamatSitus() { return location.origin + location.pathname.replace(/index\.html$/, ''); }

function gagal(e) { toast(e && e.message ? e.message : String(e), 'error'); }

// Persetujuan atasan: alasan (semua) + PIN Admin/Owner (bila yang login Kasir).
// o.kirim(data) harus mengembalikan Promise; modal tetap terbuka bila gagal agar PIN/alasan bisa diperbaiki.
let setujuAktif = null;
function mintaPersetujuan(o) {
  const atasan = adminKah();
  $('sj-judul').textContent = o.judul;
  $('sj-pesan').textContent = o.pesan || '';
  $('sj-alasan').value = o.alasan || '';
  $('sj-pin').value = '';
  $('sj-pin-wrap').hidden = atasan;
  $('sj-admin').hidden = !atasan;
  $('sj-galat').hidden = true;
  $('btn-sj-ya').textContent = o.ya || 'Setujui';
  setujuAktif = o;
  bukaModal('modal-setuju');
  setTimeout(function () { $('sj-alasan').focus(); }, 80);
}
$('sj-pin').addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 6); });
$('form-setuju').addEventListener('submit', function (e) {
  e.preventDefault();
  const o = setujuAktif;
  if (!o) return;
  const alasan = $('sj-alasan').value.trim();
  if (alasan.length < 5) return tandaiSalah($('sj-alasan'), 'Tuliskan alasan (minimal 5 karakter).');
  const pin = $('sj-pin').value.trim();
  if (!adminKah() && !/^\d{6}$/.test(pin)) return tandaiSalah($('sj-pin'), 'Minta atasan mengetik PIN 6 angka.');
  const btn = $('btn-sj-ya');
  tombolMuat(btn, true);
  $('sj-galat').hidden = true;
  o.kirim({ alasan: alasan, pin: pin }).then(function () {
    setujuAktif = null;
    tutupModal('modal-setuju');
  }).catch(function (er) {
    $('sj-galat').textContent = er && er.message ? er.message : String(er);
    $('sj-galat').hidden = false;
    if (er && er.pin) { $('sj-pin').value = ''; $('sj-pin').focus(); }
    else if (er && er.alasan) $('sj-alasan').focus();
  }).finally(function () { tombolMuat(btn, false); });
});

function isiSelect(el, daftar, kosong, nilai) {
  el.innerHTML = (kosong !== null && kosong !== undefined ? '<option value="">' + esc(kosong) + '</option>' : '') +
    daftar.map(function (x) { return '<option value="' + esc(x.v) + '">' + esc(x.t) + '</option>'; }).join('');
  if (nilai !== undefined) el.value = nilai;
}

function formatRupiahInput(el) {
  el.addEventListener('input', function () {
    const n = bacaRupiah(el.value);
    el.value = n ? n.toLocaleString('id-ID') : (/\d/.test(el.value) ? '0' : '');
  });
}
function setRupiah(el, n) { el.value = num(n) ? Math.round(num(n)).toLocaleString('id-ID') : ''; }

function tandaiSalah(el, pesan) {
  el.classList.add('salah');
  el.focus();
  toast(pesan, 'error');
  return false;
}
document.addEventListener('input', function (e) { if (e.target.classList && e.target.classList.contains('salah')) e.target.classList.remove('salah'); });

function bukaModal(id) { $(id).hidden = false; const f = $(id).querySelector('input:not([type=hidden]),select'); if (f && window.innerWidth > 600) setTimeout(function () { f.focus(); }, 50); }
function tutupModal(id) { $(id).hidden = true; }
// Popup: kunci gulir halaman belakang, Esc = tutup, fokus berputar di dalam popup, fokus kembali ke tombol pembuka.
// Dipantau lewat atribut hidden, jadi berlaku juga untuk popup yang dibuka/ditutup tanpa bukaModal/tutupModal.
const MODAL = { tumpuk: [] };
(function () {
  const sinkron = function (m) {
    const i = MODAL.tumpuk.findIndex(function (x) { return x.el === m; });
    if (!m.hidden && i < 0) MODAL.tumpuk.push({ el: m, asal: document.activeElement });
    if (m.hidden && i > -1) {
      const x = MODAL.tumpuk.splice(i, 1)[0];
      if (!MODAL.tumpuk.length && x.asal && x.asal !== document.body && document.contains(x.asal) && x.asal.offsetParent) { try { x.asal.focus({ preventScroll: true }); } catch (e) { /* abaikan */ } }
    }
    document.body.classList.toggle('modal-terbuka', MODAL.tumpuk.length > 0);
  };
  const pantau = new MutationObserver(function (daftar) { daftar.forEach(function (d) { sinkron(d.target); }); });
  $$('.modal').forEach(function (m) { pantau.observe(m, { attributes: true, attributeFilter: ['hidden'] }); if (!m.hidden) sinkron(m); });
  const bisaFokus = function (m) {
    return Array.from(m.querySelectorAll('button, [href], input:not([type=hidden]), select, textarea, [tabindex]:not([tabindex="-1"])'))
      .filter(function (n) { return !n.disabled && n.offsetParent !== null; });
  };
  document.addEventListener('keydown', function (e) {
    const atas = MODAL.tumpuk.length ? MODAL.tumpuk[MODAL.tumpuk.length - 1].el : null;
    if (!atas) {
      if (e.key === 'Escape') { const sh = document.querySelector('.sheet:not([hidden])'); if (sh) { e.preventDefault(); sh.hidden = true; } }
      return;
    }
    if (e.key === 'Escape') {
      if (e.defaultPrevented || document.querySelector('.pl-pop.tampil')) return;   // daftar pilihan yang terbuka ditutup lebih dulu
      const x = atas.id === 'modal-konfirmasi' ? $('btn-konf-batal') : atas.querySelector('[data-tutup]');
      if (x) { e.preventDefault(); x.click(); }   // popup wajib (tanpa tombol tutup) tidak bisa ditutup dengan Esc
    } else if (e.key === 'Tab') {
      const el = bisaFokus(atas);
      if (!el.length) return;
      const a = el[0], z = el[el.length - 1];
      if (!atas.contains(document.activeElement)) { e.preventDefault(); a.focus(); }
      else if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });
})();
document.addEventListener('click', function (e) {
  const t = e.target.closest('[data-tutup]');
  if (t) { tutupModal(t.getAttribute('data-tutup')); return; }
  // Popup (modal) hanya tertutup lewat tombol X, Batal, atau Simpan, bukan klik di luar kotak
  if (e.target.classList.contains('sheet')) e.target.hidden = true;
});

let konfSelesai = null;
function konfirmasi(o) {
  return new Promise(function (resolve) {
    $('konf-judul').textContent = o.judul;
    $('konf-pesan').textContent = o.pesan || '';
    $('btn-konf-ya').textContent = o.ya || 'Ya';
    $('btn-konf-ya').className = 'tombol ' + (o.bahaya === false ? 'tombol-utama' : 'tombol-bahaya');
    $('btn-konf-batal').textContent = o.tidak || 'Batal';
    $('konf-input-wrap').hidden = !o.input;
    $('konf-input').value = o.input && o.input.nilai ? o.input.nilai : '';
    $('konf-input-label').textContent = o.input ? o.input.label : '';
    konfSelesai = function (ya) {
      if (ya && o.input && o.input.wajib && !$('konf-input').value.trim()) { tandaiSalah($('konf-input'), o.input.label + ' wajib diisi.'); return; }
      tutupModal('modal-konfirmasi');
      konfSelesai = null;
      resolve(ya ? (o.input ? $('konf-input').value.trim() : true) : null);
    };
    bukaModal('modal-konfirmasi');
  });
}
$('btn-konf-ya').addEventListener('click', function () { if (konfSelesai) konfSelesai(true); });
$('btn-konf-batal').addEventListener('click', function () { if (konfSelesai) konfSelesai(false); });

let pilihSelesai = null;
function pilihDialog(o) {
  return new Promise(function (resolve) {
    $('pilih-judul').textContent = o.judul;
    $('pilih-info').textContent = o.info || '';
    $('btn-pilih-ok').textContent = o.ok || 'Simpan';
    const tipe = o.banyak ? 'checkbox' : 'radio';
    $('pilih-isi').innerHTML = o.item.length ? o.item.map(function (x) {
      return '<label class="pilih-item"><input type="' + tipe + '" name="pilih" value="' + esc(x.id) + '">' + esc(x.label) + '</label>';
    }).join('') : '<p class="kosong">' + esc(o.kosong || 'Tidak ada pilihan.') + '</p>';
    pilihSelesai = function () {
      const nilai = $$('#pilih-isi input:checked').map(function (i) { return i.value; });
      if (!nilai.length) { toast('Pilih minimal satu.', 'error'); return; }
      tutupModal('modal-pilih');
      pilihSelesai = null;
      resolve(nilai);
    };
    bukaModal('modal-pilih');
  });
}
$('btn-pilih-ok').addEventListener('click', function () { if (pilihSelesai) pilihSelesai(); });

let janjiChart = null;
function muatChart() {
  if (window.Chart) return Promise.resolve();
  if (!janjiChart) {
    janjiChart = new Promise(function (res, rej) {
      const s = document.createElement('script');
      s.src = URL_CHART;
      s.onload = res;
      s.onerror = function () { janjiChart = null; rej(new Error('Grafik gagal dimuat. Periksa koneksi.')); };
      document.head.appendChild(s);
    });
  }
  return janjiChart;
}
function grafik(id, cfg) {
  return muatChart().then(function () {
    if (S.grafik[id]) S.grafik[id].destroy();
    Chart.defaults.font.family = "'Manrope', system-ui, sans-serif";
    Chart.defaults.color = '#646A70';
    S.grafik[id] = new Chart($(id), cfg);
    $(id).parentNode.removeAttribute('data-kosong');
    $(id).hidden = false;
    return true;
  }).catch(function () { $(id).parentNode.setAttribute('data-kosong', 'Grafik belum bisa ditampilkan karena perangkat offline. Angka di halaman ini tetap akurat.'); return false; });
}

function cetak(html, kelas) {
  const a = $('area-cetak');
  const struk = kelas.indexOf('cetak-struk') > -1;
  const lebar80 = struk && Number(PR.lebar) === 80;
  a.className = 'area-cetak ' + kelas + (lebar80 ? ' cetak-80' : '');
  a.innerHTML = html;
  const gambar = $$('img', a);
  Promise.all(gambar.map(function (img) {
    return img.complete ? Promise.resolve() : new Promise(function (r) { img.onload = r; img.onerror = r; setTimeout(r, 5000); });
  })).then(function () {
    // Struk: ukuran halaman = lebar kertas thermal (58/80 mm) x panjang isi, supaya pratinjau & PDF berbentuk struk, bukan A4
    let gaya = null;
    if (struk) {
      a.style.cssText = 'display:block;position:absolute;left:-9999px;top:0;visibility:hidden;width:' + (lebar80 ? 72 : 48) + 'mm;font:' + (lebar80 ? '13.6px' : '9.2px') + "/1.4 'Courier New',Courier,monospace;white-space:pre";
      const isi = a.querySelector('div'), logo = a.querySelector('img');
      const logoMm = logo && logo.naturalWidth ? 8.5 * logo.naturalHeight / logo.naturalWidth + 1.5 : 0;
      const tinggiMm = Math.ceil((isi ? isi.scrollHeight : a.scrollHeight) * 25.4 / 96 + logoMm) + 8;
      a.style.cssText = '';
      gaya = document.createElement('style');
      gaya.textContent = '@media print{@page{size:' + (lebar80 ? 80 : 58) + 'mm ' + Math.max(60, tinggiMm) + 'mm;margin:3mm 0}}';
      document.head.appendChild(gaya);
    }
    window.print();
    setTimeout(function () { a.innerHTML = ''; if (gaya) gaya.remove(); }, 500);
  });
}
function logoSrc() { return $('logo-sumber').getAttribute('src'); }

function labelPajak() {
  const p = S.pengaturan;
  return (p.JenisPajak === 'PB1' ? 'PBJT' : p.JenisPajak || 'Pajak') + ' ' + num(p.TarifPajak) + '%' + (p.HargaTermasukPajak === 'Ya' ? ' (termasuk)' : '');
}
function rpSingkat(n) {
  n = num(n);
  if (n >= 1000000000) return 'Rp ' + (n / 1000000000).toFixed(1).replace('.0', '').replace('.', ',') + ' M';
  if (n >= 1000000) return 'Rp ' + (n / 1000000).toFixed(1).replace('.0', '').replace('.', ',') + ' jt';
  if (n >= 1000) return 'Rp ' + Math.round(n / 1000) + ' rb';
  return rp(n);
}
// Kerangka (skeleton) pemuatan yang bentuknya mirip konten aslinya
function kerangka(jenis, n) {
  const satu = {
    stat: '<div class="stat skel-stat"><span class="skeleton skel-ikon"></span><span class="skeleton skel-w40"></span><span class="skeleton skel-besar skel-w70"></span><span class="skeleton skel-w50"></span></div>',
    baris: '<div class="skel-baris"><span class="skeleton skel-bulat"></span><span class="skel-teks"><span class="skeleton skel-w70"></span><span class="skeleton skel-w40"></span></span><span class="skeleton skel-w20"></span></div>',
    kartu: '<div class="pk skel-kartu"><span class="skeleton skel-foto"></span><span class="skel-isi"><span class="skeleton skel-w70"></span><span class="skeleton skel-w40"></span></span></div>',
    tiket: '<div class="tiket skel-tiket"><span class="skeleton skel-besar"></span><span class="skeleton skel-w70"></span><span class="skeleton skel-w50"></span><span class="skeleton skel-w70"></span></div>'
  }[jenis] || '<div class="skeleton"></div>';
  return new Array((n || 1) + 1).join(satu);
}
// Ubah tautan berbagi Google Drive menjadi tautan gambar langsung
function urlFoto(u) {
  u = String(u || '').trim();
  const m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=|thumbnail\?id=)([\w-]{20,})/);
  return m ? 'https://lh3.googleusercontent.com/d/' + m[1] + '=w800' : u;
}
const LABEL_MENU = { BestSeller: 'Best Seller', Rekomendasi: 'Recommended', Baru: 'Menu Baru', Promo: 'Promo' };
// Foto kartu menu: ikon pengganti selalu ada di belakang, foto menutupinya (hilang sendiri jika gagal dimuat)
function fotoKartu(m, ikon) {
  const u = urlFoto(m.FotoURL);
  // Gambar bawaan (logo Garasi Morasa oranye) selalu ada di belakang; foto menutupinya, dan hilang sendiri bila gagal dimuat
  return '<span class="pk-kosong"><span class="logo-default" aria-hidden="true"></span></span>' +
    (u ? '<img src="' + esc(u) + '" alt="' + esc(m.NamaMenu) + '" loading="lazy" referrerpolicy="no-referrer" data-hilang-gagal>' : '') +
    (LABEL_MENU[m.Label] ? '<span class="pk-label pk-label-' + esc(String(m.Label).toLowerCase()) + '">' + LABEL_MENU[m.Label] + '</span>' : '');
}
const KELOMPOK_HP = [
  { judul: 'Penjualan', menu: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'] },
  { judul: 'Pelanggan & menu', menu: ['m7', 'm12', 'm8', 'm9'] },
  { judul: 'Keuangan & pengelolaan', menu: ['m10', 'm11', 'm14', 'm13'] }
];
const LABEL_HP = { m3: 'Denah Meja', m7: 'Pelanggan', m12: 'Menu QR', m14: 'Operasional' };
const LABEL_TIPE = { MakanDiSini: 'Di Tempat', BawaPulang: 'Bawa Pulang', Ojol: 'Pesan Antar', PreOrder: 'Pre-order' };
const LABEL_METODE = { Tunai: 'Tunai', QRIS: 'QRIS', Debit: 'Debit', Transfer: 'Transfer', Ewallet: 'E-wallet', Kasbon: 'Kasbon' };
function td(label, isi, kelas) { return '<td data-l="' + esc(label) + '"' + (kelas ? ' class="' + kelas + '"' : '') + '>' + isi + '</td>'; }
function tombolAksi(aksi, id, ikon, label) {
  return '<button class="tombol-ikon" type="button" data-aksi="' + aksi + '" data-id="' + esc(id) + '" aria-label="' + esc(label) + '"><svg class="ikon"><use href="#' + ikon + '"/></svg></button>';
}
function barisDaftar(judul, sub, nilai, kelasNilai) {
  return '<div class="baris"><span class="baris-teks"><strong>' + esc(judul) + '</strong>' + (sub ? '<span class="baris-sub">' + esc(sub) + '</span>' : '') +
    '</span><span class="baris-nilai ' + (kelasNilai || '') + '">' + esc(nilai) + '</span></div>';
}
function daftarMeter(el, obj, labelFn) {
  const kunci = Object.keys(obj || {});
  if (!kunci.length) { el.innerHTML = '<p class="kosong-kecil">Belum ada data.</p>'; return; }
  const maks = Math.max.apply(null, kunci.map(function (k) { return num(obj[k]); })) || 1;
  // Model: nama & nominal satu baris, batang tebal di bawahnya (panjang relatif terhadap nilai terbesar)
  el.innerHTML = kunci.sort(function (a, b) { return num(obj[b]) - num(obj[a]); }).map(function (k) {
    const label = labelFn ? labelFn(k) : k;
    return '<div class="dm-baris" title="' + esc(label + ': ' + rp(obj[k])) + '"><div class="dm-atas"><span class="dm-nama">' + esc(label) + '</span><span class="dm-nilai angka">' + esc(rp(obj[k])) +
      '</span></div><span class="dm-batang" style="width:' + Math.max(4, Math.round(num(obj[k]) / maks * 100)) + '%"></span></div>';
  }).join('');
}
// ===== AKHIR BLOK: SCRIPT_CORE =====


// ===== BLOK: DATA_MASTER =====
function bangunPeta() {
  const m = S.master;
  const peta = function (daftar) { const o = {}; (daftar || []).forEach(function (x) { o[x.ID] = x; }); return o; };
  const grup = {}, opsi = {};
  (m.grupVarian || []).slice().sort(function (a, b) { return num(a.Urutan) - num(b.Urutan); }).forEach(function (g) { (grup[g.MenuID] = grup[g.MenuID] || []).push(g); });
  (m.opsiVarian || []).forEach(function (o) { (opsi[o.GrupID] = opsi[o.GrupID] || []).push(o); });
  S.peta = {
    menu: peta(m.menu), kategori: peta(m.kategori), meja: peta(m.meja), area: peta(m.area), diskon: peta(m.diskon),
    pelanggan: peta(m.pelanggan), bahan: peta(m.bahan), grup: grup, opsi: opsi
  };
}
function gantiBaris(daftar, baris) {
  const i = daftar.findIndex(function (x) { return x.ID === baris.ID; });
  if (i > -1) daftar[i] = baris; else daftar.push(baris);
}
function buangBaris(daftar, id) {
  const i = daftar.findIndex(function (x) { return x.ID === id; });
  if (i > -1) daftar.splice(i, 1);
}
function simpanCache() {
  simpanLokal.taruh('gm_cache', { pengguna: S.pengguna, pengaturan: S.pengaturan, pilihan: S.pilihan, master: S.master, pesananAktif: S.pesananAktif, urlApp: S.urlApp });
}
function hitungHargaItem(menu, opsiIds, peta) {
  const P = peta || S.peta;
  let tambahan = 0;
  const nama = [];
  (P.grup[menu.ID] || []).forEach(function (g) {
    (P.opsi[g.ID] || []).forEach(function (o) {
      if (opsiIds.indexOf(String(o.ID)) > -1) { tambahan += num(o.TambahanHarga); nama.push(o.NamaOpsi); }
    });
  });
  return { harga: num(menu.Harga) + tambahan, varian: nama.join(', ') };
}
function hitungTotal(items, diskonId, pajak) {
  const sub = jumlah(items, function (x) { return x.Subtotal; });
  let disk = 0;
  const d = diskonId ? S.peta.diskon[diskonId] : null;
  if (d) {
    let basis = sub;
    if (d.BerlakuUntuk === 'Kategori') {
      basis = jumlah(items.filter(function (x) { const m = S.peta.menu[x.MenuID]; return m && m.KategoriID === d.KategoriID; }), function (x) { return x.Subtotal; });
    }
    disk = d.Jenis === 'Persen' ? Math.round(basis * num(d.Nilai) / 100) : Math.min(num(d.Nilai), basis);
  }
  const pj = pajak || { tarif: num(S.pengaturan.TarifPajak), termasuk: S.pengaturan.HargaTermasukPajak === 'Ya' };
  let pajakNilai, total;
  if (pj.termasuk) { total = sub - disk; pajakNilai = Math.round(total - total / (1 + pj.tarif / 100)); } else { pajakNilai = Math.round((sub - disk) * pj.tarif / 100); total = sub - disk + pajakNilai; }
  return { Subtotal: sub, NilaiDiskon: disk, Pajak: pajakNilai, Total: total };
}
function opsiDariVarian(menuId, teks) {
  const nama = String(teks || '').split(', ').filter(Boolean);
  const hasil = [];
  (S.peta.grup[menuId] || []).forEach(function (g) {
    (S.peta.opsi[g.ID] || []).forEach(function (o) { if (nama.indexOf(o.NamaOpsi) > -1) hasil.push(String(o.ID)); });
  });
  return hasil;
}
function diskonBerlaku(d) {
  if (!d || d.Status !== 'Aktif') return false;
  if (d.JamMulai && d.JamSelesai) { const j = pad(kini().getHours()) + ':' + pad(kini().getMinutes()); return j >= d.JamMulai && j <= d.JamSelesai; }
  return true;
}
function opsiDiskon(terpilih) {
  return (S.master.diskon || []).filter(function (d) { return diskonBerlaku(d) || d.ID === terpilih; })
    .map(function (d) { return { v: d.ID, t: d.NamaDiskon + ' (' + (d.Jenis === 'Persen' ? num(d.Nilai) + '%' : rp(d.Nilai)) + ')' }; });
}
function opsiPelanggan() {
  return (S.master.pelanggan || []).slice().sort(function (a, b) { return a.NamaPelanggan < b.NamaPelanggan ? -1 : 1; })
    .map(function (p) { return { v: p.ID, t: p.NamaPelanggan + (p.NoHP ? ' · ' + p.NoHP : '') }; });
}
const TANPA_MEJA = '__LANGSUNG';
function namaMeja(id) { const m = S.peta.meja[id]; return m ? 'Meja ' + m.NomorMeja : ''; }
function semuaPesanan() { return S.pesananAktif.concat(S.pesananLokal); }
function cariPesanan(id) { return semuaPesanan().filter(function (x) { return x.pesanan.ID === id; })[0]; }
function simpanPesananLokal() { simpanLokal.taruh('gm_lokal', S.pesananLokal); }
// ===== AKHIR BLOK: DATA_MASTER =====


// ===== BLOK: OFFLINE_SINKRON =====
const Antrean = {
  sedang: false,
  daftar: function () { return simpanLokal.ambil('gm_antrean', []); },
  simpan: function (a) { simpanLokal.taruh('gm_antrean', a); perbaruiIndikator(); },
  tambah: function (fn, args, label) {
    const a = this.daftar();
    // Waktu perangkat ikut dikirim agar server bisa memasukkan transaksi ke periode operasional saat ia dibuat
    if (args[0] && typeof args[0] === 'object' && !args[0].waktuOffline) args[0] = Object.assign({}, args[0], { waktuOffline: Date.now() });
    a.push({ id: uuid(), fn: fn, args: args, label: label, waktu: Date.now() });
    this.simpan(a);
  },
  kirim: function () {
    const self = this;
    if (self.sedang || !navigator.onLine || !S.token || !self.daftar().length) return Promise.resolve();
    self.sedang = true;
    perbaruiIndikator();
    let terkirim = 0;
    const petaKode = simpanLokal.ambil('gm_peta_kode', {});
    const langkah = function () {
      const a = self.daftar();
      if (!a.length) return Promise.resolve();
      const op = a[0];
      const arg = op.args.slice();
      if (arg[0] && arg[0].pesananKode && !arg[0].pesananId) {
        if (!petaKode[arg[0].pesananKode]) { self.simpan(a.slice(1)); toast('Pembayaran offline dilewati karena pesanannya tidak ditemukan: ' + op.label, 'error'); return langkah(); }
        arg[0] = Object.assign({}, arg[0], { pesananId: petaKode[arg[0].pesananKode] });
      }
      return panggil.apply(null, [op.fn].concat(arg)).then(function (data) {
        if (op.fn === 'simpanPesanan' && data && data.pesanan) {
          petaKode[data.pesanan.KodeUnik] = data.pesanan.ID;
          simpanLokal.taruh('gm_peta_kode', petaKode);
          S.pesananLokal = S.pesananLokal.filter(function (x) { return x.pesanan.KodeUnik !== data.pesanan.KodeUnik; });
          simpanPesananLokal();
        }
        terkirim++;
        self.simpan(self.daftar().filter(function (x) { return x.id !== op.id; }));
        return langkah();
      }).catch(function (e) {
        if (e.jaringan) return null;
        if (/SESI|login/i.test(e.message)) return null;
        self.simpan(self.daftar().filter(function (x) { return x.id !== op.id; }));
        toast('Data offline ditolak server (' + op.label + '): ' + e.message, 'error');
        return langkah();
      });
    };
    return langkah().then(function () {
      self.sedang = false;
      perbaruiIndikator();
      if (terkirim) {
        toast(terkirim + ' data offline berhasil dikirim.', 'sukses');
        return segarkanSemua();
      }
      return null;
    });
  }
};

function antreAtauKirim(fn, payload, label, saatAntre) {
  return panggil(fn, payload).catch(function (e) {
    if (!e.jaringan) throw e;
    Antrean.tambah(fn, [payload], label);
    toast('Offline: ' + label + ' disimpan di perangkat dan akan dikirim otomatis.', 'info');
    if (saatAntre) saatAntre();
    const err = new Error('ANTRE');
    err.antre = true;
    throw err;
  });
}

function setOnline(on) {
  if (S.offline === !on) return;
  S.offline = !on;
  perbaruiIndikator();
  if (on) Antrean.kirim();
}
function perbaruiIndikator() {
  const off = S.offline || !navigator.onLine;
  const k = $('status-koneksi');
  k.className = 'indikator ' + (off ? 'indikator-offline' : 'indikator-online');
  k.hidden = !off;   // saat online tidak perlu ditampilkan; hanya muncul bila koneksi putus
  $('ikon-koneksi').setAttribute('href', off ? '#i-offline' : '#i-online');
  $('teks-koneksi').textContent = off ? 'Offline' : 'Online';
  $('banner-offline').hidden = !off || !S.token;
  const n = Antrean.daftar().length;
  $('status-sinkron').hidden = !n;
  $('status-sinkron').classList.toggle('memuat', Antrean.sedang);
  $('teks-sinkron').textContent = Antrean.sedang ? 'Mengirim ' + n + ' data…' : n + ' belum terkirim';
}
window.addEventListener('online', function () { S.offline = false; perbaruiIndikator(); Antrean.kirim(); });
window.addEventListener('offline', function () { S.offline = true; perbaruiIndikator(); });
$('status-sinkron').addEventListener('click', function () {
  if (!navigator.onLine) { toast('Masih offline. Data akan dikirim saat koneksi kembali.', 'info'); return; }
  Antrean.kirim();
});
$('status-koneksi').addEventListener('click', function () {
  toast(S.offline || !navigator.onLine ? 'Perangkat sedang offline.' : 'Terhubung ke server.', 'info');
});
// ===== AKHIR BLOK: OFFLINE_SINKRON =====


// ===== BLOK: NAVIGASI =====
const MENU = [
  { id: 'm1', judul: 'Dashboard', ikon: 'i-nav-dashboard', akses: ['Admin', 'Kasir'] },
  { id: 'm2', judul: 'Kasir', ikon: 'i-nav-kasir', akses: ['Admin', 'Kasir'] },
  { id: 'm3', judul: 'Denah Meja', tab: 'Denah', ikon: 'i-nav-denah', akses: ['Admin', 'Kasir'] },
  { id: 'm4', judul: 'Pembayaran', ikon: 'i-bayar', akses: ['Admin', 'Kasir'] },
  { id: 'm5', judul: 'Tiket Dapur', ikon: 'i-nav-dapur', akses: ['Admin', 'Kasir', 'Dapur'] },
  { id: 'm6', judul: 'Pre-order', ikon: 'i-nav-po', akses: ['Admin', 'Kasir'] },
  { id: 'm7', judul: 'Pelanggan & Piutang', ikon: 'i-nav-pelanggan', akses: ['Admin', 'Kasir'] },
  { id: 'm12', judul: 'Menu Digital & QR', ikon: 'i-nav-qr', akses: ['Admin', 'Kasir'] },
  { id: 'm8', judul: 'Kelola Menu', ikon: 'i-nav-menu', akses: ['Admin'] },
  { id: 'm9', judul: 'Stok Bahan', ikon: 'i-stok', akses: ['Admin'] },
  { id: 'm10', judul: 'Pengeluaran', ikon: 'i-nav-pengeluaran', akses: ['Admin', 'Kasir'] },
  { id: 'm11', judul: 'Laporan', ikon: 'i-nav-laporan', akses: ['Admin'] },
  { id: 'm14', judul: 'Operasional & Jam Kerja', tab: 'Operasional', ikon: 'i-jam', akses: ['Admin', 'Kasir'] },
  { id: 'm13', judul: 'Pengaturan', ikon: 'i-nav-atur', akses: ['Admin'] }
];
const HALAMAN = {};
function boleh(id) {
  const m = MENU.filter(function (x) { return x.id === id; })[0];
  const r = S.pengguna.role === 'Owner' ? 'Admin' : S.pengguna.role; // Owner = seluruh hak Admin
  return !!m && m.akses.indexOf(r) > -1;
}

function bangunNavigasi() {
  MENU.forEach(function (m) { $('nav-' + m.id).hidden = !boleh(m.id); });
  const prioritas = ['m2', 'm3', 'm4', 'm1', 'm5'].filter(boleh).slice(0, 4);
  $('tabbar').innerHTML = prioritas.map(function (id) {
    const m = MENU.filter(function (x) { return x.id === id; })[0];
    return '<button class="tab-item" type="button" data-menu="' + id + '"><span class="tab-ikon"><svg class="ikon"><use href="#' + m.ikon + '"/></svg></span>' + esc(m.tab || m.judul.split(' ')[0]) + '</button>';
  }).join('') + '<button id="tab-lainnya" class="tab-item" type="button"><span class="tab-ikon"><svg class="ikon"><use href="#i-lainnya"/></svg></span>Lainnya</button>';
  // Menu HP: dikelompokkan, ikon di kotak lembut, label pendek
  $('sheet-lainnya-isi').innerHTML = KELOMPOK_HP.map(function (k) {
    const isi = k.menu.filter(boleh).map(function (id) {
      const m = MENU.filter(function (x) { return x.id === id; })[0];
      return '<button type="button" class="menu-hp-item" data-menu="' + m.id + '"><span class="menu-hp-ikon ikon-3d ikon-' + m.id + '"><svg class="ikon"><use href="#' + m.ikon + '"/></svg>' +
        (m.id === 'm5' ? '<span class="tab-angka" data-tiket-angka hidden></span>' : '') + (m.id === 'm9' ? '<span class="tab-angka tab-angka-kuning" data-stok-angka hidden></span>' : '') + '</span><span class="menu-hp-label">' + esc(LABEL_HP[m.id] || m.judul) + '</span></button>';
    }).join('');
    return isi ? '<p class="menu-hp-kelompok">' + k.judul + '</p><div class="menu-hp-grid">' + isi + '</div>' : '';
  }).join('');
  $$('#tabbar [data-menu="m5"]').forEach(function (b) { b.insertAdjacentHTML('beforeend', '<span class="tab-angka" data-tiket-angka hidden></span>'); });
  if (S.tiketRingkas) perbaruiBadgeTiket(S.tiketRingkas);
  perbaruiStokMenipis(true);
  $('user-nama').textContent = S.pengguna.nama;
  $('user-role').textContent = S.pengguna.role;
  $('user-inisial').textContent = inisial(S.pengguna.nama);
}
document.addEventListener('click', function (e) {
  const t = e.target.closest('[data-menu]');
  if (t && !t.closest('.halaman')) { $('sheet-lainnya').hidden = true; buka(t.getAttribute('data-menu')); return; }
  if (e.target.closest('#tab-lainnya')) $('sheet-lainnya').hidden = false;
});
$('btn-tutup-lainnya').addEventListener('click', function () { $('sheet-lainnya').hidden = true; });

function buka(id, opsi) {
  if (!boleh(id)) { toast('Anda tidak punya akses ke menu ini.', 'error'); return; }
  const m = MENU.filter(function (x) { return x.id === id; })[0];
  if (S.menu === 'm5' && id !== 'm5') { jagaLayar(false); hentikanDering(); }
  S.menu = id;
  document.body.setAttribute('data-halaman', id);
  if (typeof renderNotifSiap === 'function') renderNotifSiap();
  sesiLokal.taruh('gm_menu', id);
  $$('.halaman').forEach(function (h) { h.hidden = h.id !== id; });
  $$('.nav-item').forEach(function (n) { n.classList.toggle('aktif', n.getAttribute('data-menu') === id); });
  $$('.tab-item, .menu-hp-item').forEach(function (n) { n.classList.toggle('aktif', n.getAttribute('data-menu') === id); });
  $('judul-halaman').textContent = m.judul;
  document.title = m.judul + ' · ' + (S.pengaturan.NamaToko || 'Garasi Morasa');
  $('konten').scrollTop = 0;
  window.scrollTo(0, 0);
  renderOpsGlobal();
  if (HALAMAN[id] && HALAMAN[id].tampil) HALAMAN[id].tampil(opsi || {});
}

// Tanda di menu Tiket Dapur: jumlah tiket yang masih berjalan per stasiun (Bar / Dapur)
function perbaruiBadgeTiket(r) {
  if (!r) return;
  S.tiketRingkas = r;
  const isi = (r.Bar ? '<span class="tag tag-bar">Bar ' + r.Bar + '</span>' : '') + (r.Dapur ? '<span class="tag tag-dapur">Dapur ' + r.Dapur + '</span>' : '');
  const judul = r.total ? r.total + ' tiket belum selesai: ' + r.baru + ' pesanan masuk, ' + r.proses + ' siap disajikan' : '';
  $$('[data-tiket-badge]').forEach(function (el) { el.innerHTML = isi; el.hidden = !r.total; el.title = judul; });
  $$('[data-tiket-angka]').forEach(function (el) { el.textContent = r.total > 99 ? '99+' : r.total; el.hidden = !r.total; });
  const lain = $('tab-lainnya');
  if (lain) lain.classList.toggle('ada-titik', !!r.total && boleh('m5') && !$('tabbar').querySelector('[data-menu="m5"]'));
  $('nav-m5').classList.toggle('tiket-dua', r.Bar > 0 && r.Dapur > 0);
  if (boleh('m5')) $('nav-m5').setAttribute('aria-label', 'Tiket Dapur' + (r.total ? ', ' + judul : ''));
}

function perbaruiNotifQR(n, awal) {
  const lama = S.qrMenunggu;
  S.qrMenunggu = n;
  const bisa = boleh('m12');
  $('btn-notif-qr').hidden = !bisa || !n;
  $('notif-qr-jumlah').textContent = n;
  $('nav-qr-jumlah').hidden = !n;
  $('nav-qr-jumlah').textContent = n;
  if (bisa && n > lama && !awal) toast('Ada ' + n + ' pesanan baru dari QR menunggu dicek.', 'info');
  // Banner + dering di perangkat kasir saat pelanggan mengirim pesanan dari QR meja
  if (typeof notifQR === 'function') notifQR(bisa ? n : 0, !awal && bisa && n > lama);
}
$('btn-notif-qr').addEventListener('click', function () { buka('m12'); });

// ---------- Peringatan stok menipis (Dashboard, Kasir, menu Stok) ----------
function hitungMenipisLokal() {
  return (S.master.bahan || []).filter(function (b) { return num(b.StokMinimum) > 0 ? num(b.Stok) <= num(b.StokMinimum) : num(b.Stok) <= 0; })
    .map(function (b) { return { ID: b.ID, NamaBahan: b.NamaBahan, Stok: num(b.Stok), StokMinimum: num(b.StokMinimum), Satuan: b.Satuan, Habis: num(b.Stok) <= 0 }; })
    .sort(function (a, b) { return (b.Habis - a.Habis) || (a.Stok / Math.max(a.StokMinimum, 1e-9)) - (b.Stok / Math.max(b.StokMinimum, 1e-9)); });
}
function teksStok(x) { return x.Habis ? 'habis' : num(x.Stok).toLocaleString('id-ID') + '/' + num(x.StokMinimum).toLocaleString('id-ID') + ' ' + x.Satuan; }
function perbaruiStokMenipis(awal, daftarBaru) {
  if (daftarBaru) {
    const lama = (S.stokMenipis || []).map(function (x) { return x.ID; });
    const baru = daftarBaru.filter(function (x) { return lama.indexOf(x.ID) < 0; });
    S.stokMenipis = daftarBaru;
    // Bahan yang baru saja menipis/habis → pemberitahuan sekali
    if (!awal && S.stokSiap && baru.length && S.pengguna && S.pengguna.role !== 'Dapur') {
      toast((baru.length === 1 ? 'Stok ' + baru[0].NamaBahan + ' ' + (baru[0].Habis ? 'habis' : 'menipis (' + teksStok(baru[0]) + ')') : baru.length + ' bahan mulai menipis: ' + baru.map(function (x) { return x.NamaBahan; }).join(', ')) + '.', 'info');
    }
    S.stokSiap = true;
  }
  const d = S.stokMenipis || [];
  const n = d.length, habis = d.filter(function (x) { return x.Habis; }).length;
  const bisaStok = boleh('m9');
  $('nav-stok-jumlah').hidden = !n || !bisaStok;
  $('nav-stok-jumlah').textContent = n;
  $$('[data-stok-angka]').forEach(function (el) { el.textContent = n > 99 ? '99+' : n; el.hidden = !n; });
  const nama = function (maks) {
    return d.slice(0, maks).map(function (x) { return '<b>' + esc(x.NamaBahan) + '</b> <span>' + esc(teksStok(x)) + '</span>'; }).join(' · ') + (n > maks ? ' · +' + (n - maks) + ' lainnya' : '');
  };
  // Dashboard
  const dash = $('m1-stok');
  dash.hidden = !n;
  if (n) {
    dash.className = 'peringatan-stok' + (habis ? ' peringatan-habis' : '');
    dash.innerHTML = '<span class="ps-ikon"><svg class="ikon"><use href="#i-awas"/></svg></span><div class="ps-teks"><strong>' +
      esc(habis ? habis + ' bahan habis' + (n > habis ? ', ' + (n - habis) + ' menipis' : '') : n + ' bahan menipis') + '</strong><p>' + nama(5) + '</p></div>' +
      (bisaStok ? '<button type="button" class="tombol tombol-garis tombol-kecil" data-buka-stok>Lihat stok</button>' : '');
  }
  // Kasir: strip ringkas, bisa ditutup sampai daftar berubah
  const kunci = d.map(function (x) { return x.ID + (x.Habis ? 'h' : ''); }).join(',');
  const ditutup = sesiLokal.ambil('gm_stok_tutup') === kunci;
  const strip = $('m2-stok');
  strip.hidden = !n || ditutup;
  if (n && !ditutup) {
    strip.className = 'strip-stok' + (habis ? ' strip-habis' : '');
    strip.innerHTML = '<svg class="ikon"><use href="#i-awas"/></svg><span class="ss-teks">' + (habis ? 'Habis/menipis: ' : 'Stok menipis: ') + nama(3) + '</span>' +
      (bisaStok ? '<button type="button" class="ss-lihat" data-buka-stok>Lihat</button>' : '') +
      '<button type="button" class="ss-tutup" aria-label="Sembunyikan peringatan stok" data-stok-tutup="' + esc(kunci) + '"><svg class="ikon"><use href="#i-tutup"/></svg></button>';
  }
}
document.addEventListener('click', function (e) {
  if (e.target.closest('[data-buka-stok]')) { buka('m9'); return; }
  const t = e.target.closest('[data-stok-tutup]');
  if (!t) return;
  sesiLokal.taruh('gm_stok_tutup', t.getAttribute('data-stok-tutup'));
  $('m2-stok').hidden = true;
});


let tik = 0;
setInterval(function () {
  if (!S.token || document.hidden || S.offline || !navigator.onLine) return;
  tik++;
  if (S.menu === 'm5') HALAMAN.m5.muat(true);
  if (S.menu === 'm12') HALAMAN.m12.muat(true);
  if (S.menu === 'm1' && tik % 4 === 0) HALAMAN.m1.muat(true);
  if (S.pengguna && S.pengguna.role !== 'Dapur') {
    panggilLatar('pantau').then(terapkanPantau).catch(function () { /* dicoba lagi pada putaran berikutnya */ });
  }
  if (Antrean.daftar().length) Antrean.kirim();
}, 15000);

function terapkanPantau(d) {
  S.master.meja = d.meja;
  S.pesananAktif = d.pesananAktif;
  cekPesananSiap(d.pesananAktif);
  if (d.waktuServer) S.selisih = keDate(d.waktuServer) - Date.now();
  bangunPeta();
  simpanCache();
  perbaruiNotifQR(d.qrMenunggu);
  if (d.operasional) terapkanOps(d.operasional);
  if (d.tiketRingkas) perbaruiBadgeTiket(d.tiketRingkas);
  if (d.stokMenipis) perbaruiStokMenipis(false, d.stokMenipis);
  HALAMAN.m2.perbaruiInfo();
  if (S.menu === 'm3' && !MJ.atur) HALAMAN.m3.render();
  if (S.menu === 'm4' && $('m4-bayar').hidden) HALAMAN.m4.renderDaftar();
}
function segarkanSemua() {
  if (!S.token || !navigator.onLine) return Promise.resolve();
  return panggil('muatAwal').then(function (d) { terapkanAwal(d); if (S.menu && HALAMAN[S.menu].segarkan) HALAMAN[S.menu].segarkan(); }).catch(function () { /* tetap pakai data terakhir */ });
}
// ===== AKHIR BLOK: NAVIGASI =====


// ===== BLOK: LOGIN_SESI =====
function terapkanAwal(d) {
  S.pengguna = d.pengguna;
  S.pengaturan = d.pengaturan || {};
  S.pilihan = d.pilihan || {};
  S.urlApp = d.urlApp || alamatSitus();
  if (d.waktuServer) S.selisih = keDate(d.waktuServer) - Date.now();
  if (d.master) S.master = d.master;
  if (d.pesananAktif) S.pesananAktif = d.pesananAktif;
  if (d.dashboard) S.dashboard = d.dashboard;
  bangunPeta();
  simpanCache();
  if (d.qrMenunggu !== undefined) perbaruiNotifQR(d.qrMenunggu, true);
  if (d.operasional) terapkanOps(d.operasional);
  if (d.tiketRingkas) perbaruiBadgeTiket(d.tiketRingkas);
  if (d.stokMenipis) { S.stokMenipis = d.stokMenipis; S.stokSiap = true; }
  if (S.pengguna && $('halaman-app') && !$('halaman-app').hidden) perbaruiStokMenipis(true);
}

function mulaiApp(d) {
  terapkanAwal(d);
  S.pesananLokal = simpanLokal.ambil('gm_lokal', []);
  $('halaman-login').hidden = true;
  $('halaman-app').hidden = false;
  bangunNavigasi();
  perbaruiIndikator();
  const terakhir = sesiLokal.ambil('gm_menu');
  const awal = terakhir && boleh(terakhir) ? terakhir : (S.pengguna.role === 'Dapur' ? 'm5' : S.pengguna.role === 'Kasir' ? 'm2' : 'm1');
  buka(awal);
  Antrean.kirim();
}

function tampilLogin(pesan) {
  $('halaman-app').hidden = true;
  $('halaman-login').hidden = false;
  $('login-pesan').hidden = !pesan;
  $('login-pesan').textContent = pesan || '';
  setTimeout(function () { $('login-username').focus(); }, 50);
}

function sesiHabis(pesan) {
  S.token = '';
  sesiLokal.hapus('gm_token');
  tampilLogin(pesan || 'Sesi berakhir, silakan login ulang.');
}

$('btn-login-lihat').addEventListener('click', function () {
  const p = $('login-password'), lihat = p.type === 'password';
  p.type = lihat ? 'text' : 'password';
  this.setAttribute('aria-pressed', lihat ? 'true' : 'false');
  this.setAttribute('aria-label', lihat ? 'Sembunyikan password' : 'Tampilkan password');
  p.focus();
});
$('form-login').addEventListener('submit', function (e) {
  e.preventDefault();
  const u = $('login-username'), p = $('login-password'), btn = $('btn-login');
  if (!u.value.trim()) { tandaiSalah(u, 'Username wajib diisi.'); return; }
  if (!p.value) { tandaiSalah(p, 'Password wajib diisi.'); return; }
  $('login-pesan').hidden = true;
  tombolMuat(btn, true);
  panggil('login', u.value.trim(), p.value, ringkasPerangkat()).then(function (d) {
    S.token = d.token;
    sesiLokal.taruh('gm_token', d.token);
    p.value = '';
    if (!d.wajibGanti) return panggil('muatAwal');
    // Password bawaan/sementara: wajib diganti sebelum masuk aplikasi
    tombolMuat(btn, false);
    return mintaGantiWajib().then(function (ok) {
      if (!ok) { const e = new Error(''); e.batal = true; throw e; }
      return panggil('muatAwal');
    });
  }).then(function (d) {
    mulaiApp(d);
    toast('Selamat datang, ' + S.pengguna.nama + '.', 'sukses');
  }).catch(function (err) {
    if (err.batal) return;
    $('login-pesan').textContent = err.message;
    $('login-pesan').hidden = false;
  }).then(function () { tombolMuat(btn, false); });
});

function keluar() {
  const n = Antrean.daftar().length;
  konfirmasi({
    judul: 'Keluar dari aplikasi?',
    pesan: n ? 'Masih ada ' + n + ' data belum terkirim. Data tetap tersimpan di perangkat ini dan dikirim setelah login berikutnya.' : 'Anda perlu login lagi untuk masuk.',
    ya: 'Keluar', bahaya: false
  }).then(function (ya) {
    if (!ya) return;
    panggil('logout').catch(function () { /* tetap keluar walau offline */ });
    S.token = '';
    sesiLokal.hapus('gm_token');
    sesiLokal.hapus('gm_menu');
    simpanLokal.hapus('gm_cache');
    $('sheet-lainnya').hidden = true;
    tampilLogin('');
  });
}
$('btn-keluar').addEventListener('click', keluar);
$('btn-keluar-hp').addEventListener('click', keluar);

// Ringkasan perangkat untuk riwayat login (tanpa data pribadi)
function ringkasPerangkat() {
  const ua = navigator.userAgent || '';
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows' : /Mac OS/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : 'Lainnya';
  const br = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser lain';
  return os + ' · ' + br;
}
function syaratPassword(pw) {
  if (pw.length < 8) return 'Password minimal 8 karakter.';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Password harus berisi huruf dan angka.';
  if (pw.toLowerCase() === 'admin123') return 'Jangan memakai password bawaan.';
  return '';
}
// Mode wajib ganti password: popup tidak bisa ditutup, hanya Simpan atau Keluar
let GANTI_WAJIB = null;
function mintaGantiWajib() {
  if (GANTI_WAJIB) return GANTI_WAJIB.janji;
  let selesai;
  const janji = new Promise(function (r) { selesai = r; });
  GANTI_WAJIB = { janji: janji, selesai: selesai };
  $('form-password').reset();
  $('modal-password').classList.add('wajib');
  $('gp-judul').textContent = 'Buat password baru';
  $('gp-info').hidden = false;
  bukaModal('modal-password');
  setTimeout(function () { $('gp-lama').focus(); }, 50);
  return janji;
}
function akhiriGantiWajib(ok) {
  const t = GANTI_WAJIB;
  GANTI_WAJIB = null;
  $('modal-password').classList.remove('wajib');
  $('gp-judul').textContent = 'Ganti password';
  $('gp-info').hidden = true;
  tutupModal('modal-password');
  if (t) t.selesai(ok);
}
$('btn-gp-keluar').addEventListener('click', function () {
  panggil('logout').catch(function () { /* abaikan */ });
  S.token = '';
  sesiLokal.hapus('gm_token');
  akhiriGantiWajib(false);
  tampilLogin('');
});

function bukaGantiPassword() {
  $('form-password').reset();
  $('sheet-lainnya').hidden = true;
  bukaModal('modal-password');
}
$('btn-password').addEventListener('click', bukaGantiPassword);
$('btn-password-hp').addEventListener('click', bukaGantiPassword);
$('form-password').addEventListener('submit', function (e) {
  e.preventDefault();
  const lama = $('gp-lama'), baru = $('gp-baru'), ulang = $('gp-ulang');
  if (!lama.value) return tandaiSalah(lama, 'Password lama wajib diisi.');
  const salah = syaratPassword(baru.value);
  if (salah) return tandaiSalah(baru, salah);
  if (baru.value === lama.value) return tandaiSalah(baru, 'Password baru harus berbeda dari password lama.');
  if (baru.value !== ulang.value) return tandaiSalah(ulang, 'Ulangi password baru dengan benar.');
  tombolMuat($('btn-gp-simpan'), true);
  panggil('gantiPassword', lama.value, baru.value).then(function () {
    if (GANTI_WAJIB) akhiriGantiWajib(true); else tutupModal('modal-password');
    toast('Password berhasil diganti.', 'sukses');
  }).catch(gagal).then(function () { tombolMuat($('btn-gp-simpan'), false); });
});
// ===== AKHIR BLOK: LOGIN_SESI =====


// ===== BLOK: VARIAN =====
const V = { mode: '', menu: null, qty: 1, opsi: [], peta: null, selesai: null };
function bukaVarian(menu, o) {
  V.mode = o.mode;
  V.menu = menu;
  V.qty = o.qty || 1;
  V.opsi = (o.opsi || []).map(String);
  V.peta = o.peta || S.peta;
  V.selesai = o.selesai;
  $('varian-judul').textContent = menu.NamaMenu;
  $('varian-deskripsi').hidden = !menu.Deskripsi;
  $('varian-deskripsi').textContent = String(menu.Deskripsi || '').replace(' [CONTOH]', '');
  const fotoV = o.mode === 'publik' && menu.FotoURL;
  $('varian-foto').hidden = !fotoV;
  if (fotoV) { $('varian-foto').src = urlFoto(menu.FotoURL); $('varian-foto').alt = menu.NamaMenu; } else $('varian-foto').removeAttribute('src');
  $('varian-catatan').value = o.catatan || '';
  const grup = V.peta.grup[menu.ID] || [];
  $('varian-grup').innerHTML = grup.map(function (g) {
    return '<div class="varian-grup" data-grup="' + esc(g.ID) + '"><span class="varian-judul">' + esc(g.NamaGrup) + '</span><span class="varian-aturan' + (g.Wajib === 'Ya' ? ' wajib' : '') + '">' +
      (g.Wajib === 'Ya' ? 'Wajib' : 'Opsional') + ' · ' + (g.PilihBanyak === 'Ya' ? 'boleh lebih dari satu' : 'pilih satu') + '</span><div class="varian-opsi">' +
      (V.peta.opsi[g.ID] || []).map(function (op) {
        const tambahan = op.TambahanHarga === null || op.TambahanHarga === undefined ? '' : (num(op.TambahanHarga) ? ' +' + ribu(op.TambahanHarga) : '');
        return '<button type="button" class="opsi' + (V.opsi.indexOf(String(op.ID)) > -1 ? ' aktif' : '') + '" data-opsi="' + esc(op.ID) + '" data-grup="' + esc(g.ID) + '">' + esc(op.NamaOpsi) + esc(tambahan) + '</button>';
      }).join('') + '</div></div>';
  }).join('');
  $('btn-varian-simpan').textContent = o.label || 'Tambah';
  $('btn-varian-simpan').hidden = false;
  perbaruiVarian();
  bukaModal('modal-varian');
}
function perbaruiVarian() {
  $('varian-qty').textContent = V.qty;
  const h = hitungHargaItem(V.menu, V.opsi, V.peta);
  const adaHarga = V.menu.Harga !== null && V.menu.Harga !== undefined;
  $('varian-harga').textContent = adaHarga ? rp(h.harga) + ' per porsi' : '';
  const label = $('btn-varian-simpan').textContent.split(' · ')[0];
  $('btn-varian-simpan').textContent = label + (adaHarga ? ' · ' + rp(h.harga * V.qty) : '');
}
$('varian-grup').addEventListener('click', function (e) {
  const b = e.target.closest('[data-opsi]');
  if (!b) return;
  const g = (V.peta.grup[V.menu.ID] || []).filter(function (x) { return String(x.ID) === b.getAttribute('data-grup'); })[0];
  const id = b.getAttribute('data-opsi');
  const ada = V.opsi.indexOf(id) > -1;
  if (g.PilihBanyak !== 'Ya') {
    const sesama = (V.peta.opsi[g.ID] || []).map(function (o) { return String(o.ID); });
    V.opsi = V.opsi.filter(function (x) { return sesama.indexOf(x) < 0; });
    if (!ada) V.opsi.push(id);
  } else if (ada) {
    V.opsi = V.opsi.filter(function (x) { return x !== id; });
  } else {
    V.opsi.push(id);
  }
  $$('.opsi', b.parentNode).forEach(function (x) { x.classList.toggle('aktif', V.opsi.indexOf(x.getAttribute('data-opsi')) > -1); });
  perbaruiVarian();
});
$('varian-kurang').addEventListener('click', function () { if (V.qty > 1) { V.qty--; perbaruiVarian(); } });
$('varian-tambah').addEventListener('click', function () { if (V.qty < 99) { V.qty++; perbaruiVarian(); } });
$('btn-varian-simpan').addEventListener('click', function () {
  const kurang = (V.peta.grup[V.menu.ID] || []).filter(function (g) {
    return g.Wajib === 'Ya' && !(V.peta.opsi[g.ID] || []).some(function (o) { return V.opsi.indexOf(String(o.ID)) > -1; });
  });
  if (kurang.length) { toast('Pilih ' + kurang[0].NamaGrup + ' terlebih dahulu.', 'error'); return; }
  tutupModal('modal-varian');
  if (V.selesai) V.selesai({ menu: V.menu, qty: V.qty, opsi: V.opsi.slice(), catatan: $('varian-catatan').value.trim() });
});
// ===== AKHIR BLOK: VARIAN =====


// ===== BLOK: M1_DASHBOARD =====
HALAMAN.m1 = {
  tampil: function () { if (S.dashboard) { this.render(); this.muat(true); } else this.muat(); },
  segarkan: function () { this.render(); },
  muat: function (diam) {
    const self = this;
    if (diam) { panggilLatar('dashboard').then(function (d) { S.dashboard = d; if (S.menu === 'm1') self.render(); }).catch(function () { /* data terakhir tetap tampil */ }); return; }
    if (!S.dashboard) {
      $('m1-kartu').innerHTML = kerangka('stat', 4);
      $('m1-ringkas').innerHTML = '';
      ['m1-terbaru', 'm1-terlaris', 'm1-metode'].forEach(function (id) { $(id).innerHTML = kerangka('baris', 4); });
    }
    tombolMuat($('btn-muat-m1'), true);
    panggil('dashboard').then(function (d) { S.dashboard = d; self.render(); }).catch(gagal)
      .then(function () { tombolMuat($('btn-muat-m1'), false); });
  },
  render: function () {
    const d = S.dashboard;
    if (!d) return;
    $('m1-tanggal').textContent = fmtTanggal(d.tanggal, true);
    const beda = d.penjualanKemarin ? Math.round((d.penjualan - d.penjualanKemarin) / d.penjualanKemarin * 100) : null;
    const produk = d.produkTerjual === undefined ? jumlah(d.terlaris, function (t) { return t.qty; }) : d.produkTerjual;
    // 4 angka utama saja, sisanya di strip ringkas agar layar tidak penuh kartu
    const kartu = [
      ['Omzet hari ini', rp(d.penjualan), beda === null ? 'belum ada data kemarin' : (beda >= 0 ? '▲ ' : '▼ ') + Math.abs(beda) + '% dari kemarin', 'stat-gelap', beda === null ? '' : beda >= 0 ? 'stat-naik' : 'stat-turun', 'i-omzet'],
      ['Transaksi', ribu(d.transaksi), 'rata-rata ' + rp(d.rataNota) + ' / nota', '', '', 'i-struk'],
      ['Produk terjual', ribu(produk), 'porsi hari ini', '', '', 'i-produk'],
      adminKah() && d.labaKotor !== null && d.labaKotor !== undefined
        ? ['Laba kotor', rp(d.labaKotor), d.penjualan ? 'margin ' + Math.round(d.labaKotor / d.penjualan * 100) + '%' : 'belum ada penjualan', '', '', 'i-laba']
        : ['Tagihan belum lunas', ribu((S.pesananAktif || []).length), 'pesanan masih terbuka', '', '', 'i-bayar']
    ];
    $('m1-kartu').innerHTML = kartu.map(function (k) {
      return '<div class="stat stat-kpi ' + k[3] + '"><span class="stat-ikon"><svg class="ikon"><use href="#' + k[5] + '"/></svg></span><span class="stat-label">' + esc(k[0]) + '</span><strong class="stat-nilai">' + esc(k[1]) +
        '</strong><span class="stat-sub ' + k[4] + '">' + esc(k[2]) + '</span></div>';
    }).join('');
    const ringkas = [
      adminKah() ? ['i-pengeluaran', 'Pengeluaran', rp(d.pengeluaran), '', 'm10'] : null,
      ['i-jam', 'Piutang berjalan', rp(d.totalPiutang), d.piutangLewat ? 'teks-merah' : '', 'm7'],
      ['i-po', 'Pre-order besok', ribu(d.preOrderBesok) + ' pesanan', '', 'm6'],
      ['i-denah', 'Meja terisi', d.mejaTerisi + ' / ' + d.mejaTotal, '', 'm3']
    ];
    $('m1-ringkas').innerHTML = ringkas.filter(Boolean).map(function (r) {
      return '<button type="button" class="strip-item" data-buka="' + r[4] + '"' + (boleh(r[4]) ? '' : ' disabled') + '><svg class="ikon"><use href="#' + r[0] + '"/></svg><span class="strip-label">' + esc(r[1]) +
        '</span><strong class="angka ' + r[3] + '">' + esc(r[2]) + '</strong></button>';
    }).join('');
    // Metode pembayaran: batang horizontal sederhana (tetap tampil walau grafik offline)
    const metode = Object.keys(d.metode || {}).sort(function (a, b) { return d.metode[b] - d.metode[a]; });
    const totalMetode = jumlah(metode, function (m) { return d.metode[m]; });
    $('m1-metode-total').textContent = totalMetode ? rp(totalMetode) : '';
    // Donat CSS (conic-gradient): tetap tampil walau offline, plus legenda nominal & persen
    const WARNA_METODE = ['#F57C1F', '#1A1D1F', '#2E90FA', '#12B76A', '#FDB022', '#F97066'];
    let sudut = 0;
    const irisan = metode.map(function (m, i) {
      const awal = sudut;
      sudut += d.metode[m] / totalMetode * 360;
      return WARNA_METODE[i % 6] + ' ' + awal.toFixed(2) + 'deg ' + sudut.toFixed(2) + 'deg';
    });
    $('m1-metode').innerHTML = metode.length ? '<div class="donat-wrap"><div class="donat" style="background:conic-gradient(' + irisan.join(',') + ')" role="img" aria-label="Komposisi metode pembayaran">' +
      '<div class="donat-tengah"><small>' + ribu(jumlah(metode, function (m) { return (d.metodeNota || {})[m] || 0; })) + ' pembayaran</small><strong class="angka">' + esc(rpSingkat(totalMetode)) + '</strong></div></div>' +
      '<div class="donat-legenda">' + metode.map(function (m, i) {
        const pct = Math.round(d.metode[m] / totalMetode * 100);
        return '<div class="dl-baris" title="' + esc((LABEL_METODE[m] || m) + ': ' + rp(d.metode[m])) + '"><i style="background:' + WARNA_METODE[i % 6] + '"></i><span class="dl-nama">' + esc(LABEL_METODE[m] || m) +
          '<small>' + ((d.metodeNota || {})[m] || 0) + ' transaksi</small></span><span class="dl-nilai"><strong class="angka">' + esc(rp(d.metode[m])) + '</strong><small class="angka">' + pct + '%</small></span></div>';
      }).join('') + '</div></div>' : '<p class="kosong-kecil">Belum ada pembayaran hari ini.</p>';
    const terbaru = d.transaksiTerbaru || [];
    $('m1-terbaru').innerHTML = terbaru.length ? terbaru.map(function (t) {
      const tempat = t.meja ? 'Meja ' + t.meja : LABEL_TIPE[t.tipe] || t.tipe;
      return '<div class="baris baris-tx"><span class="tx-ikon"><svg class="ikon"><use href="#i-cek"/></svg></span><span class="baris-teks"><strong>' + esc(t.no + ' · ' + tempat) + '</strong><span class="baris-sub">' +
        esc(fmtJam(t.waktu) + (t.metode.length ? ' · ' + t.metode.map(function (m) { return LABEL_METODE[m] || m; }).join(' + ') : '')) + '</span></span><span class="baris-nilai">' + esc(rp(t.total)) + '</span></div>';
    }).join('') : '<p class="kosong-kecil">Belum ada transaksi lunas hari ini.</p>';
    $('btn-m1-laporan').hidden = !boleh('m11');
    const maks = d.terlaris.length ? d.terlaris[0].qty : 1;
    $('m1-terlaris').innerHTML = d.terlaris.length ? d.terlaris.map(function (t, i) {
      return '<div class="baris baris-laris"><span class="laris-no">' + (i + 1) + '</span><span class="baris-teks"><strong>' + esc(t.nama) + '</strong><span class="meter"><span class="meter-isi" style="width:' + Math.round(t.qty / maks * 100) + '%"></span></span></span><span class="baris-nilai">' + t.qty + ' porsi</span></div>';
    }).join('') : '<p class="kosong-kecil">Belum ada penjualan hari ini.</p>';
    $('m1-bahan').innerHTML = d.bahanMenipis.length ? d.bahanMenipis.map(function (b) { return barisDaftar(b.nama, 'minimum ' + b.minimum + ' ' + b.satuan, b.stok + ' ' + b.satuan, b.stok <= 0 ? 'teks-merah' : ''); }).join('') : '<p class="kosong-kecil">Semua bahan aman.</p>';
    $('m1-nonaktif').innerHTML = d.menuNonaktif.length ? d.menuNonaktif.map(function (m) { return barisDaftar(m.nama, m.alasan || '', 'Nonaktif', 'teks-merah'); }).join('') : '<p class="kosong-kecil">Semua menu tersedia.</p>';
    $('m1-piutang').innerHTML = d.daftarPiutangLewat.length ? d.daftarPiutangLewat.map(function (p) { return barisDaftar(p.pelanggan, 'jatuh tempo ' + fmtTanggal(p.jatuhTempo), rp(p.sisa), 'teks-merah'); }).join('') : '<p class="kosong-kecil">Tidak ada piutang lewat tempo.</p>';
    const nPerhatian = d.bahanMenipis.length + d.menuNonaktif.length + d.daftarPiutangLewat.length;
    $('m1-jml-perhatian').textContent = nPerhatian;
    $('m1-jml-perhatian').className = 'badge ' + (nPerhatian ? 'badge-merah' : 'badge-hijau');
    let awal = 7, akhir = 22;
    d.jamHariIni.forEach(function (v, i) { if (v || d.jamKemarin[i]) { awal = Math.min(awal, i); akhir = Math.max(akhir, i); } });
    const jam = [];
    for (let i = awal; i <= akhir; i++) jam.push(i);
    grafik('grafik-jam', {
      type: 'line',
      data: {
        labels: jam.map(function (j) { return pad(j); }),
        datasets: [
          { label: 'Hari ini', data: jam.map(function (j) { return d.jamHariIni[j]; }), borderColor: '#F57C1F', borderWidth: 2.5, tension: .38, fill: true, pointRadius: 0, pointHoverRadius: 5, pointHoverBackgroundColor: '#F57C1F', pointHoverBorderColor: '#fff', pointHoverBorderWidth: 2,
            backgroundColor: function (c) { const a = c.chart.chartArea; if (!a) return 'rgba(245,124,31,.12)'; const g = c.chart.ctx.createLinearGradient(0, a.top, 0, a.bottom); g.addColorStop(0, 'rgba(245,124,31,.28)'); g.addColorStop(1, 'rgba(245,124,31,0)'); return g; } },
          { label: 'Kemarin', data: jam.map(function (j) { return d.jamKemarin[j]; }), borderColor: '#B9BEC4', borderWidth: 2, borderDash: [5, 5], tension: .38, fill: false, pointRadius: 0, pointHoverRadius: 4 }
        ]
      },
      options: { maintainAspectRatio: false, animation: { duration: 500, easing: 'easeOutQuart' }, interaction: { mode: 'index', intersect: false },
        plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 7, boxHeight: 7, padding: 16 } }, tooltip: { backgroundColor: '#1A1D1F', padding: 12, cornerRadius: 12, titleFont: { weight: '700' }, callbacks: { title: function (c) { return 'Pukul ' + c[0].label + '.00'; }, label: function (c) { return ' ' + c.dataset.label + ': ' + rp(c.raw); } } } },
        scales: { y: { beginAtZero: true, border: { display: false }, ticks: { maxTicksLimit: 5, callback: function (v) { return v >= 1000000 ? (v / 1000000) + 'jt' : v >= 1000 ? (v / 1000) + 'rb' : v; } }, grid: { color: '#EFEDE9' } }, x: { border: { display: false }, grid: { display: false } } } }
    }).then(function (ok) {
      if (ok) return;
      // Cadangan tanpa internet: grafik batang sederhana dari CSS
      const wadah = $('grafik-jam').parentNode;
      wadah.removeAttribute('data-kosong');
      $('grafik-jam').hidden = true;
      const lama = wadah.querySelector('.jam-css');
      if (lama) lama.remove();
      const maksJam = Math.max.apply(null, jam.map(function (j) { return Math.max(d.jamHariIni[j], d.jamKemarin[j]); }).concat([1]));
      wadah.insertAdjacentHTML('beforeend', '<div class="jam-css" role="img" aria-label="Penjualan per jam">' + jam.map(function (j) {
        return '<div class="jc-kolom" title="Pukul ' + pad(j) + '.00 · hari ini ' + rp(d.jamHariIni[j]) + ' · kemarin ' + rp(d.jamKemarin[j]) + '"><div class="jc-batang"><span class="jc-kemarin" style="height:' + (d.jamKemarin[j] / maksJam * 100) + '%"></span><span class="jc-hari" style="height:' +
          (d.jamHariIni[j] / maksJam * 100) + '%"></span></div><span class="jc-label' + (j % 3 ? ' jc-label-minor' : '') + '">' + pad(j) + '</span></div>';
      }).join('') + '</div>');
    });
  }
};
$('m1-ringkas').addEventListener('click', function (e) { const b = e.target.closest('[data-buka]'); if (b && !b.disabled) buka(b.getAttribute('data-buka')); });
$('btn-m1-laporan').addEventListener('click', function () { buka('m11'); });
// ===== AKHIR BLOK: M1_DASHBOARD =====


// ===== BLOK: M2_KASIR =====
const K = { pesananId: '', kodeUnik: '', terkirim: [], draft: [], tipe: 'MakanDiSini', kategori: 'Semua', status: '' };
HALAMAN.m2 = {
  tampil: function (o) {
    this.isiPilihan();
    if (o.pesananId) this.muatPesanan(cariPesanan(o.pesananId));
    else if (o.mejaId) { this.baru(); K.tipe = 'MakanDiSini'; $('m2-meja').value = o.mejaId; }
    this.renderKategori();
    this.renderMenu();
    this.renderPanel();
  },
  segarkan: function () { this.isiPilihan(); this.renderKategori(); this.renderMenu(); },
  isiPilihan: function () {
    this.perbaruiInfo();
    isiSelect($('m2-pelanggan'), opsiPelanggan(), '— Tanpa pelanggan —', $('m2-pelanggan').value);
  },
  perbaruiInfo: function () {
    const n = semuaPesanan().filter(function (x) { return x.pesanan.TipePesanan !== 'PreOrder'; }).length;
    const el = $('m2-jumlah-aktif'), lama = num(el.textContent);
    el.textContent = n > 99 ? '99+' : n;
    el.hidden = !n;
    $('btn-m2-aktif').setAttribute('aria-label', 'Pesanan aktif: ' + n);
    // Angka bertambah → badge "berdenyut" sekali supaya kasir sadar ada pesanan baru
    if (n > lama) { el.classList.remove('badge-naik'); void el.offsetWidth; el.classList.add('badge-naik'); }
    const nilai = $('m2-meja').value;
    isiSelect($('m2-meja'), (S.master.meja || []).slice().sort(function (a, b) { return String(a.NomorMeja).localeCompare(String(b.NomorMeja), 'id', { numeric: true }); }).map(function (m) {
      const st = m.GabungKeMejaID ? ' (gabung ' + namaMeja(m.GabungKeMejaID) + ')' : m.Status === 'Kosong' ? '' : mejaSudahBayar(m) ? ' · sudah bayar' : ' · ' + ({ Terisi: 'terisi', MintaTagihan: 'minta tagihan', Reservasi: 'reservasi' }[m.Status] || '');
      return { v: m.ID, t: 'Meja ' + m.NomorMeja + st };
    }), '— Pilih meja —', nilai);
    // Opsi khusus: makan di tempat tanpa memilih meja (meja penuh / langsung bayar di kasir)
    const opsiLangsung = document.createElement('option');
    opsiLangsung.value = TANPA_MEJA;
    opsiLangsung.textContent = 'Bayar Langsung · tanpa meja';
    $('m2-meja').insertBefore(opsiLangsung, $('m2-meja').options[1] || null);
    if (nilai === TANPA_MEJA) $('m2-meja').value = TANPA_MEJA;
  },
  renderKategori: function () {
    const aktif = (S.master.menu || []).filter(function (m) { return m.Status === 'Aktif'; });
    const kat = (S.master.kategori || []).slice().sort(function (a, b) { return num(a.Urutan) - num(b.Urutan); })
      .filter(function (k) { return aktif.some(function (m) { return m.KategoriID === k.ID; }); });
    $('m2-kategori').innerHTML = '<button type="button" class="chip' + (K.kategori === 'Semua' ? ' aktif' : '') + '" data-kat="Semua">Semua<span class="chip-jml">' + aktif.length + '</span></button>' +
      kat.map(function (k) {
        const n = aktif.filter(function (m) { return m.KategoriID === k.ID; }).length;
        return '<button type="button" class="chip' + (K.kategori === k.ID ? ' aktif' : '') + '" data-kat="' + esc(k.ID) + '">' + esc(k.NamaKategori) + '<span class="chip-jml">' + n + '</span></button>';
      }).join('');
  },
  renderMenu: function () {
    const cari = $('cari-menu').value.trim().toLowerCase();
    const daftar = (S.master.menu || []).filter(function (m) {
      return m.Status === 'Aktif' && (K.kategori === 'Semua' || m.KategoriID === K.kategori) && (!cari || m.NamaMenu.toLowerCase().indexOf(cari) > -1);
    }).sort(function (a, b) {
      const ka = S.peta.kategori[a.KategoriID], kb = S.peta.kategori[b.KategoriID];
      return (num(ka && ka.Urutan) - num(kb && kb.Urutan)) || a.NamaMenu.localeCompare(b.NamaMenu);
    });
    const qty = {};
    K.draft.forEach(function (d) { qty[d.menuId] = (qty[d.menuId] || 0) + d.qty; });
    $('m2-menu').innerHTML = daftar.length ? daftar.map(function (m) {
      const kat = S.peta.kategori[m.KategoriID];
      const ikon = kat && kat.Jenis === 'Minuman' ? 'i-kasir' : 'i-dapur';
      const nVarian = (S.peta.grup[m.ID] || []).length;
      // Stok porsi dihitung dari bahan utama (informasi saja, tidak memblokir transaksi)
      const bahan = m.BahanUtamaID && S.peta.bahan ? S.peta.bahan[m.BahanUtamaID] : null;
      const porsi = bahan && num(m.TakaranBahan) > 0 ? Math.max(0, Math.floor(num(bahan.Stok) / num(m.TakaranBahan))) : null;
      // Stok hanya ditampilkan bila menipis (≤ 5 porsi) atau habis, agar kartu menu tetap bersih
      const stok = porsi === null || porsi > 5 ? '' : porsi === 0 ? '<span class="pk-stok stok-habis">Stok habis</span>' : '<span class="pk-stok stok-tipis">Sisa ' + ribu(porsi) + ' porsi</span>';
      return '<button type="button" class="pk pk-kasir' + (qty[m.ID] ? ' dipilih' : '') + (porsi === 0 ? ' pk-habis' : '') + '" data-menu-id="' + esc(m.ID) + '" aria-label="' + esc(m.NamaMenu + ', ' + rp(m.Harga) + (porsi === null ? '' : ', stok ' + porsi + ' porsi')) + '">' +
        '<span class="pk-foto">' + fotoKartu(m, ikon) + '</span><span class="pk-isi"><span class="pk-nama">' + esc(m.NamaMenu) + '</span>' + stok +
        '<span class="pk-bawah"><span class="pk-harga">' + (nVarian ? '<small>' + nVarian + ' varian</small>' : '') + esc(rp(m.Harga)) + '</span>' +
        (qty[m.ID] ? '<span class="pk-tambah pk-ada"><svg class="ikon"><use href="#i-cek"/></svg><span class="pk-jml">' + qty[m.ID] + '</span></span>' : '<span class="pk-tambah"><svg class="ikon"><use href="#i-tambah"/></svg></span>') +
        '</span></span></button>';
    }).join('') : '<p class="kosong">Menu tidak ditemukan.</p>';
  },
  tambahItem: function (menu, qty, opsi, catatan) {
    const h = hitungHargaItem(menu, opsi);
    const kunci = menu.ID + '|' + opsi.slice().sort().join(',') + '|' + catatan;
    const ada = K.draft.filter(function (d) { return d.kunci === kunci; })[0];
    if (ada) ada.qty += qty;
    else K.draft.push({ kunci: kunci, menuId: menu.ID, nama: menu.NamaMenu, opsiIds: opsi, varian: h.varian, harga: h.harga, qty: qty, catatan: catatan });
    this.renderMenu();
    this.renderPanel();
  },
  pilihMenu: function (id) {
    const menu = S.peta.menu[id];
    if (!menu) return;
    if ((S.peta.grup[id] || []).length) {
      const self = this;
      bukaVarian(menu, { mode: 'kasir', label: 'Tambah', selesai: function (r) { self.tambahItem(r.menu, r.qty, r.opsi, r.catatan); } });
    } else {
      this.tambahItem(menu, 1, [], '');
    }
  },
  baru: function () {
    K.pesananId = '';
    K.kodeUnik = uuid();
    K.terkirim = [];
    K.draft = [];
    K.tipe = 'MakanDiSini';
    K.status = '';
    $('m2-meja').value = '';
    $('m2-tamu').value = 1;
    $('m2-pelanggan').value = '';
    $('m2-nama').value = '';
    $('m2-catatan').value = '';
    $('m2-diskon').value = '';
    $('m2-detail').open = false;
    ringkasDetailKasir();
  },
  muatPesanan: function (L) {
    if (!L) { this.baru(); return; }
    const p = L.pesanan;
    K.pesananId = L.lokal ? '' : p.ID;
    K.kodeUnik = p.KodeUnik || uuid();
    K.status = p.Status;
    K.tipe = p.TipePesanan === 'PreOrder' ? 'BawaPulang' : p.TipePesanan;
    K.terkirim = L.detail.filter(function (d) { return d.StatusDapur !== 'BelumDikirim'; });
    K.draft = L.detail.filter(function (d) { return d.StatusDapur === 'BelumDikirim'; }).map(function (d) {
      return { kunci: d.ID, menuId: d.MenuID, nama: d.NamaMenu, opsiIds: opsiDariVarian(d.MenuID, d.Varian), varian: d.Varian, harga: num(d.HargaSatuan), qty: num(d.Qty), catatan: d.Catatan };
    });
    this.isiPilihan();
    $('m2-meja').value = p.MejaID || (p.TipePesanan === 'MakanDiSini' ? TANPA_MEJA : '');
    $('m2-tamu').value = p.JumlahTamu || 1;
    $('m2-pelanggan').value = p.PelangganID || '';
    $('m2-nama').value = p.NamaTamu || '';
    $('m2-catatan').value = p.Catatan || '';
    isiSelect($('m2-diskon'), opsiDiskon(p.DiskonID), '— Tanpa diskon —', p.DiskonID || '');
    $('m2-detail').open = false;
    ringkasDetailKasir();
  },
  itemSemua: function () {
    return K.terkirim.map(function (d) { return { MenuID: d.MenuID, Subtotal: num(d.Subtotal) }; })
      .concat(K.draft.map(function (d) { return { MenuID: d.menuId, Subtotal: d.harga * d.qty }; }));
  },
  renderPanel: function () {
    if (!K.kodeUnik) this.baru();
    const dsk = $('m2-diskon').value;
    isiSelect($('m2-diskon'), opsiDiskon(dsk), '— Tanpa diskon —', dsk);
    $$('#m2-tipe button').forEach(function (b) { b.classList.toggle('aktif', b.getAttribute('data-tipe') === K.tipe); });
    $('m2-meja-wrap').hidden = K.tipe !== 'MakanDiSini';
    const L = K.pesananId ? cariPesanan(K.pesananId) : null;
    $('m2-judul').textContent = L ? L.pesanan.NoPesanan + (L.pesanan.MejaID ? ' · ' + namaMeja(L.pesanan.MejaID) : ' · ' + LABEL_TIPE[L.pesanan.TipePesanan]) : 'Pesanan baru';
    $('m2-sub').textContent = L ? 'Dibuka ' + fmtJam(L.pesanan.Dibuat) + ' · ' + (L.pesanan.Status === 'MintaTagihan' ? 'minta tagihan' : 'terbuka') : 'Belum disimpan';
    $('btn-m2-batal').hidden = !K.pesananId;
    $('m2-terkirim-wrap').hidden = !K.terkirim.length;
    const admin = adminKah();
    $('m2-terkirim').innerHTML = K.terkirim.map(function (d) {
      return '<div class="item"><span class="item-teks"><span class="item-nama">' + esc(d.Qty + '× ' + d.NamaMenu) + '</span>' +
        (d.Varian || d.Catatan ? '<span class="item-sub">' + esc([d.Varian, d.Catatan].filter(Boolean).join(' · ')) + '</span>' : '') +
        '<span class="item-status">' + esc({ Baru: 'Di dapur: baru', Dibuat: 'Sedang dibuat', Siap: 'Siap diantar', Diantar: 'Sudah diantar' }[d.StatusDapur] || d.StatusDapur) + '</span></span>' +
        '<span class="item-harga">' + esc(ribu(d.Subtotal)) + '</span>' + tombolAksi('batal-item', d.ID, 'i-hapus', admin ? 'Batalkan item' : 'Batalkan item (perlu PIN atasan)') + '</div>';
    }).join('');
    $('m2-item').innerHTML = K.draft.length ? K.draft.map(function (d, i) {
      return '<div class="item"><span class="item-teks"><span class="item-nama">' + esc(d.nama) + '</span>' +
        (d.varian || d.catatan ? '<span class="item-sub">' + esc([d.varian, d.catatan].filter(Boolean).join(' · ')) + '</span>' : '') + '</span>' +
        '<span class="stepper stepper-kecil"><button type="button" data-aksi="kurang" data-i="' + i + '" aria-label="Kurangi"><svg class="ikon"><use href="#i-kurang"/></svg></button><span>' + d.qty +
        '</span><button type="button" data-aksi="tambah" data-i="' + i + '" aria-label="Tambah"><svg class="ikon"><use href="#i-tambah"/></svg></button></span>' +
        '<span class="item-harga">' + esc(ribu(d.harga * d.qty)) + '</span></div>';
    }).join('') : '<p class="kosong-kecil">' + (K.terkirim.length ? 'Ketuk menu untuk menambah pesanan.' : 'Belum ada item. Pilih menu untuk menambah pesanan.') + '</p>';
    const t = hitungTotal(this.itemSemua(), $('m2-diskon').value);
    $('m2-subtotal').textContent = ribu(t.Subtotal);
    $('m2-diskon-nilai').textContent = t.NilaiDiskon ? '-' + ribu(t.NilaiDiskon) : '0';
    $('m2-pajak-label').textContent = labelPajak();
    $('m2-pajak').textContent = ribu(t.Pajak);
    $('m2-total').textContent = rp(t.Total);
    const nItem = jumlah(K.draft, function (d) { return d.qty; }) + jumlah(K.terkirim, function (d) { return d.Qty; });
    $('m2-bar-jumlah').textContent = nItem;
    $('m2-bar-total').textContent = rp(t.Total);
    $('m2-bar-hp').hidden = !nItem;
    $('btn-m2-dapur').disabled = !K.draft.length;
    $('btn-m2-simpan').disabled = !K.draft.length && !K.pesananId;
    $('btn-m2-bayar').disabled = !nItem;
  },
  payload: function (kirim) {
    return {
      kodeOp: uuid(), kodeUnik: K.kodeUnik, pesananId: K.pesananId, tipe: K.tipe,
      mejaId: K.tipe === 'MakanDiSini' && $('m2-meja').value !== TANPA_MEJA ? $('m2-meja').value : '',
      tanpaMeja: K.tipe === 'MakanDiSini' && $('m2-meja').value === TANPA_MEJA,
      pelangganId: $('m2-pelanggan').value, namaTamu: $('m2-nama').value.trim(), jumlahTamu: num($('m2-tamu').value) || 1,
      diskonId: $('m2-diskon').value, catatan: $('m2-catatan').value.trim(), kirimDapur: kirim,
      items: K.draft.map(function (d) { return { menuId: d.menuId, qty: d.qty, opsiIds: d.opsiIds, catatan: d.catatan }; })
    };
  },
  validasi: function () {
    if (K.tipe === 'MakanDiSini' && !$('m2-meja').value) return tandaiSalah($('m2-meja'), 'Pilih meja, atau pilih "Bayar Langsung" bila tanpa meja.');
    const tamu = num($('m2-tamu').value);
    if (tamu < 1 || tamu > 200) { $('m2-detail').open = true; return tandaiSalah($('m2-tamu'), 'Jumlah tamu 1 sampai 200.'); }
    if (!K.pesananId && !K.draft.length) { toast('Tambahkan minimal satu menu.', 'error'); return false; }
    return true;
  },
  simpan: function (kirim, btn) {
    const self = this;
    if (!this.validasi()) return Promise.reject(new Error('VALIDASI'));
    if (!cafeSiapTransaksi()) return Promise.reject(new Error('VALIDASI'));
    const data = this.payload(kirim);
    const meja = S.peta.meja[data.mejaId];
    const cek = !K.pesananId && meja && meja.Status === 'Reservasi'
      ? konfirmasi({ judul: 'Meja ' + meja.NomorMeja + ' direservasi', pesan: (meja.CatatanReservasi || '') + '. Tetap buka pesanan di meja ini?', ya: 'Buka pesanan', bahaya: false })
      : Promise.resolve(true);
    return cek.then(function (ya) {
      if (!ya) throw new Error('VALIDASI');
      data.abaikanReservasi = true;
      tombolMuat(btn, true);
      return antreAtauKirim('simpanPesanan', data, 'Pesanan ' + (data.mejaId ? namaMeja(data.mejaId) : LABEL_TIPE[data.tipe]), function () {
        self.simpanLokal(data);
      });
    }).then(function (L) {
      gantiBaris2(S.pesananAktif, L);
      if (L.pesanan.MejaID && S.peta.meja[L.pesanan.MejaID]) { S.peta.meja[L.pesanan.MejaID].Status = 'Terisi'; S.peta.meja[L.pesanan.MejaID].PesananAktifID = L.pesanan.ID; }
      simpanCache();
      self.muatPesanan(L);
      self.renderMenu();
      self.renderPanel();
      toast(kirim ? 'Pesanan ' + L.pesanan.NoPesanan + ' dikirim ke dapur.' : 'Pesanan ' + L.pesanan.NoPesanan + ' disimpan.', 'sukses');
      return L;
    }).catch(function (e) {
      if (e.antre) { self.baru(); self.renderMenu(); self.renderPanel(); return null; }
      if (e.message !== 'VALIDASI') gagal(e);
      throw e;
    }).finally(function () { tombolMuat(btn, false); });
  },
  simpanLokal: function (data) {
    const ada = data.pesananId ? cariPesanan(data.pesananId) : S.pesananLokal.filter(function (x) { return x.pesanan.KodeUnik === data.kodeUnik; })[0];
    const detailBaru = K.draft.map(function (d, i) {
      return { ID: 'LOKAL-' + i + '-' + Date.now(), MenuID: d.menuId, NamaMenu: d.nama, Qty: d.qty, HargaSatuan: d.harga, Varian: d.varian, Catatan: d.catatan, Subtotal: d.harga * d.qty, StatusDapur: data.kirimDapur ? 'Baru' : 'BelumDikirim' };
    });
    const detail = K.terkirim.concat(detailBaru);
    const total = hitungTotal(detail.map(function (d) { return { MenuID: d.MenuID, Subtotal: d.Subtotal }; }), data.diskonId);
    if (ada) {
      ada.detail = detail;
      Object.assign(ada.pesanan, total);
      ada.sisa = Math.max(0, total.Total - num(ada.dibayar));
    } else {
      S.pesananLokal.push({
        lokal: true, detail: detail, pembayaran: [], dibayar: 0, sisa: total.Total,
        pesanan: Object.assign({ ID: 'LOKAL-' + data.kodeUnik, NoPesanan: 'Offline', KodeUnik: data.kodeUnik, TipePesanan: data.tipe, MejaID: data.mejaId, PelangganID: data.pelangganId, NamaTamu: data.namaTamu, JumlahTamu: data.jumlahTamu, Status: 'Terbuka', Kasir: S.pengguna.username, Dibuat: waktuStr(kini()), DiskonID: data.diskonId }, total)
      });
    }
    if (data.mejaId && S.peta.meja[data.mejaId]) S.peta.meja[data.mejaId].Status = 'Terisi';
    simpanPesananLokal();
    simpanCache();
    this.perbaruiInfo();
  }
};
function gantiBaris2(daftar, L) {
  const i = daftar.findIndex(function (x) { return x.pesanan.ID === L.pesanan.ID; });
  if (i > -1) daftar[i] = L; else daftar.push(L);
}
$('m2-kategori').addEventListener('click', function (e) {
  const b = e.target.closest('[data-kat]');
  if (!b) return;
  K.kategori = b.getAttribute('data-kat');
  HALAMAN.m2.renderKategori();
  HALAMAN.m2.renderMenu();
});
let jedaCari = null;
$('cari-menu').addEventListener('input', function () { clearTimeout(jedaCari); jedaCari = setTimeout(function () { HALAMAN.m2.renderMenu(); }, 250); });
$('m2-menu').addEventListener('click', function (e) { const b = e.target.closest('[data-menu-id]'); if (b) HALAMAN.m2.pilihMenu(b.getAttribute('data-menu-id')); });
$('m2-tipe').addEventListener('click', function (e) {
  const b = e.target.closest('[data-tipe]');
  if (!b) return;
  const lama = K.pesananId ? cariPesanan(K.pesananId) : null;
  if (lama && lama.pesanan.MejaID && b.getAttribute('data-tipe') !== 'MakanDiSini') { toast('Pesanan meja tidak bisa diubah menjadi Bawa Pulang atau Pesan Antar.', 'error'); return; }
  K.tipe = b.getAttribute('data-tipe');
  HALAMAN.m2.renderPanel();
});
$('m2-item').addEventListener('click', function (e) {
  const b = e.target.closest('[data-aksi]');
  if (!b) return;
  const d = K.draft[num(b.getAttribute('data-i'))];
  if (!d) return;
  if (b.getAttribute('data-aksi') === 'tambah') d.qty++;
  else { d.qty--; if (d.qty < 1) K.draft.splice(num(b.getAttribute('data-i')), 1); }
  HALAMAN.m2.renderMenu();
  HALAMAN.m2.renderPanel();
});
$('m2-terkirim').addEventListener('click', function (e) {
  const b = e.target.closest('[data-aksi="batal-item"]');
  if (!b) return;
  const d = K.terkirim.filter(function (x) { return x.ID === b.getAttribute('data-id'); })[0];
  mintaPersetujuan({
    judul: 'Batalkan item yang sudah ke dapur?',
    pesan: (d ? d.Qty + '× ' + d.NamaMenu + ' (' + rp(d.Subtotal) + ')' : 'Item ini') + ' akan dihapus dari pesanan dan tiket dapurnya hilang.' + (adminKah() ? '' : ' Butuh PIN atasan.'),
    ya: 'Batalkan item',
    kirim: function (st) {
      return panggil('batalItem', b.getAttribute('data-id'), st).then(function (L) {
        gantiBaris2(S.pesananAktif, L);
        HALAMAN.m2.muatPesanan(L);
        HALAMAN.m2.renderPanel();
        toast('Item dibatalkan dan tercatat di jejak audit.', 'sukses');
      });
    }
  });
});
$('m2-diskon').addEventListener('change', function () { HALAMAN.m2.renderPanel(); });
// Ringkasan isi "Detail tambahan" agar terlihat tanpa membuka lipatan
function ringkasDetailKasir() {
  const plg = $('m2-pelanggan').value && S.peta && S.peta.pelanggan ? S.peta.pelanggan[$('m2-pelanggan').value] : null;
  const bagian = [plg ? plg.NamaPelanggan : '', $('m2-nama').value.trim(), num($('m2-tamu').value) > 1 ? num($('m2-tamu').value) + ' tamu' : '', $('m2-catatan').value.trim() ? 'ada catatan' : ''].filter(Boolean);
  $('m2-detail-ringkas').textContent = bagian.length ? bagian.join(' · ') : 'pelanggan, nama tamu, jumlah tamu, catatan';
  $('m2-detail').classList.toggle('terisi', !!bagian.length);
}
['m2-pelanggan', 'm2-nama', 'm2-tamu', 'm2-catatan'].forEach(function (id) { $(id).addEventListener('change', ringkasDetailKasir); $(id).addEventListener('input', ringkasDetailKasir); });
$('btn-m2-baru').addEventListener('click', function () {
  const lanjut = K.draft.length && !K.pesananId ? konfirmasi({ judul: 'Kosongkan pesanan?', pesan: 'Item yang belum disimpan akan hilang.', ya: 'Kosongkan' }) : Promise.resolve(true);
  lanjut.then(function (ya) { if (!ya) return; HALAMAN.m2.baru(); HALAMAN.m2.renderMenu(); HALAMAN.m2.renderPanel(); });
});
$('btn-m2-batal').addEventListener('click', function () {
  const selesaiBatal = function () {
    S.pesananAktif = S.pesananAktif.filter(function (x) { return x.pesanan.ID !== K.pesananId; });
    HALAMAN.m2.baru();
    HALAMAN.m2.renderMenu();
    HALAMAN.m2.renderPanel();
    toast('Pesanan dibatalkan.', 'sukses');
    return panggil('pantau').then(terapkanPantau);
  };
  // Pesanan yang sebagian sudah dikirim ke dapur → butuh persetujuan atasan
  if (K.terkirim.length) {
    mintaPersetujuan({
      judul: 'Batalkan pesanan ini?',
      pesan: 'Sebagian item sudah dikirim ke dapur. Pesanan akan dibatalkan dan meja dikosongkan.' + (adminKah() ? '' : ' Butuh PIN atasan.'),
      ya: 'Batalkan pesanan',
      kirim: function (st) { return panggil('batalPesanan', K.pesananId, st.alasan, st).then(selesaiBatal); }
    });
    return;
  }
  konfirmasi({ judul: 'Batalkan pesanan ini?', pesan: 'Pesanan akan dibatalkan dan meja dikosongkan.', ya: 'Batalkan pesanan', input: { label: 'Alasan pembatalan', wajib: true } }).then(function (alasan) {
    if (!alasan) return;
    panggil('batalPesanan', K.pesananId, alasan).then(function () {
      S.pesananAktif = S.pesananAktif.filter(function (x) { return x.pesanan.ID !== K.pesananId; });
      HALAMAN.m2.baru();
      HALAMAN.m2.renderMenu();
      HALAMAN.m2.renderPanel();
      toast('Pesanan dibatalkan.', 'sukses');
      return panggil('pantau').then(terapkanPantau);
    }).catch(gagal);
  });
});
$('btn-m2-simpan').addEventListener('click', function () { HALAMAN.m2.simpan(false, this).catch(function () { /* pesan sudah ditampilkan */ }); });
$('btn-m2-dapur').addEventListener('click', function () { HALAMAN.m2.simpan(true, this).catch(function () { /* pesan sudah ditampilkan */ }); });
$('btn-m2-bayar').addEventListener('click', function () {
  const btn = this;
  const kode = K.kodeUnik, idLama = K.pesananId;
  const lanjut = K.draft.length ? HALAMAN.m2.simpan(true, btn) : Promise.resolve(cariPesanan(K.pesananId));
  lanjut.then(function (L) {
    const target = L || (idLama && cariPesanan(idLama)) || S.pesananLokal.filter(function (x) { return x.pesanan.KodeUnik === kode; })[0];
    if (!target) return;
    $('m2-panel').classList.remove('terbuka');
    HALAMAN.m2.baru();
    buka('m4', { pesananId: target.pesanan.ID });
  }).catch(function () { /* pesan sudah ditampilkan */ });
});
$('m2-bar-hp').addEventListener('click', function () { $('m2-panel').classList.add('terbuka'); });
$('btn-m2-tutup-panel').addEventListener('click', function () { $('m2-panel').classList.remove('terbuka'); });
$('btn-m2-aktif').addEventListener('click', function () {
  const daftar = semuaPesanan().filter(function (x) { return x.pesanan.TipePesanan !== 'PreOrder'; });
  $('aktif-isi').innerHTML = daftar.length ? daftar.map(function (L) {
    const p = L.pesanan;
    return '<div class="baris"><span class="baris-teks"><strong>' + esc(p.NoPesanan + ' · ' + (p.MejaID ? namaMeja(p.MejaID) : LABEL_TIPE[p.TipePesanan])) + '</strong><span class="baris-sub">' +
      esc((p.NamaTamu ? p.NamaTamu + ' · ' : '') + rp(p.Total) + (L.lokal ? ' · menunggu dikirim' : ' · ' + durasi(p.Dibuat))) + '</span></span>' +
      '<span class="aksi-baris">' + (L.lokal ? '' : '<button class="tombol tombol-garis tombol-kecil" type="button" data-aksi="buka" data-id="' + esc(p.ID) + '">Buka</button>') +
      '<button class="tombol tombol-aksen tombol-kecil" type="button" data-aksi="bayar" data-id="' + esc(p.ID) + '">Bayar</button></span></div>';
  }).join('') : '<p class="kosong">Tidak ada pesanan aktif.</p>';
  bukaModal('modal-aktif');
});
$('aktif-isi').addEventListener('click', function (e) {
  const b = e.target.closest('[data-aksi]');
  if (!b) return;
  tutupModal('modal-aktif');
  if (b.getAttribute('data-aksi') === 'buka') {
    HALAMAN.m2.muatPesanan(cariPesanan(b.getAttribute('data-id')));
    HALAMAN.m2.renderMenu();
    HALAMAN.m2.renderPanel();
    if (window.innerWidth < 1024) $('m2-panel').classList.add('terbuka');
  } else {
    buka('m4', { pesananId: b.getAttribute('data-id') });
  }
});
// ===== AKHIR BLOK: M2_KASIR =====


// ===== BLOK: M3_MEJA =====
const MJ = { area: 'Semua', dipilih: '', atur: false, posisi: {}, terpilih: '', multi: false, pilihan: [] };
let geserMeja = null;
// Ukuran bawaan per bentuk: [lebar, tinggi, kelengkungan sudut %]
const BENTUK_MEJA = { Kotak: [100, 100, 12], Panjang: [180, 90, 10], Bulat: [100, 100, 50], Kapsul: [170, 80, 50] };
const LABEL_KURSI = { Biasa: 'Kursi biasa', Sofa1: 'Sofa 1 sisi', Sofa2: 'Sofa 2 sisi', Tanpa: 'Tanpa kursi' };
function ukuranMeja(m) {
  const b = BENTUK_MEJA[m.Bentuk] ? m.Bentuk : 'Kotak';
  const d = BENTUK_MEJA[b];
  const w = num(m.Lebar) >= 50 ? Math.min(320, num(m.Lebar)) : d[0];
  const h = num(m.Tinggi) >= 50 ? Math.min(320, num(m.Tinggi)) : d[1];
  const kosong = m.Sudut === '' || m.Sudut === undefined || m.Sudut === null;
  const sudut = Math.min(50, Math.max(0, kosong ? d[2] : num(m.Sudut)));
  return {
    b: b, w: w, h: h, sudut: sudut,
    rad: b === 'Bulat' ? '50%' : Math.round(Math.min(w, h) * sudut / 100) + 'px',
    rot: ((Math.round(num(m.Rotasi)) % 360) + 360) % 360,
    kursi: LABEL_KURSI[m.Kursi] ? m.Kursi : 'Biasa',
    n: Math.max(0, Math.min(20, Math.round(num(m.Kapasitas))))
  };
}
// Gambar kursi/sofa di sekeliling meja (koordinat relatif ke titik tengah meja, ikut berputar bersama meja)
function kursiMeja(u) {
  const G = 5, CD = 18, SD = 26, hw = u.w / 2, hh = u.h / 2;
  let out = '';
  const kursi = function (dx, dy, rot) {
    out += '<span class="kursi" style="left:calc(50% + ' + dx.toFixed(1) + 'px);top:calc(50% + ' + dy.toFixed(1) + 'px);transform:translate(-50%,-50%) rotate(' + Math.round(rot) + 'deg)"></span>';
  };
  const deret = function (sisi, jml) {
    for (let i = 0; i < jml; i++) {
      const t = (i + 0.5) / jml - 0.5;
      if (sisi === 'atas') kursi(t * u.w, -(hh + G + CD / 2), 0);
      if (sisi === 'bawah') kursi(t * u.w, hh + G + CD / 2, 180);
      if (sisi === 'kiri') kursi(-(hw + G + CD / 2), t * u.h, -90);
      if (sisi === 'kanan') kursi(hw + G + CD / 2, t * u.h, 90);
    }
  };
  const sofa = function (sisi, jml) {
    if (jml < 1) return;
    const L = Math.round(Math.max(u.w * (u.b === 'Bulat' ? 0.9 : 1) - 6, jml * 30));
    const dy = (hh + G + SD / 2) * (sisi === 'atas' ? -1 : 1);
    out += '<span class="sofa" style="width:' + L + 'px;left:50%;top:calc(50% + ' + dy + 'px);transform:translate(-50%,-50%) rotate(' + (sisi === 'atas' ? 180 : 0) + 'deg)">' + new Array(jml + 1).join('<i></i>') + '</span>';
  };
  const n = u.n;
  if (!n || u.kursi === 'Tanpa') return '';
  if (u.kursi === 'Sofa1') { sofa('bawah', Math.ceil(n / 2)); deret('atas', Math.floor(n / 2)); return out; }
  if (u.kursi === 'Sofa2') { sofa('bawah', Math.ceil(n / 2)); sofa('atas', Math.floor(n / 2)); return out; }
  if (u.b === 'Bulat') {
    for (let i = 0; i < n; i++) {
      const a = -90 + i * 360 / n, rad = a * Math.PI / 180;
      kursi((hw + G + CD / 2) * Math.cos(rad), (hh + G + CD / 2) * Math.sin(rad), a + 90);
    }
    return out;
  }
  const lebar = u.w >= u.h;
  if (Math.max(u.w, u.h) >= Math.min(u.w, u.h) * 1.35) {
    const panjang = lebar ? u.w : u.h, batas = Math.max(1, Math.floor(panjang / 28));
    const a = Math.min(Math.ceil(n / 2), batas), b = Math.min(n - a, batas), sisa = n - a - b;
    deret(lebar ? 'atas' : 'kiri', a);
    deret(lebar ? 'bawah' : 'kanan', b);
    deret(lebar ? 'kiri' : 'atas', Math.ceil(sisa / 2));
    deret(lebar ? 'kanan' : 'bawah', Math.floor(sisa / 2));
    return out;
  }
  const urutan = ['atas', 'bawah', 'kiri', 'kanan'], jml = { atas: 0, bawah: 0, kiri: 0, kanan: 0 };
  for (let i = 0; i < n; i++) jml[urutan[i % 4]]++;
  urutan.forEach(function (s) { deret(s, jml[s]); });
  return out;
}
// Isi HTML meja: kursi + label; gaya: variabel ukuran/rotasi + posisi
function isiMeja(u, label) { return kursiMeja(u) + '<span class="meja-label">' + label + '</span>'; }
function gayaMeja(u, x, y) { return '--w:' + u.w + 'px;--h:' + u.h + 'px;--rad:' + u.rad + ';--rot:' + u.rot + 'deg;left:' + x + '%;top:' + y + '%'; }
function posMeja(m) { return MJ.posisi[m.ID] || { x: num(m.PosisiX), y: num(m.PosisiY), r: ukuranMeja(m).rot }; }
// Kanvas denah berukuran tetap, diskalakan mengikuti lebar layar agar tata letak sama di HP & laptop
const DENAH_W = 680, DENAH_H = 460;
function skalaDenah() {
  $('m3-denah').querySelectorAll('.denah').forEach(function (d) {
    const k = d.querySelector('.denah-kanvas');
    const w = d.clientWidth;
    if (!k || !w) return;
    const s = Math.min(1.3, w / DENAH_W);
    k.style.transform = 'scale(' + s.toFixed(4) + ')';
    k.style.left = Math.max(0, (w - DENAH_W * s) / 2) + 'px';
    d.style.height = Math.round(DENAH_H * s) + 'px';
    const ls = s < 0.8 ? Math.min(1.7, 0.8 / s) : 1;
    k.style.setProperty('--ls', ls.toFixed(2));
    d.classList.toggle('denah-kecil', s < 0.7);
    pasEkanLabel(k, ls);
  });
}
// Kecilkan tulisan di dalam meja bila tidak muat, agar tidak keluar dari garis meja
function pasEkanLabel(kanvas, ls) {
  kanvas.querySelectorAll('.meja').forEach(function (el) {
    const lbl = el.querySelector('.meja-label');
    if (!lbl) return;
    lbl.style.setProperty('--fit', '1');
    const w = el.offsetWidth, h = el.offsetHeight;
    const rot = ((parseFloat(el.style.getPropertyValue('--rot')) || 0) % 180 + 180) % 180;
    const bulat = el.classList.contains('meja-bulat') || el.classList.contains('meja-kapsul');
    // Ruang tersedia untuk label (yang selalu tegak): tukar lebar/tinggi saat meja diputar ±90°
    let aw = w, ah = h;
    if (Math.abs(rot - 90) < 1) { aw = h; ah = w; }
    else if (rot > 1 && rot < 179) { aw = ah = Math.min(w, h) * 0.78; }
    const faktor = bulat ? 0.74 : 0.9;
    aw = aw * faktor - 6; ah = ah * faktor - 6;
    const lw = lbl.offsetWidth * ls, lh = lbl.offsetHeight * ls;
    const fit = Math.max(0.45, Math.min(1, aw / Math.max(1, lw), ah / Math.max(1, lh)));
    lbl.style.setProperty('--fit', fit.toFixed(3));
  });
}
if (window.ResizeObserver) new ResizeObserver(function () { skalaDenah(); }).observe($('m3-denah'));
else window.addEventListener('resize', skalaDenah);
function infoAtur() {
  const m = S.peta.meja[MJ.terpilih];
  $('m3-atur-meja').hidden = !m;
  $('m3-atur-teks').innerHTML = m ? '<strong>Meja ' + esc(m.NomorMeja) + '</strong> dipilih · rotasi ' + posMeja(m).r + '°. Geser untuk pindah, putar, atau ubah bentuk.' :
    '<strong>Mode atur denah.</strong> Klik meja untuk memilih, geser ke posisinya, putar sesuai ruangan, lalu simpan.';
}
// Meja "Sudah bayar": tamu sudah lunas tapi masih duduk (status Terisi tanpa tagihan aktif)
function mejaSudahBayar(m) {
  if (!m || m.Status !== 'Terisi' || m.PesananAktifID || m.GabungKeMejaID) return false;
  return !semuaPesanan().some(function (x) { return x.pesanan.MejaID === m.ID; });
}
HALAMAN.m3 = {
  tampil: function () { this.render(); },
  segarkan: function () { this.render(); },
  pesananMeja: function (m) {
    if (!m) return null;
    const utama = m.GabungKeMejaID ? S.peta.meja[m.GabungKeMejaID] : m;
    if (!utama) return null;
    return semuaPesanan().filter(function (x) { return x.pesanan.MejaID === utama.ID; })[0] || null;
  },
  render: function () {
    const self = this;
    const area = (S.master.area || []).slice().sort(function (a, b) { return num(a.Urutan) - num(b.Urutan); });
    if (MJ.area !== 'Semua' && !S.peta.area[MJ.area]) MJ.area = 'Semua';
    $('m3-area').innerHTML = '<button type="button" data-area="Semua"' + (MJ.area === 'Semua' ? ' class="aktif"' : '') + '>Semua area</button>' +
      area.map(function (a) { return '<button type="button" data-area="' + esc(a.ID) + '"' + (MJ.area === a.ID ? ' class="aktif"' : '') + '>' + esc(a.NamaArea) + '</button>'; }).join('');
    $('btn-m3-atur').hidden = !boleh('m13') || MJ.atur || !(S.master.meja || []).length;
    $('m3-atur-bar').hidden = !MJ.atur;
    if (MJ.atur && MJ.multi) keluarMulti(true);
    $('btn-m3-multi').hidden = MJ.atur || MJ.multi || !(S.master.meja || []).length;
    MJ.pilihan = MJ.pilihan.filter(function (id) { return S.peta.meja[id] && bisaDireservasi(S.peta.meja[id]); });
    infoMulti();
    if (MJ.atur && !S.peta.meja[MJ.terpilih]) MJ.terpilih = '';
    if (MJ.atur) infoAtur();
    const urut = function (a, b) { return String(a.NomorMeja).localeCompare(String(b.NomorMeja), 'id', { numeric: true }); };
    const kelompok = (MJ.area === 'Semua' ? area : area.filter(function (a) { return a.ID === MJ.area; })).map(function (a) {
      return { id: a.ID, nama: a.NamaArea, meja: (S.master.meja || []).filter(function (m) { return m.AreaID === a.ID; }).sort(urut) };
    });
    const tanpa = (S.master.meja || []).filter(function (m) { return !S.peta.area[m.AreaID]; });
    if (MJ.area === 'Semua' && tanpa.length) kelompok.push({ id: '', nama: 'Tanpa area', meja: tanpa.sort(urut) });
    const kelas = { Kosong: 'st-kosong', Terisi: 'st-terisi', MintaTagihan: 'st-tagihan', Reservasi: 'st-reservasi' };
    const kotak = function (m) {
      const L = self.pesananMeja(m);
      const lunas = !L && mejaSudahBayar(m);
      let info = lunas ? 'Sudah bayar' : { Kosong: m.Kapasitas + ' kursi', Reservasi: m.CatatanReservasi, Terisi: 'Terisi', MintaTagihan: 'Minta tagihan' }[m.Status] || '';
      if (L) info = (L.pesanan.JumlahTamu || 1) + ' tamu · ' + durasiPendek(L.pesanan.Dibuat) + '<br><b class="meja-rp">' + esc(rpRibu(L.pesanan.Total)) + '</b>';
      else info = esc(info);
      if (m.GabungKeMejaID) info = 'Gabung ' + esc(namaMeja(m.GabungKeMejaID));
      const pos = posMeja(m), u = ukuranMeja(m);
      u.rot = pos.r;
      const ditandai = MJ.multi && MJ.pilihan.indexOf(m.ID) > -1;
      return '<button type="button" class="meja meja-' + u.b.toLowerCase() + ' ' + (lunas ? 'st-lunas' : kelas[m.Status] || 'st-kosong') + (MJ.dipilih === m.ID && !MJ.atur && !MJ.multi ? ' dipilih' : '') + (MJ.atur && MJ.terpilih === m.ID ? ' terpilih' : '') + (ditandai ? ' multi-pilih' : '') + (MJ.multi && !ditandai && !bisaDireservasi(m) ? ' multi-mati' : '') +
        '" data-meja="' + esc(m.ID) + '" style="' + gayaMeja(u, pos.x, pos.y) + '"' + (MJ.atur ? ' aria-label="Atur meja ' + esc(m.NomorMeja) + '"' : '') +
        '>' + isiMeja(u, '<span class="meja-no">' + esc(m.NomorMeja) + '</span><span class="meja-info">' + info + '</span>') + '</button>';
    };
    $('m3-denah').innerHTML = kelompok.length && (S.master.meja || []).length ? kelompok.map(function (k) {
      return '<section class="denah-area"><h3 class="denah-judul">' + esc(k.nama) + ' <span class="teks-redup teks-kecil">' + k.meja.length + ' meja</span></h3>' +
        (k.meja.length ? '<div class="denah' + (MJ.atur ? ' mode-atur' : '') + '"><div class="denah-kanvas">' + k.meja.map(kotak).join('') + '</div></div>' :
          '<div class="denah denah-kosong"><p class="kosong">Belum ada meja di area ini.</p></div>') + '</section>';
    }).join('') : '<p class="kosong">Belum ada meja. Tambahkan di Pengaturan &gt; Area &amp; meja.</p>';
    skalaDenah();
    this.renderDetail();
  },
  renderDetail: function () {
    const m = S.peta.meja[MJ.dipilih];
    $('m3-detail-kosong').hidden = !!m;
    $('m3-detail-isi').hidden = !m;
    if (!m) return;
    const L = this.pesananMeja(m);
    const lunas = !L && mejaSudahBayar(m);
    const label = lunas ? ['Sudah bayar', 'badge-st-lunas'] : { Kosong: ['Kosong', 'badge-st-kosong'], Terisi: ['Terisi', 'badge-st-terisi'], MintaTagihan: ['Minta tagihan', 'badge-st-tagihan'], Reservasi: ['Reservasi', 'badge-st-reservasi'] }[m.Status] || [m.Status, 'badge-abu'];
    $('m3-status').className = 'badge ' + label[1];
    $('m3-status').textContent = label[0];
    const area = S.peta.area[m.AreaID];
    $('m3-judul').textContent = 'Meja ' + m.NomorMeja + (area ? ' · ' + area.NamaArea : '');
    $('m3-tamu').textContent = L ? (L.pesanan.JumlahTamu || 1) : '-';
    $('m3-durasi').textContent = L ? durasi(L.pesanan.Dibuat) : '-';
    $('m3-jml-item').textContent = L ? jumlah(L.detail, function (d) { return d.Qty; }) : '-';
    $('m3-reservasi').hidden = m.Status !== 'Reservasi';
    $('m3-reservasi').textContent = 'Reservasi: ' + (m.CatatanReservasi || '');
    $('m3-gabung').hidden = !m.GabungKeMejaID;
    $('m3-gabung').textContent = m.GabungKeMejaID ? 'Digabung ke ' + namaMeja(m.GabungKeMejaID) + '. Pesanan dicatat di meja utama.' : '';
    $('m3-item').innerHTML = L ? L.detail.map(function (d) { return barisDaftar(d.Qty + '× ' + d.NamaMenu, d.Varian || '', ribu(d.Subtotal)); }).join('') : '';
    $('m3-total').textContent = L ? rp(L.pesanan.Total) : rp(0);
    const adaPesanan = !!L;
    $('btn-m3-pesan').textContent = adaPesanan ? 'Tambah pesanan' : lunas ? 'Pesan lagi' : 'Buka pesanan';
    $('m3-lunas-info').hidden = !lunas;
    $('btn-m3-bayar').hidden = !adaPesanan;
    $('btn-m3-tagihan').hidden = !adaPesanan || !!L.lokal;
    $('btn-m3-tagihan').textContent = m.Status === 'MintaTagihan' ? 'Batal minta tagihan' : 'Minta tagihan';
    $('btn-m3-cetak').hidden = !adaPesanan;
    $('btn-m3-pindah').hidden = !(lunas || (adaPesanan && !L.lokal && !m.GabungKeMejaID));
    $('btn-m3-gabung').hidden = !adaPesanan || !!L.lokal || !!m.GabungKeMejaID;
    $('btn-m3-reservasi').hidden = adaPesanan || m.Status !== 'Kosong';
    $('btn-m3-kosong').hidden = adaPesanan || m.Status === 'Kosong';
    $('btn-m3-kosong').textContent = lunas ? 'Tamu pulang' : 'Kosongkan meja';
  },
  aksi: function (fn, args, pesan) {
    return panggil.apply(null, [fn].concat(args)).then(function () {
      toast(pesan, 'sukses');
      return panggil('pantau').then(terapkanPantau);
    }).catch(gagal);
  }
};
$('m3-area').addEventListener('click', function (e) { const b = e.target.closest('[data-area]'); if (b) { MJ.area = b.getAttribute('data-area'); HALAMAN.m3.render(); } });
// ---------- Pilih beberapa meja (reservasi rombongan) ----------
// Masuk mode: ketuk dua kali / klik ganda sebuah meja, tekan lama (HP), atau tombol "Pilih beberapa meja".
function bisaDireservasi(m) {
  if (!m || m.GabungKeMejaID) return false;
  if (HALAMAN.m3.pesananMeja(m) || mejaSudahBayar(m)) return false;
  return m.Status === 'Kosong' || m.Status === 'Reservasi';
}
function infoMulti() {
  $('m3-multi-bar').hidden = !MJ.multi;
  $('m3').classList.toggle('mode-multi', MJ.multi);
  if (!MJ.multi) return;
  const dipilih = MJ.pilihan.map(function (id) { return S.peta.meja[id]; }).filter(Boolean)
    .sort(function (a, b) { return String(a.NomorMeja).localeCompare(String(b.NomorMeja), 'id', { numeric: true }); });
  const kursi = dipilih.reduce(function (t, m) { return t + num(m.Kapasitas); }, 0);
  const adaRes = dipilih.some(function (m) { return m.Status === 'Reservasi'; });
  $('m3-multi-jml').textContent = dipilih.length;
  $('m3-multi-judul').textContent = dipilih.length ? dipilih.length + ' meja dipilih · ' + kursi + ' kursi' : 'Pilih meja untuk reservasi';
  $('m3-multi-sub').textContent = dipilih.length ? 'Meja ' + dipilih.map(function (m) { return m.NomorMeja; }).join(', ') : 'Ketuk meja kosong untuk memilih, ketuk lagi untuk membatalkan.';
  $('btn-m3-multi-reservasi').disabled = !dipilih.length;
  $('btn-m3-multi-hapus').hidden = !adaRes;
}
function masukMulti(id) {
  MJ.multi = true;
  MJ.dipilih = '';
  MJ.pilihan = [];
  if (id) tandaiMulti(id, true);
  HALAMAN.m3.render();
}
function keluarMulti(diam) {
  MJ.multi = false;
  MJ.pilihan = [];
  if (!diam) HALAMAN.m3.render();
}
function tandaiMulti(id, pesanBila) {
  const m = S.peta.meja[id];
  if (!m) return;
  const i = MJ.pilihan.indexOf(id);
  if (i > -1) { MJ.pilihan.splice(i, 1); return; }
  if (!bisaDireservasi(m)) {
    if (pesanBila !== false) toast('Meja ' + m.NomorMeja + (m.GabungKeMejaID ? ' sedang digabung' : ' sedang terisi') + ', tidak bisa direservasi.', 'error');
    return;
  }
  MJ.pilihan.push(id);
}
let ketukMeja = { id: '', t: 0, gulir: 0 }, tahanMeja = null, abaikanKlikMeja = false;
$('m3-denah').addEventListener('click', function (e) {
  if (MJ.atur) return;
  const b = e.target.closest('[data-meja]');
  if (!b) return;
  if (abaikanKlikMeja) { abaikanKlikMeja = false; return; }
  const id = b.getAttribute('data-meja');
  if (MJ.multi) { tandaiMulti(id); HALAMAN.m3.render(); return; }
  const kini = Date.now();
  // Ketuk/klik dua kali pada meja yang sama → mode pilih beberapa meja
  if (ketukMeja.id === id && kini - ketukMeja.t < 350) {
    clearTimeout(ketukMeja.gulir);
    ketukMeja = { id: '', t: 0, gulir: 0 };
    masukMulti(id);
    return;
  }
  clearTimeout(ketukMeja.gulir);
  ketukMeja = { id: id, t: kini, gulir: 0 };
  MJ.dipilih = id;
  HALAMAN.m3.render();
  if (window.innerWidth < 1024) ketukMeja.gulir = setTimeout(function () { $('m3-detail').scrollIntoView({ behavior: 'smooth' }); }, 360);
});
// Tekan lama (±0,5 detik) di HP → mode pilih beberapa meja
$('m3-denah').addEventListener('pointerdown', function (e) {
  if (MJ.atur || MJ.multi) return;
  const b = e.target.closest('[data-meja]');
  if (!b) return;
  const x0 = e.clientX, y0 = e.clientY;
  clearTimeout(tahanMeja && tahanMeja.t);
  tahanMeja = { x: x0, y: y0, t: setTimeout(function () {
    tahanMeja = null;
    abaikanKlikMeja = true;
    clearTimeout(ketukMeja.gulir);
    if (navigator.vibrate) { try { navigator.vibrate(25); } catch (err) { /* abaikan */ } }
    masukMulti(b.getAttribute('data-meja'));
  }, 520) };
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
  $('m3-denah').addEventListener(ev, function () { if (tahanMeja) { clearTimeout(tahanMeja.t); tahanMeja = null; } });
});
$('m3-denah').addEventListener('pointermove', function (e) {
  if (tahanMeja && (Math.abs(e.clientX - tahanMeja.x) > 10 || Math.abs(e.clientY - tahanMeja.y) > 10)) { clearTimeout(tahanMeja.t); tahanMeja = null; }
});
$('m3-denah').addEventListener('contextmenu', function (e) { if (e.target.closest('[data-meja]') && !MJ.atur) e.preventDefault(); });
$('btn-m3-multi').addEventListener('click', function () { masukMulti(''); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && MJ.multi && !document.querySelector('.modal:not([hidden])')) keluarMulti(); });
$('btn-m3-multi-batal').addEventListener('click', function () { keluarMulti(); });
$('btn-m3-multi-reservasi').addEventListener('click', function () {
  const ids = MJ.pilihan.slice();
  if (!ids.length) return;
  const nomor = ids.map(function (id) { return S.peta.meja[id].NomorMeja; }).sort(function (a, b) { return String(a).localeCompare(String(b), 'id', { numeric: true }); });
  const kursi = ids.reduce(function (t, id) { return t + num(S.peta.meja[id].Kapasitas); }, 0);
  const lama = ids.map(function (id) { return S.peta.meja[id]; }).filter(function (m) { return m.Status === 'Reservasi'; });
  konfirmasi({
    judul: 'Reservasi ' + (ids.length > 1 ? ids.length + ' meja' : 'meja ' + nomor[0]),
    pesan: 'Meja ' + nomor.join(', ') + ' · ' + kursi + ' kursi.' + (lama.length ? ' Catatan reservasi lama pada meja ' + lama.map(function (m) { return m.NomorMeja; }).join(', ') + ' akan diganti.' : ''),
    ya: 'Simpan reservasi', bahaya: false,
    input: { label: 'Jam dan nama pemesan (mis. 19.00 · Bu Sari)', wajib: true }
  }).then(function (catatan) {
    if (!catatan) return;
    const btn = $('btn-m3-multi-reservasi');
    tombolMuat(btn, true);
    panggil('reservasiBanyak', { ids: ids, catatan: catatan }).then(function (h) {
      toast('Reservasi disimpan untuk ' + h.jumlah + ' meja.', 'sukses');
      keluarMulti(true);
      return panggil('pantau').then(terapkanPantau);
    }).catch(gagal).finally(function () { tombolMuat(btn, false); });
  });
});
$('btn-m3-multi-hapus').addEventListener('click', function () {
  const res = MJ.pilihan.map(function (id) { return S.peta.meja[id]; }).filter(function (m) { return m && m.Status === 'Reservasi'; });
  if (!res.length) return;
  konfirmasi({ judul: 'Batalkan reservasi?', pesan: 'Reservasi meja ' + res.map(function (m) { return m.NomorMeja; }).join(', ') + ' dihapus dan meja kembali kosong.', ya: 'Batalkan reservasi' }).then(function (ya) {
    if (!ya) return;
    const btn = $('btn-m3-multi-hapus');
    tombolMuat(btn, true);
    panggil('reservasiBanyak', { ids: res.map(function (m) { return m.ID; }), batal: true }).then(function (h) {
      toast('Reservasi ' + h.jumlah + ' meja dibatalkan.', 'sukses');
      keluarMulti(true);
      return panggil('pantau').then(terapkanPantau);
    }).catch(gagal).finally(function () { tombolMuat(btn, false); });
  });
});
$('m3-denah').addEventListener('pointerdown', function (e) {
  if (!MJ.atur) return;
  const el = e.target.closest('.meja');
  if (!el) return;
  e.preventDefault();
  const r = el.getBoundingClientRect();
  const id = el.getAttribute('data-meja');
  if (MJ.terpilih !== id) {
    MJ.terpilih = id;
    $('m3-denah').querySelectorAll('.meja.terpilih').forEach(function (x) { x.classList.remove('terpilih'); });
    el.classList.add('terpilih');
    infoAtur();
  }
  geserMeja = { el: el, id: id, r: posMeja(S.peta.meja[id]).r, kotak: el.parentNode.getBoundingClientRect(), lebarAsli: el.parentNode.offsetWidth, tinggiAsli: el.parentNode.offsetHeight, dx: e.clientX - (r.left + r.width / 2), dy: e.clientY - (r.top + r.height / 2) };
  el.classList.add('digeser');
  try { el.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
});
$('m3-denah').addEventListener('pointermove', function (e) {
  if (!geserMeja) return;
  const g = geserMeja, k = g.kotak;
  const setengahX = g.el.offsetWidth / 2 / g.lebarAsli * 100, setengahY = g.el.offsetHeight / 2 / g.tinggiAsli * 100;
  const x = Math.min(100 - setengahX, Math.max(setengahX, (e.clientX - g.dx - k.left) / k.width * 100));
  const y = Math.min(100 - setengahY, Math.max(setengahY, (e.clientY - g.dy - k.top) / k.height * 100));
  g.el.style.left = x + '%';
  g.el.style.top = y + '%';
  MJ.posisi[g.id] = { x: Math.round(x), y: Math.round(y), r: g.r };
});
function lepasMeja() {
  if (!geserMeja) return;
  geserMeja.el.classList.remove('digeser');
  const p = MJ.posisi[geserMeja.id];
  if (p) { geserMeja.el.style.left = p.x + '%'; geserMeja.el.style.top = p.y + '%'; }
  geserMeja = null;
}
$('m3-denah').addEventListener('pointerup', lepasMeja);
$('m3-denah').addEventListener('pointercancel', lepasMeja);
$('btn-m3-atur').addEventListener('click', function () {
  MJ.atur = true;
  MJ.posisi = {};
  MJ.terpilih = '';
  HALAMAN.m3.render();
  toast(window.innerWidth < 768 ? 'Sentuh meja untuk memilih, geser, atau putar. Miringkan HP (lanskap) agar lebih leluasa.' : 'Klik meja untuk memilih, geser, atau putar. Lalu klik Simpan tata letak.', 'info');
});
$('btn-m3-batal-atur').addEventListener('click', function () {
  MJ.atur = false;
  MJ.posisi = {};
  MJ.terpilih = '';
  HALAMAN.m3.render();
});
$('btn-m3-simpan-atur').addEventListener('click', function () {
  const btn = this;
  const daftar = Object.keys(MJ.posisi).map(function (id) { return { ID: id, PosisiX: MJ.posisi[id].x, PosisiY: MJ.posisi[id].y, Rotasi: MJ.posisi[id].r }; });
  if (!daftar.length) { MJ.atur = false; HALAMAN.m3.render(); toast('Tidak ada posisi yang berubah.', 'info'); return; }
  tombolMuat(btn, true);
  panggil('simpanPosisiMeja', daftar).then(function (meja) {
    S.master.meja = meja;
    bangunPeta();
    simpanCache();
    MJ.atur = false;
    MJ.posisi = {};
    MJ.terpilih = '';
    HALAMAN.m3.render();
    toast('Tata letak ' + daftar.length + ' meja disimpan.', 'sukses');
  }).catch(gagal).finally(function () { tombolMuat(btn, false); });
});
function putarMejaTerpilih(d) {
  const m = S.peta.meja[MJ.terpilih];
  if (!m) return;
  const p = posMeja(m);
  const r = ((p.r + d) % 360 + 360) % 360;
  MJ.posisi[m.ID] = { x: p.x, y: p.y, r: r };
  const el = $('m3-denah').querySelector('[data-meja="' + m.ID + '"]');
  if (el) el.style.setProperty('--rot', r + 'deg');
  skalaDenah();
  infoAtur();
}
$('btn-m3-putar-kiri').addEventListener('click', function () { putarMejaTerpilih(-15); });
$('btn-m3-putar-kanan').addEventListener('click', function () { putarMejaTerpilih(15); });
$('btn-m3-bentuk').addEventListener('click', function () {
  const m = S.peta.meja[MJ.terpilih];
  if (m) bukaMeja(m, posMeja(m));
});
$('btn-m3-pesan').addEventListener('click', function () {
  const m = S.peta.meja[MJ.dipilih];
  const L = HALAMAN.m3.pesananMeja(m);
  if (L && !L.lokal) buka('m2', { pesananId: L.pesanan.ID });
  else buka('m2', { mejaId: m.GabungKeMejaID || m.ID });
});
$('btn-m3-bayar').addEventListener('click', function () { const L = HALAMAN.m3.pesananMeja(S.peta.meja[MJ.dipilih]); if (L) buka('m4', { pesananId: L.pesanan.ID }); });
$('btn-m3-tagihan').addEventListener('click', function () {
  const m = S.peta.meja[MJ.dipilih];
  const utama = m.GabungKeMejaID || m.ID;
  const st = S.peta.meja[utama].Status === 'MintaTagihan' ? 'Terisi' : 'MintaTagihan';
  HALAMAN.m3.aksi('ubahStatusMeja', [utama, st, ''], st === 'MintaTagihan' ? 'Meja ditandai minta tagihan.' : 'Status meja kembali terisi.');
});
$('btn-m3-cetak').addEventListener('click', function () { const L = HALAMAN.m3.pesananMeja(S.peta.meja[MJ.dipilih]); if (L) cetakStruk(L, true); });
$('btn-m3-pindah').addEventListener('click', function () {
  const asal = S.peta.meja[MJ.dipilih];
  const L = HALAMAN.m3.pesananMeja(asal);
  const kosong = (S.master.meja || []).filter(function (m) { return m.Status === 'Kosong'; }).map(function (m) { return { id: m.ID, label: 'Meja ' + m.NomorMeja + ' · ' + m.Kapasitas + ' kursi' }; });
  pilihDialog({ judul: 'Pindah dari ' + namaMeja(asal.ID), info: L ? 'Pilih meja kosong tujuan. Tagihan & tiket dapur ikut pindah.' : 'Tamu sudah bayar. Pilih meja kosong tujuan.', item: kosong, kosong: 'Tidak ada meja kosong.', ok: 'Pindahkan' }).then(function (v) {
    if (!v || !v[0]) return;
    MJ.dipilih = v[0];
    if (L) HALAMAN.m3.aksi('pindahMeja', [L.pesanan.ID, v[0]], 'Pesanan dipindah ke ' + namaMeja(v[0]) + '.');
    else HALAMAN.m3.aksi('pindahMejaLunas', [asal.ID, v[0]], 'Tamu dipindah ke ' + namaMeja(v[0]) + '.');
  });
});
$('btn-m3-gabung').addEventListener('click', function () {
  const m = S.peta.meja[MJ.dipilih];
  const lain = (S.master.meja || []).filter(function (x) { return x.ID !== m.ID && !x.GabungKeMejaID && x.Status !== 'Reservasi'; })
    .map(function (x) { return { id: x.ID, label: 'Meja ' + x.NomorMeja + ' · ' + ({ Kosong: 'kosong', Terisi: 'terisi', MintaTagihan: 'minta tagihan' }[x.Status] || x.Status) }; });
  pilihDialog({ judul: 'Gabung ke ' + namaMeja(m.ID), info: 'Pesanan meja yang dipilih akan digabung menjadi satu tagihan di meja ini.', item: lain, banyak: true, ok: 'Gabungkan' }).then(function (v) {
    HALAMAN.m3.aksi('gabungMeja', [m.ID, v], 'Meja berhasil digabung.');
  });
});
$('btn-m3-reservasi').addEventListener('click', function () {
  konfirmasi({ judul: 'Reservasi ' + namaMeja(MJ.dipilih), ya: 'Simpan reservasi', bahaya: false, input: { label: 'Jam dan nama pemesan (mis. 19.00 · Bu Sari)', wajib: true } }).then(function (catatan) {
    if (catatan) HALAMAN.m3.aksi('ubahStatusMeja', [MJ.dipilih, 'Reservasi', catatan], 'Reservasi disimpan.');
  });
});
$('btn-m3-kosong').addEventListener('click', function () {
  konfirmasi({ judul: 'Kosongkan ' + namaMeja(MJ.dipilih) + '?', ya: 'Kosongkan', bahaya: false }).then(function (ya) {
    if (ya) HALAMAN.m3.aksi('ubahStatusMeja', [MJ.dipilih, 'Kosong', ''], 'Meja dikosongkan.');
  });
});
// ===== AKHIR BLOK: M3_MEJA =====


// ===== BLOK: QRIS =====
// ---------- Pembuat kode QR (tanpa layanan luar): mode byte, koreksi galat M, versi 1–25 ----------
const QRGEN = (function () {
  const ECC_M = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28];
  const BLOK_M = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21];
  function kali(x, y) { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 0xFF; }
  function pembagi(n) {
    const r = []; for (let i = 0; i < n - 1; i++) r.push(0); r.push(1);
    let akar = 1;
    for (let i = 0; i < n; i++) { for (let j = 0; j < r.length; j++) { r[j] = kali(r[j], akar); if (j + 1 < r.length) r[j] ^= r[j + 1]; } akar = kali(akar, 0x02); }
    return r;
  }
  function sisaRS(data, div) {
    const r = div.map(function () { return 0; });
    data.forEach(function (b) { const f = b ^ r.shift(); r.push(0); div.forEach(function (c, i) { r[i] ^= kali(c, f); }); });
    return r;
  }
  function modulMentah(v) {
    let r = (16 * v + 128) * v + 64;
    if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
    return r;
  }
  function kapasitas(v) { return Math.floor(modulMentah(v) / 8) - ECC_M[v] * BLOK_M[v]; }
  function posisiAlign(v) {
    if (v === 1) return [];
    const n = Math.floor(v / 7) + 2, ukuran = v * 4 + 17;
    const langkah = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2;
    const r = [6];
    for (let p = ukuran - 7; r.length < n; p -= langkah) r.splice(1, 0, p);
    return r;
  }
  function buat(teks) {
    const byte = Array.from(new TextEncoder().encode(String(teks)));
    let v = 1;
    for (; v <= 25; v++) { const bit = 4 + (v <= 9 ? 8 : 16) + byte.length * 8; if (bit <= kapasitas(v) * 8) break; }
    if (v > 25) throw new Error('Teks terlalu panjang untuk kode QR.');
    // Bit data
    const bb = [];
    const tambah = function (nilai, n) { for (let i = n - 1; i >= 0; i--) bb.push((nilai >>> i) & 1); };
    tambah(4, 4); tambah(byte.length, v <= 9 ? 8 : 16); byte.forEach(function (b) { tambah(b, 8); });
    const kap = kapasitas(v) * 8;
    tambah(0, Math.min(4, kap - bb.length));
    tambah(0, (8 - bb.length % 8) % 8);
    for (let pad = 0xEC; bb.length < kap; pad ^= 0xEC ^ 0x11) tambah(pad, 8);
    const data = [];
    for (let i = 0; i < bb.length; i += 8) { let x = 0; for (let j = 0; j < 8; j++) x = (x << 1) | bb[i + j]; data.push(x); }
    // ECC + selang-seling blok
    const nb = BLOK_M[v], ecc = ECC_M[v], mentah = Math.floor(modulMentah(v) / 8);
    const pendek = nb - mentah % nb, panjangPendek = Math.floor(mentah / nb);
    const div = pembagi(ecc), blok = [];
    for (let i = 0, k = 0; i < nb; i++) {
      const d = data.slice(k, k + panjangPendek - ecc + (i < pendek ? 0 : 1));
      k += d.length;
      const e = sisaRS(d, div);
      if (i < pendek) d.push(0);
      blok.push(d.concat(e));
    }
    const cw = [];
    for (let i = 0; i < blok[0].length; i++) blok.forEach(function (b, j) { if (i !== panjangPendek - ecc || j >= pendek) cw.push(b[i]); });
    // Matriks
    const n = v * 4 + 17;
    const m = [], fn = [];
    for (let y = 0; y < n; y++) { m.push(new Array(n).fill(false)); fn.push(new Array(n).fill(false)); }
    const set = function (x, y, gelap) { m[y][x] = gelap; fn[y][x] = true; };
    for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    [[3, 3], [n - 4, 3], [3, n - 4]].forEach(function (c) {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy)), x = c[0] + dx, y = c[1] + dy;
        if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4);
      }
    });
    const al = posisiAlign(v), na = al.length;
    for (let i = 0; i < na; i++) for (let j = 0; j < na; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    const format = function (mask) {
      const d = (0 << 3) | mask; // ECC M = 00
      let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((d << 10) | r) ^ 0x5412, bit = function (i) { return ((b >>> i) & 1) !== 0; };
      for (let i = 0; i <= 5; i++) set(8, i, bit(i));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
      set(8, n - 8, true);
    };
    format(0);
    if (v >= 7) {
      let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
      const b = (v << 12) | r;
      for (let i = 0; i < 18; i++) { const g = ((b >>> i) & 1) !== 0, a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, g); set(c, a, g); }
    }
    let idx = 0;
    for (let kanan = n - 1; kanan >= 1; kanan -= 2) {
      if (kanan === 6) kanan = 5;
      for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) {
        const x = kanan - j, naik = ((kanan + 1) & 2) === 0, y = naik ? n - 1 - vert : vert;
        if (!fn[y][x] && idx < cw.length * 8) { m[y][x] = ((cw[idx >>> 3] >>> (7 - (idx & 7))) & 1) !== 0; idx++; }
      }
    }
    const syarat = [
      function (x, y) { return (x + y) % 2 === 0; }, function (x, y) { return y % 2 === 0; }, function (x) { return x % 3 === 0; },
      function (x, y) { return (x + y) % 3 === 0; }, function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; },
      function (x, y) { return x * y % 2 + x * y % 3 === 0; }, function (x, y) { return (x * y % 2 + x * y % 3) % 2 === 0; },
      function (x, y) { return ((x + y) % 2 + x * y % 3) % 2 === 0; }
    ];
    const terapkan = function (k) { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fn[y][x] && syarat[k](x, y)) m[y][x] = !m[y][x]; };
    const nilaiPenalti = function () {
      let p = 0, gelap = 0;
      for (let y = 0; y < n; y++) {
        for (let arah = 0; arah < 2; arah++) {
          let run = 1;
          for (let i = 1; i < n; i++) {
            const a = arah ? m[i][y] : m[y][i], b = arah ? m[i - 1][y] : m[y][i - 1];
            if (a === b) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1;
          }
        }
        for (let x = 0; x < n; x++) {
          if (m[y][x]) gelap++;
          if (y < n - 1 && x < n - 1 && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3;
        }
      }
      return p + Math.floor(Math.abs(gelap * 20 - n * n * 10) / (n * n)) * 10;
    };
    let terbaik = 0, minP = Infinity;
    for (let k = 0; k < 8; k++) { terapkan(k); format(k); const p = nilaiPenalti(); if (p < minP) { minP = p; terbaik = k; } terapkan(k); }
    terapkan(terbaik); format(terbaik);
    return { ukuran: n, versi: v, gelap: function (x, y) { return m[y][x]; } };
  }
  function svg(teks, opsi) {
    const q = buat(teks), tepi = 4, n = q.ukuran + tepi * 2;
    let d = '';
    for (let y = 0; y < q.ukuran; y++) for (let x = 0; x < q.ukuran; x++) if (q.gelap(x, y)) d += 'M' + (x + tepi) + ' ' + (y + tepi) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges"' + (opsi && opsi.kelas ? ' class="' + opsi.kelas + '"' : '') +
      ' role="img" aria-label="' + ((opsi && opsi.label) || 'Kode QR') + '"><rect width="' + n + '" height="' + n + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }
  return { buat: buat, svg: svg };
})();

// ---------- QRIS: nominal otomatis dari QRIS statis toko ----------
function crcQris(t) {
  let c = 0xFFFF;
  const b = new TextEncoder().encode(t);
  for (let i = 0; i < b.length; i++) { c ^= b[i] << 8; for (let j = 0; j < 8; j++) c = (c & 0x8000) ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; }
  return ('000' + c.toString(16).toUpperCase()).slice(-4);
}
function uraiQris(kode) {
  const s = String(kode || '').replace(/[\r\n\t]+/g, '').trim();
  const tag = [];
  let i = 0;
  while (i < s.length) {
    const id = s.substr(i, 2), n = Number(s.substr(i + 2, 2));
    if (!/^\d{2}$/.test(id) || !/^\d{2}$/.test(s.substr(i + 2, 2)) || i + 4 + n > s.length) return null;
    tag.push({ id: id, nilai: s.substr(i + 4, n) });
    i += 4 + n;
  }
  return { teks: s, tag: tag };
}
// Hasil: { ok, pesan, nama, kota, nmid } — dipakai untuk memeriksa kode yang ditempel di Pengaturan
function cekQris(kode) {
  const q = uraiQris(kode);
  if (!q || !q.tag.length) return { ok: false, pesan: 'Kode QRIS tidak terbaca.' };
  const ambil = function (id) { const t = q.tag.filter(function (x) { return x.id === id; })[0]; return t ? t.nilai : ''; };
  if (ambil('00') !== '01' || q.tag[0].id !== '00') return { ok: false, pesan: 'Ini bukan kode QRIS (harus diawali 000201).' };
  const akhir = q.tag[q.tag.length - 1];
  if (akhir.id !== '63' || akhir.nilai.length !== 4) return { ok: false, pesan: 'Kode QRIS terpotong (bagian akhir 6304… tidak ada).' };
  if (crcQris(q.teks.slice(0, -4)) !== akhir.nilai.toUpperCase()) return { ok: false, pesan: 'Kode QRIS rusak atau salah ketik (cek CRC tidak cocok).' };
  if (ambil('53') !== '360') return { ok: false, pesan: 'Mata uang QRIS bukan Rupiah.' };
  let nmid = '';
  q.tag.forEach(function (t) { if (Number(t.id) >= 26 && Number(t.id) <= 51) { const m = t.nilai.match(/0215(ID\d{10,13})/); if (m) nmid = m[1]; } });
  return { ok: true, nama: ambil('59'), kota: ambil('60'), nmid: nmid, statis: ambil('01') === '11' };
}
// QRIS statis → QRIS dengan nominal terisi (tag 01 = 12, tag 54 = nominal, CRC dihitung ulang)
function qrisNominal(kode, nominal) {
  const q = uraiQris(kode);
  const jml = Math.round(num(nominal));
  if (!q || !jml || jml < 1) return '';
  const tag = q.tag.filter(function (t) { return t.id !== '54' && t.id !== '63'; }).map(function (t) { return t.id === '01' ? { id: '01', nilai: '12' } : t; });
  const nilai = String(jml);
  tag.push({ id: '54', nilai: nilai });
  tag.sort(function (a, b) { return Number(a.id) - Number(b.id); });
  const isi = tag.map(function (t) { return t.id + ('0' + t.nilai.length).slice(-2) + t.nilai; }).join('') + '6304';
  return isi + crcQris(isi);
}

function qrisToko() { const k = (S.pengaturan && S.pengaturan.QrisStatis) || ''; return k && cekQris(k).ok ? k : ''; }
// Tampilkan QRIS bernominal ke pelanggan. o: { nominal, ket, kode (opsional), selesai (fungsi saat kasir menekan "Dana sudah masuk") }
const QRS = { selesai: null };
function bukaQris(o) {
  const kode = o.kode || qrisToko();
  const info = cekQris(kode);
  if (!kode || !info.ok) { toast(adminKah() ? 'Isi kode QRIS toko di Pengaturan > Toko & pajak.' : 'Kode QRIS toko belum diisi. Minta Admin mengisinya di Pengaturan.', 'error'); return; }
  const isi = qrisNominal(kode, o.nominal);
  if (!isi) { toast('Nominal belum ada.', 'error'); return; }
  $('qr-merchant').textContent = info.nama + (info.nmid ? ' · ' + info.nmid : '');
  $('qr-nominal').textContent = rp(o.nominal);
  $('qr-gambar').innerHTML = QRGEN.svg(isi, { label: 'QRIS ' + rp(o.nominal) });
  $('qr-ket').textContent = o.ket || '';
  $('qr-ket').hidden = !o.ket;
  QRS.selesai = o.selesai || null;
  $('btn-qr-masuk').hidden = !QRS.selesai;
  $('qr-cek').hidden = !QRS.selesai;
  bukaModal('modal-qris');
}
$('btn-qr-masuk').addEventListener('click', function () {
  const f = QRS.selesai;
  keluarLayarPenuh();
  tutupModal('modal-qris');
  if (f) f();
});
function keluarLayarPenuh() { try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* abaikan */ } }
$('btn-qr-layar').addEventListener('click', function () {
  const el = $('modal-qris');
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen();
    else el.classList.toggle('qris-penuh');
  } catch (e) { el.classList.toggle('qris-penuh'); }
});
document.addEventListener('fullscreenchange', function () { $('btn-qr-layar').textContent = document.fullscreenElement ? 'Keluar layar penuh' : 'Layar penuh'; });
$('modal-qris').addEventListener('click', function (e) { if (e.target.closest('[data-tutup="modal-qris"]')) { keluarLayarPenuh(); $('modal-qris').classList.remove('qris-penuh'); } });
// ===== AKHIR BLOK: QRIS =====


// ===== BLOK: M4_PEMBAYARAN =====
const B = { L: null, mode: 'Penuh', metode: 'Tunai', jumlah: 0 };
HALAMAN.m4 = {
  tampil: function (o) {
    if (o.pesananId) this.bukaBayar(o.pesananId);
    else { $('m4-bayar').hidden = true; $('m4-pilih').hidden = false; this.renderDaftar(); if (B.tab === 'lunas') this.muatLunas(); }
  },
  segarkan: function () { if ($('m4-bayar').hidden) { this.renderDaftar(); if (B.tab === 'lunas') this.muatLunas(true); } },
  aturTab: function () {
    const t = B.tab || 'belum';
    $$('#m4-tab button').forEach(function (b) { b.classList.toggle('aktif', b.getAttribute('data-tab') === t); });
    $('m4-daftar').hidden = t !== 'belum';
    $('m4-lunas').hidden = t !== 'lunas';
    $('m4-riwayat-filter').hidden = t !== 'lunas';
  },
  // Riwayat transaksi lunas/refund: per tanggal, atau cari nomor nota/nama di semua tanggal → lihat, cetak ulang, refund
  muatLunas: function (diam) {
    const self = this;
    if (!navigator.onLine) { $('m4-lunas').innerHTML = '<p class="kosong">Riwayat transaksi butuh koneksi internet.</p>'; return; }
    const cari = $('m4-cari-nota').value.trim();
    const opsi = cari.length >= 2 ? { cari: cari } : { tanggal: $('m4-tgl').value };
    const kunci = JSON.stringify(opsi);
    B.rwKunci = kunci;
    if (!diam || !B.lunas) $('m4-lunas').innerHTML = kerangka('baris', 3);
    (diam ? panggilLatar : panggil)('transaksiHariIni', opsi).then(function (d) {
      if (B.rwKunci !== kunci) return;   // filter sudah berubah lagi
      B.lunas = d;
      if (!$('m4-tgl').value && d.hariIni) { $('m4-tgl').value = d.hariIni; $('m4-tgl').max = d.hariIni; }
      self.renderLunas();
    }).catch(function (e) { if (!diam) gagal(e); });
  },
  renderLunas: function () {
    const d = B.lunas;
    if (!d) return;
    const tglHari = d.tanggal === d.hariIni;
    const r = d.ringkas || { jumlah: 0, total: 0, refund: 0 };
    $('m4-riwayat-ringkas').innerHTML = d.cari
      ? 'Hasil cari <b>"' + esc(d.cari) + '"</b>: ' + d.daftar.length + ' transaksi' + (d.terpotong ? ' (60 terbaru)' : '')
      : '<b>' + esc(tglHari ? 'Hari ini' : fmtTanggal(d.tanggal, true)) + '</b> · ' + r.jumlah + ' transaksi · ' + esc(rp(r.total)) + (r.refund ? ' · ' + r.refund + ' refund' : '');
    $('m4-lunas').innerHTML = d.daftar.length ? d.daftar.map(function (x) {
      const tempat = x.Meja ? 'Meja ' + x.Meja : LABEL_TIPE[x.TipePesanan] || x.TipePesanan;
      const refund = x.Status === 'Refund';
      const tglLain = x.TanggalBuku && x.TanggalBuku !== d.hariIni && (d.cari || !tglHari);
      return '<button type="button" class="kartu-pilih kartu-lunas' + (refund ? ' kartu-refund' : '') + '" data-lunas="' + esc(x.ID) + '"><span class="jam-kotak">' + esc(fmtJam(x.WaktuLunas) || '--') + '<span>' + esc(x.NoPesanan) + '</span></span>' +
        '<span class="baris-teks"><strong>' + esc(tempat) + (x.Nama ? ' · ' + esc(x.Nama) : '') + '</strong><span class="baris-sub">' + esc((d.cari && tglLain ? fmtTanggal(x.TanggalBuku) + ' · ' : '') + x.Item + ' item · ' + x.Metode.map(function (m) { return LABEL_METODE[m] || m; }).join(' + ') + (x.Kasir ? ' · ' + x.Kasir : '')) + '</span></span>' +
        '<span class="baris-nilai">' + esc(rp(x.Total)) + (refund ? '<small class="badge badge-merah">Refund</small>' : '<small class="lunas-cetak"><svg class="ikon"><use href="#i-cetak"/></svg>Struk</small>') + '</span></button>';
    }).join('') : '<p class="kosong">' + (d.cari ? 'Tidak ada transaksi dengan nomor nota atau nama itu.' : tglHari ? 'Belum ada transaksi lunas hari ini.' : 'Tidak ada transaksi pada tanggal ini.') + '</p>';
  },
  bukaStrukLama: function (id) {
    panggil('ambilPesanan', id).then(function (L) {
      B.struk = L;
      B.strukUlang = true;
      $('struk-judul').textContent = 'Struk ' + L.pesanan.NoPesanan;
      const metode = {};
      (L.pembayaran || []).forEach(function (b) { metode[LABEL_METODE[b.Metode] || b.Metode] = true; });
      $('struk-ringkas').innerHTML = '<span>Lunas · ' + esc(Object.keys(metode).join(' + ')) + '</span><strong>' + esc(rp(L.pesanan.Total)) + '</strong>';
      const teks = buatStruk(L);
      $('struk-isi').textContent = teks;
      const plg = L.pesanan.PelangganID ? S.peta.pelanggan[L.pesanan.PelangganID] : null;
      $('link-struk-wa').href = 'https://wa.me/' + (plg && plg.NoHP ? nomorWA(plg.NoHP) : '') + '?text=' + encodeURIComponent(teks);
      $('btn-struk-selesai').textContent = 'Tutup';
      const sudahRefund = L.pesanan.Status === 'Refund';
      $('btn-struk-refund').hidden = sudahRefund || L.pesanan.Status !== 'Lunas';
      if (sudahRefund) $('struk-ringkas').innerHTML = '<span>Sudah di-refund</span><strong class="teks-merah">' + esc(rp(L.pesanan.Total)) + '</strong>';
      bukaModal('modal-struk');
    }).catch(gagal);
  },
  renderDaftar: function () {
    this.aturTab();
    const daftar = semuaPesanan().filter(function (x) { return x.sisa > 0 || x.lokal; });
    $('m4-jml-belum').textContent = daftar.length;
    $('m4-daftar').innerHTML = daftar.length ? daftar.map(function (L) {
      const p = L.pesanan;
      const tempat = p.MejaID ? namaMeja(p.MejaID) : LABEL_TIPE[p.TipePesanan];
      return '<button type="button" class="kartu-pilih" data-pesanan="' + esc(p.ID) + '"><span class="jam-kotak">' + esc(fmtJam(p.Dibuat) || '--') + '<span>' + esc(L.lokal ? 'offline' : p.NoPesanan) +
        '</span></span><span class="baris-teks"><strong>' + esc(tempat) + (p.NamaTamu ? ' · ' + esc(p.NamaTamu) : '') + '</strong><span class="baris-sub">' + esc(jumlah(L.detail, function (d) { return d.Qty; }) + ' item' +
        (L.dibayar ? ' · dibayar ' + rp(L.dibayar) : '') + (p.Status === 'MintaTagihan' ? ' · minta tagihan' : '')) + '</span></span><span class="baris-nilai">' + esc(rp(L.sisa)) + '</span></button>';
    }).join('') : '<p class="kosong">Tidak ada tagihan yang belum lunas.</p>';
  },
  bukaBayar: function (id) {
    const self = this;
    const lokal = cariPesanan(id);
    $('m4-pilih').hidden = true;
    $('m4-bayar').hidden = false;
    if (lokal) { this.set(lokal); }
    if (lokal && lokal.lokal) return;
    panggil('ambilPesanan', id).then(function (L) { gantiBaris2(S.pesananAktif, L); self.set(L); }).catch(function (e) {
      if (!lokal) { gagal(e); self.tampil({}); }
    });
  },
  set: function (L) {
    B.L = L;
    B.mode = 'Penuh';
    B.metode = 'Tunai';
    $('m4-duduk-wrap').hidden = !L.pesanan.MejaID;
    $('m4-duduk').checked = S.pengaturan.KosongkanMejaOtomatis !== 'Ya';
    $('m4-nama-bagian').value = '';
    $('m4-orang').value = 2;
    this.render();
  },
  bagianTerbayar: function () { return (B.L.pembayaran || []).map(function (b) { return String(b.Bagian).replace(' [CONTOH]', ''); }); },
  hitung: function () {
    const p = B.L.pesanan, total = num(p.Total), sisa = num(B.L.sisa);
    if (B.mode === 'Rata') {
      const n = Math.max(2, num($('m4-orang').value) || 2), ke = num($('m4-ke').value) || 1;
      const per = Math.floor(total / n);
      return Math.min(ke === n ? total - per * (n - 1) : per, sisa);
    }
    if (B.mode === 'PerItem') {
      const dipilih = $$('#m4-item input:checked').map(function (i) { return i.value; });
      const belum = B.L.detail.filter(function (d) { return !d.BagianTamu; });
      const sub = jumlah(B.L.detail.filter(function (d) { return dipilih.indexOf(String(d.ID)) > -1; }), function (d) { return d.Subtotal; });
      if (!dipilih.length) return 0;
      return dipilih.length === belum.length ? sisa : Math.min(Math.round(total * sub / Math.max(1, num(p.Subtotal))), sisa);
    }
    return sisa;
  },
  render: function () {
    const L = B.L, p = L.pesanan;
    $('m4-judul').textContent = (L.lokal ? 'Pesanan offline' : p.NoPesanan) + ' · ' + (p.MejaID ? namaMeja(p.MejaID) : LABEL_TIPE[p.TipePesanan]);
    const plg = p.PelangganID ? S.peta.pelanggan[p.PelangganID] : null;
    $('m4-sub').textContent = [p.NamaTamu, plg ? 'Pelanggan: ' + plg.NamaPelanggan : '', (p.JumlahTamu || 1) + ' tamu'].filter(Boolean).join(' · ');
    $$('#m4-mode button').forEach(function (b) {
      b.classList.toggle('aktif', b.getAttribute('data-mode') === B.mode);
      b.hidden = b.getAttribute('data-mode') === 'PerItem' && !!L.lokal;
    });
    $('m4-rata').hidden = B.mode !== 'Rata';
    $('m4-peritem').hidden = B.mode !== 'PerItem';
    if (B.mode === 'Rata') {
      const n = Math.max(2, num($('m4-orang').value) || 2);
      const sudah = this.bagianTerbayar();
      const pilihan = [];
      for (let i = 1; i <= n; i++) if (sudah.indexOf('Orang ke-' + i + ' dari ' + n) < 0) pilihan.push({ v: String(i), t: 'Orang ke-' + i + ' dari ' + n });
      const lama = $('m4-ke').value;
      isiSelect($('m4-ke'), pilihan, null, pilihan.some(function (x) { return x.v === lama; }) ? lama : (pilihan[0] ? pilihan[0].v : ''));
    }
    $('m4-item').innerHTML = L.detail.map(function (d) {
      const cek = B.mode === 'PerItem' && !d.BagianTamu ? '<input type="checkbox" value="' + esc(d.ID) + '" aria-label="Pilih ' + esc(d.NamaMenu) + '">' : '';
      return '<label class="item">' + cek + '<span class="item-teks"><span class="item-nama">' + esc(d.Qty + '× ' + d.NamaMenu) + '</span>' +
        ((d.Varian || d.BagianTamu) ? '<span class="item-sub">' + esc([d.Varian, d.BagianTamu ? 'dibayar ' + d.BagianTamu : ''].filter(Boolean).join(' · ')) + '</span>' : '') +
        '</span><span class="item-harga">' + esc(ribu(d.Subtotal)) + '</span></label>';
    }).join('');
    $('m4-subtotal').textContent = ribu(p.Subtotal);
    $('m4-diskon').textContent = num(p.NilaiDiskon) ? '-' + ribu(p.NilaiDiskon) : '0';
    $('m4-pajak-label').textContent = labelPajak();
    $('m4-pajak').textContent = ribu(p.Pajak);
    $('m4-total').textContent = ribu(p.Total);
    $('m4-dibayar').textContent = ribu(L.dibayar);
    $('m4-riwayat').innerHTML = (L.pembayaran || []).map(function (b) {
      return barisDaftar(String(b.Bagian).replace(' [CONTOH]', ''), (LABEL_METODE[b.Metode] || b.Metode) + ' · ' + fmtJam(b.Dibuat), rp(b.Jumlah), 'teks-hijau');
    }).join('');
    $$('#m4-metode button').forEach(function (b) { b.classList.toggle('aktif', b.getAttribute('data-metode') === B.metode); });
    $('m4-tunai').hidden = B.metode !== 'Tunai';
    $('m4-kasbon').hidden = B.metode !== 'Kasbon';
    $('m4-qris').hidden = B.metode !== 'QRIS';
    if (B.metode === 'Kasbon') isiSelect($('m4-pelanggan'), opsiPelanggan(), '— Pilih pelanggan —', $('m4-pelanggan').value || p.PelangganID || '');
    this.perbaruiJumlah();
  },
  perbaruiJumlah: function () {
    B.jumlah = this.hitung();
    $('m4-jumlah').textContent = rp(B.jumlah);
    $('m4-sisa').textContent = 'Sisa tagihan ' + rp(B.L.sisa) + (B.mode !== 'Penuh' && B.jumlah ? ' · setelah ini ' + rp(Math.max(0, B.L.sisa - B.jumlah)) : '');
    const cepat = [B.jumlah];
    [5000, 10000, 20000, 50000, 100000].forEach(function (k) { const v = Math.ceil(B.jumlah / k) * k; if (v > B.jumlah && cepat.indexOf(v) < 0) cepat.push(v); });
    while (cepat.length < 4 && B.jumlah) { const v = (Math.floor(cepat[cepat.length - 1] / 50000) + 1) * 50000; cepat.push(v); }
    $('m4-cepat').innerHTML = B.jumlah ? cepat.slice(0, 5).map(function (v, i) { return '<button type="button" class="chip" data-uang="' + v + '">' + (i === 0 ? 'Uang pas' : esc(ribu(v))) + '</button>'; }).join('') : '';
    this.perbaruiKembalian();
    const qris = B.metode === 'QRIS' ? qrisToko() : '';
    $('btn-m4-bayar').textContent = B.jumlah ? (qris ? 'Dana masuk · Selesaikan ' : 'Selesaikan pembayaran · ') + rp(B.jumlah) : 'Pilih bagian yang dibayar';
    $('btn-m4-bayar').disabled = !B.jumlah;
    if (B.metode === 'QRIS') this.renderQris(qris);
  },
  renderQris: function (kode) {
    const el = $('m4-qris');
    if (!kode) {
      el.innerHTML = '<p class="qris-belum"><svg class="ikon"><use href="#i-qr"/></svg><span>' + (adminKah() ? 'Isi <b>kode QRIS toko</b> di Pengaturan &gt; Toko &amp; pajak agar QR bernominal muncul otomatis.' : 'QRIS bernominal belum diaktifkan. Minta Admin mengisi kode QRIS toko di Pengaturan.') + '</span></p>';
      return;
    }
    if (!B.jumlah) { el.innerHTML = '<p class="qris-belum"><span>Pilih bagian yang dibayar dulu.</span></p>'; return; }
    el.innerHTML = '<button type="button" class="qris-mini" data-qris-buka aria-label="Tampilkan QRIS ke pelanggan">' + QRGEN.svg(qrisNominal(kode, B.jumlah), { label: 'QRIS ' + rp(B.jumlah) }) + '</button>' +
      '<div class="qris-mini-teks"><strong>QRIS ' + esc(rp(B.jumlah)) + '</strong><span>Nominal sudah terisi. Pelanggan cukup scan dan konfirmasi.</span>' +
      '<button type="button" class="tombol tombol-utama tombol-kecil" data-qris-buka><svg class="ikon"><use href="#i-qr"/></svg>Tampilkan QR</button></div>';
  },
  bukaQris: function () {
    const L = B.L, p = L.pesanan;
    bukaQris({ nominal: B.jumlah, ket: (L.lokal ? 'Pesanan offline' : p.NoPesanan) + ' · ' + (p.MejaID ? namaMeja(p.MejaID) : LABEL_TIPE[p.TipePesanan]) + (B.mode !== 'Penuh' ? ' · sebagian' : ''),
      selesai: function () { HALAMAN.m4.bayar(); } });
  },
  perbaruiKembalian: function () {
    const terima = bacaRupiah($('m4-diterima').value);
    $('m4-kembalian').textContent = rp(Math.max(0, terima - B.jumlah));
  },
  bayar: function () {
    const self = this, L = B.L, p = L.pesanan, btn = $('btn-m4-bayar');
    if (!cafeSiapTransaksi()) return;
    const data = { kodeOp: uuid(), pesananId: L.lokal ? '' : p.ID, mode: B.mode, metode: B.metode };
    if (p.MejaID) data.tetapDuduk = $('m4-duduk').checked;
    if (L.lokal) data.pesananKode = p.KodeUnik;
    if (B.mode === 'Rata') { data.jumlahOrang = num($('m4-orang').value); data.ke = num($('m4-ke').value); if (!data.ke) { toast('Semua bagian sudah dibayar.', 'error'); return; } }
    if (B.mode === 'PerItem') {
      data.namaBagian = $('m4-nama-bagian').value.trim();
      data.detailIds = $$('#m4-item input:checked').map(function (i) { return i.value; });
      if (!data.namaBagian) { tandaiSalah($('m4-nama-bagian'), 'Isi nama tamu yang membayar.'); return; }
      if (self.bagianTerbayar().indexOf(data.namaBagian) > -1) { tandaiSalah($('m4-nama-bagian'), 'Nama ini sudah membayar.'); return; }
      if (!data.detailIds.length) { toast('Centang item milik ' + data.namaBagian + '.', 'error'); return; }
    }
    if (B.metode === 'Tunai') {
      data.diterima = bacaRupiah($('m4-diterima').value);
      if (data.diterima < B.jumlah) { tandaiSalah($('m4-diterima'), 'Uang diterima kurang dari ' + rp(B.jumlah) + '.'); return; }
    }
    if (B.metode === 'Kasbon') {
      data.pelangganId = $('m4-pelanggan').value;
      if (!data.pelangganId) { tandaiSalah($('m4-pelanggan'), 'Pilih pelanggan untuk kasbon.'); return; }
    }
    const jumlahIni = B.jumlah, kembalian = B.metode === 'Tunai' ? data.diterima - jumlahIni : 0;
    tombolMuat(btn, true);
    const kirim = L.lokal ? Promise.reject(Object.assign(new Error('offline'), { jaringan: true })) : panggil('bayar', data);
    kirim.catch(function (e) {
      if (!e.jaringan) throw e;
      Antrean.tambah('bayar', [data], 'Bayar ' + (p.MejaID ? namaMeja(p.MejaID) : LABEL_TIPE[p.TipePesanan]));
      toast('Offline: pembayaran disimpan di perangkat dan akan dikirim otomatis.', 'info');
      const bagian = B.mode === 'Penuh' ? 'Penuh' : B.mode === 'Rata' ? 'Orang ke-' + data.ke + ' dari ' + data.jumlahOrang : data.namaBagian;
      const salinan = JSON.parse(JSON.stringify(L));
      salinan.pembayaran.push({ Bagian: bagian, Metode: B.metode, Jumlah: jumlahIni, Diterima: data.diterima || jumlahIni, Kembalian: kembalian, Dibuat: waktuStr(kini()) });
      salinan.dibayar = num(salinan.dibayar) + jumlahIni;
      salinan.sisa = Math.max(0, num(p.Total) - salinan.dibayar);
      salinan.lunas = salinan.sisa <= 0;
      if (salinan.lunas) salinan.pesanan.WaktuLunas = waktuStr(kini());
      salinan.pembayaranBaru = salinan.pembayaran[salinan.pembayaran.length - 1];
      return salinan;
    }).then(function (H) {
      if (H.lunas) {
        S.pesananAktif = S.pesananAktif.filter(function (x) { return x.pesanan.ID !== p.ID; });
        S.pesananLokal = S.pesananLokal.filter(function (x) { return x.pesanan.ID !== p.ID; });
        simpanPesananLokal();
        if (p.MejaID && S.peta.meja[p.MejaID]) {
          S.peta.meja[p.MejaID].Status = data.tetapDuduk ? 'Terisi' : 'Kosong';
          S.peta.meja[p.MejaID].PesananAktifID = '';
        }
        S.dashboard = null;
        simpanCache();
        $('m4-diterima').value = '';
        self.tampilStruk(H, kembalian);
        setelahBayarPrinter(H, true);
      } else {
        gantiBaris2(H.lokal ? S.pesananLokal : S.pesananAktif, H);
        if (H.lokal) simpanPesananLokal();
        $('m4-diterima').value = '';
        self.set(H);
        toast('Pembayaran ' + rp(jumlahIni) + ' diterima. Sisa ' + rp(H.sisa) + '.', 'sukses');
        setelahBayarPrinter(H, false);
      }
      if (navigator.onLine) panggilLatar('pantau').then(terapkanPantau).catch(function () { /* diperbarui otomatis nanti */ });
    }).catch(gagal).finally(function () { tombolMuat(btn, false); });
  },
  tampilStruk: function (H, kembalian) {
    B.struk = H;
    B.strukUlang = false;
    B.lunas = null;
    $('struk-judul').textContent = 'Pembayaran berhasil';
    $('btn-struk-selesai').textContent = 'Selesai';
    $('btn-struk-refund').hidden = true;
    const tunai = H.pembayaranBaru && H.pembayaranBaru.Metode === 'Tunai';
    $('struk-ringkas').innerHTML = '<span>' + (tunai ? 'Kembalian' : 'Lunas · ' + esc(LABEL_METODE[H.pembayaranBaru.Metode] || '')) + '</span><strong>' + esc(tunai ? rp(kembalian) : rp(H.pesanan.Total)) + '</strong>';
    const teks = buatStruk(H);
    $('struk-isi').textContent = teks;
    const plg = H.pesanan.PelangganID ? S.peta.pelanggan[H.pesanan.PelangganID] : null;
    $('link-struk-wa').href = 'https://wa.me/' + (plg && plg.NoHP ? nomorWA(plg.NoHP) : '') + '?text=' + encodeURIComponent(teks);
    bukaModal('modal-struk');
  }
};
$('m4-daftar').addEventListener('click', function (e) { const b = e.target.closest('[data-pesanan]'); if (b) HALAMAN.m4.bukaBayar(b.getAttribute('data-pesanan')); });
$('btn-m4-kembali').addEventListener('click', function () { HALAMAN.m4.tampil({}); });
$('m4-mode').addEventListener('click', function (e) { const b = e.target.closest('[data-mode]'); if (b) { B.mode = b.getAttribute('data-mode'); HALAMAN.m4.render(); } });
$('m4-orang').addEventListener('input', function () { HALAMAN.m4.render(); });
$('m4-ke').addEventListener('change', function () { HALAMAN.m4.perbaruiJumlah(); });
$('m4-item').addEventListener('change', function () { HALAMAN.m4.perbaruiJumlah(); });
$('m4-metode').addEventListener('click', function (e) { const b = e.target.closest('[data-metode]'); if (b) { B.metode = b.getAttribute('data-metode'); HALAMAN.m4.render(); } });
$('m4-qris').addEventListener('click', function (e) { if (e.target.closest('[data-qris-buka]')) HALAMAN.m4.bukaQris(); });
$('m4-cepat').addEventListener('click', function (e) { const b = e.target.closest('[data-uang]'); if (b) { setRupiah($('m4-diterima'), b.getAttribute('data-uang')); HALAMAN.m4.perbaruiKembalian(); } });
$('m4-diterima').addEventListener('input', function () { HALAMAN.m4.perbaruiKembalian(); });
$('btn-m4-bayar').addEventListener('click', function () { HALAMAN.m4.bayar(); });
$('btn-struk-cetak').addEventListener('click', function () { if (B.struk) cetakStruk(B.struk, false); });
$('btn-struk-selesai').addEventListener('click', function () { tutupModal('modal-struk'); if (!B.strukUlang) buka(boleh('m2') ? 'm2' : 'm4'); });
$('m4-tab').addEventListener('click', function (e) {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  B.tab = b.getAttribute('data-tab');
  HALAMAN.m4.aturTab();
  if (B.tab === 'lunas') HALAMAN.m4.muatLunas(!!B.lunas);
});
// Refund pesanan lunas (dari tab Lunas hari ini) dengan persetujuan atasan
$('btn-struk-refund').addEventListener('click', function () {
  const L = B.struk;
  if (!L) return;
  const p = L.pesanan;
  const metode = {};
  (L.pembayaran || []).forEach(function (b) { if (num(b.Jumlah) > 0) metode[b.Metode] = num(metode[b.Metode]) + num(b.Jumlah); });
  const rincian = Object.keys(metode).map(function (m) { return (LABEL_METODE[m] || m) + ' ' + rp(metode[m]); }).join(', ');
  mintaPersetujuan({
    judul: 'Refund ' + p.NoPesanan + '?',
    pesan: 'Kembalikan ' + rp(p.Total) + ' ke pelanggan (' + rincian + '). ' + (metode.Kasbon ? 'Kasbon pesanan ini dibatalkan. ' : '') +
      'Stok bahan dikembalikan dan transaksi keluar dari omzet.' + (adminKah() ? '' : ' Butuh PIN atasan.'),
    ya: 'Refund ' + rp(p.Total),
    kirim: function (st) {
      return panggil('refundPesanan', p.ID, st).then(function (h) {
        tutupModal('modal-struk');
        toast('Refund ' + h.NoPesanan + ' ' + rp(h.total) + ' berhasil' + (h.tunai ? ': serahkan uang tunai ' + rp(h.tunai) + ' ke pelanggan' : '') + '.', 'sukses');
        if (h.tunai) bukaLaciUang();
        B.lunas = null; S.dashboard = null; LP.data = null;
        HALAMAN.m4.muatLunas();
        muatKas();
        panggilLatar('pantau').then(terapkanPantau).catch(function () { /* nanti */ });
      });
    }
  });
});
$('m4-lunas').addEventListener('click', function (e) { const b = e.target.closest('[data-lunas]'); if (b) HALAMAN.m4.bukaStrukLama(b.getAttribute('data-lunas')); });
$('m4-tgl').addEventListener('change', function () { $('m4-cari-nota').value = ''; HALAMAN.m4.muatLunas(); });
let tundaCariNota = 0;
$('m4-cari-nota').addEventListener('input', function () {
  clearTimeout(tundaCariNota);
  const v = this.value.trim();
  if (v.length === 1) return;
  tundaCariNota = setTimeout(function () { HALAMAN.m4.muatLunas(); }, 450);
});

// Struk teks (32 kolom = kertas 58 mm, 48 kolom = 80 mm). mentah = true → baris bertanda gaya untuk printer thermal:
// awalan \u0001 = judul (tengah, besar, tebal), \u0002 = tebal.
const GAYA_JUDUL = '\u0001', GAYA_TEBAL = '\u0002';
function buatStruk(L, sementara, lebar, mentah) {
  const W = lebar || 32, st = S.pengaturan, p = L.pesanan;
  const kiriKanan = function (a, b) { a = String(a); b = String(b); const sp = W - a.length - b.length; return sp >= 1 ? a + new Array(sp + 1).join(' ') + b : a + '\n' + new Array(Math.max(0, W - b.length) + 1).join(' ') + b; };
  const tengah = function (t) { t = String(t); return t.length >= W ? t : new Array(Math.floor((W - t.length) / 2) + 1).join(' ') + t; };
  const bungkus = function (t, awal) {
    const hasil = [];
    let baris = '';
    String(t || '').split(/\s+/).forEach(function (k) { if ((baris + ' ' + k).trim().length > W - (awal || '').length) { if (baris) hasil.push((awal || '') + baris); baris = k; } else baris = (baris + ' ' + k).trim(); });
    if (baris) hasil.push((awal || '') + baris);
    return hasil;
  };
  const garis = new Array(W + 1).join('-');
  const o = [];
  o.push(GAYA_JUDUL + String(st.NamaToko || 'Garasi Morasa').toUpperCase());
  o.push(tengah('Coffee & Roastery'));
  bungkus(st.Alamat).forEach(function (x) { o.push(tengah(x)); });
  if (st.Telepon) o.push(tengah(st.Telepon));
  o.push(garis);
  if (sementara) o.push(GAYA_TEBAL + tengah('TAGIHAN SEMENTARA'));
  o.push(kiriKanan('No', L.lokal ? 'Offline' : p.NoPesanan));
  o.push(kiriKanan('Waktu', fmtWaktu(p.WaktuLunas || waktuStr(kini()))));
  if (p.MejaID) o.push(kiriKanan('Meja', S.peta.meja[p.MejaID] ? S.peta.meja[p.MejaID].NomorMeja : '-'));
  else o.push(kiriKanan('Tipe', LABEL_TIPE[p.TipePesanan] || ''));
  o.push(kiriKanan('Kasir', p.Kasir || S.pengguna.username));
  o.push(garis);
  L.detail.forEach(function (d) {
    bungkus(d.NamaMenu).forEach(function (x) { o.push(x); });
    if (d.Varian) bungkus(d.Varian, '  ').forEach(function (x) { o.push(x); });
    o.push(kiriKanan('  ' + d.Qty + ' x ' + ribu(d.HargaSatuan), ribu(d.Subtotal)));
  });
  o.push(garis);
  o.push(kiriKanan('Subtotal', ribu(p.Subtotal)));
  if (num(p.NilaiDiskon)) o.push(kiriKanan('Diskon', '-' + ribu(p.NilaiDiskon)));
  o.push(kiriKanan(labelPajak(), ribu(p.Pajak)));
  o.push(GAYA_TEBAL + kiriKanan('TOTAL', ribu(p.Total)));
  (L.pembayaran || []).forEach(function (b) {
    const bagian = String(b.Bagian).replace(' [CONTOH]', '');
    o.push(kiriKanan((LABEL_METODE[b.Metode] || b.Metode) + (bagian !== 'Penuh' ? ' (' + bagian + ')' : ''), ribu(b.Jumlah)));
    if (b.Metode === 'Tunai' && num(b.Kembalian)) o.push(kiriKanan('  Kembali', ribu(b.Kembalian)));
  });
  if (sementara && num(L.sisa)) o.push(GAYA_TEBAL + kiriKanan('SISA', ribu(L.sisa)));
  o.push(garis);
  bungkus(st.CatatanStruk).forEach(function (x) { o.push(tengah(x)); });
  if (mentah) return o;
  return o.map(function (x) { return x.charAt(0) === GAYA_JUDUL ? tengah(x.slice(1)) : x.charAt(0) === GAYA_TEBAL ? x.slice(1) : x; }).join('\n');
}
// Baris bergaya → teks biasa (judul diletakkan di tengah) untuk layar & dialog cetak
function teksPolos(baris, W) {
  return baris.map(function (x) {
    const g = x.charAt(0);
    if (g === GAYA_JUDUL) { const t = x.slice(1); return t.length >= W ? t : new Array(Math.floor((W - t.length) / 2) + 1).join(' ') + t; }
    return g === GAYA_TEBAL ? x.slice(1) : x;
  }).join('\n');
}
function cetakTeksBrowser(baris) {
  cetak('<img class="logo-img cetak-logo" src="' + logoSrc() + '" alt=""><div>' + esc(teksPolos(baris, 32)) + '</div>', 'cetak-struk');
}
function cetakStrukBrowser(L, sementara) {
  cetak('<img class="logo-img cetak-logo" src="' + logoSrc() + '" alt=""><div>' + esc(buatStruk(L, sementara)) + '</div>', 'cetak-struk');
}
// Cetak struk: ke printer thermal bila diatur (Bluetooth/USB), selain itu lewat dialog cetak browser
function cetakStruk(L, sementara, bukaLaci) {
  if (PR.jenis === 'browser') { cetakStrukBrowser(L, sementara); return Promise.resolve(); }
  return cetakThermal(function (E) {
    if (bukaLaci) E.laci();
    if (PR.logo) E.logo();
    E.baris(buatStruk(L, sementara, lebarKolom(), true));
    E.potong();
  }).catch(function (e) {
    toast('Printer: ' + e.message + ' Struk dibuka lewat dialog cetak.', 'error');
    cetakStrukBrowser(L, sementara);
  });
}
// ===== AKHIR BLOK: M4_PEMBAYARAN =====

// ===== BLOK: PRINTER =====
// Printer thermal ESC/POS lewat Bluetooth (Chrome Android/PC) atau USB (Chrome/Edge PC).
// Pengaturan disimpan per perangkat (localStorage), karena tiap perangkat kasir punya printernya sendiri.
const PR = Object.assign({ jenis: 'browser', lebar: 58, otomatis: false, laci: false, logo: true, nama: '', btId: '' }, simpanLokal.ambil('gm_printer', {}));
PR.kar = null; PR.alat = null; PR.usb = null; PR.ep = 0; PR.potongan = 0; PR.logoBytes = null;
function simpanPrinter() {
  simpanLokal.taruh('gm_printer', { jenis: PR.jenis, lebar: PR.lebar, otomatis: PR.otomatis, laci: PR.laci, logo: PR.logo, nama: PR.nama, btId: PR.btId });
}
function lebarKolom() { return Number(PR.lebar) === 80 ? 48 : 32; }
function jeda(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
// Layanan Bluetooth yang umum dipakai printer thermal murah (58/80 mm)
const BT_LAYANAN = ['000018f0-0000-1000-8000-00805f9b34fb', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2', '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ff00-0000-1000-8000-00805f9b34fb', '0000fee7-0000-1000-8000-00805f9b34fb', '0000ae30-0000-1000-8000-00805f9b34fb', '0000ffe0-0000-1000-8000-00805f9b34fb'];
function dukungBT() { return !!(navigator.bluetooth && navigator.bluetooth.requestDevice); }
function dukungUSB() { return !!(navigator.usb && navigator.usb.requestDevice); }
function printerTerhubung() {
  if (PR.jenis === 'bluetooth') return !!(PR.kar && PR.alat && PR.alat.gatt && PR.alat.gatt.connected);
  if (PR.jenis === 'usb') return !!(PR.usb && PR.usb.opened);
  return true;
}

// ---------- Penyusun perintah ESC/POS ----------
function PenyusunEsc() {
  const b = [];
  const dorong = function (arr) { for (let i = 0; i < arr.length; i++) b.push(arr[i] & 255); };
  // Huruf di luar ASCII diganti padanannya (printer memakai tabel karakter dasar)
  const ascii = function (t) {
    return String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[–—]/g, '-').replace(/[·•]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/×/g, 'x').replace(/[^\x20-\x7E\n]/g, '?');
  };
  const teks = function (t) { const s = ascii(t); for (let i = 0; i < s.length; i++) b.push(s.charCodeAt(i)); };
  dorong([0x1B, 0x40]);                // ESC @  reset
  dorong([0x1B, 0x74, 0x00]);          // tabel karakter PC437
  return {
    bytes: function () { return new Uint8Array(b); },
    teks: teks,
    rata: function (n) { dorong([0x1B, 0x61, n]); },                  // 0 kiri, 1 tengah
    tebal: function (y) { dorong([0x1B, 0x45, y ? 1 : 0]); },
    ukuran: function (n) { dorong([0x1D, 0x21, n]); },               // 0x00 normal, 0x01 tinggi ganda, 0x11 lebar+tinggi ganda
    baris: function (daftar) {
      const W = lebarKolom();
      daftar.forEach(function (x) {
        const g = x.charAt(0);
        if (g === GAYA_JUDUL) {
          const nama = x.slice(1);
          this.rata(1); this.tebal(true); this.ukuran(nama.length * 2 <= W ? 0x11 : 0x01); teks(nama + '\n'); this.ukuran(0); this.tebal(false); this.rata(0);
        } else if (g === GAYA_TEBAL) {
          this.tebal(true); this.ukuran(0x01); teks(x.slice(1) + '\n'); this.ukuran(0); this.tebal(false);
        } else teks(x + '\n');
      }, this);
    },
    logo: function () { const l = PR.logoBytes; if (!l) return; this.rata(1); dorong(l); this.rata(0); teks('\n'); },
    laci: function () { dorong([0x1B, 0x70, 0x00, 0x19, 0xFA]); },    // ESC p: pulsa ke laci uang (RJ11)
    potong: function () { teks('\n\n\n'); dorong([0x1D, 0x56, 0x42, 0x00]); }
  };
}
// Logo diubah menjadi gambar hitam-putih (GS v 0) sekali saja per perangkat
function siapkanLogo() {
  if (PR.logoBytes || !PR.logo) return Promise.resolve();
  return new Promise(function (ok) {
    const img = new Image();
    img.onload = function () {
      try {
        const lebar = Number(PR.lebar) === 80 ? 176 : 128, tinggi = Math.round(img.naturalHeight * lebar / img.naturalWidth);
        const c = document.createElement('canvas'); c.width = lebar; c.height = tinggi;
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, lebar, tinggi); x.drawImage(img, 0, 0, lebar, tinggi);
        const px = x.getImageData(0, 0, lebar, tinggi).data, perBaris = lebar / 8, data = [0x1D, 0x76, 0x30, 0x00, perBaris & 255, perBaris >> 8, tinggi & 255, tinggi >> 8];
        for (let y = 0; y < tinggi; y++) for (let k = 0; k < perBaris; k++) {
          let v = 0;
          for (let bit = 0; bit < 8; bit++) { const i = (y * lebar + k * 8 + bit) * 4; if (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11 < 140) v |= 0x80 >> bit; }
          data.push(v);
        }
        PR.logoBytes = data;
      } catch (e) { PR.logoBytes = null; }
      ok();
    };
    img.onerror = function () { ok(); };
    img.src = logoSrc();
  });
}

// ---------- Koneksi ----------
function sambungBT(dev) {
  PR.alat = dev;
  if (!dev._gmPantau) { dev._gmPantau = true; dev.addEventListener('gattserverdisconnected', function () { PR.kar = null; renderPrinter(); }); }
  return dev.gatt.connect().then(function (server) { return server.getPrimaryServices(); }).then(function (layanan) {
    return layanan.reduce(function (janji, l) {
      return janji.then(function (ketemu) {
        if (ketemu) return ketemu;
        return l.getCharacteristics().then(function (ks) { return ks.filter(function (k) { return k.properties.write || k.properties.writeWithoutResponse; })[0] || null; }).catch(function () { return null; });
      });
    }, Promise.resolve(null));
  }).then(function (k) {
    if (!k) throw new Error('Printer tidak dikenali. Pastikan ini printer thermal Bluetooth (ESC/POS).');
    PR.kar = k; PR.potongan = 0; PR.nama = dev.name || 'Printer Bluetooth'; PR.btId = dev.id; simpanPrinter();
  });
}
function cariUSBKeluar(dev) {
  const conf = dev.configuration;
  for (let i = 0; conf && i < conf.interfaces.length; i++) {
    const alt = conf.interfaces[i].alternate;
    const ep = (alt.endpoints || []).filter(function (e) { return e.direction === 'out' && e.type === 'bulk'; })[0];
    if (ep) return { intf: conf.interfaces[i].interfaceNumber, ep: ep.endpointNumber };
  }
  return null;
}
function sambungUSB(dev) {
  return dev.open().then(function () { return dev.configuration ? null : dev.selectConfiguration(1); }).then(function () {
    const t = cariUSBKeluar(dev);
    if (!t) throw new Error('Perangkat USB ini bukan printer struk.');
    return dev.claimInterface(t.intf).then(function () { PR.usb = dev; PR.ep = t.ep; PR.nama = dev.productName || 'Printer USB'; simpanPrinter(); });
  }).catch(function (e) {
    if (/access denied|claim/i.test(e.message)) throw new Error('Printer sedang dipakai driver Windows. Gunakan "Dialog cetak", atau ganti driver printer ke WinUSB (Zadig).');
    throw e;
  });
}
// minta = true → tampilkan daftar perangkat (harus dari ketukan tombol). false → sambung ulang ke printer yang pernah dipilih.
function hubungkanPrinter(minta) {
  if (PR.jenis === 'bluetooth') {
    if (!dukungBT()) return Promise.reject(new Error('Browser ini tidak mendukung Bluetooth. Pakai Chrome di Android/PC, atau pilih Dialog cetak.'));
    if (minta) return navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: BT_LAYANAN }).then(sambungBT);
    if (PR.alat) return sambungBT(PR.alat);
    if (!navigator.bluetooth.getDevices) return Promise.reject(new Error('Printer belum terhubung. Buka Printer struk lalu tekan Hubungkan printer.'));
    return navigator.bluetooth.getDevices().then(function (ds) {
      const d = ds.filter(function (x) { return x.id === PR.btId; })[0];
      if (!d) throw new Error('Printer belum terhubung. Buka Printer struk lalu tekan Hubungkan printer.');
      return sambungBT(d);
    });
  }
  if (PR.jenis === 'usb') {
    if (!dukungUSB()) return Promise.reject(new Error('Browser ini tidak mendukung USB. Pakai Chrome/Edge di PC, atau pilih Dialog cetak.'));
    if (minta) return navigator.usb.requestDevice({ filters: [] }).then(sambungUSB);
    return navigator.usb.getDevices().then(function (ds) {
      if (!ds.length) throw new Error('Printer belum terhubung. Buka Printer struk lalu tekan Hubungkan printer.');
      return sambungUSB(ds[0]);
    });
  }
  return Promise.resolve();
}
function kirimKePrinter(data) {
  if (PR.jenis === 'usb') {
    let i = 0;
    const lanjut = function () {
      if (i >= data.length) return Promise.resolve();
      const p = data.slice(i, i + 4096); i += p.length;
      return PR.usb.transferOut(PR.ep, p).then(lanjut);
    };
    return lanjut();
  }
  const k = PR.kar, tanpaBalas = k.properties.writeWithoutResponse && k.writeValueWithoutResponse;
  let ukuran = PR.potongan || 180, i = 0;
  const tulis = function (p) { return tanpaBalas ? k.writeValueWithoutResponse(p) : (k.writeValueWithResponse ? k.writeValueWithResponse(p) : k.writeValue(p)); };
  const lanjut = function () {
    if (i >= data.length) return Promise.resolve();
    const p = data.slice(i, i + ukuran);
    return tulis(p).then(function () { i += p.length; PR.potongan = ukuran; return jeda(tanpaBalas ? 25 : 0); }).then(lanjut, function (e) {
      if (ukuran > 20) { ukuran = 20; return lanjut(); }   // printer dengan paket kecil (MTU 23)
      throw e;
    });
  };
  return lanjut();
}
let antreanCetak = Promise.resolve();
function cetakThermal(susun) {
  const kerja = antreanCetak.then(function () {
    return (printerTerhubung() ? Promise.resolve() : hubungkanPrinter(false)).then(siapkanLogo).then(function () {
      const E = PenyusunEsc();
      susun(E);
      return kirimKePrinter(E.bytes());
    });
  }).catch(function (e) {
    renderPrinter();
    const pesan = e && e.message ? e.message : String(e);
    throw new Error(/NotFound|cancel/i.test(e && e.name) ? 'Pemilihan printer dibatalkan.' : pesan.replace(/\.?$/, '.'));
  });
  antreanCetak = kerja.catch(function () { /* antrean berikutnya tetap jalan */ });
  return kerja;
}
// Cetak teks bebas (rekap tutup cafe, laporan kas) ke printer thermal
function cetakBarisThermal(baris) {
  return cetakThermal(function (E) { if (PR.logo) E.logo(); E.baris(baris); E.potong(); });
}
function bukaLaciUang() {
  if (!PR.laci || PR.jenis === 'browser') return;
  cetakThermal(function (E) { E.laci(); }).catch(function (e) { toast('Laci uang: ' + e.message, 'error'); });
}
// Sesudah pembayaran: buka laci (tunai) + cetak struk otomatis (lunas) dalam satu kiriman
function setelahBayarPrinter(H, lunas) {
  const tunai = H && H.pembayaranBaru && H.pembayaranBaru.Metode === 'Tunai';
  const laci = tunai && PR.laci && PR.jenis !== 'browser';
  if (lunas && PR.otomatis) { cetakStruk(H, false, laci); return; }
  if (laci) bukaLaciUang();
}

// ---------- Tampilan pengaturan printer ----------
function renderPrinter() {
  const tp = $('teks-printer');
  if (tp) {
    const ok = PR.jenis !== 'browser' && printerTerhubung();
    tp.textContent = PR.jenis === 'browser' ? 'Printer' : ok ? PR.nama : 'Printer putus';
    $('btn-printer').classList.toggle('printer-siap', ok);
  }
  if (!$('modal-printer')) return;
  $$('#pr-jenis button').forEach(function (b) { b.classList.toggle('aktif', b.getAttribute('data-jenis') === PR.jenis); });
  $$('#pr-lebar button').forEach(function (b) { b.classList.toggle('aktif', Number(b.getAttribute('data-lebar')) === Number(PR.lebar)); });
  $('pr-otomatis').checked = !!PR.otomatis;
  $('pr-laci').checked = !!PR.laci;
  $('pr-logo').checked = !!PR.logo;
  const thermal = PR.jenis !== 'browser';
  $('pr-laci-wrap').hidden = !thermal;
  $('pr-logo-wrap').hidden = !thermal;
  $('btn-pr-hubung').hidden = !thermal;
  $('btn-pr-laci').hidden = !thermal;
  $('btn-pr-putus').hidden = !thermal || !PR.nama;
  const st = $('pr-status');
  const nyambung = thermal && printerTerhubung();
  st.className = 'pr-status' + (!thermal || nyambung ? ' pr-siap' : PR.nama ? ' pr-putus' : '');
  st.textContent = !thermal ? 'Struk dicetak lewat dialog cetak browser (printer apa pun yang terpasang di perangkat).'
    : nyambung ? 'Terhubung ke ' + PR.nama + '.'
    : PR.nama ? PR.nama + ' belum tersambung. Sambung ulang otomatis saat mencetak, atau tekan Hubungkan printer.'
    : 'Belum ada printer. Nyalakan printer, lalu tekan Hubungkan printer.';
  $('btn-pr-hubung').lastChild.textContent = nyambung ? 'Ganti printer' : 'Hubungkan printer';
  $('pr-catatan').textContent = PR.jenis === 'bluetooth'
    ? (dukungBT() ? 'Untuk printer thermal Bluetooth 58/80 mm (ESC/POS). Nyalakan Bluetooth & lokasi di HP. iPhone/iPad tidak didukung: pakai Dialog cetak.' : 'Browser ini tidak mendukung Bluetooth. Pakai Chrome di Android atau PC (Windows/Mac).')
    : PR.jenis === 'usb'
      ? (dukungUSB() ? 'Untuk printer struk USB di PC (Chrome/Edge). Bila printer sudah memakai driver Windows, pilih Dialog cetak saja.' : 'Browser ini tidak mendukung USB. Pakai Chrome/Edge di PC.')
      : 'Bisa untuk semua perangkat. Pilih printer & ukuran kertas di jendela cetak yang muncul.';
}
function bukaPrinter() { renderPrinter(); bukaModal('modal-printer'); }
$('btn-printer').addEventListener('click', bukaPrinter);
$('btn-printer-hp').addEventListener('click', function () { $('sheet-lainnya').hidden = true; bukaPrinter(); });
$('pr-jenis').addEventListener('click', function (e) {
  const b = e.target.closest('[data-jenis]');
  if (!b || b.getAttribute('data-jenis') === PR.jenis) return;
  PR.jenis = b.getAttribute('data-jenis'); PR.kar = null; PR.alat = null; PR.usb = null; PR.nama = ''; PR.btId = '';
  simpanPrinter(); renderPrinter();
});
$('pr-lebar').addEventListener('click', function (e) {
  const b = e.target.closest('[data-lebar]');
  if (!b) return;
  PR.lebar = Number(b.getAttribute('data-lebar')); PR.logoBytes = null; simpanPrinter(); renderPrinter();
});
['otomatis', 'laci', 'logo'].forEach(function (k) {
  $('pr-' + k).addEventListener('change', function () { PR[k] = this.checked; if (k === 'logo') PR.logoBytes = null; simpanPrinter(); });
});
$('btn-pr-hubung').addEventListener('click', function () {
  const btn = this;
  tombolMuat(btn, true);
  PR.logoBytes = null;
  hubungkanPrinter(true).then(function () { toast('Printer ' + PR.nama + ' terhubung.', 'sukses'); }).catch(function (e) {
    if (e && /NotFound|Abort/.test(e.name) && /cancel|chosen|selected|No device/i.test(e.message)) return;
    toast(e.message, 'error');
  }).finally(function () { tombolMuat(btn, false); renderPrinter(); });
});
$('btn-pr-tes').addEventListener('click', function () {
  const W = lebarKolom(), garis = new Array(W + 1).join('-');
  const tengah = function (t) { return new Array(Math.max(0, Math.floor((W - t.length) / 2)) + 1).join(' ') + t; };
  const baris = [GAYA_JUDUL + String(S.pengaturan.NamaToko || 'Garasi Morasa').toUpperCase(), tengah('Coffee & Roastery'), garis, 'Tes printer berhasil.',
    'Lebar kertas ' + PR.lebar + ' mm (' + W + ' kolom)', fmtWaktu(waktuStr(kini())) + ' WIT', garis, GAYA_TEBAL + 'TOTAL' + new Array(W - 13).join(' ') + 'Rp 12.345'];
  if (PR.jenis === 'browser') { cetakTeksBrowser(baris); return; }
  const btn = this;
  tombolMuat(btn, true);
  cetakBarisThermal(baris).then(function () { toast('Tes cetak dikirim ke ' + PR.nama + '.', 'sukses'); }).catch(function (e) { toast(e.message, 'error'); })
    .finally(function () { tombolMuat(btn, false); renderPrinter(); });
});
$('btn-pr-laci').addEventListener('click', function () {
  cetakThermal(function (E) { E.laci(); }).then(function () { toast('Perintah buka laci dikirim.', 'sukses'); }).catch(function (e) { toast(e.message, 'error'); });
});
$('btn-pr-putus').addEventListener('click', function () {
  try { if (PR.alat && PR.alat.gatt && PR.alat.gatt.connected) PR.alat.gatt.disconnect(); if (PR.usb && PR.usb.opened) PR.usb.close(); } catch (e) { /* abaikan */ }
  PR.kar = null; PR.alat = null; PR.usb = null; PR.nama = ''; PR.btId = '';
  simpanPrinter(); renderPrinter();
  toast('Printer dilupakan dari perangkat ini.', 'info');
});
// ===== AKHIR BLOK: PRINTER =====



// ===== BLOK: M5_DAPUR =====
const D = { stasiun: 'Semua', tiket: [], jumlahBaru: -1, suara: simpanLokal.ambil('gm_kds_suara', true) };
// Timer tiket: mm:ss, berjalan tiap detik tanpa memuat ulang data
function teksTimer(waktu) {
  const dtk = Math.max(0, Math.floor((kini() - keDate(waktu)) / 1000));
  const m = Math.floor(dtk / 60);
  return m >= 60 ? Math.floor(m / 60) + 'j ' + pad(m % 60) + 'm' : pad(m) + ':' + pad(dtk % 60);
}
function kelasTimer(waktu) { const m = menitSejak(waktu); return m > 10 ? 'timer-merah' : m >= 5 ? 'timer-kuning' : 'timer-hijau'; }
// Bunyi tiket baru: dering "kring-kring" ±6 detik (sentuh layar untuk mematikan lebih cepat).
// Diputar sebagai file audio (WAV) lewat elemen <audio> agar masuk jalur "media", bukan dering:
// di Android tetap berbunyi saat mode senyap/getar selama volume media tidak nol; di iPhone
// (Safari 16.4+) sesi audio diset "playback" sehingga tidak dibisukan oleh tombol senyap.
// Dering "kring-kring" ala telepon: 2 getaran pendek, jeda, diulang 3 kali (±6 detik)
const POLA_DERING = [0, 0.55, 2.0, 2.55, 4.0, 4.55];   // detik mulai tiap "kring"
const PANJANG_KRING = 0.42, DURASI_DERING = 5.4;
function wavLonceng() {
  if (D.wav) return D.wav;
  const rate = 22050, n = Math.floor(rate * DURASI_DERING);
  const data = new Float32Array(n);
  POLA_DERING.forEach(function (mulaiDtk) {
    const mulai = Math.floor(mulaiDtk * rate), panjang = Math.floor(PANJANG_KRING * rate);
    for (let i = 0; i < panjang && mulai + i < n; i++) {
      const t = i / rate;
      const env = Math.min(1, t / 0.01) * Math.min(1, (PANJANG_KRING - t) / 0.03);   // naik-turun halus
      const getar = 0.55 + 0.45 * Math.sin(2 * Math.PI * 22 * t);                       // getaran bel 22 Hz
      const nada = 0.45 * Math.sin(2 * Math.PI * 1046 * t) + 0.35 * Math.sin(2 * Math.PI * 1318 * t) + 0.12 * Math.sin(2 * Math.PI * 2092 * t);
      data[mulai + i] += env * getar * nada;
    }
  });
  const buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const tulisTeks = function (o, t) { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  tulisTeks(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); tulisTeks(8, 'WAVE'); tulisTeks(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); tulisTeks(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i] * 0.95)) * 32767, true);
  D.wav = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  return D.wav;
}
function siapkanAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* tidak didukung */ }
  if (!D.pemutar) {
    D.pemutar = new Audio(wavLonceng());
    D.pemutar.preload = 'auto';
    D.pemutar.setAttribute('playsinline', '');
  }
  return D.pemutar;
}
// Browser hanya mengizinkan suara setelah layar disentuh sekali: "buka kunci" audio pada sentuhan pertama
// Suara dering hanya untuk perangkat staf yang sudah masuk; halaman menu QR pelanggan tidak pernah berbunyi
function suaraBoleh() {
  return !(typeof PB !== 'undefined' && PB.kode) && !!S.pengguna;
}
function bukaKunciAudio() {
  if (D.audioTerbuka || !suaraBoleh()) return;
  const a = siapkanAudio();
  a.muted = true; a.volume = 0;
  const p = a.play();
  const selesai = function () { a.pause(); a.currentTime = 0; a.muted = false; a.volume = 1; D.audioTerbuka = true; };
  if (p && p.then) p.then(selesai).catch(function () { a.muted = false; }); else selesai();
}
['pointerdown', 'keydown', 'touchend'].forEach(function (ev) { document.addEventListener(ev, bukaKunciAudio, { passive: true }); });
function bunyiOscillator() {
  if (!suaraBoleh()) return;
  try {
    const A = window.AudioContext || window.webkitAudioContext;
    const ctx = D.audio || (D.audio = new A());
    if (ctx.state === 'suspended') ctx.resume();
    POLA_DERING.forEach(function (m) {
      const t = ctx.currentTime + m;
      [1046, 1318].forEach(function (f) {
        const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
        o.frequency.value = f;
        lfo.frequency.value = 22; lg.gain.value = 0.12; lfo.connect(lg); lg.connect(g.gain);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.01);
        g.gain.setValueAtTime(0.18, t + PANJANG_KRING - 0.03);
        g.gain.linearRampToValueAtTime(0.0001, t + PANJANG_KRING);
        o.connect(g); g.connect(ctx.destination);
        o.start(t); lfo.start(t); o.stop(t + PANJANG_KRING + 0.02); lfo.stop(t + PANJANG_KRING + 0.02);
      });
    });
  } catch (e) { /* perangkat tanpa audio */ }
}
function getarDering() {
  if (!suaraBoleh()) return;
  try { if (navigator.vibrate) navigator.vibrate([420, 130, 420, 1030, 420, 130, 420, 1030, 420, 130, 420]); } catch (e) { /* tidak didukung */ }
}
// ulang = true → dering diulang terus sampai tiket disentuh (maks. 3 menit); false → bunyi sekali (contoh suara)
function bunyiTiket(ulang) {
  if (!D.suara || !suaraBoleh()) return;
  hentikanDering();
  getarDering();
  try {
    const a = siapkanAudio();
    a.muted = false;
    a.volume = 1;
    a.loop = !!ulang;
    a.currentTime = 0;
    const p = a.play();
    if (p && p.catch) p.catch(function () { bunyiOscillator(); if (ulang) D.ulangOsc = setInterval(bunyiOscillator, DURASI_DERING * 1000); });
  } catch (e) { bunyiOscillator(); }
  if (!ulang) return;
  D.berdering = true;
  D.ulangGetar = setInterval(getarDering, DURASI_DERING * 1000);
  D.batasDering = setTimeout(hentikanDering, 180000);
  $('m5-dering').hidden = false;
}
function hentikanDering(tundaTampilan) {
  clearInterval(D.ulangGetar); clearInterval(D.ulangOsc); clearTimeout(D.batasDering);
  if (D.pemutar) { D.pemutar.loop = false; D.pemutar.pause(); D.pemutar.currentTime = 0; }
  try { if (D.berdering && navigator.vibrate) navigator.vibrate(0); } catch (e) { /* tidak didukung */ }
  D.berdering = false;
  D.belumDisentuh = {};
  // Pita disembunyikan sedikit tertunda bila dihentikan oleh sentuhan, agar tata letak tidak bergeser
  // di tengah ketukan (yang bisa membuat tombol yang disentuh gagal tertekan)
  const bar = $('m5-dering');
  if (bar) { if (tundaTampilan) setTimeout(function () { if (!D.berdering) bar.hidden = true; }, 450); else bar.hidden = true; }
  $$('#m5 .tiket-berdering').forEach(function (el) { el.classList.remove('tiket-berdering'); });
}
// Jaga layar tablet dapur tetap menyala selama Tiket Dapur dibuka (bila browser mengizinkan)
function jagaLayar(aktif) {
  try {
    if (aktif && 'wakeLock' in navigator && !D.kunciLayar && document.visibilityState === 'visible') {
      navigator.wakeLock.request('screen').then(function (k) { D.kunciLayar = k; k.addEventListener('release', function () { D.kunciLayar = null; }); }).catch(function () { /* tidak diizinkan */ });
    } else if (!aktif && D.kunciLayar) { D.kunciLayar.release(); D.kunciLayar = null; }
  } catch (e) { /* tidak didukung */ }
}
document.addEventListener('visibilitychange', function () { if (S.menu === 'm5') jagaLayar(true); });
setInterval(function () {
  if (S.menu !== 'm5' || document.hidden) return;
  $$('#m5 [data-timer]').forEach(function (el) {
    const w = el.getAttribute('data-timer');
    el.textContent = teksTimer(w);
    el.className = 'timer ' + kelasTimer(w);
  });
}, 1000);
HALAMAN.m5 = {
  tampil: function () {
    jagaLayar(true);
    $('btn-m5-suara').setAttribute('aria-pressed', D.suara ? 'true' : 'false');
    $('btn-m5-suara').querySelector('span').textContent = D.suara ? 'Suara aktif' : 'Suara mati';
    this.muat(false);
  },
  segarkan: function () { this.muat(true); },
  muat: function (diam) {
    const self = this;
    if (!diam && !D.tiket.length) ['m5-baru', 'm5-siap'].forEach(function (id) { $(id).innerHTML = kerangka('tiket', 2); });
    return (diam ? panggilLatar : panggil)('tiketDapur', D.stasiun).then(function (d) {
      if (d.waktuServer) S.selisih = keDate(d.waktuServer) - Date.now();
      D.tiket = d.tiket;
      if (d.ringkas) perbaruiBadgeTiket(d.ringkas);
      // Bunyi bila ada tiket yang belum pernah terlihat (dari QR maupun kasir)
      const kunciBaru = d.tiket.filter(function (t) { return t.status === 'Baru' && !(D.dikenal || {})[t.kunci]; });
      if (D.dikenal && kunciBaru.length) {
        toast(kunciBaru.length + ' tiket baru masuk ke dapur.', 'info');
        if (!D.berdering) bunyiTiket(true); else $('m5-dering').hidden = false;
        D.belumDisentuh = D.belumDisentuh || {};
        kunciBaru.forEach(function (t) { D.belumDisentuh[t.kunci] = true; });
      }
      D.dikenal = D.dikenal || {};
      d.tiket.forEach(function (t) { D.dikenal[t.kunci] = true; });
      $('m5-update').textContent = 'Diperbarui ' + fmtJam(waktuStr(kini()));
      self.render();
    }).catch(function (e) { if (!diam) gagal(e); });
  },
  render: function () {
    // Alur ringkas: pesanan dari QR meja → "Pesanan Masuk" → 1 ketuk "Tandai Siap" → "Siap Disajikan".
    // Pesanan dari Kasir melewati alur itu dan langsung tampil di "Siap Disajikan". Status tetap tersimpan di database.
    // Pembagian kolom mengikuti status di database: Baru/Dibuat → Pesanan Masuk, Siap → Siap Disajikan.
    // (Kiriman kasir: item Bar otomatis berstatus Siap; item Dapur Baru. Pesanan QR: semua item Baru.)
    // Alur: Pesanan Masuk (Baru) → "Proses" → Siap Disajikan (Dibuat, sedang dimasak) → "Disajikan" → status Siap:
    // tiket hilang dari layar dapur dan perangkat Kasir berdering agar pelayan mengambil ke dapur.
    const dariQR = function (t) { return t.sumber === 'QR'; };
    const urut = function (a, b) { return String(a.waktu).localeCompare(String(b.waktu)); };
    const masuk = D.tiket.filter(function (t) { return t.status === 'Baru'; }).sort(urut);
    const siap = D.tiket.filter(function (t) { return t.status === 'Dibuat'; }).sort(urut);
    const isi = function (t) {
      const tempat = t.meja ? 'Meja ' + t.meja : LABEL_TIPE[t.tipe] || t.tipe;
      const sub = [t.meja ? t.area : t.namaTamu, t.noPesanan].filter(Boolean).join(' · ');
      const ke = t.status === 'Baru' ? ['Dibuat', 'Proses', 'tombol-aksen', 'i-dapur'] : ['Siap', 'Disajikan', 'tombol-siap', 'i-cek'];
      const timer = '<span class="timer ' + kelasTimer(t.waktu) + '" data-timer="' + esc(t.waktu) + '">' + teksTimer(t.waktu) + '</span>';
      const sumber = dariQR(t) ? '<span class="tiket-sumber sumber-qr">Pesanan meja (QR)</span>' : '<span class="tiket-sumber sumber-kasir">Kasir' + (t.kasir ? ' · ' + esc(t.kasir) : '') + '</span>';
      return '<article class="tiket tiket-st-' + t.status.toLowerCase() + (dariQR(t) ? ' tiket-qr' : ' tiket-kasir') + ((D.belumDisentuh || {})[t.kunci] ? ' tiket-berdering' : '') + '"><div class="tiket-kepala"><span class="tiket-tempat"><strong>' + esc(tempat) + '</strong><small>' + esc(sub) + '</small></span>' + timer + '</div>' +
        (t.pindahDari ? '<p class="tiket-pindah"><svg class="ikon"><use href="#i-pindah"/></svg>Pindah dari Meja ' + esc(t.pindahDari) + '</p>' : '') +
        sumber + (t.status === 'Dibuat' ? '<p class="tiket-proses"><i></i>Sedang diproses</p>' : '') +
        '<ul class="tiket-daftar">' + t.item.map(function (i) {
          return '<li><b>' + esc(i.Qty) + '×</b><span class="item-teks"><span class="item-nama">' + esc(i.NamaMenu) + '</span>' +
            (i.Varian ? '<span class="item-sub">' + esc(i.Varian) + '</span>' : '') + (i.Catatan ? '<span class="tiket-catatan">' + esc(i.Catatan) + '</span>' : '') + '</span>' +
            '<span class="tag ' + (i.Stasiun === 'Bar' ? 'tag-bar' : 'tag-dapur') + '">' + esc(i.Stasiun) + '</span></li>';
        }).join('') + '</ul>' +
        '<div class="tiket-aksi"><button type="button" class="tombol tombol-garis tiket-cetak" data-cetak="' + esc(t.kunci) + '" aria-label="Cetak tiket"><svg class="ikon"><use href="#i-cetak"/></svg></button>' +
        '<button type="button" class="tombol tombol-besar ' + ke[2] + '" data-kunci="' + esc(t.kunci) + '" data-ke="' + ke[0] + '"><svg class="ikon"><use href="#' + ke[3] + '"/></svg>' + ke[1] + '</button></div></article>';
    };
    $('m5-jml-baru').textContent = masuk.length;
    $('m5-jml-dibuat').textContent = '';
    $('m5-jml-siap').textContent = siap.length;
    $('m5-baru').innerHTML = masuk.length ? masuk.map(isi).join('') : '<p class="kosong dapur-kosong">Belum ada pesanan masuk.</p>';
    $('m5-siap').innerHTML = siap.length ? siap.map(isi).join('') : '<p class="kosong dapur-kosong">Belum ada pesanan yang diproses.</p>';
  },
  ubah: function (kunci, ke, btn) {
    const t = D.tiket.filter(function (x) { return x.kunci === kunci; })[0];
    if (!t) return;
    const ids = t.item.map(function (i) { return i.ID; });
    const lama = t.status;
    // Langsung pindahkan di layar (cepat, tanpa menunggu server); kembalikan bila gagal
    if (ke === 'Diantar') D.tiket = D.tiket.filter(function (x) { return x !== t; }); else t.status = ke;
    if (ke === 'Dibuat' || ke === 'Siap') hentikanDering(true);
    HALAMAN.m5.render();
    // "Disajikan": item stasiun Bar langsung selesai (diantar barista, kasir tidak perlu diberi tahu);
    // item stasiun Dapur berstatus Siap → kasir berdering untuk mengambil.
    let kirim;
    if (ke === 'Siap') {
      const idBar = t.item.filter(function (i) { return i.Stasiun === 'Bar'; }).map(function (i) { return i.ID; });
      const idDapur = t.item.filter(function (i) { return i.Stasiun !== 'Bar'; }).map(function (i) { return i.ID; });
      toast((t.meja ? 'Meja ' + t.meja : t.noPesanan) + (idDapur.length ? ' disajikan — kasir diberi tahu untuk mengambil.' : ' disajikan.'), 'sukses');
      kirim = Promise.all([
        idBar.length ? panggil('ubahStatusDapur', idBar, 'Diantar') : null,
        idDapur.length ? panggil('ubahStatusDapur', idDapur, 'Siap') : null
      ]);
    } else kirim = panggil('ubahStatusDapur', ids, ke);
    kirim.catch(function (e) {
      if (ke === 'Diantar') D.tiket.push(t);
      t.status = lama;
      HALAMAN.m5.render();
      gagal(e);
      HALAMAN.m5.muat(true);
    });
  }
};
// Sentuh tiket mana pun (atau tombol Matikan) = dering berhenti
$('m5').addEventListener('pointerdown', function (e) { if (D.berdering && e.target.closest('.tiket, #btn-m5-diam')) hentikanDering(true); });
$('btn-m5-diam').addEventListener('click', hentikanDering);
$('btn-m5-suara').addEventListener('click', function () {
  D.suara = !D.suara;
  simpanLokal.taruh('gm_kds_suara', D.suara);
  this.setAttribute('aria-pressed', D.suara ? 'true' : 'false');
  this.querySelector('span').textContent = D.suara ? 'Suara aktif' : 'Suara mati';
  if (D.suara) bunyiTiket(false); else hentikanDering();
});
$('btn-m5-penuh').addEventListener('click', function () {
  const el = $('m5');
  if (document.fullscreenElement) { document.exitFullscreen(); return; }
  if (el.requestFullscreen) el.requestFullscreen().catch(function () { toast('Layar penuh tidak didukung di perangkat ini.', 'info'); });
  else toast('Layar penuh tidak didukung di perangkat ini.', 'info');
});
document.addEventListener('fullscreenchange', function () { $('btn-m5-penuh').querySelector('span').textContent = document.fullscreenElement ? 'Keluar layar penuh' : 'Layar penuh'; });
$('m5-stasiun').addEventListener('click', function (e) {
  const b = e.target.closest('[data-stasiun]');
  if (!b) return;
  D.stasiun = b.getAttribute('data-stasiun');
  $$('#m5-stasiun button').forEach(function (x) { x.classList.toggle('aktif', x === b); });
  D.dikenal = null;
  HALAMAN.m5.muat(false);
});
$('m5').addEventListener('click', function (e) {
  const b = e.target.closest('[data-ke]');
  if (b) { HALAMAN.m5.ubah(b.getAttribute('data-kunci'), b.getAttribute('data-ke'), b); return; }
  const c = e.target.closest('[data-cetak]');
  if (!c) return;
  const t = D.tiket.filter(function (x) { return x.kunci === c.getAttribute('data-cetak'); })[0];
  if (!t) return;
  const teks = ['TIKET ' + (t.meja ? 'MEJA ' + t.meja : String(LABEL_TIPE[t.tipe]).toUpperCase()), t.noPesanan + ' · ' + fmtJam(t.waktu), '--------------------------------']
    .concat(t.item.map(function (i) { return i.Qty + ' x ' + i.NamaMenu + (i.Varian ? '\n    ' + i.Varian : '') + (i.Catatan ? '\n    ! ' + i.Catatan : ''); })).join('\n');
  cetak('<div>' + esc(teks) + '</div>', 'cetak-struk');
});
// ===== AKHIR BLOK: M5_DAPUR =====


// ===== BLOK: NOTIF_SIAP =====
// Perangkat kasir/pelayan berdering saat dapur menekan "Tandai Siap", sampai pelayan menekan "Sudah diambil".
const DS = { dikenal: null, daftar: {}, berdering: false, alasan: { siap: false, qr: false } };
// Satu dering untuk dua alasan: pesanan siap diambil & pesanan QR baru. Berhenti bila tak ada alasan tersisa.
function deringKasir(alasan, nyala) {
  DS.alasan[alasan] = !!nyala;
  const perlu = DS.alasan.siap || DS.alasan.qr;
  if (perlu && (!DS.berdering || nyala === 'baru')) deringSiapMulai();
  else if (!perlu && DS.berdering) deringSiapStop();
}
function notifQR(n, adaBaru) {
  if (adaBaru) DS.qrDitutup = false;
  $('notif-qr').hidden = !n || !!DS.qrDitutup;
  $('notif-qr-isi').textContent = n ? n + ' pesanan menunggu dikonfirmasi kasir.' : '';
  if (!n) { deringKasir('qr', false); return; }
  if (adaBaru && S.pengguna && S.pengguna.role !== 'Dapur' && S.menu !== 'm5') deringKasir('qr', 'baru');
}
function cekPesananSiap(pesananAktif) {
  const siapSekarang = {};
  (pesananAktif || []).forEach(function (L) {
    // Hanya item stasiun Dapur yang perlu diambil pelayan; item Bar tidak memicu dering kasir
    (L.detail || []).forEach(function (d) { if (d.StatusDapur === 'Siap' && d.Stasiun !== 'Bar') siapSekarang[d.ID] = { L: L, d: d }; });
  });
  if (DS.dikenal === null) { DS.dikenal = siapSekarang; return; }   // muat pertama: jangan berdering untuk yang lama
  const baru = Object.keys(siapSekarang).filter(function (id) { return !DS.dikenal[id]; });
  DS.dikenal = siapSekarang;
  // Item yang sudah disajikan dari layar dapur dihapus dari daftar notifikasi
  Object.keys(DS.daftar).forEach(function (pid) {
    DS.daftar[pid].item = DS.daftar[pid].item.filter(function (it) { return siapSekarang[it.ID]; });
    if (!DS.daftar[pid].item.length) delete DS.daftar[pid];
  });
  baru.forEach(function (id) {
    const x = siapSekarang[id], p = x.L.pesanan;
    const grup = DS.daftar[p.ID] = DS.daftar[p.ID] || { judul: p.MejaID ? namaMeja(p.MejaID) : (LABEL_TIPE[p.TipePesanan] || '') + (p.NamaTamu ? ' · ' + p.NamaTamu : ''), no: p.NoPesanan, item: [] };
    grup.item.push({ ID: x.d.ID, nama: x.d.NamaMenu, qty: x.d.Qty });
  });
  renderNotifSiap();
  if (baru.length && S.pengguna && S.pengguna.role !== 'Dapur' && S.menu !== 'm5') deringKasir('siap', 'baru');
  if (!Object.keys(DS.daftar).length) deringKasir('siap', false);
}
function renderNotifSiap() {
  const pid = Object.keys(DS.daftar);
  $('notif-siap').hidden = !pid.length || (S.pengguna && S.pengguna.role === 'Dapur') || S.menu === 'm5';
  $('notif-siap-isi').innerHTML = pid.map(function (k) {
    const g = DS.daftar[k];
    return '<span class="ns-baris"><b>' + esc(g.judul) + '</b> <small>' + esc(g.no) + '</small> — ' + esc(g.item.map(function (i) { return i.qty + '× ' + i.nama; }).join(', ')) + '</span>';
  }).join('');
}
function deringSiapMulai() {
  if (!D.suara || !suaraBoleh()) return;
  if (DS.berdering) { getarDering(); return; }   // sudah berdering: cukup getar lagi
  deringSiapStop(true);
  DS.berdering = true;
  getarDering();
  try {
    const a = siapkanAudio();
    a.muted = false; a.volume = 1; a.loop = true; a.currentTime = 0;
    const p = a.play();
    if (p && p.catch) p.catch(function () { bunyiOscillator(); DS.osc = setInterval(bunyiOscillator, DURASI_DERING * 1000); });
  } catch (e) { bunyiOscillator(); }
  DS.getar = setInterval(getarDering, DURASI_DERING * 1000);
  DS.batas = setTimeout(function () { DS.alasan.siap = DS.alasan.qr = false; deringSiapStop(); }, 180000);
}
function deringSiapStop(diam) {
  clearInterval(DS.getar); clearInterval(DS.osc); clearTimeout(DS.batas);
  if (DS.berdering && D.pemutar) { D.pemutar.loop = false; D.pemutar.pause(); D.pemutar.currentTime = 0; }
  try { if (DS.berdering && navigator.vibrate) navigator.vibrate(0); } catch (e) { /* tidak didukung */ }
  DS.berdering = false;
}
$('btn-siap-ambil').addEventListener('click', function () {
  const ids = [];
  Object.keys(DS.daftar).forEach(function (k) { DS.daftar[k].item.forEach(function (i) { ids.push(i.ID); }); });
  deringKasir('siap', false);
  DS.daftar = {};
  renderNotifSiap();
  // Tandai sudah diantar agar tiket di layar dapur ikut hilang (bila pengguna punya akses Tiket Dapur)
  if (ids.length && boleh('m5') && navigator.onLine) {
    panggil('ubahStatusDapur', ids, 'Diantar').then(function () { toast('Pesanan ditandai sudah diantar.', 'sukses'); return panggil('pantau').then(terapkanPantau); }).catch(function () { /* mungkin sudah disajikan dari dapur */ });
  }
});
$('btn-siap-diam').addEventListener('click', function () { deringKasir('siap', false); });
$('btn-qr-diam').addEventListener('click', function () { deringKasir('qr', false); });
$('btn-qr-lihat').addEventListener('click', function () { deringKasir('qr', false); DS.qrDitutup = true; $('notif-qr').hidden = true; buka('m12'); });
// ===== AKHIR BLOK: NOTIF_SIAP =====


// ===== BLOK: M6_PREORDER =====
const PO = { rentang: 'minggu', data: null, dipilih: '', item: [] };
HALAMAN.m6 = {
  tampil: function () { if (!PO.data) this.muat(); else this.render(); },
  segarkan: function () { this.muat(); },
  rentang: function () {
    const h = hariIni();
    if (PO.rentang === 'hari') return [h, h];
    if (PO.rentang === 'besok') return [geserHari(h, 1), geserHari(h, 1)];
    return [h, geserHari(h, 7)];
  },
  muat: function () {
    const self = this, r = this.rentang();
    $('m6-daftar').innerHTML = '<div class="skeleton"></div><div class="skeleton"></div>';
    panggil('daftarPreOrder', r[0], r[1]).then(function (d) { PO.data = d; self.render(); }).catch(function (e) { gagal(e); $('m6-daftar').innerHTML = '<p class="kosong">Gagal memuat. Coba muat ulang.</p>'; });
  },
  badge: function (x) {
    const st = x.preOrder.Status;
    if (st === 'Selesai') return ['Selesai', 'badge-hijau'];
    if (st === 'Batal') return ['Batal', 'badge-abu'];
    if (st === 'Disiapkan') return ['Disiapkan', 'badge-biru'];
    if (st === 'DPDiterima') return ['DP ' + rp(x.dibayar), 'badge-kuning'];
    return ['Belum DP', 'badge-merah'];
  },
  render: function () {
    const self = this;
    $('m6-daftar').innerHTML = PO.data && PO.data.length ? PO.data.map(function (x) {
      const b = self.badge(x);
      return '<button type="button" class="kartu-pilih' + (PO.dipilih === x.preOrder.ID ? ' aktif' : '') + '" data-po="' + esc(x.preOrder.ID) + '"><span class="jam-kotak">' + esc(fmtJam(x.preOrder.JadwalAmbil)) + '<span>' +
        esc(x.preOrder.CaraAmbil) + '</span></span><span class="baris-teks"><strong>' + esc(x.pelanggan + (x.preOrder.Acara ? ' · ' + x.preOrder.Acara : '')) + '</strong><span class="baris-sub">' +
        esc(fmtTanggal(x.preOrder.JadwalAmbil) + ' · ' + x.preOrder.NoPO + ' · ' + jumlah(x.detail, function (d) { return d.Qty; }) + ' item · ' + rp(x.pesanan.Total)) +
        '</span></span><span class="badge ' + b[1] + '">' + esc(b[0]) + '</span></button>';
    }).join('') : '<p class="kosong">Belum ada pre-order pada rentang ini.</p>';
    this.renderDetail();
  },
  renderDetail: function () {
    const x = (PO.data || []).filter(function (y) { return y.preOrder.ID === PO.dipilih; })[0];
    $('m6-detail-kosong').hidden = !!x;
    $('m6-detail-isi').hidden = !x;
    if (!x) return;
    const po = x.preOrder, b = this.badge(x);
    $('m6-no').textContent = po.NoPO + ' · ' + x.pesanan.NoPesanan + ' · dipesan ' + fmtTanggal(po.Dibuat);
    $('m6-judul').textContent = x.pelanggan + (po.Acara ? ' · ' + po.Acara : '');
    $('m6-jadwal').textContent = (po.CaraAmbil === 'Antar' ? 'Diantar ke ' + po.AlamatAntar : 'Ambil di Cafe') + ' · ' + fmtTanggal(po.JadwalAmbil, true) + ' pukul ' + fmtJam(po.JadwalAmbil) + (x.noHP ? ' · ' + x.noHP : '');
    $('m6-status').className = 'badge ' + b[1];
    $('m6-status').textContent = b[0];
    const urut = ['Dipesan', 'DPDiterima', 'Disiapkan', 'Selesai'];
    const pos = urut.indexOf(po.Status);
    $('m6-langkah').innerHTML = ['Dipesan', 'DP diterima', 'Disiapkan', 'Diambil & lunas'].map(function (l, i) {
      return '<span class="langkah-item' + (po.Status === 'Batal' ? '' : i < pos || (i === pos && po.Status === 'Selesai') ? ' selesai' : i === pos ? ' kini' : '') + '">' + esc(l) + '</span>';
    }).join('');
    $('m6-item').innerHTML = x.detail.map(function (d) { return barisDaftar(d.Qty + '× ' + d.NamaMenu, [d.Varian, d.Catatan].filter(Boolean).join(' · '), ribu(d.Subtotal)); }).join('');
    $('m6-total').textContent = ribu(x.pesanan.Total);
    $('m6-dibayar').textContent = ribu(x.dibayar);
    $('m6-sisa').textContent = rp(x.sisa);
    const aktif = ['Dipesan', 'DPDiterima', 'Disiapkan'].indexOf(po.Status) > -1;
    $('btn-m6-batal').hidden = !aktif;
    $('btn-m6-ubah').hidden = ['Dipesan', 'DPDiterima'].indexOf(po.Status) < 0;
    $('btn-m6-siapkan').hidden = ['Dipesan', 'DPDiterima'].indexOf(po.Status) < 0;
    $('btn-m6-lunasi').hidden = !aktif;
    this.renderWA(x);
  },
  // Pesan WhatsApp siap kirim (membuka WhatsApp dengan teks terisi; kasir tinggal tekan Kirim)
  renderWA: function (x) {
    const po = x.preOrder, toko = S.pengaturan.NamaToko || 'Garasi Morasa', nama = x.pelanggan && x.pelanggan !== '-' ? x.pelanggan : 'Kak';
    const antar = po.CaraAmbil === 'Antar';
    const hari = tglDari(po.JadwalAmbil) === hariIni() ? 'hari ini' : tglDari(po.JadwalAmbil) === geserHari(hariIni(), 1) ? 'besok' : '';
    const jadwal = (hari ? hari + ', ' : '') + fmtTanggal(po.JadwalAmbil, true) + ' pukul ' + fmtJam(po.JadwalAmbil).replace(':', '.');
    const daftar = x.detail.map(function (d) { return '• ' + d.Qty + '× ' + d.NamaMenu + (d.Varian ? ' (' + d.Varian + ')' : ''); }).join('\n');
    const bayar = 'Total: ' + rp(x.pesanan.Total) + '\n' + (x.dibayar ? 'DP diterima: ' + rp(x.dibayar) + '\n' : '') + 'Sisa pembayaran: ' + rp(x.sisa);
    const caraTeks = antar ? 'diantar ke ' + (po.AlamatAntar || 'alamat Anda') : 'diambil di ' + toko + (S.pengaturan.Alamat ? ' (' + S.pengaturan.Alamat + ')' : '');
    const pesan = {
      konfirmasi: 'Halo ' + nama + ', terima kasih sudah memesan di ' + toko + '.\n\nPre-order ' + po.NoPO + (po.Acara ? ' untuk ' + po.Acara : '') + ' sudah kami catat:\n' + daftar +
        '\n\n' + bayar + (x.dibayar ? '' : '\n(Mohon kirim DP agar pesanan kami proses.)') + '\n\nJadwal: ' + caraTeks + ', ' + jadwal + '.\n\nBila ada perubahan, silakan balas pesan ini. Terima kasih!',
      ingat: 'Halo ' + nama + ', kami mengingatkan pre-order ' + po.NoPO + ' di ' + toko + ' dijadwalkan ' + (antar ? 'diantar' : 'diambil') + ' ' + jadwal + '.\n\n' + daftar +
        '\n\nSisa pembayaran: ' + rp(x.sisa) + '.\nSampai jumpa!',
      siap: antar
        ? 'Halo ' + nama + ', pesanan pre-order ' + po.NoPO + ' dari ' + toko + ' sudah siap dan sedang diantar ke ' + (po.AlamatAntar || 'alamat Anda') + '.\n\nSisa pembayaran: ' + rp(x.sisa) + '. Terima kasih!'
        : 'Halo ' + nama + ', pesanan pre-order ' + po.NoPO + ' sudah siap diambil di ' + toko + (S.pengaturan.Alamat ? ' (' + S.pengaturan.Alamat + ')' : '') + '.\n\nSisa pembayaran: ' + rp(x.sisa) + '. Terima kasih!'
    };
    const nomor = x.noHP ? nomorWA(x.noHP) : '';
    const tautan = function (teks) { return 'https://wa.me/' + nomor + '?text=' + encodeURIComponent(teks); };
    $('po-wa-konfirmasi').href = tautan(pesan.konfirmasi);
    $('po-wa-ingat').href = tautan(pesan.ingat);
    $('po-wa-siap').href = tautan(pesan.siap);
    $('po-wa-siap').querySelector('span').textContent = antar ? 'Pesanan sedang diantar' : 'Pesanan siap diambil';
    // Sorot pesan yang paling sesuai dengan tahap pre-order saat ini
    const saran = po.Status === 'Disiapkan' ? 'siap' : hari ? 'ingat' : 'konfirmasi';
    ['konfirmasi', 'ingat', 'siap'].forEach(function (k) { $(k === 'ingat' ? 'po-wa-ingat' : 'po-wa-' + k).classList.toggle('wa-utama', k === saran); });
    const selesai = ['Selesai', 'Batal'].indexOf(po.Status) > -1;
    $('m6-detail-isi').querySelector('.wa-po').hidden = selesai;
    $('po-wa-info').textContent = nomor ? 'Dikirim ke ' + x.noHP + '. WhatsApp akan terbuka dengan pesan terisi — tinggal tekan Kirim.' :
      'Pelanggan ini belum punya nomor HP. WhatsApp akan meminta Anda memilih kontak. Isi nomor di Pelanggan & Piutang agar langsung terisi.';
  },
  bukaForm: function (x) {
    $('form-po').reset();
    $('po-id').value = x ? x.preOrder.ID : '';
    $('po-judul').textContent = x ? 'Ubah ' + x.preOrder.NoPO : 'Pre-order baru';
    isiSelect($('po-pelanggan'), opsiPelanggan(), '— Pilih pelanggan —', x ? x.preOrder.PelangganID : '');
    isiSelect($('po-menu'), (S.master.menu || []).filter(function (m) { return m.Status === 'Aktif'; }).map(function (m) { return { v: m.ID, t: m.NamaMenu + ' · ' + rp(m.Harga) }; }), '— Pilih menu —', '');
    isiSelect($('po-diskon'), opsiDiskon(x ? x.pesanan.DiskonID : ''), '— Tanpa diskon —', x ? x.pesanan.DiskonID : '');
    isiSelect($('po-metode-dp'), (S.pilihan.MetodeNonKasbon || []).map(function (m) { return { v: m, t: LABEL_METODE[m] || m }; }), null, 'Transfer');
    $('po-acara').value = x ? x.preOrder.Acara : '';
    $('po-jadwal').value = x ? String(x.preOrder.JadwalAmbil).replace(' ', 'T').slice(0, 16) : geserHari(hariIni(), 1) + 'T10:00';
    $('po-cara').value = x ? x.preOrder.CaraAmbil : 'Ambil';
    $('po-alamat').value = x ? x.preOrder.AlamatAntar : '';
    $('po-catatan').value = x ? x.pesanan.Catatan : '';
    $('po-dp-wrap').hidden = !!x;
    PO.item = x ? x.detail.filter(function (d) { return d.StatusDapur === 'BelumDikirim'; }).map(function (d) {
      return { menuId: d.MenuID, nama: d.NamaMenu, opsiIds: opsiDariVarian(d.MenuID, d.Varian), varian: d.Varian, harga: num(d.HargaSatuan), qty: num(d.Qty), catatan: d.Catatan };
    }) : [];
    this.renderForm();
    bukaModal('modal-po');
  },
  renderForm: function () {
    $('po-alamat-wrap').hidden = $('po-cara').value !== 'Antar';
    $('po-item').innerHTML = PO.item.length ? PO.item.map(function (d, i) {
      return '<div class="item"><span class="item-teks"><span class="item-nama">' + esc(d.nama) + '</span>' + (d.varian ? '<span class="item-sub">' + esc(d.varian) + '</span>' : '') +
        '</span><span class="stepper stepper-kecil"><button type="button" data-aksi="kurang" data-i="' + i + '" aria-label="Kurangi"><svg class="ikon"><use href="#i-kurang"/></svg></button><span>' + d.qty +
        '</span><button type="button" data-aksi="tambah" data-i="' + i + '" aria-label="Tambah"><svg class="ikon"><use href="#i-tambah"/></svg></button></span><span class="item-harga">' + esc(ribu(d.harga * d.qty)) + '</span></div>';
    }).join('') : '<p class="kosong-kecil">Belum ada item.</p>';
    const t = hitungTotal(PO.item.map(function (d) { return { MenuID: d.menuId, Subtotal: d.harga * d.qty }; }), $('po-diskon').value);
    $('po-ringkas').innerHTML = '<div><span>Subtotal</span><span class="angka">' + ribu(t.Subtotal) + '</span></div><div><span>Diskon</span><span class="angka">' + (t.NilaiDiskon ? '-' + ribu(t.NilaiDiskon) : '0') +
      '</span></div><div><span>' + esc(labelPajak()) + '</span><span class="angka">' + ribu(t.Pajak) + '</span></div><div class="total-besar"><span>Total</span><span class="angka">' + rp(t.Total) + '</span></div>';
    PO.total = t.Total;
  },
  tambahItem: function (menu, qty, opsi, catatan) {
    const h = hitungHargaItem(menu, opsi);
    PO.item.push({ menuId: menu.ID, nama: menu.NamaMenu, opsiIds: opsi, varian: h.varian, harga: h.harga, qty: qty, catatan: catatan });
    this.renderForm();
  }
};
$('m6-filter').addEventListener('click', function (e) {
  const b = e.target.closest('[data-rentang]');
  if (!b) return;
  PO.rentang = b.getAttribute('data-rentang');
  $$('#m6-filter button').forEach(function (x) { x.classList.toggle('aktif', x === b); });
  HALAMAN.m6.muat();
});
$('m6-daftar').addEventListener('click', function (e) { const b = e.target.closest('[data-po]'); if (b) { PO.dipilih = b.getAttribute('data-po'); HALAMAN.m6.render(); } });
$('btn-m6-baru').addEventListener('click', function () { HALAMAN.m6.bukaForm(null); });
$('btn-m6-ubah').addEventListener('click', function () { HALAMAN.m6.bukaForm(PO.data.filter(function (x) { return x.preOrder.ID === PO.dipilih; })[0]); });
$('po-cara').addEventListener('change', function () { HALAMAN.m6.renderForm(); });
$('po-diskon').addEventListener('change', function () { HALAMAN.m6.renderForm(); });
$('btn-po-tambah-item').addEventListener('click', function () {
  const menu = S.peta.menu[$('po-menu').value];
  if (!menu) { tandaiSalah($('po-menu'), 'Pilih menu terlebih dahulu.'); return; }
  if ((S.peta.grup[menu.ID] || []).length) {
    bukaVarian(menu, { mode: 'po', label: 'Tambah', selesai: function (r) { HALAMAN.m6.tambahItem(r.menu, r.qty, r.opsi, r.catatan); } });
  } else HALAMAN.m6.tambahItem(menu, 1, [], '');
});
$('po-item').addEventListener('click', function (e) {
  const b = e.target.closest('[data-aksi]');
  if (!b) return;
  const i = num(b.getAttribute('data-i')), d = PO.item[i];
  if (b.getAttribute('data-aksi') === 'tambah') d.qty++; else { d.qty--; if (d.qty < 1) PO.item.splice(i, 1); }
  HALAMAN.m6.renderForm();
});
$('form-po').addEventListener('submit', function (e) {
  e.preventDefault();
  if (!$('po-pelanggan').value) return tandaiSalah($('po-pelanggan'), 'Pilih pelanggan.');
  if (!$('po-jadwal').value) return tandaiSalah($('po-jadwal'), 'Isi jadwal ambil.');
  if ($('po-cara').value === 'Antar' && !$('po-alamat').value.trim()) return tandaiSalah($('po-alamat'), 'Isi alamat antar.');
  if (!PO.item.length) { toast('Tambahkan minimal satu menu.', 'error'); return; }
  const dp = bacaRupiah($('po-dp').value);
  if (!$('po-id').value && !cafeSiapTransaksi()) return;
  if (!$('po-id').value && dp > PO.total) return tandaiSalah($('po-dp'), 'DP tidak boleh melebihi total ' + rp(PO.total) + '.');
  const data = {
    kodeOp: uuid(), kodeUnik: uuid(), preOrderId: $('po-id').value, pelangganId: $('po-pelanggan').value, acara: $('po-acara').value.trim(), jadwalAmbil: $('po-jadwal').value,
    caraAmbil: $('po-cara').value, alamatAntar: $('po-alamat').value.trim(), diskonId: $('po-diskon').value, catatan: $('po-catatan').value.trim(), dp: dp, metodeDP: $('po-metode-dp').value,
    items: PO.item.map(function (d) { return { menuId: d.menuId, qty: d.qty, opsiIds: d.opsiIds, catatan: d.catatan }; })
  };
  tombolMuat($('btn-po-simpan'), true);
  panggil('simpanPreOrder', data).then(function (h) {
    tutupModal('modal-po');
    PO.dipilih = h.preOrder.ID;
    toast('Pre-order ' + h.preOrder.NoPO + ' disimpan.', 'sukses');
    HALAMAN.m6.muat();
  }).catch(gagal).finally(function () { tombolMuat($('btn-po-simpan'), false); });
});
$('btn-m6-siapkan').addEventListener('click', function () {
  konfirmasi({ judul: 'Siapkan pre-order?', pesan: 'Semua item akan dikirim ke dapur sekarang.', ya: 'Kirim ke dapur', bahaya: false }).then(function (ya) {
    if (ya) panggil('ubahStatusPreOrder', PO.dipilih, 'Disiapkan').then(function () { toast('Pre-order dikirim ke dapur.', 'sukses'); HALAMAN.m6.muat(); }).catch(gagal);
  });
});
$('btn-m6-batal').addEventListener('click', function () {
  konfirmasi({ judul: 'Batalkan pre-order?', pesan: 'Pengembalian DP (jika ada) dilakukan di luar aplikasi.', ya: 'Batalkan pre-order' }).then(function (ya) {
    if (ya) panggil('ubahStatusPreOrder', PO.dipilih, 'Batal').then(function () { toast('Pre-order dibatalkan.', 'sukses'); HALAMAN.m6.muat(); }).catch(gagal);
  });
});
$('btn-m6-lunasi').addEventListener('click', function () {
  const x = PO.data.filter(function (y) { return y.preOrder.ID === PO.dipilih; })[0];
  if (!x) return;
  gantiBaris2(S.pesananAktif, { pesanan: x.pesanan, detail: x.detail, pembayaran: x.pembayaran, dibayar: x.dibayar, sisa: x.sisa });
  PO.data = null;
  buka('m4', { pesananId: x.pesanan.ID });
});
// ===== AKHIR BLOK: M6_PREORDER =====


// ===== BLOK: M7_PELANGGAN =====
const PL = { data: null, dipilih: '', detail: null };
HALAMAN.m7 = {
  tampil: function () { if (!PL.data) this.muat(); else this.render(); },
  segarkan: function () { this.muat(); },
  muat: function () {
    const self = this;
    $('m7-daftar').innerHTML = '<div class="skeleton"></div><div class="skeleton"></div>';
    panggil('daftarPelanggan').then(function (d) { PL.data = d; self.render(); if (PL.dipilih) self.muatDetail(PL.dipilih); }).catch(gagal);
  },
  render: function () {
    const d = PL.data;
    $('m7-total').textContent = rp(d.totalPiutang);
    $('m7-total-sub').textContent = d.daftar.filter(function (x) { return x.sisaPiutang > 0; }).length + ' pelanggan';
    $('m7-lewat').textContent = rp(d.piutangLewat);
    $('m7-lewat').closest('.stat').classList.toggle('stat-merah', num(d.piutangLewat) > 0);   // merah hanya bila memang ada yang lewat tempo
    $('m7-jumlah').textContent = d.daftar.length;
    $('btn-m7-hapus').hidden = !adminKah();
    const cari = $('cari-pelanggan').value.trim().toLowerCase();
    const daftar = d.daftar.filter(function (x) { return !cari || x.pelanggan.NamaPelanggan.toLowerCase().indexOf(cari) > -1 || String(x.pelanggan.NoHP).indexOf(cari) > -1; })
      .sort(function (a, b) { return (b.sisaPiutang - a.sisaPiutang) || a.pelanggan.NamaPelanggan.localeCompare(b.pelanggan.NamaPelanggan); });
    $('m7-daftar').innerHTML = daftar.length ? daftar.map(function (x) {
      const c = x.pelanggan;
      return '<button type="button" class="kartu-pilih' + (PL.dipilih === c.ID ? ' aktif' : '') + '" data-plg="' + esc(c.ID) + '"><span class="avatar">' + esc(inisial(c.NamaPelanggan)) + '</span><span class="baris-teks"><strong>' + esc(c.NamaPelanggan) +
        '</strong><span class="baris-sub">' + esc((x.jumlahNota ? x.jumlahNota + ' nota belum lunas' : x.kunjungan + ' kunjungan') + (c.NoHP ? ' · ' + c.NoHP : '')) + '</span></span><span class="baris-nilai ' +
        (x.piutangLewat ? 'teks-merah' : x.sisaPiutang ? '' : 'teks-hijau') + '">' + esc(x.sisaPiutang ? rp(x.sisaPiutang) : 'Lunas') + '</span></button>';
    }).join('') : '<p class="kosong">Pelanggan tidak ditemukan.</p>';
  },
  muatDetail: function (id) {
    const self = this;
    PL.dipilih = id;
    this.render();
    panggil('detailPelanggan', id).then(function (d) { PL.detail = d; self.renderDetail(); if (window.innerWidth < 768) $('m7-detail').scrollIntoView({ behavior: 'smooth' }); }).catch(gagal);
  },
  renderDetail: function () {
    const d = PL.detail;
    $('m7-detail-kosong').hidden = !!d;
    $('m7-detail-isi').hidden = !d;
    if (!d) return;
    const c = d.pelanggan, ring = (PL.data.daftar.filter(function (x) { return x.pelanggan.ID === c.ID; })[0]) || {};
    $('m7-nama').textContent = c.NamaPelanggan;
    $('m7-info').textContent = [c.NoHP, c.Catatan, num(c.BatasKasbon) ? 'batas kasbon ' + rp(c.BatasKasbon) : 'tidak boleh kasbon'].filter(Boolean).join(' · ');
    $('m7-kunjungan').textContent = ring.kunjungan || 0;
    $('m7-belanja').textContent = rp(ring.totalBelanja);
    $('m7-terakhir').textContent = ring.terakhir ? fmtTanggal(ring.terakhir) : '-';
    const belum = d.piutang.filter(function (p) { return p.Status === 'BelumLunas'; });
    $('m7-piutang').innerHTML = belum.length ? belum.map(function (p) {
      return '<div class="baris"><span class="baris-teks"><strong>' + esc(p.NoPesanan + ' · ' + fmtTanggal(p.Tanggal)) + '</strong><span class="baris-sub ' + (p.Lewat ? 'teks-merah' : '') + '">' +
        esc((p.Lewat ? 'Lewat jatuh tempo ' : 'Jatuh tempo ') + fmtTanggal(p.JatuhTempo) + (p.Sisa < p.Jumlah ? ' · dari ' + rp(p.Jumlah) : '')) + '</span></span><span class="baris-nilai">' + esc(rp(p.Sisa)) +
        '</span><button type="button" class="tombol tombol-aksen tombol-kecil" data-piutang="' + esc(p.ID) + '">Terima</button></div>';
    }).join('') : '<p class="kosong-kecil">Tidak ada nota belum lunas.</p>';
    const sisa = jumlah(belum, function (p) { return p.Sisa; });
    $('m7-sisa').textContent = rp(sisa);
    $('link-m7-wa').hidden = !c.NoHP || !sisa;
    $('link-m7-wa').href = 'https://wa.me/' + nomorWA(c.NoHP) + '?text=' + encodeURIComponent('Halo ' + c.NamaPelanggan + ', ini pengingat dari ' + (S.pengaturan.NamaToko || 'Garasi Morasa') +
      '. Sisa tagihan Anda ' + rp(sisa) + ' (' + belum.map(function (p) { return p.NoPesanan; }).join(', ') + '). Terima kasih.');
    $('m7-riwayat').innerHTML = d.riwayat.length ? d.riwayat.map(function (r) { return barisDaftar(r.NoPesanan + ' · ' + LABEL_TIPE[r.TipePesanan], fmtWaktu(r.WaktuLunas), rp(r.Total)); }).join('') : '<p class="kosong-kecil">Belum ada transaksi.</p>';
  },
  bukaForm: function (c) {
    $('form-pelanggan').reset();
    $('plg-judul').textContent = c ? 'Ubah pelanggan' : 'Pelanggan baru';
    $('plg-id').value = c ? c.ID : '';
    $('plg-nama').value = c ? c.NamaPelanggan : '';
    $('plg-hp').value = c ? c.NoHP : '';
    $('plg-catatan').value = c ? c.Catatan : '';
    setRupiah($('plg-batas'), c ? c.BatasKasbon : 0);
    $('plg-batas-wrap').hidden = !adminKah();
    bukaModal('modal-pelanggan');
  }
};
$('cari-pelanggan').addEventListener('input', function () { clearTimeout(jedaCari); jedaCari = setTimeout(function () { if (PL.data) HALAMAN.m7.render(); }, 250); });
$('m7-daftar').addEventListener('click', function (e) { const b = e.target.closest('[data-plg]'); if (b) HALAMAN.m7.muatDetail(b.getAttribute('data-plg')); });
$('btn-m7-tambah').addEventListener('click', function () { HALAMAN.m7.bukaForm(null); });
$('btn-m7-ubah').addEventListener('click', function () { if (PL.detail) HALAMAN.m7.bukaForm(PL.detail.pelanggan); });
$('btn-m7-hapus').addEventListener('click', function () {
  const c = PL.detail && PL.detail.pelanggan;
  if (!c) return;
  konfirmasi({ judul: 'Hapus ' + c.NamaPelanggan + '?', pesan: 'Data pelanggan akan dihapus. Riwayat transaksi tetap tersimpan.', ya: 'Hapus' }).then(function (ya) {
    if (!ya) return;
    panggil('hapusPelanggan', c.ID).then(function () {
      buangBaris(S.master.pelanggan, c.ID);
      bangunPeta();
      PL.dipilih = '';
      PL.detail = null;
      HALAMAN.m7.renderDetail();
      HALAMAN.m7.muat();
      toast('Pelanggan dihapus.', 'sukses');
    }).catch(gagal);
  });
});
$('form-pelanggan').addEventListener('submit', function (e) {
  e.preventDefault();
  const nama = $('plg-nama'), hp = $('plg-hp');
  if (!nama.value.trim()) return tandaiSalah(nama, 'Nama pelanggan wajib diisi.');
  if (hp.value.trim() && hp.value.replace(/\D/g, '').length < 8) return tandaiSalah(hp, 'Nomor HP minimal 8 digit.');
  const data = { ID: $('plg-id').value, NamaPelanggan: nama.value.trim(), NoHP: hp.value.trim(), Catatan: $('plg-catatan').value.trim() };
  if (adminKah()) data.BatasKasbon = bacaRupiah($('plg-batas').value);
  tombolMuat($('btn-plg-simpan'), true);
  panggil('simpanPelanggan', data).then(function (c) {
    gantiBaris(S.master.pelanggan, { ID: c.ID, NamaPelanggan: c.NamaPelanggan, NoHP: c.NoHP, BatasKasbon: c.BatasKasbon });
    bangunPeta();
    simpanCache();
    isiSelect($('m2-pelanggan'), opsiPelanggan(), '— Tanpa pelanggan —', $('m2-pelanggan').value);
    tutupModal('modal-pelanggan');
    toast('Pelanggan disimpan.', 'sukses');
    PL.dipilih = c.ID;
    HALAMAN.m7.muat();
  }).catch(gagal).finally(function () { tombolMuat($('btn-plg-simpan'), false); });
});
$('m7-piutang').addEventListener('click', function (e) {
  const b = e.target.closest('[data-piutang]');
  if (!b) return;
  const p = PL.detail.piutang.filter(function (x) { return x.ID === b.getAttribute('data-piutang'); })[0];
  $('form-piutang').reset();
  $('bp-id').value = p.ID;
  $('bp-info').textContent = p.NoPesanan + ' · sisa ' + rp(p.Sisa);
  setRupiah($('bp-jumlah'), p.Sisa);
  isiSelect($('bp-metode'), (S.pilihan.MetodeNonKasbon || []).map(function (m) { return { v: m, t: LABEL_METODE[m] || m }; }), null, 'Tunai');
  $('btn-bp-qris').hidden = true;
  $('bp-jumlah').dataset.maks = p.Sisa;
  bukaModal('modal-piutang');
});
$('form-piutang').addEventListener('submit', function (e) {
  e.preventDefault();
  const j = bacaRupiah($('bp-jumlah').value), maks = num($('bp-jumlah').dataset.maks);
  if (j < 1) return tandaiSalah($('bp-jumlah'), 'Isi jumlah bayar.');
  if (j > maks) return tandaiSalah($('bp-jumlah'), 'Maksimal ' + rp(maks) + '.');
  if (!cafeSiapTransaksi()) return;
  const data = { kodeOp: uuid(), piutangId: $('bp-id').value, jumlah: j, metode: $('bp-metode').value };
  tombolMuat($('btn-bp-simpan'), true);
  antreAtauKirim('bayarPiutang', data, 'Bayar piutang ' + rp(j)).then(function () {
    tutupModal('modal-piutang');
    toast('Pembayaran piutang ' + rp(j) + ' diterima.', 'sukses');
    S.dashboard = null;
    HALAMAN.m7.muat();
  }).catch(function (e) { if (e.antre) tutupModal('modal-piutang'); else gagal(e); }).finally(function () { tombolMuat($('btn-bp-simpan'), false); });
});
$('bp-metode').addEventListener('change', function () { $('btn-bp-qris').hidden = this.value !== 'QRIS' || !qrisToko(); });
$('btn-bp-qris').addEventListener('click', function () {
  const j = bacaRupiah($('bp-jumlah').value), maks = num($('bp-jumlah').dataset.maks);
  if (j < 1) return tandaiSalah($('bp-jumlah'), 'Isi jumlah bayar.');
  if (j > maks) return tandaiSalah($('bp-jumlah'), 'Maksimal ' + rp(maks) + '.');
  bukaQris({ nominal: j, ket: 'Bayar kasbon · ' + $('bp-info').textContent, selesai: function () { $('form-piutang').requestSubmit(); } });
});
// ===== AKHIR BLOK: M7_PELANGGAN =====


// ===== BLOK: M8_MENU =====
const MN = { tab: 'menu' };
HALAMAN.m8 = {
  tampil: function () { this.render(); },
  segarkan: function () { this.render(); },
  render: function () {
    $$('#m8-tab button').forEach(function (b) { b.classList.toggle('aktif', b.getAttribute('data-tab') === MN.tab); });
    $('m8-panel-menu').hidden = MN.tab !== 'menu';
    $('m8-panel-kategori').hidden = MN.tab !== 'kategori';
    $('m8-panel-varian').hidden = MN.tab !== 'varian';
    const cari = $('cari-m8').value.trim().toLowerCase();
    if (MN.tab === 'menu') {
      const daftar = (S.master.menu || []).filter(function (m) { return !cari || m.NamaMenu.toLowerCase().indexOf(cari) > -1; })
        .sort(function (a, b) { return a.NamaMenu.localeCompare(b.NamaMenu); });
      $('tbody-menu').innerHTML = daftar.length ? daftar.map(function (m) {
        const k = S.peta.kategori[m.KategoriID];
        const margin = num(m.Harga) ? Math.round((num(m.Harga) - num(m.HargaModal)) / num(m.Harga) * 100) : 0;
        return '<tr>' + td('Menu', '<strong>' + esc(m.NamaMenu) + '</strong>' + (m.Status === 'Nonaktif' && m.AlasanNonaktif ? '<br><span class="teks-merah teks-kecil">' + esc(m.AlasanNonaktif) + '</span>' : '')) +
          td('Kategori', esc(k ? k.NamaKategori : '-')) + td('Harga', esc(ribu(m.Harga)), 'teks-kanan') + td('Modal', esc(ribu(m.HargaModal)), 'teks-kanan') + td('Margin', margin + '%', 'teks-kanan') +
          td('Tampil di kasir', '<label class="saklar"><input type="checkbox" data-status-menu="' + esc(m.ID) + '"' + (m.Status === 'Aktif' ? ' checked' : '') + '><span class="saklar-tombol"></span>' + (m.Status === 'Aktif' ? 'Aktif' : 'Nonaktif') + '</label>') +
          td('', '<span class="aksi-baris">' + tombolAksi('ubah-menu', m.ID, 'i-edit', 'Ubah menu') + '</span>') + '</tr>';
      }).join('') : '<tr><td colspan="7" class="kosong">Belum ada menu.</td></tr>';
    } else if (MN.tab === 'kategori') {
      const daftar = (S.master.kategori || []).filter(function (k) { return !cari || k.NamaKategori.toLowerCase().indexOf(cari) > -1; }).sort(function (a, b) { return num(a.Urutan) - num(b.Urutan); });
      $('tbody-kategori').innerHTML = daftar.length ? daftar.map(function (k) {
        const n = (S.master.menu || []).filter(function (m) { return m.KategoriID === k.ID; }).length;
        return '<tr>' + td('Nama', '<strong>' + esc(k.NamaKategori) + '</strong>') + td('Jenis', esc(k.Jenis)) + td('Stasiun', '<span class="tag ' + (k.Stasiun === 'Bar' ? 'tag-bar' : 'tag-dapur') + '">' + esc(k.Stasiun) + '</span>') +
          td('Urutan', esc(k.Urutan), 'teks-kanan') + td('Jumlah menu', n, 'teks-kanan') + td('', '<span class="aksi-baris">' + tombolAksi('ubah-kategori', k.ID, 'i-edit', 'Ubah kategori') + tombolAksi('hapus-kategori', k.ID, 'i-hapus', 'Hapus kategori') + '</span>') + '</tr>';
      }).join('') : '<tr><td colspan="6" class="kosong">Belum ada kategori.</td></tr>';
    } else {
      const pilih = $('m8-varian-menu').value;
      isiSelect($('m8-varian-menu'), (S.master.menu || []).slice().sort(function (a, b) { return a.NamaMenu.localeCompare(b.NamaMenu); }).map(function (m) { return { v: m.ID, t: m.NamaMenu }; }), null, pilih);
      if (!$('m8-varian-menu').value && $('m8-varian-menu').options.length) $('m8-varian-menu').selectedIndex = 0;
      const id = $('m8-varian-menu').value;
      const grup = S.peta.grup[id] || [];
      $('m8-varian-isi').innerHTML = !id ? '<p class="kosong">Tambahkan menu terlebih dahulu.</p>' : grup.length ? grup.map(function (g) {
        return '<div class="grup-kartu"><div class="grup-kepala"><strong>' + esc(g.NamaGrup) + '</strong><span class="badge ' + (g.Wajib === 'Ya' ? 'badge-merah' : 'badge-abu') + '">' + (g.Wajib === 'Ya' ? 'Wajib' : 'Opsional') +
          '</span><span class="badge badge-abu">' + (g.PilihBanyak === 'Ya' ? 'Pilih banyak' : 'Pilih satu') + '</span><button type="button" class="tombol tombol-garis tombol-kecil" data-aksi="tambah-opsi" data-id="' + esc(g.ID) + '">+ Opsi</button>' +
          tombolAksi('ubah-grup', g.ID, 'i-edit', 'Ubah grup') + tombolAksi('hapus-grup', g.ID, 'i-hapus', 'Hapus grup') + '</div><div class="grup-opsi">' +
          ((S.peta.opsi[g.ID] || []).map(function (o) {
            return '<div class="opsi-baris"><span>' + esc(o.NamaOpsi) + '</span><span class="aksi-baris"><span class="baris-nilai">' + (num(o.TambahanHarga) ? '+' + esc(ribu(o.TambahanHarga)) : 'Tanpa tambahan') + '</span>' +
              tombolAksi('ubah-opsi', o.ID, 'i-edit', 'Ubah opsi') + tombolAksi('hapus-opsi', o.ID, 'i-hapus', 'Hapus opsi') + '</span></div>';
          }).join('') || '<p class="kosong-kecil">Belum ada opsi.</p>') + '</div></div>';
      }).join('') : '<p class="kosong">Menu ini belum punya varian.</p>';
    }
  },
  simpanHasil: function (koleksi, baris) {
    gantiBaris(S.master[koleksi], baris);
    bangunPeta();
    simpanCache();
    this.render();
  },
  hapusData: function (fn, id, koleksi, judul) {
    const self = this;
    konfirmasi({ judul: 'Hapus ' + judul + '?', pesan: 'Data yang dihapus tidak bisa dikembalikan.' + (fn === 'hapusMenu' ? ' Foto menunya ikut dipindah ke Sampah Google Drive.' : ''), ya: 'Hapus' }).then(function (ya) {
      if (!ya) return;
      panggil(fn, id).then(function () {
        buangBaris(S.master[koleksi], id);
        if (fn === 'hapusGrupVarian') S.master.opsiVarian = S.master.opsiVarian.filter(function (o) { return o.GrupID !== id; });
        if (fn === 'hapusMenu') {
          const g = S.master.grupVarian.filter(function (x) { return x.MenuID === id; }).map(function (x) { return x.ID; });
          S.master.grupVarian = S.master.grupVarian.filter(function (x) { return x.MenuID !== id; });
          S.master.opsiVarian = S.master.opsiVarian.filter(function (o) { return g.indexOf(o.GrupID) < 0; });
        }
        bangunPeta();
        simpanCache();
        self.render();
        toast(judul + ' dihapus.', 'sukses');
      }).catch(gagal);
    });
  },
  bukaMenu: function (m) {
    $('form-menu').reset();
    $('mn-judul').textContent = m ? 'Ubah menu' : 'Menu baru';
    $('mn-id').value = m ? m.ID : '';
    isiSelect($('mn-kategori'), (S.master.kategori || []).map(function (k) { return { v: k.ID, t: k.NamaKategori }; }), '— Pilih kategori —', m ? m.KategoriID : '');
    isiSelect($('mn-bahan'), (S.master.bahan || []).map(function (b) { return { v: b.ID, t: b.NamaBahan + ' (' + b.Satuan + ')' }; }), '— Tanpa bahan utama —', m ? m.BahanUtamaID : '');
    $('mn-nama').value = m ? m.NamaMenu : '';
    setRupiah($('mn-harga'), m ? m.Harga : '');
    setRupiah($('mn-modal'), m ? m.HargaModal : '');
    $('mn-status').value = m ? m.Status : 'Aktif';
    $('mn-alasan').value = m ? m.AlasanNonaktif : '';
    $('mn-deskripsi').value = m ? m.Deskripsi : '';
    $('mn-foto').value = m ? m.FotoURL : '';
    FOTO.data = '';
    $('mn-foto-file').value = '';
    tampilFotoMenu(m ? urlFoto(m.FotoURL) : '', 'Dari galeri atau kamera. Otomatis dipotong 4:3, diperkecil ke 800×600 px, dan diubah ke JPG ringan.');
    $('mn-label').value = m && m.Label ? m.Label : '';
    $('mn-takaran').value = m && num(m.TakaranBahan) ? m.TakaranBahan : '';
    $('btn-menu-hapus').hidden = !m;
    this.perbaruiFormMenu();
    bukaModal('modal-menu');
  },
  perbaruiFormMenu: function () {
    const h = bacaRupiah($('mn-harga').value), md = bacaRupiah($('mn-modal').value);
    $('mn-margin').textContent = h ? 'Margin ' + Math.round((h - md) / h * 100) + '% · untung ' + rp(h - md) + ' per porsi' : '';
    $('mn-alasan-wrap').hidden = $('mn-status').value !== 'Nonaktif';
  }
};
$('m8-tab').addEventListener('click', function (e) { const b = e.target.closest('[data-tab]'); if (b) { MN.tab = b.getAttribute('data-tab'); HALAMAN.m8.render(); } });
$('cari-m8').addEventListener('input', function () { clearTimeout(jedaCari); jedaCari = setTimeout(function () { HALAMAN.m8.render(); }, 250); });
$('m8-varian-menu').addEventListener('change', function () { HALAMAN.m8.render(); });
$('mn-harga').addEventListener('input', function () { HALAMAN.m8.perbaruiFormMenu(); });
$('mn-modal').addEventListener('input', function () { HALAMAN.m8.perbaruiFormMenu(); });
$('mn-status').addEventListener('change', function () { HALAMAN.m8.perbaruiFormMenu(); });
$('btn-menu-tambah').addEventListener('click', function () { HALAMAN.m8.bukaMenu(null); });
$('btn-kategori-tambah').addEventListener('click', function () { bukaKategori(null); });
$('btn-grup-tambah').addEventListener('click', function () {
  if (!$('m8-varian-menu').value) { toast('Pilih menu terlebih dahulu.', 'error'); return; }
  bukaGrup(null);
});
function bukaKategori(k) {
  $('form-kategori').reset();
  $('kt-judul').textContent = k ? 'Ubah kategori' : 'Kategori baru';
  $('kt-id').value = k ? k.ID : '';
  $('kt-nama').value = k ? k.NamaKategori : '';
  $('kt-jenis').value = k ? k.Jenis : 'Minuman';
  $('kt-stasiun').value = k ? k.Stasiun : 'Bar';
  $('kt-urutan').value = k ? k.Urutan : (S.master.kategori || []).length + 1;
  bukaModal('modal-kategori');
}
function bukaGrup(g) {
  $('form-grup').reset();
  $('gr-judul').textContent = g ? 'Ubah grup varian' : 'Grup varian baru';
  $('gr-id').value = g ? g.ID : '';
  $('gr-menu').value = g ? g.MenuID : $('m8-varian-menu').value;
  $('gr-nama').value = g ? g.NamaGrup : '';
  $('gr-wajib').value = g ? g.Wajib : 'Tidak';
  $('gr-banyak').value = g ? g.PilihBanyak : 'Tidak';
  $('gr-urutan').value = g ? g.Urutan : (S.peta.grup[$('gr-menu').value] || []).length + 1;
  bukaModal('modal-grup');
}
function bukaOpsi(o, grupId) {
  $('form-opsi').reset();
  $('op-judul').textContent = o ? 'Ubah opsi' : 'Opsi baru';
  $('op-id').value = o ? o.ID : '';
  $('op-grup').value = o ? o.GrupID : grupId;
  $('op-nama').value = o ? o.NamaOpsi : '';
  setRupiah($('op-harga'), o ? o.TambahanHarga : '');
  bukaModal('modal-opsi');
}
$('m8').addEventListener('change', function (e) {
  const c = e.target.closest('[data-status-menu]');
  if (!c) return;
  const id = c.getAttribute('data-status-menu');
  const aktif = c.checked;
  const lanjut = aktif ? Promise.resolve('') : konfirmasi({ judul: 'Nonaktifkan menu sementara?', pesan: 'Menu tidak akan tampil di kasir dan menu digital.', ya: 'Nonaktifkan', bahaya: false, input: { label: 'Alasan (mis. bahan habis)', wajib: false } });
  lanjut.then(function (alasan) {
    if (alasan === null) { c.checked = !aktif; return; }
    panggil('ubahStatusMenu', id, aktif ? 'Aktif' : 'Nonaktif', alasan || '').then(function (m) { HALAMAN.m8.simpanHasil('menu', m); toast(m.NamaMenu + (aktif ? ' aktif kembali.' : ' dinonaktifkan.'), 'sukses'); })
      .catch(function (err) { c.checked = !aktif; gagal(err); });
  });
});
$('m8').addEventListener('click', function (e) {
  const b = e.target.closest('[data-aksi]');
  if (!b) return;
  const id = b.getAttribute('data-id'), a = b.getAttribute('data-aksi');
  if (a === 'ubah-menu') HALAMAN.m8.bukaMenu(S.peta.menu[id]);
  if (a === 'ubah-kategori') bukaKategori(S.peta.kategori[id]);
  if (a === 'hapus-kategori') HALAMAN.m8.hapusData('hapusKategori', id, 'kategori', 'Kategori');
  if (a === 'ubah-grup') bukaGrup((S.master.grupVarian || []).filter(function (g) { return g.ID === id; })[0]);
  if (a === 'hapus-grup') HALAMAN.m8.hapusData('hapusGrupVarian', id, 'grupVarian', 'Grup varian');
  if (a === 'tambah-opsi') bukaOpsi(null, id);
  if (a === 'ubah-opsi') bukaOpsi((S.master.opsiVarian || []).filter(function (o) { return o.ID === id; })[0]);
  if (a === 'hapus-opsi') HALAMAN.m8.hapusData('hapusOpsiVarian', id, 'opsiVarian', 'Opsi');
});
$('btn-menu-hapus').addEventListener('click', function () { tutupModal('modal-menu'); HALAMAN.m8.hapusData('hapusMenu', $('mn-id').value, 'menu', 'Menu'); });
// ===== Unggah foto menu: potong 4:3 di tengah, ubah ke 800×600 JPG ringan sebelum dikirim =====
const FOTO = { data: '' };
function olahFoto(file) {
  return new Promise(function (ok, tolak) {
    if (!file || !/^image\//.test(file.type || 'image/')) return tolak(new Error('Pilih file gambar (JPG, PNG, atau foto kamera).'));
    if (file.size > 25 * 1024 * 1024) return tolak(new Error('Foto terlalu besar (maksimal 25 MB).'));
    const src = URL.createObjectURL(file);
    const img = new Image();
    img.onload = function () {
      const W = 800, H = 600, rasio = W / H;
      let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
      if (sw / sh > rasio) { const w = sh * rasio; sx = (sw - w) / 2; sw = w; } else { const h = sw / rasio; sy = (sh - h) / 2; sh = h; }
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, W, H);
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
      URL.revokeObjectURL(src);
      let q = 0.82, data = c.toDataURL('image/jpeg', q);
      while (data.length > 220000 && q > 0.5) { q -= 0.08; data = c.toDataURL('image/jpeg', q); }
      ok(data);
    };
    img.onerror = function () { URL.revokeObjectURL(src); tolak(new Error('Foto tidak bisa dibaca. Coba simpan ulang sebagai JPG atau PNG.')); };
    img.src = src;
  });
}
function ukuranTeks(b) { return b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
function tampilFotoMenu(src, info) {
  $('mn-foto-pratinjau').innerHTML = src ? '<img src="' + esc(src) + '" alt="Foto menu" referrerpolicy="no-referrer" data-hilang-gagal>' : '';
  $('mn-foto-pratinjau').insertAdjacentHTML('afterbegin', '<span class="logo-default" aria-hidden="true"></span>');
  $('mn-foto-teks').textContent = src ? 'Ganti foto' : 'Pilih foto';
  $('btn-mn-foto-hapus').hidden = !src;
  if (info) $('mn-foto-info').textContent = info;
}
$('mn-foto-file').addEventListener('change', function () {
  const file = this.files && this.files[0];
  if (!file) return;
  $('mn-foto-pratinjau').classList.add('memuat');
  olahFoto(file).then(function (data) {
    FOTO.data = data;
    const hasil = Math.round(data.length * 3 / 4);
    tampilFotoMenu(data, 'Siap disimpan · 800×600 px JPG · ' + ukuranTeks(file.size) + ' → ' + ukuranTeks(hasil) + '. Foto diunggah saat Anda klik Simpan.');
  }).catch(function (e) { toast(e.message, 'error'); })
    .finally(function () { $('mn-foto-pratinjau').classList.remove('memuat'); $('mn-foto-file').value = ''; });
});
$('btn-mn-foto-hapus').addEventListener('click', function () {
  FOTO.data = '';
  $('mn-foto').value = '';
  tampilFotoMenu('', 'Foto akan dihapus saat Anda klik Simpan, dan file fotonya dipindah ke Sampah Google Drive.');
});
$('form-menu').addEventListener('submit', function (e) {
  e.preventDefault();
  if (!$('mn-nama').value.trim()) return tandaiSalah($('mn-nama'), 'Nama menu wajib diisi.');
  if (!$('mn-kategori').value) return tandaiSalah($('mn-kategori'), 'Pilih kategori.');
  if (!$('mn-harga').value) return tandaiSalah($('mn-harga'), 'Harga jual wajib diisi.');
  let foto = $('mn-foto').value.trim();
  if ($('mn-bahan').value && !(num($('mn-takaran').value) > 0)) return tandaiSalah($('mn-takaran'), 'Isi takaran bahan per porsi.');
  const data = {
    ID: $('mn-id').value, NamaMenu: $('mn-nama').value.trim(), KategoriID: $('mn-kategori').value, Harga: bacaRupiah($('mn-harga').value), HargaModal: bacaRupiah($('mn-modal').value),
    Status: $('mn-status').value, AlasanNonaktif: $('mn-alasan').value.trim(), Deskripsi: $('mn-deskripsi').value.trim(), FotoURL: foto, BahanUtamaID: $('mn-bahan').value, TakaranBahan: $('mn-takaran').value, Label: $('mn-label').value
  };
  tombolMuat($('btn-menu-simpan'), true);
  const unggah = FOTO.data ? panggil('unggahFotoMenu', FOTO.data, data.NamaMenu).then(function (r) {
    data.FotoURL = r.url;
    $('mn-foto').value = r.url;
    FOTO.data = '';
  }) : Promise.resolve();
  unggah.then(function () { return panggil('simpanMenu', data); }).then(function (m) {
    const dibuang = m && m._fotoDibuang;
    if (m) delete m._fotoDibuang;
    tutupModal('modal-menu');
    HALAMAN.m8.simpanHasil('menu', m);
    toast(dibuang ? 'Menu disimpan. Foto lama dipindah ke Sampah Google Drive.' : 'Menu disimpan.', 'sukses');
  }).catch(gagal).finally(function () { tombolMuat($('btn-menu-simpan'), false); });
});
$('form-kategori').addEventListener('submit', function (e) {
  e.preventDefault();
  if (!$('kt-nama').value.trim()) return tandaiSalah($('kt-nama'), 'Nama kategori wajib diisi.');
  const data = { ID: $('kt-id').value, NamaKategori: $('kt-nama').value.trim(), Jenis: $('kt-jenis').value, Stasiun: $('kt-stasiun').value, Urutan: $('kt-urutan').value };
  tombolMuat($('btn-kategori-simpan'), true);
  panggil('simpanKategori', data).then(function (k) { tutupModal('modal-kategori'); HALAMAN.m8.simpanHasil('kategori', k); toast('Kategori disimpan.', 'sukses'); }).catch(gagal).finally(function () { tombolMuat($('btn-kategori-simpan'), false); });
});
$('form-grup').addEventListener('submit', function (e) {
  e.preventDefault();
  if (!$('gr-nama').value.trim()) return tandaiSalah($('gr-nama'), 'Nama grup wajib diisi.');
  const data = { ID: $('gr-id').value, MenuID: $('gr-menu').value, NamaGrup: $('gr-nama').value.trim(), Wajib: $('gr-wajib').value, PilihBanyak: $('gr-banyak').value, Urutan: $('gr-urutan').value };
  tombolMuat($('btn-grup-simpan'), true);
  panggil('simpanGrupVarian', data).then(function (g) { tutupModal('modal-grup'); HALAMAN.m8.simpanHasil('grupVarian', g); toast('Grup varian disimpan.', 'sukses'); }).catch(gagal).finally(function () { tombolMuat($('btn-grup-simpan'), false); });
});
$('form-opsi').addEventListener('submit', function (e) {
  e.preventDefault();
  if (!$('op-nama').value.trim()) return tandaiSalah($('op-nama'), 'Nama opsi wajib diisi.');
  const data = { ID: $('op-id').value, GrupID: $('op-grup').value, NamaOpsi: $('op-nama').value.trim(), TambahanHarga: bacaRupiah($('op-harga').value) };
  tombolMuat($('btn-opsi-simpan'), true);
  panggil('simpanOpsiVarian', data).then(function (o) { tutupModal('modal-opsi'); HALAMAN.m8.simpanHasil('opsiVarian', o); toast('Opsi disimpan.', 'sukses'); }).catch(gagal).finally(function () { tombolMuat($('btn-opsi-simpan'), false); });
});
// ===== AKHIR BLOK: M8_MENU =====


// ===== BLOK: M9_STOK =====
const ST = { riwayat: null };
HALAMAN.m9 = {
  tampil: function () { this.render(); this.muatRiwayat(!!ST.riwayat); },
  segarkan: function () { this.render(); this.muatRiwayat(); },
  render: function () {
    const bahan = S.master.bahan || [];
    $('m9-jumlah').textContent = bahan.length;
    $('m9-menipis').textContent = bahan.filter(function (b) { return num(b.Stok) > 0 && num(b.Stok) <= num(b.StokMinimum); }).length;
    const nHabis = bahan.filter(function (b) { return num(b.Stok) <= 0; }).length;
    $('m9-habis').textContent = nHabis;
    $('m9-habis').closest('.stat').classList.toggle('stat-merah', nHabis > 0);
    const cari = $('cari-bahan').value.trim().toLowerCase();
    const daftar = bahan.filter(function (b) { return !cari || b.NamaBahan.toLowerCase().indexOf(cari) > -1; })
      .sort(function (a, b) { return (num(a.Stok) / Math.max(1, num(a.StokMinimum))) - (num(b.Stok) / Math.max(1, num(b.StokMinimum))); });
    $('tbody-bahan').innerHTML = daftar.length ? daftar.map(function (b) {
      const st = num(b.Stok) <= 0 ? ['Habis', 'badge-merah'] : num(b.Stok) <= num(b.StokMinimum) ? ['Menipis', 'badge-kuning'] : ['Aman', 'badge-hijau'];
      return '<tr>' + td('Bahan', '<strong>' + esc(b.NamaBahan) + '</strong>') + td('Stok', esc(num(b.Stok).toLocaleString('id-ID') + ' ' + b.Satuan), 'teks-kanan') +
        td('Minimum', esc(num(b.StokMinimum).toLocaleString('id-ID') + ' ' + b.Satuan), 'teks-kanan') + td('Status', '<span class="badge ' + st[1] + '">' + st[0] + '</span>') +
        td('', '<span class="aksi-baris"><button type="button" class="tombol tombol-garis tombol-kecil" data-aksi="mutasi" data-id="' + esc(b.ID) + '">Catat</button>' + tombolAksi('ubah-bahan', b.ID, 'i-edit', 'Ubah bahan') + tombolAksi('hapus-bahan', b.ID, 'i-hapus', 'Hapus bahan') + '</span>') + '</tr>';
    }).join('') : '<tr><td colspan="5" class="kosong">Belum ada bahan.</td></tr>';
  },
  muatRiwayat: function (diam) {
    if (!diam) $('tbody-mutasi').innerHTML = '<tr><td colspan="6"><div class="skeleton"></div></td></tr>';
    (diam ? panggilLatar : panggil)('riwayatMutasi', '').then(function (d) {
      ST.riwayat = d;
      $('tbody-mutasi').innerHTML = d.length ? d.map(function (m) {
        const tanda = m.Jenis === 'Masuk' ? '+' : m.Jenis === 'Penyesuaian' ? '=' : '−';
        return '<tr>' + td('Waktu', esc(fmtWaktu(m.Dibuat))) + td('Bahan', esc(m.NamaBahan)) + td('Jenis', '<span class="badge ' + (m.Jenis === 'Masuk' ? 'badge-hijau' : m.Jenis === 'Penyesuaian' ? 'badge-biru' : 'badge-abu') + '">' + esc(m.Jenis) + '</span>') +
          td('Jumlah', esc(tanda + num(m.Jumlah).toLocaleString('id-ID') + ' ' + m.Satuan), 'teks-kanan') + td('Keterangan', esc(m.Keterangan)) + td('Oleh', esc(m.Pengguna)) + '</tr>';
      }).join('') : '<tr><td colspan="6" class="kosong">Belum ada riwayat.</td></tr>';
    }).catch(function (e) { if (diam) return; gagal(e); $('tbody-mutasi').innerHTML = '<tr><td colspan="6" class="kosong">Gagal memuat riwayat.</td></tr>'; });
  },
  bukaBahan: function (b) {
    $('form-bahan').reset();
    $('bh-judul').textContent = b ? 'Ubah bahan' : 'Bahan baru';
    $('bh-id').value = b ? b.ID : '';
    $('bh-nama').value = b ? b.NamaBahan : '';
    $('bh-satuan').value = b ? b.Satuan : 'g';
    $('bh-min').value = b ? b.StokMinimum : '';
    $('bh-stok-wrap').hidden = !!b;
    bukaModal('modal-bahan');
  },
  bukaMutasi: function (id) {
    $('form-mutasi').reset();
    isiSelect($('mt-bahan'), (S.master.bahan || []).map(function (b) { return { v: b.ID, t: b.NamaBahan }; }), '— Pilih bahan —', id || '');
    this.infoMutasi();
    bukaModal('modal-mutasi');
  },
  infoMutasi: function () {
    const b = S.peta.bahan[$('mt-bahan').value];
    $('mt-info').textContent = b ? 'Stok saat ini ' + num(b.Stok).toLocaleString('id-ID') + ' ' + b.Satuan + ' · minimum ' + num(b.StokMinimum).toLocaleString('id-ID') + ' ' + b.Satuan : '';
  }
};
$('cari-bahan').addEventListener('input', function () { clearTimeout(jedaCari); jedaCari = setTimeout(function () { HALAMAN.m9.render(); }, 250); });
$('btn-bahan-tambah').addEventListener('click', function () { HALAMAN.m9.bukaBahan(null); });

$('mt-bahan').addEventListener('change', function () { HALAMAN.m9.infoMutasi(); });
$('m9').addEventListener('click', function (e) {
  const b = e.target.closest('[data-aksi]');
  if (!b) return;
  const id = b.getAttribute('data-id'), a = b.getAttribute('data-aksi');
  if (a === 'mutasi') HALAMAN.m9.bukaMutasi(id);
  if (a === 'ubah-bahan') HALAMAN.m9.bukaBahan(S.peta.bahan[id]);
  if (a === 'hapus-bahan') {
    konfirmasi({ judul: 'Hapus bahan ' + S.peta.bahan[id].NamaBahan + '?', ya: 'Hapus' }).then(function (ya) {
      if (ya) panggil('hapusBahan', id).then(function () { buangBaris(S.master.bahan, id); bangunPeta(); simpanCache(); perbaruiStokMenipis(true, hitungMenipisLokal()); HALAMAN.m9.render(); toast('Bahan dihapus.', 'sukses'); }).catch(gagal);
    });
  }
});
$('form-bahan').addEventListener('submit', function (e) {
  e.preventDefault();
  if (!$('bh-nama').value.trim()) return tandaiSalah($('bh-nama'), 'Nama bahan wajib diisi.');
  if ($('bh-min').value === '' || num($('bh-min').value) < 0) return tandaiSalah($('bh-min'), 'Isi stok minimum.');
  const data = { ID: $('bh-id').value, NamaBahan: $('bh-nama').value.trim(), Satuan: $('bh-satuan').value, StokMinimum: num($('bh-min').value), Stok: num($('bh-stok').value) };
  tombolMuat($('btn-bahan-simpan'), true);
  panggil('simpanBahan', data).then(function (b) {
    gantiBaris(S.master.bahan, b);
    bangunPeta();
    simpanCache();
    perbaruiStokMenipis(true, hitungMenipisLokal());
    tutupModal('modal-bahan');
    HALAMAN.m9.render();
    if (!data.ID && data.Stok) HALAMAN.m9.muatRiwayat();
    toast('Bahan disimpan.', 'sukses');
  }).catch(gagal).finally(function () { tombolMuat($('btn-bahan-simpan'), false); });
});
$('form-mutasi').addEventListener('submit', function (e) {
  e.preventDefault();
  const b = S.peta.bahan[$('mt-bahan').value];
  if (!b) return tandaiSalah($('mt-bahan'), 'Pilih bahan.');
  const j = num($('mt-jumlah').value), jenis = $('mt-jenis').value;
  if ($('mt-jumlah').value === '' || j < 0 || (jenis !== 'Penyesuaian' && j <= 0)) return tandaiSalah($('mt-jumlah'), 'Isi jumlah yang benar.');
  if (jenis === 'Keluar' && j > num(b.Stok)) return tandaiSalah($('mt-jumlah'), 'Melebihi stok saat ini (' + num(b.Stok) + ' ' + b.Satuan + ').');
  const data = { kodeOp: uuid(), bahanId: b.ID, jenis: jenis, jumlah: j, keterangan: $('mt-ket').value.trim() };
  tombolMuat($('btn-mutasi-simpan'), true);
  antreAtauKirim('catatMutasi', data, 'Stok ' + b.NamaBahan, function () {
    b.Stok = jenis === 'Masuk' ? num(b.Stok) + j : jenis === 'Keluar' ? num(b.Stok) - j : j;
    simpanCache();
  }).then(function (h) {
    gantiBaris(S.master.bahan, h.bahan);
    S.master.menu = h.menu;
    bangunPeta();
    simpanCache();
    perbaruiStokMenipis(true, h.stokMenipis || hitungMenipisLokal());
    tutupModal('modal-mutasi');
    HALAMAN.m9.render();
    HALAMAN.m9.muatRiwayat();
    toast('Stok ' + h.bahan.NamaBahan + ' sekarang ' + num(h.bahan.Stok).toLocaleString('id-ID') + ' ' + h.bahan.Satuan + '.', 'sukses');
  }).catch(function (e) { if (e.antre) { tutupModal('modal-mutasi'); HALAMAN.m9.render(); } else gagal(e); }).finally(function () { tombolMuat($('btn-mutasi-simpan'), false); });
});

// ---------- Stok opname: hitung fisik semua bahan sekaligus ----------
const OP = { isi: {} };
function bukaOpname() {
  if (!navigator.onLine) { toast('Stok opname butuh koneksi internet.', 'error'); return; }
  if (!(S.master.bahan || []).length) { toast('Belum ada bahan.', 'error'); return; }
  OP.isi = {};
  $('op-cari').value = '';
  $('op-catatan').value = '';
  $('op-judul').textContent = 'Stok opname · ' + fmtTanggal(hariIni());
  renderOpname();
  bukaModal('modal-opname');
}
function renderOpname() {
  const cari = $('op-cari').value.trim().toLowerCase();
  const daftar = (S.master.bahan || []).slice().sort(function (a, b) { return String(a.NamaBahan).localeCompare(String(b.NamaBahan), 'id'); });
  $('op-daftar').innerHTML = daftar.map(function (b) {
    const v = OP.isi[b.ID] === undefined ? '' : OP.isi[b.ID];
    return '<div class="op-baris" data-op="' + esc(b.ID) + '"' + (cari && b.NamaBahan.toLowerCase().indexOf(cari) < 0 ? ' hidden' : '') + '>' +
      '<div class="op-nama"><strong>' + esc(b.NamaBahan) + '</strong><small>Tercatat ' + esc(num(b.Stok).toLocaleString('id-ID') + ' ' + b.Satuan) + '</small></div>' +
      '<label class="op-input"><input class="input" type="number" min="0" step="any" inputmode="decimal" placeholder="Fisik" value="' + esc(v) + '" aria-label="Stok fisik ' + esc(b.NamaBahan) + '"><span>' + esc(b.Satuan) + '</span></label>' +
      '<span class="op-selisih"></span></div>';
  }).join('');
  $$('#op-daftar .op-baris').forEach(tandaiSelisihOpname);
  ringkasOpname();
}
function tandaiSelisihOpname(baris) {
  const b = S.peta.bahan[baris.getAttribute('data-op')];
  const v = OP.isi[b.ID];
  const el = baris.querySelector('.op-selisih');
  if (v === undefined || v === '') { el.textContent = ''; el.className = 'op-selisih'; baris.classList.remove('op-beda'); return; }
  const sel = Math.round((num(v) - num(b.Stok)) * 1000) / 1000;
  el.textContent = sel ? (sel > 0 ? '+' : '−') + Math.abs(sel).toLocaleString('id-ID') : 'Sesuai';
  el.className = 'op-selisih ' + (sel > 0 ? 'teks-hijau' : sel < 0 ? 'teks-merah' : 'op-sesuai');
  baris.classList.toggle('op-beda', !!sel);
}
function ringkasOpname() {
  const ids = Object.keys(OP.isi).filter(function (id) { return OP.isi[id] !== '' && S.peta.bahan[id]; });
  const beda = ids.filter(function (id) { return Math.round((num(OP.isi[id]) - num(S.peta.bahan[id].Stok)) * 1000) / 1000; });
  $('op-ringkas').textContent = ids.length ? ids.length + ' dihitung · ' + beda.length + ' selisih' : (S.master.bahan || []).length + ' bahan';
}
$('btn-opname').addEventListener('click', bukaOpname);
$('op-cari').addEventListener('input', function () {
  const c = this.value.trim().toLowerCase();
  $$('#op-daftar .op-baris').forEach(function (r) { const b = S.peta.bahan[r.getAttribute('data-op')]; r.hidden = !!c && b.NamaBahan.toLowerCase().indexOf(c) < 0; });
});
$('op-daftar').addEventListener('input', function (e) {
  const baris = e.target.closest('[data-op]');
  if (!baris) return;
  const v = e.target.value.trim();
  if (v === '') delete OP.isi[baris.getAttribute('data-op')]; else OP.isi[baris.getAttribute('data-op')] = v;
  tandaiSelisihOpname(baris);
  ringkasOpname();
});
$('btn-op-salin').addEventListener('click', function () {
  (S.master.bahan || []).forEach(function (b) { if (OP.isi[b.ID] === undefined || OP.isi[b.ID] === '') OP.isi[b.ID] = String(num(b.Stok)); });
  const c = $('op-cari').value;
  renderOpname();
  $('op-cari').value = c;
  toast('Kolom kosong diisi sesuai stok tercatat. Ubah yang berbeda saja.', 'info');
});
$('form-opname').addEventListener('submit', function (e) {
  e.preventDefault();
  const ids = Object.keys(OP.isi).filter(function (id) { return OP.isi[id] !== '' && S.peta.bahan[id]; });
  if (!ids.length) { toast('Isi stok fisik minimal satu bahan.', 'error'); return; }
  const salah = ids.filter(function (id) { const n = Number(OP.isi[id]); return !isFinite(n) || n < 0; });
  if (salah.length) {
    const r = $('op-daftar').querySelector('[data-op="' + salah[0] + '"] input');
    return tandaiSalah(r, 'Stok fisik ' + S.peta.bahan[salah[0]].NamaBahan + ' tidak valid.');
  }
  const beda = ids.filter(function (id) { return Math.round((num(OP.isi[id]) - num(S.peta.bahan[id].Stok)) * 1000) / 1000; });
  const rinci = beda.slice(0, 6).map(function (id) {
    const b = S.peta.bahan[id], sel = Math.round((num(OP.isi[id]) - num(b.Stok)) * 1000) / 1000;
    return b.NamaBahan + ' ' + (sel > 0 ? '+' : '−') + Math.abs(sel).toLocaleString('id-ID') + ' ' + b.Satuan;
  }).join(', ') + (beda.length > 6 ? ', +' + (beda.length - 6) + ' lainnya' : '');
  konfirmasi({
    judul: 'Simpan stok opname?',
    pesan: ids.length + ' bahan dihitung. ' + (beda.length ? beda.length + ' bahan berbeda dan stoknya disesuaikan: ' + rinci + '.' : 'Semua sesuai catatan, tidak ada stok yang berubah.'),
    ya: 'Simpan opname', bahaya: false
  }).then(function (ya) {
    if (!ya) return;
    const data = { kodeOp: uuid(), catatan: $('op-catatan').value.trim(), items: ids.map(function (id) { return { bahanId: id, fisik: num(OP.isi[id]) }; }) };
    tombolMuat($('btn-op-simpan'), true);
    return panggil('stokOpname', data).then(function (h) {
      S.master.bahan = h.bahan;
      S.master.menu = h.menu;
      bangunPeta();
      simpanCache();
      perbaruiStokMenipis(true, h.stokMenipis);
      tutupModal('modal-opname');
      HALAMAN.m9.render();
      HALAMAN.m9.muatRiwayat();
      toast('Stok opname tersimpan: ' + h.dihitung + ' bahan dihitung, ' + h.berubah.length + ' disesuaikan.', 'sukses');
    }).catch(gagal).finally(function () { tombolMuat($('btn-op-simpan'), false); });
  });
});
// ===== AKHIR BLOK: M9_STOK =====


// ===== BLOK: M10_PENGELUARAN =====
const PK = { data: null, bulan: '' };
HALAMAN.m10 = {
  tampil: function () {
    if (!$('m10-bulan').value) $('m10-bulan').value = hariIni().slice(0, 7);
    if (!PK.data || PK.bulan !== $('m10-bulan').value) this.muat(); else this.render();
  },
  segarkan: function () { this.muat(); },
  muat: function () {
    const self = this;
    PK.bulan = $('m10-bulan').value;
    $('tbody-pengeluaran').innerHTML = '<tr><td colspan="6"><div class="skeleton"></div></td></tr>';
    panggil('daftarPengeluaran', PK.bulan).then(function (d) { PK.data = d; self.render(); }).catch(function (e) {
      gagal(e);
      $('tbody-pengeluaran').innerHTML = '<tr><td colspan="6" class="kosong">Gagal memuat data.</td></tr>';
    });
  },
  render: function () {
    const d = PK.data, admin = adminKah();
    $('m10-total').textContent = rp(d.total);
    const nKat = Object.keys(d.perKategori || {}).length;
    $('m10-jml-kategori').textContent = nKat + ' kategori pengeluaran';
    $('m10-jml-transaksi').textContent = ribu(d.daftar.length) + ' transaksi';
    try { $('m10-periode').title = new Date(PK.bulan + '-01T00:00:00').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }); } catch (e) { $('m10-periode').title = PK.bulan; }
    daftarMeter($('m10-kategori'), d.perKategori);
    $('tbody-pengeluaran').innerHTML = d.daftar.length ? d.daftar.map(function (x) {
      return '<tr>' + td('Tanggal', esc(fmtTanggal(x.Tanggal))) + td('Kategori', esc(x.Kategori) + (x.DariLaci ? '<span class="badge badge-kuning badge-laci">dari laci</span>' : '')) + td('Keterangan', esc(String(x.Keterangan || '-').replace(' [CONTOH]', ''))) +
        td('Jumlah', esc(ribu(x.Jumlah)), 'teks-kanan') + td('Oleh', esc(x.Pengguna)) +
        td('', admin && !x.lokal ? '<span class="aksi-baris">' + tombolAksi('ubah-pk', x.ID, 'i-edit', 'Ubah') + tombolAksi('hapus-pk', x.ID, 'i-hapus', 'Hapus') + '</span>' : (x.lokal ? '<span class="badge badge-kuning">menunggu kirim</span>' : '')) + '</tr>';
    }).join('') : '<tr><td colspan="6" class="kosong">Belum ada pengeluaran bulan ini.</td></tr>';
  },
  bukaForm: function (x) {
    $('form-pengeluaran').reset();
    $('pk-judul').textContent = x ? 'Ubah pengeluaran' : 'Catat pengeluaran';
    $('pk-id').value = x ? x.ID : '';
    const katPk = (S.pilihan.KategoriPengeluaran || []).slice();
    if (x && x.Kategori && katPk.indexOf(x.Kategori) < 0) katPk.push(x.Kategori);   // data lama (mis. Sewa) tetap bisa diubah
    isiSelect($('pk-kategori'), katPk.map(function (k) { return { v: k, t: k }; }), null, x ? x.Kategori : 'Bahan baku');
    $('pk-tanggal').value = x ? x.Tanggal : hariIni();
    setRupiah($('pk-jumlah'), x ? x.Jumlah : '');
    $('pk-ket').value = x ? x.Keterangan : '';
    $('pk-laci-wrap').hidden = !!x || !(S.ops && S.ops.kas);
    $('pk-laci').checked = !$('pk-laci-wrap').hidden;   // laci terbuka → otomatis dibayar dari laci (boleh dihilangkan centangnya)
    bukaModal('modal-pengeluaran');
  }
};
$('m10-bulan').addEventListener('change', function () { HALAMAN.m10.muat(); });
$('btn-pengeluaran-tambah').addEventListener('click', function () { HALAMAN.m10.bukaForm(null); });
$('m10').addEventListener('click', function (e) {
  const b = e.target.closest('[data-aksi]');
  if (!b) return;
  const x = PK.data.daftar.filter(function (y) { return y.ID === b.getAttribute('data-id'); })[0];
  if (b.getAttribute('data-aksi') === 'ubah-pk') HALAMAN.m10.bukaForm(x);
  else konfirmasi({ judul: 'Hapus pengeluaran ini?', pesan: x.Kategori + ' · ' + rp(x.Jumlah), ya: 'Hapus' }).then(function (ya) {
    if (ya) panggil('hapusPengeluaran', x.ID).then(function () { toast('Pengeluaran dihapus.', 'sukses'); S.dashboard = null; HALAMAN.m10.muat(); }).catch(gagal);
  });
});
$('form-pengeluaran').addEventListener('submit', function (e) {
  e.preventDefault();
  if (!$('pk-tanggal').value) return tandaiSalah($('pk-tanggal'), 'Isi tanggal.');
  const j = bacaRupiah($('pk-jumlah').value);
  if (j < 1) return tandaiSalah($('pk-jumlah'), 'Isi jumlah pengeluaran.');
  const data = { kodeOp: uuid(), ID: $('pk-id').value, Tanggal: $('pk-tanggal').value, Kategori: $('pk-kategori').value, Jumlah: j, Keterangan: $('pk-ket').value.trim() };
  if (!data.ID && !$('pk-laci-wrap').hidden && $('pk-laci').checked) data.dariLaci = true;
  tombolMuat($('btn-pk-simpan'), true);
  const kirim = data.ID ? panggil('simpanPengeluaran', data) : antreAtauKirim('simpanPengeluaran', data, 'Pengeluaran ' + rp(j), function () {
    if (PK.data && data.Tanggal.slice(0, 7) === PK.bulan) {
      PK.data.daftar.unshift({ ID: 'LOKAL-' + data.kodeOp, Tanggal: data.Tanggal, Kategori: data.Kategori, Jumlah: j, Keterangan: data.Keterangan, Pengguna: S.pengguna.username, lokal: true });
      PK.data.total += j;
      PK.data.perKategori[data.Kategori] = num(PK.data.perKategori[data.Kategori]) + j;
      HALAMAN.m10.render();
    }
  });
  kirim.then(function () {
    tutupModal('modal-pengeluaran');
    toast(data.dariLaci ? 'Pengeluaran disimpan & otomatis tercatat di kas laci.' : 'Pengeluaran disimpan.', 'sukses');
    S.dashboard = null;
    if (data.dariLaci) muatKas();
    if (S.menu === 'm10') HALAMAN.m10.muat(); else PK.data = null;
  }).catch(function (e) { if (e.antre) tutupModal('modal-pengeluaran'); else gagal(e); }).finally(function () { tombolMuat($('btn-pk-simpan'), false); });
});
// ===== AKHIR BLOK: M10_PENGELUARAN =====


// ===== BLOK: M11_LAPORAN =====
const LP = { data: null };
HALAMAN.m11 = {
  tampil: function () {
    if (!$('m11-dari').value) this.preset('bulan');
    if (!LP.data) this.muat(); else this.render();
  },
  segarkan: function () { this.muat(); },
  preset: function (p) {
    const h = hariIni();
    $('m11-sampai').value = h;
    $('m11-dari').value = p === 'hari' ? h : p === '7' ? geserHari(h, -6) : h.slice(0, 8) + '01';
    $$('#m11-preset button').forEach(function (b) { b.classList.toggle('aktif', b.getAttribute('data-preset') === p); });
  },
  muat: function () {
    const self = this, dari = $('m11-dari').value, sampai = $('m11-sampai').value;
    if (!dari || !sampai) { toast('Isi rentang tanggal.', 'error'); return; }
    if (dari > sampai) { tandaiSalah($('m11-dari'), 'Tanggal awal harus sebelum tanggal akhir.'); return; }
    $('m11-kartu').innerHTML = kerangka('stat', 3);
    if (!LP.data) $('m11-per-kategori').innerHTML = kerangka('baris', 3);
    tombolMuat($('btn-m11-tampil'), true);
    panggil('laporan', dari, sampai).then(function (d) { LP.data = d; self.render(); }).catch(gagal).finally(function () { tombolMuat($('btn-m11-tampil'), false); });
  },
  render: function () {
    const d = LP.data;
    const aktif = document.querySelector('#m11-preset button.aktif');
    const preset = aktif ? aktif.getAttribute('data-preset') : '';
    $('m11-periode').textContent = { hari: 'Harian', '7': 'Mingguan', bulan: 'Bulanan' }[preset] || 'Rentang';
    $('m11-periode').title = fmtTanggal(d.dari) + ' – ' + fmtTanggal(d.sampai);
    $('m11-total').textContent = rp(d.penjualan);
    const perKat = d.penjualanPerKategori || {};
    // Penjualan bersih = yang dibayar pelanggan dikurangi pajak (pajak milik pemda, bukan pendapatan cafe)
    $('m11-total-label').textContent = num(d.pajak) ? 'Penjualan bersih (tanpa pajak)' : 'Total penjualan';
    $('m11-jml-kategori').textContent = (num(d.pajak) ? 'Dibayar pelanggan ' + rp(num(d.penjualan) + num(d.pajak)) + ' · pajak ' + rp(d.pajak) + ' · ' : '') + ribu(d.produkTerjual || 0) + ' porsi terjual';
    // Per kategori memakai harga menu (bisa termasuk pajak & sebelum diskon) → jelaskan bila jumlahnya beda dengan penjualan bersih
    const totKat = Object.keys(perKat).reduce(function (t, k) { return t + num(perKat[k]); }, 0);
    const termasuk = S.pengaturan.HargaTermasukPajak === 'Ya';
    $('m11-kat-catatan').hidden = !totKat || Math.round(totKat) === Math.round(num(d.penjualan));
    $('m11-kat-catatan').textContent = 'Total per kategori ' + rp(totKat) + ' memakai harga menu' + (termasuk && num(d.pajak) ? ' (sudah termasuk pajak' : ' (') + (termasuk && num(d.pajak) ? ', ' : '') + 'sebelum diskon), jadi bisa berbeda dengan penjualan bersih ' + rp(d.penjualan) + '.';
    $('m11-jml-transaksi').textContent = ribu(d.transaksi) + ' transaksi · rata-rata ' + rp(d.rataNota) + ' / nota' + (d.refund && d.refund.jumlah ? ' · ' + d.refund.jumlah + ' refund (' + rp(d.refund.nilai) + ')' : '');
    daftarMeter($('m11-per-kategori'), perKat, function (k) { return String(k).replace(' [CONTOH]', ''); });
    // Pengingat pajak (satu baris): uang pajak bukan pendapatan cafe, harus disisihkan untuk disetor
    const pg = S.pengaturan || {}, jenisPj = pg.JenisPajak === 'PB1' ? 'PBJT' : (pg.JenisPajak || 'PBJT'), adaPj = num(d.pajak) > 0;
    $('m11-pajak').hidden = !(num(pg.TarifPajak) > 0 || adaPj);
    $('m11-pajak').classList.toggle('pj-nol', !adaPj);
    $('m11-pajak-judul').textContent = 'Pajak ' + jenisPj + ' terkumpul';
    $('m11-pajak-nilai').textContent = rp(d.pajak);
    $('m11-pajak-sub').textContent = adaPj ? 'sisihkan untuk disetor' : 'belum ada pajak pada periode ini';
    $('m11-pajak').title = 'Pajak bukan pendapatan cafe. Setor ke ' + (jenisPj === 'PPN' ? 'kantor pajak (DJP)' : 'Bapenda/pemda') + ' sesuai jadwal setor (biasanya per bulan).';
    // Tiga angka inti setelah total penjualan: laba kotor → pengeluaran → laba bersih
    const kartu = [
      ['Laba kotor', rp(d.labaKotor), 'penjualan − modal ' + rp(d.hpp) + ' · margin ' + d.margin + '%', ''],
      ['Pengeluaran', rp(d.pengeluaran), 'bahan, gaji, operasional', ''],
      ['Laba bersih', rp(d.labaBersih), d.labaBersih < 0 ? 'rugi pada periode ini' : 'laba kotor − pengeluaran', d.labaBersih < 0 ? 'stat-merah' : 'stat-gelap']
    ];
    $('m11-kartu').innerHTML = kartu.map(function (k) { return '<div class="stat ' + k[3] + '"><span class="stat-label">' + esc(k[0]) + '</span><strong class="stat-nilai">' + esc(k[1]) + '</strong><span class="stat-sub">' + esc(k[2]) + '</span></div>'; }).join('');
    $('m11-judul-grafik').textContent = d.perBulan ? 'Penjualan bulanan' : 'Penjualan harian';
    grafik('grafik-harian', {
      type: 'bar',
      data: { labels: d.seri.map(function (s) { const t = keDate(s.label.length === 7 ? s.label + '-01' : s.label); return d.perBulan ? t.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }) : t.getDate() + '/' + (t.getMonth() + 1); }),
        datasets: [{ label: 'Penjualan', data: d.seri.map(function (s) { return s.nilai; }), backgroundColor: d.seri.map(function (s) { const t = keDate(s.label + (s.label.length === 7 ? '-01' : '')); return !d.perBulan && (t.getDay() === 0 || t.getDay() === 6) ? '#F57C1F' : '#2A2F33'; }), borderRadius: 5 }] },
      options: { maintainAspectRatio: false, animation: { duration: 200 }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return rp(c.raw); } } } },
        scales: { y: { ticks: { callback: function (v) { return v >= 1000000 ? (v / 1000000) + 'jt' : v >= 1000 ? (v / 1000) + 'rb' : v; } }, grid: { color: '#EEE9E4' } }, x: { grid: { display: false } } } }
    });
    $('tbody-terlaris').innerHTML = d.terlaris.length ? d.terlaris.map(function (m) {
      return '<tr><td><strong>' + esc(m.nama) + '</strong></td><td class="teks-kanan">' + esc(ribu(m.qty)) + '</td><td class="teks-kanan">' + esc(ribu(m.penjualan)) + '</td><td class="teks-kanan ' + (m.margin < 55 ? 'teks-merah' : 'teks-hijau') + '">' + m.margin + '%</td></tr>';
    }).join('') : '<tr><td colspan="4" class="kosong">Belum ada penjualan.</td></tr>';
    daftarMeter($('m11-metode'), d.perMetode, function (k) { return LABEL_METODE[k] || k; });
    daftarMeter($('m11-kasir'), d.perKasir);
  }
};
$('m11-preset').addEventListener('click', function (e) { const b = e.target.closest('[data-preset]'); if (b) { HALAMAN.m11.preset(b.getAttribute('data-preset')); HALAMAN.m11.muat(); } });
$('btn-m11-tampil').addEventListener('click', function () { $$('#m11-preset button').forEach(function (b) { b.classList.remove('aktif'); }); HALAMAN.m11.muat(); });
$('btn-m11-ekspor').addEventListener('click', function () {
  const btn = this, dari = $('m11-dari').value, sampai = $('m11-sampai').value;
  if (!dari || !sampai) { toast('Isi rentang tanggal.', 'error'); return; }
  tombolMuat(btn, true);
  panggil('dataEksporLaporan', dari, sampai).then(function (L) {
    const toko = S.pengaturan.NamaToko || 'Garasi Morasa';
    const bersih = function (t) { return String(t || '').replace(' [CONTOH]', ''); };
    const urut = function (obj) { return Object.keys(obj || {}).sort(function (x, y) { return num(obj[y]) - num(obj[x]); }); };
    const lembar = [
      { nama: 'Ringkasan', kolom: ['Keterangan', 'Nilai'], baris: [
        ['Toko', toko], ['Periode', fmtTanggal(L.dari, true) + ' s/d ' + fmtTanggal(L.sampai, true)], ['Dibuat', fmtWaktu(waktuStr(kini())) + ' WIT oleh ' + S.pengguna.nama],
        ['Penjualan (tanpa pajak)', num(L.penjualan)], ['Pajak terkumpul', num(L.pajak)], ['Modal (HPP)', num(L.hpp)], ['Laba kotor', num(L.labaKotor)], ['Margin (%)', num(L.margin)],
        ['Pengeluaran', num(L.pengeluaran)], ['Laba bersih', num(L.labaBersih)], ['Jumlah transaksi', num(L.transaksi)], ['Rata-rata nota', num(L.rataNota)], ['Porsi terjual', num(L.produkTerjual)]] },
      { nama: L.perBulan ? 'Penjualan Bulanan' : 'Penjualan Harian', kolom: [L.perBulan ? 'Bulan' : 'Tanggal', 'Penjualan'],
        baris: L.seri.map(function (x) { return [x.label, num(x.nilai)]; }) },
      { nama: 'Transaksi', kolom: ['No Pesanan', 'Hari Buku', 'Waktu Lunas', 'Tipe', 'Sumber', 'Meja', 'Pelanggan/Tamu', 'Kasir', 'Subtotal', 'Diskon', 'Pajak', 'Total', 'Metode Bayar'],
        baris: L.transaksi_rinci.map(function (t) { return [t.NoPesanan, t.HariBuku, t.WaktuLunas, LABEL_TIPE[t.TipePesanan] || t.TipePesanan, t.Sumber, t.Meja, bersih(t.Pelanggan), t.Kasir, t.Subtotal, t.Diskon, t.Pajak, t.Total, t.Metode.split(', ').map(function (m) { return LABEL_METODE[m] || m; }).join(', ')]; }) },
      { nama: 'Menu Terlaris', kolom: ['Menu', 'Terjual (porsi)', 'Penjualan', 'Margin (%)'],
        baris: L.terlaris.map(function (m) { return [bersih(m.nama), num(m.qty), num(m.penjualan), num(m.margin)]; }) },
      { nama: 'Per Kategori', kolom: ['Kategori', 'Penjualan'], baris: urut(L.penjualanPerKategori).map(function (k) { return [bersih(k), num(L.penjualanPerKategori[k])]; }) },
      { nama: 'Metode Bayar', kolom: ['Metode', 'Jumlah'], baris: urut(L.perMetode).map(function (k) { return [LABEL_METODE[k] || k, num(L.perMetode[k])]; }) },
      { nama: 'Per Kasir', kolom: ['Kasir', 'Penjualan'], baris: urut(L.perKasir).map(function (k) { return [k, num(L.perKasir[k])]; }) },
      { nama: 'Pengeluaran', kolom: ['Tanggal', 'Kategori', 'Jumlah', 'Keterangan', 'Dicatat oleh'],
        baris: L.pengeluaran_rinci.map(function (x) { return [x.Tanggal, x.Kategori, x.Jumlah, bersih(x.Keterangan), x.Pengguna]; }) }
    ];
    unduhBlob(buatXlsx(lembar), 'Laporan-' + toko.replace(/[^\w-]+/g, '-') + '_' + L.dari + '_' + L.sampai + '.xlsx');
    toast('File Excel laporan sedang diunduh.', 'sukses');
  }).catch(gagal).finally(function () { tombolMuat(btn, false); });
});
// ===== AKHIR BLOK: M11_LAPORAN =====


// ===== BLOK: M12_MENU_DIGITAL =====
const QR = { data: null };
HALAMAN.m12 = {
  tampil: function () { this.aturTab(); this.muat(); this.renderQR(); },
  segarkan: function () { this.muat(); this.renderQR(); },
  muat: function (diam) {
    const self = this;
    if (!QR.data) $('m12-menunggu').innerHTML = '<div class="skeleton"></div>';
    (diam ? panggilLatar : panggil)('pesananQR').then(function (d) { QR.data = d; perbaruiNotifQR(d.menunggu.length); if (S.menu === 'm12') self.render(); }).catch(function (e) { if (!diam) gagal(e); });
  },
  render: function () {
    const d = QR.data;
    this.aturTab();
    $('m12-jml-tunggu').textContent = d.menunggu.length;
    $('m12-jml-tunggu').className = 'badge ' + (d.menunggu.length ? 'badge-aksen' : 'badge-abu');
    $('m12-hari-ini').textContent = d.jumlahHariIni ? 'Hari ini ' + d.jumlahHariIni + ' pesanan dari QR · ' + rp(d.nilaiHariIni) : '';
    $('m12-menunggu').innerHTML = d.menunggu.length ? d.menunggu.map(function (x) {
      const p = x.pesanan;
      return '<article class="tiket"><div class="tiket-kepala tiket-kuning"><span>' + esc(x.nomorMeja ? 'Meja ' + x.nomorMeja : 'Bawa Pulang') + (p.NamaTamu ? ' · ' + esc(p.NamaTamu) : '') + '</span><span>' + esc(fmtJam(p.Dibuat) + ' · ' + menitSejak(p.Dibuat) + ' mnt') + '</span></div>' +
        x.detail.map(function (i) {
          return '<div class="tiket-item"><span class="tiket-qty">' + esc(i.Qty) + '</span><span class="item-teks"><span class="item-nama">' + esc(i.NamaMenu) + '</span>' + (i.Varian ? '<span class="item-sub">' + esc(i.Varian) + '</span>' : '') +
            (i.Catatan ? '<span class="tiket-catatan">' + esc(i.Catatan) + '</span>' : '') + '</span><span class="item-harga">' + esc(ribu(i.Subtotal)) + '</span></div>';
        }).join('') + (p.Catatan ? '<p class="tiket-meta">Catatan: ' + esc(p.Catatan) + '</p>' : '') +
        '<p class="tiket-meta">' + esc(p.NoPesanan + ' · total ' + rp(p.Total) + ' · bayar di kasir') + '</p><div class="tiket-aksi"><button type="button" class="tombol tombol-garis tombol-bahaya-teks" data-qr-aksi="tolak" data-id="' + esc(p.ID) +
        '">Tolak</button><button type="button" class="tombol tombol-aksen" data-qr-aksi="terima" data-id="' + esc(p.ID) + '">Terima &amp; kirim ke dapur</button></div></article>';
    }).join('') : '<p class="kosong">Tidak ada pesanan yang menunggu.</p>';
  },
  aturTab: function () {
    const t = QR.tab || 'pesanan';
    $$('#m12-tab button').forEach(function (b) { b.classList.toggle('aktif', b.getAttribute('data-tab') === t); });
    $('m12-panel-pesanan').hidden = t !== 'pesanan';
    $('m12-panel-kode').hidden = t !== 'kode';
  },
  daftarKode: function () {
    return (S.master.meja || []).slice().sort(function (a, b) { return String(a.NomorMeja).localeCompare(String(b.NomorMeja), 'id', { numeric: true }); })
      .map(function (m) { const a = S.peta.area[m.AreaID]; return { nama: 'Meja ' + m.NomorMeja, sub: a ? a.NamaArea : '', kode: m.KodeQR }; })
      .concat([{ nama: 'Stasiun Bar', sub: 'pesan langsung di bar', kode: 'BAWA-PULANG' }]);
  },
  urlKode: function (kode) { const u = S.urlApp || alamatSitus(); return u + (u.indexOf('?') > -1 ? '&' : '?') + 'menu=' + encodeURIComponent(kode); },
  renderQR: function () {
    const self = this;
    $('m12-info-url').hidden = !!S.urlApp;
    // Link uji (/dev) hanya bisa dibuka pemilik script → pelanggan melihat "Maaf, saat ini tidak dapat membuka file"
    const urlSalah = S.urlApp && /^file:|\/\/(localhost|127\.0\.0\.1)/.test(S.urlApp);
    $('m12-info-dev').hidden = !urlSalah;
    $('m12-info-dev').innerHTML = urlSalah ? '<strong>QR memakai alamat lokal yang tidak bisa dibuka pelanggan.</strong> Buka Pengaturan &gt; Toko &amp; pajak, isi <em>Link aplikasi untuk QR meja</em> dengan alamat GitHub Pages, lalu cetak ulang QR.' : '';
    const daftar = S.urlApp ? this.daftarKode() : [];
    $('link-m12-pratinjau').hidden = !daftar.length;
    if (daftar.length) $('link-m12-pratinjau').href = this.urlKode(daftar[0].kode);
    $('btn-m12-cetak').disabled = !daftar.length;
    $('m12-qr').innerHTML = daftar.map(function (q) {
      const url = self.urlKode(q.kode);
      return '<div class="qr-kotak"><img class="qr-img" src="' + esc(URL_QR + encodeURIComponent(url)) + '" alt="Kode QR ' + esc(q.nama) + '" loading="lazy"><span class="qr-nama">' + esc(q.nama) + '</span><span class="qr-sub">' + esc(q.sub) +
        '</span><span class="qr-aksi"><button type="button" class="tombol-ikon" data-salin="' + esc(url) + '" aria-label="Salin tautan ' + esc(q.nama) + '"><svg class="ikon"><use href="#i-salin"/></svg></button><a class="tombol-ikon" href="' +
        esc(URL_QR.replace('240x240', '800x800') + encodeURIComponent(url)) + '" target="_blank" rel="noopener" aria-label="Unduh QR ' + esc(q.nama) + '"><svg class="ikon"><use href="#i-unduh"/></svg></a></span></div>';
    }).join('');
  },
  cetakSemua: function () {
    const self = this, nama = esc(S.pengaturan.NamaToko || 'Garasi Morasa');
    cetak('<div class="cetak-qr-grid">' + this.daftarKode().map(function (q) {
      return '<div class="cetak-qr-kotak"><div class="cq-kepala"><img class="logo-img cq-logo" src="' + logoSrc() + '" alt=""><span class="cq-merek"><span class="cq-nama">' + nama + '</span><span class="cq-tagline">Coffee &amp; Roastery</span></span></div>' +
        '<div class="cq-bingkai"><img class="cq-kode" src="' + esc(URL_QR.replace('240x240', '600x600') + encodeURIComponent(self.urlKode(q.kode))) + '" alt=""></div>' +
        '<strong class="cq-meja">' + esc(q.nama) + '</strong><div class="cq-teks">Pindai untuk melihat menu dan memesan</div></div>';
    }).join('') + '</div>', 'cetak-a4');
  }
};
$('btn-m12-cetak').addEventListener('click', function () { HALAMAN.m12.cetakSemua(); });
$('m12').addEventListener('click', function (e) {
  const s = e.target.closest('[data-salin]');
  if (s) {
    const url = s.getAttribute('data-salin');
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { toast('Tautan disalin.', 'sukses'); }).catch(function () { toast(url, 'info'); });
    return;
  }
  const b = e.target.closest('[data-qr-aksi]');
  if (!b) return;
  const terima = b.getAttribute('data-qr-aksi') === 'terima';
  const lanjut = terima ? Promise.resolve(true) : konfirmasi({ judul: 'Tolak pesanan ini?', pesan: 'Pelanggan akan melihat bahwa pesanannya ditolak.', ya: 'Tolak pesanan' });
  lanjut.then(function (ya) {
    if (!ya) return;
    tombolMuat(b, true);
    panggil('konfirmasiQR', b.getAttribute('data-id'), terima).then(function (d) {
      QR.data = d;
      perbaruiNotifQR(d.menunggu.length);
      HALAMAN.m12.render();
      toast(terima ? 'Pesanan diterima dan dikirim ke dapur.' : 'Pesanan ditolak.', 'sukses');
      return panggil('pantau').then(terapkanPantau);
    }).catch(function (err) { tombolMuat(b, false); gagal(err); });
  });
});
$('m12-tab').addEventListener('click', function (e) { const b = e.target.closest('[data-tab]'); if (b) { QR.tab = b.getAttribute('data-tab'); HALAMAN.m12.aturTab(); } });
// ===== AKHIR BLOK: M12_MENU_DIGITAL =====

// ===== BLOK: HAPUS_CONTOH =====
$('btn-bk-sekarang').addEventListener('click', function () {
  const btn = this;
  tombolMuat(btn, true);
  panggil('backupSekarang').then(function (d) { HALAMAN.m13.renderBackup(d); toast('Backup selesai. Salinan tersimpan di Google Drive.', 'sukses'); })
    .catch(gagal).finally(function () { tombolMuat(btn, false); });
});
$('btn-bk-atur').addEventListener('click', function () {
  const btn = this;
  const data = { aktif: $('bk-aktif').checked, jam: num($('bk-jam').value), simpan: num($('bk-simpan').value) };
  tombolMuat(btn, true);
  panggil('aturBackup', data).then(function (d) {
    HALAMAN.m13.renderBackup(d);
    toast(d.aktif ? 'Backup otomatis aktif setiap hari pukul ' + pad(d.jam) + '.00 WIT.' : 'Backup otomatis dimatikan.', 'sukses');
  }).catch(gagal).finally(function () { tombolMuat(btn, false); });
});
$('btn-reset-transaksi').addEventListener('click', function () {
  const btn = this;
  if (!navigator.onLine) { toast('Butuh koneksi internet.', 'error'); return; }
  tombolMuat(btn, true);
  panggil('resetTransaksi', { jalankan: false }).then(function (d) {
    tombolMuat(btn, false);
    if (!d.rincian.length) { toast('Belum ada transaksi. Aplikasi sudah bersih.', 'sukses'); return; }
    const isi = d.rincian.map(function (x) { return x.jumlah + ' ' + x.nama; }).join(', ');
    const antre = Antrean.daftar().length;
    return konfirmasi({
      judul: 'Hapus SEMUA transaksi?',
      pesan: 'Yang akan dihapus: ' + isi + '. Stok bahan dikembalikan, menu & data master tetap. Salinan (backup) database dibuat otomatis lebih dulu di Google Drive.' +
        (antre ? ' Perhatian: ada ' + antre + ' data offline di perangkat ini yang belum terkirim.' : ''),
      ya: 'Hapus semua', input: { label: 'Ketik HAPUS untuk mengonfirmasi', wajib: true }
    }).then(function (teks) {
      if (!teks) return;
      if (teks.trim().toUpperCase() !== 'HAPUS') { toast('Konfirmasi salah. Ketik HAPUS (huruf besar).', 'error'); return; }
      tombolMuat(btn, true);
      return panggil('resetTransaksi', { jalankan: true, konfirmasi: teks }).then(function (h) {
        S.dashboard = null; S.pesananAktif = []; S.pesananLokal = []; simpanPesananLokal();
        B.lunas = null; LP.data = null; OPS.data = null; KS.data = null; PK.data = null; ST.riwayat = null; QR.data = null;
        toast('Semua transaksi dihapus. Stok ' + h.stokKembali + ' bahan dikembalikan.' + (h.backup ? ' Salinan sebelum dihapus tersimpan di folder Backup.' : '') + ' Aplikasi siap dipakai dari nol.', 'sukses');
        return segarkanSemua().then(function () { return segarkanStatusOps(); });
      });
    });
  }).catch(gagal).finally(function () { tombolMuat(btn, false); });
});
// ===== AKHIR BLOK: HAPUS_CONTOH =====


// ===== BLOK: M13_PENGATURAN =====
const AT = { tab: 'toko', pengguna: null };
HALAMAN.m13 = {
  tampil: function () { this.render(); },
  segarkan: function () { this.render(); },
  render: function () {
    $$('#m13-tab button').forEach(function (b) { b.classList.toggle('aktif', b.getAttribute('data-tab') === AT.tab); });
    $$('.m13-panel').forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== AT.tab; });
    if (AT.tab === 'toko') this.isiToko();
    if (AT.tab === 'diskon') this.renderDiskon();
    if (AT.tab === 'meja') this.renderMeja();
    if (AT.tab === 'pengguna') this.muatPengguna();
  },
  isiToko: function () {
    const p = S.pengaturan;
    $('st-nama').value = p.NamaToko || '';
    $('st-alamat').value = p.Alamat || '';
    $('st-telepon').value = p.Telepon || '';
    $('st-url').value = p.UrlAplikasi || '';
    $('st-struk').value = p.CatatanStruk || '';
    $('st-jenis').value = p.JenisPajak === 'PPN' ? 'PPN' : 'PBJT';
    $('st-tarif').value = p.TarifPajak || 0;
    $('st-termasuk').checked = p.HargaTermasukPajak === 'Ya';
    $('st-kosongkan').checked = p.KosongkanMejaOtomatis === 'Ya';
    $('st-qr').checked = p.PesanDariQR === 'Ya';
    $('st-foto').checked = p.TampilkanFoto === 'Ya';
    $('st-harga').checked = p.TampilkanHarga === 'Ya';
    $('st-tempo').value = p.JatuhTempoKasbonHari || 7;
    $('st-kunci').checked = p.KunciTransaksiSaatTutup !== 'Tidak';
    $('st-batas-jam').value = p.BatasJamKerja || 8;
    $('st-jam-buka').value = p.JamBuka || '08:00';
    $('st-jam-tutup').value = p.JamTutup || '22:00';
    $('st-qris').value = p.QrisStatis || '';
    infoQrisPengaturan();
    tokoBelumSimpan(false);
    this.muatBackup();
  },
  // ---------- Backup data (Admin/Owner) ----------
  muatBackup: function () {
    const self = this;
    if (!adminKah()) { $('kartu-backup').hidden = true; return; }
    $('kartu-backup').hidden = false;
    if (!$('bk-jam').options.length) {
      let o = '';
      for (let j = 0; j < 24; j++) o += '<option value="' + j + '">' + pad(j) + '.00</option>';
      $('bk-jam').innerHTML = o;
    }
    if (!navigator.onLine) { $('bk-status').textContent = 'Offline'; return; }
    panggilLatar('statusBackup').then(function (d) { self.renderBackup(d); }).catch(function (e) {
      $('bk-status').className = 'badge badge-abu'; $('bk-status').textContent = 'Gagal memuat';
      $('bk-peringatan').hidden = false; $('bk-peringatan').textContent = e.message;
    });
  },
  renderBackup: function (d) {
    AT.backup = d;
    $('bk-status').className = 'badge ' + (d.aktif ? 'badge-hijau' : 'badge-kuning');
    $('bk-status').textContent = d.aktif ? 'Otomatis aktif' : 'Otomatis mati';
    $('bk-aktif').checked = !!d.aktif;
    $('bk-jam').value = String(d.jam);
    const simpan = String(d.simpan);
    if (![].some.call($('bk-simpan').options, function (o) { return o.value === simpan; })) $('bk-simpan').insertAdjacentHTML('beforeend', '<option value="' + esc(simpan) + '">' + esc(simpan) + ' terakhir</option>');
    $('bk-simpan').value = simpan;
    const t = d.terakhir;
    $('bk-terakhir').innerHTML = t
      ? '<svg class="ikon"><use href="#i-cek"/></svg><span>Backup terakhir <b>' + esc(fmtTanggal(t.waktu) + ' ' + fmtJam(t.waktu)) + '</b> · ' + esc(t.jenis) + '</span>' + (t.url ? '<a href="' + esc(t.url) + '" target="_blank" rel="noopener">Buka</a>' : '')
      : '<svg class="ikon"><use href="#i-awas"/></svg><span>Belum pernah ada backup.</span>';
    $('bk-terakhir').classList.toggle('bk-belum', !t);
    const awas = [];
    if (d.gagal) awas.push('Backup otomatis gagal pada ' + fmtTanggal(d.gagal.waktu) + ' ' + fmtJam(d.gagal.waktu) + ': ' + d.gagal.pesan);
    if (!d.izin) awas.push(d.pesanIzin);
    $('bk-peringatan').hidden = !awas.length;
    $('bk-peringatan').textContent = awas.join(' ');
    $('bk-jml').textContent = d.daftar.length;
    $('bk-daftar').innerHTML = d.daftar.length ? d.daftar.map(function (x) {
      const jenis = (x.nama.match(/\(([^)]+)\)$/) || [])[1] || '';
      return '<a class="bk-item" href="' + esc(x.url) + '" target="_blank" rel="noopener"><span><b>' + esc(fmtTanggal(x.waktu) + ' ' + fmtJam(x.waktu)) + '</b><small>' + esc(jenis) + '</small></span><svg class="ikon"><use href="#i-panah"/></svg></a>';
    }).join('') : '<p class="kosong">Belum ada salinan.</p>';
    $('bk-folder').hidden = !d.folderUrl;
    if (d.folderUrl) $('bk-folder').href = d.folderUrl;
  },
  renderDiskon: function () {
    const d = S.master.diskon || [];
    $('tbody-diskon').innerHTML = d.length ? d.map(function (x) {
      const k = S.peta.kategori[x.KategoriID];
      return '<tr>' + td('Nama', '<strong>' + esc(x.NamaDiskon) + '</strong>') + td('Nilai', esc(x.Jenis === 'Persen' ? num(x.Nilai) + '%' : rp(x.Nilai))) +
        td('Berlaku', esc(x.BerlakuUntuk === 'Kategori' ? 'Kategori ' + (k ? k.NamaKategori : '-') : 'Semua menu')) + td('Jam', esc(x.JamMulai ? x.JamMulai + '–' + x.JamSelesai : 'Sepanjang hari')) +
        td('Status', '<span class="badge ' + (x.Status === 'Aktif' ? 'badge-hijau' : 'badge-abu') + '">' + esc(x.Status) + '</span>') +
        td('', '<span class="aksi-baris">' + tombolAksi('ubah-diskon', x.ID, 'i-edit', 'Ubah diskon') + tombolAksi('hapus-diskon', x.ID, 'i-hapus', 'Hapus diskon') + '</span>') + '</tr>';
    }).join('') : '<tr><td colspan="6" class="kosong">Belum ada diskon.</td></tr>';
  },
  renderMeja: function () {
    const area = (S.master.area || []).slice().sort(function (a, b) { return num(a.Urutan) - num(b.Urutan); });
    $('tbody-area').innerHTML = area.length ? area.map(function (a) {
      const n = (S.master.meja || []).filter(function (m) { return m.AreaID === a.ID; }).length;
      return '<tr>' + td('Nama area', '<strong>' + esc(a.NamaArea) + '</strong>') + td('Urutan', esc(a.Urutan), 'teks-kanan') + td('Meja', n, 'teks-kanan') +
        td('', '<span class="aksi-baris">' + tombolAksi('ubah-area', a.ID, 'i-edit', 'Ubah area') + tombolAksi('hapus-area', a.ID, 'i-hapus', 'Hapus area') + '</span>') + '</tr>';
    }).join('') : '<tr><td colspan="4" class="kosong">Belum ada area.</td></tr>';
    const meja = (S.master.meja || []).slice().sort(function (a, b) { return String(a.NomorMeja).localeCompare(String(b.NomorMeja), 'id', { numeric: true }); });
    $('tbody-meja').innerHTML = meja.length ? meja.map(function (m) {
      const a = S.peta.area[m.AreaID];
      return '<tr>' + td('Nomor', '<strong>' + esc(m.NomorMeja) + '</strong>') + td('Area', esc(a ? a.NamaArea : '-')) + td('Kursi', esc(m.Kapasitas), 'teks-kanan') + td('Bentuk', esc((m.Bentuk || 'Kotak') + ' · ' + LABEL_KURSI[ukuranMeja(m).kursi]) + (num(m.Rotasi) ? ' · ' + num(m.Rotasi) + '°' : '')) +
        td('Posisi', esc(num(m.PosisiX) + '%, ' + num(m.PosisiY) + '%')) + td('', '<span class="aksi-baris">' + tombolAksi('ubah-meja', m.ID, 'i-edit', 'Ubah meja') + tombolAksi('hapus-meja', m.ID, 'i-hapus', 'Hapus meja') + '</span>') + '</tr>';
    }).join('') : '<tr><td colspan="6" class="kosong">Belum ada meja.</td></tr>';
  },
  muatPengguna: function () {
    const self = this;
    if (AT.pengguna) { this.renderPengguna(); return; }
    $('tbody-pengguna').innerHTML = '<tr><td colspan="5"><div class="skeleton"></div></td></tr>';
    panggil('daftarPengguna').then(function (d) { AT.pengguna = d; self.renderPengguna(); }).catch(gagal);
  },
  // Izin buka/tutup cafe untuk Kasir (dipindah dari menu Operasional). Hanya Owner, atau Admin bila belum ada Owner.
  renderIzin: function () {
    const daftar = AT.pengguna || [];
    const role = S.pengguna.role;
    const aturIzin = role === 'Owner' || (role === 'Admin' && !daftar.some(function (u) { return u.Role === 'Owner' && u.Status === 'Aktif'; }));
    const kasir = daftar.filter(function (u) { return u.Role === 'Kasir'; });
    const lengkap = kasir.every(function (u) { return u.IzinBuka !== undefined; });
    $('kartu-izin').classList.toggle('izin-terkunci', !aturIzin);
    $('kartu-izin').setAttribute('data-boleh', aturIzin ? 'ya' : 'tidak');
    if (!aturIzin) { $('ops-izin').innerHTML = '<p class="kosong">Hanya Owner yang dapat mengatur izin buka/tutup cafe.</p>'; return; }
    const isi = function (list) {
      $('ops-izin').innerHTML = list.length ? list.map(function (x) {
        return '<div class="izin-baris"><span class="avatar">' + esc(inisial(x.NamaLengkap || x.Nama)) + '</span><span class="baris-teks"><strong>' + esc(x.NamaLengkap || x.Nama) + '</strong><span class="baris-sub">@' + esc(x.Username) + (x.Status !== 'Aktif' ? ' · nonaktif' : '') + '</span></span>' +
          '<label class="saklar"><input type="checkbox" data-izin="buka" data-id="' + esc(x.ID) + '"' + (x.IzinBuka !== 'Tidak' ? ' checked' : '') + '><span class="saklar-tombol"></span>Buka</label>' +
          '<label class="saklar"><input type="checkbox" data-izin="tutup" data-id="' + esc(x.ID) + '"' + (x.IzinTutup !== 'Tidak' ? ' checked' : '') + '><span class="saklar-tombol"></span>Tutup</label></div>';
      }).join('') : '<p class="kosong">Belum ada pengguna dengan role Kasir.</p>';
    };
    if (lengkap) { isi(kasir); return; }
    // Backend lama belum mengirim kolom izin: ambil dari data Operasional
    const h = hariIni();
    panggil('laporanOperasional', h, h, '').then(function (d) { isi(d.izin || []); }).catch(function () { $('ops-izin').innerHTML = '<p class="kosong">Gagal memuat izin kasir.</p>'; });
  },
  renderPengguna: function () {
    this.renderIzin();
    $('tbody-pengguna').innerHTML = AT.pengguna.map(function (u) {
      return '<tr>' + td('Username', '<strong>' + esc(u.Username) + '</strong>') + td('Nama lengkap', esc(u.NamaLengkap)) + td('Role', '<span class="badge ' + (u.Role === 'Admin' ? 'badge-aksen' : 'badge-abu') + '">' + esc(u.Role) + '</span>' +
        ((u.Role === 'Admin' || u.Role === 'Owner') ? (u.AdaPIN ? ' <span class="badge badge-hijau" title="PIN persetujuan sudah diatur">PIN</span>' : ' <span class="badge badge-kuning" title="Atur PIN agar bisa menyetujui pembatalan & refund">Belum ada PIN</span>') : '')) +
        td('Status', '<span class="badge ' + (u.Status === 'Aktif' ? 'badge-hijau' : 'badge-abu') + '">' + esc(u.Status) + '</span>') +
        td('', '<span class="aksi-baris">' + tombolAksi('ubah-pengguna', u.ID, 'i-edit', 'Ubah pengguna') + (u.ID === S.pengguna.id ? '' : tombolAksi('hapus-pengguna', u.ID, 'i-hapus', 'Hapus pengguna')) + '</span>') + '</tr>';
    }).join('');
  },
  hapus: function (fn, id, koleksi, judul) {
    const self = this;
    konfirmasi({ judul: 'Hapus ' + judul + '?', pesan: 'Data yang dihapus tidak bisa dikembalikan.' + (fn === 'hapusMenu' ? ' Foto menunya ikut dipindah ke Sampah Google Drive.' : ''), ya: 'Hapus' }).then(function (ya) {
      if (!ya) return;
      panggil(fn, id).then(function () {
        if (koleksi === 'pengguna') AT.pengguna = AT.pengguna.filter(function (u) { return u.ID !== id; });
        else { buangBaris(S.master[koleksi], id); bangunPeta(); simpanCache(); }
        self.render();
        toast(judul + ' dihapus.', 'sukses');
      }).catch(gagal);
    });
  }
};
$('m13-tab').addEventListener('click', function (e) { const b = e.target.closest('[data-tab]'); if (b) { AT.tab = b.getAttribute('data-tab'); HALAMAN.m13.render(); } });
$('form-toko').addEventListener('submit', function (e) {
  e.preventDefault();
  if (!$('st-nama').value.trim()) return tandaiSalah($('st-nama'), 'Nama toko wajib diisi.');
  const tarif = num($('st-tarif').value);
  if ($('st-tarif').value === '' || tarif < 0 || tarif > 100) return tandaiSalah($('st-tarif'), 'Tarif pajak 0 sampai 100.');
  const tempo = num($('st-tempo').value);
  if (tempo < 1 || tempo > 365) return tandaiSalah($('st-tempo'), 'Jatuh tempo 1 sampai 365 hari.');
  const batasJam = num($('st-batas-jam').value);
  if (batasJam < 1 || batasJam > 24) return tandaiSalah($('st-batas-jam'), 'Batas jam kerja 1 sampai 24 jam.');
  const yt = function (id) { return $(id).checked ? 'Ya' : 'Tidak'; };
  const qris = $('st-qris').value.replace(/[\r\n\t]+/g, '').trim();
  if (qris && !cekQris(qris).ok) return tandaiSalah($('st-qris'), cekQris(qris).pesan);
  const data = {
    NamaToko: $('st-nama').value.trim(), Alamat: $('st-alamat').value.trim(), Telepon: $('st-telepon').value.trim(), UrlAplikasi: $('st-url').value.trim(), CatatanStruk: $('st-struk').value.trim(),
    JenisPajak: $('st-jenis').value, TarifPajak: tarif, HargaTermasukPajak: yt('st-termasuk'), KosongkanMejaOtomatis: yt('st-kosongkan'), PesanDariQR: yt('st-qr'),
    TampilkanFoto: yt('st-foto'), TampilkanHarga: yt('st-harga'), JatuhTempoKasbonHari: tempo, KunciTransaksiSaatTutup: yt('st-kunci'), BatasJamKerja: batasJam, JamBuka: $('st-jam-buka').value || '08:00', JamTutup: $('st-jam-tutup').value || '22:00',
    QrisStatis: qris
  };
  tombolMuat($('btn-toko-simpan'), true);
  panggil('simpanPengaturan', data).then(function (p) { S.pengaturan = p; if (p.UrlAplikasi) S.urlApp = p.UrlAplikasi; simpanCache(); infoQrisPengaturan(); tokoBelumSimpan(false); toast('Pengaturan disimpan.', 'sukses'); segarkanStatusOps(); }).catch(gagal).finally(function () { tombolMuat($('btn-toko-simpan'), false); });
});
// Penanda "ada perubahan yang belum disimpan" di bar simpan Pengaturan
function tokoBelumSimpan(ya) {
  const el = $('bar-toko');
  el.classList.toggle('ps-ubah', !!ya);
  el.querySelector('.ps-tanda use').setAttribute('href', ya ? '#i-awas' : '#i-cek');
  $('st-belum').innerHTML = ya ? '<span class="panjang">Ada perubahan belum disimpan</span><span class="pendek">Belum disimpan</span>' : '<span class="panjang">Semua pengaturan tersimpan</span><span class="pendek">Tersimpan</span>';
  $('st-belum-sub').textContent = ya ? 'Tekan Simpan pengaturan agar perubahan berlaku.' : 'Ubah isian di halaman ini, lalu simpan sekaligus di sini.';
}
['input', 'change'].forEach(function (ev) {
  $('form-toko').addEventListener(ev, function (e) { if (e.target.id && e.target.id.indexOf('st-') === 0) tokoBelumSimpan(true); });
});
// QRIS toko di Pengaturan: periksa kode, baca dari foto, uji tampilan
function infoQrisPengaturan() {
  const v = $('st-qris').value.replace(/[\r\n\t]+/g, '').trim();
  const el = $('st-qris-info'), st = $('st-qris-status');
  if (!v) { el.hidden = true; st.className = 'badge badge-abu'; st.textContent = 'Belum diisi'; $('btn-qris-uji').disabled = true; return; }
  const c = cekQris(v);
  el.hidden = false;
  el.className = 'qris-info ' + (c.ok ? 'qris-info-ok' : 'qris-info-salah');
  el.innerHTML = c.ok ? '<svg class="ikon"><use href="#i-cek"/></svg><span>Kode valid: <b>' + esc(c.nama) + '</b>' + (c.kota ? ' · ' + esc(c.kota) : '') + (c.nmid ? ' · NMID ' + esc(c.nmid) : '') + (c.statis ? '' : ' · (kode dinamis, nominal lama akan diganti)') + '</span>'
    : '<svg class="ikon"><use href="#i-awas"/></svg><span>' + esc(c.pesan) + '</span>';
  const tersimpan = (S.pengaturan.QrisStatis || '') === v;
  st.className = 'badge ' + (c.ok ? (tersimpan ? 'badge-hijau' : 'badge-kuning') : 'badge-merah');
  st.textContent = c.ok ? (tersimpan ? 'Aktif' : 'Belum disimpan') : 'Tidak valid';
  $('btn-qris-uji').disabled = !c.ok;
}
$('st-qris').addEventListener('input', infoQrisPengaturan);
$('st-qris-foto').addEventListener('change', function () {
  const f = this.files && this.files[0];
  this.value = '';
  if (!f) return;
  if (!('BarcodeDetector' in window)) { toast('Browser ini belum bisa membaca QR dari foto. Buka Pengaturan di Chrome HP Android, atau tempel kode QRIS-nya.', 'error'); return; }
  let det;
  try { det = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { toast('Pembaca QR tidak tersedia di browser ini. Tempel kode QRIS-nya.', 'error'); return; }
  createImageBitmap(f).then(function (img) { return det.detect(img); }).then(function (hasil) {
    const k = (hasil || []).map(function (h) { return h.rawValue; }).filter(function (t) { return /^000201/.test(t); })[0];
    if (!k) { toast('QRIS tidak terbaca di foto. Foto lebih dekat, lurus, dan tidak silau.', 'error'); return; }
    $('st-qris').value = k; tokoBelumSimpan(true);
    infoQrisPengaturan();
    toast(cekQris(k).ok ? 'Kode QRIS terbaca. Tekan Simpan pengaturan.' : cekQris(k).pesan, cekQris(k).ok ? 'sukses' : 'error');
  }).catch(function () { toast('Foto tidak bisa dibaca. Coba foto lain atau tempel kodenya.', 'error'); });
});
$('btn-qris-uji').addEventListener('click', function () {
  bukaQris({ kode: $('st-qris').value.replace(/[\r\n\t]+/g, '').trim(), nominal: 1000, ket: 'Uji coba — scan dan bayar Rp 1.000 untuk memastikan dana masuk ke rekening toko.' });
});
$('m13').addEventListener('click', function (e) {
  const b = e.target.closest('[data-aksi]');
  if (!b) return;
  const id = b.getAttribute('data-id'), a = b.getAttribute('data-aksi');
  if (a === 'ubah-diskon') bukaDiskon(S.peta.diskon[id]);
  if (a === 'hapus-diskon') HALAMAN.m13.hapus('hapusDiskon', id, 'diskon', 'Diskon');
  if (a === 'ubah-area') bukaArea(S.peta.area[id]);
  if (a === 'hapus-area') HALAMAN.m13.hapus('hapusArea', id, 'area', 'Area');
  if (a === 'ubah-meja') bukaMeja(S.peta.meja[id]);
  if (a === 'hapus-meja') HALAMAN.m13.hapus('hapusMeja', id, 'meja', 'Meja');
  if (a === 'ubah-pengguna') bukaPengguna(AT.pengguna.filter(function (u) { return u.ID === id; })[0]);
  if (a === 'hapus-pengguna') HALAMAN.m13.hapus('hapusPengguna', id, 'pengguna', 'Pengguna');
});
$('btn-diskon-tambah').addEventListener('click', function () { bukaDiskon(null); });
$('btn-area-tambah').addEventListener('click', function () { bukaArea(null); });
$('btn-meja-tambah').addEventListener('click', function () { bukaMeja(null); });
$('btn-pengguna-tambah').addEventListener('click', function () { bukaPengguna(null); });
function bukaDiskon(d) {
  $('form-diskon').reset();
  $('ds-judul').textContent = d ? 'Ubah diskon' : 'Diskon baru';
  $('ds-id').value = d ? d.ID : '';
  $('ds-nama').value = d ? d.NamaDiskon : '';
  $('ds-jenis').value = d ? d.Jenis : 'Persen';
  $('ds-nilai').value = d ? d.Nilai : '';
  $('ds-berlaku').value = d ? d.BerlakuUntuk : 'Semua';
  isiSelect($('ds-kategori'), (S.master.kategori || []).map(function (k) { return { v: k.ID, t: k.NamaKategori }; }), '— Pilih kategori —', d ? d.KategoriID : '');
  $('ds-mulai').value = d ? d.JamMulai : '';
  $('ds-selesai').value = d ? d.JamSelesai : '';
  $('ds-status').value = d ? d.Status : 'Aktif';
  $('ds-kategori-wrap').hidden = $('ds-berlaku').value !== 'Kategori';
  bukaModal('modal-diskon');
}
$('ds-berlaku').addEventListener('change', function () { $('ds-kategori-wrap').hidden = this.value !== 'Kategori'; });
$('form-diskon').addEventListener('submit', function (e) {
  e.preventDefault();
  if (!$('ds-nama').value.trim()) return tandaiSalah($('ds-nama'), 'Nama diskon wajib diisi.');
  const nilai = num($('ds-nilai').value);
  if (!(nilai > 0)) return tandaiSalah($('ds-nilai'), 'Isi nilai diskon.');
  if ($('ds-jenis').value === 'Persen' && nilai > 100) return tandaiSalah($('ds-nilai'), 'Persen maksimal 100.');
  if ($('ds-berlaku').value === 'Kategori' && !$('ds-kategori').value) return tandaiSalah($('ds-kategori'), 'Pilih kategori.');
  if (!!$('ds-mulai').value !== !!$('ds-selesai').value) return tandaiSalah($('ds-selesai'), 'Isi jam mulai dan selesai, atau kosongkan keduanya.');
  if ($('ds-mulai').value && $('ds-mulai').value >= $('ds-selesai').value) return tandaiSalah($('ds-selesai'), 'Jam selesai harus setelah jam mulai.');
  const data = { ID: $('ds-id').value, NamaDiskon: $('ds-nama').value.trim(), Jenis: $('ds-jenis').value, Nilai: nilai, BerlakuUntuk: $('ds-berlaku').value, KategoriID: $('ds-kategori').value, JamMulai: $('ds-mulai').value, JamSelesai: $('ds-selesai').value, Status: $('ds-status').value };
  tombolMuat($('btn-ds-simpan'), true);
  panggil('simpanDiskon', data).then(function (d) { gantiBaris(S.master.diskon, d); bangunPeta(); simpanCache(); tutupModal('modal-diskon'); HALAMAN.m13.render(); toast('Diskon disimpan.', 'sukses'); })
    .catch(gagal).finally(function () { tombolMuat($('btn-ds-simpan'), false); });
});
function bukaArea(a) {
  $('form-area').reset();
  $('ar-judul').textContent = a ? 'Ubah area' : 'Area baru';
  $('ar-id').value = a ? a.ID : '';
  $('ar-nama').value = a ? a.NamaArea : '';
  $('ar-urutan').value = a ? a.Urutan : (S.master.area || []).length + 1;
  bukaModal('modal-area');
}
$('form-area').addEventListener('submit', function (e) {
  e.preventDefault();
  if (!$('ar-nama').value.trim()) return tandaiSalah($('ar-nama'), 'Nama area wajib diisi.');
  tombolMuat($('btn-ar-simpan'), true);
  panggil('simpanArea', { ID: $('ar-id').value, NamaArea: $('ar-nama').value.trim(), Urutan: $('ar-urutan').value }).then(function (a) {
    gantiBaris(S.master.area, a); bangunPeta(); simpanCache(); tutupModal('modal-area'); HALAMAN.m13.render(); toast('Area disimpan.', 'sukses');
  }).catch(gagal).finally(function () { tombolMuat($('btn-ar-simpan'), false); });
});
function bukaMeja(m, pos) {
  $('form-meja').reset();
  $('mj-judul').textContent = m ? 'Ubah meja ' + m.NomorMeja : 'Meja baru';
  $('mj-id').value = m ? m.ID : '';
  isiSelect($('mj-area'), (S.master.area || []).map(function (a) { return { v: a.ID, t: a.NamaArea }; }), '— Pilih area —', m ? m.AreaID : (MJ.area !== 'Semua' ? MJ.area : ''));
  const u = ukuranMeja(m || { Bentuk: 'Kotak', Kapasitas: 4 });
  $('mj-nomor').value = m ? m.NomorMeja : '';
  $('mj-kapasitas').value = m ? m.Kapasitas : 4;
  $('mj-bentuk').value = u.b;
  $('mj-kursi').value = u.kursi;
  $('mj-lebar').value = u.w;
  $('mj-tinggi').value = u.h;
  $('mj-sudut').value = u.sudut;
  $('mj-rotasi').value = pos ? pos.r : u.rot;
  $('mj-x').value = pos ? pos.x : (m ? num(m.PosisiX) : 50);
  $('mj-y').value = pos ? pos.y : (m ? num(m.PosisiY) : 50);
  bukaModal('modal-meja');
  pratinjauMeja();
}
function dataFormMeja() {
  return { Bentuk: $('mj-bentuk').value, Kursi: $('mj-kursi').value, Kapasitas: $('mj-kapasitas').value, Lebar: $('mj-lebar').value, Tinggi: $('mj-tinggi').value, Sudut: $('mj-sudut').value, Rotasi: $('mj-rotasi').value };
}
function pratinjauMeja() {
  const u = ukuranMeja(dataFormMeja());
  const bulat = u.b === 'Bulat';
  $('mj-sudut-wrap').hidden = bulat;
  $('mj-sudut-nilai').textContent = u.sudut <= 0 ? '· sudut tajam' : u.sudut >= 50 ? '· ujung bulat penuh' : '· ' + u.sudut + '%';
  const kotak = $('mj-pratinjau');
  const lebarKotak = kotak.clientWidth || 300, tinggiKotak = kotak.clientHeight || 280;
  const skala = Math.min(1, (Math.min(lebarKotak, tinggiKotak) - 16) / (Math.sqrt(u.w * u.w + u.h * u.h) + 70));
  kotak.innerHTML = '<div class="pratinjau-skala" style="transform:scale(' + skala.toFixed(3) + ')"><div class="meja meja-' + u.b.toLowerCase() + ' st-kosong" style="' + gayaMeja(u, 50, 50) + '">' +
    isiMeja(u, '<span class="meja-no">' + esc($('mj-nomor').value.trim() || '00') + '</span><span class="meja-info">' + (u.kursi === 'Tanpa' ? 'Tanpa kursi' : u.n + ' kursi') + '</span>') + '</div></div>';
}
$('form-meja').addEventListener('input', function (e) { if (e.target.id !== 'mj-bentuk') pratinjauMeja(); });
$('mj-bentuk').addEventListener('change', function () {
  const d = BENTUK_MEJA[this.value] || BENTUK_MEJA.Kotak;
  const kap = num($('mj-kapasitas').value) || 4;
  const besar = kap > 4 ? 1.3 : 1;
  if (this.value === 'Panjang') { $('mj-lebar').value = Math.min(320, Math.max(160, Math.ceil(kap / 2) * 55)); $('mj-tinggi').value = 90; }
  else if (this.value === 'Kapsul') { $('mj-lebar').value = Math.min(320, Math.max(150, Math.ceil(kap / 2) * 55)); $('mj-tinggi').value = 80; }
  else { $('mj-lebar').value = Math.round(d[0] * besar / 5) * 5; $('mj-tinggi').value = Math.round(d[1] * besar / 5) * 5; }
  $('mj-sudut').value = d[2];
  pratinjauMeja();
});
function putarForm(d) {
  $('mj-rotasi').value = ((num($('mj-rotasi').value) + d) % 360 + 360) % 360;
  pratinjauMeja();
}
$('btn-mj-putar-kiri').addEventListener('click', function () { putarForm(-15); });
$('btn-mj-putar-kanan').addEventListener('click', function () { putarForm(15); });
$('form-meja').addEventListener('submit', function (e) {
  e.preventDefault();
  if (!$('mj-nomor').value.trim()) return tandaiSalah($('mj-nomor'), 'Nomor meja wajib diisi.');
  if (!$('mj-area').value) return tandaiSalah($('mj-area'), 'Pilih area.');
  const kap = num($('mj-kapasitas').value);
  if (kap < 1 || kap > 50) return tandaiSalah($('mj-kapasitas'), 'Jumlah kursi 1 sampai 50.');
  const lebar = num($('mj-lebar').value), tinggi = num($('mj-tinggi').value);
  if (lebar < 50 || lebar > 320) return tandaiSalah($('mj-lebar'), 'Lebar 50 sampai 320 px.');
  if (tinggi < 50 || tinggi > 320) return tandaiSalah($('mj-tinggi'), 'Tinggi 50 sampai 320 px.');
  const rot = ((Math.round(num($('mj-rotasi').value)) % 360) + 360) % 360;
  const x = num($('mj-x').value), y = num($('mj-y').value);
  if ($('mj-x').value === '' || x < 0 || x > 100) return tandaiSalah($('mj-x'), 'Posisi 0 sampai 100.');
  if ($('mj-y').value === '' || y < 0 || y > 100) return tandaiSalah($('mj-y'), 'Posisi 0 sampai 100.');
  tombolMuat($('btn-mj-simpan'), true);
  panggil('simpanMeja', {
    ID: $('mj-id').value, NomorMeja: $('mj-nomor').value.trim(), AreaID: $('mj-area').value, Kapasitas: kap, Bentuk: $('mj-bentuk').value, PosisiX: x, PosisiY: y,
    Lebar: lebar, Tinggi: tinggi, Rotasi: rot, Sudut: num($('mj-sudut').value), Kursi: $('mj-kursi').value
  }).then(function (m) {
    gantiBaris(S.master.meja, m); bangunPeta(); simpanCache(); tutupModal('modal-meja');
    delete MJ.posisi[m.ID];
    if (S.menu === 'm3') HALAMAN.m3.render(); else HALAMAN.m13.render();
    toast('Meja ' + m.NomorMeja + ' disimpan.', 'sukses');
  }).catch(gagal).finally(function () { tombolMuat($('btn-mj-simpan'), false); });
});
function bukaPengguna(u) {
  $('form-pengguna').reset();
  $('pg-judul').textContent = u ? 'Ubah pengguna' : 'Pengguna baru';
  $('pg-id').value = u ? u.ID : '';
  $('pg-username').value = u ? u.Username : '';
  $('pg-nama').value = u ? u.NamaLengkap : '';
  $('pg-role').value = u ? u.Role : 'Kasir';
  $('pg-status').value = u ? u.Status : 'Aktif';
  $('pg-pass-hint').textContent = (u ? 'Kosongkan jika tidak ingin mengganti password. ' : '') + 'Minimal 8 karakter, huruf & angka. Password ini sementara: pemilik akun wajib menggantinya saat login.';
  $('pg-pin').value = '';
  $('pg-pin-hapus').checked = false;
  $('pg-pin-wrap').setAttribute('data-ada', u && u.AdaPIN ? 'ya' : '');
  aturPinPengguna();
  bukaModal('modal-pengguna');
}
function aturPinPengguna() {
  const atasan = $('pg-role').value === 'Admin' || $('pg-role').value === 'Owner';
  const ada = $('pg-pin-wrap').getAttribute('data-ada') === 'ya';
  $('pg-pin-wrap').hidden = !atasan;
  $('pg-pin-hapus-wrap').hidden = !ada;
  $('pg-pin-hint').textContent = (ada ? 'PIN sudah diatur — kosongkan bila tidak ingin mengganti. ' : 'Belum ada PIN. ') + 'Dipakai menyetujui pembatalan item/pesanan yang sudah ke dapur dan refund oleh Kasir.';
}
$('pg-role').addEventListener('change', aturPinPengguna);
$('pg-pin').addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 6); });
$('form-pengguna').addEventListener('submit', function (e) {
  e.preventDefault();
  const un = $('pg-username').value.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(un)) return tandaiSalah($('pg-username'), 'Username 3-30 karakter: huruf kecil, angka, titik, garis bawah, atau strip.');
  if (!$('pg-nama').value.trim()) return tandaiSalah($('pg-nama'), 'Nama lengkap wajib diisi.');
  const pw = $('pg-password').value;
  if (!$('pg-id').value && !pw) return tandaiSalah($('pg-password'), 'Password wajib diisi untuk pengguna baru.');
  if (pw && syaratPassword(pw)) return tandaiSalah($('pg-password'), syaratPassword(pw));
  const pin = $('pg-pin-wrap').hidden ? '' : $('pg-pin').value.trim();
  if (pin && !/^\d{6}$/.test(pin)) return tandaiSalah($('pg-pin'), 'PIN harus 6 angka.');
  tombolMuat($('btn-pg-simpan'), true);
  panggil('simpanPengguna', { ID: $('pg-id').value, Username: un, NamaLengkap: $('pg-nama').value.trim(), Role: $('pg-role').value, Status: $('pg-status').value, Password: pw,
    PIN: pin, HapusPIN: !$('pg-pin-wrap').hidden && $('pg-pin-hapus').checked && !pin }).then(function (u) {
    gantiBaris(AT.pengguna, u); tutupModal('modal-pengguna'); HALAMAN.m13.render(); toast('Pengguna disimpan.', 'sukses');
  }).catch(gagal).finally(function () { tombolMuat($('btn-pg-simpan'), false); });
});
// ===== AKHIR BLOK: M13_PENGATURAN =====


// ===== BLOK: M14_OPERASIONAL =====
// Status cafe (buka/tutup), shift karyawan, rekap jam kerja, peringkat, riwayat & jejak audit.
// Semua keputusan (izin, kunci transaksi, validasi waktu) tetap diputuskan server; halaman ini hanya menampilkan.
const OPS = { data: null, tab: 'jam' };
function adminKah() { return !!S.pengguna && (S.pengguna.role === 'Admin' || S.pengguna.role === 'Owner'); }
function detikSejak(s) { const d = keDate(s); return d ? Math.max(0, Math.floor((kini() - d) / 1000)) : 0; }
function jamMenitDetik(det) { det = Math.max(0, Math.floor(det)); return pad(Math.floor(det / 3600)) + ':' + pad(Math.floor(det % 3600 / 60)) + ':' + pad(det % 60); }
function jamMenitPendek(det) { const m = Math.floor(det / 60); return Math.floor(m / 60) + 'j ' + pad(m % 60) + 'm'; }
function fmtDurasiMenit(m) {
  m = Math.max(0, Math.round(num(m)));
  const j = Math.floor(m / 60), s = m % 60;
  return j ? j + ' jam' + (s ? ' ' + s + ' mnt' : '') : s + ' mnt';
}
function jamDesimal(m) { return Math.round(num(m) / 60 * 10) / 10; }
function fmtJamAngka(m) { return String(jamDesimal(m)).replace('.', ',') + ' jam'; }
function fmtJamWit(s) { return s ? fmtJam(s).replace(':', '.') + ' WIT' : '-'; }

// ---------- Status global: chip di topbar, banner kunci transaksi, timer ----------
function terapkanOps(o) {
  if (!o) return;
  S.ops = o;
  if (o.waktuServer) S.selisih = keDate(o.waktuServer) - Date.now();
  renderOpsGlobal();
  if (S.menu === 'm14') HALAMAN.m14.renderStatus();
}
function segarkanStatusOps() {
  if (!S.token || !navigator.onLine) return Promise.resolve();
  return panggil('statusOperasional').then(terapkanOps).catch(function () { /* coba lagi nanti */ });
}
function renderOpsGlobal() {
  const o = S.ops;
  if (!o || !S.pengguna) return;
  const bisaCafe = boleh('m14');
  $('status-cafe').hidden = !bisaCafe;
  $('status-cafe').classList.toggle('cafe-buka', !!o.periode);
  $('btn-shift').hidden = false;
  $('btn-shift').classList.toggle('shift-jalan', !!o.shift);
  const tutup = bisaCafe && o.kunci && !o.periode && S.menu !== 'm14';
  $('banner-tutup').hidden = !tutup;
  if (tutup) {
    const ulang = !!o.ditutupHariIni, bisa = o.izin.buka && (!ulang || o.bukaKembali);
    $('btn-banner-buka').hidden = !bisa;
    $('btn-banner-buka').textContent = ulang ? 'Buka kembali' : 'Buka Cafe';
    $('banner-tutup-teks').textContent = ulang
      ? 'Cafe sudah ditutup pukul ' + fmtJamWit(o.ditutupHariIni.Selesai) + ' oleh ' + o.ditutupHariIni.DitutupOleh + '. Transaksi dikunci.' + (bisa ? ' Buka kembali bila masih ada tamu; tetap tercatat di hari yang sama sampai tutup buku 00.01 WIT.' : ' Minta Kasir/Admin yang berizin membuka kembali.')
      : 'Cafe sedang tutup. Transaksi penjualan dikunci sampai cafe dibuka.' + (o.izin.buka ? '' : ' Minta Admin/Owner membuka cafe.');
  }
  detakOps();
}
function detakOps() {
  const o = S.ops;
  if (!o || !S.token) return;
  $('teks-cafe').textContent = o.periode ? 'Buka ' + jamMenitPendek(detikSejak(o.periode.Mulai)) : 'Tutup';
  $('teks-shift').textContent = o.shift ? 'Shift ' + jamMenitDetik(detikSejak(o.shift.Mulai)).slice(0, 5) : 'Mulai shift';
  const dShift = o.shift ? jamMenitDetik(detikSejak(o.shift.Mulai)) : '00:00:00';
  if (!$('modal-shift').hidden) $('shift-timer').textContent = dShift;
  if (S.menu === 'm14') {
    $('ops-timer').textContent = o.periode ? jamMenitDetik(detikSejak(o.periode.Mulai)) : jamMenitDetik(num(o.menitHariIni) * 60);
    $('ops-shift-timer').textContent = dShift;
  }
}
setInterval(detakOps, 1000);

// Dipakai sebelum transaksi: saat offline dan cafe diketahui tutup, transaksi tidak disimpan ke antrean
function cafeSiapTransaksi() {
  const o = S.ops;
  if (!o || !o.kunci || o.periode) return true;
  if (!(S.offline || !navigator.onLine)) return true; // online: server yang memutuskan
  toast('Cafe sedang tutup. Transaksi tidak bisa dicatat sampai cafe dibuka.', 'error');
  return false;
}
function gagalOps(e) {
  gagal(e);
  segarkanStatusOps();
}

// ---------- Aksi buka/tutup cafe ----------
function aksiBukaCafe(btn) {
  const o = S.ops || {};
  if (o.periode) { toast('Cafe sudah dibuka.', 'info'); return; }
  const ulang = !!o.ditutupHariIni;
  if (ulang && !o.bukaKembali) { toast('Anda belum diberi izin membuka cafe. Hubungi Admin/Owner.', 'error'); return; }
  if (!o.izin || !o.izin.buka) { toast('Anda belum diberi izin membuka cafe. Hubungi Admin/Owner.', 'error'); return; }
  // Buka normal langsung tercatat; buka kembali wajib konfirmasi + alasan (jejak audit)
  const langkah = ulang ? konfirmasi({
    judul: 'Buka kembali cafe?',
    pesan: 'Cafe sudah ditutup pukul ' + fmtJamWit(o.ditutupHariIni.Selesai) + ' oleh ' + o.ditutupHariIni.DitutupOleh + '. Membuka kembali membuat periode lanjutan yang tetap tercatat di hari yang sama (tutup buku 00.01 WIT). Rekap dan riwayat penutupan sebelumnya tetap disimpan.',
    ya: 'Buka kembali', bahaya: false, input: { label: 'Alasan membuka kembali', wajib: true }
  }) : Promise.resolve(true);
  langkah.then(function (r) {
    if (!r) return;
    tombolMuat(btn, true);
    panggil('bukaCafe', { kodeOp: uuid(), alasan: typeof r === 'string' ? r : '' }).then(function (st) {
      terapkanOps(st);
      toast((ulang ? 'Cafe dibuka kembali' : 'Cafe dibuka') + ' pukul ' + fmtJamWit(st.periode.Mulai) + '.', 'sukses');
      if (S.menu === 'm14') HALAMAN.m14.muat(true);
    }).catch(gagalOps).finally(function () { tombolMuat(btn, false); });
  });
}
function aksiTutupCafe(btn) {
  const o = S.ops || {};
  if (!o.periode) { toast('Cafe sudah dalam keadaan tutup.', 'info'); return; }
  const terbuka = (S.pesananAktif || []).length;
  konfirmasi({
    judul: 'Tutup operasional cafe?',
    pesan: 'Apakah Anda yakin ingin menutup operasional cafe? Tindakan ini akan mengakhiri periode operasional dan membuat rekapitulasi transaksi.' +
      (terbuka ? ' Masih ada ' + terbuka + ' pesanan belum dibayar; pembayarannya nanti masuk ke periode berikutnya.' : '') +
      (o.kas ? ' Laci kas ' + o.kas.NoSesi + ' masih terbuka: sebaiknya tutup & hitung kas dulu agar selisih tercatat.' : '') +
      ' Bila masih ada tamu sebelum tutup buku 00.01 WIT, cafe bisa dibuka kembali dan transaksinya tetap tercatat di hari ini.',
    ya: 'Tutup Cafe'
  }).then(function (ya) {
    if (!ya) return;
    tombolMuat(btn, true);
    panggil('tutupCafe', { kodeOp: uuid() }).then(function (st) {
      terapkanOps(st);
      toast('Cafe ditutup. Durasi operasional ' + fmtDurasiMenit(st.rekapTutup.DurasiMenit) + '.', 'sukses');
      tampilRekap(st.rekapTutup);
      if (S.menu === 'm14') HALAMAN.m14.muat(true);
    }).catch(gagalOps).finally(function () { tombolMuat(btn, false); });
  });
}
function tampilRekap(r) {
  if (!r) return;
  const baris = function (k, v, kelas) { return '<div class="rk-baris' + (kelas ? ' ' + kelas : '') + '"><span>' + esc(k) + '</span><strong class="angka">' + esc(v) + '</strong></div>'; };
  const metode = Object.keys(r.perMetode || {}).map(function (k) { return baris(LABEL_METODE[k] || k, rp(r.perMetode[k]), 'rk-sub'); }).join('');
  $('rk-judul').textContent = 'Rekap ' + (r.NoPeriode || 'periode');
  $('rk-isi').innerHTML = '<p class="teks-redup teks-kecil">' + esc(fmtTanggal(r.Mulai, true)) + ' · ' + esc(fmtJamWit(r.Mulai)) + ' – ' + esc(r.Selesai ? fmtJamWit(r.Selesai) : 'sekarang') + '</p>' +
    baris('Durasi operasional', fmtDurasiMenit(r.DurasiMenit)) + baris('Transaksi lunas', ribu(r.transaksi)) + baris('Omzet (tanpa pajak)', rp(r.omzet)) +
    baris('Pajak terkumpul', rp(r.pajak)) + baris('Modal (HPP)', rp(r.hpp)) + baris('Laba kotor', rp(r.labaKotor), 'rk-tebal') +
    baris('Pembayaran diterima', rp(r.pembayaran)) + metode + baris('Pengeluaran', rp(r.pengeluaran)) +
    (r.pesananTerbuka ? '<p class="catatan-kuning">' + r.pesananTerbuka + ' pesanan masih terbuka saat ditutup.</p>' : '');
  OPS.rekapCetak = r;
  OPS.cetakTeks = null;
  $('btn-rk-unduh').hidden = false;
  $('rk-unduh-pilih').hidden = true;
  bukaModal('modal-rekap');
}
function barisRekapPeriode(r, W) {
  const kk = function (a, b) { a = String(a); b = String(b); const sp = W - a.length - b.length; return sp >= 1 ? a + new Array(sp + 1).join(' ') + b : a + '\n' + b; };
  const garis = new Array(W + 1).join('-');
  const o = [GAYA_JUDUL + String(S.pengaturan.NamaToko || 'Garasi Morasa').toUpperCase(), GAYA_TEBAL + 'REKAP ' + (r.NoPeriode || 'PERIODE'), garis,
    kk('Buka', fmtWaktu(r.Mulai)), kk('Tutup', r.Selesai ? fmtWaktu(r.Selesai) : 'sekarang'), kk('Durasi', fmtDurasiMenit(r.DurasiMenit)), garis,
    kk('Transaksi lunas', ribu(r.transaksi)), kk('Omzet', ribu(r.omzet)), kk('Pajak', ribu(r.pajak)), kk('Modal (HPP)', ribu(r.hpp)), GAYA_TEBAL + kk('Laba kotor', ribu(r.labaKotor)), garis,
    kk('Pembayaran', ribu(r.pembayaran))];
  Object.keys(r.perMetode || {}).forEach(function (k) { o.push(kk('  ' + (LABEL_METODE[k] || k), ribu(r.perMetode[k]))); });
  o.push(kk('Pengeluaran', ribu(r.pengeluaran)));
  if (r.pesananTerbuka) o.push(garis, r.pesananTerbuka + ' pesanan masih terbuka.');
  return o;
}
$('btn-rk-cetak').addEventListener('click', function () {
  const r = OPS.rekapCetak;
  if (PR.jenis !== 'browser' && (r || OPS.cetakTeks)) {
    const baris = r ? barisRekapPeriode(r, lebarKolom()) : OPS.cetakTeks(lebarKolom());
    cetakBarisThermal(baris).then(function () { toast('Dikirim ke printer.', 'sukses'); }).catch(function (e) { toast('Printer: ' + e.message, 'error'); });
    return;
  }
  if (!r) {
    if (OPS.cetakTeks) cetakTeksBrowser(OPS.cetakTeks(32));
    return;
  }
  cetak('<div class="cl-kepala"><img class="cl-logo" src="' + logoSrc() + '" alt=""><div><strong>' + esc(S.pengaturan.NamaToko || 'Garasi Morasa') + '</strong><span>Coffee &amp; Roastery</span></div></div>' +
    '<h1 class="cl-judul">Rekap ' + esc(r.NoPeriode || 'periode') + '</h1>' + $('rk-isi').innerHTML, 'cetak-a4 cetak-laporan');
});

// ---------- Shift saya ----------
function aksiShift(btn) {
  const o = S.ops || {};
  if (!o.shift) {
    tombolMuat(btn, true);
    panggil('mulaiShift', { kodeOp: uuid() }).then(function (st) {
      terapkanOps(st);
      toast('Shift dimulai pukul ' + fmtJamWit(st.shift.Mulai) + '.', 'sukses');
      tutupModal('modal-shift');
      if (S.menu === 'm14') HALAMAN.m14.muat(true);
    }).catch(gagalOps).finally(function () { tombolMuat(btn, false); });
    return;
  }
  const laciSaya = o.kas && o.kas.DibukaOlehID === S.pengguna.id;
  const cekLaci = laciSaya ? konfirmasi({ judul: 'Laci kas masih terbuka', pesan: 'Laci kas ' + o.kas.NoSesi + ' yang Anda buka belum ditutup. Sebaiknya hitung & tutup kas dulu sebelum selesai shift, agar selisih (bila ada) tercatat atas shift Anda.', ya: 'Hitung kas dulu', tidak: 'Lanjut tanpa hitung', bahaya: false })
    : Promise.resolve(null);
  cekLaci.then(function (hitung) {
    if (hitung) {
      tutupModal('modal-shift');
      const lanjut = function () { if (KS.data && KS.data.aktif) bukaTutupKas(); };
      if (S.menu !== 'm14') buka('m14');
      muatKas().then(lanjut);
      return null;
    }
    return konfirmasi({ judul: 'Selesaikan shift?', pesan: 'Durasi kerja ' + fmtDurasiMenit(detikSejak(o.shift.Mulai) / 60) + ' akan disimpan atas nama ' + S.pengguna.nama + '.', ya: 'Selesai Shift', bahaya: false });
  }).then(function (ya) {
    if (!ya) return;
    tombolMuat(btn, true);
    panggil('selesaiShift', { kodeOp: uuid(), catatan: $('modal-shift').hidden ? '' : $('shift-catatan').value.trim() }).then(function (st) {
      terapkanOps(st);
      toast('Shift selesai. Total kerja ' + fmtDurasiMenit(st.shiftSelesai.DurasiMenit) + '.', 'sukses');
      $('shift-catatan').value = '';
      tutupModal('modal-shift');
      if (S.menu === 'm14') HALAMAN.m14.muat(true);
    }).catch(gagalOps).finally(function () { tombolMuat(btn, false); });
  });
}
function bukaModalShift() {
  const o = S.ops || {};
  $('shift-nama').textContent = S.pengguna.nama + ' · ' + S.pengguna.role;
  $('shift-info').textContent = o.shift ? 'Mulai ' + fmtTanggal(o.shift.Mulai) + ', ' + fmtJamWit(o.shift.Mulai) + '. Tekan Selesai Shift saat berhenti bekerja.' : 'Belum ada shift berjalan. Jam kerja dihitung dari Mulai Shift sampai Selesai Shift.';
  $('shift-catatan-wrap').hidden = !o.shift;
  $('btn-shift-aksi').textContent = o.shift ? 'Selesai Shift' : 'Mulai Shift';
  $('btn-shift-aksi').className = 'tombol ' + (o.shift ? 'tombol-bahaya' : 'tombol-utama');
  detakOps();
  bukaModal('modal-shift');
}
$('btn-shift').addEventListener('click', bukaModalShift);
$('btn-shift-aksi').addEventListener('click', function () { aksiShift(this); });
$('status-cafe').addEventListener('click', function () { buka('m14'); });
$('btn-banner-buka').addEventListener('click', function () { aksiBukaCafe(this); });

// ---------- Kas laci: rekonsiliasi kas per shift ----------
// Satu laci kas per cafe: dibuka dengan modal awal, ditutup dengan menghitung uang fisik → selisih tercatat.
// Kasir menghitung tanpa melihat angka "seharusnya" (hitung buta); Admin/Owner melihat semua angka.
const KS = { data: null, jenis: 'Keluar' };
const PECAHAN = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100];
function bolehKas() { return !!S.pengguna && boleh('m4') && S.pengguna.role !== 'Dapur'; }
function muatKas() {
  if (!bolehKas() || !navigator.onLine) return Promise.resolve();
  return panggil('statusKas').then(function (d) { KS.data = d; renderKas(); }).catch(function () { /* dicoba lagi saat halaman dibuka */ });
}
function kelasSelisih(n) { return n > 0 ? 'selisih-plus' : n < 0 ? 'selisih-minus' : 'selisih-nol'; }
function teksSelisih(n) { return n === 0 ? 'Pas' : (n > 0 ? '+' : '−') + rp(Math.abs(n)).replace('Rp ', 'Rp '); }
function renderKas() {
  const el = $('ops-kas');
  if (!el) return;
  el.hidden = !bolehKas();
  if (el.hidden) return;
  const d = KS.data, a = d && d.aktif;
  const kr = function (k, v, kelas) { return '<div class="kr' + (kelas ? ' ' + kelas : '') + '"><span>' + esc(k) + '</span><strong>' + esc(v) + '</strong></div>'; };
  $('ops-kas-badge').className = 'badge ' + (a ? 'badge-st-terisi' : 'badge-st-kosong');
  $('ops-kas-badge').textContent = a ? 'Terbuka' : 'Tertutup';
  $('btn-kas-mutasi').hidden = !a;
  const btn = $('btn-kas-aksi');
  btn.className = 'tombol ' + (a ? 'tombol-bahaya' : 'tombol-utama');
  btn.lastChild.textContent = a ? 'Tutup kas' : 'Buka laci kas';
  if (!d) { $('ops-kas-angka').textContent = '–'; $('ops-kas-rinci').innerHTML = ''; return; }
  if (!a) {
    $('ops-kas-label').textContent = 'Penutupan terakhir';
    $('ops-kas-angka').textContent = d.terakhir ? rp(d.terakhir.KasFisik) : '–';
    $('ops-kas-rinci').innerHTML = '';
    $('ops-kas-info').textContent = d.terakhir ? d.terakhir.NoSesi + ' ditutup ' + fmtTanggal(d.terakhir.Selesai) + ', ' + fmtJamWit(d.terakhir.Selesai) + ' oleh ' + d.terakhir.DitutupOleh + '. Hitung uang di laci, lalu tekan Buka laci kas.'
      : 'Hitung uang di laci, lalu tekan Buka laci kas di awal shift. Penjualan tunai otomatis dihitung ke laci.';
    return;
  }
  $('ops-kas-label').textContent = a.Lengkap ? 'Kas seharusnya di laci' : 'Modal awal';
  $('ops-kas-angka').textContent = rp(a.Lengkap ? a.KasSeharusnya : a.ModalAwal);
  const oto = '<em class="kr-oto">otomatis</em>';
  const kro = function (k, v, kelas) { return '<div class="kr' + (kelas ? ' ' + kelas : '') + '"><span>' + esc(k) + ' ' + oto + '</span><strong>' + esc(v) + '</strong></div>'; };
  let h = a.Lengkap ? kr('Modal awal', rp(a.ModalAwal)) + kro('Penjualan tunai · ' + ribu(a.TransaksiTunai) + ' trx', '+' + rp(a.TunaiPenjualan)) + (a.TunaiKasbon ? kro('Pelunasan kasbon tunai', '+' + rp(a.TunaiKasbon)) : '')
    : kro('Penjualan tunai', ribu(a.TransaksiTunai) + ' trx');
  h += (a.KasMasuk ? kr('Tambah modal', '+' + rp(a.KasMasuk)) : '') + (a.KasKeluar ? kro('Pengeluaran dari laci', '−' + rp(a.KasKeluar)) : '') + (a.Setoran ? kr('Setoran', '−' + rp(a.Setoran)) : '');
  $('ops-kas-rinci').innerHTML = h;
  $('ops-kas-info').textContent = a.NoSesi + ' · dibuka ' + a.DibukaOleh + ' ' + fmtJamWit(a.Mulai) + (a.Lengkap ? '' : ' · angka kas seharusnya terlihat setelah laci ditutup');
}
function terapkanKas(d) {
  KS.data = d;
  if (S.ops) S.ops.kas = d.aktif ? { ID: d.aktif.ID, NoSesi: d.aktif.NoSesi, DibukaOleh: d.aktif.DibukaOleh, DibukaOlehID: d.aktif.DibukaOlehID, Mulai: d.aktif.Mulai } : null;
  renderKas();
}
// Buka laci
function bukaFormKas() {
  const d = KS.data || {};
  $('form-kas-buka').reset();
  setRupiah($('kb-modal'), '');
  const t = d.terakhir;
  $('kb-saran').hidden = !t;
  if (t) $('kb-saran').textContent = 'Uang fisik saat laci terakhir ditutup (' + t.NoSesi + '): ' + rp(t.KasFisik) + '. Hitung ulang sebelum mengisi.';
  bukaModal('modal-kas-buka');
  setTimeout(function () { $('kb-modal').focus(); }, 80);
}
$('form-kas-buka').addEventListener('submit', function (e) {
  e.preventDefault();
  if ($('kb-modal').value.trim() === '') return tandaiSalah($('kb-modal'), 'Isi modal awal (isi 0 bila laci kosong).');
  const t = KS.data && KS.data.terakhir, modal = bacaRupiah($('kb-modal').value);
  if (t && !this.dataset.yakin && num(t.KasFisik) > 0 && modal < num(t.KasFisik) * 0.5) {
    const f = this;
    konfirmasi({ judul: 'Modal awal ' + rp(modal) + '?', pesan: 'Laci terakhir (' + t.NoSesi + ') ditutup dengan uang ' + rp(t.KasFisik) + '. Bila uang itu masih ada di laci, isi modal awal sesuai jumlahnya supaya kas seharusnya tidak salah.', ya: 'Tetap ' + rp(modal) }).then(function (ya) {
      if (ya) { f.dataset.yakin = '1'; f.requestSubmit(); delete f.dataset.yakin; }
    });
    return;
  }
  const btn = $('btn-kb-simpan');
  tombolMuat(btn, true);
  panggil('bukaKas', { kodeOp: uuid(), modalAwal: bacaRupiah($('kb-modal').value), catatan: $('kb-catatan').value.trim() }).then(function (d) {
    terapkanKas(d);
    tutupModal('modal-kas-buka');
    toast('Laci kas dibuka dengan modal ' + rp(d.aktif.ModalAwal) + '.', 'sukses');
    if (S.menu === 'm14') HALAMAN.m14.muat(true);
  }).catch(gagal).finally(function () { tombolMuat(btn, false); });
});
// Kas masuk / keluar / setoran
// Penjualan tunai masuk ke laci otomatis. Kas keluar diambil otomatis dari menu Pengeluaran
// (yang dicentang "Dibayar dari laci kas"), jadi di sini tidak ada isian pengeluaran sendiri.
const BANTU_KAS = {
  Keluar: 'Diambil otomatis dari menu Pengeluaran yang dibayar dari laci. Tidak perlu dicatat dua kali.',
  Masuk: 'Hanya untuk uang yang bukan dari penjualan, mis. tambahan uang kecil dari Owner. Penjualan tunai sudah masuk laci otomatis.',
  Setoran: 'Uang diserahkan ke Owner atau disetor ke bank, agar laci tidak menyimpan terlalu banyak uang.'
};
const CONTOH_KAS = { Masuk: 'mis. uang kecil dari Owner', Setoran: 'mis. setor ke Owner' };
const LABEL_JENIS_KAS = { Masuk: 'Tambah modal', Keluar: 'Pengeluaran', Setoran: 'Setoran' };
function barisMutasiKas(x, admin) {
  const tanda = x.Jenis === 'Masuk' ? '+' : '−';
  const ket = String(x.Keterangan || '').replace(/^Pengeluaran /, '').replace(' [CONTOH]', '');
  return '<div class="km-baris"><span><strong>' + esc(x.Jenis === 'Keluar' ? ket : LABEL_JENIS_KAS[x.Jenis] || x.Jenis) + '</strong>' + (x.Jenis === 'Keluar' ? '' : ' · ' + esc(ket)) +
    '<small>' + esc(fmtJamWit(x.Waktu)) + ' · ' + esc(x.Oleh) + '</small></span><strong class="angka">' + tanda + esc(rp(x.Jumlah)) + '</strong>' +
    (admin ? tombolAksi('hapus-mutasi-kas', x.ID, 'i-hapus', 'Hapus') : '<span></span>') + '</div>';
}
function renderMutasiKas() {
  const pk = KS.jenis === 'Keluar';
  $$('#km-jenis button').forEach(function (b) { b.classList.toggle('aktif', b.getAttribute('data-jenis') === KS.jenis); });
  $('km-bantu').textContent = BANTU_KAS[KS.jenis];
  $('km-form').hidden = pk;
  $('btn-km-simpan').hidden = pk;
  if (!pk) $('km-ket').placeholder = CONTOH_KAS[KS.jenis];
  const a = KS.data && KS.data.aktif, admin = adminKah();
  const m = a && a.Mutasi ? a.Mutasi : [];
  // Tab Tambah modal: tunjukkan bahwa penjualan tunai sudah masuk sendiri
  $('km-otomatis').innerHTML = a && KS.jenis === 'Masuk' ? '<div><span>Penjualan tunai <em class="kr-oto">otomatis</em></span><strong class="angka">' +
    esc(a.Lengkap ? '+' + rp(num(a.TunaiPenjualan) + num(a.TunaiKasbon)) + ' · ' + ribu(a.TransaksiTunai) + ' trx' : ribu(a.TransaksiTunai) + ' trx') + '</strong></div>' : '';
  // Tab Pengeluaran: daftar otomatis dari menu Pengeluaran + tombol ke form Pengeluaran
  const keluar = m.filter(function (x) { return x.Jenis === 'Keluar'; });
  $('km-pk').innerHTML = pk ? '<div class="km-pk-kepala"><span>Pengeluaran shift ini <em class="kr-oto">otomatis</em></span><strong class="angka">' + esc(keluar.length ? '−' + rp(a.KasKeluar) : 'Rp 0') + '</strong></div>' +
    (keluar.length ? keluar.map(function (x) { return barisMutasiKas(x, admin); }).join('') : '<p class="teks-redup teks-kecil km-pk-kosong">Belum ada pengeluaran dari laci di shift ini.</p>') +
    (boleh('m10') ? '<button id="btn-km-pk" class="tombol tombol-garis" type="button"><svg class="ikon"><use href="#i-tambah"/></svg>Catat pengeluaran</button>' : '') : '';
  const lain = m.filter(function (x) { return x.Jenis === KS.jenis && !pk; });
  $('km-daftar').innerHTML = lain.length ? '<h4>' + esc(LABEL_JENIS_KAS[KS.jenis]) + ' di ' + esc(a.NoSesi) + '</h4>' + lain.map(function (x) { return barisMutasiKas(x, admin); }).join('') : '';
}
function bukaMutasiKas() {
  $('form-kas-mutasi').reset();
  setRupiah($('km-jumlah'), '');
  KS.jenis = 'Keluar';
  renderMutasiKas();
  bukaModal('modal-kas-mutasi');
}
$('km-pk').addEventListener('click', function (e) {
  if (e.target.closest('#btn-km-pk')) { tutupModal('modal-kas-mutasi'); HALAMAN.m10.bukaForm(null); return; }
  hapusMutasiDariTombol(e.target.closest('[data-aksi="hapus-mutasi-kas"]'));
});
$('km-jenis').addEventListener('click', function (e) { const b = e.target.closest('[data-jenis]'); if (b) { KS.jenis = b.getAttribute('data-jenis'); renderMutasiKas(); } });
function hapusMutasiDariTombol(b) {
  if (!b) return;
  const a = KS.data && KS.data.aktif;
  const x = (a && a.Mutasi || []).filter(function (m) { return m.ID === b.getAttribute('data-id'); })[0];
  const pk = x && x.DariPengeluaran;
  konfirmasi({ judul: pk ? 'Hapus pengeluaran ini?' : 'Hapus catatan kas ini?', pesan: (pk ? 'Catatan di menu Pengeluaran ikut dihapus. ' : '') + 'Penghapusan tercatat di jejak audit.', ya: 'Hapus', input: { label: 'Alasan menghapus', wajib: true } }).then(function (alasan) {
    if (!alasan) return;
    panggil('hapusMutasiKas', b.getAttribute('data-id'), alasan).then(function (d) {
      terapkanKas(d); renderMutasiKas(); toast(pk ? 'Pengeluaran dihapus.' : 'Catatan kas dihapus.', 'sukses');
      if (pk) { S.dashboard = null; PK.data = null; }
    }).catch(gagal);
  });
}
$('km-daftar').addEventListener('click', function (e) { hapusMutasiDariTombol(e.target.closest('[data-aksi="hapus-mutasi-kas"]')); });
$('form-kas-mutasi').addEventListener('submit', function (e) {
  e.preventDefault();
  const j = bacaRupiah($('km-jumlah').value);
  if (j < 1) return tandaiSalah($('km-jumlah'), 'Isi jumlah.');
  if (!$('km-ket').value.trim()) return tandaiSalah($('km-ket'), 'Isi keterangan.');
  const btn = $('btn-km-simpan');
  tombolMuat(btn, true);
  if (KS.jenis === 'Keluar') return;
  const data = { kodeOp: uuid(), jenis: KS.jenis, jumlah: j, keterangan: $('km-ket').value.trim() };
  panggil('catatKas', data).then(function (d) {
    terapkanKas(d);
    toast((KS.jenis === 'Masuk' ? 'Tambah modal ' : 'Setoran ') + rp(j) + ' dicatat.', 'sukses');
    setRupiah($('km-jumlah'), ''); $('km-ket').value = '';
    renderMutasiKas();
  }).catch(gagal).finally(function () { tombolMuat(btn, false); });
});
// Tutup & hitung kas
function totalPecahan() {
  let t = 0, ada = false;
  $$('#kt-pecahan input').forEach(function (i) { const n = Math.max(0, Math.floor(num(i.value))); if (n) ada = true; t += n * num(i.getAttribute('data-nilai')); });
  return ada ? t : null;
}
function perbaruiBandingKas() {
  const a = KS.data && KS.data.aktif;
  const fisik = $('kt-fisik').value.trim() === '' ? null : bacaRupiah($('kt-fisik').value);
  if (!a || !a.Lengkap || fisik === null) { $('kt-banding').hidden = true; return; }
  const sel = fisik - a.KasSeharusnya;
  $('kt-banding').hidden = false;
  // Rincian asal angka "kas seharusnya", supaya jelas dari mana angkanya
  const rr = function (k, v) { return '<div class="kt-rinci"><span>' + esc(k) + '</span><strong class="angka">' + esc(v) + '</strong></div>'; };
  $('kt-banding').innerHTML = rr('Modal awal', rp(a.ModalAwal)) + rr('Penjualan tunai (' + ribu(a.TransaksiTunai) + ' trx)', '+' + rp(a.TunaiPenjualan)) +
    (a.TunaiKasbon ? rr('Pelunasan kasbon tunai', '+' + rp(a.TunaiKasbon)) : '') + (a.KasMasuk ? rr('Tambah modal', '+' + rp(a.KasMasuk)) : '') +
    (a.KasKeluar ? rr('Pengeluaran dari laci', '−' + rp(a.KasKeluar)) : '') + (a.Setoran ? rr('Setoran', '−' + rp(a.Setoran)) : '') +
    '<div class="kt-garis"><span>Kas seharusnya</span><strong class="angka">' + esc(rp(a.KasSeharusnya)) + '</strong></div>' +
    '<div><span>Uang fisik</span><strong class="angka">' + esc(rp(fisik)) + '</strong></div>' +
    '<div><span>Selisih</span><strong class="angka ' + kelasSelisih(sel) + '">' + esc(teksSelisih(sel)) + '</strong></div>';
}
function infoTutupKas(a) { return a.NoSesi + ' · dibuka ' + a.DibukaOleh + ', ' + fmtJamWit(a.Mulai) + ' · modal awal ' + rp(a.ModalAwal) + '. Hitung semua uang di laci, lalu isi jumlahnya.'; }
function bukaTutupKas() {
  const a = KS.data && KS.data.aktif;
  if (!a) return;
  $('form-kas-tutup').reset();
  $('kt-info').textContent = infoTutupKas(a);
  $('kt-pecahan').innerHTML = PECAHAN.map(function (n) {
    return '<label class="kt-item"><span>' + esc(ribu(n)) + '<small>' + (n >= 2000 ? 'lembar' : n === 1000 ? 'lembar/keping' : 'keping') + '</small></span><input class="input" type="number" min="0" step="1" inputmode="numeric" data-nilai="' + n + '" aria-label="Jumlah ' + esc(rp(n)) + '"></label>';
  }).join('');
  setRupiah($('kt-fisik'), '');
  $('kt-pesan').hidden = true;
  $('kt-banding').hidden = true;
  bukaModal('modal-kas-tutup');
}
$('kt-pecahan').addEventListener('input', function () {
  const t = totalPecahan();
  if (t !== null) setRupiah($('kt-fisik'), t);
  perbaruiBandingKas();
});
$('kt-fisik').addEventListener('input', perbaruiBandingKas);
$('form-kas-tutup').addEventListener('submit', function (e) {
  e.preventDefault();
  if ($('kt-fisik').value.trim() === '') return tandaiSalah($('kt-fisik'), 'Isi total uang fisik di laci.');
  const fisik = bacaRupiah($('kt-fisik').value);
  const pecahan = {};
  $$('#kt-pecahan input').forEach(function (i) { const n = Math.floor(num(i.value)); if (n > 0) pecahan[i.getAttribute('data-nilai')] = n; });
  const tp = totalPecahan();
  const btn = $('btn-kt-simpan');
  tombolMuat(btn, true);
  $('kt-pesan').hidden = true;
  panggil('tutupKas', { kodeOp: uuid(), kasFisik: fisik, pecahan: tp === fisik ? pecahan : null, catatan: $('kt-catatan').value.trim() }).then(function (d) {
    terapkanKas(d);
    tutupModal('modal-kas-tutup');
    const sel = d.laporan.Selisih;
    toast('Laci kas ditutup. ' + (sel === 0 ? 'Uang pas, tidak ada selisih.' : 'Selisih ' + teksSelisih(sel) + '.'), sel === 0 ? 'sukses' : 'info');
    tampilLaporanKas(d.laporan);
    if (S.menu === 'm14') HALAMAN.m14.muat(true);
  }).catch(function (er) {
    if (er.alasan) {
      $('kt-pesan').textContent = er.message;
      $('kt-pesan').hidden = false;
      tandaiSalah($('kt-catatan'), 'Tulis penjelasan selisih.');
      return;
    }
    gagal(er);
  }).finally(function () { tombolMuat(btn, false); });
});
$('btn-kas-aksi').addEventListener('click', function () {
  if (!(KS.data && KS.data.aktif)) return bukaFormKas();
  bukaTutupKas();
  // ambil angka terbaru dari server (transaksi dari perangkat lain ikut terhitung)
  if (navigator.onLine) panggil('statusKas').then(function (d) { terapkanKas(d); if (d.aktif) { $('kt-info').textContent = infoTutupKas(d.aktif); perbaruiBandingKas(); } }).catch(function () {});
});
$('btn-kas-mutasi').addEventListener('click', bukaMutasiKas);

// Laporan tutup kas (layar, dialog cetak, atau printer thermal)
function barisLaporanKas(r, W) {
  const kk = function (a, b) { a = String(a); b = String(b); const sp = W - a.length - b.length; return sp >= 1 ? a + new Array(sp + 1).join(' ') + b : a + '\n' + b; };
  const garis = new Array(W + 1).join('-');
  const o = [GAYA_JUDUL + String(S.pengaturan.NamaToko || 'Garasi Morasa').toUpperCase(), GAYA_TEBAL + 'LAPORAN TUTUP KAS', garis,
    kk('Sesi', r.NoSesi), kk('Dibuka', fmtWaktu(r.Mulai) + ' ' + r.DibukaOleh), kk('Ditutup', fmtWaktu(r.Selesai) + ' ' + (r.DitutupOleh || '')), garis,
    kk('Modal awal', ribu(r.ModalAwal)), kk('Penjualan tunai', ribu(r.TunaiPenjualan))];
  if (r.TunaiKasbon) o.push(kk('Pelunasan kasbon', ribu(r.TunaiKasbon)));
  if (r.KasMasuk) o.push(kk('Tambah modal', ribu(r.KasMasuk)));
  if (r.KasKeluar) o.push(kk('Pengeluaran laci', '-' + ribu(r.KasKeluar)));
  if (r.Setoran) o.push(kk('Setoran', '-' + ribu(r.Setoran)));
  o.push(garis, GAYA_TEBAL + kk('Seharusnya', ribu(r.KasSeharusnya)), GAYA_TEBAL + kk('Uang fisik', ribu(r.KasFisik)),
    GAYA_TEBAL + kk('Selisih', r.Selisih === 0 ? '0 (pas)' : (r.Selisih > 0 ? '+' : '-') + ribu(Math.abs(r.Selisih))));
  if (r.Pecahan && Object.keys(r.Pecahan).length) {
    o.push(garis, 'Rincian uang:');
    Object.keys(r.Pecahan).map(Number).sort(function (a, b) { return b - a; }).forEach(function (n) { o.push(kk('  ' + ribu(n) + ' x ' + r.Pecahan[n], ribu(n * r.Pecahan[n]))); });
  }
  if (r.Catatan) { o.push(garis); String('Catatan: ' + r.Catatan).match(new RegExp('.{1,' + W + '}', 'g')).forEach(function (x) { o.push(x); }); }
  o.push(garis, '', 'Kasir:', '', '', '(' + (r.DitutupOleh || '') + ')');
  return o;
}
function tampilLaporanKas(r) {
  const baris = function (k, v, kelas) { return '<div class="rk-baris' + (kelas ? ' ' + kelas : '') + '"><span>' + esc(k) + '</span><strong class="angka">' + v + '</strong></div>'; };
  $('rk-judul').textContent = 'Laporan tutup kas ' + r.NoSesi;
  $('rk-isi').innerHTML = '<p class="teks-redup teks-kecil">Dibuka ' + esc(fmtWaktu(r.Mulai)) + ' WIT oleh ' + esc(r.DibukaOleh) + ' · ditutup ' + esc(fmtWaktu(r.Selesai)) + ' WIT oleh ' + esc(r.DitutupOleh || '') + '</p>' +
    baris('Modal awal', esc(rp(r.ModalAwal))) + baris('Penjualan tunai', esc(rp(r.TunaiPenjualan))) + (r.TunaiKasbon ? baris('Pelunasan kasbon tunai', esc(rp(r.TunaiKasbon))) : '') +
    (r.KasMasuk ? baris('Tambah modal', '+' + esc(rp(r.KasMasuk))) : '') + (r.KasKeluar ? baris('Pengeluaran dari laci', '−' + esc(rp(r.KasKeluar))) : '') + (r.Setoran ? baris('Setoran', '−' + esc(rp(r.Setoran))) : '') +
    baris('Kas seharusnya', esc(rp(r.KasSeharusnya)), 'rk-tebal') + baris('Uang fisik dihitung', esc(rp(r.KasFisik)), 'rk-tebal') +
    baris('Selisih', '<span class="' + kelasSelisih(r.Selisih) + '">' + esc(teksSelisih(r.Selisih)) + '</span>', 'rk-tebal') +
    (r.Catatan ? '<p class="catatan-kuning">Catatan: ' + esc(r.Catatan) + '</p>' : '');
  OPS.rekapCetak = null;
  $('btn-rk-unduh').hidden = true;
  $('rk-unduh-pilih').hidden = true;
  OPS.cetakTeks = function (W) { return barisLaporanKas(r, W); };
  OPS.cetakJudul = 'Laporan tutup kas ' + r.NoSesi;
  bukaModal('modal-rekap');
}

// ---------- Ekspor Excel (.xlsx dibuat langsung di perangkat, tanpa pustaka luar) ----------
const CRC_TABEL = (function () {
  const t = [];
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_TABEL[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipSimpan(berkas) {
  const enc = new TextEncoder(), bag = [], pusat = [];
  let posisi = 0;
  const u16 = function (v) { return [v & 255, (v >>> 8) & 255]; };
  const u32 = function (v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; };
  berkas.forEach(function (f) {
    const nama = enc.encode(f.nama), data = enc.encode(f.isi), crc = crc32(data);
    const kepala = [].concat([0x50, 0x4B, 3, 4], u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(nama.length), u16(0));
    bag.push(new Uint8Array(kepala), nama, data);
    pusat.push(new Uint8Array([].concat([0x50, 0x4B, 1, 2], u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length),
      u16(nama.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(posisi))), nama);
    posisi += kepala.length + nama.length + data.length;
  });
  const besarPusat = pusat.reduce(function (t, x) { return t + x.length; }, 0);
  const akhir = new Uint8Array([].concat([0x50, 0x4B, 5, 6], u16(0), u16(0), u16(berkas.length), u16(berkas.length), u32(besarPusat), u32(posisi), u16(0)));
  return new Blob(bag.concat(pusat, [akhir]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function xmlEsc(v) { return String(v === undefined || v === null ? '' : v).replace(/[<>&"]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
function kolomHuruf(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function buatXlsx(lembar) {
  const sheetXml = lembar.map(function (l) {
    const semua = [l.kolom].concat(l.baris);
    const lebar = l.kolom.map(function (_, c) { return Math.min(48, Math.max(8, semua.reduce(function (m, r) { return Math.max(m, String(r[c] === undefined ? '' : r[c]).length); }, 0) + 2)); });
    const rows = semua.map(function (r, ri) {
      return '<row r="' + (ri + 1) + '">' + r.map(function (v, ci) {
        const ref = kolomHuruf(ci) + (ri + 1), gaya = ri === 0 ? ' s="1"' : '';
        if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '"' + gaya + '><v>' + v + '</v></c>';
        return '<c r="' + ref + '" t="inlineStr"' + gaya + '><is><t xml:space="preserve">' + xmlEsc(v) + '</t></is></c>';
      }).join('') + '</row>';
    }).join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' +
      lebar.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' + rows + '</sheetData></worksheet>';
  });
  const f = [
    { nama: '[Content_Types].xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      lembar.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>' },
    { nama: '_rels/.rels', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { nama: 'xl/workbook.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
      lembar.map(function (l, i) { return '<sheet name="' + xmlEsc(String(l.nama).replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>' },
    { nama: 'xl/_rels/workbook.xml.rels', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      lembar.map(function (_, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
      '<Relationship Id="rId' + (lembar.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
    { nama: 'xl/styles.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFDE7D3"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' }
  ];
  sheetXml.forEach(function (x, i) { f.push({ nama: 'xl/worksheets/sheet' + (i + 1) + '.xml', isi: x }); });
  return zipSimpan(f);
}
function unduhBlob(blob, nama) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

// ---------- PDF sederhana (dibuat langsung di perangkat, tanpa pustaka luar; huruf Helvetica bawaan PDF) ----------
const LEBAR_HELV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const LEBAR_HELV_B = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
const WIN_KHUSUS = { 0x2013: 0x96, 0x2014: 0x97, 0x2022: 0x95, 0x2026: 0x85, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x20AC: 0x80, 0x2212: 0x2D, 0x00A0: 0x20, 0x202F: 0x20 };
function keWin(t) {
  let o = '';
  String(t === undefined || t === null ? '' : t).split('').forEach(function (c) {
    const k = c.charCodeAt(0);
    o += String.fromCharCode(WIN_KHUSUS[k] || (k < 256 ? k : 63));
  });
  return o;
}
function lebarTeksPdf(t, ukuran, tebal) {
  const tb = tebal ? LEBAR_HELV_B : LEBAR_HELV;
  let w = 0;
  const s = keWin(t);
  for (let i = 0; i < s.length; i++) { const k = s.charCodeAt(i); w += k >= 32 && k <= 126 ? tb[k - 32] : k === 0xB7 ? 278 : 556; }
  return w * ukuran / 1000;
}
function potongPdf(t, maks, ukuran, tebal) {
  t = String(t === undefined || t === null ? '' : t);
  if (lebarTeksPdf(t, ukuran, tebal) <= maks) return t;
  while (t.length > 1 && lebarTeksPdf(t + '…', ukuran, tebal) > maks) t = t.slice(0, -1);
  return t + '…';
}
function warnaPdf(hex) { const n = parseInt(hex.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map(function (v) { return v.toFixed(3); }).join(' '); }
function PdfSederhana() {
  this.W = 595.28; this.H = 841.89; this.hal = []; this.gambar = null; this.baru();
}
PdfSederhana.prototype.baru = function () { this.isi = []; this.hal.push(this.isi); };
PdfSederhana.prototype.teks = function (x, y, t, o) {
  o = o || {};
  const u = o.ukuran || 9, tb = !!o.tebal;
  if (o.kanan) x -= lebarTeksPdf(t, u, tb);
  else if (o.tengah) x -= lebarTeksPdf(t, u, tb) / 2;
  const s = keWin(t).replace(/[\\()]/g, function (c) { return '\\' + c; });
  this.isi.push('BT /' + (tb ? 'F2' : 'F1') + ' ' + u + ' Tf ' + warnaPdf(o.warna || '#211C19') + ' rg ' + x.toFixed(2) + ' ' + (this.H - y).toFixed(2) + ' Td (' + s + ') Tj ET');
};
PdfSederhana.prototype.kotak = function (x, y, w, h, isi, garis) {
  this.isi.push((isi ? warnaPdf(isi) + ' rg ' : '') + (garis ? warnaPdf(garis) + ' RG 0.6 w ' : '') + x.toFixed(2) + ' ' + (this.H - y - h).toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re ' + (isi && garis ? 'B' : isi ? 'f' : 'S'));
};
PdfSederhana.prototype.garis = function (x1, y1, x2, y2, warna, tebal) {
  this.isi.push(warnaPdf(warna || '#DDD3C8') + ' RG ' + (tebal || 0.6) + ' w ' + x1.toFixed(2) + ' ' + (this.H - y1).toFixed(2) + ' m ' + x2.toFixed(2) + ' ' + (this.H - y2).toFixed(2) + ' l S');
};
PdfSederhana.prototype.logo = function (x, y, w, h) { if (this.gambar) this.isi.push('q ' + w + ' 0 0 ' + h + ' ' + x + ' ' + (this.H - y - h).toFixed(2) + ' cm /Im1 Do Q'); };
PdfSederhana.prototype.blob = function () {
  const bag = [], ofs = [];
  let pos = 0;
  const tulis = function (x) {
    const b = typeof x === 'string' ? Uint8Array.from(x, function (c) { return c.charCodeAt(0) & 255; }) : x;
    bag.push(b); pos += b.length;
  };
  const obj = function (n, isi) { ofs[n] = pos; tulis(n + ' 0 obj\n'); isi(); tulis('\nendobj\n'); };
  const nHal = this.hal.length, adaGbr = !!this.gambar, awal = adaGbr ? 6 : 5;
  tulis('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1, function () { tulis('<< /Type /Catalog /Pages 2 0 R >>'); });
  const kids = [];
  for (let i = 0; i < nHal; i++) kids.push((awal + i * 2) + ' 0 R');
  obj(2, function () { tulis('<< /Type /Pages /Count ' + nHal + ' /Kids [' + kids.join(' ') + '] >>'); });
  obj(3, function () { tulis('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); });
  obj(4, function () { tulis('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'); });
  const g = this.gambar;
  if (adaGbr) obj(5, function () { tulis('<< /Type /XObject /Subtype /Image /Width ' + g.w + ' /Height ' + g.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + g.data.length + ' >>\nstream\n'); tulis(g.data); tulis('\nendstream'); });
  const self = this;
  this.hal.forEach(function (isi, i) {
    const nP = awal + i * 2, nK = nP + 1, konten = isi.join('\n');
    obj(nP, function () { tulis('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + self.W + ' ' + self.H + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>' + (adaGbr ? ' /XObject << /Im1 5 0 R >>' : '') + ' >> /Contents ' + nK + ' 0 R >>'); });
    obj(nK, function () { tulis('<< /Length ' + konten.length + ' >>\nstream\n' + konten + '\nendstream'); });
  });
  const total = awal + nHal * 2, xref = pos;
  let x = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
  for (let i = 1; i < total; i++) x += String(ofs[i]).padStart(10, '0') + ' 00000 n \n';
  tulis(x + 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
  return new Blob(bag, { type: 'application/pdf' });
};
// Logo toko → JPEG kecil untuk kepala PDF (diabaikan bila gagal)
function logoJpeg() {
  return new Promise(function (ok) {
    const img = new Image();
    const batas = setTimeout(function () { ok(null); }, 2500);
    img.onload = function () {
      try {
        const c = document.createElement('canvas'); c.width = 160; c.height = 160;
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 160, 160);
        const sk = Math.min(160 / img.naturalWidth, 160 / img.naturalHeight) || 1, w = img.naturalWidth * sk, h = img.naturalHeight * sk;
        x.drawImage(img, (160 - w) / 2, (160 - h) / 2, w, h);
        const b = atob(c.toDataURL('image/jpeg', 0.9).split(',')[1]);
        clearTimeout(batas); ok({ w: 160, h: 160, data: Uint8Array.from(b, function (ch) { return ch.charCodeAt(0); }) });
      } catch (e) { clearTimeout(batas); ok(null); }
    };
    img.onerror = function () { clearTimeout(batas); ok(null); };
    img.src = logoSrc();
  });
}

// ---------- Unduh rekap tutup cafe (PDF / Excel) ----------
function namaBerkasRekap(r, ext) { return 'Rekap-' + String(r.NoPeriode || 'periode').replace(/[^\w-]+/g, '-') + '.' + ext; }
function rincianRekap(r) {
  if (r.kas || !r.PeriodeID || !navigator.onLine) return Promise.resolve(r);
  return panggil('rekapPeriodeRinci', r.PeriodeID).then(function (d) { Object.assign(r, d); return r; }).catch(function () { return r; });
}
function ringkasanRekap(r) {
  const o = [['Periode', r.NoPeriode || ''], ['Tanggal', fmtTanggal(r.Mulai, true)], ['Buka', fmtWaktu(r.Mulai) + ' WIT'], ['Tutup', r.Selesai ? fmtWaktu(r.Selesai) + ' WIT' : 'masih buka'],
    ['Durasi operasional', fmtDurasiMenit(r.DurasiMenit)], ['Transaksi lunas', num(r.transaksi)], ['Omzet (tanpa pajak)', num(r.omzet)], ['Pajak terkumpul', num(r.pajak)],
    ['Modal (HPP)', num(r.hpp)], ['Laba kotor', num(r.labaKotor)], ['Pengeluaran', num(r.pengeluaran)], ['Laba setelah pengeluaran', num(r.labaKotor) - num(r.pengeluaran)], ['Pembayaran diterima', num(r.pembayaran)]];
  return o;
}
function xlsxRekap(r) {
  const lembar = [{ nama: 'Ringkasan', kolom: ['Keterangan', 'Nilai'], baris: ringkasanRekap(r) }];
  lembar.push({ nama: 'Pembayaran', kolom: ['Metode', 'Jumlah (Rp)'], baris: Object.keys(r.perMetode || {}).map(function (k) { return [LABEL_METODE[k] || k, num(r.perMetode[k])]; }) });
  if (r.kas) lembar.push({ nama: 'Kas per shift', kolom: ['Shift', 'Dibuka', 'Ditutup', 'Dibuka oleh', 'Ditutup oleh', 'Modal awal', 'Penjualan tunai', 'Tambah modal', 'Pengeluaran laci', 'Setoran', 'Kas seharusnya', 'Uang fisik', 'Selisih'],
    baris: r.kas.map(function (k) { return [k.NoSesi, fmtWaktu(k.Mulai), k.Selesai ? fmtWaktu(k.Selesai) : 'masih buka', k.DibukaOleh, k.DitutupOleh, k.Modal, k.Tunai, k.Masuk, k.Keluar, k.Setoran,
      k.Seharusnya === null ? '' : k.Seharusnya, k.Fisik === null ? '' : k.Fisik, k.Selisih === null ? '' : k.Selisih]; }) });
  if (r.rincianPengeluaran) lembar.push({ nama: 'Pengeluaran', kolom: ['Kategori', 'Keterangan', 'Dicatat oleh', 'Jumlah (Rp)'], baris: r.rincianPengeluaran.map(function (x) { return [x.Kategori, x.Keterangan, x.Oleh, x.Jumlah]; }) });
  if (r.menuTerjual) lembar.push({ nama: 'Menu terjual', kolom: ['Menu', 'Qty', 'Penjualan (Rp)'], baris: r.menuTerjual.map(function (x) { return [x.Menu, x.Qty, x.Penjualan]; }) });
  return buatXlsx(lembar);
}
function pdfRekap(r, gbr) {
  const d = new PdfSederhana(), M = 40, KANAN = d.W - M, LEBAR = KANAN - M;
  d.gambar = gbr;
  const toko = S.pengaturan.NamaToko || 'Garasi Morasa';
  let y = 0;
  const kepala = function (pertama) {
    y = 40;
    if (gbr) d.logo(M, y, 38, 38);
    const xt = gbr ? M + 48 : M;
    d.teks(xt, y + 15, toko, { ukuran: 14, tebal: true });
    d.teks(xt, y + 29, 'Coffee & Roastery', { ukuran: 9, warna: '#6A615A' });
    d.teks(KANAN, y + 15, 'REKAP TUTUP CAFE', { ukuran: 11, tebal: true, kanan: true, warna: '#A85A14' });
    d.teks(KANAN, y + 29, (r.NoPeriode || '') + (pertama ? '' : ' (lanjutan)'), { ukuran: 9, kanan: true, warna: '#6A615A' });
    y += 48;
    d.garis(M, y, KANAN, y, '#1C1410', 1.2);
    y += 16;
  };
  const cukup = function (tinggi) { if (y + tinggi > d.H - 50) { d.baru(); kepala(false); } };
  const judul = function (t) { cukup(40); y += 8; d.teks(M, y, t, { ukuran: 10.5, tebal: true }); y += 8; };
  const rpPdf = function (n) { return n === null || n === undefined || n === '' ? '–' : ribu(n); };
  // tabel dengan kepala berulang saat pindah halaman
  const tabel = function (kolom, baris, opsi) {
    opsi = opsi || {};
    const U = opsi.ukuran || 8.5, T = U + 8;
    const total = kolom.reduce(function (t, k) { return t + k.w; }, 0), skala = LEBAR / total;
    const xs = []; let xx = M;
    kolom.forEach(function (k) { xs.push(xx); xx += k.w * skala; });
    const kepalaTabel = function () {
      d.kotak(M, y, LEBAR, T, '#1C1410');
      kolom.forEach(function (k, i) { const w = k.w * skala; d.teks(k.kanan ? xs[i] + w - 5 : xs[i] + 5, y + T - 5.5, potongPdf(k.l, w - 8, U - 0.5, true), { ukuran: U - 0.5, tebal: true, warna: '#FFFFFF', kanan: k.kanan }); });
      y += T;
    };
    cukup(T * 2); kepalaTabel();
    if (!baris.length) { d.teks(M + 5, y + T - 5.5, opsi.kosong || 'Tidak ada data.', { ukuran: U, warna: '#6A615A' }); y += T; }
    baris.forEach(function (b, ri) {
      if (y + T > d.H - 50) { d.baru(); kepala(false); kepalaTabel(); }
      const tebal = opsi.totalTerakhir && ri === baris.length - 1;
      if (tebal) d.kotak(M, y, LEBAR, T, '#FDF1E4'); else if (ri % 2) d.kotak(M, y, LEBAR, T, '#F8F5F0');
      kolom.forEach(function (k, i) {
        const w = k.w * skala, v = b[i], warna = typeof v === 'object' && v ? v.warna : null, t = typeof v === 'object' && v ? v.t : v;
        d.teks(k.kanan ? xs[i] + w - 5 : xs[i] + 5, y + T - 5.5, potongPdf(t, w - 8, U, tebal), { ukuran: U, tebal: tebal, kanan: k.kanan, warna: warna || '#211C19' });
      });
      y += T;
    });
    d.garis(M, y, KANAN, y, '#DDD3C8');
    y += 10;
  };
  kepala(true);
  // info periode
  d.teks(M, y, fmtTanggal(r.Mulai, true) + '  ·  Buka ' + fmtWaktu(r.Mulai) + ' WIT  ·  Tutup ' + (r.Selesai ? fmtWaktu(r.Selesai) + ' WIT' : 'masih buka') + '  ·  Durasi ' + fmtDurasiMenit(r.DurasiMenit), { ukuran: 9, warna: '#6A615A' });
  y += 14;
  // kartu angka utama
  const kartu = [['Omzet', rp(r.omzet)], ['Laba kotor', rp(r.labaKotor)], ['Pengeluaran', rp(r.pengeluaran)], ['Transaksi lunas', ribu(r.transaksi)]];
  const lk = (LEBAR - 3 * 8) / 4;
  kartu.forEach(function (k, i) {
    const x = M + i * (lk + 8);
    d.kotak(x, y, lk, 46, i === 1 ? '#FDF1E4' : '#F8F5F0', '#ECE5DD');
    d.teks(x + 9, y + 16, k[0], { ukuran: 8, warna: '#6A615A' });
    d.teks(x + 9, y + 35, potongPdf(k[1], lk - 16, 13, true), { ukuran: 13, tebal: true, warna: i === 1 ? '#A85A14' : '#211C19' });
  });
  y += 60;
  judul('Ringkasan');
  tabel([{ l: 'Keterangan', w: 3 }, { l: 'Jumlah (Rp)', w: 2, kanan: true }], [
    ['Omzet (tanpa pajak)', ribu(r.omzet)], ['Pajak terkumpul', ribu(r.pajak)], ['Modal (HPP)', ribu(r.hpp)], ['Laba kotor', ribu(r.labaKotor)],
    ['Pengeluaran', ribu(r.pengeluaran)], ['Laba setelah pengeluaran', ribu(num(r.labaKotor) - num(r.pengeluaran))]], { totalTerakhir: true });
  const met = Object.keys(r.perMetode || {});
  judul('Pembayaran diterima per metode');
  tabel([{ l: 'Metode', w: 3 }, { l: 'Jumlah (Rp)', w: 2, kanan: true }],
    met.map(function (k) { return [LABEL_METODE[k] || k, ribu(r.perMetode[k])]; }).concat(met.length ? [['Total pembayaran', ribu(r.pembayaran)]] : []), { totalTerakhir: met.length > 0, kosong: 'Belum ada pembayaran.' });
  if (r.kas) {
    judul('Kas laci per shift');
    const sel = function (n) { return n === null ? '–' : { t: n === 0 ? 'Pas' : (n > 0 ? '+' : '-') + ribu(Math.abs(n)), warna: n > 0 ? '#15803D' : n < 0 ? '#B42318' : '#211C19' }; };
    tabel([{ l: 'Shift', w: 74 }, { l: 'Kasir', w: 58 }, { l: 'Modal', w: 46, kanan: true }, { l: 'Tunai', w: 50, kanan: true }, { l: '+Modal', w: 42, kanan: true },
      { l: 'Pengeluaran', w: 52, kanan: true }, { l: 'Setoran', w: 46, kanan: true }, { l: 'Seharusnya', w: 54, kanan: true }, { l: 'Fisik', w: 50, kanan: true }, { l: 'Selisih', w: 44, kanan: true }],
      r.kas.map(function (k) {
        return ['#' + String(k.NoSesi || '').split('-').pop() + '  ' + fmtJam(k.Mulai) + '–' + (k.Selesai ? fmtJam(k.Selesai) : '…'), k.DitutupOleh || k.DibukaOleh, rpPdf(k.Modal), rpPdf(k.Tunai), rpPdf(k.Masuk), rpPdf(k.Keluar), rpPdf(k.Setoran),
          k.Seharusnya === null ? 'masih buka' : rpPdf(k.Seharusnya), rpPdf(k.Fisik), sel(k.Selisih)];
      }), { ukuran: 7.5, kosong: 'Laci kas tidak dibuka pada periode ini.' });
  }
  if (r.rincianPengeluaran) {
    judul('Rincian pengeluaran');
    tabel([{ l: 'Kategori', w: 2 }, { l: 'Keterangan', w: 4 }, { l: 'Oleh', w: 1.5 }, { l: 'Jumlah (Rp)', w: 1.6, kanan: true }],
      r.rincianPengeluaran.map(function (x) { return [x.Kategori, x.Keterangan || '-', x.Oleh || '-', ribu(x.Jumlah)]; }).concat(r.rincianPengeluaran.length ? [['Total', '', '', ribu(r.pengeluaran)]] : []),
      { totalTerakhir: r.rincianPengeluaran.length > 0, kosong: 'Tidak ada pengeluaran.' });
  }
  if (r.menuTerjual) {
    judul('Menu terjual');
    tabel([{ l: 'Menu', w: 5 }, { l: 'Qty', w: 1, kanan: true }, { l: 'Penjualan (Rp)', w: 2, kanan: true }],
      r.menuTerjual.map(function (x) { return [x.Menu, ribu(x.Qty), ribu(x.Penjualan)]; }), { kosong: 'Belum ada menu terjual.' });
  }
  if (r.pesananTerbuka) { cukup(20); d.teks(M, y + 4, r.pesananTerbuka + ' pesanan masih terbuka saat cafe ditutup.', { ukuran: 9, tebal: true, warna: '#8A5A00' }); y += 16; }
  if (!r.kas) { cukup(20); d.teks(M, y + 4, 'Rincian kas per shift & menu terjual memerlukan koneksi internet saat mengunduh.', { ukuran: 8, warna: '#6A615A' }); }
  // kaki tiap halaman
  const n = d.hal.length, w = waktuStr(kini()), dibuat = 'Diunduh ' + fmtTanggal(w) + ' ' + fmtJamWit(w) + ' · ' + toko;
  d.hal.forEach(function (isi, i) {
    d.isi = isi;
    d.garis(M, d.H - 34, KANAN, d.H - 34, '#ECE5DD');
    d.teks(M, d.H - 22, dibuat, { ukuran: 7.5, warna: '#6A615A' });
    d.teks(KANAN, d.H - 22, 'Halaman ' + (i + 1) + ' dari ' + n, { ukuran: 7.5, warna: '#6A615A', kanan: true });
  });
  return d.blob();
}
$('btn-rk-unduh').addEventListener('click', function () { $('rk-unduh-pilih').hidden = !$('rk-unduh-pilih').hidden; });
function unduhRekap(jenis, btn) {
  const r = OPS.rekapCetak;
  if (!r) return;
  tombolMuat(btn, true);
  rincianRekap(r).then(function (lengkap) {
    if (jenis === 'xlsx') return unduhBlob(xlsxRekap(lengkap), namaBerkasRekap(lengkap, 'xlsx'));
    return logoJpeg().then(function (g) { unduhBlob(pdfRekap(lengkap, g), namaBerkasRekap(lengkap, 'pdf')); });
  }).then(function () { toast('Rekap diunduh.', 'sukses'); }).catch(function (e) { toast('Gagal membuat berkas: ' + e.message, 'error'); }).finally(function () { tombolMuat(btn, false); });
}
$('btn-rk-pdf').addEventListener('click', function () { unduhRekap('pdf', this); });
$('btn-rk-xlsx').addEventListener('click', function () { unduhRekap('xlsx', this); });

// ---------- Halaman Operasional & Jam Kerja ----------
const LABEL_KUNCI_LOG = { Mulai: 'mulai', Selesai: 'selesai', Status: 'status', DurasiMenit: 'durasi', IzinBuka: 'izin buka', IzinTutup: 'izin tutup', status: 'status',
  periode: 'periode', dibuka: 'dibuka', ditutup: 'ditutup', ditutupOleh: 'ditutup oleh', durasiMenit: 'durasi', omzet: 'omzet', transaksi: 'transaksi', mulai: 'mulai', selesai: 'selesai' };
function nilaiLog(k, v) {
  if (v === undefined || v === null || v === '') return '–';
  if (/durasi/i.test(k)) return fmtDurasiMenit(v);
  if (k === 'omzet') return rp(v);
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(String(v))) return fmtWaktu(v);
  return String(v);
}
function ringkasPerubahan(sebelum, sesudah) {
  const p = function (s) { try { return s ? JSON.parse(s) : {}; } catch (e) { return { info: s }; } };
  const a = p(sebelum), b = p(sesudah);
  const kunci = Object.keys(b).concat(Object.keys(a).filter(function (k) { return !(k in b); }));
  const beda = kunci.filter(function (k) { return String(a[k] === undefined ? '' : a[k]) !== String(b[k] === undefined ? '' : b[k]); });
  if (!beda.length) return '–';
  return beda.map(function (k) { return (LABEL_KUNCI_LOG[k] || k) + ': ' + (k in a ? nilaiLog(k, a[k]) + ' → ' : '') + nilaiLog(k, b[k]); }).join(' · ');
}
function badgeStatusOps(s) {
  const kelas = { Aktif: 'badge-st-terisi', Ditutup: 'badge-st-kosong', Selesai: 'badge-st-tagihan', Batal: 'badge-st-reservasi', Tercatat: 'badge-st-kosong' }[s] || 'badge-st-kosong';
  const label = { Aktif: 'Aktif', Ditutup: 'Ditutup', Selesai: 'Tervalidasi', Batal: 'Dibatalkan', Tercatat: 'Tercatat' }[s] || s;
  return '<span class="badge ' + kelas + '">' + esc(label) + '</span>';
}

HALAMAN.m14 = {
  tampil: function () {
    if (!$('ops-dari').value) this.preset('bulan');
    renderOpsGlobal();
    this.renderStatus();
    this.aturAkses();
    if (OPS.data) this.render(); else $('ops-kpi').innerHTML = kerangka('stat', 3);
    renderKas();
    this.muat();
  },
  segarkan: function () { this.muat(true); },
  aturAkses: function () {
    const admin = adminKah(), d = OPS.data;
    $$('#ops-tab [data-admin]').forEach(function (b) { b.hidden = !admin; });
    $$('#ops-tab [data-kas]').forEach(function (b) { b.hidden = !bolehKas(); });
    if (OPS.tab === 'kas' && !bolehKas()) OPS.tab = 'jam';
    $('ops-karyawan').hidden = !admin;
    $('btn-ops-shift-manual').hidden = !admin;
    if (!admin && ['riwayat', 'aktivitas'].indexOf(OPS.tab) > -1) OPS.tab = 'jam';
    $$('#ops-tab button').forEach(function (b) { b.classList.toggle('aktif', b.getAttribute('data-tab') === OPS.tab); });
    ['jam', 'kas', 'riwayat', 'aktivitas'].forEach(function (t) { $('ops-panel-' + t).hidden = t !== OPS.tab; });
  },
  preset: function (p) {
    const h = hariIni();
    let a = h, z = h;
    if (p === 'minggu') { const d = keDate(h); a = geserHari(h, -((d.getDay() + 6) % 7)); }
    if (p === 'bulan') a = h.slice(0, 8) + '01';
    if (p === 'lalu') { const d = keDate(h.slice(0, 8) + '01'); d.setDate(0); z = tglStr(d); a = z.slice(0, 8) + '01'; }
    $('ops-dari').value = a;
    $('ops-sampai').value = z;
    $$('#ops-preset button').forEach(function (b) { b.classList.toggle('aktif', b.getAttribute('data-preset') === p); });
  },
  muat: function (diam) {
    const self = this, dari = $('ops-dari').value, sampai = $('ops-sampai').value;
    if (!dari || !sampai) { toast('Isi rentang tanggal.', 'error'); return; }
    if (dari > sampai) { tandaiSalah($('ops-dari'), 'Tanggal awal harus sebelum tanggal akhir.'); return; }
    if (!diam) tombolMuat($('btn-ops-tampil'), true);
    panggil('laporanOperasional', dari, sampai, adminKah() ? $('ops-karyawan').value : '').then(function (d) {
      OPS.data = d;
      terapkanOps(d.status);
      if (S.menu === 'm14') self.render();
      muatKas();
    }).catch(gagal).finally(function () { tombolMuat($('btn-ops-tampil'), false); });
  },
  renderStatus: function () {
    const o = S.ops;
    if (!o) return;
    const buka = !!o.periode, p = o.periode, t = o.ditutupHariIni;
    $('ops-hero').className = 'ops-hero ' + (buka ? 'ops-buka' : 'ops-tutup');
    $('ops-status-teks').textContent = buka ? 'SEDANG BEROPERASI' : 'TUTUP';
    $('ops-no').textContent = p ? p.NoPeriode : t ? t.NoPeriode : '';
    $('m14').querySelector('.ops-label').textContent = buka ? 'Durasi operasional' : 'Total operasional hari ini';
    $('ops-info').textContent = buka
      ? 'Dibuka ' + fmtJamWit(p.Mulai) + ' oleh ' + p.DibukaOleh + (p.Lanjutan ? ' · periode lanjutan' : '') + (o.menitHariIni > p.DurasiMenit ? ' · total hari ini ' + fmtDurasiMenit(o.menitHariIni) : '')
      : t ? 'Ditutup ' + fmtJamWit(t.Selesai) + ' oleh ' + t.DitutupOleh + ' · total hari ini ' + fmtDurasiMenit(o.menitHariIni) : 'Cafe belum dibuka hari ini.';
    const jo = o.jamOperasional || { buka: '08:00', tutup: '22:00' };
    $('ops-info').textContent += ' · Jam operasional ' + jo.buka.replace(':', '.') + '–' + jo.tutup.replace(':', '.') + ' WIT';
    const bBuka = $('btn-ops-buka'), bTutup = $('btn-ops-tutup');
    bBuka.disabled = buka || !o.izin.buka || (!!t && !o.bukaKembali);
    bBuka.lastChild.textContent = t && !buka ? 'Buka kembali' : 'Buka Cafe';
    bTutup.disabled = !buka || !o.izin.tutup;
    const catatan = [];
    if (!o.izin.buka && !buka) catatan.push('Anda belum diberi izin membuka cafe.');
    if (!o.izin.tutup && buka) catatan.push('Anda belum diberi izin menutup cafe.');
    if (t && !buka && o.bukaKembali) catatan.push('Masih ada tamu? Cafe bisa dibuka kembali sampai tutup buku 00.01 WIT dan transaksinya tetap tercatat di hari ini.');
    if (buka && o.lewatTengahMalam) catatan.push('Sudah lewat tengah malam. Semua transaksi masih dihitung untuk ' + fmtTanggal(p.Tanggal, true) + ' sampai tombol Tutup Cafe ditekan.');
    else if (buka && o.lewatJamTutup) catatan.push('Sudah lewat jam tutup ' + jo.tutup.replace(':', '.') + ' WIT. Tekan Tutup Cafe bila layanan sudah selesai; transaksi tetap dihitung untuk hari ini sampai cafe ditutup.');
    if (buka && p.DurasiMenit > 16 * 60) catatan.push('Periode sudah berjalan lebih dari 16 jam, kemungkinan lupa ditutup. Admin/Owner dapat mengoreksi jam tutup di tab Buka & tutup.');
    if (!o.kunci) catatan.push('Kunci transaksi saat tutup sedang dimatikan di Pengaturan.');
    $('ops-catatan').hidden = !catatan.length;
    $('ops-catatan').textContent = catatan.join(' ');
    const sf = o.shift;
    $('ops-shift-badge').className = 'badge ' + (sf ? 'badge-st-terisi' : 'badge-st-kosong');
    $('ops-shift-badge').textContent = sf ? 'Sedang bekerja' : 'Belum mulai';
    $('ops-shift-info').textContent = sf ? 'Mulai ' + fmtTanggal(sf.Mulai) + ', ' + fmtJamWit(sf.Mulai) + '. Tekan Selesai Shift saat berhenti bekerja.' : 'Tekan Mulai Shift saat mulai bekerja. Jam kerja dihitung dari shift, bukan dari login.';
    const bs = $('btn-ops-shift');
    bs.className = 'tombol tombol-blok ' + (sf ? 'tombol-bahaya' : 'tombol-utama');
    bs.lastChild.textContent = sf ? 'Selesai Shift' : 'Mulai Shift';
    detakOps();
  },
  render: function () {
    const d = OPS.data;
    if (!d) return;
    this.aturAkses();
    const k = d.kpi, admin = d.admin, o = d.status;
    const namaBulan = function (ym) { return keDate(ym + '-01').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }); };
    // Pilihan karyawan (dipertahankan saat render ulang)
    if (admin) {
      const v = $('ops-karyawan').value;
      isiSelect($('ops-karyawan'), d.karyawan.map(function (x) { return { v: x.ID, t: x.Nama + ' (' + x.Role + ')' }; }), 'Semua karyawan', v);
    }
    const stat = function (ikon, label, nilai, sub, kelas) {
      return '<div class="stat ' + (kelas || '') + '"><span class="stat-ikon"><svg class="ikon"><use href="#' + ikon + '"/></svg></span><span class="stat-label">' + esc(label) + '</span><strong class="stat-nilai">' + esc(nilai) + '</strong><span class="stat-sub">' + esc(sub) + '</span></div>';
    };
    // Tiga angka ringkas untuk rentang yang dipilih (status hari ini sudah tampil di kartu atas)
    const rentang = fmtTanggal(d.dari) + ' – ' + fmtTanggal(d.sampai);
    if (admin) {
      const menitOps = d.grafik.harian.reduce(function (t, x) { return t + num(x.menit); }, 0);
      const sesiTutup = (d.kas || []).filter(function (x) { return x.Status === 'Selesai'; }).length;
      const sel = num(k.selisihKas);
      $('ops-kpi').innerHTML = [
        stat('i-cek', 'Hari cafe buka', ribu(k.hariBuka) + ' hari', rentang),
        stat('i-jam', 'Total jam operasional', fmtJamAngka(menitOps), rentang),
        stat('i-laci', 'Selisih kas laci', sesiTutup ? teksSelisih(sel) : '–', sesiTutup ? sesiTutup + ' sesi kas ditutup' : 'belum ada sesi kas ditutup', sel < 0 ? 'stat-merah' : '')
      ].join('');
    } else {
      const saya = d.rekap[0] || { hariMasuk: 0, shift: 0, menit: 0, lembur: 0 };
      $('ops-kpi').innerHTML = [
        stat('i-cek', 'Hari masuk saya', ribu(saya.hariMasuk) + ' hari', rentang),
        stat('i-jam', 'Jam kerja saya', fmtJamAngka(k.menitKerja), 'shift yang sudah selesai'),
        stat('i-laba', 'Lembur', saya.lembur ? fmtJamAngka(saya.lembur) : '–', 'di atas ' + fmtJamAngka(d.batasMenit) + ' per hari')
      ].join('');
    }
    if (admin && OPS.tab === 'riwayat') this.renderGrafik();
    this.renderTabel();
  },
  renderGrafik: function () {
    const d = OPS.data, g = d.grafik, jam = function (m) { return jamDesimal(m); };
    const sumbuJam = { ticks: { maxTicksLimit: 6, callback: function (v) { return String(Math.round(v * 10) / 10).replace('.', ',') + ' j'; } }, grid: { color: '#EEE9E4' }, beginAtZero: true, suggestedMax: 2 };
    const tip = { callbacks: { label: function (c) { return (c.dataset.label ? c.dataset.label + ': ' : '') + String(c.raw).replace('.', ',') + ' jam'; } } };
    $('ops-judul-harian').textContent = g.perBulan ? 'Jam operasional per bulan' : 'Jam operasional harian';
    grafik('grafik-ops-harian', {
      type: 'bar',
      data: { labels: g.harian.map(function (s) { const t = keDate(s.label.length === 7 ? s.label + '-01' : s.label); return g.perBulan ? t.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }) : t.getDate() + '/' + (t.getMonth() + 1); }),
        datasets: [{ label: 'Operasional', data: g.harian.map(function (s) { return jam(s.menit); }), backgroundColor: '#F57C1F', borderRadius: 5, maxBarThickness: 34 }] },
      options: { maintainAspectRatio: false, animation: { duration: 200 }, plugins: { legend: { display: false }, tooltip: tip }, scales: { y: sumbuJam, x: { grid: { display: false } } } }
    });
  },
  renderTabel: function () {
    const d = OPS.data, admin = d.admin;
    $('ops-batas').textContent = 'Lembur dihitung di atas ' + fmtJamAngka(d.batasMenit) + ' per hari';
    $('tbody-ops-rekap').innerHTML = d.rekap.length ? d.rekap.map(function (r, i) {
      return '<tr>' + td('No', String(i + 1)) + td('Nama karyawan', '<strong>' + esc(r.nama) + '</strong><span class="baris-sub">' + esc(r.role || '') + '</span>') +
        td('Hari masuk', ribu(r.hariMasuk), 'teks-kanan') + td('Jumlah shift', ribu(r.shift), 'teks-kanan') + td('Total jam kerja', '<strong>' + esc(fmtJamAngka(r.menit)) + '</strong>', 'teks-kanan') +
        td('Rata-rata/shift', esc(fmtJamAngka(r.rataShift)), 'teks-kanan') + td('Rata-rata/hari', esc(fmtJamAngka(r.rataHari)), 'teks-kanan') +
        td('Lembur', r.lembur ? '<span class="teks-oranye">' + esc(fmtJamAngka(r.lembur)) + '</span>' : '–', 'teks-kanan') + '</tr>';
    }).join('') : '<tr><td colspan="8" class="kosong">Belum ada shift selesai pada rentang ini.</td></tr>';
    $('tbody-ops-shift').innerHTML = d.shift.length ? d.shift.map(function (s) {
      return '<tr>' + td('Karyawan', '<strong>' + esc(s.NamaPengguna) + '</strong><span class="baris-sub">' + esc(s.Role) + '</span>') + td('Tanggal', esc(fmtTanggal(s.Tanggal))) +
        td('Mulai', esc(fmtJam(s.Mulai))) + td('Selesai', s.Selesai ? esc(fmtJam(s.Selesai)) + (s.LewatTengahMalam ? ' <span class="badge badge-st-reservasi">+1 hari</span>' : '') : '–') +
        td('Durasi', esc(fmtDurasiMenit(s.DurasiMenit)), 'teks-kanan') + td('Status', badgeStatusOps(s.Status)) + td('Keterangan', '<span class="teks-kecil">' + esc(s.Catatan || '') + '</span>') +
        td('', admin ? '<span class="aksi-baris">' + tombolAksi('koreksi-shift', s.ID, 'i-edit', 'Koreksi shift') + '</span>' : '') + '</tr>';
    }).join('') : '<tr><td colspan="8" class="kosong">Belum ada shift pada rentang ini.</td></tr>';
    const kas = d.kas || [];
    const totalSel = kas.filter(function (x) { return x.Status === 'Selesai'; }).reduce(function (t, x) { return t + num(x.Selisih); }, 0);
    $('ops-kas-total').innerHTML = kas.length ? kas.length + ' sesi · total selisih <span class="' + kelasSelisih(totalSel) + '">' + esc(teksSelisih(totalSel)) + '</span>' : '';
    $('tbody-ops-kas').innerHTML = kas.length ? kas.map(function (x) {
      const aktif = x.Status === 'Aktif', lihat = function (v) { return v === undefined || v === null ? '<span class="teks-redup">tersembunyi</span>' : esc(ribu(v)); };
      const tunai = x.TunaiPenjualan === undefined ? undefined : num(x.TunaiPenjualan) + num(x.TunaiKasbon) + num(x.KasMasuk);
      return '<tr>' + td('Tanggal', esc(fmtTanggal(x.Tanggal))) + td('Sesi', '<strong>' + esc(x.NoSesi) + '</strong>' + (aktif ? '<span class="baris-sub">masih terbuka</span>' : '')) +
        td('Dibuka', esc(fmtJam(x.Mulai)) + '<span class="baris-sub">' + esc(x.DibukaOleh) + '</span>') +
        td('Ditutup', x.Selesai ? esc(fmtJam(x.Selesai)) + '<span class="baris-sub">' + esc(x.DitutupOleh || '') + '</span>' : '–') +
        td('Modal awal', esc(ribu(x.ModalAwal)), 'teks-kanan') + td('Tunai masuk', lihat(tunai), 'teks-kanan') +
        td('Keluar & setoran', esc(ribu(num(x.KasKeluar) + num(x.Setoran))), 'teks-kanan') + td('Seharusnya', lihat(x.KasSeharusnya), 'teks-kanan') +
        td('Uang fisik', aktif ? '–' : esc(ribu(x.KasFisik)), 'teks-kanan') +
        td('Selisih', aktif ? '–' : '<span class="' + kelasSelisih(num(x.Selisih)) + '">' + esc(teksSelisih(num(x.Selisih))) + '</span>', 'teks-kanan') +
        td('Catatan', '<span class="teks-kecil">' + esc(x.Catatan || '') + '</span>') +
        td('', aktif ? '' : '<span class="aksi-baris">' + tombolAksi('laporan-kas', x.ID, 'i-struk', 'Lihat laporan tutup kas') + '</span>') + '</tr>';
    }).join('') : '<tr><td colspan="12" class="kosong">Belum ada sesi kas laci pada rentang ini.</td></tr>';
    if (!admin) return;
    $('tbody-ops-periode').innerHTML = d.periode.length ? d.periode.map(function (p) {
      const ket = [p.Catatan, p.LamaBerjalan ? 'Berjalan > 16 jam, kemungkinan lupa ditutup' : ''].filter(Boolean).join(' · ');
      return '<tr>' + td('Tanggal', esc(fmtTanggal(p.Tanggal))) + td('Periode', '<strong>' + esc(p.NoPeriode) + '</strong>' + (p.Lanjutan ? '<span class="baris-sub">lanjutan</span>' : '')) +
        td('Dibuka', esc(fmtJam(p.Mulai)) + '<span class="baris-sub">' + esc(p.DibukaOleh) + '</span>') +
        td('Ditutup', p.Selesai ? esc(fmtJam(p.Selesai)) + (tglDari(p.Selesai) !== p.Tanggal ? ' <span class="badge badge-st-reservasi">+1 hari</span>' : '') + '<span class="baris-sub">' + esc(p.DitutupOleh) + '</span>' : '–') +
        td('Durasi', esc(fmtDurasiMenit(p.DurasiMenit)), 'teks-kanan') + td('Omzet', p.Rekap ? esc(rp(p.Rekap.omzet)) : '–', 'teks-kanan') + td('Status', badgeStatusOps(p.Status)) +
        td('Keterangan', '<span class="teks-kecil">' + esc(ket) + '</span>') +
        td('', '<span class="aksi-baris">' + (p.Rekap ? tombolAksi('rekap-periode', p.ID, 'i-struk', 'Lihat rekap') : '') + tombolAksi('koreksi-periode', p.ID, 'i-edit', 'Koreksi jam buka/tutup') + '</span>') + '</tr>';
    }).join('') : '<tr><td colspan="9" class="kosong">Belum ada riwayat buka/tutup pada rentang ini.</td></tr>';
    // Riwayat aktivitas: periode operasional + shift + tindakan lain dari jejak audit
    const akt = [];
    d.periode.forEach(function (p) {
      akt.push({ nama: p.DibukaOleh, aktivitas: 'Operasional cafe ' + p.NoPeriode, mulai: p.Mulai, selesai: p.Selesai, durasi: p.DurasiMenit, status: p.Status, ket: (p.Selesai ? 'Ditutup oleh ' + p.DitutupOleh : 'Sedang berjalan') + (p.Catatan ? ' · ' + p.Catatan : '') });
    });
    d.shift.forEach(function (s) { akt.push({ nama: s.NamaPengguna, aktivitas: 'Shift kerja', mulai: s.Mulai, selesai: s.Selesai, durasi: s.DurasiMenit, status: s.Status, ket: s.Catatan }); });
    d.log.filter(function (l) { return !/^(Buka cafe|Tutup cafe|Mulai shift|Selesai shift)$/.test(l.Aktivitas); }).forEach(function (l) {
      akt.push({ nama: l.Nama, aktivitas: l.Aktivitas, mulai: l.Waktu, selesai: '', durasi: null, status: 'Tercatat', ket: [l.Keterangan, l.Alasan ? 'Alasan: ' + l.Alasan : ''].filter(Boolean).join(' · ') });
    });
    akt.sort(function (a, b) { return a.mulai < b.mulai ? 1 : -1; });
    OPS.aktivitas = akt;
    $('tbody-ops-aktivitas').innerHTML = akt.length ? akt.slice(0, 200).map(function (a) {
      return '<tr>' + td('Nama pengguna', '<strong>' + esc(a.nama) + '</strong>') + td('Aktivitas', esc(a.aktivitas)) + td('Jam mulai', esc(fmtWaktu(a.mulai))) +
        td('Jam selesai', a.selesai ? esc(fmtWaktu(a.selesai)) : '–') + td('Durasi', a.durasi === null ? '–' : esc(fmtDurasiMenit(a.durasi)), 'teks-kanan') +
        td('Status', badgeStatusOps(a.status)) + td('Keterangan', '<span class="teks-kecil">' + esc(a.ket || '') + '</span>') + '</tr>';
    }).join('') : '<tr><td colspan="7" class="kosong">Belum ada aktivitas pada rentang ini.</td></tr>';
    $('tbody-ops-log').innerHTML = d.log.length ? d.log.map(function (l) {
      return '<tr>' + td('Waktu', esc(fmtWaktu(l.Waktu))) + td('Oleh', '<strong>' + esc(l.Nama) + '</strong><span class="baris-sub">' + esc(l.Role) + '</span>') +
        td('Tindakan', esc(l.Aktivitas) + (l.Keterangan ? '<span class="baris-sub">' + esc(l.Keterangan) + '</span>' : '')) +
        td('Sebelum → sesudah', '<span class="teks-kecil">' + esc(ringkasPerubahan(l.Sebelum, l.Sesudah)) + '</span>') + td('Alasan', '<span class="teks-kecil">' + esc(l.Alasan || '–') + '</span>') + '</tr>';
    }).join('') : '<tr><td colspan="5" class="kosong">Belum ada catatan pada rentang ini.</td></tr>';
    $('tbody-ops-login').innerHTML = (d.login || []).length ? d.login.map(function (l) {
      const kelas = l.Hasil === 'Login berhasil' ? 'badge-st-terisi' : l.Hasil === 'Logout' ? 'badge-st-kosong' : 'badge-st-reservasi';
      return '<tr>' + td('Waktu', esc(fmtWaktu(l.Waktu))) + td('Pengguna', '<strong>' + esc(l.Nama) + '</strong><span class="baris-sub">' + esc(l.Role) + '</span>') +
        td('Hasil', '<span class="badge ' + kelas + '">' + esc(l.Hasil.replace('Login ', '')) + '</span>') + td('Keterangan', '<span class="teks-kecil">' + esc(l.Keterangan || '') + '</span>') + '</tr>';
    }).join('') : '<tr><td colspan="4" class="kosong">Belum ada riwayat login pada rentang ini.</td></tr>';
  },
  bukaKoreksi: function (jenis, id) {
    const d = OPS.data, adalah = function (x) { return x.ID === id; };
    const x = jenis === 'periode' ? d.periode.filter(adalah)[0] : jenis === 'shift' ? d.shift.filter(adalah)[0] : null;
    const keLokal = function (s) { return s ? String(s).slice(0, 16).replace(' ', 'T') : ''; };
    $('kr-jenis').value = jenis;
    $('kr-id').value = x ? x.ID : '';
    $('kr-judul').textContent = jenis === 'periode' ? 'Koreksi jam buka/tutup' : x ? 'Koreksi shift' : 'Tambah shift manual';
    $('kr-info').textContent = jenis === 'periode' ? x.NoPeriode + ' · dibuka ' + x.DibukaOleh + (x.Status === 'Aktif' ? '. Isi jam tutup untuk menutup periode yang lupa ditutup.' : '')
      : x ? x.NamaPengguna + ' · ' + fmtTanggal(x.Tanggal) : 'Untuk karyawan yang lupa menekan Mulai/Selesai Shift.';
    $('kr-label-mulai').textContent = jenis === 'periode' ? 'Jam buka *' : 'Jam mulai *';
    $('kr-label-selesai').textContent = jenis === 'periode' ? 'Jam tutup' + (x.Status === 'Ditutup' ? ' *' : '') : 'Jam selesai' + (x && x.Status === 'Aktif' ? '' : ' *');
    $('kr-karyawan-wrap').hidden = !!x || jenis !== 'shift';
    if (!x && jenis === 'shift') isiSelect($('kr-karyawan'), d.karyawan.map(function (k) { return { v: k.ID, t: k.Nama + ' (' + k.Role + ')' }; }), '— Pilih karyawan —', '');
    $('kr-mulai').value = keLokal(x ? x.Mulai : '');
    $('kr-selesai').value = keLokal(x ? x.Selesai : '');
    $('kr-alasan').value = '';
    $('btn-kr-batalkan').hidden = !(jenis === 'shift' && x && x.Status !== 'Batal');
    bukaModal('modal-koreksi');
  },
  eksporExcel: function () {
    const d = OPS.data;
    if (!d) { toast('Tampilkan data dulu.', 'error'); return; }
    const jamA = function (m) { return jamDesimal(m); };
    const lembar = [{ nama: 'Rekap Jam Kerja', kolom: ['No', 'Nama Karyawan', 'Role', 'Hari Masuk', 'Jumlah Shift', 'Total Jam Kerja', 'Rata-rata Jam/Shift', 'Rata-rata Jam/Hari', 'Lembur (jam)'],
      baris: d.rekap.map(function (r, i) { return [i + 1, r.nama, r.role || '', r.hariMasuk, r.shift, jamA(r.menit), jamA(r.rataShift), jamA(r.rataHari), jamA(r.lembur)]; }) },
    { nama: 'Riwayat Kehadiran', kolom: ['Karyawan', 'Role', 'Tanggal', 'Mulai', 'Selesai', 'Durasi (jam)', 'Status', 'Keterangan'],
      baris: d.shift.map(function (s) { return [s.NamaPengguna, s.Role, s.Tanggal, s.Mulai, s.Selesai || '', jamA(s.DurasiMenit), s.Status === 'Selesai' ? 'Tervalidasi' : s.Status, s.Catatan || '']; }) }];
    if ((d.kas || []).length) {
      lembar.push({ nama: 'Kas Laci', kolom: ['Tanggal', 'Sesi', 'Dibuka', 'Dibuka Oleh', 'Ditutup', 'Ditutup Oleh', 'Modal Awal', 'Penjualan Tunai', 'Pelunasan Kasbon Tunai', 'Kas Masuk', 'Kas Keluar', 'Setoran', 'Kas Seharusnya', 'Uang Fisik', 'Selisih', 'Status', 'Catatan'],
        baris: d.kas.map(function (x) { const ada = function (v) { return v === undefined || v === null ? '' : num(v); }; return [x.Tanggal, x.NoSesi, x.Mulai, x.DibukaOleh, x.Selesai || '', x.DitutupOleh || '', num(x.ModalAwal), ada(x.TunaiPenjualan), ada(x.TunaiKasbon), num(x.KasMasuk), num(x.KasKeluar), num(x.Setoran), ada(x.KasSeharusnya), x.Status === 'Aktif' ? '' : num(x.KasFisik), x.Status === 'Aktif' ? '' : num(x.Selisih), x.Status === 'Aktif' ? 'Terbuka' : 'Ditutup', x.Catatan || '']; }) });
    }
    if (d.admin) {
      lembar.push({ nama: 'Buka & Tutup Cafe', kolom: ['Tanggal', 'Periode', 'Jam Buka', 'Dibuka Oleh', 'Jam Tutup', 'Ditutup Oleh', 'Durasi (jam)', 'Status', 'Transaksi', 'Omzet', 'Laba Kotor', 'Pengeluaran', 'Keterangan'],
        baris: d.periode.map(function (p) { const r = p.Rekap || {}; return [p.Tanggal, p.NoPeriode, p.Mulai, p.DibukaOleh, p.Selesai || '', p.DitutupOleh || '', jamA(p.DurasiMenit), p.Status, num(r.transaksi), num(r.omzet), num(r.labaKotor), num(r.pengeluaran), p.Catatan || '']; }) });
      lembar.push({ nama: 'Riwayat Login', kolom: ['Waktu', 'Pengguna', 'Role', 'Hasil', 'Keterangan'],
        baris: (d.login || []).map(function (l) { return [l.Waktu, l.Nama, l.Role, l.Hasil, l.Keterangan || '']; }) });
      lembar.push({ nama: 'Jejak Audit', kolom: ['Waktu', 'Oleh', 'Role', 'Tindakan', 'Sebelum → Sesudah', 'Alasan', 'Keterangan'],
        baris: d.log.map(function (l) { return [l.Waktu, l.Nama, l.Role, l.Aktivitas, ringkasPerubahan(l.Sebelum, l.Sesudah), l.Alasan || '', l.Keterangan || '']; }) });
    }
    try {
      unduhBlob(buatXlsx(lembar), 'Jam-Kerja-Operasional_' + d.dari + '_' + d.sampai + '.xlsx');
      toast('File Excel sedang diunduh.', 'sukses');
    } catch (e) { gagal(e); }
  },
  eksporPdf: function () {
    const d = OPS.data;
    if (!d) { toast('Tampilkan data dulu.', 'error'); return; }
    const tabel = function (kolom, baris) {
      return '<table class="cl-tabel"><thead><tr>' + kolom.map(function (k) { return '<th>' + esc(k) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        (baris.length ? baris.map(function (r) { return '<tr>' + r.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr><td colspan="' + kolom.length + '">Tidak ada data.</td></tr>') + '</tbody></table>';
    };
    const k = d.kpi;
    let h = '<div class="cl-kepala"><img class="cl-logo" src="' + logoSrc() + '" alt=""><div><strong>' + esc(S.pengaturan.NamaToko || 'Garasi Morasa') + '</strong><span>Coffee &amp; Roastery</span></div></div>' +
      '<h1 class="cl-judul">Laporan Operasional &amp; Jam Kerja</h1><p class="cl-sub">' + esc(fmtTanggal(d.dari, true)) + ' – ' + esc(fmtTanggal(d.sampai, true)) + ' · dicetak ' + esc(fmtWaktu(waktuStr(kini()))) + ' WIT oleh ' + esc(S.pengguna.nama) + '</p>' +
      '<div class="cl-ringkas"><div><span>Hari cafe buka</span><strong>' + k.hariBuka + ' hari</strong></div><div><span>Jam operasional</span><strong>' + esc(fmtJamAngka(d.grafik.harian.reduce(function (t, x) { return t + num(x.menit); }, 0))) + '</strong></div>' +
      '<div><span>Total jam kerja karyawan</span><strong>' + esc(fmtJamAngka(k.menitKerja)) + '</strong></div>' + (d.admin ? '<div><span>Selisih kas laci</span><strong>' + esc(teksSelisih(num(k.selisihKas))) + '</strong></div>' : '') + '</div>' +
      '<h2>Rekapitulasi jam kerja</h2>' + tabel(['No', 'Nama Karyawan', 'Hari Masuk', 'Jumlah Shift', 'Total Jam Kerja', 'Rata-rata Jam/Shift', 'Lembur'],
        d.rekap.map(function (r, i) { return [i + 1, r.nama, r.hariMasuk, r.shift, fmtJamAngka(r.menit), fmtJamAngka(r.rataShift), r.lembur ? fmtJamAngka(r.lembur) : '–']; }));
    if (d.admin) {
      h += '<h2>Riwayat buka &amp; tutup cafe</h2>' + tabel(['Tanggal', 'Periode', 'Dibuka', 'Ditutup', 'Durasi', 'Omzet', 'Keterangan'],
        d.periode.map(function (p) { return [fmtTanggal(p.Tanggal), p.NoPeriode, fmtJam(p.Mulai) + ' · ' + p.DibukaOleh, p.Selesai ? fmtJam(p.Selesai) + ' · ' + p.DitutupOleh : 'masih buka', fmtDurasiMenit(p.DurasiMenit), p.Rekap ? rp(p.Rekap.omzet) : '–', p.Catatan || '']; }));
    }
    if ((d.kas || []).length) {
      h += '<h2>Kas laci</h2>' + tabel(['Tanggal', 'Sesi', 'Dibuka', 'Ditutup', 'Modal awal', 'Seharusnya', 'Uang fisik', 'Selisih', 'Catatan'],
        d.kas.map(function (x) { const t = x.Status === 'Aktif'; return [fmtTanggal(x.Tanggal), x.NoSesi, fmtJam(x.Mulai) + ' · ' + x.DibukaOleh, t ? 'masih terbuka' : fmtJam(x.Selesai) + ' · ' + (x.DitutupOleh || ''), rp(x.ModalAwal), x.KasSeharusnya === undefined ? '–' : rp(x.KasSeharusnya), t ? '–' : rp(x.KasFisik), t ? '–' : teksSelisih(num(x.Selisih)), x.Catatan || '']; }));
    }
    h += '<h2>Riwayat kehadiran</h2>' + tabel(['Karyawan', 'Tanggal', 'Mulai', 'Selesai', 'Durasi', 'Status'],
      d.shift.map(function (s) { return [s.NamaPengguna, fmtTanggal(s.Tanggal), fmtJam(s.Mulai), s.Selesai ? fmtJam(s.Selesai) + (s.LewatTengahMalam ? ' (+1)' : '') : '–', fmtDurasiMenit(s.DurasiMenit), s.Status === 'Selesai' ? 'Tervalidasi' : s.Status]; }));
    if (d.admin && d.log.length) {
      h += '<h2>Jejak audit</h2>' + tabel(['Waktu', 'Oleh', 'Tindakan', 'Sebelum → sesudah', 'Alasan'],
        d.log.map(function (l) { return [fmtWaktu(l.Waktu), l.Nama, l.Aktivitas, ringkasPerubahan(l.Sebelum, l.Sesudah), l.Alasan || '–']; }));
    }
    cetak(h, 'cetak-a4 cetak-laporan');
  }
};
$('ops-preset').addEventListener('click', function (e) { const b = e.target.closest('[data-preset]'); if (b) { HALAMAN.m14.preset(b.getAttribute('data-preset')); HALAMAN.m14.muat(); } });
$('btn-ops-tampil').addEventListener('click', function () { $$('#ops-preset button').forEach(function (b) { b.classList.remove('aktif'); }); HALAMAN.m14.muat(); });
$('ops-karyawan').addEventListener('change', function () { HALAMAN.m14.muat(); });
$('ops-tab').addEventListener('click', function (e) {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  OPS.tab = b.getAttribute('data-tab');
  HALAMAN.m14.aturAkses();
  if (OPS.tab === 'riwayat' && OPS.data && OPS.data.admin) HALAMAN.m14.renderGrafik();
});
$('btn-ops-buka').addEventListener('click', function () { aksiBukaCafe(this); });
$('btn-ops-tutup').addEventListener('click', function () { aksiTutupCafe(this); });
$('btn-ops-shift').addEventListener('click', function () { aksiShift(this); });
$('btn-ops-excel').addEventListener('click', function () { HALAMAN.m14.eksporExcel(); });
$('btn-ops-pdf').addEventListener('click', function () { HALAMAN.m14.eksporPdf(); });
$('btn-ops-shift-manual').addEventListener('click', function () { HALAMAN.m14.bukaKoreksi('shift', ''); });
$('m14').addEventListener('click', function (e) {
  const b = e.target.closest('[data-aksi]');
  if (!b) return;
  const a = b.getAttribute('data-aksi'), id = b.getAttribute('data-id');
  if (a === 'koreksi-shift') HALAMAN.m14.bukaKoreksi('shift', id);
  if (a === 'koreksi-periode') HALAMAN.m14.bukaKoreksi('periode', id);
  if (a === 'laporan-kas') {
    const x = (OPS.data.kas || []).filter(function (k) { return k.ID === id; })[0];
    if (x) tampilLaporanKas(x);
  }
  if (a === 'rekap-periode') {
    const p = OPS.data.periode.filter(function (x) { return x.ID === id; })[0];
    if (p) tampilRekap(Object.assign({ PeriodeID: p.ID, NoPeriode: p.NoPeriode, Mulai: p.Mulai, Selesai: p.Selesai, DurasiMenit: p.DurasiMenit }, p.Rekap));
  }
});
$('kartu-izin').addEventListener('change', function (e) {
  const c = e.target.closest('[data-izin]');
  if (!c) return;
  const id = c.getAttribute('data-id');
  const ambilNilai = function (j) { const el = $('ops-izin').querySelector('[data-izin="' + j + '"][data-id="' + id + '"]'); return el && el.checked ? 'Ya' : 'Tidak'; };
  c.disabled = true;
  panggil('simpanIzinKasir', { penggunaId: id, izinBuka: ambilNilai('buka'), izinTutup: ambilNilai('tutup') }).then(function () {
    toast('Izin diperbarui.', 'sukses');
    const x = (AT.pengguna || []).filter(function (i) { return i.ID === id; })[0];
    if (x) { x.IzinBuka = ambilNilai('buka'); x.IzinTutup = ambilNilai('tutup'); }
  }).catch(function (err) { c.checked = !c.checked; gagal(err); }).finally(function () { c.disabled = false; });
});
$('form-koreksi').addEventListener('submit', function (e) {
  e.preventDefault();
  const jenis = $('kr-jenis').value, id = $('kr-id').value;
  if (!$('kr-mulai').value) return tandaiSalah($('kr-mulai'), 'Isi jam mulai.');
  if ($('kr-selesai').value && $('kr-selesai').value <= $('kr-mulai').value) return tandaiSalah($('kr-selesai'), 'Jam selesai harus setelah jam mulai.');
  if (!id && jenis === 'shift' && !$('kr-karyawan').value) return tandaiSalah($('kr-karyawan'), 'Pilih karyawan.');
  if ($('kr-alasan').value.trim().length < 5) return tandaiSalah($('kr-alasan'), 'Tuliskan alasan koreksi (minimal 5 karakter).');
  const data = { id: id, penggunaId: $('kr-karyawan').value, mulai: $('kr-mulai').value, selesai: $('kr-selesai').value, alasan: $('kr-alasan').value.trim() };
  tombolMuat($('btn-kr-simpan'), true);
  panggil(jenis === 'periode' ? 'koreksiPeriode' : 'koreksiShift', data).then(function (st) {
    tutupModal('modal-koreksi');
    toast('Koreksi disimpan dan tercatat di jejak audit.', 'sukses');
    if (st && st.waktuServer) terapkanOps(st); else segarkanStatusOps();
    HALAMAN.m14.muat(true);
  }).catch(gagal).finally(function () { tombolMuat($('btn-kr-simpan'), false); });
});
$('btn-kr-batalkan').addEventListener('click', function () {
  const alasan = $('kr-alasan').value.trim();
  if (alasan.length < 5) { tandaiSalah($('kr-alasan'), 'Tuliskan alasan pembatalan (minimal 5 karakter).'); return; }
  konfirmasi({ judul: 'Batalkan shift ini?', pesan: 'Shift yang dibatalkan tidak dihitung sebagai jam kerja. Riwayatnya tetap tersimpan di jejak audit.', ya: 'Batalkan shift' }).then(function (ya) {
    if (!ya) return;
    panggil('koreksiShift', { id: $('kr-id').value, batal: true, alasan: alasan }).then(function () {
      tutupModal('modal-koreksi');
      toast('Shift dibatalkan.', 'sukses');
      segarkanStatusOps();
      HALAMAN.m14.muat(true);
    }).catch(gagal);
  });
});
// ===== AKHIR BLOK: M14_OPERASIONAL =====


// ===== BLOK: PUBLIK =====
const PB = { kode: '', data: null, peta: null, kategori: 'Semua', keranjang: [], kodeKirim: '', timer: null };
function petaPublik(d) {
  const grup = {}, opsi = {};
  d.grupVarian.slice().sort(function (a, b) { return num(a.Urutan) - num(b.Urutan); }).forEach(function (g) { (grup[g.MenuID] = grup[g.MenuID] || []).push(g); });
  d.opsiVarian.forEach(function (o) { (opsi[o.GrupID] = opsi[o.GrupID] || []).push(o); });
  const menu = {};
  d.menu.forEach(function (m) { menu[m.ID] = m; });
  return { grup: grup, opsi: opsi, menu: menu };
}
const Publik = {
  mulai: function (kode) {
    PB.kode = kode;
    $('halaman-publik').hidden = false;
    PB.keranjang = simpanLokal.ambil('gm_keranjang_' + kode, []);
    $('pub-pesan').hidden = true;
    $('pub-katalog').hidden = false;
    $('pub-kategori').innerHTML = '<span class="skeleton skel-chip"></span><span class="skeleton skel-chip"></span><span class="skeleton skel-chip"></span>';
    $('pub-menu').innerHTML = kerangka('kartu', 6);
    panggil('menuPublik', kode).then(function (d) {
      PB.data = d;
      PB.peta = petaPublik(d);
      $('pub-pesan').hidden = true;
      $('pub-katalog').hidden = false;
      $('pub-toko').textContent = d.toko.nama;
      document.title = 'Menu · ' + d.toko.nama;
      $('pub-alamat').textContent = d.toko.alamat || '';
      $('pub-meja').textContent = d.meja ? 'Meja ' + d.meja.nomor + (d.meja.area ? ' · ' + d.meja.area : '') : 'Stasiun Bar';
      PB.keranjang = PB.keranjang.filter(function (k) { return PB.peta.menu[k.menuId]; });
      Publik.render();
      const terakhir = simpanLokal.ambil('gm_pesanan_' + kode, null);
      if (terakhir && Date.now() - terakhir.waktu < 6 * 3600000) Publik.tampilStatus(terakhir.kodeUnik);
    }).catch(function (e) { $('pub-katalog').hidden = true; $('pub-pesan').hidden = false; $('pub-pesan').textContent = e.message; });
  },
  harga: function (k) { return PB.data.tampilkanHarga ? k.harga * k.qty : 0; },
  render: function () {
    const d = PB.data;
    const cari = $('pub-cari').value.trim().toLowerCase();
    const kat = d.kategori.filter(function (k) { return d.menu.some(function (m) { return m.KategoriID === k.ID; }); });
    $('pub-kategori').innerHTML = '<button type="button" class="chip' + (PB.kategori === 'Semua' ? ' aktif' : '') + '" data-kat="Semua">Semua<span class="chip-jml">' + d.menu.length + '</span></button>' +
      kat.map(function (k) {
        const n = d.menu.filter(function (m) { return m.KategoriID === k.ID; }).length;
        return '<button type="button" class="chip' + (PB.kategori === k.ID ? ' aktif' : '') + '" data-kat="' + esc(k.ID) + '">' + esc(k.NamaKategori) + '<span class="chip-jml">' + n + '</span></button>';
      }).join('');
    const urut = {};
    d.kategori.forEach(function (k, i) { urut[k.ID] = i; });
    const daftar = d.menu.filter(function (m) { return (PB.kategori === 'Semua' || m.KategoriID === PB.kategori) && (!cari || (m.NamaMenu + ' ' + m.Deskripsi).toLowerCase().indexOf(cari) > -1); })
      .sort(function (a, b) { return (num(urut[a.KategoriID]) - num(urut[b.KategoriID])) || a.NamaMenu.localeCompare(b.NamaMenu); });
    const qty = {}, total = {};
    PB.keranjang.forEach(function (k) {
      if (!k.opsiIds.length && !k.catatan) qty[k.menuId] = k.qty;
      total[k.menuId] = (total[k.menuId] || 0) + k.qty;
    });
    $('pub-menu').innerHTML = daftar.length ? daftar.map(function (m) {
      const kat2 = d.kategori.filter(function (k) { return k.ID === m.KategoriID; })[0];
      const adaVarian = (PB.peta.grup[m.ID] || []).length;
      const id = esc(m.ID);
      let aksi = '';
      if (d.bolehPesan) {
        if (total[m.ID]) aksi = '<button type="button" class="pk-tambah pk-ada" data-pub="' + (adaVarian ? 'pilih' : 'tambah') + '" data-id="' + id + '" aria-label="' + esc(m.NamaMenu) + ' sudah di keranjang, tambah lagi"><svg class="ikon"><use href="#i-cek"/></svg><span class="pk-jml">' + total[m.ID] + '</span></button>';
        else aksi = '<button type="button" class="pk-tambah" data-pub="' + (adaVarian ? 'pilih' : 'tambah') + '" data-id="' + id + '" aria-label="Tambah ' + esc(m.NamaMenu) + '"><svg class="ikon"><use href="#i-tambah"/></svg></button>';
      }
      const foto = fotoKartu(m, kat2 && kat2.Jenis === 'Minuman' ? 'i-kasir' : 'i-dapur');
      return '<article class="pk" data-pub="detail" data-id="' + id + '"><div class="pk-foto">' + foto + '</div><div class="pk-isi"><h3 class="pk-nama">' + esc(m.NamaMenu) + '</h3>' +
        '<div class="pk-bawah"><span class="pk-harga">' + (d.tampilkanHarga ? (adaVarian ? '<small>mulai</small>' : '') + esc(rp(m.Harga)) : '') + '</span>' + aksi + '</div></div></article>';
    }).join('') : '<p class="kosong pk-kosong-daftar">Menu tidak ditemukan.</p>';
    const n = jumlah(PB.keranjang, function (k) { return k.qty; });
    $('pub-bar').hidden = !n || !$('pub-status').hidden;
    $('pub-jumlah').textContent = n;
    $('pub-total').textContent = d.tampilkanHarga ? rp(jumlah(PB.keranjang, Publik.harga)) : n + ' item';
    simpanLokal.taruh('gm_keranjang_' + PB.kode, PB.keranjang);
  },
  tambah: function (menu, qty, opsi, catatan, diam) {
    const h = hitungHargaItem(menu, opsi, PB.peta);
    const kunci = menu.ID + '|' + opsi.slice().sort().join(',') + '|' + catatan;
    const ada = PB.keranjang.filter(function (k) { return k.kunci === kunci; })[0];
    if (ada) ada.qty += qty;
    else PB.keranjang.push({ kunci: kunci, menuId: menu.ID, nama: menu.NamaMenu, opsiIds: opsi, varian: h.varian, harga: h.harga, qty: qty, catatan: catatan });
    this.render();
    if (!diam) toast(menu.NamaMenu + ' ditambahkan.', 'sukses');
  },
  renderKeranjang: function () {
    const d = PB.data;
    $('pub-item').innerHTML = PB.keranjang.length ? PB.keranjang.map(function (k, i) {
      return '<div class="item"><span class="item-teks"><span class="item-nama">' + esc(k.nama) + '</span>' + (k.varian || k.catatan ? '<span class="item-sub">' + esc([k.varian, k.catatan].filter(Boolean).join(' · ')) + '</span>' : '') +
        '</span><span class="stepper stepper-kecil"><button type="button" data-keranjang="kurang" data-i="' + i + '" aria-label="Kurangi"><svg class="ikon"><use href="#i-kurang"/></svg></button><span>' + k.qty +
        '</span><button type="button" data-keranjang="tambah" data-i="' + i + '" aria-label="Tambah"><svg class="ikon"><use href="#i-tambah"/></svg></button></span>' + (d.tampilkanHarga ? '<span class="item-harga">' + esc(ribu(k.harga * k.qty)) + '</span>' : '') + '</div>';
    }).join('') : '<p class="kosong">Keranjang masih kosong.</p>';
    if (d.tampilkanHarga) {
      const sub = jumlah(PB.keranjang, Publik.harga);
      const pj = d.pajak.termasuk ? Math.round(sub - sub / (1 + d.pajak.tarif / 100)) : Math.round(sub * d.pajak.tarif / 100);
      $('pub-ringkas').innerHTML = '<div><span>Subtotal</span><span class="angka">' + ribu(sub) + '</span></div><div><span>' + esc(d.pajak.jenis + ' ' + d.pajak.tarif + '%' + (d.pajak.termasuk ? ' (termasuk)' : '')) + '</span><span class="angka">' + ribu(pj) +
        '</span></div><div class="total-besar"><span>Perkiraan total</span><span class="angka">' + rp(d.pajak.termasuk ? sub : sub + pj) + '</span></div>';
    } else $('pub-ringkas').innerHTML = '';
    $('pub-info').hidden = d.bolehPesan;
    $('pub-info').textContent = d.cafeTutup ? 'Cafe sedang tutup. Menu tetap bisa dilihat, tetapi pesanan belum bisa dikirim.' : 'Pemesanan dari meja sedang tidak tersedia. Silakan sebutkan pesanan ini ke kasir atau pelayan.';
    $('btn-pub-kirim').hidden = !d.bolehPesan;
    $('btn-pub-kirim').disabled = !PB.keranjang.length;
  },
  kirim: function () {
    if (!PB.keranjang.length) return;
    if (!PB.kodeKirim) PB.kodeKirim = uuid();
    const btn = $('btn-pub-kirim');
    tombolMuat(btn, true);
    panggil('pesanDariQR', PB.kode, {
      kodeUnik: PB.kodeKirim, namaTamu: $('pub-nama').value.trim(), catatan: $('pub-catatan').value.trim(),
      items: PB.keranjang.map(function (k) { return { menuId: k.menuId, qty: k.qty, opsiIds: k.opsiIds, catatan: k.catatan }; })
    }).then(function (r) {
      simpanLokal.taruh('gm_pesanan_' + PB.kode, { kodeUnik: r.kodeUnik, waktu: Date.now() });
      PB.keranjang = [];
      PB.kodeKirim = '';
      $('pub-catatan').value = '';
      $('pub-keranjang').hidden = true;
      Publik.render();
      toast('Pesanan ' + r.noPesanan + ' terkirim ke kasir.', 'sukses');
      Publik.tampilStatus(r.kodeUnik);
    }).catch(function (e) { toast(e.jaringan ? 'Koneksi bermasalah. Pesanan belum terkirim, coba lagi.' : e.message, 'error'); })
      .finally(function () { tombolMuat(btn, false); });
  },
  tampilStatus: function (kodeUnik) {
    PB.status = kodeUnik;
    $('pub-katalog').hidden = true;
    $('pub-status').hidden = false;
    $('pub-bar').hidden = true;
    this.muatStatus();
    clearInterval(PB.timer);
    PB.timer = setInterval(function () { if (!document.hidden && !$('pub-status').hidden) Publik.muatStatus(true); }, 15000);
  },
  muatStatus: function (diam) {
    if (!diam) $('pub-status-judul').textContent = 'Memuat…';
    (diam ? panggilLatar : panggil)('statusPesananPublik', PB.kode, PB.status).then(function (s) {
      const judul = { Menunggu: 'Menunggu konfirmasi kasir', Diterima: 'Diterima kasir', Dibuat: 'Sedang dibuat', Siap: 'Siap diantar', Diantar: 'Sudah diantar', Selesai: 'Pesanan selesai', Ditolak: 'Pesanan ditolak kasir' }[s.tahap];
      $('pub-status-no').textContent = s.noPesanan;
      $('pub-status-judul').textContent = judul;
      const urut = ['Menunggu', 'Diterima', 'Dibuat', 'Siap'];
      const pos = s.tahap === 'Diantar' || s.tahap === 'Selesai' ? 4 : urut.indexOf(s.tahap);
      $('pub-tahap').innerHTML = s.tahap === 'Ditolak' ? '<div class="tahap-item kini"><span class="tahap-titik"></span>Silakan hubungi kasir atau pelayan.</div>' :
        ['Pesanan dikirim', 'Diterima kasir', 'Sedang dibuat', 'Siap diantar ke meja'].map(function (l, i) {
          return '<div class="tahap-item' + (i < pos ? ' selesai' : i === pos ? ' kini' : '') + '"><span class="tahap-titik"></span>' + esc(l) + '</div>';
        }).join('');
      $('pub-status-item').innerHTML = s.item.map(function (i) { return barisDaftar(i.Qty + '× ' + i.NamaMenu, [i.Varian, i.Catatan].filter(Boolean).join(' · '), PB.data && PB.data.tampilkanHarga ? ribu(i.Subtotal) : ''); }).join('');
      $('pub-status-total').innerHTML = PB.data && PB.data.tampilkanHarga ? '<div><span>Subtotal</span><span class="angka">' + ribu(s.subtotal) + '</span></div>' + (s.diskon ? '<div><span>Diskon</span><span class="angka">-' + ribu(s.diskon) + '</span></div>' : '') +
        '<div><span>Pajak ' + esc(s.jenisPajak) + '</span><span class="angka">' + ribu(s.pajak) + '</span></div><div class="total-besar"><span>Total</span><span class="angka">' + rp(s.total) + '</span></div>' : '';
      if (['Selesai', 'Ditolak'].indexOf(s.tahap) > -1) clearInterval(PB.timer);
    }).catch(function (e) { if (!diam) { $('pub-status-judul').textContent = 'Status belum bisa dimuat'; toast(e.message, 'error'); } });
  }
};
$('pub-kategori').addEventListener('click', function (e) { const b = e.target.closest('[data-kat]'); if (b) { PB.kategori = b.getAttribute('data-kat'); Publik.render(); } });
$('pub-cari').addEventListener('input', function () { clearTimeout(jedaCari); jedaCari = setTimeout(function () { if (PB.data) { $('pub-status').hidden = true; $('pub-katalog').hidden = false; Publik.render(); } }, 250); });
$('pub-menu').addEventListener('click', function (e) {
  const b = e.target.closest('[data-pub]');
  if (!b) return;
  const menu = PB.peta.menu[b.getAttribute('data-id')], a = b.getAttribute('data-pub');
  if (a === 'detail') {
    bukaVarian(menu, { mode: 'publik', peta: PB.peta, label: PB.data.bolehPesan ? 'Tambah ke keranjang' : 'Tutup', selesai: function (r) { if (PB.data.bolehPesan) Publik.tambah(r.menu, r.qty, r.opsi, r.catatan); } });
    $('btn-varian-simpan').hidden = !PB.data.bolehPesan;
    return;
  }
  if (a === 'pilih') { bukaVarian(menu, { mode: 'publik', peta: PB.peta, label: 'Tambah', selesai: function (r) { Publik.tambah(r.menu, r.qty, r.opsi, r.catatan); } }); return; }
  const k = PB.keranjang.filter(function (x) { return x.menuId === menu.ID && !x.opsiIds.length && !x.catatan; })[0];
  if (a === 'tambah') { if (k) { k.qty++; Publik.render(); } else Publik.tambah(menu, 1, [], '', true); }
  if (a === 'kurang' && k) { k.qty--; if (k.qty < 1) PB.keranjang.splice(PB.keranjang.indexOf(k), 1); Publik.render(); }
});
$('btn-pub-semua').addEventListener('click', function () {
  PB.kategori = 'Semua';
  $('pub-cari').value = '';
  Publik.render();
  $('pub-kategori').scrollLeft = 0;
});
$('pub-bar').addEventListener('click', function () { Publik.renderKeranjang(); $('pub-keranjang').hidden = false; });
$('btn-pub-tutup').addEventListener('click', function () { $('pub-keranjang').hidden = true; });
$('pub-item').addEventListener('click', function (e) {
  const b = e.target.closest('[data-keranjang]');
  if (!b) return;
  const i = num(b.getAttribute('data-i')), k = PB.keranjang[i];
  if (b.getAttribute('data-keranjang') === 'tambah') k.qty++; else { k.qty--; if (k.qty < 1) PB.keranjang.splice(i, 1); }
  Publik.render();
  Publik.renderKeranjang();
  if (!PB.keranjang.length) $('pub-keranjang').hidden = true;
});
$('btn-pub-kirim').addEventListener('click', function () { Publik.kirim(); });
$('btn-pub-segarkan').addEventListener('click', function () { Publik.muatStatus(false); });
$('btn-pub-pesan-lagi').addEventListener('click', function () {
  clearInterval(PB.timer);
  $('pub-status').hidden = true;
  $('pub-katalog').hidden = false;
  Publik.render();
  window.scrollTo(0, 0);
});
// ===== AKHIR BLOK: PUBLIK =====


// ===== BLOK: PILIHAN_MODERN =====
// Dropdown modern untuk semua <select class="input">. <select> asli tetap ada (tersembunyi) sebagai sumber nilai,
// jadi seluruh kode lama (value, change, isiSelect, reset, tandaiSalah) tetap bekerja tanpa diubah.
const DD = { sel: null, tombol: null, idx: -1, daftar: [], pop: null, latar: null };
const deskValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
const deskIndex = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');
function pecahOpsi(t) {
  const i = String(t).indexOf(' · ');
  return i > 0 ? [t.slice(0, i), t.slice(i + 3)] : [t, ''];
}
function sinkronPilihan(sel) {
  const b = sel._pilihan;
  if (!b) return;
  const o = sel.options[sel.selectedIndex];
  const kosong = !o || o.value === '';
  const bagian = pecahOpsi(o ? o.text : '');
  b.querySelector('.pl-label').innerHTML = esc(bagian[0] || '—') + (bagian[1] ? ' <small>' + esc(bagian[1]) + '</small>' : '');
  b.classList.toggle('pl-kosong', kosong);
  b.disabled = sel.disabled;
  b.classList.toggle('salah', sel.classList.contains('salah'));
}
function pasangPilihan(sel) {
  if (sel._pilihan) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = sel.className.replace(/\bsalah\b/, '') + ' pl-tombol';
  b.setAttribute('aria-haspopup', 'listbox');
  b.setAttribute('aria-expanded', 'false');
  const lbl = sel.id ? document.querySelector('label[for="' + sel.id + '"]') : null;
  if (lbl) { if (!lbl.id) lbl.id = 'lbl-' + sel.id; b.setAttribute('aria-labelledby', lbl.id + ' ' + (b.id = 'pl-' + sel.id)); }
  b.innerHTML = '<span class="pl-label"></span><svg class="ikon pl-panah"><use href="#i-kembali"/></svg>';
  sel.insertAdjacentElement('afterend', b);
  sel.classList.add('pl-asli');
  sel.tabIndex = -1;
  sel.setAttribute('aria-hidden', 'true');
  sel._pilihan = b;
  b._sel = sel;
  Object.defineProperty(sel, 'value', { configurable: true, get: function () { return deskValue.get.call(this); }, set: function (v) { deskValue.set.call(this, v); sinkronPilihan(this); } });
  Object.defineProperty(sel, 'selectedIndex', { configurable: true, get: function () { return deskIndex.get.call(this); }, set: function (v) { deskIndex.set.call(this, v); sinkronPilihan(this); } });
  new MutationObserver(function () { sinkronPilihan(sel); }).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'disabled'] });
  sel.addEventListener('change', function () { sinkronPilihan(sel); });
  sel.addEventListener('focus', function () { b.focus(); });
  if (sel.form) sel.form.addEventListener('reset', function () { setTimeout(function () { sinkronPilihan(sel); }, 0); });
  b.addEventListener('click', function () { if (DD.sel === sel) tutupPilihan(); else bukaPilihan(sel); });
  b.addEventListener('keydown', function (e) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].indexOf(e.key) > -1 && DD.sel !== sel) { e.preventDefault(); bukaPilihan(sel); }
  });
  sinkronPilihan(sel);
}
function renderPilihan(filter) {
  const sel = DD.sel, f = String(filter || '').toLowerCase();
  DD.daftar = [];
  const isi = Array.prototype.map.call(sel.options, function (o, i) {
    if (f && o.text.toLowerCase().indexOf(f) < 0) return '';
    DD.daftar.push(i);
    const bagian = pecahOpsi(o.text), dipilih = i === sel.selectedIndex;
    return '<button type="button" role="option" class="pl-item' + (o.value === '' ? ' pl-item-kosong' : '') + (dipilih ? ' dipilih' : '') + '" data-i="' + i + '" aria-selected="' + dipilih + '"' + (o.disabled ? ' disabled' : '') + '>' +
      '<span class="pl-teks">' + esc(bagian[0]) + (bagian[1] ? '<small class="pl-tag pl-tag-' + esc(bagian[1].split(' ')[0].toLowerCase()) + '">' + esc(bagian[1]) + '</small>' : '') + '</span>' +
      '<svg class="ikon pl-cek"><use href="#i-cek"/></svg></button>';
  }).join('');
  DD.pop.querySelector('.pl-daftar').innerHTML = isi || '<p class="pl-nihil">Tidak ada pilihan yang cocok.</p>';
  DD.idx = DD.daftar.indexOf(sel.selectedIndex);
  sorotPilihan(false);
}
function sorotPilihan(gulir) {
  $$('.pl-item', DD.pop).forEach(function (el) { el.classList.toggle('sorot', num(el.getAttribute('data-i')) === DD.daftar[DD.idx]); });
  const el = DD.pop.querySelector('.pl-item.sorot') || DD.pop.querySelector('.pl-item.dipilih');
  if (el && gulir !== false) el.scrollIntoView({ block: 'nearest' });
  else if (el) el.scrollIntoView({ block: 'center' });
}
function posisiPilihan() {
  if (!DD.sel) return;
  const pop = DD.pop, r = DD.tombol.getBoundingClientRect();
  if (window.innerWidth < 600) { pop.className = 'pl-pop pl-lembar'; pop.style.cssText = ''; return; }
  pop.className = 'pl-pop';
  const lebar = Math.max(r.width, 250), tinggi = Math.min(pop.scrollHeight, 340);
  const bawah = window.innerHeight - r.bottom - 12, atas = r.top - 12;
  const keAtas = bawah < Math.min(tinggi, 240) && atas > bawah;
  pop.style.left = Math.min(Math.max(8, r.left), window.innerWidth - lebar - 8) + 'px';
  pop.style.width = lebar + 'px';
  pop.style.maxHeight = Math.max(160, Math.min(340, keAtas ? atas : bawah)) + 'px';
  pop.style.top = keAtas ? 'auto' : (r.bottom + 6) + 'px';
  pop.style.bottom = keAtas ? (window.innerHeight - r.top + 6) + 'px' : 'auto';
  pop.classList.toggle('ke-atas', keAtas);
}
function bukaPilihan(sel) {
  tutupPilihan();
  if (sel.disabled) return;
  if (!DD.pop) {
    DD.latar = document.createElement('div');
    DD.latar.className = 'pl-latar';
    DD.latar.addEventListener('click', tutupPilihan);
    DD.pop = document.createElement('div');
    DD.pop.setAttribute('role', 'listbox');
    DD.pop.tabIndex = -1;
    DD.pop.innerHTML = '<div class="pl-kepala"><strong class="pl-judul"></strong><label class="pl-cari"><svg class="ikon"><use href="#i-cari"/></svg><input type="search" placeholder="Cari…" aria-label="Cari pilihan"></label></div><div class="pl-daftar"></div>';
    document.body.appendChild(DD.latar);
    document.body.appendChild(DD.pop);
    DD.pop.addEventListener('mousedown', function (e) { if (!e.target.closest('input')) e.preventDefault(); });
    DD.pop.addEventListener('click', function (e) { const it = e.target.closest('.pl-item'); if (it && !it.disabled) pilihOpsi(num(it.getAttribute('data-i'))); });
    DD.pop.querySelector('input').addEventListener('input', function () { renderPilihan(this.value); posisiPilihan(); });
    DD.pop.addEventListener('keydown', navigasiPilihan);
  }
  DD.sel = sel;
  DD.tombol = sel._pilihan;
  DD.tombol.setAttribute('aria-expanded', 'true');
  DD.tombol.classList.add('terbuka');
  const lbl = sel.id ? document.querySelector('label[for="' + sel.id + '"]') : null;
  DD.pop.querySelector('.pl-judul').textContent = lbl ? lbl.textContent.replace('*', '').trim() : 'Pilih';
  const cari = sel.options.length > 8;
  DD.pop.querySelector('.pl-cari').hidden = !cari;
  DD.pop.querySelector('input').value = '';
  renderPilihan('');
  DD.pop.hidden = false;
  DD.latar.hidden = window.innerWidth >= 600;
  posisiPilihan();
  requestAnimationFrame(function () { DD.pop.classList.add('tampil'); });
  if (cari && window.innerWidth >= 600) DD.pop.querySelector('input').focus(); else DD.pop.focus({ preventScroll: true });
}
function tutupPilihan(kembaliFokus) {
  if (!DD.sel) return;
  DD.tombol.setAttribute('aria-expanded', 'false');
  DD.tombol.classList.remove('terbuka');
  DD.pop.hidden = true;
  DD.pop.classList.remove('tampil');
  DD.latar.hidden = true;
  if (kembaliFokus) DD.tombol.focus();
  DD.sel = null;
}
function pilihOpsi(i) {
  const sel = DD.sel;
  const berubah = sel.selectedIndex !== i;
  sel.selectedIndex = i;
  tutupPilihan(true);
  if (berubah) {
    sel.dispatchEvent(new Event('input', { bubbles: true }));
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }
}
function navigasiPilihan(e) {
  if (!DD.sel) return;
  if (e.key === 'Escape') { e.preventDefault(); tutupPilihan(true); return; }
  if (e.key === 'Tab') { tutupPilihan(); return; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const n = DD.daftar.length;
    if (!n) return;
    DD.idx = e.key === 'ArrowDown' ? Math.min(n - 1, DD.idx + 1) : Math.max(0, DD.idx - 1);
    sorotPilihan(true);
  }
  if (e.key === 'Enter' && DD.idx > -1) { e.preventDefault(); pilihOpsi(DD.daftar[DD.idx]); }
}
document.addEventListener('mousedown', function (e) { if (DD.sel && !DD.pop.contains(e.target) && !DD.tombol.contains(e.target)) tutupPilihan(); });
window.addEventListener('resize', function () { if (DD.sel) posisiPilihan(); });
document.addEventListener('scroll', function (e) { if (DD.sel && !DD.pop.contains(e.target)) posisiPilihan(); }, true);
$$('select.input').forEach(pasangPilihan);
// ===== AKHIR BLOK: PILIHAN_MODERN =====



// ===== BLOK: PWA =====
// Aplikasi bisa dipasang di layar utama HP/tablet/PC dan tetap terbuka saat internet mati (lihat sw.js).
let promptPasang = null;
function sudahTerpasang() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
function perangkatApple() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
function perbaruiTombolPasang() {
  const tampil = !sudahTerpasang() && (!!promptPasang || perangkatApple());
  $('btn-pasang').hidden = !tampil;
  $('btn-pasang-hp').hidden = !tampil;
}
function pasangAplikasi() {
  $('sheet-lainnya').hidden = true;
  if (promptPasang) {
    const p = promptPasang;
    promptPasang = null;
    p.prompt();
    (p.userChoice || Promise.resolve({})).then(function (r) { if (r && r.outcome === 'accepted') toast('Aplikasi sedang dipasang di perangkat ini.', 'sukses'); perbaruiTombolPasang(); });
    return;
  }
  konfirmasi({
    judul: 'Pasang di iPhone/iPad',
    pesan: 'Buka halaman ini di Safari, ketuk tombol Bagikan (kotak dengan panah ke atas), lalu pilih "Tambah ke Layar Utama". Aplikasi akan muncul sebagai ikon Garasi Morasa.',
    ya: 'Mengerti', tidak: 'Tutup', bahaya: false
  });
}
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); promptPasang = e; perbaruiTombolPasang(); });
window.addEventListener('appinstalled', function () { promptPasang = null; perbaruiTombolPasang(); toast('Aplikasi Garasi Morasa terpasang.', 'sukses'); });
$('btn-pasang').addEventListener('click', pasangAplikasi);
$('btn-pasang-hp').addEventListener('click', pasangAplikasi);
function daftarkanSW() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext || !/^https?:$/.test(location.protocol)) return;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function () { /* PWA tidak aktif; aplikasi tetap berjalan normal */ });
}
// ===== AKHIR BLOK: PWA =====

// ===== BLOK: MULAI =====
(function mulai() {
  const logo = logoSrc();
  $$('.logo-img').forEach(function (img) { if (!img.getAttribute('src')) img.setAttribute('src', logo); });
  ['m4-diterima', 'po-dp', 'plg-batas', 'bp-jumlah', 'mn-harga', 'mn-modal', 'op-harga', 'pk-jumlah', 'kb-modal', 'km-jumlah', 'kt-fisik'].forEach(function (id) { formatRupiahInput($(id)); });
  const kodeQR = String(new URLSearchParams(location.search).get('menu') || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  if (kodeQR) { Publik.mulai(kodeQR); return; }
  daftarkanSW();
  perbaruiTombolPasang();
  S.token = sesiLokal.ambil('gm_token');
  if (!S.token) { tampilLogin(''); return; }
  const cache = simpanLokal.ambil('gm_cache', null);
  if (!navigator.onLine && cache) {
    S.offline = true;
    mulaiApp(cache);
    toast('Mode offline: memakai data terakhir di perangkat ini.', 'info');
    return;
  }
  panggil('muatAwal').then(mulaiApp).catch(function (e) {
    if (e.jaringan && cache) { mulaiApp(cache); toast('Mode offline: memakai data terakhir di perangkat ini.', 'info'); return; }
    if (e.ganti) {
      $('halaman-login').hidden = false;
      mintaGantiWajib().then(function (ok) { if (ok) panggil('muatAwal').then(mulaiApp).catch(function (er) { tampilLogin(er.message); }); });
      return;
    }
    if (!e.server || !/sesi|login/i.test(e.message)) tampilLogin(e.message);
  });
})();
// ===== AKHIR BLOK: MULAI =====
})();
