// CaloTrack Service Worker — Offline-first (Network-first cho code để cập nhật tức thì, Cache fallback khi ngoại tuyến)

const CACHE_NAME = 'calotrack-v2.1';
const FONT_CACHE = 'calotrack-fonts-v1';

const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './js/app.js',
  './js/calc.js',
  './js/chart.js',
  './js/export-image.js',
  './js/foods.js',
  './js/inbody-view.js',
  './js/sheets.js',
  './js/storage.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // Bỏ qua HTTP cache trình duyệt khi tải bản mới để luôn nhận file mới nhất
      await Promise.all(
        APP_SHELL_ASSETS.map(async (asset) => {
          const req = new Request(asset, { cache: 'reload' });
          const resp = await fetch(req);
          if (resp.ok) await cache.put(asset, resp);
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== FONT_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Không cache Google OAuth / Sheets API
  if (
    url.hostname === 'accounts.google.com' ||
    url.hostname === 'sheets.googleapis.com' ||
    url.hostname === 'oauth2.googleapis.com'
  ) {
    return;
  }

  // Cache font Be Vietnam Pro (stale-while-revalidate)
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const fetchPromise = fetch(request)
          .then((resp) => {
            if (resp && resp.ok) cache.put(request, resp.clone());
            return resp;
          })
          .catch(() => cached);
        return cached || fetchPromise;
      })
    );
    return;
  }

  // Cùng origin: Network-first (tải bản mới ngay khi có mạng, lỗi mạng thì lấy ngay từ cache offline)
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return resp;
        })
        .catch(() => caches.match(request).then((c) => c || caches.match('./index.html')))
    );
  }
});
