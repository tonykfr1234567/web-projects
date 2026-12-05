/**
 * 歡樂百款兒童遊戲島 — 跨裝置人流數、新增玩家名單與各裝置進度同步至 Google Drive (sync_telemetry_to_gdrive.js)
 *
 * 功能：
 *   1. 透過安全匯出金鑰（本機 .telemetry_export_key）向 Cloudflare Worker 取得最新即時數據。
 *   2. 依架構寫入 Google Drive `<CLOUD_SYNC_ROOT>/kids-101-offline-games/telemetry/`：
 *      - telemetry/traffic_summary.json        （全站跨裝置同步人流數與近 60 天每日人流）
 *      - telemetry/players_roster.json         （內建玩家＋跨裝置新增同步玩家總名單）
 *      - telemetry/all_devices_overview.json   （全部裝置、IP、玩家與遊玩小時數總覽）
 *      - telemetry/devices/<device_id>.json    （每台裝置獨立一檔的遊玩進度與時數紀錄）
 *   3. 已存在的檔案原地更新（不產生重複檔），並輸出已修改的 Google Drive 路徑與檔名清單。
 *
 * 用法：node tools/sync_telemetry_to_gdrive.js
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const KEY_FILE = path.join(ROOT, '.telemetry_export_key');
const WORKER_EXPORT_URL = process.env.KIDS_EXPORT_URL || 'https://your-kids-games.workers.dev/api/export';
const DRIVE_ROOT_ID = 'YOUR_GDRIVE_FOLDER_ID';
const DRIVE_BASE_LABEL = '<CLOUD_SYNC_ROOT>/kids-101-offline-games';
const env = Object.assign({}, process.env, { AGY_ACCOUNT: 'owner@example.com' });

const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function runGdrive(args) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return execFileSync('gdrive', args, { shell: true, env, encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 });
    } catch (e) {
      const msg = String((e.stderr || '') + (e.stdout || '') + e.message);
      if (/rateLimit|Quota exceeded|429|403/.test(msg) && attempt < 4) {
        sleep(15000 * (attempt + 1));
        continue;
      }
      throw e;
    }
  }
}

function lsJson(folderId) {
  const data = JSON.parse(runGdrive(['readonly', 'ls', folderId, '--max', '0', '--json']));
  return Array.isArray(data) ? data : (data.files || data.items || []);
}

function ensureChildFolder(parentId, name, cacheMap, cacheKey) {
  if (cacheMap[cacheKey]) return cacheMap[cacheKey];
  const items = lsJson(parentId);
  const found = items.find(f => f.name === name && f.mimeType === 'application/vnd.google-apps.folder');
  if (found) {
    cacheMap[cacheKey] = found.id;
    return found.id;
  }
  const out = runGdrive(['mutate', 'mkdir', name, '--parent', parentId, '--json']);
  let newId = '';
  try {
    const j = JSON.parse(out);
    newId = j.id || (j.file && j.file.id) || '';
  } catch (_) {}
  if (!newId) {
    const m = out.match(/\b([A-Za-z0-9_-]{25,})\b/);
    newId = m ? m[1] : '';
  }
  if (!newId) throw new Error(`建立 Google Drive 資料夾失敗：${name} → ${out}`);
  cacheMap[cacheKey] = newId;
  return newId;
}

function safeFileId(raw) {
  return String(raw || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
}

function formatTaipeiISO(ts) {
  return new Date((ts || Date.now()) + 8 * 3600 * 1000).toISOString().replace('Z', '+08:00');
}

(async () => {
  let exportKey = (process.env.KIDS_EXPORT_KEY || '').trim();
  if (!exportKey && fs.existsSync(KEY_FILE)) {
    exportKey = fs.readFileSync(KEY_FILE, 'utf8').trim();
  }
  if (!exportKey) {
    throw new Error(`找不到匯出金鑰檔：${KEY_FILE}（或環境變數 KIDS_EXPORT_KEY）`);
  }

  const resp = await fetch(WORKER_EXPORT_URL, {
    headers: { 'X-Export-Key': exportKey },
    cache: 'no-store'
  });
  const data = await resp.json();
  if (!resp.ok || !data || !data.ok) {
    throw new Error(`讀取 Cloudflare 即時數據失敗（HTTP ${resp.status}）：${JSON.stringify(data)}`);
  }

  const nowTs = Date.now();
  const syncedAt = formatTaipeiISO(nowTs);
  const stats = data.stats || {};
  const devices = Array.isArray(data.devices) ? data.devices : [];
  const dailyVisits = Array.isArray(data.dailyVisits) ? data.dailyVisits : [];
  const sharedPlayers = Array.isArray(data.sharedPlayers) ? data.sharedPlayers : [];

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kids_telemetry_sync_'));
  const devDir = path.join(tmpDir, 'devices');
  fs.mkdirSync(devDir, { recursive: true });

  try {
    // 1. traffic_summary.json
    const trafficObj = {
      syncedAt,
      source: 'Cloudflare D1 (kids-100-games-telemetry)',
      totalVisits: stats.totalVisits || 0,
      today: stats.today || '',
      todayVisits: stats.todayVisits || 0,
      totalDevices: stats.devices || devices.length,
      onlineNow: stats.onlineNow || 0,
      rosterPlayers: stats.rosterPlayers || (2 + sharedPlayers.length),
      dailyVisits
    };

    // 2. players_roster.json
    const rosterObj = {
      syncedAt,
      builtinPlayers: [
        { id: 'player_default_a', name: '小樂', role: '預設固定玩家' },
        { id: 'player_builtin_b', name: '小晴', role: '內建固定玩家' }
      ],
      sharedCustomPlayers: sharedPlayers.map(sp => ({
        name: sp.name,
        hasAvatar: Boolean(sp.avatar),
        createdAt: sp.createdAt ? formatTaipeiISO(sp.createdAt) : '',
        createdByDevice: sp.createdByDevice || ''
      })),
      totalPlayers: 2 + sharedPlayers.length
    };

    // 3. all_devices_overview.json
    const overviewObj = {
      syncedAt,
      totalVisits: stats.totalVisits || 0,
      totalDevices: devices.length,
      devices: devices.map(d => {
        const players = (d.snapshot && Array.isArray(d.snapshot.players)) ? d.snapshot.players : [];
        return {
          deviceId: d.deviceId,
          deviceLabel: d.deviceLabel || '未命名裝置',
          ip: d.ip || '',
          location: [d.city, d.country].filter(Boolean).join(', '),
          online: Boolean(d.online),
          visits: d.visits || 0,
          currentPlayer: d.currentPlayer || '',
          firstSeen: d.firstSeen ? formatTaipeiISO(d.firstSeen) : '',
          lastSeen: d.lastSeen ? formatTaipeiISO(d.lastSeen) : '',
          snapshotAt: d.snapshotAt ? formatTaipeiISO(d.snapshotAt) : '',
          playersSummary: players.map(p => ({
            name: p.name,
            isBuiltin: Boolean(p.isBuiltin),
            isCurrent: Boolean(p.isCurrent),
            playedCount: p.playedCount || 0,
            completedLevels: p.completedLevels || 0,
            totalStars: p.totalStars || 0,
            todayHours: Number(((p.todaySeconds || 0) / 3600).toFixed(2)),
            weekHours: Number(((p.weekSeconds || 0) / 3600).toFixed(2)),
            totalHours: Number(((p.totalSeconds || 0) / 3600).toFixed(2))
          }))
        };
      })
    };

    const topFiles = [
      { name: 'traffic_summary.json', local: path.join(tmpDir, 'traffic_summary.json'), data: trafficObj },
      { name: 'players_roster.json', local: path.join(tmpDir, 'players_roster.json'), data: rosterObj },
      { name: 'all_devices_overview.json', local: path.join(tmpDir, 'all_devices_overview.json'), data: overviewObj }
    ];
    topFiles.forEach(f => fs.writeFileSync(f.local, JSON.stringify(f.data, null, 2), 'utf8'));

    const deviceFiles = devices.map(d => {
      const fname = `${safeFileId(d.deviceId)}.json`;
      const localPath = path.join(devDir, fname);
      const payload = {
        syncedAt,
        deviceId: d.deviceId,
        deviceLabel: d.deviceLabel || '未命名裝置',
        ip: d.ip || '',
        country: d.country || '',
        city: d.city || '',
        userAgent: d.userAgent || '',
        visits: d.visits || 0,
        online: Boolean(d.online),
        firstSeen: d.firstSeen ? formatTaipeiISO(d.firstSeen) : '',
        lastSeen: d.lastSeen ? formatTaipeiISO(d.lastSeen) : '',
        currentPlayer: d.currentPlayer || '',
        snapshotAt: d.snapshotAt ? formatTaipeiISO(d.snapshotAt) : '',
        snapshot: d.snapshot || null
      };
      fs.writeFileSync(localPath, JSON.stringify(payload, null, 2), 'utf8');
      return { name: fname, local: localPath };
    });

    // 4. 上傳或原地更新到 Google Drive telemetry/ 與 telemetry/devices/
    const folderCache = {};
    const telemetryId = ensureChildFolder(DRIVE_ROOT_ID, 'telemetry', folderCache, 'telemetry');
    const devicesFolderId = ensureChildFolder(telemetryId, 'devices', folderCache, 'telemetry/devices');

    const existingTop = {};
    for (const f of lsJson(telemetryId)) {
      if (f.mimeType !== 'application/vnd.google-apps.folder') existingTop[f.name] = f.id;
    }
    const existingDevs = {};
    for (const f of lsJson(devicesFolderId)) {
      if (f.mimeType !== 'application/vnd.google-apps.folder') existingDevs[f.name] = f.id;
    }

    const syncedPaths = [];
    for (const f of topFiles) {
      if (existingTop[f.name]) {
        runGdrive(['mutate', 'update', existingTop[f.name], f.local]);
        syncedPaths.push(`更新：${DRIVE_BASE_LABEL}/telemetry/${f.name}`);
      } else {
        runGdrive(['mutate', 'upload', f.local, '--parent', telemetryId]);
        syncedPaths.push(`新增：${DRIVE_BASE_LABEL}/telemetry/${f.name}`);
      }
    }
    for (const f of deviceFiles) {
      if (existingDevs[f.name]) {
        runGdrive(['mutate', 'update', existingDevs[f.name], f.local]);
        syncedPaths.push(`更新：${DRIVE_BASE_LABEL}/telemetry/devices/${f.name}`);
      } else {
        runGdrive(['mutate', 'upload', f.local, '--parent', devicesFolderId]);
        syncedPaths.push(`新增：${DRIVE_BASE_LABEL}/telemetry/devices/${f.name}`);
      }
    }

    console.log('✅ 已成功同步人流數、玩家名單與各裝置進度至 Google Drive！');
    console.log(`   總人流：${trafficObj.totalVisits}｜今日：${trafficObj.todayVisits}｜裝置數：${devices.length}｜同步玩家名單：${rosterObj.totalPlayers} 位`);
    syncedPaths.forEach(p => console.log('   - ' + p));
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
  }
})().catch(err => {
  console.error('❌ 同步失敗：', err && err.message ? err.message : err);
  process.exit(1);
});
