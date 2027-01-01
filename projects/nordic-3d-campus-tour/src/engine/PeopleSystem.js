import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EMPLOYEE_ROSTER, EMPLOYEE_STATS } from '../data/employeeRoster.js';
import { CHARACTER_STYLES, OFFICE_ACTIVITY_MODES, detectMobileDevice, detectTouchDevice } from './constants.js';
import { WORLD_SCALE_XY, getOutdoorGroundY, isPointBlockedOutdoor } from './StreetViewSystem.js';
import {
  buildHeartIslandSharedGeometries,
  buildHeartIslandRig,
  getHeartIslandDeptBadge,
} from './HeartIslandBuilder.js';
import { buildMinecraftSharedGeometries, buildMinecraftRig } from './MinecraftRigBuilder.js';

export { EMPLOYEE_ROSTER as PEOPLE_ROSTER, EMPLOYEE_STATS, CHARACTER_STYLES, OFFICE_ACTIVITY_MODES };

function mergeParts(parts) {
  const normalized = parts.map(({ geo, pos, rot, scale }) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(rot?.[0] || 0, rot?.[1] || 0, rot?.[2] || 0)
    );
    const p = new THREE.Vector3(pos?.[0] || 0, pos?.[1] || 0, pos?.[2] || 0);
    const s = new THREE.Vector3(scale?.[0] ?? 1, scale?.[1] ?? 1, scale?.[2] ?? 1);
    m.compose(p, q, s);
    g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    return g;
  });
  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  return merged;
}

/**
 * 打造經典《動物森友會》圓潤微鼓臉頰（麻糬頭型）幾何，完整保留 SphereGeometry UV 對齊正臉 (+Z)。
 */
function buildAcnHeadGeometry(radius, cheekPuff = 0.065) {
  const geo = new THREE.SphereGeometry(radius, 28, 22, -Math.PI * 0.5, Math.PI * 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const yn = y / radius; // -1 .. +1
    // 動森經典下臉頰飽滿膨潤感（yn 在 -0.62..+0.08 間微向外膨）
    if (yn < 0.12 && yn > -0.78) {
      const t = Math.sin(((yn + 0.78) / 0.90) * Math.PI);
      const widen = 1.0 + cheekPuff * t;
      x *= widen;
      if (z > 0) z *= 1.0 + cheekPuff * 0.45 * t;
    }
    // 柔和微扁下巴，呈現可愛動森 2.5 頭身輪廓
    if (yn < -0.58) {
      y = -0.58 * radius + (y + 0.58 * radius) * 0.84;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// 獨立主管室／實驗室／東翼巡行同仁的真實部門協作對象清單（確保全公司 69/69 位皆可雙向互動）
const CURATED_PEER_BUDDIES = {
  'D002': ['D016', 'D003', 'D012'],
  'D003': ['D037', 'D005', 'D004'],
  'D010': ['D001', 'D046', 'D045'],
  'D011': ['D038', 'D044', 'D067'],
  'D012': ['D013', 'D014', 'D015'],
  'D014': ['D013', 'D015', 'D047'],
  'D041': ['D019', 'D040', 'D003'],
  'D036': ['D004', 'D042', 'D037'],
  'D064': ['D031', 'D037', 'D005'],
  'D065': ['D046', 'D057', 'D034'],
};

/**
 * 1F 北歐示範園區方圓 100 公尺《動物森友會》風格戶外園區行人（7 男 7 女，與 5F 69 位北歐示範實名名冊完全獨立）。
 */
export const OUTDOOR_VILLAGERS_1F = [
  {
    id: 'out_01',
    empId: '園區導覽',
    name: '小晴',
    englishName: 'Sunny',
    deptCode: '1F',
    deptName: '示範園區 B 棟迎賓處',
    gender: 'f',
    genderLabel: '女',
    rank: 'staff',
    title: 'B 棟迎賓櫃檯接待',
    dress: 'office_skirt',
    top: 'pmMistBlue',
    bottom: 'navy',
    footwear: 'loafer',
    hairStyle: 'high_ponytail',
    glasses: 'none',
    prop: 'tablet',
    face: { skin: 0, hairCol: 2, facialHair: 'none', blush: true, lip: 'rose', mouth: 'warm_smile', tired: false },
    outfitLabel: '🎀 動森女生款・高馬尾髮圈・淺藍洋裝百褶裙',
    mode: 'stand_present',
    roomId: null,
    zoneLabel: '1F B 棟正門廣場（創新大道 100 號）',
    greeting: '歡迎來到示範園區 B 棟！旁邊發光大門走進去就能搭電梯直達 5F NordicTech，外面方圓 100 公尺也都能自由散步喔！',
    peerLines: ['今天示範園區天氣超好，很多同仁午休都會出來走走！'],
    pos: [4.2, 27.6],
    yaw: -0.35,
  },
  {
    id: 'out_02',
    empId: '鄰居',
    name: '阿凱',
    englishName: 'Kai',
    deptCode: '1F-4F',
    deptName: '示範晶片團隊鄰居',
    gender: 'm',
    genderLabel: '男',
    rank: 'engineer',
    title: '樓下晶片工程師',
    dress: 'sloppy_hoodie_shorts',
    top: 'hoodieOlive',
    bottom: 'shortsCharcoal',
    footwear: 'blue_white_slipper',
    hairStyle: 'messy_spikes',
    glasses: 'black_frame',
    prop: 'iced_coffee',
    face: { skin: 1, hairCol: 0, facialHair: 'none', blush: false, lip: 'natural', mouth: 'warm_smile', tired: false },
    outfitLabel: '🧢 動森男生款・蓬鬆短髮・帽T短褲配藍白拖',
    mode: 'walk',
    speed: 1.35,
    roomId: null,
    zoneLabel: '1F B 棟前庭人行道',
    greeting: '嗨！我樓下晶片團隊的啦，剛去 7-11 買冰美式，你們 5F 北歐示範新總部的北歐裝潢超讚！',
    peerLines: ['走過前面那條綠底斑馬線就是 100 公尺森林公園喔！'],
    waypoints: [
      { x: -12.0, z: 31.5, pause: 2.2, pauseAction: 'coffee' },
      { x: -32.0, z: 34.5, pause: 2.5, pauseAction: 'wave' },
      { x: -18.0, z: 36.2, pause: 1.8, pauseAction: 'nod' },
    ],
  },
  {
    id: 'out_03',
    empId: '鄰居',
    name: '語彤',
    englishName: 'Yuki',
    deptCode: '6F',
    deptName: '示範無線團隊 DemoRF',
    gender: 'f',
    genderLabel: '女',
    rank: 'pm',
    title: '樓上專案經理',
    dress: 'formal_blazer_skirt',
    top: 'pmOat',
    bottom: 'khaki',
    footwear: 'heels',
    hairStyle: 'bob_cut',
    glasses: 'none',
    prop: 'iced_coffee',
    face: { skin: 0, hairCol: 1, facialHair: 'none', blush: true, lip: 'coral', mouth: 'warm_smile', tired: false },
    outfitLabel: '🎀 動森女生款・俏麗鮑伯頭髮夾・燕麥裙裝',
    mode: 'walk',
    speed: 1.25,
    roomId: null,
    zoneLabel: '1F 接駁車候車亭步道',
    greeting: '哈囉鄰居！我們在 6F 示範無線團隊～往前走就是園區接駁車站，15 分鐘就有一班去高鐵示範站！',
    peerLines: ['待會要去北歐咖啡館買杯莊園拿鐵！'],
    waypoints: [
      { x: 10.0, z: 34.5, pause: 2.0, pauseAction: 'wave' },
      { x: 24.5, z: 36.0, pause: 3.0, pauseAction: 'coffee' },
      { x: 38.0, z: 35.2, pause: 1.8, pauseAction: 'nod' },
    ],
  },
  {
    id: 'out_04',
    empId: '通勤族',
    name: '宇翔',
    englishName: 'Sean',
    deptCode: '園區',
    deptName: '園區接駁車站',
    gender: 'm',
    genderLabel: '男',
    rank: 'sales',
    title: '商務訪客',
    dress: 'formal_suit',
    top: 'suitNavy',
    bottom: 'navy',
    footwear: 'oxford',
    hairStyle: 'side_part_exec',
    glasses: 'metal_thin',
    prop: 'briefcase',
    face: { skin: 1, hairCol: 0, facialHair: 'none', blush: false, lip: 'natural', mouth: 'gentle_smile', tired: false },
    outfitLabel: '👔 動森男生款・俐落側分・正式深藍西裝皮鞋',
    mode: 'stand_present',
    roomId: null,
    zoneLabel: '1F 園區接駁車候車亭',
    greeting: '你好！這邊搭示範園區接駁車直達示範園區後站跟高鐵示範站超方便，沿創新大道還能一路逛到 C 棟！',
    peerLines: ['接駁車快進站了！'],
    pos: [21.5, 35.5],
    yaw: 0.4,
  },
  {
    id: 'out_05',
    empId: '單車族',
    name: '志豪',
    englishName: 'Leo',
    deptCode: '園區',
    deptName: 'YouBike 2.0 站點',
    gender: 'm',
    genderLabel: '男',
    rank: 'engineer',
    title: '單車通勤工程師',
    dress: 'sloppy_flannel_open',
    top: 'flannelBlue',
    bottom: 'jeans',
    footwear: 'sneaker',
    hairStyle: 'bedhead_shaggy',
    glasses: 'round_nerd',
    prop: 'none',
    face: { skin: 2, hairCol: 0, facialHair: 'light_stubble', blush: false, lip: 'natural', mouth: 'smirk', tired: false },
    outfitLabel: '🧢 動森男生款・呆毛短髮・藍格襯衫休閒鞋',
    mode: 'stand_coffee',
    roomId: null,
    zoneLabel: '1F YouBike 2.0 示範園區站',
    greeting: '早安！B 棟門口就有 YouBike 2.0 站，騎去台鐵示範園區後站只要 5 分鐘超順！',
    peerLines: ['今天微風吹起來很舒服！'],
    pos: [-38.2, 35.8],
    yaw: 0.25,
  },
  {
    id: 'out_06',
    empId: '散步',
    name: '品妍',
    englishName: 'Mina',
    deptCode: '園區',
    deptName: '生態水池親水木棧道',
    gender: 'f',
    genderLabel: '女',
    rank: 'staff',
    title: '午休散步同仁',
    dress: 'office_skirt',
    top: 'pmSage',
    bottom: 'khaki',
    footwear: 'loafer',
    hairStyle: 'long_straight',
    glasses: 'none',
    prop: 'none',
    face: { skin: 0, hairCol: 2, facialHair: 'none', blush: true, lip: 'rose', mouth: 'warm_smile', tired: false },
    outfitLabel: '🎀 動森女生款・長直髮髮箍・鼠尾草綠洋裝裙',
    mode: 'walk',
    speed: 1.05,
    roomId: null,
    zoneLabel: '1F 中央生態水池木棧道',
    greeting: '這裡是中央生態景觀池的親水木棧道～往西走過去就是 園區便利商店跟北歐手沖咖啡館喔！',
    peerLines: ['水池映著藍天跟大樹好像動物森友會小島！'],
    waypoints: [
      { x: -57.0, z: 26.8, pause: 2.5, pauseAction: 'wave' },
      { x: -72.0, z: 26.8, pause: 2.8, pauseAction: 'nod' },
    ],
    groundY: 0.44,
  },
  {
    id: 'out_07',
    empId: '散步',
    name: '承翰',
    englishName: 'Ethan',
    deptCode: '園區',
    deptName: '生態水池觀景台',
    gender: 'm',
    genderLabel: '男',
    rank: 'engineer',
    title: '水岸散步工程師',
    dress: 'sloppy_tee_shorts',
    top: 'techSlate',
    bottom: 'shortsNavy',
    footwear: 'black_slide',
    hairStyle: 'curly_short',
    glasses: 'none',
    prop: 'iced_coffee',
    face: { skin: 1, hairCol: 1, facialHair: 'none', blush: false, lip: 'natural', mouth: 'warm_smile', tired: false },
    outfitLabel: '🧢 動森男生款・蓬鬆捲髮・短袖短褲運動拖',
    mode: 'stand_coffee',
    roomId: null,
    zoneLabel: '1F B 棟西畔水景觀景台',
    greeting: '午休來水池邊喝杯咖啡看風景超放鬆～你也可以沿著木棧道一路逛到 D 棟會館！',
    peerLines: ['等一下回去繼續寫 code！'],
    pos: [-54.8, 11.5],
    yaw: -1.45,
    groundY: 0.44,
  },
  {
    id: 'out_08',
    empId: '超商',
    name: '柏睿',
    englishName: 'Ray',
    deptCode: 'D 棟',
    deptName: '園區便利商店',
    gender: 'm',
    genderLabel: '男',
    rank: 'manager',
    title: '園區主管',
    dress: 'business_casual',
    top: 'pmMistBlue',
    bottom: 'charcoal',
    footwear: 'loafer',
    hairStyle: 'middle_part',
    glasses: 'metal_thin',
    prop: 'iced_coffee',
    face: { skin: 1, hairCol: 0, facialHair: 'none', blush: false, lip: 'natural', mouth: 'warm_smile', tired: false },
    outfitLabel: '👔 動森男生款・中分瀏海・霧藍襯衫樂福鞋',
    mode: 'stand_coffee',
    roomId: null,
    zoneLabel: '1F D 棟 園區便利商店前',
    greeting: '嗨！這裡是創新大道 88 號 園區便利商店，隔壁就是北歐手沖咖啡館跟示範園區美食街！',
    peerLines: ['買完大冰拿準備回辦公室開會～'],
    pos: [-82.5, 22.8],
    yaw: 0.2,
  },
  {
    id: 'out_09',
    empId: '咖啡廳',
    name: '心怡',
    englishName: 'Clara',
    deptCode: 'D 棟',
    deptName: '北歐手沖咖啡館',
    gender: 'f',
    genderLabel: '女',
    rank: 'sales',
    title: '咖啡座休憩同仁',
    dress: 'office_skirt',
    top: 'pmIvory',
    bottom: 'khaki',
    footwear: 'loafer',
    hairStyle: 'wavy_long',
    glasses: 'none',
    prop: 'iced_coffee',
    face: { skin: 0, hairCol: 2, facialHair: 'none', blush: true, lip: 'coral', mouth: 'warm_smile', tired: false },
    outfitLabel: '🎀 動森女生款・波浪長髮蝴蝶結・象牙白裙裝',
    mode: 'stand_coffee',
    roomId: null,
    zoneLabel: '1F D 棟北歐咖啡館露天咖啡座',
    greeting: '歡迎來北歐咖啡館喝咖啡！坐在遮陽傘下吹微風，超像在動物森友會的露天咖啡廳對吧？',
    peerLines: ['小農拿鐵加貝果是下午茶標配！'],
    pos: [-94.5, 23.0],
    yaw: 0.15,
  },
  {
    id: 'out_10',
    empId: '運動',
    name: '羽彤',
    englishName: 'Amber',
    deptCode: 'D 棟',
    deptName: '園區運動會館',
    gender: 'f',
    genderLabel: '女',
    rank: 'staff',
    title: '健身會館會員',
    dress: 'sloppy_hoodie_pants',
    top: 'hoodieSage',
    bottom: 'charcoal',
    footwear: 'sneaker',
    hairStyle: 'messy_bun',
    glasses: 'none',
    prop: 'none',
    face: { skin: 0, hairCol: 1, facialHair: 'none', blush: true, lip: 'rose', mouth: 'warm_smile', tired: false },
    outfitLabel: '🎀 動森女生款・雙丸子頭髮圈・鼠尾草連帽運動裝',
    mode: 'walk',
    speed: 1.3,
    roomId: null,
    zoneLabel: '1F 園區運動館 雕塑水池廣場',
    greeting: '哈囉！前面 3 樓就是 園區千坪運動會館，這座水流雕塑水池拍照超美！',
    peerLines: ['下班要去泳池游個 1000 公尺！'],
    waypoints: [
      { x: -101.0, z: 26.8, pause: 2.2, pauseAction: 'wave' },
      { x: -110.2, z: 27.6, pause: 2.5, pauseAction: 'nod' },
    ],
  },
  {
    id: 'out_11',
    empId: '公園',
    name: '苡瑄',
    englishName: 'Iris',
    deptCode: '南側公園',
    deptName: '創新大道南側森林公園',
    gender: 'f',
    genderLabel: '女',
    rank: 'pm',
    title: '南側公園散步同仁',
    dress: 'office_skirt',
    top: 'pmOat',
    bottom: 'navy',
    footwear: 'sneaker',
    hairStyle: 'low_ponytail',
    glasses: 'none',
    prop: 'none',
    face: { skin: 0, hairCol: 2, facialHair: 'none', blush: true, lip: 'coral', mouth: 'warm_smile', tired: false },
    outfitLabel: '🎀 動森女生款・低馬尾蝴蝶結・燕麥色長裙',
    mode: 'walk',
    speed: 1.15,
    roomId: null,
    zoneLabel: '1F 南側林蔭公園・景觀木涼亭',
    greeting: '跨過綠底斑馬線就能逛這片 100 公尺南側森林公園！前面還有圓形花圃廣場跟木涼亭喔～',
    peerLines: ['這邊杜鵑花跟大樟樹開得超漂亮！'],
    waypoints: [
      { x: -10.0, z: 72.5, pause: 2.2, pauseAction: 'wave' },
      { x: -10.0, z: 92.5, pause: 2.8, pauseAction: 'nod' },
      { x: -32.0, z: 76.5, pause: 2.0, pauseAction: 'wave' },
    ],
  },
  {
    id: 'out_12',
    empId: '慢跑',
    name: '冠宇',
    englishName: 'Ryan',
    deptCode: '南側 100m',
    deptName: '南側 100m 圓形廣場',
    gender: 'm',
    genderLabel: '男',
    rank: 'engineer',
    title: '午間健走同仁',
    dress: 'sloppy_tee_shorts',
    top: 'techNavy',
    bottom: 'shortsKhaki',
    footwear: 'sneaker',
    hairStyle: 'buzz_cut',
    glasses: 'none',
    prop: 'headphones',
    face: { skin: 2, hairCol: 0, facialHair: 'none', blush: false, lip: 'natural', mouth: 'warm_smile', tired: false },
    outfitLabel: '🧢 動森男生款・俐落平頭耳機・深藍 T 恤短褲',
    mode: 'walk',
    speed: 1.5,
    roomId: null,
    zoneLabel: '1F 南側 100m 圓形花圃廣場',
    greeting: '這裡離 B 棟正門大概 80～100 公尺！每天繞這圈林蔭步道散步超舒壓！',
    peerLines: ['往東往西都能一路繞回創新大道斑馬線喔！'],
    waypoints: [
      { x: -24.0, z: 104.0, pause: 1.6, pauseAction: 'wave' },
      { x: 10.0, z: 104.0, pause: 1.8, pauseAction: 'nod' },
    ],
  },
  {
    id: 'out_13',
    empId: 'C 棟',
    name: '彥廷',
    englishName: 'Lucas',
    deptCode: 'C 棟',
    deptName: 'C 棟硬體測試鄰居',
    gender: 'm',
    genderLabel: '男',
    rank: 'engineer',
    title: 'C 棟研發工程師',
    dress: 'sloppy_hoodie_pants',
    top: 'hoodieNavy',
    bottom: 'jeansDark',
    footwear: 'clog_slipper',
    hairStyle: 'messy_spikes',
    glasses: 'black_frame',
    prop: 'laptop',
    face: { skin: 1, hairCol: 0, facialHair: 'none', blush: false, lip: 'natural', mouth: 'gentle_smile', tired: false },
    outfitLabel: '🧢 動森男生款・抓髮黑框眼鏡・深藍帽T洞洞拖',
    mode: 'stand_present',
    roomId: null,
    zoneLabel: '1F C 棟前庭（創新大道 108 號）',
    greeting: '哈囉 B 棟的鄰居！中間是我們共用的 B1–B3 地下停車場與 EVALUE 充電站，再往東是東林街方向！',
    peerLines: ['地下室充電位今天還有空位喔！'],
    pos: [82.5, 34.0],
    yaw: -0.55,
  },
  {
    id: 'out_14',
    empId: '機車區',
    name: '思穎',
    englishName: 'Nora',
    deptCode: '北側',
    deptName: 'B 棟北側員工機車棚',
    gender: 'f',
    genderLabel: '女',
    rank: 'engineer',
    title: '北側通勤工程師',
    dress: 'sloppy_tee_pants',
    top: 'techSage',
    bottom: 'jeans',
    footwear: 'sneaker',
    hairStyle: 'pixie_short',
    glasses: 'metal_thin',
    prop: 'none',
    face: { skin: 0, hairCol: 1, facialHair: 'none', blush: true, lip: 'natural', mouth: 'warm_smile', tired: false },
    outfitLabel: '🎀 動森女生款・俏麗短髮髮夾・鼠尾草 T 恤牛仔褲',
    mode: 'stand_present',
    roomId: null,
    zoneLabel: '1F B 棟北側員工機車遮雨棚',
    greeting: '嗨！員工機車都停在這排遮雨棚下，繼續往北走就是北園路側步道，對面是北側電子示範廠區喔！',
    peerLines: ['有遮雨棚下雨天上班也不會淋濕～'],
    pos: [-11.5, -31.8],
    yaw: 0.3,
  },
].map((v) => {
  const sc = (n) => Math.round(n * WORLD_SCALE_XY * 1000) / 1000;
  return {
    ...v,
    ...(Array.isArray(v.pos) ? { pos: [sc(v.pos[0]), sc(v.pos[1])] } : {}),
    ...(Array.isArray(v.waypoints)
      ? { waypoints: v.waypoints.map((wp) => ({ ...wp, x: sc(wp.x), z: sc(wp.z) })) }
      : {}),
  };
});

function normalizeAngleDelta(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

const PALETTE = {
  // 動森溫暖粉嫩膚色與標誌性微紅小鼻色
  skinHex: ['#fde0cb', '#f7cfb2', '#ecc09c', '#daa77f'],
  noseHex: ['#f08c78', '#e57f6a', '#d7745e', '#c26854'],
  hairHex: ['#252124', '#4a3224', '#6b4730', '#343038'],
  ribbonHex: ['#ef6f8c', '#f2a65a', '#6eb8a3', '#8a82d6', '#e87ca8'],
  tops: {
    hoodieCharcoal: 0x454d58,
    hoodieOlive: 0x627c60,
    hoodieNavy: 0x355072,
    hoodieSage: 0x7da085,
    techSlate: 0x566c82,
    techBlack: 0x2e333c,
    techOlive: 0x6a8060,
    techNavy: 0x35547a,
    techSage: 0x82a38a,
    flannelRust: 0xb05c4e,
    flannelBlue: 0x4b7098,
    suitNavy: 0x2a405e,
    suitCharcoal: 0x3a414c,
    suitBlack: 0x272b33,
    suitTaupe: 0x8a7d6f,
    suitIvory: 0xf4eee4,
    pmMistBlue: 0x82a4c2,
    pmOat: 0xeadfce,
    pmIvory: 0xf9f5ed,
    pmSage: 0x8cb094,
    pmVestNavy: 0x38506e,
    pmVestCharcoal: 0x505764,
  },
  bottoms: {
    jeans: 0x48668a,
    jeansDark: 0x324763,
    charcoal: 0x39404a,
    black: 0x292d34,
    navy: 0x2c405b,
    khaki: 0xb8a68c,
    shortsCharcoal: 0x444c56,
    shortsNavy: 0x344c6b,
    shortsKhaki: 0xb29e80,
    sweatpantsGrey: 0x7e858e,
  },
  shoes: {
    oxfordDark: 0x2b2019,
    oxfordBrown: 0x6b4730,
    heelsDark: 0x3b2c38,
    loaferTaupe: 0x7d6755,
    sneakerWhite: 0xf5f2eb,
    clogGrey: 0x87929d,
  },
};

function createContactShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(24, 28, 32, 0.34)');
  grad.addColorStop(0.58, 'rgba(24, 28, 32, 0.14)');
  grad.addColorStop(1, 'rgba(24, 28, 32, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGanttTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8f6f2';
  ctx.fillRect(0, 0, 128, 96);
  ctx.fillStyle = '#2c3034';
  ctx.fillRect(0, 0, 128, 16);
  const bars = [
    [10, 24, 52, '#7a947f'],
    [28, 38, 64, '#5082a8'],
    [48, 52, 54, '#c9a97e'],
    [18, 66, 72, '#d16b5a'],
    [62, 80, 56, '#7a947f'],
  ];
  for (const [x, y, w, color] of bars) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 256×256《動物森友會》風格高清晰臉部貼圖（明確區分男生／女生眼型、睫毛、腮紅與表情！）。
 * 對應 SphereGeometry phiStart=-PI/2，正臉中心於 (128, 128)。
 */
function createAcnFaceTexture(spec, idx, compactMobile = false) {
  const w = 256;
  const h = 256;
  const outSize = compactMobile ? 128 : 256;
  const canvas = document.createElement('canvas');
  canvas.width = outSize;
  canvas.height = outSize;
  const ctx = canvas.getContext('2d');
  if (compactMobile) {
    ctx.scale(0.5, 0.5);
  }
  const face = spec.face || {};
  const isF = spec.gender === 'f';

  const skinHex = PALETTE.skinHex[(face.skin ?? idx) % PALETTE.skinHex.length];
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, w, h);

  // 1. 動森招牌腮紅：女生一律配明亮可愛粉桃圓形紅暈；男生保持乾淨俐落（僅極淡元氣暖色）
  if (isF) {
    const drawGirlBlush = (cx, cy) => {
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 17.5);
      g.addColorStop(0, 'rgba(246, 118, 142, 0.64)');
      g.addColorStop(0.55, 'rgba(246, 130, 152, 0.34)');
      g.addColorStop(1, 'rgba(246, 130, 152, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 18.0, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    drawGirlBlush(86, 149);
    drawGirlBlush(170, 149);
  } else if (face.tired) {
    // 熬夜寫韌體的動森男工程師：可愛微倦眼下陰影
    ctx.fillStyle = 'rgba(84, 72, 102, 0.20)';
    ctx.beginPath();
    ctx.ellipse(104, 144, 11.0, 4.2, 0, 0, Math.PI * 2);
    ctx.ellipse(152, 144, 11.0, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 男生淡淡健康光澤
    const drawBoyCheek = (cx, cy) => {
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 12.0);
      g.addColorStop(0, 'rgba(232, 142, 122, 0.22)');
      g.addColorStop(1, 'rgba(232, 142, 122, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 12.0, 0, Math.PI * 2);
      ctx.fill();
    };
    drawBoyCheek(88, 150);
    drawBoyCheek(168, 150);
  }

  // 2. 動森經典雙眼（男生爽朗圓豆／半月眼，無長睫毛；女生閃亮雙星大眼＋三根上翹睫毛！）
  const eyeStyle = idx % 3;
  const drawAcnEye = (cx, sideSign) => {
    const cy = 128;
    if (isF) {
      // 女生款：飽滿微圓亮眼＋暖栗色虹膜漸層＋雙重星點高光＋招牌三根俏麗上翹睫毛！
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 12.2, 14.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#221715';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 0.5, 9.8, 12.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // 暖咖啡色下弧星光虹膜（動森女生眼睛的靈動感！）
      ctx.fillStyle = eyeStyle === 0 ? '#69402e' : eyeStyle === 1 ? '#475c78' : '#56473a';
      ctx.beginPath();
      ctx.arc(cx, cy + 5.2, 6.2, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.fill();

      // 雙重高光（大星光＋小反光點）
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 3.2, cy - 4.0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 3.4, cy + 4.4, 1.9, 0, Math.PI * 2);
      ctx.fill();

      // 濃黑上眼線弧＋三根鮮明俏麗上翹外睫毛
      ctx.strokeStyle = '#1b1412';
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy + 1.5, 13.0, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();

      ctx.lineWidth = 2.8;
      // 上睫毛 1
      ctx.beginPath();
      ctx.moveTo(cx + sideSign * 10.6, cy - 6.8);
      ctx.lineTo(cx + sideSign * 16.5, cy - 12.4);
      // 上睫毛 2
      ctx.moveTo(cx + sideSign * 11.8, cy - 2.4);
      ctx.lineTo(cx + sideSign * 18.0, cy - 5.4);
      // 上睫毛 3
      ctx.moveTo(cx + sideSign * 11.4, cy + 2.2);
      ctx.lineTo(cx + sideSign * 16.2, cy + 1.4);
      ctx.stroke();
    } else {
      // 男生款：經典動森元氣男孩圓豆眼／爽朗半月眼（簡潔有力、不畫長睫毛）
      if (eyeStyle === 1 || spec.rank === 'exec') {
        // 沉穩／酷帥半月男孩眼
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 1.5, 11.4, 11.0, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1e1917';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 2.0, 8.4, 9.6, 0, 0, Math.PI * 2);
        ctx.fill();

        // 膚色上眼瞼微蓋，呈現沉穩爽朗氣質
        ctx.fillStyle = skinHex;
        ctx.fillRect(cx - 13, cy - 13, 26, 9.5);

        ctx.strokeStyle = '#1d1715';
        ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 11.5, cy - 3.5);
        ctx.lineTo(cx + 11.5, cy - 3.5);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - 2.6, cy + 0.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 經典《動物森友會》招牌純真黑豆橢圓男孩眼＋單顆元氣白高光
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 10.6, 13.0, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1d1816';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 8.6, 11.4, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - 2.6, cy - 3.8, 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#1a1513';
        ctx.lineWidth = 3.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy + 1.5, 11.2, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    }
  };
  drawAcnEye(104, -1);
  drawAcnEye(152, 1);

  // 3. 眉毛（男生濃粗元氣直眉；女生柔和纖細彎眉，清楚露於額前瀏海下方！）
  ctx.strokeStyle = PALETTE.hairHex[(face.hairCol ?? 0) % PALETTE.hairHex.length];
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (isF) {
    ctx.lineWidth = 3.4;
    ctx.moveTo(93, 105);
    ctx.quadraticCurveTo(104, 99.5, 115, 104);
    ctx.moveTo(141, 104);
    ctx.quadraticCurveTo(152, 99.5, 163, 105);
  } else {
    ctx.lineWidth = 6.0;
    ctx.moveTo(91, 106.5);
    ctx.lineTo(116, 103.5);
    ctx.moveTo(140, 103.5);
    ctx.lineTo(165, 106.5);
  }
  ctx.stroke();

  // 4. 動森風格可愛修整短鬍／鬍渣（僅特定男性同仁，如曾昱辰）
  if (!isF && face.facialHair === 'full_trimmed') {
    ctx.fillStyle = 'rgba(42, 34, 30, 0.80)';
    ctx.beginPath();
    ctx.moveTo(94, 152);
    ctx.quadraticCurveTo(100, 184, 128, 188);
    ctx.quadraticCurveTo(156, 184, 162, 152);
    ctx.lineTo(154, 156);
    ctx.quadraticCurveTo(128, 174, 102, 156);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(42, 34, 30, 0.86)';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(112, 156);
    ctx.quadraticCurveTo(128, 151, 144, 156);
    ctx.stroke();
  } else if (!isF && (face.facialHair === 'stubble' || face.facialHair === 'light_stubble')) {
    ctx.fillStyle = face.facialHair === 'stubble' ? 'rgba(66, 54, 48, 0.26)' : 'rgba(66, 54, 48, 0.15)';
    ctx.beginPath();
    ctx.ellipse(128, 168, 22, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. 動森可愛微笑嘴巴（位置於立體小三角鼻下方 y=162）
  const lipMap = {
    rose: '#db5c74',
    coral: '#e46d5c',
    natural: isF ? '#db6d74' : '#9c5248',
  };
  const mouthCol = lipMap[face.lip] || lipMap.natural;
  ctx.strokeStyle = mouthCol;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (isF && face.mouth === 'warm_smile') {
    // 動森女生經典甜美開心小嘴
    ctx.fillStyle = '#f28b97';
    ctx.beginPath();
    ctx.moveTo(116, 160);
    ctx.quadraticCurveTo(128, 173, 140, 160);
    ctx.quadraticCurveTo(128, 162, 116, 160);
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(115, 160);
    ctx.quadraticCurveTo(128, 173, 141, 160);
    ctx.stroke();
  } else if (!isF && face.mouth === 'warm_smile') {
    // 動森男生爽朗元氣大笑
    ctx.fillStyle = '#e57b72';
    ctx.beginPath();
    ctx.moveTo(114, 160);
    ctx.quadraticCurveTo(128, 174, 142, 160);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(114, 160);
    ctx.quadraticCurveTo(128, 174, 142, 160);
    ctx.stroke();
  } else if (face.mouth === 'smirk') {
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(116, 163);
    ctx.quadraticCurveTo(130, 167, 141, 158);
    ctx.stroke();
  } else if (face.mouth === 'calm') {
    ctx.lineWidth = 3.3;
    ctx.beginPath();
    ctx.moveTo(118, 163);
    ctx.quadraticCurveTo(128, 166, 138, 163);
    ctx.stroke();
  } else {
    // 動森招牌可愛貓咪/微笑小嘴
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(116, 161);
    ctx.quadraticCurveTo(122, 167, 128, 162);
    ctx.quadraticCurveTo(134, 167, 140, 161);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class PeopleSystem {
  constructor(
    parentGroup,
    collisionSystem,
    bubblesLayer = null,
    initialStyle = CHARACTER_STYLES.HEART_ISLAND,
    initialActivityMode = OFFICE_ACTIVITY_MODES.FREE_ROAM
  ) {
    this.characterStyle =
      initialStyle === CHARACTER_STYLES.ACNH
        ? CHARACTER_STYLES.ACNH
        : initialStyle === CHARACTER_STYLES.MINECRAFT
          ? CHARACTER_STYLES.MINECRAFT
          : CHARACTER_STYLES.HEART_ISLAND;

    this.officeActivityMode =
      initialActivityMode === OFFICE_ACTIVITY_MODES.WORK_SEATED
        ? OFFICE_ACTIVITY_MODES.WORK_SEATED
        : OFFICE_ACTIVITY_MODES.FREE_ROAM;

    this.root = new THREE.Group();
    this.root.name = `NordicEmployees_69_${this._styleTag()}`;
    parentGroup.add(this.root);

    // 1F 戶外園區行人獨立群組（完全不影響 5F 69 位北歐示範名冊統計）
    this.outdoorRoot = new THREE.Group();
    this.outdoorRoot.name = `CampusOutdoorVillagers_14_${this._styleTag()}`;
    this.outdoorRoot.visible = false;
    parentGroup.add(this.outdoorRoot);

    this.collision = collisionSystem;
    this.bubblesLayer = bubblesLayer;
    if (this.bubblesLayer) {
      this.bubblesLayer.dataset.charStyle = this.characterStyle;
    }
    this.isMobile = detectMobileDevice();
    this.isTouch = detectTouchDevice() || this.isMobile;
    this.floorY = 19.2;
    this.visible = true;
    this._outdoorHidden = false;
    this.agents = [];
    this.hitTargets = [];
    this.outdoorAgents = [];
    this.outdoorHitTargets = [];
    this._animTick = 0;

    this.activeChatAgent = null;
    this.followingAgent = null;
    this.hoveredAgent = null;

    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._projVec = new THREE.Vector3();

    this._matCache = new Map();
    this._faceTextures = [];

    this._proxBubbles = new Map();
    this._pendingReplies = [];
    this._peerCheckTimer = 1.4;
    this._bubbleElements = new Map();

    this._sharedGeo = this._buildSharedGeometries();
    this._sharedHeartGeo = buildHeartIslandSharedGeometries();
    this._sharedMcGeo = null; // 麥塊方塊人共用幾何（第一次切到麥塊風才建立）

    // v10.1 本人分身去重、全場同步伴舞與小遊戲狀態
    this.claimedPlayerEmpId = null;
    this._danceSync = null;
    this._lastPlayerPos = null;
    this._foamAssets = null;
    this._shadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
    });
    this._hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const ganttTex = createGanttTexture();
    this._propMats = {
      shirtWhite: new THREE.MeshStandardMaterial({ color: 0xfbf9f5, roughness: 0.78, metalness: 0.01 }),
      tieBurgundy: new THREE.MeshStandardMaterial({ color: 0x91303d, roughness: 0.50, metalness: 0.05 }),
      tieNavy: new THREE.MeshStandardMaterial({ color: 0x294872, roughness: 0.50, metalness: 0.05 }),
      tieSilver: new THREE.MeshStandardMaterial({ color: 0x9aa8b6, roughness: 0.44, metalness: 0.14 }),
      lanyardTeal: new THREE.MeshStandardMaterial({ color: 0x1e7488, roughness: 0.68 }),
      badgeWhite: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32 }),
      glassesBlack: new THREE.MeshStandardMaterial({ color: 0x20232a, roughness: 0.28, metalness: 0.28 }),
      glassesMetal: new THREE.MeshStandardMaterial({ color: 0xcab694, roughness: 0.22, metalness: 0.82 }),
      pearlWhite: new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.20, metalness: 0.15 }),
      goldAccent: new THREE.MeshStandardMaterial({ color: 0xe6be68, roughness: 0.24, metalness: 0.72 }),
      slipperBlue: new THREE.MeshStandardMaterial({ color: 0x1f6ec7, roughness: 0.65 }),
      slipperWhite: new THREE.MeshStandardMaterial({ color: 0xf6f7f9, roughness: 0.62 }),
      slipperBlack: new THREE.MeshStandardMaterial({ color: 0x282c33, roughness: 0.65 }),
      flipFlopNavy: new THREE.MeshStandardMaterial({ color: 0x2a4464, roughness: 0.68 }),
      clogGrey: new THREE.MeshStandardMaterial({ color: 0x8994a0, roughness: 0.58 }),
      cupWhite: new THREE.MeshStandardMaterial({ color: 0xf8f5f0, roughness: 0.26, metalness: 0.04 }),
      icedCupClear: new THREE.MeshPhysicalMaterial({ color: 0xdfc7aa, roughness: 0.16, transparent: true, opacity: 0.80 }),
      coffeeDark: new THREE.MeshStandardMaterial({ color: 0x442919, roughness: 0.25 }),
      leatherBriefcase: new THREE.MeshStandardMaterial({ color: 0x4a3326, roughness: 0.42, metalness: 0.08 }),
      brassBuckle: new THREE.MeshStandardMaterial({ color: 0xd4b272, roughness: 0.25, metalness: 0.82 }),
      aluminum: new THREE.MeshStandardMaterial({ color: 0xcad0d6, roughness: 0.30, metalness: 0.68 }),
      ganttScreen: new THREE.MeshStandardMaterial({
        map: ganttTex,
        emissive: 0xffffff,
        emissiveMap: ganttTex,
        emissiveIntensity: 0.35,
        roughness: 0.25,
      }),
      screenGlow: new THREE.MeshStandardMaterial({
        color: 0x2a3b4c,
        emissive: 0x5280a6,
        emissiveIntensity: 0.72,
        roughness: 0.22,
      }),
      pcbGreen: new THREE.MeshStandardMaterial({ color: 0x22784b, roughness: 0.38, metalness: 0.24 }),
      pcbChip: new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.35, metalness: 0.48 }),
      routerLed: new THREE.MeshStandardMaterial({
        color: 0x5cd68d,
        emissive: 0x3bd176,
        emissiveIntensity: 1.5,
      }),
      headphoneBand: new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.34, metalness: 0.38 }),
      headphoneAccent: new THREE.MeshStandardMaterial({ color: 0xd8b27c, roughness: 0.28, metalness: 0.62 }),
    };

    this.onBubblePersonClick = null;
    this.onMaterialsRebuilt = null;
  }

  _getCachedMat(key, factory) {
    if (!this._matCache.has(key)) {
      this._matCache.set(key, factory());
    }
    return this._matCache.get(key);
  }

  _buildSharedGeometries() {
    // 1. 動森經典 2.5 頭身圓潤軀幹：男生為微圓梨形方肩上衣，女生為甜美微收腰 A-Line 傘狀洋裝／上衣
    const torsoPtsM = [
      new THREE.Vector2(0.0, -0.02),
      new THREE.Vector2(0.166, 0.0),
      new THREE.Vector2(0.172, 0.14),
      new THREE.Vector2(0.162, 0.28),
      new THREE.Vector2(0.145, 0.38),
      new THREE.Vector2(0.072, 0.425),
      new THREE.Vector2(0.0, 0.425),
    ];
    const torsoPtsF = [
      new THREE.Vector2(0.0, -0.02),
      new THREE.Vector2(0.172, 0.0),
      new THREE.Vector2(0.148, 0.12),
      new THREE.Vector2(0.132, 0.25),
      new THREE.Vector2(0.128, 0.36),
      new THREE.Vector2(0.064, 0.415),
      new THREE.Vector2(0.0, 0.415),
    ];
    const torsoM = new THREE.LatheGeometry(torsoPtsM, 20);
    torsoM.scale(1.0, 1.0, 0.82);
    torsoM.computeVertexNormals();

    const torsoF = new THREE.LatheGeometry(torsoPtsF, 20);
    torsoF.scale(1.0, 1.0, 0.84);
    torsoF.computeVertexNormals();

    // 女生動森經典 A 字傘裙（鐘型百褶輪廓，從背後也能一眼區分女生！）
    const skirtPts = [
      new THREE.Vector2(0.142, 0.12),
      new THREE.Vector2(0.175, 0.01),
      new THREE.Vector2(0.214, -0.14),
      new THREE.Vector2(0.205, -0.15),
      new THREE.Vector2(0.11, -0.14),
    ];
    const skirtBell = new THREE.LatheGeometry(skirtPts, 20);
    skirtBell.scale(1.0, 1.0, 0.88);
    skirtBell.computeVertexNormals();

    // 女生褲裝款的可愛小腰擺荷葉邊（Peplum）
    const peplumGeo = new THREE.CylinderGeometry(0.142, 0.184, 0.11, 18);
    peplumGeo.scale(1.0, 1.0, 0.86);

    // 2. 動森招牌超大圓潤麻糬頭（男生略方寬、女生微圓小巧）
    const headM = buildAcnHeadGeometry(0.236, 0.062);
    headM.scale(1.04, 0.97, 0.98);
    const headF = buildAcnHeadGeometry(0.230, 0.072);
    headF.scale(1.01, 0.96, 0.98);

    // 動森靈魂標誌：立體可愛小圓三角紅鼻子（獨立著色！）
    const noseCone = new THREE.ConeGeometry(0.032, 0.044, 3);
    const noseTip = new THREE.SphereGeometry(0.014, 10, 8);
    const acnNose = mergeParts([
      { geo: noseCone, pos: [0, 0.216, 0.228], rot: [Math.PI * 0.42, Math.PI, 0], scale: [1.0, 0.92, 0.85] },
      { geo: noseTip, pos: [0, 0.214, 0.244], scale: [1.1, 0.9, 0.85] },
    ]);
    noseCone.dispose();
    noseTip.dispose();

    // 動森圓潤大耳朵（兩側自然露出）
    const earBase = new THREE.SphereGeometry(0.046, 12, 10);
    const buildEars = (earX) =>
      mergeParts([
        { geo: earBase, pos: [-earX, 0.230, -0.008], scale: [0.52, 1.08, 0.78] },
        { geo: earBase, pos: [earX, 0.230, -0.008], scale: [0.52, 1.08, 0.78] },
      ]);
    const earsM = buildEars(0.238);
    const earsF = buildEars(0.228);
    earBase.dispose();

    // 女生珍珠小耳環（一眼辨識細節）
    const studBase = new THREE.SphereGeometry(0.015, 10, 8);
    const earringsF = mergeParts([
      { geo: studBase, pos: [-0.235, 0.188, 0.014] },
      { geo: studBase, pos: [0.235, 0.188, 0.014] },
    ]);
    // 女生細珍珠項鍊
    const pearlChain = [];
    for (let pi = -4; pi <= 4; pi += 1) {
      const ang = pi * 0.26;
      pearlChain.push({
        geo: studBase,
        pos: [Math.sin(ang) * 0.088, 0.375 - Math.cos(ang) * 0.018, Math.cos(ang) * 0.085 + 0.045],
        scale: [0.78, 0.78, 0.78],
      });
    }
    const pearlNecklaceF = mergeParts(pearlChain);
    studBase.dispose();

    // 動森大眼鏡（對齊大頭雙眼中心）
    const bridgeBase = new THREE.BoxGeometry(0.040, 0.010, 0.010);
    const buildGlasses = (ringGeo) => {
      const m = mergeParts([
        { geo: ringGeo, pos: [-0.078, 0.244, 0.226] },
        { geo: ringGeo, pos: [0.078, 0.244, 0.226] },
        { geo: bridgeBase, pos: [0, 0.248, 0.230] },
      ]);
      ringGeo.dispose();
      return m;
    };
    const glassesBlackGeo = buildGlasses(new THREE.TorusGeometry(0.056, 0.0095, 8, 18));
    const glassesThinGeo = buildGlasses(new THREE.TorusGeometry(0.056, 0.0052, 8, 18));
    const glassesRoundGeo = buildGlasses(new THREE.TorusGeometry(0.059, 0.0075, 8, 20));
    bridgeBase.dispose();

    // 西裝翻領（對齊圓潤動森軀幹）
    const lapelBase = new THREE.BoxGeometry(0.044, 0.19, 0.022);
    const lapelsMerged = mergeParts([
      { geo: lapelBase, pos: [-0.054, 0.30, 0.132], rot: [0, 0, -0.22] },
      { geo: lapelBase, pos: [0.054, 0.30, 0.132], rot: [0, 0, 0.22] },
    ]);
    lapelBase.dispose();

    // 3. 動森短短圓圓小手臂與圓球小手（Mitten Hands）
    const shoulderCap = new THREE.SphereGeometry(0.056, 12, 10);
    const upperArmRaw = new THREE.CylinderGeometry(0.052, 0.046, 0.16, 14);
    const upperArmShortRaw = new THREE.CylinderGeometry(0.055, 0.050, 0.10, 14);
    const upperArmFull = mergeParts([
      { geo: shoulderCap, pos: [0, 0, 0] },
      { geo: upperArmRaw, pos: [0, -0.08, 0] },
    ]);
    const upperArmShortFull = mergeParts([
      { geo: shoulderCap, pos: [0, 0, 0] },
      { geo: upperArmShortRaw, pos: [0, -0.05, 0] },
    ]);
    shoulderCap.dispose();
    upperArmRaw.dispose();
    upperArmShortRaw.dispose();

    const elbowJoint = new THREE.SphereGeometry(0.045, 12, 10);
    const foreArmRaw = new THREE.CylinderGeometry(0.044, 0.039, 0.14, 14);
    const foreArmFull = mergeParts([
      { geo: elbowJoint, pos: [0, 0, 0] },
      { geo: foreArmRaw, pos: [0, -0.07, 0] },
    ]);
    elbowJoint.dispose();
    foreArmRaw.dispose();

    // 4. 動森短短圓圓雙腿與圓胖小腳（拖鞋／皮鞋／跟鞋／運動鞋）
    const hipCap = new THREE.SphereGeometry(0.068, 12, 10);
    const thighRaw = new THREE.CylinderGeometry(0.066, 0.058, 0.19, 14);
    const thighShortsRaw = new THREE.CylinderGeometry(0.074, 0.068, 0.15, 14);
    const thighFull = mergeParts([
      { geo: hipCap, pos: [0, 0, 0] },
      { geo: thighRaw, pos: [0, -0.095, 0] },
    ]);
    const thighShortsFull = mergeParts([
      { geo: hipCap, pos: [0, 0, 0] },
      { geo: thighShortsRaw, pos: [0, -0.075, 0] },
    ]);
    thighShortsRaw.dispose();

    const kneeJoint = new THREE.SphereGeometry(0.055, 12, 10);
    const shinRaw = new THREE.CylinderGeometry(0.055, 0.047, 0.18, 14);
    const shinBareRaw = new THREE.CylinderGeometry(0.050, 0.042, 0.18, 14);
    const shinFull = mergeParts([
      { geo: kneeJoint, pos: [0, 0, 0] },
      { geo: shinRaw, pos: [0, -0.09, 0] },
    ]);
    const shinBareFull = mergeParts([
      { geo: kneeJoint, pos: [0, 0, 0] },
      { geo: shinBareRaw, pos: [0, -0.09, 0] },
    ]);
    kneeJoint.dispose();
    shinRaw.dispose();
    shinBareRaw.dispose();

    // 動森圓胖可愛裸腳（配藍白拖／夾腳拖）
    const bareFootBase = new THREE.CapsuleGeometry(0.044, 0.085, 6, 12);
    const toeBase = new THREE.SphereGeometry(0.014, 8, 6);
    const bareFootWithToes = mergeParts([
      { geo: bareFootBase, pos: [0, -0.195, 0.046], rot: [Math.PI / 2, 0, 0], scale: [1.05, 1.0, 0.68] },
      { geo: toeBase, pos: [-0.024, -0.200, 0.118] },
      { geo: toeBase, pos: [0.0, -0.200, 0.122] },
      { geo: toeBase, pos: [0.024, -0.200, 0.118] },
    ]);
    bareFootBase.dispose();
    toeBase.dispose();

    const flipStrapBase = new THREE.BoxGeometry(0.016, 0.015, 0.105);
    const flipFlopStrapsMerged = mergeParts([
      { geo: flipStrapBase, pos: [-0.022, -0.184, 0.070], rot: [0, 0.34, 0] },
      { geo: flipStrapBase, pos: [0.022, -0.184, 0.070], rot: [0, -0.34, 0] },
    ]);
    flipStrapBase.dispose();

    // 5. 動森厚實軟蓬 3D 髮型組（男生 8 款＋女生 9 款＋女生蝴蝶結／髮夾／髮箍配件！）
    const tuftBase = new THREE.SphereGeometry(0.072, 12, 10);
    const hairSpikesFull = mergeParts([
      { geo: tuftBase, pos: [0.0, 0.495, 0.055], scale: [1.15, 0.85, 1.35] },
      { geo: tuftBase, pos: [-0.115, 0.468, 0.045], rot: [0, 0, 0.48], scale: [1.05, 0.82, 1.25] },
      { geo: tuftBase, pos: [0.115, 0.468, 0.045], rot: [0, 0, -0.48], scale: [1.05, 0.82, 1.25] },
      { geo: tuftBase, pos: [-0.185, 0.388, -0.025], rot: [0, 0, 0.78], scale: [0.95, 0.85, 1.15] },
      { geo: tuftBase, pos: [0.185, 0.388, -0.025], rot: [0, 0, -0.78], scale: [0.95, 0.85, 1.15] },
      { geo: tuftBase, pos: [0.0, 0.470, -0.105], scale: [1.25, 0.90, 1.15] },
      { geo: tuftBase, pos: [-0.085, 0.425, 0.135], rot: [0.35, 0, 0.25], scale: [0.92, 0.65, 1.05] },
      { geo: tuftBase, pos: [0.085, 0.425, 0.135], rot: [0.35, 0, -0.25], scale: [0.92, 0.65, 1.05] },
    ]);

    // 男生呆毛睡翹短髮（可愛俏皮呆毛＋軟瀏海）
    const ahogeBase = new THREE.CapsuleGeometry(0.024, 0.095, 6, 10);
    const hairShaggySpikes = mergeParts([
      { geo: ahogeBase, pos: [0.015, 0.525, 0.010], rot: [0.15, 0, -0.35] },
      { geo: tuftBase, pos: [-0.145, 0.432, 0.055], rot: [0, 0, 0.55], scale: [0.92, 0.75, 1.1] },
      { geo: tuftBase, pos: [0.145, 0.432, 0.055], rot: [0, 0, -0.55], scale: [0.92, 0.75, 1.1] },
      { geo: tuftBase, pos: [0.0, 0.435, 0.145], rot: [0.32, 0, 0], scale: [1.25, 0.60, 0.95] },
    ]);
    ahogeBase.dispose();

    // 男生捲捲蓬鬆短髮（動森泡泡捲髮）
    const curlBase = new THREE.SphereGeometry(0.078, 12, 10);
    const hairCurlsMerged = mergeParts(
      [
        [0.0, 0.485, 0.06], [-0.105, 0.465, 0.07], [0.105, 0.465, 0.07],
        [-0.185, 0.395, 0.01], [0.185, 0.395, 0.01], [0.0, 0.485, -0.07],
        [-0.115, 0.455, -0.08], [0.115, 0.455, -0.08], [-0.055, 0.440, 0.145], [0.055, 0.440, 0.145],
      ].map(([cx, cy, cz]) => ({ geo: curlBase, pos: [cx, cy, cz] }))
    );
    curlBase.dispose();

    // 女生招牌雙丸子頭（動森超萌包子頭！）
    const bunBig = new THREE.SphereGeometry(0.112, 16, 12);
    const hairDoubleBunMerged = mergeParts([
      { geo: bunBig, pos: [-0.165, 0.455, -0.065] },
      { geo: bunBig, pos: [0.165, 0.455, -0.065] },
    ]);

    // 女生長髮貼臉兩側可愛柔順鬢角（不遮眼睛，完美框出女生臉蛋）
    const sideLockBase = new THREE.CapsuleGeometry(0.052, 0.22, 6, 12);
    const hairSideLocksMerged = mergeParts([
      { geo: sideLockBase, pos: [-0.212, 0.165, 0.055], rot: [0.08, 0, 0.12] },
      { geo: sideLockBase, pos: [0.212, 0.165, 0.055], rot: [0.08, 0, -0.12] },
    ]);
    sideLockBase.dispose();

    // 女生波浪長髮層次蓬鬆捲尾
    const waveBall = new THREE.SphereGeometry(0.095, 12, 10);
    const hairWavyBottomMerged = mergeParts([
      { geo: waveBall, pos: [-0.175, 0.025, -0.075] },
      { geo: waveBall, pos: [-0.085, -0.005, -0.155] },
      { geo: waveBall, pos: [0.0, -0.012, -0.175] },
      { geo: waveBall, pos: [0.085, -0.005, -0.155] },
      { geo: waveBall, pos: [0.175, 0.025, -0.075] },
    ]);
    waveBall.dispose();

    // 女生專屬甜美髮飾：3D 蝴蝶結、側邊雙髮夾、髮箍、丸子頭雙髮圈
    const bowWing = new THREE.SphereGeometry(0.044, 10, 8);
    const bowCenter = new THREE.SphereGeometry(0.022, 8, 8);
    const hairBowGeo = mergeParts([
      { geo: bowWing, pos: [-0.044, 0, 0], scale: [1.15, 0.72, 0.55] },
      { geo: bowWing, pos: [0.044, 0, 0], scale: [1.15, 0.72, 0.55] },
      { geo: bowCenter, pos: [0, 0, 0.008] },
    ]);
    bowWing.dispose();
    bowCenter.dispose();

    const clipBar = new THREE.CapsuleGeometry(0.012, 0.056, 4, 8);
    const hairClipPairGeo = mergeParts([
      { geo: clipBar, pos: [0.155, 0.378, 0.145], rot: [0.25, 0.45, 1.25] },
      { geo: clipBar, pos: [0.174, 0.348, 0.132], rot: [0.25, 0.45, 1.32] },
    ]);
    clipBar.dispose();
    tuftBase.dispose();

    // 動森女生鮑伯頭圓弧後罩（厚實飽滿向內微彎）
    const bobPts = [
      new THREE.Vector2(0.244, 0.21),
      new THREE.Vector2(0.264, 0.10),
      new THREE.Vector2(0.256, -0.03),
      new THREE.Vector2(0.222, -0.11),
      new THREE.Vector2(0.185, -0.12),
    ];
    const hairBobAcn = new THREE.LatheGeometry(bobPts, 24, Math.PI * 0.55, Math.PI * 0.90);
    hairBobAcn.computeVertexNormals();

    // 動森女生長直髮厚實背髮（覆蓋後腦與雙肩後方）
    const longPts = [
      new THREE.Vector2(0.246, 0.22),
      new THREE.Vector2(0.265, 0.08),
      new THREE.Vector2(0.262, -0.12),
      new THREE.Vector2(0.248, -0.28),
      new THREE.Vector2(0.200, -0.32),
    ];
    const hairLongAcn = new THREE.LatheGeometry(longPts, 24, Math.PI * 0.54, Math.PI * 0.92);
    hairLongAcn.computeVertexNormals();

    // 動森女生招牌豐滿垂墜馬尾
    const ponyPts = [
      new THREE.Vector2(0.042, 0.12),
      new THREE.Vector2(0.095, 0.02),
      new THREE.Vector2(0.088, -0.12),
      new THREE.Vector2(0.048, -0.24),
      new THREE.Vector2(0.0, -0.27),
    ];
    const hairPonytailAcn = new THREE.LatheGeometry(ponyPts, 16);
    hairPonytailAcn.computeVertexNormals();

    return {
      torsoM,
      torsoF,
      pelvis: new THREE.SphereGeometry(0.158, 16, 12),
      skirt: skirtBell,
      peplum: peplumGeo,
      collarRing: new THREE.TorusGeometry(0.074, 0.020, 8, 18),
      hoodBack: new THREE.SphereGeometry(0.135, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hoodiePocket: new THREE.BoxGeometry(0.20, 0.105, 0.048),
      lapelsMerged,
      innerShirtPanel: new THREE.BoxGeometry(0.074, 0.21, 0.018),
      openShirtPanel: new THREE.BoxGeometry(0.115, 0.36, 0.022),
      tie: new THREE.BoxGeometry(0.032, 0.21, 0.014),
      lanyardLoop: new THREE.TorusGeometry(0.084, 0.0065, 6, 16),
      idBadge: new THREE.BoxGeometry(0.056, 0.078, 0.008),
      cuff: new THREE.CylinderGeometry(0.048, 0.045, 0.028, 12),
      neck: new THREE.CylinderGeometry(0.052, 0.062, 0.068, 14),
      headM,
      headF,
      acnNose,
      earsM,
      earsF,
      earringsF,
      pearlNecklaceF,
      glassesBlackGeo,
      glassesThinGeo,
      glassesRoundGeo,
      upperArmFull,
      upperArmShortFull,
      upperArmSkinLower: new THREE.CylinderGeometry(0.045, 0.042, 0.075, 12),
      foreArmFull,
      hand: new THREE.SphereGeometry(0.044, 12, 10),
      hipCap,
      thigh: thighRaw,
      thighFull,
      thighShortsFull,
      shinFull,
      shinBareFull,
      shoeUpper: new THREE.CapsuleGeometry(0.052, 0.088, 6, 12),
      shoeSole: new THREE.BoxGeometry(0.108, 0.026, 0.195),
      heelBlock: new THREE.BoxGeometry(0.044, 0.042, 0.044),
      slipperSole: new THREE.BoxGeometry(0.112, 0.026, 0.215),
      slipperStrap: new THREE.CylinderGeometry(0.058, 0.058, 0.092, 12, 1, false, -Math.PI * 0.48, Math.PI * 0.96),
      slipperBlueStripe: new THREE.CylinderGeometry(0.060, 0.060, 0.028, 12, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
      flipFlopStrapsMerged,
      clogUpper: new THREE.CapsuleGeometry(0.058, 0.095, 6, 12),
      bareFootWithToes,
      hairCap: new THREE.SphereGeometry(0.250, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hairCapBuzz: new THREE.SphereGeometry(0.242, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.50),
      hairFringe: new THREE.SphereGeometry(0.115, 16, 10, 0, Math.PI, 0, Math.PI * 0.42),
      hairSpikesFull,
      hairDoubleBunMerged,
      hairShaggySpikes,
      hairCurlsMerged,
      hairBob: hairBobAcn,
      hairLong: hairLongAcn,
      hairSideLocksMerged,
      hairWavyBottomMerged,
      hairBun: bunBig,
      hairPonytail: hairPonytailAcn,
      hairBow: hairBowGeo,
      hairClipPair: hairClipPairGeo,
      hairHeadband: new THREE.TorusGeometry(0.248, 0.018, 8, 24, Math.PI),
      hairScrunchie: new THREE.TorusGeometry(0.054, 0.020, 8, 14),
      shadowDisc: new THREE.CircleGeometry(0.42, 20),
      hitCapsule: new THREE.CapsuleGeometry(0.40, 0.92, 4, 8),
      cup: new THREE.CylinderGeometry(0.040, 0.033, 0.095, 12),
      icedCup: new THREE.CylinderGeometry(0.044, 0.032, 0.125, 12),
      icedLiquid: new THREE.CylinderGeometry(0.038, 0.030, 0.09, 10),
      straw: new THREE.CylinderGeometry(0.005, 0.005, 0.16, 6),
      tablet: new THREE.BoxGeometry(0.24, 0.016, 0.17),
      screenPlane: new THREE.PlaneGeometry(0.21, 0.14),
      briefcase: new THREE.BoxGeometry(0.085, 0.24, 0.32),
      buckle: new THREE.BoxGeometry(0.090, 0.028, 0.045),
      devBoard: new THREE.BoxGeometry(0.18, 0.014, 0.14),
      pcbChip: new THREE.BoxGeometry(0.05, 0.015, 0.05),
      pcbLed: new THREE.BoxGeometry(0.016, 0.008, 0.012),
      antenna: new THREE.CylinderGeometry(0.005, 0.005, 0.09, 6),
      headphoneArc: new THREE.TorusGeometry(0.258, 0.022, 8, 22, Math.PI),
      headphoneCup: new THREE.CylinderGeometry(0.068, 0.068, 0.042, 14),
    };
  }

  configureFromManifest(manifest) {
    this.clear();
    this.floorY = manifest.meta.floorElevationY;

    // 1. 生成全公司 69 位北歐示範實名員工（5F 辦公室）
    EMPLOYEE_ROSTER.forEach((spec, idx) => {
      const agent = this._spawnAgent(spec, idx, this.floorY, false);
      this.agents.push(agent);
      this.root.add(agent.group);
      this.hitTargets.push(agent.hitMesh);
    });

    // 2. 生成 14 位北歐示範園區 1F 戶外動森行人（7 男 7 女，自動貼合木棧道／涼亭／廣場地形高程！）
    OUTDOOR_VILLAGERS_1F.forEach((spec, idx) => {
      const sx = spec.mode === 'walk' && spec.waypoints?.[0] ? spec.waypoints[0].x : (spec.pos?.[0] ?? 0);
      const sz = spec.mode === 'walk' && spec.waypoints?.[0] ? spec.waypoints[0].z : (spec.pos?.[1] ?? 0);
      const yBase = Number.isFinite(spec.groundY) ? spec.groundY : getOutdoorGroundY(sx, sz);
      const agent = this._spawnAgent(spec, idx + 70, yBase, true);
      this.outdoorAgents.push(agent);
      this.outdoorRoot.add(agent.group);
      this.outdoorHitTargets.push(agent.hitMesh);
    });
  }

  getCharacterStyle() {
    return this.characterStyle;
  }

  // v10.1 目前人物風格的物件命名後綴
  _styleTag() {
    if (this.characterStyle === CHARACTER_STYLES.MINECRAFT) return 'Minecraft';
    return this.characterStyle === CHARACTER_STYLES.HEART_ISLAND ? 'HeartIsland' : 'ACNH';
  }

  formatOutfitLabel(spec) {
    const raw = spec?.outfitLabel || '';
    if (this.characterStyle === CHARACTER_STYLES.MINECRAFT) {
      return raw
        .replaceAll('動森男生款', '麥塊男生方塊人')
        .replaceAll('動森女生款', '麥塊女生方塊人')
        .replaceAll('政策島男生公仔', '麥塊男生方塊人')
        .replaceAll('政策島女生公仔', '麥塊女生方塊人')
        .replaceAll('動物森友會', '麥塊像素方塊')
        .replaceAll('HEART 政策島', '麥塊像素方塊');
    }
    if (this.characterStyle !== CHARACTER_STYLES.HEART_ISLAND) {
      return raw;
    }
    return raw
      .replaceAll('動森男生款', '政策島男生公仔')
      .replaceAll('動森女生款', '政策島女生公仔')
      .replaceAll('動物森友會', 'HEART 政策島');
  }

  _disposeAgentOwned(agent) {
    if (!agent || !Array.isArray(agent._ownedDisposables)) return;
    for (const obj of agent._ownedDisposables) {
      if (obj && typeof obj.dispose === 'function') {
        obj.dispose();
      }
    }
    agent._ownedDisposables = [];
  }

  /**
   * 即時切換全體 83 位角色（5F 69 位北歐示範同仁 ＋ 1F 14 位戶外行人）造型風格：
   * - 'heart_island'：HEART 政策島霧面黏土微縮公仔（預設）
   * - 'acnh'：動物森友會經典 Q 版風格
   * 完整保留每位角色當下位置、方向、走動進度、坐姿、對話與跟隨狀態，且即時釋放舊貼圖材質零外洩。
   */
  setCharacterStyle(nextStyle) {
    // v10.1 新增 'minecraft'（麥塊立體像素方塊人），全場 83 人跟主角風格完全一致
    const normalized =
      nextStyle === CHARACTER_STYLES.ACNH
        ? CHARACTER_STYLES.ACNH
        : nextStyle === CHARACTER_STYLES.MINECRAFT
          ? CHARACTER_STYLES.MINECRAFT
          : nextStyle === CHARACTER_STYLES.HEART_ISLAND
            ? CHARACTER_STYLES.HEART_ISLAND
            : null;
    if (!normalized) return { changed: false, style: this.characterStyle, count: this.agents.length + this.outdoorAgents.length };
    if (normalized === this.characterStyle) {
      return { changed: false, style: this.characterStyle, count: this.agents.length + this.outdoorAgents.length };
    }

    this.characterStyle = normalized;
    const styleTag = this._styleTag();
    this.root.name = `NordicEmployees_69_${styleTag}`;
    this.outdoorRoot.name = `CampusOutdoorVillagers_14_${styleTag}`;
    if (this.bubblesLayer) {
      this.bubblesLayer.dataset.charStyle = normalized;
      this.bubblesLayer.innerHTML = '';
    }
    this._bubbleElements.clear();

    const allAgents = [...this.agents, ...this.outdoorAgents];
    for (const agent of allAgents) {
      if (agent.bodyRig) {
        agent.group.remove(agent.bodyRig);
      }
      this._disposeAgentOwned(agent);

      const built = this._buildAgentRig(agent.spec, agent.idx, agent.isOutdoor);
      const nextShadowMeshes = [];
      built.bodyRig.traverse((m) => {
        if (m.isMesh && m.castShadow) nextShadowMeshes.push(m);
      });
      agent.bodyRig = built.bodyRig;
      agent.shadowMeshes = nextShadowMeshes;
      agent._castsDynamicShadow = true;
      agent.rig = built.rig;
      agent._ownedDisposables = built.ownedDisposables;
      agent.group.name = `${styleTag}_${agent.spec.gender === 'f' ? 'F' : 'M'}_${agent.spec.empId}_${agent.spec.name}`;
      agent.group.add(built.bodyRig);

      // v10.1 比武中的泡棉劍要跟著新骨架的右手重新掉上去
      if (agent.miniGame && agent.miniGame.sword) {
        agent.miniGame.sword = null;
        this._attachFoamSword(agent);
      }

      // 立即同步一幀坐姿／站姿骨架角度，避免坐姿同仁切換瞬間出現 1 幀閃動
      if (agent.activeMode !== 'walk' && !agent.returningToSeat) {
        this._updateStationaryAgent(agent, 0.016, 0);
      }
    }

    this.onMaterialsRebuilt?.();
    return { changed: true, style: this.characterStyle, count: allAgents.length };
  }

  getOfficeActivityMode() {
    return this.officeActivityMode;
  }

  getOfficeActivitySummary() {
    let seatedCount = 0;
    let walkingCount = 0;
    let standingCount = 0;
    for (const a of this.agents) {
      if (a.activeMode === 'walk' || a.returningToSeat) walkingCount += 1;
      else if (a.activeMode.startsWith('sit')) seatedCount += 1;
      else standingCount += 1;
    }
    return {
      mode: this.officeActivityMode,
      total: this.agents.length,
      seatedCount,
      walkingCount,
      standingCount,
    };
  }

  /**
   * 切換全公司 69 位 5F 同仁辦公狀態：
   * - 'work_seated'：全員回位坐好辦公（69/69 全數回到各自部門真實辦公桌就座打字）
   * - 'free_roam'：自由時間（開放走廊自由走動、2C 吧台喝咖啡、U 型沙發與實驗室交流）
   */
  setOfficeActivityMode(nextMode) {
    const normalized =
      nextMode === OFFICE_ACTIVITY_MODES.FREE_ROAM
        ? OFFICE_ACTIVITY_MODES.FREE_ROAM
        : nextMode === OFFICE_ACTIVITY_MODES.WORK_SEATED
          ? OFFICE_ACTIVITY_MODES.WORK_SEATED
          : null;
    if (!normalized) {
      return { changed: false, ...this.getOfficeActivitySummary() };
    }
    if (normalized === this.officeActivityMode) {
      return { changed: false, ...this.getOfficeActivitySummary() };
    }

    this.officeActivityMode = normalized;
    // v10.1 切換辦公狀態前，先讓進行中的小遊戲同事立即歸位，避免狀態錯亂
    for (const a of [...this.agents, ...this.outdoorAgents]) {
      if (a.miniGame) this.stopAgentMiniGame(a.spec.id, { immediate: true, silent: true });
      a._bonk = null;
    }
    this._proxBubbles.clear();
    this._pendingReplies = [];
    if (this.bubblesLayer) {
      this.bubblesLayer.innerHTML = '';
    }
    this._bubbleElements.clear();

    if (normalized === OFFICE_ACTIVITY_MODES.WORK_SEATED) {
      this.stopFollow();
      for (const agent of this.agents) {
        const ws = agent.workSeat;
        if (!ws) continue;
        agent.activeMode = 'sit_type';
        agent.activeRoomId = ws.roomId;
        agent.activeZoneLabel = ws.zoneLabel;
        agent.waypoints = null;
        agent.peerPartner = null;
        agent.peerTimer = 0;
        agent.proxActiveTimer = 0;
        agent.greetTargetYaw = null;
        agent.baseYaw = ws.yaw;

        const curX = agent.group.position.x;
        const curZ = agent.group.position.z;
        const dist = Math.hypot(ws.pos[0] - curX, ws.pos[1] - curZ);

        if (!this._outdoorHidden && dist > 0.15 && dist <= 4.5 && this._hasLineOfSight2D(curX, curZ, ws.pos[0], ws.pos[1], true)) {
          // 在 5F 室內且距離座位近、無隔牆：自然快步走回自己的辦公椅坐下！
          agent.returningToSeat = { x: ws.pos[0], z: ws.pos[1], yaw: ws.yaw };
        } else {
          agent.returningToSeat = null;
          agent.group.position.set(ws.pos[0], this.floorY, ws.pos[1]);
          agent.yaw = ws.yaw;
          agent.group.rotation.y = ws.yaw;
          if (dist > 0.15) {
            agent.popTimer = 0.28;
          }
          this._updateStationaryAgent(agent, 0.016, 0);
        }
      }
    } else {
      // 切換為「☕ 自由時間」：開放同仁起身自由走動、到 2C 吧台喝咖啡與沙發交流！
      for (const agent of this.agents) {
        const fs = agent.freeState;
        if (!fs) continue;
        const prevX = agent.group.position.x;
        const prevZ = agent.group.position.z;
        agent.returningToSeat = null;
        agent.activeMode = fs.mode;
        agent.activeRoomId = fs.roomId;
        agent.activeZoneLabel = fs.zoneLabel;
        agent.peerPartner = null;
        agent.peerTimer = 0;
        agent.proxActiveTimer = 0;
        agent.greetTargetYaw = null;

        if (fs.mode === 'walk' && Array.isArray(fs.waypoints) && fs.waypoints.length >= 2) {
          agent.waypoints = fs.waypoints;
          agent.speed = fs.speed || 1.16;
          agent.wpIndex = 1;
          agent.pauseTimer = (agent.idx % 3) * 0.45;
          const sx = fs.waypoints[0].x;
          const sz = fs.waypoints[0].z;
          const syaw = Math.atan2(fs.waypoints[1].x - sx, fs.waypoints[1].z - sz);
          agent.group.position.set(sx, this.floorY, sz);
          agent.yaw = syaw;
          agent.baseYaw = syaw;
          agent.group.rotation.y = syaw;
          agent.popTimer = 0.28;
          agent.hopTimer = 0.50;
        } else {
          agent.waypoints = null;
          const tx = fs.pos ? fs.pos[0] : prevX;
          const tz = fs.pos ? fs.pos[1] : prevZ;
          const tyaw = Number.isFinite(fs.yaw) ? fs.yaw : agent.baseYaw;
          agent.group.position.set(tx, this.floorY, tz);
          agent.yaw = tyaw;
          agent.baseYaw = tyaw;
          agent.group.rotation.y = tyaw;
          if (Math.hypot(tx - prevX, tz - prevZ) > 0.15) {
            agent.popTimer = 0.28;
          }
          this._updateStationaryAgent(agent, 0.016, 0);
        }
      }
    }

    return { changed: true, ...this.getOfficeActivitySummary() };
  }

  clear() {
    for (const agent of [...this.agents, ...this.outdoorAgents]) {
      this._disposeAgentOwned(agent);
    }
    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }
    while (this.outdoorRoot.children.length > 0) {
      this.outdoorRoot.remove(this.outdoorRoot.children[0]);
    }
    this._faceTextures.forEach((t) => t.dispose());
    this._faceTextures = [];
    this.agents = [];
    this.hitTargets = [];
    this.outdoorAgents = [];
    this.outdoorHitTargets = [];
    this.activeChatAgent = null;
    this.followingAgent = null;
    this.hoveredAgent = null;
    this._proxBubbles.clear();
    this._pendingReplies = [];
    if (this.bubblesLayer) {
      this.bubblesLayer.innerHTML = '';
    }
    this._bubbleElements.clear();
  }

  _coalesceStaticPivotLeafMeshes(rootObj, ownedDisposables = []) {
    if (!rootObj) return;
    const visit = (node) => {
      if (!node || !node.children || node.children.length === 0) return;
      for (let i = 0; i < node.children.length; i += 1) {
        visit(node.children[i]);
      }

      // 若子節點本身是帶有純葉子子網格的道具父網格（如咖啡杯含吸管/咖啡液、開發板含晶片/天線），先攤平至同一剛體樞紐下以便同材質合併
      const flattened = [];
      for (let i = 0; i < node.children.length; i += 1) {
        const ch = node.children[i];
        if (ch.isMesh && ch.children.length > 0 && ch.children.every((sub) => sub.isMesh && sub.children.length === 0)) {
          ch.updateMatrix();
          const subs = [...ch.children];
          for (const sub of subs) {
            sub.updateMatrix();
            sub.applyMatrix4(ch.matrix);
            ch.remove(sub);
            flattened.push(sub);
          }
        }
      }
      for (const f of flattened) node.add(f);

      const buckets = new Map();
      for (let i = 0; i < node.children.length; i += 1) {
        const ch = node.children[i];
        if (!ch.isMesh || ch.children.length > 0 || !ch.geometry || Array.isArray(ch.material) || !ch.material) continue;
        if (ch.userData?.personId) continue;
        const attrs = Object.keys(ch.geometry.attributes).sort().join(',');
        if (!attrs.includes('position')) continue;
        const key = `${ch.material.uuid}|${ch.geometry.index ? 'idx' : 'non'}|${attrs}`;
        if (!buckets.has(key)) {
          buckets.set(key, { material: ch.material, items: [] });
        }
        buckets.get(key).items.push(ch);
      }

      for (const bucket of buckets.values()) {
        if (bucket.items.length < 2) continue;
        const geos = [];
        let castShadow = false;
        let receiveShadow = false;
        for (const m of bucket.items) {
          m.updateMatrix();
          const g = m.geometry.clone();
          g.applyMatrix4(m.matrix);
          geos.push(g);
          if (m.castShadow) castShadow = true;
          if (m.receiveShadow) receiveShadow = true;
        }
        let merged = null;
        try {
          merged = mergeGeometries(geos, false);
        } catch {
          merged = null;
        }
        geos.forEach((g) => g.dispose());
        if (!merged) continue;

        ownedDisposables.push(merged);
        for (const m of bucket.items) {
          node.remove(m);
        }
        const mergedMesh = new THREE.Mesh(merged, bucket.material);
        mergedMesh.castShadow = castShadow;
        mergedMesh.receiveShadow = receiveShadow;
        node.add(mergedMesh);
      }
    };
    visit(rootObj);
  }

  _buildAgentRig(spec, idx, isOutdoor) {
    let built;
    if (this.characterStyle === CHARACTER_STYLES.MINECRAFT) {
      if (!this._sharedMcGeo) this._sharedMcGeo = buildMinecraftSharedGeometries();
      const mc = buildMinecraftRig({
        spec,
        idx,
        isTouch: this.isTouch,
        sharedGeo: this._sharedMcGeo,
        getCachedMat: (k, f) => this._getCachedMat(k, f),
        attachProps: (s, l, r) => this._attachProps(s, l, r),
        palette: PALETTE,
        isOutdoor,
      });
      built = { ...mc };
    } else if (this.characterStyle === CHARACTER_STYLES.HEART_ISLAND) {
      const hi = buildHeartIslandRig({
        spec,
        idx,
        isTouch: this.isTouch,
        geo: this._sharedHeartGeo,
        acnSharedGeo: this._sharedGeo,
        propMats: this._propMats,
        getCachedMat: (k, f) => this._getCachedMat(k, f),
        attachProps: (s, l, r) => this._attachProps(s, l, r),
      });
      built = { ...hi, ownedDisposables: [] };
    } else {
      built = this._buildAcnRig(spec, idx, isOutdoor);
    }
    this._coalesceStaticPivotLeafMeshes(built.bodyRig, built.ownedDisposables);
    return built;
  }

  _buildAcnRig(spec, idx, isOutdoor = false) {
    const isFemale = spec.gender === 'f';
    const isSloppyEng = spec.dress.startsWith('sloppy_');
    const isShortSleeve = spec.dress.includes('_tee_');
    const isShorts = spec.dress.includes('_shorts');
    const isSkirt = spec.dress.includes('_skirt');
    const isFormal = spec.dress.startsWith('formal_');
    const isPmVest = spec.dress === 'smart_pm_vest' && (spec.top === 'pmVestNavy' || spec.top === 'pmVestCharcoal');

    // 動森比例高度（男約 1.44m、女約 1.35m，大頭萌系 2.5 頭身且坐於 45cm 辦公椅剛好高於 74cm 桌面！）
    const scaleH = isFemale ? 0.95 + (idx % 3) * 0.016 : 1.01 + (idx % 3) * 0.018;

    const skinIdx = (spec.face?.skin ?? idx) % PALETTE.skinHex.length;
    const hairIdx = (spec.face?.hairCol ?? idx) % PALETTE.hairHex.length;
    const ribbonIdx = idx % PALETTE.ribbonHex.length;

    const skinMat = this._getCachedMat(`skin_${skinIdx}`, () => new THREE.MeshStandardMaterial({
      color: PALETTE.skinHex[skinIdx],
      roughness: 0.64,
      metalness: 0.01,
      envMapIntensity: 0.26,
    }));

    const noseMat = this._getCachedMat(`nose_${skinIdx}`, () => new THREE.MeshStandardMaterial({
      color: PALETTE.noseHex[skinIdx],
      roughness: 0.54,
      metalness: 0.02,
      envMapIntensity: 0.30,
    }));

    // 動森柔霧絨感髮質（避免過度反光塑膠頭盔感，保留溫潤光澤）
    const isGlossyHair = spec.hairStyle === 'slick_back' || spec.hairStyle === 'side_part_exec' || isFemale;
    const hairMat = this._getCachedMat(`hair_${hairIdx}_${isGlossyHair ? 'g' : 'm'}`, () => new THREE.MeshStandardMaterial({
      color: PALETTE.hairHex[hairIdx],
      roughness: isGlossyHair ? 0.58 : 0.72,
      metalness: 0.02,
      envMapIntensity: isGlossyHair ? 0.30 : 0.20,
    }));

    const ribbonMat = this._getCachedMat(`ribbon_${ribbonIdx}`, () => new THREE.MeshStandardMaterial({
      color: PALETTE.ribbonHex[ribbonIdx],
      roughness: 0.52,
      metalness: 0.04,
      envMapIntensity: 0.35,
    }));

    const topColor = PALETTE.tops[spec.top] ?? PALETTE.tops.pmOat;
    const topMat = this._getCachedMat(`top_${spec.top}`, () => new THREE.MeshStandardMaterial({
      color: topColor,
      roughness: isFormal ? 0.68 : 0.84,
      metalness: 0.02,
      envMapIntensity: 0.24,
    }));

    const bottomColor = PALETTE.bottoms[spec.bottom] ?? PALETTE.bottoms.charcoal;
    const bottomMat = this._getCachedMat(`bot_${spec.bottom}`, () => new THREE.MeshStandardMaterial({
      color: bottomColor,
      roughness: 0.82,
      metalness: 0.01,
      envMapIntensity: 0.22,
    }));

    const faceTex = createAcnFaceTexture(spec, idx, this.isMobile);
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.62,
      metalness: 0.01,
      envMapIntensity: 0.24,
    });

    const sleeveMat = isPmVest ? this._propMats.shirtWhite : topMat;

    const shoeKey =
      spec.footwear === 'oxford'
        ? idx % 2 === 0
          ? 'oxfordDark'
          : 'oxfordBrown'
        : spec.footwear === 'heels'
          ? 'heelsDark'
          : spec.footwear === 'sneaker'
            ? 'sneakerWhite'
            : 'loaferTaupe';
    const shoeMat = this._getCachedMat(`shoe_${shoeKey}`, () => new THREE.MeshStandardMaterial({
      color: PALETTE.shoes[shoeKey],
      roughness: shoeKey.startsWith('oxford') || shoeKey === 'heelsDark' ? 0.26 : 0.52,
      metalness: shoeKey.startsWith('oxford') ? 0.16 : 0.05,
      envMapIntensity: shoeKey.startsWith('oxford') ? 0.85 : 0.38,
    }));

    const bodyRig = new THREE.Group();
    bodyRig.name = 'AcnRig';
    bodyRig.scale.setScalar(scaleH);

    const pelvisPivot = new THREE.Group();
    pelvisPivot.position.y = 0.44;
    bodyRig.add(pelvisPivot);

    const pelvisMesh = new THREE.Mesh(this._sharedGeo.pelvis, isSkirt ? bottomMat : bottomMat);
    pelvisMesh.scale.set(1.04, 0.78, 0.86);
    pelvisPivot.add(pelvisMesh);

    // 女生經典動森 A 字鐘形洋裝裙襬／荷葉下擺
    if (isSkirt) {
      const skirtMesh = new THREE.Mesh(this._sharedGeo.skirt, bottomMat);
      skirtMesh.position.y = 0.02;
      pelvisPivot.add(skirtMesh);
    } else if (isFemale && !isSloppyEng) {
      const peplum = new THREE.Mesh(this._sharedGeo.peplum, topMat);
      peplum.position.y = 0.03;
      pelvisPivot.add(peplum);
    }

    // 動森圓潤軀幹
    const torsoPivot = new THREE.Group();
    torsoPivot.position.y = 0.02;
    pelvisPivot.add(torsoPivot);

    const torsoMesh = new THREE.Mesh(isFemale ? this._sharedGeo.torsoF : this._sharedGeo.torsoM, topMat);
    torsoMesh.castShadow = !this.isTouch;
    torsoMesh.receiveShadow = true;
    if (isSloppyEng) {
      torsoMesh.scale.set(1.06, 1.0, 1.06);
    }
    torsoPivot.add(torsoMesh);

    // 可愛領口（女生襯衫／洋裝配純白彼得潘圓領＋珍珠項鍊；男生配簡潔圓領／翻領）
    const collar = new THREE.Mesh(
      this._sharedGeo.collarRing,
      isSloppyEng ? topMat : this._propMats.shirtWhite
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, isFemale ? 0.398 : 0.410, 0.010);
    if (isFemale && !isSloppyEng) {
      collar.scale.set(1.16, 1.16, 1.0);
    }
    torsoPivot.add(collar);

    if (isFemale && !isSloppyEng) {
      torsoPivot.add(new THREE.Mesh(this._sharedGeo.pearlNecklaceF, this._propMats.pearlWhite));
    }

    if (spec.dress.startsWith('sloppy_hoodie')) {
      const hood = new THREE.Mesh(this._sharedGeo.hoodBack, topMat);
      hood.position.set(0, 0.37, -0.088);
      hood.rotation.x = -0.68;
      const pocket = new THREE.Mesh(this._sharedGeo.hoodiePocket, topMat);
      pocket.position.set(0, 0.11, 0.125);
      torsoPivot.add(hood, pocket);
    } else if (spec.dress === 'sloppy_flannel_open') {
      const innerTee = new THREE.Mesh(this._sharedGeo.openShirtPanel, this._propMats.shirtWhite);
      innerTee.position.set(0, 0.22, 0.132);
      torsoPivot.add(innerTee);
    } else if (isFormal) {
      const lapels = new THREE.Mesh(this._sharedGeo.lapelsMerged, topMat);
      const innerShirt = new THREE.Mesh(this._sharedGeo.innerShirtPanel, this._propMats.shirtWhite);
      innerShirt.position.set(0, 0.30, 0.126);
      torsoPivot.add(lapels, innerShirt);

      if (!isFemale && (spec.dress === 'formal_suit' || spec.rank === 'exec')) {
        const tieMats = [this._propMats.tieBurgundy, this._propMats.tieNavy, this._propMats.tieSilver];
        const tie = new THREE.Mesh(this._sharedGeo.tie, tieMats[idx % tieMats.length]);
        tie.position.set(0, 0.27, 0.140);
        torsoPivot.add(tie);
      }
    } else if (spec.dress === 'smart_pm_vest') {
      const innerShirt = new THREE.Mesh(this._sharedGeo.innerShirtPanel, this._propMats.shirtWhite);
      innerShirt.scale.set(0.92, 0.78, 1);
      innerShirt.position.set(0, 0.32, 0.126);
      torsoPivot.add(innerShirt);
    }

    // 北歐示範員工識別證（非西裝同仁配戴）
    if (!isFormal && !isOutdoor) {
      const lanyard = new THREE.Mesh(this._sharedGeo.lanyardLoop, this._propMats.lanyardTeal);
      lanyard.rotation.x = Math.PI * 0.44;
      lanyard.position.set(0, 0.35, 0.068);
      const badge = new THREE.Mesh(this._sharedGeo.idBadge, this._propMats.badgeWhite);
      badge.position.set(0, 0.21, 0.146);
      torsoPivot.add(lanyard, badge);
    }

    // === 動森大頭區（佔全身約 40% 高度，超萌立體三角紅鼻＋大耳＋男女專屬髮型與配件！） ===
    const headPivot = new THREE.Group();
    headPivot.position.y = isFemale ? 0.408 : 0.420;
    torsoPivot.add(headPivot);

    const neck = new THREE.Mesh(this._sharedGeo.neck, skinMat);
    neck.position.y = 0.032;
    headPivot.add(neck);

    const head = new THREE.Mesh(isFemale ? this._sharedGeo.headF : this._sharedGeo.headM, faceMat);
    head.position.y = 0.244;
    head.castShadow = !this.isTouch;
    headPivot.add(head);

    // 動森靈魂標誌：立體微紅三角小鼻子＋圓潤大耳
    headPivot.add(new THREE.Mesh(this._sharedGeo.acnNose, noseMat));
    headPivot.add(new THREE.Mesh(isFemale ? this._sharedGeo.earsF : this._sharedGeo.earsM, skinMat));

    // 女生珍珠／金色小耳環
    if (isFemale && !isSloppyEng) {
      headPivot.add(new THREE.Mesh(this._sharedGeo.earringsF, this._propMats.pearlWhite));
    }

    // 動森圓框／黑框／金屬細框眼鏡
    if (spec.glasses && spec.glasses !== 'none') {
      const gMat = spec.glasses === 'metal_thin' ? this._propMats.glassesMetal : this._propMats.glassesBlack;
      const gGeo =
        spec.glasses === 'metal_thin'
          ? this._sharedGeo.glassesThinGeo
          : spec.glasses === 'round_nerd'
            ? this._sharedGeo.glassesRoundGeo
            : this._sharedGeo.glassesBlackGeo;
      headPivot.add(new THREE.Mesh(gGeo, gMat));
    }

    // 頭戴式耳機（等比放大貼合動森大頭）
    if (spec.prop === 'headphones') {
      const arc = new THREE.Mesh(this._sharedGeo.headphoneArc, this._propMats.headphoneBand);
      arc.position.set(0, 0.258, 0.0);
      const cupL = new THREE.Mesh(this._sharedGeo.headphoneCup, this._propMats.headphoneAccent);
      cupL.rotation.z = Math.PI / 2;
      cupL.position.set(-0.256, 0.236, 0.0);
      const cupR = cupL.clone();
      cupR.position.x = 0.256;
      headPivot.add(arc, cupL, cupR);
    }

    this._buildAcnHair(headPivot, spec, hairMat, ribbonMat, isFemale);

    // === 動森短短圓圓雙臂與圓球小手 ===
    const buildArm = (sideSign) => {
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(sideSign * (isFemale ? 0.155 : 0.178), isFemale ? 0.342 : 0.354, 0);
      torsoPivot.add(shoulderPivot);

      if (isShortSleeve) {
        const sleeveShort = new THREE.Mesh(this._sharedGeo.upperArmShortFull, sleeveMat);
        const bareUpper = new THREE.Mesh(this._sharedGeo.upperArmSkinLower, skinMat);
        bareUpper.position.y = -0.125;
        shoulderPivot.add(sleeveShort, bareUpper);
      } else {
        shoulderPivot.add(new THREE.Mesh(this._sharedGeo.upperArmFull, sleeveMat));
      }

      const elbowPivot = new THREE.Group();
      elbowPivot.position.y = -0.16;
      shoulderPivot.add(elbowPivot);

      const lowerArmMat = isShortSleeve ? skinMat : sleeveMat;
      elbowPivot.add(new THREE.Mesh(this._sharedGeo.foreArmFull, lowerArmMat));

      if (!isSloppyEng && !isShortSleeve) {
        const cuff = new THREE.Mesh(this._sharedGeo.cuff, this._propMats.shirtWhite);
        cuff.position.y = -0.132;
        elbowPivot.add(cuff);
      }

      const hand = new THREE.Mesh(this._sharedGeo.hand, skinMat);
      hand.position.y = -0.158;
      elbowPivot.add(hand);

      return { shoulderPivot, elbowPivot, hand };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);
    this._attachProps(spec, leftArm, rightArm);

    // === 動森短短雙腿與可愛鞋履／藍白拖 ===
    const buildLeg = (sideSign) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(sideSign * (isFemale ? 0.068 : 0.076), -0.02, 0);
      pelvisPivot.add(hipPivot);

      if (isSkirt) {
        const hipCap = new THREE.Mesh(this._sharedGeo.hipCap, bottomMat);
        const thigh = new THREE.Mesh(this._sharedGeo.thigh, skinMat);
        thigh.position.y = -0.095;
        hipPivot.add(hipCap, thigh);
      } else {
        hipPivot.add(
          new THREE.Mesh(isShorts ? this._sharedGeo.thighShortsFull : this._sharedGeo.thighFull, bottomMat)
        );
      }

      const kneePivot = new THREE.Group();
      kneePivot.position.y = -0.19;
      hipPivot.add(kneePivot);

      const bareLowerLeg = isShorts || isSkirt;
      const shinMat = bareLowerLeg ? skinMat : bottomMat;
      kneePivot.add(new THREE.Mesh(bareLowerLeg ? this._sharedGeo.shinBareFull : this._sharedGeo.shinFull, shinMat));

      this._attachFootwear(kneePivot, spec.footwear, skinMat, shoeMat);
      return { hipPivot, kneePivot };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    return {
      bodyRig,
      rig: { pelvisPivot, torsoPivot, headPivot, leftArm, rightArm, leftLeg, rightLeg },
      ownedDisposables: [faceMat, faceTex],
    };
  }

  _spawnAgent(spec, idx, baseY = this.floorY, isOutdoor = false) {
    const isFemale = spec.gender === 'f';
    const isHeart = this.characterStyle === CHARACTER_STYLES.HEART_ISLAND;

    const group = new THREE.Group();
    group.name = `${this._styleTag()}_${isFemale ? 'F' : 'M'}_${spec.empId}_${spec.name}`;

    const shadow = new THREE.Mesh(this._sharedGeo.shadowDisc, this._shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    group.add(shadow);

    const built = this._buildAgentRig(spec, idx, isOutdoor);
    const shadowMeshes = [];
    built.bodyRig.traverse((m) => {
      if (m.isMesh && m.castShadow) shadowMeshes.push(m);
    });
    group.add(built.bodyRig);

    const hitMesh = new THREE.Mesh(this._sharedGeo.hitCapsule, this._hitMat);
    hitMesh.position.y = 0.78;
    hitMesh.userData.personId = spec.id;
    hitMesh.userData.isOutdoor = isOutdoor;
    group.add(hitMesh);

    // 建立「自由時間」原始活動狀態（支援額外 6 位同仁於自由時間起身走廊散步！）
    let freeWaypoints = null;
    let freeMode = spec.mode;
    let freeSpeed = spec.speed || 1.18;
    let freeZoneLabel = spec.zoneLabel;
    let freePos = Array.isArray(spec.pos) ? [...spec.pos] : null;
    let freeYaw = spec.yaw || 0;

    if (!isOutdoor && spec.freeWalk && Array.isArray(spec.freeWalk.waypoints) && spec.freeWalk.waypoints.length >= 2) {
      freeMode = 'walk';
      freeWaypoints = spec.freeWalk.waypoints.map((wp) => ({
        x: wp.x,
        z: wp.z,
        pause: wp.pause || 0,
        pauseAction: wp.pauseAction || 'nod',
      }));
      freeSpeed = spec.freeWalk.speed || 1.14;
      freeZoneLabel = spec.freeWalk.zoneLabel || spec.zoneLabel;
    } else if (spec.mode === 'walk' && Array.isArray(spec.waypoints) && spec.waypoints.length >= 2) {
      freeWaypoints = spec.waypoints.map((wp) => ({
        x: wp.x,
        z: wp.z,
        pause: wp.pause || 0,
        pauseAction: wp.pauseAction || 'nod',
      }));
    }

    const freeState = {
      mode: freeMode,
      pos: freePos,
      yaw: freeYaw,
      waypoints: freeWaypoints,
      speed: freeSpeed,
      roomId: spec.roomId,
      zoneLabel: freeZoneLabel,
    };

    const workSeat = !isOutdoor && spec.workSeat
      ? {
          pos: [...spec.workSeat.pos],
          yaw: spec.workSeat.yaw,
          roomId: spec.workSeat.roomId || spec.roomId,
          zoneLabel: spec.workSeat.zoneLabel || spec.zoneLabel,
        }
      : null;

    const startInWorkSeated = !isOutdoor && this.officeActivityMode === OFFICE_ACTIVITY_MODES.WORK_SEATED && Boolean(workSeat);

    let activeMode = startInWorkSeated ? 'sit_type' : freeState.mode;
    let activeRoomId = startInWorkSeated ? workSeat.roomId : freeState.roomId;
    let activeZoneLabel = startInWorkSeated ? workSeat.zoneLabel : freeState.zoneLabel;
    let waypoints = startInWorkSeated ? null : freeState.waypoints;
    let startX = 0;
    let startZ = 0;
    let startYaw = 0;

    if (startInWorkSeated) {
      startX = workSeat.pos[0];
      startZ = workSeat.pos[1];
      startYaw = workSeat.yaw;
    } else if (activeMode === 'walk' && waypoints && waypoints.length >= 2) {
      startX = waypoints[0].x;
      startZ = waypoints[0].z;
      startYaw = Math.atan2(waypoints[1].x - startX, waypoints[1].z - startZ);
    } else if (Array.isArray(freeState.pos)) {
      startX = freeState.pos[0];
      startZ = freeState.pos[1];
      startYaw = freeState.yaw;
    }

    group.position.set(startX, baseY, startZ);
    group.rotation.y = startYaw;

    const agent = {
      spec,
      idx,
      group,
      bodyRig: built.bodyRig,
      shadowMeshes,
      _castsDynamicShadow: true,
      hitMesh,
      isOutdoor,
      rig: built.rig,
      _ownedDisposables: built.ownedDisposables,
      workSeat,
      freeState,
      activeMode,
      activeRoomId,
      activeZoneLabel,
      speed: freeState.speed,
      waypoints,
      wpIndex: 1,
      returningToSeat: null,
      popTimer: 0,
      pauseTimer: activeMode === 'walk' ? (idx % 4) * 0.65 : 0,
      pauseAction: 'nod',
      walkPhase: idx * 1.15,
      idlePhase: idx * 0.73,
      yaw: startYaw,
      baseYaw: startYaw,
      waveTimer: 0,
      hopTimer: 0,
      greetTargetYaw: null,
      headLookYaw: 0,
      headLookPitch: 0,
      isChatting: false,
      proxCooldown: 0,
      proxActiveTimer: 0,
      peerPartner: null,
      peerTimer: 0,
      peerCooldown: 4 + (idx % 9) * 1.8,
    };

    if (agent.activeMode !== 'walk') {
      this._updateStationaryAgent(agent, 0.016, 0);
    }
    return agent;
  }

  /**
   * 打造 17 款《動物森友會》厚實軟萌髮型（8 款男生短髮／抓髮／呆毛＋9 款女生鮑伯／長直／波浪／馬尾／雙丸子頭＋專屬髮飾！）。
   * 關鍵數學校正：Three.js 右手座標系面向 +Z，負 X 旋轉（rotation.x < 0）才會將前額髮際線自然上掀並完整包覆後腦，
   * 確保 100% 露出男女截然不同的眉毛、閃亮大眼與女生翹睫毛，且從背後看零禿頭斷層！
   */
  _buildAcnHair(headPivot, spec, hairMat, ribbonMat, isFemale) {
    const hs = spec.hairStyle;

    // 輔助：在額頭上方（y ≈ 0.355..0.385，眉峰 y ≈ 0.311 之上）雕塑立體動森分股瀏海
    const addPartedBangs = (style = 'girl_sweep') => {
      if (style === 'girl_sweep') {
        const leftL = new THREE.Mesh(this._sharedGeo.hairFringe, hairMat);
        leftL.position.set(-0.078, 0.364, 0.132);
        leftL.rotation.set(-0.22, -0.28, 0.36);
        leftL.scale.set(1.12, 0.56, 0.72);
        const rightL = new THREE.Mesh(this._sharedGeo.hairFringe, hairMat);
        rightL.position.set(0.088, 0.370, 0.128);
        rightL.rotation.set(-0.24, 0.32, -0.42);
        rightL.scale.set(0.92, 0.52, 0.68);
        headPivot.add(leftL, rightL);
      } else if (style === 'girl_center') {
        for (const sgn of [-1, 1]) {
          const b = new THREE.Mesh(this._sharedGeo.hairFringe, hairMat);
          b.position.set(sgn * 0.082, 0.364, 0.132);
          b.rotation.set(-0.22, sgn * 0.30, sgn * -0.40);
          b.scale.set(1.02, 0.54, 0.70);
          headPivot.add(b);
        }
      } else if (style === 'boy_side') {
        const main = new THREE.Mesh(this._sharedGeo.hairFringe, hairMat);
        main.position.set(-0.048, 0.376, 0.124);
        main.rotation.set(-0.28, -0.18, 0.24);
        main.scale.set(1.18, 0.50, 0.68);
        headPivot.add(main);
      } else if (style === 'boy_middle') {
        for (const sgn of [-1, 1]) {
          const b = new THREE.Mesh(this._sharedGeo.hairFringe, hairMat);
          b.position.set(sgn * 0.086, 0.372, 0.126);
          b.rotation.set(-0.26, sgn * 0.28, sgn * -0.36);
          b.scale.set(0.96, 0.50, 0.66);
          headPivot.add(b);
        }
      }
    };

    if (hs === 'buzz_cut') {
      const cap = new THREE.Mesh(this._sharedGeo.hairCapBuzz, hairMat);
      cap.position.set(0, 0.252, -0.008);
      cap.rotation.x = -0.36;
      headPivot.add(cap);
      return;
    }

    // 動森飽滿髮冠帽（負 X 旋轉將前額髮際線上掀至 y≈0.344 遠高於眉毛 y≈0.311，同時向後自然延伸覆蓋整個後腦勺！）
    const hairCap = new THREE.Mesh(this._sharedGeo.hairCap, hairMat);
    hairCap.position.set(0, 0.252, -0.008);
    hairCap.rotation.x = hs === 'receding_senior' ? -0.58 : hs === 'slick_back' ? -0.48 : -0.42;
    headPivot.add(hairCap);

    if (hs === 'messy_spikes') {
      headPivot.add(new THREE.Mesh(this._sharedGeo.hairSpikesFull, hairMat));
    } else if (hs === 'messy_bun') {
      // 女生超萌動森雙丸子頭＋彩色髮圈＋眉上甜美斜瀏海
      addPartedBangs('girl_center');
      headPivot.add(new THREE.Mesh(this._sharedGeo.hairDoubleBunMerged, hairMat));
      for (const sgn of [-1, 1]) {
        const tie = new THREE.Mesh(this._sharedGeo.hairScrunchie, ribbonMat);
        tie.position.set(sgn * 0.145, 0.428, -0.055);
        tie.rotation.set(0.35, 0, sgn * -0.58);
        headPivot.add(tie);
      }
    } else if (hs === 'bedhead_shaggy') {
      headPivot.add(new THREE.Mesh(this._sharedGeo.hairShaggySpikes, hairMat));
    } else if (hs === 'curly_short') {
      headPivot.add(new THREE.Mesh(this._sharedGeo.hairCurlsMerged, hairMat));
    } else if (hs === 'middle_part') {
      addPartedBangs('boy_middle');
    } else if (hs === 'pixie_short') {
      // 女生俏麗短髮＋雙側亮色小髮夾＋甜美斜瀏海
      addPartedBangs('girl_sweep');
      headPivot.add(new THREE.Mesh(this._sharedGeo.hairClipPair, ribbonMat));
    } else {
      if (hs === 'receding_senior') {
        // 資深主管高額頭俐落髮線：完全不加低瀏海，展現自然清爽高額頭！
      } else if (isFemale) {
        addPartedBangs('girl_sweep');
      } else if (hs !== 'slick_back') {
        addPartedBangs('boy_side');
      }

      if (hs === 'bob_cut' || hs === 'shoulder_lob') {
        // 動森女生招牌內彎鮑伯頭／及肩微翹髮＋甜美側髮夾
        const back = new THREE.Mesh(this._sharedGeo.hairBob, hairMat);
        back.position.set(0, hs === 'shoulder_lob' ? 0.195 : 0.220, -0.012);
        back.scale.set(1.02, hs === 'shoulder_lob' ? 1.18 : 1.0, 1.0);
        headPivot.add(back, new THREE.Mesh(this._sharedGeo.hairClipPair, ribbonMat));
      } else if (hs === 'long_straight' || hs === 'wavy_long') {
        // 動森女生長直髮（配甜美髮箍）／波浪長髮（配可愛 3D 蝴蝶結＋波浪捲尾）
        const back = new THREE.Mesh(this._sharedGeo.hairLong, hairMat);
        back.position.set(0, 0.215, -0.016);
        back.scale.set(hs === 'wavy_long' ? 1.08 : 1.02, 1.0, hs === 'wavy_long' ? 1.06 : 1.0);
        headPivot.add(back, new THREE.Mesh(this._sharedGeo.hairSideLocksMerged, hairMat));
        if (hs === 'wavy_long') {
          headPivot.add(new THREE.Mesh(this._sharedGeo.hairWavyBottomMerged, hairMat));
          const bow = new THREE.Mesh(this._sharedGeo.hairBow, ribbonMat);
          bow.position.set(0.165, 0.415, 0.095);
          bow.rotation.set(0.2, 0.5, -0.45);
          headPivot.add(bow);
        } else {
          const band = new THREE.Mesh(this._sharedGeo.hairHeadband, ribbonMat);
          band.position.set(0, 0.265, 0.025);
          band.rotation.x = -0.18;
          headPivot.add(band);
        }
      } else if (hs === 'high_ponytail' || hs === 'low_ponytail') {
        // 動森女生高馬尾／低馬尾＋正面亦可見之可愛髮箍／小髮夾＋背後蝴蝶結馬尾
        const isHigh = hs === 'high_ponytail';
        const tail = new THREE.Mesh(this._sharedGeo.hairPonytail, hairMat);
        tail.position.set(0, isHigh ? 0.295 : 0.145, isHigh ? -0.265 : -0.240);
        tail.rotation.x = isHigh ? 0.42 : 0.22;
        const scrunchie = new THREE.Mesh(this._sharedGeo.hairScrunchie, ribbonMat);
        scrunchie.position.set(0, isHigh ? 0.375 : 0.215, isHigh ? -0.225 : -0.218);
        scrunchie.rotation.x = Math.PI * 0.42;
        const bow = new THREE.Mesh(this._sharedGeo.hairBow, ribbonMat);
        bow.position.set(0, isHigh ? 0.398 : 0.232, isHigh ? -0.242 : -0.236);
        const sideLocks = new THREE.Mesh(this._sharedGeo.hairSideLocksMerged, hairMat);
        sideLocks.scale.set(0.95, 0.65, 0.92);
        sideLocks.position.y = 0.095;
        headPivot.add(tail, scrunchie, bow, sideLocks, new THREE.Mesh(this._sharedGeo.hairClipPair, ribbonMat));
      } else if (hs === 'elegant_updo') {
        // 女性主管典雅包頭＋香檳金髮飾＋正面氣質髮箍與柔順鬢角（正面一樣一眼認出是女生！）
        const bun = new THREE.Mesh(this._sharedGeo.hairBun, hairMat);
        bun.position.set(0, 0.335, -0.228);
        const pin = new THREE.Mesh(this._sharedGeo.hairBow, this._propMats.goldAccent);
        pin.position.set(0, 0.405, -0.215);
        pin.scale.setScalar(0.82);
        const frontBand = new THREE.Mesh(this._sharedGeo.hairHeadband, this._propMats.goldAccent);
        frontBand.position.set(0, 0.268, 0.022);
        frontBand.rotation.x = -0.20;
        const sideLocks = new THREE.Mesh(this._sharedGeo.hairSideLocksMerged, hairMat);
        sideLocks.scale.set(0.94, 0.58, 0.90);
        sideLocks.position.y = 0.115;
        headPivot.add(bun, pin, frontBand, sideLocks);
      }
    }
  }

  _attachProps(spec, leftArm, rightArm) {
    if (spec.prop === 'iced_coffee') {
      const iced = new THREE.Mesh(this._sharedGeo.icedCup, this._propMats.icedCupClear);
      iced.position.set(0, -0.01, 0.055);
      iced.rotation.x = Math.PI * 0.42;
      const liquid = new THREE.Mesh(this._sharedGeo.icedLiquid, this._propMats.coffeeDark);
      liquid.position.y = -0.01;
      const straw = new THREE.Mesh(this._sharedGeo.straw, this._propMats.glassesBlack);
      straw.position.set(0.01, 0.03, 0);
      iced.add(liquid, straw);
      rightArm.hand.add(iced);
    } else if (spec.prop === 'devboard') {
      const pcb = new THREE.Mesh(this._sharedGeo.devBoard, this._propMats.pcbGreen);
      pcb.position.set(0.02, -0.01, 0.09);
      const chip = new THREE.Mesh(this._sharedGeo.pcbChip, this._propMats.pcbChip);
      chip.position.y = 0.01;
      const led = new THREE.Mesh(this._sharedGeo.pcbLed, this._propMats.routerLed);
      led.position.set(0.055, 0.01, 0.04);
      const ant1 = new THREE.Mesh(this._sharedGeo.antenna, this._propMats.glassesBlack);
      ant1.position.set(-0.07, 0.045, -0.055);
      const ant2 = ant1.clone();
      ant2.position.x = 0.07;
      pcb.add(chip, led, ant1, ant2);
      leftArm.hand.add(pcb);
    } else if (spec.prop === 'briefcase') {
      const bag = new THREE.Mesh(this._sharedGeo.briefcase, this._propMats.leatherBriefcase);
      bag.position.set(0.02, -0.14, 0.01);
      const buckle = new THREE.Mesh(this._sharedGeo.buckle, this._propMats.brassBuckle);
      buckle.position.set(0, 0.05, 0);
      bag.add(buckle);
      rightArm.hand.add(bag);
    } else if (spec.prop === 'gantt_and_coffee') {
      const tablet = new THREE.Mesh(this._sharedGeo.tablet, this._propMats.aluminum);
      tablet.position.set(0.03, -0.01, 0.085);
      tablet.rotation.x = 0.28;
      const screen = new THREE.Mesh(this._sharedGeo.screenPlane, this._propMats.ganttScreen);
      screen.rotation.x = -Math.PI / 2;
      screen.position.y = 0.009;
      tablet.add(screen);
      leftArm.hand.add(tablet);

      const cup = new THREE.Mesh(this._sharedGeo.cup, this._propMats.cupWhite);
      cup.position.set(0, -0.01, 0.052);
      cup.rotation.x = Math.PI * 0.42;
      rightArm.hand.add(cup);
    } else if (spec.prop === 'tablet' || spec.prop === 'laptop') {
      const tablet = new THREE.Mesh(this._sharedGeo.tablet, this._propMats.aluminum);
      tablet.position.set(0.03, -0.01, 0.085);
      tablet.rotation.x = 0.28;
      const screen = new THREE.Mesh(this._sharedGeo.screenPlane, this._propMats.screenGlow);
      screen.rotation.x = -Math.PI / 2;
      screen.position.y = 0.009;
      tablet.add(screen);
      leftArm.hand.add(tablet);
    }
  }

  _attachFootwear(kneePivot, footwear, skinMat, shoeMat) {
    if (footwear === 'blue_white_slipper' || footwear === 'black_slide' || footwear === 'flip_flop') {
      const isBlueWhite = footwear === 'blue_white_slipper';
      const isFlip = footwear === 'flip_flop';
      const soleMat = isBlueWhite
        ? this._propMats.slipperBlue
        : isFlip
          ? this._propMats.flipFlopNavy
          : this._propMats.slipperBlack;

      const sole = new THREE.Mesh(this._sharedGeo.slipperSole, soleMat);
      sole.position.set(0, -0.217, 0.044);
      kneePivot.add(sole, new THREE.Mesh(this._sharedGeo.bareFootWithToes, skinMat));

      if (isFlip) {
        kneePivot.add(new THREE.Mesh(this._sharedGeo.flipFlopStrapsMerged, this._propMats.slipperBlack));
      } else {
        const strap = new THREE.Mesh(
          this._sharedGeo.slipperStrap,
          isBlueWhite ? this._propMats.slipperWhite : this._propMats.slipperBlack
        );
        strap.rotation.z = Math.PI / 2;
        strap.position.set(0, -0.190, 0.056);
        kneePivot.add(strap);

        if (isBlueWhite) {
          const blueStripe = new THREE.Mesh(this._sharedGeo.slipperBlueStripe, this._propMats.slipperBlue);
          blueStripe.rotation.z = Math.PI / 2;
          blueStripe.position.set(0, -0.189, 0.056);
          kneePivot.add(blueStripe);
        }
      }
    } else if (footwear === 'clog_slipper') {
      const clog = new THREE.Mesh(this._sharedGeo.clogUpper, this._propMats.clogGrey);
      clog.rotation.x = Math.PI / 2;
      clog.scale.set(1.06, 1.0, 0.74);
      clog.position.set(0, -0.196, 0.046);
      kneePivot.add(clog);
    } else {
      const shoeUpper = new THREE.Mesh(this._sharedGeo.shoeUpper, shoeMat);
      shoeUpper.rotation.x = Math.PI / 2;
      shoeUpper.position.set(0, -0.194, 0.040);
      kneePivot.add(shoeUpper);

      const shoeSole = new THREE.Mesh(
        this._sharedGeo.shoeSole,
        footwear === 'sneaker' ? this._propMats.shirtWhite : shoeMat
      );
      shoeSole.position.set(0, -0.218, 0.038);
      kneePivot.add(shoeSole);

      if (footwear === 'heels') {
        const heel = new THREE.Mesh(this._sharedGeo.heelBlock, shoeMat);
        heel.position.set(0, -0.208, -0.042);
        kneePivot.add(heel);
      }
    }
  }

  setVisible(visible) {
    this.visible = Boolean(visible);
    this.root.visible = this.visible && !this._outdoorHidden;
    this.outdoorRoot.visible = this.visible && this._outdoorHidden;
    if (!this.visible) {
      this.stopFollow();
      this.closeChat();
      this._proxBubbles.clear();
      this._pendingReplies = [];
      if (this.bubblesLayer) this.bubblesLayer.innerHTML = '';
      this._bubbleElements.clear();
    }
  }

  setViewOutdoorHidden(hidden) {
    this._outdoorHidden = Boolean(hidden);
    this.root.visible = this.visible && !this._outdoorHidden;
    this.outdoorRoot.visible = this.visible && this._outdoorHidden;
    this._proxBubbles.clear();
    this._pendingReplies = [];
  }

  getAllAgentsMeta() {
    return this.agents.map((a) => ({
      id: a.spec.id,
      empId: a.spec.empId,
      name: a.spec.name,
      englishName: a.spec.englishName,
      deptCode: a.spec.deptCode,
      deptName: a.spec.deptName,
      gender: a.spec.gender,
      genderLabel: a.spec.genderLabel,
      rank: a.spec.rank,
      title: a.spec.title,
      outfitLabel: this.formatOutfitLabel(a.spec),
      zoneLabel: a.activeZoneLabel || a.spec.zoneLabel,
      roomId: a.activeRoomId || a.spec.roomId,
      x: a.group.position.x,
      z: a.group.position.z,
      mode: a.activeMode || a.spec.mode,
      isClaimedByPlayer: Boolean(a._claimedHidden),
    }));
  }

  getOutdoorAgentsMeta() {
    return this.outdoorAgents.map((a) => ({
      id: a.spec.id,
      name: a.spec.name,
      gender: a.spec.gender,
      x: a.group.position.x,
      z: a.group.position.z,
    }));
  }

  getAgentById(idOrEmpId) {
    return (
      this.agents.find((a) => a.spec.id === idOrEmpId || a.spec.empId === String(idOrEmpId)) ||
      this.outdoorAgents.find((a) => a.spec.id === idOrEmpId) ||
      null
    );
  }

  getFocusCameraPose(idOrEmpId, eyeHeight = 1.62) {
    const agent = this.getAgentById(idOrEmpId);
    if (!agent) return null;
    const ax = agent.group.position.x;
    const az = agent.group.position.z;
    const baseYaw = agent.yaw;

    const angleDegs = [0, 28, -28, 55, -55, 85, -85, 118, -118, 150, -150, 180];
    const radii = [2.05, 1.55, 1.20];
    let best = null;

    for (const radius of radii) {
      for (const deg of angleDegs) {
        const ang = baseYaw + THREE.MathUtils.degToRad(deg);
        const cx = ax + Math.sin(ang) * radius;
        const cz = az + Math.cos(ang) * radius;
        const safe = this.collision ? this.collision.sanitizeTeleportTarget(cx, cz) : { x: cx, z: cz };
        const pushedDist = Math.hypot(safe.x - cx, safe.z - cz);
        const finalDist = Math.hypot(safe.x - ax, safe.z - az);
        if (
          pushedDist < 0.20 &&
          finalDist >= 0.85 &&
          this._hasLineOfSight2D(safe.x, safe.z, ax, az, true)
        ) {
          best = safe;
          break;
        }
      }
      if (best) break;
    }

    if (!best) {
      for (const deg of angleDegs) {
        const ang = baseYaw + THREE.MathUtils.degToRad(deg);
        const cx = ax + Math.sin(ang) * 1.3;
        const cz = az + Math.cos(ang) * 1.3;
        const safe = this.collision ? this.collision.sanitizeTeleportTarget(cx, cz) : { x: cx, z: cz };
        if (Math.hypot(safe.x - ax, safe.z - az) >= 0.65 && this._hasLineOfSight2D(safe.x, safe.z, ax, az, false)) {
          best = safe;
          break;
        }
      }
    }

    if (!best) {
      best = this.collision
        ? this.collision.sanitizeTeleportTarget(ax + Math.sin(baseYaw) * 1.2, az + Math.cos(baseYaw) * 1.2)
        : { x: ax + Math.sin(baseYaw) * 1.2, z: az + Math.cos(baseYaw) * 1.2 };
    }

    const lookYaw = Math.atan2(-(ax - best.x), -(az - best.z));
    return {
      pos: [best.x, this.floorY + eyeHeight, best.z],
      yaw: lookYaw,
      // 略微下俯，正對可愛公仔臉部與全身穿搭！
      pitch: (agent.activeMode || agent.spec.mode).startsWith('sit') ? -0.24 : -0.18,
      agent,
    };
  }

  getDefaultGuideAgent() {
    return (
      this.agents.find((a) => a.spec.isDefaultGuide && !a._claimedHidden) ||
      this.agents.find((a) => (a.activeMode || a.spec.mode) === 'walk' && !a._claimedHidden) ||
      this.agents.find((a) => a.freeState?.mode === 'walk' && !a._claimedHidden) ||
      null
    );
  }

  raycastAtClientPoint(clientX, clientY, camera, domElement, isOutdoorMode = false, maxDistance = Infinity) {
    if (!this.visible) return null;
    const targets = isOutdoorMode ? this.outdoorHitTargets : this.hitTargets;
    const pool = isOutdoorMode ? this.outdoorAgents : this.agents;
    if (targets.length === 0) return null;

    camera.updateMatrixWorld();
    const rect = domElement.getBoundingClientRect();
    this._ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._ndc, camera);
    const hits = this._raycaster.intersectObjects(targets, false);
    if (!hits.length) return null;
    for (const hit of hits) {
      const personId = hit.object.userData.personId;
      const agent = pool.find((a) => a.spec.id === personId) || null;
      // v10.1 本人化身的分身不可點擊，忽略後繼續找下一個命中
      if (!agent || agent._claimedHidden) continue;
      if (Number.isFinite(maxDistance) && hit.distance > maxDistance + 0.25) return null;
      return agent;
    }
    return null;
  }

  interactWithAgent(agent, playerWorldPos) {
    if (!agent) return null;
    if (this.activeChatAgent && this.activeChatAgent !== agent) {
      this.activeChatAgent.isChatting = false;
    }
    this.activeChatAgent = agent;
    agent.isChatting = true;
    agent.waveTimer = 2.8;
    agent.hopTimer = 0.65;
    agent.peerPartner = null;
    agent.peerTimer = 0;

    if (playerWorldPos) {
      const dx = playerWorldPos.x - agent.group.position.x;
      const dz = playerWorldPos.z - agent.group.position.z;
      agent.greetTargetYaw = Math.atan2(dx, dz);
    }

    const peerMatch = agent.isOutdoor
      ? null
      : this._findBestPeer(agent, { maxPhysicalDist: 6.2, allowRemote: true });
    const nearbyPeer = peerMatch?.partner || null;
    const peerIsRemote = peerMatch?.mode === 'intercom';
    const genderIcon = agent.spec.gender === 'f' ? '♀ 女' : '♂ 男';
    return {
      id: agent.spec.id,
      empId: agent.spec.empId,
      name: agent.spec.name,
      englishName: agent.spec.englishName,
      deptCode: agent.spec.deptCode,
      deptName: agent.spec.deptName,
      gender: agent.spec.gender,
      genderLabel: genderIcon,
      role: `${agent.spec.deptCode} ${agent.spec.deptName} · ${agent.spec.title}`,
      outfitLabel: this.formatOutfitLabel(agent.spec),
      zoneLabel: agent.activeZoneLabel || agent.spec.zoneLabel,
      greeting: agent.spec.greeting,
      canFollow: !agent.isOutdoor && (agent.activeMode === 'walk' || agent.freeState?.mode === 'walk'),
      recommendRoomId: agent.activeRoomId || agent.spec.roomId,
      nearbyPeerName: nearbyPeer ? `${nearbyPeer.spec.name}（${nearbyPeer.spec.englishName}）` : null,
      nearbyPeerId: nearbyPeer ? nearbyPeer.spec.id : null,
      nearbyPeerMode: peerIsRemote ? 'intercom' : 'nearby',
    };
  }

  triggerPeerInteraction(agentId) {
    const a = this.getAgentById(agentId);
    if (!a || a.isOutdoor) return false;
    const match = this._findBestPeer(a, { maxPhysicalDist: 7.5, allowRemote: true });
    if (!match?.partner) return false;
    this._startPeerChat(a, match.partner, 5.4, match.mode);
    return true;
  }

  closeChat() {
    if (this.activeChatAgent) {
      this.activeChatAgent.isChatting = false;
      this.activeChatAgent.greetTargetYaw = null;
      this.activeChatAgent = null;
    }
  }

  startFollow(personId = null) {
    const target = personId
      ? this.agents.find(
          (a) => (a.spec.id === personId || a.spec.empId === personId) && !a._claimedHidden && (a.activeMode === 'walk' || a.freeState?.mode === 'walk')
        )
      : this.getDefaultGuideAgent();
    if (!target) return null;
    this.closeChat();
    this.followingAgent = target;
    target.pauseTimer = Math.min(target.pauseTimer, 0.35);
    return target.spec;
  }

  stopFollow() {
    const wasFollowing = Boolean(this.followingAgent);
    this.followingAgent = null;
    return wasFollowing;
  }

  getFollowCameraPose(eyeHeight = 1.65) {
    if (!this.followingAgent) return null;
    const a = this.followingAgent;
    const fwdX = Math.sin(a.yaw);
    const fwdZ = Math.cos(a.yaw);
    const rightX = Math.cos(a.yaw);
    const rightZ = -Math.sin(a.yaw);

    const rawCamX = a.group.position.x - fwdX * 2.4 + rightX * 0.42;
    const rawCamZ = a.group.position.z - fwdZ * 2.4 + rightZ * 0.42;
    const safe = this.collision ? this.collision.sanitizeTeleportTarget(rawCamX, rawCamZ) : { x: rawCamX, z: rawCamZ };

    const lookX = a.group.position.x + fwdX * 3.8;
    const lookZ = a.group.position.z + fwdZ * 3.8;
    const desiredYaw = Math.atan2(-(lookX - safe.x), -(lookZ - safe.z));

    return {
      x: safe.x,
      y: this.floorY + eyeHeight,
      z: safe.z,
      yaw: desiredYaw,
      pitch: -0.09,
      guideName: `${a.spec.name}（${a.spec.englishName}）`,
    };
  }

  _hasLineOfSight2D(x1, z1, x2, z2, includeGlass = false) {
    if (!this.collision || !this.collision.colliders) return true;
    const dist = Math.hypot(x2 - x1, z2 - z1);
    if (dist < 0.22) return true;
    const steps = Math.max(2, Math.ceil(dist / 0.15));
    for (let s = 1; s < steps; s += 1) {
      const t = s / steps;
      const px = x1 + (x2 - x1) * t;
      const pz = z1 + (z2 - z1) * t;
      for (let i = 0; i < this.collision.colliders.length; i += 1) {
        const c = this.collision.colliders[i];
        if (!includeGlass && c.type === 'glass_wall') continue;
        if (px >= c.minX && px <= c.maxX && pz >= c.minZ && pz <= c.maxZ) {
          return false;
        }
      }
    }
    return true;
  }

  _findNearestPeer(agent, maxDist = 4.6) {
    let best = null;
    let bestD = maxDist;
    const ax = agent.group.position.x;
    const az = agent.group.position.z;
    for (const other of this.agents) {
      if (other === agent || other._claimedHidden || other.miniGame) continue;
      if (other.isChatting || other.proxActiveTimer > 0) continue;
      const d = Math.hypot(other.group.position.x - ax, other.group.position.z - az);
      if (d < bestD && this._hasLineOfSight2D(ax, az, other.group.position.x, other.group.position.z, false)) {
        bestD = d;
        best = other;
      }
    }
    return best;
  }

  _findBestPeer(agent, { maxPhysicalDist = 5.5, allowRemote = true } = {}) {
    const physical = this._findNearestPeer(agent, maxPhysicalDist);
    if (physical) return { partner: physical, mode: 'nearby' };
    if (!allowRemote) return null;

    const curated = CURATED_PEER_BUDDIES[agent.spec.empId] || [];
    for (const buddyEmpId of curated) {
      const found = this.agents.find((o) => o !== agent && !o._claimedHidden && o.spec.empId === buddyEmpId);
      if (found) return { partner: found, mode: 'intercom' };
    }

    const sameDept = this.agents.find((o) => o !== agent && !o._claimedHidden && o.spec.deptCode === agent.spec.deptCode);
    if (sameDept) return { partner: sameDept, mode: 'intercom' };

    let fallback = null;
    let bestD = Infinity;
    const ax = agent.group.position.x;
    const az = agent.group.position.z;
    for (const other of this.agents) {
      if (other === agent || other._claimedHidden) continue;
      const d = Math.hypot(other.group.position.x - ax, other.group.position.z - az);
      if (d < bestD) {
        bestD = d;
        fallback = other;
      }
    }
    return fallback ? { partner: fallback, mode: 'intercom' } : null;
  }

  _startPeerChat(a, b, duration = 4.8, chatMode = 'nearby') {
    a.peerPartner = b;
    b.peerPartner = a;
    a.peerTimer = duration;
    b.peerTimer = duration;
    a.peerCooldown = 18 + Math.random() * 12;
    b.peerCooldown = 18 + Math.random() * 12;
    a.waveTimer = Math.max(a.waveTimer, 1.3);
    a.hopTimer = 0.45;

    const linesA = a.spec.peerLines || [a.spec.greeting];
    const lineA = linesA[Math.floor(Math.random() * linesA.length)];
    const gA = a.spec.gender === 'f' ? '♀' : '♂';
    const gB = b.spec.gender === 'f' ? '♀' : '♂';
    const headerA =
      chatMode === 'intercom'
        ? `📞 ${a.spec.name}${gA} ↔ ${b.spec.name}${gB}（內線討論）`
        : `💬 ${a.spec.name}${gA} ↔ ${b.spec.name}${gB}`;

    this._proxBubbles.set(a.spec.id, {
      agent: a,
      kind: 'peer',
      header: headerA,
      partnerName: b.spec.name,
      text: lineA,
      ttl: duration,
    });

    const linesB = b.spec.peerLines || [b.spec.greeting];
    const lineB = linesB[Math.floor(Math.random() * linesB.length)];
    this._pendingReplies.push({
      delay: 1.75,
      initiator: a,
      responder: b,
      text: lineB,
      chatMode,
      duration: Math.max(3.2, duration - 1.2),
    });
  }

  update(dt, elapsed, playerContext = null) {
    if (!this.visible) return;

    const isIndoor5F = Boolean(playerContext && playerContext.isIndoor5F);
    const isOutdoor1F = Boolean(playerContext && playerContext.isOutdoor1F);
    const camPos = playerContext?.cameraPos || null;
    const camFwd = playerContext?.cameraForward || null;

    // 1. 遞減現有氣泡壽命並處理雙向同事回覆佇列
    for (const [key, item] of this._proxBubbles.entries()) {
      item.ttl -= dt;
      if (item.ttl <= 0) {
        this._proxBubbles.delete(key);
      }
    }

    if (this._pendingReplies.length > 0) {
      const stillPending = [];
      for (const rep of this._pendingReplies) {
        rep.delay -= dt;
        if (rep.delay <= 0) {
          if (rep.initiator.isChatting || rep.initiator.proxActiveTimer > 0) continue;
          const gR = rep.responder.spec.gender === 'f' ? '♀' : '♂';
          const gI = rep.initiator.spec.gender === 'f' ? '♀' : '♂';
          if (rep.chatMode === 'nearby') {
            rep.responder.waveTimer = Math.max(rep.responder.waveTimer, 1.1);
            rep.responder.hopTimer = 0.45;
            this._proxBubbles.set(rep.responder.spec.id, {
              agent: rep.responder,
              kind: 'peer',
              header: `💬 ${rep.responder.spec.name}${gR} → ${rep.initiator.spec.name}${gI}`,
              partnerName: rep.initiator.spec.name,
              text: rep.text,
              ttl: rep.duration,
            });
          } else {
            this._proxBubbles.set(`${rep.initiator.spec.id}_reply`, {
              agent: rep.initiator,
              kind: 'peer',
              header: `📞 ${rep.responder.spec.name}${gR}（內線回覆）`,
              partnerName: rep.initiator.spec.name,
              text: rep.text,
              ttl: rep.duration,
            });
          }
        } else {
          stillPending.push(rep);
        }
      }
      this._pendingReplies = stillPending;
    }

    // 2. 第一視角經過互動（5F 室內 69 位同仁 & 1F 戶外 14 位動森園區行人皆會開心跳一下揮手招呼！）
    const activePool = isOutdoor1F ? this.outdoorAgents : this.agents;
    const maxProxDist = isOutdoor1F ? 6.5 : 3.85;
    let activePlayerBubbles = 0;
    for (const item of this._proxBubbles.values()) {
      if (item.kind === 'player') activePlayerBubbles += 1;
    }

    if ((isIndoor5F || isOutdoor1F) && camPos) {
      let closestCandidate = null;
      let closestDist = maxProxDist;

      for (const agent of activePool) {
        if (agent._claimedHidden || agent.miniGame) continue;
        if (agent.proxCooldown > 0) agent.proxCooldown = Math.max(0, agent.proxCooldown - dt);
        if (agent.proxActiveTimer > 0) {
          agent.proxActiveTimer = Math.max(0, agent.proxActiveTimer - dt);
          const dx = camPos.x - agent.group.position.x;
          const dz = camPos.z - agent.group.position.z;
          const d = Math.hypot(dx, dz);
          if (d > maxProxDist + 1.8) {
            agent.proxActiveTimer = 0;
            this._proxBubbles.delete(agent.spec.id);
          } else {
            agent.greetTargetYaw = Math.atan2(dx, dz);
          }
          continue;
        }

        if (agent.isChatting || agent === this.followingAgent || agent.proxCooldown > 0) continue;

        const dx = agent.group.position.x - camPos.x;
        const dz = agent.group.position.z - camPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < closestDist && dist > 0.55) {
          const dot = camFwd ? (dx * camFwd.x + dz * camFwd.z) / dist : 1;
          const hasLos = isOutdoor1F || this._hasLineOfSight2D(camPos.x, camPos.z, agent.group.position.x, agent.group.position.z, false);
          if (dot > -0.15 && hasLos) {
            closestDist = dist;
            closestCandidate = agent;
          }
        }
      }

      if (closestCandidate && activePlayerBubbles < 2) {
        closestCandidate.proxActiveTimer = 5.4;
        closestCandidate.proxCooldown = 16.0;
        closestCandidate.waveTimer = 2.6;
        closestCandidate.hopTimer = 0.65;
        closestCandidate.peerPartner = null;
        closestCandidate.peerTimer = 0;
        closestCandidate.greetTargetYaw = Math.atan2(
          camPos.x - closestCandidate.group.position.x,
          camPos.z - closestCandidate.group.position.z
        );
        this._proxBubbles.set(closestCandidate.spec.id, {
          agent: closestCandidate,
          kind: 'player',
          text: closestCandidate.spec.greeting,
          ttl: 5.4,
        });
      }
    }

    // 3. 5F 全公司 69 位同仁自發雙向互動
    if (isIndoor5F) {
      this._peerCheckTimer -= dt;
      if (this._peerCheckTimer <= 0) {
        this._peerCheckTimer = 2.2;
        const activePeerCount = Array.from(this._proxBubbles.values()).filter((b) => b.kind === 'peer').length;
        if (activePeerCount < 3) {
          const start = Math.floor(Math.random() * this.agents.length);
          for (let k = 0; k < 14; k += 1) {
            const a = this.agents[(start + k * 5) % this.agents.length];
            if (a._claimedHidden || a.miniGame || a.isChatting || a.proxActiveTimer > 0 || a.peerTimer > 0 || a.peerCooldown > 0 || a === this.followingAgent) {
              continue;
            }
            const nearPlayer = camPos
              ? Math.hypot(a.group.position.x - camPos.x, a.group.position.z - camPos.z) < 12.0
              : false;
            const match = this._findBestPeer(a, { maxPhysicalDist: 4.5, allowRemote: nearPlayer });
            if (match?.partner && match.partner.peerTimer <= 0 && match.partner.peerCooldown <= 0) {
              this._startPeerChat(a, match.partner, 4.6, match.mode);
              break;
            }
          }
        }
      }
    }

    // 4. 更新目前顯示群組的動森萌系骨架動畫，並執行實牆視線／高空遠距智慧裁切（玻璃隔間與門洞保持 100% 通透可見！）
    this._animTick = (this._animTick + 1) % 60;
    const poolToAnimate = this._outdoorHidden ? this.outdoorAgents : this.agents;
    const isAerialCampus = this._outdoorHidden && !isOutdoor1F;
    const doCullSweep = (this._animTick % 4) === 0;
    const playerPosNow = this._resolvePlayerPos(playerContext);
    const danceSync = this._danceSync;
    for (let i = 0; i < poolToAnimate.length; i += 1) {
      const agent = poolToAnimate[i];
      // v10.1 本人化身的分身強制隱藏，不參與任何動畫與氣泡
      if (agent._claimedHidden) {
        if (agent.group.visible) agent.group.visible = false;
        continue;
      }
      if (camPos && (doCullSweep || agent._cullInit !== this.characterStyle)) {
        agent._cullInit = this.characterStyle;
        const ax = agent.group.position.x;
        const az = agent.group.position.z;
        const dCam = Math.hypot(ax - camPos.x, az - camPos.z);
        let shouldShow = true;
        if (isAerialCampus) {
          // 園區高空鳥瞰超過 135m 的 1.4m 行人僅約 2 像素，遠處自動收合以省下百次呼叫，拉近園區立即顯現
          shouldShow = dCam <= 135.0;
        } else if (isIndoor5F && agent !== this.followingAgent && !agent.isChatting && agent.proxActiveTimer <= 0) {
          if (dCam > 34.0) {
            shouldShow = false;
          } else if (dCam > 3.6) {
            // 檢查相機與角色（含左右 0.36m 肩寬容差，確保轉角門邊提前平順出現）是否被不透明水泥實牆完全遮擋；玻璃隔間（glass_wall）一律放行！
            shouldShow =
              this._hasLineOfSight2D(camPos.x, camPos.z, ax, az, false) ||
              this._hasLineOfSight2D(camPos.x, camPos.z, ax + 0.36, az, false) ||
              this._hasLineOfSight2D(camPos.x, camPos.z, ax - 0.36, az, false);
          }
        } else if (isOutdoor1F) {
          shouldShow = dCam <= 95.0;
        }
        if (agent.group.visible !== shouldShow) {
          agent.group.visible = shouldShow;
        }
      } else if (!isIndoor5F && !isOutdoor1F && !isAerialCampus && !agent.group.visible) {
        // 5F 掀頂剖面總覽（DOLLHOUSE）一律顯示全體 69 位同仁
        agent.group.visible = true;
      }

      if (!agent.group.visible) continue;

      if (agent.shadowMeshes && agent.shadowMeshes.length > 0) {
        let wantShadow = true;
        if (isAerialCampus) {
          wantShadow = false;
        } else if (camPos && (isIndoor5F || isOutdoor1F)) {
          const dCam = Math.hypot(agent.group.position.x - camPos.x, agent.group.position.z - camPos.z);
          const cutoff = isIndoor5F ? (agent._castsDynamicShadow ? 16.0 : 14.0) : (agent._castsDynamicShadow ? 42.0 : 36.0);
          wantShadow = dCam <= cutoff;
        }
        if (wantShadow !== agent._castsDynamicShadow) {
          agent._castsDynamicShadow = wantShadow;
          for (let sm = 0; sm < agent.shadowMeshes.length; sm += 1) {
            agent.shadowMeshes[sm].castShadow = wantShadow;
          }
        }
      }
      agent.idlePhase += dt;
      if (agent.waveTimer > 0) agent.waveTimer = Math.max(0, agent.waveTimer - dt);
      if (agent.hopTimer > 0) agent.hopTimer = Math.max(0, agent.hopTimer - dt);
      if (agent.popTimer > 0) {
        agent.popTimer = Math.max(0, agent.popTimer - dt);
        const p = 1.0 - agent.popTimer / 0.28;
        const bounce = p < 1.0 ? 0.78 + Math.sin(p * Math.PI * 0.72) * 0.28 : 1.0;
        agent.group.scale.setScalar(agent.popTimer > 0 ? bounce : 1.0);
      } else if (agent.group.scale.x !== 1.0) {
        agent.group.scale.setScalar(1.0);
      }
      if (agent.peerCooldown > 0) agent.peerCooldown = Math.max(0, agent.peerCooldown - dt);
      if (agent.peerTimer > 0) {
        agent.peerTimer = Math.max(0, agent.peerTimer - dt);
        if (agent.peerTimer <= 0) {
          agent.peerPartner = null;
        }
      }

      if (agent._bonk) this._updateBonk(agent, dt);

      // v14.7 大亂鬥／紅白對決期間由 TeamBattleSystem 接管追擊與揮武器動畫，避免被座位巡邏拉回
      if (agent._battleOverride) {
        continue;
      }

      // v10.1 小遊戲中的同事／路人：由小遊戲狀態機接管移動與骨架
      if (agent.miniGame) {
        this._updateMiniGameAgent(agent, dt, elapsed, playerPosNow);
        continue;
      }

      // v10.1 K-Pop 全身伴舞：半徑內的同事／路人面向舞台一起跳
      if (
        danceSync &&
        danceSync.isOutdoor === Boolean(agent.isOutdoor) &&
        !agent.returningToSeat &&
        Math.hypot(agent.group.position.x - danceSync.x, agent.group.position.z - danceSync.z) <= danceSync.radius
      ) {
        this._updateDancingAgent(agent, dt, elapsed, danceSync);
        continue;
      }

      if (agent.returningToSeat) {
        this._updateWalkingAgent(agent, dt, elapsed);
      } else {
        if (camPos && !agent.isChatting && agent.proxActiveTimer <= 0 && agent.peerTimer <= 0) {
          const distToCam = Math.hypot(agent.group.position.x - camPos.x, agent.group.position.z - camPos.z);
          if (distToCam > 24.0 && ((this._animTick + i) & 1) !== 0) {
            continue;
          }
        }
        this._updateStationaryAgent(agent, dt, elapsed);
      }
    }
  }

  _updateReturningToSeatAgent(agent, dt) {
    const { rig, returningToSeat: dest } = agent;
    const dx = dest.x - agent.group.position.x;
    const dz = dest.z - agent.group.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.12) {
      agent.group.position.set(dest.x, this.floorY, dest.z);
      agent.yaw = dest.yaw;
      agent.baseYaw = dest.yaw;
      agent.group.rotation.y = dest.yaw;
      agent.returningToSeat = null;
      this._updateStationaryAgent(agent, dt, 0);
      return;
    }

    const step = Math.min(dist, 2.25 * dt);
    agent.group.position.x += (dx / dist) * step;
    agent.group.position.z += (dz / dist) * step;
    const targetYaw = Math.atan2(dx, dz);
    agent.yaw += normalizeAngleDelta(agent.yaw, targetYaw) * Math.min(1, dt * 10.0);
    agent.group.rotation.y = agent.yaw;

    agent.walkPhase += dt * 9.5;
    const s = Math.sin(agent.walkPhase);
    const c = Math.cos(agent.walkPhase);
    rig.pelvisPivot.position.y = 0.44 + Math.abs(c) * 0.036;
    rig.torsoPivot.rotation.set(0.05, s * 0.05, s * 0.04);
    rig.headPivot.rotation.set(0.02, -s * 0.04, s * 0.05);
    rig.leftLeg.hipPivot.rotation.x = s * 0.54;
    rig.leftLeg.kneePivot.rotation.x = Math.max(0, -c * 0.42);
    rig.rightLeg.hipPivot.rotation.x = -s * 0.54;
    rig.rightLeg.kneePivot.rotation.x = Math.max(0, c * 0.42);
    rig.leftArm.shoulderPivot.rotation.x = -s * 0.52;
    rig.leftArm.elbowPivot.rotation.x = -0.18;
    rig.rightArm.shoulderPivot.rotation.x = s * 0.52;
    rig.rightArm.shoulderPivot.rotation.z = 0;
    rig.rightArm.elbowPivot.rotation.x = -0.18;
  }

  _updateWalkingAgent(agent, dt, elapsed) {
    const { rig, spec } = agent;
    let isMoving = false;

    const interactingWithPlayer = agent.isChatting || agent.proxActiveTimer > 0;
    const interactingWithPeer = Boolean(agent.peerPartner && agent.peerTimer > 0);

    if (interactingWithPlayer) {
      if (agent.greetTargetYaw !== null) {
        agent.yaw += normalizeAngleDelta(agent.yaw, agent.greetTargetYaw) * Math.min(1, dt * 7.5);
      }
    } else if (interactingWithPeer) {
      const dx = agent.peerPartner.group.position.x - agent.group.position.x;
      const dz = agent.peerPartner.group.position.z - agent.group.position.z;
      agent.yaw += normalizeAngleDelta(agent.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 6.5);
    } else if (agent.pauseTimer > 0) {
      agent.pauseTimer = Math.max(0, agent.pauseTimer - dt);
    } else {
      const target = agent.waypoints[agent.wpIndex];
      const dx = target.x - agent.group.position.x;
      const dz = target.z - agent.group.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.18) {
        agent.pauseTimer = target.pause || 0;
        agent.pauseAction = target.pauseAction || 'nod';
        if (target.pauseAction === 'wave') {
          agent.waveTimer = 1.9;
        }
        agent.wpIndex = (agent.wpIndex + 1) % agent.waypoints.length;
      } else {
        isMoving = true;
        const step = Math.min(dist, (agent.speed || spec.speed || 1.18) * dt);
        agent.group.position.x += (dx / dist) * step;
        agent.group.position.z += (dz / dist) * step;
        if (agent.isOutdoor) {
          const targetY = getOutdoorGroundY(agent.group.position.x, agent.group.position.z);
          agent.group.position.y += (targetY - agent.group.position.y) * Math.min(1, dt * 12.0);
        }
        const targetYaw = Math.atan2(dx, dz);
        agent.yaw += normalizeAngleDelta(agent.yaw, targetYaw) * Math.min(1, dt * 6.5);
      }
    }

    agent.group.rotation.y = agent.yaw;

    const leftHoldsObj = ['tablet', 'laptop', 'devboard', 'gantt_and_coffee'].includes(spec.prop);
    const rightHoldsCup = ['iced_coffee', 'gantt_and_coffee'].includes(spec.prop);
    const rightHoldsBag = spec.prop === 'briefcase';
    const hopOffset = agent.hopTimer > 0 ? Math.sin((agent.hopTimer / 0.65) * Math.PI) * 0.085 : 0;

    if (isMoving) {
      // 動森經典「Q 彈小碎步」：明顯上下輕彈＋左右可愛微歪頭！
      agent.walkPhase += dt * 7.8;
      const s = Math.sin(agent.walkPhase);
      const c = Math.cos(agent.walkPhase);

      rig.pelvisPivot.position.y = 0.44 + Math.abs(c) * 0.038 + hopOffset;
      rig.torsoPivot.rotation.x = 0.04;
      rig.torsoPivot.rotation.y = s * 0.06;
      rig.torsoPivot.rotation.z = s * 0.045;
      rig.headPivot.rotation.y = -s * 0.04;
      rig.headPivot.rotation.z = s * 0.055;
      rig.headPivot.rotation.x = 0.02;

      rig.leftLeg.hipPivot.rotation.x = s * 0.52;
      rig.leftLeg.kneePivot.rotation.x = Math.max(0, -c * 0.42);
      rig.rightLeg.hipPivot.rotation.x = -s * 0.52;
      rig.rightLeg.kneePivot.rotation.x = Math.max(0, c * 0.42);

      if (leftHoldsObj) {
        rig.leftArm.shoulderPivot.rotation.x = -0.62;
        rig.leftArm.elbowPivot.rotation.x = -0.78;
      } else {
        rig.leftArm.shoulderPivot.rotation.x = -s * 0.55;
        rig.leftArm.elbowPivot.rotation.x = -0.18;
      }

      if (rightHoldsCup) {
        rig.rightArm.shoulderPivot.rotation.x = -0.58;
        rig.rightArm.elbowPivot.rotation.x = -0.82;
      } else if (rightHoldsBag) {
        rig.rightArm.shoulderPivot.rotation.x = s * 0.16;
        rig.rightArm.elbowPivot.rotation.x = -0.06;
      } else {
        rig.rightArm.shoulderPivot.rotation.x = s * 0.55;
        rig.rightArm.elbowPivot.rotation.x = -0.18;
      }
      rig.rightArm.shoulderPivot.rotation.z = 0;
    } else {
      const breath = Math.sin(elapsed * 2.4 + agent.idlePhase);
      rig.pelvisPivot.position.y = 0.44 + hopOffset;
      rig.torsoPivot.rotation.x = 0;
      rig.torsoPivot.rotation.y = breath * 0.04;
      rig.torsoPivot.rotation.z = 0;
      rig.leftLeg.hipPivot.rotation.x *= 0.80;
      rig.leftLeg.kneePivot.rotation.x *= 0.80;
      rig.rightLeg.hipPivot.rotation.x *= 0.80;
      rig.rightLeg.kneePivot.rotation.x *= 0.80;

      rig.headPivot.rotation.x = Math.sin(elapsed * 3.4 + agent.idlePhase) * 0.07;
      rig.headPivot.rotation.y = interactingWithPlayer ? 0 : Math.sin(elapsed * 1.4 + agent.idlePhase) * 0.15;
      rig.headPivot.rotation.z = agent.waveTimer > 0 ? Math.sin(elapsed * 6.5) * 0.09 : 0;

      if (agent.waveTimer > 0) {
        // 動森超熱情高舉小手向外側大力揮手（正 Z 旋角向外張開，絕不擋住笑臉！）
        rig.rightArm.shoulderPivot.rotation.x = -2.42;
        rig.rightArm.shoulderPivot.rotation.z = 0.42 + Math.sin(elapsed * 13.0) * 0.24;
        rig.rightArm.elbowPivot.rotation.x = -0.25;
      } else if (interactingWithPeer) {
        rig.rightArm.shoulderPivot.rotation.x = -0.88 + Math.sin(elapsed * 3.8 + agent.idlePhase) * 0.20;
        rig.rightArm.shoulderPivot.rotation.z = -0.14;
        rig.rightArm.elbowPivot.rotation.x = -0.72;
      } else if (agent.pauseAction === 'coffee' && rightHoldsCup) {
        rig.rightArm.shoulderPivot.rotation.x = -0.86 + Math.sin(elapsed * 1.8) * 0.12;
        rig.rightArm.shoulderPivot.rotation.z = 0;
        rig.rightArm.elbowPivot.rotation.x = -1.05;
      } else {
        rig.rightArm.shoulderPivot.rotation.x *= 0.84;
        rig.rightArm.shoulderPivot.rotation.z *= 0.84;
        rig.rightArm.elbowPivot.rotation.x = -0.14;
      }

      if (leftHoldsObj) {
        rig.leftArm.shoulderPivot.rotation.x = -0.62;
        rig.leftArm.elbowPivot.rotation.x = -0.78;
      } else {
        rig.leftArm.shoulderPivot.rotation.x *= 0.84;
        rig.leftArm.elbowPivot.rotation.x = -0.14;
      }
    }
  }

  _updateStationaryAgent(agent, dt, elapsed) {
    const { rig, spec } = agent;
    const modeNow = agent.activeMode || spec.mode;
    const roomNow = agent.activeRoomId || spec.roomId;
    const isSeated = modeNow === 'sit_type' || modeNow === 'sit_chat';
    const interactingWithPlayer = agent.isChatting || agent.proxActiveTimer > 0;
    const interactingWithPeer = Boolean(agent.peerPartner && agent.peerTimer > 0);

    let desiredBodyYaw = agent.baseYaw;
    let desiredHeadYaw = Math.sin(elapsed * 1.1 + agent.idlePhase) * 0.15;

    if (interactingWithPlayer && agent.greetTargetYaw !== null) {
      const delta = normalizeAngleDelta(agent.baseYaw, agent.greetTargetYaw);
      if (isSeated) {
        desiredBodyYaw = agent.baseYaw + THREE.MathUtils.clamp(delta * 0.35, -0.52, 0.52);
        desiredHeadYaw = THREE.MathUtils.clamp(delta - (desiredBodyYaw - agent.baseYaw), -1.05, 1.05);
      } else {
        desiredBodyYaw = agent.greetTargetYaw;
        desiredHeadYaw = 0;
      }
    } else if (interactingWithPeer) {
      const dx = agent.peerPartner.group.position.x - agent.group.position.x;
      const dz = agent.peerPartner.group.position.z - agent.group.position.z;
      const peerYaw = Math.atan2(dx, dz);
      const delta = normalizeAngleDelta(agent.baseYaw, peerYaw);
      if (isSeated) {
        desiredBodyYaw = agent.baseYaw + THREE.MathUtils.clamp(delta * 0.30, -0.45, 0.45);
        desiredHeadYaw = THREE.MathUtils.clamp(delta - (desiredBodyYaw - agent.baseYaw), -1.0, 1.0);
      } else {
        desiredBodyYaw = peerYaw;
        desiredHeadYaw = Math.sin(elapsed * 2.6 + agent.idlePhase) * 0.08;
      }
    }

    agent.yaw += normalizeAngleDelta(agent.yaw, desiredBodyYaw) * Math.min(1, dt * 6.5);
    agent.group.rotation.y = agent.yaw;

    const t = elapsed + agent.idlePhase;
    const hopOffset = !isSeated && agent.hopTimer > 0 ? Math.sin((agent.hopTimer / 0.65) * Math.PI) * 0.08 : 0;

    if (isSeated) {
      // 區分沙發深坐（腿自然向前微翹搭於沙發坐墊上，絕不穿穿椅墊懸空！）與辦公椅正坐（笑臉完整高於 24 吋螢幕！）
      const isDeepSofa = modeNow === 'sit_chat' && roomNow === '2C_BAR_LOUNGE';
      if (isDeepSofa) {
        rig.pelvisPivot.position.y = 0.47;
        rig.leftLeg.hipPivot.rotation.x = -1.46;
        rig.leftLeg.kneePivot.rotation.x = 0.30;
        rig.rightLeg.hipPivot.rotation.x = -1.46;
        rig.rightLeg.kneePivot.rotation.x = 0.30;
      } else {
        rig.pelvisPivot.position.y = 0.49;
        rig.leftLeg.hipPivot.rotation.x = -1.16;
        rig.leftLeg.kneePivot.rotation.x = 1.16;
        rig.rightLeg.hipPivot.rotation.x = -1.16;
        rig.rightLeg.kneePivot.rotation.x = 1.16;
      }
      rig.torsoPivot.rotation.x = modeNow === 'sit_type' && !interactingWithPlayer ? 0.07 : -0.02;
    } else {
      rig.pelvisPivot.position.y = 0.44 + hopOffset;
      rig.leftLeg.hipPivot.rotation.x = 0.03;
      rig.leftLeg.kneePivot.rotation.x = 0;
      rig.rightLeg.hipPivot.rotation.x = -0.03;
      rig.rightLeg.kneePivot.rotation.x = 0;
      rig.torsoPivot.rotation.x = 0;
    }

    rig.headPivot.rotation.y += (desiredHeadYaw - rig.headPivot.rotation.y) * Math.min(1, dt * 7.5);
    rig.headPivot.rotation.x =
      interactingWithPlayer || interactingWithPeer
        ? Math.sin(elapsed * 4.2 + agent.idlePhase) * 0.07
        : Math.sin(t * 2.0) * 0.04;
    rig.headPivot.rotation.z = agent.waveTimer > 0 ? Math.sin(elapsed * 6.5) * 0.09 : Math.sin(t * 1.4) * 0.025;

    if (agent.waveTimer > 0) {
      rig.rightArm.shoulderPivot.rotation.x = -2.38;
      rig.rightArm.shoulderPivot.rotation.z = 0.42 + Math.sin(elapsed * 13.0) * 0.24;
      rig.rightArm.elbowPivot.rotation.x = -0.25;
      return;
    }

    rig.rightArm.shoulderPivot.rotation.z = 0;

    if (interactingWithPeer) {
      rig.rightArm.shoulderPivot.rotation.x = -0.92 + Math.sin(elapsed * 3.6 + agent.idlePhase) * 0.22;
      rig.rightArm.elbowPivot.rotation.x = -0.68;
      rig.leftArm.shoulderPivot.rotation.x = -0.54;
      rig.leftArm.elbowPivot.rotation.x = -0.74;
    } else if (modeNow === 'sit_type') {
      rig.leftArm.shoulderPivot.rotation.x = -0.78 + Math.sin(t * 8.0) * 0.05;
      rig.leftArm.elbowPivot.rotation.x = -0.76 + Math.sin(t * 9.5) * 0.06;
      rig.rightArm.shoulderPivot.rotation.x = -0.78 + Math.cos(t * 7.6) * 0.05;
      rig.rightArm.elbowPivot.rotation.x = -0.76 + Math.cos(t * 9.0) * 0.06;
    } else if (modeNow === 'stand_present') {
      rig.rightArm.shoulderPivot.rotation.x = -1.16 + Math.sin(t * 2.2) * 0.22;
      rig.rightArm.shoulderPivot.rotation.z = -0.18 + Math.cos(t * 1.7) * 0.12;
      rig.rightArm.elbowPivot.rotation.x = -0.40 + Math.sin(t * 2.6) * 0.16;
      rig.leftArm.shoulderPivot.rotation.x = -0.46;
      rig.leftArm.elbowPivot.rotation.x = -0.70;
    } else if (modeNow === 'stand_coffee') {
      rig.rightArm.shoulderPivot.rotation.x = -0.78 + Math.sin(t * 1.4) * 0.10;
      rig.rightArm.elbowPivot.rotation.x = -0.98;
      rig.leftArm.shoulderPivot.rotation.x = -0.48 + Math.sin(t * 1.6) * 0.06;
      rig.leftArm.elbowPivot.rotation.x = -0.70;
    } else if (modeNow === 'stand_lab') {
      rig.leftArm.shoulderPivot.rotation.x = -0.72;
      rig.leftArm.elbowPivot.rotation.x = -0.82;
      rig.rightArm.shoulderPivot.rotation.x = -0.68 + Math.sin(t * 2.8) * 0.10;
      rig.rightArm.elbowPivot.rotation.x = -0.86 + Math.cos(t * 2.8) * 0.10;
    } else {
      rig.leftArm.shoulderPivot.rotation.x = -0.54;
      rig.leftArm.elbowPivot.rotation.x = -0.78;
      rig.rightArm.shoulderPivot.rotation.x = -0.36 + Math.sin(t * 1.8) * 0.08;
      rig.rightArm.elbowPivot.rotation.x = -0.58;
    }
  }

  // =====================================================================
  // v10.1 本人分身去重、全體 83 位同仁／路人陪玩家玩小遊戲與 K-Pop 全身伴舞
  // =====================================================================

  _isAgentClaimed(agent) {
    return Boolean(agent && agent._claimedHidden);
  }

  _resolveAgent(agentOrId) {
    if (!agentOrId) return null;
    if (typeof agentOrId === 'object' && agentOrId.group && agentOrId.spec) return agentOrId;
    const key = typeof agentOrId === 'object' ? (agentOrId.id ?? agentOrId.empId) : agentOrId;
    return this.getAgentById(key);
  }

  _summarizeAgent(agent, dist = 0) {
    return {
      id: agent.spec.id,
      empId: agent.spec.empId,
      name: agent.spec.name,
      englishName: agent.spec.englishName,
      deptName: agent.spec.deptName,
      role: agent.isOutdoor
        ? `${agent.spec.deptName} · ${agent.spec.title}`
        : `${agent.spec.deptCode} ${agent.spec.deptName} · ${agent.spec.title}`,
      isOutdoor: Boolean(agent.isOutdoor),
      x: agent.group.position.x,
      z: agent.group.position.z,
      dist,
    };
  }

  /**
   * 玩家登入／化身某位同仁時，把場景內原本同工號的 AI 分身隱藏（連點擊射線與自動氣泡一起跳過），
   * 避免畫面上出現兩個一模一樣的自己；傳入 null 或其他工號時立即恢復顯示。
   */
  setClaimedPlayerEmpId(empId) {
    const next = empId === null || empId === undefined || empId === '' ? null : String(empId);
    this.claimedPlayerEmpId = next;
    let hiddenId = null;
    for (const agent of this.agents) {
      const shouldHide = next !== null && String(agent.spec.empId) === next;
      if (shouldHide) hiddenId = agent.spec.id;
      if (Boolean(agent._claimedHidden) === shouldHide) continue;
      agent._claimedHidden = shouldHide;
      if (shouldHide) {
        if (agent.miniGame) this.stopAgentMiniGame(agent.spec.id, { immediate: true, silent: true });
        if (this.activeChatAgent === agent) this.closeChat();
        if (this.followingAgent === agent) this.stopFollow();
        if (this.hoveredAgent === agent) this.hoveredAgent = null;
        agent.isChatting = false;
        agent.proxActiveTimer = 0;
        agent.peerTimer = 0;
        agent.peerPartner = null;
        agent._bonk = null;
        this._proxBubbles.delete(agent.spec.id);
        this._proxBubbles.delete(`${agent.spec.id}_reply`);
        for (const other of this.agents) {
          if (other.peerPartner === agent) {
            other.peerPartner = null;
            other.peerTimer = 0;
          }
        }
        agent.group.visible = false;
      } else {
        agent.group.visible = true;
        agent._cullInit = null; // 下一輪更新時依視距與牆體重新裁切
      }
    }
    return { claimedEmpId: next, hiddenId };
  }

  getClaimedPlayerEmpId() {
    return this.claimedPlayerEmpId;
  }

  /**
   * 找出離玩家最近、看得到的同仁或 1F 路人（自動排除本人化身分身），供靠近一鍵邀玩提示使用。
   */
  findNearestInteractableAgent(x, z, isOutdoor = false, maxDist = 2.8) {
    if (Number.isFinite(x) && Number.isFinite(z)) {
      this._lastPlayerPos = { x, z };
    }
    if (!this.visible) return null;
    const pool = isOutdoor ? this.outdoorAgents : this.agents;
    let best = null;
    let bestD = maxDist;
    for (const agent of pool) {
      if (agent._claimedHidden || !agent.group.visible) continue;
      const d = Math.hypot(agent.group.position.x - x, agent.group.position.z - z);
      if (d <= bestD) {
        bestD = d;
        best = agent;
      }
    }
    return best ? this._summarizeAgent(best, bestD) : null;
  }

  /**
   * 玩家跳 kpop_gangnam／kpop_apt／kpop_idol 時，半徑內的同仁或路人面向舞台，
   * 用雙手、雙腿與腰部同步跳出江南騎馬舞／APT. 疊樓梯／偶像鎖舞。每幀呼叫一次即可，active=false 立即收舞。
   */
  setGlobalDanceSync({ active = false, emoteId = null, beatPhase = 0, x = 0, z = 0, isOutdoor = false, radius = 7.5 } = {}) {
    const isKpop = typeof emoteId === 'string' && emoteId.startsWith('kpop_');
    if (!active || !isKpop) {
      this._danceSync = null;
      return { active: false, dancers: 0 };
    }
    this._danceSync = {
      emoteId,
      beatPhase: Number.isFinite(beatPhase) ? beatPhase : 0,
      x,
      z,
      isOutdoor: Boolean(isOutdoor),
      radius: Number.isFinite(radius) ? radius : 7.5,
    };
    if (Number.isFinite(x) && Number.isFinite(z)) this._lastPlayerPos = { x, z };
    const pool = isOutdoor ? this.outdoorAgents : this.agents;
    let dancers = 0;
    for (const agent of pool) {
      if (agent._claimedHidden || agent.miniGame) continue;
      if (Math.hypot(agent.group.position.x - x, agent.group.position.z - z) <= this._danceSync.radius) dancers += 1;
    }
    return { active: true, dancers };
  }

  _resolvePlayerPos(playerContext) {
    const pp = playerContext?.playerPos;
    if (pp && Number.isFinite(pp.x) && Number.isFinite(pp.z)) return pp;
    if (Number.isFinite(playerContext?.playerX) && Number.isFinite(playerContext?.playerZ)) {
      return { x: playerContext.playerX, z: playerContext.playerZ };
    }
    if (this._lastPlayerPos) return this._lastPlayerPos;
    const cp = playerContext?.cameraPos;
    if (cp && Number.isFinite(cp.x) && Number.isFinite(cp.z)) return { x: cp.x, z: cp.z };
    return null;
  }

  /** 手動指定玩家位置（若呼叫端沒有傳 playerContext.playerPos 時使用）。 */
  setPlayerWorldPosition(x, z) {
    if (Number.isFinite(x) && Number.isFinite(z)) this._lastPlayerPos = { x, z };
  }

  _setAgentBubble(agent, header, text, ttl = 2.6) {
    this._proxBubbles.set(agent.spec.id, { agent, kind: 'minigame', header, text, ttl });
  }

  // ---------- 安全移動（室內走碰撞解算、戶外走障礙物檢查，絕不穿牆） ----------
  _probeMove(agent, mvx, mvz) {
    const p = agent.group.position;
    if (agent.isOutdoor) {
      const nx = p.x + mvx;
      const nz = p.z + mvz;
      if (!isPointBlockedOutdoor(nx, nz, 0.35)) return { x: nx, z: nz };
      if (!isPointBlockedOutdoor(nx, p.z, 0.35)) return { x: nx, z: p.z };
      if (!isPointBlockedOutdoor(p.x, nz, 0.35)) return { x: p.x, z: nz };
      return { x: p.x, z: p.z };
    }
    if (this.collision && typeof this.collision.resolveMovement === 'function') {
      const r = this.collision.resolveMovement(p.x, p.z, mvx, mvz);
      if (Number.isFinite(r.x) && Number.isFinite(r.z)) return { x: r.x, z: r.z };
      return { x: p.x, z: p.z };
    }
    return { x: p.x + mvx, z: p.z + mvz };
  }

  _moveAgentSafely(agent, mvx, mvz, dt = 0.016) {
    const p = agent.group.position;
    const r = this._probeMove(agent, mvx, mvz);
    const moved = Math.hypot(r.x - p.x, r.z - p.z);
    p.x = r.x;
    p.z = r.z;
    if (agent.isOutdoor) {
      const gy = getOutdoorGroundY(p.x, p.z);
      p.y += (gy - p.y) * Math.min(1, dt * 12.0);
    }
    return moved;
  }

  _isPathClear(agent, x1, z1, x2, z2) {
    if (agent.isOutdoor) {
      const dist = Math.hypot(x2 - x1, z2 - z1);
      const steps = Math.max(2, Math.ceil(dist / 0.6));
      for (let s = 1; s < steps; s += 1) {
        const t = s / steps;
        if (isPointBlockedOutdoor(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, 0.3)) return false;
      }
      return true;
    }
    return this._hasLineOfSight2D(x1, z1, x2, z2, false);
  }

  // ---------- 泡棉劍 ----------
  _getFoamAssets() {
    if (this._foamAssets) return this._foamAssets;
    this._foamAssets = {
      handleGeo: new THREE.BoxGeometry(0.032, 0.032, 0.10),
      guardGeo: new THREE.BoxGeometry(0.12, 0.034, 0.034),
      bladeGeo: new THREE.BoxGeometry(0.052, 0.026, 0.34),
      tipGeo: new THREE.BoxGeometry(0.052, 0.026, 0.05),
      handleMat: new THREE.MeshStandardMaterial({ color: 0x6b4730, roughness: 0.9 }),
      guardMat: new THREE.MeshStandardMaterial({ color: 0xf2c14e, roughness: 0.5, metalness: 0.2 }),
      bladeMat: new THREE.MeshStandardMaterial({ color: 0xff8fb1, roughness: 1.0 }),
      tipMat: new THREE.MeshStandardMaterial({ color: 0xfff1a8, roughness: 1.0 }),
    };
    return this._foamAssets;
  }

  _attachFoamSword(agent) {
    const mg = agent.miniGame;
    const hand = agent?.rig?.rightArm?.hand;
    if (!mg || !hand) return;
    if (mg.sword && mg.sword.parent) mg.sword.parent.remove(mg.sword);
    const a = this._getFoamAssets();
    const sword = new THREE.Group();
    sword.name = 'FoamSword';
    const handle = new THREE.Mesh(a.handleGeo, a.handleMat);
    const guard = new THREE.Mesh(a.guardGeo, a.guardMat);
    guard.position.z = 0.07;
    const blade = new THREE.Mesh(a.bladeGeo, a.bladeMat);
    blade.position.z = 0.24;
    const tip = new THREE.Mesh(a.tipGeo, a.tipMat);
    tip.position.z = 0.435;
    sword.add(handle, guard, blade, tip);
    sword.position.set(0, -0.015, 0.035);
    sword.rotation.x = -0.25;
    hand.add(sword);
    mg.sword = sword;
  }

  _removeFoamSword(agent) {
    const mg = agent?.miniGame;
    if (mg?.sword) {
      if (mg.sword.parent) mg.sword.parent.remove(mg.sword);
      mg.sword = null;
    }
  }

  // ---------- 小遊戲開始／結束 ----------
  _captureAgentHome(agent) {
    const p = agent.group.position;
    const modeNow = agent.activeMode || agent.spec.mode;
    const isWalker = modeNow === 'walk' && Boolean(agent.waypoints);
    const seated = modeNow === 'sit_type' || modeNow === 'sit_chat';
    let home = { x: p.x, y: p.y, z: p.z, yaw: agent.baseYaw ?? agent.yaw, mode: modeNow, resume: isWalker, seated };
    if (agent.returningToSeat) {
      const dest = agent.returningToSeat;
      home = { x: dest.x, y: this.floorY, z: dest.z, yaw: dest.yaw, mode: modeNow, resume: false, seated };
      agent.returningToSeat = null;
    }
    return home;
  }

  _findStandSpot(agent, px, pz) {
    const p = agent.group.position;
    if (agent.isOutdoor || !this.collision) return { x: p.x, z: p.z };
    const baseAng = Math.atan2(px - p.x, pz - p.z);
    const offsets = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI];
    for (const radius of [0.95, 1.2, 1.5]) {
      for (const off of offsets) {
        const ang = baseAng + off;
        const cx = p.x + Math.sin(ang) * radius;
        const cz = p.z + Math.cos(ang) * radius;
        const safe = this.collision.sanitizeTeleportTarget(cx, cz);
        if (Math.hypot(safe.x - cx, safe.z - cz) < 0.12 && this._hasLineOfSight2D(p.x, p.z, safe.x, safe.z, false)) {
          return { x: safe.x, z: safe.z };
        }
      }
    }
    return { x: p.x, z: p.z };
  }

  /**
   * 開始跟某位同仁／路人玩小遊戲。gameType：'spar' 泡棉劍友誼比武、'tag' 鬼抓人、'dance_pk' 韓國舞曲合跳、'rps' 猜拳。
   * options：{ hearts, emoteId, playerX, playerZ }
   */
  startAgentMiniGame(agentId, gameType, options = {}) {
    const agent = this._resolveAgent(agentId);
    const type = ['spar', 'tag', 'dance_pk', 'rps'].includes(gameType) ? gameType : null;
    if (!agent || !type || agent._claimedHidden) return null;

    if (Number.isFinite(options?.playerX) && Number.isFinite(options?.playerZ)) {
      this._lastPlayerPos = { x: options.playerX, z: options.playerZ };
    }
    const pp = this._lastPlayerPos;

    let home;
    if (agent.miniGame) {
      home = agent.miniGame.home;
      this._removeFoamSword(agent);
    } else {
      home = this._captureAgentHome(agent);
    }

    if (this.activeChatAgent === agent) this.closeChat();
    if (this.followingAgent === agent) this.stopFollow();
    agent.isChatting = false;
    agent.greetTargetYaw = null;
    agent.proxActiveTimer = 0;
    agent.peerTimer = 0;
    agent.peerPartner = null;
    agent._bonk = null;
    for (const other of this.agents) {
      if (other.peerPartner === agent) {
        other.peerPartner = null;
        other.peerTimer = 0;
      }
    }

    // 就算原本坐在辦公椅上，也立刻起身站到身邊安全可走點
    if (home.seated && agent.activeMode !== 'play_stand' && pp) {
      const spot = this._findStandSpot(agent, pp.x, pp.z);
      agent.group.position.x = spot.x;
      agent.group.position.z = spot.z;
      agent.popTimer = 0.28;
    }
    agent.activeMode = 'play_stand';

    const hearts = Math.max(1, Math.floor(Number(options?.hearts) || 3));
    agent.miniGame = {
      type,
      phase: 'play',
      elapsed: 0,
      hearts,
      maxHearts: hearts,
      defeated: false,
      defeatTimer: 0,
      hurtTimer: 0,
      caught: false,
      home,
      sword: null,
      strafeDir: agent.idx % 2 === 0 ? 1 : -1,
      strafeT: 1.2 + (agent.idx % 5) * 0.3,
      swing: 0,
      swingCd: 0.9,
      heading: agent.yaw,
      headingT: 0,
      fleeSign: agent.idx % 2 === 0 ? 1 : -1,
      throwTimer: 0,
      lastRps: null,
      emoteId: options?.emoteId || 'kpop_gangnam',
      moveSpeedNow: 0,
    };
    agent.hopTimer = 0.65;
    agent.waveTimer = 0;

    if (type === 'spar') {
      this._attachFoamSword(agent);
      this._setAgentBubble(agent, `⚔️ ${agent.spec.name}：泡棉劍友誼比武`, `來過招吧！${this._heartText(agent.miniGame)}`, 3.2);
    } else if (type === 'tag') {
      this._setAgentBubble(agent, `🏃 ${agent.spec.name}：鬼抓人`, '來抓我呀～抓不到抓不到！', 3.0);
    } else if (type === 'dance_pk') {
      this._setAgentBubble(agent, `💃 ${agent.spec.name}：合跳 PK`, '音樂下～跟上節拍一起跳！', 3.0);
    } else {
      this._setAgentBubble(agent, `✊ ${agent.spec.name}：猜拳大對決`, '三戰兩勝！剪刀、石頭、布～', 3.0);
    }
    return {
      id: agent.spec.id,
      empId: agent.spec.empId,
      name: agent.spec.name,
      gameType: type,
      hearts,
      maxHearts: hearts,
    };
  }

  _heartText(mg) {
    return '❤️'.repeat(Math.max(0, mg.hearts)) + '🖤'.repeat(Math.max(0, mg.maxHearts - mg.hearts));
  }

  getAgentMiniGameState(agentId) {
    const agent = this._resolveAgent(agentId);
    const mg = agent?.miniGame;
    if (!mg) return { active: false };
    const pp = this._lastPlayerPos;
    return {
      active: true,
      gameType: mg.type,
      phase: mg.phase,
      elapsed: mg.elapsed,
      hearts: mg.hearts,
      maxHearts: mg.maxHearts,
      defeated: mg.defeated,
      caught: mg.caught,
      lastRps: mg.lastRps,
      dist: pp ? Math.hypot(agent.group.position.x - pp.x, agent.group.position.z - pp.z) : null,
      x: agent.group.position.x,
      z: agent.group.position.z,
    };
  }

  /** 猜拳：同事／路人出拳（隨機或指定），開心跳起並冒出巨型手勢氣泡。回傳 { choice, emoji, label }。 */
  agentThrowRps(agentId, forcedChoice = null) {
    const agent = this._resolveAgent(agentId);
    const mg = agent?.miniGame;
    if (!mg || mg.type !== 'rps') return null;
    const table = {
      scissors: { emoji: '✌️', label: '剪刀' },
      rock: { emoji: '✊', label: '石頭' },
      paper: { emoji: '🖐️', label: '布' },
    };
    const alias = { '✌️': 'scissors', '✊': 'rock', '🖐️': 'paper' };
    const keys = Object.keys(table);
    let choice = alias[forcedChoice] || forcedChoice;
    if (!table[choice]) choice = keys[Math.floor(Math.random() * keys.length)];
    mg.lastRps = choice;
    mg.throwTimer = 1.7;
    agent.hopTimer = 0.65;
    const t = table[choice];
    this._setAgentBubble(agent, `${t.emoji} ${t.label}！`, `${t.emoji}${t.emoji}${t.emoji}`, 2.2);
    return { choice, emoji: t.emoji, label: t.label };
  }

  /** 結束小遊戲：收起泡棉劍，平滑走回原本工位或巡邏路線（immediate=true 直接歸位）。 */
  stopAgentMiniGame(agentId, options = {}) {
    const agent = this._resolveAgent(agentId);
    const mg = agent?.miniGame;
    if (!mg) return false;
    this._removeFoamSword(agent);
    if (!options?.silent) {
      this._setAgentBubble(agent, `🎉 ${agent.spec.name}`, '好好玩～下次再一起玩！', 2.4);
    } else {
      this._proxBubbles.delete(agent.spec.id);
    }
    const home = mg.home;
    if (home.resume) {
      this._finishMiniGame(agent, false);
      return true;
    }
    const p = agent.group.position;
    const close = Math.hypot(home.x - p.x, home.z - p.z) < 0.15;
    if (options?.immediate || close || !this._isPathClear(agent, p.x, p.z, home.x, home.z)) {
      this._finishMiniGame(agent, true);
      return true;
    }
    mg.phase = 'return';
    return true;
  }

  _finishMiniGame(agent, snapHome) {
    const mg = agent.miniGame;
    if (!mg) return;
    const home = mg.home;
    agent.activeMode = home.mode;
    agent.miniGame = null;
    if (!home.resume || snapHome) {
      if (snapHome || !home.resume) {
        agent.group.position.x = home.x;
        agent.group.position.z = home.z;
        if (agent.isOutdoor) agent.group.position.y = getOutdoorGroundY(home.x, home.z);
        else agent.group.position.y = Number.isFinite(home.y) ? home.y : this.floorY;
        agent.yaw = home.yaw;
        agent.baseYaw = home.yaw;
        agent.group.rotation.y = home.yaw;
      }
    }
    agent.pauseTimer = Math.min(agent.pauseTimer || 0, 0.4);
    agent.proxCooldown = 6;
    agent.popTimer = 0.28;
  }

  /**
   * 玩家對任何一位同仁或路人揮泡棉劍：立刻歡樂彈跳（碰撞保護、絕不穿牆）並冒出回應氣泡；
   * 已在 'spar' 比武中則扣愛心。回傳 { hit, remainingHearts, defeated, x, y, z, name }。
   */
  bonkAgentWithFoamSword(agentId, dirX, dirZ, damageHearts = 1) {
    const agent = this._resolveAgent(agentId);
    if (!agent || agent._claimedHidden) return { hit: false, remainingHearts: null, defeated: false };
    let dx = Number(dirX) || 0;
    let dz = Number(dirZ) || 0;
    const len = Math.hypot(dx, dz);
    if (len < 1e-4) {
      dx = 0;
      dz = 1;
    } else {
      dx /= len;
      dz /= len;
    }
    const mg = agent.miniGame || null;
    const p = agent.group.position;
    const kb = mg && mg.type === 'tag' ? 0.3 : 0.55;
    const target = this._probeMove(agent, dx * kb, dz * kb);
    const modeNow = agent.activeMode || agent.spec.mode;
    const keepHome = !mg && !(modeNow === 'walk' && agent.waypoints) && !agent.returningToSeat;
    agent._bonk = {
      phase: 'out',
      t: 0,
      fromX: p.x,
      fromZ: p.z,
      toX: target.x,
      toZ: target.z,
      homeX: keepHome ? p.x : null,
      homeZ: keepHome ? p.z : null,
    };
    agent.hopTimer = 0.65;
    agent.popTimer = 0.28;
    if (!mg) {
      agent.waveTimer = 1.1;
      agent.greetTargetYaw = Math.atan2(-dx, -dz);
      agent.proxActiveTimer = 1.8;
      agent.peerTimer = 0;
      agent.peerPartner = null;
    }

    let remaining = null;
    let defeated = false;
    if (mg && mg.type === 'spar') {
      if (!mg.defeated) {
        mg.hearts = Math.max(0, mg.hearts - Math.max(1, Math.floor(Number(damageHearts) || 1)));
        mg.hurtTimer = 0.45;
        if (mg.hearts <= 0) {
          mg.defeated = true;
          mg.defeatTimer = 0;
          this._setAgentBubble(agent, `😵 ${agent.spec.name}`, `我輸啦～${this._heartText(mg)}`, 3.0);
        } else {
          this._setAgentBubble(agent, `⚔️ ${agent.spec.name}`, `哎呀！${this._heartText(mg)}`, 2.0);
        }
      }
      remaining = mg.hearts;
      defeated = mg.defeated;
    } else {
      if (mg && mg.type === 'tag') mg.caught = true;
      const lines = [
        '哇！吃我一記閃避～點我可以正式比武喔！',
        '哎呀被打到啦！要不要來場泡棉劍比武？',
        '你偷襲我！哈哈～點我選單一起玩遊戲吧！',
        '軟綿綿一點都不痛！想玩比武、鬼抓人或猜拳都行喔～',
      ];
      const line = lines[Math.floor(Math.random() * lines.length)];
      this._setAgentBubble(agent, `💥 ${agent.spec.name}`, line, 2.8);
    }
    return {
      hit: true,
      remainingHearts: remaining,
      defeated,
      x: p.x,
      y: p.y + 0.9,
      z: p.z,
      name: agent.spec.name,
      id: agent.spec.id,
      empId: agent.spec.empId,
      isOutdoor: Boolean(agent.isOutdoor),
    };
  }

  _updateBonk(agent, dt) {
    const b = agent._bonk;
    if (!b) return;
    const p = agent.group.position;
    b.t += dt;
    if (b.phase === 'out') {
      const k = Math.min(1, b.t / 0.22);
      const e = 1 - (1 - k) * (1 - k);
      p.x = b.fromX + (b.toX - b.fromX) * e;
      p.z = b.fromZ + (b.toZ - b.fromZ) * e;
      if (k >= 1) {
        if (b.homeX === null) {
          agent._bonk = null;
        } else {
          b.phase = 'hold';
          b.t = 0;
        }
      }
    } else if (b.phase === 'hold') {
      if (b.t >= 0.55) {
        b.phase = 'back';
        b.t = 0;
        b.fromX = p.x;
        b.fromZ = p.z;
      }
    } else if (b.phase === 'back') {
      const k = Math.min(1, b.t / 0.6);
      const e = k * k * (3 - 2 * k);
      p.x = b.fromX + (b.homeX - b.fromX) * e;
      p.z = b.fromZ + (b.homeZ - b.fromZ) * e;
      if (k >= 1) agent._bonk = null;
    }
  }

  // ---------- 小遊戲逐幀更新 ----------
  _updateMiniGameAgent(agent, dt, elapsed, pp) {
    const mg = agent.miniGame;
    const { rig } = agent;
    mg.elapsed += dt;
    if (mg.hurtTimer > 0) mg.hurtTimer = Math.max(0, mg.hurtTimer - dt);
    if (mg.throwTimer > 0) mg.throwTimer = Math.max(0, mg.throwTimer - dt);
    if (mg.swing > 0) mg.swing = Math.max(0, mg.swing - dt);
    if (mg.defeated) mg.defeatTimer += dt;

    const p = agent.group.position;
    const px = pp ? pp.x : p.x;
    const pz = pp ? pp.z : p.z + 1;
    const toX = px - p.x;
    const toZ = pz - p.z;
    const dist = Math.max(1e-3, Math.hypot(toX, toZ));
    const nx = toX / dist;
    const nz = toZ / dist;
    const faceYaw = Math.atan2(toX, toZ);
    let moving = false;
    let moveSpeed = 0;

    if (mg.phase === 'return') {
      const hx = mg.home.x - p.x;
      const hz = mg.home.z - p.z;
      const hd = Math.hypot(hx, hz);
      if (hd < 0.15) {
        this._finishMiniGame(agent, true);
        return;
      }
      const step = Math.min(hd, 2.3 * dt);
      const moved = this._moveAgentSafely(agent, (hx / hd) * step, (hz / hd) * step, dt);
      if (moved < step * 0.2) {
        this._finishMiniGame(agent, true);
        return;
      }
      agent.yaw += normalizeAngleDelta(agent.yaw, Math.atan2(hx, hz)) * Math.min(1, dt * 10);
      moving = true;
      moveSpeed = 2.3;
    } else if (mg.type === 'spar') {
      agent.yaw += normalizeAngleDelta(agent.yaw, faceYaw) * Math.min(1, dt * 9);
      if (!mg.defeated) {
        mg.strafeT -= dt;
        if (mg.strafeT <= 0) {
          mg.strafeDir *= -1;
          mg.strafeT = 1.6 + Math.random() * 1.4;
        }
        let vx = 0;
        let vz = 0;
        if (dist > 1.75) {
          vx = nx * 2.7;
          vz = nz * 2.7;
        } else if (dist < 0.95) {
          vx = -nx * 1.9;
          vz = -nz * 1.9;
        } else {
          vx = nz * mg.strafeDir * 0.95;
          vz = -nx * mg.strafeDir * 0.95;
        }
        moveSpeed = Math.hypot(vx, vz);
        if (moveSpeed > 0.05) {
          const moved = this._moveAgentSafely(agent, vx * dt, vz * dt, dt);
          moving = moved > moveSpeed * dt * 0.25;
        }
        mg.swingCd -= dt;
        if (dist < 2.05 && mg.swingCd <= 0) {
          mg.swing = 0.38;
          mg.swingCd = 1.3 + Math.random() * 1.1;
        }
      }
    } else if (mg.type === 'tag') {
      if (mg.caught) {
        agent.yaw += normalizeAngleDelta(agent.yaw, faceYaw) * Math.min(1, dt * 8);
      } else {
        mg.headingT -= dt;
        if (mg.headingT <= 0) {
          mg.headingT = 0.14;
          const base = Math.atan2(-nx, -nz);
          const probe = agent.isOutdoor ? 1.1 : 0.85;
          const offs = [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.4, -2.4];
          let chosen = null;
          for (const o of offs) {
            const ang = base + o * mg.fleeSign;
            const tx = p.x + Math.sin(ang) * probe;
            const tz = p.z + Math.cos(ang) * probe;
            const r = this._probeMove(agent, Math.sin(ang) * probe, Math.cos(ang) * probe);
            if (Math.hypot(r.x - tx, r.z - tz) < 0.18) {
              chosen = ang;
              if (o !== 0) mg.fleeSign = o > 0 ? mg.fleeSign : mg.fleeSign;
              break;
            }
          }
          if (chosen === null) {
            mg.fleeSign *= -1;
            chosen = base + Math.PI * 0.5 * mg.fleeSign;
          }
          mg.heading = chosen;
        }
        agent.yaw += normalizeAngleDelta(agent.yaw, mg.heading) * Math.min(1, dt * 9);
        const runBase = agent.isOutdoor ? 4.6 : 3.5;
        const speed = dist > 14 ? 0 : dist > 8 ? runBase * 0.4 : runBase;
        if (speed > 0) {
          const moved = this._moveAgentSafely(agent, Math.sin(mg.heading) * speed * dt, Math.cos(mg.heading) * speed * dt, dt);
          moving = moved > speed * dt * 0.2;
          moveSpeed = speed;
        }
        if (dist <= 1.55) {
          mg.caught = true;
          agent.hopTimer = 0.65;
          this._setAgentBubble(agent, `🎉 ${agent.spec.name}`, '哎呀～被你抓到啦！', 2.6);
        }
      }
    } else if (mg.type === 'dance_pk') {
      agent.yaw += normalizeAngleDelta(agent.yaw, faceYaw) * Math.min(1, dt * 8);
      let vx = 0;
      let vz = 0;
      if (dist > 2.7) {
        vx = nx * 2.2;
        vz = nz * 2.2;
      } else if (dist < 1.05) {
        vx = -nx * 1.4;
        vz = -nz * 1.4;
      }
      moveSpeed = Math.hypot(vx, vz);
      if (moveSpeed > 0.05) {
        const moved = this._moveAgentSafely(agent, vx * dt, vz * dt, dt);
        moving = moved > moveSpeed * dt * 0.25;
      }
    } else if (mg.type === 'rps') {
      agent.yaw += normalizeAngleDelta(agent.yaw, faceYaw) * Math.min(1, dt * 9);
      if (dist > 2.9) {
        moveSpeed = 2.2;
        const moved = this._moveAgentSafely(agent, nx * moveSpeed * dt, nz * moveSpeed * dt, dt);
        moving = moved > moveSpeed * dt * 0.25;
      }
    }

    agent.group.rotation.y = agent.yaw;
    mg.moveSpeedNow = moveSpeed;
    this._poseMiniGame(agent, mg, moving, moveSpeed, dt, elapsed);
    void rig;
  }

  _poseMiniGame(agent, mg, moving, moveSpeed, dt, elapsed) {
    const rig = agent.rig;
    const isTag = mg.type === 'tag';
    if (moving) agent.walkPhase += dt * (isTag ? 13.0 : 9.0);
    const s = Math.sin(agent.walkPhase);
    const c = Math.cos(agent.walkPhase);
    const hopK = mg.type === 'rps' ? 1.7 : 1.0;
    const hopOffset = agent.hopTimer > 0 ? Math.sin((agent.hopTimer / 0.65) * Math.PI) * 0.085 * hopK : 0;
    const t = elapsed + agent.idlePhase;

    // 基礎步態
    rig.pelvisPivot.position.y = 0.44 + (moving ? Math.abs(c) * (isTag ? 0.06 : 0.04) : 0) + hopOffset;
    rig.torsoPivot.rotation.set(moving && isTag ? 0.2 : 0.05, moving ? s * 0.07 : 0, moving ? s * 0.04 : 0);
    rig.headPivot.rotation.set(0.02, 0, 0);
    rig.leftLeg.hipPivot.rotation.set(moving ? s * 0.62 : 0.04, 0, 0);
    rig.rightLeg.hipPivot.rotation.set(moving ? -s * 0.62 : -0.04, 0, 0);
    rig.leftLeg.kneePivot.rotation.x = moving ? Math.max(0, -c * 0.55) : 0;
    rig.rightLeg.kneePivot.rotation.x = moving ? Math.max(0, c * 0.55) : 0;
    rig.leftArm.shoulderPivot.rotation.set(moving ? -s * 0.6 : 0, 0, 0);
    rig.rightArm.shoulderPivot.rotation.set(moving ? s * 0.6 : 0, 0, 0);
    rig.leftArm.elbowPivot.rotation.set(moving ? -0.3 : -0.12, 0, 0);
    rig.rightArm.elbowPivot.rotation.set(moving ? -0.3 : -0.12, 0, 0);

    if (mg.phase === 'return') return;

    if (mg.type === 'spar') {
      if (mg.defeated) {
        // 被打倒：頭暈轉圈，雙手舉高投降
        rig.torsoPivot.rotation.z = Math.sin(t * 9) * 0.2;
        rig.headPivot.rotation.set(0.1, Math.sin(t * 7) * 0.5, Math.sin(t * 9) * 0.2);
        rig.leftArm.shoulderPivot.rotation.set(-2.6, 0, -0.35);
        rig.rightArm.shoulderPivot.rotation.set(-2.6, 0, 0.35);
        rig.leftArm.elbowPivot.rotation.x = -0.2;
        rig.rightArm.elbowPivot.rotation.x = -0.2;
        rig.leftLeg.hipPivot.rotation.z = -0.2;
        rig.rightLeg.hipPivot.rotation.z = 0.2;
        return;
      }
      // 持劍備戰姿勢
      rig.leftArm.shoulderPivot.rotation.set(-0.7, 0, -0.3);
      rig.leftArm.elbowPivot.rotation.x = -1.0;
      rig.rightArm.shoulderPivot.rotation.set(-1.25 + Math.sin(t * 4) * 0.06, 0, 0.1);
      rig.rightArm.elbowPivot.rotation.x = -0.9;
      if (!moving) {
        rig.leftLeg.hipPivot.rotation.x = -0.28;
        rig.rightLeg.hipPivot.rotation.x = 0.22;
        rig.leftLeg.kneePivot.rotation.x = 0.2;
        rig.rightLeg.kneePivot.rotation.x = 0.12;
      }
      if (mg.swing > 0) {
        const p = 1 - mg.swing / 0.38;
        const curve = Math.sin(p * Math.PI);
        rig.rightArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(-2.3, -0.5, p);
        rig.rightArm.shoulderPivot.rotation.y = THREE.MathUtils.lerp(0.5, -0.6, p);
        rig.rightArm.shoulderPivot.rotation.z = 0.2 * curve;
        rig.torsoPivot.rotation.y = (0.5 - p) * 0.5 * curve;
      }
      if (mg.hurtTimer > 0) {
        rig.torsoPivot.rotation.x = -0.25;
        rig.headPivot.rotation.x = -0.25;
      }
    } else if (mg.type === 'tag') {
      if (mg.caught) {
        rig.leftArm.shoulderPivot.rotation.set(-2.6 + Math.sin(t * 10) * 0.2, 0, -0.3);
        rig.rightArm.shoulderPivot.rotation.set(-2.6 - Math.sin(t * 10) * 0.2, 0, 0.3);
        rig.leftArm.elbowPivot.rotation.x = -0.2;
        rig.rightArm.elbowPivot.rotation.x = -0.2;
      } else if (moving) {
        rig.leftArm.shoulderPivot.rotation.x = -s * 0.95;
        rig.rightArm.shoulderPivot.rotation.x = s * 0.95;
        rig.leftArm.elbowPivot.rotation.x = -0.9;
        rig.rightArm.elbowPivot.rotation.x = -0.9;
      }
    } else if (mg.type === 'dance_pk') {
      const ds = this._danceSync;
      const emote = ds ? ds.emoteId : mg.emoteId;
      const bp = ds && Number.isFinite(ds.beatPhase) ? ds.beatPhase : mg.elapsed * 2.0;
      if (!moving) this._applyDancePose(rig, emote, bp, false, false);
    } else if (mg.type === 'rps') {
      if (mg.throwTimer > 0) {
        rig.rightArm.shoulderPivot.rotation.set(-1.55, 0, 0.1);
        rig.rightArm.elbowPivot.rotation.x = -0.15;
        rig.leftArm.shoulderPivot.rotation.set(-0.3, 0, -0.2);
        rig.headPivot.rotation.x = -0.12;
      } else {
        // 握拳上下搖：剪刀、石頭、布～
        const pump = Math.sin(t * 7.0);
        rig.rightArm.shoulderPivot.rotation.set(-1.3 + pump * 0.4, 0, 0.12);
        rig.rightArm.elbowPivot.rotation.x = -1.2 + pump * 0.3;
        rig.leftArm.shoulderPivot.rotation.set(-0.35, 0, -0.2);
        rig.leftArm.elbowPivot.rotation.x = -0.4;
      }
    }
  }

  // ---------- K-Pop 全身伴舞 ----------
  _updateDancingAgent(agent, dt, elapsed, ds) {
    const p = agent.group.position;
    const faceYaw = Math.atan2(ds.x - p.x, ds.z - p.z);
    agent.yaw += normalizeAngleDelta(agent.yaw, faceYaw) * Math.min(1, dt * 8);
    agent.group.rotation.y = agent.yaw;
    const modeNow = agent.activeMode || agent.spec.mode;
    const isSeated = modeNow === 'sit_type' || modeNow === 'sit_chat';
    const deepSofa = modeNow === 'sit_chat' && (agent.activeRoomId || agent.spec.roomId) === '2C_BAR_LOUNGE';
    this._applyDancePose(agent.rig, ds.emoteId, ds.beatPhase + (agent.idx % 3) * 0, isSeated, deepSofa);
  }

  /**
   * 依舞步與拍點直接設定整副骨架（手臂、雙腿、腰、頭），全員吃同一個 beatPhase 才會跳得整齊。
   * emoteId：kpop_gangnam 江南騎馬舞（雙手交疊抖腕＋甩繩）、kpop_apt APT. 交叉手疊樓梯、kpop_idol 偶像雙臂鎖舞。
   */
  _applyDancePose(rig, emoteId, beatPhase, seated, deepSofa) {
    const bp = Number.isFinite(beatPhase) ? beatPhase : 0;
    const w = Math.PI * 2 * bp;
    const a = Math.sin(Math.PI * bp); // 兩拍一循環：左右輪流
    const b = Math.abs(a); // 每拍彈一次
    const aL = Math.max(0, a);
    const aR = Math.max(0, -a);
    const L = rig.leftArm;
    const R = rig.rightArm;
    const LL = rig.leftLeg;
    const RL = rig.rightLeg;
    const setArm = (arm, sx, sy, sz, ex) => {
      arm.shoulderPivot.rotation.set(sx, sy, sz);
      arm.elbowPivot.rotation.set(ex, 0, 0);
    };
    const setLeg = (leg, hx, hz, kx) => {
      leg.hipPivot.rotation.set(hx, 0, hz);
      leg.kneePivot.rotation.set(kx, 0, 0);
    };
    const seatedLegs = () => {
      if (deepSofa) {
        rig.pelvisPivot.position.y = 0.47;
        setLeg(LL, -1.46, 0, 0.3);
        setLeg(RL, -1.46, 0, 0.3);
      } else {
        rig.pelvisPivot.position.y = 0.49;
        setLeg(LL, -1.16, 0, 1.16);
        setLeg(RL, -1.16, 0, 1.16);
      }
    };

    if (emoteId === 'kpop_apt') {
      // APT. 交叉手疊樓梯：前臂交叉在胸前，一拍換一隻手疊到上面，腰左右扭
      setArm(L, -1.0 - 0.85 * aL, 0, 0.55 - 0.2 * aL, -1.6 + 0.5 * aL);
      setArm(R, -1.0 - 0.85 * aR, 0, -0.55 + 0.2 * aR, -1.6 + 0.5 * aR);
      rig.torsoPivot.rotation.set(0.06 + b * 0.08, a * 0.24, -a * 0.06);
      rig.headPivot.rotation.set(b * 0.1, -a * 0.2, a * 0.06);
      if (seated) {
        seatedLegs();
      } else {
        rig.pelvisPivot.position.y = 0.44 - 0.03 + b * 0.05;
        setLeg(LL, -0.14 - 0.14 * b, -0.1 - 0.12 * aR, 0.28 + 0.26 * b);
        setLeg(RL, -0.14 - 0.14 * b, 0.1 + 0.12 * aL, 0.28 + 0.26 * b);
      }
      return;
    }

    if (emoteId === 'kpop_idol') {
      // 偶像雙臂鎖舞：四拍一輪，每拍定格一個手臂造型
      const poses = [
        [-2.9, -0.55, -0.2, -2.9, 0.55, -0.2], // 雙臂高舉成 V
        [-1.1, 0.7, -1.9, -1.1, -0.7, -1.9], // 雙臂交叉護胸
        [-0.1, -1.45, -0.1, -0.1, 1.45, -0.1], // 雙臂向外張開
        [-2.9, -0.2, -0.15, -0.2, 0.5, -1.6], // 左手上指、右手叉腰
      ];
      const idxNow = ((Math.floor(bp) % 4) + 4) % 4;
      const idxPrev = (idxNow + 3) % 4;
      const f = Math.min(1, (bp - Math.floor(bp)) * 3.5);
      const k = f * f * (3 - 2 * f);
      const pose = poses[idxNow].map((v, i) => poses[idxPrev][i] + (v - poses[idxPrev][i]) * k);
      setArm(L, pose[0], 0, pose[1], pose[2]);
      setArm(R, pose[3], 0, pose[4], pose[5]);
      rig.torsoPivot.rotation.set(0.04, ((idxNow % 2) * 2 - 1) * 0.18 * k, 0);
      rig.headPivot.rotation.set(-0.04 + b * 0.05, ((idxNow % 2) * 2 - 1) * -0.25, 0);
      if (seated) {
        seatedLegs();
      } else {
        const wide = idxNow === 2 ? 0.16 : 0.07;
        rig.pelvisPivot.position.y = 0.44 - 0.02 + b * 0.04;
        setLeg(LL, -0.08, -wide, 0.18 + 0.3 * b);
        setLeg(RL, -0.08, wide, 0.18 + 0.3 * b);
      }
      return;
    }

    // 預設與 kpop_gangnam：江南騎馬舞（八拍一輪，前六拍策馬、後兩拍甩繩）
    const step = Math.floor(((bp % 8) + 8) % 8);
    const lasso = step >= 6;
    const wrist = Math.sin(w * 4) * 0.14;
    if (lasso) {
      setArm(R, -2.9, Math.cos(w * 2) * 0.5, 0.35 + Math.sin(w * 2) * 0.5, -0.25);
      setArm(L, -0.95, 0, 0.3, -1.25);
    } else {
      setArm(L, -0.95, wrist * 0.5, 0.38, -1.25 + wrist);
      setArm(R, -0.95, -wrist * 0.5, -0.38, -1.25 - wrist);
    }
    rig.torsoPivot.rotation.set(0.12 + b * 0.05, a * 0.14, 0);
    rig.headPivot.rotation.set(-0.06 + b * 0.06, -a * 0.1, 0);
    if (seated) {
      seatedLegs();
    } else {
      rig.pelvisPivot.position.y = 0.44 - 0.04 + b * 0.07;
      setLeg(LL, -0.45 - 0.5 * aL, -0.16, 0.55 + 0.55 * aL);
      setLeg(RL, -0.45 - 0.5 * aR, 0.16, 0.55 + 0.55 * aR);
    }
  }

  renderBubbles(camera, viewportW, viewportH, showInCurrentView = true) {
    if (!this.bubblesLayer) return;
    if (!this.visible || !showInCurrentView) {
      for (const el of this._bubbleElements.values()) {
        el.style.display = 'none';
      }
      return;
    }

    const activeIds = new Set();
    const placedRects = [];

    if (this.hoveredAgent && !this._proxBubbles.has(this.hoveredAgent.spec.id)) {
      const a = this.hoveredAgent;
      const gTag = a.spec.gender === 'f' ? '♀ 女' : '♂ 男';
      activeIds.add(`hover_${a.spec.id}`);
      this._placeBubbleElement(
        `hover_${a.spec.id}`,
        a,
        camera,
        viewportW,
        viewportH,
        'hover',
        `${a.spec.name} ${a.spec.englishName} · ${gTag}`,
        `${a.spec.deptName} · ${this.formatOutfitLabel(a.spec)}`,
        placedRects
      );
    }

    const orderedBubbles = Array.from(this._proxBubbles.entries())
      .map(([id, b]) => ({ id, b, dist: camera.position.distanceTo(b.agent.group.position) }))
      .sort((x, y) => (x.b.kind === 'peer' ? -1 : 1) * 0.2 + (x.dist - y.dist));

    for (const { id, b, dist } of orderedBubbles) {
      if (b.kind === 'peer' && dist > 15.0) continue;
      if (b.kind === 'player' && dist > (b.agent.isOutdoor ? 10.5 : 6.8)) continue;

      activeIds.add(id);
      const gTag = b.agent.spec.gender === 'f' ? '♀' : '♂';
      const header =
        b.header ||
        (b.kind === 'peer'
          ? `💬 ${b.agent.spec.name}${gTag} ↔ ${b.partnerName}`
          : `👋 ${b.agent.spec.name}${gTag}（${b.agent.spec.englishName}）· ${b.agent.spec.deptName}`);
      this._placeBubbleElement(id, b.agent, camera, viewportW, viewportH, b.kind, header, b.text, placedRects);
    }

    for (const [key, el] of this._bubbleElements.entries()) {
      if (!activeIds.has(key)) {
        el.remove();
        this._bubbleElements.delete(key);
      }
    }
  }

  _placeBubbleElement(key, agent, camera, vw, vh, kind, title, body, placedRects = []) {
    const isHeart = this.characterStyle === CHARACTER_STYLES.HEART_ISLAND;
    let el = this._bubbleElements.get(key);
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.className = `person-float-bubble is-${kind}${isHeart ? ' is-heart-island' : ''}`;
      if (isHeart) {
        const badge = getHeartIslandDeptBadge({ ...agent.spec, isOutdoor: agent.isOutdoor });
        el.innerHTML = `<span class="pfb-hi-badge" style="background:${badge.bg};color:${badge.fg}">${badge.char}</span><span class="pfb-hi-copy"><span class="pfb-head"></span><span class="pfb-body"></span></span>`;
      } else {
        el.innerHTML = `<span class="pfb-head"></span><span class="pfb-body"></span>`;
      }
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onBubblePersonClick?.(agent);
      });
      this.bubblesLayer.appendChild(el);
      this._bubbleElements.set(key, el);
    }

    el.className = `person-float-bubble is-${kind}${isHeart ? ' is-heart-island' : ''}`;
    const headEl = el.querySelector('.pfb-head');
    const bodyEl = el.querySelector('.pfb-body');
    if (headEl && headEl.textContent !== title) headEl.textContent = title;
    if (bodyEl && bodyEl.textContent !== body) bodyEl.textContent = body;

    // 貼合 2.5 頭身高度（頭頂約 1.45m）
    const headOffsetY = (agent.activeMode || agent.spec.mode).startsWith('sit') ? 1.54 : 1.62;
    this._projVec.set(
      agent.group.position.x,
      agent.group.position.y + headOffsetY,
      agent.group.position.z
    );
    this._projVec.project(camera);

    if (this._projVec.z > 1 || this._projVec.z < -1) {
      el.style.display = 'none';
      return;
    }

    const rawSx = (this._projVec.x * 0.5 + 0.5) * vw;
    let sy = (-this._projVec.y * 0.5 + 0.5) * vh;

    if (rawSx < 36 || rawSx > vw - 36 || sy < 84 || sy > vh - 86) {
      el.style.display = 'none';
      return;
    }

    const halfBubbleW = vw <= 820 ? 112 : 136;
    const sx = THREE.MathUtils.clamp(rawSx, halfBubbleW + 10, vw - halfBubbleW - 10);

    for (let iter = 0; iter < 3; iter += 1) {
      const conflict = placedRects.find((r) => Math.abs(sx - r.sx) < 228 && Math.abs(sy - r.sy) < 68);
      if (!conflict) break;
      sy = conflict.sy - 72;
    }

    if (sy < 82) {
      el.style.display = 'none';
      return;
    }

    placedRects.push({ sx, sy });
    el.style.display = 'flex';
    el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -100%)`;
  }
}
