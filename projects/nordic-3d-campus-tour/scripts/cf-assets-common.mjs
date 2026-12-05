import fs from 'node:fs';
import path from 'node:path';
import { createBLAKE3 } from 'hash-wasm';

export const CF_ACCOUNT_ID = 'YOUR_CLOUDFLARE_ACCOUNT_ID';
export const CF_SCRIPT_NAME = 'nordic-3d-campus-tour';
export const MAX_ASSET_BYTES = 25 * 1024 * 1024; // 25 MiB

const IGNORED_BASENAMES = new Set(['.gitkeep', '.DS_Store', 'Thumbs.db', '.assetsignore']);

const MIME_MAP = {
  html: 'text/html; charset=utf-8',
  htm: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'application/javascript; charset=utf-8',
  mjs: 'application/javascript; charset=utf-8',
  json: 'application/json',
  webmanifest: 'application/manifest+json',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  ico: 'image/x-icon',
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
  wasm: 'application/wasm',
  ktx2: 'image/ktx2',
  bin: 'application/octet-stream',
  txt: 'text/plain; charset=utf-8',
  xml: 'application/xml',
  woff2: 'font/woff2',
  woff: 'font/woff',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  mp4: 'video/mp4',
};

/**
 * 依據副檔名回傳與 Cloudflare Workers Static Assets 一致的 MIME Content-Type。
 */
export function getContentType(filePath) {
  const ext = path.extname(filePath).slice(1).toLowerCase();
  return MIME_MAP[ext] || 'application/null';
}

/**
 * 100% 對齊 Wrangler 4.170.0 官方雜湊邏輯：
 * BLAKE3(base64Contents + extensionWithoutDot).digest('hex').slice(0, 32)
 */
export async function createWranglerFileHasher() {
  const hasher = await createBLAKE3();
  return function hashFile(absFilePath) {
    const base64Contents = fs.readFileSync(absFilePath).toString('base64');
    const extension = path.extname(absFilePath).slice(1);
    return hasher.init().update(base64Contents).update(extension).digest('hex').slice(0, 32);
  };
}

/**
 * 遞迴掃描靜態資產資料夾（預設 dist/），回傳：
 * - manifest: { "/index.html": { hash, size }, ... }（直接給 Cloudflare assets-upload-session）
 * - entries: 詳細資產列表（含 absPath、assetPath、hash、size、contentType）
 * - byHash: { [hash]: entry }（給 cf-upload-buckets 快速查找）
 */
export async function scanDistAssets(distDir) {
  const resolvedDir = path.resolve(distDir);
  if (!fs.existsSync(resolvedDir)) {
    throw new Error(`找不到靜態資產目錄：${resolvedDir}（請先執行 npm run build）`);
  }

  const hashFile = await createWranglerFileHasher();
  const entries = [];

  function walk(currentDir) {
    const items = fs.readdirSync(currentDir, { withFileTypes: true });
    items.sort((a, b) => a.name.localeCompare(b.name));
    for (const item of items) {
      if (IGNORED_BASENAMES.has(item.name)) continue;
      const absPath = path.join(currentDir, item.name);
      if (item.isSymbolicLink()) continue;
      if (item.isDirectory()) {
        walk(absPath);
      } else if (item.isFile()) {
        const stat = fs.statSync(absPath);
        if (stat.size > MAX_ASSET_BYTES) {
          throw new Error(
            `檔案超過 Cloudflare Workers Static Assets 25 MiB 單檔上限：${absPath}（${(stat.size / 1048576).toFixed(2)} MiB）`
          );
        }
        const relPath = path.relative(resolvedDir, absPath).split(path.sep).join('/');
        const assetPath = `/${relPath}`;
        const hash = hashFile(absPath);
        const contentType = getContentType(absPath);
        entries.push({
          assetPath,
          absPath,
          hash,
          size: stat.size,
          contentType,
        });
      }
    }
  }

  walk(resolvedDir);

  const manifest = {};
  const byHash = {};
  for (const entry of entries) {
    manifest[entry.assetPath] = {
      hash: entry.hash,
      size: entry.size,
    };
    byHash[entry.hash] = entry;
  }

  return { distDir: resolvedDir, manifest, entries, byHash };
}
