export const VIEW_MODES = {
  WALK: 'walk',           // 5F 室內 Google Maps 實景街景
  STREET_1F: 'street_1f', // 1F 北歐示範園區方圓 100m Google Maps 實景街景
  DOLLHOUSE: 'dollhouse', // 5F 全層掀頂 3D 鳥瞰
  CAMPUS: 'campus',       // 北歐示範園區全景 3D 鳥瞰
};

export const CHARACTER_STYLES = {
  HEART_ISLAND: 'heart_island', // HEART 政策島霧面黏土公仔風（預設優先）
  ACNH: 'acnh',                 // 動物森友會經典 Q 版風
  MINECRAFT: 'minecraft',       // 麥塊立體像素方塊人風（v10.0 闖關互動與熱舞推薦）
};

export const CHARACTER_STYLE_META = {
  [CHARACTER_STYLES.HEART_ISLAND]: {
    id: CHARACTER_STYLES.HEART_ISLAND,
    shortLabel: '政策島',
    fullLabel: 'HEART 政策島公仔風',
    badgeIcon: '🏝️',
    hint: '預設風格：模仿 HEART 政策島霧面黏土微縮公仔（純圓大頭、無鼻豆豆眼、立體粉紅腮紅、膠囊身形與白底圓標膠囊名牌）。',
  },
  [CHARACTER_STYLES.ACNH]: {
    id: CHARACTER_STYLES.ACNH,
    shortLabel: '動森風',
    fullLabel: '動物森友會 Q 版風',
    badgeIcon: '🌿',
    hint: '經典風格：動物森友會麻糬臉頰、立體三角紅鼻、星光大眼睫毛與分股瀏海蝴蝶結穿搭。',
  },
  [CHARACTER_STYLES.MINECRAFT]: {
    id: CHARACTER_STYLES.MINECRAFT,
    shortLabel: '麥塊風',
    fullLabel: '麥塊像素方塊人風',
    badgeIcon: '⛏️',
    hint: '闖關推薦：立體像素方塊關節角色（64×64 像素臉龐、雙層立體髮帽、支援手持泡棉劍、皇冠與韓國舞曲全身律動）。',
  },
};

export const OFFICE_ACTIVITY_MODES = {
  FREE_ROAM: 'free_roam',     // 自由時間：同仁可自由起身走動、去 2C 吧台喝咖啡與沙發聊天（預設）
  WORK_SEATED: 'work_seated', // 上班回位辦公：全體 69 位同仁回到各自部門座位坐好辦公
};

export const OFFICE_ACTIVITY_META = {
  [OFFICE_ACTIVITY_MODES.FREE_ROAM]: {
    id: OFFICE_ACTIVITY_MODES.FREE_ROAM,
    shortLabel: '自由時間',
    badgeLabel: '自由走動（預設）',
    hint: '預設為自由時間：同仁可自由走動串門子、到 2C 北歐吧台買咖啡、在 U 型沙發聊天或實驗室討論。',
    toast: '☕ 自由時間模式：同仁現在可以自由走動、喝咖啡與沙發交流囉！',
  },
  [OFFICE_ACTIVITY_MODES.WORK_SEATED]: {
    id: OFFICE_ACTIVITY_MODES.WORK_SEATED,
    shortLabel: '回位辦公',
    badgeLabel: '全員就座',
    hint: '上班辦公：全公司 69 位同仁全數回到所屬部門真實工位坐好專心辦公，零走廊走動。',
    toast: '💼 上班辦公模式：全體 69 位同仁已回到各自部門座位坐好辦公！',
  },
};

export const DAY_NIGHT_MODES = {
  DAY: 'day',
  NIGHT: 'night',
};

export const LIGHTING_PRESETS = {
  nordic_day: {
    id: 'nordic_day',
    label: '北歐晴晝',
    hour: 10.5,
    skyTop: 0x8eb4d6,
    skyHorizon: 0xebe6dc,
    skyBottom: 0xd9d2c5,
    fogColor: 0xe9e4da,
    fogDensity: 0.0014,
    sunColor: 0xfff8ee,
    sunIntensity: 2.35,
    sunPosition: [33.54, 61.57, 71.31],
    hemiSky: 0xf4f7fb,
    hemiGround: 0xd8cbb8,
    hemiIntensity: 1.05,
    indoorWarmIntensity: 0.55,
    exposure: 1.05,
    envIntensity: 0.85,
    bgIntensity: 1.0,
  },
  morning_soft: {
    id: 'morning_soft',
    label: '清晨朝陽',
    hour: 7.5,
    skyTop: 0x9cb5cc,
    skyHorizon: 0xf4e3d2,
    skyBottom: 0xdcd2c6,
    fogColor: 0xefe3d6,
    fogDensity: 0.0017,
    sunColor: 0xffe6c4,
    sunIntensity: 1.95,
    sunPosition: [74, 38, 32],
    hemiSky: 0xeef3fa,
    hemiGround: 0xd5c4b0,
    hemiIntensity: 0.95,
    indoorWarmIntensity: 0.72,
    exposure: 1.02,
    envIntensity: 0.78,
    bgIntensity: 0.92,
  },
  warm_evening: {
    id: 'warm_evening',
    label: '黃金夕陽',
    isNight: false,
    hour: 16.5,
    skyTop: 0x627392,
    skyHorizon: 0xf0be95,
    skyBottom: 0xbda999,
    fogColor: 0xe0c4ad,
    fogDensity: 0.0019,
    sunColor: 0xffb873,
    sunIntensity: 1.75,
    sunPosition: [-68, 26, 42],
    hemiSky: 0xd8d3e3,
    hemiGround: 0x9b8876,
    hemiIntensity: 0.78,
    indoorWarmIntensity: 1.25,
    exposure: 1.0,
    envIntensity: 0.65,
    bgIntensity: 0.76,
  },
  nordic_night: {
    id: 'nordic_night',
    label: '霓虹夜景',
    isNight: true,
    isStorm: false,
    hour: 21.0,
    skyTop: 0x050919,
    skyHorizon: 0x162445,
    skyBottom: 0x090f20,
    fogColor: 0x0f1933,
    fogDensity: 0.0020,
    sunColor: 0x8fb8ff,
    sunIntensity: 0.62,
    sunPosition: [-52, 62, 56],
    hemiSky: 0x2c4274,
    hemiGround: 0x1f1916,
    hemiIntensity: 0.56,
    indoorWarmIntensity: 2.65,
    exposure: 1.06,
    envIntensity: 0.34,
    bgIntensity: 0.14,
  },
  tropical_storm: {
    id: 'tropical_storm',
    label: '午後雷陣雨',
    isNight: false,
    isStorm: true,
    hour: 15.25,
    skyTop: 0x1b2537,
    skyHorizon: 0x3b4a62,
    skyBottom: 0x222c3c,
    fogColor: 0x37455b,
    fogDensity: 0.0031,
    sunColor: 0xaac4e6,
    sunIntensity: 0.84,
    sunPosition: [-35, 58, 42],
    hemiSky: 0x5c708e,
    hemiGround: 0x2e3744,
    hemiIntensity: 0.68,
    indoorWarmIntensity: 1.85,
    exposure: 0.96,
    envIntensity: 0.42,
    bgIntensity: 0.28,
  },
};

export const QUALITY_PRESETS = {
  '4k_ultra': {
    id: '4k_ultra',
    label: '4K 極致擬真',
    hintDesktop: '解鎖原生 4K 解析（DPR 最高 2.5）、4096px 光追軟陰影與微光暈 Bloom，細節媲美建築攝影。',
    hintTouch: '啟用高解析光影與微光暈（iPhone 16 Pro Max 鎖定 DPR 2.0 以保 60fps 穩定不閃退）。',
  },
  balanced: {
    id: 'balanced',
    label: '均衡高畫質',
    hintDesktop: '電腦端兼顧細膩北歐光影、高解析 PBR 貼圖與絲滑 60fps 街景操作。',
    hintTouch: '專為 iPhone 16 Pro Max 調校，鎖定 2.0 倍像素密度與滿幀 60fps 涼爽體驗。',
  },
  performance: {
    id: 'performance',
    label: '節電流暢',
    hintDesktop: '降低陰影貼圖與像素倍率，適合輕薄筆電省電或內建顯卡順暢瀏覽。',
    hintTouch: '以 1.5 倍像素密度與輕量陰影運行，長時間逛園區與辦公室最省電不發燙。',
  },
};

/**
 * 4K 電影級自動導覽劇本（串聯 1F 北歐示範園區方圓 100m 實景 → 5F 全區與 69 位同仁互動！）
 */
export const AUTO_TOUR_4K_STOPS = [
  {
    id: 'tour_diorama_overview',
    title: '① 北歐示範園區漂浮園區微縮全景 × 高鐵列車與創新大道車流',
    subtitle: '收藏級建築地質漂浮島底座、北側高架台灣高鐵 700T、創新大道雙向接駁車流與生態噴泉一覽無遺',
    mode: VIEW_MODES.CAMPUS,
    aerialPreset: { pos: [-118.0, 96.0, 174.0], target: [-14.0, 12.0, 8.0] },
    dwellSec: 5.5,
  },
  {
    id: 'tour_1f_gate',
    title: '② 北歐示範園區 B 棟正門（創新大道 100 號）',
    subtitle: '實景還原銀白大圓柱藍字門牌、深挑灰鋁格柵雨庇、NORDIC 迎賓旗與園區接駁巴士站',
    mode: VIEW_MODES.STREET_1F,
    pos: [0.0, 1.72, 43.5],
    yaw: 0.0,
    pitch: 0.16,
    dwellSec: 5.5,
  },
  {
    id: 'tour_1f_pond_clubhouse',
    title: '② 中央生態水池木棧道 × D 棟會館（7-11／北歐咖啡館／園區運動館）',
    subtitle: '方圓 100 公尺內即享生態水景、親水木棧橋、園區便利商店、北歐咖啡館露天咖啡座與運動會館',
    mode: VIEW_MODES.STREET_1F,
    pos: [-58.5, 1.72, 27.2],
    yaw: 0.78,
    pitch: 0.05,
    dwellSec: 5.5,
  },
  {
    id: 'tour_5f_2c_lounge',
    title: '③ 5F 2C 北歐迎賓交誼吧台大廳',
    subtitle: '淺橡木格柵天花、NORDIC 迎賓牆、鼠尾草綠 U 型沙發與 5 層暖光產品展示櫃，靠近同仁即揮手問候',
    mode: VIEW_MODES.WALK,
    pos: [-17.2, 20.68, 14.0],
    yaw: -0.58,
    pitch: -0.04,
    dwellSec: 6.0,
  },
  {
    id: 'tour_5f_2d_sales',
    title: '④ 5F 2D 45° 斜排蜂巢業務區與高階主管室',
    subtitle: '西裝筆挺的業務處、WiFi 業務處與總經理室陳志明皆在崗位辦公，相鄰同仁會彼此交談互動',
    mode: VIEW_MODES.WALK,
    pos: [-36.2, 20.68, 6.2],
    yaw: 2.86,
    pitch: -0.05,
    dwellSec: 6.0,
  },
  {
    id: 'tour_5f_2e_rd',
    title: '⑤ 5F 2E 軟體研發核心戰區（Alex 高品碩與藍白拖工程師群）',
    subtitle: '全區背對西窗避西曬，超過九成工程師穿藍白拖／運動拖配帽 T 短褲寫 Wi-Fi 7 韌體，經過即轉頭打招呼！',
    mode: VIEW_MODES.WALK,
    pos: [-41.8, 20.68, -9.9],
    yaw: 1.57,
    pitch: -0.06,
    dwellSec: 6.5,
  },
  {
    id: 'tour_5f_2f_pm_lab',
    title: '⑥ 5F 2F PM 專案管理部、資材部與 H/W 射頻實驗室',
    subtitle: '知性幹練 PM 與資材團隊緊鄰硬體研發實驗室與 6.4 坪金屬 RF 隔離室，跨部門協作零距離',
    mode: VIEW_MODES.WALK,
    pos: [-22.4, 20.68, -9.8],
    yaw: -1.42,
    pitch: -0.04,
    dwellSec: 5.5,
  },
  {
    id: 'tour_5f_2g_line',
    title: '⑦ 5F 2G 智慧小產線與 2H 倉庫（240cm 雙開防火門）',
    subtitle: '26 座防靜電工作台配懸吊鍍鋅線槽，產品工程團隊現場驗證 EVT／DVT 試產良率',
    mode: VIEW_MODES.WALK,
    pos: [23.4, 20.68, -9.8],
    yaw: 0.45,
    pitch: -0.04,
    dwellSec: 5.5,
  },
];

export const DEFAULT_GALLERY_4K = [
  {
    id: 'kf_01',
    title: '北歐智慧科技園區・金色晨曦鳥瞰',
    subtitle: '3840×2160 Cycles OptiX 光追模擬圖｜B 棟 12F 全景、生態水池與 園區運動館 會館',
    url: '/gallery/kf_01_campus_golden_aerial.webp',
    targetMode: VIEW_MODES.CAMPUS,
    targetPresetId: 'campus_overview',
  },
  {
    id: 'kf_02',
    title: 'B 棟創新大道正立面・鑽石切面玻璃中庭',
    subtitle: '3840×2160 Cycles OptiX 光追模擬圖｜1F 挑高灰鋁雨庇、銀白圓柱藍字與 5F 樓層定位',
    url: '/gallery/kf_02_b_building_facade_atrium.webp',
    targetMode: VIEW_MODES.STREET_1F,
    targetPresetId: 'building_b_facade',
  },
  {
    id: 'kf_03',
    title: '5F 2C 北歐迎賓交誼大廳・NORDIC 格柵牆與吧台',
    subtitle: '3840×2160 Cycles OptiX 光追模擬圖｜淺橡木平頂天花、鼠尾草綠 U 型沙發與 3200K 吊燈',
    url: '/gallery/kf_03_5f_2c_nordic_lounge.webp',
    targetMode: VIEW_MODES.WALK,
    targetRoomId: '2C_BAR_LOUNGE',
  },
  {
    id: 'kf_04',
    title: '5F 2E 研發核心區・120cm 霧面玻璃磚半開放會議室',
    subtitle: '3840×2160 Cycles OptiX 光追模擬圖｜29 席 S/W 工位、北歐明管淺灰裸頂與黑框線型吊燈',
    url: '/gallery/kf_04_5f_2e_sw_glassblock.webp',
    targetMode: VIEW_MODES.WALK,
    targetRoomId: '2E_SW_OPEN',
  },
  {
    id: 'kf_05',
    title: '5F 2D 45° 斜排蜂巢業務區與 12 人大會議室',
    subtitle: '3840×2160 Cycles OptiX 光追模擬圖｜7 座蜂巢協作島、落地玻璃會議室與 6.8 坪展示廳',
    url: '/gallery/kf_05_5f_2d_sales_boardroom.webp',
    targetMode: VIEW_MODES.WALK,
    targetRoomId: '2D_SALES_OPEN',
  },
  {
    id: 'kf_06',
    title: '5F 2F H/W 射頻實驗室與 2G 智慧小產線',
    subtitle: '3840×2160 Cycles OptiX 光追模擬圖｜RF Shielding Room 隔離室、26 席試作產線與 240cm 防火門',
    url: '/gallery/kf_06_5f_2f_lab_2g_line.webp',
    targetMode: VIEW_MODES.WALK,
    targetRoomId: '2G_PROD_LINE',
  },
];

export const DEFAULT_ZONE_COLORS = {
  core: '#8FA693',
  public: '#8FA693',
  '2C': '#C9A97E',
  '2D': '#B39372',
  '2E': '#7E93A6',
  '2F': '#9B8EA6',
  '2G_2H': '#A39B8B',
  '2GH': '#A39B8B',
  '2A_2B': '#B8C4B8',
  '2AB': '#B8C4B8',
};

export function detectTouchDevice() {
  if (typeof window === 'undefined') return false;
  const coarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const maxTouch = navigator.maxTouchPoints > 0;
  return Boolean(coarsePointer || maxTouch);
}

/**
 * 精準辨識行動裝置與 iOS／Android 系統瀏覽器／App 內建瀏覽器（WebKit / WKWebView）。
 * - iPhone / iPad（含 iPadOS 桌面模式）/ Android / LINE / WeChat / FB 內建瀏覽器一律回傳 true，
 *   自動啟用行動端輕量紋理 GLB（顯存由 1.3 GB 降至 ~76 MB），徹底杜絕 iOS Jetsam 閃退與「重複發生問題」。
 * - Windows / macOS 桌機與觸控筆電維持 false，保有完整 4K 原版模型與全開光追管線。
 */
export function detectMobileDevice() {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMobileUa = /Mobile|Mobi|Line\/|MicroMessenger|FBAN|FBAV|Instagram/i.test(ua);
  const coarseOnly = Boolean(
    window.matchMedia &&
      window.matchMedia('(pointer: coarse)').matches &&
      !window.matchMedia('(pointer: fine)').matches
  );
  const smallTouch =
    navigator.maxTouchPoints > 0 &&
    Math.min(window.innerWidth || 9999, window.innerHeight || 9999) <= 960;
  return Boolean(isIOS || isAndroid || isMobileUa || coarseOnly || smallTouch);
}
