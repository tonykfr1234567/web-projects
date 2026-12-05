/**
 * v3.3 線上實機端對端驗證腳本（verify_v33_telemetry_live.js）
 * 驗證目標：https://your-kids-games.workers.dev/
 *   1. API 驗證：/api/stats、/api/monitor（錯密碼 401、密碼 3122 200）、/api/export（金鑰驗證）
 *   2. 雙裝置獨立瀏覽器實測：
 *      - 裝置 A 與裝置 B 看到同步遞增的人流數
 *      - 裝置 A 新增玩家「測試小寶」，裝置 B 開啟立刻同步出現在大廳「誰在玩？」與玩家清單
 *      - 裝置 A 玩 #011 的進度完全不會覆寫到裝置 B（進度各自獨立、互不干擾）
 *      - 開啟「📊 數據觀測」輸入家長密碼 3122，即時看到雙裝置 IP、玩家、遊戲進度與小時數
 *   3. 儲存桌機與手機版實機截圖供人工目視驗收
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const SHOT_DIR = path.join(ROOT, 'docs', 'screenshots');
const ARTIFACT_DIR = '%USERPROFILE%\\.gemini\\antigravity\\brain\\<SESSION_ID>';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const LIVE_URL = 'https://your-kids-games.workers.dev/?telemetry_test=1';
const PIN = '3122';
const KEY_FILE = path.join(ROOT, '.telemetry_export_key');

const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJson = url => new Promise((res, rej) => {
  http.get(url, r => {
    let d = '';
    r.on('data', c => d += c);
    r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
  }).on('error', rej);
});

async function launchBrowser(port, tag) {
  const userData = path.join(process.env.TEMP || ROOT, `kids_v33_${tag}_${Date.now()}`);
  const proc = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userData}`,
    '--window-size=1920,1080',
    '--hide-scrollbars',
    'about:blank'
  ], { stdio: 'ignore' });
  let targets = null;
  for (let i = 0; i < 40; i++) {
    await sleep(300);
    try {
      targets = await getJson(`http://127.0.0.1:${port}/json`);
      if (targets && targets.find(t => t.type === 'page')) break;
    } catch (_) {}
  }
  const page = targets.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 1;
  const pending = new Map();
  const errors = [];
  ws.onmessage = ev => {
    const m = JSON.parse(String(ev.data));
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
    } else if (m.method === 'Runtime.exceptionThrown') {
      errors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 400));
    }
  };
  const send = (method, params = {}) => {
    const cur = id++;
    ws.send(JSON.stringify({ id: cur, method, params }));
    return new Promise((resolve, reject) => pending.set(cur, { resolve, reject }));
  };
  const evalJS = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 600));
    return r.result ? r.result.value : undefined;
  };
  const shot = async (name) => {
    const s = await send('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(s.data, 'base64');
    fs.writeFileSync(path.join(SHOT_DIR, name), buf);
    fs.writeFileSync(path.join(ARTIFACT_DIR, name), buf);
    console.log('已儲存截圖:', name, `(${Math.round(buf.length / 1024)} KB)`);
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  return {
    send, evalJS, shot, errors,
    close: async () => {
      try { ws.close(); } catch (_) {}
      try { proc.kill('SIGKILL'); } catch (_) {}
      await sleep(300);
      try { fs.rmSync(userData, { recursive: true, force: true }); } catch (_) {}
    }
  };
}

(async () => {
  const exportKey = fs.readFileSync(KEY_FILE, 'utf8').trim();
  const baseApi = 'https://your-kids-games.workers.dev/api';

  // 1. 直接驗證 API 權限與功能
  const stRes = await fetch(baseApi + '/stats', { cache: 'no-store' });
  const stJson = await stRes.json();
  console.log('[API /stats]', stRes.status, JSON.stringify(stJson));
  if (stRes.status !== 200 || !stJson.ok) throw new Error('/api/stats 失敗');

  const badPinRes = await fetch(baseApi + '/monitor', { headers: { 'X-Monitor-Pin': '9999' } });
  console.log('[API /monitor 錯密碼]', badPinRes.status);
  if (badPinRes.status !== 401) throw new Error('錯誤密碼未擋下');

  const okPinRes = await fetch(baseApi + '/monitor', { headers: { 'X-Monitor-Pin': PIN } });
  const okPinJson = await okPinRes.json();
  console.log('[API /monitor 正確密碼]', okPinRes.status, 'ok=' + okPinJson.ok);
  if (okPinRes.status !== 200 || !okPinJson.ok) throw new Error('正確密碼無法讀取 /api/monitor');

  const badExpRes = await fetch(baseApi + '/export', { headers: { 'X-Export-Key': 'wrong' } });
  if (badExpRes.status !== 401) throw new Error('錯誤匯出金鑰未擋下');
  const okExpRes = await fetch(baseApi + '/export', { headers: { 'X-Export-Key': exportKey } });
  if (okExpRes.status !== 200) throw new Error('正確匯出金鑰無法讀取 /api/export');

  // 2. 啟動雙獨立裝置瀏覽器實測
  const devA = await launchBrowser(9471, 'devA');
  const devB = await launchBrowser(9472, 'devB');
  let devAId = '';
  let devBId = '';
  try {
    // 裝置 A：在載入前先設好測試用裝置 ID，避免重複產生兩筆裝置紀錄
    await devA.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (!localStorage.getItem('kids_device_id_v1')) { localStorage.setItem('kids_device_id_v1', 'test-dev-a-' + Date.now()); localStorage.setItem('kids_device_label_v1', '測試桌機 A（小樂）'); }` });
    await devA.send('Page.navigate', { url: LIVE_URL });
    await sleep(3200);

    const a1 = await devA.evalJS(`(() => ({
      devId: KidsTelemetry.getDeviceId(),
      pill: document.getElementById('trafficPill').textContent.trim(),
      stats: KidsTelemetry.getStats()
    }))()`);
    devAId = a1.devId;
    console.log('[裝置 A 初始載入]', JSON.stringify(a1));
    if (!a1.stats || a1.stats.totalVisits < 1 || a1.pill.includes('離線') || a1.pill.includes('讀取')) {
      throw new Error('裝置 A 未正確取得同步人流數：' + JSON.stringify(a1));
    }

    // 裝置 A：小樂破一關 #011 並新增玩家「測試小寶」
    await devA.evalJS(`(() => {
      KidsStorage.saveLevelWin('g011', 1, 3, 888, 10);
      KidsStorage.createPlayer('測試小寶', '');
    })()`);
    await sleep(2200);
    await devA.evalJS(`KidsTelemetry.syncNow('test-a-done')`);
    await sleep(1500);

    // 裝置 B：全新獨立瀏覽器開啟線上網站
    await devB.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (!localStorage.getItem('kids_device_id_v1')) { localStorage.setItem('kids_device_id_v1', 'test-dev-b-' + Date.now()); localStorage.setItem('kids_device_label_v1', '測試平板 B（小晴）'); }` });
    await devB.send('Page.navigate', { url: LIVE_URL });
    await sleep(3500);

    const b1 = await devB.evalJS(`(() => ({
      devId: KidsTelemetry.getDeviceId(),
      pill: document.getElementById('trafficPill').textContent.trim(),
      stats: KidsTelemetry.getStats(),
      players: KidsStorage.getAllPlayers().map(p => p.name),
      whoBtns: [...document.querySelectorAll('.pd-who-btn')].map(b => b.textContent.trim()),
      laiG011Played: KidsStorage.getGameProgressSummary('g011', 10).played
    }))()`);
    devBId = b1.devId;
    console.log('[裝置 B 獨立載入驗證]', JSON.stringify(b1));
    if (!b1.stats || b1.stats.totalVisits <= a1.stats.totalVisits) {
      throw new Error('跨裝置人流數未同步增加！A=' + a1.stats.totalVisits + ', B=' + (b1.stats && b1.stats.totalVisits));
    }
    if (!b1.players.includes('測試小寶') || !b1.whoBtns.some(t => t.includes('測試小寶'))) {
      throw new Error('裝置 A 新增的玩家未即時同步到裝置 B 遊戲中！' + JSON.stringify(b1));
    }
    if (b1.laiG011Played) {
      throw new Error('嚴重錯誤：裝置 A 的遊戲進度不應影響裝置 B！');
    }

    // 裝置 B 切換為小晴並玩 #002，上傳摘要
    await devB.evalJS(`(() => {
      KidsStorage.switchPlayer('player_builtin_b');
      KidsStorage.saveLevelWin('g002', 1, 3, 120, 10);
      return KidsTelemetry.syncNow('test-b-done');
    })()`);
    await sleep(1800);

    // 裝置 A 截圖 1：大廳頂欄顯示同步人流數＋數據觀測鈕＋大字體版面
    await devA.evalJS(`KidsTelemetry.refreshStats()`);
    await sleep(800);
    await devA.shot('41_v33_live_lobby_traffic_and_fonts.png');

    // 裝置 A 開啟「📊 數據觀測」，點擊鍵盤輸入 3122 確定
    await devA.evalJS(`document.getElementById('monitorBtn').click()`);
    await sleep(600);
    await devA.evalJS(`(() => {
      for (const k of ['3','1','2','2','OK']) {
        const btn = document.querySelector('.tm-pin-key[data-k="' + k + '"]');
        if (btn) btn.click();
      }
    })()`);
    await sleep(2200);

    const mon = await devA.evalJS(`(() => {
      const text = (document.querySelector('.tm-monitor') || {}).innerText || '';
      const expandBtn = document.querySelector('.tm-expand-btn');
      if (expandBtn) expandBtn.click();
      return {
        hasMonitor: Boolean(document.querySelector('.tm-monitor')),
        hasDevA: text.includes('測試桌機 A'),
        hasDevB: text.includes('測試平板 B'),
        hasNewPlayer: text.includes('測試小寶'),
        hasIP: /IP：[0-9a-fA-F.:]+/.test(text),
        deviceCards: document.querySelectorAll('.tm-device').length
      };
    })()`);
    await sleep(600);
    console.log('[數據觀測視窗驗證]', JSON.stringify(mon));
    if (!mon.hasMonitor || !mon.hasDevA || !mon.hasDevB || !mon.hasNewPlayer || !mon.hasIP) {
      throw new Error('數據觀測視窗顯示不完整：' + JSON.stringify(mon));
    }
    await devA.shot('42_v33_live_monitor_dashboard.png');

    // 切手機直立 390x844 檢查數據觀測視窗是否完全不跑版
    await devA.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
    await sleep(800);
    const mob = await devA.evalJS(`(() => ({
      winW: innerWidth,
      docW: document.documentElement.scrollWidth,
      dlgW: Math.round(document.querySelector('.tm-dialog').getBoundingClientRect().width)
    }))()`);
    console.log('[手機直立 390x844 數據觀測]', JSON.stringify(mob));
    if (mob.docW > mob.winW + 2 || mob.dlgW > mob.winW + 2) {
      throw new Error('手機直立數據觀測彈窗橫向溢出：' + JSON.stringify(mob));
    }
    await devA.shot('43_v33_live_iphone_monitor.png');

    if (devA.errors.length || devB.errors.length) {
      throw new Error('瀏覽器例外：' + JSON.stringify({ A: devA.errors, B: devB.errors }));
    }
    console.log('✅ v3.3 線上跨裝置人流同步、進度隔離、新增玩家即時同步與數據觀測全部實機通過！');
    console.log('TEST_DEVICE_IDS=' + JSON.stringify([devAId, devBId]));
  } finally {
    await devA.close();
    await devB.close();
  }
})().catch(e => {
  console.error('❌ 線上實測失敗：', e && e.message ? e.message : e);
  process.exit(1);
});
