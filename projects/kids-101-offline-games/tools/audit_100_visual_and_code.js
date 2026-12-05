/**
 * 百款遊戲深度靜態＋動態診斷腳本 (audit_100_visual_and_code.js)
 * 檢查項目：
 * 1. 外部網路資源引用（防止離線破圖）
 * 2. 高風險 Emoji（Unicode 13+ 如 🫧🪨🪖🪵 等在部分系統會變方塊 □ 破圖，或單色符號如 ⬢）
 * 3. Canvas 繪圖異常監控：負半徑 arc、NaN 座標、超出 800x500 畫布邊界的文字或按鈕裁切
 * 4. 遊戲規則與過關可達性靜態與動態檢查
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const PACK_DIR = path.join(ROOT, 'js', 'packs');
const packFiles = fs.readdirSync(PACK_DIR).filter(f => f.endsWith('.js')).sort();

// 容易在 Windows 10 / 舊版瀏覽器變成方塊豆腐字 (□) 或單色醜符號的字元清單
const RISKY_GLYPHS = [
  { char: '🫧', code: 'U+1FAE7', desc: 'Bubbles (Unicode 14.0 易變方塊)' },
  { char: '🪨', code: 'U+1FAA8', desc: 'Rock (Unicode 13.0 易變方塊)' },
  { char: '🪵', code: 'U+1FAB5', desc: 'Wood (Unicode 13.0 易變方塊)' },
  { char: '🪖', code: 'U+1FA96', desc: 'Military Helmet (Unicode 13.0 易變方塊)' },
  { char: '🪩', code: 'U+1FAA9', desc: 'Mirror Ball (Unicode 14.0)' },
  { char: '🛝', code: 'U+1F6DD', desc: 'Playground Slide (Unicode 14.0)' },
  { char: '🛞', code: 'U+1F6DE', desc: 'Wheel (Unicode 14.0)' },
  { char: '🛟', code: 'U+1F6DF', desc: 'Ring Buoy (Unicode 14.0)' },
  { char: '🪼', code: 'U+1FABC', desc: 'Jellyfish (Unicode 15.0)' },
  { char: '🪸', code: 'U+1FAB8', desc: 'Coral (Unicode 14.0)' },
  { char: '🪷', code: 'U+1FAB7', desc: 'Lotus (Unicode 14.0)' },
  { char: '🪺', code: 'U+1FABA', desc: 'Nest (Unicode 14.0)' },
  { char: '🪹', code: 'U+1FAB9', desc: 'Empty Nest (Unicode 14.0)' },
  { char: '🪻', code: 'U+1FABB', desc: 'Hyacinth (Unicode 15.0)' },
  { char: '🫛', code: 'U+1FADB', desc: 'Pea Pod (Unicode 15.0)' },
  { char: '🫚', code: 'U+1FADA', desc: 'Ginger (Unicode 15.0)' },
  { char: '🪿', code: 'U+1FABF', desc: 'Goose (Unicode 15.0)' },
  { char: '🫎', code: 'U+1FACE', desc: 'Moose (Unicode 15.0)' },
  { char: '🫏', code: 'U+1FACF', desc: 'Donkey (Unicode 15.0)' },
  { char: '🪽', code: 'U+1FABD', desc: 'Wing (Unicode 15.0)' },
  { char: '🩷', code: 'U+1FA77', desc: 'Pink Heart (Unicode 15.0)' },
  { char: '🩵', code: 'U+1FA75', desc: 'Light Blue Heart (Unicode 15.0)' },
  { char: '🩶', code: 'U+1FA76', desc: 'Grey Heart (Unicode 15.0)' },
  { char: '🪄', code: 'U+1FA84', desc: 'Magic Wand (Unicode 13.0)' },
  { char: '🪃', code: 'U+1FA83', desc: 'Boomerang (Unicode 13.0)' },
  { char: '🪅', code: 'U+1FA85', desc: 'Pinata (Unicode 13.0)' },
  { char: '🪆', code: 'U+1FA86', desc: 'Nesting Dolls (Unicode 13.0)' },
  { char: '🪙', code: 'U+1FA99', desc: 'Coin (Unicode 13.0)' },
  { char: '🪛', code: 'U+1FA9B', desc: 'Screwdriver (Unicode 13.0)' },
  { char: '🪜', code: 'U+1FA9C', desc: 'Ladder (Unicode 13.0)' },
  { char: '🪝', code: 'U+1FA9D', desc: 'Hook (Unicode 13.0)' },
  { char: '🪞', code: 'U+1FA9E', desc: 'Mirror (Unicode 13.0)' },
  { char: '🪟', code: 'U+1FA9F', desc: 'Window (Unicode 13.0)' },
  { char: '🪣', code: 'U+1FAA3', desc: 'Bucket (Unicode 13.0)' },
  { char: '🪤', code: 'U+1FAA4', desc: 'Mouse Trap (Unicode 13.0)' },
  { char: '🪥', code: 'U+1FAA5', desc: 'Toothbrush (Unicode 13.0)' },
  { char: '🪧', code: 'U+1FAA7', desc: 'Placard (Unicode 13.0)' },
  { char: '⬢', code: 'U+2B22', desc: 'Black Hexagon (單色幾何符號不美觀)' },
  { char: '⬡', code: 'U+2B21', desc: 'White Hexagon (單色幾何符號不美觀)' }
];

console.log('=== 1. 掃描高風險破圖字元 / Unicode 13+ Emoji / 外部網址 ===');
for (const file of ['index.html', 'css/style.css', 'js/app.js', 'js/core/engine.js', ...packFiles.map(f => 'js/packs/' + f)]) {
  const full = path.join(ROOT, file);
  const content = fs.readFileSync(full, 'utf8');

  // 檢查外部 http/https 圖片或資源
  const urls = content.match(/https?:\/\/[^\s'")`]+/g) || [];
  const badUrls = urls.filter(u => !u.includes('w3.org/2000/svg'));
  if (badUrls.length) {
    console.log(`[外部網址] ${file}:`, badUrls);
  }

  // 檢查高風險 Emoji
  const hitGlyphs = [];
  for (const g of RISKY_GLYPHS) {
    if (content.includes(g.char)) {
      hitGlyphs.push(`${g.char}(${g.desc})`);
    }
  }
  // 額外掃描所有 U+1FA70 ~ U+1FAFF 區間 (Unicode 12~15 新增區段，舊裝置最常變 □)
  const extraNewEmojis = new Set();
  for (const ch of content) {
    const cp = ch.codePointAt(0);
    if (cp >= 0x1FA70 && cp <= 0x1FAFF) {
      extraNewEmojis.add(`${ch}(U+${cp.toString(16).toUpperCase()})`);
    }
  }
  if (hitGlyphs.length || extraNewEmojis.size) {
    console.log(`[高風險字元] ${file}:`, [...new Set([...hitGlyphs, ...extraNewEmojis])].join(', '));
  }
}

console.log('\n=== 2. 掃描 Canvas 座標越界、NaN、負半徑、winLevel 缺失 ===');
const sandbox = {
  console, Math, Date, JSON, Array, Object, String, Number, Boolean, RegExp, Map, Set, Promise,
  Float32Array, Uint16Array,
  parseInt, parseFloat, isNaN, isFinite,
  setTimeout: () => 1, clearTimeout: () => {}, setInterval: () => 1, clearInterval: () => {},
  requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
  performance: { now: () => 1000 },
  document: { createElement: () => ({ style: {}, classList: { add(){}, remove(){} }, appendChild(){}, setAttribute(){}, addEventListener(){} }), addEventListener: () => {} }
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/core/engine.js'), 'utf8'), sandbox);
for (const f of packFiles) {
  vm.runInContext(fs.readFileSync(path.join(PACK_DIR, f), 'utf8'), sandbox, { filename: f });
}

const allGames = sandbox.window.KidsGamesRegistry.getAll();
const drawIssues = [];

for (const g of allGames) {
  const fnStr = g.setup.toString();
  if (!fnStr.includes('winLevel')) {
    drawIssues.push(`[${g.id} ${g.title}] setup 內未發現 winLevel 呼叫！`);
  }

  for (const lv of [1, 5, 10]) {
    let uFn = null, rFn = null, pdFn = null, pmFn = null, puFn = null;
    const issuesForGame = new Set();

    const checkNums = (op, args) => {
      for (const a of args) {
        if (typeof a === 'number' && (Number.isNaN(a) || !Number.isFinite(a))) {
          issuesForGame.add(`${op} 出現 NaN/Infinity`);
        }
      }
    };

    const mockCtx = new Proxy({
      arc(x, y, r) {
        checkNums('arc', [x, y, r]);
        if (r < 0) issuesForGame.add(`arc 負半徑 r=${r}`);
      },
      ellipse(x, y, rx, ry) {
        checkNums('ellipse', [x, y, rx, ry]);
        if (rx < 0 || ry < 0) issuesForGame.add(`ellipse 負半徑 rx=${rx}, ry=${ry}`);
      },
      fillText(str, x, y) {
        checkNums('fillText', [x, y]);
      },
      strokeText(str, x, y) {
        checkNums('strokeText', [x, y]);
      },
      drawImage() {
        issuesForGame.add('使用了 drawImage 外部圖片（需確認是否破圖）');
      },
      measureText: (s) => ({ width: String(s || '').length * 14 }),
      createLinearGradient: (x0, y0, x1, y1) => { checkNums('linearGrad', [x0, y0, x1, y1]); return { addColorStop() {} }; },
      createRadialGradient: (x0, y0, r0, x1, y1, r1) => {
        checkNums('radialGrad', [x0, y0, r0, x1, y1, r1]);
        if (r0 < 0 || r1 < 0) issuesForGame.add(`radialGrad 負半徑 r0=${r0}, r1=${r1}`);
        return { addColorStop() {} };
      }
    }, {
      get(t, p) { return p in t ? t[p] : () => {}; },
      set(t, p, v) { t[p] = v; return true; }
    });

    const mockApi = {
      W: 800, H: 500, level: lv, totalLevels: g.totalLevels || 10,
      canvas: { width: 800, height: 500, getContext: () => mockCtx, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 500 }) },
      ctx: mockCtx,
      dom: { style: {}, innerHTML: '', appendChild() {}, querySelector: () => ({}), querySelectorAll: () => [] },
      draw: sandbox.window.KidsDraw,
      keys: {}, pointer: { x: 400, y: 250, down: false },
      enableDOMInteraction() {}, setPrompt() {}, setScore() {}, speak() {}, hoverSpeak() {}, sfx() {}, note() {},
      clearHotspots() {},
      addHotspot(id, x, y, w, h) {
        checkNums('hotspot', [x, y, w, h]);
        if (w <= 0 || h <= 0) issuesForGame.add(`hotspot 寬高異常 w=${w}, h=${h}`);
        if (x < -30 || y < -30 || x + w > 830 || y + h > 530) {
          issuesForGame.add(`hotspot 超出畫布邊界 (${Math.round(x)},${Math.round(y)},${Math.round(w)}x${Math.round(h)})`);
        }
      },
      setHotspots() {}, particles() {}, popupText() {},
      setTimeout: () => 1, setInterval: () => 1, enableDPad() {},
      onUpdate(fn) { uFn = fn; }, onRender(fn) { rFn = fn; },
      onPointerDown(fn) { pdFn = fn; }, onPointerMove(fn) { pmFn = fn; }, onPointerUp(fn) { puFn = fn; },
      onKeyDown() {}, onKeyUp() {}, onCleanup() {}, winLevel() {}, loseLevel() {}
    };

    g.setup(mockApi);
    for (let step = 0; step < 30; step++) {
      if (uFn) uFn(0.033, step * 0.033);
      if (rFn) rFn(mockCtx, step * 0.033);
    }
    if (pdFn) pdFn(400, 250, { preventDefault() {} });
    if (pmFn) pmFn(250, 300, { preventDefault() {} });
    if (puFn) puFn(250, 300, { preventDefault() {} });
    for (let step = 30; step < 50; step++) {
      if (uFn) uFn(0.033, step * 0.033);
      if (rFn) rFn(mockCtx, step * 0.033);
    }

    if (issuesForGame.size) {
      drawIssues.push(`[${g.id} ${g.title} Lv.${lv}] ${[...issuesForGame].join(' | ')}`);
    }
  }
}

if (drawIssues.length) {
  console.log('發現繪圖或熱區潛在問題：\n' + drawIssues.join('\n'));
} else {
  console.log('未發現 NaN / 負半徑 / winLevel 缺失問題。');
}
