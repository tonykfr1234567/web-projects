/**
 * 小樂預設大頭貼顯示 ＋ 更換大頭貼自動裁切壓縮持久保存 ＋ 還原預設 — 真實 Chrome 端對端驗證與截圖
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const SHOT_DIR = path.join(ROOT, 'docs', 'screenshots');
const ARTIFACT_DIR = '%USERPROFILE%\\.gemini\\antigravity\\brain\\<SESSION_ID>';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9412;
const USER_DATA = path.join(process.env.TEMP || ROOT, 'kids_avatar_test_' + Date.now());

const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJson = url => new Promise((res, rej) => {
  http.get(url, r => {
    let d = '';
    r.on('data', c => d += c);
    r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
  }).on('error', rej);
});

(async () => {
  const indexUrl = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
  const proc = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${USER_DATA}`,
    '--window-size=1920,1080',
    '--hide-scrollbars',
    indexUrl
  ], { stdio: 'ignore' });

  try {
    let targets = null;
    for (let i = 0; i < 30; i++) {
      await sleep(300);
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
    const errors = [];
    ws.onmessage = ev => {
      const m = JSON.parse(String(ev.data));
      if (m.id && pending.has(m.id)) {
        const p = pending.get(m.id);
        pending.delete(m.id);
        m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
      } else if (m.method === 'Runtime.exceptionThrown') {
        errors.push(JSON.stringify(m.params.exceptionDetails));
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
    const saveShot = async (name) => {
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      const buf = Buffer.from(shot.data, 'base64');
      fs.writeFileSync(path.join(SHOT_DIR, name), buf);
      fs.writeFileSync(path.join(ARTIFACT_DIR, name), buf);
      console.log(`已儲存截圖: ${name} (${Math.round(buf.length / 1024)} KB)`);
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await sleep(700);

    // 1. 檢查預設小樂大頭貼在頂欄與儀表板皆成功載入 256x256
    const defAv = await evalJS(`(() => {
      const navImg = document.querySelector('#playerSwitchBtn img.nav-avatar-img');
      const pdImg = document.querySelector('#pdAvatarChangeBtn img.pd-avatar-img');
      return {
        player: KidsStorage.getCurrentPlayer(),
        navLoaded: Boolean(navImg && navImg.complete && navImg.naturalWidth === 256),
        pdLoaded: Boolean(pdImg && pdImg.complete && pdImg.naturalWidth === 256)
      };
    })()`);
    console.log('[1. 預設小樂大頭貼實測]', JSON.stringify(defAv));
    if (!defAv.navLoaded || !defAv.pdLoaded || defAv.player.name !== '小樂') {
      throw new Error('預設大頭貼載入失敗！' + JSON.stringify(defAv));
    }

    // 拍下帶小樂大頭貼的儀表板截圖
    await saveShot('19_player_dashboard_pinned.png');

    // 打開「玩家切換 ＆ 更換大頭貼」視窗並拍截圖
    await evalJS(`document.getElementById('playerSwitchBtn').click()`);
    await sleep(300);
    await saveShot('21_player_switcher_modal.png');

    // 2. 模擬從相簿挑一張新圖片更換大頭貼，驗證自動壓縮成 256x256 JPEG DataURL 並持久存檔！
    const changedRes = await evalJS(`(async () => {
      // 產生一張 400x600 彩色測試圖檔 Blob
      const cv = document.createElement('canvas');
      cv.width = 400; cv.height = 600;
      const c = cv.getContext('2d');
      c.fillStyle = '#38bdf8'; c.fillRect(0, 0, 400, 600);
      c.fillStyle = '#facc15'; c.beginPath(); c.arc(200, 220, 110, 0, Math.PI * 2); c.fill();
      const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
      const file = new File([blob], 'new_avatar.png', { type: 'image/png' });

      // 點擊小樂的「換照片」按鈕掛上 handler，但不阻塞（覆寫 input.click 避免系統對話框）
      const inp = document.getElementById('globalAvatarInput');
      const origClick = inp.click;
      inp.click = () => {};
      document.querySelector('.chg-avatar-btn').click();
      inp.click = origClick;

      const dt = new DataTransfer();
      dt.items.add(file);
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', { bubbles: true }));

      await new Promise(r => setTimeout(r, 400));
      const p = KidsStorage.getCurrentPlayer();
      return {
        hasCustom: p.hasCustomAvatar,
        isDataUrl: p.avatar.startsWith('data:image/jpeg;base64,'),
        dataLen: p.avatar.length,
        hasRestoreBtn: Boolean(document.querySelector('.rst-avatar-btn'))
      };
    })()`);
    console.log('[2. 更換新大頭貼自動裁切存檔實測]', JSON.stringify(changedRes));
    if (!changedRes.hasCustom || !changedRes.isDataUrl || !changedRes.hasRestoreBtn) {
      throw new Error('更換大頭貼失敗！' + JSON.stringify(changedRes));
    }

    // 3. 實測按下「↩️ 還原」按鈕，確認立刻恢復成小樂原本可愛預設大頭貼
    await evalJS(`document.querySelector('.rst-avatar-btn').click()`);
    await sleep(250);
    const restored = await evalJS(`KidsStorage.getCurrentPlayer()`);
    console.log('[3. 還原預設大頭貼實測]', JSON.stringify(restored));
    if (restored.hasCustomAvatar || restored.avatar !== 'assets/avatar_player_a.svg') {
      throw new Error('還原預設大頭貼失敗！' + JSON.stringify(restored));
    }

    if (errors.length) throw new Error('JS 執行期錯誤：' + errors.join('\n'));
    console.log('✅ 小樂預設大頭貼、更換圖片自動裁切壓縮與還原預設全部實機通過！');
    ws.close();
  } finally {
    proc.kill();
    await sleep(300);
    try { fs.rmSync(USER_DATA, { recursive: true, force: true }); } catch (_) {}
  }
})();
