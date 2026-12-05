/**
 * 護眼字級稽核：在真實 Chrome（無頭模式）裡量測畫面上「看得到的文字」實際字級
 *
 * 量測兩種視窗：
 *   1. 1920×1080 桌機
 *   2. iPad mini 直立 744×1133（DPR 2、行動裝置模式）
 *
 * 每種視窗都會檢查：
 *   - 大廳（整頁，包含捲動到下方才看得到的卡片）
 *   - 電台轉盤、玩家切換、進度備份三個對話框
 *   - 遊戲畫面（頂部列、提示列、讚美貼紙面板、選關卡對話框）
 *
 * DOM 文字一律用 getComputedStyle 讀取實際字級；SVG 文字會乘上縮放倍率；
 * ::before / ::after 有文字內容的也算。標準：所有可見文字 ≥ 14px。
 *
 * 另外會把 101 款遊戲逐款開起來，攔截畫布 fillText，換算成「800×500 邏輯座標」字級，
 * 回報低於 14 邏輯單位的畫布文字（畫布字級會跟著舞台大小等比縮放，詳見報告說明）。
 *
 * 用法：node tools/audit_font_sizes.js            （完整稽核，含 101 款畫布掃描）
 *       node tools/audit_font_sizes.js --dom-only （只量 DOM，較快）
 * 結束代碼：有任何低於 14px 的可見 DOM 文字或低於 14 邏輯單位的畫布文字 → 1；全部合格 → 0
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9411;
const USER_DATA = path.join(process.env.TEMP || ROOT, 'kids_font_audit_' + Date.now());
const MIN_PX = 14;
const DOM_ONLY = process.argv.includes('--dom-only');
const REPORT_FILE = path.join(ROOT, 'docs', 'font_size_audit_report.json');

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

// 在頁面最早期注入：攔截畫布文字，記錄每一段文字換算後的邏輯字級
const CANVAS_HOOK = `(() => {
  window.__fontAudit = { canvas: new Map() };
  const P = CanvasRenderingContext2D.prototype;
  const orig = P.fillText;
  P.fillText = function (text, x, y, maxWidth) {
    try {
      const k = this.__kidsScale;
      const s = String(text == null ? '' : text).trim();
      if (k && s && /[\\u4e00-\\u9fffㄅ-ㄩ0-9A-Za-z]/.test(s) && this.globalAlpha > 0.05) {
        const m = String(this.font || '').match(/([\\d.]+)px/);
        if (m) {
          const tm = this.getTransform();
          const sy = Math.hypot(tm.c, tm.d) / k;
          let logical = Number(m[1]) * sy;
          // maxWidth 會把整段文字壓扁，用實際寬度比例換算
          if (maxWidth !== undefined) {
            const w = this.measureText(s).width;
            if (w > maxWidth && w > 0) logical *= maxWidth / w;
          }
          const key = s.slice(0, 40);
          const prev = window.__fontAudit.canvas.get(key);
          if (prev === undefined || logical < prev) window.__fontAudit.canvas.set(key, logical);
        }
      }
    } catch (_) {}
    return maxWidth !== undefined ? orig.call(this, text, x, y, maxWidth) : orig.call(this, text, x, y);
  };
})();`;

// 在頁面裡量測所有可見文字的實際字級
const DOM_SCAN = `(scopeSelector, scene) => {
  const root = document.querySelector(scopeSelector) || document.body;
  const out = [];
  const hasLetter = s => /[\\p{L}\\p{N}]/u.test(s);
  function opacityChain(el) {
    let op = 1;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const c = getComputedStyle(e);
      if (c.display === 'none') return 0;
      op *= parseFloat(c.opacity || '1');
    }
    return op;
  }
  function describe(el) {
    let d = el.tagName.toLowerCase();
    if (el.id) d += '#' + el.id;
    const cls = (el.getAttribute('class') || '').trim().split(/\\s+/).filter(Boolean).slice(0, 3);
    if (cls.length) d += '.' + cls.join('.');
    return d;
  }
  function transformRatio(el) {
    if (el instanceof SVGElement) {
      const ctm = el.getScreenCTM && el.getScreenCTM();
      return ctm ? Math.hypot(ctm.c, ctm.d) : 1;
    }
    const h = el.offsetHeight;
    if (!h) return 1;
    const r = el.getBoundingClientRect().height / h;
    return (r > 0.2 && r < 5) ? r : 1;
  }
  function push(el, text, kind) {
    const cs = getComputedStyle(el);
    if (cs.visibility !== 'visible') return;
    if (opacityChain(el) < 0.05) return;
    const fs = parseFloat(cs.fontSize);
    const ratio = transformRatio(el);
    const eff = el instanceof SVGElement ? fs * ratio : (ratio < 0.95 ? fs * ratio : fs);
    out.push({ scene, el: describe(el), text: text.slice(0, 30), fontPx: Math.round(fs * 10) / 10, effPx: Math.round(eff * 10) / 10, kind });
  }
  const seen = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode;
    const s = (t.nodeValue || '').trim();
    if (!s || !hasLetter(s)) continue;
    const el = t.parentElement;
    if (!el || seen.has(el) || el.closest('script,style,noscript,template,title')) continue;
    const rg = document.createRange();
    rg.selectNodeContents(t);
    const rb = rg.getBoundingClientRect();
    if (rb.width < 1 || rb.height < 1) continue;
    seen.add(el);
    push(el, s, el instanceof SVGElement ? 'svg' : 'text');
  }
  root.querySelectorAll('*').forEach(el => {
    for (const pseudo of ['::before', '::after']) {
      const c = getComputedStyle(el, pseudo).content;
      if (!c || c === 'none' || c === 'normal') continue;
      const s = c.replace(/^["']|["']$/g, '');
      if (!hasLetter(s)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const cs = getComputedStyle(el, pseudo);
      if (cs.display === 'none' || cs.visibility !== 'visible' || opacityChain(el) < 0.05) continue;
      out.push({ scene, el: describe(el) + pseudo, text: s.slice(0, 30), fontPx: parseFloat(cs.fontSize), effPx: parseFloat(cs.fontSize), kind: 'pseudo' });
    }
    if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) {
      const r = el.getBoundingClientRect();
      if (r.width > 1 && r.height > 1 && opacityChain(el) > 0.05) push(el, el.value || el.placeholder || el.tagName, 'input');
    }
  });
  return out;
}`;

(async () => {
  const indexUrl = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
  const proc = spawn(CHROME, [
    '--headless=new', '--enable-webgl', '--ignore-gpu-blocklist',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${USER_DATA}`,
    '--window-size=1920,1080', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required',
    'about:blank'
  ], { stdio: 'ignore' });

  let exitCode = 0;
  try {
    let targets = null;
    for (let i = 0; i < 40; i++) {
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
    ws.onmessage = ev => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message)); else p.resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        pageErrors.push(JSON.stringify(msg.params.exceptionDetails).slice(0, 400));
      }
    };
    const send = (method, params = {}) => {
      const id = msgId++;
      ws.send(JSON.stringify({ id, method, params }));
      return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
    };
    const evalJS = async expr => {
      const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (res.exceptionDetails) throw new Error(JSON.stringify(res.exceptionDetails).slice(0, 600));
      return res.result ? res.result.value : undefined;
    };
    const setViewport = async (w, h, dpr, mobile) => {
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile });
      await sleep(350);
    };
    const scan = (scope, scene) => evalJS(`(${DOM_SCAN})(${JSON.stringify(scope)}, ${JSON.stringify(scene)})`);
    const closeDialog = () => evalJS(`(() => { const d = document.getElementById('globalDialogWrap'); if (d) { d.classList.add('hidden'); d.innerHTML = ''; } })()`);

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', { source: CANVAS_HOOK });
    await setViewport(1920, 1080, 1, false);
    await send('Page.navigate', { url: indexUrl });
    await sleep(2200);

    const VIEWPORTS = [
      { name: '1920x1080', w: 1920, h: 1080, dpr: 1, mobile: false },
      { name: 'iPadMini_Portrait_744x1133', w: 744, h: 1133, dpr: 2, mobile: true },
      { name: 'iPhone_Portrait_390x844', w: 390, h: 844, dpr: 3, mobile: true }
    ];
    const allRows = [];
    const summary = [];

    for (const vp of VIEWPORTS) {
      await setViewport(vp.w, vp.h, vp.dpr, vp.mobile);
      await evalJS(`document.getElementById('backLobbyBtn').click()`);
      await sleep(500);
      const rows = [];
      rows.push(...await scan('body', `${vp.name}｜大廳`));

      for (const [btn, scene] of [['radioHudBtn', '電台轉盤'], ['playerSwitchBtn', '玩家切換'], ['monitorBtn', '數據觀測'], ['backupBtn', '進度備份']]) {
        await evalJS(`document.getElementById('${btn}').click()`);
        await sleep(450);
        rows.push(...await scan('#globalDialogWrap', `${vp.name}｜${scene}對話框`));
        await closeDialog();
        await sleep(150);
      }

      // 遊戲畫面：挑幾款不同類型的遊戲
      for (const num of [1, 8, 50, 80, 101]) {
        await evalJS(`(() => {
          document.getElementById('backLobbyBtn').click();
          const cards = Array.from(document.querySelectorAll('.game-card'));
          const t = cards.find(c => c.querySelector('.card-num-badge').textContent.trim() === '#' + String(${num}).padStart(3, '0'));
          if (t) t.click();
        })()`);
        await sleep(900);
        // 讓讚美吐司也出現一次以便量測
        await evalJS(`(() => {
          const t = document.querySelector('.cheer-toast');
          const tx = document.querySelector('.cheer-toast-text');
          if (t && tx) { tx.textContent = '好棒喔！你真厲害！'; t.classList.add('is-show'); }
        })()`);
        await sleep(450);
        rows.push(...await scan('#gameView', `${vp.name}｜遊戲 #${String(num).padStart(3, '0')}`));
        await evalJS(`(() => { const t = document.querySelector('.cheer-toast'); if (t) t.classList.remove('is-show'); })()`);
        if (num === 50) {
          await evalJS(`document.getElementById('stageLevelBtn').click()`);
          await sleep(450);
          rows.push(...await scan('#globalDialogWrap', `${vp.name}｜選關卡對話框`));
          await closeDialog();
        }
      }
      await evalJS(`document.getElementById('backLobbyBtn').click()`);

      // 去重（同元素同文字只留最小值）
      const uniq = new Map();
      for (const r of rows) {
        const k = r.scene.split('｜')[0] + '|' + r.el + '|' + r.text;
        const p = uniq.get(k);
        if (!p || Math.min(r.fontPx, r.effPx) < Math.min(p.fontPx, p.effPx)) uniq.set(k, r);
      }
      const list = Array.from(uniq.values());
      const minPx = Math.min(...list.map(r => Math.min(r.fontPx, r.effPx)));
      const bad = list.filter(r => Math.min(r.fontPx, r.effPx) < MIN_PX - 0.05);
      summary.push({ viewport: vp.name, textElements: list.length, minPx, belowCount: bad.length });
      console.log(`\n=== ${vp.name}：可見文字元素 ${list.length} 個，最小字級 ${minPx}px，低於 ${MIN_PX}px：${bad.length} 個 ===`);
      bad.sort((a, b) => Math.min(a.fontPx, a.effPx) - Math.min(b.fontPx, b.effPx))
        .forEach(r => console.log(`  ✗ ${Math.min(r.fontPx, r.effPx)}px（computed ${r.fontPx}）｜${r.scene}｜${r.el}｜「${r.text}」`));
      if (bad.length) exitCode = 1;
      allRows.push(...list);
    }

    // 101 款畫布文字邏輯字級掃描
    const canvasReport = [];
    if (!DOM_ONLY) {
      await setViewport(1280, 720, 1, false);
      const total = await evalJS(`KidsGamesRegistry.count()`);
      for (let idx = 0; idx < total; idx++) {
        const g = await evalJS(`(() => {
          document.getElementById('backLobbyBtn').click();
          window.__fontAudit.canvas.clear();
          const gg = KidsGamesRegistry.getAll()[${idx}];
          const cards = Array.from(document.querySelectorAll('.game-card'));
          const t = cards.find(c => c.querySelector('.card-num-badge').textContent.trim() === '#' + String(gg.num).padStart(3, '0'));
          if (t) t.click();
          return { num: gg.num, title: gg.title };
        })()`);
        await sleep(450);
        // 簡單互動，讓第二個畫面（開始後的 HUD）也畫出來
        await evalJS(`(() => {
          const c = document.getElementById('gameCanvas');
          const r = c.getBoundingClientRect();
          c.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + r.width * 0.5, clientY: r.top + r.height * 0.55, bubbles: true }));
          window.dispatchEvent(new PointerEvent('pointerup', { clientX: r.left + r.width * 0.5, clientY: r.top + r.height * 0.55, bubbles: true }));
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
          window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }));
        })()`);
        await sleep(650);
        const entries = await evalJS(`Array.from(window.__fontAudit.canvas.entries())`);
        const sizes = entries.map(e => e[1]);
        const min = sizes.length ? Math.min(...sizes) : null;
        const small = entries.filter(e => e[1] < MIN_PX - 0.05).map(e => ({ text: e[0], logical: Math.round(e[1] * 10) / 10 }));
        canvasReport.push({ num: g.num, title: g.title, textCount: entries.length, minLogical: min === null ? null : Math.round(min * 10) / 10, small });
      }
      const withSmall = canvasReport.filter(r => r.small.length);
      const overallMin = Math.min(...canvasReport.filter(r => r.minLogical !== null).map(r => r.minLogical));
      console.log(`\n=== 101 款畫布文字：最小邏輯字級 ${overallMin}，有低於 ${MIN_PX} 的遊戲 ${withSmall.length} 款 ===`);
      withSmall.forEach(r => console.log(`  ✗ #${String(r.num).padStart(3, '0')} ${r.title}：` + r.small.map(s => `「${s.text}」${s.logical}`).join('、')));
      summary.push({ viewport: 'canvas_logical_800x500', games: canvasReport.length, minLogical: overallMin, gamesBelow: withSmall.length });
      if (withSmall.length) exitCode = 1;
      // 物理大小提醒：畫布邏輯 1 單位在不同舞台寬度下的實際 CSS 像素
      const stageW = await evalJS(`document.getElementById('stageFrame').getBoundingClientRect().width`);
      console.log(`（說明：1280×720 視窗下舞台寬 ${Math.round(stageW)}px，邏輯 14 單位 ≈ ${(14 * stageW / 888.89).toFixed(1)} CSS px；手機直立時舞台變窄，畫布字會等比縮小。）`);
    }

    fs.mkdirSync(path.dirname(REPORT_FILE), { recursive: true });
    fs.writeFileSync(REPORT_FILE, JSON.stringify({ generatedAt: new Date().toISOString(), minPx: MIN_PX, summary, dom: allRows, canvas: canvasReport }, null, 2));
    console.log('\n報告已寫入：' + REPORT_FILE);
    if (pageErrors.length) {
      console.log('頁面 JS 錯誤：\n' + pageErrors.join('\n'));
      exitCode = 1;
    }
    console.log(exitCode === 0 ? '✅ 字級稽核全部合格（DOM ≥ 14px、畫布 ≥ 14 邏輯單位）' : '❌ 字級稽核有不合格項目，請看上方清單');
    ws.close();
  } catch (e) {
    console.error('稽核失敗：', e.message);
    exitCode = 2;
  } finally {
    proc.kill();
    await sleep(300);
    try { fs.rmSync(USER_DATA, { recursive: true, force: true }); } catch (_) {}
    process.exit(exitCode);
  }
})();
