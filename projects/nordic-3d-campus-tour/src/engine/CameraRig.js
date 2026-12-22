import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { VIEW_MODES, detectTouchDevice } from './constants.js';
import { getOutdoorGroundY } from './StreetViewSystem.js';

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function normalizeAngleDelta(from, to) {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

// 依據 campus_spec.json：B 棟正北於本機 XZ 方位角為 54.64°（+X 向東北 35.36°、+Z 向東南 125.36°）
const TRUE_NORTH_OFFSET_DEG = 54.64;

/**
 * Google Maps 實景街景統一相機控制器（v3）：
 * - 5F 室內實景（WALK）與 1F 北歐示範園區方圓 100m 實景（STREET_1F）統一採用正宗 Google Maps Street View 操作：
 *   1. 左鍵／單指「抓曳環視」＋絲滑慣性（往哪拖畫面就跟手拉動，完全零學習門檻）
 *   2. 單擊地板／白色地面箭頭（Chevrons）直接平滑飛移（含微妙 Street View 焦距推進感）
 *   3. 滾輪／雙指 Pinch／右下 +- 鈕無段縮放焦距（FOV 24°～78°）
 *   4. 鍵盤方向鍵 ↑↓ 前進後退、←→ 左右轉向（亦相容 WASD）
 *   5. 支援 4K 電影級自動導覽與即時地理指北針回正北方
 * - 5F 掀頂鳥瞰（DOLLHOUSE）與 園區全景鳥瞰（CAMPUS）採 OrbitControls 自由環繞
 */
export class CameraRig {
  constructor(camera, domElement, sceneManager, collisionSystem) {
    this.camera = camera;
    this.domElement = domElement;
    this.sceneManager = sceneManager;
    this.collision = collisionSystem;
    this.isTouch = detectTouchDevice();

    this.mode = VIEW_MODES.WALK;
    this.manifest = null;

    this.camera.rotation.order = 'YXZ';
    this.yaw = 0;
    this.pitch = -0.03;
    this.baseFov = this.isTouch ? 76 : 70;
    this.targetFov = this.baseFov;
    this.minFov = 28;
    this.maxFov = 92;
    this._walkBobPhase = 0;
    this._walkBobAmp = 0;

    // 抓曳慣性速度（rad/sec）
    this.yawVel = 0;
    this.pitchVel = 0;
    this.walkVelocity = new THREE.Vector3();

    this.autoPointerLock = false;
    this.isPointerLocked = false;
    this.wasdMouseLookActive = false;
    this._lastFreeLookClientX = null;
    this._lastFreeLookClientY = null;
    this._justLockedFrames = 0;
    this.baseWasdLookSens = 0.0052;
    this.mouseLookSensitivity = this._loadSavedMouseSensitivity();

    this.keys = new Set();
    this.joystickVector = { x: 0, y: 0 };
    this._mouseDragActive = false;
    this._lastMouseX = 0;
    this._lastMouseY = 0;
    this._lastDragTs = 0;

    // 觸控多指追蹤（單指抓曳環視、雙指 Pinch 焦距縮放）
    this._activeTouches = new Map();
    this._pinchStartDist = 0;
    this._pinchStartFov = this.baseFov;
    this._touchLookPointerId = null;
    this._lastTouchX = 0;
    this._lastTouchY = 0;
    this._downPos = null;
    this._downTime = 0;
    this._dragExceededDeadzone = false;
    this._downCamX = 0;
    this._downCamZ = 0;
    this._downCamYaw = 0;
    this._downDuringTransition = false;

    this.orbit = new OrbitControls(camera, domElement);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.08;
    this.orbit.rotateSpeed = 0.72;
    this.orbit.zoomSpeed = 0.92;
    this.orbit.panSpeed = 0.85;
    this.orbit.screenSpacePanning = false;
    this.orbit.autoRotate = false;
    this.orbit.autoRotateSpeed = 0.78;
    this.orbit.enabled = false;
    this.autoRotateEnabled = false;
    this.onAutoRotateChange = null;

    this.transition = null;
    this.followProvider = null;
    this.autoTour = null;

    this.onModeChange = null;
    this.onPointerLockChange = null;
    this.onMouseSensitivityChange = null;
    this.onCanvasTap = null;
    this.onPointerHover = null;
    this.onManualTakeover = null;
    this.onAutoTourUpdate = null;
    this.onFovChange = null;

    this._bindEvents();
  }

  isStreetMode(mode = this.mode) {
    return mode === VIEW_MODES.WALK || mode === VIEW_MODES.STREET_1F;
  }

  setFollowProvider(providerFn) {
    this.followProvider = providerFn || null;
  }

  configureFromManifest(manifest) {
    this.manifest = manifest;
    const spawn = manifest.defaultSpawn;
    const safe = this.collision.sanitizeTeleportTarget(spawn.pos[0], spawn.pos[2]);
    this.camera.position.set(
      safe.x,
      manifest.meta.floorElevationY + manifest.meta.eyeHeight,
      safe.z
    );
    this.yaw = spawn.yaw || 0;
    this.pitch = spawn.pitch ?? -0.03;
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

    this.setMode(VIEW_MODES.WALK, { immediate: true });
  }

  isMouseLookLocked() {
    return Boolean(this.isPointerLocked || this.wasdMouseLookActive);
  }

  _requestNativePointerLock() {
    if (typeof document === 'undefined' || !this.domElement) return;
    if (document.pointerLockElement === this.domElement) return;
    try {
      const p = this.domElement.requestPointerLock?.();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } catch {
      // 忽略瀏覽器冷卻期間之暫時拒絕，後續按鍵或點擊將自動補鎖
    }
  }

  engageWasdLookLock() {
    if (!this.isStreetMode() || this.isTouch) return;
    const wasLocked = this.isMouseLookLocked();
    this.wasdMouseLookActive = true;
    this._mouseDragActive = false;
    this._downPos = null;
    this._dragExceededDeadzone = false;
    this.yawVel = 0;
    this.pitchVel = 0;
    this.domElement?.classList?.remove('is-grabbing', 'is-pointer');
    if (typeof document !== 'undefined') {
      document.body?.classList.add('is-wasd-look-locked');
    }
    this._requestNativePointerLock();
    if (!wasLocked) {
      this.onPointerLockChange?.(true, 'wasd');
    }
  }

  releaseWasdLookLock(reason = 'keyboard') {
    const wasLocked = this.isMouseLookLocked();
    this.wasdMouseLookActive = false;
    this.isPointerLocked = false;
    this._lastFreeLookClientX = null;
    this._lastFreeLookClientY = null;
    this._mouseDragActive = false;
    this._downPos = null;
    this._dragExceededDeadzone = false;
    this.keys.clear();
    this.walkVelocity.set(0, 0, 0);
    this.domElement?.classList?.remove('is-grabbing');
    if (typeof document !== 'undefined') {
      document.body?.classList.remove('is-wasd-look-locked');
      if (document.pointerLockElement === this.domElement) {
        try {
          document.exitPointerLock?.();
        } catch {}
      }
    }
    if (wasLocked) {
      this.onPointerLockChange?.(false, reason);
    }
  }

  _loadSavedMouseSensitivity() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('nordic_wasd_mouse_sens') : null;
      const parsed = raw !== null ? Number.parseFloat(raw) : Number.NaN;
      if (Number.isFinite(parsed)) {
        return THREE.MathUtils.clamp(Math.round(parsed * 10) / 10, 0.4, 3.0);
      }
    } catch {}
    return 1.0;
  }

  setMouseLookSensitivity(mult, source = 'ui') {
    const num = Number.parseFloat(mult);
    if (!Number.isFinite(num)) return this.mouseLookSensitivity;
    const clamped = THREE.MathUtils.clamp(Math.round(num * 10) / 10, 0.4, 3.0);
    this.mouseLookSensitivity = clamped;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('nordic_wasd_mouse_sens', clamped.toFixed(1));
      }
    } catch {}
    this.onMouseSensitivityChange?.(clamped, source);
    return clamped;
  }

  adjustMouseLookSensitivity(stepDelta) {
    return this.setMouseLookSensitivity(this.mouseLookSensitivity + stepDelta, 'keyboard');
  }

  setAutoRotate(enabled, switchToCampusIfStreet = true) {
    const next = Boolean(enabled);
    this.autoRotateEnabled = next;
    if (next && switchToCampusIfStreet && this.isStreetMode()) {
      this.setMode(VIEW_MODES.CAMPUS);
    }
    this.orbit.autoRotate = next && !this.isStreetMode();
    this.onAutoRotateChange?.(this.autoRotateEnabled);
    return this.autoRotateEnabled;
  }

  toggleAutoRotate() {
    return this.setAutoRotate(!this.autoRotateEnabled, true);
  }

  setAutoPointerLock(enabled) {
    this.autoPointerLock = Boolean(enabled);
    if (this.autoPointerLock && this.isStreetMode()) {
      this.engageWasdLookLock();
    } else if (!this.autoPointerLock && this.isMouseLookLocked()) {
      this.releaseWasdLookLock('toggle');
    }
  }

  setJoystickInput(x, y) {
    this.joystickVector.x = x;
    this.joystickVector.y = y;
  }

  setMode(nextMode, options = {}) {
    if (!this.manifest) return;
    const { immediate = false, customSpawn = null, aerialPreset = null } = options;

    this.mode = nextMode;
    this.walkVelocity.set(0, 0, 0);
    this.yawVel = 0;
    this.pitchVel = 0;
    this.sceneManager.setViewLightingMode(nextMode);

    if (!this.isStreetMode(nextMode) && this.isMouseLookLocked()) {
      this.releaseWasdLookLock('mode');
    }

    if (nextMode === VIEW_MODES.WALK) {
      this.orbit.enabled = false;
      this.orbit.autoRotate = false;
      if (this.autoRotateEnabled) {
        this.autoRotateEnabled = false;
        this.onAutoRotateChange?.(false);
      }
      this.sceneManager.setDollhouseRoofHidden(false);
      this.sceneManager.setHighlightFloorVisible(false);

      const spawn = customSpawn || this.manifest.defaultSpawn;
      const safe = this.collision.sanitizeTeleportTarget(spawn.pos[0], spawn.pos[2]);
      const targetPos = new THREE.Vector3(
        safe.x,
        this.manifest.meta.floorElevationY + this.manifest.meta.eyeHeight,
        safe.z
      );
      const targetYaw = Number.isFinite(spawn.yaw) ? spawn.yaw : this.yaw;
      const targetPitch = Number.isFinite(spawn.pitch) ? spawn.pitch : -0.03;

      if (immediate) {
        this.transition = null;
        this.camera.position.copy(targetPos);
        this.yaw = targetYaw;
        this.pitch = targetPitch;
        this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      } else {
        this._startStreetGlide(targetPos, targetYaw, targetPitch, { zoomRush: false });
      }
    } else if (nextMode === VIEW_MODES.STREET_1F) {
      this.orbit.enabled = false;
      this.orbit.autoRotate = false;
      if (this.autoRotateEnabled) {
        this.autoRotateEnabled = false;
        this.onAutoRotateChange?.(false);
      }
      this.sceneManager.setDollhouseRoofHidden(false);
      this.sceneManager.setHighlightFloorVisible(false);

      const spawn = customSpawn || {
        pos: [0.0, 1.72, 31.5],
        yaw: 2.68,
        pitch: 0.04,
      };
      const spawnY = getOutdoorGroundY(spawn.pos[0], spawn.pos[2]) + 1.58;
      const targetPos = new THREE.Vector3(spawn.pos[0], spawnY, spawn.pos[2]);
      const targetYaw = Number.isFinite(spawn.yaw) ? spawn.yaw : 2.68;
      const targetPitch = Number.isFinite(spawn.pitch) ? spawn.pitch : 0.05;

      if (immediate) {
        this.transition = null;
        this.camera.position.copy(targetPos);
        this.yaw = targetYaw;
        this.pitch = targetPitch;
        this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      } else {
        this._startStreetGlide(targetPos, targetYaw, targetPitch, { zoomRush: false });
      }
    } else if (nextMode === VIEW_MODES.DOLLHOUSE) {
      this.sceneManager.setDollhouseRoofHidden(true);
      this.sceneManager.setHighlightFloorVisible(false);
      this.resetZoom();

      this.orbit.minDistance = 14;
      this.orbit.maxDistance = 180;
      this.orbit.maxPolarAngle = Math.PI * 0.46;
      this.orbit.minPolarAngle = 0.14;
      this.orbit.autoRotate = this.autoRotateEnabled;

      const camSpec = aerialPreset || this.manifest.dollhouseCamera;
      this._flyToOrbit(
        new THREE.Vector3(...camSpec.pos),
        new THREE.Vector3(...camSpec.target),
        immediate
      );
    } else if (nextMode === VIEW_MODES.CAMPUS) {
      this.sceneManager.setDollhouseRoofHidden(false);
      this.sceneManager.setHighlightFloorVisible(true);
      this.resetZoom();

      this.orbit.minDistance = 26;
      this.orbit.maxDistance = 480;
      this.orbit.maxPolarAngle = Math.PI * 0.56;
      this.orbit.minPolarAngle = 0.12;
      this.orbit.autoRotate = this.autoRotateEnabled;

      const preset = aerialPreset || this.manifest.campusPresets[0];
      this._flyToOrbit(
        new THREE.Vector3(...preset.pos),
        new THREE.Vector3(...preset.target),
        immediate
      );
    }

    if (this.onModeChange) {
      this.onModeChange(nextMode);
    }
  }

  /**
   * Google Street View 點擊地板／箭頭平滑飛移（支援多點轉角平滑繞行與微妙焦距推進感）。
   */
  glideToStreetPoint(worldX, worldZ, { lookTowardMove = false, keepYaw = true, waypoints = null } = {}) {
    if (!this.manifest) return;
    const is1F = this.mode === VIEW_MODES.STREET_1F;
    const targetY = is1F
      ? getOutdoorGroundY(worldX, worldZ) + 1.58
      : this.manifest.meta.floorElevationY + this.manifest.meta.eyeHeight;
    const targetPos = new THREE.Vector3(worldX, targetY, worldZ);

    let pathPoints = null;
    if (Array.isArray(waypoints) && waypoints.length > 1) {
      pathPoints = [this.camera.position.clone()];
      for (const wp of waypoints) {
        const wy = is1F ? getOutdoorGroundY(wp.x, wp.z) + 1.58 : targetY;
        pathPoints.push(new THREE.Vector3(wp.x, wy, wp.z));
      }
      // 確保終點精準為 targetPos
      pathPoints[pathPoints.length - 1].copy(targetPos);
    }

    let targetYaw = this.yaw;
    if (lookTowardMove && !keepYaw) {
      const dx = worldX - this.camera.position.x;
      const dz = worldZ - this.camera.position.z;
      if (Math.hypot(dx, dz) > 0.6) {
        targetYaw = Math.atan2(-dx, -dz);
      }
    }
    this._startStreetGlide(targetPos, targetYaw, this.pitch, { zoomRush: true, pathPoints });
  }

  flyToRoom(room) {
    if (!room) return;
    this.stopAutoTour();
    this.setMode(VIEW_MODES.WALK, {
      immediate: false,
      customSpawn: room.spawn,
    });
  }

  flyToCustomPose(mode, pos, yaw, pitch = -0.04) {
    this.stopAutoTour();
    this.setMode(mode, {
      immediate: false,
      customSpawn: { pos, yaw, pitch },
    });
  }

  teleportTo2DPoint(worldX, worldZ, targetMode = null) {
    if (!this.manifest) return;
    this.stopAutoTour();
    const useMode = targetMode || (this.mode === VIEW_MODES.STREET_1F || this.mode === VIEW_MODES.CAMPUS ? VIEW_MODES.STREET_1F : VIEW_MODES.WALK);
    if (useMode === VIEW_MODES.STREET_1F) {
      this.setMode(VIEW_MODES.STREET_1F, {
        immediate: false,
        customSpawn: { pos: [worldX, getOutdoorGroundY(worldX, worldZ) + 1.58, worldZ], yaw: this.yaw, pitch: 0.05 },
      });
    } else {
      const safe = this.collision.sanitizeTeleportTarget(worldX, worldZ);
      this.setMode(VIEW_MODES.WALK, {
        immediate: false,
        customSpawn: {
          pos: [safe.x, this.manifest.meta.floorElevationY + this.manifest.meta.eyeHeight, safe.z],
          yaw: this.yaw,
          pitch: -0.03,
        },
      });
    }
  }

  flyToAerialPreset(preset) {
    if (!preset) return;
    this.stopAutoTour();
    const targetMode = preset.isDollhouse ? VIEW_MODES.DOLLHOUSE : VIEW_MODES.CAMPUS;
    if (this.mode !== targetMode) {
      this.setMode(targetMode, { aerialPreset: preset });
    } else {
      this._flyToOrbit(
        new THREE.Vector3(...preset.pos),
        new THREE.Vector3(...preset.target),
        false
      );
    }
  }

  // ---------- 4K 電影級自動導覽 ----------
  startAutoTour(stops) {
    if (!Array.isArray(stops) || stops.length === 0) return;
    this.followProvider = null;
    this.autoTour = {
      stops,
      index: 0,
      dwellElapsed: 0,
      panDir: 1,
    };
    this._enterAutoTourStop(0);
  }

  _enterAutoTourStop(idx) {
    if (!this.autoTour) return;
    const stop = this.autoTour.stops[idx];
    this.autoTour.index = idx;
    this.autoTour.dwellElapsed = 0;
    this.autoTour.panDir = idx % 2 === 0 ? 1 : -1;

    this.setMode(stop.mode, {
      immediate: false,
      customSpawn: stop.pos ? { pos: stop.pos, yaw: stop.yaw, pitch: stop.pitch } : null,
      aerialPreset: stop.aerialPreset || null,
    });
    if (stop.mode === VIEW_MODES.CAMPUS || stop.mode === VIEW_MODES.DOLLHOUSE) {
      this.orbit.autoRotate = true;
    }
    this.onAutoTourUpdate?.({ active: true, stop, index: idx, total: this.autoTour.stops.length });
  }

  nextAutoTourStop() {
    if (!this.autoTour) return;
    const nextIdx = (this.autoTour.index + 1) % this.autoTour.stops.length;
    this._enterAutoTourStop(nextIdx);
  }

  stopAutoTour() {
    if (!this.autoTour) return;
    this.autoTour = null;
    this.onAutoTourUpdate?.({ active: false });
  }

  // ---------- 焦距縮放與指北針 ----------
  zoomIn(step = 8) {
    this.targetFov = THREE.MathUtils.clamp(this.targetFov - step, this.minFov, this.maxFov);
  }

  zoomOut(step = 8) {
    this.targetFov = THREE.MathUtils.clamp(this.targetFov + step, this.minFov, this.maxFov);
  }

  resetZoom() {
    this.targetFov = this.baseFov;
  }

  rotateByDeg(deltaDeg) {
    if (!this.isStreetMode()) return;
    const endYaw = this.yaw + THREE.MathUtils.degToRad(deltaDeg);
    this._startStreetGlide(this.camera.position.clone(), endYaw, this.pitch, { zoomRush: false, customDuration: 0.36 });
  }

  alignNorth() {
    if (!this.isStreetMode()) return;
    // 本機正北方向對應 yaw = -54.64°（面對地理北方）
    const northYaw = THREE.MathUtils.degToRad(-TRUE_NORTH_OFFSET_DEG);
    this._startStreetGlide(this.camera.position.clone(), northYaw, -0.02, { zoomRush: false, customDuration: 0.45 });
  }

  /**
   * 回傳目前相機朝向相對於地理正北的順時針角度（0° = 正北，90° = 東，180° = 南，270° = 西）。
   */
  getCompassBearingDeg() {
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const localAzDeg = THREE.MathUtils.radToDeg(Math.atan2(forward.x, -forward.z));
    // 本機 -Z (localAz=0) 為方位角 305.36°（西北），+X (localAz=90) 為東北 35.36°
    return ((localAzDeg - TRUE_NORTH_OFFSET_DEG) % 360 + 360) % 360;
  }

  _startStreetGlide(endPos, endYaw, endPitch, { zoomRush = true, customDuration = null, pathPoints = null } = {}) {
    const currentEuler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
    const startYaw = currentEuler.y;
    const startPitch = THREE.MathUtils.clamp(currentEuler.x, -1.35, 1.35);

    // 若帶有轉角繞行折線，依累積弧長等速平滑過彎，絕不視覺穿切牆角！
    let pathCumLen = null;
    let totalPathLen = this.camera.position.distanceTo(endPos);
    if (Array.isArray(pathPoints) && pathPoints.length >= 3) {
      pathCumLen = [0];
      let acc = 0;
      for (let i = 1; i < pathPoints.length; i += 1) {
        acc += pathPoints[i - 1].distanceTo(pathPoints[i]);
        pathCumLen.push(acc);
      }
      if (acc > 0.1) totalPathLen = acc;
      else pathPoints = null;
    } else {
      pathPoints = null;
    }

    // v6.7 真實 1:1 比例明快步速平滑滑移：點擊地板依距離俐落前行（~3.8~5.5 m/s，上限 2.1s），所見即所達！
    const duration =
      customDuration ??
      (zoomRush
        ? THREE.MathUtils.clamp(0.32 + totalPathLen * 0.17, 0.32, 2.1)
        : THREE.MathUtils.clamp(0.60 + totalPathLen * 0.011, 0.58, 1.45));

    this.orbit.enabled = false;
    this.yawVel = 0;
    this.pitchVel = 0;
    this.transition = {
      type: 'street',
      startTime: performance.now(),
      duration,
      startPos: this.camera.position.clone(),
      endPos: endPos.clone(),
      pathPoints,
      pathCumLen,
      totalPathLen,
      startYaw,
      deltaYaw: normalizeAngleDelta(startYaw, endYaw),
      startPitch,
      endPitch,
      isStepWalk: Boolean(zoomRush && totalPathLen > 0.45),
      zoomRush: false,
      rushBaseFov: this.targetFov,
    };
  }

  _flyToOrbit(endPos, endTarget, immediate) {
    if (immediate) {
      this.transition = null;
      this.camera.position.copy(endPos);
      this.orbit.target.copy(endTarget);
      this.orbit.enabled = true;
      this.orbit.update();
      return;
    }

    const startTarget = this.isStreetMode()
      ? this.camera.position.clone().add(new THREE.Vector3(0, 0, -8).applyQuaternion(this.camera.quaternion))
      : this.orbit.target.clone();
    const dist = this.camera.position.distanceTo(endPos);
    const duration = THREE.MathUtils.clamp(0.72 + dist * 0.0042, 0.72, 1.32);

    this.orbit.enabled = false;
    this.transition = {
      type: 'orbit',
      startTime: performance.now(),
      duration,
      startPos: this.camera.position.clone(),
      endPos: endPos.clone(),
      startTarget,
      endTarget: endTarget.clone(),
    };
  }

  getPlayerPose2D() {
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    return {
      x: this.camera.position.x,
      z: this.camera.position.z,
      headingRad: Math.atan2(forward.x, forward.z),
      compassDeg: this.getCompassBearingDeg(),
      mode: this.mode,
    };
  }

  getForwardVector() {
    return new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
  }

  update(dt) {
    // 1. 平滑 FOV 焦距縮放
    if (!this.transition?.zoomRush && Math.abs(this.camera.fov - this.targetFov) > 0.04) {
      this.camera.fov += (this.targetFov - this.camera.fov) * Math.min(1, dt * 11.0);
      this.camera.updateProjectionMatrix();
      this.onFovChange?.(this.camera.fov);
    }

    // 2. 平滑轉場（街景飛移／鳥瞰飛越）
    if (this.transition) {
      const elapsedSec = (performance.now() - this.transition.startTime) / 1000;
      const rawT = Math.min(1, Math.max(0, elapsedSec / this.transition.duration));
      const t = easeInOutCubic(rawT);

      if (this.transition.pathPoints && this.transition.pathCumLen) {
        const targetDist = t * this.transition.totalPathLen;
        const pts = this.transition.pathPoints;
        const cum = this.transition.pathCumLen;
        let segIdx = 0;
        while (segIdx < cum.length - 2 && cum[segIdx + 1] < targetDist) {
          segIdx += 1;
        }
        const segLen = Math.max(1e-5, cum[segIdx + 1] - cum[segIdx]);
        const localT = THREE.MathUtils.clamp((targetDist - cum[segIdx]) / segLen, 0, 1);
        this.camera.position.lerpVectors(pts[segIdx], pts[segIdx + 1], localT);
      } else {
        this.camera.position.lerpVectors(this.transition.startPos, this.transition.endPos, t);
      }

      if (this.transition.type === 'street') {
        this.yaw = this.transition.startYaw + this.transition.deltaYaw * t;
        this.pitch = THREE.MathUtils.lerp(this.transition.startPitch, this.transition.endPitch, t);
        this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

        // 步行點擊滑移加入極柔和 1.1cm 自然步伐微幅起伏（電影錄影模式自動關閉，零暈眩！）
        if (
          this.transition.isStepWalk &&
          typeof document !== 'undefined' &&
          !document.body.classList.contains('is-cinema-mode')
        ) {
          const walkedM = t * this.transition.totalPathLen;
          const env = Math.sin(rawT * Math.PI);
          this.camera.position.y += Math.sin(walkedM * Math.PI * 1.15) * 0.011 * env;
        }
      } else {
        const tempTarget = new THREE.Vector3().lerpVectors(
          this.transition.startTarget,
          this.transition.endTarget,
          t
        );
        this.orbit.target.copy(tempTarget);
        this.camera.lookAt(tempTarget);
      }

      if (rawT >= 1) {
        const finished = this.transition;
        this.transition = null;
        if (finished.zoomRush) {
          this.camera.fov = this.targetFov;
          this.camera.updateProjectionMatrix();
        }
        if (finished.type === 'orbit') {
          this.orbit.enabled = true;
          this.orbit.update();
        }
      }
      return;
    }

    // 3. 4K 自動導覽：於每站緩慢電影運鏡環視，時間到平滑切換下一站
    if (this.autoTour) {
      const stop = this.autoTour.stops[this.autoTour.index];
      this.autoTour.dwellElapsed += dt;
      this.yaw += this.autoTour.panDir * 0.14 * dt;
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      if (this.autoTour.dwellElapsed >= (stop.dwellSec || 5.5)) {
        this.nextAutoTourStop();
      }
      return;
    }

    if (this.isStreetMode()) {
      this._updateStreetControls(dt);
    } else {
      this.orbit.update();
    }
  }

  _updateStreetControls(dt) {
    if (!this.manifest) return;

    // 抓曳慣性阻尼
    if (!this._mouseDragActive && this._touchLookPointerId === null) {
      if (Math.abs(this.yawVel) > 0.002 || Math.abs(this.pitchVel) > 0.002) {
        this.yaw += this.yawVel * dt;
        this.pitch = THREE.MathUtils.clamp(
          this.pitch + this.pitchVel * dt,
          THREE.MathUtils.degToRad(-72),
          THREE.MathUtils.degToRad(72)
        );
        const damp = Math.exp(-8.5 * dt);
        this.yawVel *= damp;
        this.pitchVel *= damp;
      } else {
        this.yawVel = 0;
        this.pitchVel = 0;
      }
    }

    const hasManualMove =
      this.keys.has('KeyW') ||
      this.keys.has('KeyA') ||
      this.keys.has('KeyS') ||
      this.keys.has('KeyD') ||
      this.keys.has('ArrowUp') ||
      this.keys.has('ArrowDown') ||
      this.keys.has('ArrowLeft') ||
      this.keys.has('ArrowRight') ||
      Math.hypot(this.joystickVector.x, this.joystickVector.y) > 0.12;

    if (this.followProvider) {
      if (hasManualMove) {
        this.followProvider = null;
        this.onManualTakeover?.();
      } else {
        const pose = this.followProvider();
        if (pose) {
          const lerpPos = Math.min(1, dt * 3.6);
          this.camera.position.x += (pose.x - this.camera.position.x) * lerpPos;
          this.camera.position.y = pose.y;
          this.camera.position.z += (pose.z - this.camera.position.z) * lerpPos;
          const yawDiff = normalizeAngleDelta(this.yaw, pose.yaw);
          this.yaw += yawDiff * Math.min(1, dt * 3.2);
          this.pitch += (pose.pitch - this.pitch) * Math.min(1, dt * 3.2);
          this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
          return;
        }
      }
    }

    // Google Maps Street View 鍵盤直覺：←/→ 轉向、Q/E 轉向、↑/↓ 或 W/S 前後移動、A/D 左右平移
    const turnSpeed = THREE.MathUtils.degToRad(92);
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyQ')) this.yaw += turnSpeed * dt;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyE')) this.yaw -= turnSpeed * dt;

    let inputForward = 0;
    let inputRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputForward -= 1;
    if (this.keys.has('KeyD')) inputRight += 1;
    if (this.keys.has('KeyA')) inputRight -= 1;

    inputForward += this.joystickVector.y;
    inputRight += this.joystickVector.x;

    const inputLen = Math.hypot(inputForward, inputRight);
    if (inputLen > 1) {
      inputForward /= inputLen;
      inputRight /= inputLen;
    }

    const is1F = this.mode === VIEW_MODES.STREET_1F;
    const isSprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    // v6.7 升級更輕快俐落的 WASD 移動手感：5F 室內 3.20 m/s（Shift 快跑 5.80 m/s）；1F 戶外 4.80 m/s（Shift 9.20 m/s）
    const maxSpeed = is1F ? (isSprint ? 9.2 : 4.8) : (isSprint ? 5.8 : 3.2);

    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    const targetVx = (forwardX * inputForward + rightX * inputRight) * maxSpeed;
    const targetVz = (forwardZ * inputForward + rightZ * inputRight) * maxSpeed;

    const accel = inputLen > 0.02 ? 16.0 : 18.0;
    const lerpFactor = Math.min(1, dt * accel);
    this.walkVelocity.x += (targetVx - this.walkVelocity.x) * lerpFactor;
    this.walkVelocity.z += (targetVz - this.walkVelocity.z) * lerpFactor;

    if (Math.hypot(this.walkVelocity.x, this.walkVelocity.z) > 0.005) {
      const nx = this.camera.position.x + this.walkVelocity.x * dt;
      const nz = this.camera.position.z + this.walkVelocity.z * dt;
      if (is1F) {
        const clamped = this.onResolveOutdoorPoint
          ? this.onResolveOutdoorPoint(nx, nz)
          : { x: THREE.MathUtils.clamp(nx, -134, 124), z: THREE.MathUtils.clamp(nz, -64, 123) };
        this.camera.position.x = clamped.x;
        this.camera.position.z = clamped.z;
      } else {
        const next = this.collision.resolveMovement(
          this.camera.position.x,
          this.camera.position.z,
          this.walkVelocity.x * dt,
          this.walkVelocity.z * dt
        );
        this.camera.position.x = next.x;
        this.camera.position.z = next.z;
      }
    }

    const curSpeed = Math.hypot(this.walkVelocity.x, this.walkVelocity.z);
    const allowBob =
      typeof document === 'undefined' || !document.body.classList.contains('is-cinema-mode');
    if (allowBob && curSpeed > 0.15) {
      this._walkBobPhase += curSpeed * dt * Math.PI * 1.2;
      this._walkBobAmp += (Math.min(1, curSpeed / 2.2) - this._walkBobAmp) * Math.min(1, dt * 8.0);
    } else {
      this._walkBobAmp *= Math.exp(-10.0 * dt);
    }
    const bobOffset = Math.sin(this._walkBobPhase) * 0.011 * this._walkBobAmp;

    if (is1F) {
      const targetEyeY = getOutdoorGroundY(this.camera.position.x, this.camera.position.z) + 1.58 + bobOffset;
      this.camera.position.y += (targetEyeY - this.camera.position.y) * Math.min(1, dt * 10.0);
    } else {
      this.camera.position.y = this.manifest.meta.floorElevationY + this.manifest.meta.eyeHeight + bobOffset;
    }
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  /**
   * 正宗 Google Street View 抓曳手感：
   * - 往右拖（dx > 0）畫面跟手往右拉（yaw += dx）
   * - 往下拖（dy > 0）畫面跟手往下拉（pitch += dy）
   * - 焦距放大（FOV 變小）時自動按比例微調靈敏度，細看遠方不飄移！
   * - 以真實事件間隔 dtSec 換算慣性角速度，確保 60Hz 桌機與 120Hz iPhone 16 Pro Max 手感一致。
   */
  _applyStreetGrabDelta(dx, dy, baseSens, recordVelocity = true) {
    const now = performance.now();
    const dtSec = this._lastDragTs > 0 ? THREE.MathUtils.clamp((now - this._lastDragTs) / 1000, 0.008, 0.08) : 0.016;
    this._lastDragTs = now;

    const fovFactor = this.camera.fov / this.baseFov;
    const sens = baseSens * fovFactor;
    const dYaw = dx * sens;
    const dPitch = dy * sens;
    this.yaw += dYaw;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + dPitch,
      THREE.MathUtils.degToRad(-72),
      THREE.MathUtils.degToRad(72)
    );
    if (recordVelocity) {
      const targetYawVel = THREE.MathUtils.clamp((dYaw / dtSec) * 0.42, -4.2, 4.2);
      const targetPitchVel = THREE.MathUtils.clamp((dPitch / dtSec) * 0.42, -3.2, 3.2);
      this.yawVel = this.yawVel * 0.35 + targetYawVel * 0.65;
      this.pitchVel = this.pitchVel * 0.35 + targetPitchVel * 0.65;
    }
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

      // 1. 在 WASD 滑鼠置中視角鎖定模式下，按鍵盤 Alt / Tab / C / M / ` / Esc 立即解除鎖定，切換回「點地板移動＋點 2D 小地圖移動」！
      if (
        this.isMouseLookLocked() &&
        ['Escape', 'AltLeft', 'AltRight', 'Tab', 'KeyC', 'KeyM', 'Backquote'].includes(e.code)
      ) {
        if (e.code !== 'Escape') {
          e.preventDefault();
        }
        this.releaseWasdLookLock(e.code === 'Escape' ? 'escape' : 'keyboard');
        return;
      }

      this.keys.add(e.code);
      if (this.isStreetMode() && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.key === '+' || e.key === '=') this.zoomIn(6);
      if (e.key === '-' || e.key === '_') this.zoomOut(6);
      if (this.isStreetMode() && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.code === 'BracketLeft') {
          e.preventDefault();
          this.adjustMouseLookSensitivity(-0.2);
          return;
        }
        if (e.code === 'BracketRight') {
          e.preventDefault();
          this.adjustMouseLookSensitivity(0.2);
          return;
        }
      }
      if ((e.code === 'KeyF' || e.code === 'Enter') && this.isStreetMode()) {
        this.onPortalInteract?.();
      }
      if (this.autoTour && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        this.stopAutoTour();
      }
      if (this.transition && this.isStreetMode() && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
        this.transition = null;
      }

      // 2. 按下 W / A / S / D 移動時，自動將滑鼠固定在畫面正中央，讓視角方向直接跟隨滑鼠移動！
      if (
        this.isStreetMode() &&
        !this.isTouch &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)
      ) {
        this.engageWasdLookLock();
      }
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onBlur = () => {
      this.keys.clear();
      this._mouseDragActive = false;
      this._touchLookPointerId = null;
      this._activeTouches.clear();
      if (this.isMouseLookLocked()) {
        this.releaseWasdLookLock('blur');
      }
    };

    this._onPointerLockChange = () => {
      const nowNativeLocked = document.pointerLockElement === this.domElement;
      if (nowNativeLocked) {
        const wasLocked = this.isMouseLookLocked();
        this.isPointerLocked = true;
        this.wasdMouseLookActive = true;
        this._justLockedFrames = 1;
        document.body?.classList.add('is-wasd-look-locked');
        if (!wasLocked) {
          this.onPointerLockChange?.(true, 'pointerlock');
        }
      } else {
        const wasLocked = this.isMouseLookLocked();
        this.isPointerLocked = false;
        this.wasdMouseLookActive = false;
        this._lastFreeLookClientX = null;
        this._lastFreeLookClientY = null;
        this.keys.clear();
        this.walkVelocity.set(0, 0, 0);
        document.body?.classList.remove('is-wasd-look-locked');
        if (wasLocked) {
          this.onPointerLockChange?.(false, 'escape');
        }
      }
    };

    this._onWheel = (e) => {
      if (!this.isStreetMode()) return;
      e.preventDefault();
      const delta = Math.sign(e.deltaY) * 4.5;
      this.targetFov = THREE.MathUtils.clamp(this.targetFov + delta, this.minFov, this.maxFov);
    };

    this._onPointerDown = (e) => {
      if (this.autoTour) {
        this.stopAutoTour();
      }
      if (this.followProvider) {
        this.followProvider = null;
        this.onManualTakeover?.();
      }

      // 若目前已處於 WASD 滑鼠置中視角鎖定模式，點擊滑鼠不再觸發點地板移動（必須按鍵盤解除才切回點地板模式！）
      if (this.isMouseLookLocked() && e.pointerType !== 'touch') {
        this._downPos = null;
        this._mouseDragActive = false;
        if (!this.isPointerLocked) {
          this._requestNativePointerLock();
        }
        return;
      }

      if (e.button === 0 || e.pointerType === 'touch') {
        this._downPos = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
        this._downTime = performance.now();
        this._dragExceededDeadzone = false;
        this._downCamX = this.camera.position.x;
        this._downCamZ = this.camera.position.z;
        this._downCamYaw = this.yaw;
        this._downDuringTransition = Boolean(this.transition);
      }

      if (!this.isStreetMode()) return;

      if (e.pointerType === 'touch') {
        this._activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this._activeTouches.size === 2) {
          // 雙指 Pinch 縮放焦距！
          const pts = Array.from(this._activeTouches.values());
          this._pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
          this._pinchStartFov = this.targetFov;
          this._touchLookPointerId = null;
          this._downPos = null;
        } else if (this._touchLookPointerId === null) {
          this._touchLookPointerId = e.pointerId;
          this._lastTouchX = e.clientX;
          this._lastTouchY = e.clientY;
          this._lastDragTs = performance.now();
          this.yawVel = 0;
          this.pitchVel = 0;
          try {
            this.domElement.setPointerCapture?.(e.pointerId);
          } catch {}
        }
        return;
      }

      if (e.button === 0) {
        if (this.autoPointerLock && !this.isPointerLocked) {
          this.domElement.requestPointerLock?.();
        } else {
          this._mouseDragActive = true;
          this._lastMouseX = e.clientX;
          this._lastMouseY = e.clientY;
          this._lastDragTs = performance.now();
          this.yawVel = 0;
          this.pitchVel = 0;
          try {
            this.domElement.setPointerCapture?.(e.pointerId);
          } catch {}
        }
      }
    };

    this._onPointerMove = (e) => {
      if (!this.isStreetMode()) return;

      // 雙指 Pinch 焦距縮放在任何時候（含平滑飛移中）皆即時響應
      if (e.pointerType === 'touch') {
        if (this._activeTouches.has(e.pointerId)) {
          this._activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }
        if (this._activeTouches.size === 2 && this._pinchStartDist > 0) {
          const pts = Array.from(this._activeTouches.values());
          const curDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
          const ratio = this._pinchStartDist / curDist;
          this.targetFov = THREE.MathUtils.clamp(this._pinchStartFov * ratio, this.minFov, this.maxFov);
          return;
        }
      }

      // WASD 置中視角鎖定模式：滑鼠固定正中央，視角方向高靈敏跟隨滑鼠移動（免按左鍵，且暫停地板點擊游標）
      if (this.isMouseLookLocked() && e.pointerType !== 'touch') {
        let dx = 0;
        let dy = 0;
        if (this.isPointerLocked) {
          if (this._justLockedFrames > 0) {
            this._justLockedFrames -= 1;
            if (Math.abs(e.movementX || 0) > 220 || Math.abs(e.movementY || 0) > 220) {
              return;
            }
          }
          dx = THREE.MathUtils.clamp(e.movementX || 0, -420, 420);
          dy = THREE.MathUtils.clamp(e.movementY || 0, -420, 420);
        } else {
          if (e.movementX || e.movementY) {
            dx = THREE.MathUtils.clamp(e.movementX || 0, -420, 420);
            dy = THREE.MathUtils.clamp(e.movementY || 0, -420, 420);
          } else if (this._lastFreeLookClientX !== null && this._lastFreeLookClientY !== null) {
            dx = THREE.MathUtils.clamp(e.clientX - this._lastFreeLookClientX, -420, 420);
            dy = THREE.MathUtils.clamp(e.clientY - this._lastFreeLookClientY, -420, 420);
          }
          this._lastFreeLookClientX = e.clientX;
          this._lastFreeLookClientY = e.clientY;
        }

        if (dx !== 0 || dy !== 0) {
          this.yawVel = 0;
          this.pitchVel = 0;
          const fovFactor = this.camera.fov / this.baseFov;
          const speedBoost = 1 + Math.min(0.45, Math.hypot(dx, dy) / 90) * 0.35;
          const sens = this.baseWasdLookSens * this.mouseLookSensitivity * fovFactor * speedBoost;
          this.yaw -= dx * sens;
          this.pitch = THREE.MathUtils.clamp(
            this.pitch - dy * sens,
            THREE.MathUtils.degToRad(-72),
            THREE.MathUtils.degToRad(72)
          );
          if (!this.transition) {
            this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
          }
        }
        return;
      }

      // 未按住滑鼠且處於游標點選模式時，提供即時地板白色橢圓游標與同仁懸停提示
      if (e.pointerType === 'mouse' && !this._mouseDragActive && !this.isMouseLookLocked() && !this.transition) {
        this.onPointerHover?.(e.clientX, e.clientY);
        return;
      }

      // 若在飛行滑移途中按住拖曳超過防手震死區，立即記錄拖曳並平順接管鏡頭旋轉（杜絕放開滑鼠誤觸亂飛！）
      if (this.transition) {
        if (this._mouseDragActive && e.pointerType === 'mouse' && this._downPos) {
          const moved = Math.hypot(e.clientX - this._downPos.x, e.clientY - this._downPos.y);
          if (moved >= 7) {
            this._dragExceededDeadzone = true;
            if (this.transition.type === 'street') {
              this.transition = null;
              this._lastMouseX = e.clientX;
              this._lastMouseY = e.clientY;
              this._lastDragTs = performance.now();
              this.domElement.classList.add('is-grabbing');
            }
          }
        } else if (e.pointerType === 'touch' && e.pointerId === this._touchLookPointerId && this._downPos) {
          const moved = Math.hypot(e.clientX - this._downPos.x, e.clientY - this._downPos.y);
          if (moved >= 11) {
            this._dragExceededDeadzone = true;
            if (this.transition.type === 'street') {
              this.transition = null;
              this._lastTouchX = e.clientX;
              this._lastTouchY = e.clientY;
              this._lastDragTs = performance.now();
            }
          }
        }
        if (this.transition) return;
      }

      if (this._mouseDragActive && e.pointerType === 'mouse') {
        if (!this._dragExceededDeadzone && this._downPos) {
          const moved = Math.hypot(e.clientX - this._downPos.x, e.clientY - this._downPos.y);
          if (moved < 7) return;
          // 超過 7px 防手震死區才開始旋轉視角，確保單擊地板瞬間鏡頭 100% 靜止且不誤吞微晃點擊！
          this._dragExceededDeadzone = true;
          this._lastMouseX = e.clientX;
          this._lastMouseY = e.clientY;
          this._lastDragTs = performance.now();
          this.domElement.classList.add('is-grabbing');
          return;
        }
        const dx = e.clientX - this._lastMouseX;
        const dy = e.clientY - this._lastMouseY;
        this._lastMouseX = e.clientX;
        this._lastMouseY = e.clientY;
        this._applyStreetGrabDelta(dx, dy, 0.0034, true);
        return;
      }

      if (e.pointerType === 'touch' && e.pointerId === this._touchLookPointerId) {
        if (!this._dragExceededDeadzone && this._downPos) {
          const moved = Math.hypot(e.clientX - this._downPos.x, e.clientY - this._downPos.y);
          if (moved < 11) return;
          this._dragExceededDeadzone = true;
          this._lastTouchX = e.clientX;
          this._lastTouchY = e.clientY;
          this._lastDragTs = performance.now();
          return;
        }
        const dx = e.clientX - this._lastTouchX;
        const dy = e.clientY - this._lastTouchY;
        this._lastTouchX = e.clientX;
        this._lastTouchY = e.clientY;
        this._applyStreetGrabDelta(dx, dy, 0.0044, true);
      }
    };

    this._onPointerUp = (e) => {
      if (e.pointerType === 'touch') {
        this._activeTouches.delete(e.pointerId);
        if (this._activeTouches.size < 2) this._pinchStartDist = 0;
      }

      if (
        this._downPos &&
        this._downPos.pointerId === e.pointerId &&
        !this._dragExceededDeadzone &&
        !this.isMouseLookLocked() &&
        this.onCanvasTap
      ) {
        const dist = Math.hypot(e.clientX - this._downPos.x, e.clientY - this._downPos.y);
        const elapsedMs = performance.now() - this._downTime;
        const tapMaxPx = e.pointerType === 'touch' || this.isTouch ? 11 : 7;
        const camMoved = Math.hypot(
          this.camera.position.x - this._downCamX,
          this.camera.position.z - this._downCamZ
        );
        const yawMoved = Math.abs(normalizeAngleDelta(this._downCamYaw, this.yaw));
        const staleMidFlightTap =
          this._downDuringTransition && (camMoved > 0.22 || yawMoved > 0.05) && elapsedMs > 220;
        if (dist < tapMaxPx && elapsedMs < 450 && !staleMidFlightTap) {
          // 若點擊瞬間相機仍在滑移中，改用放開當下最新游標座標對齊當前畫面，避免舊視角射線偏差
          const tapX = camMoved > 0.05 || yawMoved > 0.02 ? e.clientX : this._downPos.x;
          const tapY = camMoved > 0.05 || yawMoved > 0.02 ? e.clientY : this._downPos.y;
          this.onCanvasTap(tapX, tapY);
        }
      }
      if (this._downPos?.pointerId === e.pointerId) {
        this._downPos = null;
        this._dragExceededDeadzone = false;
      }
      if (e.pointerType === 'mouse') {
        this._mouseDragActive = false;
        this._lastDragTs = 0;
        this.domElement.classList.remove('is-grabbing');
      }
      if (e.pointerType === 'touch' && e.pointerId === this._touchLookPointerId) {
        this._touchLookPointerId = null;
        this._lastDragTs = 0;
      }
    };

    // 手勢中斷（如 iOS 邊緣滑動或系統打斷）絕不可誤觸地板點擊飛行！
    this._onPointerCancel = (e) => {
      if (e.pointerType === 'touch') {
        this._activeTouches.delete(e.pointerId);
        if (this._activeTouches.size < 2) this._pinchStartDist = 0;
      }
      if (this._downPos?.pointerId === e.pointerId) {
        this._downPos = null;
        this._dragExceededDeadzone = false;
      }
      if (e.pointerType === 'mouse') {
        this._mouseDragActive = false;
        this._lastDragTs = 0;
        this.domElement.classList.remove('is-grabbing');
      }
      if (e.pointerType === 'touch' && e.pointerId === this._touchLookPointerId) {
        this._touchLookPointerId = null;
        this._lastDragTs = 0;
      }
    };

    // 防止 iOS Safari 雙指 Pinch 觸發原生整頁縮放，讓 3D 焦距縮放絲滑接管
    this._onGesturePrevent = (e) => {
      if (this.isStreetMode()) {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    this.domElement.addEventListener('wheel', this._onWheel, { passive: false });
    this.domElement.addEventListener('pointerdown', this._onPointerDown);
    this.domElement.addEventListener('gesturestart', this._onGesturePrevent, { passive: false });
    this.domElement.addEventListener('gesturechange', this._onGesturePrevent, { passive: false });
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerCancel);
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    this.domElement.removeEventListener('wheel', this._onWheel);
    this.domElement.removeEventListener('pointerdown', this._onPointerDown);
    this.domElement.removeEventListener('gesturestart', this._onGesturePrevent);
    this.domElement.removeEventListener('gesturechange', this._onGesturePrevent);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerCancel);
    this.orbit.dispose();
  }
}
