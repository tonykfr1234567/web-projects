#!/usr/bin/env node
/**
 * 接收由 Cloudflare MCP 呼叫 assets-upload-session 取得之短期 jwt 與 buckets，
 * 將 dist/ 資產依 bucket 上傳至 Cloudflare Workers Assets Upload API，
 * 並輸出最終 completion_token（jwt）供主會話 MCP 執行 PUT /workers/scripts/<name> 發布。
 *
 * 支援輸入方式：
 *   1) 檔案模式：node scripts/cf-upload-buckets.mjs --session .cf-deploy/session.json
 *   2) 參數模式：node scripts/cf-upload-buckets.mjs --jwt "<jwt>" --buckets '[["hash1","hash2"]]'
 *   3) 管線模式：type session.json | node scripts/cf-upload-buckets.mjs
 *
 * session.json 可為 Cloudflare API 完整回應 `{ result: { jwt, buckets } }` 或解包後的 `{ jwt, buckets }`。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanDistAssets, CF_ACCOUNT_ID } from './cf-assets-common.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = {
    accountId: CF_ACCOUNT_ID,
    dir: path.join(rootDir, 'dist'),
    sessionFile: null,
    jwt: null,
    bucketsRaw: null,
    out: path.join(rootDir, '.cf-deploy', 'upload-result.json'),
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--account-id' && argv[i + 1]) args.accountId = argv[++i];
    else if (a === '--dir' && argv[i + 1]) args.dir = path.resolve(argv[++i]);
    else if (a === '--session' && argv[i + 1]) args.sessionFile = path.resolve(argv[++i]);
    else if (a === '--jwt' && argv[i + 1]) args.jwt = argv[++i];
    else if (a === '--buckets' && argv[i + 1]) args.bucketsRaw = argv[++i];
    else if (a === '--out' && argv[i + 1]) args.out = path.resolve(argv[++i]);
  }
  return args;
}

async function readStdin() {
  if (process.stdin.isTTY) return '';
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8').trim();
}

function decodeJwtPayload(jwt) {
  try {
    const parts = String(jwt || '').split('.');
    if (parts.length < 2) return {};
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
  } catch {
    return {};
  }
}

async function fetchWithRetry(url, init, label, maxAttempts = 3) {
  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const res = await fetch(url, init);
      const text = await res.text();
      let parsed = null;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = null;
      }

      if (res.ok && parsed && parsed.success !== false) {
        return parsed.result ?? parsed;
      }

      const detail = parsed?.errors ? JSON.stringify(parsed.errors) : text.slice(0, 300);
      lastError = new Error(`${label} 失敗（HTTP ${res.status}）：${detail}`);
      // 4xx（非 429）多為憑證或格式問題，直接報錯不浪費重試
      if (res.status >= 400 && res.status < 500 && res.status !== 429) {
        throw lastError;
      }
    } catch (err) {
      lastError = err;
      if (attempt >= maxAttempts) throw err;
    }

    const waitMs = 1000 * Math.pow(2, attempt - 1);
    console.warn(`[cf-upload-buckets] ${label} 第 ${attempt} 次重試前等待 ${waitMs}ms…`);
    await new Promise((r) => setTimeout(r, waitMs));
  }
  throw lastError;
}

async function loadSessionInput(args) {
  if (args.jwt) {
    const buckets = args.bucketsRaw ? JSON.parse(args.bucketsRaw) : [];
    return { jwt: args.jwt, buckets };
  }

  let rawText = '';
  if (args.sessionFile) {
    rawText = fs.readFileSync(args.sessionFile, 'utf8');
  } else {
    rawText = await readStdin();
  }

  if (!rawText) {
    throw new Error('請提供 --session <json檔>、--jwt <token> --buckets <json> 或透過 stdin 傳入 session JSON。');
  }

  const parsed = JSON.parse(rawText);
  const payload = parsed.result && typeof parsed.result === 'object' ? parsed.result : parsed;
  if (!payload.jwt) {
    throw new Error('輸入的 session JSON 缺少 jwt 欄位。');
  }
  return {
    jwt: String(payload.jwt),
    buckets: Array.isArray(payload.buckets) ? payload.buckets : [],
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { jwt, buckets } = await loadSessionInput(args);
  const { byHash, entries } = await scanDistAssets(args.dir);

  console.log(
    `[cf-upload-buckets] 本機資產 ${entries.length} 檔，待上傳 bucket 數：${buckets.length}（帳號 ${args.accountId}）`
  );

  // 若 buckets 為空，代表 Cloudflare 已快取全部檔案，直接使用 session jwt 作為 completion_token
  if (buckets.length === 0) {
    const result = {
      completion_token: jwt,
      uploaded_files: 0,
      uploaded_bytes: 0,
      reused_cache: true,
    };
    fs.mkdirSync(path.dirname(args.out), { recursive: true });
    fs.writeFileSync(args.out, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
    console.log('[cf-upload-buckets] 所有檔案均命中 Cloudflare 資產快取，無須重複上傳。');
    console.log(`COMPLETION_TOKEN=${jwt}`);
    return;
  }

  const jwtPayload = decodeJwtPayload(jwt);
  const singleAssetMode = jwtPayload.wrangler_single_asset_uploads === true;
  let completionToken = '';
  let uploadedFiles = 0;
  let uploadedBytes = 0;

  if (singleAssetMode) {
    // 單檔串流上傳模式（對應 Cloudflare wrangler_single_asset_uploads）
    const hashes = buckets.flat();
    for (let i = 0; i < hashes.length; i += 1) {
      const hash = hashes[i];
      const entry = byHash[hash];
      if (!entry) {
        throw new Error(`找不到雜湊對應的本機檔案：${hash}`);
      }
      const fileBytes = fs.readFileSync(entry.absPath);
      const url = `https://api.cloudflare.com/client/v4/accounts/${args.accountId}/workers/assets/upload/${hash}`;
      const res = await fetchWithRetry(
        url,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${jwt}`,
            'Content-Type': entry.contentType || 'application/null',
          },
          body: fileBytes,
        },
        `單檔上傳 ${i + 1}/${hashes.length} (${entry.assetPath})`
      );
      if (res?.jwt) completionToken = res.jwt;
      uploadedFiles += 1;
      uploadedBytes += entry.size;
      console.log(`  [${i + 1}/${hashes.length}] 已上傳 ${entry.assetPath} (${(entry.size / 1024).toFixed(1)} KB)`);
    }
  } else {
    // 標準 Bucket multipart/form-data (base64=true) 批次上傳模式
    const uploadUrl = `https://api.cloudflare.com/client/v4/accounts/${args.accountId}/workers/assets/upload?base64=true`;

    for (let bIdx = 0; bIdx < buckets.length; bIdx += 1) {
      const bucket = buckets[bIdx];
      const form = new FormData();
      let bucketBytes = 0;
      const names = [];

      for (const hash of bucket) {
        const entry = byHash[hash];
        if (!entry) {
          throw new Error(`找不到雜湊對應的本機檔案：${hash}`);
        }
        const b64 = fs.readFileSync(entry.absPath).toString('base64');
        const mime = entry.contentType || 'application/null';
        form.append(hash, new File([b64], hash, { type: mime }), hash);
        bucketBytes += entry.size;
        names.push(entry.assetPath);
      }

      const res = await fetchWithRetry(
        uploadUrl,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${jwt}`,
          },
          body: form,
        },
        `Bucket ${bIdx + 1}/${buckets.length} (${bucket.length} 檔)`
      );

      if (res?.jwt) completionToken = res.jwt;
      uploadedFiles += bucket.length;
      uploadedBytes += bucketBytes;
      console.log(
        `  [Bucket ${bIdx + 1}/${buckets.length}] 已上傳 ${bucket.length} 檔 (${(bucketBytes / 1048576).toFixed(2)} MB)：${names.join(', ')}`
      );
    }
  }

  if (!completionToken) {
    throw new Error('所有 bucket 皆已上傳，但未收到 Cloudflare 回傳之 completion_token（jwt）。');
  }

  const output = {
    completion_token: completionToken,
    uploaded_files: uploadedFiles,
    uploaded_bytes: uploadedBytes,
    mode: singleAssetMode ? 'single' : 'bulk_base64',
  };
  fs.mkdirSync(path.dirname(args.out), { recursive: true });
  fs.writeFileSync(args.out, `${JSON.stringify(output, null, 2)}\n`, 'utf8');

  console.log(
    `[cf-upload-buckets] 上傳完成：共 ${uploadedFiles} 檔（${(uploadedBytes / 1048576).toFixed(2)} MB），結果已寫入 ${args.out}`
  );
  console.log(`COMPLETION_TOKEN=${completionToken}`);
}

main().catch((err) => {
  console.error('[cf-upload-buckets] 錯誤：', err.message);
  process.exit(1);
});
