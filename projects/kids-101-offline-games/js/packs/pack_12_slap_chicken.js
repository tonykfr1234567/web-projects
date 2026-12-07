/**
 * 第十二主題包：Roblox 爆款皮克斯高畫質進化版（#102）
 * 「#102 拍拍魔法烤雞王（SLAP COOK CHICKEN 3D）」
 * 100% 純離線高畫質 16:9 滿版渲染，專屬第 13 台電台 FM 108.9「Flow 魔法廚房」：
 * - 1600×900 皮克斯 3D 陽光木樑廚房背景 ＋ 即時壁爐橘光、體積陽光光束與漂浮金粉
 * - 多層獨立部位阻尼彈簧物理 3D 烤雞（雞胸、雙雞腿、雙雞翅、法式紙褲腳、檸檬迷迭香）
 * - 連續梅納反應即時熟度著色（20°C 嫩粉生雞 → 240°C 傳說彩虹火雞，轉換倍率最高 3.0x）
 * - 第一人稱 3D 手臂 ＋ 6 款可解鎖拍打神具（小手、貓咪肉球、木鏟、火焰拳套、黃金平底鍋、彩虹神掌）
 * - 藍／綠／黃三色圓形倍率升級、紅門框薄荷綠轉換櫃跳動箭頭、隨機魔法香料泡泡、10 秒黃金 FEVER 2x
 * - 內建 Google Flow 風格 4 種即時 DJ 氛圍切換 ＋ 一鍵匯入真實 Google Flow Music（.mp3/.wav/.ogg）
 */
(function () {
  const BG_LEFT = -60;
  const BG_RIGHT = 860;
  const BG_WIDTH = BG_RIGHT - BG_LEFT;

  // 預載高畫質 16:9 陽光廚房背景圖（純 Node 測試環境自動回退程序式背景）
  let bgImage = null;
  let bgImageReady = false;
  if (typeof Image !== 'undefined') {
    try {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (img.naturalWidth > 0) {
          bgImage = img;
          bgImageReady = true;
        }
      };
      img.onerror = () => { bgImageReady = false; };
      img.src = 'assets/kitchen_bg_g102.jpg?v=14';
    } catch (_) {
      bgImageReady = false;
    }
  }

  // 離屏酥脆烤皮微質感紋理（256x256，只建立一次省效能）
  let skinPatternCanvas = null;
  function getSkinTextureCanvas() {
    if (skinPatternCanvas) return skinPatternCanvas;
    if (typeof document === 'undefined' || !document.createElement) return null;
    try {
      const cv = document.createElement('canvas');
      cv.width = 160;
      cv.height = 160;
      const g = cv.getContext('2d');
      if (!g) return null;
      let seed = 42102;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      // 柔和烤焙斑點與微氣泡
      for (let i = 0; i < 190; i++) {
        const x = rand() * 160;
        const y = rand() * 160;
        const r = 1.1 + rand() * 3.8;
        g.fillStyle = i % 3 === 0 ? 'rgba(120, 45, 10, 0.24)' : 'rgba(255, 224, 150, 0.20)';
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
      for (let i = 0; i < 65; i++) {
        const x = rand() * 160;
        const y = rand() * 160;
        const rx = 2 + rand() * 7;
        const ry = 1.2 + rand() * 4;
        g.save();
        g.translate(x, y);
        g.rotate(rand() * Math.PI);
        g.fillStyle = 'rgba(154, 52, 18, 0.16)';
        g.beginPath();
        g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      skinPatternCanvas = cv;
      return cv;
    } catch (_) {
      return null;
    }
  }

  // 10 大美食闖關關卡（Lv.1 致敬原版「獲得 $5」，高關卡附合理主廚起步加成）
  const LEVELS = [
    { name: '暖陽小餐桌',   goal: 5,    startCash: 0,   startSlapLv: 1, startCashLv: 1, startTool: 0, heatScale: 1.35, bonusVal: 1.0 },
    { name: '奶油早午餐',   goal: 25,   startCash: 4,   startSlapLv: 1, startCashLv: 1, startTool: 0, heatScale: 1.30, bonusVal: 1.2 },
    { name: '香草迷迭香',   goal: 65,   startCash: 10,  startSlapLv: 2, startCashLv: 1, startTool: 1, heatScale: 1.25, bonusVal: 1.35 },
    { name: '蜂蜜脆皮屋',   goal: 140,  startCash: 20,  startSlapLv: 2, startCashLv: 2, startTool: 1, heatScale: 1.22, bonusVal: 1.55 },
    { name: '夜市炭烤王',   goal: 280,  startCash: 35,  startSlapLv: 3, startCashLv: 2, startTool: 2, heatScale: 1.20, bonusVal: 1.85 },
    { name: '黃金鐵板燒',   goal: 500,  startCash: 60,  startSlapLv: 3, startCashLv: 3, startTool: 2, heatScale: 1.18, bonusVal: 2.2 },
    { name: '星級大主廚',   goal: 860,  startCash: 100, startSlapLv: 4, startCashLv: 3, startTool: 3, heatScale: 1.15, bonusVal: 2.7 },
    { name: '派對烤雞塔',   goal: 1400, startCash: 160, startSlapLv: 4, startCashLv: 4, startTool: 3, heatScale: 1.12, bonusVal: 3.3 },
    { name: '皇家感恩宴',   goal: 2200, startCash: 240, startSlapLv: 5, startCashLv: 4, startTool: 4, heatScale: 1.10, bonusVal: 4.1 },
    { name: '彩虹神雞王',   goal: 3400, startCash: 360, startSlapLv: 6, startCashLv: 5, startTool: 4, heatScale: 1.10, bonusVal: 5.2 }
  ];

  // 6 款第一人稱拍打神具
  const TOOLS = [
    { id: 0, key: '1', icon: '🖐️', name: '小手',   fullName: '柔嫩拍拍手', cost: 0,   power: 1,  heat: 5.5, critBonus: 0.00, accent: '#FBBF24' },
    { id: 1, key: '2', icon: '🐾', name: '肉球',   fullName: '貓咪粉肉球', cost: 12,  power: 3,  heat: 7.0, critBonus: 0.04, accent: '#F472B6' },
    { id: 2, key: '3', icon: '🍳', name: '木鏟',   fullName: '主廚大木鏟', cost: 40,  power: 7,  heat: 9.0, critBonus: 0.06, accent: '#D97706' },
    { id: 3, key: '4', icon: '🥊', name: '火拳',   fullName: '火焰拳擊套', cost: 110, power: 16, heat: 13.5, critBonus: 0.09, accent: '#EF4444' },
    { id: 4, key: '5', icon: '✨', name: '金鍋',   fullName: '黃金平底鍋', cost: 280, power: 36, heat: 16.5, critBonus: 0.14, accent: '#EAB308' },
    { id: 5, key: '6', icon: '🌈', name: '神掌',   fullName: '彩虹星光掌', cost: 680, power: 82, heat: 22.0, critBonus: 0.20, accent: '#8B5CF6' }
  ];

  // 6 段熟度進化表（連續色帶插值）
  const COOK_STAGES = [
    { minTemp: 20,  name: '嫩粉生雞',     mult: 1.0, badge: '#FDA4AF', base: [255, 198, 178], mid: [248, 168, 146], dark: [212, 122, 104], hi: [255, 238, 228] },
    { minTemp: 55,  name: '微溫蜜桃',     mult: 1.2, badge: '#FDBA74', base: [253, 186, 130], mid: [238, 149, 96],  dark: [188, 100, 62],  hi: [255, 232, 198] },
    { minTemp: 95,  name: '奶油金黃',     mult: 1.5, badge: '#FCD34D', base: [245, 173, 74],  mid: [219, 131, 40],  dark: [154, 78, 22],   hi: [255, 232, 162] },
    { minTemp: 135, name: '香酥脆皮',     mult: 1.9, badge: '#F59E0B', base: [222, 132, 42],  mid: [186, 92, 22],   dark: [120, 48, 10],   hi: [255, 214, 128] },
    { minTemp: 175, name: '蜜汁神級烤雞', mult: 2.4, badge: '#EA580C', base: [204, 88, 22],   mid: [162, 54, 12],   dark: [96, 26, 6],     hi: [255, 228, 140] },
    { minTemp: 215, name: '傳說彩虹火雞', mult: 3.0, badge: '#A855F7', base: [234, 152, 34],  mid: [198, 76, 36],   dark: [112, 32, 58],   hi: [255, 248, 196] }
  ];

  // 魔法香料泡泡種類
  const SPICES = [
    { icon: '🧈', name: '魔法奶油', tempAdd: 28, slapMult: 6, color: '#FDE047', ring: '#CA8A04' },
    { icon: '🍯', name: '黃金蜂蜜', tempAdd: 32, slapMult: 8, color: '#FBBF24', ring: '#B45309' },
    { icon: '🌿', name: '鮮採迷迭香', tempAdd: 24, slapMult: 7, color: '#4ADE80', ring: '#15803D' },
    { icon: '🌶️', name: '閃耀火焰椒', tempAdd: 42, slapMult: 9, color: '#FB7185', ring: '#BE123C' }
  ];

  // Flow DJ 4 種氛圍按鈕
  const MOOD_BUTTONS = [
    { id: 'sunny', label: '☀️ 陽光', color: '#F59E0B', speak: '陽光廚房律動' },
    { id: 'lofi',  label: '🧈 奶油', color: '#D97706', speak: '奶油慢板音樂' },
    { id: 'party', label: '🔥 派對', color: '#EF4444', speak: '爆擊派對節奏' },
    { id: 'dream', label: '✨ 星光', color: '#8B5CF6', speak: '夢幻星光旋律' }
  ];

  function lerp(a, b, t) {
    return a + (b - a) * Math.max(0, Math.min(1, t));
  }

  function lerpRGB(c1, c2, t, alpha) {
    const r = Math.round(lerp(c1[0], c2[0], t));
    const g = Math.round(lerp(c1[1], c2[1], t));
    const b = Math.round(lerp(c1[2], c2[2], t));
    return typeof alpha === 'number' ? `rgba(${r},${g},${b},${alpha.toFixed(3)})` : `rgb(${r},${g},${b})`;
  }

  function getCookStageInfo(temp) {
    const clamped = Math.max(20, Math.min(240, temp));
    let idx = 0;
    for (let i = COOK_STAGES.length - 1; i >= 0; i--) {
      if (clamped >= COOK_STAGES[i].minTemp) {
        idx = i;
        break;
      }
    }
    const cur = COOK_STAGES[idx];
    const next = COOK_STAGES[Math.min(COOK_STAGES.length - 1, idx + 1)];
    const span = Math.max(1, next.minTemp - cur.minTemp);
    const localT = idx === COOK_STAGES.length - 1 ? 0 : Math.max(0, Math.min(1, (clamped - cur.minTemp) / span));
    return {
      index: idx,
      stage: cur,
      progress: (clamped - 20) / 220,
      base: lerpRGB(cur.base, next.base, localT),
      mid: lerpRGB(cur.mid, next.mid, localT),
      dark: lerpRGB(cur.dark, next.dark, localT),
      hi: lerpRGB(cur.hi, next.hi, localT)
    };
  }

  function formatMoney(n) {
    const v = Math.max(0, Math.round(Number(n) || 0));
    if (v >= 10000) return `$${(v / 1000).toFixed(1)}k`;
    return `$${v.toLocaleString('en-US')}`;
  }

  function hitRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  // 程序式高畫質陽光廚房備援（圖片尚未載入或離線純邏輯環境使用）
  function drawProceduralKitchenFallback(ctx) {
    const wall = ctx.createLinearGradient(0, 0, 0, 310);
    wall.addColorStop(0, '#F6ECD8');
    wall.addColorStop(1, '#E6D6BC');
    ctx.fillStyle = wall;
    ctx.fillRect(BG_LEFT, 0, BG_WIDTH, 320);

    // 斜頂白木板天花板＋深胡桃木樑
    ctx.fillStyle = '#F7F1E5';
    ctx.beginPath();
    ctx.moveTo(70, 0);
    ctx.lineTo(660, 0);
    ctx.lineTo(290, 165);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5D3A22';
    ctx.lineWidth = 14;
    [[100, 0, 290, 160], [240, 0, 415, 130], [405, 0, 560, 100], [565, 0, 670, 75]].forEach((b) => {
      ctx.beginPath();
      ctx.moveTo(b[0], b[1]);
      ctx.lineTo(b[2], b[3]);
      ctx.stroke();
    });

    // 左側大窗戶
    ctx.fillStyle = '#BAE6FD';
    ctx.fillRect(-30, 36, 120, 230);
    ctx.strokeStyle = '#FFFDF9';
    ctx.lineWidth = 7;
    ctx.strokeRect(-30, 36, 120, 230);

    // 左側石頭壁爐＋山水畫
    ctx.fillStyle = '#8C8175';
    ctx.fillRect(150, 75, 132, 235);
    ctx.fillStyle = '#3F2E21';
    ctx.fillRect(184, 240, 64, 65);
    ctx.fillStyle = '#93C5FD';
    ctx.fillRect(178, 148, 76, 52);
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 4;
    ctx.strokeRect(178, 148, 76, 52);

    // 橘色沙發
    ctx.fillStyle = '#EA7B3C';
    ctx.fillRect(-10, 260, 175, 90);

    // 中央珊瑚紅門框＋薄荷綠轉換櫃
    ctx.fillStyle = '#D65A47';
    ctx.fillRect(402, 135, 118, 172);
    ctx.fillStyle = '#86C9A5';
    ctx.fillRect(422, 176, 62, 128);

    // 右側白色雙門冰箱＋鼠尾草綠櫥櫃
    ctx.fillStyle = '#7C8E6B';
    ctx.fillRect(540, 18, 320, 380);
    ctx.fillStyle = '#F3F4F6';
    ctx.fillRect(544, 126, 128, 220);
    ctx.fillStyle = '#D1D5DB';
    ctx.fillRect(606, 128, 4, 195);

    // 帆船油畫
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(760, 174, 72, 66);
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 4;
    ctx.strokeRect(760, 174, 72, 66);

    // 前景溫暖反光原木中島桌
    const desk = ctx.createLinearGradient(0, 294, 0, 500);
    desk.addColorStop(0, '#BA7632');
    desk.addColorStop(0.28, '#DC9749');
    desk.addColorStop(0.70, '#C57F35');
    desk.addColorStop(1, '#8E531F');
    ctx.fillStyle = desk;
    ctx.beginPath();
    ctx.moveTo(260, 296);
    ctx.lineTo(525, 296);
    ctx.lineTo(BG_RIGHT, 435);
    ctx.lineTo(BG_RIGHT, 500);
    ctx.lineTo(BG_LEFT, 500);
    ctx.lineTo(BG_LEFT, 430);
    ctx.closePath();
    ctx.fill();
  }

  window.registerGame({
    id: 'g102',
    num: 102,
    title: '拍拍魔法烤雞王',
    subtitle: '皮克斯 3D 拍打烤雞賺金幣・Flow 音樂',
    rulesText: '拍打烤雞升溫變金黃酥脆，點綠色轉換櫃賺金幣、升級倍率與 6 款神具，還有 Flow 專屬 DJ 音樂！',
    ageLabel: '全齡適玩',
    bannerGrad: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 55%, #92400e 100%)',
    category: 'arcade',
    ageGroup: '3-12',
    icon: '🍗',
    bgmTrack: 12,
    totalLevels: 10,
    sourceTag: 'Roblox 爆款進化',
    controlsHint: '點擊烤雞或按空白鍵拍打升溫，點綠色轉換櫃或按 C 賺金幣，按 1–6 切換神具！',

    setup(api) {
      const lvIdx = Math.max(0, Math.min(LEVELS.length - 1, (api.level || 1) - 1));
      const lvCfg = LEVELS[lvIdx];

      // 遊戲核心狀態
      let cash = lvCfg.startCash;
      let totalEarned = 0;
      let pendingSlaps = 0;
      let totalSlaps = 0;
      let temp = 24;
      let bestStageIdx = 0;

      // 升級等級（藍：拍打、綠：現金、黃：幸運爆擊）
      let slapLv = lvCfg.startSlapLv;
      let cashLv = lvCfg.startCashLv;
      let luckLv = 1;

      // 拍打神具解鎖與裝備狀態
      const unlockedTools = TOOLS.map((t) => t.id <= lvCfg.startTool);
      let activeToolIdx = lvCfg.startTool;

      // 連擊與黃金 FEVER 時刻
      let combo = 0;
      let comboTimer = 0;
      let feverCharge = 0; // 0..100
      let feverTimer = 0;  // >0 代表啟動中（10 秒 2x）
      let sizzleCooldown = 0;
      let won = false;
      let startTimeSec = 0;

      // 烤雞獨立部位阻尼彈簧物理
      const spring = {
        sx: 1, vx: 0,
        sy: 1, vy: 0,
        rot: 0, vrot: 0,
        jumpY: 0, vjumpY: 0,
        drumRot: 0, vdrum: 0,
        farDrumRot: 0, vfarDrum: 0,
        wingRot: 0, vwing: 0,
        hitFlash: 0,
        slapMarkX: 0, slapMarkY: 0, slapMarkAlpha: 0
      };

      // 第一人稱手臂動畫狀態
      const arm = {
        swing: 0, // 0=待機, 1=擊中瞬間
        swingVel: 0,
        targetX: 392,
        targetY: 325,
        trail: []
      };

      // 粒子系統：蒸氣、油泡、衝擊波環、飛舞金幣、飄浮塵埃、香料泡泡、飄浮數字
      const steams = [];
      const shockwaves = [];
      const flyingCoins = [];
      const floatTexts = [];
      const spiceBubbles = [];
      let spiceSpawnTimer = 4.2;

      const dustMotes = [];
      for (let i = 0; i < 24; i++) {
        dustMotes.push({
          x: -20 + ((i * 73) % 840),
          y: 35 + ((i * 47) % 340),
          r: 1.4 + (i % 4) * 0.65,
          spdX: 5 + (i % 5) * 2.4,
          spdY: -2.2 - (i % 3) * 1.4,
          phase: i * 0.9
        });
      }

      // 轉換櫃彈跳回饋與音樂匯入提示
      let convertBounce = 0;
      let toastMsg = '';
      let toastTimer = 0;
      let hoverId = '';

      // 隱藏檔案選取器（匯入真實 Google Flow Music .mp3/.wav/.ogg）
      let fileInputEl = null;
      if (typeof document !== 'undefined' && document.createElement && document.body) {
        try {
          fileInputEl = document.createElement('input');
          fileInputEl.type = 'file';
          fileInputEl.accept = 'audio/*,.mp3,.wav,.ogg,.m4a';
          fileInputEl.style.display = 'none';
          fileInputEl.setAttribute('aria-hidden', 'true');
          fileInputEl.addEventListener('change', (ev) => {
            const f = ev.target && ev.target.files && ev.target.files[0];
            fileInputEl.value = '';
            if (!f || !window.KidsAudio || !window.KidsAudio.importFlowAudioFile) return;
            window.KidsAudio.importFlowAudioFile(f).then((res) => {
              showToast(`🎵 已套用原聲：${res.name}`);
              api.sfx('upgrade');
            }).catch((err) => {
              showToast(err && err.message ? err.message : '無法讀取音樂檔案');
              api.sfx('wrong');
            });
          });
          document.body.appendChild(fileInputEl);
        } catch (_) {
          fileInputEl = null;
        }
      }

      function showToast(msg) {
        toastMsg = String(msg || '');
        toastTimer = 2.8;
      }

      function safeShake(p) {
        if (typeof api.shake === 'function') api.shake(p);
      }
      function safeFlash(c, a) {
        if (typeof api.flash === 'function') api.flash(c, a);
      }
      function safeHitstop(sec) {
        if (typeof api.hitstop === 'function') api.hitstop(sec);
      }

      // 固定介面按鈕幾何（800x500 安全區內，零重疊、大觸控面積）
      const UI = {
        chickenHit: { cx: 386, cy: 332, rx: 158, ry: 96 },
        cabinetBtn: { x: 400, y: 192, w: 108, h: 34, id: 'convert_cab' },
        upgSlap:    { x: 12,  y: 222, w: 160, h: 48, id: 'upg_slap' },
        upgCash:    { x: 12,  y: 278, w: 160, h: 48, id: 'upg_cash' },
        upgLuck:    { x: 12,  y: 334, w: 160, h: 48, id: 'upg_luck' },
        convertBtn: { x: 12,  y: 440, w: 160, h: 46, id: 'convert_btn' },
        moodRects: [
          { x: 626, y: 198, w: 74, h: 28, id: 'mood_sunny', mood: 'sunny' },
          { x: 706, y: 198, w: 74, h: 28, id: 'mood_lofi',  mood: 'lofi'  },
          { x: 626, y: 232, w: 74, h: 28, id: 'mood_party', mood: 'party' },
          { x: 706, y: 232, w: 74, h: 28, id: 'mood_dream', mood: 'dream' }
        ],
        importBtn:  { x: 626, y: 266, w: 154, h: 28, id: 'flow_import' },
        resetFlowBtn: { x: 748, y: 266, w: 32, h: 28, id: 'flow_reset' },
        toolRects: TOOLS.map((t, i) => ({
          x: 187 + i * 72,
          y: 426,
          w: 66,
          h: 62,
          id: `tool_${i}`,
          toolIdx: i
        }))
      };

      // 數值公式
      function getSlapUpgradeCost() {
        return Math.round(4 * Math.pow(1.65, slapLv - 1));
      }
      function getCashUpgradeCost() {
        return Math.round(5 * Math.pow(1.70, cashLv - 1));
      }
      function getLuckUpgradeCost() {
        return Math.round(7 * Math.pow(1.75, luckLv - 1));
      }
      function getCritChance() {
        const tool = TOOLS[activeToolIdx];
        return Math.min(0.65, 0.10 + (luckLv - 1) * 0.06 + tool.critBonus);
      }
      function getSlapPower() {
        const tool = TOOLS[activeToolIdx];
        const feverMul = feverTimer > 0 ? 2 : 1;
        return Math.max(1, Math.round(tool.power * (1 + (slapLv - 1) * 0.65) * feverMul));
      }
      function getCashMult() {
        return Number((1 + (cashLv - 1) * 0.55).toFixed(2));
      }
      function getConvertValue() {
        if (pendingSlaps <= 0) return 0;
        const stage = getCookStageInfo(temp).stage;
        const feverMul = feverTimer > 0 ? 1.5 : 1.0;
        // 讓 Lv.1 拍約 8～10 下生雞或 5～6 下微溫雞就能換到 $5 體驗爽感
        const raw = (pendingSlaps * 0.55) * stage.mult * getCashMult() * lvCfg.bonusVal * feverMul;
        return Math.max(1, Math.round(raw));
      }

      function addFloatText(x, y, text, color, size) {
        floatTexts.push({
          x: Math.max(90, Math.min(710, x)),
          y: Math.max(76, Math.min(410, y)),
          vy: -62 - Math.random() * 28,
          vx: (Math.random() - 0.5) * 34,
          text: String(text),
          color: color || '#FEF08A',
          size: Math.max(16, Math.round(size || 20)),
          life: 0.92,
          maxLife: 0.92
        });
      }

      function updateScoreAndPrompt() {
        api.setScore(`${formatMoney(totalEarned)}`, formatMoney(lvCfg.goal));
      }

      // 執行一次拍打烤雞
      function doSlap(px, py) {
        if (won) return;
        const tool = TOOLS[activeToolIdx];
        const hitX = typeof px === 'number' ? px : UI.chickenHit.cx + (Math.random() - 0.5) * 90;
        const hitY = typeof py === 'number' ? py : UI.chickenHit.cy + (Math.random() - 0.5) * 40;

        const isCrit = Math.random() < getCritChance();
        const power = getSlapPower() * (isCrit ? 2 : 1);
        pendingSlaps += power;
        totalSlaps += 1;

        // 升溫（FEVER 時升溫更快）
        const prevStageIdx = getCookStageInfo(temp).index;
        const heatGain = tool.heat * lvCfg.heatScale * (isCrit ? 1.45 : 1.0) * (feverTimer > 0 ? 1.45 : 1.0);
        temp = Math.min(240, temp + heatGain);
        const curStage = getCookStageInfo(temp);

        // 連擊與 FEVER 能量
        combo += 1;
        comboTimer = 2.4;
        if (feverTimer <= 0) {
          feverCharge = Math.min(100, feverCharge + (isCrit ? 11 : 6.2));
          if (feverCharge >= 100) {
            feverCharge = 100;
            feverTimer = 10.0;
            api.sfx('fever');
            safeFlash('#FEF08A', 0.22);
            safeShake(4.2);
            api.particles(UI.chickenHit.cx, UI.chickenHit.cy - 20, ['#FDE047', '#FB923C', '#F472B6', '#38BDF8'], 32);
            addFloatText(UI.chickenHit.cx, 188, '🔥 黃金 FEVER！全收益 2x！', '#FEF08A', 24);
            showToast('🔥 黃金 FEVER 時刻啟動 10 秒！');
            if (window.KidsAudio && KidsAudio.setIntensity) KidsAudio.setIntensity(0.95);
          }
        }

        // 獨立部位阻尼彈簧衝量（限制速度與跳躍上限，瘋狂連點也永遠穩穩留在原木中島桌上！）
        const dxNorm = Math.max(-1, Math.min(1, (hitX - UI.chickenHit.cx) / 130));
        const powerKick = isCrit ? 1.32 : 1.0;
        spring.vx = Math.max(-6.5, Math.min(6.5, spring.vx + 3.4 * powerKick));
        spring.vy = Math.max(-6.5, Math.min(6.5, spring.vy - 3.8 * powerKick));
        spring.vrot = Math.max(-4.2, Math.min(4.2, spring.vrot + dxNorm * 2.8 * powerKick));
        spring.vjumpY = Math.max(-195, Math.min(260, Math.min(spring.vjumpY, 0) - 92 * powerKick));
        spring.vdrum = Math.max(-5.5, Math.min(5.5, spring.vdrum + (3.2 + dxNorm * 2.0) * powerKick));
        spring.vfarDrum = Math.max(-5.0, Math.min(5.0, spring.vfarDrum - (2.6 - dxNorm * 1.6) * powerKick));
        spring.vwing = Math.max(-5.5, Math.min(5.5, spring.vwing - (3.6 - dxNorm * 1.8) * powerKick));
        spring.hitFlash = isCrit ? 0.78 : 0.38;
        spring.slapMarkX = Math.max(-72, Math.min(72, hitX - UI.chickenHit.cx));
        spring.slapMarkY = Math.max(-36, Math.min(24, hitY - UI.chickenHit.cy));
        spring.slapMarkAlpha = 0.85;

        // 手臂甩打動畫
        arm.swing = 1.0;
        arm.swingVel = 0;
        arm.targetX = Math.max(280, Math.min(500, hitX));
        arm.targetY = Math.max(270, Math.min(390, hitY));
        arm.trail.push({ x: arm.targetX, y: arm.targetY, life: 0.22, color: tool.accent });

        // 衝擊波環
        shockwaves.push({
          x: hitX,
          y: hitY,
          r: 12,
          maxR: isCrit ? 98 : 62,
          color: isCrit ? '#FDE047' : (feverTimer > 0 ? '#FB923C' : '#FFFFFF'),
          life: 0.28,
          maxLife: 0.28
        });

        // 粒子與蒸氣
        const sparkCols = isCrit
          ? ['#FDE047', '#F59E0B', '#FFFFFF', '#FB7185']
          : (curStage.index >= 5 ? ['#FDE047', '#F472B6', '#38BDF8', '#4ADE80'] : ['#FFFBEB', '#FDBA74', tool.accent]);
        api.particles(hitX, hitY, sparkCols, isCrit ? 18 : 8);

        if (curStage.index >= 1) {
          for (let i = 0; i < (curStage.index >= 3 ? 3 : 1); i++) {
            steams.push({
              x: hitX + (Math.random() - 0.5) * 44,
              y: hitY - 14,
              vx: (Math.random() - 0.5) * 18,
              vy: -36 - Math.random() * 28,
              r: 10 + Math.random() * 12,
              life: 0.95 + Math.random() * 0.4,
              maxLife: 1.35,
              warm: curStage.index >= 4
            });
          }
        }

        // 音效與微震動
        if (isCrit) {
          api.sfx('crit');
          safeShake(4.0);
          safeHitstop(0.022);
          safeFlash('#FEF9C3', 0.14);
          addFloatText(hitX, hitY - 26, `💥 爆擊 +${power}！`, '#FDE047', 24);
        } else {
          api.sfx('slap');
          safeShake(Math.min(2.8, 1.1 + activeToolIdx * 0.3));
          addFloatText(hitX, hitY - 18, `+${power}`, feverTimer > 0 ? '#FDBA74' : '#FFFFFF', 19);
        }

        // 熟度進化慶祝＋滋滋油聲
        if (curStage.index > prevStageIdx) {
          if (curStage.index > bestStageIdx) bestStageIdx = curStage.index;
          if (sizzleCooldown <= 0) {
            api.sfx('sizzle');
            sizzleCooldown = 0.7;
          }
          addFloatText(UI.chickenHit.cx, 232, `✨ ${curStage.stage.name} (${curStage.stage.mult.toFixed(1)}x)！`, '#FDE047', 22);
          api.particles(UI.chickenHit.cx, UI.chickenHit.cy - 28, ['#FDE047', '#FB923C', '#FFFFFF'], 20);
          if (curStage.index === 5) {
            showToast('🌈 烤出傳說彩虹火雞！轉換倍率 3.0x！');
          }
        } else if (curStage.index >= 2 && sizzleCooldown <= 0 && Math.random() < 0.24) {
          api.sfx('sizzle');
          sizzleCooldown = 1.6;
        }
      }

      // 執行轉換現金（致敬綠色轉換櫃！）
      function doConvert() {
        if (won) return;
        if (pendingSlaps <= 0) {
          showToast('先拍拍烤雞累積熱力，再來轉換金幣喔！');
          api.sfx('click');
          return;
        }
        const earned = getConvertValue();
        cash += earned;
        totalEarned += earned;
        pendingSlaps = 0;
        // 轉換後烤雞保留一點餘溫，不會完全冷掉，節奏更爽快
        temp = Math.max(24, temp * 0.42 + 16);
        convertBounce = 1.0;

        api.sfx('cash');
        safeShake(2.6);
        safeFlash('#DCFCE7', 0.14);

        // 拋物線飛舞金幣與鈔票（從烤雞飛向轉換櫃與任務條！）
        const coinCount = Math.min(18, 6 + Math.floor(Math.log2(earned + 1) * 2.5));
        for (let i = 0; i < coinCount; i++) {
          const sx = UI.chickenHit.cx + (Math.random() - 0.5) * 110;
          const sy = UI.chickenHit.cy - 20 + (Math.random() - 0.5) * 40;
          const goCab = i % 2 === 0;
          flyingCoins.push({
            sx, sy,
            tx: goCab ? 454 : 400 + (Math.random() - 0.5) * 140,
            ty: goCab ? 206 : 30,
            arc: 70 + Math.random() * 65,
            t: 0,
            dur: 0.48 + Math.random() * 0.28,
            isBill: i % 3 === 0
          });
        }
        api.particles(454, 206, ['#4ADE80', '#FDE047', '#FFFFFF'], 18);
        addFloatText(454, 176, `💰 +${formatMoney(earned)}！`, '#4ADE80', 25);
        updateScoreAndPrompt();

        // 判斷是否達成關卡目標！
        if (totalEarned >= lvCfg.goal && !won) {
          won = true;
          const elapsedPlay = Math.max(1, startTimeSec);
          const stars = (bestStageIdx >= 2 || elapsedPlay <= 42) ? 3 : 2;
          const stageMsg = bestStageIdx >= 5
            ? `太神啦！你烤出了傳說彩虹火雞，賺到 ${formatMoney(totalEarned)}，是全宇宙最強烤雞王！`
            : `太棒了！你在「${lvCfg.name}」賺到 ${formatMoney(totalEarned)}，烤雞香噴噴又酥脆！`;
          api.setTimeout(() => {}, 10);
          api.winLevel(stars, totalEarned, stageMsg);
        }
      }

      // 購買升級
      function buyUpgrade(kind) {
        if (won) return;
        let cost = 0;
        if (kind === 'slap') cost = getSlapUpgradeCost();
        else if (kind === 'cash') cost = getCashUpgradeCost();
        else cost = getLuckUpgradeCost();

        if (cash < cost) {
          showToast(`還差 ${formatMoney(cost - cash)} 就能升級囉！`);
          api.sfx('wrong');
          return;
        }
        cash -= cost;
        api.sfx('upgrade');
        if (kind === 'slap') {
          slapLv += 1;
          api.particles(92, 246, ['#38BDF8', '#FFFFFF', '#FDE047'], 16);
          addFloatText(140, 238, `👋 拍打 Lv.${slapLv}！`, '#38BDF8', 19);
        } else if (kind === 'cash') {
          cashLv += 1;
          api.particles(92, 302, ['#4ADE80', '#FFFFFF', '#FDE047'], 16);
          addFloatText(140, 294, `💵 現金 ${getCashMult().toFixed(1)}x！`, '#4ADE80', 19);
        } else {
          luckLv += 1;
          api.particles(92, 358, ['#FACC15', '#FFFFFF', '#FB923C'], 16);
          addFloatText(140, 350, `🍀 爆擊 ${Math.round(getCritChance() * 100)}%！`, '#FDE047', 19);
        }
      }

      // 切換或購買拍打神具
      function selectOrBuyTool(idx) {
        if (won || idx < 0 || idx >= TOOLS.length) return;
        const t = TOOLS[idx];
        if (unlockedTools[idx]) {
          activeToolIdx = idx;
          api.sfx('click');
          showToast(`已換上 ${t.icon} ${t.fullName}（+${t.power} 熱力）`);
          return;
        }
        if (cash < t.cost) {
          showToast(`解鎖 ${t.icon} ${t.fullName} 需要 ${formatMoney(t.cost)}！`);
          api.sfx('wrong');
          return;
        }
        cash -= t.cost;
        unlockedTools[idx] = true;
        activeToolIdx = idx;
        api.sfx('upgrade');
        const tr = UI.toolRects[idx];
        api.particles(tr.x + tr.w / 2, tr.y + 18, [t.accent, '#FDE047', '#FFFFFF'], 22);
        addFloatText(tr.x + tr.w / 2, tr.y - 14, `解鎖 ${t.icon} ${t.name}！`, '#FDE047', 20);
        showToast(`🎉 解鎖 ${t.icon} ${t.fullName}！`);
      }

      // 切換 Flow 音樂氛圍
      function switchFlowMood(moodId, label) {
        if (window.KidsAudio) {
          if (typeof KidsAudio.switchTrack === 'function') {
            const st = KidsAudio.getStationInfo ? KidsAudio.getStationInfo() : null;
            if (!st || st.index !== 12) KidsAudio.switchTrack(12);
          }
          if (typeof KidsAudio.setFlowMood === 'function') {
            KidsAudio.setFlowMood(moodId);
          }
        }
        api.sfx('click');
        showToast(`🎵 Flow 氛圍：${label}`);
      }

      // 互動提示與初始分數
      api.setPrompt(
        `第 ${api.level} 關「${lvCfg.name}」：拍打烤雞升溫變金黃，再點綠色轉換賺到 ${formatMoney(lvCfg.goal)}！`,
        false
      );
      updateScoreAndPrompt();

      // 供自動化實機驗證查詢狀態（唯讀，離開遊戲自動清除）
      if (typeof window !== 'undefined') {
        window.__G102_DEBUG__ = {
          getState() {
            const cs = getCookStageInfo(temp);
            const flowInfo = (window.KidsAudio && KidsAudio.getCustomFlowInfo) ? KidsAudio.getCustomFlowInfo() : { mood: 'sunny', hasCustom: false };
            return {
              level: api.level,
              goal: lvCfg.goal,
              cash,
              totalEarned,
              pendingSlaps,
              totalSlaps,
              temp: Number(temp.toFixed(1)),
              stageIndex: cs.index,
              stageName: cs.stage.name,
              stageMult: cs.stage.mult,
              slapLv,
              cashLv,
              luckLv,
              activeToolIdx,
              unlockedCount: unlockedTools.filter(Boolean).length,
              feverCharge: Number(feverCharge.toFixed(1)),
              feverTimer: Number(feverTimer.toFixed(1)),
              combo,
              won,
              bgImageReady,
              flowMood: flowInfo.mood,
              hasCustomFlow: flowInfo.hasCustom
            };
          }
        };
      }

      api.onCleanup(() => {
        if (fileInputEl && fileInputEl.parentNode) {
          try { fileInputEl.parentNode.removeChild(fileInputEl); } catch (_) {}
        }
        fileInputEl = null;
        if (typeof window !== 'undefined' && window.__G102_DEBUG__) {
          delete window.__G102_DEBUG__;
        }
      });

      // ==================== 指標與鍵盤事件 ====================
      function handleHitAt(px, py) {
        if (won) return;

        // 1. 先檢查魔法香料泡泡
        for (let i = spiceBubbles.length - 1; i >= 0; i--) {
          const b = spiceBubbles[i];
          const dx = px - b.x;
          const dy = py - b.y;
          if (dx * dx + dy * dy <= (b.r + 12) * (b.r + 12)) {
            const sp = b.spice;
            spiceBubbles.splice(i, 1);
            temp = Math.min(240, temp + sp.tempAdd);
            const gain = Math.max(2, getSlapPower() * sp.slapMult);
            pendingSlaps += gain;
            feverCharge = Math.min(100, feverCharge + 18);
            api.sfx('magic');
            api.sfx('sizzle');
            api.particles(b.x, b.y, [sp.color, '#FFFFFF', '#FDE047'], 24);
            addFloatText(b.x, b.y - 12, `${sp.icon} +${sp.tempAdd}°C / +${gain}！`, sp.color, 21);
            showToast(`✨ 撒上${sp.name}！烤雞瞬間香噴噴！`);
            return;
          }
        }

        // 2. 轉換按鈕（左下與中央遠景綠櫃）
        if (hitRect(px, py, UI.convertBtn) || hitRect(px, py, UI.cabinetBtn)) {
          doConvert();
          return;
        }

        // 3. 左側三顆升級徽章
        if (hitRect(px, py, UI.upgSlap)) { buyUpgrade('slap'); return; }
        if (hitRect(px, py, UI.upgCash)) { buyUpgrade('cash'); return; }
        if (hitRect(px, py, UI.upgLuck)) { buyUpgrade('luck'); return; }

        // 4. 底部 6 款拍打神具快捷列
        for (let i = 0; i < UI.toolRects.length; i++) {
          if (hitRect(px, py, UI.toolRects[i])) {
            selectOrBuyTool(i);
            return;
          }
        }

        // 5. 右側 Flow 音樂 DJ 氛圍與匯入按鈕
        for (let i = 0; i < UI.moodRects.length; i++) {
          const mr = UI.moodRects[i];
          if (hitRect(px, py, mr)) {
            const mb = MOOD_BUTTONS[i];
            switchFlowMood(mr.mood, mb.label);
            return;
          }
        }
        const customInfo = (window.KidsAudio && KidsAudio.getCustomFlowInfo) ? KidsAudio.getCustomFlowInfo() : null;
        if (customInfo && customInfo.hasCustom && hitRect(px, py, UI.resetFlowBtn)) {
          if (window.KidsAudio && KidsAudio.clearCustomFlowAudio) {
            window.KidsAudio.clearCustomFlowAudio().then(() => {
              showToast('↩️ 已切回內建 16 小節 Flow 律動');
              api.sfx('click');
            });
          }
          return;
        }
        if (hitRect(px, py, UI.importBtn)) {
          api.sfx('click');
          if (fileInputEl) {
            try { fileInputEl.click(); } catch (_) {}
          } else {
            showToast('請在瀏覽器開啟以匯入 MP3 音樂檔');
          }
          return;
        }

        // 6. 拍打烤雞（放寬點擊範圍，包含整個中島桌中央，讓小朋友超好點！）
        const dx = (px - UI.chickenHit.cx) / (UI.chickenHit.rx + 42);
        const dy = (py - UI.chickenHit.cy) / (UI.chickenHit.ry + 36);
        if (dx * dx + dy * dy <= 1.0 || (px > 180 && px < 610 && py > 230 && py < 424)) {
          doSlap(px, py);
        }
      }

      api.onPointerDown((px, py) => handleHitAt(px, py));
      api.onPointerMove((px, py) => {
        hoverId = '';
        if (hitRect(px, py, UI.convertBtn)) hoverId = 'convert_btn';
        else if (hitRect(px, py, UI.cabinetBtn)) hoverId = 'convert_cab';
        else if (hitRect(px, py, UI.upgSlap)) hoverId = 'upg_slap';
        else if (hitRect(px, py, UI.upgCash)) hoverId = 'upg_cash';
        else if (hitRect(px, py, UI.upgLuck)) hoverId = 'upg_luck';
        else if (hitRect(px, py, UI.importBtn)) hoverId = 'flow_import';
        else {
          for (let i = 0; i < UI.toolRects.length; i++) {
            if (hitRect(px, py, UI.toolRects[i])) { hoverId = UI.toolRects[i].id; break; }
          }
          if (!hoverId) {
            for (let i = 0; i < UI.moodRects.length; i++) {
              if (hitRect(px, py, UI.moodRects[i])) { hoverId = UI.moodRects[i].id; break; }
            }
          }
        }
      });

      api.onKeyDown((key) => {
        if (won) return;
        if (key === ' ' || key === 'Enter') {
          doSlap();
        } else if (key === 'c' || key === 'C') {
          doConvert();
        } else if (key >= '1' && key <= '6') {
          selectOrBuyTool(Number(key) - 1);
        }
      });

      // ==================== 物理與粒子更新 ====================
      api.onUpdate((dt) => {
        startTimeSec += dt;
        if (sizzleCooldown > 0) sizzleCooldown = Math.max(0, sizzleCooldown - dt);
        if (toastTimer > 0) toastTimer = Math.max(0, toastTimer - dt);
        if (convertBounce > 0) convertBounce = Math.max(0, convertBounce - dt * 3.8);

        // 連擊與 FEVER 倒數
        if (comboTimer > 0) {
          comboTimer -= dt;
          if (comboTimer <= 0) combo = 0;
        }
        if (feverTimer > 0) {
          feverTimer = Math.max(0, feverTimer - dt);
          feverCharge = (feverTimer / 10.0) * 100;
          if (feverTimer <= 0 && window.KidsAudio && KidsAudio.setIntensity) {
            KidsAudio.setIntensity(0.28);
          }
        } else if (combo === 0 && feverCharge > 0) {
          feverCharge = Math.max(0, feverCharge - dt * 3.5);
        }

        // 烤雞溫和散熱（讓熱度有生命力，但不至於掉太快造成挫折）
        if (temp > 24 && comboTimer <= 0.6) {
          const coolRate = temp > 160 ? 3.2 : 1.6;
          temp = Math.max(24, temp - coolRate * dt);
        }

        // 阻尼彈簧物理（Q 彈果凍感）
        const k = 155;
        const damp = Math.exp(-11.5 * dt);
        spring.vx = (spring.vx + (1 - spring.sx) * k * dt) * damp;
        spring.vy = (spring.vy + (1 - spring.sy) * k * dt) * damp;
        spring.sx = Math.max(0.76, Math.min(1.28, spring.sx + spring.vx * dt));
        spring.sy = Math.max(0.74, Math.min(1.26, spring.sy + spring.vy * dt));

        spring.vrot = (spring.vrot - spring.rot * 130 * dt) * damp;
        spring.rot = Math.max(-0.22, Math.min(0.22, spring.rot + spring.vrot * dt));

        spring.vjumpY += 1280 * dt;
        spring.jumpY += spring.vjumpY * dt;
        if (spring.jumpY < -30) {
          spring.jumpY = -30;
          if (spring.vjumpY < 0) spring.vjumpY = 0;
        }
        if (spring.jumpY > 0) {
          spring.jumpY = 0;
          spring.vjumpY = -spring.vjumpY * 0.22;
          if (Math.abs(spring.vjumpY) < 12) spring.vjumpY = 0;
        }

        const pDamp = Math.exp(-9.0 * dt);
        spring.vdrum = (spring.vdrum - spring.drumRot * 110 * dt) * pDamp;
        spring.drumRot = Math.max(-0.35, Math.min(0.35, spring.drumRot + spring.vdrum * dt));
        spring.vfarDrum = (spring.vfarDrum - spring.farDrumRot * 105 * dt) * pDamp;
        spring.farDrumRot = Math.max(-0.32, Math.min(0.32, spring.farDrumRot + spring.vfarDrum * dt));
        spring.vwing = (spring.vwing - spring.wingRot * 120 * dt) * pDamp;
        spring.wingRot = Math.max(-0.42, Math.min(0.42, spring.wingRot + spring.vwing * dt));

        if (spring.hitFlash > 0) spring.hitFlash = Math.max(0, spring.hitFlash - dt * 4.5);
        if (spring.slapMarkAlpha > 0) spring.slapMarkAlpha = Math.max(0, spring.slapMarkAlpha - dt * 2.1);

        // 第一人稱手臂回彈
        if (arm.swing > 0) {
          arm.swing = Math.max(0, arm.swing - dt * 6.8);
        }
        for (let i = arm.trail.length - 1; i >= 0; i--) {
          arm.trail[i].life -= dt;
          if (arm.trail[i].life <= 0) arm.trail.splice(i, 1);
        }

        // 熱雞自動上升細絲蒸氣
        if (temp >= 65 && Math.random() < dt * (2.5 + (temp - 65) / 28)) {
          steams.push({
            x: UI.chickenHit.cx + (Math.random() - 0.5) * 165,
            y: UI.chickenHit.cy - 28 + (Math.random() - 0.5) * 26,
            vx: (Math.random() - 0.5) * 14,
            vy: -26 - Math.random() * 24,
            r: 8 + Math.random() * 12,
            life: 1.0 + Math.random() * 0.5,
            maxLife: 1.5,
            warm: temp >= 175
          });
        }
        for (let i = steams.length - 1; i >= 0; i--) {
          const s = steams[i];
          s.x += (s.vx + Math.sin(startTimeSec * 3.5 + i) * 12) * dt;
          s.y += s.vy * dt;
          s.r += 11 * dt;
          s.life -= dt;
          if (s.life <= 0) steams.splice(i, 1);
        }

        // 衝擊波環
        for (let i = shockwaves.length - 1; i >= 0; i--) {
          const w = shockwaves[i];
          w.life -= dt;
          if (w.life <= 0) shockwaves.splice(i, 1);
        }

        // 飛舞金幣
        for (let i = flyingCoins.length - 1; i >= 0; i--) {
          const c = flyingCoins[i];
          c.t += dt / c.dur;
          if (c.t >= 1) flyingCoins.splice(i, 1);
        }

        // 飄浮文字
        for (let i = floatTexts.length - 1; i >= 0; i--) {
          const ft = floatTexts[i];
          ft.x += ft.vx * dt;
          ft.y += ft.vy * dt;
          ft.vy *= Math.exp(-2.8 * dt);
          ft.life -= dt;
          if (ft.life <= 0) floatTexts.splice(i, 1);
        }

        // 漂浮陽光金塵
        for (let i = 0; i < dustMotes.length; i++) {
          const d = dustMotes[i];
          d.x += d.spdX * dt;
          d.y += d.spdY * dt;
          if (d.x > 840) d.x = -30;
          if (d.y < 15) d.y = 370;
        }

        // 隨機魔法香料泡泡（嚴格避開中央轉換櫃 x: 382..526，視覺絕不重疊）
        spiceSpawnTimer -= dt;
        if (spiceSpawnTimer <= 0 && spiceBubbles.length < 2) {
          spiceSpawnTimer = 6.0 + Math.random() * 4.5;
          const sp = SPICES[Math.floor(Math.random() * SPICES.length)];
          const useLeft = spiceBubbles.length === 0 ? (Math.random() < 0.65) : (spiceBubbles[0].x > 400);
          const bx = useLeft ? (218 + Math.random() * 112) : (542 + Math.random() * 34);
          const by = 136 + Math.random() * 54;
          spiceBubbles.push({
            x: bx,
            y: by,
            baseY: by,
            r: 24,
            phase: Math.random() * Math.PI * 2,
            life: 7.5,
            spice: sp
          });
        }
        for (let i = spiceBubbles.length - 1; i >= 0; i--) {
          const b = spiceBubbles[i];
          b.phase += dt * 3.0;
          b.y = b.baseY + Math.sin(b.phase) * 9;
          b.life -= dt;
          if (b.life <= 0) spiceBubbles.splice(i, 1);
        }
      });

      // ==================== 繪製超精緻多層 3D 光影烤雞 ====================
      function drawFrenchFrill(ctx, x, y, rot) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        // 白色法式烤雞紙褲腳（Paper Frill）
        ctx.fillStyle = '#FFFDF9';
        ctx.strokeStyle = '#E5E7EB';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-10, -10);
        ctx.lineTo(14, -18);
        ctx.lineTo(10, -9);
        ctx.lineTo(18, -5);
        ctx.lineTo(11, 0);
        ctx.lineTo(18, 6);
        ctx.lineTo(10, 10);
        ctx.lineTo(14, 18);
        ctx.lineTo(-10, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 金色束帶
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(-10, -10, 5, 20);
        ctx.restore();
      }

      function drawDrumstick(ctx, cook, isFront, showFrill) {
        // 骨頭端
        ctx.save();
        const boneGrad = ctx.createLinearGradient(-74, -8, -42, 10);
        boneGrad.addColorStop(0, '#FFF8EE');
        boneGrad.addColorStop(1, '#E7D5BC');
        ctx.fillStyle = boneGrad;
        ctx.strokeStyle = '#9C7A56';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-40, -6);
        ctx.lineTo(-76, -9);
        ctx.arc(-81, -4, 7, -Math.PI * 0.6, Math.PI * 0.45, true);
        ctx.arc(-81, 5, 7, -Math.PI * 0.35, Math.PI * 0.65, true);
        ctx.lineTo(-40, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 熟後戴上法式紙褲腳！
        if (showFrill) {
          drawFrenchFrill(ctx, -80, 0, Math.PI);
        }

        // 飽滿雞腿肉（皮克斯 3D 多段徑向柔光漸層）
        const dg = ctx.createRadialGradient(12, -16, 4, 6, 4, 60);
        dg.addColorStop(0, cook.hi);
        dg.addColorStop(0.24, cook.base);
        dg.addColorStop(0.72, cook.mid);
        dg.addColorStop(1, cook.dark);
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.moveTo(-48, -7);
        ctx.bezierCurveTo(-26, -24, 18, -36, 48, -19);
        ctx.bezierCurveTo(68, -6, 66, 23, 36, 31);
        ctx.bezierCurveTo(4, 38, -28, 20, -48, 7);
        ctx.closePath();
        ctx.fill();

        // 烤皮質感紋理也覆蓋雞腿
        const legTex = getSkinTextureCanvas();
        if (legTex && cook.progress > 0.16) {
          ctx.save();
          ctx.clip();
          ctx.globalAlpha = Math.min(0.55, (cook.progress - 0.16) * 0.78);
          ctx.drawImage(legTex, -56, -42, 128, 84);
          ctx.restore();
        }

        // 極柔和環境遮蔽邊緣（不用生硬粗黑框）
        ctx.strokeStyle = isFront ? 'rgba(92, 34, 14, 0.24)' : 'rgba(92, 34, 14, 0.18)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // 窗戶暖光鏡面高光
        ctx.fillStyle = cook.index >= 4 ? 'rgba(255, 248, 210, 0.54)' : 'rgba(255, 248, 236, 0.36)';
        ctx.beginPath();
        ctx.ellipse(10, -14, 24, 7.5, -0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      function drawGarnish(ctx, cookIndex, elapsed) {
        if (cookIndex < 2) return;
        ctx.save();
        // 迷迭香綠葉（熟度 >= 2）
        const sprigs = cookIndex >= 3
          ? [[-96, 54, -0.28], [98, 50, 0.36], [-18, -58, -0.14]]
          : [[94, 52, 0.32]];
        sprigs.forEach(([sx, sy, rot]) => {
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(rot);
          ctx.strokeStyle = '#15803D';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(-18, 0);
          ctx.lineTo(18, 0);
          ctx.stroke();
          ctx.fillStyle = '#22C55E';
          for (let i = -12; i <= 14; i += 6) {
            ctx.beginPath();
            ctx.ellipse(i, -5, 4.5, 2.1, -0.6, 0, Math.PI * 2);
            ctx.ellipse(i - 1, 5, 4.5, 2.1, 0.6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });

        // 黃檸檬片＋鮮紅小番茄（熟度 >= 3）
        if (cookIndex >= 3) {
          [[-120, 44, -0.18], [116, 40, 0.22]].forEach(([lx, ly, rot]) => {
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(rot);
            ctx.fillStyle = '#EAB308';
            ctx.beginPath();
            ctx.ellipse(0, 0, 21, 11.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FEF9C3';
            ctx.beginPath();
            ctx.ellipse(0, 0, 17, 8.6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FDE047';
            ctx.beginPath();
            ctx.ellipse(0, 0, 13.5, 6.4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          });
          // 亮澤烤小番茄
          [[-74, 54], [76, 52], [126, 26]].forEach(([tx, ty]) => {
            const tg = ctx.createRadialGradient(tx - 3, ty - 3, 1.5, tx, ty, 9);
            tg.addColorStop(0, '#FCA5A5');
            tg.addColorStop(0.35, '#EF4444');
            tg.addColorStop(1, '#991B1B');
            ctx.fillStyle = tg;
            ctx.beginPath();
            ctx.arc(tx, ty, 8.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.72)';
            ctx.beginPath();
            ctx.arc(tx - 3, ty - 3, 2.2, 0, Math.PI * 2);
            ctx.fill();
          });
        }

        // 蜜汁／彩虹烤雞星芒（熟度 >= 4）
        if (cookIndex >= 4) {
          const pts = [[-52, -48], [32, -56], [88, -14], [-86, -8]];
          pts.forEach(([px, py], i) => {
            const pulse = 0.55 + 0.45 * Math.sin(elapsed * 5.4 + i * 1.6);
            const r = (cookIndex >= 5 ? 11 : 8) * pulse;
            ctx.save();
            ctx.translate(px, py);
            ctx.fillStyle = cookIndex >= 5 ? (i % 2 === 0 ? '#FEF08A' : '#F0ABFC') : '#FEF9C3';
            ctx.beginPath();
            ctx.moveTo(0, -r);
            ctx.lineTo(r * 0.28, -r * 0.28);
            ctx.lineTo(r, 0);
            ctx.lineTo(r * 0.28, r * 0.28);
            ctx.lineTo(0, r);
            ctx.lineTo(-r * 0.28, r * 0.28);
            ctx.lineTo(-r, 0);
            ctx.lineTo(-r * 0.28, -r * 0.28);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          });
        }
        ctx.restore();
      }

      function drawChicken3D(ctx, elapsed) {
        const cook = getCookStageInfo(temp);
        const cx = UI.chickenHit.cx;
        const baseY = UI.chickenHit.cy + 14;
        const breath = Math.sin(elapsed * 2.6) * 0.012;
        const liftFactor = Math.max(0.72, 1 + spring.jumpY / 160);

        // 1. 傳說彩虹火雞／FEVER 底部聖光光環
        if (cook.index >= 5 || feverTimer > 0) {
          ctx.save();
          ctx.translate(cx, baseY - 12);
          const auraR = 178 + Math.sin(elapsed * 6) * 10;
          const aura = ctx.createRadialGradient(0, 0, 42, 0, 0, auraR);
          if (cook.index >= 5) {
            const hue = Math.round((elapsed * 95) % 360);
            aura.addColorStop(0, `hsla(${hue}, 95%, 72%, 0.42)`);
            aura.addColorStop(0.55, `hsla(${(hue + 90) % 360}, 95%, 65%, 0.16)`);
            aura.addColorStop(1, 'rgba(255,255,255,0)');
          } else {
            aura.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
            aura.addColorStop(0.6, 'rgba(251, 146, 60, 0.15)');
            aura.addColorStop(1, 'rgba(251, 146, 60, 0)');
          }
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(0, 0, auraR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 2. 原木桌面暖色鏡面倒影
        ctx.save();
        ctx.globalAlpha = 0.20 * liftFactor;
        const refl = ctx.createRadialGradient(cx, baseY + 62, 10, cx, baseY + 62, 148 * liftFactor);
        refl.addColorStop(0, cook.mid);
        refl.addColorStop(0.7, cook.dark);
        refl.addColorStop(1, 'rgba(130, 70, 20, 0)');
        ctx.fillStyle = refl;
        ctx.beginPath();
        ctx.ellipse(cx + 6, baseY + 64, 146 * spring.sx * liftFactor, 30 * liftFactor, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 3. 雙層真實接觸陰影（柔散外影 + 深色 Ambient Occlusion）
        ctx.save();
        const sh = ctx.createRadialGradient(cx + 8, baseY + 46, 20, cx + 8, baseY + 46, 152 * liftFactor);
        sh.addColorStop(0, 'rgba(62, 28, 8, 0.56)');
        sh.addColorStop(0.62, 'rgba(62, 28, 8, 0.26)');
        sh.addColorStop(1, 'rgba(62, 28, 8, 0)');
        ctx.fillStyle = sh;
        ctx.beginPath();
        ctx.ellipse(cx + 8, baseY + 46, 152 * spring.sx * liftFactor, 34 * liftFactor, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 4. 烤雞本體變形空間（含彈跳與果凍壓扁回彈）
        ctx.save();
        ctx.translate(cx, baseY + 26 + spring.jumpY);
        ctx.rotate(spring.rot);
        ctx.scale(spring.sx + breath, spring.sy - breath);
        ctx.translate(0, -34);

        const showFrill = cook.index >= 3;

        // (a) 遠端雞腿（明顯伸向左後方，展現胖嘟嘟 3/4 整雞輪廓！）
        ctx.save();
        ctx.translate(-58, -16);
        ctx.rotate(-0.46 + spring.farDrumRot);
        ctx.scale(0.86, 0.82);
        drawDrumstick(ctx, cook, false, showFrill);
        ctx.restore();

        // (b) 遠端小雞翅
        ctx.save();
        ctx.translate(64, -36);
        ctx.rotate(0.26 - spring.wingRot * 0.5);
        ctx.fillStyle = cook.dark;
        ctx.beginPath();
        ctx.ellipse(0, 0, 30, 14, 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // (c) 主體大雞胸＆圓潤身體（高擬真皮克斯 3D 雙峰胸脯曲線，移除生硬橫線）
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-104, 16);
        ctx.bezierCurveTo(-110, -28, -68, -64, -10, -68);
        ctx.bezierCurveTo(22, -70, 44, -76, 74, -56);
        ctx.bezierCurveTo(108, -34, 126, -8, 120, 22);
        ctx.bezierCurveTo(114, 52, 68, 62, 4, 60);
        ctx.bezierCurveTo(-60, 58, -98, 44, -104, 16);
        ctx.closePath();

        // 3D 雙光源著色（左上方暖陽主光 + 右下方桌面反光次表面散射）
        const bodyGrad = ctx.createRadialGradient(-22, -38, 12, 8, 2, 148);
        bodyGrad.addColorStop(0, cook.hi);
        bodyGrad.addColorStop(0.24, cook.base);
        bodyGrad.addColorStop(0.68, cook.mid);
        bodyGrad.addColorStop(1, cook.dark);
        ctx.fillStyle = bodyGrad;
        ctx.fill();

        // 疊加離屏酥脆烤皮紋理（生雞也帶極微柔霧皮感，熟度越高越酥脆！）
        const tex = getSkinTextureCanvas();
        if (tex) {
          ctx.save();
          ctx.clip();
          ctx.globalAlpha = 0.08 + Math.min(0.62, Math.max(0, cook.progress - 0.12) * 0.84);
          ctx.drawImage(tex, -125, -84, 260, 160);
          // 蜜汁烤焙頂部微焦漸層
          if (cook.index >= 2) {
            const roastTop = ctx.createRadialGradient(8, -50, 8, 6, -34, 98);
            roastTop.addColorStop(0, `rgba(124, 45, 18, ${(cook.index >= 4 ? 0.42 : 0.24).toFixed(2)})`);
            roastTop.addColorStop(1, 'rgba(124, 45, 18, 0)');
            ctx.fillStyle = roastTop;
            ctx.fillRect(-125, -84, 260, 160);
          }
          // 彩虹火雞流動極光光澤
          if (cook.index >= 5) {
            const hue = Math.round((elapsed * 110) % 360);
            const irid = ctx.createLinearGradient(-110, -76, 120, 60);
            irid.addColorStop(0, `hsla(${hue}, 95%, 72%, 0.30)`);
            irid.addColorStop(0.5, `hsla(${(hue + 110) % 360}, 95%, 68%, 0.24)`);
            irid.addColorStop(1, `hsla(${(hue + 220) % 360}, 95%, 68%, 0.30)`);
            ctx.fillStyle = irid;
            ctx.fillRect(-125, -84, 260, 160);
          }
          ctx.restore();
        }

        // 右下原木桌面暖橘反射邊光（Subsurface Bounce Light）＋ 雞腿／雞翅接觸遮蔽陰影（AO）
        ctx.save();
        ctx.clip();
        const rim = ctx.createLinearGradient(0, 24, 0, 66);
        rim.addColorStop(0, 'rgba(255, 200, 120, 0)');
        rim.addColorStop(1, 'rgba(255, 210, 140, 0.38)');
        ctx.fillStyle = rim;
        ctx.fillRect(-115, 24, 245, 44);

        // 柔和雞胸體積陰影（無生硬線條，立體度飆升！）
        const breastAO = ctx.createRadialGradient(-24, 34, 8, -24, 34, 62);
        breastAO.addColorStop(0, 'rgba(110, 38, 14, 0.30)');
        breastAO.addColorStop(1, 'rgba(110, 38, 14, 0)');
        ctx.fillStyle = breastAO;
        ctx.fillRect(-100, -10, 160, 80);

        const wingAO = ctx.createRadialGradient(58, 24, 6, 58, 24, 46);
        wingAO.addColorStop(0, 'rgba(110, 38, 14, 0.26)');
        wingAO.addColorStop(1, 'rgba(110, 38, 14, 0)');
        ctx.fillStyle = wingAO;
        ctx.fillRect(10, -15, 110, 80);

        // 兩處柔和皮克斯柔光箱高光（胸脯主高光＋肩峰次高光）
        ctx.fillStyle = cook.index >= 4 ? 'rgba(255, 250, 224, 0.56)' : 'rgba(255, 252, 244, 0.38)';
        ctx.beginPath();
        ctx.ellipse(-18, -36, 48, 17, -0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(54, -40, 24, 10, 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
        ctx.beginPath();
        ctx.ellipse(-34, -42, 16, 5.5, -0.20, 0, Math.PI * 2);
        ctx.fill();

        // 拍打瞬間暖白受擊高光
        if (spring.hitFlash > 0.01) {
          ctx.fillStyle = `rgba(255, 250, 220, ${(spring.hitFlash * 0.40).toFixed(3)})`;
          ctx.fillRect(-125, -84, 260, 160);
        }

        // 俏皮淡紅手掌拍印殘留
        if (spring.slapMarkAlpha > 0.02) {
          ctx.save();
          ctx.translate(spring.slapMarkX, spring.slapMarkY);
          ctx.globalAlpha = spring.slapMarkAlpha * 0.42;
          ctx.fillStyle = '#E11D48';
          ctx.beginPath();
          ctx.ellipse(0, 4, 14, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          for (let f = -1.5; f <= 1.5; f += 1) {
            ctx.beginPath();
            ctx.ellipse(f * 7.5, -10 + Math.abs(f) * 2.2, 3.4, 8, f * 0.16, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        ctx.restore();

        // 極柔和外輪廓
        ctx.strokeStyle = 'rgba(105, 42, 18, 0.22)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();

        // (d) 右側香草塞料小細節（不畫生硬紅橢圓）
        if (cook.index >= 2) {
          ctx.save();
          ctx.translate(115, 16);
          ctx.fillStyle = '#16A34A';
          ctx.beginPath();
          ctx.ellipse(4, -4, 9, 4.5, -0.45, 0, Math.PI * 2);
          ctx.ellipse(6, 4, 8, 4, 0.38, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // (e) 近端飽滿大雞腿（獨立彈簧晃動！）
        ctx.save();
        ctx.translate(-32, 26);
        ctx.rotate(0.14 + spring.drumRot);
        drawDrumstick(ctx, cook, true, showFrill);
        ctx.restore();

        // (f) 近端雙節立體折疊雞翅（自然貼合側身，不再像浮蛋！）
        ctx.save();
        ctx.translate(58, 12);
        ctx.rotate(-0.08 + spring.wingRot);
        const wg = ctx.createRadialGradient(-2, -10, 4, 2, 4, 46);
        wg.addColorStop(0, cook.hi);
        wg.addColorStop(0.32, cook.base);
        wg.addColorStop(0.80, cook.mid);
        wg.addColorStop(1, cook.dark);
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.moveTo(-26, -12);
        ctx.bezierCurveTo(-4, -26, 26, -18, 40, 2);
        ctx.bezierCurveTo(46, 12, 34, 24, 18, 22);
        ctx.bezierCurveTo(2, 20, -14, 10, -28, 16);
        ctx.bezierCurveTo(-36, 18, -42, 6, -26, -12);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(92, 34, 14, 0.22)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 250, 238, 0.34)';
        ctx.beginPath();
        ctx.ellipse(4, -8, 18, 5.5, 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // (g) 迷迭香、黃檸檬片與星芒
        drawGarnish(ctx, cook.index, elapsed);

        ctx.restore();
      }

      // ==================== 繪製第一人稱 3D 手臂與 6 款拍打神具 ====================
      function drawFirstPersonArm(ctx, elapsed) {
        const tool = TOOLS[activeToolIdx];
        const sw = arm.swing; // 1=剛擊中, 0=待機
        const ease = sw * sw;
        const idleY = Math.sin(elapsed * 3.1) * 5;
        const idleRot = Math.sin(elapsed * 2.2) * 0.03;

        // 揮拍殘影（彩虹神掌／火焰拳套超炫！）
        for (let i = 0; i < arm.trail.length; i++) {
          const tr = arm.trail[i];
          const a = Math.max(0, tr.life / 0.22);
          ctx.save();
          ctx.globalAlpha = a * 0.38;
          ctx.strokeStyle = activeToolIdx === 5 ? `hsl(${(elapsed * 360 + i * 70) % 360}, 95%, 65%)` : tr.color;
          ctx.lineWidth = 14 * a;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(640, 390);
          ctx.quadraticCurveTo(560, 280, tr.x, tr.y);
          ctx.stroke();
          ctx.restore();
        }

        const restX = 636;
        const restY = 392 + idleY;
        const px = lerp(restX, arm.targetX + 34, ease);
        const py = lerp(restY, arm.targetY - 12, ease) - Math.sin(sw * Math.PI) * 34;
        const rot = lerp(-0.18 + idleRot, -0.78, ease);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);

        // 白色立體袖子（致敬 Roblox 第一人稱手臂，但升級皮克斯柔和光影！）
        const sleeveG = ctx.createLinearGradient(25, -24, 145, 58);
        sleeveG.addColorStop(0, '#FFFFFF');
        sleeveG.addColorStop(0.55, '#E2E8F0');
        sleeveG.addColorStop(1, '#94A3B8');
        ctx.fillStyle = sleeveG;
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.38)';
        ctx.lineWidth = 2.6;
        api.draw.roundRect(ctx, 18, -22, 165, 62, 24, sleeveG, 'rgba(51,65,85,0.35)', 2.4);
        // 深藍水手袖口飾條（小彩蛋！）
        api.draw.roundRect(ctx, 26, -21, 14, 60, 4, '#1E293B');

        // 依裝備神具繪製前端道具
        if (activeToolIdx === 0) {
          // [1] 柔嫩拍拍手
          const skinG = ctx.createRadialGradient(-14, 0, 5, -6, 6, 46);
          skinG.addColorStop(0, '#FFE4D0');
          skinG.addColorStop(0.7, '#FBC8A8');
          skinG.addColorStop(1, '#E29E7A');
          ctx.fillStyle = skinG;
          ctx.strokeStyle = 'rgba(120, 62, 38, 0.36)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(-10, 8, 34, 24, -0.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // 四隻圓潤手指
          for (let f = 0; f < 4; f++) {
            const fy = -10 + f * 12;
            const fl = (f === 1 || f === 2) ? 34 : 26;
            api.draw.roundRect(ctx, -28 - fl * 0.78, fy - 6, fl, 12, 6, skinG, 'rgba(120,62,38,0.34)', 1.8);
          }
          // 大拇指
          api.draw.roundRect(ctx, -22, -28, 16, 26, 8, skinG, 'rgba(120,62,38,0.34)', 1.8);
        } else if (activeToolIdx === 1) {
          // [2] 貓咪粉肉球
          const furG = ctx.createRadialGradient(-16, 4, 6, -10, 8, 46);
          furG.addColorStop(0, '#FFFFFF');
          furG.addColorStop(0.75, '#FDF2F8');
          furG.addColorStop(1, '#FBCFE8');
          ctx.fillStyle = furG;
          ctx.beginPath();
          ctx.ellipse(-14, 8, 38, 30, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#EC4899';
          ctx.lineWidth = 2.6;
          ctx.stroke();
          ctx.fillStyle = '#F472B6';
          ctx.beginPath();
          ctx.ellipse(-10, 10, 14, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          [[-32, -8], [-38, 4], [-36, 17], [-26, 25]].forEach(([bx, by]) => {
            ctx.beginPath();
            ctx.arc(bx, by, 6.2, 0, Math.PI * 2);
            ctx.fill();
          });
        } else if (activeToolIdx === 2) {
          // [3] 主廚大木鏟
          api.draw.roundRect(ctx, -38, -2, 68, 18, 8, '#B45309', '#78350F', 2.2);
          api.draw.roundRect(ctx, -96, -24, 64, 62, 16, '#F59E0B', '#92400E', 2.6);
          ctx.fillStyle = '#78350F';
          for (let s = -12; s <= 16; s += 12) {
            api.draw.roundRect(ctx, -82, s, 36, 5, 2.5, '#92400E');
          }
        } else if (activeToolIdx === 3) {
          // [4] 火焰拳擊套
          const g = ctx.createRadialGradient(-24, -4, 8, -16, 8, 48);
          g.addColorStop(0, '#FDE047');
          g.addColorStop(0.32, '#EF4444');
          g.addColorStop(1, '#991B1B');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(-20, 8, 44, 34, -0.05, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#7F1D1D';
          ctx.lineWidth = 2.8;
          ctx.stroke();
          api.draw.roundRect(ctx, 8, -20, 18, 56, 7, '#FACC15', '#B45309', 2);
          api.draw.text(ctx, '🔥', -22, 8, 28, '#FEF08A', 'center');
        } else if (activeToolIdx === 4) {
          // [5] 黃金平底鍋
          api.draw.roundRect(ctx, -28, -2, 62, 18, 8, '#78350F', '#451A03', 2.2);
          const panG = ctx.createRadialGradient(-68, -6, 10, -64, 8, 52);
          panG.addColorStop(0, '#FEF9C3');
          panG.addColorStop(0.35, '#FACC15');
          panG.addColorStop(0.82, '#CA8A04');
          panG.addColorStop(1, '#854D0E');
          ctx.fillStyle = panG;
          ctx.beginPath();
          ctx.ellipse(-66, 8, 48, 40, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#713F12';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.65)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(-66, 8, 35, 28, 0, -2.4, -0.8);
          ctx.stroke();
        } else {
          // [6] 彩虹星光掌
          const hue = Math.round((elapsed * 180) % 360);
          const rg = ctx.createLinearGradient(-72, -26, 20, 38);
          rg.addColorStop(0, `hsl(${hue}, 95%, 68%)`);
          rg.addColorStop(0.5, `hsl(${(hue + 110) % 360}, 95%, 68%)`);
          rg.addColorStop(1, `hsl(${(hue + 220) % 360}, 95%, 68%)`);
          ctx.fillStyle = rg;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(-12, 8, 38, 28, -0.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          for (let f = 0; f < 4; f++) {
            const fy = -11 + f * 13;
            api.draw.roundRect(ctx, -60, fy - 6, 38, 13, 6.5, rg, '#FFFFFF', 2);
          }
          api.draw.roundRect(ctx, -24, -32, 18, 28, 9, rg, '#FFFFFF', 2);
          api.draw.text(ctx, '✨', -14, 8, 22, '#FFFFFF', 'center');
        }

        ctx.restore();
      }

      // ==================== 主渲染迴圈（全幅 16:9 零黑邊） ====================
      api.onRender((ctx, elapsed) => {
        // 1. 滿版 16:9 高畫質陽光廚房背景（含輕微超繪避免螢幕震動露邊）
        if (bgImageReady && bgImage) {
          ctx.drawImage(bgImage, BG_LEFT, -10, BG_WIDTH, 518);
        } else {
          drawProceduralKitchenFallback(ctx);
        }

        // 2. 動態環境光影：壁爐閃爍橘光 ＋ 左窗斜射體積陽光 ＋ 金色漂浮微塵
        ctx.save();
        const firePulse = 0.24 + 0.08 * Math.sin(elapsed * 7.3) + 0.04 * Math.cos(elapsed * 13.1);
        const fireG = ctx.createRadialGradient(218, 286, 4, 218, 286, 68);
        fireG.addColorStop(0, `rgba(255, 168, 52, ${(firePulse * 1.4).toFixed(3)})`);
        fireG.addColorStop(0.5, `rgba(249, 115, 22, ${(firePulse * 0.6).toFixed(3)})`);
        fireG.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = fireG;
        ctx.beginPath();
        ctx.arc(218, 286, 68, 0, Math.PI * 2);
        ctx.fill();

        // 體積陽光光束（柔和呼吸）
        const rayAlpha = 0.11 + 0.03 * Math.sin(elapsed * 1.4);
        const rayG = ctx.createLinearGradient(-20, 40, 460, 420);
        rayG.addColorStop(0, `rgba(255, 250, 214, ${(rayAlpha * 1.6).toFixed(3)})`);
        rayG.addColorStop(0.6, `rgba(255, 244, 194, ${(rayAlpha * 0.65).toFixed(3)})`);
        rayG.addColorStop(1, 'rgba(255, 244, 194, 0)');
        ctx.fillStyle = rayG;
        ctx.beginPath();
        ctx.moveTo(-45, 25);
        ctx.lineTo(105, 55);
        ctx.lineTo(540, 435);
        ctx.lineTo(145, 455);
        ctx.closePath();
        ctx.fill();

        // 黃金 FEVER 全場暖金氛圍微光
        if (feverTimer > 0) {
          const fa = 0.12 + 0.05 * Math.sin(elapsed * 9);
          ctx.fillStyle = `rgba(254, 240, 138, ${fa.toFixed(3)})`;
          ctx.fillRect(BG_LEFT, 0, BG_WIDTH, 500);
        }

        // 陽光漂浮微塵
        for (let i = 0; i < dustMotes.length; i++) {
          const d = dustMotes[i];
          const a = 0.22 + 0.22 * Math.sin(elapsed * 2.4 + d.phase);
          ctx.fillStyle = `rgba(255, 251, 224, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // 3. 中央紅門框薄荷綠轉換櫃：致敬 Roblox 跳動黃色倒三角箭頭 ＋ 可點擊亮綠轉換牌
        const convVal = getConvertValue();
        const arrowBob = Math.sin(elapsed * 5.2) * 7 - convertBounce * 10;
        ctx.save();
        ctx.translate(454, 158 + arrowBob);
        ctx.fillStyle = '#FDE047';
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-18, -14);
        ctx.lineTo(18, -14);
        ctx.lineTo(0, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        const cab = UI.cabinetBtn;
        const cabReady = convVal > 0;
        const cabHover = hoverId === 'convert_cab';
        const cabCol = cabReady ? (cabHover ? '#16A34A' : '#22C55E') : 'rgba(15, 23, 42, 0.72)';
        api.draw.roundRect(ctx, cab.x, cab.y - (cabHover ? 2 : 0), cab.w, cab.h, 12, cabCol, cabReady ? '#FEF08A' : 'rgba(255,255,255,0.45)', cabReady ? 2.6 : 1.6);
        api.draw.text(ctx, cabReady ? `轉換 +${formatMoney(convVal)}` : '轉換櫃 $', cab.x + cab.w / 2, cab.y + cab.h / 2 - (cabHover ? 2 : 0), 15, '#FFFFFF', 'center', '#14532D', 3);

        // 4. 烤雞蒸氣（烤雞後方一層＋前方一層）
        for (let i = 0; i < steams.length; i++) {
          const s = steams[i];
          const a = Math.max(0, (s.life / s.maxLife) * 0.34);
          ctx.save();
          ctx.fillStyle = s.warm ? `rgba(255, 237, 190, ${a.toFixed(3)})` : `rgba(255, 255, 255, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, Math.max(2, s.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 5. 超精緻多層 3D 光影彈跳烤雞
        drawChicken3D(ctx, elapsed);

        // 6. 拍打衝擊波環
        for (let i = 0; i < shockwaves.length; i++) {
          const w = shockwaves[i];
          const p = 1 - w.life / w.maxLife;
          const r = Math.max(2, lerp(w.r, w.maxR, p));
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p) * 0.85;
          ctx.strokeStyle = w.color;
          ctx.lineWidth = Math.max(1.5, 6 * (1 - p));
          ctx.beginPath();
          ctx.arc(w.x, w.y, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 7. 第一人稱手臂與裝備神具
        drawFirstPersonArm(ctx, elapsed);

        // 8. 魔法香料泡泡（飄浮在烤雞上方，點破瞬間加溫！）
        for (let i = 0; i < spiceBubbles.length; i++) {
          const b = spiceBubbles[i];
          const fade = b.life < 1.2 ? b.life / 1.2 : 1;
          ctx.save();
          ctx.globalAlpha = Math.max(0.15, fade);
          const bg = ctx.createRadialGradient(b.x - 8, b.y - 8, 4, b.x, b.y, b.r);
          bg.addColorStop(0, '#FFFFFF');
          bg.addColorStop(0.55, b.spice.color);
          bg.addColorStop(1, b.spice.ring);
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.6;
          ctx.stroke();
          api.draw.text(ctx, b.spice.icon, b.x, b.y + 1, 24, '#FFFFFF', 'center');
          api.draw.text(ctx, '點我加香', b.x, b.y + b.r + 13, 14, '#FEF08A', 'center', '#451A03', 3);
          ctx.restore();
        }

        // 9. 飛舞拋物線金幣＆鈔票（純向量 3D 金幣，零破圖）
        for (let i = 0; i < flyingCoins.length; i++) {
          const c = flyingCoins[i];
          const x = lerp(c.sx, c.tx, c.t);
          const y = lerp(c.sy, c.ty, c.t) - Math.sin(c.t * Math.PI) * c.arc;
          if (c.isBill) {
            api.draw.text(ctx, '💵', x, y, 22, '#FFFFFF', 'center');
          } else {
            ctx.save();
            ctx.translate(x, y);
            ctx.fillStyle = '#FACC15';
            ctx.strokeStyle = '#92400E';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.ellipse(0, 0, 11 * Math.max(0.35, Math.abs(Math.cos(elapsed * 12 + i))), 11, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#FEF9C3';
            ctx.beginPath();
            ctx.arc(-2, -3, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // 10. 飄浮得分／爆擊／熟度進化文字（全部 >= 16 護眼大字！）
        for (let i = 0; i < floatTexts.length; i++) {
          const ft = floatTexts[i];
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
          api.draw.text(ctx, ft.text, ft.x, ft.y, ft.size, ft.color, 'center', '#1E1B4B', 4.5);
          ctx.restore();
        }

        // ==================== HUD 介面（全部邏輯字級 >= 14！） ====================
        // (A) 頂部中央黃字任務條（忠實致敬參考照片！）
        const goalProg = Math.max(0, Math.min(1, totalEarned / Math.max(1, lvCfg.goal)));
        api.draw.roundRect(ctx, 98, 10, 604, 48, 20, 'rgba(30, 20, 12, 0.72)', feverTimer > 0 ? '#FDE047' : 'rgba(253, 224, 71, 0.72)', 2.4);
        const taskStr = `獲得 ${formatMoney(lvCfg.goal)}：拍打烤雞，然後轉換 (${formatMoney(totalEarned)}/${formatMoney(lvCfg.goal)})`;
        api.draw.text(ctx, taskStr, 400, 28, 18, '#FDE047', 'center', '#1C1917', 4.5);
        api.draw.roundRect(ctx, 130, 44, 540, 9, 4.5, 'rgba(255,255,255,0.22)');
        if (goalProg > 0) {
          const barG = ctx.createLinearGradient(130, 0, 670, 0);
          barG.addColorStop(0, '#4ADE80');
          barG.addColorStop(1, '#FACC15');
          api.draw.roundRect(ctx, 130, 44, Math.max(10, 540 * goalProg), 9, 4.5, barG);
        }

        // (B) 左上角：持有現金 ＋ 黃金 FEVER 能量條
        api.draw.roundRect(ctx, 12, 66, 160, 82, 16, 'rgba(24, 24, 36, 0.78)', feverTimer > 0 ? '#FDE047' : 'rgba(255,255,255,0.28)', 2.2);
        api.draw.text(ctx, `💵 現金 ${formatMoney(cash)}`, 24, 88, 16, '#4ADE80', 'left', '#052E16', 3);
        const feverLabel = feverTimer > 0
          ? `🔥 狂熱 ${Math.ceil(feverTimer)}秒 2x`
          : (combo >= 2 ? `⚡ ${combo} 連擊！` : '🔥 狂熱能量');
        api.draw.text(ctx, feverLabel, 24, 114, 14, feverTimer > 0 ? '#FDE047' : '#FDBA74', 'left');
        api.draw.roundRect(ctx, 22, 128, 140, 12, 6, 'rgba(255,255,255,0.18)');
        if (feverCharge > 1) {
          const fg = ctx.createLinearGradient(22, 0, 162, 0);
          fg.addColorStop(0, '#FB923C');
          fg.addColorStop(1, '#FDE047');
          api.draw.roundRect(ctx, 22, 128, Math.max(8, 140 * (feverCharge / 100)), 12, 6, fg);
        }

        // (C) 左側 3 顆圓形升級徽章（忠實致敬原版左下藍／綠／黃！）
        const upgrades = [
          { rect: UI.upgSlap, col: '#2563EB', ring: '#93C5FD', icon: '👋', title: `拍打 +${getSlapPower()}`, cost: getSlapUpgradeCost() },
          { rect: UI.upgCash, col: '#16A34A', ring: '#86EFAC', icon: '💵', title: `現金 ${getCashMult().toFixed(1)}x`, cost: getCashUpgradeCost() },
          { rect: UI.upgLuck, col: '#CA8A04', ring: '#FEF08A', icon: '🍀', title: `幸運 ${Math.round(getCritChance() * 100)}%`, cost: getLuckUpgradeCost() }
        ];
        upgrades.forEach((u) => {
          const canBuy = cash >= u.cost;
          const isHov = hoverId === u.rect.id;
          const r = u.rect;
          const dy = isHov ? -2 : 0;
          const pulseBorder = canBuy ? '#FDE047' : 'rgba(255,255,255,0.32)';
          api.draw.roundRect(ctx, r.x, r.y + dy, r.w, r.h, 16, 'rgba(22, 24, 34, 0.82)', pulseBorder, canBuy ? 2.6 : 1.6);
          // 左側圓形彩色徽章
          ctx.save();
          ctx.fillStyle = u.col;
          ctx.strokeStyle = u.ring;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(r.x + 24, r.y + r.h / 2 + dy, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          api.draw.text(ctx, u.icon, r.x + 24, r.y + r.h / 2 + dy + 1, 17, '#FFFFFF', 'center');
          api.draw.text(ctx, u.title, r.x + 48, r.y + 16 + dy, 14, '#FFFFFF', 'left');
          api.draw.text(ctx, canBuy ? `升 ${formatMoney(u.cost)}` : formatMoney(u.cost), r.x + 48, r.y + 34 + dy, 14, canBuy ? '#FDE047' : '#CBD5E1', 'left');
        });

        // (D) 左下角拍打計數器（致敬 👋 42）＋ 大顆轉換按鈕
        api.draw.roundRect(ctx, 12, 392, 160, 40, 14, 'rgba(24, 24, 36, 0.82)', '#FBBF24', 2);
        api.draw.text(ctx, `👋 ${pendingSlaps.toLocaleString('en-US')}`, 92, 412, 20, '#FDE047', 'center', '#1C1917', 3.5);

        const cb = UI.convertBtn;
        const cbHover = hoverId === 'convert_btn';
        const cbPulse = convVal > 0 ? Math.sin(elapsed * 6) * 1.5 : 0;
        api.draw.pillButton(
          ctx,
          cb.x,
          cb.y - cbPulse,
          cb.w,
          cb.h,
          convVal > 0 ? `💰 轉換 +${formatMoney(convVal)}` : '💰 轉換 $0',
          convVal > 0 ? '#16A34A' : '#475569',
          '#FFFFFF',
          cbHover
        );

        // (E) 右上角：3D 烤雞溫度熟度計
        const cook = getCookStageInfo(temp);
        api.draw.roundRect(ctx, 616, 66, 172, 92, 16, 'rgba(34, 20, 14, 0.82)', cook.stage.badge, 2.4);
        api.draw.text(ctx, `🌡️ ${Math.round(temp)}°C`, 630, 88, 18, '#FEF08A', 'left');
        api.draw.text(ctx, `${cook.stage.mult.toFixed(1)}x`, 776, 88, 16, '#4ADE80', 'right');
        api.draw.text(ctx, cook.stage.name, 702, 114, 15, cook.stage.badge, 'center');
        api.draw.roundRect(ctx, 628, 131, 148, 14, 7, 'rgba(255,255,255,0.18)');
        const tg = ctx.createLinearGradient(628, 0, 776, 0);
        tg.addColorStop(0, '#FDA4AF');
        tg.addColorStop(0.45, '#FACC15');
        tg.addColorStop(0.8, '#EA580C');
        tg.addColorStop(1, '#A855F7');
        api.draw.roundRect(ctx, 628, 131, Math.max(10, 148 * cook.progress), 14, 7, tg);

        // (F) 右側：Google Flow 風格音樂 DJ 氛圍切換器 ＋ 一鍵匯入 MP3
        const curFlowInfo = (window.KidsAudio && KidsAudio.getCustomFlowInfo) ? KidsAudio.getCustomFlowInfo() : { mood: 'sunny', hasCustom: false, name: '' };
        const curMood = curFlowInfo.mood || 'sunny';
        api.draw.roundRect(ctx, 616, 166, 172, 138, 16, 'rgba(26, 20, 48, 0.84)', 'rgba(192, 132, 252, 0.78)', 2.2);
        api.draw.text(ctx, '🎵 Flow 音樂', 702, 183, 14, '#F5D0FE', 'center');

        for (let i = 0; i < UI.moodRects.length; i++) {
          const mr = UI.moodRects[i];
          const mb = MOOD_BUTTONS[i];
          const isAct = curMood === mr.mood;
          const isHov = hoverId === mr.id;
          api.draw.roundRect(
            ctx, mr.x, mr.y - (isHov ? 1.5 : 0), mr.w, mr.h, 10,
            isAct ? mb.color : 'rgba(255,255,255,0.12)',
            isAct ? '#FEF08A' : 'rgba(255,255,255,0.28)',
            isAct ? 2.2 : 1.2
          );
          api.draw.text(ctx, mb.label, mr.x + mr.w / 2, mr.y + mr.h / 2 - (isHov ? 1.5 : 0), 14, '#FFFFFF', 'center');
        }

        const ib = UI.importBtn;
        if (curFlowInfo.hasCustom) {
          api.draw.roundRect(ctx, ib.x, ib.y, 118, ib.h, 10, '#0D9488', '#99F6E4', 1.8);
          api.draw.text(ctx, '🎶 換原聲檔', ib.x + 59, ib.y + ib.h / 2, 14, '#FFFFFF', 'center');
          const rb = UI.resetFlowBtn;
          api.draw.roundRect(ctx, rb.x, rb.y, rb.w, rb.h, 10, '#475569', '#CBD5E1', 1.5);
          api.draw.text(ctx, '↩', rb.x + rb.w / 2, rb.y + rb.h / 2, 15, '#FFFFFF', 'center');
        } else {
          api.draw.roundRect(ctx, ib.x, ib.y, ib.w, ib.h, 10, hoverId === 'flow_import' ? '#7C3AED' : '#6D28D9', '#DDD6FE', 1.8);
          api.draw.text(ctx, '📂 匯入 MP3', ib.x + ib.w / 2, ib.y + ib.h / 2, 14, '#FFFFFF', 'center');
        }

        // (G) 底部中央：6 款拍打神具快捷列（致敬參考圖 [1] 拍打！）
        for (let i = 0; i < TOOLS.length; i++) {
          const t = TOOLS[i];
          const r = UI.toolRects[i];
          const unlocked = unlockedTools[i];
          const equipped = activeToolIdx === i;
          const canUnlock = !unlocked && cash >= t.cost;
          const isHov = hoverId === r.id;
          const dy = (equipped ? -4 : 0) + (isHov ? -2 : 0);

          const bgCol = equipped
            ? 'rgba(250, 204, 21, 0.94)'
            : (unlocked ? 'rgba(24, 28, 42, 0.84)' : (canUnlock ? 'rgba(22, 101, 52, 0.88)' : 'rgba(24, 24, 32, 0.68)'));
          const brCol = equipped
            ? '#FFFFFF'
            : (canUnlock ? '#4ADE80' : (unlocked ? 'rgba(255,255,255,0.45)' : 'rgba(148,163,184,0.35)'));

          api.draw.roundRect(ctx, r.x, r.y + dy, r.w, r.h, 14, bgCol, brCol, equipped ? 3 : 1.8);
          // 左上角快捷鍵數字（14px 護眼保底）
          api.draw.text(ctx, t.key, r.x + 12, r.y + 13 + dy, 14, equipped ? '#451A03' : '#CBD5E1', 'center');
          // 工具圖示柔和亮底圓墊（讓貓咪肉球等深色 emoji 在暗底一樣清晰可愛！）
          ctx.save();
          ctx.fillStyle = equipped ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.22)';
          ctx.beginPath();
          ctx.arc(r.x + r.w / 2 + 4, r.y + 24 + dy, 15, 0, Math.PI * 2);
          ctx.fill();
          if (!unlocked && !canUnlock) ctx.globalAlpha = 0.80;
          api.draw.text(ctx, t.icon, r.x + r.w / 2 + 4, r.y + 25 + dy, 22, '#FFFFFF', 'center');
          ctx.restore();
          // 底部名稱或價格
          const subLabel = unlocked ? t.name : formatMoney(t.cost);
          const subColor = equipped ? '#451A03' : (unlocked ? '#FFFFFF' : (canUnlock ? '#FEF08A' : '#CBD5E1'));
          api.draw.text(ctx, subLabel, r.x + r.w / 2, r.y + 50 + dy, 14, subColor, 'center');
        }

        // (H) 新手溫柔引導（開局尚未拍過時提示點烤雞，與轉換櫃保持清爽間距）
        if (totalSlaps === 0 && !won) {
          const hintY = 248 + Math.sin(elapsed * 4.2) * 4;
          api.draw.roundRect(ctx, 214, hintY - 16, 228, 32, 16, 'rgba(30, 20, 12, 0.80)', '#FDE047', 2);
          api.draw.text(ctx, '👆 點烤雞瘋狂拍打吧！', 328, hintY, 16, '#FDE047', 'center');
        }

        // (I) 頂部提示吐司
        if (toastTimer > 0 && toastMsg) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, toastTimer * 1.6);
          api.draw.roundRect(ctx, 206, 66, 388, 34, 17, 'rgba(15, 23, 42, 0.88)', '#FDE047', 2);
          api.draw.text(ctx, toastMsg, 400, 83, 15, '#FEF9C3', 'center');
          ctx.restore();
        }
      });
    }
  });
})();
