/**
 * 真實 Chrome 離線 file:// 端對端測試與高畫質介面截圖腳本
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
const PORT = 9345;
const USER_DATA = path.join(process.env.TEMP || ROOT, 'kids100_chrome_profile_' + Date.now());

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

(async () => {
  const indexUrl = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
  const chromeProc = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${USER_DATA}`,
    '--window-size=1360,920',
    '--force-device-scale-factor=1.5',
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
    const pageTarget = targets.find(t => t.type === 'page');
    if (!pageTarget) throw new Error('無法連線至 Chrome 測試分頁');

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let msgId = 1;
    const pending = new Map();
    const pageErrors = [];

    ws.onmessage = (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        pageErrors.push(JSON.stringify(msg.params.exceptionDetails));
      }
    };

    function send(method, params = {}) {
      const id = msgId++;
      ws.send(JSON.stringify({ id, method, params }));
      return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
    }

    async function evalJS(expression) {
      const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (res.exceptionDetails) {
        throw new Error('JS Error: ' + JSON.stringify(res.exceptionDetails));
      }
      return res.result ? res.result.value : undefined;
    }

    async function saveShot(filename) {
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      const buf = Buffer.from(shot.data, 'base64');
      const p1 = path.join(SHOT_DIR, filename);
      const p2 = path.join(ARTIFACT_DIR, filename);
      fs.writeFileSync(p1, buf);
      fs.writeFileSync(p2, buf);
      console.log('已儲存截圖:', filename, `(${Math.round(buf.length / 1024)} KB)`);
    }

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      width: 1320,
      height: 900,
      deviceScaleFactor: 1.5,
      mobile: false
    });

    await sleep(1000);

    // 檢查大廳載入的遊戲卡數量
    const count = await evalJS('window.KidsGamesRegistry.count()');
    const domCards = await evalJS('document.querySelectorAll(".game-card").length');
    console.log(`真實 Chrome 離線載入驗證：註冊總數=${count}, 大廳卡片數=${domCards}`);
    if (count !== 100 || domCards !== 100) {
      throw new Error(`遊戲數量不符預期: count=${count}, domCards=${domCards}`);
    }

    // 截圖 1：乾淨首頁大廳全貌
    await saveShot('01_lobby_100_games.png');

    // 模擬小朋友玩過幾關自動存檔，並重新整理網頁驗證免登入自動記憶關卡！
    await evalJS(`
      KidsStorage.saveLevelWin('g011', 1, 3, 450, 10);
      KidsStorage.saveLevelWin('g011', 2, 3, 820, 10);
      KidsStorage.saveLevelWin('g041', 1, 3, 200, 10);
      KidsStorage.saveLevelWin('g041', 2, 3, 350, 10);
      KidsStorage.saveLevelWin('g041', 3, 3, 500, 10);
      KidsStorage.saveLevelWin('g072', 1, 3, 180, 10);
      KidsStorage.toggleFavorite('g011');
      KidsStorage.toggleFavorite('g041');
      location.reload();
    `);
    await sleep(900);

    const savedLv = await evalJS(`KidsStorage.getGame('g011').currentLevel`);
    const savedStars = await evalJS(`KidsStorage.getTotalStars()`);
    console.log(`重整網頁後自動記憶驗證：合成大西瓜自動停在第 ${savedLv} 關，總星星=${savedStars}`);
    if (savedLv !== 3 || savedStars !== 18) {
      throw new Error('重新整理後進度記憶異常！');
    }

    // 截圖 2：大廳上方顯示「接著玩上次的關卡（第 3 關、第 4 關）」記憶列
    await saveShot('02_auto_save_memory.png');

    // 截圖 3：進入 #011 合成大西瓜 實際遊玩畫面
    await evalJS(`(() => {
      const cards = Array.from(document.querySelectorAll('.game-card'));
      cards.find(c => c.textContent.includes('合成大西瓜')).click();
    })()`);
    await sleep(900);
    await saveShot('03_game_suika_merge.png');

    // 打開選關卡視窗截圖 4：展示關卡星星與解鎖記憶
    await evalJS(`document.getElementById('stageLevelBtn').click()`);
    await sleep(450);
    await saveShot('04_level_selector_modal.png');
    await evalJS(`document.getElementById('closeLvDialogBtn').click()`);
    await sleep(200);

    // 截圖 5：進入 #041 注音符號打地鼠（臺灣專屬語文啟蒙）
    await evalJS(`document.getElementById('backLobbyBtn').click()`);
    await sleep(250);
    await evalJS(`(() => {
      const cards = Array.from(document.querySelectorAll('.game-card'));
      cards.find(c => c.textContent.includes('注音符號打地鼠')).click();
    })()`);
    await sleep(1100);
    await saveShot('05_game_bopomofo_whack.png');

    // 截圖 6：進入 #072 彩虹魔法塗色本
    await evalJS(`document.getElementById('backLobbyBtn').click()`);
    await sleep(250);
    await evalJS(`(() => {
      const cards = Array.from(document.querySelectorAll('.game-card'));
      cards.find(c => c.textContent.includes('彩虹魔法塗色本')).click();
    })()`);
    await sleep(700);
    await saveShot('06_game_coloring_studio.png');

    // 截圖 7：進入 #100 恐龍化石挖掘大隊長
    await evalJS(`document.getElementById('backLobbyBtn').click()`);
    await sleep(250);
    await evalJS(`(() => {
      const cards = Array.from(document.querySelectorAll('.game-card'));
      cards.find(c => c.textContent.includes('恐龍化石挖掘大隊長')).click();
    })()`);
    await sleep(700);
    await saveShot('07_game_dino_fossil_dig.png');

    // 在真實 Chrome 瀏覽器中逐一啟動全部 100 款遊戲並執行動畫幀渲染，確保 100 款在真實瀏覽器 0 錯誤！
    console.log('開始在真實 Chrome 逐款實測全部 100 款遊戲...');
    for (let idx = 0; idx < 100; idx++) {
      await evalJS(`(() => {
        document.getElementById('backLobbyBtn').click();
        const cards = document.querySelectorAll('.game-card');
        if (cards[${idx}]) cards[${idx}].click();
      })()`);
      await sleep(55);
    }
    console.log('全部 100 款真實瀏覽器啟動與繪圖實測完畢！');

    if (pageErrors.length > 0) {
      throw new Error('瀏覽器發生執行期錯誤: ' + pageErrors.join('\n'));
    }
    console.log('✅ 真實 Chrome 端對端離線測試、自動記憶驗證與 6 張高畫質截圖全數通過！');
    ws.close();
  } finally {
    chromeProc.kill();
    await sleep(400);
    try { fs.rmSync(USER_DATA, { recursive: true, force: true }); } catch (_) {}
  }
})();
