#!/usr/bin/env node
/**
 * 每次部署後自動備份推送至 GitHub 私人倉庫（tonykfr1234567/nordic-3d-campus-tour）
 * - 100% 靜默背景執行（windowsHide: true），不彈視窗
 * - 強制確認 gh 作用中帳號為 tonykfr1234567，避免誤用其他帳號
 * - 自動從 scene_manifest.json 擷取版本號（例如 v6.5），建立 commit 與版本標籤並推送
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(WEB_DIR, '..');
const MANIFEST_PATH = path.join(WEB_DIR, 'public', 'models', 'scene_manifest.json');
const EXPECTED_GH_USER = 'tonykfr1234567';

function run(bin, args, opts = {}) {
  return execFileSync(bin, args, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    ...opts,
  }).trim();
}

function parseArgs(argv) {
  const out = { tag: '', message: '' };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--tag' && argv[i + 1]) {
      out.tag = argv[++i];
    } else if ((argv[i] === '--message' || argv[i] === '-m') && argv[i + 1]) {
      out.message = argv[++i];
    }
  }
  return out;
}

function detectVersionFromManifest() {
  try {
    const raw = fs.readFileSync(MANIFEST_PATH, 'utf8');
    const data = JSON.parse(raw);
    const edition = data?.meta?.edition || '';
    const m = edition.match(/\bv\d+\.\d+(?:\.\d+)?\b/i);
    return { version: m ? m[0].toLowerCase() : '', edition };
  } catch {
    return { version: '', edition: '' };
  }
}

function main() {
  const cli = parseArgs(process.argv.slice(2));

  // 1. 驗證 gh 作用中帳號為 tonykfr1234567
  const login = run('gh', ['api', 'user', '--jq', '.login']);
  if (login !== EXPECTED_GH_USER) {
    console.error(`[backup:private] 中止：目前 gh 登入帳號為 "${login}"，非核准帳號 "${EXPECTED_GH_USER}"。`);
    process.exit(1);
  }

  // 2. 取得版本號與提交訊息
  const { version, edition } = detectVersionFromManifest();
  const tag = cli.tag || version;
  const nowStr = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Taipei' }).replace(' ', ' ');
  const commitMsg =
    cli.message ||
    `自動備份部署版本${tag ? ` ${tag}` : ''}（${nowStr}）`;

  // 3. 檢查是否有變更需要 commit
  run('git', ['add', '-A']);
  const status = run('git', ['status', '--porcelain']);
  let committed = false;
  if (status) {
    run('git', ['commit', '-m', commitMsg]);
    committed = true;
  }

  // 4. 若指定或偵測到新版本標籤且尚未存在，建立 annotated tag
  let tagCreated = false;
  if (tag) {
    const existingTag = run('git', ['tag', '-l', tag]);
    if (!existingTag) {
      const tagMsg = edition ? `${tag} 部署備份（${edition}）` : `${tag} 部署備份（${nowStr}）`;
      run('git', ['tag', '-a', tag, '-m', tagMsg]);
      tagCreated = true;
    }
  }

  // 5. 推送 main 與所有標籤到私人倉庫 origin
  run('git', ['push', 'origin', 'main']);
  run('git', ['push', 'origin', '--tags']);

  const head = run('git', ['rev-parse', '--short', 'HEAD']);
  console.log(
    JSON.stringify({
      ok: true,
      repo: 'https://github.com/tonykfr1234567/nordic-3d-campus-tour',
      head,
      committed,
      tag: tag || null,
      tagCreated,
    })
  );
}

main();
