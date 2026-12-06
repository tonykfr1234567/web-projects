import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { EMPLOYEE_ROSTER } from '../src/data/employeeRoster.js';
import { CollisionSystem } from '../src/engine/CollisionSystem.js';
import {
  CHARACTER_STYLES,
  CHARACTER_STYLE_META,
  DAY_NIGHT_MODES,
  LIGHTING_PRESETS,
  OFFICE_ACTIVITY_MODES,
  VIEW_MODES,
} from '../src/engine/constants.js';
import {
  FLOOR_PORTALS,
  OUTDOOR_OBSTACLES,
  OUTDOOR_SECONDARY_OBSTACLES,
  OUTDOOR_WALK_BOUNDS,
  STREET_NODES_1F,
  getDistanceFromBuildingB,
  getOutdoorGroundY,
  isPointBlockedOutdoor,
  StreetViewSystem,
} from '../src/engine/StreetViewSystem.js';
import { OUTDOOR_VILLAGERS_1F } from '../src/engine/PeopleSystem.js';
import {
  buildHeartIslandSharedGeometries,
  buildHeartIslandRig,
  getHeartIslandDeptBadge,
} from '../src/engine/HeartIslandBuilder.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST_PATH = path.resolve(__dirname, '../public/models/scene_manifest.json');
const SCENE_MANIFEST = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

function testPortalsAndTransitions() {
  const collision = new CollisionSystem(SCENE_MANIFEST, 0.32);

  const outPortals = FLOOR_PORTALS.filter((p) => p.fromMode === VIEW_MODES.WALK && p.toMode === VIEW_MODES.STREET_1F);
  const inPortals = FLOOR_PORTALS.filter((p) => p.fromMode === VIEW_MODES.STREET_1F && p.toMode === VIEW_MODES.WALK);
  assert.ok(outPortals.length >= 3, '5F 應至少有 3 處走出戶外傳送門（2C大廳＋東西翼客梯）');
  assert.ok(inPortals.length >= 1, '1F B 棟正門應有返回 5F 傳送門');

  for (const p of FLOOR_PORTALS) {
    if (p.fromMode === VIEW_MODES.WALK) {
      assert.equal(
        collision.hitsCollider(p.x, p.z, 0.25),
        false,
        `5F 出口傳送門 ${p.id} (${p.x}, ${p.z}) 卡入 5F 牆體或中庭`
      );
      assert.equal(
        isPointBlockedOutdoor(p.targetSpawn.pos[0], p.targetSpawn.pos[2], 0.55),
        false,
        `5F 出口傳送門 ${p.id} 的 1F 落點 (${p.targetSpawn.pos}) 卡入戶外障礙物`
      );
    } else if (p.fromMode === VIEW_MODES.STREET_1F) {
      assert.equal(
        isPointBlockedOutdoor(p.x, p.z, 0.45),
        false,
        `1F 返回傳送門 ${p.id} (${p.x}, ${p.z}) 卡入 B 棟或戶外障礙物`
      );
      assert.equal(
        collision.hitsCollider(p.targetSpawn.pos[0], p.targetSpawn.pos[2], 0.28),
        false,
        `1F 返回傳送門 ${p.id} 的 5F 落點卡入 5F 牆體`
      );
    }
  }
  console.log(`[PASS] 5F ↔ 1F 進出戶外傳送門碰撞與雙向落點測試通過（${outPortals.length} 出 / ${inPortals.length} 進）`);
}

function testOutdoor100mWalkability() {
  const resolveOutdoor = StreetViewSystem.prototype.resolveOutdoorPoint.bind({});

  const S = 1.0;
  // 驗證四面皆涵蓋近 100 公尺探索半徑（v6.3 座標等比 1.5×）
  const cardinalTargets = [
    { name: '西側 100m 廣場', x: -124 * S, z: 44.2 * S, minDoorDist: 100 },
    { name: '東側 100m 創新大道彎道', x: 112 * S, z: 54 * S, minDoorDist: 100 },
    { name: '南側 圓形羅盤廣場', x: -10 * S, z: 104 * S, minDoorDist: 80 },
    { name: '南側 100m 觀景平台', x: -10 * S, z: 121.5 * S, minDoorDist: 98 },
    { name: '正南 100m 探索極限點', x: 0, z: 123 * S, minDoorDist: 100 },
    { name: '北側 北園路廊帶步道', x: -8 * S, z: -54 * S, minDoorDist: 75 },
  ];

  for (const t of cardinalTargets) {
    assert.equal(isPointBlockedOutdoor(t.x, t.z, 0.55), false, `${t.name} (${t.x}, ${t.z}) 不可被阻擋`);
    const d = getDistanceFromBuildingB(t.x, t.z);
    assert.ok(d.fromDoor >= t.minDoorDist, `${t.name} 距 B 棟正門應達 ${t.minDoorDist}m 以上，實得 ${d.fromDoor.toFixed(1)}m`);
  }

  // 驗證北側機車遮雨棚中央行人直通通道全程無阻擋
  for (let z = -29.5 * S; z >= -54.0 * S; z -= 2.0) {
    assert.equal(isPointBlockedOutdoor(-8.0 * S, z, 0.55), false, `北側中央直通通道 (${-8 * S}, ${z}) 不可被阻擋`);
  }

  // 驗證次級障礙物確實擋住會館噴泉池、雕塑池、D 棟西南翼與機車停車排（同時維持 OUTDOOR_OBSTACLES.length === 4）
  assert.equal(OUTDOOR_OBSTACLES.length, 4, '主障礙陣列維持 4 項向後相容契約');
  assert.ok(OUTDOOR_SECONDARY_OBSTACLES.length >= 5, '次級障礙應涵蓋噴泉池、雕塑池、D棟西南翼與機車兩翼');
  const blockedSpots = [
    ['D 棟西南延伸翼內部', -133 * S, 22 * S],
    ['會館前長條噴泉池中央', -106.7 * S, 34.4 * S],
    ['會館雕塑水池中央', -122.1 * S, 21.6 * S],
    ['北側西翼機車排', -24.0 * S, -35.8 * S],
    ['北側東翼機車排', 8.0 * S, -35.8 * S],
  ];
  for (const [label, bx, bz] of blockedSpots) {
    assert.equal(isPointBlockedOutdoor(bx, bz, 0.45), true, `${label} (${bx}, ${bz}) 應被阻擋不可穿入`);
  }

  // 驗證地形高程查詢（木棧道 0.44m、南公園木涼亭 0.28m、B/C 石材廣場 0.16m、一般人行道 0.14m）
  assert.equal(getOutdoorGroundY(-64.0 * S, 27.0 * S), 0.44, '南側木棧道高程應為 0.44m');
  assert.equal(getOutdoorGroundY(-55.4 * S, 6.0 * S), 0.44, '東側木棧觀景台高程應為 0.44m');
  assert.equal(getOutdoorGroundY(-10.0 * S, 82.0 * S), 0.28, '南側公園木涼亭高程應為 0.28m');
  assert.equal(getOutdoorGroundY(0.0, 26.0 * S), 0.16, 'B 棟正門石材廣場高程應為 0.16m');
  assert.equal(getOutdoorGroundY(-10.0 * S, 44.2 * S), 0.14, '創新大道路面高程應為 0.14m');

  // 邊界夾緊與障礙物彈離測試（從建築／水池／機車排內部或超出邊界拉回安全可走座標）
  const edgeCases = [
    [0, 0],                // B 棟中心
    [100 * S, 0],          // C 棟中心
    [-100 * S, 0],         // D 棟中心
    [-63 * S, 4 * S],      // 中央生態水池中心
    [-106.7 * S, 34.4 * S],// 會館前噴泉池中心
    [-122.1 * S, 21.6 * S],// 雕塑水池中心
    [-133 * S, 22 * S],    // D 棟西南延伸翼
    [-24 * S, -35.8 * S],  // 北側西翼機車排
    [-600, 600],           // 遠超西南邊界
    [600, -600],           // 遠超東北邊界
  ];
  for (const [ex, ez] of edgeCases) {
    const safe = resolveOutdoor(ex, ez);
    assert.ok(Number.isFinite(safe.x) && Number.isFinite(safe.z), '解算結果不可為 NaN');
    assert.ok(
      safe.x >= OUTDOOR_WALK_BOUNDS.minX && safe.x <= OUTDOOR_WALK_BOUNDS.maxX,
      `解算 X 超出範圍: ${safe.x}`
    );
    assert.ok(
      safe.z >= OUTDOOR_WALK_BOUNDS.minZ && safe.z <= OUTDOOR_WALK_BOUNDS.maxZ,
      `解算 Z 超出範圍: ${safe.z}`
    );
    assert.equal(
      isPointBlockedOutdoor(safe.x, safe.z, 0.45),
      false,
      `從 (${ex}, ${ez}) 推離後 (${safe.x.toFixed(2)}, ${safe.z.toFixed(2)}) 仍卡於障礙物內`
    );
  }

  assert.ok(STREET_NODES_1F.length >= 29, `1F 街景節點應擴充至至少 29 站（目前 ${STREET_NODES_1F.length} 站）`);
  console.log(`[PASS] 北歐示範園區 100m 戶外全向可走動範圍、地形高程、邊界夾緊與次級水池/機車排防穿模測試通過（${STREET_NODES_1F.length} 站）`);
}

function testOutdoorVillagersAndGenderDistinction() {
  assert.equal(OUTDOOR_VILLAGERS_1F.length, 14, '1F 戶外動森行人應為 14 位');
  const outM = OUTDOOR_VILLAGERS_1F.filter((v) => v.gender === 'm').length;
  const outF = OUTDOOR_VILLAGERS_1F.filter((v) => v.gender === 'f').length;
  assert.equal(outM, 7, '1F 戶外動森男生應為 7 位');
  assert.equal(outF, 7, '1F 戶外動森女生應為 7 位');

  const ids = new Set();
  for (const v of OUTDOOR_VILLAGERS_1F) {
    assert.ok(!ids.has(v.id), `戶外動森角色 ID 重複：${v.id}`);
    ids.add(v.id);
    if (v.mode === 'walk' && Array.isArray(v.waypoints)) {
      for (const wp of v.waypoints) {
        assert.equal(
          isPointBlockedOutdoor(wp.x, wp.z, 0.45),
          false,
          `戶外動森角色 ${v.name} 路徑點 (${wp.x}, ${wp.z}) 卡入障礙物`
        );
      }
    } else if (Array.isArray(v.pos)) {
      assert.equal(
        isPointBlockedOutdoor(v.pos[0], v.pos[1], 0.45),
        false,
        `戶外動森角色 ${v.name} 站位 (${v.pos}) 卡入障礙物`
      );
    }
  }

  // 驗證男女髮型集合 100% 區分無混用（涵蓋 5F 69 人 ＋ 1F 14 人 = 83 位動森角色）
  const maleHairs = new Set();
  const femaleHairs = new Set();
  for (const p of [...EMPLOYEE_ROSTER, ...OUTDOOR_VILLAGERS_1F]) {
    assert.ok(p.gender === 'm' || p.gender === 'f', `${p.name} 缺少有效性別`);
    if (p.gender === 'm') maleHairs.add(p.hairStyle);
    else femaleHairs.add(p.hairStyle);
  }
  const overlap = [...maleHairs].filter((h) => femaleHairs.has(h));
  assert.equal(overlap.length, 0, `男女髮型集合出現重疊：${overlap.join(', ')}`);
  assert.equal(maleHairs.size, 8, `男生動森髮型應有 8 款，實得 ${maleHairs.size}`);
  assert.equal(femaleHairs.size, 9, `女生動森髮型應有 9 款，實得 ${femaleHairs.size}`);

  console.log(
    `[PASS] 動物森友會男女角色區分與 1F 戶外 14 位行人碰撞測試通過（共 83 位角色：男 48／女 35，8 男髮型 vs 9 女髮型 0 重疊）`
  );
}

function testHeartIslandDualStyleBuilder() {
  assert.equal(CHARACTER_STYLES.HEART_ISLAND, 'heart_island');
  assert.equal(CHARACTER_STYLES.ACNH, 'acnh');
  assert.ok(CHARACTER_STYLE_META.heart_island.shortLabel.includes('政策島'));
  assert.ok(CHARACTER_STYLE_META.acnh.shortLabel.includes('動森'));

  // 驗證 PeopleSystem.js 預設建構參數確實以政策島為優先
  const peopleSrc = fs.readFileSync(path.resolve(__dirname, '../src/engine/PeopleSystem.js'), 'utf8');
  assert.ok(
    peopleSrc.includes('initialStyle = CHARACTER_STYLES.HEART_ISLAND'),
    'PeopleSystem 預設人物風格必須為 CHARACTER_STYLES.HEART_ISLAND（政策島優先）'
  );

  // 驗證所有 83 位角色（5F 69 人 + 1F 14 人）皆可成功建構 HEART 政策島霧面黏土公仔且骨架完整、零 NaN
  const hiGeo = buildHeartIslandSharedGeometries();
  for (const [k, g] of Object.entries(hiGeo)) {
    assert.ok(g && g.attributes && g.attributes.position && g.attributes.position.count > 0, `政策島共用幾何 ${k} 無有效頂點`);
    const arr = g.attributes.position.array;
    for (let i = 0; i < arr.length; i += 1) {
      assert.ok(Number.isFinite(arr[i]), `政策島共用幾何 ${k} 頂點含 NaN/Infinity`);
    }
  }

  const matCache = new Map();
  const getCachedMat = (k, f) => {
    if (!matCache.has(k)) matCache.set(k, f());
    return matCache.get(k);
  };
  const dummyMat = new THREE.MeshStandardMaterial();
  const dummyPropMats = {
    slipperBlue: dummyMat,
    slipperWhite: dummyMat,
    slipperBlack: dummyMat,
    flipFlopNavy: dummyMat,
    clogGrey: dummyMat,
    headphoneBand: dummyMat,
    headphoneAccent: dummyMat,
  };
  const dummyAcnShared = {
    flipFlopStrapsMerged: new THREE.BoxGeometry(0.05, 0.02, 0.1),
    clogUpper: new THREE.CapsuleGeometry(0.05, 0.08, 4, 8),
  };

  const all83 = [
    ...EMPLOYEE_ROSTER.map((s) => ({ ...s, isOutdoor: false })),
    ...OUTDOOR_VILLAGERS_1F.map((s) => ({ ...s, isOutdoor: true })),
  ];
  assert.equal(all83.length, 83);

  let builtCount = 0;
  for (let i = 0; i < all83.length; i += 1) {
    const spec = all83[i];
    const badge = getHeartIslandDeptBadge(spec);
    assert.ok(badge && badge.char && badge.char.length === 1, `${spec.name} 政策島圓形標章無效`);

    const { bodyRig, rig } = buildHeartIslandRig({
      spec,
      idx: i,
      isTouch: false,
      geo: hiGeo,
      acnSharedGeo: dummyAcnShared,
      propMats: dummyPropMats,
      getCachedMat,
      attachProps: null,
    });
    assert.equal(bodyRig.name, 'HeartIslandRig');
    assert.ok(rig.pelvisPivot && rig.torsoPivot && rig.headPivot, `${spec.name} 缺少主骨架`);
    assert.ok(rig.leftArm?.hand && rig.rightArm?.hand, `${spec.name} 缺少雙手骨架`);
    assert.ok(rig.leftLeg?.kneePivot && rig.rightLeg?.kneePivot, `${spec.name} 缺少雙腿骨架`);
    builtCount += 1;
  }

  // 釋放測試用幾何與材質
  Object.values(hiGeo).forEach((g) => g.dispose());
  Object.values(dummyAcnShared).forEach((g) => g.dispose());
  matCache.forEach((m) => m.dispose());
  dummyMat.dispose();

  console.log(
    `[PASS] HEART 政策島霧面黏土公仔建構、優先預設與全體 ${builtCount}/83 位角色骨架／圓標驗證通過`
  );
}

function testWorkSeatAndFreeRoamContract() {
  assert.equal(OFFICE_ACTIVITY_MODES.WORK_SEATED, 'work_seated');
  assert.equal(OFFICE_ACTIVITY_MODES.FREE_ROAM, 'free_roam');
  assert.equal(DAY_NIGHT_MODES.DAY, 'day');
  assert.equal(DAY_NIGHT_MODES.NIGHT, 'night');
  assert.equal(LIGHTING_PRESETS.nordic_night?.isNight, true, '應定義星空夜晚光照設定 nordic_night');

  const peopleSrc = fs.readFileSync(path.resolve(__dirname, '../src/engine/PeopleSystem.js'), 'utf8');
  assert.ok(
    peopleSrc.includes('initialActivityMode = OFFICE_ACTIVITY_MODES.FREE_ROAM'),
    'PeopleSystem 預設辦公狀態應為 FREE_ROAM（預設自由時間，點回位辦公才全員坐好）'
  );

  const collision = new CollisionSystem(SCENE_MANIFEST, 0.18);
  const seats = [];
  let freeWalkers = 0;

  for (const emp of EMPLOYEE_ROSTER) {
    assert.ok(emp.workSeat && Array.isArray(emp.workSeat.pos) && emp.workSeat.pos.length === 2, `${emp.name} 缺少 workSeat.pos`);
    const [wx, wz] = emp.workSeat.pos;
    assert.equal(collision.hitsCollider(wx, wz, 0.18), false, `${emp.name} 回位辦公座位 (${wx}, ${wz}) 碰撞牆體或柱子`);
    for (const prev of seats) {
      const d = Math.hypot(wx - prev.x, wz - prev.z);
      assert.ok(d >= 0.72, `回位辦公座位重疊：${emp.name} 與 ${prev.name} 僅相距 ${d.toFixed(2)}m`);
    }
    seats.push({ name: emp.name, x: wx, z: wz });
    if (emp.mode === 'walk' || emp.freeWalk) freeWalkers += 1;
  }

  assert.equal(seats.length, 69, '全體 69 位員工皆須具備獨立辦公座位');
  assert.ok(freeWalkers >= 15, `自由時間應有至少 15 位同仁可自由走動，實得 ${freeWalkers}`);
  console.log(
    `[PASS] 全員回位辦公（69/69 獨立零重疊座位）與自由時間走動（${freeWalkers} 位巡行）契約驗證通過`
  );
}

testPortalsAndTransitions();
testOutdoor100mWalkability();
testOutdoorVillagersAndGenderDistinction();
testHeartIslandDualStyleBuilder();
testWorkSeatAndFreeRoamContract();
