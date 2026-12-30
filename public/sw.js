const CACHE_NAME = 'shooter-3d-shell-v3';
const STATIC_URLS = [
  '/manifest.webmanifest',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
  '/assets/splash-cover.jpg',
];

function fetchWithTimeout(request, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(request, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_URLS).catch(() => {}))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept heavy 3D assets, ZIP archives, JSON clips, audio, or video streams
  if (/\.(glb|gltf|fbx|zip|json|mp3|wav|ogg|m4a|mp4|blend|rar)$/i.test(url.pathname)) {
    return;
  }

  // Always prefer fresh network HTML for navigations so Vercel updates never hang on stale chunks
  if (req.mode === 'navigate') {
    event.respondWith(
      fetchWithTimeout(req, 5000)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match('/').then(
            (cached) =>
              cached ||
              new Response(
                '<!doctype html><html lang="ar" dir="rtl"><body style="background:#090b10;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center"><div><h2>تعذّر الاتصال مؤقتاً</h2><button onclick="location.reload()" style="margin-top:12px;padding:10px 20px;border-radius:10px;background:#f59e0b;border:0;font-weight:bold;cursor:pointer">إعادة المحاولة</button></div></body></html>',
                { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
              ),
          ),
        ),
    );
    return;
  }

  // Network-first for hashed Vite JS/CSS bundles so deploys never mismatch HTML vs JS
  if (url.pathname.startsWith('/assets/') || /\.(js|mjs|css)$/i.test(url.pathname)) {
    event.respondWith(
      fetch(req).catch(() =>
        caches.match(req).then((cached) => cached || new Response('', { status: 504 })),
      ),
    );
    return;
  }

  // Cache-first only for small immutable PWA shell icons & manifest
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          if (res && res.ok && STATIC_URLS.includes(url.pathname)) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => new Response('', { status: 504 }));
    }),
  );
});

