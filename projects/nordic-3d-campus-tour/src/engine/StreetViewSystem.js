import * as THREE from 'three';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { VIEW_MODES } from './constants.js';

// v9.2 P3：掛載 three-mesh-bvh 空間加速樹與微秒級射線相交
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

export const WORLD_SCALE_XY = 1.0;
const _sc = (v) => Math.round(v * WORLD_SCALE_XY * 1000) / 1000;
const _scaleNode = (n) => ({ ...n, x: _sc(n.x), z: _sc(n.z) });
const _scaleBox = (b) => ({
  ...b,
  minX: _sc(b.minX),
  maxX: _sc(b.maxX),
  minZ: _sc(b.minZ),
  maxZ: _sc(b.maxZ),
});

/**
 * 5F 室內與 1F 北歐示範園區方圓 100 公尺 Google Maps 實景街景節點圖（Panorama / Waypoint Graph，v6.3 等比 1.5×）
 * 每個節點與相鄰節點形成真實可通行街景網路，自動在鏡頭前方地板投影經典白色大箭頭（Chevrons）。
 */
export const STREET_NODES_5F = [
  { id: '5f_2c_entry', label: '2C 迎賓交誼大廳', x: -17.2, z: 14.0, next: ['5f_2c_lounge', '5f_2c_mtg'] },
  { id: '5f_2c_lounge', label: '2C 鼠尾草沙發區', x: -16.0, z: 11.4, next: ['5f_2c_entry', '5f_2c_bar'] },
  { id: '5f_2c_bar', label: '2C 北歐咖啡吧台', x: -16.0, z: 6.2, next: ['5f_2c_lounge', '5f_2c_showroom'] },
  { id: '5f_2c_showroom', label: '2C Wi-Fi 7 展示廳前', x: -18.5, z: 5.5, next: ['5f_2c_bar', '5f_2c_door'] },
  { id: '5f_2c_mtg', label: '2C 12人大型會議室', x: -21.0, z: 14.0, next: ['5f_2c_entry'] },
  { id: '5f_2c_door', label: '2C 入口門廳', x: -21.8, z: 5.2, next: ['5f_2c_showroom', '5f_corr_w1', '5f_2d_east'] },
  { id: '5f_corr_w1', label: '西翼主走廊（往梯廳／2C／2F）', x: -21.8, z: -1.7, next: ['5f_2c_door', '5f_west_elev', '5f_2f_entry', '5f_corr_w2'] },
  { id: '5f_west_elev', label: '西翼客梯廳（可搭電梯下 1F 戶外）', x: -12.5, z: -1.7, next: ['5f_corr_w1', '5f_core_nw'] },
  { id: '5f_core_nw', label: '西翼客梯北通道', x: -12.5, z: -10.0, next: ['5f_west_elev', '5f_core_n'] },
  { id: '5f_core_n', label: '中央客梯連廊（貫通東西翼）', x: 0.8, z: -10.0, next: ['5f_core_nw', '5f_core_ne', '5f_atrium_balcony'] },
  { id: '5f_atrium_balcony', label: '5F 中央挑空中庭弧形觀景欄杆', x: -1.15, z: -5.55, next: ['5f_core_n'] },
  { id: '5f_core_ne', label: '東翼客梯北通道', x: 14.2, z: -10.0, next: ['5f_core_n', '5f_east_elev'] },
  { id: '5f_east_elev', label: '東翼客梯廳（可搭電梯下 1F 戶外）', x: 14.2, z: -1.7, next: ['5f_core_ne', '5f_corr_e1'] },
  { id: '5f_corr_w2', label: '西翼主走廊（2D／2E 交叉口）', x: -33.8, z: -1.7, next: ['5f_corr_w1', '5f_2d_sales', '5f_2e_entry', '5f_corr_w3'] },
  { id: '5f_corr_w3', label: '西翼主走廊西段', x: -43.0, z: -1.6, next: ['5f_corr_w2', '5f_corr_w4'] },
  { id: '5f_corr_w4', label: '西翼走廊西端（通往西逃生梯）', x: -47.2, z: -1.6, next: ['5f_corr_w3'] },
  { id: '5f_2d_east', label: '2D 業務東側通道', x: -25.8, z: 5.5, next: ['5f_2c_door', '5f_2d_sales', '5f_2d_gm'] },
  { id: '5f_2d_sales', label: '2D 45° 斜排蜂巢業務區', x: -33.8, z: 5.6, next: ['5f_corr_w2', '5f_2d_east', '5f_2d_center'] },
  { id: '5f_2d_center', label: '2D 業務蜂巢島中心', x: -35.8, z: 10.6, next: ['5f_2d_sales', '5f_2d_gm', '5f_2d_fin', '5f_2d_exec'] },
  { id: '5f_2d_fin', label: '2D 管理部・財務部', x: -35.8, z: 13.4, next: ['5f_2d_center', '5f_2d_gm'] },
  { id: '5f_2d_gm', label: '2D 總經理室門廳', x: -28.7, z: 13.4, next: ['5f_2d_east', '5f_2d_center', '5f_2d_fin', '5f_2d_gm_door'] },
  { id: '5f_2d_gm_door', label: '2D 總經理室入口', x: -28.7, z: 15.35, next: ['5f_2d_gm', '5f_2d_gm_in'] },
  { id: '5f_2d_gm_in', label: '2D 總經理室（陳志明）', x: -26.8, z: 15.35, next: ['5f_2d_gm_door'] },
  { id: '5f_2d_exec', label: '2D 處長／VP 主管走廊', x: -43.2, z: 12.2, next: ['5f_2d_center'] },
  { id: '5f_2e_entry', label: '2E 軟體研發區入口', x: -33.8, z: -7.1, next: ['5f_corr_w2', '5f_2e_hub', '5f_2e_semi_door'] },
  { id: '5f_2e_hub', label: '2E 軟體研發中央走道', x: -33.8, z: -9.9, next: ['5f_2e_entry', '5f_2e_lead'] },
  { id: '5f_2e_lead', label: '2E 軟體研發核心（Alex 示範席）', x: -41.8, z: -9.9, next: ['5f_2e_hub', '5f_2e_rd_west', '5f_2e_lab_door'] },
  { id: '5f_2e_semi_door', label: '2E 玻璃磚會議室前', x: -40.4, z: -7.1, next: ['5f_2e_entry', '5f_2e_semi_in'] },
  { id: '5f_2e_semi_in', label: '2E 玻璃磚會議室入口', x: -40.4, z: -5.0, next: ['5f_2e_semi_door', '5f_2e_semi'] },
  { id: '5f_2e_semi', label: '2E 120cm 霧面玻璃磚會議室', x: -37.2, z: -5.0, next: ['5f_2e_semi_in'] },
  { id: '5f_2e_rd_west', label: '2E 軟體一部・二部西側', x: -46.2, z: -9.9, next: ['5f_2e_lead'] },
  { id: '5f_2e_lab_door', label: '2E S/W Lab 入口前', x: -41.0, z: -13.8, next: ['5f_2e_lead', '5f_2e_lab_in'] },
  { id: '5f_2e_lab_in', label: '2E S/W Lab 門廳', x: -41.0, z: -16.6, next: ['5f_2e_lab_door', '5f_2e_lab'] },
  { id: '5f_2e_lab', label: '2E S/W Lab 測試區', x: -37.0, z: -16.6, next: ['5f_2e_lab_in'] },
  { id: '5f_2f_entry', label: '2F PM 與資材部入口', x: -21.8, z: -6.2, next: ['5f_corr_w1', '5f_2f_pm'] },
  { id: '5f_2f_pm', label: '2F PM 專案管理部', x: -21.8, z: -9.8, next: ['5f_2f_entry', '5f_2f_mat', '5f_2f_hwlab_door'] },
  { id: '5f_2f_mat', label: '2F 資材部・運籌區', x: -17.2, z: -9.8, next: ['5f_2f_pm'] },
  { id: '5f_2f_hwlab_door', label: '2F H/W 射頻實驗室通道', x: -29.28, z: -9.8, next: ['5f_2f_pm', '5f_2f_hwlab_in'] },
  { id: '5f_2f_hwlab_in', label: '2F H/W 射頻實驗室入口', x: -29.28, z: -11.4, next: ['5f_2f_hwlab_door', '5f_2f_hwlab'] },
  { id: '5f_2f_hwlab', label: '2F H/W 射頻實驗室', x: -30.2, z: -14.2, next: ['5f_2f_hwlab_in'] },
  { id: '5f_corr_e1', label: '東翼主走廊（2G／2B 入口）', x: 23.4, z: -1.7, next: ['5f_east_elev', '5f_2g_entry', '5f_2b_res', '5f_corr_e2'] },
  { id: '5f_corr_e2', label: '東翼主走廊（2A 入口）', x: 32.0, z: -1.7, next: ['5f_corr_e1', '5f_2a_res'] },
  { id: '5f_2g_entry', label: '2G 智慧小產線入口', x: 23.4, z: -6.2, next: ['5f_corr_e1', '5f_2g_line'] },
  { id: '5f_2g_line', label: '2G 智慧小產線（26 席）', x: 23.4, z: -9.9, next: ['5f_2g_entry', '5f_2h_wh'] },
  { id: '5f_2h_wh', label: '2H 倉庫 A 倉（240cm 防火門）', x: 38.0, z: -9.9, next: ['5f_2g_line'] },
  { id: '5f_2b_res', label: '2B 未來擴充預留區', x: 22.8, z: 9.8, next: ['5f_corr_e1'] },
  { id: '5f_2a_res', label: '2A 東南落地窗預留區', x: 35.8, z: 9.8, next: ['5f_corr_e2'] },
].map(_scaleNode);

export const STREET_NODES_1F = [
  { id: '1f_b_entrance', label: 'B 棟正門廣場（創新大道 100 號）', x: 0.0, z: 32.0, next: ['1f_b_door', '1f_innovation_mid', '1f_monolith', '1f_shuttle'] },
  { id: '1f_b_door', label: 'B 棟 1F 玻璃自動門（搭電梯回 5F）', x: 0.0, z: 25.2, next: ['1f_b_entrance'] },
  { id: '1f_monolith', label: '北歐智慧科技園區入口石碑・園區導覽圖', x: -26.5, z: 38.5, next: ['1f_b_entrance', '1f_bikerack', '1f_innovation_mid'] },
  { id: '1f_bikerack', label: 'YouBike 2.0 示範園區站・往生態池', x: -46.0, z: 36.0, next: ['1f_monolith', '1f_sw_corner'] },
  { id: '1f_sw_corner', label: 'B 棟西南水岸廣場轉角', x: -54.2, z: 27.0, next: ['1f_bikerack', '1f_boardwalk_s', '1f_boardwalk_e'] },
  { id: '1f_boardwalk_s', label: '中央生態水池・親水木棧道', x: -67.0, z: 27.0, next: ['1f_sw_corner', '1f_clubhouse_711', '1f_innovation_w'] },
  { id: '1f_boardwalk_e', label: 'B 棟西畔水景觀景台', x: -54.2, z: 6.0, next: ['1f_sw_corner', '1f_nw_corner'] },
  { id: '1f_nw_corner', label: 'B 棟西北水岸轉角', x: -54.2, z: -29.5, next: ['1f_boardwalk_e', '1f_north_road_w'] },
  { id: '1f_clubhouse_711', label: 'D 棟會館 園區便利商店／北歐手沖咖啡館', x: -88.0, z: 24.0, next: ['1f_boardwalk_s', '1f_sculpture', '1f_west_arcade'] },
  { id: '1f_west_arcade', label: 'D 棟 1F 示範園區美食街（北歐輕食／暖心鍋物）', x: -103.5, z: 23.2, next: ['1f_clubhouse_711', '1f_sculpture'] },
  { id: '1f_sculpture', label: '園區運動會館・藝術雕塑水池', x: -107.5, z: 28.0, next: ['1f_clubhouse_711', '1f_west_arcade'] },
  { id: '1f_west_100m', label: 'D 棟西側創新大道林蔭廣場（西距 100m）', x: -124.0, z: 44.2, next: ['1f_innovation_w', '1f_south_west_park'] },
  { id: '1f_innovation_w', label: '創新大道（會館前綠底斑馬線）', x: -72.7, z: 44.2, next: ['1f_boardwalk_s', '1f_west_100m', '1f_innovation_mid', '1f_south_west_park'] },
  { id: '1f_innovation_mid', label: '創新大道（B 棟綠底斑馬線路口）', x: -10.5, z: 44.2, next: ['1f_b_entrance', '1f_monolith', '1f_innovation_w', '1f_innovation_e', '1f_south_park'] },
  { id: '1f_south_park', label: '創新大道南側林蔭公園・景觀木涼亭', x: -10.0, z: 72.0, next: ['1f_innovation_mid', '1f_south_west_park', '1f_south_plaza_100m', '1f_south_east_park'] },
  { id: '1f_south_west_park', label: '南側生態森林公園・西林蔭步道', x: -72.0, z: 76.5, next: ['1f_innovation_w', '1f_west_100m', '1f_south_park', '1f_south_plaza_100m'] },
  { id: '1f_south_plaza_100m', label: '南側森林公園圓形羅盤廣場（南距 82m）', x: -10.0, z: 104.0, next: ['1f_south_park', '1f_south_west_park', '1f_south_east_park', '1f_south_edge_100m'] },
  { id: '1f_south_edge_100m', label: '南側生態公園 100m 觀景平台（南距 100m）', x: -10.0, z: 121.5, next: ['1f_south_plaza_100m'] },
  { id: '1f_south_east_park', label: '南側生態森林公園・東林蔭步道', x: 76.0, z: 76.5, next: ['1f_south_park', '1f_south_plaza_100m', '1f_innovation_e', '1f_innovation_east_bend'] },
  { id: '1f_shuttle', label: '園區接駁車候車亭（往高鐵／高鐵示範站）', x: 25.0, z: 37.5, next: ['1f_b_entrance', '1f_innovation_e', '1f_parking_bc'] },
  { id: '1f_innovation_e', label: '創新大道（往 C 棟方向）', x: 46.0, z: 44.2, next: ['1f_innovation_mid', '1f_shuttle', '1f_parking_bc', '1f_c_front', '1f_south_east_park', '1f_innovation_east_bend'] },
  { id: '1f_parking_bc', label: 'B／C 棟 B1–B3 地下停車場入口・EVALUE', x: 61.5, z: 26.0, next: ['1f_shuttle', '1f_innovation_e', '1f_c_front', '1f_ne_corner'] },
  { id: '1f_ne_corner', label: 'B／C 棟間北向林蔭通道', x: 61.5, z: -29.5, next: ['1f_parking_bc', '1f_north_road_e'] },
  { id: '1f_c_front', label: 'C 棟前庭（創新大道 108 號）', x: 84.0, z: 34.0, next: ['1f_parking_bc', '1f_innovation_e', '1f_innovation_east_bend'] },
  { id: '1f_innovation_east_bend', label: '創新大道東段林蔭彎道（東距 100m・往東林街）', x: 112.0, z: 54.0, next: ['1f_c_front', '1f_innovation_e', '1f_south_east_park'] },
  { id: '1f_north_road_e', label: 'B 棟北側服務道（卸貨區）', x: 32.0, z: -29.5, next: ['1f_ne_corner', '1f_north_scooters'] },
  { id: '1f_north_scooters', label: 'B 棟北側員工機車遮雨棚（中央直通步道）', x: -8.0, z: -29.5, next: ['1f_north_road_e', '1f_north_road_w', '1f_north_northpark_100m'] },
  { id: '1f_north_road_w', label: 'B 棟西北綠帶轉角', x: -46.0, z: -29.5, next: ['1f_north_scooters', '1f_nw_corner'] },
  { id: '1f_north_northpark_100m', label: '北側北園路科技廠辦步道（往北側科技園區）', x: -8.0, z: -54.0, next: ['1f_north_scooters'] },
].map(_scaleNode);

/**
 * 5F 室內 ↔ 1F 戶外 3D 實景互動傳送門（點擊地上發光圈、點擊浮動門牌，或走近按 F／Enter 即可進出戶外！）
 */
export const FLOOR_PORTALS = [
  {
    id: 'portal_5f_lobby_out',
    fromMode: VIEW_MODES.WALK,
    toMode: VIEW_MODES.STREET_1F,
    x: -14.8,
    z: 13.0,
    label: '🌳 搭電梯走出 1F 戶外（100m 實景）',
    shortLabel: '走出戶外 100m',
    color: 0x22c55e,
    targetSpawn: { pos: [0.0, 1.72, 30.5], yaw: 2.68, pitch: 0.04 },
  },
  {
    id: 'portal_5f_west_elev_out',
    fromMode: VIEW_MODES.WALK,
    toMode: VIEW_MODES.STREET_1F,
    x: -12.5,
    z: -3.2,
    label: '🛗 西翼客梯 → 下 1F B 棟正門廣場',
    shortLabel: '搭電梯下 1F 戶外',
    color: 0x10b981,
    targetSpawn: { pos: [0.0, 1.72, 30.5], yaw: 2.68, pitch: 0.04 },
  },
  {
    id: 'portal_5f_east_elev_out',
    fromMode: VIEW_MODES.WALK,
    toMode: VIEW_MODES.STREET_1F,
    x: 14.2,
    z: -3.2,
    label: '🛗 東翼客梯 → 下 1F B 棟正門廣場',
    shortLabel: '搭電梯下 1F 戶外',
    color: 0x10b981,
    targetSpawn: { pos: [0.0, 1.72, 30.5], yaw: 2.68, pitch: 0.04 },
  },
  {
    id: 'portal_1f_b_door_in',
    fromMode: VIEW_MODES.STREET_1F,
    toMode: VIEW_MODES.WALK,
    x: 0.0,
    z: 24.4,
    label: '🏢 進入 B 棟大廳 → 搭電梯回 5F 北歐示範辦公室',
    shortLabel: '進 B 棟回 5F',
    color: 0x2563eb,
    targetSpawn: { pos: [-17.2, 20.68, 14.0], yaw: -0.58, pitch: -0.04 },
  },
].map((p) => ({
  ...p,
  x: _sc(p.x),
  z: _sc(p.z),
  targetSpawn: {
    ...p.targetSpawn,
    pos: [_sc(p.targetSpawn.pos[0]), p.targetSpawn.pos[1], _sc(p.targetSpawn.pos[2])],
  },
}));

// 1F 戶外主障礙矩形（嚴格維持 4 大核心障礙：B/C/D 棟與中央生態水池，南緣木棧橋暢通！）
export const OUTDOOR_OBSTACLES = [
  { minX: -52.8, maxX: 52.8, minZ: -21.8, maxZ: 22.8 },   // B 棟主體
  { minX: 70.5, maxX: 163.0, minZ: -25.5, maxZ: 22.2 },   // C 棟主體
  { minX: -174.0, maxX: -71.5, minZ: -30.5, maxZ: 15.2 }, // D 棟會館主體
  { minX: -70.8, maxX: -55.4, minZ: -17.6, maxZ: 25.0 },  // 中央生態水池水域
].map(_scaleBox);

// 1F 戶外次級實體障礙（防止玩家自由步行踩入會館噴泉池、雕塑池、D 棟西南延伸翼或撞進機車停放排）
export const OUTDOOR_SECONDARY_OBSTACLES = [
  { minX: -174.0, maxX: -130.8, minZ: 14.5, maxZ: 30.2 }, // D 棟會館西南延伸翼
  { minX: -129.6, maxX: -83.8, minZ: 30.0, maxZ: 38.8 },  // 會館前長條噴泉水池（含花崗岩岸緣）
  { minX: -131.9, maxX: -112.3, minZ: 16.0, maxZ: 27.2 }, // 會館東南《水流雕塑》水池（含花崗岩岸緣）
  { minX: -41.5, maxX: -12.6, minZ: -38.1, maxZ: -33.5 }, // 北側員工機車遮雨棚西翼停車排
  { minX: -3.4, maxX: 25.5, minZ: -38.1, maxZ: -33.5 },   // 北側員工機車遮雨棚東翼停車排
].map(_scaleBox);

const ALL_OUTDOOR_OBSTACLES = [...OUTDOOR_OBSTACLES, ...OUTDOOR_SECONDARY_OBSTACLES];

// 1F 戶外可合法步行之地面材質白名單（自動排除水域、建築外牆、車體、長椅、花圃與喬木）
const WALKABLE_1F_MATERIALS = new Set([
  'Campus_Plaza_DarkStone',
  'Campus_Grass_Lawn',
  'Campus_Paver_Plaza',
  'Campus_Sidewalk_Paver',
  'Campus_Asphalt_Road',
  'Campus_Road_Marking',
  'Campus_Road_YellowLine',
  'Taiwan_Crosswalk_Green',
  'Taiwan_Tactile_Yellow',
  'Taiwan_Curb_RedNoParking',
  'Campus_Boardwalk_Timber',
]);

// 1F 戶外完整探索邊界（對齊 v6.3 1.5× 等比例園區！）
export const OUTDOOR_WALK_BOUNDS = _scaleBox({
  minX: -134,
  maxX: 124,
  minZ: -64,
  maxZ: 123,
});

/**
 * 依北歐示範園區 1F 實景地形查詢該點實際可行走地坪高程（公尺），讓玩家鏡頭、街景箭頭與動森行人在高架木棧道／涼亭上 100% 貼地不穿模！
 */
export function getOutdoorGroundY(x, z) {
  const ux = x / WORLD_SCALE_XY;
  const uz = z / WORLD_SCALE_XY;
  // 1. 中央生態池南側木棧道（0.44m）與東側觀景木甲板（0.44m）
  if (
    (ux >= -75.4 && ux <= -53.0 && uz >= 25.2 && uz <= 29.2) ||
    (ux >= -57.2 && ux <= -53.6 && uz >= -8.4 && uz <= 16.0)
  ) {
    return 0.44;
  }
  // 2. 南側生態公園木質景觀涼亭平台（0.28m）
  if (ux >= -14.0 && ux <= -6.0 && uz >= 79.2 && uz <= 84.8) {
    return 0.28;
  }
  // 3. B 棟與 C 棟正門深炭灰石材迎賓廣場（0.16m）
  if (uz >= 19.6 && uz <= 32.0 && ((ux >= -55.2 && ux <= 55.2) || (ux >= 70.8 && ux <= 145.2))) {
    return 0.16;
  }
  return 0.14;
}

/**
 * 計算距離 B 棟正門廣場與 B 棟本體外緣之實際距離（換算為原始 1:1 園區公尺口徑，方便顯示 100m 探索半徑）。
 */
export function getDistanceFromBuildingB(x, z) {
  const ux = x / WORLD_SCALE_XY;
  const uz = z / WORLD_SCALE_XY;
  const clampedX = Math.max(-52.0, Math.min(52.0, ux));
  const clampedZ = Math.max(-21.8, Math.min(22.8, uz));
  return {
    fromDoor: Math.hypot(ux - 0.0, uz - 22.8),
    fromWall: Math.hypot(ux - clampedX, uz - clampedZ),
  };
}

export function isPointBlockedOutdoor(x, z, pad = 0.55) {
  if (
    x < OUTDOOR_WALK_BOUNDS.minX ||
    x > OUTDOOR_WALK_BOUNDS.maxX ||
    z < OUTDOOR_WALK_BOUNDS.minZ ||
    z > OUTDOOR_WALK_BOUNDS.maxZ
  ) {
    return true;
  }
  for (const ob of ALL_OUTDOOR_OBSTACLES) {
    if (x > ob.minX - pad && x < ob.maxX + pad && z > ob.minZ - pad && z < ob.maxZ + pad) {
      return true;
    }
  }
  return false;
}

function createHoverDiscTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const g = ctx.createRadialGradient(64, 64, 16, 64, 64, 60);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.56)');
  g.addColorStop(0.68, 'rgba(255, 255, 255, 0.26)');
  g.addColorStop(0.84, 'rgba(15, 23, 42, 0.28)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();

  // 柔和深藍灰外圈陰影，讓白色地板游標在淺色水磨石／灰地毯上依然一眼清晰！
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(64, 64, 48, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(64, 64, 48, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.beginPath();
  ctx.arc(64, 64, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  ctx.arc(64, 64, 9, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPortalRingTexture(rgbHex = '#22c55e') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  g.addColorStop(0, `${rgbHex}88`);
  g.addColorStop(0.65, `${rgbHex}44`);
  g.addColorStop(0.86, `${rgbHex}ee`);
  g.addColorStop(1, `${rgbHex}00`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(64, 64, 48, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(64, 34);
  ctx.lineTo(84, 66);
  ctx.lineTo(72, 66);
  ctx.lineTo(72, 92);
  ctx.lineTo(56, 92);
  ctx.lineTo(56, 66);
  ctx.lineTo(44, 66);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createChevronTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.shadowColor = 'rgba(20, 26, 34, 0.55)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(24, 86);
  ctx.lineTo(64, 34);
  ctx.lineTo(104, 86);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class StreetViewSystem {
  constructor(parentGroup, collisionSystem, portalsLayer = null) {
    this.root = new THREE.Group();
    this.root.name = 'GoogleStreetView_Indicators';
    parentGroup.add(this.root);

    this.collision = collisionSystem;
    this.portalsLayer = portalsLayer;
    this.floorY5F = 19.2;
    this.activeMode = VIEW_MODES.WALK;

    this._raycaster = new THREE.Raycaster();
    this._raycaster.firstHitOnly = true;
    this._raycaster.layers.enable(2);
    this._ndc = new THREE.Vector2();
    this._floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -19.2);
    this._hitPt = new THREE.Vector3();
    this._projVec = new THREE.Vector3();

    this.onPortalClick = null;
    this._portalBadges = new Map();
    this.nearbyPortal = null;

    // 1. Google Street View 地板懸浮白色橢圓光圈
    this._discTex = createHoverDiscTexture();
    this._discMat = new THREE.MeshBasicMaterial({
      map: this._discTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.hoverDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), this._discMat);
    this.hoverDisc.rotation.x = -Math.PI / 2;
    this.hoverDisc.visible = false;
    this.root.add(this.hoverDisc);

    // 2. 點擊地板瞬間擴散的白色漣漪環
    this._rippleMat = new THREE.MeshBasicMaterial({
      map: this._discTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.clickRipple = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), this._rippleMat);
    this.clickRipple.rotation.x = -Math.PI / 2;
    this.clickRipple.visible = false;
    this._rippleTimer = 0;
    this.root.add(this.clickRipple);

    // 3. 動態 3D 地板前進大箭頭池（最多 5 支）
    this._chevronTex = createChevronTexture();
    this.chevrons = [];
    this.chevronHitMeshes = [];
    for (let i = 0; i < 5; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        map: this._chevronTex,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      mesh.userData.chevronIndex = i;
      this.root.add(mesh);
      this.chevrons.push({ mesh, mat, targetNode: null, baseScale: 1.0 });
      this.chevronHitMeshes.push(mesh);
    }

    // 4. 5F ↔ 1F 實景互動傳送門 3D 光環（讓使用者走到大廳／電梯廳／1F 玻璃門就能直接走出戶外或進回 5F！）
    this._portalTexOut = createPortalRingTexture('#10b981');
    this._portalTexIn = createPortalRingTexture('#2563eb');
    this.portalMeshes = [];
    for (const portal of FLOOR_PORTALS) {
      const isOut = portal.toMode === VIEW_MODES.STREET_1F;
      const mat = new THREE.MeshBasicMaterial({
        map: isOut ? this._portalTexOut : this._portalTexIn,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const size = isOut ? 1.55 : 2.35;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.userData.portal = portal;
      this.root.add(mesh);
      this.portalMeshes.push({ mesh, mat, portal });
    }

    this.hoveredChevron = null;
    this.hoveredPortal = null;
    this._lastHoverValid = false;
    this._lastHoverWorld = new THREE.Vector3();

    // 3D 實體遮擋快取（載入完 5F／1F 模型後建立一次，實現 <0.5ms 精準射線防穿牆／穿桌／穿沙發！）
    this._officeIndex = [];
    this._officeWaistOccluders = [];
    this._campusIndex = [];
    this._tmpBoxHit = new THREE.Vector3();
    this._tmpNormal = new THREE.Vector3();
    this._waistRay = new THREE.Raycaster();
    this._waistRay.firstHitOnly = true;
    this._waistRay.layers.enable(2);
    this._waistOrigin = new THREE.Vector3();
    this._waistDir = new THREE.Vector3();
    this._lastHoverEvalMs = 0;
    this._cachedSceneRay = null;
  }

  /**
   * 建置 5F 室內與 1F 戶外 3D 實體射線索引（分離可行走地板與牆面／辦公桌／沙發遮擋物）。
   */
  setSceneRoots(officeGroup, campusGroup, excludedRoots = []) {
    const excludeSet = new Set(excludedRoots.filter(Boolean));
    excludeSet.add(this.root);

    const isExcluded = (obj) => {
      let cur = obj;
      while (cur) {
        if (excludeSet.has(cur)) return true;
        cur = cur.parent;
      }
      return false;
    };

    const buildIndex = (root, is5F) => {
      const entries = [];
      const waistOccluders = [];
      if (!root) return { entries, waistOccluders };
      root.updateWorldMatrix(true, true);
      root.traverse((obj) => {
        if (!obj.isMesh || !obj.visible || !obj.geometry || obj.userData?.__skipStreetRaycast || isExcluded(obj)) return;
        if (!obj.geometry.boundingBox) {
          obj.geometry.computeBoundingBox();
        }
        if (!obj.geometry.boundingBox) return;
        const box = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld);
        if (!Number.isFinite(box.min.x) || !Number.isFinite(box.max.y)) return;

        // 過濾高空天花板／樓頂，加速日常地板點擊偵測（真實 1:1 層淨高 3.40m）
        if (is5F && box.min.y > this.floorY5F + 2.45) return;
        if (!is5F && box.min.y > 14.0) return;

        const lineage = [];
        let pNode = obj;
        for (let d = 0; d < 4 && pNode; d += 1) {
          if (pNode.name) lineage.push(pNode.name);
          pNode = pNode.parent;
        }
        const name = lineage.join(' ');
        const matName = Array.isArray(obj.material)
          ? (obj.material[0]?.name || '')
          : (obj.material?.name || '');

        let isWalkableFloor = false;
        if (is5F) {
          isWalkableFloor =
            name.includes('B5F_FloorSlab') ||
            (matName.toLowerCase().includes('floor') && box.max.y <= this.floorY5F + 0.16);
        } else {
          const isWaterOrProp =
            name.includes('Water') ||
            name.includes('Bench') ||
            name.includes('Boulder') ||
            name.includes('Car') ||
            name.includes('Bus') ||
            name.includes('Umbrella') ||
            name.includes('YouBike') ||
            name.includes('Tree') ||
            name.includes('Shrub');
          isWalkableFloor =
            !isWaterOrProp &&
            WALKABLE_1F_MATERIALS.has(matName) &&
            box.max.y <= 0.62 &&
            (box.max.x - box.min.x > 1.2 || box.max.z - box.min.z > 1.2);
        }

        // v9.2 P3：對所有納入 _officeIndex 與 _campusIndex 的靜態幾何預建 BVH 加速樹
        if (
          !obj.geometry.boundsTree &&
          typeof obj.geometry.computeBoundsTree === 'function' &&
          obj.geometry.attributes?.position?.count > 0
        ) {
          obj.geometry.computeBoundsTree();
        }

        const entry = { mesh: obj, box, isWalkableFloor, name, matName };
        entries.push(entry);

        // 5F 腰部／膝部高度（+0.25m ~ +1.55m）之實體家具與隔板，供防止直線穿桌／穿沙發使用
        if (
          is5F &&
          !isWalkableFloor &&
          box.max.y > this.floorY5F + 0.30 &&
          box.min.y < this.floorY5F + 1.45
        ) {
          waistOccluders.push(entry);
        }
      });
      return { entries, waistOccluders };
    };

    const off = buildIndex(officeGroup, true);
    const cmp = buildIndex(campusGroup, false);
    this._officeIndex = off.entries;
    this._officeWaistOccluders = off.waistOccluders;
    this._campusIndex = cmp.entries;
  }

  /**
   * 兩階段高速 3D 實體射線：先用預快取世界包圍盒（AABB）篩出光線實際穿過的少數網格，再做三角面精準相交。
   */
  _raycastSceneFirstHit(raycaster, mode, maxDist) {
    const index = mode === VIEW_MODES.STREET_1F ? this._campusIndex : this._officeIndex;
    if (!index || index.length === 0) return null;

    const ray = raycaster.ray;
    const candidates = [];
    for (let i = 0; i < index.length; i += 1) {
      const entry = index[i];
      if (!entry.mesh.visible) continue;
      if (entry.box.containsPoint(ray.origin)) {
        candidates.push({ entry, boxDist: 0 });
        continue;
      }
      const bHit = ray.intersectBox(entry.box, this._tmpBoxHit);
      if (bHit) {
        const d = ray.origin.distanceTo(bHit);
        if (d <= maxDist) {
          candidates.push({ entry, boxDist: d });
        }
      }
    }
    if (candidates.length === 0) return null;

    candidates.sort((a, b) => a.boxDist - b.boxDist);
    const prevFar = raycaster.far;
    raycaster.far = maxDist;
    let bestHit = null;
    let bestEntry = null;

    for (let i = 0; i < candidates.length; i += 1) {
      const cand = candidates[i];
      if (bestHit && cand.boxDist > bestHit.distance) {
        break;
      }
      const mesh = cand.entry.mesh;
      let hits;
      if (!cand.entry.isWalkableFloor && mesh.material) {
        // 強制牆體／玻璃隔間／門扇／家具於射線檢測時雙面皆遮擋，徹底杜絕單面法線穿透射中隔壁房間地板！
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const prevSides = mats.map((m) => (m ? m.side : null));
        for (let mIdx = 0; mIdx < mats.length; mIdx += 1) {
          if (mats[mIdx]) mats[mIdx].side = THREE.DoubleSide;
        }
        hits = raycaster.intersectObject(mesh, false);
        for (let mIdx = 0; mIdx < mats.length; mIdx += 1) {
          if (mats[mIdx] && prevSides[mIdx] !== null) mats[mIdx].side = prevSides[mIdx];
        }
      } else {
        hits = raycaster.intersectObject(mesh, false);
      }
      if (hits.length > 0 && (!bestHit || hits[0].distance < bestHit.distance)) {
        bestHit = hits[0];
        bestEntry = cand.entry;
      }
    }
    raycaster.far = prevFar;

    if (!bestHit || !bestEntry) return null;

    let normalY = 0;
    if (bestHit.face) {
      this._tmpNormal.copy(bestHit.face.normal).transformDirection(bestHit.object.matrixWorld);
      normalY = this._tmpNormal.y;
    }

    const py = bestHit.point.y;
    const validHeight =
      mode === VIEW_MODES.STREET_1F
        ? py >= -0.25 && py <= 0.58
        : Math.abs(py - this.floorY5F) <= 0.18;

    const isWalkable = Boolean(bestEntry.isWalkableFloor && normalY > 0.72 && validHeight);
    return {
      hit: bestHit,
      entry: bestEntry,
      distance: bestHit.distance,
      point: bestHit.point,
      normalY,
      isWalkable,
    };
  }

  _getCachedOrRaycastScene(clientX, clientY, camera, domElement, maxDist) {
    const now = performance.now();
    const c = this._cachedSceneRay;
    if (
      c &&
      now - c.ts < 14 &&
      c.mode === this.activeMode &&
      Math.abs(c.x - clientX) < 0.5 &&
      Math.abs(c.y - clientY) < 0.5 &&
      c.maxDist >= maxDist &&
      c.camX === camera.position.x &&
      c.camZ === camera.position.z &&
      c.camYaw === camera.rotation.y &&
      c.camPitch === camera.rotation.x
    ) {
      return c.res;
    }
    camera.updateMatrixWorld();
    const rect = domElement.getBoundingClientRect();
    this._ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._ndc, camera);
    const res = this._raycastSceneFirstHit(this._raycaster, this.activeMode, maxDist);
    this._cachedSceneRay = {
      ts: now,
      mode: this.activeMode,
      x: clientX,
      y: clientY,
      maxDist,
      camX: camera.position.x,
      camZ: camera.position.z,
      camYaw: camera.rotation.y,
      camPitch: camera.rotation.x,
      res,
    };
    return res;
  }

  /**
   * 供人物點擊射線判斷目標同仁是否被實牆／柱體遮擋，避免隔牆誤點其他房間同仁。
   */
  getSceneOccludeDistance(clientX, clientY, camera, domElement) {
    const isStreetMode = this.activeMode === VIEW_MODES.WALK || this.activeMode === VIEW_MODES.STREET_1F;
    if (!isStreetMode) return Infinity;
    const maxDist = this.activeMode === VIEW_MODES.STREET_1F ? 36.0 : 20.0;
    const res = this._getCachedOrRaycastScene(clientX, clientY, camera, domElement, maxDist);
    return res ? res.distance : Infinity;
  }

  /**
   * 檢查 5F 點擊地板落點正上方是否被辦公桌桌面／沙發／矮櫃蓋住，避免落進家具內部。
   */
  _isFloorUnderFurniture5F(x, z) {
    if (!this._officeWaistOccluders || this._officeWaistOccluders.length === 0) return false;
    const y0 = this.floorY5F + 0.16;
    const maxUp = 1.28;
    this._waistOrigin.set(x, y0, z);
    this._waistDir.set(0, 1, 0);
    this._waistRay.set(this._waistOrigin, this._waistDir);
    this._waistRay.near = 0.02;
    this._waistRay.far = maxUp;

    const ray = this._waistRay.ray;
    for (let i = 0; i < this._officeWaistOccluders.length; i += 1) {
      const entry = this._officeWaistOccluders[i];
      if (!entry.mesh.visible) continue;
      if (
        entry.name.includes('B5F_Doors_NordicArch') ||
        entry.name.includes('B5F_Walls_SolidAndFrames') ||
        entry.name.includes('B5F_Walls_GlassPartitions')
      ) {
        continue;
      }
      if (x < entry.box.min.x || x > entry.box.max.x || z < entry.box.min.z || z > entry.box.max.z) continue;
      if (entry.box.max.y <= y0 || entry.box.min.y >= y0 + maxUp) continue;
      const hits = this._waistRay.intersectObject(entry.mesh, false);
      if (hits.length > 0 && hits[0].distance <= maxUp) {
        return true;
      }
    }
    return false;
  }

  /**
   * 檢查 5F 路徑中段是否橫跨整排寬大實體家具陣列（如連續辦公桌排）；
   * 絕不因站位身旁（<0.75m）的椅子／小圓桌或敞開門片誤鎖，且若左右微偏 0.48m 可繞過即視為可通行走道！
   */
  _hasMidwayFurnitureBarrier5F(fromX, fromZ, toX, toZ) {
    if (!this._officeWaistOccluders || this._officeWaistOccluders.length === 0) return false;
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    const dist = Math.hypot(dx, dz);
    if (dist < 1.35) return false;

    const y = this.floorY5F + 0.78;
    const nearRay = Math.max(0.75, dist * 0.22);
    const farRay = dist - 0.55;
    if (farRay <= nearRay + 0.20) return false;

    const ux = dx / dist;
    const uz = dz / dist;
    const px = -uz;
    const pz = ux;

    const probeLineBlocked = (latOffset) => {
      this._waistOrigin.set(fromX + px * latOffset, y, fromZ + pz * latOffset);
      this._waistDir.set(ux, 0, uz);
      this._waistRay.set(this._waistOrigin, this._waistDir);
      this._waistRay.near = nearRay;
      this._waistRay.far = farRay;
      const ray = this._waistRay.ray;

      for (let i = 0; i < this._officeWaistOccluders.length; i += 1) {
        const entry = this._officeWaistOccluders[i];
        if (!entry.mesh.visible) continue;
        // 敞開門組與小型圓桌／盆栽不應阻擋走道點擊
        if (entry.name.includes('B5F_Doors_NordicArch')) continue;
        const bw = entry.box.max.x - entry.box.min.x;
        const bd = entry.box.max.z - entry.box.min.z;
        if (bw < 0.95 && bd < 0.95) continue;
        if (y < entry.box.min.y || y > entry.box.max.y) continue;
        const bHit = ray.intersectBox(entry.box, this._tmpBoxHit);
        if (!bHit) continue;
        const bdDist = ray.origin.distanceTo(bHit);
        if (bdDist > farRay) continue;
        const hits = this._waistRay.intersectObject(entry.mesh, false);
        if (hits.length > 0 && hits[0].distance >= nearRay && hits[0].distance <= farRay) {
          return true;
        }
      }
      return false;
    };

    if (!probeLineBlocked(0)) return false;
    // 若僅擦到桌角／椅背、左右微移 0.48m 即暢通，代表走道可順行，不鎖死點擊！
    if (!probeLineBlocked(0.48) || !probeLineBlocked(-0.48)) return false;
    return true;
  }

  _isSegmentClear5F(x1, z1, x2, z2, checkRadius) {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    if (dist < 0.08) return true;
    const steps = Math.max(2, Math.ceil(dist / 0.15));
    for (let s = 1; s <= steps; s += 1) {
      const t = s / steps;
      const px = x1 + (x2 - x1) * t;
      const pz = z1 + (z2 - z1) * t;
      if (this.collision?.hitsCollider?.(px, pz, checkRadius)) {
        return false;
      }
    }
    return true;
  }

  _segmentCrossesAnyColliderBox5F(x1, z1, x2, z2, pad = 0.015) {
    if (this.collision?.crossesRailingOrVoid?.(x1, z1, x2, z2, Math.max(0.025, pad))) {
      return true;
    }
    if (!this.collision?.colliders || this.collision.colliders.length === 0) return false;
    const dist = Math.hypot(x2 - x1, z2 - z1);
    if (dist < 0.03) return false;
    const steps = Math.max(2, Math.ceil(dist / 0.05));
    for (let s = 1; s <= steps; s += 1) {
      const t = s / steps;
      const px = x1 + (x2 - x1) * t;
      const pz = z1 + (z2 - z1) * t;
      for (let i = 0; i < this.collision.colliders.length; i += 1) {
        const box = this.collision.colliders[i];
        if (
          px >= box.minX - pad &&
          px <= box.maxX + pad &&
          pz >= box.minZ - pad &&
          pz <= box.maxZ + pad
        ) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * 區域型高速 2D A* 門框微擦轉角輔助（<0.2ms）：
   * 嚴格限縮於近距離（<=6.5m）與極短繞角裕度（<=+0.85m），僅輔助斜看敞開門洞邊緣微滑進入，絕不跨房大繞行亂飛！
   */
  _findLocalCornerPath5F(fromX, fromZ, toX, toZ, checkRadius) {
    if (!this.collision?.hitsCollider) return null;
    const directDist = Math.hypot(toX - fromX, toZ - fromZ);
    if (directDist < 0.25 || directDist > 6.5) return null;

    const cell = 0.26;
    const pad = 1.4;
    const minX = Math.min(fromX, toX) - pad;
    const maxX = Math.max(fromX, toX) + pad;
    const minZ = Math.min(fromZ, toZ) - pad;
    const maxZ = Math.max(fromZ, toZ) + pad;
    const cols = Math.min(54, Math.max(6, Math.ceil((maxX - minX) / cell) + 1));
    const rows = Math.min(54, Math.max(6, Math.ceil((maxZ - minZ) / cell) + 1));
    if (cols * rows > 2916) return null;

    const toGrid = (wx, wz) => [
      Math.max(0, Math.min(cols - 1, Math.round((wx - minX) / cell))),
      Math.max(0, Math.min(rows - 1, Math.round((wz - minZ) / cell))),
    ];
    const toWorld = (gx, gz) => [minX + gx * cell, minZ + gz * cell];
    const keyOf = (gx, gz) => gz * cols + gx;

    const [sx, sz] = toGrid(fromX, fromZ);
    const [tx, tz] = toGrid(toX, toZ);
    const startKey = keyOf(sx, sz);
    const goalKey = keyOf(tx, tz);
    if (startKey === goalKey) return [{ x: toX, z: toZ }];

    const maxAllowedLen = Math.min(directDist * 1.24, directDist + 0.85);
    const blockedCache = new Int8Array(cols * rows); // 0=unknown, 1=free, -1=blocked
    const isCellFree = (gx, gz) => {
      const k = keyOf(gx, gz);
      if (k === startKey || k === goalKey) return true;
      if (blockedCache[k] !== 0) return blockedCache[k] === 1;
      const [wx, wz] = toWorld(gx, gz);
      const free = !this.collision.hitsCollider(wx, wz, checkRadius);
      blockedCache[k] = free ? 1 : -1;
      return free;
    };

    const gScore = new Float32Array(cols * rows);
    gScore.fill(1e9);
    const parent = new Int32Array(cols * rows);
    parent.fill(-1);
    const closed = new Uint8Array(cols * rows);
    gScore[startKey] = 0;

    // 輕量最小堆（最多展開 380 節點，確保全程 <0.3ms）
    const open = [{ k: startKey, gx: sx, gz: sz, f: directDist }];
    const dirs = [
      [1, 0, cell], [-1, 0, cell], [0, 1, cell], [0, -1, cell],
      [1, 1, cell * 1.4142], [1, -1, cell * 1.4142], [-1, 1, cell * 1.4142], [-1, -1, cell * 1.4142],
    ];

    let found = false;
    let expanded = 0;
    while (open.length > 0 && expanded < 380) {
      let bestIdx = 0;
      for (let i = 1; i < open.length; i += 1) {
        if (open[i].f < open[bestIdx].f) bestIdx = i;
      }
      const cur = open[bestIdx];
      open[bestIdx] = open[open.length - 1];
      open.pop();

      if (closed[cur.k]) continue;
      closed[cur.k] = 1;
      expanded += 1;

      if (cur.k === goalKey) {
        found = true;
        break;
      }

      const curG = gScore[cur.k];
      for (let d = 0; d < 8; d += 1) {
        const nx = cur.gx + dirs[d][0];
        const nz = cur.gz + dirs[d][1];
        if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue;
        const nk = keyOf(nx, nz);
        if (closed[nk]) continue;
        // 禁止斜穿牆角縫隙
        if (d >= 4 && (!isCellFree(cur.gx + dirs[d][0], cur.gz) || !isCellFree(cur.gx, cur.gz + dirs[d][1]))) {
          continue;
        }
        if (!isCellFree(nx, nz)) continue;
        const ng = curG + dirs[d][2];
        if (ng > maxAllowedLen) continue;
        if (ng < gScore[nk]) {
          gScore[nk] = ng;
          parent[nk] = cur.k;
          const h = Math.hypot(nx - tx, nz - tz) * cell;
          open.push({ k: nk, gx: nx, gz: nz, f: ng + h });
        }
      }
    }

    if (!found || gScore[goalKey] > maxAllowedLen) return null;

    // 回溯網格路徑並用視線拉直（String Pulling）精簡為最少平滑轉折點
    const rawPts = [];
    let curK = goalKey;
    while (curK !== -1) {
      const gz = Math.floor(curK / cols);
      const gx = curK - gz * cols;
      const [wx, wz] = toWorld(gx, gz);
      rawPts.push({ x: wx, z: wz });
      curK = parent[curK];
    }
    rawPts.reverse();
    rawPts[0] = { x: fromX, z: fromZ };
    rawPts[rawPts.length - 1] = { x: toX, z: toZ };

    const smoothed = [];
    let anchorIdx = 0;
    while (anchorIdx < rawPts.length - 1) {
      let farIdx = rawPts.length - 1;
      while (farIdx > anchorIdx + 1) {
        if (this._isSegmentClear5F(rawPts[anchorIdx].x, rawPts[anchorIdx].z, rawPts[farIdx].x, rawPts[farIdx].z, checkRadius)) {
          break;
        }
        farIdx -= 1;
      }
      smoothed.push(rawPts[farIdx]);
      anchorIdx = farIdx;
    }
    return smoothed.length > 0 ? smoothed : [{ x: toX, z: toZ }];
  }

  /**
   * 檢查 2D 兩點間是否存在無阻擋之直線通行路徑（供 3D 前進箭頭過濾穿牆節點使用）。
   */
  _isStraightPathClear(fromX, fromZ, toX, toZ, mode = this.activeMode) {
    const dist = Math.hypot(toX - fromX, toZ - fromZ);
    if (dist < 0.35) return true;
    if (mode === VIEW_MODES.STREET_1F) {
      const steps = Math.max(2, Math.ceil(dist / 0.55));
      for (let s = 1; s <= steps; s += 1) {
        const t = s / steps;
        if (isPointBlockedOutdoor(fromX + (toX - fromX) * t, fromZ + (toZ - fromZ) * t, 0.55)) {
          return false;
        }
      }
      return true;
    }
    const checkRadius = Math.max(0.20, (this.collision?.radius || 0.24) * 0.85);
    if (!this._isSegmentClear5F(fromX, fromZ, toX, toZ, checkRadius)) {
      return false;
    }
    return !this._hasMidwayFurnitureBarrier5F(fromX, fromZ, toX, toZ);
  }

  configureFromManifest(manifest) {
    this.floorY5F = manifest.meta.floorElevationY;
    this._positionPortals();
  }

  _positionPortals() {
    for (const slot of this.portalMeshes) {
      const is5F = slot.portal.fromMode === VIEW_MODES.WALK;
      const y = is5F ? this.floorY5F + 0.055 : getOutdoorGroundY(slot.portal.x, slot.portal.z) + 0.08;
      slot.mesh.position.set(slot.portal.x, y, slot.portal.z);
      slot.mesh.visible = slot.portal.fromMode === this.activeMode;
    }
  }

  setMode(mode) {
    this.activeMode = mode;
    const isStreetMode = mode === VIEW_MODES.WALK || mode === VIEW_MODES.STREET_1F;
    this.root.visible = isStreetMode;
    this.hoveredChevron = null;
    this.hoveredPortal = null;
    this.nearbyPortal = null;
    if (!isStreetMode) {
      this.hoverDisc.visible = false;
    }
    const y = mode === VIEW_MODES.STREET_1F ? 0.14 : this.floorY5F;
    this._floorPlane.constant = -y;
    this._positionPortals();
  }

  getActiveNodes(mode = this.activeMode) {
    return mode === VIEW_MODES.STREET_1F ? STREET_NODES_1F : STREET_NODES_5F;
  }

  /**
   * 確保 1F 北歐示範園區方圓 100 公尺戶外街景移動安全（避開建築實體與深水池，保留木棧橋與創新大道暢行）。
   */
  resolveOutdoorPoint(x, z) {
    let rx = THREE.MathUtils.clamp(x, OUTDOOR_WALK_BOUNDS.minX, OUTDOOR_WALK_BOUNDS.maxX);
    let rz = THREE.MathUtils.clamp(z, OUTDOOR_WALK_BOUNDS.minZ, OUTDOOR_WALK_BOUNDS.maxZ);
    const pad = 0.65;

    for (let iter = 0; iter < 4; iter += 1) {
      for (const ob of ALL_OUTDOOR_OBSTACLES) {
        if (rx > ob.minX - pad && rx < ob.maxX + pad && rz > ob.minZ - pad && rz < ob.maxZ + pad) {
          const dL = Math.abs(rx - (ob.minX - pad));
          const dR = Math.abs(ob.maxX + pad - rx);
          const dT = Math.abs(rz - (ob.minZ - pad));
          const dB = Math.abs(ob.maxZ + pad - rz);
          const m = Math.min(dL, dR, dT, dB);
          if (m === dL) rx = ob.minX - pad;
          else if (m === dR) rx = ob.maxX + pad;
          else if (m === dT) rz = ob.minZ - pad;
          else rz = ob.maxZ + pad;
        }
      }
      rx = THREE.MathUtils.clamp(rx, OUTDOOR_WALK_BOUNDS.minX, OUTDOOR_WALK_BOUNDS.maxX);
      rz = THREE.MathUtils.clamp(rz, OUTDOOR_WALK_BOUNDS.minZ, OUTDOOR_WALK_BOUNDS.maxZ);
    }

    // 凹角／重疊障礙物雙重保險：若單軸推離仍夾於兩障礙物交界，螺旋尋找最近 100% 安全可行走點
    if (isPointBlockedOutdoor(rx, rz, 0.50)) {
      for (let rad = 1.0; rad <= 36.0; rad += 1.0) {
        for (let a = 0; a < 16; a += 1) {
          const ang = (a / 16) * Math.PI * 2;
          const cx = THREE.MathUtils.clamp(rx + Math.cos(ang) * rad, OUTDOOR_WALK_BOUNDS.minX, OUTDOOR_WALK_BOUNDS.maxX);
          const cz = THREE.MathUtils.clamp(rz + Math.sin(ang) * rad, OUTDOOR_WALK_BOUNDS.minZ, OUTDOOR_WALK_BOUNDS.maxZ);
          if (!isPointBlockedOutdoor(cx, cz, 0.55)) {
            return { x: cx, z: cz };
          }
        }
      }
      return { x: 0.0, z: _sc(32.0) };
    }
    return { x: rx, z: rz };
  }

  resolveClickMoveTarget(fromX, fromZ, rawX, rawZ, mode = this.activeMode, options = {}) {
    const { requireCloseLanding = false } = options;
    const maxStep = mode === VIEW_MODES.STREET_1F ? 30.0 : 16.5;
    const minMoveDist = mode === VIEW_MODES.STREET_1F ? 0.35 : 0.28;
    let dx = rawX - fromX;
    let dz = rawZ - fromZ;
    const dist = Math.hypot(dx, dz);
    if (dist < minMoveDist) return null;

    if (dist > maxStep) {
      if (requireCloseLanding) return null;
      dx = (dx / dist) * maxStep;
      dz = (dz / dist) * maxStep;
    }

    const intendedX = fromX + dx;
    const intendedZ = fromZ + dz;
    const stepDist = Math.hypot(dx, dz);

    if (mode === VIEW_MODES.STREET_1F) {
      const target1F = this.resolveOutdoorPoint(intendedX, intendedZ);
      const shift1F = Math.hypot(target1F.x - intendedX, target1F.z - intendedZ);
      const stepLen1F = 0.45;
      const steps1F = Math.max(1, Math.ceil(stepDist / stepLen1F));
      let safeX = fromX;
      let safeZ = fromZ;
      let hitObstacle = false;

      for (let s = 1; s <= steps1F; s += 1) {
        const t = s / steps1F;
        const px = fromX + (target1F.x - fromX) * t;
        const pz = fromZ + (target1F.z - fromZ) * t;
        if (isPointBlockedOutdoor(px, pz, 0.52)) {
          hitObstacle = true;
          break;
        }
        safeX = px;
        safeZ = pz;
      }

      if (Math.hypot(safeX - fromX, safeZ - fromZ) < minMoveDist) {
        return null;
      }
      const resolved1F = this.resolveOutdoorPoint(safeX, safeZ);
      if (requireCloseLanding && (shift1F > 0.85 || (hitObstacle && Math.hypot(resolved1F.x - intendedX, resolved1F.z - intendedZ) > 0.95))) {
        return null;
      }
      if (requireCloseLanding && Math.hypot(resolved1F.x - intendedX, resolved1F.z - intendedZ) > 1.05) {
        return null;
      }
      return resolved1F;
    }

    // 5F 智慧落點與三層繞角路徑解算：
    // 1. 若點在離牆面 10~30cm 的可見地板上，自動微調至貼牆安全站位（不直接拒絕！）
    const checkRadius = Math.max(0.20, (this.collision?.radius || 0.24) * 0.86);
    let targetSafe = this.collision.resolvePosition(intendedX, intendedZ);
    const targetShift = Math.hypot(targetSafe.x - intendedX, targetSafe.z - intendedZ);

    if (requireCloseLanding) {
      // 若點擊處深埋在牆體／中庭挑空禁區內部（推離超過 0.48m），拒絕移動，杜絕彈飛隔壁空間！
      if (targetShift > 0.48) return null;
      if (Math.hypot(targetSafe.x - fromX, targetSafe.z - fromZ) < minMoveDist) return null;

      // 防跨薄牆推離保護（12~15cm 輕隔間牆）：確保碰撞推離後的 targetSafe 與相機側視覺點擊點之間絕未跨過任何實牆或玻璃牆！
      const backStep = Math.min(0.08, stepDist * 0.25);
      const camSideAnchorX = intendedX + ((fromX - intendedX) / stepDist) * backStep;
      const camSideAnchorZ = intendedZ + ((fromZ - intendedZ) / stepDist) * backStep;
      if (this._segmentCrossesAnyColliderBox5F(camSideAnchorX, camSideAnchorZ, targetSafe.x, targetSafe.z, 0.01)) {
        const pullBack = Math.min(0.28, stepDist * 0.45);
        const pulledX = intendedX + ((fromX - intendedX) / stepDist) * pullBack;
        const pulledZ = intendedZ + ((fromZ - intendedZ) / stepDist) * pullBack;
        const retried = this.collision.resolvePosition(pulledX, pulledZ);
        if (
          Math.hypot(retried.x - intendedX, retried.z - intendedZ) <= 0.48 &&
          Math.hypot(retried.x - fromX, retried.z - fromZ) >= minMoveDist &&
          !this._segmentCrossesAnyColliderBox5F(camSideAnchorX, camSideAnchorZ, retried.x, retried.z, 0.01)
        ) {
          targetSafe = retried;
        } else {
          return null;
        }
      }

      // 若落點正好壓在辦公桌下方，嘗試朝相機方向微退 0.36m 站在桌前走道
      if (typeof this._isFloorUnderFurniture5F === 'function' && this._isFloorUnderFurniture5F(targetSafe.x, targetSafe.z)) {
        const td = Math.hypot(targetSafe.x - fromX, targetSafe.z - fromZ) || 1;
        const nudgedX = targetSafe.x - ((targetSafe.x - fromX) / td) * 0.36;
        const nudgedZ = targetSafe.z - ((targetSafe.z - fromZ) / td) * 0.36;
        const nudged = this.collision.resolvePosition(nudgedX, nudgedZ);
        if (
          Math.hypot(nudged.x - intendedX, nudged.z - intendedZ) <= 0.72 &&
          Math.hypot(nudged.x - fromX, nudged.z - fromZ) >= minMoveDist &&
          !this._isFloorUnderFurniture5F(nudged.x, nudged.z)
        ) {
          targetSafe = nudged;
        } else {
          return null;
        }
      }

      // 第一層：直線 100% 暢通（涵蓋 85%+ 走廊／開放區點擊）
      const directClear =
        typeof this._isSegmentClear5F === 'function'
          ? this._isSegmentClear5F(fromX, fromZ, targetSafe.x, targetSafe.z, checkRadius)
          : !this.collision?.hitsCollider?.(targetSafe.x, targetSafe.z, checkRadius);
      if (directClear) {
        if (typeof this._hasMidwayFurnitureBarrier5F === 'function' && this._hasMidwayFurnitureBarrier5F(fromX, fromZ, targetSafe.x, targetSafe.z)) {
          return null;
        }
        return targetSafe;
      }

      // 第二層：貼牆／門框微擦平滑滑動模擬（限近距離 <=6.5m，且起終點視線未直穿封閉實牆／玻璃隔間！）
      const sightCrossesClosedWall = this._segmentCrossesAnyColliderBox5F(
        fromX,
        fromZ,
        camSideAnchorX,
        camSideAnchorZ,
        -0.02
      );
      if (!sightCrossesClosedWall && stepDist <= 6.5 && typeof this.collision?.resolveMovement === 'function') {
        const simSteps = Math.max(4, Math.ceil(Math.hypot(targetSafe.x - fromX, targetSafe.z - fromZ) / 0.18) + 4);
        let sx = fromX;
        let sz = fromZ;
        let totalWalked = 0;
        const trail = [];
        for (let i = 0; i < simSteps; i += 1) {
          const rdx = targetSafe.x - sx;
          const rdz = targetSafe.z - sz;
          const rem = Math.hypot(rdx, rdz);
          if (rem <= 0.18) {
            totalWalked += rem;
            sx = targetSafe.x;
            sz = targetSafe.z;
            break;
          }
          const stepD = Math.min(0.18, rem);
          const next = this.collision.resolveMovement(sx, sz, (rdx / rem) * stepD, (rdz / rem) * stepD);
          const movedD = Math.hypot(next.x - sx, next.z - sz);
          if (movedD < 0.03) break;
          totalWalked += movedD;
          sx = next.x;
          sz = next.z;
          if (i % 3 === 2) trail.push({ x: sx, z: sz });
        }
        const directTargetDist = Math.hypot(targetSafe.x - fromX, targetSafe.z - fromZ);
        if (
          Math.hypot(sx - targetSafe.x, sz - targetSafe.z) <= 0.32 &&
          totalWalked <= directTargetDist + 0.75
        ) {
          const midPt = trail.length > 0 ? trail[Math.floor(trail.length / 2)] : null;
          const waypoints = midPt ? [midPt, { x: targetSafe.x, z: targetSafe.z }] : [{ x: targetSafe.x, z: targetSafe.z }];
          return { x: targetSafe.x, z: targetSafe.z, waypoints };
        }
      }

      // 第三層：近距門框邊角微繞輔助（上限 <=6.5m 且繞行裕度 <=0.85m，絕不跨房大繞路！）
      if (!sightCrossesClosedWall && stepDist <= 6.5 && typeof this._findLocalCornerPath5F === 'function') {
        const cornerPath = this._findLocalCornerPath5F(fromX, fromZ, targetSafe.x, targetSafe.z, checkRadius);
        if (cornerPath && cornerPath.length > 0) {
          return { x: targetSafe.x, z: targetSafe.z, waypoints: cornerPath };
        }
      }

      return null;
    }

    // 非 requireCloseLanding 模式（方向箭頭／快速步進）：沿直線走至最近安全點
    const stepLen5F = 0.15;
    const steps5F = Math.max(1, Math.ceil(stepDist / stepLen5F));
    let safeX = fromX;
    let safeZ = fromZ;
    for (let s = 1; s <= steps5F; s += 1) {
      const t = s / steps5F;
      const px = fromX + dx * t;
      const pz = fromZ + dz * t;
      const blocked = typeof this.collision?.hitsCollider === 'function'
        ? this.collision.hitsCollider(px, pz, checkRadius)
        : (() => {
            const resolved = this.collision.resolvePosition(px, pz);
            return Math.hypot(resolved.x - px, resolved.z - pz) > 0.08;
          })();
      if (blocked) break;
      safeX = px;
      safeZ = pz;
    }

    if (Math.hypot(safeX - fromX, safeZ - fromZ) < minMoveDist) {
      return null;
    }
    const finalSafe = this.collision.resolvePosition(safeX, safeZ);
    if (Math.hypot(finalSafe.x - fromX, finalSafe.z - fromZ) < minMoveDist) {
      return null;
    }
    return finalSafe;
  }

  updateChevrons(camera, elapsed) {
    const isStreetMode = this.activeMode === VIEW_MODES.WALK || this.activeMode === VIEW_MODES.STREET_1F;
    if (!isStreetMode) return;

    const nodes = this.getActiveNodes();
    const px = camera.position.x;
    const pz = camera.position.z;
    const floorY = this.activeMode === VIEW_MODES.STREET_1F ? 0.22 : this.floorY5F + 0.045;

    // 動畫更新 3D 進出戶外傳送門光環，並偵測玩家是否已走到門口／電梯口
    let closestPortal = null;
    let closestPortalD = 2.6;
    for (const slot of this.portalMeshes) {
      const isLobbyMidFloor = slot.portal.id === 'portal_5f_lobby_out';
      const visible = slot.portal.fromMode === this.activeMode && !isLobbyMidFloor;
      slot.mesh.visible = visible;
      if (!visible) continue;
      const pulseP = 1.0 + Math.sin(elapsed * 3.4) * 0.08;
      const isHov = this.hoveredPortal === slot.portal;
      slot.mesh.scale.setScalar(isHov ? 1.18 : pulseP);
      slot.mesh.rotation.z = elapsed * 0.45;
      slot.mat.opacity = isHov ? 1.0 : 0.86;
      const dp = Math.hypot(slot.portal.x - px, slot.portal.z - pz);
      if (dp < closestPortalD) {
        closestPortalD = dp;
        closestPortal = slot.portal;
      }
    }
    this.nearbyPortal = closestPortal;

    // 優先選取「直線無阻擋且最近」的街景節點，絕不隔牆選到隔壁房間節點！
    let nearest = null;
    let nearestD = Infinity;
    for (const n of nodes) {
      const d = Math.hypot(n.x - px, n.z - pz);
      if (d < nearestD && this._isStraightPathClear(px, pz, n.x, n.z, this.activeMode)) {
        nearestD = d;
        nearest = n;
      }
    }
    if (!nearest) {
      for (const n of nodes) {
        const d = Math.hypot(n.x - px, n.z - pz);
        if (d < nearestD) {
          nearestD = d;
          nearest = n;
        }
      }
    }

    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const candidates = [];
    if (nearest && nearestD > 3.6 && this._isStraightPathClear(px, pz, nearest.x, nearest.z, this.activeMode)) {
      candidates.push(nearest);
    }
    for (const nid of nearest?.next || []) {
      const target = nodeMap.get(nid);
      if (
        target &&
        Math.hypot(target.x - px, target.z - pz) > 2.2 &&
        this._isStraightPathClear(px, pz, target.x, target.z, this.activeMode)
      ) {
        candidates.push(target);
      }
    }

    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    fwd.y = 0;
    if (fwd.lengthSq() > 1e-6) fwd.normalize();

    const ranked = candidates
      .map((node) => {
        const dx = node.x - px;
        const dz = node.z - pz;
        const dist = Math.hypot(dx, dz) || 1;
        const dot = (dx * fwd.x + dz * fwd.z) / dist;
        return { node, dx, dz, dist, dot };
      })
      .filter((item) => item.dot > 0.35)
      .sort((a, b) => b.dot - a.dot)
      .slice(0, 3);

    const arrowDist = this.activeMode === VIEW_MODES.STREET_1F ? 5.0 : 3.2;
    const arrowScale = this.activeMode === VIEW_MODES.STREET_1F ? 1.25 : 0.78;
    const pulse = 1 + Math.sin(elapsed * 3.0) * 0.05;

    for (let i = 0; i < this.chevrons.length; i += 1) {
      const slot = this.chevrons[i];
      const item = ranked[i];
      if (!item) {
        slot.mesh.visible = false;
        slot.targetNode = null;
        slot.stepTarget = null;
        continue;
      }

      const ux = item.dx / item.dist;
      const uz = item.dz / item.dist;
      const placeD = Math.min(arrowDist, item.dist * 0.58);
      const ax = px + ux * placeD;
      const az = pz + uz * placeD;
      const arrowY =
        this.activeMode === VIEW_MODES.STREET_1F
          ? getOutdoorGroundY(ax, az) + 0.075
          : floorY;
      // 點擊地面方向箭頭即精準落地於該箭頭所在實際地板位置（所見即所達，絕不超前亂飛！）
      slot.targetNode = item.node;
      slot.stepTarget = { x: ax, z: az };
      slot.baseScale = arrowScale;
      slot.mesh.visible = true;
      slot.mesh.position.set(ax, arrowY, az);

      const angle = Math.atan2(-ux, -uz);
      slot.mesh.rotation.set(-Math.PI / 2, 0, angle, 'YXZ');

      const isHov = this.hoveredChevron === slot;
      const sc = arrowScale * (isHov ? 1.08 : pulse);
      slot.mesh.scale.set(sc, sc, 1);
      slot.mat.opacity = isHov ? 0.96 : 0.64;
    }

    if (this._rippleTimer > 0) {
      this._rippleTimer = Math.max(0, this._rippleTimer - 0.025);
      const p = 1 - this._rippleTimer;
      const s = 0.55 + p * 1.45;
      this.clickRipple.scale.set(s, s, 1);
      this._rippleMat.opacity = (1 - p) * 0.85;
      this.clickRipple.visible = this._rippleTimer > 0.01;
    }
  }

  _hasPortalLineOfSight(x1, z1, x2, z2) {
    if (!this.collision?.colliders) return true;
    const dist = Math.hypot(x2 - x1, z2 - z1);
    if (dist < 0.35) return true;
    const steps = Math.max(2, Math.ceil(dist / 0.20));
    for (let s = 1; s < steps; s += 1) {
      const t = s / steps;
      const px = x1 + (x2 - x1) * t;
      const pz = z1 + (z2 - z1) * t;
      for (let i = 0; i < this.collision.colliders.length; i += 1) {
        const c = this.collision.colliders[i];
        if (c.type === 'glass_wall') continue;
        if (px >= c.minX && px <= c.maxX && pz >= c.minZ && pz <= c.maxZ) {
          return false;
        }
      }
    }
    return true;
  }

  /**
   * 將 5F 出口電梯與 1F B 棟大門傳送門投影成 3D 浮動可點擊標牌（5F 內自動做視線遮擋判斷，絕不穿牆顯示！）。
   */
  renderPortalBadges(camera, vw, vh) {
    if (!this.portalsLayer) return;
    const isStreetMode = this.activeMode === VIEW_MODES.WALK || this.activeMode === VIEW_MODES.STREET_1F;
    if (!isStreetMode) {
      for (const el of this._portalBadges.values()) el.style.display = 'none';
      return;
    }

    const activeIds = new Set();
    for (const slot of this.portalMeshes) {
      const p = slot.portal;
      if (p.fromMode !== this.activeMode || p.id === 'portal_5f_lobby_out') continue;
      const baseY = p.fromMode === VIEW_MODES.WALK ? this.floorY5F + 1.55 : 2.25;
      const dist = Math.hypot(camera.position.x - p.x, camera.position.z - p.z);
      const maxDist = p.fromMode === VIEW_MODES.WALK ? 15.0 : 36.0;
      if (dist > maxDist || dist < 0.7) continue;
      if (p.fromMode === VIEW_MODES.WALK && !this._hasPortalLineOfSight(camera.position.x, camera.position.z, p.x, p.z)) {
        continue;
      }

      this._projVec.set(p.x, baseY, p.z);
      this._projVec.project(camera);
      if (this._projVec.z > 1 || this._projVec.z < -1) continue;

      const sx = (this._projVec.x * 0.5 + 0.5) * vw;
      const sy = (-this._projVec.y * 0.5 + 0.5) * vh;
      if (sx < 54 || sx > vw - 54 || sy < 74 || sy > vh - 78) continue;

      activeIds.add(p.id);
      let el = this._portalBadges.get(p.id);
      if (!el) {
        el = document.createElement('button');
        el.type = 'button';
        el.className = `portal-float-badge ${p.toMode === VIEW_MODES.STREET_1F ? 'is-outdoor' : 'is-indoor'}`;
        el.textContent = p.label;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          this.onPortalClick?.(p);
        });
        this.portalsLayer.appendChild(el);
        this._portalBadges.set(p.id, el);
      }
      el.style.display = 'inline-flex';
      el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -50%)`;
    }

    for (const [id, el] of this._portalBadges.entries()) {
      if (!activeIds.has(id)) {
        el.style.display = 'none';
      }
    }
  }

  _findValidPortalHit(camera, sceneFirstHitDist) {
    const is5F = this.activeMode === VIEW_MODES.WALK;
    const maxPortalDist = is5F ? 7.5 : 18.0;
    const visiblePortals = this.portalMeshes
      .filter((p) => {
        if (!p.mesh.visible) return false;
        const dp = Math.hypot(p.portal.x - camera.position.x, p.portal.z - camera.position.z);
        if (dp > maxPortalDist) return false;
        if (is5F && !this._hasPortalLineOfSight(camera.position.x, camera.position.z, p.portal.x, p.portal.z)) {
          return false;
        }
        return true;
      })
      .map((p) => p.mesh);

    if (visiblePortals.length === 0) return null;
    const pHits = this._raycaster.intersectObjects(visiblePortals, false);
    if (pHits.length === 0) return null;

    const hit = pHits[0];
    const portal = hit.object.userData.portal;
    if (!portal) return null;
    // 嚴禁穿牆點擊背面傳送門，且必須點進可見圓環核心半徑內
    if (hit.distance > sceneFirstHitDist + 0.18) return null;
    const ringSize = portal.toMode === VIEW_MODES.STREET_1F ? 1.55 : 2.35;
    if (Math.hypot(hit.point.x - portal.x, hit.point.z - portal.z) > ringSize * 0.46) {
      return null;
    }
    return portal;
  }

  _findValidChevronHit(sceneFirstHitDist) {
    const visibleChevrons = this.chevrons.filter((c) => c.mesh.visible && c.stepTarget).map((c) => c.mesh);
    if (visibleChevrons.length === 0) return null;
    const cHits = this._raycaster.intersectObjects(visibleChevrons, false);
    if (cHits.length === 0) return null;

    const hit = cHits[0];
    if (hit.distance > sceneFirstHitDist + 0.18) return null;
    const slot = this.chevrons[hit.object.userData.chevronIndex];
    if (!slot || !slot.targetNode || !slot.stepTarget) return null;
    // 收緊至固定基準半徑之可見箭頭圖示核心，避免脈衝縮放導致游標靜止時命中漂移
    const maxIconRadius = 0.34 * (slot.baseScale || hit.object.scale.x);
    if (Math.hypot(hit.point.x - hit.object.position.x, hit.point.z - hit.object.position.z) > maxIconRadius) {
      return null;
    }
    return slot;
  }

  _pickWalkableFloorPoint(camera, sceneHit) {
    const is1F = this.activeMode === VIEW_MODES.STREET_1F;
    const maxDist = is1F ? 30.0 : 16.5;
    const hasSceneIndex = is1F ? this._campusIndex.length > 0 : this._officeIndex.length > 0;

    let rawX;
    let rawZ;
    let exactY;

    if (hasSceneIndex) {
      // 有真實 3D 模型索引時，唯有第一交點本身確實是「朝上可行走地板／路面」才允許移動！
      // 點到牆壁、玻璃隔間、辦公桌、沙發、椅子、螢幕、柱子、車體或水池一律忽略，徹底杜絕穿牆／穿桌亂飛！
      if (!sceneHit || !sceneHit.isWalkable) return null;
      rawX = sceneHit.point.x;
      rawZ = sceneHit.point.z;
      exactY = sceneHit.point.y;
    } else {
      const floorY = is1F ? getOutdoorGroundY(camera.position.x, camera.position.z) : this.floorY5F;
      this._floorPlane.constant = -floorY;
      const hit = this._raycaster.ray.intersectPlane(this._floorPlane, this._hitPt);
      if (!hit) return null;
      rawX = hit.x;
      rawZ = hit.z;
      exactY = floorY;
    }

    const dist = Math.hypot(rawX - camera.position.x, rawZ - camera.position.z);
    const minDist = is1F ? 0.35 : 0.28;
    if (dist < minDist || dist > maxDist) return null;

    const resolved = this.resolveClickMoveTarget(
      camera.position.x,
      camera.position.z,
      rawX,
      rawZ,
      this.activeMode,
      { requireCloseLanding: true }
    );
    if (!resolved) return null;

    return { x: resolved.x, z: resolved.z, y: exactY, dist, waypoints: resolved.waypoints || null };
  }

  updatePointerHover(clientX, clientY, camera, domElement, hoveringPerson = false) {
    const isStreetMode = this.activeMode === VIEW_MODES.WALK || this.activeMode === VIEW_MODES.STREET_1F;
    if (!isStreetMode || hoveringPerson) {
      this.hoverDisc.visible = false;
      this.hoveredChevron = null;
      this.hoveredPortal = null;
      return { chevron: null, portal: null, groundPoint: null };
    }

    const now = performance.now();
    if (now - this._lastHoverEvalMs < 24) {
      return {
        chevron: this.hoveredChevron,
        portal: this.hoveredPortal,
        groundPoint: this.hoverDisc.visible ? { x: this._lastHoverWorld.x, z: this._lastHoverWorld.z } : null,
      };
    }
    this._lastHoverEvalMs = now;

    camera.updateMatrixWorld();
    const rect = domElement.getBoundingClientRect();
    this._ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._ndc, camera);

    const maxRayDist = this.activeMode === VIEW_MODES.STREET_1F ? 36.0 : 20.0;
    const sceneHit = this._getCachedOrRaycastScene(clientX, clientY, camera, domElement, maxRayDist);
    const sceneDist = sceneHit ? sceneHit.distance : Infinity;

    // v6.7 徹底杜絕點擊地板誤觸跨樓層傳送或箭頭劫持亂飛：
    // 1. 永遠優先偵測游標正下方真實 3D 可行走地板交點（所見即所達）
    // 2. 跨樓層進出戶外統一交由明確 UI 按鈕／浮動門牌（.portal-float-badge）或按 F／Enter 觸發，點擊地板絕不飛出大樓！
    this.hoveredPortal = null;
    this.hoveredChevron = null;

    const floorPick = this._pickWalkableFloorPoint(camera, sceneHit);
    if (!floorPick) {
      const chevron = this._findValidChevronHit(sceneDist);
      if (chevron) {
        this.hoveredChevron = chevron;
        this.hoverDisc.visible = false;
        return { chevron, portal: null, groundPoint: null };
      }
      this.hoverDisc.visible = false;
      return { chevron: null, portal: null, groundPoint: null };
    }

    const discY =
      this.activeMode === VIEW_MODES.STREET_1F
        ? Math.max(floorPick.y, getOutdoorGroundY(floorPick.x, floorPick.z)) + 0.045
        : this.floorY5F + 0.035;
    this._lastHoverValid = true;
    this._lastHoverWorld.set(floorPick.x, discY, floorPick.z);
    this.hoverDisc.position.copy(this._lastHoverWorld);
    const discScale = THREE.MathUtils.clamp(
      0.42 + floorPick.dist * 0.038,
      0.48,
      this.activeMode === VIEW_MODES.STREET_1F ? 1.45 : 0.96
    );
    this.hoverDisc.scale.set(discScale, discScale, 1);
    this.hoverDisc.visible = true;

    return { chevron: null, portal: null, groundPoint: floorPick };
  }

  resolveTapAction(clientX, clientY, camera, domElement) {
    const isStreetMode = this.activeMode === VIEW_MODES.WALK || this.activeMode === VIEW_MODES.STREET_1F;
    if (!isStreetMode) return null;

    camera.updateMatrixWorld();
    const rect = domElement.getBoundingClientRect();
    this._ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._ndc, camera);

    const maxRayDist = this.activeMode === VIEW_MODES.STREET_1F ? 36.0 : 20.0;
    const sceneHit = this._getCachedOrRaycastScene(clientX, clientY, camera, domElement, maxRayDist);
    const sceneDist = sceneHit ? sceneHit.distance : Infinity;

    // v6.7 點擊 3D 地板永遠「所見即所達」：
    // 1. 絕不因誤點 2C 大廳或梯廳地板傳送光圈而瞬間飛出 5F 到 1F 廣場（切換樓層僅由明確按鈕／浮動門牌／F 鍵觸發）
    // 2. 優先落於游標正下方真實 3D 可行走地板座標（requireCloseLanding: true），不被地面浮動箭頭劫持偏移！
    const floorPick = this._pickWalkableFloorPoint(camera, sceneHit);
    if (floorPick) {
      this.triggerRipple(floorPick.x, floorPick.z);
      return { type: 'ground', x: floorPick.x, z: floorPick.z, waypoints: floorPick.waypoints || null };
    }

    // 僅當射線未命中近處地板網格、但直接點中近距無遮擋地面方向箭頭時，以嚴格近距落地輔助前進一步
    const chevron = this._findValidChevronHit(sceneDist);
    if (chevron?.stepTarget) {
      const safeChevron = this.resolveClickMoveTarget(
        camera.position.x,
        camera.position.z,
        chevron.stepTarget.x,
        chevron.stepTarget.z,
        this.activeMode,
        { requireCloseLanding: true }
      );
      if (safeChevron) {
        this.triggerRipple(safeChevron.x, safeChevron.z);
        return { type: 'chevron', x: safeChevron.x, z: safeChevron.z, label: chevron.targetNode.label };
      }
    }

    return null;
  }

  triggerRipple(x, z) {
    const floorY =
      this.activeMode === VIEW_MODES.STREET_1F
        ? getOutdoorGroundY(x, z) + 0.055
        : this.floorY5F + 0.04;
    this.clickRipple.position.set(x, floorY, z);
    this.clickRipple.visible = true;
    this._rippleTimer = 1.0;
  }

  getNearestNodeLabel(x, z, mode = this.activeMode) {
    const nodes = this.getActiveNodes(mode);
    let best = nodes[0];
    let bestD = Infinity;
    for (const n of nodes) {
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best ? best.label : '';
  }

  disposeBoundsTrees() {
    for (const list of [this._officeIndex, this._campusIndex]) {
      if (!Array.isArray(list)) continue;
      for (const entry of list) {
        if (entry?.mesh?.geometry?.boundsTree && typeof entry.mesh.geometry.disposeBoundsTree === 'function') {
          entry.mesh.geometry.disposeBoundsTree();
        }
      }
    }
  }
}
