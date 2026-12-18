import { DEFAULT_ZONE_COLORS, VIEW_MODES } from './constants.js';
import { STREET_NODES_1F, STREET_NODES_5F } from './StreetViewSystem.js';

const WORLD_SCALE_1F = 1.0;
const CAMPUS_MAP_BOUNDS = {
  minX: -138 * WORLD_SCALE_1F,
  maxX: 128 * WORLD_SCALE_1F,
  minZ: -68 * WORLD_SCALE_1F,
  maxZ: 127 * WORLD_SCALE_1F,
};

/**
 * Google Maps 街景風格雙模式互動小地圖（v4）：
 * - 5F 室內模式：顯示 104m × 41m 辦公室平面圖、街景藍線站點、69 位動森同仁即時點位（藍男／粉女）與視線扇形錐
 * - 1F 園區街景／鳥瞰模式：顯示北歐示範園區方圓 100 公尺實景街道圖（含 100m 探索虛線圈、創新大道、7-11／北歐咖啡館／美食街、生態池木棧道、南側公園與北側北園路）
 * - 點擊地圖任意處立即平滑飛移至該實景點位！
 */
export class Minimap {
  constructor(canvas, onTeleport) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onTeleport = onTeleport;
    this.manifest = null;
    this.zoneColorMap = new Map();
    this.peoplePoints = [];
    this.outdoorPeoplePoints = [];
    this.mapLayerMode = '5f'; // '5f' | '1f'

    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.logicalWidth = 286;
    this.logicalHeight = 148;

    this._lastPose = { x: 0, z: 0, headingRad: 0, mode: VIEW_MODES.WALK };
    this._setupCanvas();
    this._bindEvents();
  }

  _setupCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.logicalWidth = Math.max(200, Math.round(rect.width || 286));
    this.logicalHeight = Math.max(120, Math.round(rect.height || 148));
    this.canvas.width = Math.round(this.logicalWidth * dpr);
    this.canvas.height = Math.round(this.logicalHeight * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  configureFromManifest(manifest) {
    this.manifest = manifest;
    this.zoneColorMap = new Map(
      (manifest.zones || []).map((z) => [z.id, z.color || DEFAULT_ZONE_COLORS[z.id] || '#8FA693'])
    );
    this._recomputeTransform();
    this.render(this._lastPose);
  }

  setPeoplePoints(points) {
    this.peoplePoints = Array.isArray(points) ? points : [];
  }

  setOutdoorPeoplePoints(points) {
    this.outdoorPeoplePoints = Array.isArray(points) ? points : [];
  }

  setViewMode(viewMode) {
    const nextLayer = viewMode === VIEW_MODES.STREET_1F || viewMode === VIEW_MODES.CAMPUS ? '1f' : '5f';
    if (nextLayer !== this.mapLayerMode) {
      this.mapLayerMode = nextLayer;
      this._recomputeTransform();
      this.render(this._lastPose);
    }
  }

  resize() {
    this._setupCanvas();
    this._recomputeTransform();
    this.render(this._lastPose);
  }

  _getCurrentBounds() {
    if (this.mapLayerMode === '1f') return CAMPUS_MAP_BOUNDS;
    return this.manifest?.bounds || { minX: -52, maxX: 52, minZ: -20.72, maxZ: 20.72 };
  }

  _recomputeTransform() {
    const b = this._getCurrentBounds();
    const pad = 8;
    const worldW = Math.max(1, b.maxX - b.minX);
    const worldD = Math.max(1, b.maxZ - b.minZ);
    const usableW = Math.max(20, this.logicalWidth - pad * 2);
    const usableH = Math.max(20, this.logicalHeight - pad * 2);

    this.scale = Math.min(usableW / worldW, usableH / worldD);
    const drawnW = worldW * this.scale;
    const drawnH = worldD * this.scale;
    this.offsetX = (this.logicalWidth - drawnW) * 0.5 - b.minX * this.scale;
    this.offsetY = (this.logicalHeight - drawnH) * 0.5 - b.minZ * this.scale;
  }

  worldToCanvas(wx, wz) {
    return {
      x: wx * this.scale + this.offsetX,
      y: wz * this.scale + this.offsetY,
    };
  }

  canvasToWorld(cx, cy) {
    return {
      x: (cx - this.offsetX) / this.scale,
      z: (cy - this.offsetY) / this.scale,
    };
  }

  render(pose) {
    if (!this.manifest) return;
    this._lastPose = pose;
    if (pose?.mode) {
      const targetLayer = pose.mode === VIEW_MODES.STREET_1F || pose.mode === VIEW_MODES.CAMPUS ? '1f' : '5f';
      if (targetLayer !== this.mapLayerMode) {
        this.mapLayerMode = targetLayer;
        this._recomputeTransform();
      }
    }

    const ctx = this.ctx;
    const w = this.logicalWidth;
    const h = this.logicalHeight;
    ctx.clearRect(0, 0, w, h);

    if (this.mapLayerMode === '1f') {
      this._renderCampus1FMap(ctx, w, h);
    } else {
      this._renderOffice5FMap(ctx, w, h);
    }

    this._renderPegmanCone(ctx, pose);
  }

  _renderCampus1FMap(ctx, w, h) {
    // 北歐示範園區方圓 100m 實景綠地底圖
    ctx.fillStyle = '#E5EFE1';
    ctx.fillRect(0, 0, w, h);

    const S = WORLD_SCALE_1F;
    const drawRect = (x0, z0, x1, z1, fill, stroke = null, radius = 2) => {
      const p1 = this.worldToCanvas(x0 * S, z0 * S);
      const p2 = this.worldToCanvas(x1 * S, z1 * S);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y, radius);
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    };

    // 園區主廣場與北側服務道／北園路步道
    drawRect(-132, -36, 120, 39, '#ECE9E2');
    drawRect(-90, -34, 72, -25, '#B6BDC4');   // 北側服務道
    drawRect(-80, -56, 68, -51, '#DDDAD2');   // 北側北園路步道
    drawRect(56, -24, 67, 42, '#B6BDC4');     // B/C 棟地下車道
    // 創新大道雙向林蔭大道＋3 處綠底斑馬線
    drawRect(-138, 40, 128, 60, '#9DA5AE');
    drawRect(-124, 48.5, 98, 51.5, '#A9C49E'); // 中央綠帶分隔島
    for (const cx of [-76, -14, 76]) {
      drawRect(cx - 1, 40.5, cx + 7, 59.5, '#3E9A68');
    }

    // 南側 100m 生態森林公園環園步道、圓形羅盤廣場與正南 100m 觀景平台
    drawRect(-96, 74, 88, 79, '#DDDAD2');
    drawRect(-88, 102, 76, 106, '#DDDAD2');
    drawRect(-12, 62, -8, 122, '#DDDAD2');
    drawRect(-17, 119.5, -3, 124, '#DDDAD2');
    const cPlaza = this.worldToCanvas(-10 * S, 104 * S);
    ctx.fillStyle = '#DDDAD2';
    ctx.beginPath();
    ctx.arc(cPlaza.x, cPlaza.y, Math.max(4, 9.4 * S * this.scale), 0, Math.PI * 2);
    ctx.fill();

    // 生態景觀大水池、會館噴泉池與雕塑水池
    drawRect(-70.3, -17.2, -55.9, 24.8, '#7BB3CF', '#568CA8', 4);
    drawRect(-129, 30.5, -84.5, 38.2, '#7BB3CF', '#568CA8', 3);
    drawRect(-131.5, 16.5, -112.5, 26.8, '#7BB3CF', '#568CA8', 3);
    // 親水木棧橋
    drawRect(-76, 25.5, -54, 28.8, '#C8A579');

    // D 棟會館（7-11 / 北歐咖啡館 / 美食街 / 園區運動館）
    drawRect(-132, -29, -72, 14, '#D6DCE3', '#60758A', 5);
    // B 棟主角（NordicTech 5F）
    drawRect(-52, -21, 52, 21, '#4285F433', '#1A73E8', 4);
    // C 棟
    drawRect(71, -24, 122, 21, '#D6DCE3', '#60758A', 4);
    // 北側電子示範廠房
    drawRect(-90, -68, 85, -60, '#CFD4DA', '#8A94A0', 2);

    // 100 公尺探索範圍青色虛線圓環（以 B 棟正門為核心，對齊 1.5× 園區座標）
    const doorCenter = this.worldToCanvas(0, 22.8 * S);
    ctx.save();
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(doorCenter.x, doorCenter.y, 100 * S * this.scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 1F 街景藍線（Google Street View 經典可走藍色路徑！）
    this._renderStreetBlueNetwork(ctx, STREET_NODES_1F);

    // 1F 戶外動森行人點位（藍男／粉女）
    for (const pt of this.outdoorPeoplePoints) {
      const cp = this.worldToCanvas(pt.x, pt.z);
      ctx.fillStyle = pt.gender === 'f' ? '#EC4899' : '#2563EB';
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 地標簡稱
    const putLabel = (wx, wz, text, color = '#2C3034', size = 7.2) => {
      const p = this.worldToCanvas(wx * S, wz * S);
      ctx.fillStyle = color;
      ctx.font = `700 ${size}px -apple-system, "PingFang TC", "Microsoft JhengHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, p.x, p.y);
    };
    putLabel(0, 0, 'B 棟 21·23號（北歐示範5F）', '#1558B0', 7.6);
    putLabel(-102, -10, 'D 棟會館', '#384654', 7.0);
    putLabel(-102, 7, '7-11／北歐咖啡館', '#B84A24', 6.4);
    putLabel(-63, 4, '生態池', '#1E5470', 6.4);
    putLabel(96, 0, 'C 棟', '#384654', 7.0);
    putLabel(-10, 50, '創新大道（雙向林蔭大道）', '#FFFFFF', 6.6);
    putLabel(-10, 88, '南側 100m 公園廣場', '#2E5B32', 6.8);
    putLabel(-8, -45, '機車棚・北園路', '#4A5056', 6.2);
  }

  _renderOffice5FMap(ctx, w, h) {
    ctx.fillStyle = '#F5F2EC';
    ctx.fillRect(0, 0, w, h);

    const b = this.manifest.bounds;
    const tl = this.worldToCanvas(b.minX, b.minZ);
    const br = this.worldToCanvas(b.maxX, b.maxZ);

    ctx.fillStyle = '#ECE7DE';
    ctx.strokeStyle = 'rgba(47, 51, 55, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y, 4);
    ctx.fill();
    ctx.stroke();

    for (const room of this.manifest.rooms) {
      const color = this.zoneColorMap.get(room.zone) || '#8FA693';
      ctx.save();
      ctx.beginPath();
      room.polygon2D.forEach(([px, pz], idx) => {
        const pt = this.worldToCanvas(px, pz);
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fillStyle = `${color}38`;
      ctx.fill();
      ctx.strokeStyle = `${color}88`;
      ctx.lineWidth = 0.75;
      ctx.stroke();

      if ((room.priority ?? 2) <= 2 && (room.bounds2d.maxX - room.bounds2d.minX) * this.scale > 18) {
        const center = this.worldToCanvas(room.center[0], room.center[2]);
        ctx.fillStyle = '#3B4046';
        ctx.font = '600 7.5px -apple-system, "PingFang TC", "Microsoft JhengHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((room.code || room.name).slice(0, 5), center.x, center.y);
      }
      ctx.restore();
    }

    if (Array.isArray(this.manifest.atriumPolygon) && this.manifest.atriumPolygon.length >= 3) {
      ctx.save();
      ctx.beginPath();
      this.manifest.atriumPolygon.forEach((pt, idx) => {
        const cp = this.worldToCanvas(pt[0], pt[1]);
        if (idx === 0) ctx.moveTo(cp.x, cp.y);
        else ctx.lineTo(cp.x, cp.y);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(195, 214, 224, 0.45)';
      ctx.strokeStyle = 'rgba(94, 126, 142, 0.65)';
      ctx.lineWidth = 1.0;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (this.manifest.atriumBounds) {
      const ab = this.manifest.atriumBounds;
      const a1 = this.worldToCanvas(ab.minX, ab.minZ);
      const a2 = this.worldToCanvas(ab.maxX, ab.maxZ);
      ctx.fillStyle = 'rgba(195, 214, 224, 0.45)';
      ctx.strokeStyle = 'rgba(94, 126, 142, 0.55)';
      ctx.lineWidth = 0.9;
      ctx.fillRect(a1.x, a1.y, a2.x - a1.x, a2.y - a1.y);
      ctx.strokeRect(a1.x, a1.y, a2.x - a1.x, a2.y - a1.y);
    }

    if (Array.isArray(this.manifest.railingSegments) && this.manifest.railingSegments.length > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(110, 148, 160, 0.82)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (const seg of this.manifest.railingSegments) {
        const s1 = this.worldToCanvas(seg.x1, seg.z1);
        const s2 = this.worldToCanvas(seg.x2, seg.z2);
        ctx.moveTo(s1.x, s1.y);
        ctx.lineTo(s2.x, s2.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 5F 街景藍線網路
    this._renderStreetBlueNetwork(ctx, STREET_NODES_5F);

    // 牆體
    for (const col of this.manifest.colliders) {
      const p1 = this.worldToCanvas(col.minX, col.minZ);
      const p2 = this.worldToCanvas(col.maxX, col.maxZ);
      const rw = Math.max(1.1, p2.x - p1.x);
      const rh = Math.max(1.1, p2.y - p1.y);
      ctx.fillStyle =
        col.type === 'core'
          ? 'rgba(72, 92, 102, 0.28)'
          : col.type === 'glass_wall'
            ? 'rgba(110, 148, 160, 0.58)'
            : 'rgba(47, 51, 55, 0.65)';
      ctx.fillRect(p1.x, p1.y, rw, rh);
    }

    // 繪製 69 位動森同仁即時位置（藍點＝男生 41 位、粉紅點＝女生 28 位）
    for (const pt of this.peoplePoints) {
      const cp = this.worldToCanvas(pt.x, pt.z);
      ctx.fillStyle = pt.gender === 'f' ? '#EC4899' : '#2563EB';
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(47, 51, 55, 0.5)';
    ctx.font = '700 7.5px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('創新大道 ↓', w - 6, 4);
  }

  _renderStreetBlueNetwork(ctx, nodes) {
    const map = new Map(nodes.map((n) => [n.id, n]));
    ctx.save();
    ctx.strokeStyle = 'rgba(26, 115, 232, 0.36)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (const n of nodes) {
      const p1 = this.worldToCanvas(n.x, n.z);
      for (const nid of n.next || []) {
        const n2 = map.get(nid);
        if (!n2 || n2.id < n.id) continue;
        const p2 = this.worldToCanvas(n2.x, n2.z);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(26, 115, 232, 0.65)';
    for (const n of nodes) {
      const p = this.worldToCanvas(n.x, n.z);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderPegmanCone(ctx, pose) {
    const p = this.worldToCanvas(pose.x, pose.z);
    const dirAngle = Math.atan2(Math.cos(pose.headingRad), Math.sin(pose.headingRad));
    const fovHalf = 0.46;
    const coneRadius = 22;

    // Google Maps 經典藍色半透明視野錐＋小黃人／藍點標記
    const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, coneRadius);
    grad.addColorStop(0, 'rgba(26, 115, 232, 0.55)');
    grad.addColorStop(1, 'rgba(26, 115, 232, 0.02)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.arc(p.x, p.y, coneRadius, dirAngle - fovHalf, dirAngle + fovHalf);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = '#FBBC04';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.rotate(dirAngle);
    ctx.fillStyle = '#1A73E8';
    ctx.beginPath();
    ctx.moveTo(6.2, 0);
    ctx.lineTo(1.5, -2.6);
    ctx.lineTo(1.5, 2.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _bindEvents() {
    this._onPointerDown = (e) => {
      if (!this.manifest || !this.onTeleport) return;
      // WASD 滑鼠置中視角鎖定期間暫停 2D 小地圖點擊移動，須先按鍵盤（Alt / Tab / C / Esc）解除鎖定才切換為點 2D 圖移動！
      if (typeof document !== 'undefined' && document.body?.classList.contains('is-wasd-look-locked')) {
        return;
      }
      e.stopPropagation();
      const rect = this.canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const world = this.canvasToWorld(cx, cy);
      this.onTeleport(world.x, world.z, this.mapLayerMode);
    };
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
  }

  dispose() {
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
  }
}
