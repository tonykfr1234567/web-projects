/**
 * Google Drive 網頁資料夾直連 Cloudflare Worker 橋接腳本 (worker.js)
 *
 * 用途：
 * 當你把整個「歡樂百款兒童離線遊戲島」資料夾上傳到 Google Drive 並設為「知道連結的任何人可檢視」後，
 * Google Drive 預設點擊 .html 只會顯示原始碼或下載，無法直接當成網站打開。
 * 只要把這支腳本貼到 Cloudflare Workers，設定兩個變數：
 *   1. GDRIVE_FOLDER_ID : 你的 Google Drive 遊戲資料夾 ID
 *   2. GDRIVE_API_KEY   : 你的 Google Cloud Drive API v3 金鑰 (免費申請)
 * 就能透過你的 Cloudflare 網址直接載入 Google Drive 資料夾裡的 index.html、css 與 100 款遊戲 js，
 * 並自動透過 Cloudflare 全球節點快取加速！
 */

const MIME_MAP = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'application/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  ico: 'image/x-icon'
};

function getMimeType(filename) {
  const ext = (filename.split('.').pop() || '').toLowerCase();
  return MIME_MAP[ext] || 'application/octet-stream';
}

async function findChildInFolder(folderId, childName, apiKey) {
  const safeName = childName.replace(/'/g, "\\'");
  const q = encodeURIComponent(`'${folderId}' in parents and name = '${safeName}' and trashed = false`);
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType)&key=${apiKey}`;
  const resp = await fetch(url, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!resp.ok) {
    throw new Error(`Google Drive API 查詢失敗 (${resp.status})`);
  }
  const data = await resp.json();
  return (data.files && data.files[0]) || null;
}

async function resolveDrivePath(rootFolderId, pathname, apiKey) {
  let cleanPath = pathname.replace(/^\/+/, '').replace(/\/+$/, '');
  if (!cleanPath) cleanPath = 'index.html';

  const segments = cleanPath.split('/').filter(Boolean);
  let currentParentId = rootFolderId;
  let targetFile = null;

  for (let i = 0; i < segments.length; i++) {
    const seg = decodeURIComponent(segments[i]);
    const item = await findChildInFolder(currentParentId, seg, apiKey);
    if (!item) return null;
    if (i < segments.length - 1) {
      currentParentId = item.id;
    } else {
      targetFile = item;
    }
  }
  return targetFile;
}

export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405 });
    }

    const folderId = env.GDRIVE_FOLDER_ID || 'YOUR_GDRIVE_FOLDER_ID';
    const apiKey = env.GDRIVE_API_KEY || '';

    if (!folderId || !apiKey) {
      return new Response(
        '請先在 Cloudflare Worker 的 Settings -> Variables 設定 GDRIVE_FOLDER_ID 與 GDRIVE_API_KEY！\n或者直接使用更簡單的 Cloudflare Pages 拖拉上傳 ZIP 包即可免金鑰一鍵上線！',
        { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
      );
    }

    const cache = caches.default;
    const cacheKey = new Request(request.url, request);
    const cachedResp = await cache.match(cacheKey);
    if (cachedResp) return cachedResp;

    try {
      const url = new URL(request.url);
      const fileMeta = await resolveDrivePath(folderId, url.pathname, apiKey);
      if (!fileMeta) {
        return new Response('找不到對應的遊戲檔案 (404)', {
          status: 404,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }

      const mediaUrl = `https://www.googleapis.com/drive/v3/files/${fileMeta.id}?alt=media&key=${apiKey}`;
      const fileResp = await fetch(mediaUrl, { cf: { cacheTtl: 3600, cacheEverything: true } });
      if (!fileResp.ok) {
        return new Response(`讀取雲端硬碟檔案失敗 (${fileResp.status})`, { status: 502 });
      }

      const headers = new Headers();
      headers.set('Content-Type', getMimeType(fileMeta.name));
      headers.set('Access-Control-Allow-Origin', '*');
      headers.set('Cache-Control', fileMeta.name.endsWith('.html') ? 'public, max-age=300' : 'public, max-age=86400');

      const finalResp = new Response(fileResp.body, { status: 200, headers });
      ctx.waitUntil(cache.put(cacheKey, finalResp.clone()));
      return finalResp;
    } catch (err) {
      return new Response('伺服器處理錯誤：' + err.message, {
        status: 500,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  }
};
