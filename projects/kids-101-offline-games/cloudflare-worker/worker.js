/**
 * 歡樂百款兒童遊戲島 — Cloudflare Worker（靜態網站＋跨裝置人流數＋新增玩家同步＋裝置數據觀測 API）
 *
 * 部署名稱：kids-100-games（帳號 YOUR_CLOUDFLARE_ACCOUNT_ID）
 * 綁定：
 *   ASSETS       靜態網站檔案
 *   DB           D1 資料庫 kids-100-games-telemetry（人流、共享玩家名單與各裝置數據）
 *   MONITOR_PIN  家長看「數據觀測」用的密碼（secret）
 *   EXPORT_KEY   本機同步到 Google Drive 用的長金鑰（secret）
 *
 * 設計原則：
 *   - 遊戲進度只存在各裝置本機（localStorage／IndexedDB），這裡只收「進度摘要」做觀測，不會回寫覆蓋他機進度，避免互相干擾或冒用。
 *   - 人流數（總造訪、今日造訪、裝置數、線上數）存在 D1，所有裝置看到同一組同步數字。
 *   - 有人新增玩家時，將玩家名稱（與選填縮圖）寫入 shared_players，跨裝置可即時看到新玩家名單，但各裝置遊玩進度依然彼此獨立。
 *   - IP、裝置與遊玩時數明細需輸入家長密碼才可檢視。
 */

const NO_CACHE_PATHS = new Set(['/', '/index.html', '/sw.js', '/manifest.json']);
const VERSION_TAG = 'v3.4-slap-chicken-v14';
const ONLINE_WINDOW_MS = 2 * 60 * 1000;
const MAX_SNAPSHOT_BYTES = 120 * 1024;
const MAX_AVATAR_CHARS = 48000;
const PIN_MAX_FAILS = 8;
const PIN_WINDOW_MS = 10 * 60 * 1000;
const BUILTIN_NAMES = new Set(['小樂', '小晴']);

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Monitor-Pin, X-Export-Key',
  'Access-Control-Max-Age': '86400'
};

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, CORS_HEADERS)
  });
}

function taipeiDate(ts) {
  return new Date((ts || Date.now()) + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

function validDeviceId(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(id);
}

function cleanText(s, max) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, '').trim().slice(0, max || 60);
}

function cleanAvatar(raw) {
  if (typeof raw !== 'string') return '';
  const s = raw.trim();
  if (!s || s.length > MAX_AVATAR_CHARS) return '';
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) return s;
  return '';
}

function clientInfo(request) {
  const cf = request.cf || {};
  return {
    ip: request.headers.get('CF-Connecting-IP') || '',
    country: cf.country || '',
    city: cf.city || '',
    ua: cleanText(request.headers.get('User-Agent') || '', 300)
  };
}

async function readJson(request) {
  const text = await request.text();
  if (text.length > MAX_SNAPSHOT_BYTES + 8192) throw new Error('資料太大');
  return text ? JSON.parse(text) : {};
}

async function listSharedPlayers(env) {
  try {
    const rs = await env.DB.prepare('SELECT name, avatar, created_at, created_by_device FROM shared_players ORDER BY created_at ASC LIMIT 50').all();
    return (rs.results || []).map(r => ({
      name: r.name,
      avatar: r.avatar || '',
      createdAt: r.created_at || 0,
      createdByDevice: r.created_by_device || ''
    }));
  } catch (_) {
    return [];
  }
}

async function getStats(env) {
  const now = Date.now();
  const today = taipeiDate(now);
  const [total, daily, devs, sp] = await env.DB.batch([
    env.DB.prepare("SELECT value FROM counters WHERE name = 'total_visits'"),
    env.DB.prepare('SELECT visits FROM daily_visits WHERE date = ?').bind(today),
    env.DB.prepare('SELECT COUNT(*) AS devices, SUM(CASE WHEN last_seen >= ? THEN 1 ELSE 0 END) AS online, SUM(player_count) AS players FROM devices').bind(now - ONLINE_WINDOW_MS),
    env.DB.prepare('SELECT COUNT(*) AS cnt FROM shared_players')
  ]);
  const d = (devs.results && devs.results[0]) || {};
  const sharedCnt = (sp.results && sp.results[0] && sp.results[0].cnt) || 0;
  return {
    totalVisits: (total.results[0] && total.results[0].value) || 0,
    todayVisits: (daily.results[0] && daily.results[0].visits) || 0,
    devices: d.devices || 0,
    onlineNow: d.online || 0,
    players: d.players || 0,
    rosterPlayers: 2 + sharedCnt,
    today,
    serverTime: now
  };
}

async function upsertDevice(env, deviceId, info, extra) {
  const now = Date.now();
  await env.DB.prepare(`
    INSERT INTO devices (device_id, device_label, ip, country, city, user_agent, first_seen, last_seen, visits)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7, ?8)
    ON CONFLICT(device_id) DO UPDATE SET
      device_label = COALESCE(NULLIF(?2, ''), devices.device_label),
      ip = ?3, country = ?4, city = ?5, user_agent = ?6, last_seen = ?7,
      visits = devices.visits + ?8
  `).bind(deviceId, extra.label || '', info.ip, info.country, info.city, info.ua, now, extra.addVisit ? 1 : 0).run();
}

async function handleVisit(request, env) {
  const body = await readJson(request);
  if (!validDeviceId(body.deviceId)) return json({ ok: false, error: '裝置代碼格式不正確' }, 400);
  const info = clientInfo(request);
  const newSession = Boolean(body.newSession);
  if (newSession) {
    const today = taipeiDate();
    await env.DB.batch([
      env.DB.prepare("UPDATE counters SET value = value + 1 WHERE name = 'total_visits'"),
      env.DB.prepare('INSERT INTO daily_visits (date, visits) VALUES (?, 1) ON CONFLICT(date) DO UPDATE SET visits = visits + 1').bind(today)
    ]);
  }
  await upsertDevice(env, body.deviceId, info, { label: cleanText(body.deviceLabel, 40), addVisit: newSession });
  const [stats, sharedPlayers] = await Promise.all([getStats(env), listSharedPlayers(env)]);
  return json({ ok: true, stats, sharedPlayers });
}

async function handleSync(request, env) {
  const body = await readJson(request);
  if (!validDeviceId(body.deviceId)) return json({ ok: false, error: '裝置代碼格式不正確' }, 400);
  const snapshot = body.snapshot && typeof body.snapshot === 'object' ? body.snapshot : {};
  const snapText = JSON.stringify(snapshot);
  if (snapText.length > MAX_SNAPSHOT_BYTES) return json({ ok: false, error: '資料太大' }, 413);
  const info = clientInfo(request);
  await upsertDevice(env, body.deviceId, info, { label: cleanText(body.deviceLabel, 40), addVisit: false });
  const players = Array.isArray(snapshot.players) ? snapshot.players : [];
  await env.DB.prepare('UPDATE devices SET current_player = ?, player_count = ?, snapshot = ?, snapshot_at = ? WHERE device_id = ?')
    .bind(cleanText(body.currentPlayer, 30), players.length, snapText, Date.now(), body.deviceId).run();
  const [stats, sharedPlayers] = await Promise.all([getStats(env), listSharedPlayers(env)]);
  return json({ ok: true, stats, sharedPlayers });
}

async function handleUpsertPlayer(request, env) {
  const body = await readJson(request);
  if (!validDeviceId(body.deviceId)) return json({ ok: false, error: '裝置代碼格式不正確' }, 400);
  const name = cleanText(body.name, 20);
  if (!name) return json({ ok: false, error: '玩家名稱不可空白' }, 400);
  const avatar = cleanAvatar(body.avatar);
  const now = Date.now();
  if (!BUILTIN_NAMES.has(name)) {
    await env.DB.prepare(`
      INSERT INTO shared_players (name, avatar, created_at, created_by_device)
      VALUES (?1, ?2, ?3, ?4)
      ON CONFLICT(name) DO UPDATE SET
        avatar = CASE WHEN ?2 != '' THEN ?2 ELSE shared_players.avatar END
    `).bind(name, avatar, now, body.deviceId).run();
  }
  const [stats, sharedPlayers] = await Promise.all([getStats(env), listSharedPlayers(env)]);
  return json({ ok: true, stats, sharedPlayers });
}

async function checkPin(request, env) {
  const info = clientInfo(request);
  const key = 'pinfail:' + info.ip;
  const now = Date.now();
  const row = await env.DB.prepare('SELECT value FROM counters WHERE name = ?').bind(key).first();
  let fails = 0;
  let since = now;
  if (row && row.value) {
    const v = Number(row.value);
    since = Math.floor(v / 100);
    fails = v % 100;
    if (now - since > PIN_WINDOW_MS) { fails = 0; since = now; }
  }
  if (fails >= PIN_MAX_FAILS) return { ok: false, locked: true };
  const pin = request.headers.get('X-Monitor-Pin') || '';
  if (env.MONITOR_PIN && pin === String(env.MONITOR_PIN)) {
    if (fails) await env.DB.prepare('DELETE FROM counters WHERE name = ?').bind(key).run();
    return { ok: true };
  }
  fails += 1;
  await env.DB.prepare('INSERT INTO counters (name, value) VALUES (?1, ?2) ON CONFLICT(name) DO UPDATE SET value = ?2')
    .bind(key, since * 100 + fails).run();
  return { ok: false, remaining: Math.max(0, PIN_MAX_FAILS - fails) };
}

async function listDevices(env) {
  const rs = await env.DB.prepare('SELECT * FROM devices ORDER BY last_seen DESC LIMIT 300').all();
  const now = Date.now();
  return (rs.results || []).map(r => {
    let snap = null;
    try { snap = r.snapshot ? JSON.parse(r.snapshot) : null; } catch (_) { snap = null; }
    return {
      deviceId: r.device_id,
      deviceLabel: r.device_label || '',
      ip: r.ip || '',
      country: r.country || '',
      city: r.city || '',
      userAgent: r.user_agent || '',
      firstSeen: r.first_seen,
      lastSeen: r.last_seen,
      online: now - (r.last_seen || 0) < ONLINE_WINDOW_MS,
      visits: r.visits || 0,
      currentPlayer: r.current_player || '',
      playerCount: r.player_count || 0,
      snapshotAt: r.snapshot_at || 0,
      snapshot: snap
    };
  });
}

async function handleMonitor(request, env) {
  const chk = await checkPin(request, env);
  if (!chk.ok) {
    return json({ ok: false, error: chk.locked ? '密碼錯太多次，請 10 分鐘後再試' : '家長密碼不正確', remaining: chk.remaining }, chk.locked ? 429 : 401);
  }
  const [stats, devices, sharedPlayers] = await Promise.all([getStats(env), listDevices(env), listSharedPlayers(env)]);
  return json({ ok: true, stats, devices, sharedPlayers });
}

async function handleExport(request, env) {
  const key = request.headers.get('X-Export-Key') || '';
  if (!env.EXPORT_KEY || key !== String(env.EXPORT_KEY)) return json({ ok: false, error: '未授權' }, 401);
  const [stats, devices, daily, sharedPlayers] = await Promise.all([
    getStats(env),
    listDevices(env),
    env.DB.prepare('SELECT date, visits FROM daily_visits ORDER BY date DESC LIMIT 60').all(),
    listSharedPlayers(env)
  ]);
  return json({ ok: true, stats, devices, dailyVisits: daily.results || [], sharedPlayers });
}

async function handleApi(request, env, url) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (!env.DB) return json({ ok: false, error: '資料庫尚未綁定' }, 503);
  try {
    if (url.pathname === '/api/visit' && request.method === 'POST') return await handleVisit(request, env);
    if (url.pathname === '/api/sync' && request.method === 'POST') return await handleSync(request, env);
    if (url.pathname === '/api/players' && request.method === 'GET') return json({ ok: true, sharedPlayers: await listSharedPlayers(env) });
    if (url.pathname === '/api/players' && request.method === 'POST') return await handleUpsertPlayer(request, env);
    if (url.pathname === '/api/stats' && request.method === 'GET') {
      const [stats, sharedPlayers] = await Promise.all([getStats(env), listSharedPlayers(env)]);
      return json({ ok: true, stats, sharedPlayers });
    }
    if (url.pathname === '/api/monitor' && request.method === 'GET') return await handleMonitor(request, env);
    if (url.pathname === '/api/export' && request.method === 'GET') return await handleExport(request, env);
    return json({ ok: false, error: '找不到這個 API' }, 404);
  } catch (err) {
    return json({ ok: false, error: '伺服器錯誤：' + (err && err.message ? err.message : String(err)) }, 500);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return handleApi(request, env, url);

    const res = await env.ASSETS.fetch(request);
    if (NO_CACHE_PATHS.has(url.pathname)) {
      const headers = new Headers(res.headers);
      headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      headers.set('Pragma', 'no-cache');
      headers.set('Expires', '0');
      headers.set('X-Kids-Version', VERSION_TAG);
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
    }
    return res;
  }
};
