const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9377;
const USER_DATA = path.join(process.env.TEMP, 'cf_live_verify_' + Date.now());
const LIVE_URL = 'https://your-kids-games.workers.dev/';
const SHOT_DIR = '%USERPROFILE%\\.gemini\\antigravity\\scratch\\kids-100-games\\docs\\screenshots';
const ART_DIR = '%USERPROFILE%\\.gemini\\antigravity\\brain\\<SESSION_ID>';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJson = url => new Promise((res, rej) => {
  http.get(url, r => {
    let d = '';
    r.on('data', c => d += c);
    r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
  }).on('error', rej);
});

(async () => {
  const headResp = await fetch(LIVE_URL);
  console.log('HTTP 狀態碼:', headResp.status, 'Content-Type:', headResp.headers.get('content-type'));
  if (headResp.status !== 200) throw new Error('HTTP status ' + headResp.status);

  const proc = spawn(CHROME, [
    '--headless=new',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${USER_DATA}`,
    '--window-size=1920,1080',
    '--hide-scrollbars',
    LIVE_URL
  ], { stdio: 'ignore' });

  try {
    let targets = null;
    for (let i = 0; i < 30; i++) {
      await sleep(350);
      try {
        targets = await getJson(`http://127.0.0.1:${PORT}/json`);
        if (targets.find(t => t.type === 'page')) break;
      } catch (_) {}
    }
    const page = targets.find(t => t.type === 'page');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let id = 1;
    const pending = new Map();
    const jsErrors = [];
    ws.onmessage = ev => {
      const m = JSON.parse(String(ev.data));
      if (m.id && pending.has(m.id)) {
        const p = pending.get(m.id);
        pending.delete(m.id);
        m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
      } else if (m.method === 'Runtime.exceptionThrown') {
        jsErrors.push(m.params.exceptionDetails);
      }
    };
    const send = (method, params = {}) => {
      const cur = id++;
      ws.send(JSON.stringify({ id: cur, method, params }));
      return new Promise((resolve, reject) => pending.set(cur, { resolve, reject }));
    };
    const evalJS = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
      return r.result ? r.result.value : undefined;
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await sleep(2200);

    const status = await evalJS(`({
      href: location.href,
      count: window.KidsGamesRegistry && window.KidsGamesRegistry.count(),
      cards: document.querySelectorAll('.game-card').length,
      player: window.KidsStorage && window.KidsStorage.getCurrentPlayer(),
      has3dBanner: Boolean(document.getElementById('featured3dBannerBtn')),
      hasDashboard: Boolean(document.getElementById('playerDashboardSection')),
      swReady: Boolean(navigator.serviceWorker)
    })`);
    console.log('線上實測結果:', JSON.stringify(status));
    if (status.count !== 101 || status.cards !== 101 || !status.player || status.player.name !== '小樂' || !status.has3dBanner) {
      throw new Error('線上 101 款／小樂／3D 旗艦橫幅異常: ' + JSON.stringify(status));
    }

    // 線上在 1280x720（筆電／窄橫向螢幕）實機試玩 #101：驗證按右往右、按左往左、且 0 顆按鈕被切！
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await sleep(300);
    await evalJS(`document.getElementById('featured3dPlayBtn').click()`);
    await sleep(600);
    const glLive = await evalJS(`document.querySelectorAll('#domOverlay canvas').length`);
    console.log('線上 #101 WebGL 雙畫布數:', glLive);
    if (glLive < 2) throw new Error('線上 #101 未啟用 WebGL 雙畫布');

    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter' });
    await sleep(60);
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter' });
    await sleep(1750);

    const c0 = await evalJS(`window.__g101Debug()`);
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight' });
    await sleep(60);
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight' });
    await sleep(360);
    const cR = await evalJS(`window.__g101Debug()`);

    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowLeft', code: 'ArrowLeft' });
    await sleep(60);
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowLeft', code: 'ArrowLeft' });
    await sleep(100);
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowLeft', code: 'ArrowLeft' });
    await sleep(60);
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowLeft', code: 'ArrowLeft' });
    await sleep(360);
    const cL = await evalJS(`window.__g101Debug()`);

    const clipped = await evalJS(`(() => {
      const winW = window.innerWidth, winH = window.innerHeight;
      const bad = [];
      document.querySelectorAll('#gameView button, #gameView .stat-pill').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > winW - 1 || r.bottom > winH + 1)) bad.push(el.textContent.trim());
      });
      return bad;
    })()`);
    console.log('線上 #101 真實鍵盤方向＆1280x720按鈕檢驗:', JSON.stringify({ centerX: c0.screenX, rightX: cR.screenX, leftX: cL.screenX, clipped }));
    if (!(cR.screenX > c0.screenX + 25 && cL.screenX < c0.screenX - 25 && clipped.length === 0)) {
      throw new Error('線上方向或按鈕裁切檢查未通過！');
    }

    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(shot.data, 'base64');
    fs.writeFileSync(path.join(SHOT_DIR, '12_cloudflare_live_verified.png'), buf);
    fs.writeFileSync(path.join(ART_DIR, '12_cloudflare_live_verified.png'), buf);

    await evalJS(`document.getElementById('backLobbyBtn').click()`);
    await sleep(450);
    const livePinned = await evalJS(`({
      firstCardNum: document.querySelector('.game-card .card-num-badge').textContent.trim(),
      firstPin: document.querySelector('.game-card .card-pin-badge')?.textContent.trim(),
      todaySessions: KidsStorage.getDailyAndWeeklyStats().todaySessions.length
    })`);
    console.log('線上遊玩後置頂與時間點驗證:', JSON.stringify(livePinned));
    if (livePinned.firstCardNum !== '#101' || livePinned.todaySessions < 1) {
      throw new Error('線上置頂或時間點未生效: ' + JSON.stringify(livePinned));
    }

    if (jsErrors.length) throw new Error('線上 JS 錯誤: ' + JSON.stringify(jsErrors));
    console.log('✅ Cloudflare 全球線上網址實測 101 款（含電影級 #101 左右鍵正確、1280x720 零裁切、小樂自動置頂）零錯誤通過！');
    ws.close();
  } finally {
    proc.kill();
    await sleep(300);
    try { fs.rmSync(USER_DATA, { recursive: true, force: true }); } catch (_) {}
  }
})();
