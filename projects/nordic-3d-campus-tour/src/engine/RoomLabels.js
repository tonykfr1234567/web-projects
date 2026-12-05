import * as THREE from 'three';
import { DEFAULT_ZONE_COLORS, VIEW_MODES } from './constants.js';

/**
 * 3D 空間投影房間標籤管理器（含 2D 螢幕空間碰撞避讓，專為 53 處空間最佳化）：
 * - 在 5F 掀頂鳥瞰模式顯示質感細緻的繁體中文卡片標籤（區域代號、房名、坪數、座位數）
 * - 自動依優先級避開重疊，拉近縮放鏡頭時細部房間自動展開不打架
 * - 點擊任意標籤立即平滑飛入該房間切換為第一人稱視角
 */
export class RoomLabels {
  constructor(layerElement, onSelectRoom) {
    this.layer = layerElement;
    this.onSelectRoom = onSelectRoom;
    this.enabled = true;
    this.currentMode = VIEW_MODES.WALK;
    this.items = [];
    this._projVec = new THREE.Vector3();
  }

  configureFromManifest(manifest) {
    this.layer.innerHTML = '';
    this.items = [];

    const zoneColorMap = new Map(
      (manifest.zones || []).map((z) => [z.id, z.color || DEFAULT_ZONE_COLORS[z.id] || '#8FA693'])
    );

    const labelY = manifest.meta.floorElevationY + Math.min(2.6, manifest.meta.floorHeight * 0.65);

    // 依優先級由高到低排序，避讓時保留重要區域與大空間
    const sortedRooms = [...(manifest.rooms || [])].sort(
      (a, b) => (a.priority ?? 2) - (b.priority ?? 2) || (b.ping ?? 0) - (a.ping ?? 0)
    );

    for (const room of sortedRooms) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'room-label-pin';
      btn.title = `${room.code ? `${room.code} · ` : ''}${room.name}`;
      btn.setAttribute('aria-label', `飛入 ${room.code} ${room.name}`);

      // 去除括號內冗長補充說明作為 3D 精簡標籤主名，完整名稱留於 tooltip 與空間清單
      const shortName = room.name.replace(/[（(][^）)]*[）)]/g, '').trim() || room.name;

      const dotColor = zoneColorMap.get(room.zone) || '#8FA693';
      const metaParts = [];
      if (room.ping !== null && room.ping > 0) metaParts.push(`${room.ping} 坪`);
      if (room.seats !== null && room.seats > 0) metaParts.push(`${room.seats} 席`);
      if (metaParts.length === 0) metaParts.push('彈性預留');

      btn.innerHTML = `
        <span class="pin-head">
          <span class="pin-dot" style="background:${dotColor}"></span>
          <span class="pin-code">${this._escapeHtml(room.code || room.zone)}</span>
        </span>
        <span class="pin-name">${this._escapeHtml(shortName)}</span>
        <span class="pin-meta">${this._escapeHtml(metaParts.join(' · '))}</span>
      `;

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onSelectRoom?.(room);
      });

      this.layer.appendChild(btn);
      this.items.push({
        room,
        el: btn,
        worldPos: new THREE.Vector3(room.center[0], labelY, room.center[2]),
      });
    }
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    this._syncVisibility();
  }

  setMode(mode) {
    this.currentMode = mode;
    this._syncVisibility();
  }

  _syncVisibility() {
    const shouldShow = this.enabled && this.currentMode === VIEW_MODES.DOLLHOUSE;
    this.layer.classList.toggle('is-hidden', !shouldShow);
  }

  update(camera, viewportWidth, viewportHeight) {
    if (!this.enabled || this.currentMode !== VIEW_MODES.DOLLHOUSE) return;

    const halfW = viewportWidth * 0.5;
    const halfH = viewportHeight * 0.5;
    const isNarrow = viewportWidth <= 820;
    const boxW = isNarrow ? 132 : 168;
    const boxH = isNarrow ? 56 : 66;
    const placed = [];

    for (const item of this.items) {
      this._projVec.copy(item.worldPos).project(camera);

      const inFront = this._projVec.z >= -1 && this._projVec.z <= 1;
      const sx = this._projVec.x * halfW + halfW;
      const sy = -this._projVec.y * halfH + halfH;
      const insideScreen =
        inFront &&
        sx > 28 &&
        sx < viewportWidth - 28 &&
        sy > (isNarrow ? 116 : 74) &&
        sy < viewportHeight - 70;

      if (!insideScreen) {
        item.el.style.opacity = '0';
        item.el.style.pointerEvents = 'none';
        continue;
      }

      // 2D 螢幕空間碰撞避讓：若與已顯示的高優先級標籤重疊則先暫隱，拉近鏡頭自動出現
      const overlaps = placed.some(
        (p) => Math.abs(sx - p.x) < boxW && Math.abs(sy - p.y) < boxH
      );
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

  _escapeHtml(str) {
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }
}
