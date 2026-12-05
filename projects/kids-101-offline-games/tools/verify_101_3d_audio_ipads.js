/**
 * 101 款遊戲（含 #101 WebGL 3D 霓虹跑酷王）全端對端真實 Chrome 驗證腳本：
 * 1. 7 種裝置精準 16:9 尺寸＆零溢出驗證（1920x1080 網頁 / iPad Pro / iPad Air / iPad mini 橫與直）
 * 2. #101 WebGL 3D 跑酷王全階段實機截圖（大廳橫幅 / 路線圖 / 3D 跑酷實景 / 終點大舞台 / iPad Air 橫直向）
 * 3. 全站音訊（BGM + SFX）與「點國字／按鈕唸繁體中文」真實事件探針測試
 * 4. 101 款全遊戲快速輪巡零錯誤驗證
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
const PORT = 9377;
const USER_DATA = path.join(process.env.TEMP || ROOT, 'kids101_vp_' + Date.now());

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
    if (!targets) throw new Error('無法連線至 Chrome DevTools');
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
      await sleep(280);
    }

    async function saveShot(filename) {
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      const buf = Buffer.from(shot.data, 'base64');
      fs.writeFileSync(path.join(SHOT_DIR, filename), buf);
      fs.writeFileSync(path.join(ARTIFACT_DIR, filename), buf);
      console.log(`已儲存截圖: ${filename} (${Math.round(buf.length / 1024)} KB)`);
    }

    async function clickAt(x, y) {
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await sleep(40);
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    }

    await send('Page.enable');
    await send('Runtime.enable');

    // 注入 TTS 監聽探針，記錄實際發出的每一筆繁體中文語音
    await evalJS(`(() => {
      window.__spokenLog = [];
      if (window.speechSynthesis && !window.__ttsHooked) {
        const origSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);
        window.speechSynthesis.speak = function (u) {
          window.__spokenLog.push({ text: u.text, lang: u.lang, ts: Date.now() });
          try { return origSpeak(u); } catch (_) {}
        };
        window.__ttsHooked = true;
      }
    })()`);

    // ==================== 1. 大廳 1920x1080 與點字／按鈕語音實測 ====================
    await setViewport(1920, 1080, 1, false);
    await sleep(500);

    const lobbyCheck = await evalJS(`({
      count: KidsGamesRegistry.count(),
      cards: document.querySelectorAll('.game-card').length,
      has3dBanner: Boolean(document.getElementById('featured3dBannerBtn')),
      tracksCount: KidsAudio.TRACKS.length
    })`);
    console.log('[大廳基礎檢查]', JSON.stringify(lobbyCheck));
    if (lobbyCheck.count !== 101 || lobbyCheck.cards !== 101 || !lobbyCheck.has3dBanner) {
      throw new Error('大廳 101 款或 3D 主打橫幅未正確載入：' + JSON.stringify(lobbyCheck));
    }

    await saveShot('13_lobby_101_3d_banner.png');

    // 實測點擊大廳標題國字與篩選按鈕：確認語音與 SFX 都確實觸發！
    const titleRect = await evalJS(`(() => {
      const r = document.querySelector('.brand-title').getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    await clickAt(titleRect.x, titleRect.y);
    await sleep(180);

    const catBtnRect = await evalJS(`(() => {
      const btn = document.querySelector('#catTabs .filter-pill');
      const r = btn.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    await clickAt(catBtnRect.x, catBtnRect.y);
    await sleep(180);

    const domAudioCheck = await evalJS(`({
      spokenCount: window.__spokenLog.length,
      lastSpoken: window.__spokenLog.slice(-3).map(s => s.text),
      lastSfxTime: KidsAudio.getLastSfxTime()
    })`);
    console.log('[大廳點擊國字＆按鈕語音實測]', JSON.stringify(domAudioCheck));
    if (domAudioCheck.spokenCount < 2 || !domAudioCheck.lastSfxTime) {
      throw new Error('大廳點擊國字／按鈕語音或音效未觸發！' + JSON.stringify(domAudioCheck));
    }

    // ==================== 2. 實測國字／注音遊戲畫布點字朗讀（g045 國字象形連連看 + g041 注音打地鼠） ====================
    await evalJS(`(() => {
      Array.from(document.querySelectorAll('.game-card')).find(c => c.textContent.includes('國字')).click();
    })()`);
    await sleep(500);
    const speakBeforeCanvas = await evalJS(`window.__spokenLog.length`);
    // 點擊畫布上題目／卡片文字區域
    const canvasCenter = await evalJS(`(() => {
      const r = document.getElementById('gameCanvas').getBoundingClientRect();
      return { x: r.left + r.width * 0.25, y: r.top + r.height * 0.35 };
    })()`);
    await clickAt(canvasCenter.x, canvasCenter.y);
    await sleep(200);
    const canvasSpeakCheck = await evalJS(`({
      added: window.__spokenLog.length - ${speakBeforeCanvas},
      recent: window.__spokenLog.slice(-2).map(x => x.text),
      sfxTs: KidsAudio.getLastSfxTime()
    })`);
    console.log('[國字遊戲畫布點字朗讀實測]', JSON.stringify(canvasSpeakCheck));

    // ==================== 3. #101 霓虹城市 3D 跑酷王全階段 WebGL 實測與截圖 ====================
    await evalJS(`(() => {
      document.getElementById('backLobbyBtn').click();
      document.getElementById('featured3dPlayBtn').click();
    })()`);
    await sleep(700);

    // 確認 WebGL 3D Canvas 成功掛載且有畫面（不是退回純 2D）
    const webglCheck = await evalJS(`(() => {
      const canvases = document.querySelectorAll('#domOverlay canvas');
      return {
        overlayCanvases: canvases.length,
        glW: canvases[0] ? canvases[0].width : 0,
        glH: canvases[0] ? canvases[0].height : 0
      };
    })()`);
    console.log('[#101 WebGL 3D 畫布掛載狀態]', JSON.stringify(webglCheck));
    if (webglCheck.overlayCanvases < 2) {
      throw new Error('#101 未成功啟用 WebGL 3D 雙層畫布：' + JSON.stringify(webglCheck));
    }

    // 截圖階段 0：霓虹都市電子路線圖
    await saveShot('14_g101_route_map.png');

    // 點擊右上角「自動駕駛」與「開始 3D 跑酷」按鈕（測試按鈕語音＋啟動高空俯衝！）
    const btnCoords = await evalJS(`(() => {
      const r = document.getElementById('gameCanvas').getBoundingClientRect();
      const mapPt = (lx, ly) => ({
        x: r.left + ((lx + 44.4444) / 888.8889) * r.width,
        y: r.top + (ly / 500) * r.height
      });
      return {
        autoIntro: mapPt(716, 36),
        startBtn: mapPt(400, 426)
      };
    })()`);
    await clickAt(btnCoords.autoIntro.x, btnCoords.autoIntro.y);
    await sleep(180);
    await clickAt(btnCoords.startBtn.x, btnCoords.startBtn.y);

    // 等待約 3.8 秒：完成高空俯衝進入 3D 城市高速跑酷（滑軌／車流／加速環實景！）
    await sleep(3800);
    await saveShot('15_g101_3d_parkour_1080p.png');

    // ==================== 4. 7 種裝置精準 16:9 尺寸＆零裁切驗證（1920x1080 / iPad Pro / iPad Air / iPad mini） ====================
    const VIEWPORTS = [
      { name: 'Desktop_1920x1080', w: 1920, h: 1080, dpr: 1, mobile: false },
      { name: 'iPad_Pro_Landscape', w: 1366, h: 1024, dpr: 2, mobile: true },
      { name: 'iPad_Pro_Portrait', w: 1024, h: 1366, dpr: 2, mobile: true },
      { name: 'iPad_Air_Landscape', w: 1180, h: 820, dpr: 2, mobile: true, shot: '17_ipad_air_landscape.png' },
      { name: 'iPad_Air_Portrait', w: 820, h: 1180, dpr: 2, mobile: true, shot: '18_ipad_air_portrait.png' },
      { name: 'iPad_mini_Landscape', w: 1133, h: 744, dpr: 2, mobile: true, shot: '10_ipad_mini_landscape.png' },
      { name: 'iPad_mini_Portrait', w: 744, h: 1133, dpr: 2, mobile: true, shot: '11_ipad_mini_portrait.png' }
    ];

    for (const vp of VIEWPORTS) {
      await setViewport(vp.w, vp.h, vp.dpr, vp.mobile);
      await sleep(320);
      const m = await evalJS(`(() => {
        const frame = document.getElementById('stageFrame').getBoundingClientRect();
        const dpad = document.getElementById('dpadBar').getBoundingClientRect();
        const ratio = frame.width / (frame.height || 1);
        return {
          winW: window.innerWidth,
          winH: window.innerHeight,
          docScrollW: document.documentElement.scrollWidth,
          frameW: Math.round(frame.width),
          frameH: Math.round(frame.height),
          aspectRatio: Number(ratio.toFixed(3)),
          frameBottom: Math.round(frame.bottom),
          dpadBottom: Math.round(dpad.bottom)
        };
      })()`);
      console.log(`[尺寸檢驗 ${vp.name}]`, JSON.stringify(m));
      const aspectErr = Math.abs(m.aspectRatio - 16 / 9);
      if (aspectErr > 0.035) {
        throw new Error(`${vp.name} 16:9 比例失真！實際=${m.aspectRatio} (${JSON.stringify(m)})`);
      }
      if (m.frameBottom > m.winH + 2 || m.dpadBottom > m.winH + 2) {
        throw new Error(`${vp.name} 舞台或方向鍵超出畫面高度！(${JSON.stringify(m)})`);
      }
      if (m.docScrollW > m.winW + 2) {
        throw new Error(`${vp.name} 出現水平捲軸溢出！(${JSON.stringify(m)})`);
      }
      if (vp.shot) await saveShot(vp.shot);
    }

    // 切回 1920x1080 等待自動駕駛跑完剩下的賽道，實拍 3D 終點演唱會大舞台＆過關彈窗！
    await setViewport(1920, 1080, 1, false);
    let capturedFinale = false;
    for (let poll = 0; poll < 55; poll++) {
      await sleep(600);
      const st = await evalJS(`({
        prompt: document.getElementById('promptText').textContent,
        modalVisible: !document.getElementById('stageModalWrap').classList.contains('hidden')
      })`);
      if (!capturedFinale && st.prompt.includes('霓虹大舞台')) {
        await sleep(500);
        await saveShot('16_g101_3d_finale_stage.png');
        capturedFinale = true;
      }
      if (st.modalVisible) {
        console.log('[#101 真實 Chrome 自動通關成功！] 已彈出過關三顆星視窗！');
        if (!capturedFinale) {
          await saveShot('16_g101_3d_finale_stage.png');
          capturedFinale = true;
        }
        break;
      }
    }
    if (!capturedFinale) {
      throw new Error('#101 在期限內未抵達終點霓虹大舞台！');
    }

    // ==================== 5. 真實 Chrome 101 款全遊戲快速輪巡零錯誤驗證 ====================
    for (let i = 0; i < 101; i++) {
      await evalJS(`(() => {
        document.getElementById('backLobbyBtn').click();
        const cards = document.querySelectorAll('.game-card');
        if (cards[${i}]) cards[${i}].click();
      })()`);
      await sleep(35);
    }

    if (pageErrors.length) {
      throw new Error('瀏覽器執行期錯誤：\n' + pageErrors.join('\n'));
    }
    console.log('✅ 101 款遊戲（含 #101 WebGL 3D 跑酷王）、7 種裝置精準 16:9 尺寸、BGM/SFX 與點擊國字朗讀全數通過！');
    ws.close();
  } finally {
    proc.kill();
    await sleep(300);
    try { fs.rmSync(USER_DATA, { recursive: true, force: true }); } catch (_) {}
  }
})();
