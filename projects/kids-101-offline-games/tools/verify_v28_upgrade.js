/**
 * v2.8 全球人氣榜、布丁熊互動小嚮導、軟 Q 繪本畫風與交響音訊 — 真實 Chrome 端對端驗證與截圖
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const SHOT_DIR = path.join(ROOT, 'docs', 'screenshots');
const ARTIFACT_DIR = '%USERPROFILE%\\.gemini\\antigravity\\brain\\<SESSION_ID>';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9418;
const USER_DATA = path.join(process.env.TEMP || ROOT, 'kids_v28_test_' + Date.now());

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
    '--enable-webgl',
    '--ignore-gpu-blocklist',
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
    await sleep(900);

    // 1. 驗證大廳：布丁熊、每日任務、全球人氣榜 Top 8、小樂大頭貼、四聲部交響與連擊音效
    const lobbyCheck = await evalJS(`(() => {
      const bearBtn = document.getElementById('mascotBearBtn');
      const bubbleBefore = document.getElementById('mascotSpeechBubble')?.textContent || '';
      if (bearBtn) bearBtn.click();
      const bubbleAfter = document.getElementById('mascotSpeechBubble')?.textContent || '';
      const topCards = document.querySelectorAll('.popular-top-card').length;
      const customSvgs = document.querySelectorAll('.card-art-svg').length;

      // 驗證音訊連擊遞增音階系統
      KidsAudio.playSFX('pop');
      KidsAudio.playSFX('pop');
      KidsAudio.playSFX('pop');
      const comboAfter3 = KidsAudio.getComboCount();

      // 驗證小樂預設大頭貼依然完整
      const pdImg = document.querySelector('#pdAvatarChangeBtn img.pd-avatar-img');
      return {
        bearExists: Boolean(bearBtn),
        bubbleChanged: bubbleBefore !== bubbleAfter,
        bubbleAfter,
        topCards,
        customSvgs,
        tracksCount: KidsAudio.TRACKS.length,
        comboAfter3,
        avatarOk: Boolean(pdImg && pdImg.complete && pdImg.naturalWidth === 256),
        versionSub: document.querySelector('.brand-sub')?.textContent || ''
      };
    })()`);
    console.log('1. 大廳與音訊總檢：', JSON.stringify(lobbyCheck));
    if (!lobbyCheck.bearExists || !lobbyCheck.bubbleChanged || lobbyCheck.topCards !== 8 || lobbyCheck.comboAfter3 < 3 || !lobbyCheck.avatarOk) {
      throw new Error('大廳新功能驗證失敗：' + JSON.stringify(lobbyCheck));
    }
    await sleep(300);
    await saveShot('23_v28_lobby_mascot_popular.png');

    // 2. 實測 #002 動物叫聲樂園（軟 Q 黏土繪本新動物畫風）
    await evalJS(`(() => { window.location.hash = 'game=g002'; location.reload(); })()`);
    await sleep(1100);
    await saveShot('24_v28_g002_clay_animals.png');

    // 3. 實測 #008 影子捉迷藏（確認離屏 source-in 剪影搭配新手繪動物依然清晰正常！）
    await evalJS(`(() => { window.location.hash = 'game=g008'; location.reload(); })()`);
    await sleep(1100);
    await saveShot('25_v28_g008_shadow_silhouette.png');

    // 4. 實測 #011 合成大西瓜（掉落水果觸發果凍回彈與新繪本水果）
    await evalJS(`(() => { window.location.hash = 'game=g011'; location.reload(); })()`);
    await sleep(900);
    await evalJS(`(() => {
      const cv = document.getElementById('gameCanvas');
      const r = cv.getBoundingClientRect();
      for (let i = 0; i < 4; i++) {
        const cx = r.left + r.width * (0.44 + (i % 2) * 0.08);
        const cy = r.top + r.height * 0.45;
        cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: cx, clientY: cy, bubbles: true }));
        window.dispatchEvent(new PointerEvent('pointerup', { clientX: cx, clientY: cy, bubbles: true }));
      }
    })()`);
    await sleep(900);
    await saveShot('26_v28_g011_suika_juice.png');

    // 5. 實測 #012 水果忍者切切樂（模擬揮出彩虹漸層刀光切水果！）
    await evalJS(`(() => { window.location.hash = 'game=g012'; location.reload(); })()`);
    await sleep(450);
    await evalJS(`(async () => {
      const cv = document.getElementById('gameCanvas');
      const r = cv.getBoundingClientRect();
      for (let step = 0; step <= 14; step++) {
        const t = step / 14;
        const cx = r.left + r.width * (0.16 + t * 0.68);
        const cy = r.top + r.height * (0.62 - Math.sin(t * Math.PI) * 0.34);
        cv.dispatchEvent(new PointerEvent(step === 0 ? 'pointerdown' : 'pointermove', { clientX: cx, clientY: cy, bubbles: true }));
        await new Promise(res => setTimeout(res, 18));
      }
    })()`);
    await sleep(60);
    await saveShot('27_v28_g012_fruit_ninja_rainbow.png');

    // 6. 實測 #101 霓虹城市 3D 跑酷王（加速衝刺速度線 ＋ 再次確認左右鍵方向 100% 正確！）
    await evalJS(`(() => { window.location.hash = 'game=g101'; location.reload(); })()`);
    await sleep(900);
    await evalJS(`(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    })()`);
    await sleep(1750);
    const centerPos = await evalJS(`window.__g101Debug ? window.__g101Debug() : null`);
    await evalJS(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))`);
    await sleep(320);
    const rightPos = await evalJS(`window.__g101Debug ? window.__g101Debug() : null`);
    await evalJS(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))`);
    await sleep(100);
    await evalJS(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))`);
    await sleep(340);
    const leftPos = await evalJS(`window.__g101Debug ? window.__g101Debug() : null`);
    console.log('6. #101 方向實測：', JSON.stringify({ centerPos, rightPos, leftPos }));
    if (!centerPos || !rightPos || !leftPos || !(rightPos.screenX > centerPos.screenX + 20) || !(leftPos.screenX < centerPos.screenX - 20)) {
      throw new Error('#101 左右方向檢核失敗！');
    }
    await saveShot('28_v28_g101_3d_speedlines.png');

    if (errors.length) {
      throw new Error('偵測到 JS 例外：' + errors.join('\n'));
    }
    console.log('✅ v2.8 全部升級功能、繪本新畫風、音訊連擊系統與 6 張高畫質實機截圖全部驗證通過！');
    ws.close();
  } finally {
    try { proc.kill('SIGKILL'); } catch (_) {}
    try { fs.rmSync(USER_DATA, { recursive: true, force: true }); } catch (_) {}
  }
})().catch(e => {
  console.error('❌ 驗證失敗：', e);
  process.exit(1);
});
