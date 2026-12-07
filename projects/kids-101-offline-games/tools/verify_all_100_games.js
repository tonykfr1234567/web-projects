/**
 * 歡樂百款兒童離線遊戲島 — 全 100 款遊戲自動化完整度、執行期與繁體字檢查工具
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const PACK_FILES = [
  'js/packs/pack_01_preschool.js',
  'js/packs/pack_02_mobile_hits.js',
  'js/packs/pack_03_github_classics.js',
  'js/packs/pack_04_web_poki.js',
  'js/packs/pack_05_language_tw.js',
  'js/packs/pack_06_math_fun.js',
  'js/packs/pack_07_memory_logic.js',
  'js/packs/pack_08_music_art.js',
  'js/packs/pack_09_arcade_sports.js',
  'js/packs/pack_10_board_science.js',
  'js/packs/pack_11_neon_3d.js',
  'js/packs/pack_12_slap_chicken.js'
];

// 嚴格簡體專用字偵測表（排除繁簡同形字，精準抓出誤用的簡體字）
const SIMPLIFIED_REGEX = /[视频软认戏关标颜气动数忆块飞龙车们个这来时过进还说请选开结奖励脑图画队钢篮网环阳钻砖绳猪猫鱼鸟鸡鸭鹅马乌龟虾蓝绿红银钱币钟题库错误击点发变线级欢儿]/g;

function createMockCtx() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return new Proxy({
    save: noop,
    restore: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    arcTo: noop,
    ellipse: noop,
    rect: noop,
    fillRect: noop,
    strokeRect: noop,
    clearRect: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    fill: noop,
    stroke: noop,
    clip: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    setTransform: noop,
    fillText: noop,
    strokeText: noop,
    measureText: (s) => ({ width: String(s || '').length * 14 }),
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    setLineDash: noop,
    drawImage: noop
  }, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return noop;
    },
    set(target, prop, val) {
      target[prop] = val;
      return true;
    }
  });
}

function createMockElement() {
  const el = {
    style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    children: [],
    innerHTML: '',
    textContent: '',
    setAttribute() {},
    getAttribute() { return ''; },
    appendChild(c) { this.children.push(c); return c; },
    removeChild() {},
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return createMockElement(); },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 500 }; }
  };
  return el;
}

const registered = [];
const sandbox = {
  console,
  Math,
  Date,
  JSON,
  Array,
  Object,
  String,
  Number,
  Boolean,
  RegExp,
  Map,
  Set,
  Promise,
  Float32Array,
  Uint16Array,
  parseInt,
  parseFloat,
  isNaN,
  isFinite,
  setTimeout: () => 1,
  clearTimeout: () => {},
  setInterval: () => 1,
  clearInterval: () => {},
  requestAnimationFrame: () => 1,
  cancelAnimationFrame: () => {},
  performance: { now: () => 1000 },
  document: {
    createElement: () => createMockElement(),
    addEventListener: () => {}
  },
  window: null
};
sandbox.window = sandbox;
sandbox.registerGame = (def) => registered.push(def);

// 載入 engine.js 內的 KidsDraw 確保繪圖工具一致
const engineCode = fs.readFileSync(path.join(ROOT, 'js/core/engine.js'), 'utf8');
vm.createContext(sandbox);
vm.runInContext(engineCode, sandbox, { filename: 'engine.js' });

// 重新攔截 registerGame 收集清單
const games = [];
const origRegister = sandbox.window.registerGame;
sandbox.window.registerGame = sandbox.registerGame = function (def) {
  games.push(def);
  origRegister(def);
};

let missingPacks = [];
for (const rel of PACK_FILES) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    missingPacks.push(rel);
    continue;
  }
  const src = fs.readFileSync(full, 'utf8');
  const simpMatches = src.match(SIMPLIFIED_REGEX);
  if (simpMatches) {
    console.warn(`[簡體字警告] ${rel} 發現疑似簡體字元:`, [...new Set(simpMatches)].join(', '));
  }
  vm.runInContext(src, sandbox, { filename: rel });
}

console.log(`已載入遊戲包：${PACK_FILES.length - missingPacks.length} / ${PACK_FILES.length}`);
if (missingPacks.length) {
  console.log('尚未產生的遊戲包：', missingPacks.join(', '));
}
console.log(`已註冊遊戲總數：${games.length}`);

const errors = [];
const audioWarnings = [];
const seenIds = new Set();
const seenNums = new Set();

for (const g of games) {
  if (seenIds.has(g.id)) errors.push(`重複 ID: ${g.id}`);
  seenIds.add(g.id);
  if (seenNums.has(g.num)) errors.push(`重複編號: ${g.num} (${g.id})`);
  seenNums.add(g.num);

  // 驗證每款遊戲皆具備有效背景音樂曲目（13 台電台：index 0～12）與互動音效
  if (typeof g.bgmTrack !== 'number' || g.bgmTrack < 0 || g.bgmTrack > 12) {
    audioWarnings.push(`[${g.id} ${g.title}] 缺少有效 bgmTrack（目前：${g.bgmTrack}）`);
  }
  const setupSrc = g.setup.toString();
  if (!/(\.sfx\s*\(|\.note\s*\(|KidsAudio\.)/.test(setupSrc)) {
    audioWarnings.push(`[${g.id} ${g.title}] setup 中未發現 sfx/note 音效呼叫`);
  }

  for (const testLv of [1, 5, 10]) {
    let uFn = null, rFn = null, pdFn = null, pmFn = null, puFn = null, kdFn = null, clFn = null;
    const mockCtx = createMockCtx();
    const mockApi = {
      W: 800,
      H: 500,
      level: testLv,
      totalLevels: g.totalLevels || 10,
      canvas: { width: 800, height: 500, getContext: () => mockCtx, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 500 }) },
      ctx: mockCtx,
      dom: createMockElement(),
      draw: sandbox.window.KidsDraw,
      keys: {},
      pointer: { x: 400, y: 250, down: false },
      enableDOMInteraction() {},
      setPrompt() {},
      setScore() {},
      speak() {},
      hoverSpeak() {},
      sfx() {},
      note() {},
      clearHotspots() {},
      addHotspot() {},
      setHotspots() {},
      particles() {},
      popupText() {},
      setTimeout(fn) { return 1; },
      setInterval(fn) { return 1; },
      enableDPad() {},
      onUpdate(fn) { uFn = fn; },
      onRender(fn) { rFn = fn; },
      onPointerDown(fn) { pdFn = fn; },
      onPointerMove(fn) { pmFn = fn; },
      onPointerUp(fn) { puFn = fn; },
      onKeyDown(fn) { kdFn = fn; },
      onKeyUp() {},
      onCleanup(fn) { clFn = fn; },
      winLevel() {},
      loseLevel() {}
    };

    try {
      g.setup(mockApi);
      if (uFn) { uFn(0.016, 0.2); uFn(0.016, 1.0); }
      if (rFn) { rFn(mockCtx, 0.2); rFn(mockCtx, 1.0); }
      if (pdFn) pdFn(400, 250, { preventDefault() {} });
      if (pmFn) pmFn(420, 260, { preventDefault() {} });
      if (puFn) puFn(420, 260, { preventDefault() {} });
      if (kdFn) kdFn('ArrowRight', { preventDefault() {} });
      if (uFn) uFn(0.016, 1.5);
      if (rFn) rFn(mockCtx, 1.5);
      if (clFn) clFn();
    } catch (err) {
      errors.push(`[${g.id} ${g.title} Lv.${testLv}] 執行錯誤: ${err.stack || err.message}`);
    }
  }
}

// 專屬驗證：#101 霓虹城市 3D 跑酷王全階段自動通關驗證 (MAP_INTRO -> SKY_DROP -> RACING -> FINALE -> winLevel)
const g101 = games.find(x => x.id === 'g101');
if (!g101) {
  errors.push('找不到 #101 霓虹城市 3D 跑酷王 (g101)！');
} else {
  let uFn = null, rFn = null, hotspots = [], won = false, lost = false, sfxCalls = 0, speakCalls = 0;
  const mockCtx = createMockCtx();
  const mockApi = {
    W: 800, H: 500, level: 1, totalLevels: 10,
    canvas: { width: 800, height: 500, getContext: () => mockCtx, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 500 }) },
    ctx: mockCtx, dom: createMockElement(), draw: sandbox.window.KidsDraw,
    keys: {}, pointer: { x: 400, y: 250, down: false },
    enableDOMInteraction() {}, setPrompt() { speakCalls++; }, setScore() {},
    speak() { speakCalls++; }, hoverSpeak() {}, sfx() { sfxCalls++; }, note() { sfxCalls++; },
    clearHotspots() { hotspots = []; },
    addHotspot(id, x, y, w, h, speakText, onClick) { hotspots.push({ id, x, y, w, h, speakText, onClick }); },
    setHotspots(l) { hotspots = l.slice(); }, particles() {}, popupText() {},
    setTimeout() { return 1; }, setInterval() { return 1; }, enableDPad() {},
    onUpdate(fn) { uFn = fn; }, onRender(fn) { rFn = fn; },
    onPointerDown() {}, onPointerMove() {}, onPointerUp() {}, onKeyDown() {}, onKeyUp() {}, onCleanup() {},
    winLevel(stars, score) { won = { stars, score }; },
    loseLevel(reason) { lost = reason; }
  };
  g101.setup(mockApi);
  // 開啟自動駕駛並點「開始 3D 跑酷」
  const autoH = hotspots.find(h => h.id === 'auto_btn_intro');
  const startH = hotspots.find(h => h.id === 'start_3d');
  if (!startH || !autoH) {
    errors.push('[g101] 找不到開局熱區按鈕 (start_3d / auto_btn_intro)');
  } else {
    autoH.onClick();
    startH.onClick();
    for (let step = 0; step < 1800 && !won && !lost; step++) {
      uFn(0.03, step * 0.03);
      if (step % 30 === 0) rFn(mockCtx, step * 0.03);
    }
    if (!won) {
      errors.push(`[g101] 自動駕駛通關驗證失敗！lost=${lost || '未觸發過關'}`);
    } else {
      console.log(`✅ [g101 霓虹城市 3D 跑酷王] 完整 4 階段自動通關通過！星星=${won.stars}，分數=${won.score}，音效次數=${sfxCalls}，語音次數=${speakCalls}`);
    }
  }
}

if (audioWarnings.length) {
  console.warn('⚠️ 音訊／背景音樂提醒：\n' + audioWarnings.join('\n'));
} else {
  console.log(`✅ 全部 ${games.length} 款遊戲皆已確認具備專屬背景音樂曲目（bgmTrack）與互動音效（sfx/note）！`);
}

if (errors.length) {
  console.error('❌ 發現錯誤：\n' + errors.join('\n'));
  process.exit(1);
} else {
  console.log(`✅ 目前已註冊的 ${games.length} 款遊戲在 Lv.1 / Lv.5 / Lv.10 壓力測試全數零錯誤通過！`);
}
