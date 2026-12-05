/**
 * 玩家「小樂」多玩家切換、玩過＆最新遊玩自動置頂、關卡續玩、單款重置、
 * 每日遊玩時間點／每日小時數／一週小時數＆進度百分比 — 真實 Chrome 端對端驗證與截圖腳本
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const SHOT_DIR = path.join(ROOT, 'docs', 'screenshots');
const ARTIFACT_DIR = '%USERPROFILE%\\.gemini\\antigravity\\brain\\<SESSION_ID>';
fs.mkdirSync(SHOT_DIR, { recursive: true });
fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9388;
const USER_DATA = path.join(process.env.TEMP || ROOT, 'kids_player_test_' + Date.now());

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}

(async () => {
  const indexUrl = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
  const proc = spawn(CHROME, [
    '--headless=new',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${USER_DATA}`,
    '--window-size=1920,1080',
    '--hide-scrollbars',
    indexUrl
  ], { stdio: 'ignore' });

  try {
    let targets = null;
    for (let i = 0; i < 35; i++) {
      await sleep(300);
      try {
        targets = await getJson(`http://127.0.0.1:${PORT}/json`);
        if (targets && targets.find(t => t.type === 'page')) break;
      } catch (_) {}
    }
    const page = targets.find(t => t.type === 'page');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let msgId = 1;
    const pending = new Map();
    const pageErrors = [];

    ws.onmessage = (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        pageErrors.push(JSON.stringify(msg.params.exceptionDetails));
      }
    };

    function send(method, params = {}) {
      const id = msgId++;
      ws.send(JSON.stringify({ id, method, params }));
      return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
    }

    async function evalJS(expr) {
      const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (res.exceptionDetails) throw new Error(JSON.stringify(res.exceptionDetails));
      return res.result ? res.result.value : undefined;
    }

    async function setViewport(width, height, dpr, mobile) {
      await send('Emulation.setDeviceMetricsOverride', {
        width, height, deviceScaleFactor: dpr || 1, mobile: Boolean(mobile)
      });
      await sleep(260);
    }

    async function saveShot(filename) {
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      const buf = Buffer.from(shot.data, 'base64');
      fs.writeFileSync(path.join(SHOT_DIR, filename), buf);
      fs.writeFileSync(path.join(ARTIFACT_DIR, filename), buf);
      console.log(`已儲存截圖: ${filename} (${Math.round(buf.length / 1024)} KB)`);
    }

    await send('Page.enable');
    await send('Runtime.enable');
    await setViewport(1920, 1080, 1, false);
    await sleep(450);

    // 1. 驗證預設玩家名稱是否為「小樂」
    const defaultPlayer = await evalJS(`KidsStorage.getCurrentPlayer()`);
    console.log('[1. 預設玩家驗證]', JSON.stringify(defaultPlayer));
    if (defaultPlayer.name !== '小樂' || !defaultPlayer.isDefault) {
      throw new Error('預設玩家不是小樂！' + JSON.stringify(defaultPlayer));
    }

    // 2. 寫入「小樂」的真實模擬多日遊玩時間點與 3 款遊戲進度，測試置頂排序、關卡續玩、每日＆每週小時數
    await evalJS(`(() => {
      const raw = JSON.parse(KidsStorage.exportJSON());
      const p = raw.players[KidsStorage.DEFAULT_PLAYER_ID];
      const now = Date.now();
      const fmtDate = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const d0 = new Date();
      const d1 = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - 1);
      const d2 = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - 2);
      const d4 = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - 4);

      const mkTs = (baseDate, h, m) => new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), h, m, 0).getTime();

      p.dailyLogs = {
        [fmtDate(d4)]: {
          totalSeconds: 2100,
          sessions: [{ start: mkTs(d4, 19, 10), end: mkTs(d4, 19, 45), gameId: 'g041', gameTitle: '注音符號打地鼠', seconds: 2100 }]
        },
        [fmtDate(d2)]: {
          totalSeconds: 2700,
          sessions: [{ start: mkTs(d2, 20, 0), end: mkTs(d2, 20, 45), gameId: 'g011', gameTitle: '合成大西瓜', seconds: 2700 }]
        },
        [fmtDate(d1)]: {
          totalSeconds: 1800,
          sessions: [{ start: mkTs(d1, 20, 20), end: mkTs(d1, 20, 50), gameId: 'g011', gameTitle: '合成大西瓜', seconds: 1800 }]
        },
        [fmtDate(d0)]: {
          totalSeconds: 2340,
          sessions: [
            { start: mkTs(d0, 19, 30), end: mkTs(d0, 19, 52), gameId: 'g041', gameTitle: '注音符號打地鼠', seconds: 1320 },
            { start: mkTs(d0, 21, 15), end: mkTs(d0, 21, 32), gameId: 'g101', gameTitle: '霓虹城市 3D 跑酷王', seconds: 1020 }
          ]
        }
      };

      // 依序玩過 g041 (舊), g011 (中), g101 (最新！)
      p.games = {
        g041: { unlockedLevel: 4, currentLevel: 4, maxScore: 520, stars: { '1': 3, '2': 3, '3': 3 }, plays: 4, lastPlayed: now - 3600000, totalSeconds: 3420, fav: true },
        g011: { unlockedLevel: 3, currentLevel: 3, maxScore: 980, stars: { '1': 3, '2': 3 }, plays: 5, lastPlayed: now - 1800000, totalSeconds: 4500, fav: false },
        g101: { unlockedLevel: 5, currentLevel: 5, maxScore: 72340, stars: { '1': 3, '2': 3, '3': 3, '4': 3 }, plays: 6, lastPlayed: now - 60000, totalSeconds: 1020, fav: true }
      };
      p.recentIds = ['g101', 'g011', 'g041'];
      KidsStorage.importJSON(JSON.stringify(raw));
    })()`);
    await sleep(450);

    // 驗證置頂順序：前 3 張卡片必須是 g101 (#101)、g011 (#011)、g041 (#041)！
    const topCards = await evalJS(`Array.from(document.querySelectorAll('.game-card')).slice(0, 4).map(c => ({
      num: c.querySelector('.card-num-badge').textContent.trim(),
      title: c.querySelector('.card-title').textContent.trim(),
      pin: c.querySelector('.card-pin-badge') ? c.querySelector('.card-pin-badge').textContent.trim() : '',
      hasReset: Boolean(c.querySelector('.card-reset-btn'))
    }))`);
    console.log('[2. 玩過＆最新遊玩置頂順序驗證]', JSON.stringify(topCards));
    if (topCards[0].num !== '#101' || topCards[1].num !== '#011' || topCards[2].num !== '#041' || topCards[0].pin !== '🔥 最新遊玩') {
      throw new Error('置頂排序不符合預期！' + JSON.stringify(topCards));
    }

    // 截圖 1：小樂的儀表板（已玩遊戲關卡、剩餘關卡、百分比與自動置頂卡片）
    await saveShot('19_player_dashboard_pinned.png');

    // 切換到「每日遊玩時間點 ＆ 一週時數明細」分頁並截圖！
    await evalJS(`document.getElementById('pdTabTimelineBtn').click()`);
    await sleep(300);
    const statsVal = await evalJS(`KidsStorage.getDailyAndWeeklyStats()`);
    console.log('[3. 每日＆本週遊玩小時數統計]', JSON.stringify({
      playerName: statsVal.playerName,
      todayHours: statsVal.todayHours,
      weekHours: statsVal.weekHours,
      todaySessions: statsVal.todaySessions.length
    }));
    if (statsVal.todayHours !== 0.65 || statsVal.weekHours !== 2.48) {
      throw new Error('每日或每週小時數計算誤差！' + JSON.stringify(statsVal));
    }
    await saveShot('20_player_weekly_timeline.png');

    // 4. 測試點進 #101 自動進入記憶中的第 5 關，並驗證在 7 種裝置（含新增重置鈕）下完全不溢出！
    await evalJS(`document.querySelector('.game-card').click()`);
    await sleep(550);
    const curLvLabel = await evalJS(`document.getElementById('stageLevelBtn').textContent.trim()`);
    console.log('[4. 自動續玩同一個關卡驗證]', curLvLabel);
    if (curLvLabel !== '第 5/10 關') {
      throw new Error('未自動進入記憶中的第 5 關！實際：' + curLvLabel);
    }

    // 檢驗加入「🧹 重置」按鈕後，iPad mini / iPad Air / iPad Pro / 1080p 的 topbar 與 16:9 舞台依然零溢出！
    const VIEWPORTS = [
      { name: 'Desktop_1920x1080', w: 1920, h: 1080, dpr: 1, mobile: false },
      { name: 'iPad_Pro_Landscape', w: 1366, h: 1024, dpr: 2, mobile: true },
      { name: 'iPad_Air_Landscape', w: 1180, h: 820, dpr: 2, mobile: true },
      { name: 'iPad_mini_Landscape', w: 1133, h: 744, dpr: 2, mobile: true },
      { name: 'iPad_Air_Portrait', w: 820, h: 1180, dpr: 2, mobile: true },
      { name: 'iPad_mini_Portrait', w: 744, h: 1133, dpr: 2, mobile: true }
    ];
    for (const vp of VIEWPORTS) {
      await setViewport(vp.w, vp.h, vp.dpr, vp.mobile);
      await sleep(250);
      const m = await evalJS(`(() => {
        const frame = document.getElementById('stageFrame').getBoundingClientRect();
        const dpad = document.getElementById('dpadBar').getBoundingClientRect();
        const topbar = document.querySelector('.stage-topbar').getBoundingClientRect();
        return {
          winW: window.innerWidth, winH: window.innerHeight,
          docScrollW: document.documentElement.scrollWidth,
          topbarH: Math.round(topbar.height),
          frameW: Math.round(frame.width), frameH: Math.round(frame.height),
          ratio: Number((frame.width / frame.height).toFixed(3)),
          frameBottom: Math.round(frame.bottom),
          dpadBottom: Math.round(dpad.bottom)
        };
      })()`);
      console.log(`[尺寸含重置鈕檢驗 ${vp.name}]`, JSON.stringify(m));
      if (m.frameBottom > m.winH + 2 || m.dpadBottom > m.winH + 2 || m.docScrollW > m.winW + 2) {
        throw new Error(`${vp.name} 溢出！${JSON.stringify(m)}`);
      }
    }

    // 切回 1920x1080 並回大廳測試「單款重置」與「多玩家建立／切換」！
    await setViewport(1920, 1080, 1, false);
    await evalJS(`document.getElementById('backLobbyBtn').click()`);
    await sleep(350);

    // 5. 測試對 #011 合成大西瓜點「🧹 重置」按鈕
    await evalJS(`(() => {
      const card011 = Array.from(document.querySelectorAll('.game-card')).find(c => c.querySelector('.card-num-badge').textContent.trim() === '#011');
      card011.querySelector('.card-reset-btn').click();
    })()`);
    await sleep(220);
    await evalJS(`document.getElementById('confirmResetOneBtn').click()`);
    await sleep(300);

    const afterReset = await evalJS(`({
      g011: KidsStorage.getGameProgressSummary('g011', 10),
      g101: KidsStorage.getGameProgressSummary('g101', 10),
      recent: KidsStorage.getRecentIds()
    })`);
    console.log('[5. 單款遊戲重置驗證]', JSON.stringify(afterReset));
    if (afterReset.g011.played !== false || afterReset.g011.currentLevel !== 1 || afterReset.g011.percent !== 0 || !afterReset.g101.played) {
      throw new Error('單款重置失敗或誤刪其他遊戲！' + JSON.stringify(afterReset));
    }

    // 6. 測試建立新玩家「小豆」再切回「小樂」
    await evalJS(`document.getElementById('playerSwitchBtn').click()`);
    await sleep(250);
    await saveShot('21_player_switcher_modal.png');

    await evalJS(`(() => {
      document.getElementById('newPlayerNameInput').value = '小豆';
      document.getElementById('createPlayerBtn').click();
    })()`);
    await sleep(300);
    const newPlayerCheck = await evalJS(`({
      cur: KidsStorage.getCurrentPlayer(),
      playedCount: KidsStorage.getPlayedGamesCount()
    })`);
    console.log('[6A. 建立新玩家獨立存檔驗證]', JSON.stringify(newPlayerCheck));
    if (newPlayerCheck.cur.name !== '小豆' || newPlayerCheck.playedCount !== 0) {
      throw new Error('建立新玩家未獨立存檔！' + JSON.stringify(newPlayerCheck));
    }

    // 切回預設玩家「小樂」
    await evalJS(`(() => {
      KidsStorage.switchPlayer(KidsStorage.DEFAULT_PLAYER_ID);
    })()`);
    await sleep(250);
    const backLai = await evalJS(`({
      cur: KidsStorage.getCurrentPlayer(),
      playedCount: KidsStorage.getPlayedGamesCount()
    })`);
    console.log('[6B. 切回預設玩家小樂驗證]', JSON.stringify(backLai));
    if (backLai.cur.name !== '小樂' || backLai.playedCount !== 2) {
      throw new Error('切回小樂進度遺失！' + JSON.stringify(backLai));
    }

    if (pageErrors.length) {
      throw new Error('瀏覽器執行期錯誤：\n' + pageErrors.join('\n'));
    }
    console.log('✅ 玩家「小樂」多玩家切換、玩過＆最新置頂、關卡續玩、單款重置、每日時間點與每週時數全部實機通過！');
    ws.close();
  } finally {
    proc.kill();
    await sleep(300);
    try { fs.rmSync(USER_DATA, { recursive: true, force: true }); } catch (_) {}
  }
})();
