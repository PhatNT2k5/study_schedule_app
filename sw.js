/* Service worker: app chạy được khi không có mạng.
   Tăng VERSION mỗi khi sửa code để người dùng nhận bản mới. */
const VERSION = 'tkb-v8';
const SHELL = [
  './',
  'index.html',
  'fonts.css',
  'styles.css',
  'app.js',
  'manifest.webmanifest',
  'icons/v2-favicon-48.png',
  'icons/pet-base.png',
  'icons/v2-icon-192.png',
  'icons/v2-icon-512.png',
  'icons/v2-icon-maskable-512.png',
  'icons/v2-apple-touch-icon.png',
  'vendor/qrcode.js',
  'fonts/be-vietnam-pro-latin-400-normal.woff2',
  'fonts/be-vietnam-pro-latin-500-normal.woff2',
  'fonts/be-vietnam-pro-latin-600-normal.woff2',
  'fonts/be-vietnam-pro-latin-700-normal.woff2',
  'fonts/be-vietnam-pro-vietnamese-400-normal.woff2',
  'fonts/be-vietnam-pro-vietnamese-500-normal.woff2',
  'fonts/be-vietnam-pro-vietnamese-600-normal.woff2',
  'fonts/be-vietnam-pro-vietnamese-700-normal.woff2',
  'fonts/jetbrains-mono-latin-500-normal.woff2',
  'fonts/jetbrains-mono-latin-700-normal.woff2',
  'fonts/jetbrains-mono-latin-800-normal.woff2',
  'fonts/jetbrains-mono-vietnamese-500-normal.woff2',
  'fonts/jetbrains-mono-vietnamese-700-normal.woff2',
  'fonts/jetbrains-mono-vietnamese-800-normal.woff2',
  'fonts/lexend-exa-latin-400-normal.woff2',
  'fonts/lexend-exa-latin-600-normal.woff2',
  'fonts/lexend-exa-vietnamese-400-normal.woff2',
  'fonts/lexend-exa-vietnamese-600-normal.woff2',
  'fonts/silkscreen-latin-400-normal.woff2'
];
const TIMEOUT = 3000; /* mạng chập chờn quá 3 giây thì dùng bản đã lưu */

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

/* Lấy từ mạng nhưng không chờ quá TIMEOUT; lỗi hoặc quá hạn thì trả bản đã lưu */
function networkFirst(req, key) {
  return caches.open(VERSION).then(cache => new Promise(resolve => {
    let done = false;
    const fallback = () => cache.match(key || req, { ignoreSearch: true }).then(hit => { if (!done && hit) { done = true; resolve(hit); } return hit; });
    const timer = setTimeout(fallback, TIMEOUT);
    fetch(req).then(r => {
      clearTimeout(timer);
      if (r && r.ok) cache.put(key || req, r.clone());
      if (!done) { done = true; resolve(r); }
    }).catch(() => {
      clearTimeout(timer);
      fallback().then(hit => { if (!done) { done = true; resolve(hit || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })); } });
    });
  }));
}

/* Font, icon, thư viện: ít đổi, dùng bản đã lưu cho nhanh */
function cacheFirst(req) {
  return caches.open(VERSION).then(cache => cache.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => { if (r.ok) cache.put(req, r.clone()); return r; })));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/')) return; /* API đồng bộ luôn đi thẳng ra mạng, không lưu cache */
  if (req.mode === 'navigate') { e.respondWith(networkFirst(req, 'index.html')); return; }
  if (/\/(fonts|icons|vendor)\//.test(url.pathname)) { e.respondWith(cacheFirst(req)); return; }
  e.respondWith(networkFirst(req));
});
