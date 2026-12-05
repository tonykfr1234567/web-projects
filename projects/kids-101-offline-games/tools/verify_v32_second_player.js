/**
 * v3.2 第二位固定玩家「小晴」— 真實 Chrome 驗證（預設仍是小樂、兩人進度分開、不可刪除、快速切換、舊存檔自動補上）
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const SHOT_DIR = path.join(ROOT, 'docs', 'screenshots');
const ARTIFACT_DIR = '%USERPROFILE%\\.gemini\\antigravity\\brain\\<SESSION_ID>';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9491;
const USER_DATA = path.join(process.env.TEMP || ROOT, 'kids_v32_' + Date.now());
const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJson = url => new Promise((res, rej) => {
  http.get(url, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } }); }).on('error', rej);
});

(async () => {
  const indexUrl = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${USER_DATA}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  try {
    let targets = null;
    for (let i = 0; i < 30; i++) { await sleep(300); try { targets = await getJson(`http://127.0.0.1:${PORT}/json`); if (targets.find(t => t.type === 'page')) break; } catch (_) {} }
    const page = targets.find(t => t.type === 'page');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 1; const pending = new Map(); const errors = [];
    ws.onmessage = ev => {
      const m = JSON.parse(String(ev.data));
      if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); }
      else if (m.method === 'Runtime.exceptionThrown') errors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 500));
    };
    const send = (method, params = {}) => { const cur = id++; ws.send(JSON.stringify({ id: cur, method, params })); return new Promise((resolve, reject) => pending.set(cur, { resolve, reject })); };
    const evalJS = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 800));
      return r.result ? r.result.value : undefined;
    };
    const shot = async (name) => {
      const s = await send('Page.captureScreenshot', { format: 'png' });
      const buf = Buffer.from(s.data, 'base64');
      fs.writeFileSync(path.join(SHOT_DIR, name), buf);
      fs.writeFileSync(path.join(ARTIFACT_DIR, name), buf);
      console.log('已儲存截圖:', name);
    };

    await send('Page.enable'); await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });

    // 1. 模擬「舊版存檔只有小樂＋她的進度」→ 載入後應自動補上小晴，且小樂進度不變
    await send('Page.navigate', { url: indexUrl });
    await sleep(1200);
    const storeKey = 'kids_100_games_save_v1';
    // 在頁面任何腳本執行前就寫入舊存檔（避免重新整理時程式把記憶體內容寫回蓋掉）
    const injected = await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
      if (sessionStorage.getItem('__v32_injected')) return;
      sessionStorage.setItem('__v32_injected', '1');
      const k = ${JSON.stringify(storeKey)};
      const old = { version: 2, settings: {}, currentPlayerId: 'player_default_a', players: { player_default_a: {
        id: 'player_default_a', name: '小樂', avatar: '', createdAt: 1, games: { g011: { unlockedLevel: 4, currentLevel: 4, stars: { '1': 3, '2': 3, '3': 2 }, plays: 5, lastPlayed: Date.now() } },
        recentIds: ['g011'], dailyLogs: {} } } };
      localStorage.setItem(k, JSON.stringify(old));
    })();` });
    await evalJS(`location.reload()`);
    await sleep(1500);
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: injected.identifier });
    const s1 = await evalJS(`(() => ({
      cur: KidsStorage.getCurrentPlayer(),
      players: KidsStorage.getAllPlayers().map(p => ({ id: p.id, name: p.name, isBuiltin: p.isBuiltin, avatar: p.avatar, played: p.playedCount })),
      laiG011: KidsStorage.getGameProgressSummary('g011', 10).currentLevel,
      whoBtns: [...document.querySelectorAll('.pd-who-btn')].map(b => ({ t: b.textContent.trim(), cur: b.classList.contains('is-current'), img: b.querySelector('img') ? b.querySelector('img').naturalWidth : 0 }))
    }))()`);
    console.log('[1. 舊存檔自動補上小晴]', JSON.stringify(s1));
    if (s1.cur.name !== '小樂' || s1.players.length < 2 || s1.players[1].name !== '小晴' || s1.laiG011 !== 4) throw new Error('舊存檔遷移異常');
    if (s1.whoBtns.length !== 2 || s1.whoBtns.some(b => b.img !== 256)) throw new Error('誰在玩快速切換或頭貼異常');
    await shot('37_v32_two_players_lobby.png');

    // 2. 點小晴頭像快速切換：進度獨立、頂欄與儀表板換成他的照片
    await evalJS(`document.querySelector('.pd-who-btn[data-pid="player_builtin_b"]').click()`);
    await sleep(800);
    const s2 = await evalJS(`(() => ({
      cur: KidsStorage.getCurrentPlayer(),
      g011: KidsStorage.getGameProgressSummary('g011', 10).currentLevel,
      navImg: document.querySelector('#playerSwitchBtn img') ? document.querySelector('#playerSwitchBtn img').getAttribute('src') : '',
      pdTitle: document.querySelector('.pd-name-title').textContent.replace(/\\s+/g, ' ').trim()
    }))()`);
    console.log('[2. 切換為小晴]', JSON.stringify(s2));
    if (s2.cur.name !== '小晴' || s2.g011 !== 1 || !s2.navImg.includes('avatar_player_b') || !s2.pdTitle.includes('小晴')) throw new Error('切換小晴異常');
    await shot('38_v32_player_b_dashboard.png');

    // 3. 小晴玩一款遊戲 → 紀錄只算在他身上
    await evalJS(`location.hash = 'game=g002'; location.reload()`);
    await sleep(1500);
    await evalJS(`KidsCheer._debugApi().winLevel(3, 50)`);
    await sleep(500);
    await evalJS(`location.hash = ''; location.reload()`);
    await sleep(1300);
    const s3 = await evalJS(`(() => {
      const xu = KidsStorage.getGameProgressSummary('g002', 10);
      KidsStorage.switchPlayer('player_default_a');
      const lai = KidsStorage.getGameProgressSummary('g002', 10);
      const laiSuika = KidsStorage.getGameProgressSummary('g011', 10).currentLevel;
      return { xuG002Level: xu.currentLevel, laiG002Played: lai.played, laiSuika };
    })()`);
    console.log('[3. 兩人進度分開]', JSON.stringify(s3));
    if (s3.xuG002Level !== 2 || s3.laiG002Played || s3.laiSuika !== 4) throw new Error('兩位玩家進度沒有分開');

    // 4. 玩家切換視窗：小晴標「固定玩家」、沒有刪除鈕；deletePlayer 也拒絕
    await evalJS(`location.reload()`);
    await sleep(1200);
    await evalJS(`document.getElementById('playerSwitchBtn').click()`);
    await sleep(600);
    const s4 = await evalJS(`(() => {
      const rows = [...document.querySelectorAll('.player-option-row')].map(r => ({ t: r.textContent.replace(/\\s+/g, ' ').trim().slice(0, 40), del: !!r.querySelector('.del-player-btn') }));
      return { rows, deleteBlocked: KidsStorage.deletePlayer('player_builtin_b') === false };
    })()`);
    console.log('[4. 切換視窗與防刪除]', JSON.stringify(s4));
    if (!s4.deleteBlocked || s4.rows.slice(0, 2).some(r => r.del) || !s4.rows[1].t.includes('固定玩家')) throw new Error('防刪除異常');
    await shot('39_v32_player_dialog_two_kids.png');

    // 5. iPhone 直立大廳「誰在玩？」不跑版
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
    await evalJS(`document.getElementById('globalDialogWrap').classList.add('hidden'); location.reload()`);
    await sleep(1300);
    const s5 = await evalJS(`(() => { const r = document.querySelector('.pd-who-plays').getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), W: innerWidth, docW: document.documentElement.scrollWidth }; })()`);
    console.log('[5. iPhone 直立大廳]', JSON.stringify(s5));
    if (s5.right > s5.W + 1 || s5.docW > s5.W + 1) throw new Error('手機版大廳跑版');
    await shot('40_v32_iphone_lobby_who_plays.png');

    if (errors.length) throw new Error('JS 例外：\n' + errors.join('\n'));
    console.log('✅ 第二位固定玩家「小晴」全部實機驗證通過！');
    ws.close();
  } finally {
    try { proc.kill('SIGKILL'); } catch (_) {}
    try { fs.rmSync(USER_DATA, { recursive: true, force: true }); } catch (_) {}
  }
})().catch(e => { console.error('❌ 驗證失敗：', e.message || e); process.exit(1); });
