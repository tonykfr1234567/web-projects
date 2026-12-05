const { execFileSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const runGdrive = args => execFileSync('gdrive', args, { encoding: 'utf8', shell: true });

// 1. 確保 Google Drive 根目錄有 assets 子資料夾並上傳 avatar_player_a.svg
const rootItems = JSON.parse(runGdrive(['readonly', 'ls', 'YOUR_GDRIVE_FOLDER_ID', '--json']));
let assetsFolderId = (rootItems.find(x => x.name === 'assets') || {}).id;
if (!assetsFolderId) {
  const mkOut = runGdrive(['mutate', 'mkdir', 'assets', '--parent', 'YOUR_GDRIVE_FOLDER_ID']);
  const m = mkOut.match(/ID:\s*([a-zA-Z0-9_-]+)/);
  assetsFolderId = m ? m[1] : null;
  console.log('[新建資料夾 assets]', mkOut.trim());
}
if (assetsFolderId) {
  const assetsItems = JSON.parse(runGdrive(['readonly', 'ls', assetsFolderId, '--json']));
  const existAv = assetsItems.find(x => x.name === 'avatar_player_a.svg');
  const avPath = path.join(ROOT, 'assets', 'avatar_player_a.svg');
  if (existAv) {
    console.log('[更新頭貼]', runGdrive(['mutate', 'update', existAv.id, avPath]).trim());
  } else {
    console.log('[上傳頭貼]', runGdrive(['mutate', 'upload', avPath, '--parent', assetsFolderId]).trim());
  }
}

// 2. 更新其餘變動檔案（含啟動腳本、ZIP、最新截圖）
const ps1Item = rootItems.find(x => x.name === '啟動離線遊戲伺服器.ps1');
const UPDATES = [
  ['YOUR_GDRIVE_ID', 'index.html'],
  ['YOUR_GDRIVE_ID', 'sw.js'],
  ['YOUR_GDRIVE_ID', 'css/style.css'],
  ['YOUR_GDRIVE_ID', 'js/app.js'],
  ['YOUR_GDRIVE_ID', 'js/core/storage.js'],
  ['YOUR_GDRIVE_ID', 'kids-100-games-cloudflare.zip'],
  ['YOUR_GDRIVE_ID', 'docs/screenshots/19_player_dashboard_pinned.png'],
  ['YOUR_GDRIVE_ID', 'docs/screenshots/21_player_switcher_modal.png']
];
if (ps1Item) UPDATES.push([ps1Item.id, '啟動離線遊戲伺服器.ps1']);

for (const [fid, rel] of UPDATES) {
  console.log(`[更新] ${rel} ->`, runGdrive(['mutate', 'update', fid, path.join(ROOT, rel)]).trim());
}

// 3. 產生 Cloudflare v7 23 檔（含 /assets/avatar_player_a.svg）manifest
const CF_FILES = [
  'index.html', 'manifest.json', 'sw.js',
  'assets/avatar_player_a.svg',
  'css/style.css', 'js/app.js',
  'js/core/audio.js', 'js/core/card_art.js', 'js/core/engine.js', 'js/core/sprites.js', 'js/core/storage.js', 'js/core/tts.js',
  'js/packs/pack_01_preschool.js', 'js/packs/pack_02_mobile_hits.js', 'js/packs/pack_03_github_classics.js',
  'js/packs/pack_04_web_poki.js', 'js/packs/pack_05_language_tw.js', 'js/packs/pack_06_math_fun.js',
  'js/packs/pack_07_memory_logic.js', 'js/packs/pack_08_music_art.js', 'js/packs/pack_09_arcade_sports.js',
  'js/packs/pack_10_board_science.js', 'js/packs/pack_11_neon_3d.js'
];
const manifest = {};
const hashToFile = {};
for (const rel of CF_FILES) {
  const buf = fs.readFileSync(path.join(ROOT, rel));
  const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 32);
  manifest['/' + rel] = { hash, size: buf.length };
  hashToFile[hash] = rel;
}
fs.writeFileSync(path.join(ROOT, 'tools', 'cf_manifest_v7.json'), JSON.stringify({ manifest, hashToFile }, null, 2));
console.log('CF_MANIFEST_V7=' + JSON.stringify(manifest));
