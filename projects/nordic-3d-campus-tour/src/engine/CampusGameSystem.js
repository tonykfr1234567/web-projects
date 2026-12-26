import * as THREE from 'three';
import { VIEW_MODES } from './constants.js';
import { getOutdoorGroundY, isPointBlockedOutdoor } from './StreetViewSystem.js';

const FLOOR_Y_5F = 19.2;
const EYE_OFFSET_5F = 1.48;
const EYE_OFFSET_1F = 1.58;
const WALLET_STORAGE_PREFIX = 'campus_mc_game_wallet_v10_';

/**
 * 麥塊方塊道具商店型錄（支援賺金幣購買、穿戴裝備與即時施放互動！）
 */
export const SHOP_ITEMS = [
  {
    id: 'wooden_foam_sword',
    slot: 'weapon',
    icon: '🗡️',
    name: '木質泡棉方塊劍',
    fullName: '🗡️ 木質泡棉方塊劍',
    shortName: '木質泡棉劍',
    price: 0,
    defaultOwned: true,
    usable: false,
    badgeColor: '#d97706',
    description: '免費新手好夥伴！軟綿綿又安全，能敲開半空中的問號幸運方塊，還能跟方塊小夥伴歡樂擊退比武！',
    desc: '免費新手好夥伴！軟綿綿又安全，能敲開半空中的問號幸運方塊，還能跟方塊小夥伴歡樂擊退比武！',
    statsLabel: '攻擊距離 2.7m｜歡樂擊退 1.0×',
    effect: '攻擊距離 2.7m｜歡樂擊退 1.0×',
  },
  {
    id: 'foam_diamond_sword',
    slot: 'weapon',
    icon: '💎',
    name: '鑽石泡棉神劍',
    fullName: '💎 鑽石泡棉神劍',
    shortName: '鑽石泡棉神劍',
    price: 80,
    defaultOwned: false,
    usable: false,
    badgeColor: '#06b6d4',
    description: '閃耀青藍光芒的傳說級泡棉神劍！揮劍範圍更大、擊退彈飛力 1.6 倍，每次揮擊都會爆出彩虹方塊星星！',
    desc: '閃耀青藍光芒的傳說級泡棉神劍！揮劍範圍更大、擊退彈飛力 1.6 倍，每次揮擊都會爆出彩虹方塊星星！',
    statsLabel: '攻擊距離 3.6m｜擊退彈飛 1.6×｜彩虹星芒',
    effect: '攻擊距離 3.6m｜擊退彈飛 1.6×｜彩虹星芒',
  },
  {
    id: 'turbo_boots',
    slot: 'boots',
    icon: '👟',
    name: '渦輪閃電加速靴',
    fullName: '👟 渦輪閃電加速靴',
    shortName: '渦輪加速靴',
    price: 100,
    defaultOwned: false,
    usable: false,
    badgeColor: '#eab308',
    description: '穿上立刻腳底生風！常駐走路與奔跑速度提升 +35%，搭配路上閃電方塊更能體驗極速飆風！',
    desc: '穿上立刻腳底生風！常駐走路與奔跑速度提升 +35%，搭配路上閃電方塊更能體驗極速飆風！',
    statsLabel: '常駐移速 +35%',
    effect: '常駐移速 +35%',
  },
  {
    id: 'slime_boots',
    slot: 'boots',
    icon: '🚀',
    name: '史萊姆彈簧靴',
    fullName: '🚀 史萊姆彈簧靴',
    shortName: '史萊姆彈簧靴',
    price: 100,
    defaultOwned: false,
    usable: false,
    badgeColor: '#22c55e',
    description: '鞋底裝滿超彈力翠綠史萊姆方塊！常駐跳躍高度提升 +40%，跳草方塊跑酷輕鬆過關！',
    desc: '鞋底裝滿超彈力翠綠史萊姆方塊！常駐跳躍高度提升 +40%，跳草方塊跑酷輕鬆過關！',
    statsLabel: '常駐跳躍 +40%',
    effect: '常駐跳躍 +40%',
  },
  {
    id: 'firework_wand',
    slot: 'weapon',
    icon: '🎆',
    name: '繽紛煙火魔杖',
    fullName: '🎆 繽紛煙火魔杖',
    shortName: '繽紛煙火魔杖',
    price: 120,
    defaultOwned: false,
    usable: true,
    badgeColor: '#ec4899',
    description: '裝備後揮動或在商店點擊「施放」，立刻在 3D 天空與園區炸開五彩繽紛的立體體素煙火秀！',
    desc: '裝備後揮動或在商店點擊「施放」，立刻在 3D 天空與園區炸開五彩繽紛的立體體素煙火秀！',
    statsLabel: '隨時施放 3D 體素煙火秀',
    effect: '隨時施放 3D 體素煙火秀',
  },
  {
    id: 'kpop_spotlight',
    slot: 'spotlight',
    icon: '🪩',
    name: 'K-Pop 巨星霓虹舞台',
    fullName: '🪩 K-Pop 巨星霓虹舞台',
    shortName: 'K-Pop 霓虹舞台',
    price: 150,
    defaultOwned: false,
    usable: false,
    badgeColor: '#a855f7',
    description: '跳江南騎馬舞、APT. 或偶像熱舞時，腳下自動展開七彩霓虹舞台並飄落漫天方塊彩紙，召集小夥伴一起伴舞！',
    desc: '跳江南騎馬舞、APT. 或偶像熱舞時，腳下自動展開七彩霓虹舞台並飄落漫天方塊彩紙，召集小夥伴一起伴舞！',
    statsLabel: '跳舞展開霓虹舞台＋漫天彩紙',
    effect: '跳舞展開霓虹舞台＋漫天彩紙',
  },
  {
    id: 'golden_crown',
    slot: 'crown',
    icon: '👑',
    name: '麥塊黃金國王皇冠',
    fullName: '👑 麥塊黃金國王皇冠',
    shortName: '黃金國王皇冠',
    price: 200,
    defaultOwned: false,
    usable: false,
    badgeColor: '#f59e0b',
    description: '戴在頭頂閃閃發光的像素黃金皇冠！內建超級金幣磁鐵，自動吸金幣與綠寶石範圍擴大 2.5 倍！',
    desc: '戴在頭頂閃閃發光的像素黃金皇冠！內建超級金幣磁鐵，自動吸金幣與綠寶石範圍擴大 2.5 倍！',
    statsLabel: '自動吸金幣範圍 2.5×（4.5 公尺）',
    effect: '自動吸金幣範圍 2.5×（4.5 公尺）',
  },
];

/**
 * 五大園區趣味麥塊闖關挑戰（全座標皆經 1F 戶外障礙與 5F 室內碰撞嚴格驗證 100% 暢通零卡牆）
 */
export const GAME_STAGES = [
  {
    id: 'stage_1f_pond_parkour',
    order: 1,
    icon: '🌳',
    title: '關卡 1｜水岸麥塊草方塊跑酷尋寶',
    fullTitle: '🌳 關卡 1｜水岸麥塊草方塊跑酷尋寶',
    shortTitle: '水岸草方塊跑酷',
    subtitle: '1F 西南水岸木棧道 → 湖畔浮空草方塊階梯 → 黃金信標',
    description:
      '從西南水岸木棧道出發，踩著寬敞好跳的麥塊草方塊階梯與翠綠史萊姆彈跳墊一路飛躍湖畔，收集 12 枚跑酷金幣並抵達終點黃金信標台！',
    mode: VIEW_MODES.STREET_1F,
    spawn: {
      mode: VIEW_MODES.STREET_1F,
      pos: [-54.2, getOutdoorGroundY(-54.2, 27.0) + EYE_OFFSET_1F, 27.0],
      footY: getOutdoorGroundY(-54.2, 27.0),
      yaw: 1.56,
      pitch: -0.04,
    },
    timeLimitSec: 120,
    rewardCoins: 120,
    targetCount: 12,
    targetUnit: '枚跑酷金幣',
    starThresholds: [48, 78, 120],
    controlsHint: '按「⬆️ 跳躍」踏上草方塊與史萊姆彈跳墊，收齊 12 枚金幣摸到終點黃金信標即可過關！',
  },
  {
    id: 'stage_1f_turbo_rush',
    order: 2,
    icon: '⚡',
    title: '關卡 2｜創新大道閃電衝刺金幣賽',
    fullTitle: '⚡ 關卡 2｜創新大道閃電衝刺金幣賽',
    shortTitle: '創新大道閃電賽',
    subtitle: '1F 正門斑馬線路口 → 創新大道大道 → 南側森林羅盤廣場',
    description:
      '在 75 秒內沿著寬敞大馬路與南側森林公園狂吃閃電加速方塊，一口氣穿越 8 道發光麥塊方塊拱門衝向終點！',
    mode: VIEW_MODES.STREET_1F,
    spawn: {
      mode: VIEW_MODES.STREET_1F,
      pos: [-10.5, getOutdoorGroundY(-10.5, 44.2) + EYE_OFFSET_1F, 44.2],
      footY: getOutdoorGroundY(-10.5, 44.2),
      yaw: -1.57,
      pitch: -0.02,
    },
    timeLimitSec: 75,
    rewardCoins: 150,
    targetCount: 8,
    targetUnit: '道發光拱門',
    starThresholds: [32, 50, 75],
    controlsHint: '跟著金色光圈與閃電方塊一路衝刺，依序穿過 8 道發光方塊拱門！',
  },
  {
    id: 'stage_5f_crouch_maze',
    order: 3,
    icon: '🏢',
    title: '關卡 3｜5F 總部蹲跳特工能量搜查',
    fullTitle: '🏢 關卡 3｜5F 總部蹲跳特工能量搜查',
    shortTitle: '5F 蹲跳特工搜查',
    subtitle: '5F 2C 迎賓交誼廳 → 西翼主走廊特工光束陣 → 2E 研發走道',
    description:
      '化身小小方塊特工！遇到低矮紅石光束門按「⬇️ 蹲下」潛行鑽過、遇到泡棉方塊矮欄按「⬆️ 跳躍」跨過，收集 10 顆 Wi-Fi 7 能量核心！',
    mode: VIEW_MODES.WALK,
    spawn: {
      mode: VIEW_MODES.WALK,
      pos: [-17.2, FLOOR_Y_5F + EYE_OFFSET_5F, 14.0],
      footY: FLOOR_Y_5F,
      yaw: -0.25,
      pitch: -0.04,
    },
    timeLimitSec: 110,
    rewardCoins: 160,
    targetCount: 10,
    targetUnit: '顆 Wi-Fi 7 能量核心',
    starThresholds: [42, 70, 110],
    controlsHint: '紅石光束門請按「⬇️ 蹲下（C 或右鍵）」鑽過去；橘藍泡棉矮欄請按「⬆️ 跳躍（空白鍵）」跳過去！',
  },
  {
    id: 'stage_1f_battle_arena',
    order: 4,
    icon: '⚔️',
    title: '關卡 4｜廣場歡樂泡棉劍方塊擂台',
    fullTitle: '⚔️ 關卡 4｜廣場歡樂泡棉劍方塊擂台',
    shortTitle: '泡棉劍方塊擂台',
    subtitle: '1F B 棟正門大廣場｜4 位方塊陪練小勇士歡樂擊退賽',
    description:
      '正門廣場展開麥塊黃金擂台！4 位活潑可愛的方塊陪練小勇士拿著泡棉劍陪你追逐過招，揮劍把對手歡樂彈飛爆出星星，累積擊退 6 次獲勝！',
    mode: VIEW_MODES.STREET_1F,
    spawn: {
      mode: VIEW_MODES.STREET_1F,
      pos: [0.0, getOutdoorGroundY(0.0, 34.5) + EYE_OFFSET_1F, 34.5],
      footY: getOutdoorGroundY(0.0, 34.5),
      yaw: 0.0,
      pitch: -0.04,
    },
    timeLimitSec: 95,
    rewardCoins: 180,
    targetCount: 6,
    targetUnit: '次歡樂擊退',
    starThresholds: [30, 55, 95],
    controlsHint: '靠近方塊小勇士按下「⚔️ 揮劍」（換上鑽石泡棉神劍範圍更大、彈飛更遠喔）！',
  },
  {
    id: 'stage_1f_redlight',
    order: 5,
    icon: '🚦',
    title: '關卡 5｜123 木頭人多人搶寶箱派對',
    fullTitle: '🚦 關卡 5｜123 木頭人多人搶寶箱派對',
    shortTitle: '123 木頭人搶寶箱',
    subtitle: '1F 南側森林公園大道｜與 4 位方塊小夥伴同場衝刺搶大寶箱',
    description:
      '跟 4 位方塊小夥伴一起衝向公園深處的巨型木頭人娃娃與黃金大寶箱！綠燈全力衝，娃娃喊「1-2-3 木頭人！」轉頭亮紅燈時，按住「⬇️ 蹲下」定格就 100% 安全！',
    mode: VIEW_MODES.STREET_1F,
    spawn: {
      mode: VIEW_MODES.STREET_1F,
      pos: [-10.0, getOutdoorGroundY(-10.0, 50.0) + EYE_OFFSET_1F, 50.0],
      footY: getOutdoorGroundY(-10.0, 50.0),
      yaw: Math.PI,
      pitch: -0.02,
    },
    timeLimitSec: 90,
    rewardCoins: 200,
    targetCount: 1,
    targetUnit: '座黃金大寶箱',
    starThresholds: [28, 48, 90],
    controlsHint: '🟢 綠燈快跑前進！🟡 黃燈準備煞車！🔴 紅燈時只要按住「⬇️ 蹲下」定格就 100% 安全不被彈退！',
  },
];

// 記憶體備援儲存（供無 localStorage 之私密模式或 Node 無頭測試使用）
const _memoryStorage = new Map();

function readStorageJson(key) {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    }
  } catch {
    // 忽略瀏覽器存取限制
  }
  return _memoryStorage.get(key) || null;
}

function writeStorageJson(key, value) {
  _memoryStorage.set(key, value);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // 忽略瀏覽器存取限制
  }
}

function markSkipStreetRaycast(root) {
  if (!root) return root;
  root.userData.__skipStreetRaycast = true;
  root.traverse?.((child) => {
    child.userData.__skipStreetRaycast = true;
  });
  return root;
}

/**
 * 建立像素風 CanvasTexture（Node.js 無 DOM 環境自動退回 1x1 DataTexture 確保零報錯）
 */
function createPixelTexture(size, drawFn, fallbackHex = 0xfacc15) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      drawFn(ctx, size);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      return tex;
    }
  }
  const c = new THREE.Color(fallbackHex);
  const data = new Uint8Array([
    Math.round(c.r * 255),
    Math.round(c.g * 255),
    Math.round(c.b * 255),
    255,
  ]);
  const tex = new THREE.DataTexture(data, 1, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 建立方塊小夥伴頭頂名牌＋愛心條貼圖
 */
function createBuddyBadgeTexture(name, hearts = 5, maxHearts = 5, accentHex = '#38bdf8') {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 96);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(10, 8, 236, 78, 18);
      } else {
        ctx.rect(10, 8, 236, 78);
      }
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 24px "Microsoft JhengHei", "PingFang TC", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, 128, 34);

      const full = Math.max(0, Math.min(maxHearts, Math.round(hearts)));
      const heartStr = '❤️'.repeat(full) + '🤍'.repeat(Math.max(0, maxHearts - full));
      ctx.font = '20px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.fillText(heartStr, 128, 65);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }
  }
  const data = new Uint8Array([255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 1, 1);
  tex.needsUpdate = true;
  return tex;
}

// 路上常駐＋遊戲模式擴充散落道具點位（全數通過 1F isPointBlockedOutdoor 與 5F CollisionSystem 實測）
const AMBIENT_PICKUP_SPOTS = [
  // === 1F 常駐點位（alwaysActive: true，未進關卡也能邊逛邊賺錢加速！） ===
  { id: 'amb_1f_01', mode: VIEW_MODES.STREET_1F, type: 'gold_coin', x: 0.0, z: 28.6, alwaysActive: true },
  { id: 'amb_1f_02', mode: VIEW_MODES.STREET_1F, type: 'gold_coin', x: -2.8, z: 30.2, alwaysActive: true },
  { id: 'amb_1f_03', mode: VIEW_MODES.STREET_1F, type: 'gold_coin', x: 2.8, z: 30.2, alwaysActive: true },
  { id: 'amb_1f_04', mode: VIEW_MODES.STREET_1F, type: 'lucky_block', x: 0.0, z: 32.8, alwaysActive: true },
  { id: 'amb_1f_05', mode: VIEW_MODES.STREET_1F, type: 'turbo_bolt', x: -8.6, z: 32.5, alwaysActive: true },
  { id: 'amb_1f_06', mode: VIEW_MODES.STREET_1F, type: 'slime_pad', x: 8.6, z: 32.5, alwaysActive: true },
  { id: 'amb_1f_07', mode: VIEW_MODES.STREET_1F, type: 'emerald_block', x: -17.5, z: 36.2, alwaysActive: true },
  { id: 'amb_1f_08', mode: VIEW_MODES.STREET_1F, type: 'lucky_block', x: -26.5, z: 38.2, alwaysActive: true },
  { id: 'amb_1f_09', mode: VIEW_MODES.STREET_1F, type: 'turbo_bolt', x: -41.0, z: 36.2, alwaysActive: true },
  { id: 'amb_1f_10', mode: VIEW_MODES.STREET_1F, type: 'gold_coin', x: -54.2, z: 27.2, alwaysActive: true },
  { id: 'amb_1f_11', mode: VIEW_MODES.STREET_1F, type: 'emerald_block', x: -64.5, z: 27.2, alwaysActive: true },
  { id: 'amb_1f_12', mode: VIEW_MODES.STREET_1F, type: 'slime_pad', x: -76.5, z: 25.8, alwaysActive: true },
  { id: 'amb_1f_13', mode: VIEW_MODES.STREET_1F, type: 'lucky_block', x: -88.0, z: 24.0, alwaysActive: true },
  { id: 'amb_1f_14', mode: VIEW_MODES.STREET_1F, type: 'golden_apple', x: 17.5, z: 35.8, alwaysActive: true },
  { id: 'amb_1f_15', mode: VIEW_MODES.STREET_1F, type: 'emerald_block', x: 25.5, z: 37.5, alwaysActive: true },
  { id: 'amb_1f_16', mode: VIEW_MODES.STREET_1F, type: 'turbo_bolt', x: -10.5, z: 46.5, alwaysActive: true },
  { id: 'amb_1f_17', mode: VIEW_MODES.STREET_1F, type: 'gold_coin', x: -10.2, z: 62.0, alwaysActive: true },
  { id: 'amb_1f_18', mode: VIEW_MODES.STREET_1F, type: 'slime_pad', x: -10.0, z: 74.5, alwaysActive: true },
  { id: 'amb_1f_19', mode: VIEW_MODES.STREET_1F, type: 'emerald_block', x: -10.0, z: 82.0, alwaysActive: true },
  { id: 'amb_1f_20', mode: VIEW_MODES.STREET_1F, type: 'lucky_block', x: -10.0, z: 103.5, alwaysActive: true },

  // === 1F 遊戲模式加碼豐富點位（開啟遊戲模式時額外出現！） ===
  { id: 'amb_1f_21', mode: VIEW_MODES.STREET_1F, type: 'gold_coin', x: -24.0, z: 44.2, alwaysActive: false },
  { id: 'amb_1f_22', mode: VIEW_MODES.STREET_1F, type: 'gold_coin', x: -36.0, z: 44.2, alwaysActive: false },
  { id: 'amb_1f_23', mode: VIEW_MODES.STREET_1F, type: 'turbo_bolt', x: -52.0, z: 44.2, alwaysActive: false },
  { id: 'amb_1f_24', mode: VIEW_MODES.STREET_1F, type: 'emerald_block', x: -72.5, z: 44.2, alwaysActive: false },
  { id: 'amb_1f_25', mode: VIEW_MODES.STREET_1F, type: 'gold_coin', x: 14.0, z: 44.2, alwaysActive: false },
  { id: 'amb_1f_26', mode: VIEW_MODES.STREET_1F, type: 'turbo_bolt', x: 34.0, z: 44.2, alwaysActive: false },
  { id: 'amb_1f_27', mode: VIEW_MODES.STREET_1F, type: 'lucky_block', x: 52.0, z: 44.2, alwaysActive: false },
  { id: 'amb_1f_28', mode: VIEW_MODES.STREET_1F, type: 'golden_apple', x: -5.8, z: 38.8, alwaysActive: false },
  { id: 'amb_1f_29', mode: VIEW_MODES.STREET_1F, type: 'golden_apple', x: 5.8, z: 38.8, alwaysActive: false },
  { id: 'amb_1f_30', mode: VIEW_MODES.STREET_1F, type: 'slime_pad', x: -32.0, z: 74.0, alwaysActive: false },
  { id: 'amb_1f_31', mode: VIEW_MODES.STREET_1F, type: 'emerald_block', x: 24.0, z: 75.0, alwaysActive: false },

  // === 5F 室內常駐點位（2C 交誼廳、主走廊、梯廳連廊、2E 研發走道，y_base = 19.2） ===
  { id: 'amb_5f_01', mode: VIEW_MODES.WALK, type: 'gold_coin', x: -16.8, z: 12.8, alwaysActive: true },
  { id: 'amb_5f_02', mode: VIEW_MODES.WALK, type: 'gold_coin', x: -16.0, z: 9.8, alwaysActive: true },
  { id: 'amb_5f_03', mode: VIEW_MODES.WALK, type: 'lucky_block', x: -16.0, z: 6.8, alwaysActive: true },
  { id: 'amb_5f_04', mode: VIEW_MODES.WALK, type: 'turbo_bolt', x: -21.8, z: 4.8, alwaysActive: true },
  { id: 'amb_5f_05', mode: VIEW_MODES.WALK, type: 'gold_coin', x: -21.8, z: -1.7, alwaysActive: true },
  { id: 'amb_5f_06', mode: VIEW_MODES.WALK, type: 'emerald_block', x: -28.0, z: -1.7, alwaysActive: true },
  { id: 'amb_5f_07', mode: VIEW_MODES.WALK, type: 'slime_pad', x: -33.8, z: -1.7, alwaysActive: true },
  { id: 'amb_5f_08', mode: VIEW_MODES.WALK, type: 'golden_apple', x: -33.8, z: -7.5, alwaysActive: true },
  { id: 'amb_5f_09', mode: VIEW_MODES.WALK, type: 'lucky_block', x: -38.5, z: -9.9, alwaysActive: true },
  { id: 'amb_5f_10', mode: VIEW_MODES.WALK, type: 'turbo_bolt', x: -12.5, z: -1.7, alwaysActive: true },
  { id: 'amb_5f_11', mode: VIEW_MODES.WALK, type: 'emerald_block', x: 0.8, z: -10.0, alwaysActive: true },
  { id: 'amb_5f_12', mode: VIEW_MODES.WALK, type: 'gold_coin', x: 14.2, z: -1.7, alwaysActive: true },
  { id: 'amb_5f_13', mode: VIEW_MODES.WALK, type: 'lucky_block', x: 23.4, z: -1.7, alwaysActive: true },

  // === 5F 遊戲模式加碼點位 ===
  { id: 'amb_5f_14', mode: VIEW_MODES.WALK, type: 'gold_coin', x: -24.8, z: -1.7, alwaysActive: false },
  { id: 'amb_5f_15', mode: VIEW_MODES.WALK, type: 'gold_coin', x: -31.0, z: -1.7, alwaysActive: false },
  { id: 'amb_5f_16', mode: VIEW_MODES.WALK, type: 'turbo_bolt', x: -41.0, z: -1.65, alwaysActive: false },
  { id: 'amb_5f_17', mode: VIEW_MODES.WALK, type: 'emerald_block', x: -41.8, z: -9.9, alwaysActive: false },
  { id: 'amb_5f_18', mode: VIEW_MODES.WALK, type: 'gold_coin', x: -12.5, z: -10.0, alwaysActive: false },
  { id: 'amb_5f_19', mode: VIEW_MODES.WALK, type: 'gold_coin', x: 14.2, z: -10.0, alwaysActive: false },
  { id: 'amb_5f_20', mode: VIEW_MODES.WALK, type: 'turbo_bolt', x: 32.0, z: -1.7, alwaysActive: false },
];

// 常駐方塊小夥伴（1F 正門廣場 4 位 ＋ 5F 2C 沙發吧台區 3 位）
const AMBIENT_VOXEL_BUDDIES = [
  {
    id: 'buddy_1f_01',
    name: '🧱 方塊小勇',
    mode: VIEW_MODES.STREET_1F,
    homeX: -4.8,
    homeZ: 31.2,
    roamRadius: 2.2,
    shirtHex: 0x06b6d4,
    pantsHex: 0x1d4ed8,
    skinHex: 0xf6c9a0,
    hairHex: 0x452719,
    swordHex: 0xf59e0b,
    accentCss: '#38bdf8',
    cheers: ['哈哈哈好痛快！再來比一劍！', '哇～你的泡棉劍招式好帥喔！', '嘿咻！看我的麥塊小跳步！'],
  },
  {
    id: 'buddy_1f_02',
    name: '💎 鑽石小葵',
    mode: VIEW_MODES.STREET_1F,
    homeX: 4.8,
    homeZ: 31.2,
    roamRadius: 2.2,
    shirtHex: 0xf472b6,
    pantsHex: 0x6d28d9,
    skinHex: 0xfce0c8,
    hairHex: 0x291d18,
    swordHex: 0x22d3ee,
    accentCss: '#f472b6',
    cheers: ['耶～噴出彩色星星跟金幣啦！', '放首韓國舞曲我們一起跳舞吧！', '軟綿綿泡棉劍打架最好玩了！'],
  },
  {
    id: 'buddy_1f_03',
    name: '⚡ 閃電阿樂',
    mode: VIEW_MODES.STREET_1F,
    homeX: -5.4,
    homeZ: 37.2,
    roamRadius: 2.4,
    shirtHex: 0x22c55e,
    pantsHex: 0x1e3a8a,
    skinHex: 0xf2be91,
    hairHex: 0x5c361e,
    swordHex: 0x4ade80,
    accentCss: '#4ade80',
    cheers: ['哇嗚飛起來啦～好高好高！', '撿金幣可以去商店買鑽石泡棉神劍喔！', '來挑戰廣場泡棉劍方塊擂台吧！'],
  },
  {
    id: 'buddy_1f_04',
    name: '🌟 綠寶小星',
    mode: VIEW_MODES.STREET_1F,
    homeX: 5.4,
    homeZ: 37.2,
    roamRadius: 2.4,
    shirtHex: 0xfacc15,
    pantsHex: 0x0f766e,
    skinHex: 0xf8d3b0,
    hairHex: 0x3b2314,
    swordHex: 0xa855f7,
    accentCss: '#facc15',
    cheers: ['叮叮噹！送你驚喜小金幣！', '按下舞步按鈕，我馬上排隊幫你伴舞！', '南邊公園還有 123 木頭人搶寶箱喔！'],
  },
  {
    id: 'buddy_5f_01',
    name: '🧊 麥塊小凱',
    mode: VIEW_MODES.WALK,
    homeX: -15.6,
    homeZ: 12.6,
    roamRadius: 1.0,
    shirtHex: 0x38bdf8,
    pantsHex: 0x334155,
    skinHex: 0xf6c9a0,
    hairHex: 0x271c19,
    swordHex: 0x22d3ee,
    accentCss: '#38bdf8',
    cheers: ['歡迎來到 5F 北歐交誼廳！來過兩招吧！', '跳起江南騎馬舞，交誼廳就是我們的舞台！'],
  },
  {
    id: 'buddy_5f_02',
    name: '🍎 紅石小萌',
    mode: VIEW_MODES.WALK,
    homeX: -16.8,
    homeZ: 10.2,
    roamRadius: 1.0,
    shirtHex: 0xfb7185,
    pantsHex: 0x4338ca,
    skinHex: 0xfce0c8,
    hairHex: 0x4a2c18,
    swordHex: 0xf43f5e,
    accentCss: '#fb7185',
    cheers: ['哈哈好癢喔！給你一顆幸運金幣！', '去西翼走廊挑戰蹲跳特工搜查超刺激喔！'],
  },
  {
    id: 'buddy_5f_03',
    name: '🟢 史萊姆阿寶',
    mode: VIEW_MODES.WALK,
    homeX: -15.8,
    homeZ: 7.4,
    roamRadius: 0.95,
    shirtHex: 0x4ade80,
    pantsHex: 0x1e293b,
    skinHex: 0xf3c398,
    hairHex: 0x362214,
    swordHex: 0x84cc16,
    accentCss: '#4ade80',
    cheers: ['吧台旁邊有問號幸運方塊，跳起來頂頂看！', 'APT. 舞曲一下我最會跳啦！'],
  },
];

// 關卡 1：水岸麥塊草方塊跑酷尋寶平台與金幣配置（100% 位於水池南岸木棧道與湖畔草坪安全區）
const STAGE1_PARKOUR_PLATFORMS = [
  { x: -57.6, z: 27.0, w: 2.3, d: 2.3, topExtraY: 0.36, style: 'grass' },
  { x: -61.2, z: 27.1, w: 2.3, d: 2.3, topExtraY: 0.78, style: 'grass' },
  { x: -64.8, z: 27.2, w: 2.3, d: 2.3, topExtraY: 1.20, style: 'grass' },
  { x: -68.4, z: 27.5, w: 2.3, d: 2.3, topExtraY: 1.62, style: 'grass' },
  { x: -72.0, z: 28.4, w: 2.5, d: 2.5, topExtraY: 2.02, style: 'gold' },
  // 轉彎地面設有史萊姆超級彈跳墊 [-75.0, 31.2] 直衝南岸空中浮島！
  { x: -72.2, z: 33.8, w: 2.6, d: 2.6, topExtraY: 2.25, style: 'grass' },
  { x: -67.6, z: 34.6, w: 2.5, d: 2.5, topExtraY: 2.55, style: 'grass' },
  { x: -62.8, z: 35.0, w: 2.5, d: 2.5, topExtraY: 2.85, style: 'grass' },
  { x: -58.0, z: 34.8, w: 2.5, d: 2.5, topExtraY: 3.15, style: 'gold' },
  { x: -53.2, z: 34.5, w: 2.5, d: 2.5, topExtraY: 3.45, style: 'grass' },
  { x: -48.4, z: 34.2, w: 2.6, d: 2.6, topExtraY: 3.70, style: 'grass' },
  { x: -43.2, z: 34.0, w: 3.4, d: 3.4, topExtraY: 3.90, style: 'diamond' },
];

const STAGE1_BOUNCE_PADS = [
  { x: -75.0, z: 31.2 },
  { x: -65.2, z: 31.8 },
  { x: -55.6, z: 31.5 },
  { x: -46.2, z: 31.2 },
];

// 關卡 2：創新大道閃電衝刺 8 道發光拱門座標
const STAGE2_GATES = [
  { x: 5.5, z: 44.2, rotY: Math.PI / 2 },
  { x: 23.5, z: 44.2, rotY: Math.PI / 2 },
  { x: 43.0, z: 44.2, rotY: Math.PI / 2 },
  { x: 54.0, z: 57.5, rotY: 0.35 },
  { x: 40.0, z: 73.5, rotY: Math.PI / 2 },
  { x: 15.0, z: 75.0, rotY: Math.PI / 2 },
  { x: -10.0, z: 73.5, rotY: 0.45 },
  { x: -10.0, z: 101.0, rotY: 0.0, isFinish: true },
];

// 關卡 3：5F 總部蹲跳特工搜查（4 道低矮紅石光束門 ＋ 3 道泡棉方塊矮欄 ＋ 10 顆 Wi-Fi 7 能量核心）
const STAGE3_OBSTACLES_5F = [
  // axis: 'z' 表示橫跨東西寬度、玩家沿 Z 軸穿過；axis: 'x' 表示橫跨南北走廊寬度、玩家沿 X 軸穿過
  { id: 's3_laser_1', kind: 'crouch_laser', x: -16.2, z: 8.6, span: 2.2, axis: 'z' },
  { id: 's3_hurdle_1', kind: 'jump_hurdle', x: -21.85, z: 2.2, span: 1.75, axis: 'z' },
  { id: 's3_laser_2', kind: 'crouch_laser', x: -25.2, z: -1.7, span: 1.55, axis: 'x' },
  { id: 's3_hurdle_2', kind: 'jump_hurdle', x: -29.2, z: -1.7, span: 1.55, axis: 'x' },
  { id: 's3_laser_3', kind: 'crouch_laser', x: -33.75, z: -4.4, span: 1.6, axis: 'z' },
  { id: 's3_hurdle_3', kind: 'jump_hurdle', x: -36.2, z: -9.9, span: 2.1, axis: 'x' },
  { id: 's3_laser_4', kind: 'crouch_laser', x: -39.8, z: -9.9, span: 2.1, axis: 'x' },
];

const STAGE3_CORES_5F = [
  { x: -16.4, z: 11.2 },
  { x: -16.0, z: 7.2 },
  { x: -19.2, z: 5.4 },
  { x: -21.8, z: 3.6 },
  { x: -21.8, z: 0.4 },
  { x: -23.6, z: -1.7 },
  { x: -27.2, z: -1.7 },
  { x: -31.6, z: -1.7 },
  { x: -33.8, z: -6.8 },
  { x: -42.0, z: -9.9 },
];

export class CampusGameSystem {
  constructor(
    scene,
    {
      sfx = null,
      collisionSystem = null,
      peopleSystem = null,
      getColleaguePositions = null,
      onStateChange = null,
      onToast = null,
      onBouncePlayer = null,
      onKnockbackPlayer = null,
      onTeleportPlayer = null,
      onMaterialsCreated = null,
    } = {}
  ) {
    this.scene = scene;
    this.sfx = sfx;
    this.collision = collisionSystem;
    this.peopleSystem = peopleSystem;
    this.getColleaguePositions = getColleaguePositions;
    this.onStateChange = onStateChange;
    this.onToast = onToast;
    this.onBouncePlayer = onBouncePlayer;
    this.onKnockbackPlayer = onKnockbackPlayer;
    this.onTeleportPlayer = onTeleportPlayer;
    this.onMaterialsCreated = onMaterialsCreated;

    this.gameMode = false;
    this.profileKey = 'guest';
    this.wallet = this._loadWallet(this.profileKey);

    this.maxHearts = 5;
    this.hearts = 5;
    this.speedBuffTimer = 0;
    this.jumpBuffTimer = 0;
    this.shieldBuffTimer = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this._attackCooldown = 0;
    this._colleagueCheerCooldown = 0;
    this._danceConfettiAccum = 0;
    this._lastPlayerState = {
      x: 0,
      y: FLOOR_Y_5F,
      z: 0,
      groundY: FLOOR_Y_5F,
      jumpOffsetY: 0,
      isGrounded: true,
      isCrouching: false,
      crouchBlend: 0,
      speed: 0,
      yaw: 0,
      pitch: 0,
      mode: VIEW_MODES.WALK,
    };

    // 場景根節點與樓層分組
    this.root = new THREE.Group();
    this.root.name = 'CampusMinecraftGame_Root';
    this.outdoorGroup = new THREE.Group();
    this.outdoorGroup.name = 'CampusGame_Outdoor1F';
    this.indoorGroup = new THREE.Group();
    this.indoorGroup.name = 'CampusGame_Indoor5F';
    this.stageOutdoorGroup = new THREE.Group();
    this.stageOutdoorGroup.name = 'CampusGame_Stage1F';
    this.stageIndoorGroup = new THREE.Group();
    this.stageIndoorGroup.name = 'CampusGame_Stage5F';
    this.fxGroup = new THREE.Group();
    this.fxGroup.name = 'CampusGame_VoxelFX';

    this.outdoorGroup.add(this.stageOutdoorGroup);
    this.indoorGroup.add(this.stageIndoorGroup);
    this.root.add(this.outdoorGroup, this.indoorGroup, this.fxGroup);
    markSkipStreetRaycast(this.root);
    if (this.scene && typeof this.scene.add === 'function') {
      this.scene.add(this.root);
    }

    // 共享幾何與像素材質庫
    this._initSharedAssets();

    // 空間方塊平台清單（供 resolvePlatformHeight 踩踏解算）
    this._platforms = [];
    // 常駐道具、彈跳掉落金幣、粒子特效、常駐小夥伴
    this._ambientPickups = [];
    this._droppedCoins = [];
    this._particles = [];
    this._slashArcs = [];
    this._fireworkRockets = [];
    this._ambientBuddies = [];

    // 當前進行中的關卡狀態
    this.activeStage = null;
    this.activeStageState = null;

    this._buildAmbientWorld();
    markSkipStreetRaycast(this.root);
    this.onMaterialsCreated?.(this.root);
  }

  _defaultWallet() {
    return {
      coins: 120,
      totalEarned: 120,
      ownedItems: ['wooden_foam_sword'],
      equipped: {
        weapon: 'wooden_foam_sword',
        boots: null,
        crown: null,
        spotlight: null,
      },
      stageRecords: {},
    };
  }

  _loadWallet(profileKey) {
    const cleanKey = String(profileKey || 'guest').trim().toLowerCase() || 'guest';
    const saved = readStorageJson(WALLET_STORAGE_PREFIX + cleanKey);
    const base = this._defaultWallet();
    if (!saved || typeof saved !== 'object') {
      writeStorageJson(WALLET_STORAGE_PREFIX + cleanKey, base);
      return base;
    }
    const ownedSet = new Set(['wooden_foam_sword', ...(Array.isArray(saved.ownedItems) ? saved.ownedItems : [])]);
    const equipped = {
      weapon: ownedSet.has(saved.equipped?.weapon) ? saved.equipped.weapon : 'wooden_foam_sword',
      boots: ownedSet.has(saved.equipped?.boots) ? saved.equipped.boots : null,
      crown: ownedSet.has(saved.equipped?.crown) ? saved.equipped.crown : null,
      spotlight: ownedSet.has(saved.equipped?.spotlight) ? saved.equipped.spotlight : null,
    };
    return {
      coins: Number.isFinite(saved.coins) ? Math.max(0, Math.round(saved.coins)) : 120,
      totalEarned: Number.isFinite(saved.totalEarned) ? Math.max(120, Math.round(saved.totalEarned)) : 120,
      ownedItems: Array.from(ownedSet),
      equipped,
      stageRecords: saved.stageRecords && typeof saved.stageRecords === 'object' ? { ...saved.stageRecords } : {},
    };
  }

  _saveWallet() {
    const cleanKey = String(this.profileKey || 'guest').trim().toLowerCase() || 'guest';
    writeStorageJson(WALLET_STORAGE_PREFIX + cleanKey, this.wallet);
  }

  _emitState() {
    this.onStateChange?.(this.getHudState());
  }

  _toast(msg) {
    if (msg) {
      this.onToast?.(msg);
    }
  }

  _initSharedAssets() {
    this._geos = {
      unitBox: new THREE.BoxGeometry(1, 1, 1),
      coinOuter: new THREE.BoxGeometry(0.44, 0.44, 0.14),
      coinInner: new THREE.BoxGeometry(0.26, 0.26, 0.18),
      emeraldCore: new THREE.OctahedronGeometry(0.32, 0),
      boltBar: new THREE.BoxGeometry(0.18, 0.52, 0.16),
      slimeBase: new THREE.BoxGeometry(1.45, 0.24, 1.45),
      slimeCore: new THREE.BoxGeometry(0.92, 0.16, 0.92),
      luckyBox: new THREE.BoxGeometry(0.68, 0.68, 0.68),
      appleBody: new THREE.BoxGeometry(0.42, 0.42, 0.42),
      appleLeaf: new THREE.BoxGeometry(0.18, 0.12, 0.1),
      wifiCore: new THREE.OctahedronGeometry(0.28, 0),
      wifiRing: new THREE.TorusGeometry(0.42, 0.055, 6, 16),
      slashTorus: new THREE.TorusGeometry(1.15, 0.07, 6, 18, Math.PI * 0.78),
    };

    // 麥塊像素紋理：問號幸運方塊、草方塊頂面、草方塊側面、金磚方塊、鑽石方塊
    const luckyTex = createPixelTexture(
      16,
      (ctx) => {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(0, 0, 16, 16);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(1, 1, 14, 14);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(0, 0, 16, 1);
        ctx.fillRect(0, 15, 16, 1);
        ctx.fillRect(0, 0, 1, 16);
        ctx.fillRect(15, 0, 1, 16);
        ctx.fillRect(2, 2, 1, 1);
        ctx.fillRect(13, 2, 1, 1);
        ctx.fillRect(2, 13, 1, 1);
        ctx.fillRect(13, 13, 1, 1);
        // 像素大問號陰影與白字
        const qPts = [
          [5, 3, 6, 2],
          [4, 4, 2, 2],
          [10, 4, 2, 3],
          [7, 7, 3, 2],
          [7, 9, 2, 2],
          [7, 12, 2, 2],
        ];
        ctx.fillStyle = '#92400e';
        qPts.forEach(([x, y, w, h]) => ctx.fillRect(x + 1, y + 1, w, h));
        ctx.fillStyle = '#ffffff';
        qPts.forEach(([x, y, w, h]) => ctx.fillRect(x, y, w, h));
      },
      0xfbbf24
    );

    const grassTopTex = createPixelTexture(
      16,
      (ctx) => {
        ctx.fillStyle = '#4ead33';
        ctx.fillRect(0, 0, 16, 16);
        const shades = ['#5ec93d', '#3f9627', '#6bd649'];
        for (let y = 0; y < 16; y += 2) {
          for (let x = 0; x < 16; x += 2) {
            if ((x * 7 + y * 13) % 3 === 0) {
              ctx.fillStyle = shades[(x + y) % shades.length];
              ctx.fillRect(x, y, 2, 2);
            }
          }
        }
      },
      0x4ead33
    );

    const grassSideTex = createPixelTexture(
      16,
      (ctx) => {
        ctx.fillStyle = '#7c5638';
        ctx.fillRect(0, 0, 16, 16);
        ctx.fillStyle = '#634229';
        for (let y = 5; y < 16; y += 2) {
          for (let x = 0; x < 16; x += 3) {
            ctx.fillRect((x + y) % 15, y, 2, 2);
          }
        }
        ctx.fillStyle = '#4ead33';
        ctx.fillRect(0, 0, 16, 4);
        for (let x = 0; x < 16; x += 2) {
          const drop = (x * 5) % 4;
          ctx.fillRect(x, 4, 2, drop);
        }
      },
      0x7c5638
    );

    const goldBlockTex = createPixelTexture(
      16,
      (ctx) => {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 0, 16, 16);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(1, 1, 14, 14);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(3, 3, 10, 10);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(3, 3, 4, 2);
        ctx.fillRect(3, 5, 2, 3);
      },
      0xfacc15
    );

    const diamondBlockTex = createPixelTexture(
      16,
      (ctx) => {
        ctx.fillStyle = '#0891b2';
        ctx.fillRect(0, 0, 16, 16);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(1, 1, 14, 14);
        ctx.fillStyle = '#67e8f9';
        ctx.fillRect(3, 3, 10, 10);
        ctx.fillStyle = '#cffafe';
        ctx.fillRect(4, 4, 4, 3);
      },
      0x22d3ee
    );

    const buddyFaceTex = createPixelTexture(
      16,
      (ctx) => {
        ctx.fillStyle = '#f6c9a0';
        ctx.fillRect(0, 0, 16, 16);
        // 像素頭髮瀏海
        ctx.fillStyle = '#3b2314';
        ctx.fillRect(0, 0, 16, 4);
        ctx.fillRect(0, 4, 2, 2);
        ctx.fillRect(14, 4, 2, 2);
        // 閃亮像素眼睛
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(3, 7, 3, 3);
        ctx.fillRect(10, 7, 3, 3);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(4, 7, 2, 3);
        ctx.fillRect(10, 7, 2, 3);
        // 粉紅腮紅與開朗笑容
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(2, 10, 2, 2);
        ctx.fillRect(12, 10, 2, 2);
        ctx.fillStyle = '#be123c';
        ctx.fillRect(6, 12, 4, 2);
      },
      0xf6c9a0
    );

    this._mats = {
      gold: new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xd97706,
        emissiveIntensity: 0.35,
        roughness: 0.25,
        metalness: 0.65,
      }),
      goldBright: new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.55,
        roughness: 0.2,
        metalness: 0.5,
      }),
      emerald: new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.45,
        roughness: 0.18,
        metalness: 0.35,
      }),
      turboCyan: new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.65,
        roughness: 0.2,
      }),
      slimeOuter: new THREE.MeshStandardMaterial({
        color: 0x4ade80,
        emissive: 0x16a34a,
        emissiveIntensity: 0.28,
        transparent: true,
        opacity: 0.82,
        roughness: 0.22,
      }),
      slimeInner: new THREE.MeshStandardMaterial({
        color: 0x15803d,
        emissive: 0x22c55e,
        emissiveIntensity: 0.35,
        roughness: 0.3,
      }),
      appleRedGold: new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf43f5e,
        emissiveIntensity: 0.38,
        roughness: 0.26,
        metalness: 0.45,
      }),
      lucky: new THREE.MeshStandardMaterial({
        map: luckyTex,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.22,
        roughness: 0.4,
      }),
      grassBlockMaterials: [
        new THREE.MeshStandardMaterial({ map: grassSideTex, roughness: 0.78 }),
        new THREE.MeshStandardMaterial({ map: grassSideTex, roughness: 0.78 }),
        new THREE.MeshStandardMaterial({ map: grassTopTex, roughness: 0.72 }),
        new THREE.MeshStandardMaterial({ color: 0x634229, roughness: 0.88 }),
        new THREE.MeshStandardMaterial({ map: grassSideTex, roughness: 0.78 }),
        new THREE.MeshStandardMaterial({ map: grassSideTex, roughness: 0.78 }),
      ],
      goldBlock: new THREE.MeshStandardMaterial({
        map: goldBlockTex,
        roughness: 0.32,
        metalness: 0.55,
      }),
      diamondBlock: new THREE.MeshStandardMaterial({
        map: diamondBlockTex,
        emissive: 0x0891b2,
        emissiveIntensity: 0.25,
        roughness: 0.25,
        metalness: 0.45,
      }),
      wifiCore: new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.75,
        roughness: 0.15,
      }),
      redstoneLaser: new THREE.MeshBasicMaterial({
        color: 0xff2a4b,
        transparent: true,
        opacity: 0.88,
      }),
      laserSafeGreen: new THREE.MeshBasicMaterial({
        color: 0x4ade80,
        transparent: true,
        opacity: 0.88,
      }),
      obsidian: new THREE.MeshStandardMaterial({
        color: 0x1e1b2e,
        roughness: 0.5,
        metalness: 0.3,
      }),
      hurdleOrange: new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 0.22,
        roughness: 0.45,
      }),
      hurdleBlue: new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        roughness: 0.45,
      }),
      hitFlashWhite: new THREE.MeshBasicMaterial({
        color: 0xffffff,
      }),
      beaconBeam: new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      }),
      buddyFace: new THREE.MeshStandardMaterial({
        map: buddyFaceTex,
        roughness: 0.65,
      }),
    };

    Object.values(this._geos).forEach((g) => {
      if (g?.userData) g.userData.__sharedGameGeo = true;
    });
    Object.values(this._mats).forEach((entry) => {
      const arr = Array.isArray(entry) ? entry : [entry];
      arr.forEach((m) => {
        if (m?.userData) m.userData.__sharedGameMat = true;
      });
    });
  }

  _getGroundBaseY(x, z, mode) {
    return mode === VIEW_MODES.WALK ? FLOOR_Y_5F : getOutdoorGroundY(x, z);
  }

  _createPickupVisual(type) {
    const g = new THREE.Group();
    if (type === 'gold_coin') {
      const outer = new THREE.Mesh(this._geos.coinOuter, this._mats.gold);
      const inner = new THREE.Mesh(this._geos.coinInner, this._mats.goldBright);
      g.add(outer, inner);
    } else if (type === 'emerald_block') {
      const gem = new THREE.Mesh(this._geos.emeraldCore, this._mats.emerald);
      gem.scale.set(1.0, 1.35, 1.0);
      g.add(gem);
    } else if (type === 'turbo_bolt') {
      const b1 = new THREE.Mesh(this._geos.boltBar, this._mats.turboCyan);
      b1.position.set(0.06, 0.14, 0);
      b1.rotation.z = -0.38;
      const b2 = new THREE.Mesh(this._geos.boltBar, this._mats.goldBright);
      b2.position.set(-0.06, -0.12, 0);
      b2.rotation.z = -0.38;
      g.add(b1, b2);
    } else if (type === 'slime_pad') {
      const base = new THREE.Mesh(this._geos.slimeBase, this._mats.slimeOuter);
      base.position.y = 0.12;
      const core = new THREE.Mesh(this._geos.slimeCore, this._mats.slimeInner);
      core.position.y = 0.13;
      g.add(base, core);
    } else if (type === 'golden_apple') {
      const body = new THREE.Mesh(this._geos.appleBody, this._mats.appleRedGold);
      const leaf = new THREE.Mesh(this._geos.appleLeaf, this._mats.slimeInner);
      leaf.position.set(0.1, 0.28, 0);
      leaf.rotation.z = 0.35;
      g.add(body, leaf);
    } else if (type === 'lucky_block') {
      const box = new THREE.Mesh(this._geos.luckyBox, this._mats.lucky);
      box.castShadow = true;
      g.add(box);
    } else if (type === 'wifi_core') {
      const core = new THREE.Mesh(this._geos.wifiCore, this._mats.wifiCore);
      const ring = new THREE.Mesh(this._geos.wifiRing, this._mats.goldBright);
      ring.rotation.x = Math.PI / 3;
      g.add(core, ring);
    }
    markSkipStreetRaycast(g);
    return g;
  }

  _createVoxelBuddy(spec, isArenaFighter = false) {
    const group = new THREE.Group();
    group.name = `VoxelBuddy_${spec.id}`;
    const baseY = this._getGroundBaseY(spec.homeX, spec.homeZ, spec.mode);
    group.position.set(spec.homeX, baseY, spec.homeZ);

    const skinMat = new THREE.MeshStandardMaterial({ color: spec.skinHex || 0xf6c9a0, roughness: 0.65 });
    const hairMat = new THREE.MeshStandardMaterial({ color: spec.hairHex || 0x3b2314, roughness: 0.75 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: spec.shirtHex || 0x06b6d4, roughness: 0.6 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: spec.pantsHex || 0x1d4ed8, roughness: 0.7 });
    const swordMat = new THREE.MeshStandardMaterial({
      color: spec.swordHex || 0xf59e0b,
      emissive: spec.swordHex || 0xf59e0b,
      emissiveIntensity: 0.32,
      roughness: 0.3,
    });

    const rigRoot = new THREE.Group();
    group.add(rigRoot);

    // 雙腿（髖關節在 y = 0.56）
    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.12, 0.56, 0);
    const leftLegMesh = new THREE.Mesh(this._geos.unitBox, pantsMat);
    leftLegMesh.scale.set(0.21, 0.56, 0.21);
    leftLegMesh.position.y = -0.28;
    leftLegMesh.castShadow = true;
    leftLegPivot.add(leftLegMesh);

    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.12, 0.56, 0);
    const rightLegMesh = new THREE.Mesh(this._geos.unitBox, pantsMat);
    rightLegMesh.scale.set(0.21, 0.56, 0.21);
    rightLegMesh.position.y = -0.28;
    rightLegMesh.castShadow = true;
    rightLegPivot.add(rightLegMesh);

    // 方塊軀幹（y = 0.56 ~ 1.16）
    const torsoMesh = new THREE.Mesh(this._geos.unitBox, shirtMat);
    torsoMesh.scale.set(0.46, 0.6, 0.24);
    torsoMesh.position.y = 0.86;
    torsoMesh.castShadow = true;

    // 雙臂（肩關節在 y = 1.12）
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.33, 1.12, 0);
    const leftArmMesh = new THREE.Mesh(this._geos.unitBox, shirtMat);
    leftArmMesh.scale.set(0.18, 0.54, 0.18);
    leftArmMesh.position.y = -0.24;
    leftArmMesh.castShadow = true;
    leftArmPivot.add(leftArmMesh);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.33, 1.12, 0);
    const rightArmMesh = new THREE.Mesh(this._geos.unitBox, shirtMat);
    rightArmMesh.scale.set(0.18, 0.54, 0.18);
    rightArmMesh.position.y = -0.24;
    rightArmMesh.castShadow = true;
    rightArmPivot.add(rightArmMesh);

    // 右手持可愛泡棉方塊劍
    const foamSword = new THREE.Group();
    foamSword.position.set(0, -0.46, 0.14);
    foamSword.rotation.x = Math.PI * 0.32;
    const handle = new THREE.Mesh(this._geos.unitBox, hairMat);
    handle.scale.set(0.07, 0.2, 0.07);
    const guard = new THREE.Mesh(this._geos.unitBox, this._mats.gold);
    guard.scale.set(0.24, 0.07, 0.09);
    guard.position.y = 0.1;
    const blade = new THREE.Mesh(this._geos.unitBox, swordMat);
    blade.scale.set(0.12, 0.56, 0.07);
    blade.position.y = 0.4;
    foamSword.add(handle, guard, blade);
    rightArmPivot.add(foamSword);

    // 麥塊方塊大頭（正臉朝 +Z，頸關節在 y = 1.18）
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.18, 0);
    const headMats = [skinMat, skinMat, hairMat, skinMat, this._mats.buddyFace, hairMat];
    const headMesh = new THREE.Mesh(this._geos.unitBox, headMats);
    headMesh.scale.set(0.46, 0.46, 0.46);
    headMesh.position.y = 0.23;
    headMesh.castShadow = true;
    headPivot.add(headMesh);

    rigRoot.add(leftLegPivot, rightLegPivot, torsoMesh, leftArmPivot, rightArmPivot, headPivot);

    // 頭頂可愛名牌與愛心條 Sprite
    const badgeTex = createBuddyBadgeTexture(spec.name, 5, 5, spec.accentCss || '#38bdf8');
    const badgeMat = new THREE.SpriteMaterial({
      map: badgeTex,
      transparent: true,
      depthWrite: false,
    });
    const badgeSprite = new THREE.Sprite(badgeMat);
    badgeSprite.scale.set(1.55, 0.58, 1);
    badgeSprite.position.set(0, 2.02, 0);
    group.add(badgeSprite);

    const allBodyMeshes = [leftLegMesh, rightLegMesh, torsoMesh, leftArmMesh, rightArmMesh, headMesh];
    allBodyMeshes.forEach((m) => {
      m.userData.__origMaterial = m.material;
    });

    markSkipStreetRaycast(group);
    return {
      spec,
      isArenaFighter,
      group,
      rigRoot,
      headPivot,
      leftArmPivot,
      rightArmPivot,
      leftLegPivot,
      rightLegPivot,
      allBodyMeshes,
      badgeSprite,
      badgeMat,
      x: spec.homeX,
      z: spec.homeZ,
      yOffset: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      hearts: 5,
      maxHearts: 5,
      hitFlashTimer: 0,
      swingTimer: 0,
      attackCooldown: 1.5 + Math.random() * 1.5,
      wanderPhase: Math.random() * Math.PI * 2,
      danceIndex: 0,
    };
  }

  _updateBuddyHeartsBadge(buddy) {
    const oldMap = buddy.badgeMat.map;
    buddy.badgeMat.map = createBuddyBadgeTexture(
      buddy.spec.name,
      buddy.hearts,
      buddy.maxHearts,
      buddy.spec.accentCss || '#38bdf8'
    );
    buddy.badgeMat.needsUpdate = true;
    oldMap?.dispose?.();
  }

  _buildAmbientWorld() {
    // 1. 建立路上常駐與遊戲擴充體素互動道具
    for (let i = 0; i < AMBIENT_PICKUP_SPOTS.length; i += 1) {
      const spot = AMBIENT_PICKUP_SPOTS[i];
      const baseY = this._getGroundBaseY(spot.x, spot.z, spot.mode);
      const mesh = this._createPickupVisual(spot.type);
      const hoverY =
        spot.type === 'slime_pad'
          ? 0.01
          : spot.type === 'lucky_block'
            ? spot.mode === VIEW_MODES.WALK
              ? 1.88
              : 1.92
            : 0.68;
      mesh.position.set(spot.x, baseY + hoverY, spot.z);

      const parent = spot.mode === VIEW_MODES.WALK ? this.indoorGroup : this.outdoorGroup;
      parent.add(mesh);

      this._ambientPickups.push({
        ...spot,
        baseY,
        hoverY,
        mesh,
        respawnTimer: 0,
        bounceCooldown: 0,
        squashTimer: 0,
        phase: i * 0.65,
      });
    }

    // 2. 建立 1F 正門廣場與 5F 2C 交誼廳常駐方塊小夥伴
    AMBIENT_VOXEL_BUDDIES.forEach((spec, idx) => {
      const buddy = this._createVoxelBuddy(spec, false);
      buddy.danceIndex = idx;
      const parent = spec.mode === VIEW_MODES.WALK ? this.indoorGroup : this.outdoorGroup;
      parent.add(buddy.group);
      this._ambientBuddies.push(buddy);
    });
  }

  // ==================== 公開設定與商店／錢包 API ====================

  setProfileKey(key) {
    const nextKey = String(key || 'guest').trim().toLowerCase() || 'guest';
    if (nextKey === this.profileKey) return this.getWalletState();
    this.profileKey = nextKey;
    this.wallet = this._loadWallet(this.profileKey);
    this._emitState();
    return this.getWalletState();
  }

  setGameMode(enabled) {
    const next = Boolean(enabled);
    if (this.gameMode === next) return this.gameMode;
    this.gameMode = next;
    if (!next && this.activeStage) {
      this.abortStage({ silent: true });
    }
    if (next) {
      this._toast('🎮 麥塊園區闖關樂園已開啟！路上道具全面加倍，快來撿金幣、揮泡棉劍或選關挑戰吧！');
    } else {
      this._toast('🌿 已切回輕鬆散步模式（路上常駐金幣與小夥伴依然可以隨時互動喔！）');
    }
    this._emitState();
    return this.gameMode;
  }

  toggleGameMode() {
    return this.setGameMode(!this.gameMode);
  }

  getMovementMultipliers() {
    const bootSpeed = this.wallet.equipped.boots === 'turbo_boots' ? 1.35 : 1.0;
    const buffSpeed = this.speedBuffTimer > 0 ? 1.75 : 1.0;
    const bootJump = this.wallet.equipped.boots === 'slime_boots' ? 1.4 : 1.0;
    const buffJump = this.jumpBuffTimer > 0 ? 1.45 : 1.0;
    const hasCrown = this.wallet.equipped.crown === 'golden_crown';
    return {
      speed: Number(Math.min(2.25, bootSpeed * buffSpeed).toFixed(2)),
      jump: Number(Math.min(1.95, bootJump * buffJump).toFixed(2)),
      magnetRadius: hasCrown ? 4.5 : 1.8,
    };
  }

  getShopCatalog() {
    const ownedSet = new Set(this.wallet.ownedItems);
    const eq = this.wallet.equipped;
    return SHOP_ITEMS.map((item) => {
      const isOwned = Boolean(item.defaultOwned || ownedSet.has(item.id));
      const isEquipped = eq[item.slot] === item.id;
      return {
        ...item,
        owned: isOwned,
        isOwned,
        equipped: isEquipped,
        isEquipped,
        canAfford: this.wallet.coins >= item.price,
        canUse: Boolean(item.usable && isOwned),
      };
    });
  }

  getWalletState() {
    const totalStars = Object.values(this.wallet.stageRecords).reduce(
      (sum, rec) => sum + (Number(rec?.stars) || 0),
      0
    );
    return {
      profileKey: this.profileKey,
      coins: this.wallet.coins,
      totalEarned: this.wallet.totalEarned,
      ownedItems: [...this.wallet.ownedItems],
      equipped: { ...this.wallet.equipped },
      equippedIds: Object.values(this.wallet.equipped).filter(Boolean),
      stageRecords: { ...this.wallet.stageRecords },
      totalStars,
      maxTotalStars: GAME_STAGES.length * 3,
    };
  }

  getStagesState() {
    return GAME_STAGES.map((stage) => {
      const rec = this.wallet.stageRecords[stage.id] || {};
      const bestStars = Number(rec.stars) || 0;
      const isCurrent = this.activeStage?.id === stage.id;
      return {
        ...stage,
        name: stage.title,
        desc: stage.description,
        reward: stage.rewardCoins,
        maxStars: 3,
        floorLabel: stage.mode === VIEW_MODES.WALK ? '5F 室內總部' : '1F 戶外園區',
        stars: bestStars,
        bestStars,
        bestTimeSec: Number.isFinite(rec.bestTimeSec) ? rec.bestTimeSec : null,
        clearedCount: Number(rec.clearedCount) || 0,
        isCleared: bestStars > 0,
        isActive: isCurrent,
        active: isCurrent,
        isCurrent,
      };
    });
  }

  getHudState() {
    const mult = this.getMovementMultipliers();
    const buffs = [];
    if (this.speedBuffTimer > 0) {
      buffs.push({
        id: 'speed',
        icon: '⚡',
        label: '閃電衝刺 1.75×',
        remainingSec: Number(this.speedBuffTimer.toFixed(1)),
      });
    }
    if (this.jumpBuffTimer > 0) {
      buffs.push({
        id: 'jump',
        icon: '🟢',
        label: '超級彈跳 1.45×',
        remainingSec: Number(this.jumpBuffTimer.toFixed(1)),
      });
    }
    if (this.shieldBuffTimer > 0) {
      buffs.push({
        id: 'shield',
        icon: '🛡️',
        label: '星光護盾',
        remainingSec: Number(this.shieldBuffTimer.toFixed(1)),
      });
    }
    if (this.comboCount >= 2) {
      buffs.push({
        id: 'combo',
        icon: '🔥',
        label: `連擊 ×${this.comboCount}`,
        remainingSec: null,
      });
    }
    if (this.wallet.equipped.boots === 'turbo_boots') {
      buffs.push({ id: 'gear_turbo', icon: '👟', label: '加速靴 +35%', remainingSec: null });
    } else if (this.wallet.equipped.boots === 'slime_boots') {
      buffs.push({ id: 'gear_slime', icon: '🚀', label: '彈簧靴 +40%', remainingSec: null });
    }
    if (this.wallet.equipped.crown === 'golden_crown') {
      buffs.push({ id: 'gear_crown', icon: '👑', label: '皇冠吸金 2.5×', remainingSec: null });
    }

    const fullHearts = Math.max(0, Math.min(this.maxHearts, Math.round(this.hearts)));
    const heartsText = '❤️'.repeat(fullHearts) + '🤍'.repeat(Math.max(0, this.maxHearts - fullHearts));

    let activeStage = null;
    if (this.activeStage && this.activeStageState) {
      const st = this.activeStage;
      const sState = this.activeStageState;
      const remainingSec = Math.max(0, st.timeLimitSec - sState.elapsed);
      const lightState =
        sState.redLightPhase === 'red'
          ? 'red'
          : sState.redLightPhase === 'green'
            ? 'green'
            : sState.redLightPhase === 'warn'
              ? 'warn'
              : '';
      activeStage = {
        id: st.id,
        active: true,
        order: st.order,
        icon: st.icon,
        title: `${st.icon} ${st.shortTitle}`,
        shortTitle: st.shortTitle,
        statusText: sState.redLightLabel || `${st.icon} ${st.shortTitle}`,
        lightState,
        mode: st.mode,
        isBattleStage: st.id === 'stage_1f_battle_arena',
        isBattle: st.id === 'stage_1f_battle_arena',
        isRedLightStage: st.id === 'stage_1f_redlight',
        progress: sState.progress,
        current: sState.progress,
        targetCount: st.targetCount,
        target: st.targetCount,
        targetUnit: st.targetUnit,
        progressText: `${sState.progress} / ${st.targetCount} ${st.targetUnit}`,
        elapsedSec: Number(sState.elapsed.toFixed(1)),
        remainingSec: Number(remainingSec.toFixed(1)),
        timeLeft: Number(remainingSec.toFixed(1)),
        timeLimitSec: st.timeLimitSec,
        rewardCoins: st.rewardCoins,
        hint: sState.dynamicHint || st.controlsHint,
        redLightPhase: sState.redLightPhase || null,
        redLightLabel: sState.redLightLabel || '',
      };
    }

    const walletState = this.getWalletState();
    return {
      enabled: this.gameMode,
      gameMode: this.gameMode,
      isBattleStage: this.activeStage?.id === 'stage_1f_battle_arena',
      profileKey: this.profileKey,
      coins: this.wallet.coins,
      totalEarned: this.wallet.totalEarned,
      hearts: this.hearts,
      maxHearts: this.maxHearts,
      heartsText,
      combo: this.comboCount,
      comboTimer: Number(this.comboTimer.toFixed(1)),
      buffs,
      speedBuffSec: Number(this.speedBuffTimer.toFixed(1)),
      jumpBuffSec: Number(this.jumpBuffTimer.toFixed(1)),
      shieldBuffSec: Number(this.shieldBuffTimer.toFixed(1)),
      shieldSec: Number(this.shieldBuffTimer.toFixed(1)),
      multipliers: mult,
      equipped: { ...this.wallet.equipped },
      ownedItems: [...this.wallet.ownedItems],
      activeStage,
      totalStars: walletState.totalStars,
      maxTotalStars: walletState.maxTotalStars,
    };
  }

  _addCoins(amount, withCombo = false) {
    let finalGain = Math.max(0, Math.round(amount));
    if (withCombo) {
      this.comboCount = this.comboTimer > 0 ? Math.min(10, this.comboCount + 1) : 1;
      this.comboTimer = 3.6;
      if (this.comboCount > 1) {
        finalGain += Math.min(15, (this.comboCount - 1) * 2);
      }
    }
    this.wallet.coins += finalGain;
    this.wallet.totalEarned += finalGain;
    this._saveWallet();
    this._emitState();
    return finalGain;
  }

  handleShopAction(itemId, action = 'buy') {
    const buildResp = (extra) => {
      const catalog = this.getShopCatalog();
      return {
        ...extra,
        items: catalog,
        catalog,
        wallet: this.getWalletState(),
      };
    };

    const item = SHOP_ITEMS.find((x) => x.id === itemId);
    if (!item) {
      return buildResp({ ok: false, reason: '找不到這項方塊道具喔！' });
    }
    const isOwned = Boolean(item.defaultOwned || this.wallet.ownedItems.includes(item.id));
    const act = action || (isOwned ? (item.usable ? 'use' : 'equip') : 'buy');

    if (act === 'buy') {
      if (isOwned) {
        this.wallet.equipped[item.slot] = item.id;
        this._saveWallet();
        this._emitState();
        return buildResp({ ok: true, action: 'equip', item });
      }
      if (this.wallet.coins < item.price) {
        const diff = item.price - this.wallet.coins;
        this._toast(`🪙 金幣還差 ${diff} 枚！在路上撿金幣、敲幸運方塊或闖關就能輕鬆賺到囉！`);
        return buildResp({ ok: false, reason: '金幣不足', needed: diff });
      }
      this.wallet.coins -= item.price;
      this.wallet.ownedItems.push(item.id);
      this.wallet.equipped[item.slot] = item.id;
      this._saveWallet();
      this.sfx?.playShopBuy?.();
      this._toast(`🎉 購買並裝備成功：${item.icon} ${item.name}！`);
      if (item.id === 'firework_wand') {
        this._celebrateFireworksAroundPlayer(3);
      }
      this._emitState();
      return buildResp({ ok: true, action: 'buy', item });
    }

    if (act === 'equip') {
      if (!isOwned) {
        return this.handleShopAction(itemId, 'buy');
      }
      const alreadyEquipped = this.wallet.equipped[item.slot] === item.id;
      if (alreadyEquipped && item.slot !== 'weapon') {
        this.wallet.equipped[item.slot] = null;
        this._toast(`已卸下 ${item.shortName}`);
      } else {
        this.wallet.equipped[item.slot] = item.id;
        this.sfx?.playPowerup?.('equip');
        this._toast(`✨ 已裝備：${item.icon} ${item.name}！`);
      }
      this._saveWallet();
      this._emitState();
      return buildResp({ ok: true, action: 'equip', item });
    }

    if (act === 'unequip') {
      if (item.slot === 'weapon') {
        this.wallet.equipped.weapon = 'wooden_foam_sword';
      } else if (this.wallet.equipped[item.slot] === item.id) {
        this.wallet.equipped[item.slot] = null;
      }
      this._saveWallet();
      this._emitState();
      return buildResp({ ok: true, action: 'unequip', item });
    }

    if (act === 'use') {
      if (!isOwned) {
        return this.handleShopAction(itemId, 'buy');
      }
      this.wallet.equipped[item.slot] = item.id;
      this._saveWallet();
      if (item.id === 'firework_wand') {
        this._celebrateFireworksAroundPlayer(4);
        this._toast('🎆 咻～碰！繽紛煙火魔杖在天空綻放體素煙火秀啦！');
      } else {
        this._toast(`✨ 已啟用 ${item.icon} ${item.name}！`);
      }
      this._emitState();
      return buildResp({ ok: true, action: 'use', item });
    }

    return buildResp({ ok: false, reason: '未知商店操作' });
  }

  // ==================== 3D 體素煙火與粒子特效 ====================

  _spawnVoxelParticles(x, y, z, colors, count = 14, speedScale = 1.0) {
    const palette = Array.isArray(colors) && colors.length > 0 ? colors : [0xfacc15, 0x38bdf8, 0xf472b6, 0x4ade80];
    for (let i = 0; i < count; i += 1) {
      if (this._particles.length >= 260) {
        const oldest = this._particles.shift();
        this.fxGroup.remove(oldest.mesh);
        oldest.mat.dispose();
      }
      const hex = palette[i % palette.length];
      const mat = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 1.0 });
      const mesh = new THREE.Mesh(this._geos.unitBox, mat);
      const size = (0.09 + Math.random() * 0.11) * Math.min(1.5, speedScale);
      mesh.scale.set(size, size, size);
      mesh.position.set(x, y, z);
      mesh.userData.__skipStreetRaycast = true;
      this.fxGroup.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const horiz = (1.2 + Math.random() * 3.4) * speedScale;
      const vy = (2.2 + Math.random() * 4.2) * speedScale;
      this._particles.push({
        mesh,
        mat,
        vx: Math.cos(angle) * horiz,
        vy,
        vz: Math.sin(angle) * horiz,
        gravity: 9.8 * (speedScale > 1.2 ? 0.65 : 1.0),
        age: 0,
        life: 0.65 + Math.random() * 0.55,
      });
    }
  }

  spawnFireworkBurst(x, y, z, mode = null) {
    const useMode = mode || this._lastPlayerState.mode || VIEW_MODES.STREET_1F;
    const isIndoor = useMode === VIEW_MODES.WALK || useMode === VIEW_MODES.DOLLHOUSE;
    const burstY = Number.isFinite(y)
      ? y
      : isIndoor
        ? FLOOR_Y_5F + 2.55
        : getOutdoorGroundY(x, z) + 8.5 + Math.random() * 4.0;

    this.sfx?.playFirework?.();
    const fireworkPalettes = [
      [0xfacc15, 0xfb7185, 0x38bdf8, 0xffffff],
      [0x4ade80, 0xa855f7, 0xfef08a, 0xf472b6],
      [0x22d3ee, 0xf97316, 0xe879f9, 0xfde047],
    ];
    const pal = fireworkPalettes[Math.floor(Math.random() * fireworkPalettes.length)];
    const count = isIndoor ? 22 : 34;
    const scale = isIndoor ? 0.85 : 1.65;
    this._spawnVoxelParticles(x, burstY, z, pal, count, scale);
  }

  _celebrateFireworksAroundPlayer(bursts = 4) {
    const ps = this._lastPlayerState;
    const isIndoor = ps.mode === VIEW_MODES.WALK || ps.mode === VIEW_MODES.DOLLHOUSE;
    const fwdX = -Math.sin(ps.yaw || 0);
    const fwdZ = -Math.cos(ps.yaw || 0);
    for (let i = 0; i < bursts; i += 1) {
      const spread = (i - (bursts - 1) * 0.5) * (isIndoor ? 1.2 : 3.2);
      const dist = (isIndoor ? 2.4 : 6.5) + i * (isIndoor ? 0.6 : 1.8);
      const bx = ps.x + fwdX * dist - fwdZ * spread;
      const bz = ps.z + fwdZ * dist + fwdX * spread;
      const by = isIndoor ? FLOOR_Y_5F + 2.35 + (i % 2) * 0.25 : getOutdoorGroundY(bx, bz) + 6.5 + i * 1.8;
      this.spawnFireworkBurst(bx, by, bz, ps.mode);
    }
  }

  _spawnDroppedCoins(originX, originY, originZ, mode, count = 4, coinValue = 12) {
    for (let i = 0; i < count; i += 1) {
      const mesh = this._createPickupVisual('gold_coin');
      mesh.position.set(originX, originY, originZ);
      this.fxGroup.add(mesh);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const speed = 1.6 + Math.random() * 1.9;
      this._droppedCoins.push({
        mesh,
        mode,
        value: coinValue,
        x: originX,
        y: originY,
        z: originZ,
        vx: Math.cos(angle) * speed,
        vy: 3.8 + Math.random() * 2.2,
        vz: Math.sin(angle) * speed,
        age: 0,
        life: 16.0,
      });
    }
  }

  _breakLuckyBlock(item, sourceLabel = '跳躍頂開') {
    if (!item || item.respawnTimer > 0) return;
    item.respawnTimer = 18.0;
    item.mesh.visible = false;
    this.sfx?.playLuckyBlock?.();

    const dropCount = 3 + Math.floor(Math.random() * 4); // 3 ~ 6 顆物理彈跳金幣
    const wy = item.baseY + item.hoverY;
    this._spawnDroppedCoins(item.x, wy, item.z, item.mode, dropCount, 12);
    this._spawnVoxelParticles(item.x, wy, item.z, [0xfacc15, 0x38bdf8, 0xf472b6, 0x4ade80], 20, 1.15);
    const instantBonus = this._addCoins(15, true);
    this._toast(`🎁 ${sourceLabel}問號幸運方塊！立刻獲得 +${instantBonus} 金幣並噴出 ${dropCount} 顆彈跳金幣！`);
  }

  // ==================== 3D 方塊平台踩踏高度解算 ====================

  /**
   * 當玩家跳躍高度高於方塊頂面並落下（或踏上低階方塊）時，回傳該方塊頂面額外高度 extraY，
   * 讓玩家能真正像《麥塊》一樣一階一階跳上漂浮草方塊平台與黃金擂台！
   */
  resolvePlatformHeight(x, z, mode, playerFootY) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return 0;
    let bestExtraY = 0;
    const footPad = 0.24;

    for (let i = 0; i < this._platforms.length; i += 1) {
      const p = this._platforms[i];
      if (p.mode !== mode) continue;
      if (p.stageId && this.activeStage?.id !== p.stageId) continue;
      if (Math.abs(x - p.x) > p.halfW + footPad || Math.abs(z - p.z) > p.halfD + footPad) continue;

      const platformTopY = p.baseGroundY + p.topExtraY;
      // 低於 0.38m 的矮階（如擂台地板）可直接走上；高空浮島方塊則於跳至頂面附近或上方時穩穩踩住
      const canLand =
        p.topExtraY <= 0.38 ||
        (Number.isFinite(playerFootY) && playerFootY >= platformTopY - 0.38);

      if (canLand && p.topExtraY > bestExtraY) {
        bestExtraY = p.topExtraY;
      }
    }
    return bestExtraY;
  }

  // ==================== 揮動泡棉劍／魔杖互動攻擊 ====================

  handlePlayerAttack(playerState = null) {
    const ps = playerState || this._lastPlayerState;
    if (!ps || this._attackCooldown > 0.08) {
      return { swung: false, hits: 0 };
    }
    this._attackCooldown = 0.24;

    const weaponId = this.wallet.equipped.weapon || 'wooden_foam_sword';
    const isDiamond = weaponId === 'foam_diamond_sword';
    const isFireworkWand = weaponId === 'firework_wand';
    const reach = isDiamond ? 3.6 : 2.75;
    const knockMult = isDiamond ? 1.6 : 1.0;

    this.sfx?.playSwordSwing?.();

    const fwdX = -Math.sin(ps.yaw || 0);
    const fwdZ = -Math.cos(ps.yaw || 0);
    const handY = (Number.isFinite(ps.y) ? ps.y : this._getGroundBaseY(ps.x, ps.z, ps.mode)) + 1.05;

    // 1. 生成揮劍弧光特效（若持繽紛煙火魔杖，額外在前方炸開絢麗 3D 體素煙火！）
    const arcColor = isFireworkWand ? 0xf472b6 : isDiamond ? 0x22d3ee : 0xfef08a;
    const arcMat = new THREE.MeshBasicMaterial({
      color: arcColor,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const arcMesh = new THREE.Mesh(this._geos.slashTorus, arcMat);
    arcMesh.position.set(ps.x + fwdX * 0.9, handY, ps.z + fwdZ * 0.9);
    arcMesh.rotation.set(Math.PI / 2, 0, -(ps.yaw || 0) - Math.PI * 0.4);
    if (isDiamond) arcMesh.scale.setScalar(1.32);
    arcMesh.userData.__skipStreetRaycast = true;
    this.fxGroup.add(arcMesh);
    this._slashArcs.push({ mesh: arcMesh, mat: arcMat, age: 0, life: 0.24 });

    if (isDiamond) {
      this._spawnVoxelParticles(
        ps.x + fwdX * 1.35,
        handY + 0.1,
        ps.z + fwdZ * 1.35,
        [0x22d3ee, 0xfacc15, 0xf472b6, 0x4ade80, 0xa855f7],
        10,
        0.85
      );
    }
    if (isFireworkWand) {
      const fxX = ps.x + fwdX * 4.2;
      const fxZ = ps.z + fwdZ * 4.2;
      const fxY = ps.mode === VIEW_MODES.WALK ? FLOOR_Y_5F + 2.35 : getOutdoorGroundY(fxX, fxZ) + 4.8;
      this.spawnFireworkBurst(fxX, fxY, fxZ, ps.mode);
    }

    let hitCount = 0;

    // 2. 檢查是否敲中半空中的問號幸運方塊（Lucky Block）
    for (let i = 0; i < this._ambientPickups.length; i += 1) {
      const item = this._ambientPickups[i];
      if (item.type !== 'lucky_block' || item.respawnTimer > 0 || item.mode !== ps.mode) continue;
      if (!item.alwaysActive && !this.gameMode) continue;
      const dx = item.x - ps.x;
      const dz = item.z - ps.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= reach + 0.35) {
        const dot = dist < 0.01 ? 1 : (dx / dist) * fwdX + (dz / dist) * fwdZ;
        if (dot > -0.15 || dist < 1.45) {
          this._breakLuckyBlock(item, isDiamond ? '鑽石泡棉神劍敲開' : '泡棉劍敲開');
          hitCount += 1;
        }
      }
    }

    // 3. 檢查是否揮劍擊中方塊小夥伴（常駐小夥伴 ＋ 關卡 4 擂台小勇士）
    const candidateBuddies = [...this._ambientBuddies];
    if (this.activeStage?.id === 'stage_1f_battle_arena' && this.activeStageState?.arenaFighters) {
      candidateBuddies.push(...this.activeStageState.arenaFighters);
    }

    for (let i = 0; i < candidateBuddies.length; i += 1) {
      const buddy = candidateBuddies[i];
      if (buddy.spec.mode !== ps.mode) continue;
      const dx = buddy.x - ps.x;
      const dz = buddy.z - ps.z;
      const dist = Math.hypot(dx, dz);
      if (dist > reach) continue;

      const dot = dist < 0.05 ? 1 : (dx / dist) * fwdX + (dz / dist) * fwdZ;
      if (dot < -0.1 && dist > 1.35) continue;

      hitCount += 1;
      this._applyFunBonkToBuddy(buddy, dx, dz, dist, knockMult, isDiamond);
    }

    // 4. 友善同事互動彩蛋：若揮劍掃到一般同事或園區鄰居附近，冒出歡樂彩色星星與讚美回呼（100% 零傷害保護 69 位員工！）
    if (hitCount === 0 && this._colleagueCheerCooldown <= 0) {
      this._checkFriendlyColleagueSparkle(ps, fwdX, fwdZ, reach);
    }

    return { swung: true, hits: hitCount, weaponId };
  }

  _applyFunBonkToBuddy(buddy, dx, dz, dist, knockMult, isDiamond) {
    this.sfx?.playBonkHit?.();
    const nx = dist > 0.05 ? dx / dist : -Math.sin(this._lastPlayerState.yaw || 0);
    const nz = dist > 0.05 ? dz / dist : -Math.cos(this._lastPlayerState.yaw || 0);

    // 麥塊經典白光閃爍＋向後高高拋物線彈飛！
    buddy.hitFlashTimer = 0.24;
    buddy.allBodyMeshes.forEach((m) => {
      m.material = this._mats.hitFlashWhite;
    });
    const horizImpulse = (buddy.spec.mode === VIEW_MODES.WALK ? 3.2 : 6.2) * knockMult;
    buddy.vx = nx * horizImpulse;
    buddy.vz = nz * horizImpulse;
    buddy.vy = (buddy.spec.mode === VIEW_MODES.WALK ? 3.2 : 5.4) * Math.min(1.35, knockMult);

    const hitY = this._getGroundBaseY(buddy.x, buddy.z, buddy.spec.mode) + 1.25;
    this._spawnVoxelParticles(
      buddy.x,
      hitY,
      buddy.z,
      isDiamond
        ? [0x22d3ee, 0xfacc15, 0xf472b6, 0x4ade80, 0xa855f7]
        : [0xfacc15, 0xfef08a, 0x38bdf8, 0xfb7185],
      isDiamond ? 18 : 12,
      1.1
    );

    if (buddy.isArenaFighter && this.activeStage?.id === 'stage_1f_battle_arena' && this.activeStageState) {
      buddy.hearts = Math.max(1, buddy.hearts - (isDiamond ? 2 : 1));
      this._updateBuddyHeartsBadge(buddy);
      this._spawnDroppedCoins(buddy.x, hitY, buddy.z, buddy.spec.mode, 2, 10);
      this._addCoins(10, true);

      this.activeStageState.progress += 1;
      const target = this.activeStage.targetCount;
      this.activeStageState.dynamicHint = `⚔️ 漂亮好劍！已歡樂擊退 ${this.activeStageState.progress} / ${target} 次！`;
      this._toast(`💥 咚！歡樂擊飛 ${buddy.spec.name}！（進度 ${this.activeStageState.progress} / ${target}）`);
      this._emitState();

      if (this.activeStageState.progress >= target) {
        this._completeActiveStage();
      }
    } else {
      // 常駐小夥伴陪練：噴出驚喜彈跳金幣並笑著回話，愛心跳動後自動回滿
      buddy.hearts = buddy.hearts <= 2 ? 5 : buddy.hearts - 1;
      this._updateBuddyHeartsBadge(buddy);
      this._spawnDroppedCoins(buddy.x, hitY, buddy.z, buddy.spec.mode, 1, 8);
      const gain = this._addCoins(5, true);
      const lines = buddy.spec.cheers || ['哈哈哈好痛快！再來玩！'];
      const line = lines[Math.floor(Math.random() * lines.length)];
      this._toast(`${buddy.spec.name}：「${line}」（+${gain} 金幣）`);
    }
  }

  _checkFriendlyColleagueSparkle(ps, fwdX, fwdZ, reach) {
    let list = null;
    if (typeof this.getColleaguePositions === 'function') {
      list = this.getColleaguePositions(ps.mode);
    } else if (this.peopleSystem) {
      const agents = ps.mode === VIEW_MODES.STREET_1F ? this.peopleSystem.outdoorAgents : this.peopleSystem.agents;
      if (Array.isArray(agents)) {
        list = agents.map((ag) => ({
          name: ag.spec?.name || '園區夥伴',
          x: ag.group?.position?.x ?? ag.x ?? 0,
          z: ag.group?.position?.z ?? ag.z ?? 0,
        }));
      }
    }
    if (!Array.isArray(list) || list.length === 0) return;

    for (let i = 0; i < list.length; i += 1) {
      const col = list[i];
      if (!Number.isFinite(col.x) || !Number.isFinite(col.z)) continue;
      const dx = col.x - ps.x;
      const dz = col.z - ps.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= reach + 0.25) {
        const dot = dist < 0.05 ? 1 : (dx / dist) * fwdX + (dz / dist) * fwdZ;
        if (dot > 0.0) {
          this._colleagueCheerCooldown = 2.4;
          const py = this._getGroundBaseY(col.x, col.z, ps.mode) + 1.55;
          this._spawnVoxelParticles(col.x, py, col.z, [0xfacc15, 0xf472b6, 0x38bdf8, 0x4ade80], 10, 0.75);
          const replies = [
            '哈哈好酷的泡棉劍！小心別敲到咖啡杯囉 😄',
            '哇～這把麥塊泡棉劍也太帥了吧！加油去闖關拿三星！✨',
            '嘿嘿好有活力喔！正門廣場有方塊小夥伴可以比武喔！🌟',
          ];
          const msg = replies[Math.floor(Math.random() * replies.length)];
          this._toast(`😊 ${col.name || '同事'}笑著揮手：「${msg}」`);
          break;
        }
      }
    }
  }

  // ==================== 五大園區闖關系統（載入、更新與結算） ====================

  _clearStageObjects() {
    const disposeGroup = (grp) => {
      grp.traverse((obj) => {
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m && !m.userData?.__sharedGameMat) {
              if (m.map && !m.map.userData?.__sharedGameTex) {
                m.map.dispose?.();
              }
              m.dispose?.();
            }
          });
        }
        if (obj.geometry && !obj.geometry.userData?.__sharedGameGeo) {
          obj.geometry.dispose?.();
        }
      });
      while (grp.children.length > 0) {
        grp.remove(grp.children[0]);
      }
    };
    disposeGroup(this.stageOutdoorGroup);
    disposeGroup(this.stageIndoorGroup);
    this._platforms = this._platforms.filter((p) => !p.stageId);
  }

  startStage(stageId) {
    const stage = GAME_STAGES.find((s) => s.id === stageId);
    if (!stage) {
      return { ok: false, reason: '找不到指定關卡' };
    }

    this._clearStageObjects();
    this.gameMode = true;
    this.hearts = this.maxHearts;
    this.activeStage = stage;
    this.activeStageState = {
      elapsed: 0,
      progress: 0,
      dynamicHint: stage.controlsHint,
      collectibles: [],
      bouncePads: [],
      gates: [],
      obstacles5F: [],
      arenaFighters: [],
      beaconGoal: null,
      redLightPhase: null,
      redLightLabel: '',
      redLightTimer: 0,
      redLightRunners: [],
      redLightDollHead: null,
      redLightLampMat: null,
      redLightChestLid: null,
      redLightPenaltyCooldown: 0,
      lastPlayerX: stage.spawn.pos[0],
      lastPlayerZ: stage.spawn.pos[2],
    };

    if (stage.id === 'stage_1f_pond_parkour') {
      this._buildStage1PondParkour();
    } else if (stage.id === 'stage_1f_turbo_rush') {
      this._buildStage2TurboRush();
    } else if (stage.id === 'stage_5f_crouch_maze') {
      this._buildStage3CrouchMaze();
    } else if (stage.id === 'stage_1f_battle_arena') {
      this._buildStage4BattleArena();
    } else if (stage.id === 'stage_1f_redlight') {
      this._buildStage5RedLight();
    }

    markSkipStreetRaycast(this.stageOutdoorGroup);
    markSkipStreetRaycast(this.stageIndoorGroup);
    this.onMaterialsCreated?.(this.root);

    this.onTeleportPlayer?.({
      mode: stage.spawn.mode,
      pos: [...stage.spawn.pos],
      footY: stage.spawn.footY,
      yaw: stage.spawn.yaw,
      pitch: stage.spawn.pitch ?? -0.04,
    });

    this.sfx?.playGreenLightGo?.();
    this._toast(`🚀 開始挑戰：${stage.title}！${stage.controlsHint}`);
    this._emitState();
    return { ok: true, stage };
  }

  abortStage({ silent = false } = {}) {
    if (!this.activeStage) return false;
    const oldTitle = this.activeStage.shortTitle;
    this._clearStageObjects();
    this.activeStage = null;
    this.activeStageState = null;
    if (!silent) {
      this._toast(`🏁 已離開「${oldTitle}」，隨時可以重新選關挑戰喔！`);
    }
    this._emitState();
    return true;
  }

  _completeActiveStage() {
    if (!this.activeStage || !this.activeStageState) return;
    const stage = this.activeStage;
    const elapsed = Number(this.activeStageState.elapsed.toFixed(1));
    const [t3, t2] = stage.starThresholds;
    const stars = elapsed <= t3 ? 3 : elapsed <= t2 ? 2 : 1;

    const prev = this.wallet.stageRecords[stage.id] || { stars: 0, bestTimeSec: null, clearedCount: 0 };
    this.wallet.stageRecords[stage.id] = {
      stars: Math.max(prev.stars || 0, stars),
      bestTimeSec: prev.bestTimeSec === null ? elapsed : Math.min(prev.bestTimeSec, elapsed),
      clearedCount: (prev.clearedCount || 0) + 1,
    };

    const reward = stage.rewardCoins;
    this._addCoins(reward, false);
    this.sfx?.playStageClear?.();
    this._celebrateFireworksAroundPlayer(5);

    const starStr = '⭐'.repeat(stars);
    this._toast(`🏆 恭喜過關【${stage.shortTitle}】！成績 ${elapsed} 秒（${starStr}），獲得賞金 +${reward} 枚金幣！`);

    this._clearStageObjects();
    this.activeStage = null;
    this.activeStageState = null;
    this._emitState();
  }

  _failActiveStage(reasonText) {
    if (!this.activeStage) return;
    const title = this.activeStage.shortTitle;
    this.sfx?.playStageFail?.();
    this._toast(`⏰ 【${title}】${reasonText}！別氣餒，送你 +20 鼓勵金幣，再試一次一定行！`);
    this._addCoins(20, false);
    this._clearStageObjects();
    this.activeStage = null;
    this.activeStageState = null;
    this._emitState();
  }

  // ---------- 關卡 1：水岸麥塊草方塊跑酷尋寶 ----------
  _buildStage1PondParkour() {
    const sState = this.activeStageState;
    const blockThickness = 0.52;

    STAGE1_PARKOUR_PLATFORMS.forEach((p, idx) => {
      const baseY = getOutdoorGroundY(p.x, p.z);
      const mat =
        p.style === 'diamond'
          ? this._mats.diamondBlock
          : p.style === 'gold'
            ? this._mats.goldBlock
            : this._mats.grassBlockMaterials;
      const mesh = new THREE.Mesh(this._geos.unitBox, mat);
      mesh.scale.set(p.w, blockThickness, p.d);
      mesh.position.set(p.x, baseY + p.topExtraY - blockThickness * 0.5, p.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.stageOutdoorGroup.add(mesh);

      // 底部木樁／光柱支撐視覺，讓小朋友更容易判斷草方塊地面投影位置！
      if (p.topExtraY > 0.8) {
        const pillarH = p.topExtraY - blockThickness;
        const pillar = new THREE.Mesh(
          this._geos.unitBox,
          new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.22 })
        );
        pillar.scale.set(0.28, pillarH, 0.28);
        pillar.position.set(p.x, baseY + pillarH * 0.5, p.z);
        this.stageOutdoorGroup.add(pillar);
      }

      this._platforms.push({
        id: `s1_plat_${idx}`,
        stageId: 'stage_1f_pond_parkour',
        mode: VIEW_MODES.STREET_1F,
        x: p.x,
        z: p.z,
        halfW: p.w * 0.5,
        halfD: p.d * 0.5,
        baseGroundY: baseY,
        topExtraY: p.topExtraY,
      });

      // 每個草方塊平台上放置 1 枚跑酷黃金方塊幣（共 12 枚！）
      const coinMesh = this._createPickupVisual('gold_coin');
      const coinY = baseY + p.topExtraY + 0.72;
      coinMesh.position.set(p.x, coinY, p.z);
      this.stageOutdoorGroup.add(coinMesh);
      sState.collectibles.push({
        x: p.x,
        y: coinY,
        z: p.z,
        mesh: coinMesh,
        collected: false,
        phase: idx * 0.5,
      });
    });

    // 地面救援與飛躍史萊姆超級彈跳墊
    STAGE1_BOUNCE_PADS.forEach((bp) => {
      const baseY = getOutdoorGroundY(bp.x, bp.z);
      const padMesh = this._createPickupVisual('slime_pad');
      padMesh.position.set(bp.x, baseY + 0.02, bp.z);
      padMesh.scale.setScalar(1.25);
      this.stageOutdoorGroup.add(padMesh);
      sState.bouncePads.push({ x: bp.x, z: bp.z, baseY, mesh: padMesh, cooldown: 0 });
    });

    // 終點黃金信標金字塔（Golden Beacon）
    const lastPlat = STAGE1_PARKOUR_PLATFORMS[STAGE1_PARKOUR_PLATFORMS.length - 1];
    const goalBaseY = getOutdoorGroundY(lastPlat.x, lastPlat.z) + lastPlat.topExtraY;
    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(lastPlat.x, goalBaseY, lastPlat.z);
    const core = new THREE.Mesh(this._geos.emeraldCore, this._mats.goldBright);
    core.scale.setScalar(1.8);
    core.position.y = 1.25;
    const beam = new THREE.Mesh(this._geos.unitBox, this._mats.beaconBeam);
    beam.scale.set(0.55, 16.0, 0.55);
    beam.position.y = 8.0;
    beaconGroup.add(core, beam);
    this.stageOutdoorGroup.add(beaconGroup);
    sState.beaconGoal = { x: lastPlat.x, y: goalBaseY, z: lastPlat.z, core, group: beaconGroup };
  }

  // ---------- 關卡 2：創新大道閃電衝刺金幣賽 ----------
  _buildStage2TurboRush() {
    const sState = this.activeStageState;
    let prevX = -10.5;
    let prevZ = 44.2;

    STAGE2_GATES.forEach((g, idx) => {
      const baseY = getOutdoorGroundY(g.x, g.z);
      const gateGroup = new THREE.Group();
      gateGroup.position.set(g.x, baseY, g.z);
      gateGroup.rotation.y = g.rotY;

      const pillarMat = g.isFinish ? this._mats.diamondBlock : this._mats.goldBlock;
      const glowMat = new THREE.MeshBasicMaterial({
        color: idx === 0 ? 0x4ade80 : g.isFinish ? 0x22d3ee : 0xfacc15,
        transparent: true,
        opacity: 0.75,
      });

      const leftPillar = new THREE.Mesh(this._geos.unitBox, pillarMat);
      leftPillar.scale.set(0.75, 4.2, 0.75);
      leftPillar.position.set(-2.5, 2.1, 0);
      const rightPillar = new THREE.Mesh(this._geos.unitBox, pillarMat);
      rightPillar.scale.set(0.75, 4.2, 0.75);
      rightPillar.position.set(2.5, 2.1, 0);
      const topBeam = new THREE.Mesh(this._geos.unitBox, pillarMat);
      topBeam.scale.set(5.8, 0.75, 0.85);
      topBeam.position.set(0, 4.4, 0);
      const curtain = new THREE.Mesh(this._geos.unitBox, glowMat);
      curtain.scale.set(4.2, 3.8, 0.14);
      curtain.position.set(0, 2.0, 0);

      gateGroup.add(leftPillar, rightPillar, topBeam, curtain);
      this.stageOutdoorGroup.add(gateGroup);

      sState.gates.push({
        index: idx,
        x: g.x,
        z: g.z,
        passed: false,
        group: gateGroup,
        glowMat,
      });

      // 在前一點與本道拱門之間鋪設閃電加速方塊與引導金幣線
      const midX = (prevX + g.x) * 0.5;
      const midZ = (prevZ + g.z) * 0.5;
      if (!isPointBlockedOutdoor(midX, midZ, 0.6)) {
        const boltY = getOutdoorGroundY(midX, midZ) + 0.72;
        const boltMesh = this._createPickupVisual(idx % 2 === 0 ? 'turbo_bolt' : 'gold_coin');
        boltMesh.position.set(midX, boltY, midZ);
        this.stageOutdoorGroup.add(boltMesh);
        sState.collectibles.push({
          x: midX,
          y: boltY,
          z: midZ,
          isTurbo: idx % 2 === 0,
          mesh: boltMesh,
          collected: false,
          phase: idx * 0.7,
        });
      }
      prevX = g.x;
      prevZ = g.z;
    });
  }

  // ---------- 關卡 3：5F 總部蹲跳特工能量搜查 ----------
  _buildStage3CrouchMaze() {
    const sState = this.activeStageState;

    // 1. 低矮紅石光束門（必按蹲下鑽過）與泡棉方塊矮欄（必按跳躍跨過）
    STAGE3_OBSTACLES_5F.forEach((ob) => {
      const grp = new THREE.Group();
      grp.position.set(ob.x, FLOOR_Y_5F, ob.z);
      if (ob.axis === 'x') {
        grp.rotation.y = Math.PI / 2;
      }

      if (ob.kind === 'crouch_laser') {
        // 雙側黑曜石方塊柱 ＋ 離地 1.05m~1.75m 雙道發光紅石光束橫樑（蹲下身高降低即可輕鬆鑽過！）
        const pL = new THREE.Mesh(this._geos.unitBox, this._mats.obsidian);
        pL.scale.set(0.24, 2.05, 0.24);
        pL.position.set(-ob.span * 0.5, 1.025, 0);
        const pR = new THREE.Mesh(this._geos.unitBox, this._mats.obsidian);
        pR.scale.set(0.24, 2.05, 0.24);
        pR.position.set(ob.span * 0.5, 1.025, 0);

        const beamMat = this._mats.redstoneLaser.clone();
        const beam1 = new THREE.Mesh(this._geos.unitBox, beamMat);
        beam1.scale.set(ob.span, 0.14, 0.14);
        beam1.position.set(0, 1.18, 0);
        const beam2 = new THREE.Mesh(this._geos.unitBox, beamMat);
        beam2.scale.set(ob.span, 0.14, 0.14);
        beam2.position.set(0, 1.56, 0);

        grp.add(pL, pR, beam1, beam2);
        sState.obstacles5F.push({ ...ob, group: grp, beamMat, bounceCooldown: 0 });
      } else {
        // 橘藍相間軟泡棉方塊跨欄（高 0.56m，跳躍即可輕鬆飛越！）
        const bar1 = new THREE.Mesh(this._geos.unitBox, this._mats.hurdleOrange);
        bar1.scale.set(ob.span, 0.28, 0.28);
        bar1.position.set(0, 0.42, 0);
        const legL = new THREE.Mesh(this._geos.unitBox, this._mats.hurdleBlue);
        legL.scale.set(0.24, 0.56, 0.34);
        legL.position.set(-ob.span * 0.44, 0.28, 0);
        const legR = new THREE.Mesh(this._geos.unitBox, this._mats.hurdleBlue);
        legR.scale.set(0.24, 0.56, 0.34);
        legR.position.set(ob.span * 0.44, 0.28, 0);

        grp.add(bar1, legL, legR);
        sState.obstacles5F.push({ ...ob, group: grp, bounceCooldown: 0 });
      }
      this.stageIndoorGroup.add(grp);
    });

    // 2. 10 顆發光 Wi-Fi 7 能量核心
    STAGE3_CORES_5F.forEach((pt, idx) => {
      const mesh = this._createPickupVisual('wifi_core');
      const cy = FLOOR_Y_5F + 0.85;
      mesh.position.set(pt.x, cy, pt.z);
      this.stageIndoorGroup.add(mesh);
      sState.collectibles.push({
        x: pt.x,
        y: cy,
        z: pt.z,
        mesh,
        collected: false,
        phase: idx * 0.55,
      });
    });
  }

  // ---------- 關卡 4：廣場歡樂泡棉劍方塊擂台 ----------
  _buildStage4BattleArena() {
    const sState = this.activeStageState;
    const cx = 0.0;
    const cz = 34.5;
    const baseY = getOutdoorGroundY(cx, cz);

    // 1. 13m × 13m 麥塊黃金黑曜石邊框擂台地板（微高 +0.10m 可直接平滑走上）
    const arenaFloor = new THREE.Mesh(
      this._geos.unitBox,
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 })
    );
    arenaFloor.scale.set(13.0, 0.1, 13.0);
    arenaFloor.position.set(cx, baseY + 0.05, cz);
    arenaFloor.receiveShadow = true;
    this.stageOutdoorGroup.add(arenaFloor);

    this._platforms.push({
      id: 's4_arena_floor',
      stageId: 'stage_1f_battle_arena',
      mode: VIEW_MODES.STREET_1F,
      x: cx,
      z: cz,
      halfW: 6.5,
      halfD: 6.5,
      baseGroundY: baseY,
      topExtraY: 0.1,
    });

    // 四邊金磚圍邊與四角火把發光柱
    const corners = [
      [-6.3, -6.3],
      [6.3, -6.3],
      [-6.3, 6.3],
      [6.3, 6.3],
    ];
    corners.forEach(([ox, oz]) => {
      const post = new THREE.Mesh(this._geos.unitBox, this._mats.goldBlock);
      post.scale.set(0.75, 2.2, 0.75);
      post.position.set(cx + ox, baseY + 1.1, cz + oz);
      const flame = new THREE.Mesh(this._geos.unitBox, this._mats.goldBright);
      flame.scale.set(0.45, 0.45, 0.45);
      flame.position.set(cx + ox, baseY + 2.42, cz + oz);
      this.stageOutdoorGroup.add(post, flame);
    });

    // 擂台兩側史萊姆超級跳墊（讓小朋友可以跳起來空中劈劍！）
    [
      [-3.8, 34.5],
      [3.8, 34.5],
    ].forEach(([bx, bz]) => {
      const pad = this._createPickupVisual('slime_pad');
      pad.position.set(bx, baseY + 0.11, bz);
      this.stageOutdoorGroup.add(pad);
      sState.bouncePads.push({ x: bx, z: bz, baseY: baseY + 0.1, mesh: pad, cooldown: 0 });
    });

    // 2. 召喚 4 位活潑可愛的「方塊陪練小勇士」
    const fighterSpecs = [
      {
        id: 'arena_f1',
        name: '⚔️ 擂台小剛',
        mode: VIEW_MODES.STREET_1F,
        homeX: -3.6,
        homeZ: 30.8,
        shirtHex: 0xef4444,
        pantsHex: 0x1e293b,
        swordHex: 0xfacc15,
        accentCss: '#f87171',
      },
      {
        id: 'arena_f2',
        name: '💎 閃亮小羽',
        mode: VIEW_MODES.STREET_1F,
        homeX: 3.6,
        homeZ: 30.8,
        shirtHex: 0x06b6d4,
        pantsHex: 0x312e81,
        swordHex: 0x22d3ee,
        accentCss: '#22d3ee',
      },
      {
        id: 'arena_f3',
        name: '🟢 旋風小奇',
        mode: VIEW_MODES.STREET_1F,
        homeX: -3.6,
        homeZ: 38.2,
        shirtHex: 0x22c55e,
        pantsHex: 0x1e3a8a,
        swordHex: 0x4ade80,
        accentCss: '#4ade80',
      },
      {
        id: 'arena_f4',
        name: '👑 金冠阿布',
        mode: VIEW_MODES.STREET_1F,
        homeX: 3.6,
        homeZ: 38.2,
        shirtHex: 0xa855f7,
        pantsHex: 0x334155,
        swordHex: 0xe879f9,
        accentCss: '#c084fc',
      },
    ];

    fighterSpecs.forEach((sp) => {
      const fighter = this._createVoxelBuddy(sp, true);
      this.stageOutdoorGroup.add(fighter.group);
      sState.arenaFighters.push(fighter);
    });
  }

  // ---------- 關卡 5：123 木頭人多人搶寶箱派對 ----------
  _buildStage5RedLight() {
    const sState = this.activeStageState;
    sState.redLightPhase = 'green';
    sState.redLightTimer = 3.8;
    sState.redLightLabel = '🟢 綠燈快衝！木頭人娃娃背對唱歌中～';

    // 起跑線與終點線色帶
    const startBaseY = getOutdoorGroundY(-10.0, 51.5);
    const startLine = new THREE.Mesh(this._geos.unitBox, this._mats.turboCyan);
    startLine.scale.set(11.0, 0.04, 0.45);
    startLine.position.set(-10.0, startBaseY + 0.02, 51.5);

    const goalX = -10.0;
    const goalZ = 96.0;
    const goalBaseY = getOutdoorGroundY(goalX, goalZ);
    const finishLine = new THREE.Mesh(this._geos.unitBox, this._mats.goldBright);
    finishLine.scale.set(11.0, 0.05, 0.65);
    finishLine.position.set(goalX, goalBaseY + 0.03, goalZ - 1.8);
    this.stageOutdoorGroup.add(startLine, finishLine);

    // 1. 巨型 3.8m 麥塊方塊木頭人娃娃（綠燈背對玩家 rotation.y = Math.PI，紅燈轉頭 rotation.y = 0！）
    const dollGroup = new THREE.Group();
    dollGroup.position.set(goalX - 2.2, goalBaseY, goalZ + 0.8);

    const orangeDress = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 });
    const yellowShirt = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.6 });
    const whiteSock = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
    const hairDark = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.8 });

    const legL = new THREE.Mesh(this._geos.unitBox, whiteSock);
    legL.scale.set(0.42, 1.15, 0.42);
    legL.position.set(-0.34, 0.575, 0);
    const legR = new THREE.Mesh(this._geos.unitBox, whiteSock);
    legR.scale.set(0.42, 1.15, 0.42);
    legR.position.set(0.34, 0.575, 0);

    const dress = new THREE.Mesh(this._geos.unitBox, orangeDress);
    dress.scale.set(1.35, 1.25, 0.78);
    dress.position.set(0, 1.72, 0);
    const collar = new THREE.Mesh(this._geos.unitBox, yellowShirt);
    collar.scale.set(1.15, 0.42, 0.82);
    collar.position.set(0, 2.22, 0);

    const dollHeadPivot = new THREE.Group();
    dollHeadPivot.position.set(0, 2.42, 0);
    dollHeadPivot.rotation.y = Math.PI; // 初始綠燈背對玩家（玩家在 z=50，娃娃在 z=96，正臉 -Z 為面向玩家）

    const dollFaceTex = createPixelTexture(
      16,
      (ctx) => {
        ctx.fillStyle = '#fde2c4';
        ctx.fillRect(0, 0, 16, 16);
        ctx.fillStyle = '#1e1b18';
        ctx.fillRect(0, 0, 16, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(2, 6, 4, 3);
        ctx.fillRect(10, 6, 4, 3);
        ctx.fillStyle = '#111827';
        ctx.fillRect(3, 6, 2, 3);
        ctx.fillRect(11, 6, 2, 3);
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(2, 10, 2, 2);
        ctx.fillRect(12, 10, 2, 2);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(6, 12, 4, 2);
      },
      0xfde2c4
    );
    const faceMat = new THREE.MeshStandardMaterial({ map: dollFaceTex, roughness: 0.6 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfde2c4, roughness: 0.6 });
    // 注意 BoxGeometry 第 5 面 (index 5) 為 -Z（轉頭面向 z=50 玩家之方向）
    const headBox = new THREE.Mesh(this._geos.unitBox, [skinMat, skinMat, hairDark, skinMat, hairDark, faceMat]);
    headBox.scale.set(1.08, 1.08, 1.08);
    headBox.position.y = 0.54;

    const pigtailL = new THREE.Mesh(this._geos.unitBox, hairDark);
    pigtailL.scale.set(0.32, 0.45, 0.32);
    pigtailL.position.set(-0.68, 0.48, 0);
    const pigtailR = new THREE.Mesh(this._geos.unitBox, hairDark);
    pigtailR.scale.set(0.32, 0.45, 0.32);
    pigtailR.position.set(0.68, 0.48, 0);
    dollHeadPivot.add(headBox, pigtailL, pigtailR);

    // 頭頂超醒目紅綠燈大光球
    const lampMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const lampSphere = new THREE.Mesh(this._geos.unitBox, lampMat);
    lampSphere.scale.set(0.75, 0.75, 0.75);
    lampSphere.position.set(0, 4.15, 0);

    dollGroup.add(legL, legR, dress, collar, dollHeadPivot, lampSphere);
    this.stageOutdoorGroup.add(dollGroup);
    sState.redLightDollHead = dollHeadPivot;
    sState.redLightLampMat = lampMat;

    // 2. 終點「🏆 黃金大寶箱」
    const chestGroup = new THREE.Group();
    chestGroup.position.set(goalX + 1.6, goalBaseY, goalZ);
    const chestBase = new THREE.Mesh(this._geos.unitBox, this._mats.goldBlock);
    chestBase.scale.set(1.65, 0.95, 1.15);
    chestBase.position.y = 0.475;
    const chestLidPivot = new THREE.Group();
    chestLidPivot.position.set(0, 0.95, 0.55);
    const lidMesh = new THREE.Mesh(this._geos.unitBox, this._mats.goldBright);
    lidMesh.scale.set(1.7, 0.48, 1.2);
    lidMesh.position.set(0, 0.24, -0.55);
    chestLidPivot.add(lidMesh);
    const chestBeam = new THREE.Mesh(this._geos.unitBox, this._mats.beaconBeam);
    chestBeam.scale.set(0.7, 12.0, 0.7);
    chestBeam.position.y = 6.0;
    chestGroup.add(chestBase, chestLidPivot, chestBeam);
    this.stageOutdoorGroup.add(chestGroup);
    sState.redLightChestLid = chestLidPivot;
    sState.beaconGoal = { x: goalX + 0.4, y: goalBaseY, z: goalZ };

    // 3. 4 位同場競速的方塊小夥伴選手！
    const runnerSpecs = [
      { id: 'rl_1', name: '🏃 阿方', x: -13.6, speed: 4.1, shirtHex: 0x38bdf8, pantsHex: 0x1e3a8a },
      { id: 'rl_2', name: '🏃 小圓', x: -11.6, speed: 3.7, shirtHex: 0xf472b6, pantsHex: 0x581c87 },
      { id: 'rl_3', name: '🏃 麥麥', x: -8.2, speed: 4.3, shirtHex: 0x4ade80, pantsHex: 0x064e3b },
      { id: 'rl_4', name: '🏃 皮皮', x: -6.2, speed: 3.9, shirtHex: 0xfacc15, pantsHex: 0x7c2d12 },
    ];
    runnerSpecs.forEach((rs) => {
      const buddy = this._createVoxelBuddy(
        {
          id: rs.id,
          name: rs.name,
          mode: VIEW_MODES.STREET_1F,
          homeX: rs.x,
          homeZ: 50.5,
          shirtHex: rs.shirtHex,
          pantsHex: rs.pantsHex,
          accentCss: '#fde047',
        },
        false
      );
      buddy.yaw = 0;
      buddy.runSpeed = rs.speed;
      buddy.clumsyTimer = 2.0 + Math.random() * 6.0;
      this.stageOutdoorGroup.add(buddy.group);
      sState.redLightRunners.push(buddy);
    });
  }

  // ==================== 每幀主更新迴圈 ====================

  update(dt, elapsed, playerState = null, playerDanceInfo = null) {
    const clampedDt = Math.min(Math.max(dt || 0.016, 0.001), 0.1);
    if (playerState) {
      this._lastPlayerState = { ...this._lastPlayerState, ...playerState };
    }
    const ps = this._lastPlayerState;

    // 依目前樓層檢視模式切換 5F / 1F 遊戲物件可見度
    const showIndoor = ps.mode === VIEW_MODES.WALK || ps.mode === VIEW_MODES.DOLLHOUSE;
    const showOutdoor = ps.mode === VIEW_MODES.STREET_1F || ps.mode === VIEW_MODES.CAMPUS;
    this.indoorGroup.visible = showIndoor;
    this.outdoorGroup.visible = showOutdoor;

    // 計時器遞減
    let hudDirty = false;
    if (this._attackCooldown > 0) this._attackCooldown = Math.max(0, this._attackCooldown - clampedDt);
    if (this._colleagueCheerCooldown > 0) {
      this._colleagueCheerCooldown = Math.max(0, this._colleagueCheerCooldown - clampedDt);
    }
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - clampedDt);
      if (this.comboTimer === 0 && this.comboCount > 0) {
        this.comboCount = 0;
        hudDirty = true;
      }
    }
    if (this.speedBuffTimer > 0) {
      const prevCeil = Math.ceil(this.speedBuffTimer);
      this.speedBuffTimer = Math.max(0, this.speedBuffTimer - clampedDt);
      if (Math.ceil(this.speedBuffTimer) !== prevCeil) hudDirty = true;
    }
    if (this.jumpBuffTimer > 0) {
      const prevCeil = Math.ceil(this.jumpBuffTimer);
      this.jumpBuffTimer = Math.max(0, this.jumpBuffTimer - clampedDt);
      if (Math.ceil(this.jumpBuffTimer) !== prevCeil) hudDirty = true;
    }
    if (this.shieldBuffTimer > 0) {
      const prevCeil = Math.ceil(this.shieldBuffTimer);
      this.shieldBuffTimer = Math.max(0, this.shieldBuffTimer - clampedDt);
      if (Math.ceil(this.shieldBuffTimer) !== prevCeil) hudDirty = true;
    }

    // 1. 更新路上常駐與遊戲模式散落道具（旋轉、皇冠磁鐵吸金、踩彈跳墊、跳頂問號幸運方塊）
    this._updateAmbientPickups(clampedDt, elapsed, ps);

    // 2. 更新幸運方塊／對戰噴出的物理彈跳金幣
    this._updateDroppedCoins(clampedDt, ps);

    // 3. 更新常駐方塊小夥伴（漫步、彈飛物理、K-Pop 8m 舞台隊形同步伴舞！）
    this._updateAmbientBuddies(clampedDt, elapsed, ps, playerDanceInfo);

    // 4. 若裝備 K-Pop 巨星霓虹舞台且正在跳舞，持續灑落七彩方塊彩紙！
    if (playerDanceInfo?.isDancing && this.wallet.equipped.spotlight === 'kpop_spotlight') {
      this._danceConfettiAccum += clampedDt;
      if (this._danceConfettiAccum >= 0.14) {
        this._danceConfettiAccum = 0;
        const baseY = Number.isFinite(ps.y) ? ps.y : this._getGroundBaseY(ps.x, ps.z, ps.mode);
        this._spawnVoxelParticles(
          ps.x + (Math.random() - 0.5) * 2.2,
          baseY + 2.2,
          ps.z + (Math.random() - 0.5) * 2.2,
          [0xf472b6, 0x22d3ee, 0xfacc15, 0xa855f7, 0x4ade80],
          4,
          0.55
        );
      }
    }

    // 5. 更新進行中的園區闖關挑戰
    if (this.activeStage && this.activeStageState) {
      this._updateActiveStage(clampedDt, elapsed, ps);
      hudDirty = true;
    }

    // 6. 更新揮劍弧光與體素爆炸粒子
    this._updateVisualEffects(clampedDt);

    if (hudDirty) {
      this._emitState();
    }
  }

  _updateAmbientPickups(dt, elapsed, ps) {
    const magnetRadius = this.getMovementMultipliers().magnetRadius;
    const playerFootY = Number.isFinite(ps.y) ? ps.y : this._getGroundBaseY(ps.x, ps.z, ps.mode);

    for (let i = 0; i < this._ambientPickups.length; i += 1) {
      const item = this._ambientPickups[i];
      const allowed = item.alwaysActive || this.gameMode;
      if (!allowed) {
        item.mesh.visible = false;
        continue;
      }

      if (item.respawnTimer > 0) {
        item.respawnTimer = Math.max(0, item.respawnTimer - dt);
        if (item.respawnTimer === 0) {
          item.mesh.position.set(item.x, item.baseY + item.hoverY, item.z);
          item.mesh.visible = true;
        }
        continue;
      }

      item.mesh.visible = true;

      // 旋轉與輕快浮動動畫
      if (item.type === 'slime_pad') {
        if (item.bounceCooldown > 0) item.bounceCooldown = Math.max(0, item.bounceCooldown - dt);
        if (item.squashTimer > 0) {
          item.squashTimer = Math.max(0, item.squashTimer - dt);
          const s = 1 + Math.sin((item.squashTimer / 0.35) * Math.PI) * 0.35;
          item.mesh.scale.set(s, 1 / s, s);
        } else {
          item.mesh.scale.set(1, 1, 1);
        }
      } else {
        item.mesh.rotation.y = elapsed * 2.2 + item.phase;
        const bob = Math.sin(elapsed * 3.2 + item.phase) * 0.1;
        item.mesh.position.y = item.baseY + item.hoverY + bob;
      }

      if (item.mode !== ps.mode) continue;

      const dx = ps.x - item.mesh.position.x;
      const dz = ps.z - item.mesh.position.z;
      const horizDist = Math.hypot(dx, dz);

      // 問號幸運方塊：從下方跳起來一頭頂開！
      if (item.type === 'lucky_block') {
        const jumpOff = Number(ps.jumpOffsetY) || Math.max(0, playerFootY - item.baseY);
        if (horizDist <= 1.12 && jumpOff >= 0.3) {
          this._breakLuckyBlock(item, '跳起來頂開');
        }
        continue;
      }

      // 史萊姆超級彈跳墊：踩上去立即高彈跳 ＋ 10 秒 1.45× 跳躍加成！
      if (item.type === 'slime_pad') {
        if (horizDist <= 1.05 && Math.abs(playerFootY - item.baseY) <= 0.75 && item.bounceCooldown <= 0) {
          item.bounceCooldown = 0.48;
          item.squashTimer = 0.35;
          this.jumpBuffTimer = 10.0;
          const velY = ps.mode === VIEW_MODES.WALK ? 5.2 : 9.4;
          this.sfx?.playBouncePad?.();
          this.onBouncePlayer?.(velY);
          this._spawnVoxelParticles(item.x, item.baseY + 0.3, item.z, [0x4ade80, 0x86efac, 0xfef08a], 12, 0.9);
          this._toast('🟢 ㄉㄨㄞ～史萊姆超級彈跳！獲得 10 秒 1.45× 跳躍加成！');
          this._emitState();
        }
        continue;
      }

      // 金幣與綠寶石支援皇冠磁鐵自動飛向玩家！
      if ((item.type === 'gold_coin' || item.type === 'emerald_block') && horizDist <= magnetRadius && horizDist > 0.75) {
        const pullSpeed = Math.min(1, dt * 9.5);
        item.mesh.position.x += dx * pullSpeed;
        item.mesh.position.z += dz * pullSpeed;
      }

      // 拾取判定
      const collectDist = item.type === 'gold_coin' || item.type === 'emerald_block' ? 1.15 : 1.1;
      if (horizDist <= collectDist && Math.abs(playerFootY + 0.8 - item.mesh.position.y) <= 1.65) {
        item.respawnTimer = this.gameMode ? 14.0 : 20.0;
        item.mesh.visible = false;
        const py = item.mesh.position.y;

        if (item.type === 'gold_coin') {
          const gain = this._addCoins(10, true);
          this.sfx?.playCoin?.(this.comboCount);
          this._spawnVoxelParticles(item.mesh.position.x, py, item.mesh.position.z, [0xfacc15, 0xfef08a], 8, 0.75);
          if (this.comboCount >= 3) {
            this._toast(`🪙 連擊 ${this.comboCount} Combo！金幣 +${gain}！`);
          }
        } else if (item.type === 'emerald_block') {
          const gain = this._addCoins(40, true);
          this.sfx?.playEmerald?.();
          this._spawnVoxelParticles(item.mesh.position.x, py, item.mesh.position.z, [0x10b981, 0x6ee7b7, 0xfef08a], 14, 0.95);
          this._toast(`💎 撿到閃亮綠寶石方塊！金幣 +${gain}！`);
        } else if (item.type === 'turbo_bolt') {
          this.speedBuffTimer = 10.0;
          this.sfx?.playPowerup?.('speed');
          this._spawnVoxelParticles(item.mesh.position.x, py, item.mesh.position.z, [0x38bdf8, 0xfacc15, 0xffffff], 14, 1.0);
          this._toast('⚡ 超級閃電衝刺！10 秒內移動速度 1.75 倍！');
          this._emitState();
        } else if (item.type === 'golden_apple') {
          this.hearts = this.maxHearts;
          this.shieldBuffTimer = 6.0;
          this.sfx?.playPowerup?.('shield');
          this._spawnVoxelParticles(item.mesh.position.x, py, item.mesh.position.z, [0xfbbf24, 0xf43f5e, 0xfef08a], 14, 0.95);
          this._toast('🍎 吃下黃金蘋果愛心！補滿 5 顆愛心 ❤️❤️❤️❤️❤️ ＋ 6 秒星光護盾！');
          this._emitState();
        }
      }
    }
  }

  _updateDroppedCoins(dt, ps) {
    const magnetRadius = this.getMovementMultipliers().magnetRadius;
    for (let i = this._droppedCoins.length - 1; i >= 0; i -= 1) {
      const c = this._droppedCoins[i];
      c.age += dt;
      if (c.age >= c.life) {
        this.fxGroup.remove(c.mesh);
        this._droppedCoins.splice(i, 1);
        continue;
      }

      const groundY = this._getGroundBaseY(c.x, c.z, c.mode) + 0.35;
      c.vy -= 12.5 * dt;
      const nextX = c.x + c.vx * dt;
      const nextZ = c.z + c.vz * dt;

      const blocked =
        c.mode === VIEW_MODES.WALK
          ? Boolean(this.collision?.hitsCollider?.(nextX, nextZ, 0.25))
          : isPointBlockedOutdoor(nextX, nextZ, 0.45);
      if (!blocked) {
        c.x = nextX;
        c.z = nextZ;
      } else {
        c.vx *= -0.5;
        c.vz *= -0.5;
      }

      c.y += c.vy * dt;
      if (c.y <= groundY) {
        c.y = groundY;
        c.vy = Math.abs(c.vy) * 0.48;
        c.vx *= 0.72;
        c.vz *= 0.72;
      }

      if (c.mode === ps.mode) {
        const dx = ps.x - c.x;
        const dz = ps.z - c.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= magnetRadius && c.age > 0.22) {
          c.x += dx * Math.min(1, dt * 11.0);
          c.z += dz * Math.min(1, dt * 11.0);
        }
        if (dist <= 1.05 && c.age > 0.18) {
          this._addCoins(c.value, true);
          this.sfx?.playCoin?.(this.comboCount);
          this._spawnVoxelParticles(c.x, c.y, c.z, [0xfacc15, 0xfef08a], 6, 0.65);
          this.fxGroup.remove(c.mesh);
          this._droppedCoins.splice(i, 1);
          continue;
        }
      }

      c.mesh.position.set(c.x, c.y, c.z);
      c.mesh.rotation.y += dt * 4.5;
    }
  }

  _applyBuddyPhysicsAndPose(buddy, dt, elapsed, danceInfo = null, playerPos = null) {
    // 擊中白光閃爍復原
    if (buddy.hitFlashTimer > 0) {
      buddy.hitFlashTimer = Math.max(0, buddy.hitFlashTimer - dt);
      if (buddy.hitFlashTimer === 0) {
        buddy.allBodyMeshes.forEach((m) => {
          m.material = m.userData.__origMaterial;
        });
      }
    }

    // 彈飛與重力物理
    const isKnocked = Math.hypot(buddy.vx, buddy.vz) > 0.15 || buddy.yOffset > 0.01 || buddy.vy > 0;
    if (isKnocked) {
      buddy.vy -= 14.5 * dt;
      buddy.yOffset += buddy.vy * dt;
      const nx = buddy.x + buddy.vx * dt;
      const nz = buddy.z + buddy.vz * dt;
      const blocked =
        buddy.spec.mode === VIEW_MODES.WALK
          ? Boolean(this.collision?.hitsCollider?.(nx, nz, 0.35))
          : isPointBlockedOutdoor(nx, nz, 0.6);
      if (!blocked) {
        buddy.x = nx;
        buddy.z = nz;
      } else {
        buddy.vx *= -0.4;
        buddy.vz *= -0.4;
      }
      if (buddy.yOffset <= 0) {
        buddy.yOffset = 0;
        buddy.vy = 0;
        buddy.vx *= Math.max(0, 1 - dt * 8.5);
        buddy.vz *= Math.max(0, 1 - dt * 8.5);
      }
    }

    // K-Pop 全員同步伴舞動畫！（當玩家在 8m~10m 內跳舞時自動跑進舞台隊形同步熱舞！）
    const canJoinDance =
      !buddy.isArenaFighter &&
      danceInfo?.isDancing &&
      playerPos &&
      buddy.spec.mode === playerPos.mode &&
      Math.hypot(buddy.spec.homeX - playerPos.x, buddy.spec.homeZ - playerPos.z) <= 10.5;

    if (canJoinDance && !isKnocked) {
      const slotOffsets = [
        [-1.65, -1.35],
        [1.65, -1.35],
        [-2.85, -0.55],
        [2.85, -0.55],
      ];
      const [ox, oz] = slotOffsets[buddy.danceIndex % slotOffsets.length];
      const cosY = Math.cos(playerPos.yaw || 0);
      const sinY = Math.sin(playerPos.yaw || 0);
      // 轉換至玩家身後兩側伴舞 V 字隊形
      const targetX = playerPos.x + ox * cosY - oz * sinY;
      const targetZ = playerPos.z + ox * sinY + oz * cosY;

      const blocked =
        buddy.spec.mode === VIEW_MODES.WALK
          ? Boolean(this.collision?.hitsCollider?.(targetX, targetZ, 0.32))
          : isPointBlockedOutdoor(targetX, targetZ, 0.55);

      if (!blocked) {
        buddy.x += (targetX - buddy.x) * Math.min(1, dt * 4.2);
        buddy.z += (targetZ - buddy.z) * Math.min(1, dt * 4.2);
      }
      // 面向與玩家相同舞台正面（玩家正臉或相機方向）
      buddy.yaw = (playerPos.yaw || 0) + Math.PI;

      const beat = (Number(danceInfo.beatPhase) || elapsed * 2.2) * Math.PI * 2;
      const emote = danceInfo.emoteId || 'kpop_gangnam';

      if (emote === 'kpop_gangnam') {
        // 🐴 江南騎馬舞：彈性馬步跳躍 ＋ 雙手交疊握韁繩 / 舉右手旋轉甩繩！
        buddy.yOffset = Math.abs(Math.sin(beat)) * 0.22;
        const lassoMeasure = Math.floor((Number(danceInfo.beatPhase) || elapsed * 2.2) / 4) % 2 === 1;
        buddy.leftArmPivot.rotation.set(-1.1 + Math.sin(beat * 2) * 0.22, 0.38, 0.25);
        if (lassoMeasure) {
          buddy.rightArmPivot.rotation.set(-2.55, 0, Math.sin(beat * 2) * 0.55);
        } else {
          buddy.rightArmPivot.rotation.set(-1.1 + Math.sin(beat * 2) * 0.22, -0.38, -0.25);
        }
        buddy.leftLegPivot.rotation.z = -0.22 - Math.abs(Math.sin(beat)) * 0.18;
        buddy.rightLegPivot.rotation.z = 0.22 + Math.abs(Math.cos(beat)) * 0.18;
        buddy.headPivot.rotation.y = Math.sin(beat) * 0.18;
      } else if (emote === 'kpop_apt') {
        // ⚡ APT. 交叉手節奏舞：胸前雙手上下交替疊樓梯 ＋ 俏皮歪頭扭腰！
        const alt = Math.sin(beat);
        buddy.yOffset = Math.abs(Math.cos(beat)) * 0.1;
        buddy.leftArmPivot.rotation.set(-1.35 + alt * 0.42, 0.52, 0.2);
        buddy.rightArmPivot.rotation.set(-1.35 - alt * 0.42, -0.52, -0.2);
        buddy.headPivot.rotation.z = alt * 0.26;
        buddy.rigRoot.rotation.y = alt * 0.22;
        buddy.leftLegPivot.rotation.x = alt * 0.35;
        buddy.rightLegPivot.rotation.x = -alt * 0.35;
      } else {
        // ✨ 偶像活力舞 / 歡慶熱舞：高速雙臂揮舞與大愛心！
        const wave = Math.sin(beat);
        buddy.yOffset = Math.abs(wave) * 0.18;
        buddy.leftArmPivot.rotation.set(-2.3 + wave * 0.45, 0, -0.35);
        buddy.rightArmPivot.rotation.set(-2.3 - wave * 0.45, 0, 0.35);
        buddy.leftLegPivot.rotation.x = -wave * 0.45;
        buddy.rightLegPivot.rotation.x = wave * 0.45;
        buddy.headPivot.rotation.z = Math.cos(beat) * 0.18;
      }
    } else if (!isKnocked && !buddy.isArenaFighter) {
      // 悠閒回歸家園點位輕快散步並向玩家揮手
      buddy.rigRoot.rotation.y = 0;
      buddy.headPivot.rotation.set(0, 0, 0);
      buddy.leftLegPivot.rotation.z = 0;
      buddy.rightLegPivot.rotation.z = 0;

      const t = elapsed * 0.9 + buddy.wanderPhase;
      const targetX = buddy.spec.homeX + Math.cos(t) * (buddy.spec.roamRadius || 1.2) * 0.55;
      const targetZ = buddy.spec.homeZ + Math.sin(t * 0.8) * (buddy.spec.roamRadius || 1.2) * 0.55;
      const dx = targetX - buddy.x;
      const dz = targetZ - buddy.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.08) {
        const step = Math.min(d, 1.35 * dt);
        const nx = buddy.x + (dx / d) * step;
        const nz = buddy.z + (dz / d) * step;
        const blocked =
          buddy.spec.mode === VIEW_MODES.WALK
            ? Boolean(this.collision?.hitsCollider?.(nx, nz, 0.32))
            : isPointBlockedOutdoor(nx, nz, 0.55);
        if (!blocked) {
          buddy.x = nx;
          buddy.z = nz;
        }
        buddy.yaw = Math.atan2(dx, dz);
      }
      const walkSwing = Math.sin(elapsed * 5.2 + buddy.wanderPhase) * 0.45;
      buddy.leftLegPivot.rotation.x = walkSwing;
      buddy.rightLegPivot.rotation.x = -walkSwing;
      buddy.leftArmPivot.rotation.set(-walkSwing * 0.7, 0, 0);
      buddy.rightArmPivot.rotation.set(walkSwing * 0.7 - 0.35, 0, 0);

      // 常駐小夥伴自動回滿愛心
      if (buddy.hearts < buddy.maxHearts && Math.random() < dt * 0.6) {
        buddy.hearts = buddy.maxHearts;
        this._updateBuddyHeartsBadge(buddy);
      }
    }

    const baseY = this._getGroundBaseY(buddy.x, buddy.z, buddy.spec.mode);
    buddy.group.position.set(buddy.x, baseY + buddy.yOffset, buddy.z);
    buddy.group.rotation.y = buddy.yaw;
  }

  _updateAmbientBuddies(dt, elapsed, ps, playerDanceInfo) {
    for (let i = 0; i < this._ambientBuddies.length; i += 1) {
      this._applyBuddyPhysicsAndPose(this._ambientBuddies[i], dt, elapsed, playerDanceInfo, ps);
    }
  }

  _updateActiveStage(dt, elapsed, ps) {
    const stage = this.activeStage;
    const sState = this.activeStageState;
    if (!stage || !sState) return;

    sState.elapsed += dt;
    if (sState.elapsed >= stage.timeLimitSec) {
      this._failActiveStage('時間到囉');
      return;
    }

    const playerFootY = Number.isFinite(ps.y) ? ps.y : this._getGroundBaseY(ps.x, ps.z, ps.mode);

    // 關卡 1：水岸麥塊草方塊跑酷尋寶
    if (stage.id === 'stage_1f_pond_parkour') {
      for (const bp of sState.bouncePads) {
        if (bp.cooldown > 0) bp.cooldown = Math.max(0, bp.cooldown - dt);
        if (ps.mode === VIEW_MODES.STREET_1F && Math.hypot(ps.x - bp.x, ps.z - bp.z) <= 1.25 && bp.cooldown <= 0) {
          if (Math.abs(playerFootY - bp.baseY) <= 0.9) {
            bp.cooldown = 0.45;
            this.jumpBuffTimer = Math.max(this.jumpBuffTimer, 10.0);
            this.sfx?.playBouncePad?.();
            this.onBouncePlayer?.(9.8);
            this._spawnVoxelParticles(bp.x, bp.baseY + 0.4, bp.z, [0x4ade80, 0xfef08a], 12, 1.0);
          }
        }
      }

      for (const c of sState.collectibles) {
        if (c.collected) continue;
        c.mesh.rotation.y = elapsed * 2.8 + c.phase;
        if (
          ps.mode === VIEW_MODES.STREET_1F &&
          Math.hypot(ps.x - c.x, ps.z - c.z) <= 1.45 &&
          Math.abs(playerFootY + 0.85 - c.y) <= 1.75
        ) {
          c.collected = true;
          c.mesh.visible = false;
          sState.progress += 1;
          this._addCoins(10, true);
          this.sfx?.playCoin?.(sState.progress);
          this._spawnVoxelParticles(c.x, c.y, c.z, [0xfacc15, 0xfef08a, 0x38bdf8], 10, 0.85);
          sState.dynamicHint =
            sState.progress >= stage.targetCount
              ? '🌟 12 枚跑酷金幣全收齊啦！快踏上終點黃金信標台過關！'
              : `🪙 已收集 ${sState.progress} / ${stage.targetCount} 枚跑酷金幣，繼續往黃金信標跳躍！`;
        }
      }

      if (sState.beaconGoal) {
        sState.beaconGoal.core.rotation.y = elapsed * 2.4;
        const g = sState.beaconGoal;
        if (ps.mode === VIEW_MODES.STREET_1F && Math.hypot(ps.x - g.x, ps.z - g.z) <= 2.2) {
          // 兒童友善設計：抵達終點黃金信標高台時，若只差最後 1~2 枚金幣自動吸納補齊，開心拿過關煙火！
          if (sState.progress >= stage.targetCount - 2) {
            sState.progress = stage.targetCount;
            this._completeActiveStage();
            return;
          }
          sState.dynamicHint = `🌟 已抵達信標台！還差 ${stage.targetCount - sState.progress} 枚草方塊金幣就過關囉！`;
        }
      }
    }

    // 關卡 2：創新大道閃電衝刺金幣賽
    else if (stage.id === 'stage_1f_turbo_rush') {
      for (const c of sState.collectibles) {
        if (c.collected) continue;
        c.mesh.rotation.y = elapsed * 3.0 + c.phase;
        if (ps.mode === VIEW_MODES.STREET_1F && Math.hypot(ps.x - c.x, ps.z - c.z) <= 1.8) {
          c.collected = true;
          c.mesh.visible = false;
          if (c.isTurbo) {
            this.speedBuffTimer = 10.0;
            this.sfx?.playPowerup?.('speed');
          } else {
            this._addCoins(10, true);
            this.sfx?.playCoin?.(this.comboCount);
          }
          this._spawnVoxelParticles(c.x, c.y, c.z, [0x38bdf8, 0xfacc15], 10, 0.9);
        }
      }

      const nextGate = sState.gates[sState.progress];
      if (nextGate && ps.mode === VIEW_MODES.STREET_1F) {
        if (Math.hypot(ps.x - nextGate.x, ps.z - nextGate.z) <= 3.6) {
          nextGate.passed = true;
          nextGate.glowMat.color.setHex(0x22c55e);
          nextGate.glowMat.opacity = 0.25;
          sState.progress += 1;
          this._addCoins(12, true);
          this.sfx?.playEmerald?.();
          this._spawnVoxelParticles(
            nextGate.x,
            getOutdoorGroundY(nextGate.x, nextGate.z) + 2.4,
            nextGate.z,
            [0x4ade80, 0xfacc15, 0x38bdf8],
            18,
            1.2
          );

          if (sState.progress >= stage.targetCount) {
            this._completeActiveStage();
            return;
          }
          const upcoming = sState.gates[sState.progress];
          if (upcoming) {
            upcoming.glowMat.color.setHex(0x4ade80);
          }
          sState.dynamicHint = `⚡ 衝過第 ${sState.progress} / ${stage.targetCount} 道拱門！繼續朝下一道綠色發光拱門衝刺！`;
        }
      }
    }

    // 關卡 3：5F 總部蹲跳特工能量搜查
    else if (stage.id === 'stage_5f_crouch_maze') {
      const isCrouched = Boolean(ps.isCrouching || (Number(ps.crouchBlend) || 0) >= 0.35);
      const jumpOff = Number(ps.jumpOffsetY) || Math.max(0, playerFootY - FLOOR_Y_5F);

      for (const ob of sState.obstacles5F) {
        if (ob.bounceCooldown > 0) ob.bounceCooldown = Math.max(0, ob.bounceCooldown - dt);
        if (ps.mode !== VIEW_MODES.WALK || ob.bounceCooldown > 0) continue;

        const alongDist = ob.axis === 'z' ? ps.z - ob.z : ps.x - ob.x;
        const crossDist = ob.axis === 'z' ? Math.abs(ps.x - ob.x) : Math.abs(ps.z - ob.z);
        if (Math.abs(alongDist) <= 0.48 && crossDist <= ob.span * 0.52) {
          if (ob.kind === 'crouch_laser') {
            if (isCrouched) {
              ob.beamMat.color.setHex(0x4ade80);
              ob.bounceCooldown = 0.9;
              sState.dynamicHint = '🕵️ 帥氣蹲下潛行！成功鑽過紅石光束門！';
            } else {
              ob.bounceCooldown = 0.65;
              ob.beamMat.color.setHex(0xff2a4b);
              const pushDir = alongDist >= 0 ? 1 : -1;
              const kx = ob.axis === 'x' ? pushDir * 4.2 : 0;
              const kz = ob.axis === 'z' ? pushDir * 4.2 : 0;
              this.sfx?.playBonkHit?.();
              this.onKnockbackPlayer?.(kx, kz, 2.0);
              this._toast('🕵️ 撞到紅石光束門啦！按住「⬇️ 蹲下（C 或滑鼠右鍵）」就能安全鑽過去喔！');
            }
          } else if (ob.kind === 'jump_hurdle') {
            if (jumpOff >= 0.32) {
              ob.bounceCooldown = 0.8;
              sState.dynamicHint = '🦘 漂亮飛躍！成功跳過泡棉方塊矮欄！';
            } else {
              ob.bounceCooldown = 0.65;
              const pushDir = alongDist >= 0 ? 1 : -1;
              const kx = ob.axis === 'x' ? pushDir * 3.8 : 0;
              const kz = ob.axis === 'z' ? pushDir * 3.8 : 0;
              this.sfx?.playBonkHit?.();
              this.onKnockbackPlayer?.(kx, kz, 2.4);
              this._toast('🦘 前方有泡棉矮欄！按「⬆️ 跳躍（空白鍵）」跨過去吧！');
            }
          }
        }
      }

      for (const core of sState.collectibles) {
        if (core.collected) continue;
        core.mesh.rotation.y = elapsed * 2.6 + core.phase;
        core.mesh.rotation.x = Math.sin(elapsed * 2.0 + core.phase) * 0.25;
        if (ps.mode === VIEW_MODES.WALK && Math.hypot(ps.x - core.x, ps.z - core.z) <= 1.25) {
          core.collected = true;
          core.mesh.visible = false;
          sState.progress += 1;
          this._addCoins(12, true);
          this.sfx?.playEmerald?.();
          this._spawnVoxelParticles(core.x, core.y, core.z, [0x22d3ee, 0xfacc15, 0x4ade80], 12, 0.85);
          sState.dynamicHint = `💠 已搜查取得 ${sState.progress} / ${stage.targetCount} 顆 Wi-Fi 7 能量核心！`;
          if (sState.progress >= stage.targetCount) {
            this._completeActiveStage();
            return;
          }
        }
      }
    }

    // 關卡 4：廣場歡樂泡棉劍方塊擂台
    else if (stage.id === 'stage_1f_battle_arena') {
      const arenaBaseY = getOutdoorGroundY(0, 34.5) + 0.1;
      for (const bp of sState.bouncePads) {
        if (bp.cooldown > 0) bp.cooldown = Math.max(0, bp.cooldown - dt);
        if (ps.mode === VIEW_MODES.STREET_1F && Math.hypot(ps.x - bp.x, ps.z - bp.z) <= 1.15 && bp.cooldown <= 0) {
          bp.cooldown = 0.5;
          this.sfx?.playBouncePad?.();
          this.onBouncePlayer?.(8.2);
        }
      }

      for (const fighter of sState.arenaFighters) {
        // 先套用彈飛物理
        this._applyBuddyPhysicsAndPose(fighter, dt, elapsed, null, null);
        // 把彈飛出擂台邊界的小勇士拉回安全擂台範圍內
        fighter.x = THREE.MathUtils.clamp(fighter.x, -6.2, 6.2);
        fighter.z = THREE.MathUtils.clamp(fighter.z, 28.2, 40.8);

        const isAirborne = fighter.yOffset > 0.05 || Math.hypot(fighter.vx, fighter.vz) > 0.4;
        if (!isAirborne && ps.mode === VIEW_MODES.STREET_1F) {
          const dx = ps.x - fighter.x;
          const dz = ps.z - fighter.z;
          const dist = Math.hypot(dx, dz);
          fighter.yaw = Math.atan2(dx, dz);

          if (dist > 1.55 && dist < 14.0) {
            const step = Math.min(dist - 1.45, 2.35 * dt);
            fighter.x += (dx / dist) * step;
            fighter.z += (dz / dist) * step;
            const swing = Math.sin(elapsed * 7.5 + fighter.wanderPhase) * 0.6;
            fighter.leftLegPivot.rotation.x = swing;
            fighter.rightLegPivot.rotation.x = -swing;
            fighter.leftArmPivot.rotation.x = -swing * 0.6;
          }

          // 小勇士靠近時揮動軟泡棉劍跟玩家趣味過招
          if (fighter.attackCooldown > 0) {
            fighter.attackCooldown = Math.max(0, fighter.attackCooldown - dt);
          }
          if (fighter.swingTimer > 0) {
            fighter.swingTimer = Math.max(0, fighter.swingTimer - dt);
            fighter.rightArmPivot.rotation.x = -1.8 + (1 - fighter.swingTimer / 0.32) * 1.6;
          } else {
            fighter.rightArmPivot.rotation.x = -0.45;
          }

          if (dist <= 1.75 && fighter.attackCooldown <= 0) {
            fighter.attackCooldown = 2.4 + Math.random() * 1.2;
            fighter.swingTimer = 0.32;
            if (this.shieldBuffTimer <= 0 && !ps.isCrouching) {
              const pushX = dist > 0.05 ? (dx / dist) * 4.5 : 0;
              const pushZ = dist > 0.05 ? (dz / dist) * 4.5 : 4.5;
              this.sfx?.playBonkHit?.();
              this.onKnockbackPlayer?.(pushX, pushZ, 3.0);
              this.hearts = this.hearts > 1 ? this.hearts - 1 : this.maxHearts;
              this._spawnVoxelParticles(ps.x, arenaBaseY + 1.2, ps.z, [0xfacc15, 0xfb7185], 8, 0.8);
            }
          }
        }
        fighter.group.position.set(fighter.x, arenaBaseY + fighter.yOffset, fighter.z);
        fighter.group.rotation.y = fighter.yaw;
      }
    }

    // 關卡 5：123 木頭人多人搶寶箱派對
    else if (stage.id === 'stage_1f_redlight') {
      if (sState.redLightPenaltyCooldown > 0) {
        sState.redLightPenaltyCooldown = Math.max(0, sState.redLightPenaltyCooldown - dt);
      }
      sState.redLightTimer -= dt;

      if (sState.redLightTimer <= 0) {
        if (sState.redLightPhase === 'green') {
          sState.redLightPhase = 'warn';
          sState.redLightTimer = 1.35;
          sState.redLightLabel = '🟡 1 - 2 - 3 木頭人！快按住「⬇️ 蹲下」定格！';
          sState.dynamicHint = sState.redLightLabel;
          sState.redLightLampMat?.color.setHex(0xfacc15);
          this.sfx?.playRedLightWarning?.();
          this._toast('🟡 1 - 2 - 3 木頭人！娃娃要轉頭囉，快按「⬇️ 蹲下」定格！');
        } else if (sState.redLightPhase === 'warn') {
          sState.redLightPhase = 'red';
          sState.redLightTimer = 2.35;
          sState.redLightLabel = '🔴 紅燈偵測中！（按住「⬇️ 蹲下」100% 安全過關！）';
          sState.dynamicHint = sState.redLightLabel;
          sState.redLightLampMat?.color.setHex(0xef4444);
          sState.lastPlayerX = ps.x;
          sState.lastPlayerZ = ps.z;
        } else {
          sState.redLightPhase = 'green';
          sState.redLightTimer = 3.5 + Math.random() * 1.1;
          sState.redLightLabel = '🟢 綠燈快衝！朝黃金大寶箱全力前進！';
          sState.dynamicHint = sState.redLightLabel;
          sState.redLightLampMat?.color.setHex(0x22c55e);
          this.sfx?.playGreenLightGo?.();
        }
      }

      // 巨型木頭人娃娃轉頭動畫
      if (sState.redLightDollHead) {
        const targetRotY = sState.redLightPhase === 'red' ? 0 : sState.redLightPhase === 'warn' ? Math.PI * 0.65 : Math.PI;
        sState.redLightDollHead.rotation.y += (targetRotY - sState.redLightDollHead.rotation.y) * Math.min(1, dt * 11.0);
      }

      // 更新 4 位同場競速的方塊小夥伴選手
      for (const runner of sState.redLightRunners) {
        if (sState.redLightPhase === 'green') {
          if (runner.z < 92.5) {
            runner.z += runner.runSpeed * dt;
          }
          const sw = Math.sin(elapsed * 9.0 + runner.wanderPhase) * 0.65;
          runner.leftLegPivot.rotation.x = sw;
          runner.rightLegPivot.rotation.x = -sw;
          runner.leftArmPivot.rotation.x = -sw;
          runner.rightArmPivot.rotation.x = sw;
          runner.rigRoot.position.y = 0;
        } else if (sState.redLightPhase === 'warn' || sState.redLightPhase === 'red') {
          // 小夥伴蹲下定格！（偶爾呆萌慢半拍被趣味彈退 3m 製造歡樂氣氛）
          runner.leftLegPivot.rotation.x = -0.55;
          runner.rightLegPivot.rotation.x = -0.55;
          runner.rigRoot.position.y = -0.18;
          runner.clumsyTimer -= dt;
          if (sState.redLightPhase === 'red' && runner.clumsyTimer <= 0 && runner.z > 58.0) {
            runner.clumsyTimer = 9.0 + Math.random() * 6.0;
            runner.z = Math.max(50.5, runner.z - 3.5);
            this._spawnVoxelParticles(
              runner.x,
              getOutdoorGroundY(runner.x, runner.z) + 1.4,
              runner.z,
              [0xfacc15, 0xfb7185],
              8,
              0.8
            );
          }
        }
        runner.group.position.set(runner.x, getOutdoorGroundY(runner.x, runner.z), runner.z);
      }

      // 紅燈期間玩家偷動檢查（按住「⬇️ 蹲下」100% 安全免罰！）
      if (sState.redLightPhase === 'red' && ps.mode === VIEW_MODES.STREET_1F && sState.redLightPenaltyCooldown <= 0) {
        const isSafeCrouched = Boolean(ps.isCrouching || (Number(ps.crouchBlend) || 0) >= 0.32);
        const movedDist = Math.hypot(ps.x - sState.lastPlayerX, ps.z - sState.lastPlayerZ);
        const instantSpeed = movedDist / Math.max(0.016, dt);
        const jumpingNow = (Number(ps.jumpOffsetY) || 0) > 0.25;

        if (!isSafeCrouched && (movedDist > 0.22 || (instantSpeed > 0.48 && movedDist > 0.04) || jumpingNow)) {
          sState.redLightPenaltyCooldown = 1.15;
          const backZ = Math.max(48.0, ps.z - 4.0);
          this.sfx?.playBonkHit?.();
          if (typeof this.onKnockbackPlayer === 'function') {
            this.onKnockbackPlayer(0, -11.5, 3.2);
          }
          if (typeof this.onTeleportPlayer === 'function') {
            this.onTeleportPlayer({
              mode: VIEW_MODES.STREET_1F,
              pos: [ps.x, getOutdoorGroundY(ps.x, backZ) + EYE_OFFSET_1F, backZ],
              footY: getOutdoorGroundY(ps.x, backZ),
              yaw: ps.yaw ?? Math.PI,
              pitch: ps.pitch ?? -0.02,
            });
          }
          sState.lastPlayerX = ps.x;
          sState.lastPlayerZ = backZ;
          this._toast('🚨 被木頭人娃娃抓到偷動啦～趣味彈退 4 公尺！（紅燈按住「⬇️ 蹲下」就 100% 安全喔！）');
        } else {
          sState.lastPlayerX = ps.x;
          sState.lastPlayerZ = ps.z;
        }
      } else {
        sState.lastPlayerX = ps.x;
        sState.lastPlayerZ = ps.z;
      }

      // 抵達終點摸到黃金大寶箱！
      if (sState.beaconGoal && ps.mode === VIEW_MODES.STREET_1F) {
        if (Math.hypot(ps.x - sState.beaconGoal.x, ps.z - sState.beaconGoal.z) <= 3.35) {
          if (sState.redLightChestLid) {
            sState.redLightChestLid.rotation.x = -Math.PI * 0.6;
          }
          this._spawnDroppedCoins(
            sState.beaconGoal.x,
            sState.beaconGoal.y + 1.2,
            sState.beaconGoal.z,
            VIEW_MODES.STREET_1F,
            12,
            10
          );
          sState.progress = 1;
          this._completeActiveStage();
        }
      }
    }
  }

  _updateVisualEffects(dt) {
    for (let i = this._slashArcs.length - 1; i >= 0; i -= 1) {
      const arc = this._slashArcs[i];
      arc.age += dt;
      if (arc.age >= arc.life) {
        this.fxGroup.remove(arc.mesh);
        arc.mat.dispose();
        this._slashArcs.splice(i, 1);
        continue;
      }
      const k = arc.age / arc.life;
      arc.mat.opacity = (1 - k) * 0.9;
      arc.mesh.scale.multiplyScalar(1 + dt * 2.2);
    }

    for (let i = this._particles.length - 1; i >= 0; i -= 1) {
      const p = this._particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.fxGroup.remove(p.mesh);
        p.mat.dispose();
        this._particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 5.0;
      p.mesh.rotation.y += dt * 6.0;
      const fade = 1 - p.age / p.life;
      p.mat.opacity = fade;
    }
  }

  dispose() {
    this._clearStageObjects();
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
  }
}
