import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { VIEW_MODES } from './constants.js';

/**
 * 北歐示範園區「收藏級活體微縮模型 × 動態天氣 × 協調夜景燈光秀」核心系統（v8.0）
 * ---------------------------------------------------------------------------------
 * 參考收藏級建築微縮模型標準打造，100% 零外部貼圖、零 CDN、全程序化 InstancedMesh 高效渲染：
 * 1. 漂浮島地質剖面基座：表層綠帶收邊 → 紅土層 → 玄武岩切面崖壁 → 岩盤底核與垂掛藤蔓（位於 Y = -0.35m 下方，絕不干擾 1F 街景）
 * 2. 天空漂浮立體雲朵：16 朵分層體素感立體雲隨風緩慢飄移，隨晨／晝／夕陽／夜景／雷陣雨即時換色與變速
 * 3. 活體園區動態交通與生命力：
 *    - 台灣高鐵 700T 流線五節高架列車（沿北側景觀高架橋往返馳騁，夜間窗格與車燈同步發光）
 *    - 創新大道雙向 12 輛立體車輛與北歐示範接駁巴士（含車輪、夜間頭燈與紅尾燈）
 *    - 會館噴泉與中央生態池拋物線水花粒子（180 顆水珠）＋ 水面擴散波紋 ＋ 6 尾錦鯉 8 字悠游
 *    - 高空民航客機（紅綠翼尖閃燈＋淡出凝結尾跡雲）定期飛越示範園區天際
 *    - B 棟屋頂 NORDIC Wi-Fi 7 動態光環與園區微風動態雕塑
 * 4. 夜景全園點燈與協調變色燈光秀：
 *    - B／C／D 棟數百格辦公室夜景亮燈窗格（暖金／柔白／科技藍）
 *    - 26 盞園區景觀路燈與水岸地燈（發光燈球與柔光地面暈）
 *    - B 棟鑽石中庭、屋頂光環、生態池噴泉水柱與 D 棟會館同步上演「寶石藍 → 極光青 → 香檳金 → 紫羅蘭」協調變色燈光秀
 * 5. 午後雷陣雨系統（Tropical Thunderstorm）：
 *    - 900 條 3D 傾斜雨絲（自動避開 5F 室內天花區，於挑空中庭天井與落地窗外真實落下！）
 *    - 48 個水面與廣場雨滴濺花波紋環
 *    - 不定期雙重脈衝雷電閃光與高空鋸齒閃電光弧
 * 6. 可點擊 3D 園區地標名牌（8 座北歐示範園區核心建築與景觀地標，點擊顯示建築解說並一鍵飛往）
 */

export const CAMPUS_LANDMARKS = [
  {
    id: 'lm_nordic_hq',
    name: 'NordicTech總部（B 棟 5F）',
    badge: '總部核心',
    icon: '🏢',
    color: '#0062B8',
    pos: [0.0, 54.5, 0.0],
    summary: '北歐智慧科技園區 B 棟 5 樓（2A～2H 全層 1:1 實景），集結研發、射頻實驗室、業務協作與智慧小產線，共 69 位同仁。',
    actionLabel: '飛入 5F 迎賓交誼廳',
    target: { mode: VIEW_MODES.WALK, roomId: '2C_BAR_LOUNGE' },
  },
  {
    id: 'lm_atrium_balcony',
    name: '5F 中央挑空弧形觀景欄杆',
    badge: '觀景亮點',
    icon: '🏛️',
    color: '#3B82F6',
    pos: [-1.15, 24.5, -5.5],
    summary: '波浪弧形白橡木與清玻璃護欄，可直接貼靠扶手往下俯瞰五層挑空中庭天井與創新大道街景。',
    actionLabel: '站上弧形欄杆俯瞰',
    target: { mode: VIEW_MODES.WALK, customSpawn: { pos: [-1.15, 20.68, -5.42], yaw: 3.12, pitch: -0.32 } },
  },
  {
    id: 'lm_eco_pond',
    name: '中央生態水池・噴泉與錦鯉棧道',
    badge: '親水景觀',
    icon: '🌊',
    color: '#0EA5E9',
    pos: [-63.0, 6.5, 6.5],
    summary: 'B 棟與 D 棟之間的生態水景核心，擁有親水木棧道、動態水花噴泉與錦鯉水池，入夜點亮水岸暖燈。',
    actionLabel: '走上親水木棧道',
    target: { mode: VIEW_MODES.STREET_1F, customSpawn: { pos: [-63.5, 2.02, 26.8], yaw: 0.12, pitch: -0.06 } },
  },
  {
    id: 'lm_clubhouse',
    name: 'D 棟 園區運動館 會館／7-11／北歐咖啡館',
    badge: '生活機能',
    icon: '☕',
    color: '#F59E0B',
    pos: [-102.0, 26.0, 22.0],
    summary: '園區生活補給中心，整合 園區便利商店、北歐手沖咖啡館露天座、美食街、雕塑噴泉池與運動會館。',
    actionLabel: '前往會館廣場',
    target: { mode: VIEW_MODES.STREET_1F, customSpawn: { pos: [-88.0, 1.72, 24.0], yaw: 0.72, pitch: 0.04 } },
  },
  {
    id: 'lm_hsr_viaduct',
    name: '示範園區高架台灣高鐵 700T 景觀線',
    badge: '動態交通',
    icon: '🚄',
    color: '#EA580C',
    pos: [6.0, 21.0, -62.0],
    summary: '象徵示範園區高鐵特區高速聯外動能，橘白流線 700T 列車沿高架橋穩定馳騁，夜晚呈現溫暖車廂燈火。',
    actionLabel: '鳥瞰高鐵高架視角',
    target: { mode: VIEW_MODES.CAMPUS, aerialPreset: { pos: [-78.0, 56.0, -118.0], target: [4.0, 16.0, -48.0] } },
  },
  {
    id: 'lm_c_building',
    name: 'C 棟科技研發大樓（創新大道 108 號）',
    badge: '園區鄰棟',
    icon: '🏗️',
    color: '#6366F1',
    pos: [108.0, 48.0, 0.0],
    summary: '鄰接 B 棟東側之現代玻璃帷幕科技廠辦，地下連通 B1–B3 智慧停車場與 EVALUE 充電車位。',
    actionLabel: '前往 C 棟前庭',
    target: { mode: VIEW_MODES.STREET_1F, customSpawn: { pos: [84.0, 1.72, 34.0], yaw: -0.35, pitch: 0.08 } },
  },
  {
    id: 'lm_innovation_monolith',
    name: '示範園區入口石碑 × 創新大道車流',
    badge: '主入口大道',
    icon: '🚌',
    color: '#10B981',
    pos: [-26.5, 8.0, 42.0],
    summary: '創新大道雙向林蔭大道、園區入口石碑、綠底斑馬線與北歐示範園區接駁巴士站。',
    actionLabel: '前往創新大道口',
    target: { mode: VIEW_MODES.STREET_1F, customSpawn: { pos: [-10.5, 1.72, 44.2], yaw: 0.0, pitch: 0.08 } },
  },
  {
    id: 'lm_south_park',
    name: '南側生態森林公園・景觀木涼亭',
    badge: '100m 綠肺',
    icon: '🌳',
    color: '#22C55E',
    pos: [-10.0, 11.5, 82.0],
    summary: '跨過創新大道即可步入 100 公尺綠蔭森林公園，設有木造景觀涼亭與圓形羅盤廣場。',
    actionLabel: '漫步森林公園',
    target: { mode: VIEW_MODES.STREET_1F, customSpawn: { pos: [-10.0, 1.72, 72.0], yaw: 3.14, pitch: 0.04 } },
  },
];

const SHOW_PALETTE = [
  new THREE.Color(0x38bdf8), // 寶石科技藍
  new THREE.Color(0x2dd4bf), // 極光翡翠青
  new THREE.Color(0xfbbf24), // 香檳晨曦金
  new THREE.Color(0xe879f9), // 霓虹紫羅蘭
];

export class CampusDioramaSystem {
  constructor(scene, landmarksLayer, onSelectLandmark, options = {}) {
    this.scene = scene;
    this.landmarksLayer = landmarksLayer;
    this.onSelectLandmark = onSelectLandmark;
    this.isMobile = Boolean(options.isMobile);

    this.root = new THREE.Group();
    this.root.name = 'CampusDiorama_v8_Root';
    this.scene.add(this.root);

    this.currentMode = VIEW_MODES.WALK;
    this.lightingMode = 'nordic_day';
    this.isNightMode = false;
    this.isStormMode = false;
    this.landmarksEnabled = true;

    this._dummy = new THREE.Object3D();
    this._colorA = new THREE.Color();
    this._colorB = new THREE.Color();
    this._projVec = new THREE.Vector3();

    // 統計實體計數（供即時效能統計面板顯示）
    this.stats = {
      animatedEntities: 0,
      dioramaMeshes: 0,
      rainCount: 0,
      windowCount: 0,
      cloudCount: 0,
    };

    // 雷電狀態
    this._lightningTimer = 3.2;
    this._lightningFlash = 0;
    this._lightningSubPulse = 0;

    // 1. 建構收藏級漂浮島地質剖面基座
    this._buildFloatingIslandPlinth();
    // 2. 建構天空漂浮體素雲朵
    this._buildDriftingClouds();
    // 3. 建構台灣高鐵 700T 高架橋與動態列車
    this._buildElevatedHsrTrain();
    // 4. 建構創新大道動態雙向車流與北歐示範接駁巴士
    this._buildMovingTraffic();
    // 5. 建構噴泉拋物線水花粒子、水面波紋與生態池錦鯉
    this._buildFountainsAndPondLife();
    // 6. 建構定期飛越高空的民航客機與凝結尾跡
    this._buildSkyAircraft();
    // 7. 建構夜間大樓亮燈窗格、路燈與協調變色燈光秀
    this._buildNightWindowsStreetlightsAndShow();
    // 8. 建構午後雷陣雨 3D 雨絲、地面濺花與雷電光弧
    this._buildThunderstormSystem();
    // 9. 建構 5F 挑空中庭與交誼廳落地窗晨昏柔和建築體積陽光光束（v9.2 P3 單次繪製呼叫）
    this._buildArchitecturalSunbeams();
    // 10. 建構可點擊 3D 地標名牌 DOM 節點
    this._buildLandmarkPins();

    this.setLightingState('nordic_day');
    this.setMode(VIEW_MODES.WALK);
  }

  _buildFloatingIslandPlinth() {
    this.islandGroup = new THREE.Group();
    this.islandGroup.name = 'FloatingIsland_GeologicalPlinth';

    // 基地範圍對齊 B/C/D 棟與 100m 園區（中心偏移 (-4, 28)，寬 376m × 深 218m），頂面緊貼 Y = -0.35m 絕不壓過 1F 路面
    const cx = -4;
    const cz = 28;
    const layers = [
      { w: 378, d: 220, h: 3.1, y: -1.9, color: 0x5c8c53, rough: 0.92 },   // 表層苔蘚草坡收邊
      { w: 364, d: 208, h: 6.2, y: -6.5, color: 0x8b6246, rough: 0.94 },   // 紅棕表土層
      { w: 332, d: 186, h: 9.0, y: -14.1, color: 0x6f6860, rough: 0.91 },  // 層狀砂頁岩層
      { w: 282, d: 156, h: 11.5, y: -24.3, color: 0x505761, rough: 0.88 }, // 玄武岩切面岩盤
      { w: 214, d: 116, h: 12.0, y: -36.0, color: 0x3b424c, rough: 0.86 }, // 深層花崗基底核心
    ];

    layers.forEach((l, idx) => {
      const geo = new THREE.BoxGeometry(l.w, l.h, l.d);
      const mat = new THREE.MeshStandardMaterial({
        color: l.color,
        roughness: l.rough,
        metalness: idx >= 3 ? 0.08 : 0.02,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(cx, l.y, cz);
      mesh.receiveShadow = true;
      this.islandGroup.add(mesh);
      this.stats.dioramaMeshes += 1;
    });

    // 沿漂浮島崖邊分布立體岩石切塊與垂掛綠藤（InstancedMesh 高效批次繪製）
    const rockGeo = new THREE.BoxGeometry(1, 1, 1);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.05,
    });
    const rockSpecs = [];
    const palette = [0x6b7280, 0x575d66, 0x836148, 0x4b5563, 0x5f8b55];
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 92; i += 1) {
      const side = i % 4;
      const t = rand() * 2 - 1;
      const tier = Math.floor(rand() * 3);
      const halfW = [182, 165, 138][tier];
      const halfD = [104, 92, 76][tier];
      const baseY = [-6.5, -15.5, -26.0][tier];
      let px = cx;
      let pz = cz;
      if (side === 0) {
        px = cx + t * halfW;
        pz = cz + halfD + (rand() - 0.5) * 6;
      } else if (side === 1) {
        px = cx + t * halfW;
        pz = cz - halfD + (rand() - 0.5) * 6;
      } else if (side === 2) {
        px = cx + halfW + (rand() - 0.5) * 6;
        pz = cz + t * halfD;
      } else {
        px = cx - halfW + (rand() - 0.5) * 6;
        pz = cz + t * halfD;
      }
      const sx = 9 + rand() * 14;
      const sy = 5 + rand() * 11;
      const sz = 9 + rand() * 14;
      const isVine = tier === 0 && rand() > 0.62;
      rockSpecs.push({
        x: px,
        y: isVine ? -4.2 - rand() * 5.0 : baseY - rand() * 4.0,
        z: pz,
        sx: isVine ? 2.4 + rand() * 2.2 : sx,
        sy: isVine ? 5.5 + rand() * 7.5 : sy,
        sz: isVine ? 2.4 + rand() * 2.2 : sz,
        ry: (rand() - 0.5) * 0.25,
        color: isVine ? 0x4e8549 : palette[Math.floor(rand() * 4)],
      });
    }

    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockSpecs.length);
    const cTmp = new THREE.Color();
    rockSpecs.forEach((r, idx) => {
      this._dummy.position.set(r.x, r.y, r.z);
      this._dummy.rotation.set(0, r.ry, 0);
      this._dummy.scale.set(r.sx, r.sy, r.sz);
      this._dummy.updateMatrix();
      rockInst.setMatrixAt(idx, this._dummy.matrix);
      cTmp.setHex(r.color);
      rockInst.setColorAt(idx, cTmp);
    });
    rockInst.instanceMatrix.needsUpdate = true;
    if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
    this.islandGroup.add(rockInst);
    this.stats.dioramaMeshes += 1;

    // 底部發光晶脈底座核（收藏模型微懸浮光感）
    const coreGeo = new THREE.OctahedronGeometry(22, 0);
    this.islandCoreMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.25,
    });
    const coreMesh = new THREE.Mesh(coreGeo, this.islandCoreMat);
    coreMesh.scale.set(2.4, 0.72, 1.5);
    coreMesh.position.set(cx, -44.5, cz);
    this.islandGroup.add(coreMesh);
    this.stats.dioramaMeshes += 1;

    this.root.add(this.islandGroup);
  }

  _buildDriftingClouds() {
    this.cloudsGroup = new THREE.Group();
    this.cloudsGroup.name = 'DriftingVoxelClouds';
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.0,
      transparent: true,
      opacity: 0.90,
    });

    const puffGeo = new THREE.BoxGeometry(1, 1, 1);
    const cloudCount = this.isMobile ? 10 : 16;
    const puffs = [
      [0, 0, 0, 14, 5.2, 8.5],
      [-7.5, -0.6, 1.2, 9.0, 4.0, 7.0],
      [7.8, -0.4, -0.8, 9.5, 4.2, 7.2],
      [1.2, 2.8, 0.4, 8.5, 3.8, 6.2],
      [-3.2, 2.2, -1.2, 6.8, 3.2, 5.6],
    ];
    this._cloudPuffSpecs = puffs;
    this.clouds = [];
    this.cloudsInst = new THREE.InstancedMesh(puffGeo, this.cloudMat, cloudCount * puffs.length);
    this.cloudsInst.frustumCulled = false;

    for (let i = 0; i < cloudCount; i += 1) {
      const baseScale = 1.0 + (i % 4) * 0.28;
      const x = -250 + (i / cloudCount) * 500 + ((i * 37) % 40) - 20;
      const y = 74 + (i % 5) * 7.5;
      const z = -155 + ((i * 73) % 310);
      this.clouds.push({
        x,
        y,
        z,
        baseY: y,
        baseScale,
        speed: 1.8 + (i % 4) * 0.65,
        phase: i * 1.17,
      });
    }
    this._syncCloudInstances();
    this.cloudsGroup.add(this.cloudsInst);

    this.stats.cloudCount = cloudCount;
    this.stats.animatedEntities += cloudCount;
    this.stats.dioramaMeshes += 1;
    this.root.add(this.cloudsGroup);
  }

  _syncCloudInstances() {
    if (!this.cloudsInst || !this._cloudPuffSpecs) return;
    let idx = 0;
    for (let i = 0; i < this.clouds.length; i += 1) {
      const c = this.clouds[i];
      const bs = c.baseScale;
      for (let p = 0; p < this._cloudPuffSpecs.length; p += 1) {
        const [px, py, pz, sx, sy, sz] = this._cloudPuffSpecs[p];
        this._dummy.position.set(c.x + px * bs, c.y + py * bs, c.z + pz * bs);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(sx * bs, sy * bs, sz * bs);
        this._dummy.updateMatrix();
        this.cloudsInst.setMatrixAt(idx, this._dummy.matrix);
        idx += 1;
      }
    }
    this.cloudsInst.instanceMatrix.needsUpdate = true;
  }

  _buildElevatedHsrTrain() {
    this.hsrGroup = new THREE.Group();
    this.hsrGroup.name = 'Nordic_HSR_700T_Viaduct';

    const trackZ = -62.0;
    const deckY = 14.5;
    const spanLen = 372.0;
    const cx = -4.0;

    // 1. 高架混凝土橋面、雙側隔音牆、橋墩與軌道（合併為 2 個批次網格，節省 31 次繪製呼叫）
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, roughness: 0.86, metalness: 0.05 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x5b6470, roughness: 0.45, metalness: 0.65 });
    const concreteGeos = [];
    const railGeos = [];

    const deckGeo = new THREE.BoxGeometry(spanLen, 1.35, 8.2);
    deckGeo.translate(cx, deckY - 0.68, trackZ);
    concreteGeos.push(deckGeo);

    for (const sgn of [-1, 1]) {
      const pGeo = new THREE.BoxGeometry(spanLen, 1.15, 0.36);
      pGeo.translate(cx, deckY + 0.55, trackZ + sgn * 3.92);
      concreteGeos.push(pGeo);
    }
    for (const railOff of [-1.85, -0.85, 0.85, 1.85]) {
      const rGeo = new THREE.BoxGeometry(spanLen, 0.16, 0.14);
      rGeo.translate(cx, deckY + 0.08, trackZ + railOff);
      railGeos.push(rGeo);
    }

    for (let px = -170; px <= 166; px += 28) {
      const pil = new THREE.BoxGeometry(2.4, deckY + 0.4, 3.2);
      pil.translate(px, (deckY - 1.2) * 0.5, trackZ);
      concreteGeos.push(pil);
      const cap = new THREE.BoxGeometry(3.2, 1.1, 7.6);
      cap.translate(px, deckY - 1.5, trackZ);
      concreteGeos.push(cap);
    }

    const mergedConcrete = mergeGeometries(concreteGeos, false);
    concreteGeos.forEach((g) => g.dispose());
    const viaductConcreteMesh = new THREE.Mesh(mergedConcrete, concreteMat);
    viaductConcreteMesh.castShadow = true;
    viaductConcreteMesh.receiveShadow = true;
    this.hsrGroup.add(viaductConcreteMesh);

    const mergedRails = mergeGeometries(railGeos, false);
    railGeos.forEach((g) => g.dispose());
    this.hsrGroup.add(new THREE.Mesh(mergedRails, railMat));

    // 2. 台灣高鐵 700T 橘白流線五節列車
    this.hsrTrain = new THREE.Group();
    this.hsrTrain.position.set(-140, deckY + 0.25, trackZ + 1.35);

    const bodyWhite = new THREE.MeshStandardMaterial({ color: 0xf7f9fc, roughness: 0.28, metalness: 0.18 });
    const hsrOrange = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35, metalness: 0.15 });
    const darkRoof = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.25 });
    this.hsrWindowMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0xffd78a,
      emissiveIntensity: 0.15,
      roughness: 0.2,
      metalness: 0.6,
    });
    this.hsrHeadlightMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e1,
      emissive: 0xfff3c4,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    this.hsrTaillightMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xff2222,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });

    const carCount = 5;
    const carLen = 11.4;
    const gap = 0.45;
    const totalLen = carCount * carLen + (carCount - 1) * gap;

    for (let i = 0; i < carCount; i += 1) {
      const carX = -totalLen * 0.5 + carLen * 0.5 + i * (carLen + gap);
      const car = new THREE.Group();
      car.position.set(carX, 0, 0);

      // 車體
      const hull = new THREE.Mesh(new THREE.BoxGeometry(carLen, 2.55, 2.75), bodyWhite);
      hull.position.y = 1.6;
      hull.castShadow = true;
      car.add(hull);

      // 招牌高鐵橘色腰帶條紋
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(carLen + 0.04, 0.34, 2.81), hsrOrange);
      stripe.position.y = 1.18;
      car.add(stripe);

      // 深灰空調車頂
      const roof = new THREE.Mesh(new THREE.BoxGeometry(carLen - 0.6, 0.32, 2.1), darkRoof);
      roof.position.y = 2.95;
      car.add(roof);

      // 雙側車窗帶
      const winBand = new THREE.Mesh(new THREE.BoxGeometry(carLen - 1.1, 0.66, 2.82), this.hsrWindowMat);
      winBand.position.y = 1.98;
      car.add(winBand);

      // 轉向架底部
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(carLen - 0.8, 0.48, 2.15), darkRoof);
      bogie.position.y = 0.26;
      car.add(bogie);

      // 首尾鴨嘴流線車頭
      if (i === 0 || i === carCount - 1) {
        const dir = i === carCount - 1 ? 1 : -1;
        const nose = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.55, 2.42), bodyWhite);
        nose.position.set(dir * (carLen * 0.5 + 1.35), 1.15, 0);
        nose.rotation.z = -dir * 0.16;
        car.add(nose);

        const noseStripe = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.28, 2.48), hsrOrange);
        noseStripe.position.set(dir * (carLen * 0.5 + 1.35), 0.92, 0);
        noseStripe.rotation.z = -dir * 0.16;
        car.add(noseStripe);

        const lampMat = dir === 1 ? this.hsrHeadlightMat : this.hsrTaillightMat;
        for (const lz of [-0.72, 0.72]) {
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.42), lampMat);
          lamp.position.set(dir * (carLen * 0.5 + 2.82), 1.02, lz);
          car.add(lamp);
        }
      }

      this.hsrTrain.add(car);
    }

    this.hsrGroup.add(this.hsrTrain);
    this.hsrPosX = -155;
    this.hsrDir = 1;
    this.stats.animatedEntities += 1;
    this.stats.dioramaMeshes += 12;
    this.root.add(this.hsrGroup);
  }

  _buildMovingTraffic() {
    this.trafficGroup = new THREE.Group();
    this.trafficGroup.name = 'Innovation1stRd_AnimatedTraffic';

    this.carHeadlightMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfff3c4,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });
    this.carTaillightMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xff2b2b,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.18, metalness: 0.65 });

    // 創新大道雙向車道（西向 z = 41.8、東向 z = 46.8，平穩貼地 Y = 0.16m）
    const specs = [
      { kind: 'shuttle', lane: 1, x: -95, speed: 12.5, color: 0x0052a3 }, // 北歐示範藍白接駁巴士
      { kind: 'sedan', lane: 1, x: -32, speed: 15.8, color: 0xe2e8f0 },
      { kind: 'sedan', lane: 1, x: 24, speed: 14.2, color: 0x0f766e },
      { kind: 'van', lane: 1, x: 88, speed: 13.0, color: 0xf8fafc },
      { kind: 'sedan', lane: 1, x: 142, speed: 16.5, color: 0xef4444 },
      { kind: 'sedan', lane: 1, x: -148, speed: 14.8, color: 0xf59e0b },
      { kind: 'shuttle', lane: -1, x: 105, speed: 12.2, color: 0x0284c7 }, // 園區往高鐵接駁巴士
      { kind: 'sedan', lane: -1, x: 42, speed: 15.4, color: 0x334155 },
      { kind: 'sedan', lane: -1, x: -18, speed: 16.2, color: 0xf1f5f9 },
      { kind: 'van', lane: -1, x: -72, speed: 13.4, color: 0x10b981 },
      { kind: 'sedan', lane: -1, x: -125, speed: 15.0, color: 0x6366f1 },
      { kind: 'sedan', lane: -1, x: 155, speed: 14.4, color: 0xfb7185 },
    ];

    this.vehicles = [];
    for (const sp of specs) {
      const vg = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: sp.color, roughness: 0.32, metalness: 0.25 });
      const isBus = sp.kind === 'shuttle';
      const isVan = sp.kind === 'van';
      const len = isBus ? 7.8 : isVan ? 4.8 : 4.2;
      const wid = isBus ? 2.25 : 1.82;
      const bodyH = isBus ? 2.35 : isVan ? 1.72 : 0.85;

      const body = new THREE.Mesh(new THREE.BoxGeometry(len, bodyH, wid), bodyMat);
      body.position.y = 0.42 + bodyH * 0.5;
      body.castShadow = true;
      vg.add(body);

      if (isBus) {
        const band = new THREE.Mesh(
          new THREE.BoxGeometry(len + 0.04, 0.72, wid + 0.04),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
        );
        band.position.y = 1.15;
        vg.add(band);
        const win = new THREE.Mesh(new THREE.BoxGeometry(len - 0.6, 0.82, wid + 0.06), glassMat);
        win.position.y = 2.02;
        vg.add(win);
      } else if (isVan) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(len * 0.42, 0.65, wid + 0.05), glassMat);
        win.position.set(len * 0.2, 1.56, 0);
        vg.add(win);
      } else {
        const cab = new THREE.Mesh(new THREE.BoxGeometry(len * 0.52, 0.68, wid * 0.86), bodyMat);
        cab.position.set(-0.18, 1.52, 0);
        vg.add(cab);
        const win = new THREE.Mesh(new THREE.BoxGeometry(len * 0.46, 0.52, wid * 0.9), glassMat);
        win.position.set(-0.18, 1.54, 0);
        vg.add(win);
      }

      // 4 顆車輪、雙頭燈與雙尾燈各自合併為單一幾何（每輛車由 11 次呼叫降至 4～5 次）
      const wx = len * 0.32;
      const wheelParts = [];
      for (const sx of [-wx, wx]) {
        for (const sz of [-wid * 0.48, wid * 0.48]) {
          const wg = new THREE.BoxGeometry(0.68, 0.68, 0.24);
          wg.translate(sx, 0.36, sz);
          wheelParts.push(wg);
        }
      }
      const wheelsMerged = mergeGeometries(wheelParts, false);
      wheelParts.forEach((g) => g.dispose());
      vg.add(new THREE.Mesh(wheelsMerged, wheelMat));

      const hlParts = [];
      const tlParts = [];
      for (const sz of [-wid * 0.32, wid * 0.32]) {
        const hlg = new THREE.BoxGeometry(0.14, 0.22, 0.34);
        hlg.translate(len * 0.5 + 0.04, 0.76, sz);
        hlParts.push(hlg);
        const tlg = new THREE.BoxGeometry(0.14, 0.22, 0.34);
        tlg.translate(-len * 0.5 - 0.04, 0.76, sz);
        tlParts.push(tlg);
      }
      const hlMerged = mergeGeometries(hlParts, false);
      const tlMerged = mergeGeometries(tlParts, false);
      hlParts.forEach((g) => g.dispose());
      tlParts.forEach((g) => g.dispose());
      vg.add(new THREE.Mesh(hlMerged, this.carHeadlightMat));
      vg.add(new THREE.Mesh(tlMerged, this.carTaillightMat));

      const zPos = sp.lane === 1 ? 46.8 : 41.8;
      vg.position.set(sp.x, 0.16, zPos);
      vg.rotation.y = sp.lane === 1 ? 0 : Math.PI;
      this.trafficGroup.add(vg);
      this.vehicles.push({ group: vg, lane: sp.lane, speed: sp.speed, x: sp.x, z: zPos });
    }

    this.stats.animatedEntities += this.vehicles.length;
    this.stats.dioramaMeshes += this.vehicles.length;
    this.root.add(this.trafficGroup);
  }

  _buildFountainsAndPondLife() {
    this.waterLifeGroup = new THREE.Group();
    this.waterLifeGroup.name = 'Fountains_And_KoiPond_Life';

    // 1. 拋物線噴泉水珠粒子（4 座噴頭：生態池中央＋會館前噴泉×2＋雕塑水池×1）
    this.fountainEmitters = [
      { x: -63.1, y: 0.28, z: 6.5, height: 3.4, spread: 1.55 },   // 中央生態水池噴泉
      { x: -96.5, y: 0.45, z: 34.4, height: 2.8, spread: 1.25 },  // D 棟會館東側噴泉
      { x: -115.5, y: 0.45, z: 34.4, height: 2.8, spread: 1.25 }, // D 棟會館西側噴泉
      { x: -122.1, y: 0.55, z: 21.6, height: 2.5, spread: 1.15 }, // 《水流雕塑》水池噴泉
    ];

    const dropCount = this.isMobile ? 96 : 180;
    const dropGeo = new THREE.BoxGeometry(0.16, 0.26, 0.16);
    this.fountainMat = new THREE.MeshStandardMaterial({
      color: 0xe0f7ff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.25,
      roughness: 0.12,
      transparent: true,
      opacity: 0.85,
    });
    this.fountainMesh = new THREE.InstancedMesh(dropGeo, this.fountainMat, dropCount);
    this.fountainDrops = [];
    for (let i = 0; i < dropCount; i += 1) {
      const em = this.fountainEmitters[i % this.fountainEmitters.length];
      const ang = (i * 2.39996) % (Math.PI * 2);
      const rad = 0.35 + ((i * 19) % 100) / 100 * 0.65;
      this.fountainDrops.push({
        em,
        ang,
        rad,
        phase: (i / dropCount) + ((i * 7) % 13) * 0.03,
        speed: 0.72 + ((i * 11) % 7) * 0.05,
      });
    }
    this.waterLifeGroup.add(this.fountainMesh);

    // 2. 噴泉水面擴散波紋環
    const ringGeo = new THREE.RingGeometry(0.55, 0.78, 24);
    ringGeo.rotateX(-Math.PI * 0.5);
    this.rippleMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.ripples = [];
    this.fountainEmitters.forEach((em, idx) => {
      for (let k = 0; k < 2; k += 1) {
        const rm = new THREE.Mesh(ringGeo, this.rippleMat.clone());
        rm.position.set(em.x, em.y + 0.03, em.z);
        this.waterLifeGroup.add(rm);
        this.ripples.push({ mesh: rm, phase: idx * 0.25 + k * 0.5 });
      }
    });

    // 3. 生態池 6 尾立體錦鯉（紅白／金橘悠游）
    const koiColors = [0xf97316, 0xef4444, 0xfbbf24, 0xf8fafc, 0xfb923c, 0xef4444];
    this.koiFish = [];
    for (let i = 0; i < koiColors.length; i += 1) {
      const kg = new THREE.Group();
      const kMat = new THREE.MeshStandardMaterial({ color: koiColors[i], roughness: 0.35, metalness: 0.1 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.72), kMat);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.12, 0.34), kMat);
      tail.position.set(0, 0, -0.48);
      kg.add(body, tail);
      this.waterLifeGroup.add(kg);
      this.koiFish.push({
        group: kg,
        tail,
        cx: -63.0 + (i % 2 === 0 ? -1.8 : 2.2),
        cz: 4.5 + (i - 2.5) * 3.8,
        rx: 2.8 + (i % 3) * 0.85,
        rz: 3.4 + (i % 2) * 1.1,
        speed: 0.42 + (i % 3) * 0.11,
        phase: i * 1.1,
      });
    }

    // 4. B 棟屋頂 NORDIC Wi-Fi 7 動態訊號光環
    this.rooftopBeaconGroup = new THREE.Group();
    this.rooftopBeaconGroup.position.set(0, 52.8, 0);
    const ringTorus = new THREE.TorusGeometry(6.8, 0.38, 12, 42);
    ringTorus.rotateX(Math.PI * 0.5);
    this.beaconMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.65,
    });
    this.beaconRingOuter = new THREE.Mesh(ringTorus, this.beaconMat);
    const ringInner = new THREE.TorusGeometry(4.1, 0.26, 10, 32);
    ringInner.rotateX(Math.PI * 0.5);
    this.beaconRingInner = new THREE.Mesh(ringInner, this.beaconMat);
    this.beaconRingInner.position.y = 1.4;
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.42, 4.8, 12),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.75 })
    );
    spire.position.y = 2.4;
    this.rooftopBeaconGroup.add(this.beaconRingOuter, this.beaconRingInner, spire);
    this.waterLifeGroup.add(this.rooftopBeaconGroup);

    this.stats.animatedEntities += dropCount + this.koiFish.length + 1;
    this.stats.dioramaMeshes += 12;
    this.root.add(this.waterLifeGroup);
  }

  _buildSkyAircraft() {
    this.aircraftGroup = new THREE.Group();
    this.aircraftGroup.name = 'Nordic_SkyAircraft';

    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.25 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.35, metalness: 0.25 });

    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(11.5, 1.6, 1.7), whiteMat);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.15, 1.3), whiteMat);
    nose.position.set(6.8, -0.15, 0);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.26, 13.5), whiteMat);
    wing.position.set(0.6, -0.25, 0);
    const tailV = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.1, 0.32), blueMat);
    tailV.position.set(-4.9, 1.6, 0);
    const tailH = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 5.2), whiteMat);
    tailH.position.set(-5.0, 0.35, 0);

    this.planeStrobeLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.45, 0.45),
      new THREE.MeshBasicMaterial({ color: 0xff3b3b })
    );
    this.planeStrobeLeft.position.set(0.5, -0.15, -6.8);
    this.planeStrobeRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.45, 0.45),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    this.planeStrobeRight.position.set(0.5, -0.15, 6.8);

    this.aircraftGroup.add(fuselage, nose, wing, tailV, tailH, this.planeStrobeLeft, this.planeStrobeRight);
    this.aircraftGroup.position.set(-280, 108, -75);
    this.aircraftGroup.rotation.y = -0.24;
    this.root.add(this.aircraftGroup);

    // 凝結尾跡球（12 顆緩慢消散）
    const puffGeo = new THREE.BoxGeometry(1.4, 0.7, 1.4);
    this.contrailMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.42 });
    this.contrails = [];
    for (let i = 0; i < 12; i += 1) {
      const pm = new THREE.Mesh(puffGeo, this.contrailMat);
      pm.position.set(-280, 108, -75);
      this.root.add(pm);
      this.contrails.push(pm);
    }

    this.planeT = 0.15;
    this.stats.animatedEntities += 1;
    this.stats.dioramaMeshes += 2;
  }

  _buildNightWindowsStreetlightsAndShow() {
    this.nightShowGroup = new THREE.Group();
    this.nightShowGroup.name = 'NightWindows_Streetlights_And_LightShow';

    // 1. B／C／D 三棟大樓夜間辦公室點燈窗格（InstancedMesh 單次繪製呼叫 ＋ 零多邊形 3D Ray-Box Interior Mapping 室內視差著色器）
    const winGeo = new THREE.BoxGeometry(1.85, 1.32, 0.14);
    this.windowMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d1,
      emissive: 0xffd180,
      emissiveIntensity: 1.45,
      roughness: 0.25,
      metalness: 0.1,
    });
    this.windowMat.userData.__skipCsm = true;
    this.windowMat.customProgramCacheKey = () => 'nordic-v91-interior-mapping-win';
    this.windowMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vWinWorldPos;
varying vec3 vWinLocalPos;
varying vec3 vWinLocalNormal;
varying vec3 vWinCenter;
varying vec3 vWinInstColor;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
vWinLocalPos = position;
vWinLocalNormal = normal;
vec4 winLocal4 = vec4( transformed, 1.0 );
vec4 winOrigin4 = vec4( 0.0, 0.0, 0.0, 1.0 );
#ifdef USE_INSTANCING
  winLocal4 = instanceMatrix * winLocal4;
  winOrigin4 = instanceMatrix * winOrigin4;
#endif
vWinWorldPos = ( modelMatrix * winLocal4 ).xyz;
vWinCenter = ( modelMatrix * winOrigin4 ).xyz;
vWinInstColor = vec3( 1.0 );
#ifdef USE_INSTANCING_COLOR
  vWinInstColor = instanceColor.xyz;
#endif`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vWinWorldPos;
varying vec3 vWinLocalPos;
varying vec3 vWinLocalNormal;
varying vec3 vWinCenter;
varying vec3 vWinInstColor;

float winHash12( vec2 p ) {
  vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
  p3 += dot( p3, p3.yzx + 33.33 );
  return fract( ( p3.x + p3.y ) * p3.z );
}`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
{
  vec2 winUV = vec2( vWinLocalPos.x / 0.925, vWinLocalPos.y / 0.66 );
  float sideFace = step( abs( vWinLocalNormal.z ), 0.5 );
  float outerBorder = max(
    smoothstep( 0.90, 0.955, abs( winUV.x ) ),
    smoothstep( 0.88, 0.945, abs( winUV.y ) )
  );
  float transomBar = ( 1.0 - smoothstep( 0.012, 0.028, abs( winUV.y - 0.42 ) ) ) * 0.78;
  float frameMask = clamp( max( sideFace, max( outerBorder, transomBar ) ), 0.0, 1.0 );

  vec2 roomCell = floor( vec2( vWinCenter.x * 0.5 + vWinCenter.z * 0.37, vWinCenter.y * 0.5 ) + 0.5 );
  float rHashA = winHash12( roomCell );
  float rHashB = winHash12( roomCell + vec2( 17.3, 41.7 ) );
  float rHashC = winHash12( roomCell + vec2( 73.1, 19.9 ) );

  float emStrength = max( max( emissive.r, emissive.g ), max( emissive.b, 0.001 ) );
  vec3 instTint = mix( vec3( 1.0, 0.91, 0.76 ), vWinInstColor, 0.85 );

  float outSignZ = ( vWinCenter.z >= 0.0 ) ? 1.0 : -1.0;
  vec3 camToWin = vWinWorldPos - cameraPosition;
  vec3 viewDirW = camToWin / max( length( camToWin ), 1e-4 );
  float inwardZ = max( -viewDirW.z * outSignZ, 0.10 );
  vec3 ro = vec3(
    clamp( vWinLocalPos.x, -0.923, 0.923 ),
    clamp( vWinLocalPos.y, -0.658, 0.658 ),
    0.0
  );
  vec3 rd = normalize( vec3( viewDirW.x * outSignZ, viewDirW.y, inwardZ ) );

  float roomDepth = 3.2;
  float tBack = ( roomDepth - ro.z ) / rd.z;
  float wallTargetX = ( rd.x >= 0.0 ) ? 0.925 : -0.925;
  float tSide = ( abs( rd.x ) > 1e-4 ) ? ( ( wallTargetX - ro.x ) / rd.x ) : 1e5;
  float wallTargetY = ( rd.y >= 0.0 ) ? 0.66 : -0.66;
  float tVert = ( abs( rd.y ) > 1e-4 ) ? ( ( wallTargetY - ro.y ) / rd.y ) : 1e5;

  float tHit = min( tBack, min( tSide, tVert ) );
  vec3 hitPos = ro + rd * tHit;

  bool hitCeil = ( tVert <= tBack && tVert <= tSide && rd.y > 0.0 );
  bool hitFloor = ( tVert <= tBack && tVert <= tSide && rd.y <= 0.0 );
  bool hitSideWall = ( !hitCeil && !hitFloor && tSide < tBack );

  float depthRatio = clamp( hitPos.z / roomDepth, 0.0, 1.0 );
  vec3 roomRad = vec3( 0.0 );

  if ( hitCeil ) {
    float dualStripX = 1.0 - smoothstep( 0.11, 0.17, abs( abs( hitPos.x ) - 0.38 ) );
    float segZ = smoothstep( 0.08, 0.14, fract( hitPos.z * 0.62 ) ) * ( 1.0 - smoothstep( 0.82, 0.88, fract( hitPos.z * 0.62 ) ) );
    float louver = 0.82 + 0.18 * sin( hitPos.z * 46.0 );
    float troffer = dualStripX * segZ * louver;
    float tileGrid = 0.92 + 0.08 * step( 0.06, fract( hitPos.x * 1.6 ) ) * step( 0.06, fract( hitPos.z * 1.6 ) );
    vec3 ceilBase = instTint * ( 0.62 - 0.22 * depthRatio ) * tileGrid;
    vec3 lightColor = mix( instTint, vec3( 1.0, 0.98, 0.94 ), 0.55 ) * 2.15;
    roomRad = mix( ceilBase, lightColor, troffer );
  } else if ( hitFloor ) {
    float plank = 0.90 + 0.10 * sin( hitPos.x * 18.0 + rHashA * 6.0 );
    roomRad = instTint * ( 0.34 - 0.14 * depthRatio ) * plank;
  } else if ( hitSideWall ) {
    float ceilWash = smoothstep( -0.58, 0.64, hitPos.y );
    float wallPanel = ( hitPos.z > 0.75 && hitPos.z < 2.35 && hitPos.y > -0.18 && hitPos.y < 0.36 )
      ? ( ( rHashB > 0.5 ) ? 1.16 : 0.78 )
      : 1.0;
    float slat = ( rHashB <= 0.5 && hitPos.z > 0.75 && hitPos.z < 2.35 )
      ? ( 0.92 + 0.08 * sin( hitPos.z * 32.0 ) )
      : 1.0;
    roomRad = instTint * ( 0.42 + 0.54 * ceilWash ) * ( 1.0 - 0.34 * depthRatio ) * wallPanel * slat;
  } else {
    float backWash = smoothstep( -0.50, 0.62, hitPos.y );
    float coveBand = smoothstep( 0.36, 0.62, hitPos.y ) * 0.45;
    float shelves = ( rHashA > 0.42 && abs( hitPos.x ) < 0.68 && hitPos.y > -0.25 && hitPos.y < 0.38 )
      ? ( 0.80 + 0.24 * step( 0.22, fract( ( hitPos.y + 0.25 ) * 4.8 ) ) )
      : 1.0;
    roomRad = instTint * ( ( 0.30 + 0.42 * backWash ) * shelves + coveBand );
  }

  float edgeX = clamp( ( 0.925 - abs( hitPos.x ) ) / 0.24, 0.0, 1.0 );
  float edgeY = clamp( ( 0.66 - abs( hitPos.y ) ) / 0.22, 0.0, 1.0 );
  float edgeZ = clamp( ( roomDepth - hitPos.z ) / 0.32, 0.0, 1.0 );
  float cornerAO = ( 0.70 + 0.30 * min( edgeX, edgeY ) ) * ( 0.74 + 0.26 * min( edgeX, edgeZ ) );
  roomRad *= cornerAO;

  if ( abs( rd.y ) > 1e-4 ) {
    float tPendant = ( 0.38 - ro.y ) / rd.y;
    if ( tPendant > 0.0 && tPendant < tHit ) {
      vec3 pPos = ro + rd * tPendant;
      float inBarX = 1.0 - smoothstep( 0.50, 0.58, abs( pPos.x ) );
      float inBarZ1 = 1.0 - smoothstep( 0.08, 0.14, abs( pPos.z - 1.08 ) );
      float inBarZ2 = 1.0 - smoothstep( 0.08, 0.14, abs( pPos.z - 2.18 ) );
      float barMask = inBarX * max( inBarZ1, inBarZ2 );
      if ( barMask > 0.01 ) {
        float grill = 0.86 + 0.14 * sin( pPos.x * 38.0 );
        vec3 barGlow = mix( instTint, vec3( 1.0, 0.99, 0.95 ), 0.62 ) * 2.05 * grill;
        roomRad = mix( roomRad, barGlow, barMask * 0.92 );
      }
    }

    float tDesk = ( -0.34 - ro.y ) / rd.y;
    if ( tDesk > 0.0 && tDesk < tHit ) {
      vec3 dPos = ro + rd * tDesk;
      if ( abs( dPos.x ) < 0.78 && dPos.z > 1.12 && dPos.z < 1.86 ) {
        float monX = ( rHashA - 0.5 ) * 0.52;
        float monSpill = exp( -5.5 * ( ( dPos.x - monX ) * ( dPos.x - monX ) + ( dPos.z - 1.48 ) * ( dPos.z - 1.48 ) ) );
        vec3 deskCol = instTint * 0.42 + vec3( 0.42, 0.72, 1.0 ) * ( 0.34 * monSpill );
        roomRad = deskCol;
        tHit = tDesk;
      }
    }
  }

  float monCenterX = ( rHashA - 0.5 ) * 0.52;
  float tMon = ( 1.52 - ro.z ) / rd.z;
  if ( tMon > 0.0 && tMon < tHit ) {
    vec3 mPos = ro + rd * tMon;
    float mx = abs( mPos.x - monCenterX );
    if ( mx < 0.27 && mPos.y > -0.30 && mPos.y < 0.03 ) {
      bool isBezel = ( mx > 0.245 || mPos.y > 0.006 || mPos.y < -0.275 );
      vec3 scrHue = mix( vec3( 0.56, 0.84, 1.0 ), instTint, 0.32 );
      float codeLines = 0.84 + 0.16 * step( 0.35, fract( mPos.y * 26.0 ) );
      roomRad = isBezel ? ( instTint * 0.12 ) : ( scrHue * 1.48 * codeLines );
      tHit = tMon;
    } else if ( mx < 0.035 && mPos.y >= -0.35 && mPos.y <= -0.30 ) {
      roomRad = instTint * 0.14;
      tHit = tMon;
    }
  }

  float tChair = ( 1.06 - ro.z ) / rd.z;
  if ( rHashB > 0.28 && tChair > 0.0 && tChair < tHit ) {
    vec3 cPos = ro + rd * tChair;
    float cx = ( cPos.x - monCenterX * 0.85 ) / 0.19;
    float cy = ( cPos.y + 0.36 ) / 0.26;
    if ( cx * cx + cy * cy < 1.0 && cPos.y < -0.12 ) {
      roomRad = instTint * 0.13;
    }
  }

  float blindDropY = mix( 0.22, -0.24, fract( rHashB * 3.17 ) );
  if ( rHashC > 0.58 && winUV.y > blindDropY ) {
    float slatPhase = fract( ( winUV.y - blindDropY ) * 14.0 );
    float openGap = smoothstep( 0.06, 0.32, slatPhase ) * ( 1.0 - 0.62 * smoothstep( 0.45, 0.90, slatPhase ) );
    vec3 slatLit = instTint * 0.36;
    roomRad = mix( slatLit, roomRad, openGap );
  }

  float glassFresnel = pow( 1.0 - clamp( inwardZ, 0.0, 1.0 ), 3.0 ) * 0.16;
  vec3 glassInterior = roomRad * emStrength + vec3( 0.55, 0.72, 0.92 ) * ( glassFresnel * emStrength );
  vec3 frameCol = vec3( 0.11, 0.13, 0.16 );

  diffuseColor.rgb = mix( diffuseColor.rgb * 0.22, frameCol, frameMask );
  totalEmissiveRadiance = mix( glassInterior, frameCol * ( 0.08 * emStrength ), frameMask );
}`
        );
    };

    const winTransforms = [];
    let wSeed = 4242;
    const wrand = () => {
      wSeed = (wSeed * 16807) % 2147483647;
      return (wSeed - 1) / 2147483646;
    };

    const addBuildingFace = (xMin, xMax, zFace, yFloors, skipAtrium = false) => {
      for (const y of yFloors) {
        for (let x = xMin; x <= xMax; x += 3.6) {
          if (skipAtrium && x > -8.5 && x < 9.5) continue;
          if (wrand() > 0.56) continue; // 自然錯落亮燈，呈現真實加班研發活力
          const warmTone = wrand();
          const colHex = warmTone < 0.58 ? 0xffd27d : warmTone < 0.85 ? 0xfff1d6 : 0x7dd3fc;
          winTransforms.push({ x, y, z: zFace, colHex });
        }
      }
    };

    // B 棟南北雙立面（避開 5F 實景樓層 y=19..24，讓 5F 透明玻璃保持真實通透！）
    const bFloors = [7.2, 11.4, 15.6, 26.8, 31.0, 35.2, 39.4, 43.6, 47.8];
    addBuildingFace(-48, 48, 21.15, bFloors, true);
    addBuildingFace(-48, 48, -21.05, bFloors, true);
    // C 棟南立面
    const cFloors = [7.2, 11.4, 15.6, 20.0, 24.4, 28.8, 33.2, 37.6, 42.0];
    addBuildingFace(74, 158, 22.35, cFloors, false);
    // D 棟會館南立面
    const dFloors = [6.2, 10.6, 15.0, 19.4];
    addBuildingFace(-168, -76, 15.45, dFloors, false);

    this.windowsInst = new THREE.InstancedMesh(winGeo, this.windowMat, winTransforms.length);
    const wc = new THREE.Color();
    winTransforms.forEach((wt, idx) => {
      this._dummy.position.set(wt.x, wt.y, wt.z);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(1, 1, 1);
      this._dummy.updateMatrix();
      this.windowsInst.setMatrixAt(idx, this._dummy.matrix);
      wc.setHex(wt.colHex);
      this.windowsInst.setColorAt(idx, wc);
    });
    this.windowsInst.instanceMatrix.needsUpdate = true;
    if (this.windowsInst.instanceColor) this.windowsInst.instanceColor.needsUpdate = true;
    this.nightShowGroup.add(this.windowsInst);
    this.stats.windowCount = winTransforms.length;

    // 2. 園區 26 盞景觀路燈與發光燈球（創新大道、B 棟廣場、生態池木棧道、南側公園）
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
    this.lampOrbMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e1,
      emissive: 0xffcf70,
      emissiveIntensity: 0.2,
      roughness: 0.15,
    });
    this.lampHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffd584,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });

    const lampCoords = [
      // 創新大道北側人行道
      [-118, 38.6], [-88, 38.6], [-58, 38.6], [-28, 38.6], [2, 38.6], [32, 38.6], [62, 38.6], [92, 38.6], [122, 38.6],
      // 創新大道南側公園緣
      [-102, 50.6], [-68, 50.6], [-34, 50.6], [0, 50.6], [34, 50.6], [68, 50.6], [102, 50.6],
      // 中央生態水池木棧道水岸燈
      [-72.5, 25.4], [-63.5, 25.4], [-54.8, 25.4], [-54.2, 12.0], [-54.2, -2.0],
      // B 棟正門與南側公園涼亭
      [-14.5, 26.8], [14.5, 26.8], [-15.0, 79.0], [-5.0, 79.0], [-10.0, 102.0],
    ];

    const poleGeo = new THREE.CylinderGeometry(0.10, 0.15, 5.2, 6);
    const orbGeo = new THREE.SphereGeometry(0.38, 10, 8);
    const haloGeo = new THREE.CircleGeometry(3.2, 18);
    haloGeo.rotateX(-Math.PI * 0.5);

    this.lampPoleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampCoords.length);
    this.lampOrbInst = new THREE.InstancedMesh(orbGeo, this.lampOrbMat, lampCoords.length);
    this.lampHaloInst = new THREE.InstancedMesh(haloGeo, this.lampHaloMat, lampCoords.length);

    lampCoords.forEach(([lx, lz], idx) => {
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(1, 1, 1);

      this._dummy.position.set(lx, 2.7, lz);
      this._dummy.updateMatrix();
      this.lampPoleInst.setMatrixAt(idx, this._dummy.matrix);

      this._dummy.position.set(lx, 5.45, lz);
      this._dummy.updateMatrix();
      this.lampOrbInst.setMatrixAt(idx, this._dummy.matrix);

      this._dummy.position.set(lx, 0.22, lz);
      this._dummy.updateMatrix();
      this.lampHaloInst.setMatrixAt(idx, this._dummy.matrix);
    });
    this.lampPoleInst.instanceMatrix.needsUpdate = true;
    this.lampOrbInst.instanceMatrix.needsUpdate = true;
    this.lampHaloInst.instanceMatrix.needsUpdate = true;
    this.root.add(this.lampPoleInst, this.lampOrbInst, this.lampHaloInst);

    // 3. 協調變色夜景燈光秀建築光帶（B 棟鑽石中庭雙垂直燈條 ＋ 屋頂冠帶 ＋ D 棟會館光帶 ＋ 生態池水底彩光）
    this.showStripMats = [];
    const stripPositions = [
      // B 棟正面中庭左右雙光柱
      { pos: [-6.1, 26.0, 21.35], size: [0.55, 44.0, 0.45], phase: 0.0 },
      { pos: [6.8, 26.0, 21.35], size: [0.55, 44.0, 0.45], phase: 0.35 },
      // B 棟屋頂前緣流光冠帶
      { pos: [0.0, 51.2, 21.4], size: [102.0, 0.65, 0.55], phase: 0.7 },
      // B 棟背面冠帶
      { pos: [0.0, 51.2, -21.2], size: [102.0, 0.65, 0.55], phase: 1.05 },
      // D 棟運動會館屋簷光帶
      { pos: [-102.0, 22.8, 15.8], size: [66.0, 0.55, 0.55], phase: 1.4 },
      // C 棟屋頂冠帶
      { pos: [116.0, 45.2, 22.5], size: [88.0, 0.65, 0.55], phase: 1.75 },
    ];

    this.showStrips = [];
    for (const st of stripPositions) {
      const sm = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.9,
        roughness: 0.18,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(st.size[0], st.size[1], st.size[2]), sm);
      mesh.position.set(st.pos[0], st.pos[1], st.pos[2]);
      this.nightShowGroup.add(mesh);
      this.showStrips.push({ mat: sm, phase: st.phase });
      this.showStripMats.push(sm);
    }

    // 夜景水池與中庭動態變色投射燈（僅於夜景開啟）
    this.showPondLight = new THREE.PointLight(0x38bdf8, 0, 56, 1.3);
    this.showPondLight.position.set(-63.1, 6.5, 6.5);
    this.nightShowGroup.add(this.showPondLight);

    this.showAtriumLight = new THREE.PointLight(0x2dd4bf, 0, 62, 1.25);
    this.showAtriumLight.position.set(0.5, 25.0, 25.5);
    this.nightShowGroup.add(this.showAtriumLight);

    this.root.add(this.nightShowGroup);
    this.stats.animatedEntities += this.showStrips.length;
    this.stats.dioramaMeshes += 10;
  }

  _buildThunderstormSystem() {
    this.stormGroup = new THREE.Group();
    this.stormGroup.name = 'TropicalThunderstorm_RainAndLightning';
    this.stormGroup.visible = false;

    const rainCount = this.isMobile ? 420 : 900;
    const dropGeo = new THREE.BoxGeometry(0.055, 1.85, 0.055);
    this.rainMat = new THREE.MeshBasicMaterial({
      color: 0xcbe4ff,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(dropGeo, this.rainMat, rainCount);
    this.rainMesh.frustumCulled = false;

    this.rainDrops = [];
    for (let i = 0; i < rainCount; i += 1) {
      this.rainDrops.push({
        ox: (Math.random() - 0.5) * 165,
        y: Math.random() * 68,
        oz: (Math.random() - 0.5) * 165,
        speed: 36 + Math.random() * 18,
      });
    }
    this.stormGroup.add(this.rainMesh);

    // 48 個地面與水面雨滴濺花波紋
    const splashGeo = new THREE.RingGeometry(0.18, 0.34, 14);
    splashGeo.rotateX(-Math.PI * 0.5);
    this.splashMat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.splashMesh = new THREE.InstancedMesh(splashGeo, this.splashMat, 48);
    this.splashes = [];
    for (let i = 0; i < 48; i += 1) {
      const onPond = i < 24;
      this.splashes.push({
        x: onPond ? -69.5 + Math.random() * 13.0 : -45 + Math.random() * 90,
        y: onPond ? 0.24 : 0.20,
        z: onPond ? -14 + Math.random() * 36 : 23 + Math.random() * 28,
        phase: Math.random(),
        speed: 1.6 + Math.random() * 1.1,
      });
    }
    this.stormGroup.add(this.splashMesh);

    // 雷電瞬閃主光與天際鋸齒閃電光弧
    this.lightningLight = new THREE.DirectionalLight(0xd8ecff, 0);
    this.lightningLight.position.set(-45, 130, -60);
    this.stormGroup.add(this.lightningLight);

    const boltPts = [
      new THREE.Vector3(0, 125, 0),
      new THREE.Vector3(-5, 102, 4),
      new THREE.Vector3(3, 84, -3),
      new THREE.Vector3(-7, 62, 5),
      new THREE.Vector3(1, 38, -2),
    ];
    const boltGeo = new THREE.BufferGeometry().setFromPoints(boltPts);
    this.boltMat = new THREE.LineBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0 });
    this.lightningBolt = new THREE.Line(boltGeo, this.boltMat);
    this.lightningBolt.position.set(-55, 0, -90);
    this.stormGroup.add(this.lightningBolt);

    this.stats.rainCount = rainCount;
    this.root.add(this.stormGroup);
  }

  _buildArchitecturalSunbeams() {
    // v9.2 P3：5F 挑空中庭天井、2C 迎賓吧台交誼大廳落地窗與 2E 西翼開放研發區西窗之晨昏柔和建築體積陽光光束
    // 採用單一 InstancedMesh（全場僅 1 次繪製呼叫）＋ 視角邊緣消隱（Grazing-Angle Fresnel）＋ 近距穿行柔化 ＋ 空氣微塵正弦光感
    this._sbAxisX = new THREE.Vector3();
    this._sbAxisY = new THREE.Vector3();
    this._sbAxisZ = new THREE.Vector3();
    this._sbCenter = new THREE.Vector3();
    this._sbMat4 = new THREE.Matrix4();
    this._activeSunbeamProfile = '';

    // 三大關鍵採光區共 18 道立體光束（每道由 2 片正交交叉柔邊光幕組成 = 36 個實例，360° 觀看皆圓潤立體無切邊）
    this._sunbeamSpecs = [
      // ① 5F 中央五層挑空中庭天井（x: -3.5..5.2, y: 8.0..32.0, z: -4.2..14.5，自高空斜灑入中庭與北側弧形木欄杆前方）
      { zone: 'atrium', anchor: 'center', x: -0.55, z: -2.25, topY: 30.8, bottomY: 9.2, width: 2.45, weight: 0.94, falloff: 1.16, subFreq: 11.5, azimuth: 0.16, seed: 3.1 },
      { zone: 'atrium', anchor: 'center', x: 0.45, z: 0.85, topY: 31.8, bottomY: 8.2, width: 3.15, weight: 1.08, falloff: 1.10, subFreq: 14.0, azimuth: 0.22, seed: 11.7 },
      { zone: 'atrium', anchor: 'center', x: -0.62, z: 3.65, topY: 31.2, bottomY: 8.8, width: 2.35, weight: 0.88, falloff: 1.18, subFreq: 10.5, azimuth: 0.12, seed: 19.3 },
      { zone: 'atrium', anchor: 'center', x: 1.28, z: 6.45, topY: 32.0, bottomY: 8.0, width: 3.35, weight: 1.06, falloff: 1.08, subFreq: 15.2, azimuth: 0.20, seed: 29.9 },
      { zone: 'atrium', anchor: 'center', x: 0.18, z: 9.35, topY: 31.5, bottomY: 8.4, width: 2.90, weight: 0.96, falloff: 1.14, subFreq: 12.8, azimuth: 0.15, seed: 41.2 },
      { zone: 'atrium', anchor: 'center', x: 1.12, z: 11.85, topY: 31.8, bottomY: 8.2, width: 3.20, weight: 1.02, falloff: 1.10, subFreq: 14.6, azimuth: 0.24, seed: 53.6 },
      { zone: 'atrium', anchor: 'center', x: -0.28, z: 13.45, topY: 30.6, bottomY: 9.4, width: 2.55, weight: 0.90, falloff: 1.16, subFreq: 11.8, azimuth: 0.18, seed: 67.4 },

      // ②-A 5F 2C 迎賓吧台交誼大廳南向落地窗（x: -18.5..-10.5, y: 19.3..22.3, z: 15.2..19.2，斜射於南側休憩區與橡木地板）
      { zone: 'lounge_south', anchor: 'top', x: -16.80, z: 19.12, topY: 22.26, bottomY: 19.32, width: 2.15, weight: 0.96, falloff: 1.24, subFreq: 12.0, azimuth: 0.14, seed: 7.8 },
      { zone: 'lounge_south', anchor: 'top', x: -15.25, z: 19.12, topY: 22.26, bottomY: 19.32, width: 2.35, weight: 1.04, falloff: 1.20, subFreq: 13.5, azimuth: 0.20, seed: 17.5 },
      { zone: 'lounge_south', anchor: 'top', x: -13.65, z: 19.12, topY: 22.26, bottomY: 19.32, width: 2.25, weight: 1.00, falloff: 1.22, subFreq: 12.6, azimuth: 0.16, seed: 31.1 },
      { zone: 'lounge_south', anchor: 'top', x: -12.18, z: 19.12, topY: 22.26, bottomY: 19.32, width: 2.05, weight: 0.94, falloff: 1.26, subFreq: 11.4, azimuth: 0.22, seed: 47.9 },

      // ②-B 5F 2C 交誼大廳沙發與橡木地板延伸晨昏採光束（柔和斜灑在鼠尾草綠 U 型沙發與吧台前橡木地板上）
      { zone: 'lounge_sofa', anchor: 'center', x: -17.05, z: 9.75, topY: 22.22, bottomY: 19.32, width: 2.15, weight: 0.88, falloff: 1.24, subFreq: 11.8, azimuth: 0.42, seed: 59.2 },
      { zone: 'lounge_sofa', anchor: 'center', x: -15.85, z: 7.85, topY: 22.22, bottomY: 19.32, width: 2.35, weight: 0.92, falloff: 1.20, subFreq: 13.2, azimuth: 0.48, seed: 73.6 },
      { zone: 'lounge_sofa', anchor: 'center', x: -13.55, z: 9.45, topY: 22.22, bottomY: 19.32, width: 2.25, weight: 0.86, falloff: 1.22, subFreq: 12.4, azimuth: 0.36, seed: 83.1 },

      // ③ 5F 2E 西翼開放研發區西窗（x: -50.2..-45.5, y: 19.3..22.3, z: -13.5..-4.5，下午西曬暖金斜光）
      { zone: 'west_2e', anchor: 'west_top', x: -50.12, z: -12.55, topY: 22.24, bottomY: 19.32, width: 2.15, weight: 0.96, falloff: 1.24, subFreq: 12.2, azimuth: 1.42, seed: 13.4 },
      { zone: 'west_2e', anchor: 'west_top', x: -50.12, z: -10.25, topY: 22.24, bottomY: 19.32, width: 2.32, weight: 1.04, falloff: 1.20, subFreq: 13.8, azimuth: 1.50, seed: 23.8 },
      { zone: 'west_2e', anchor: 'west_top', x: -50.12, z: -7.95, topY: 22.24, bottomY: 19.32, width: 2.15, weight: 0.98, falloff: 1.22, subFreq: 12.5, azimuth: 1.45, seed: 37.7 },
      { zone: 'west_2e', anchor: 'west_top', x: -50.12, z: -4.75, topY: 22.24, bottomY: 19.32, width: 1.95, weight: 0.90, falloff: 1.26, subFreq: 11.2, azimuth: 1.48, seed: 61.5 },
    ];

    const instanceCount = this._sunbeamSpecs.length * 2;
    const planeGeo = new THREE.PlaneGeometry(1, 1, 1, 6);
    const metaArray = new Float32Array(instanceCount * 4);
    for (let i = 0; i < this._sunbeamSpecs.length; i += 1) {
      const sp = this._sunbeamSpecs[i];
      for (let w = 0; w < 2; w += 1) {
        const base = (i * 2 + w) * 4;
        metaArray[base] = sp.seed + w * 17.3;
        metaArray[base + 1] = sp.weight * (w === 0 ? 1.0 : 0.88);
        metaArray[base + 2] = sp.falloff;
        metaArray[base + 3] = sp.subFreq;
      }
    }
    this._sunbeamMetaAttr = new THREE.InstancedBufferAttribute(metaArray, 4);
    planeGeo.setAttribute('aBeamMeta', this._sunbeamMetaAttr);

    this.sunbeamUniforms = {
      uColor: { value: new THREE.Color(0xfff6e5) },
      uOpacity: { value: 0.055 },
      uTime: { value: 0.0 },
    };

    this.sunbeamMat = new THREE.ShaderMaterial({
      uniforms: this.sunbeamUniforms,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `
        attribute vec4 aBeamMeta;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vNormalWorld;
        varying vec4 vBeamMeta;

        void main() {
          vUv = uv;
          vBeamMeta = aBeamMeta;

          vec4 localPos = vec4(position, 1.0);
          vec3 geomNormal = normal;
          #ifdef USE_INSTANCING
            localPos = instanceMatrix * localPos;
            vec3 axisX = instanceMatrix[0].xyz;
            vec3 axisY = instanceMatrix[1].xyz;
            geomNormal = normalize(cross(axisX, axisY));
          #endif

          vec4 worldPos4 = modelMatrix * localPos;
          vWorldPos = worldPos4.xyz;
          vNormalWorld = normalize((modelMatrix * vec4(geomNormal, 0.0)).xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos4;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uTime;

        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vNormalWorld;
        varying vec4 vBeamMeta;

        void main() {
          float seed = vBeamMeta.x;
          float weight = vBeamMeta.y;
          float falloff = vBeamMeta.z;
          float subFreq = vBeamMeta.w;

          // 1. 橫向平滑高斯柔邊（smoothstep 無硬邊）＋ 玻璃帷幕窗櫺柔和分束微紋理
          float dx = abs(vUv.x - 0.5) * 2.0;
          float edgeMask = 1.0 - smoothstep(0.0, 1.0, dx);
          float lateralProfile = edgeMask * edgeMask * exp(-2.25 * dx * dx);
          float curtain = 0.84 + 0.16 * sin((vUv.x - 0.5) * subFreq + seed * 1.37)
                                      * cos((vUv.x - 0.5) * (subFreq * 0.57) - seed * 0.83);

          // 2. 縱向由窗頂／天井高空（vUv.y = 1）往地面（vUv.y = 0）自然指數衰減
          float topSoftIn = smoothstep(1.0, 0.91, vUv.y);
          float bottomSoftOut = smoothstep(0.0, 0.16, vUv.y);
          float verticalProfile = topSoftIn * bottomSoftOut * exp(-falloff * (1.0 - vUv.y));

          // 3. 視角邊緣消隱（Grazing-Angle Fresnel Fade）＋ 相機 < 1.4m 自動柔化穿行零切邊
          vec3 toCam = cameraPosition - vWorldPos;
          float camDist = length(toCam);
          vec3 viewDir = toCam / max(camDist, 1e-4);
          float ndotv = abs(dot(normalize(vNormalWorld), viewDir));
          float grazingFade = smoothstep(0.06, 0.70, ndotv) * pow(max(ndotv, 1e-4), 0.82);
          float nearCamFade = smoothstep(0.30, 1.42, camDist);
          float farCamFade = 1.0 - smoothstep(145.0, 240.0, camDist);

          // 4. 極細微緩慢飄動的空氣微塵丁達爾光感（純數學低頻正弦場，優雅不閃爍）
          vec3 p1 = vWorldPos * vec3(1.25, 1.75, 1.25) + vec3(uTime * 0.11, -uTime * 0.08, uTime * 0.09) + seed;
          vec3 p2 = vWorldPos * vec3(2.65, 3.15, 2.55) + vec3(-uTime * 0.15, uTime * 0.12, -uTime * 0.10) - seed * 0.65;
          float driftWave = 0.6 * sin(p1.x + sin(p1.y * 0.8 + p1.z)) + 0.4 * sin(p2.z + cos(p2.x * 0.85 - p2.y));
          float dustMotes = pow(max(0.0, 0.5 + 0.5 * sin(p2.x * 1.25 + p2.y * 1.1 + p2.z * 1.2)), 4.0);
          float airDust = 0.91 + 0.09 * driftWave + 0.12 * dustMotes;

          float alpha = clamp(
            uOpacity * weight * lateralProfile * curtain * verticalProfile * grazingFade * nearCamFade * farCamFade * airDust,
            0.0,
            1.0
          );
          if (alpha < 0.0007) discard;

          // 高處靠近採光口略帶清亮晨曦奶白，向下漸層為溫潤飽和暖光（模擬前向米氏散射柔和輝度）
          vec3 beamColor = mix(uColor, mix(uColor, vec3(1.0, 0.985, 0.94), 0.26), vUv.y * 0.62) * 1.28;
          gl_FragColor = vec4(beamColor, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    this.sunbeamMat.userData.__skipCsm = true;

    this.sunbeamsMesh = new THREE.InstancedMesh(planeGeo, this.sunbeamMat, instanceCount);
    this.sunbeamsMesh.name = 'Architectural_Volumetric_Sunbeams';
    this.sunbeamsMesh.frustumCulled = false;
    this.sunbeamsMesh.castShadow = false;
    this.sunbeamsMesh.receiveShadow = false;
    this.sunbeamsMesh.renderOrder = 12;
    this.sunbeamsMesh.raycast = () => {};

    this._applySunbeamSlantProfile('nordic_day');
    this.root.add(this.sunbeamsMesh);
    this.stats.sunbeamCount = this._sunbeamSpecs.length;
    this.stats.dioramaMeshes += 1;
  }

  _applySunbeamSlantProfile(profileKey) {
    if (!this.sunbeamsMesh || !this._sunbeamSpecs || this._activeSunbeamProfile === profileKey) return;
    this._activeSunbeamProfile = profileKey;

    // 依天候太陽方位動態切換各採光區斜射方向（夕陽由西向東長斜射、朝陽由東向西斜射、晴晝高仰角微斜射）
    const profiles = {
      warm_evening: {
        atrium: { dx: 5.4, dz: -1.8, mult: 1.06 },
        lounge_south: { dx: 1.65, dz: -3.55, mult: 1.05 },
        lounge_sofa: { dx: 2.45, dz: -1.65, mult: 0.95 },
        west_2e: { dx: 4.25, dz: -0.85, mult: 1.12 },
      },
      morning_soft: {
        atrium: { dx: -5.0, dz: -1.5, mult: 1.02 },
        lounge_south: { dx: -1.65, dz: -3.35, mult: 1.0 },
        lounge_sofa: { dx: -2.25, dz: -1.45, mult: 0.88 },
        west_2e: { dx: 2.35, dz: -0.55, mult: 0.52 },
      },
      nordic_day: {
        atrium: { dx: -1.85, dz: -2.1, mult: 1.0 },
        lounge_south: { dx: -0.65, dz: -2.25, mult: 1.0 },
        lounge_sofa: { dx: -0.85, dz: -1.25, mult: 0.82 },
        west_2e: { dx: 2.1, dz: -0.65, mult: 0.72 },
      },
    };
    const active = profiles[profileKey] || profiles.nordic_day;
    const metaArr = this._sunbeamMetaAttr.array;

    for (let i = 0; i < this._sunbeamSpecs.length; i += 1) {
      const sp = this._sunbeamSpecs[i];
      const zp = active[sp.zone] || active.atrium;
      const dx = zp.dx;
      const dz = zp.dz;

      let topX;
      let botX;
      let topZ;
      let botZ;
      if (sp.anchor === 'center') {
        topX = sp.x - 0.45 * dx;
        botX = sp.x + 0.55 * dx;
        topZ = sp.z - 0.45 * dz;
        botZ = sp.z + 0.55 * dz;
      } else {
        topX = sp.x;
        botX = sp.x + dx;
        topZ = sp.z;
        botZ = sp.z + dz;
      }

      this._sbCenter.set((topX + botX) * 0.5, (sp.topY + sp.bottomY) * 0.5, (topZ + botZ) * 0.5);
      // 局部 Y 軸由底端連向頂端（使頂邊與底邊在水平展開軸配合下 100% 水平貼齊窗頂與地板）
      this._sbAxisY.set(topX - botX, sp.topY - sp.bottomY, topZ - botZ);

      for (let w = 0; w < 2; w += 1) {
        const instIdx = i * 2 + w;
        const phi = sp.azimuth + w * (Math.PI * 0.5);
        const spanW = sp.width * (w === 0 ? 1.0 : 0.92);
        this._sbAxisX.set(Math.cos(phi) * spanW, 0, Math.sin(phi) * spanW);
        this._sbAxisZ.crossVectors(this._sbAxisX, this._sbAxisY).normalize();

        this._sbMat4.makeBasis(this._sbAxisX, this._sbAxisY, this._sbAxisZ);
        this._sbMat4.setPosition(this._sbCenter);
        this.sunbeamsMesh.setMatrixAt(instIdx, this._sbMat4);

        metaArr[instIdx * 4 + 1] = sp.weight * zp.mult * (w === 0 ? 1.0 : 0.88);
      }
    }

    this.sunbeamsMesh.instanceMatrix.needsUpdate = true;
    this._sunbeamMetaAttr.needsUpdate = true;
  }

  _buildLandmarkPins() {
    this.landmarkItems = [];
    if (!this.landmarksLayer) return;
    this.landmarksLayer.innerHTML = '';

    for (const lm of CAMPUS_LANDMARKS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'campus-landmark-pin';
      btn.dataset.landmarkId = lm.id;
      btn.setAttribute('aria-label', `檢視地標：${lm.name}`);
      btn.innerHTML = `
        <span class="lm-pin-dot" style="background:${lm.color}"></span>
        <span class="lm-pin-icon" aria-hidden="true">${lm.icon}</span>
        <span class="lm-pin-label">${lm.name}</span>
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onSelectLandmark?.(lm);
      });
      this.landmarksLayer.appendChild(btn);
      this.landmarkItems.push({
        landmark: lm,
        el: btn,
        worldPos: new THREE.Vector3(lm.pos[0], lm.pos[1], lm.pos[2]),
      });
    }
  }

  setMode(mode) {
    this.currentMode = mode;
    const isWalk5F = mode === VIEW_MODES.WALK;
    const isAerial = mode === VIEW_MODES.CAMPUS || mode === VIEW_MODES.DOLLHOUSE;
    // 漂浮島基座與 1F 地面車流／噴泉／路燈於 5F 室內漫遊時自動暫停渲染（保留高鐵、雲朵、夜間對面大樓窗光與窗外雷雨）
    if (this.islandGroup) {
      this.islandGroup.visible = !isWalk5F;
    }
    if (this.trafficGroup) this.trafficGroup.visible = !isWalk5F;
    if (this.waterLifeGroup) this.waterLifeGroup.visible = !isWalk5F;
    if (this.lampPoleInst) this.lampPoleInst.visible = !isWalk5F;
    if (this.lampOrbInst) this.lampOrbInst.visible = !isWalk5F;
    if (this.lampHaloInst) this.lampHaloInst.visible = !isWalk5F;
    if (this.landmarksLayer) {
      const showPins = this.landmarksEnabled && (isAerial || mode === VIEW_MODES.STREET_1F);
      this.landmarksLayer.classList.toggle('is-hidden', !showPins);
    }
  }

  setLandmarksEnabled(enabled) {
    this.landmarksEnabled = Boolean(enabled);
    this.setMode(this.currentMode);
  }

  setLightingState(lightingMode) {
    this.lightingMode = lightingMode || 'nordic_day';
    this.isNightMode = this.lightingMode === 'nordic_night';
    this.isStormMode = this.lightingMode === 'tropical_storm';
    const isEvening = this.lightingMode === 'warm_evening';
    const isMorning = this.lightingMode === 'morning_soft';

    // 雲朵色調隨天氣同步切換
    if (this.cloudMat) {
      if (this.isStormMode) {
        this.cloudMat.color.setHex(0x475569);
        this.cloudMat.opacity = 0.94;
      } else if (this.isNightMode) {
        this.cloudMat.color.setHex(0x283554);
        this.cloudMat.opacity = 0.72;
      } else if (isEvening) {
        this.cloudMat.color.setHex(0xffcfa6);
        this.cloudMat.opacity = 0.90;
      } else if (isMorning) {
        this.cloudMat.color.setHex(0xffe9d6);
        this.cloudMat.opacity = 0.88;
      } else {
        this.cloudMat.color.setHex(0xffffff);
        this.cloudMat.opacity = 0.90;
      }
    }

    // 夜景辦公室窗格、路燈與協調燈光秀切換
    const showWindows = this.isNightMode || this.isStormMode || isEvening;
    if (this.windowsInst) {
      this.windowsInst.visible = showWindows;
      this.windowMat.emissiveIntensity = this.isNightMode ? 1.55 : this.isStormMode ? 0.92 : 0.45;
    }

    const lampOn = this.isNightMode || this.isStormMode || isEvening;
    if (this.lampOrbMat) {
      this.lampOrbMat.emissiveIntensity = this.isNightMode ? 2.1 : this.isStormMode ? 1.15 : isEvening ? 0.75 : 0.08;
    }
    if (this.lampHaloMat) {
      this.lampHaloMat.opacity = this.isNightMode ? 0.34 : this.isStormMode ? 0.16 : isEvening ? 0.10 : 0.0;
    }

    // 列車與車輛燈光
    if (this.hsrWindowMat) {
      this.hsrWindowMat.emissiveIntensity = lampOn ? 1.25 : 0.12;
    }
    if (this.carHeadlightMat) {
      this.carHeadlightMat.emissiveIntensity = lampOn ? 2.2 : 0.25;
      this.carTaillightMat.emissiveIntensity = lampOn ? 1.9 : 0.25;
    }

    // 協調變色燈光秀僅於夜晚全開（傍晚微光暖身）
    for (const s of this.showStrips) {
      s.mat.emissiveIntensity = this.isNightMode ? 2.15 : isEvening ? 0.65 : 0.18;
    }
    if (this.showPondLight) {
      this.showPondLight.intensity = this.isNightMode ? 26.0 : 0.0;
      this.showAtriumLight.intensity = this.isNightMode ? 32.0 : 0.0;
    }

    // 雷陣雨粒子與閃電系統
    if (this.stormGroup) {
      this.stormGroup.visible = this.isStormMode;
      if (!this.isStormMode) {
        this._lightningFlash = 0;
        this.lightningLight.intensity = 0;
        this.boltMat.opacity = 0;
      } else {
        this._lightningTimer = 1.6;
      }
    }

    // 晨昏窗邊與五層挑空中庭柔和體積陽光光束（夜景與雷陣雨完全關閉零耗能）
    if (this.sunbeamsMesh && this.sunbeamUniforms) {
      if (this.isNightMode || this.isStormMode) {
        this.sunbeamsMesh.visible = false;
      } else if (isEvening) {
        this.sunbeamsMesh.visible = true;
        this.sunbeamUniforms.uColor.value.setHex(0xffb469);
        this.sunbeamUniforms.uOpacity.value = 0.16;
        this._applySunbeamSlantProfile('warm_evening');
      } else if (isMorning) {
        this.sunbeamsMesh.visible = true;
        this.sunbeamUniforms.uColor.value.setHex(0xffe0b5);
        this.sunbeamUniforms.uOpacity.value = 0.13;
        this._applySunbeamSlantProfile('morning_soft');
      } else {
        this.sunbeamsMesh.visible = true;
        this.sunbeamUniforms.uColor.value.setHex(0xfff6e5);
        this.sunbeamUniforms.uOpacity.value = 0.055;
        this._applySunbeamSlantProfile('nordic_day');
      }
    }
  }

  getLightningFlashStrength() {
    return this.isStormMode ? this._lightningFlash : 0;
  }

  update(dt, elapsed, camera) {
    const safeDt = Math.min(dt, 0.05);

    // 1. 漂浮雲朵緩慢飄移（雷雨天加速，單一 InstancedMesh 批次更新）
    const windMult = this.isStormMode ? 2.6 : 1.0;
    for (let i = 0; i < this.clouds.length; i += 1) {
      const c = this.clouds[i];
      c.x += c.speed * windMult * safeDt;
      if (c.x > 265) {
        c.x = -265;
      }
      c.y = c.baseY + Math.sin(elapsed * 0.45 + c.phase) * 0.9;
    }
    this._syncCloudInstances();

    // 2. 台灣高鐵 700T 列車來回平順馳騁
    if (this.hsrTrain) {
      this.hsrPosX += this.hsrDir * 36.0 * safeDt;
      if (this.hsrPosX > 165) {
        this.hsrPosX = 165;
        this.hsrDir = -1;
        this.hsrTrain.position.z = -62.0 - 1.35;
        this.hsrTrain.rotation.y = Math.PI;
      } else if (this.hsrPosX < -165) {
        this.hsrPosX = -165;
        this.hsrDir = 1;
        this.hsrTrain.position.z = -62.0 + 1.35;
        this.hsrTrain.rotation.y = 0;
      }
      this.hsrTrain.position.x = this.hsrPosX;
    }

    // 3. 創新大道雙向車輛與北歐示範接駁巴士
    for (let i = 0; i < this.vehicles.length; i += 1) {
      const v = this.vehicles[i];
      v.x += v.lane * v.speed * safeDt;
      if (v.lane === 1 && v.x > 175) v.x = -175;
      if (v.lane === -1 && v.x < -175) v.x = 175;
      v.group.position.x = v.x;
    }

    // 4. 噴泉拋物線水花粒子與擴散波紋
    for (let i = 0; i < this.fountainDrops.length; i += 1) {
      const d = this.fountainDrops[i];
      const u = (elapsed * d.speed + d.phase) % 1.0;
      const r = u * d.em.spread * d.rad;
      const py = d.em.y + 4.0 * d.em.height * u * (1.0 - u);
      const px = d.em.x + Math.cos(d.ang) * r;
      const pz = d.em.z + Math.sin(d.ang) * r;
      const s = 0.65 + (1.0 - Math.abs(u - 0.5) * 2.0) * 0.55;
      this._dummy.position.set(px, py, pz);
      this._dummy.rotation.set(0, d.ang, (0.5 - u) * 0.7);
      this._dummy.scale.set(s, s * 1.4, s);
      this._dummy.updateMatrix();
      this.fountainMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.fountainMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.ripples.length; i += 1) {
      const rp = this.ripples[i];
      const u = (elapsed * 0.68 + rp.phase) % 1.0;
      const sc = 0.45 + u * 2.55;
      rp.mesh.scale.set(sc, 1, sc);
      rp.mesh.material.opacity = (1.0 - u) * 0.48;
    }

    // 5. 生態池 6 尾錦鯉 8 字形悠游
    for (let i = 0; i < this.koiFish.length; i += 1) {
      const k = this.koiFish[i];
      const t = elapsed * k.speed + k.phase;
      const nx = k.cx + Math.sin(t) * k.rx;
      const nz = k.cz + Math.sin(t * 2.0) * 0.5 * k.rz;
      const dx = Math.cos(t) * k.rx;
      const dz = Math.cos(t * 2.0) * k.rz;
      k.group.position.set(nx, 0.21, nz);
      k.group.rotation.y = Math.atan2(dx, dz);
      k.tail.rotation.y = Math.sin(elapsed * 9.5 + k.phase) * 0.42;
    }

    // 6. B 棟屋頂 Wi-Fi 7 光環旋轉
    if (this.beaconRingOuter) {
      this.beaconRingOuter.rotation.y = elapsed * 0.42;
      this.beaconRingInner.rotation.y = -elapsed * 0.78;
      this.beaconRingInner.position.y = 1.45 + Math.sin(elapsed * 2.1) * 0.25;
    }

    // 7. 高空民航客機定期飛越天際與凝結尾跡
    this.planeT = (this.planeT + safeDt * 0.026) % 1.45;
    const planeActive = this.planeT <= 1.0;
    this.aircraftGroup.visible = planeActive;
    if (planeActive) {
      const px = -290 + this.planeT * 580;
      const pz = -95 + this.planeT * 145;
      const py = 106 + Math.sin(this.planeT * Math.PI) * 8;
      this.aircraftGroup.position.set(px, py, pz);
      const blink = Math.sin(elapsed * 8.5) > 0.35;
      this.planeStrobeLeft.visible = blink;
      this.planeStrobeRight.visible = blink;
      for (let i = 0; i < this.contrails.length; i += 1) {
        const pm = this.contrails[i];
        pm.visible = true;
        const lag = (i + 1) * 0.014;
        const lt = Math.max(0, this.planeT - lag);
        pm.position.set(-290 + lt * 580, 106 + Math.sin(lt * Math.PI) * 8, -95 + lt * 145);
        const s = 0.55 + i * 0.22;
        pm.scale.set(s, s * 0.5, s);
      }
    } else {
      for (let i = 0; i < this.contrails.length; i += 1) {
        this.contrails[i].visible = false;
      }
    }

    // 8. 霓虹夜景協調變色燈光秀（平滑循環 4 組建築科技色系）
    if (this.isNightMode) {
      const cycle = elapsed * 0.32;
      for (let i = 0; i < this.showStrips.length; i += 1) {
        const st = this.showStrips[i];
        const phasePos = (cycle + st.phase * 0.22) % SHOW_PALETTE.length;
        const idxA = Math.floor(phasePos);
        const idxB = (idxA + 1) % SHOW_PALETTE.length;
        const frac = phasePos - idxA;
        this._colorA.copy(SHOW_PALETTE[idxA]).lerp(SHOW_PALETTE[idxB], frac);
        st.mat.color.copy(this._colorA);
        st.mat.emissive.copy(this._colorA);
        st.mat.emissiveIntensity = 1.85 + Math.sin(elapsed * 2.2 + st.phase) * 0.45;
      }
      // 同步聯動屋頂光環、噴泉水花與水池／中庭變色投射燈
      const mainPos = cycle % SHOW_PALETTE.length;
      const mA = Math.floor(mainPos);
      const mB = (mA + 1) % SHOW_PALETTE.length;
      this._colorB.copy(SHOW_PALETTE[mA]).lerp(SHOW_PALETTE[mB], mainPos - mA);
      this.beaconMat.color.copy(this._colorB);
      this.beaconMat.emissive.copy(this._colorB);
      this.beaconMat.emissiveIntensity = 1.9;
      this.fountainMat.emissive.copy(this._colorB);
      this.fountainMat.emissiveIntensity = 1.15;
      this.islandCoreMat.emissive.copy(this._colorB);
      this.islandCoreMat.emissiveIntensity = 1.25;
      this.showPondLight.color.copy(this._colorB);
      this.showAtriumLight.color.copy(this._colorA);
    } else if (this.beaconMat) {
      this.beaconMat.color.setHex(0x38bdf8);
      this.beaconMat.emissive.setHex(0x0ea5e9);
      this.beaconMat.emissiveIntensity = this.isStormMode ? 0.95 : 0.35;
      this.fountainMat.emissive.setHex(0x38bdf8);
      this.fountainMat.emissiveIntensity = this.isStormMode ? 0.35 : 0.18;
    }

    // 9. 晨昏建築體積陽光光束微塵時間推進（僅開啟時更新單一 float uniform）
    if (this.sunbeamsMesh && this.sunbeamsMesh.visible && this.sunbeamUniforms) {
      this.sunbeamUniforms.uTime.value = elapsed;
    }

    // 10. 午後雷陣雨 3D 傾斜雨絲、濺花波紋與隨機雙閃雷電
    if (this.isStormMode && camera) {
      const cx = camera.position.x;
      const cz = camera.position.z;
      const isWalk5F = this.currentMode === VIEW_MODES.WALK;

      for (let i = 0; i < this.rainDrops.length; i += 1) {
        const rd = this.rainDrops[i];
        rd.y -= rd.speed * safeDt;
        rd.ox += 6.5 * safeDt; // 東北微風斜雨
        if (rd.y < 0.2) {
          rd.y = 58 + Math.random() * 14;
          rd.ox = (Math.random() - 0.5) * 165;
          rd.oz = (Math.random() - 0.5) * 165;
        }
        let wx = cx + rd.ox;
        let wz = cz + rd.oz;
        if (wx - cx > 85) wx -= 170;
        if (wx - cx < -85) wx += 170;
        if (wz - cz > 85) wz -= 170;
        if (wz - cz < -85) wz += 170;

        // 在 5F 室內時自動避開 B 棟有屋頂區（但完整保留中央挑空中庭天井 [-4.8..6.5, -5.2..17.0] 與落地窗外斜雨！）
        let scaleY = 1.0;
        if (
          isWalk5F &&
          rd.y > 18.0 &&
          rd.y < 52.0 &&
          wx > -51.6 &&
          wx < 51.6 &&
          wz > -20.4 &&
          wz < 20.4 &&
          !(wx > -4.8 && wx < 6.5 && wz > -5.3 && wz < 17.0)
        ) {
          scaleY = 0.0001;
        }

        this._dummy.position.set(wx, rd.y, wz);
        this._dummy.rotation.set(0, 0, -0.16);
        this._dummy.scale.set(scaleY, scaleY, scaleY);
        this._dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < this.splashes.length; i += 1) {
        const sp = this.splashes[i];
        const u = (elapsed * sp.speed + sp.phase) % 1.0;
        const sc = 0.35 + u * 2.1;
        this._dummy.position.set(sp.x, sp.y, sp.z);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(sc, 1, sc);
        this._dummy.updateMatrix();
        this.splashMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.splashMesh.instanceMatrix.needsUpdate = true;

      // 雙重脈衝雷電計時器
      this._lightningTimer -= safeDt;
      if (this._lightningTimer <= 0) {
        this._lightningFlash = 1.0;
        this._lightningSubPulse = 0.42;
        this._lightningTimer = 4.2 + Math.random() * 5.2;
        this.lightningBolt.position.set((Math.random() - 0.5) * 220, 0, -95 + (Math.random() - 0.5) * 140);
      }
      if (this._lightningSubPulse > 0) {
        this._lightningSubPulse = Math.max(0, this._lightningSubPulse - safeDt);
        const p = this._lightningSubPulse / 0.42;
        // 逼真雙峰閃電波形
        this._lightningFlash = p > 0.65 ? (p - 0.65) / 0.35 : p > 0.25 && p < 0.52 ? 0.82 * Math.sin(((p - 0.25) / 0.27) * Math.PI) : 0.08 * p;
      } else {
        this._lightningFlash = 0;
      }
      this.lightningLight.intensity = this._lightningFlash * 5.2;
      this.boltMat.opacity = Math.min(1, this._lightningFlash * 1.15);
      if (this.cloudMat) {
        this._colorA.setHex(0x475569).lerp(this._colorB.setHex(0xcbe6ff), this._lightningFlash * 0.72);
        this.cloudMat.color.copy(this._colorA);
      }
    }
  }

  renderLandmarks(camera, viewportWidth, viewportHeight) {
    if (!this.landmarksLayer || !this.landmarksEnabled) return;
    const active =
      this.currentMode === VIEW_MODES.CAMPUS ||
      this.currentMode === VIEW_MODES.DOLLHOUSE ||
      this.currentMode === VIEW_MODES.STREET_1F;
    if (!active) return;

    const halfW = viewportWidth * 0.5;
    const halfH = viewportHeight * 0.5;
    const isNarrow = viewportWidth <= 820;
    const minSepX = isNarrow ? 156 : 244;
    const minSepY = isNarrow ? 44 : 54;
    const placed = [];

    for (let i = 0; i < this.landmarkItems.length; i += 1) {
      const item = this.landmarkItems[i];
      // 在 5F 掀頂模式下避免與 53 個室內房號標籤重疊，僅保留中庭與高鐵等關鍵園區地標
      if (this.currentMode === VIEW_MODES.DOLLHOUSE && !['lm_atrium_balcony', 'lm_eco_pond', 'lm_hsr_viaduct'].includes(item.landmark.id)) {
        item.el.style.opacity = '0';
        item.el.style.pointerEvents = 'none';
        continue;
      }

      const dist = camera.position.distanceTo(item.worldPos);
      if (this.currentMode === VIEW_MODES.STREET_1F && (dist < 10 || dist > 145)) {
        item.el.style.opacity = '0';
        item.el.style.pointerEvents = 'none';
        continue;
      }

      this._projVec.copy(item.worldPos).project(camera);
      const inFront = this._projVec.z >= -1 && this._projVec.z <= 1;
      const sx = this._projVec.x * halfW + halfW;
      const sy = -this._projVec.y * halfH + halfH;
      const inside =
        inFront &&
        sx > 36 &&
        sx < viewportWidth - 36 &&
        sy > (isNarrow ? 124 : 92) &&
        sy < viewportHeight - 86;

      if (!inside) {
        item.el.style.opacity = '0';
        item.el.style.pointerEvents = 'none';
        continue;
      }

      const overlaps = placed.some((p) => Math.abs(sx - p.x) < minSepX && Math.abs(sy - p.y) < minSepY);
      if (overlaps) {
        item.el.style.opacity = '0';
        item.el.style.pointerEvents = 'none';
        continue;
      }

      placed.push({ x: sx, y: sy });
      item.el.style.opacity = '1';
      item.el.style.pointerEvents = 'auto';
      item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
  }
}
