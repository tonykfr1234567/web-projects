/**
 * v3.5 冷光譜密碼強度檢測條 × 深空玻璃保險箱密碼特效 — 真實 Chrome 實機驗證
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const SHOT_DIR = path.join(ROOT, 'docs', 'screenshots');
const ARTIFACT_DIR = '%USERPROFILE%\\.gemini\\antigravity\\brain\\<SESSION_ID>';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP_PORT = 9495;
const USER_DATA = path.join(process.env.TEMP || ROOT, 'kids_v35_' + Date.now());

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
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
        if (cleanPath === '/api/monitor') {
          const pin = req.headers['x-monitor-pin'] || '';
          if (pin !== '3122') {
            res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: '家長密碼不正確', remaining: 7 }));
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, stats: { totalVisits: 19, todayVisits: 1, devices: 1, onlineNow: 1, players: 2, rosterPlayers: 2 }, devices: [], sharedPlayers: [] }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, stats: { totalVisits: 19, todayVisits: 1, devices: 1, onlineNow: 1 }, sharedPlayers: [] }));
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
    if (!page) throw new Error('無法連線 Chrome CDP');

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
        errors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 500));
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

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `try { sessionStorage.setItem('kids_sw_reloaded_v15', '1'); } catch (_) {}`
    });
    await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: baseUrl });
    await sleep(1300);

    // 1. 點開數據觀測，輸入 4 碼（觸發冷光譜點亮 4 段）＋ 量測全部可見字體 >= 14px
    await evalJS(`document.getElementById('monitorBtn').click()`);
    await sleep(300);
    for (const k of ['3', '1', '2', '2']) {
      await evalJS(`document.querySelector('.tm-pin-key[data-k="${k}"]').click()`);
      await sleep(80);
    }
    await sleep(320);

    const checkVault = await evalJS(`(() => {
      const card = document.getElementById('tmVaultCard');
      const dots = document.querySelectorAll('.tm-vault-dot').length;
      const litSegs = document.querySelectorAll('.tm-spec-fill.is-lit').length;
      const counter = document.getElementById('tmPinCounter')?.textContent?.trim();
      const pill = document.getElementById('tmPinStatusPill')?.textContent?.trim();
      // 檢查彈窗內所有文字節點 fontSize >= 14px
      const small = [];
      const w = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) {
        const t = w.currentNode;
        if (!t.nodeValue || !t.nodeValue.trim()) continue;
        const fs = parseFloat(getComputedStyle(t.parentElement).fontSize);
        if (fs < 14) small.push({ text: t.nodeValue.trim(), fs });
      }
      return { dots, litSegs, counter, pill, small, hasEye: Boolean(document.getElementById('tmPinEyeBtn')) };
    })()`);
    console.log('[1. 冷光譜密碼特效檢查]', JSON.stringify(checkVault));
    if (checkVault.dots !== 4 || checkVault.litSegs !== 4 || checkVault.pill !== '就緒') {
      throw new Error('冷光譜圓點或 4 段進度條未點亮');
    }
    if (checkVault.small.length > 0) {
      throw new Error('發現低於 14px 文字：' + JSON.stringify(checkVault.small));
    }
    await shot('49_v35_vault_pin_desktop.png');

    // 2. 切換顯示明碼與 iPhone 390×844 直立無溢出檢查
    await evalJS(`document.getElementById('tmPinEyeBtn').click()`);
    await sleep(200);
    const plainCheck = await evalJS(`document.querySelectorAll('.tm-vault-char').length`);
    if (plainCheck !== 4) throw new Error('切換顯示明碼失敗');
    await evalJS(`document.getElementById('tmPinEyeBtn').click()`);
    await sleep(150);

    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await sleep(350);
    const mobileOv = await evalJS(`document.documentElement.scrollWidth - window.innerWidth`);
    console.log('[2. iPhone 直立冷光譜密碼視窗橫向溢出]', mobileOv);
    if (mobileOv > 2) throw new Error(`iPhone 密碼視窗溢出 ${mobileOv}px`);
    await shot('50_v35_vault_pin_iphone.png');

    // 3. 驗證輸錯紅光與正確密碼 3122 成功解鎖
    await evalJS(`document.querySelector('.tm-pin-key[data-k="C"]').click(); document.querySelector('.tm-pin-key[data-k="9"]').click(); document.querySelector('.tm-pin-key[data-k="OK"]').click()`);
    let errCheck = { hasErr: false, msg: '' };
    for (let i = 0; i < 20; i++) {
      await sleep(100);
      errCheck = await evalJS(`({ hasErr: document.getElementById('tmVaultCard')?.classList.contains('is-error'), msg: document.getElementById('tmPinMsg')?.textContent?.trim() || '' })`);
      if (errCheck.hasErr && errCheck.msg) break;
    }
    console.log('[3. 錯誤密碼紅光提示]', JSON.stringify(errCheck));
    if (!errCheck.hasErr || !errCheck.msg) throw new Error('錯誤密碼紅光提示未出現');

    for (const k of ['3', '1', '2', '2', 'OK']) {
      await evalJS(`document.querySelector('.tm-pin-key[data-k="${k}"]').click()`);
      await sleep(50);
    }
    let unlocked = false;
    for (let i = 0; i < 30; i++) {
      await sleep(100);
      unlocked = await evalJS(`Boolean(document.querySelector('.tm-monitor'))`);
      if (unlocked) break;
    }
    console.log('[4. 正確密碼 3122 解鎖成功]', unlocked);
    if (!unlocked) throw new Error('輸入正確密碼 3122 後未開啟數據觀測');

    if (errors.length > 0) throw new Error('JS 例外：' + errors.join('\n'));
    console.log('\n🎉 v3.5 冷光譜密碼保險箱特效全數驗證通過！');
    ws.close();
  } finally {
    try { proc.kill('SIGKILL'); } catch (_) {}
    try { server.close(); } catch (_) {}
    await sleep(300);
    try { fs.rmSync(USER_DATA, { recursive: true, force: true }); } catch (_) {}
  }
})().catch(err => {
  console.error('❌ 驗證失敗：', err);
  process.exit(1);
});
