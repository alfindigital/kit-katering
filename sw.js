// Service worker: simpan berkas aplikasi supaya bisa dibuka tanpa internet.
// Ambil dari simpanan dulu. Naikkan VERSI setiap kali berkas aplikasi berubah.
const VERSI = 'kit-katering-v1';
const BERKAS = [
  './', 'index.html', 'css/style.css', 'manifest.webmanifest',
  'js/angka.js', 'js/antar.js', 'js/app.js', 'js/contoh.js', 'js/ctx.js', 'js/oven.js', 'js/rekap.js', 'js/skema.js', 'js/store.js', 'js/tanggal.js', 'js/teks.js', 'js/ui.js',
  'js/view-antar.js', 'js/view-beranda.js', 'js/view-data.js', 'js/view-oven.js', 'js/view-rekap.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSI)
      .then((c) => c.addAll(BERKAS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('kit-katering-') && k !== VERSI).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSI)
      .then((c) => c.match(req, { ignoreSearch: true })
        .then((hit) => hit || fetch(req).catch(() => (req.mode === 'navigate' ? c.match('index.html') : Response.error()))))
  );
});
