/**
 * 1920x1080 網頁大螢幕 + iPad Pro + iPad mini 實機解析度與觸控版面零裁切驗證腳本
 * 同時擷取最新高畫質成品截圖至 docs/screenshots 與 Artifact 目錄！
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
const PORT = 9366;
const USER_DATA = path.join(process.env.TEMP || ROOT, 'kids100_vp_' + Date.now());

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
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${USER_DATA}`,
    '--window-size=1920,1080',
    '--hide-scrollbars',
    '--mute-audio',
    indexUrl
  ], { stdio: 'ignore' });

  try {
    let targets = null;
    for (let i = 0; i < 30; i++) {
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
      await sleep(250);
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

    // ==================== 1. 1920x1080 Full HD 網頁大廳與實機測試 ====================
    await setViewport(1920, 1080, 1, false);
    await sleep(600);
    await saveShot('01_lobby_100_games.png');

    await evalJS(`(() => {
      KidsStorage.saveLevelWin('g011', 1, 3, 450, 10);
      KidsStorage.saveLevelWin('g011', 2, 3, 820, 10);
      KidsStorage.saveLevelWin('g055', 1, 3, 300, 10);
      KidsStorage.saveLevelWin('g041', 1, 3, 200, 10);
      KidsStorage.saveLevelWin('g041', 2, 3, 350, 10);
      KidsStorage.saveLevelWin('g041', 3, 3, 500, 10);
      KidsStorage.saveLevelWin('g072', 1, 3, 180, 10);
      location.reload();
    })()`);
    await sleep(850);
    await saveShot('02_auto_save_memory.png');

    // 開啟 #011 合成大西瓜 (1920x1080 劇院滿版)
    await evalJS(`(() => {
      Array.from(document.querySelectorAll('.game-card')).find(c => c.textContent.includes('合成大西瓜')).click();
    })()`);
    await sleep(800);
    await saveShot('03_game_suika_merge.png');

    await evalJS(`document.getElementById('stageLevelBtn').click()`);
    await sleep(400);
    await saveShot('04_level_selector_modal.png');
    await evalJS(`document.getElementById('closeLvDialogBtn').click()`);
    await sleep(200);

    // 開啟 #041 注音符號打地鼠
    await evalJS(`(() => {
      document.getElementById('backLobbyBtn').click();
      Array.from(document.querySelectorAll('.game-card')).find(c => c.textContent.includes('注音符號打地鼠')).click();
    })()`);
    await sleep(950);
    await saveShot('05_game_bopomofo_whack.png');

    // 開啟 #072 彩虹魔法塗色本
    await evalJS(`(() => {
      document.getElementById('backLobbyBtn').click();
      Array.from(document.querySelectorAll('.game-card')).find(c => c.textContent.includes('彩虹魔法塗色本')).click();
    })()`);
    await sleep(700);
    await saveShot('06_game_coloring_studio.png');

    // 開啟 #100 恐龍化石挖掘大隊長
    await evalJS(`(() => {
      document.getElementById('backLobbyBtn').click();
      Array.from(document.querySelectorAll('.game-card')).find(c => c.textContent.includes('恐龍化石挖掘大隊長')).click();
    })()`);
    await sleep(700);
    await saveShot('07_game_dino_fossil_dig.png');

    // ==================== 2. 多裝置解析度不爆框驗證 (1920x1080 / iPad Pro / iPad mini) ====================
    // 挑選有開啟 D-Pad 的代表遊戲 (#021 數字合體 2048 萌寵版) 測試最嚴苛高度情境！
    await evalJS(`(() => {
      document.getElementById('backLobbyBtn').click();
      Array.from(document.querySelectorAll('.game-card')).find(c => c.textContent.includes('2048')).click();
    })()`);
    await sleep(500);

    const VIEWPORTS = [
      { name: 'Desktop_1920x1080', w: 1920, h: 1080, dpr: 1, mobile: false, shot: '08_viewport_1920x1080.png' },
      { name: 'iPad_Pro_12_9_Landscape', w: 1366, h: 1024, dpr: 2, mobile: true, shot: '09_ipad_pro_landscape.png' },
      { name: 'iPad_mini_Landscape', w: 1133, h: 744, dpr: 2, mobile: true, shot: '10_ipad_mini_landscape.png' },
      { name: 'iPad_mini_Portrait', w: 744, h: 1133, dpr: 2, mobile: true, shot: '11_ipad_mini_portrait.png' }
    ];

    for (const vp of VIEWPORTS) {
      await setViewport(vp.w, vp.h, vp.dpr, vp.mobile);
      await sleep(350);
      const metrics = await evalJS(`(() => {
        const frame = document.getElementById('stageFrame').getBoundingClientRect();
        const dpad = document.getElementById('dpadBar').getBoundingClientRect();
        return {
          winW: window.innerWidth,
          winH: window.innerHeight,
          frameW: Math.round(frame.width),
          frameH: Math.round(frame.height),
          frameBottom: Math.round(frame.bottom),
          dpadBottom: Math.round(dpad.bottom),
          canvasPhysW: document.getElementById('gameCanvas').width,
          canvasPhysH: document.getElementById('gameCanvas').height
        };
      })()`);
      console.log(`[版面檢驗 ${vp.name}]`, JSON.stringify(metrics));
      if (metrics.frameBottom > metrics.winH + 2 || metrics.dpadBottom > metrics.winH + 2) {
        throw new Error(`${vp.name} 舞台或虛擬按鍵超出可視畫面高度！(${JSON.stringify(metrics)})`);
      }
      await saveShot(vp.shot);
    }

    // 3. 在 1920x1080 下真實快速輪巡全部 100 款確認零例外
    await setViewport(1920, 1080, 1, false);
    for (let i = 0; i < 100; i++) {
      await evalJS(`(() => {
        document.getElementById('backLobbyBtn').click();
        const cards = document.querySelectorAll('.game-card');
        if (cards[${i}]) cards[${i}].click();
      })()`);
      await sleep(45);
    }

    if (pageErrors.length) {
      throw new Error('瀏覽器執行期錯誤:\n' + pageErrors.join('\n'));
    }
    console.log('✅ 1920x1080 + iPad Pro + iPad mini 全裝置版面與 100 款輪巡零錯誤通過！');
    ws.close();
  } finally {
    proc.kill();
    await sleep(300);
    try { fs.rmSync(USER_DATA, { recursive: true, force: true }); } catch (_) {}
  }
})();
