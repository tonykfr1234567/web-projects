#!/usr/bin/env node
/**
 * 掃描 dist/ 產出符合 Cloudflare Workers Static Assets API 規範之 manifest.json
 * （採用與 Wrangler 4.170.0 一致的 BLAKE3(base64 + ext).slice(0, 32) 雜湊）。
 *
 * 用法：
 *   node scripts/cf-build-manifest.mjs
 *   node scripts/cf-build-manifest.mjs --dir ./dist --out .cf-deploy/manifest.json
 *   node scripts/cf-build-manifest.mjs --raw   # 僅輸出純 JSON 供管線讀取
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanDistAssets, CF_ACCOUNT_ID, CF_SCRIPT_NAME } from './cf-assets-common.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = {
    dir: path.join(rootDir, 'dist'),
    out: path.join(rootDir, 'cf_assets_manifest.json'),
    mirrorOut: path.join(rootDir, '.cf-deploy', 'manifest.json'),
    indexOut: path.join(rootDir, '.cf-deploy', 'assets-index.json'),
    raw: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dir' && argv[i + 1]) args.dir = path.resolve(argv[++i]);
    else if (a === '--out' && argv[i + 1]) args.out = path.resolve(argv[++i]);
    else if (a === '--index-out' && argv[i + 1]) args.indexOut = path.resolve(argv[++i]);
    else if (a === '--raw') args.raw = true;
  }
  return args;
}

function formatSize(bytes) {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { distDir, manifest, entries, byHash } = await scanDistAssets(args.dir);

  fs.mkdirSync(path.dirname(args.out), { recursive: true });
  fs.mkdirSync(path.dirname(args.mirrorOut), { recursive: true });
  fs.mkdirSync(path.dirname(args.indexOut), { recursive: true });

  // 輸出直接可供 POST /workers/scripts/<name>/assets-upload-session 使用的 payload
  const manifestJson = `${JSON.stringify({ manifest }, null, 2)}\n`;
  fs.writeFileSync(args.out, manifestJson, 'utf8');
  if (args.mirrorOut !== args.out) {
    fs.writeFileSync(args.mirrorOut, manifestJson, 'utf8');
  }
  fs.writeFileSync(
    args.indexOut,
    `${JSON.stringify({ distDir, accountId: CF_ACCOUNT_ID, scriptName: CF_SCRIPT_NAME, entries, byHash }, null, 2)}\n`,
    'utf8'
  );

  if (args.raw) {
    process.stdout.write(`${JSON.stringify({ manifest })}\n`);
    return;
  }

  const totalBytes = entries.reduce((sum, e) => sum + e.size, 0);
  console.log(`[cf-build-manifest] 掃描完成：${entries.length} 檔，總大小 ${formatSize(totalBytes)}`);
  console.log(`[cf-build-manifest] Manifest 輸出：${args.out}`);
  console.log(`[cf-build-manifest] 索引輸出：${args.indexOut}`);
  console.log('--- 資產清冊（BLAKE3 32-hex + MIME） ---');
  for (const e of entries) {
    console.log(
      `  ${e.assetPath.padEnd(36)} ${formatSize(e.size).padStart(10)}  ${e.hash}  ${e.contentType}`
    );
  }
}

main().catch((err) => {
  console.error('[cf-build-manifest] 錯誤：', err.message);
  process.exit(1);
});
