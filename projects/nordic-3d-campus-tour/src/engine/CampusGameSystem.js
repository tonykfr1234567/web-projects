import * as THREE from 'three';
import { VIEW_MODES } from './constants.js';
import { getOutdoorGroundY, isPointBlockedOutdoor } from './StreetViewSystem.js';
import {
  buildHeartIslandRig,
  buildHeartIslandSharedGeometries,
  HEART_CLAY_PALETTE,
} from './HeartIslandBuilder.js';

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
  {
    id: 'thunder_blade',
    slot: 'weapon',
    icon: '⚡',
    name: '雷電雙刃泡棉劍',
    fullName: '⚡ 雷電雙刃泡棉劍',
    shortName: '雷電雙刃劍',
    price: 160,
    defaultOwned: false,
    usable: true,
    badgeColor: '#38bdf8',
    description: '帶閃電特效的超帥雙刃泡棉劍，揮劍連段速度更快、大絕劍氣更寬廣！',
    desc: '帶閃電特效的超帥雙刃泡棉劍，揮劍連段速度更快、大絕劍氣更寬廣！',
    statsLabel: '揮劍連段加成＋雷電劍光',
    effect: '揮劍連段加成＋雷電劍光',
  },
  {
    id: 'boba_boost',
    slot: 'drink',
    icon: '🧋',
    name: '珍珠奶茶能量飲',
    fullName: '🧋 珍珠奶茶能量飲',
    shortName: '珍奶能量飲',
    price: 45,
    defaultOwned: false,
    usable: true,
    badgeColor: '#d97706',
    description: '示範市下午茶神器！喝一口瞬間補滿愛心體力，並獲得 12 秒衝刺加速！',
    desc: '示範市下午茶神器！喝一口瞬間補滿愛心體力，並獲得 12 秒衝刺加速！',
    statsLabel: '回復體力＋短暫加速',
    effect: '回復體力＋短暫加速',
  },
  {
    id: 'rainbow_balloon',
    slot: 'accessory',
    icon: '🎈',
    name: '彩虹氣球背包',
    fullName: '🎈 彩虹氣球背包',
    shortName: '彩虹氣球包',
    price: 110,
    defaultOwned: false,
    usable: false,
    badgeColor: '#f472b6',
    description: '背上七彩飄浮氣球，跳躍落下時會變得輕飄飄超可愛！',
    desc: '背上七彩飄浮氣球，跳躍落下時會變得輕飄飄超可愛！',
    statsLabel: '跳躍滯空更輕盈',
    effect: '跳躍滯空更輕盈',
  },
  {
    id: 'diamond_shield',
    slot: 'shield',
    icon: '🛡️',
    name: '鑽石守護盾牌',
    fullName: '🛡️ 鑽石守護盾牌',
    shortName: '鑽石守護盾',
    price: 140,
    defaultOwned: false,
    usable: false,
    badgeColor: '#06b6d4',
    description: '傳說級鑽石方塊盾牌，參加泡棉劍比武時可以減輕傷害、提高勝率！',
    desc: '傳說級鑽石方塊盾牌，參加泡棉劍比武時可以減輕傷害、提高勝率！',
    statsLabel: '比武防禦加成＋帥氣外觀',
    effect: '比武防禦加成＋帥氣外觀',
  },
  {
    id: 'coin_magnet_charm',
    slot: 'charm',
    icon: '🧲',
    name: '金幣磁鐵護符',
    fullName: '🧲 金幣磁鐵護符',
    shortName: '磁鐵護符',
    price: 90,
    defaultOwned: false,
    usable: false,
    badgeColor: '#ef4444',
    description: '隨身攜帶強力方塊磁鐵，路過金幣通通自動飛進口袋！',
    desc: '隨身攜帶強力方塊磁鐵，路過金幣通通自動飛進口袋！',
    statsLabel: '自動吸附周邊金幣',
    effect: '自動吸附周邊金幣',
  },
  {
    id: 'sakura_cape',
    slot: 'cape',
    icon: '🌸',
    name: '櫻花光環披風',
    fullName: '🌸 櫻花光環披風',
    shortName: '櫻花披風',
    price: 180,
    defaultOwned: false,
    usable: false,
    badgeColor: '#ec4899',
    description: '夢幻粉色櫻花披風，跑起來自帶春風櫻花氛圍感，全場最吸睛！',
    desc: '夢幻粉色櫻花披風，跑起來自帶春風櫻花氛圍感，全場最吸睛！',
    statsLabel: '限定櫻花外觀＋魅力滿點',
    effect: '限定櫻花外觀＋魅力滿點',
  },
  {
    id: 'magic_tophat',
    slot: 'hat',
    icon: '🎩',
    name: '紳士方塊魔術帽',
    fullName: '🎩 紳士方塊魔術帽',
    shortName: '魔術帽',
    price: 85,
    defaultOwned: false,
    usable: false,
    badgeColor: '#1e293b',
    description: '高質感黑色像素高禮帽，戴上立刻化身園區魔術師！',
    desc: '高質感黑色像素高禮帽，戴上立刻化身園區魔術師！',
    statsLabel: '頭飾裝飾＋帥氣度 +100%',
    effect: '頭飾裝飾＋帥氣度 +100%',
  },
  {
    id: 'cyber_shades',
    slot: 'glasses',
    icon: '🕶️',
    name: '賽博霓虹墨鏡',
    fullName: '🕶️ 賽博霓虹墨鏡',
    shortName: '霓虹墨鏡',
    price: 75,
    defaultOwned: false,
    usable: false,
    badgeColor: '#06b6d4',
    description: '未來感螢光像素墨鏡，跳韓國舞曲或大亂鬥都超有巨星氣場！',
    desc: '未來感螢光像素墨鏡，跳韓國舞曲或大亂鬥都超有巨星氣場！',
    statsLabel: '臉部裝飾＋巨星氣場',
    effect: '臉部裝飾＋巨星氣場',
  },
  {
    id: 'angel_wings',
    slot: 'back',
    icon: '🪽',
    name: '天使方塊羽翼',
    fullName: '🪽 天使方塊羽翼',
    shortName: '天使羽翼',
    price: 220,
    defaultOwned: false,
    usable: false,
    badgeColor: '#e0f2fe',
    description: '純白發光立體像素翅膀，跳躍時如天使般輕盈滑翔！',
    desc: '純白發光立體像素翅膀，跳躍時如天使般輕盈滑翔！',
    statsLabel: '背部裝飾＋輕盈跳躍',
    effect: '背部裝飾＋輕盈跳躍',
  },
  {
    id: 'cat_ears',
    slot: 'hat',
    icon: '🐱',
    name: '可愛貓耳髮箍',
    fullName: '🐱 可愛貓耳髮箍',
    shortName: '貓耳髮箍',
    price: 65,
    defaultOwned: false,
    usable: false,
    badgeColor: '#f472b6',
    description: '超萌粉白像素貓耳頭飾，全園區最受歡迎的可愛裝飾！',
    desc: '超萌粉白像素貓耳頭飾，全園區最受歡迎的可愛裝飾！',
    statsLabel: '可愛頭飾裝飾',
    effect: '可愛頭飾裝飾',
  },
  {
    id: 'rock_guitar',
    slot: 'weapon',
    icon: '🎸',
    name: '搖滾像素電吉他',
    fullName: '🎸 搖滾像素電吉他',
    shortName: '像素電吉他',
    price: 175,
    defaultOwned: false,
    usable: true,
    badgeColor: '#ef4444',
    description: '火紅搖滾電吉他，背著超拉風、揮動還能彈出熱血音浪！',
    desc: '火紅搖滾電吉他，背著超拉風、揮動還能彈出熱血音浪！',
    statsLabel: '手持道具＋搖滾音浪',
    effect: '手持道具＋搖滾音浪',
  },
  {
    id: 'mini_ufo_pet',
    slot: 'pet',
    icon: '🛸',
    name: '迷你飛碟跟寵',
    fullName: '🛸 迷你飛碟跟寵',
    shortName: '迷你飛碟',
    price: 240,
    defaultOwned: false,
    usable: false,
    badgeColor: '#8b5cf6',
    description: '盤旋在身旁的可愛外星像素小飛碟，陪你逛遍 5F 與 1F 園區！',
    desc: '盤旋在身旁的可愛外星像素小飛碟，陪你逛遍 5F 與 1F 園區！',
    statsLabel: '專屬懸浮跟寵裝飾',
    effect: '專屬懸浮跟寵裝飾',
  },
  {
    id: 'starlight_aura',
    slot: 'aura',
    icon: '✨',
    name: '星空粒子光環',
    fullName: '✨ 星空粒子光環',
    shortName: '星空光環',
    price: 195,
    defaultOwned: false,
    usable: false,
    badgeColor: '#fbbf24',
    description: '圍繞角色閃耀旋轉的金色星光光環，走到哪都是全場焦點！',
    desc: '圍繞角色閃耀旋轉的金色星光光環，走到哪都是全場焦點！',
    statsLabel: '全身星光特效裝飾',
    effect: '全身星光特效裝飾',
  },
  {
    id: 'flame_cape',
    slot: 'cape',
    icon: '🔥',
    name: '烈焰戰神披風',
    fullName: '🔥 烈焰戰神披風',
    shortName: '烈焰披風',
    price: 210,
    defaultOwned: false,
    usable: false,
    badgeColor: '#f97316',
    description: '大亂鬥冠軍專屬熾紅披風，裝備後氣勢震懾全場！',
    desc: '大亂鬥冠軍專屬熾紅披風，裝備後氣勢震懾全場！',
    statsLabel: '背部戰神裝飾',
    effect: '背部戰神裝飾',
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
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(2, 2);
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


// ==================== v10.1 角色風格與「跟任何人玩」小遊戲常數 ====================

const CHARACTER_STYLE_MINECRAFT = 'minecraft';
const CHARACTER_STYLE_HEART = 'heart_island';
const CHARACTER_STYLE_ACNH = 'acnh';

function normalizeCharacterStyle(style) {
  const s = String(style || '').trim().toLowerCase();
  if (s === 'heart_island' || s === 'heartisland' || s === 'heart') return CHARACTER_STYLE_HEART;
  if (s === 'acnh' || s === 'acn') return CHARACTER_STYLE_ACNH;
  if (s === 'minecraft' || s === 'mc' || s === 'voxel') return CHARACTER_STYLE_MINECRAFT;
  return null;
}

function hashString(str) {
  let h = 7;
  const s = String(str || '');
  for (let i = 0; i < s.length; i += 1) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  return h;
}

// 四種「跟任何人玩」的兒童友善小遊戲設定
const PERSON_GAME_DEFS = {
  spar: { label: '⚔️ 泡棉劍友誼比武', shortLabel: '泡棉劍比武', timeLimit: 30, reward: 60, consolation: 10 },
  tag: { label: '🏃 你追我跑鬼抓人', shortLabel: '鬼抓人', timeLimit: 25, reward: 65, consolation: 10 },
  dance_pk: { label: '💃 韓國舞曲雙人合跳', shortLabel: '韓國舞曲合跳', timeLimit: 22, reward: 55, consolation: 10 },
  rps: { label: '✊✌️🖐️ 猜拳大對決', shortLabel: '猜拳大對決', timeLimit: 90, reward: 45, consolation: 15 },
};

const RPS_CHOICES = {
  scissors: { icon: '✌️', name: '剪刀', beats: 'paper' },
  rock: { icon: '✊', name: '石頭', beats: 'scissors' },
  paper: { icon: '🖐️', name: '布', beats: 'rock' },
};
const RPS_KEYS = ['scissors', 'rock', 'paper'];

function normalizeRpsChoice(choice) {
  const s = String(choice ?? '').trim().toLowerCase();
  if (['scissors', 'scissor', 's', '剪刀', '✌️', '✌'].includes(s)) return 'scissors';
  if (['rock', 'r', '石頭', '✊'].includes(s)) return 'rock';
  if (['paper', 'p', '布', '🖐️', '🖐', '✋'].includes(s)) return 'paper';
  return null;
}

// 合跳 PK 的韓國熱門舞曲輪播（emoteId 與玩家／小夥伴既有舞步動畫一致）
const DANCE_EMOTES = [
  { id: 'kpop_gangnam', label: '🐴 江南騎馬舞' },
  { id: 'kpop_apt', label: '⚡ APT. 交叉手舞' },
  { id: 'kpop_idol', label: '✨ 偶像活力舞' },
];
const DANCE_BPM = 112;

// 常駐小夥伴的名片資訊（供點擊小夥伴時打開與同仁相容的互動面板）
const BUDDY_PROFILE_EXTRAS = {
  buddy_1f_01: { englishName: 'Brave Block', role: '正門廣場迎賓小夥伴', outfitLabel: '青藍連帽衫＋藍色長褲' },
  buddy_1f_02: { englishName: 'Diamond Kui', role: '正門廣場舞蹈小夥伴', outfitLabel: '粉紅上衣＋紫色長褲' },
  buddy_1f_03: { englishName: 'Flash Ale', role: '正門廣場衝刺小夥伴', outfitLabel: '綠色上衣＋深藍長褲' },
  buddy_1f_04: { englishName: 'Star Gem', role: '正門廣場尋寶小夥伴', outfitLabel: '黃色上衣＋墨綠長褲' },
  buddy_5f_01: { englishName: 'Block Kai', role: '5F 北歐交誼廳小夥伴', outfitLabel: '天藍上衣＋石板灰長褲' },
  buddy_5f_02: { englishName: 'Redstone Moe', role: '5F 交誼廳小夥伴', outfitLabel: '玫瑰紅上衣＋靛藍長褲' },
  buddy_5f_03: { englishName: 'Slime Bao', role: '5F 吧台小夥伴', outfitLabel: '草綠上衣＋深藍長褲' },
};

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
      initialStyle = 'minecraft',
      onBonkColleague = null,
      onStartAgentOverride = null,
      onStopAgentOverride = null,
      onAgentOverrideMove = null,
      onRequestPlayerDance = null,
      onMiniGameEnd = null,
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
    this.onBonkColleague = onBonkColleague;
    this.onStartAgentOverride = onStartAgentOverride;
    this.onStopAgentOverride = onStopAgentOverride;
    this.onAgentOverrideMove = onAgentOverrideMove;
    this.onRequestPlayerDance = onRequestPlayerDance;
    this.onMiniGameEnd = onMiniGameEnd;
    this.characterStyle = normalizeCharacterStyle(initialStyle) || CHARACTER_STYLE_MINECRAFT;
    this._roundGeos = new Map();
    this._roundMats = new Map();
    this._heartShared = null;
    this.activeMiniGame = null;
    this._mgIndicator = null;
    this._mgHudAccum = 0;
    this._clock = 0;
    this._bonkTrack = { key: null, count: 0, at: -99 };
    this._bonkCoinAt = new Map();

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

    // 依目前全場角色風格（方塊人／政策島黏土公仔／動森 Q 版）建構模型，確保全場 100% 一致
    const rig = this._buildBuddyRig(spec, this.characterStyle);
    group.add(rig.rigRoot);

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

    markSkipStreetRaycast(group);
    return {
      spec,
      isArenaFighter,
      group,
      rigStyle: rig.style,
      rigRoot: rig.rigRoot,
      headPivot: rig.headPivot,
      leftArmPivot: rig.leftArmPivot,
      rightArmPivot: rig.rightArmPivot,
      leftLegPivot: rig.leftLegPivot,
      rightLegPivot: rig.rightLegPivot,
      allBodyMeshes: rig.allBodyMeshes,
      badgeSprite,
      badgeMat,
      engaged: null,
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

  /** 麥塊方塊人模型（'minecraft' 風格） */
  _buildVoxelRig(spec) {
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

    const allBodyMeshes = [leftLegMesh, rightLegMesh, torsoMesh, leftArmMesh, rightArmMesh, headMesh];
    return {
      rigRoot,
      headPivot,
      leftArmPivot,
      rightArmPivot,
      leftLegPivot,
      rightLegPivot,
      allBodyMeshes,
    };
  }

  // ==================== 角色風格 100% 一致化（麥塊方塊人／政策島黏土公仔／動森 Q 版） ====================

  getCharacterStyle() {
    return this.characterStyle;
  }

  /**
   * 切換場上所有夥伴與對手（常駐小夥伴、關卡 4 擂台對手、關卡 5 木頭人跑者）的角色風格，
   * 讓畫面上永遠不會出現「一半圓頭黏土人、一半方塊人」。
   */
  setCharacterStyle(style) {
    const next = normalizeCharacterStyle(style);
    const all = this._collectAllBuddies();
    if (!next) return { changed: false, style: this.characterStyle, count: all.length };
    if (next === this.characterStyle) return { changed: false, style: next, count: all.length };
    this.characterStyle = next;
    all.forEach((b) => this._swapBuddyRig(b));
    this.onMaterialsCreated?.(this.root);
    this._emitState();
    return { changed: true, style: next, count: all.length };
  }

  _collectAllBuddies() {
    const list = [...this._ambientBuddies];
    const st = this.activeStageState;
    if (st?.arenaFighters) list.push(...st.arenaFighters);
    if (st?.redLightRunners) list.push(...st.redLightRunners);
    return list;
  }

  _getRoundGeo(key, factory) {
    let g = this._roundGeos.get(key);
    if (!g) {
      g = factory();
      g.userData = g.userData || {};
      g.userData.__sharedGameGeo = true;
      this._roundGeos.set(key, g);
    }
    return g;
  }

  _getRoundMat(key, factory) {
    let m = this._roundMats.get(key);
    if (!m) {
      m = factory();
      m.userData = m.userData || {};
      m.userData.__sharedGameMat = true;
      this._roundMats.set(key, m);
    }
    return m;
  }

  _ensureHeartShared() {
    if (this._heartShared) return this._heartShared;
    const geo = buildHeartIslandSharedGeometries();
    Object.values(geo).forEach((g) => {
      if (g?.isBufferGeometry) {
        g.userData = g.userData || {};
        g.userData.__sharedGameGeo = true;
      }
    });
    const dummyAcn = {
      flipFlopStrapsMerged: new THREE.BoxGeometry(0.08, 0.02, 0.08),
      clogUpper: new THREE.CapsuleGeometry(0.052, 0.075, 6, 10),
    };
    Object.values(dummyAcn).forEach((g) => {
      g.userData = g.userData || {};
      g.userData.__sharedGameGeo = true;
    });
    const mk = (color, roughness = 0.74, extra = {}) =>
      this._getRoundMat(`hi_prop_${color.toString(16)}_${roughness}`, () =>
        new THREE.MeshStandardMaterial({ color, roughness, ...extra })
      );
    const propMats = {
      slipperBlue: mk(0x1e6bd6, 0.72),
      slipperWhite: mk(0xf7f5ef, 0.76),
      slipperBlack: mk(0x23262d, 0.76),
      flipFlopNavy: mk(0x273b59, 0.76),
      clogGrey: mk(0x7c8691, 0.78),
      headphoneBand: mk(0x2a2d34, 0.45),
      headphoneAccent: mk(0x3ca595, 0.42),
    };
    this._heartShared = { geo, dummyAcn, propMats };
    return this._heartShared;
  }

  _isFemaleBuddy(spec) {
    if (spec.gender) return spec.gender === 'f';
    const c = new THREE.Color(spec.shirtHex ?? 0x38bdf8);
    return c.r > 0.9 && c.g < 0.5;
  }

  _makeBuddySword(spec) {
    const swordHex = spec.swordHex || 0xf59e0b;
    const handleMat = this._getRoundMat(`sword_handle_${(spec.hairHex || 0x3b2314).toString(16)}`, () =>
      new THREE.MeshStandardMaterial({ color: spec.hairHex || 0x3b2314, roughness: 0.75 })
    );
    const bladeMat = this._getRoundMat(`sword_blade_${swordHex.toString(16)}`, () =>
      new THREE.MeshStandardMaterial({
        color: swordHex,
        emissive: swordHex,
        emissiveIntensity: 0.32,
        roughness: 0.3,
      })
    );
    const sword = new THREE.Group();
    sword.name = 'BuddyFoamSword';
    const handle = new THREE.Mesh(this._geos.unitBox, handleMat);
    handle.scale.set(0.07, 0.2, 0.07);
    const guard = new THREE.Mesh(this._geos.unitBox, this._mats.gold);
    guard.scale.set(0.24, 0.07, 0.09);
    guard.position.y = 0.1;
    const blade = new THREE.Mesh(this._geos.unitBox, bladeMat);
    blade.scale.set(0.12, 0.56, 0.07);
    blade.position.y = 0.4;
    sword.add(handle, guard, blade);
    return sword;
  }

  /** 政策島霧面黏土公仔版常駐夥伴（沿用同仁的 buildHeartIslandRig，與全場同仁風格完全一致） */
  _buildHeartBuddyRig(spec) {
    const sh = this._ensureHeartShared();
    const h = hashString(spec.id || spec.name);
    const idx = h % 97;
    const female = this._isFemaleBuddy(spec);
    const topHex = Number.isFinite(spec.shirtHex) ? spec.shirtHex : 0x38bdf8;
    const botHex = Number.isFinite(spec.pantsHex) ? spec.pantsHex : 0x334155;
    const topKey = `buddy_top_${topHex.toString(16)}`;
    const botKey = `buddy_bot_${botHex.toString(16)}`;
    HEART_CLAY_PALETTE.tops[topKey] = topHex;
    HEART_CLAY_PALETTE.bottoms[botKey] = botHex;
    const maleHair = ['curly_short', 'slick_back', 'buzz_cut'];
    const femaleHair = ['high_ponytail', 'low_ponytail', 'pixie_short'];
    const heartSpec = {
      id: spec.id,
      name: spec.name,
      gender: female ? 'f' : 'm',
      dress: 'casual_hoodie',
      top: topKey,
      bottom: botKey,
      footwear: 'sneaker',
      glasses: 'none',
      prop: null,
      hairStyle: female ? femaleHair[h % femaleHair.length] : maleHair[h % maleHair.length],
      face: { skin: idx, hairCol: idx + 3, mouth: 'warm_smile' },
      deptCode: '1F',
      isOutdoor: true,
    };
    const { bodyRig, rig } = buildHeartIslandRig({
      spec: heartSpec,
      idx,
      isTouch: false,
      geo: sh.geo,
      acnSharedGeo: sh.dummyAcn,
      propMats: sh.propMats,
      getCachedMat: (k, f) => this._getRoundMat(k, f),
      attachProps: null,
    });
    bodyRig.scale.multiplyScalar(1.22);
    const rigRoot = new THREE.Group();
    rigRoot.name = 'HeartIslandBuddyRig';
    rigRoot.add(bodyRig);

    const sword = this._makeBuddySword(spec);
    sword.position.set(0, -0.12, 0.05);
    sword.rotation.x = Math.PI * 0.32;
    sword.scale.setScalar(0.72);
    rig.rightArm.elbowPivot.add(sword);

    return {
      rigRoot,
      headPivot: rig.headPivot,
      leftArmPivot: rig.leftArm.shoulderPivot,
      rightArmPivot: rig.rightArm.shoulderPivot,
      leftLegPivot: rig.leftLeg.hipPivot,
      rightLegPivot: rig.rightLeg.hipPivot,
    };
  }

  /** 動物森友會圓潤 Q 版公仔版常駐夥伴 */
  _buildAcnhBuddyRig(spec) {
    const hash = hashString(spec.id || spec.name);
    const female = this._isFemaleBuddy(spec);
    const geo = (k, f) => this._getRoundGeo(`ac_${k}`, f);
    const mat = (role, color, rough = 0.75, extra = {}) =>
      this._getRoundMat(`ac_${role}_${color.toString(16)}`, () =>
        new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra })
      );
    const skinMat = mat('skin', spec.skinHex ?? 0xf6c9a0, 0.72);
    const hairMat = mat('hair', spec.hairHex ?? 0x3b2314, 0.76);
    const topMat = mat('top', spec.shirtHex ?? 0x38bdf8, 0.78);
    const bottomMat = mat('bottom', spec.pantsHex ?? 0x334155, 0.82);
    const noseMat = mat('nose', 0xe36646, 0.62);
    const eyeMat = mat('eye', 0x181515, 0.25);
    const sparkMat = mat('spark', 0xffffff, 0.3, { emissive: 0xffffff, emissiveIntensity: 0.3 });
    const blushMat = mat('blush', 0xf48b9c, 0.75);
    const shoeMat = mat('shoe', 0xf8f6f0, 0.72);

    const rigRoot = new THREE.Group();
    rigRoot.name = 'AcnhBuddyRig';
    const body = new THREE.Group();
    body.scale.setScalar(1.22);
    rigRoot.add(body);

    const pelvisPivot = new THREE.Group();
    pelvisPivot.position.set(0, 0.44, 0);
    body.add(pelvisPivot);
    const torsoPivot = new THREE.Group();
    pelvisPivot.add(torsoPivot);

    const torsoMesh = new THREE.Mesh(geo('torso', () => new THREE.CylinderGeometry(0.135, 0.175, 0.36, 20)), topMat);
    torsoMesh.position.set(0, 0.18, 0);
    torsoMesh.castShadow = true;
    torsoPivot.add(torsoMesh);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.37, 0);
    torsoPivot.add(headPivot);
    const headMesh = new THREE.Mesh(geo('head', () => new THREE.SphereGeometry(0.245, 24, 20)), skinMat);
    headMesh.scale.set(1.06, 0.95, 0.98);
    headMesh.position.set(0, 0.22, 0);
    headMesh.castShadow = true;
    headPivot.add(headMesh);

    const nose = new THREE.Mesh(geo('nose', () => new THREE.ConeGeometry(0.028, 0.052, 4)), noseMat);
    nose.rotation.x = Math.PI * 0.45;
    nose.position.set(0, 0.215, 0.245);
    headPivot.add(nose);

    const eyeGeo = geo('eye', () => new THREE.SphereGeometry(0.028, 12, 10));
    const sparkGeo = geo('spark', () => new THREE.SphereGeometry(0.01, 8, 8));
    const blushGeo = geo('blush', () => new THREE.SphereGeometry(0.032, 10, 8));
    for (const sgn of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.scale.set(0.85, 1.25, 0.45);
      eye.position.set(sgn * 0.082, 0.228, 0.224);
      const spark = new THREE.Mesh(sparkGeo, sparkMat);
      spark.position.set(sgn * 0.082 + 0.008, 0.242, 0.236);
      const blush = new THREE.Mesh(blushGeo, blushMat);
      blush.scale.set(1.25, 0.72, 0.35);
      blush.position.set(sgn * 0.135, 0.185, 0.205);
      headPivot.add(eye, spark, blush);
    }

    const hairCap = new THREE.Mesh(
      geo('hairCap', () => new THREE.SphereGeometry(0.258, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      hairMat
    );
    hairCap.position.set(0, 0.232, -0.012);
    hairCap.rotation.x = -0.24;
    headPivot.add(hairCap);
    if (female || hash % 3 === 0) {
      const tail = new THREE.Mesh(geo('ponytail', () => new THREE.SphereGeometry(0.095, 14, 12)), hairMat);
      tail.position.set(0, 0.3, -0.25);
      headPivot.add(tail);
    }

    const armGeo = geo('arm', () => new THREE.CapsuleGeometry(0.046, 0.18, 6, 12));
    const handGeo = geo('hand', () => new THREE.SphereGeometry(0.048, 10, 10));
    const buildArm = (sgn) => {
      const pivot = new THREE.Group();
      pivot.position.set(sgn * 0.17, 0.32, 0);
      torsoPivot.add(pivot);
      const arm = new THREE.Mesh(armGeo, topMat);
      arm.position.set(0, -0.11, 0);
      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.position.set(0, -0.22, 0);
      arm.castShadow = true;
      pivot.add(arm, hand);
      return pivot;
    };
    const leftArmPivot = buildArm(-1);
    const rightArmPivot = buildArm(1);

    const legGeo = geo('leg', () => new THREE.CapsuleGeometry(0.055, 0.24, 6, 12));
    const shoeGeo = geo('shoe', () => new THREE.CapsuleGeometry(0.058, 0.065, 6, 12));
    const buildLeg = (sgn) => {
      const pivot = new THREE.Group();
      pivot.position.set(sgn * 0.075, 0, 0);
      pelvisPivot.add(pivot);
      const leg = new THREE.Mesh(legGeo, bottomMat);
      leg.position.set(0, -0.19, 0);
      leg.castShadow = true;
      const shoe = new THREE.Mesh(shoeGeo, shoeMat);
      shoe.rotation.x = Math.PI / 2;
      shoe.position.set(0, -0.405, 0.022);
      pivot.add(leg, shoe);
      return pivot;
    };
    const leftLegPivot = buildLeg(-1);
    const rightLegPivot = buildLeg(1);

    const sword = this._makeBuddySword(spec);
    sword.position.set(0, -0.22, 0.05);
    sword.rotation.x = Math.PI * 0.32;
    sword.scale.setScalar(0.72);
    rightArmPivot.add(sword);

    return { rigRoot, headPivot, leftArmPivot, rightArmPivot, leftLegPivot, rightLegPivot };
  }

  _buildBuddyRig(spec, style = this.characterStyle) {
    let rig;
    if (style === CHARACTER_STYLE_HEART) {
      rig = this._buildHeartBuddyRig(spec);
    } else if (style === CHARACTER_STYLE_ACNH) {
      rig = this._buildAcnhBuddyRig(spec);
    } else {
      rig = this._buildVoxelRig(spec);
    }
    if (!rig.allBodyMeshes) {
      const meshes = [];
      rig.rigRoot.traverse((o) => {
        if (o.isMesh) meshes.push(o);
      });
      rig.allBodyMeshes = meshes;
    }
    rig.allBodyMeshes.forEach((m) => {
      m.userData.__origMaterial = m.material;
    });
    markSkipStreetRaycast(rig.rigRoot);
    rig.style = style;
    return rig;
  }

  _disposeRigOwned(root) {
    root.traverse((obj) => {
      if (obj.geometry && !obj.geometry.userData?.__sharedGameGeo) {
        obj.geometry.dispose?.();
      }
      const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      mats.forEach((mt) => {
        if (mt && !mt.userData?.__sharedGameMat) mt.dispose?.();
      });
    });
  }

  _swapBuddyRig(buddy) {
    if (buddy.rigStyle === this.characterStyle) return;
    buddy.allBodyMeshes?.forEach((m) => {
      if (m.userData.__origMaterial) m.material = m.userData.__origMaterial;
    });
    buddy.hitFlashTimer = 0;
    if (buddy.rigRoot) {
      buddy.group.remove(buddy.rigRoot);
      this._disposeRigOwned(buddy.rigRoot);
    }
    const rig = this._buildBuddyRig(buddy.spec, this.characterStyle);
    buddy.group.add(rig.rigRoot);
    buddy.rigRoot = rig.rigRoot;
    buddy.headPivot = rig.headPivot;
    buddy.leftArmPivot = rig.leftArmPivot;
    buddy.rightArmPivot = rig.rightArmPivot;
    buddy.leftLegPivot = rig.leftLegPivot;
    buddy.rightLegPivot = rig.rightLegPivot;
    buddy.allBodyMeshes = rig.allBodyMeshes;
    buddy.rigStyle = rig.style;
  }

  // ==================== 常駐小夥伴點擊／靠近互動（與同仁名片相容） ====================

  _buildBuddyInfo(buddy) {
    const ex = BUDDY_PROFILE_EXTRAS[buddy.spec.id] || {};
    const cheers = buddy.spec.cheers || [];
    return {
      id: buddy.spec.id,
      isBuddy: true,
      name: buddy.spec.name,
      englishName: ex.englishName || 'Block Buddy',
      role: ex.role || '園區方塊小夥伴',
      outfitLabel: ex.outfitLabel || '園區小夥伴裝',
      greeting: cheers.length ? cheers[Math.floor(Math.random() * cheers.length)] : '嗨～一起來玩遊戲吧！',
      x: buddy.x,
      z: buddy.z,
      mode: buddy.spec.mode,
    };
  }

  /**
   * 在 5F 或 1F 直接點擊／輕觸任何一位常駐小夥伴，回傳與同仁相容的角色資訊物件；沒點到回傳 null。
   */
  raycastBuddyAtClientPoint(clientX, clientY, camera, domElement, mode) {
    if (!camera || !domElement || !Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
    const rect = domElement.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    const candidates = this._ambientBuddies.filter((b) => b.spec.mode === mode);
    if (candidates.length === 0) return null;

    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -(((clientY - rect.top) / rect.height) * 2 - 1);
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);

    let best = null;
    let bestDist = Infinity;
    for (const buddy of candidates) {
      buddy.group.updateWorldMatrix(true, true);
      const hits = raycaster.intersectObject(buddy.group, true);
      if (hits.length > 0 && hits[0].distance < bestDist) {
        bestDist = hits[0].distance;
        best = buddy;
      }
    }
    if (best) return this._buildBuddyInfo(best);

    // 手指輕觸容錯：投影到螢幕座標，56px 內視為點到
    let nearest = null;
    let nearestPx = 56;
    const v = new THREE.Vector3();
    for (const buddy of candidates) {
      v.set(buddy.group.position.x, buddy.group.position.y + 1.0, buddy.group.position.z).project(camera);
      if (v.z > 1 || v.z < -1) continue;
      const px = ((v.x + 1) / 2) * rect.width + rect.left;
      const py = ((1 - v.y) / 2) * rect.height + rect.top;
      const d = Math.hypot(px - clientX, py - clientY);
      if (d < nearestPx) {
        nearestPx = d;
        nearest = buddy;
      }
    }
    return nearest ? this._buildBuddyInfo(nearest) : null;
  }

  /** 回傳最近的常駐小夥伴（含 distance），供靠近快速邀玩提示使用 */
  findNearestBuddy(x, z, mode, maxDist = 2.8) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    let best = null;
    let bestD = maxDist;
    for (const buddy of this._ambientBuddies) {
      if (buddy.spec.mode !== mode) continue;
      const d = Math.hypot(buddy.x - x, buddy.z - z);
      if (d <= bestD) {
        bestD = d;
        best = buddy;
      }
    }
    if (!best) return null;
    return { ...this._buildBuddyInfo(best), distance: Number(bestD.toFixed(2)) };
  }

  /** 全體 90 人（同仁＋路人＋小夥伴）裡最近的一位，供「靠近人物邀玩膠囊」使用 */
  findNearestPerson(x, z, mode, maxDist = 2.6) {
    let best = this.findNearestBuddy(x, z, mode, maxDist);
    let bestD = best ? best.distance : maxDist;
    const list = this._getColleagueList(mode);
    for (const col of list) {
      if (!Number.isFinite(col.x) || !Number.isFinite(col.z)) continue;
      const d = Math.hypot(col.x - x, col.z - z);
      if (d <= bestD) {
        bestD = d;
        best = {
          id: col.id,
          empId: col.empId,
          name: col.name,
          x: col.x,
          z: col.z,
          mode,
          agent: col.agent,
          isBuddy: false,
          distance: Number(d.toFixed(2)),
        };
      }
    }
    return best;
  }

  _getColleagueList(mode) {
    let list = null;
    try {
      if (typeof this.getColleaguePositions === 'function') {
        list = this.getColleaguePositions(mode);
      } else if (this.peopleSystem) {
        const agents = mode === VIEW_MODES.STREET_1F ? this.peopleSystem.outdoorAgents : this.peopleSystem.agents;
        if (Array.isArray(agents)) {
          list = agents.map((ag) => ({
            id: ag.spec?.id,
            empId: ag.spec?.empId,
            name: ag.spec?.name || '園區夥伴',
            x: ag.group?.position?.x ?? ag.x ?? 0,
            z: ag.group?.position?.z ?? ag.z ?? 0,
            agent: ag,
          }));
        }
      }
    } catch (err) {
      list = null;
    }
    return Array.isArray(list) ? list : [];
  }

  // ==================== 揮劍命中任何同仁／路人 ====================

  _isMiniGameTargetColleague(col) {
    const m = this.activeMiniGame;
    if (!m || m.kind !== 'agent') return false;
    if (col.agent && m.agent && col.agent === m.agent) return true;
    if (col.id != null && m.info?.id != null && col.id === m.info.id) return true;
    if (col.empId != null && m.info?.empId != null && col.empId === m.info.empId) return true;
    return false;
  }

  _handleColleagueSwordHits(ps, fwdX, fwdZ, reach, knockMult, isDiamond) {
    const list = this._getColleagueList(ps.mode);
    if (list.length === 0) return 0;
    let best = null;
    let bestScore = Infinity;
    for (const col of list) {
      if (!Number.isFinite(col.x) || !Number.isFinite(col.z)) continue;
      const dx = col.x - ps.x;
      const dz = col.z - ps.z;
      const dist = Math.hypot(dx, dz);
      if (dist > reach + 0.25) continue;
      const dot = dist < 0.05 ? 1 : (dx / dist) * fwdX + (dz / dist) * fwdZ;
      if (dot <= 0.15 && dist > 1.2) continue;
      const score = this._isMiniGameTargetColleague(col) ? dist - 5 : dist;
      if (score < bestScore) {
        bestScore = score;
        best = { col, dx, dz, dist };
      }
    }
    if (!best) return 0;

    const { col, dx, dz, dist } = best;
    const nx = dist > 0.05 ? dx / dist : fwdX;
    const nz = dist > 0.05 ? dz / dist : fwdZ;

    if (this._isMiniGameTargetColleague(col)) {
      const g = this.activeMiniGame.gameType;
      if (g === 'spar' || g === 'tag') {
        this._onMiniGameTargetHit(nx, nz, knockMult, isDiamond);
        return 1;
      }
    }

    // 一般友善敲敲：爆出彩色方塊星星、掉落驚喜金幣、清脆敲擊音效
    this.sfx?.playBonkHit?.();
    if (typeof this.onBonkColleague === 'function') {
      this.onBonkColleague(col, nx, nz);
    } else if (col.agent && typeof this.peopleSystem?.bonkAgentWithFoamSword === 'function') {
      this.peopleSystem.bonkAgentWithFoamSword(col.agent, nx, nz);
    }
    const hitY = this._getGroundBaseY(col.x, col.z, ps.mode) + 1.3;
    this._spawnVoxelParticles(
      col.x,
      hitY,
      col.z,
      isDiamond
        ? [0x22d3ee, 0xfacc15, 0xf472b6, 0x4ade80, 0xa855f7]
        : [0xfacc15, 0xf472b6, 0x38bdf8, 0x4ade80, 0xfb923c],
      isDiamond ? 20 : 14,
      1.05
    );

    const key = String(col.id ?? col.empId ?? col.name ?? 'person');
    const lastCoinAt = this._bonkCoinAt.get(key);
    if (lastCoinAt === undefined || this._clock - lastCoinAt > 0.9) {
      this._bonkCoinAt.set(key, this._clock);
      if (this._bonkCoinAt.size > 120) this._bonkCoinAt.clear();
      this._spawnDroppedCoins(col.x, hitY, col.z, ps.mode, 2, 2);
      const gain = this._addCoins(5, true);
      this._toast(`😆 ${col.name || '朋友'}被泡棉劍輕輕敲到，笑著掉出驚喜金幣！（+${gain} 🪙）`);
    }

    // 連續敲同一位兩次 → 自動邀請友誼比武
    const tr = this._bonkTrack;
    if (tr.key === key && this._clock - tr.at <= 3.2) {
      tr.count += 1;
    } else {
      tr.count = 1;
    }
    tr.key = key;
    tr.at = this._clock;
    if (tr.count >= 2 && !this.activeMiniGame && !this.activeStage) {
      tr.count = 0;
      this.startPersonMiniGame(
        {
          id: col.id,
          empId: col.empId,
          name: col.name,
          x: col.x,
          z: col.z,
          mode: ps.mode,
          agent: col.agent,
          isBuddy: false,
        },
        'spar'
      );
    }
    return 1;
  }

  // ==================== 跟全園區任何人玩的 4 種即時互動小遊戲 ====================

  _isBlockedForBuddy(x, z, mode) {
    return mode === VIEW_MODES.WALK
      ? Boolean(this.collision?.hitsCollider?.(x, z, 0.32))
      : isPointBlockedOutdoor(x, z, 0.55);
  }

  _moveMiniOpponent(m, dirX, dirZ, speed, dt) {
    const len = Math.hypot(dirX, dirZ);
    if (len < 1e-4 || speed <= 0) return false;
    const ux = dirX / len;
    const uz = dirZ / len;
    const step = speed * dt;
    const tryMove = (sx, sz) => {
      const nx = m.x + sx;
      const nz = m.z + sz;
      if (this._isBlockedForBuddy(nx, nz, m.mode)) return false;
      m.x = nx;
      m.z = nz;
      return true;
    };
    return tryMove(ux * step, uz * step) || tryMove(ux * step, 0) || tryMove(0, uz * step);
  }

  _getPlayerFacingVec(ps) {
    const useFace = ps.viewPersonMode !== '1p' && Number.isFinite(ps.facingYaw);
    return useFace
      ? { x: Math.sin(ps.facingYaw), z: Math.cos(ps.facingYaw) }
      : { x: -Math.sin(ps.yaw || 0), z: -Math.cos(ps.yaw || 0) };
  }

  _resolveMiniGameTarget(info, ps) {
    if (!info) return null;
    const isBuddyId = typeof info.id === 'string' && info.id.startsWith('buddy_');
    if (info.isBuddy || isBuddyId) {
      const buddy = this._ambientBuddies.find((b) => b.spec.id === info.id);
      if (!buddy) return null;
      return {
        kind: 'buddy',
        buddy,
        name: buddy.spec.name,
        mode: buddy.spec.mode,
        x: buddy.x,
        z: buddy.z,
        baseY: this._getGroundBaseY(buddy.x, buddy.z, buddy.spec.mode),
        info: this._buildBuddyInfo(buddy),
      };
    }

    const mode = info.mode || ps.mode;
    const list = this._getColleagueList(mode);
    const found = list.find(
      (c) =>
        (info.agent && c.agent === info.agent) ||
        (info.id != null && c.id === info.id) ||
        (info.empId != null && c.empId === info.empId) ||
        (info.name && c.name === info.name)
    );
    const agent = found?.agent || info.agent || null;
    const x = Number.isFinite(found?.x) ? found.x : Number.isFinite(agent?.group?.position?.x) ? agent.group.position.x : info.x;
    const z = Number.isFinite(found?.z) ? found.z : Number.isFinite(agent?.group?.position?.z) ? agent.group.position.z : info.z;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    const baseY = Number.isFinite(agent?.group?.position?.y)
      ? agent.group.position.y
      : this._getGroundBaseY(x, z, mode);
    return {
      kind: 'agent',
      agent,
      name: info.name || found?.name || '園區朋友',
      mode,
      x,
      z,
      baseY,
      info: { ...info, id: info.id ?? found?.id, empId: info.empId ?? found?.empId, mode, isBuddy: false, agent },
    };
  }

  startPersonMiniGame(targetInfo, gameType) {
    const def = PERSON_GAME_DEFS[gameType];
    if (!def) return { ok: false, reason: '還不認識這個小遊戲喔' };
    if (!targetInfo) return { ok: false, reason: '找不到遊戲對手' };
    if (this.activeStage) {
      this._toast('🎯 先完成或結束目前的關卡，再來跟朋友玩遊戲喔！');
      return { ok: false, reason: '關卡進行中' };
    }
    const ps = this._lastPlayerState;
    const target = this._resolveMiniGameTarget(targetInfo, ps);
    if (!target) {
      this._toast('😅 他剛好走開了，換一位朋友玩玩看吧！');
      return { ok: false, reason: '找不到對手' };
    }
    if (target.mode !== ps.mode) {
      this._toast('🚶 先走到他身邊（同一層樓）再邀請他玩遊戲喔！');
      return { ok: false, reason: '不在同一層樓' };
    }
    if (this.activeMiniGame) this.abortPersonMiniGame({ silent: true });

    const m = {
      gameType,
      def,
      label: def.label,
      name: target.name,
      kind: target.kind,
      buddy: target.buddy || null,
      agent: target.agent || null,
      info: target.info,
      mode: target.mode,
      x: target.x,
      z: target.z,
      homeX: target.x,
      homeZ: target.z,
      baseY: target.baseY,
      yaw: Math.atan2(ps.x - target.x, ps.z - target.z),
      yOffset: 0,
      anim: 'idle',
      elapsed: 0,
      timeLimit: def.timeLimit,
      reward: def.reward,
      swingTimer: 0,
      attackCooldown: 0.8,
      hitCooldown: 0,
      kvx: 0,
      kvz: 0,
      stun: 0,
      strafeDir: Math.random() < 0.5 ? 1 : -1,
      strafeTimer: 1.2,
      boostTimer: 0,
      boostCooldown: 1.2,
      wander: Math.random() * 6,
      lastDist: Math.hypot(ps.x - target.x, ps.z - target.z),
      hits: 0,
      maxHits: 3,
      perfect: 0,
      perfectNeed: 5,
      beatPhase: 0,
      bpm: DANCE_BPM,
      emoteIdx: 0,
      emoteId: DANCE_EMOTES[0].id,
      lastTapAt: -9,
      prevJumpUp: false,
      playerScore: 0,
      oppScore: 0,
      round: 1,
      rps: { phase: 'choose', t: 0, playerChoice: null, oppChoice: null, resolved: false, lastText: '' },
      indicatorKey: '',
    };

    if (target.buddy) {
      const b = target.buddy;
      b.engaged = m;
      b.vx = 0;
      b.vz = 0;
      b.vy = 0;
      b.yOffset = 0;
    } else {
      this.onStartAgentOverride?.(m.info, gameType);
    }
    this.activeMiniGame = m;

    const n = m.name;
    if (gameType === 'spar') {
      this._toast(`⚔️ 跟 ${n} 的泡棉劍友誼比武開始！揮劍打中他 3 次就贏（限時 ${def.timeLimit} 秒，賞金 +${def.reward} 🪙）`);
    } else if (gameType === 'tag') {
      this._toast(`🏃 鬼抓人開始！追到 ${n} 身邊 1.5 公尺內或揮劍拍到他就贏（限時 ${def.timeLimit} 秒，賞金 +${def.reward} 🪙）`);
    } else if (gameType === 'dance_pk') {
      this._setMiniDanceEmote(m, 0, true);
      this._toast(`💃 跟 ${n} 合跳開始！節拍圈亮起時按「🎵 跟拍熱舞」，累積 5 次 PERFECT ✨ 就贏（賞金 +${def.reward} 🪙）`);
    } else {
      this._toast(`✊✌️🖐️ 跟 ${n} 猜拳！三戰兩勝，快選一個出拳吧（賞金 +${def.reward} 🪙）`);
    }
    this.sfx?.playPowerup?.('equip');
    this._applyMiniGameTarget(m);
    this._emitState();
    return { ok: true, gameType, name: n };
  }

  abortPersonMiniGame({ silent = false } = {}) {
    const m = this.activeMiniGame;
    if (!m) return false;
    this.activeMiniGame = null;
    this._releaseMiniGameTarget(m);
    if (!silent) this._toast('👋 小遊戲先暫停囉，隨時都可以再邀朋友一起玩！');
    this._emitState();
    return true;
  }

  _releaseMiniGameTarget(m) {
    if (m.buddy) {
      const b = m.buddy;
      b.engaged = null;
      b.yOffset = 0;
      b.hitFlashTimer = 0;
      b.allBodyMeshes?.forEach((mesh) => {
        if (mesh.userData.__origMaterial) mesh.material = mesh.userData.__origMaterial;
      });
      b.rigRoot?.rotation.set(0, 0, 0);
    } else {
      this.onStopAgentOverride?.(m.info);
    }
    if (m.gameType === 'dance_pk') this.onRequestPlayerDance?.(null);
    if (this._mgIndicator) this._mgIndicator.visible = false;
  }

  _finishMiniGame(win, reason = '') {
    const m = this.activeMiniGame;
    if (!m) return;
    this.activeMiniGame = null;
    this._releaseMiniGameTarget(m);
    const ps = this._lastPlayerState;
    const def = m.def;
    const gain = this._addCoins(win ? def.reward : def.consolation, false);

    if (win) {
      this._celebrateFireworksAroundPlayer(3);
      const baseY = this._getGroundBaseY(m.x, m.z, m.mode);
      this._spawnVoxelParticles(m.x, baseY + 1.6, m.z, [0xfacc15, 0xf472b6, 0x38bdf8, 0x4ade80, 0xa855f7], 26, 1.3);
      this._spawnDroppedCoins(ps.x, (Number.isFinite(ps.y) ? ps.y : baseY) + 1.8, ps.z, m.mode, 6, 1);
      this._toast(`🏆 贏啦！跟 ${m.name} 玩「${def.shortLabel}」大獲全勝，抱走 +${gain} 🪙！`);
    } else if (reason === 'timeout') {
      this._toast(`⏰ 時間到～沒關係！歡樂參加獎 +${gain} 🪙，再跟 ${m.name} 玩一次吧！`);
    } else {
      this._toast(`🎁 跟 ${m.name} 玩得好開心！歡樂參加獎 +${gain} 🪙，下次再來挑戰！`);
    }
    this.onMiniGameEnd?.({
      gameType: m.gameType,
      win: Boolean(win),
      reason,
      reward: gain,
      name: m.name,
      info: m.info,
    });
    this._emitState();
  }

  _onMiniGameTargetHit(nx, nz, knockMult = 1, isDiamond = false) {
    const m = this.activeMiniGame;
    if (!m) return false;
    if (m.gameType === 'tag') {
      this._toast(`🎯 拍到啦！${m.name} 被你抓到了！`);
      this._finishMiniGame(true, 'tagged');
      return true;
    }
    if (m.gameType !== 'spar' || m.hitCooldown > 0) return false;
    m.hitCooldown = 0.45;
    m.hits += 1;
    m.stun = 0.55;
    m.kvx = nx * 5.2 * knockMult;
    m.kvz = nz * 5.2 * knockMult;
    this.sfx?.playBonkHit?.();
    if (m.buddy) {
      m.buddy.hitFlashTimer = 0.24;
      m.buddy.allBodyMeshes.forEach((mesh) => {
        mesh.material = this._mats.hitFlashWhite;
      });
    }
    const hitY = this._getGroundBaseY(m.x, m.z, m.mode) + 1.35;
    this._spawnVoxelParticles(
      m.x,
      hitY,
      m.z,
      isDiamond ? [0x22d3ee, 0xfacc15, 0xf472b6, 0x4ade80] : [0xfacc15, 0xfb7185, 0x38bdf8, 0xffffff],
      isDiamond ? 18 : 12,
      1.1
    );
    if (m.hits >= m.maxHits) {
      this._toast(`💥 第 3 劍！${m.name} 笑著認輸了！`);
      this._finishMiniGame(true, 'hits');
    } else {
      this._toast(`💥 命中！${m.name} 還剩 ${m.maxHits - m.hits} 顆愛心（${m.hits}/${m.maxHits}）`);
      this._emitState();
    }
    return true;
  }

  _setMiniDanceEmote(m, idx, silent = false) {
    m.emoteIdx = idx;
    const e = DANCE_EMOTES[idx % DANCE_EMOTES.length];
    m.emoteId = e.id;
    this.onRequestPlayerDance?.(e.id);
    if (!silent) this._toast(`🎶 換舞曲囉：${e.label}！`);
  }

  /** 合跳 PK：玩家在節拍圈亮起時點擊（或跳躍）；準拍累積 5 次 PERFECT ✨ 即獲勝 */
  triggerDanceBeatTap() {
    const m = this.activeMiniGame;
    if (!m || m.gameType !== 'dance_pk') return { ok: false, reason: '目前沒有在玩合跳 PK' };
    if (this._clock - m.lastTapAt < 0.18) return { ok: false, reason: '太快囉' };
    m.lastTapAt = this._clock;
    const frac = m.beatPhase - Math.floor(m.beatPhase);
    const onBeat = Math.min(frac, 1 - frac) <= 0.26;
    const ps = this._lastPlayerState;
    if (onBeat) {
      m.perfect += 1;
      this.sfx?.playPowerup?.('equip');
      const y = (Number.isFinite(ps.y) ? ps.y : this._getGroundBaseY(ps.x, ps.z, ps.mode)) + 2.0;
      this._spawnVoxelParticles(ps.x, y, ps.z, [0xf472b6, 0x22d3ee, 0xfacc15, 0xa855f7], 10, 0.8);
      this._toast(`PERFECT ✨ 準拍！（${m.perfect}/${m.perfectNeed}）`);
      if (m.perfect >= m.perfectNeed) {
        this._finishMiniGame(true, 'perfect');
      } else {
        this._emitState();
      }
      return { ok: true, perfect: true, count: m.perfect };
    }
    this._toast('🎵 再抓準一點～等圈圈亮起來再點！');
    return { ok: true, perfect: false, count: m.perfect };
  }

  /** 猜拳：choice 可為 'scissors' | 'rock' | 'paper'（或 剪刀／石頭／布／✌️／✊／🖐️） */
  submitRpsChoice(choice) {
    const m = this.activeMiniGame;
    if (!m || m.gameType !== 'rps') return { ok: false, reason: '目前沒有在玩猜拳喔' };
    if (m.rps.phase !== 'choose') return { ok: false, reason: '這一局還在揭曉中，等一下下～' };
    const key = normalizeRpsChoice(choice);
    if (!key) return { ok: false, reason: '請選剪刀、石頭或布' };
    m.rps.playerChoice = key;
    m.rps.oppChoice = RPS_KEYS[Math.floor(Math.random() * RPS_KEYS.length)];
    m.rps.phase = 'reveal';
    m.rps.t = 0;
    m.rps.resolved = false;
    this.onBouncePlayer?.(4.4);
    this.sfx?.playBouncePad?.();
    this._emitState();
    return { ok: true, choice: key };
  }

  _resolveRpsRound(m) {
    const pc = m.rps.playerChoice;
    const oc = m.rps.oppChoice;
    const P = RPS_CHOICES[pc];
    const O = RPS_CHOICES[oc];
    const ps = this._lastPlayerState;
    let res = 'draw';
    if (pc !== oc) res = P.beats === oc ? 'win' : 'lose';
    const text = `你出 ${P.icon}${P.name}，${m.name}出 ${O.icon}${O.name}`;
    const y = (Number.isFinite(ps.y) ? ps.y : this._getGroundBaseY(ps.x, ps.z, ps.mode)) + 2.0;
    if (res === 'win') {
      m.playerScore += 1;
      this._spawnVoxelParticles(ps.x, y, ps.z, [0xfacc15, 0xfef08a, 0xfde047, 0xffffff], 18, 1.0);
      this.sfx?.playLuckyBlock?.();
      this._toast(`${text}　🎉 贏一局！`);
    } else if (res === 'lose') {
      m.oppScore += 1;
      this._toast(`${text}　😆 這局輸了，再接再厲！`);
    } else {
      this._toast(`${text}　🤝 平手，再來一次！`);
    }
    m.rps.lastText = text;
    m.rps.result = res;
    m.rps.resolved = true;
    this._emitState();
  }

  _applyMiniGameTarget(m) {
    if (m.buddy) return; // 常駐小夥伴由 _applyEngagedBuddy 讀取 m 的位置與動作
    const state = {
      x: m.x,
      z: m.z,
      yaw: m.yaw,
      yOffset: m.yOffset || 0,
      baseY: m.baseY,
      anim: m.anim,
      gameType: m.gameType,
      emoteId: m.emoteId,
      beatPhase: m.beatPhase,
      moving: m.anim === 'walk' || m.anim === 'run',
    };
    if (typeof this.onAgentOverrideMove === 'function') {
      this.onAgentOverrideMove(m.info, state);
    } else if (m.agent?.group) {
      m.agent.group.position.set(m.x, m.baseY + (m.yOffset || 0), m.z);
      m.agent.group.rotation.y = m.yaw;
    }
  }

  _updateMiniGame(dt, elapsed, ps) {
    const m = this.activeMiniGame;
    if (!m) return;
    if (ps.mode !== m.mode) {
      this._toast('👋 離開這層樓了，小遊戲先暫停，下次再玩喔！');
      this.abortPersonMiniGame({ silent: true });
      return;
    }
    m.elapsed += dt;
    const dx = ps.x - m.x;
    const dz = ps.z - m.z;
    const dist = Math.hypot(dx, dz);
    m.lastDist = dist;
    m.hitCooldown = Math.max(0, m.hitCooldown - dt);
    m.swingTimer = Math.max(0, m.swingTimer - dt);
    let moving = false;

    if (m.gameType === 'spar') {
      m.yaw = Math.atan2(dx, dz);
      m.attackCooldown -= dt;
      m.stun = Math.max(0, m.stun - dt);
      const kv = Math.hypot(m.kvx, m.kvz);
      if (kv > 0.25) {
        this._moveMiniOpponent(m, m.kvx, m.kvz, kv, dt);
        const decay = Math.max(0, 1 - dt * 7);
        m.kvx *= decay;
        m.kvz *= decay;
      } else {
        m.kvx = 0;
        m.kvz = 0;
      }
      if (m.stun <= 0) {
        m.strafeTimer -= dt;
        if (m.strafeTimer <= 0) {
          m.strafeDir *= -1;
          m.strafeTimer = 1.2 + Math.random() * 1.2;
        }
        const want = 2.1;
        if (dist > want + 0.5) {
          moving = this._moveMiniOpponent(m, dx, dz, 2.7, dt);
        } else if (dist < want - 0.7) {
          moving = this._moveMiniOpponent(m, -dx, -dz, 2.2, dt);
        } else {
          moving = this._moveMiniOpponent(m, -dz * m.strafeDir, dx * m.strafeDir, 1.5, dt);
        }
        if (dist < 2.3 && m.attackCooldown <= 0) {
          m.attackCooldown = 1.5 + Math.random() * 1.4;
          m.swingTimer = 0.32;
        }
      }
      m.yOffset = m.stun > 0 ? Math.sin((m.stun / 0.55) * Math.PI) * 0.28 : 0;
      m.anim = m.swingTimer > 0 ? 'sword' : moving ? 'walk' : 'idle';
    } else if (m.gameType === 'tag') {
      if (dist <= 1.55) {
        this._toast(`🎯 抓到啦！${m.name} 被你追上了！`);
        this._finishMiniGame(true, 'tagged');
        return;
      }
      m.boostTimer = Math.max(0, m.boostTimer - dt);
      m.boostCooldown -= dt;
      if (dist < 3.2 && m.boostCooldown <= 0) {
        m.boostTimer = 0.7;
        m.boostCooldown = 3.2;
      }
      const speed = m.boostTimer > 0 ? 4.6 : 3.0;
      let fx = -dx;
      let fz = -dz;
      const fl = Math.hypot(fx, fz) || 1;
      fx /= fl;
      fz /= fl;
      const hd = Math.hypot(m.x - m.homeX, m.z - m.homeZ);
      if (hd > 11) {
        const w = Math.min(1.5, (hd - 11) / 5);
        fx += ((m.homeX - m.x) / hd) * w;
        fz += ((m.homeZ - m.z) / hd) * w;
      }
      m.wander += dt * 1.7;
      const base = Math.atan2(fz, fx) + Math.sin(m.wander) * 0.35;
      for (const off of [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.4, -2.4]) {
        const a = base + off;
        const ux = Math.cos(a);
        const uz = Math.sin(a);
        if (this._isBlockedForBuddy(m.x + ux * 0.9, m.z + uz * 0.9, m.mode)) continue;
        moving = this._moveMiniOpponent(m, ux, uz, speed, dt);
        if (moving) {
          m.yaw = Math.atan2(ux, uz);
          break;
        }
      }
      if (!moving) m.yaw = Math.atan2(dx, dz);
      m.yOffset = 0;
      m.anim = moving ? 'run' : 'idle';
    } else if (m.gameType === 'dance_pk') {
      const fwd = this._getPlayerFacingVec(ps);
      const tx = ps.x + fwd.x * 1.75;
      const tz = ps.z + fwd.z * 1.75;
      const tdx = tx - m.x;
      const tdz = tz - m.z;
      const td = Math.hypot(tdx, tdz);
      if (td > 0.35) {
        moving = this._moveMiniOpponent(m, tdx, tdz, Math.min(5.5, 1.5 + td * 2.2), dt);
      }
      m.yaw = Math.atan2(dx, dz);
      m.beatPhase += dt * (m.bpm / 60);
      const idx = Math.floor(m.beatPhase / 8) % DANCE_EMOTES.length;
      if (idx !== m.emoteIdx) this._setMiniDanceEmote(m, idx);
      const jumpUp = (ps.jumpOffsetY || 0) > 0.18;
      if (jumpUp && !m.prevJumpUp) this.triggerDanceBeatTap();
      m.prevJumpUp = jumpUp;
      if (!this.activeMiniGame) return;
      m.anim = td < 0.8 || m.elapsed > 2.5 ? 'dance' : 'walk';
    } else if (m.gameType === 'rps') {
      m.yaw = Math.atan2(dx, dz);
      const fwd = this._getPlayerFacingVec(ps);
      const tx = ps.x + fwd.x * 2.0;
      const tz = ps.z + fwd.z * 2.0;
      if (m.rps.phase === 'choose') {
        if (dist > 2.6) {
          moving = this._moveMiniOpponent(m, tx - m.x, tz - m.z, 3.0, dt);
        }
        m.yOffset = 0;
        m.anim = moving ? 'walk' : 'rock';
      } else {
        m.rps.t += dt;
        m.anim = 'reveal';
        m.yOffset = m.rps.t < 0.7 ? Math.sin((m.rps.t / 0.7) * Math.PI) * 0.55 : 0;
        if (!m.rps.resolved && m.rps.t >= 0.5) this._resolveRpsRound(m);
        if (m.rps.t >= 1.7) {
          if (m.playerScore >= 2) {
            this._finishMiniGame(true, 'rps');
            return;
          }
          if (m.oppScore >= 2) {
            this._finishMiniGame(false, 'rps');
            return;
          }
          m.round += 1;
          m.rps.phase = 'choose';
          m.rps.t = 0;
          m.rps.playerChoice = null;
          m.rps.oppChoice = null;
          m.rps.resolved = false;
          this._emitState();
        }
      }
    }

    if (m.elapsed >= m.timeLimit) {
      this._finishMiniGame(false, 'timeout');
      return;
    }

    this._applyMiniGameTarget(m);
    this._updateMiniGameIndicator(m, dt);
  }

  // ---------- 對手頭頂指標（血條／旋轉金星／比數） ----------

  _makeIndicatorTexture(line1, line2 = '', big = false) {
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(2, 2);
        ctx.clearRect(0, 0, 256, 128);
        if (!big) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 5;
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') ctx.roundRect(8, 10, 240, 108, 24);
          else ctx.rect(8, 10, 240, 108);
          ctx.fill();
          ctx.stroke();
        }
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        if (big) {
          ctx.font = '96px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
          ctx.fillText(line1, 128, 66);
        } else {
          ctx.font = '38px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
          ctx.fillText(line1, 128, line2 ? 46 : 64);
          if (line2) {
            ctx.font = 'bold 26px "Microsoft JhengHei", "PingFang TC", sans-serif';
            ctx.fillText(line2, 128, 92);
          }
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
      }
    }
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    tex.needsUpdate = true;
    return tex;
  }

  _ensureMgIndicator() {
    if (this._mgIndicator) return this._mgIndicator;
    const mat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false });
    mat.userData.__skipCsm = true;
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.0, 1.0, 1);
    sprite.renderOrder = 50;
    sprite.userData.__skipStreetRaycast = true;
    sprite.visible = false;
    this.fxGroup.add(sprite);
    this._mgIndicator = sprite;
    return sprite;
  }

  _updateMiniGameIndicator(m, dt) {
    const sprite = this._ensureMgIndicator();
    let l1 = '';
    let l2 = '';
    let big = false;
    if (m.gameType === 'spar') {
      const left = Math.max(0, m.maxHits - m.hits);
      l1 = '❤️'.repeat(left) + '🤍'.repeat(m.maxHits - left);
      l2 = m.name;
    } else if (m.gameType === 'tag') {
      l1 = '⭐';
      big = true;
    } else if (m.gameType === 'dance_pk') {
      l1 = '💃🎵';
      l2 = `${m.perfect}/${m.perfectNeed} ✨`;
    } else {
      if (m.rps.phase === 'reveal' && m.rps.oppChoice && m.rps.t >= 0.3) {
        l1 = RPS_CHOICES[m.rps.oppChoice].icon;
      } else {
        l1 = '✊';
      }
      l2 = `你 ${m.playerScore} : ${m.oppScore} ${m.name.slice(0, 5)}`;
    }
    const key = `${m.gameType}|${l1}|${l2}`;
    if (key !== m.indicatorKey) {
      m.indicatorKey = key;
      const old = sprite.material.map;
      sprite.material.map = this._makeIndicatorTexture(l1, l2, big);
      sprite.material.needsUpdate = true;
      old?.dispose?.();
    }
    sprite.scale.set(big ? 1.1 : 2.0, big ? 0.55 : 1.0, 1);
    sprite.material.rotation = big ? (sprite.material.rotation + dt * 3.2) % (Math.PI * 2) : 0;
    const baseY = m.buddy ? this._getGroundBaseY(m.x, m.z, m.mode) : m.baseY;
    const lift = m.buddy ? 2.45 : 2.5;
    sprite.position.set(m.x, baseY + (m.yOffset || 0) + lift, m.z);
    sprite.visible = true;
  }

  getMiniGameState() {
    const m = this.activeMiniGame;
    if (!m) return null;
    const remainingSec = Math.max(0, m.timeLimit - m.elapsed);
    let progressText = '';
    let hint = '';
    if (m.gameType === 'spar') {
      progressText = `${m.hits}/${m.maxHits} ❤️`;
      hint = `揮泡棉劍打中 ${m.name} ${m.maxHits} 次！`;
    } else if (m.gameType === 'tag') {
      progressText = `距離 ${Math.max(0, m.lastDist - 1.55).toFixed(1)} 公尺`;
      hint = `追到 1.5 公尺內，或揮劍拍到 ${m.name}！`;
    } else if (m.gameType === 'dance_pk') {
      progressText = `${m.perfect}/${m.perfectNeed} ✨`;
      hint = '節拍圈亮起時點「🎵 跟上節拍」！';
    } else {
      progressText = `${m.playerScore}:${m.oppScore}`;
      hint = m.rps.phase === 'reveal' ? m.rps.lastText || '揭曉中…' : '三戰兩勝，選一個出拳吧！';
    }
    const frac = m.beatPhase - Math.floor(m.beatPhase);
    const beatDist = Math.min(frac, 1 - frac);
    const emote = DANCE_EMOTES[m.emoteIdx % DANCE_EMOTES.length];
    return {
      active: true,
      gameType: m.gameType,
      id: m.gameType,
      title: m.label,
      shortTitle: m.def.shortLabel,
      opponentName: m.name,
      opponentIsBuddy: Boolean(m.buddy),
      progressText,
      hint,
      remainingSec: Number(remainingSec.toFixed(1)),
      timeLimitSec: m.timeLimit,
      rewardCoins: m.reward,
      showActionBar: m.gameType === 'rps' || m.gameType === 'dance_pk',
      hits: m.hits,
      maxHits: m.maxHits,
      perfect: m.perfect,
      perfectNeed: m.perfectNeed,
      playerScore: m.playerScore,
      oppScore: m.oppScore,
      round: m.round,
      rps: {
        phase: m.rps.phase,
        playerChoice: m.rps.playerChoice,
        oppChoice: m.rps.phase === 'reveal' && m.rps.t >= 0.3 ? m.rps.oppChoice : null,
        resultText: m.rps.lastText,
        canChoose: m.rps.phase === 'choose',
      },
      dance: {
        emoteId: emote.id,
        emoteLabel: emote.label,
        onBeat: beatDist <= 0.26,
        beatPulse: Number(Math.max(0, 1 - beatDist / 0.5).toFixed(2)),
      },
    };
  }

  /** 常駐小夥伴被邀請玩遊戲時的專屬姿態（位置與動作都由小遊戲 m 控制） */
  _applyEngagedBuddy(buddy, dt, elapsed) {
    const m = buddy.engaged;
    if (buddy.hitFlashTimer > 0) {
      buddy.hitFlashTimer = Math.max(0, buddy.hitFlashTimer - dt);
      if (buddy.hitFlashTimer === 0) {
        buddy.allBodyMeshes.forEach((mesh) => {
          mesh.material = mesh.userData.__origMaterial;
        });
      }
    }
    buddy.x = m.x;
    buddy.z = m.z;
    buddy.yaw = m.yaw;
    buddy.yOffset = m.yOffset || 0;
    buddy.vx = 0;
    buddy.vz = 0;
    buddy.vy = 0;
    buddy.rigRoot.rotation.set(0, 0, 0);
    buddy.headPivot.rotation.set(0, 0, 0);
    buddy.leftLegPivot.rotation.set(0, 0, 0);
    buddy.rightLegPivot.rotation.set(0, 0, 0);
    buddy.leftArmPivot.rotation.set(0, 0, 0);
    buddy.rightArmPivot.rotation.set(0, 0, 0);
    const ph = buddy.wanderPhase;
    switch (m.anim) {
      case 'run': {
        const sw = Math.sin(elapsed * 11 + ph) * 0.9;
        buddy.leftLegPivot.rotation.x = sw;
        buddy.rightLegPivot.rotation.x = -sw;
        buddy.leftArmPivot.rotation.x = -sw * 0.9;
        buddy.rightArmPivot.rotation.x = sw * 0.9 - 0.2;
        buddy.rigRoot.rotation.x = 0.12;
        break;
      }
      case 'walk': {
        const sw = Math.sin(elapsed * 6.5 + ph) * 0.5;
        buddy.leftLegPivot.rotation.x = sw;
        buddy.rightLegPivot.rotation.x = -sw;
        buddy.leftArmPivot.rotation.x = -sw * 0.7;
        buddy.rightArmPivot.rotation.x = sw * 0.7 - 0.35;
        break;
      }
      case 'sword': {
        const t = Math.min(1, Math.max(0, m.swingTimer / 0.32));
        buddy.rightArmPivot.rotation.x = -1.8 + (1 - t) * 1.6;
        buddy.leftArmPivot.rotation.x = -0.2;
        break;
      }
      case 'rock': {
        buddy.rightArmPivot.rotation.set(-1.25 + Math.sin(elapsed * 10) * 0.45, 0, -0.1);
        buddy.leftArmPivot.rotation.x = -0.3;
        break;
      }
      case 'reveal': {
        buddy.rightArmPivot.rotation.set(-2.5, 0, -0.15);
        buddy.leftArmPivot.rotation.set(-0.4, 0, 0.3);
        break;
      }
      case 'dance': {
        this._applyDancePose(
          buddy,
          { isDancing: true, beatPhase: m.beatPhase, emoteId: m.emoteId },
          elapsed
        );
        break;
      }
      default: {
        buddy.rightArmPivot.rotation.x = -0.45;
        buddy.leftArmPivot.rotation.x = Math.sin(elapsed * 2 + ph) * 0.05;
      }
    }
    const baseY = this._getGroundBaseY(buddy.x, buddy.z, buddy.spec.mode);
    buddy.group.position.set(buddy.x, baseY + buddy.yOffset, buddy.z);
    buddy.group.rotation.y = buddy.yaw;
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
      activeMiniGame: this.getMiniGameState(),
      characterStyle: this.characterStyle,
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

    // v10.1：非第一人稱時，揮劍方向與判定扇形對齊角色正臉 360° 朝向（左手搖桿轉哪、人臉與揮劍就朝哪）
    const useFace = ps.viewPersonMode !== '1p' && Number.isFinite(ps.facingYaw);
    const fwdX = useFace ? Math.sin(ps.facingYaw) : -Math.sin(ps.yaw || 0);
    const fwdZ = useFace ? Math.cos(ps.facingYaw) : -Math.cos(ps.yaw || 0);
    const arcYaw = useFace ? ps.facingYaw + Math.PI : ps.yaw || 0;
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
    arcMesh.rotation.set(Math.PI / 2, 0, -arcYaw - Math.PI * 0.4);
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

      if (this.activeMiniGame && this.activeMiniGame.buddy === buddy) {
        // 小遊戲對手：比武算命中、鬼抓人算抓到，其餘遊戲只當作輕輕敲敲
        const g = this.activeMiniGame.gameType;
        if (g === 'spar' || g === 'tag') {
          hitCount += 1;
          this._onMiniGameTargetHit(dist > 0.05 ? dx / dist : fwdX, dist > 0.05 ? dz / dist : fwdZ, knockMult, isDiamond);
        }
        continue;
      }
      hitCount += 1;
      this._applyFunBonkToBuddy(buddy, dx, dz, dist, knockMult, isDiamond);
    }

    // 3.5 揮劍命中全園區任何同仁／戶外路人：彩色星星＋驚喜金幣＋連續兩次自動邀請友誼比武
    hitCount += this._handleColleagueSwordHits(ps, fwdX, fwdZ, reach, knockMult, isDiamond);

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

    this.abortPersonMiniGame({ silent: true });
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
    this._clock += clampedDt;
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

    // 2.5 更新跟任何人玩的即時小遊戲（比武／鬼抓人／合跳 PK／猜拳）
    if (this.activeMiniGame) {
      this._updateMiniGame(clampedDt, elapsed, ps);
      this._mgHudAccum += clampedDt;
      if (this._mgHudAccum >= 0.1) {
        this._mgHudAccum = 0;
        hudDirty = true;
      }
    }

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

  /** 韓國舞曲舞步姿態（江南騎馬舞／APT.／偶像活力舞），供 K-Pop 伴舞與合跳 PK 共用 */
  _applyDancePose(buddy, danceInfo, elapsed) {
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

      this._applyDancePose(buddy, danceInfo, elapsed);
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
      const b = this._ambientBuddies[i];
      if (b.engaged) {
        this._applyEngagedBuddy(b, dt, elapsed);
      } else {
        this._applyBuddyPhysicsAndPose(b, dt, elapsed, playerDanceInfo, ps);
      }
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
    this.abortPersonMiniGame({ silent: true });
    this._clearStageObjects();
    if (this._mgIndicator) {
      this.fxGroup.remove(this._mgIndicator);
      this._mgIndicator.material.map?.dispose?.();
      this._mgIndicator.material.dispose();
      this._mgIndicator = null;
    }
    this._roundGeos.forEach((g) => g.dispose?.());
    this._roundMats.forEach((m) => m.dispose?.());
    if (this._heartShared) {
      Object.values(this._heartShared.geo).forEach((g) => g?.dispose?.());
      Object.values(this._heartShared.dummyAcn).forEach((g) => g?.dispose?.());
    }
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
  }
}
