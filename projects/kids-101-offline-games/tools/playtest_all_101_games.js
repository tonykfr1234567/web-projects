/**
 * #101 電影級重製實機試玩（含左右鍵／跳躍真實螢幕座標方向斷言）
 * ＋ 8 種解析度每一顆按鈕零裁切驗證（含 1280x720 筆記型電腦、1920x1080、iPad Pro / Air / mini）
 * ＋ 全部 101 款遊戲真實 Chrome 逐款試玩與高解析視覺總覽拼圖 (Contact Sheets) 產生器
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const SHOT_DIR = path.join(ROOT, 'docs', 'screenshots');
const ARTIFACT_DIR = '%USERPROFILE%\\.gemini\\antigravity\\brain\\<SESSION_ID>';
const AUDIT_DIR = path.join(ARTIFACT_DIR, 'scratch', 'audit_101');
fs.mkdirSync(SHOT_DIR, { recursive: true });
fs.mkdirSync(AUDIT_DIR, { recursive: true });

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9395;
const USER_DATA = path.join(process.env.TEMP || ROOT, 'kids101_playtest_' + Date.now());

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
      await sleep(220);
    }

    async function pressKey(key, code) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: code || key });
      await sleep(60);
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: code || key });
    }

    async function saveShot(filename, alsoDocs) {
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      const buf = Buffer.from(shot.data, 'base64');
      fs.writeFileSync(path.join(ARTIFACT_DIR, filename), buf);
      if (alsoDocs) fs.writeFileSync(path.join(SHOT_DIR, filename), buf);
      console.log(`已儲存截圖: ${filename} (${Math.round(buf.length / 1024)} KB)`);
    }

    await send('Page.enable');
    await send('Runtime.enable');
    await setViewport(1920, 1080, 1, false);
    await sleep(450);

    // =========================================================================
    // 1. 實機試玩 #101：真實按鍵驗證「按右往右、按左往左、按上跳躍」
    // =========================================================================
    await evalJS(`document.getElementById('featured3dPlayBtn').click()`);
    await sleep(600);
    await saveShot('14_g101_route_map.png', true);

    // 按 Enter 開始高空俯衝，等 1.75 秒進入 RACING
    await pressKey('Enter', 'Enter');
    await sleep(1750);

    const dbgCenter = await evalJS(`window.__g101Debug()`);
    // 按右鍵 ArrowRight -> 應該往螢幕右邊 (screenX 變大！)
    await pressKey('ArrowRight', 'ArrowRight');
    await sleep(360);
    const dbgRight = await evalJS(`window.__g101Debug()`);

    // 連按兩次左鍵 ArrowLeft -> 應該移到最左車道 (screenX 明顯小於中心！)
    await pressKey('ArrowLeft', 'ArrowLeft');
    await sleep(120);
    await pressKey('ArrowLeft', 'ArrowLeft');
    await sleep(380);
    const dbgLeft = await evalJS(`window.__g101Debug()`);

    // 按上鍵 ArrowUp -> 驗證跳躍 y > 0.4
    await pressKey('ArrowUp', 'ArrowUp');
    await sleep(160);
    const dbgJump = await evalJS(`window.__g101Debug()`);

    console.log('[#101 真實鍵盤方向實測]', JSON.stringify({ dbgCenter, dbgRight, dbgLeft, dbgJump }));
    if (!(dbgRight.lane === 2 && dbgRight.screenX > dbgCenter.screenX + 25)) {
      throw new Error('#101 按右鍵沒有往螢幕右邊移動！' + JSON.stringify({ dbgCenter, dbgRight }));
    }
    if (!(dbgLeft.lane === 0 && dbgLeft.screenX < dbgCenter.screenX - 25)) {
      throw new Error('#101 按左鍵沒有往螢幕左邊移動！' + JSON.stringify({ dbgCenter, dbgLeft }));
    }
    if (!(dbgJump.y > 0.4)) {
      throw new Error('#101 按上鍵沒有跳起！' + JSON.stringify(dbgJump));
    }
    console.log('✅ [#101 左右鍵＆跳躍實測通過] 中心X=' + dbgCenter.screenX + ' → 按右X=' + dbgRight.screenX + ' → 按左X=' + dbgLeft.screenX + '，跳躍Y=' + dbgJump.y);

    // 開啟自動駕駛拍攝電影級 3D 跑酷實景與終點 3D NEON 大舞台！
    await evalJS(`(() => {
      const r = document.getElementById('gameCanvas').getBoundingClientRect();
      const x = r.left + ((619 + 44.4444) / 888.8889) * r.width;
      const y = r.top + (27 / 500) * r.height;
      document.getElementById('gameCanvas').dispatchEvent(new PointerEvent('pointerdown', { clientX: x, clientY: y, bubbles: true }));
    })()`);
    await sleep(1200);
    await saveShot('15_g101_3d_parkour_1080p.png', true);

    // =========================================================================
    // 2. 8 種裝置尺寸每一顆按鈕零裁切嚴格檢查（包含實測 1280x720 寬度！）
    // =========================================================================
    const VIEWPORTS = [
      { name: 'Desktop_1920x1080', w: 1920, h: 1080, dpr: 1, mobile: false },
      { name: 'Laptop_1280x720', w: 1280, h: 720, dpr: 1, mobile: false, shot: '22_g101_laptop_1280x720.png' },
      { name: 'iPad_Pro_Landscape', w: 1366, h: 1024, dpr: 2, mobile: true },
      { name: 'iPad_Pro_Portrait', w: 1024, h: 1366, dpr: 2, mobile: true },
      { name: 'iPad_Air_Landscape', w: 1180, h: 820, dpr: 2, mobile: true, shot: '17_ipad_air_landscape.png' },
      { name: 'iPad_Air_Portrait', w: 820, h: 1180, dpr: 2, mobile: true, shot: '18_ipad_air_portrait.png' },
      { name: 'iPad_mini_Landscape', w: 1133, h: 744, dpr: 2, mobile: true, shot: '10_ipad_mini_landscape.png' },
      { name: 'iPad_mini_Portrait', w: 744, h: 1133, dpr: 2, mobile: true, shot: '11_ipad_mini_portrait.png' }
    ];

    for (const vp of VIEWPORTS) {
      await setViewport(vp.w, vp.h, vp.dpr, vp.mobile);
      await sleep(260);
      const m = await evalJS(`(() => {
        const winW = window.innerWidth, winH = window.innerHeight;
        const frame = document.getElementById('stageFrame').getBoundingClientRect();
        const dpad = document.getElementById('dpadBar').getBoundingClientRect();
        const clippedBtns = [];
        document.querySelectorAll('#gameView button, #gameView .stat-pill').forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) return;
          if (r.right > winW - 1 || r.left < 0 || r.bottom > winH + 1) {
            clippedBtns.push({ text: el.textContent.trim(), right: Math.round(r.right), bottom: Math.round(r.bottom), winW, winH });
          }
        });
        return {
          winW, winH,
          frameW: Math.round(frame.width), frameH: Math.round(frame.height),
          ratio: Number((frame.width / (frame.height || 1)).toFixed(3)),
          frameBottom: Math.round(frame.bottom),
          dpadBottom: Math.round(dpad.bottom),
          clippedBtns
        };
      })()`);
      console.log(`[按鈕與尺寸嚴格檢查 ${vp.name}]`, JSON.stringify(m));
      if (m.clippedBtns.length > 0) {
        throw new Error(`${vp.name} 有按鈕被切到畫面外！` + JSON.stringify(m.clippedBtns));
      }
      if (m.frameBottom > m.winH + 2 || m.dpadBottom > m.winH + 2 || Math.abs(m.ratio - 16 / 9) > 0.03) {
        throw new Error(`${vp.name} 舞台尺寸或比例異常！` + JSON.stringify(m));
      }
      if (vp.shot) await saveShot(vp.shot, true);
    }

    // 切回 1920x1080 等待自動駕駛衝到終點 3D NEON! 大舞台拍截圖！
    await setViewport(1920, 1080, 1, false);
    let capturedFinale = false;
    for (let poll = 0; poll < 55; poll++) {
      await sleep(550);
      const st = await evalJS(`({
        prompt: document.getElementById('promptText').textContent,
        modal: !document.getElementById('stageModalWrap').classList.contains('hidden')
      })`);
      if (!capturedFinale && st.prompt.includes('霓虹大舞台')) {
        await sleep(500);
        await saveShot('16_g101_3d_finale_stage.png', true);
        capturedFinale = true;
      }
      if (st.modal) {
        if (!capturedFinale) {
          await saveShot('16_g101_3d_finale_stage.png', true);
          capturedFinale = true;
        }
        break;
      }
    }

    // =========================================================================
    // 3. 全部 101 款真實 Chrome 逐款互動試玩＋拼出 6 張高解析視覺體檢總覽圖
    // =========================================================================
    await setViewport(1280, 720, 1, false);
    const totalGames = await evalJS(`KidsGamesRegistry.count()`);
    const playReport = [];
    const thumbs = []; // { num, id, title, dataUrl }

    for (let idx = 0; idx < totalGames; idx++) {
      const gMeta = await evalJS(`(() => {
        document.getElementById('backLobbyBtn').click();
        const all = KidsGamesRegistry.getAll();
        const g = all[${idx}];
        return { id: g.id, num: g.num, title: g.title };
      })()`);
      await sleep(40);
      await evalJS(`(() => {
        const cards = Array.from(document.querySelectorAll('.game-card'));
        const target = cards.find(c => c.querySelector('.card-num-badge').textContent.trim() === '#' + String(${gMeta.num}).padStart(3, '0'));
        if (target) target.click();
      })()`);
      await sleep(220);

      // 真實互動試玩：點畫布中心＋按左右上鍵，並檢查無任何按鈕超出 1280x720！
      const checkRes = await evalJS(`(() => {
        const c = document.getElementById('gameCanvas');
        const r = c.getBoundingClientRect();
        c.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + r.width * 0.5, clientY: r.top + r.height * 0.55, bubbles: true }));
        window.dispatchEvent(new PointerEvent('pointerup', { clientX: r.left + r.width * 0.5, clientY: r.top + r.height * 0.55, bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft', bubbles: true }));
        const winW = window.innerWidth, winH = window.innerHeight;
        let clipped = 0;
        document.querySelectorAll('#gameView button').forEach(el => {
          const br = el.getBoundingClientRect();
          if (br.width > 0 && (br.right > winW - 1 || br.bottom > winH + 1)) clipped++;
        });
        return { clipped, hasOverlay: document.querySelectorAll('#domOverlay canvas').length };
      })()`);
      await sleep(160);

      // 擷取舞台區域截圖（如果是 WebGL 遊戲直接抓整頁裁切，一般 Canvas 直接取縮圖快速又超清！）
      const frameRect = await evalJS(`(() => {
        const r = document.getElementById('stageFrame').getBoundingClientRect();
        return { x: Math.max(0, r.left), y: Math.max(0, r.top), width: r.width, height: r.height, scale: 0.45 };
      })()`);
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82, clip: frameRect });
      thumbs.push({ num: gMeta.num, id: gMeta.id, title: gMeta.title, b64: shot.data });
      playReport.push({ num: gMeta.num, id: gMeta.id, title: gMeta.title, clipped: checkRes.clipped });
    }

    // 用瀏覽器內建 Canvas 把 101 張實玩畫面拼成 6 張高解析 4x5 檢視表（每張 1920x1420）
    const perSheet = 20;
    const sheetCount = Math.ceil(thumbs.length / perSheet);
    for (let s = 0; s < sheetCount; s++) {
      const slice = thumbs.slice(s * perSheet, (s + 1) * perSheet);
      const sheetB64 = await evalJS(`(async () => {
        const items = ${JSON.stringify(slice)};
        const cols = 4, rows = Math.ceil(items.length / cols);
        const tw = 460, th = 260, pad = 16, lblH = 26;
        const cw = cols * (tw + pad) + pad;
        const ch = rows * (th + lblH + pad) + pad;
        const cv = document.createElement('canvas');
        cv.width = cw; cv.height = ch;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, cw, ch);
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          const c = i % cols, r = Math.floor(i / cols);
          const x = pad + c * (tw + pad);
          const y = pad + r * (th + lblH + pad);
          const img = new Image();
          img.src = 'data:image/jpeg;base64,' + it.b64;
          await new Promise(res => { img.onload = res; img.onerror = res; });
          ctx.drawImage(img, x, y, tw, th);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(x, y + th, tw, lblH);
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 16px "Microsoft JhengHei", sans-serif';
          ctx.fillText('#' + String(it.num).padStart(3, '0') + ' ' + it.title, x + 8, y + th + 19);
        }
        return cv.toDataURL('image/png').split(',')[1];
      })()`);
      const outFile = path.join(AUDIT_DIR, `audit_sheet_0${s + 1}.png`);
      fs.writeFileSync(outFile, Buffer.from(sheetB64, 'base64'));
      console.log(`已產生視覺品質檢查總表: audit_sheet_0${s + 1}.png (${slice.length} 款)`);
    }

    const clippedGames = playReport.filter(x => x.clipped > 0);
    if (clippedGames.length) {
      throw new Error('發現按鈕裁切遊戲: ' + JSON.stringify(clippedGames));
    }
    if (pageErrors.length) {
      throw new Error('101 款實玩期間發生 JS 錯誤:\n' + pageErrors.join('\n'));
    }
    console.log('✅ 全部 101 款實機試玩零錯誤、所有裝置按鈕零裁切、6 張全站視覺體檢總表產生完成！');
    ws.close();
  } finally {
    proc.kill();
    await sleep(300);
    try { fs.rmSync(USER_DATA, { recursive: true, force: true }); } catch (_) {}
  }
})();
