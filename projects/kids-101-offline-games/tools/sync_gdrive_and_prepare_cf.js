/**
 * 1. 同步所有更新與新增檔案至 Google Drive「<CLOUD_SYNC_ROOT>/kids-101-offline-games」（原地更新零重複）
 * 2. 產生 Cloudflare Workers Static Assets 22 檔最新 SHA-256 manifest
 */
const { execFileSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const UPDATES = [
  ['YOUR_GDRIVE_ID', 'index.html'],
  ['YOUR_GDRIVE_ID', 'sw.js'],
  ['YOUR_GDRIVE_ID', 'README.md'],
  ['YOUR_GDRIVE_ID', 'kids-100-games-cloudflare.zip'],
  ['YOUR_GDRIVE_ID', 'css/style.css'],
  ['YOUR_GDRIVE_ID', 'js/app.js'],
  ['YOUR_GDRIVE_ID', 'js/core/audio.js'],
  ['YOUR_GDRIVE_ID', 'js/core/card_art.js'],
  ['YOUR_GDRIVE_ID', 'js/core/engine.js'],
  ['YOUR_GDRIVE_ID', 'js/core/storage.js'],
  ['YOUR_GDRIVE_ID', 'js/core/tts.js'],
  ['YOUR_GDRIVE_ID', 'docs/screenshots/10_ipad_mini_landscape.png'],
  ['YOUR_GDRIVE_ID', 'docs/screenshots/11_ipad_mini_portrait.png']
];

const UPLOADS = [
  ['YOUR_GDRIVE_ID', 'js/packs/pack_11_neon_3d.js'],
  ['YOUR_GDRIVE_ID', 'docs/screenshots/13_lobby_101_3d_banner.png'],
  ['YOUR_GDRIVE_ID', 'docs/screenshots/14_g101_route_map.png'],
  ['YOUR_GDRIVE_ID', 'docs/screenshots/15_g101_3d_parkour_1080p.png'],
  ['YOUR_GDRIVE_ID', 'docs/screenshots/16_g101_3d_finale_stage.png'],
  ['YOUR_GDRIVE_ID', 'docs/screenshots/17_ipad_air_landscape.png'],
  ['YOUR_GDRIVE_ID', 'docs/screenshots/18_ipad_air_portrait.png'],
  ['YOUR_GDRIVE_ID', 'docs/screenshots/19_player_dashboard_pinned.png'],
  ['YOUR_GDRIVE_ID', 'docs/screenshots/20_player_weekly_timeline.png'],
  ['YOUR_GDRIVE_ID', 'docs/screenshots/21_player_switcher_modal.png']
];

function runGdrive(args) {
  return execFileSync('gdrive', args, { encoding: 'utf8', shell: true });
}

console.log('=== 1. 同步更新 Google Drive「<CLOUD_SYNC_ROOT>/kids-101-offline-games」 ===');
for (const [fid, rel] of UPDATES) {
  const full = path.join(ROOT, rel);
  const out = runGdrive(['mutate', 'update', fid, full]);
  console.log(`[更新] ${rel} -> ${out.trim()}`);
}

// 查詢 js/packs 避免重複上傳 pack_11_neon_3d.js
const existingPacks = JSON.parse(runGdrive(['readonly', 'ls', 'YOUR_GDRIVE_ID', '--json']));
const existingShots = JSON.parse(runGdrive(['readonly', 'ls', 'YOUR_GDRIVE_ID', '--json']));
const byParent = {
  'YOUR_GDRIVE_ID': new Map(existingPacks.map(x => [x.name, x.id])),
  'YOUR_GDRIVE_ID': new Map(existingShots.map(x => [x.name, x.id]))
};

for (const [parentId, rel] of UPLOADS) {
  const full = path.join(ROOT, rel);
  const name = path.basename(full);
  const existId = byParent[parentId] && byParent[parentId].get(name);
  if (existId) {
    const out = runGdrive(['mutate', 'update', existId, full]);
    console.log(`[覆蓋既有] ${rel} -> ${out.trim()}`);
  } else {
    const out = runGdrive(['mutate', 'upload', full, '--parent', parentId]);
    console.log(`[新增上傳] ${rel} -> ${out.trim()}`);
  }
}

console.log('\n=== 2. 計算 Cloudflare Workers Static Assets 22 檔最新 Manifest ===');
const CF_FILES = [
  'index.html',
  'manifest.json',
  'sw.js',
  'css/style.css',
  'js/app.js',
  'js/core/audio.js',
  'js/core/card_art.js',
  'js/core/engine.js',
  'js/core/sprites.js',
  'js/core/storage.js',
  'js/core/tts.js',
  'js/packs/pack_01_preschool.js',
  'js/packs/pack_02_mobile_hits.js',
  'js/packs/pack_03_github_classics.js',
  'js/packs/pack_04_web_poki.js',
  'js/packs/pack_05_language_tw.js',
  'js/packs/pack_06_math_fun.js',
  'js/packs/pack_07_memory_logic.js',
  'js/packs/pack_08_music_art.js',
  'js/packs/pack_09_arcade_sports.js',
  'js/packs/pack_10_board_science.js',
  'js/packs/pack_11_neon_3d.js'
];

const manifest = {};
const hashToFile = {};
for (const rel of CF_FILES) {
  const full = path.join(ROOT, rel);
  const buf = fs.readFileSync(full);
  const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 32);
  manifest['/' + rel] = { hash, size: buf.length };
  hashToFile[hash] = rel;
}

const outPath = path.join(ROOT, 'tools', 'cf_manifest_v4.json');
fs.writeFileSync(outPath, JSON.stringify({ manifest, hashToFile }, null, 2), 'utf8');
console.log('CF_MANIFEST_JSON=' + JSON.stringify(manifest));
console.log('✅ Google Drive 全數同步完成，且已寫出 22 檔 Cloudflare Manifest！');
