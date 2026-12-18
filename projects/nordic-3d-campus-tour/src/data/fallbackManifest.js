import { DEFAULT_ZONE_COLORS } from '../engine/constants.js';

/**
 * 開發期北歐測試場景與正式 scene_manifest.json 欄位契約（完全對齊 #10 定案：B 棟 5F、104.01m × 41.44m、Y = 19.2m）。
 * 當 public/models/scene_manifest.json 尚未放入時，自動以這組契約資料啟動北歐測試預覽。
 */
export const FALLBACK_MANIFEST = {
  version: '1.0.0',
  isFallback: true,
  meta: {
    building: '北歐智慧科技園區 B 棟',
    floorLabel: '5F（分區 2A～2H）',
    floorShort: '5F',
    floorElevationY: 19.2,
    eyeHeight: 1.65,
    floorHeight: 4.2,
    widthMeters: 104.01,
    depthMeters: 41.44,
  },
  models: {
    interior: './models/office_5f.glb',
    exterior: './models/campus_exterior.glb',
  },
  cutawayNodes: ['B_UpperFloors', 'B_Roof'],
  highlightNode: 'B_5F_Highlight',
  bounds: {
    minX: -52.0,
    maxX: 52.0,
    minZ: -20.72,
    maxZ: 20.72,
  },
  atriumBounds: {
    minX: -5.85,
    maxX: 5.85,
    minZ: -12.0,
    maxZ: 12.0,
  },
  defaultSpawn: {
    pos: [-16.0, 20.85, 13.5],
    yaw: 0.25,
    pitch: -0.03,
    roomId: 'zone_2c_lounge',
  },
  aerialPresets: [
    {
      id: 'overview',
      name: '園區全景鳥瞰',
      pos: [128.0, 96.0, 146.0],
      target: [-18.0, 18.0, 6.0],
    },
    {
      id: 'b_facade',
      name: 'B 棟創新大道正立面',
      pos: [0.0, 32.0, 96.0],
      target: [0.0, 22.0, 0.0],
    },
    {
      id: 'courtyard',
      name: '中央生態水池與會館',
      pos: [-112.0, 34.0, 88.0],
      target: [-56.0, 12.0, 6.0],
    },
    {
      id: 'dollhouse_5f',
      name: '5F 掀頂剖面總覽',
      pos: [0.0, 86.0, 56.0],
      target: [0.0, 19.2, 0.0],
    },
  ],
  zones: [
    { id: 'core', label: '核心公共區', color: '#8FA693' },
    { id: '2C', label: '2C 接待與交誼', color: '#C9A97E' },
    { id: '2D', label: '2D 業務與主管', color: '#B39372' },
    { id: '2E', label: '2E 研發與實驗室', color: '#7E93A6' },
    { id: '2F', label: '2F PM 與資材', color: '#9B8EA6' },
    { id: '2G_2H', label: '2G/2H 產線與倉儲', color: '#A39B8B' },
    { id: '2A_2B', label: '2A/2B 預留空間', color: '#B8C4B8' },
  ],
  rooms: [
    {
      id: 'core_elevator',
      code: '梯廳',
      name: '中央電梯廳與挑空中庭',
      zone: 'core',
      ping: 42.0,
      seats: 0,
      priority: 1,
      center: [0.0, 19.2, 15.2],
      spawn: [0.0, 20.85, 16.0],
      yaw: 0.0,
      polygon2D: [[-8.5, 12.0], [8.5, 12.0], [8.5, 20.2], [-8.5, 20.2]],
      description: '雙側 8 客梯出入口與中央貫通鑽石切面挑空中庭走廊',
    },
    {
      id: 'zone_2c_lounge',
      code: '2C 大廳',
      name: '接待大廳與北歐吧台交誼區',
      zone: '2C',
      ping: 36.0,
      seats: 24,
      priority: 1,
      center: [-17.0, 19.2, 12.5],
      spawn: [-16.0, 20.85, 15.2],
      yaw: 0.25,
      polygon2D: [[-26.0, 5.5], [-8.5, 5.5], [-8.5, 20.2], [-26.0, 20.2]],
      description: 'NORDIC 立體字標迎賓背牆、木條平頂天花與吧台交流區',
    },
    {
      id: 'zone_2c_showroom',
      code: '2C 展示',
      name: '產品展示廳與大會議室',
      zone: '2C',
      ping: 15.8,
      seats: 16,
      priority: 2,
      center: [-17.0, 19.2, 1.5],
      spawn: [-13.5, 20.85, 2.5],
      yaw: 1.57,
      polygon2D: [[-26.0, -3.5], [-8.5, -3.5], [-8.5, 5.2], [-26.0, 5.2]],
      description: '6.8 坪展示廳與 9 坪 12 座北歐大會議室',
    },
    {
      id: 'zone_2d_sales',
      code: '2D 業務',
      name: 'Sales 45° 蜂巢辦公區與主管室',
      zone: '2D',
      ping: 64.0,
      seats: 35,
      priority: 1,
      center: [-39.0, 19.2, 10.5],
      spawn: [-31.0, 20.85, 11.5],
      yaw: 1.45,
      polygon2D: [[-51.4, 2.0], [-26.5, 2.0], [-26.5, 20.2], [-51.4, 20.2]],
      description: 'Sales 45° 斜排蜂巢 7 島、總經理室、VP／協理室與管理財務部',
    },
    {
      id: 'zone_2e_rd',
      code: '2E 研發',
      name: 'S/W 研發辦公與半開放會議室',
      zone: '2E',
      ping: 58.0,
      seats: 37,
      priority: 1,
      center: [-39.0, 19.2, -10.5],
      spawn: [-31.0, 20.85, -10.0],
      yaw: 1.57,
      polygon2D: [[-51.4, -20.2], [-26.5, -20.2], [-26.5, -2.0], [-51.4, -2.0]],
      description: '29 席研發座位（背窗防西曬）與 120cm 玻璃磚半開放會議室',
    },
    {
      id: 'zone_2e_lab',
      code: '2E Lab',
      name: 'RF 實驗室與 Shielded Rooms',
      zone: '2E',
      ping: 24.0,
      seats: 6,
      priority: 2,
      center: [-17.5, 19.2, -12.5],
      spawn: [-17.5, 20.85, -6.5],
      yaw: 0.0,
      polygon2D: [[-26.0, -20.2], [-8.5, -20.2], [-8.5, -5.0], [-26.0, -5.0]],
      description: '雙座 RF 金屬屏蔽室與防靜電量測工作台',
    },
    {
      id: 'zone_2f_pm',
      code: '2F PM',
      name: 'PM 專案部、資材部與協理室',
      zone: '2F',
      ping: 46.0,
      seats: 29,
      priority: 1,
      center: [17.5, 19.2, -12.0],
      spawn: [12.5, 20.85, -10.5],
      yaw: -1.45,
      polygon2D: [[8.5, -20.2], [26.5, -20.2], [26.5, -2.0], [8.5, -2.0]],
      description: '19 席 PM 與 8 席資材工位、VP／協理室及格柵白板討論牆',
    },
    {
      id: 'zone_2g_2h_line',
      code: '2G/2H',
      name: '小產線試作區與倉儲（240cm 防火門）',
      zone: '2G_2H',
      ping: 72.0,
      seats: 26,
      priority: 1,
      center: [39.0, 19.2, -11.0],
      spawn: [30.5, 20.85, -10.5],
      yaw: -1.57,
      polygon2D: [[27.0, -20.2], [51.4, -20.2], [51.4, -2.0], [27.0, -2.0]],
      description: '26 席懸吊線槽小產線、MIS 機房、倉儲料架與 240cm 雙開防火門',
    },
    {
      id: 'zone_2a_2b_reserve',
      code: '2A/2B',
      name: '未來擴充預留開放空間',
      zone: '2A_2B',
      ping: 251.0,
      seats: 0,
      priority: 1,
      center: [30.0, 19.2, 10.5],
      spawn: [15.5, 20.85, 11.0],
      yaw: -1.52,
      polygon2D: [[8.5, 0.5], [51.4, 0.5], [51.4, 20.2], [8.5, 20.2]],
      description: '明亮整潔之預留擴充彈性空間，完整柱網與落地帷幕採光',
    },
  ],
  colliders: [
    // B 棟 5F 外圍帷幕牆（寬 104m × 深 41.44m）
    { minX: -52.2, maxX: 52.2, minZ: -20.92, maxZ: -20.32, type: 'exterior_wall' },
    { minX: -52.2, maxX: 52.2, minZ: 20.32, maxZ: 20.92, type: 'exterior_wall' },
    { minX: -52.2, maxX: -51.6, minZ: -20.92, maxZ: 20.92, type: 'exterior_wall' },
    { minX: 51.6, maxX: 52.2, minZ: -20.92, maxZ: 20.92, type: 'exterior_wall' },
    // 中央挑空中庭護欄（11.7m × 24m，保留四周寬敞走廊）
    { minX: -5.85, maxX: 5.85, minZ: -12.0, maxZ: 12.0, type: 'core' },
    // 西側分區實牆與玻璃隔間（皆留 3m 以上通行門洞）
    { minX: -51.6, maxX: -32.0, minZ: -0.2, maxZ: 0.2, type: 'glass_wall' },
    { minX: -26.4, maxX: -26.0, minZ: -20.3, maxZ: -13.0, type: 'wall' },
    { minX: -26.4, maxX: -26.0, minZ: 5.5, maxZ: 12.5, type: 'glass_wall' },
    // 東側 2G/2H 防火隔牆（留出 2.4m 雙開防火門開口）
    { minX: 26.6, maxX: 27.0, minZ: -20.3, maxZ: -13.0, type: 'wall' },
    { minX: 26.6, maxX: 27.0, minZ: -10.2, maxZ: -2.5, type: 'wall' },
    // 2A/2B 預留空間北側分戶玻璃牆（留寬敞入口）
    { minX: 16.0, maxX: 51.6, minZ: -0.2, maxZ: 0.2, type: 'glass_wall' },
  ],
};

function toVec3(input, fallback = [0, 0, 0]) {
  if (Array.isArray(input) && input.length >= 3) {
    return [Number(input[0]) || 0, Number(input[1]) || 0, Number(input[2]) || 0];
  }
  if (input && typeof input === 'object') {
    return [Number(input.x) || 0, Number(input.y) || 0, Number(input.z) || 0];
  }
  return [...fallback];
}

function resolveModelUrl(rawUrl, defaultUrl) {
  const url = String(rawUrl || defaultUrl || '').trim();
  if (!url) return defaultUrl;
  if (url.startsWith('./')) return `/${url.slice(2)}`;
  if (url.startsWith('/') || url.startsWith('http://') || url.startsWith('https://')) return url;
  return `/${url}`;
}

function extractFloorShort(floorLabel) {
  const match = String(floorLabel || '').match(/(\d+F)/i);
  return match ? match[1].toUpperCase() : '5F';
}

function computeYawPitchFromLookAt(pos, lookAt) {
  const dx = lookAt[0] - pos[0];
  const dy = lookAt[1] - pos[1];
  const dz = lookAt[2] - pos[2];
  const horiz = Math.hypot(dx, dz) || 1e-4;
  return {
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.max(-1.25, Math.min(1.25, Math.atan2(dy, horiz))),
  };
}

function normalizeSpawn(rawSpawn, fallbackYaw, fallbackCenter, floorY, eyeHeight) {
  const defaultPos = [fallbackCenter[0], floorY + eyeHeight, fallbackCenter[2]];

  // 支援 #10 簡潔格式：room.spawn = [x, y, z]，同層 room.yaw = rad
  if (Array.isArray(rawSpawn)) {
    const pos = toVec3(rawSpawn, defaultPos);
    if (Math.abs(pos[1] - floorY) < 0.35) pos[1] = floorY + eyeHeight;
    return {
      pos,
      yaw: Number.isFinite(Number(fallbackYaw)) ? Number(fallbackYaw) : 0,
      pitch: -0.03,
    };
  }

  if (rawSpawn && typeof rawSpawn === 'object') {
    const pos = toVec3(rawSpawn.pos || rawSpawn.position, defaultPos);
    if (Math.abs(pos[1] - floorY) < 0.35) pos[1] = floorY + eyeHeight;
    if (rawSpawn.lookAt) {
      const { yaw, pitch } = computeYawPitchFromLookAt(pos, toVec3(rawSpawn.lookAt));
      return { pos, yaw, pitch };
    }
    const yaw = Number.isFinite(Number(rawSpawn.yaw))
      ? Number(rawSpawn.yaw)
      : Number.isFinite(Number(rawSpawn.yawDeg))
        ? (Number(rawSpawn.yawDeg) * Math.PI) / 180
        : Number.isFinite(Number(fallbackYaw))
          ? Number(fallbackYaw)
          : 0;
    const pitch = Number.isFinite(Number(rawSpawn.pitch))
      ? Number(rawSpawn.pitch)
      : Number.isFinite(Number(rawSpawn.pitchDeg))
        ? (Number(rawSpawn.pitchDeg) * Math.PI) / 180
        : -0.03;
    return { pos, yaw, pitch };
  }

  return {
    pos: defaultPos,
    yaw: Number.isFinite(Number(fallbackYaw)) ? Number(fallbackYaw) : 0,
    pitch: -0.03,
  };
}

function normalizeBounds(raw) {
  const b = raw.bounds || raw.walkBounds;
  if (!b) return { minX: -52, maxX: 52, minZ: -20.72, maxZ: 20.72 };
  if (Array.isArray(b.min) && Array.isArray(b.max)) {
    return {
      minX: Number(b.min[0]),
      maxX: Number(b.max[0]),
      minZ: Number(b.min.length === 3 ? b.min[2] : b.min[1]),
      maxZ: Number(b.max.length === 3 ? b.max[2] : b.max[1]),
    };
  }
  return {
    minX: Number(b.minX ?? -52),
    maxX: Number(b.maxX ?? 52),
    minZ: Number(b.minZ ?? -20.72),
    maxZ: Number(b.maxZ ?? 20.72),
  };
}

/**
 * 將外部載入或預覽用 scene_manifest.json 標準化，100% 相容 #10 統一契約。
 */
export function normalizeManifest(rawInput) {
  const raw = rawInput && typeof rawInput === 'object' ? rawInput : FALLBACK_MANIFEST;
  const metaRaw = raw.meta || {};

  const floorElevationY = Number.isFinite(Number(metaRaw.floorElevationY ?? raw.floorElevationY))
    ? Number(metaRaw.floorElevationY ?? raw.floorElevationY)
    : 19.2;
  const floorHeight = Number.isFinite(Number(metaRaw.floorHeight ?? raw.ceilingHeight))
    ? Number(metaRaw.floorHeight ?? raw.ceilingHeight)
    : 4.2;
  const eyeHeight = Number.isFinite(Number(metaRaw.eyeHeight ?? raw.eyeHeight))
    ? Number(metaRaw.eyeHeight ?? raw.eyeHeight)
    : 1.65;
  const floorLabel = String(metaRaw.floorLabel || '5F（分區 2A～2H）');
  const floorShort = String(metaRaw.floorShort || extractFloorShort(floorLabel));
  const building = String(metaRaw.building || '北歐智慧科技園區 B 棟');

  const bounds = normalizeBounds(raw);
  const widthMeters = Number(metaRaw.widthMeters) || Number((bounds.maxX - bounds.minX).toFixed(2));
  const depthMeters = Number(metaRaw.depthMeters) || Number((bounds.maxZ - bounds.minZ).toFixed(2));

  const zonesSource = Array.isArray(raw.zones) && raw.zones.length > 0 ? raw.zones : FALLBACK_MANIFEST.zones;
  const zones = zonesSource.map((z) => ({
    id: String(z.id),
    label: String(z.label || z.name || z.id),
    color: z.color || DEFAULT_ZONE_COLORS[z.id] || '#8FA693',
  }));

  const roomsSource = Array.isArray(raw.rooms) && raw.rooms.length > 0 ? raw.rooms : FALLBACK_MANIFEST.rooms;
  const rooms = roomsSource.map((room, idx) => {
    const center = toVec3(room.center, [0, floorElevationY, 0]);
    const rawPoly = room.polygon2D || room.polygon2d;
    let polygon2D = null;
    if (Array.isArray(rawPoly) && rawPoly.length >= 3) {
      polygon2D = rawPoly.map((pt) =>
        Array.isArray(pt) ? [Number(pt[0]), Number(pt[1])] : [Number(pt.x), Number(pt.z ?? pt.y)]
      );
    }

    let bounds2d = room.bounds2d || null;
    if (!bounds2d && polygon2D) {
      const xs = polygon2D.map((p) => p[0]);
      const zs = polygon2D.map((p) => p[1]);
      bounds2d = {
        minX: Math.min(...xs),
        maxX: Math.max(...xs),
        minZ: Math.min(...zs),
        maxZ: Math.max(...zs),
      };
    }
    if (!bounds2d) {
      bounds2d = {
        minX: center[0] - 3.5,
        maxX: center[0] + 3.5,
        minZ: center[2] - 3.5,
        maxZ: center[2] + 3.5,
      };
    }
    if (!polygon2D) {
      polygon2D = [
        [bounds2d.minX, bounds2d.minZ],
        [bounds2d.maxX, bounds2d.minZ],
        [bounds2d.maxX, bounds2d.maxZ],
        [bounds2d.minX, bounds2d.maxZ],
      ];
    }

    const pingRaw = room.ping ?? room.areaPing;
    const seatsRaw = room.seats;
    const ping = Number.isFinite(Number(pingRaw)) ? Number(pingRaw) : null;
    const seats = Number.isFinite(Number(seatsRaw)) ? Number(seatsRaw) : null;

    // 若 JSON 未提供 priority，依據坪數與座位數自動分級供 3D 標籤避讓排序
    const priority = Number.isFinite(Number(room.priority))
      ? Number(room.priority)
      : (ping && ping >= 20) || (seats && seats >= 12)
        ? 1
        : (ping && ping >= 8) || (seats && seats >= 4)
          ? 2
          : 3;

    return {
      id: String(room.id || `room_${idx}`),
      code: String(room.code || ''),
      name: String(room.name || `空間 ${idx + 1}`),
      zone: String(room.zone || 'core'),
      ping,
      seats,
      priority,
      center,
      spawn: normalizeSpawn(room.spawn, room.yaw, center, floorElevationY, eyeHeight),
      bounds2d,
      polygon2D,
      description: String(room.description || ''),
    };
  });

  const colliders = (Array.isArray(raw.colliders) ? raw.colliders : []).map((col, idx) => {
    if (Array.isArray(col.min) && Array.isArray(col.max)) {
      return {
        id: String(col.id || `col_${idx}`),
        minX: Math.min(Number(col.min[0]), Number(col.max[0])),
        maxX: Math.max(Number(col.min[0]), Number(col.max[0])),
        minY: Math.min(Number(col.min[1]), Number(col.max[1])),
        maxY: Math.max(Number(col.min[1]), Number(col.max[1])),
        minZ: Math.min(Number(col.min[2]), Number(col.max[2])),
        maxZ: Math.max(Number(col.min[2]), Number(col.max[2])),
        type: String(col.type || 'wall'),
      };
    }
    return {
      id: String(col.id || `col_${idx}`),
      minX: Math.min(Number(col.minX), Number(col.maxX)),
      maxX: Math.max(Number(col.minX), Number(col.maxX)),
      minY: floorElevationY,
      maxY: floorElevationY + floorHeight,
      minZ: Math.min(Number(col.minZ), Number(col.maxZ)),
      maxZ: Math.max(Number(col.minZ), Number(col.maxZ)),
      type: String(col.type || 'wall'),
    };
  });

  const firstRoom = rooms[0];
  const defaultSpawn = raw.defaultSpawn
    ? {
        roomId: raw.defaultSpawn.roomId || firstRoom?.id || 'lobby',
        ...normalizeSpawn(
          raw.defaultSpawn,
          raw.defaultSpawn.yaw,
          firstRoom?.center || [0, floorElevationY, 0],
          floorElevationY,
          eyeHeight
        ),
      }
    : {
        roomId: firstRoom?.id || 'lobby',
        ...(firstRoom?.spawn || { pos: [0, floorElevationY + eyeHeight, 12], yaw: 0, pitch: -0.03 }),
      };

  const aerialRaw = Array.isArray(raw.aerialPresets) && raw.aerialPresets.length > 0
    ? raw.aerialPresets
    : Array.isArray(raw.campusPresets) && raw.campusPresets.length > 0
      ? raw.campusPresets
      : FALLBACK_MANIFEST.aerialPresets;

  const aerialPresets = aerialRaw.map((preset, idx) => ({
    id: String(preset.id || `preset_${idx}`),
    name: String(preset.name || `視角 ${idx + 1}`),
    pos: toVec3(preset.pos || preset.position, [120, 90, 140]),
    target: toVec3(preset.target, [0, floorElevationY, 0]),
    isDollhouse:
      String(preset.id || '').toLowerCase().includes('dollhouse') ||
      String(preset.name || '').includes('掀頂'),
  }));

  const cx = (bounds.minX + bounds.maxX) * 0.5;
  const cz = (bounds.minZ + bounds.maxZ) * 0.5;
  const span = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
  const dollhousePreset = aerialPresets.find((p) => p.isDollhouse);

  const dollhouseCamera = dollhousePreset
    ? { pos: dollhousePreset.pos, target: dollhousePreset.target }
    : {
        pos: toVec3(raw.dollhouseCamera?.pos || raw.dollhouseCamera?.position, [
          cx,
          floorElevationY + span * 0.66,
          cz + span * 0.54,
        ]),
        target: toVec3(raw.dollhouseCamera?.target, [cx, floorElevationY, cz]),
      };

  const campusPresets = aerialPresets.filter((p) => !p.isDollhouse);

  const highlightBox = raw.highlight2FBox || raw.highlightBox || {
    center: [cx, floorElevationY + floorHeight * 0.5, cz],
    size: [widthMeters + 0.8, floorHeight, depthMeters + 0.8],
  };

  return {
    version: String(raw.version || '1.0.0'),
    isFallback: Boolean(raw.isFallback),
    meta: {
      building,
      floorLabel,
      floorShort,
      floorElevationY,
      eyeHeight,
      floorHeight,
      widthMeters,
      depthMeters,
    },
    models: {
      interior: resolveModelUrl(
        raw.models?.interior || raw.models?.office5f || raw.models?.officeFloor || raw.models?.office2f,
        '/models/office_5f.glb'
      ),
      exterior: resolveModelUrl(
        raw.models?.exterior || raw.models?.campusExterior,
        '/models/campus_exterior.glb'
      ),
    },
    cutawayNodes: Array.isArray(raw.cutawayNodes) && raw.cutawayNodes.length > 0
      ? raw.cutawayNodes.map(String)
      : Array.isArray(raw.dollhouseHideGroups) && raw.dollhouseHideGroups.length > 0
        ? raw.dollhouseHideGroups.map(String)
        : ['B_UpperFloors', 'B_Roof'],
    highlightNode: String(raw.highlightNode || 'B_5F_Highlight'),
    highlightBox: {
      center: toVec3(highlightBox.center, [cx, floorElevationY + floorHeight * 0.5, cz]),
      size: toVec3(highlightBox.size, [widthMeters + 0.8, floorHeight, depthMeters + 0.8]),
    },
    bounds,
    atriumBounds: raw.atriumBounds || null,
    atriumPolygon: Array.isArray(raw.atriumPolygon) ? raw.atriumPolygon : null,
    railingSegments: Array.isArray(raw.railingSegments) ? raw.railingSegments : [],
    defaultSpawn,
    dollhouseCamera,
    aerialPresets,
    campusPresets: campusPresets.length > 0 ? campusPresets : aerialPresets,
    zones,
    rooms,
    colliders,
    // v2 4K 實景擴充欄位（預設對接已就位之 4K 示範園區天空球與水波法線）
    lightmaps: raw.lightmaps || null,
    skyHdri: resolveModelUrl(raw.skyHdri || raw.hdri, '/textures/sky_nordic_4k_hdri.png'),
    waterNormal: resolveModelUrl(raw.waterNormal, '/textures/water_normal_tile.png'),
    gallery4k: Array.isArray(raw.gallery4k) ? raw.gallery4k : null,
  };
}
