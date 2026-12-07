/**
 * v3.4 #102 拍拍魔法烤雞王（SLAP COOK CHICKEN 3D）＋ 第 13 台 Flow 魔法廚房
 * 真實 Chrome（無頭零彈窗）全功能實機互動與多裝置截圖驗證工具
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const SHOT_DIR = path.join(ROOT, 'docs', 'screenshots');
const ARTIFACT_DIR = '%USERPROFILE%\\.gemini\\antigravity\\brain\\<SESSION_ID>';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP_PORT = 9494;
const USER_DATA = path.join(process.env.TEMP || ROOT, 'kids_v34_' + Date.now());

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJson = url => new Promise((res, rej) => {
  http.get(url, r => {
    let d = '';
    r.on('data', c => d += c);
    r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
  }).on('error', rej);
});

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanPath = decodeURIComponent((req.url || '/').split('?')[0]);
      if (cleanPath.startsWith('/api/')) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        if (cleanPath === '/api/players') res.end(JSON.stringify({ ok: true, players: [] }));
        else res.end(JSON.stringify({ ok: true, totalVisits: 18, todayVisits: 4, uniqueDevices: 7, onlineNow: 1 }));
        return;
      }
      const rel = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
      const full = path.join(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/index.html` });
    });
  });
}

(async () => {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const { server, url: baseUrl } = await startStaticServer();
  const proc = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${USER_DATA}`,
    '--hide-scrollbars',
    '--autoplay-policy=no-user-gesture-required',
    'about:blank'
  ], { stdio: 'ignore', windowsHide: true });

  try {
    let targets = null;
    for (let i = 0; i < 35; i++) {
      await sleep(300);
      try {
        targets = await getJson(`http://127.0.0.1:${CDP_PORT}/json`);
        if (targets.find(t => t.type === 'page')) break;
      } catch (_) {}
    }
    const page = targets && targets.find(t => t.type === 'page');
    if (!page) throw new Error('無法連線無頭 Chrome CDP');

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
        errors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 600));
      }
    };

    const send = (method, params = {}) => {
      const cur = id++;
      ws.send(JSON.stringify({ id: cur, method, params }));
      return new Promise((resolve, reject) => pending.set(cur, { resolve, reject }));
    };
    const evalJS = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 800));
      return r.result ? r.result.value : undefined;
    };
    const shot = async (name) => {
      const s = await send('Page.captureScreenshot', { format: 'png' });
      const buf = Buffer.from(s.data, 'base64');
      fs.writeFileSync(path.join(SHOT_DIR, name), buf);
      if (fs.existsSync(ARTIFACT_DIR)) fs.writeFileSync(path.join(ARTIFACT_DIR, name), buf);
      console.log('📸 已儲存截圖:', name, `(${Math.round(buf.length / 1024)} KB)`);
    };

    // 將 800x500 邏輯座標換算為瀏覽器視窗真實點擊座標並派發真實滑鼠點擊
    const clickLogical = async (lx, ly) => {
      const pt = await evalJS(`(() => {
        const cv = document.getElementById('gameCanvas');
        const r = cv.getBoundingClientRect();
        const scale = r.height / 500;
        const wideW = (500 * 16) / 9;
        const offsetX = ((wideW - 800) / 2) * scale;
        return { x: r.left + offsetX + (${lx}) * scale, y: r.top + (${ly}) * scale };
      })()`);
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `try { sessionStorage.setItem('kids_sw_reloaded_v14', '1'); } catch (_) {}`
    });
    await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: baseUrl });
    await sleep(1500);

    // 1. 驗證大廳：102 款遊戲、13 台電台、雙旗艦橫幅、TOP 1 為 g102
    const lobby = await evalJS(`(() => ({
      gameCount: KidsGamesRegistry.count(),
      trackCount: KidsAudio.TRACKS.length,
      hasG102: Boolean(KidsGamesRegistry.getById('g102')),
      hasBanner102: Boolean(document.getElementById('featuredG102BannerBtn')),
      hasBanner101: Boolean(document.getElementById('featured3dBannerBtn')),
      top1: document.querySelector('.popular-top-card')?.getAttribute('data-gid'),
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
      cat0: document.querySelector('#catTabs .filter-pill')?.textContent?.trim(),
      track12: KidsAudio.TRACKS[12] ? { freq: KidsAudio.TRACKS[12].freq, name: KidsAudio.TRACKS[12].name, len: KidsAudio.TRACKS[12].melody.length } : null
    }))()`);
    console.log('[1. 大廳檢查]', JSON.stringify(lobby));
    if (lobby.gameCount !== 102) throw new Error(`預期 102 款遊戲，實得 ${lobby.gameCount}`);
    if (lobby.trackCount !== 13) throw new Error(`預期 13 台電台，實得 ${lobby.trackCount}`);
    if (!lobby.hasBanner102 || !lobby.hasBanner101 || lobby.top1 !== 'g102') throw new Error('雙旗艦橫幅或 TOP 1 異常');
    if (lobby.overflowX > 2) throw new Error(`桌機大廳橫向溢出 ${lobby.overflowX}px`);
    if (!lobby.track12 || lobby.track12.len !== 128) throw new Error('第 13 台 Flow 曲目結構異常');

    // 捲到看得到雙旗艦橫幅＋人氣榜截圖
    await evalJS(`document.getElementById('featured3dSection')?.scrollIntoView({ behavior: 'instant', block: 'center' })`);
    await sleep(400);
    await shot('47_v34_lobby_102_games.png');

    // 2. 驗證 13 台電台轉盤與 Flow 魔法廚房 DJ 氛圍面板
    await evalJS(`window.scrollTo(0, 0); document.getElementById('radioHudBtn').click()`);
    await sleep(450);
    await evalJS(`document.querySelector('.radio-station-card[data-ridx="12"]')?.click()`);
    await sleep(350);
    await evalJS(`document.querySelector('.radio-flow-mood-btn[data-fmood="party"]')?.click()`);
    await sleep(350);
    const radioCheck = await evalJS(`(() => ({
      nodes: document.querySelectorAll('.radio-wheel-node').length,
      cards: document.querySelectorAll('.radio-station-card').length,
      hasFlowPanel: Boolean(document.querySelector('.radio-flow-panel')),
      hasImportBtn: Boolean(document.getElementById('radioFlowImportBtn')),
      station: KidsAudio.getStationInfo(),
      mood: KidsAudio.getFlowMood().id
    }))()`);
    console.log('[2. 13 台電台轉盤檢查]', JSON.stringify(radioCheck));
    if (radioCheck.nodes !== 13 || radioCheck.cards !== 13 || !radioCheck.hasFlowPanel || !radioCheck.hasImportBtn) {
      const diag = await evalJS(`(() => ({
        hidden: document.getElementById('globalDialogWrap')?.className,
        htmlLen: (document.getElementById('globalDialogWrap')?.innerHTML || '').length,
        hasOnclick: typeof document.getElementById('radioHudBtn')?.onclick
      }))()`);
      console.error('DIAG:', JSON.stringify(diag), 'ERRORS:', errors);
      throw new Error('電台轉盤或 Flow 面板缺少項目');
    }
    if (radioCheck.station.index !== 12 || radioCheck.mood !== 'party') {
      throw new Error('切換第 13 台或 Flow 氛圍失敗');
    }
    await shot('48_v34_radio_13_flow_music.png');
    await evalJS(`KidsAudio.setFlowMood('sunny'); document.getElementById('closeRadioDlgBtn').click()`);
    await sleep(300);

    // 3. 進入 #102 拍拍魔法烤雞王 Lv.1（開局嫩粉生雞＋高畫質廚房背景）
    await evalJS(`document.getElementById('featuredG102PlayBtn').click()`);
    await sleep(1100);
    const stStart = await evalJS(`window.__G102_DEBUG__.getState()`);
    console.log('[3. #102 Lv.1 開局]', JSON.stringify(stStart));
    if (!stStart.bgImageReady) throw new Error('assets/kitchen_bg_g102.jpg 尚未載入成功');
    if (stStart.level !== 1 || stStart.goal !== 5) throw new Error('Lv.1 目標不是 $5');
    await shot('44_v34_g102_raw_start.png');

    // 4. 在 Lv.5 瘋狂連點拍打烤雞，驗證升溫進化、爆擊、FEVER、Flow 氛圍切換、升級與神具解鎖
    await evalJS(`(() => {
      document.getElementById('stageLevelBtn').click();
      const un = document.getElementById('toggleFreeUnlockBtn');
      if (un && un.textContent.includes('一鍵開啟')) un.click();
      setTimeout(() => { document.querySelector('.lv-tile[data-lv="5"]')?.click(); }, 60);
    })()`);
    await sleep(800);

    // 連續真實點擊烤雞 22 次，讓烤雞升溫至香酥／蜜汁／彩虹＋觸發黃金 FEVER！
    for (let i = 0; i < 22; i++) {
      await clickLogical(355 + (i % 5) * 18, 316 + (i % 3) * 14);
      await sleep(35);
    }
    // 切換右側 Flow 氛圍至「派對」
    await clickLogical(663, 246);
    await sleep(80);
    // 買一次拍打升級（Lv.5 起手現金 $35 絕對買得起！）
    await clickLogical(92, 246);
    await sleep(80);
    // 再拍 3 下讓畫面同時有高溫金黃／彩虹烤雞＋衝擊波＋浮動數字＋FEVER 光環！
    await clickLogical(390, 320);
    await clickLogical(365, 332);
    await clickLogical(415, 312);
    await sleep(60);

    const stHot = await evalJS(`window.__G102_DEBUG__.getState()`);
    console.log('[4. #102 Lv.5 狂熱高溫]', JSON.stringify(stHot));
    if (stHot.temp < 140 || stHot.stageIndex < 3) throw new Error(`烤雞升溫不足：${stHot.temp}°C (${stHot.stageName})`);
    if (stHot.flowMood !== 'party') throw new Error(`右側 Flow 氛圍切換失敗：${stHot.flowMood}`);
    if (stHot.slapLv <= 3) throw new Error(`升級拍打倍率未生效：slapLv=${stHot.slapLv}`);
    await shot('45_v34_g102_golden_cooked_fever.png');

    // 5. 切回 Lv.1 拍打並點綠色轉換按鈕，實測完整過關流程與星星寫入！
    await evalJS(`(() => {
      document.getElementById('stageLevelBtn').click();
      setTimeout(() => { document.querySelector('.lv-tile[data-lv="1"]')?.click(); }, 60);
    })()`);
    await sleep(600);
    for (let i = 0; i < 12; i++) {
      await clickLogical(386, 328);
      await sleep(25);
    }
    // 點中央紅門框薄荷綠轉換櫃按鈕！
    await clickLogical(454, 208);
    await sleep(550);
    const winCheck = await evalJS(`(() => ({
      state: window.__G102_DEBUG__ ? window.__G102_DEBUG__.getState() : null,
      modalVisible: !document.getElementById('stageModalWrap').classList.contains('hidden'),
      modalTitle: document.querySelector('#stageModalWrap .modal-badge')?.textContent?.trim() || '',
      savedStars: KidsStorage.getGameProgressSummary('g102', 10).stars,
      savedCompleted: KidsStorage.getGameProgressSummary('g102', 10).completedLevels
    }))()`);
    console.log('[5. Lv.1 轉換過關檢查]', JSON.stringify(winCheck));
    if (!winCheck.modalVisible || winCheck.savedCompleted < 1 || winCheck.savedStars < 2) {
      throw new Error('Lv.1 過關慶祝視窗或星星存檔未觸發');
    }

    // 測試 6 種料理擬音 SFX 無例外
    const sfxOk = await evalJS(`(() => {
      ['slap','sizzle','cash','upgrade','crit','fever'].forEach(n => KidsAudio.playSFX(n));
      return true;
    })()`);
    if (!sfxOk) throw new Error('料理 SFX 播放異常');

    // 6. iPhone 直立 390×844 實機版面檢查＋截圖
    await evalJS(`document.getElementById('modalReplayBtn')?.click()`);
    await sleep(400);
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await sleep(700);
    for (let i = 0; i < 8; i++) {
      await clickLogical(386, 328);
      await sleep(30);
    }
    const iphoneCheck = await evalJS(`(() => ({
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
      canvasRect: (() => { const r = document.getElementById('gameCanvas').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right) }; })(),
      state: window.__G102_DEBUG__.getState()
    }))()`);
    console.log('[6. iPhone 390x844 直立]', JSON.stringify(iphoneCheck));
    if (iphoneCheck.overflowX > 2) throw new Error(`iPhone 遊戲直立橫向溢出 ${iphoneCheck.overflowX}px`);
    await shot('46_v34_g102_iphone_portrait.png');

    // 7. iPhone 大廳＋電台轉盤零橫向溢出檢查
    await evalJS(`document.getElementById('backLobbyBtn').click()`);
    await sleep(600);
    const iphoneLobbyOv = await evalJS(`document.documentElement.scrollWidth - window.innerWidth`);
    console.log('[7. iPhone 大廳橫向溢出]', iphoneLobbyOv);
    if (iphoneLobbyOv > 2) throw new Error(`iPhone 大廳橫向溢出 ${iphoneLobbyOv}px`);

    // 8. iPad mini 744×1133 直立零溢出檢查
    await send('Emulation.setDeviceMetricsOverride', { width: 744, height: 1133, deviceScaleFactor: 2, mobile: true });
    await sleep(500);
    const ipadOv = await evalJS(`document.documentElement.scrollWidth - window.innerWidth`);
    console.log('[8. iPad mini 大廳橫向溢出]', ipadOv);
    if (ipadOv > 2) throw new Error(`iPad mini 大廳橫向溢出 ${ipadOv}px`);

    if (errors.length > 0) {
      throw new Error(`執行期 JS 例外 (${errors.length})：\n` + errors.join('\n'));
    }

    console.log('\n🎉 v3.4 #102 拍拍魔法烤雞王 ＋ 13 台 Flow 音樂電台全數驗證通過（0 例外）！');
    ws.close();
  } finally {
    try { proc.kill('SIGKILL'); } catch (_) {}
    try { server.close(); } catch (_) {}
    await sleep(300);
    try { fs.rmSync(USER_DATA, { recursive: true, force: true }); } catch (_) {}
  }
})().catch((err) => {
  console.error('❌ 驗證失敗：', err);
  process.exit(1);
});
