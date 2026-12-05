/**
 * v3.1 手機直立全螢幕沉浸版面 ＋ 遊玩中不定時獎勵讚美 — 真實 Chrome 驗證與截圖
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const SHOT_DIR = path.join(ROOT, 'docs', 'screenshots');
const ARTIFACT_DIR = '%USERPROFILE%\\.gemini\\antigravity\\brain\\<SESSION_ID>';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9481;
const USER_DATA = path.join(process.env.TEMP || ROOT, 'kids_v31_' + Date.now());
const sleep = ms => new Promise(r => setTimeout(r, ms));
const getJson = url => new Promise((res, rej) => {
  http.get(url, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } }); }).on('error', rej);
});

(async () => {
  const indexUrl = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${USER_DATA}`,
    '--hide-scrollbars', '--enable-webgl', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' });
  try {
    let targets = null;
    for (let i = 0; i < 30; i++) {
      await sleep(300);
      try { targets = await getJson(`http://127.0.0.1:${PORT}/json`); if (targets.find(t => t.type === 'page')) break; } catch (_) {}
    }
    const page = targets.find(t => t.type === 'page');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 1; const pending = new Map(); const errors = [];
    ws.onmessage = ev => {
      const m = JSON.parse(String(ev.data));
      if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); }
      else if (m.method === 'Runtime.exceptionThrown') errors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 600));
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
      console.log(`已儲存截圖: ${name}`);
    };
    const layoutCheck = () => evalJS(`(() => {
      const r = el => el ? el.getBoundingClientRect() : null;
      const W = innerWidth, H = innerHeight;
      const frame = r(document.getElementById('stageFrame'));
      const panel = r(document.getElementById('cheerPanel'));
      const tray = r(document.getElementById('cheerTray'));
      const dpad = document.getElementById('dpadBar');
      const dr = dpad && !dpad.classList.contains('hidden') ? r(dpad) : null;
      const clipped = [...document.querySelectorAll('#gameView button')].filter(b => {
        const q = b.getBoundingClientRect(); if (!q.width) return false;
        return q.left < -1 || q.right > W + 1 || q.top < -1 || q.bottom > H + 1;
      }).map(b => b.textContent.trim());
      return {
        W, H,
        frameW: Math.round(frame.width), frameH: Math.round(frame.height), ratio: +(frame.width / frame.height).toFixed(3),
        frameTop: Math.round(frame.top), frameBottom: Math.round(frame.bottom),
        panelH: panel ? Math.round(panel.height) : 0, trayH: tray ? Math.round(tray.height) : 0,
        dpadTop: dr ? Math.round(dr.top) : null, dpadBottom: dr ? Math.round(dr.bottom) : null,
        docScrollH: document.documentElement.scrollHeight,
        clipped
      };
    })()`);

    await send('Page.enable');
    await send('Runtime.enable');

    // ===== A. iPhone 14 直立（390x844, DPR 3） =====
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true, screenOrientation: { type: 'portraitPrimary', angle: 0 } });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await send('Page.navigate', { url: indexUrl + '#game=g011' });
    await sleep(1600);
    const a1 = await layoutCheck();
    console.log('[iPhone 直立 #011]', JSON.stringify(a1));
    if (a1.ratio < 1.7 || a1.ratio > 1.85 || a1.clipped.length || a1.panelH < 40 || a1.docScrollH > a1.H + 2) throw new Error('iPhone 直立版面異常');
    await evalJS(`KidsCheer._debugPraise()`);
    await sleep(700);
    await shot('29_v31_iphone_portrait_g011_praise.png');

    // 驚喜貼紙
    await evalJS(`KidsCheer._debugSurprise()`);
    await sleep(900);
    const stats1 = await evalJS(`KidsCheer.getStickerStats()`);
    console.log('[驚喜貼紙]', JSON.stringify(stats1));
    if (stats1.today < 1) throw new Error('貼紙未記錄');
    await shot('30_v31_iphone_portrait_surprise_sticker.png');

    // 四向方向鍵遊戲（#028 小精靈）十字大按鈕
    await send('Page.navigate', { url: indexUrl.replace('#', '') + '#game=g028' });
    await sleep(300);
    await evalJS(`location.reload()`);
    await sleep(1600);
    const a2 = await layoutCheck();
    console.log('[iPhone 直立 #028 方向鍵]', JSON.stringify(a2));
    if (a2.clipped.length || a2.dpadBottom === null || a2.dpadBottom > a2.H + 1 || a2.docScrollH > a2.H + 2) throw new Error('方向鍵版面異常');
    await shot('31_v31_iphone_portrait_dpad_cross.png');

    // #101 3D 跑酷直立
    await evalJS(`location.hash = 'game=g101'; location.reload()`);
    await sleep(1500);
    await evalJS(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`);
    await sleep(1900);
    const a3 = await layoutCheck();
    console.log('[iPhone 直立 #101]', JSON.stringify(a3));
    if (a3.clipped.length || a3.docScrollH > a3.H + 2) throw new Error('#101 直立版面異常');
    const c0 = await evalJS(`window.__g101Debug ? window.__g101Debug().screenX : null`);
    await evalJS(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))`);
    await sleep(350);
    const cR = await evalJS(`window.__g101Debug ? window.__g101Debug().screenX : null`);
    console.log('[#101 左右方向]', c0, '→ 右', cR);
    if (!(cR > c0 + 20)) throw new Error('#101 右鍵方向異常');
    await shot('32_v31_iphone_portrait_g101.png');

    // 過關視窗（直立全螢幕置中＋貼紙獎勵）
    await evalJS(`location.hash = 'game=g001'; location.reload()`);
    await sleep(1500);
    await evalJS(`KidsCheer._debugApi().winLevel(3, 120)`);
    await sleep(1300);
    const win = await evalJS(`(() => {
      const m = document.querySelector('.stage-modal');
      const q = m.getBoundingClientRect();
      const st = document.querySelector('.modal-sticker-reward');
      const btns = [...m.querySelectorAll('button')].map(b => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), visible: r.bottom <= innerHeight && r.top >= 0 && r.left >= 0 && r.right <= innerWidth }; });
      return { modalTop: Math.round(q.top), modalBottom: Math.round(q.bottom), H: innerHeight, sticker: st ? st.textContent.trim() : null, btns };
    })()`);
    console.log('[直立過關視窗]', JSON.stringify(win));
    if (!win.sticker || win.btns.some(b => !b.visible)) throw new Error('過關視窗被裁切或缺少貼紙獎勵');
    await shot('33_v31_iphone_portrait_win_sticker.png');

    // ===== B. iPad mini 直立 =====
    await send('Emulation.setDeviceMetricsOverride', { width: 744, height: 1133, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: 'portraitPrimary', angle: 0 } });
    await evalJS(`location.hash = 'game=g028'; location.reload()`);
    await sleep(1600);
    const b1 = await layoutCheck();
    console.log('[iPad mini 直立 #028]', JSON.stringify(b1));
    if (b1.clipped.length || b1.ratio < 1.7 || b1.docScrollH > b1.H + 2) throw new Error('iPad mini 直立版面異常');
    await evalJS(`KidsCheer._debugEncourage()`);
    await sleep(700);
    await shot('34_v31_ipad_mini_portrait.png');

    // ===== C. 電腦橫向 1920x1080：浮動讚美提示、不影響 16:9 =====
    await send('Emulation.setTouchEmulationEnabled', { enabled: false });
    await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false, screenOrientation: { type: 'landscapePrimary', angle: 0 } });
    await evalJS(`location.hash = 'game=g012'; location.reload()`);
    await sleep(1600);
    const c1 = await layoutCheck();
    console.log('[電腦橫向 #012]', JSON.stringify(c1));
    if (c1.clipped.length || Math.abs(c1.ratio - 1.778) > 0.01 || c1.panelH !== 0 || c1.trayH !== 0) throw new Error('橫向版面被影響');
    await evalJS(`KidsCheer._debugSurprise()`);
    await sleep(800);
    await shot('35_v31_desktop_landscape_toast.png');

    // 大廳貼紙任務列
    await evalJS(`location.hash = ''; location.reload()`);
    await sleep(1400);
    const lobby = await evalJS(`(() => { const q = [...document.querySelectorAll('.quest-item')].map(x => x.textContent.replace(/\\s+/g, ' ').trim()); return q; })()`);
    console.log('[大廳任務列]', JSON.stringify(lobby));
    if (!lobby.some(t => t.includes('驚喜貼紙'))) throw new Error('大廳未顯示貼紙收藏');

    if (errors.length) throw new Error('JS 例外：\n' + errors.join('\n'));
    console.log('✅ v3.1 直立全螢幕沉浸版面、不定時讚美與驚喜貼紙、過關貼紙、橫向不受影響，全部實機通過！');
    ws.close();
  } finally {
    try { proc.kill('SIGKILL'); } catch (_) {}
    try { fs.rmSync(USER_DATA, { recursive: true, force: true }); } catch (_) {}
  }
})().catch(e => { console.error('❌ 驗證失敗：', e.message || e); process.exit(1); });
