/**
 * 產生全 100 款遊戲的 10 張高解析度視覺檢查總表 (sheet_pack_01.png ~ sheet_pack_10.png)
 * 同時在真實 Chrome Canvas 中檢測所有遊戲用到的字元是否有任何「豆腐方塊破圖 (Tofu □)」或「空白缺字」！
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const AUDIT_DIR = '%USERPROFILE%\\.gemini\\antigravity\\brain\\<SESSION_ID>\\scratch\\visual_audit';
fs.mkdirSync(AUDIT_DIR, { recursive: true });

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9355;
const USER_DATA = path.join(process.env.TEMP || ROOT, 'kids100_audit_' + Date.now());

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
    '--window-size=1280,900',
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
    const runtimeErrors = [];

    ws.onmessage = (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        runtimeErrors.push(JSON.stringify(msg.params.exceptionDetails));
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

    await send('Page.enable');
    await send('Runtime.enable');
    await sleep(800);

    // 1. 提取所有原始碼中的非 ASCII 圖示/Emoji 並在真實 Chrome Canvas 測試是否缺字破圖 (Tofu)
    const allSrc = fs.readdirSync(path.join(ROOT, 'js', 'packs'))
      .map(f => fs.readFileSync(path.join(ROOT, 'js', 'packs', f), 'utf8')).join('\n');
    const emojiRegex = /\p{Extended_Pictographic}/gu;
    const uniqueEmojis = [...new Set(allSrc.match(emojiRegex) || [])];

    const glyphReport = await evalJS(`(() => {
      const list = ${JSON.stringify(uniqueEmojis)};
      const c = document.createElement('canvas');
      c.width = 48; c.height = 48;
      const ctx = c.getContext('2d', { willReadFrequently: true });

      function sig(ch) {
        ctx.clearRect(0, 0, 48, 48);
        ctx.font = '32px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#000000';
        ctx.fillText(ch, 24, 24);
        const d = ctx.getImageData(0, 0, 48, 48).data;
        let nonEmpty = 0, colored = 0, hash = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] > 20) {
            nonEmpty++;
            if (Math.abs(d[i] - d[i+1]) > 12 || Math.abs(d[i+1] - d[i+2]) > 12) colored++;
            hash = ((hash << 5) - hash + d[i] + d[i+3]) | 0;
          }
        }
        return { nonEmpty, colored, hash };
      }

      const tofu1 = sig('\\uFFFF');
      const tofu2 = sig('\\u{10FFFD}');
      const broken = [];
      const monochrome = [];
      for (const ch of list) {
        const s = sig(ch);
        if (s.nonEmpty === 0 || s.hash === tofu1.hash || s.hash === tofu2.hash) {
          broken.push({ ch, cp: ch.codePointAt(0).toString(16).toUpperCase() });
        } else if (s.colored === 0) {
          monochrome.push({ ch, cp: ch.codePointAt(0).toString(16).toUpperCase() });
        }
      }
      return { total: list.length, broken, monochrome };
    })()`);

    console.log(`真實 Chrome Emoji 像素渲染檢查 (共 ${glyphReport.total} 種圖示):`);
    console.log('  破圖豆腐字 (broken):', JSON.stringify(glyphReport.broken));
    console.log('  單色無彩度符號 (monochrome):', JSON.stringify(glyphReport.monochrome));

    // 2. 逐包擷取 10 款遊戲的實際 Canvas 畫面並拼成 2x5 高解析檢視圖 (sheet_pack_01..10.png)
    for (let p = 0; p < 10; p++) {
      const sheetDataUrl = await evalJS(`(async () => {
        const sleep = ms => new Promise(r => setTimeout(r, ms));
        const all = window.KidsGamesRegistry.getAll().slice(${p * 10}, ${(p + 1) * 10});
        const sheet = document.createElement('canvas');
        // 2 欄 x 5 列，每格 16:9 (448 x 252) 完整呈現 1920x1080 畫布！
        sheet.width = 930;
        sheet.height = 1430;
        const sctx = sheet.getContext('2d');
        sctx.fillStyle = '#0f172a';
        sctx.fillRect(0, 0, sheet.width, sheet.height);

        for (let i = 0; i < all.length; i++) {
          const g = all[i];
          document.getElementById('backLobbyBtn').click();
          await sleep(30);
          const cards = Array.from(document.querySelectorAll('.game-card'));
          const card = cards[g.num - 1];
          if (card) card.click();
          await sleep(220);

          const col = i % 2;
          const row = Math.floor(i / 2);
          const dx = 12 + col * 458;
          const dy = 12 + row * 282;

          sctx.fillStyle = '#ffffff';
          sctx.fillRect(dx - 2, dy - 2, 452, 280);

          const gameCanvas = document.getElementById('gameCanvas');
          sctx.drawImage(gameCanvas, dx, dy + 24, 448, 252);

          sctx.fillStyle = '#1e293b';
          sctx.fillRect(dx, dy, 448, 24);
          sctx.fillStyle = '#facc15';
          sctx.font = 'bold 14px "Microsoft JhengHei", sans-serif';
          const promptTxt = Array.from(document.getElementById('promptText').textContent || '').slice(0, 18).join('');
          sctx.fillText('#' + String(g.num).padStart(3,'0') + ' ' + g.title + ' | ' + promptTxt, dx + 6, dy + 17);
        }
        return sheet.toDataURL('image/png');
      })()`);

      const base64 = sheetDataUrl.replace(/^data:image\/png;base64,/, '');
      const outPath = path.join(AUDIT_DIR, `sheet_pack_${String(p + 1).padStart(2, '0')}.png`);
      fs.writeFileSync(outPath, Buffer.from(base64, 'base64'));
      console.log('已輸出視覺檢查總表:', outPath);
    }

    if (runtimeErrors.length) {
      console.log('執行期例外:', runtimeErrors);
    }
    ws.close();
  } finally {
    proc.kill();
    await sleep(300);
    try { fs.rmSync(USER_DATA, { recursive: true, force: true }); } catch (_) {}
  }
})();
