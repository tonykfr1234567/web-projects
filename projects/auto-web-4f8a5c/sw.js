const CACHE_NAME = 'fitness-pose-coach-v2';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/app.js',
  './js/prescription-store.js',
  './js/physique-simulator.js',
  './js/checkin-compare.js',
  './js/equipment-pose.js',
  './assets/icon.svg',
  './assets/app-icon.png',
  './assets/hero-banner.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        CORE_ASSETS.map((assetUrl) =>
          fetch(assetUrl, { cache: 'no-cache' }).then((resp) => {
            if (resp && resp.ok) {
              return cache.put(assetUrl, resp);
            }
            return null;
          })
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // 跳過外部雲端生圖或視覺辨識 API 請求，不快取動態推理結果
  if (url.hostname.includes('googleapis.com')) {
    return;
  }

  // 網路優先、離線退回本機快取（確保本機更新即時生效且斷網照常開啟）
  event.respondWith(
    fetch(request)
      .then((networkResp) => {
        if (networkResp && networkResp.ok && url.origin === self.location.origin) {
          const respClone = networkResp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, respClone));
        }
        return networkResp;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
          const fallbackHtml = await caches.match('./index.html');
          if (fallbackHtml) return fallbackHtml;
        }
        return new Response('目前處於離線狀態且尚無此資源快取。', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      })
  );
});
