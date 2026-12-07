const CACHE_NAME = 'kids-100-games-offline-v15';
const ASSETS = [
  './',
  './index.html',
  './manifest.json?v=14',
  './assets/avatar_player_a.svg',
  './assets/avatar_player_b.svg',
  './assets/kitchen_bg_g102.jpg?v=14',
  './assets/apple-touch-icon.png?v=14',
  './assets/icon-192.png?v=14',
  './assets/icon-512.png',
  './assets/favicon-64.png?v=14',
  './css/style.css?v=14',
  './css/telemetry.css?v=15',
  './js/core/storage.js?v=14',
  './js/core/tts.js?v=14',
  './js/core/audio.js?v=14',
  './js/core/sprites.js?v=14',
  './js/core/card_art.js?v=14',
  './js/core/engine.js?v=14',
  './js/core/cheer.js?v=14',
  './js/core/telemetry.js?v=15',
  './js/packs/pack_01_preschool.js?v=14',
  './js/packs/pack_02_mobile_hits.js?v=14',
  './js/packs/pack_03_github_classics.js?v=14',
  './js/packs/pack_04_web_poki.js?v=14',
  './js/packs/pack_05_language_tw.js?v=14',
  './js/packs/pack_06_math_fun.js?v=14',
  './js/packs/pack_07_memory_logic.js?v=14',
  './js/packs/pack_08_music_art.js?v=14',
  './js/packs/pack_09_arcade_sports.js?v=14',
  './js/packs/pack_10_board_science.js?v=14',
  './js/packs/pack_11_neon_3d.js?v=14',
  './js/packs/pack_12_slap_chicken.js?v=14',
  './js/app.js?v=14'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Network-First（連線優先，自動秒更新最新版；API 請求一律直連不快取；斷網時靜態檔無縫改用離線快取！）
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  try {
    if (new URL(event.request.url).pathname.startsWith('/api/')) return;
  } catch (_) {}
  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then(resp => {
        if (resp && resp.ok) {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone)).catch(() => {});
        }
        return resp;
      })
      .catch(() =>
        caches.match(event.request).then(cached => cached || caches.match('./index.html'))
      )
  );
});
