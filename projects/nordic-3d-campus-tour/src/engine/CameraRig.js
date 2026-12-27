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

export const VIEW_PERSON_MODES = {
  FIRST_PERSON: '1p',
  THIRD_PERSON: '3p',
  SELFIE: 'selfie',
  FRONT_SELFIE: 'selfie',
};

const VALID_VIEW_PERSON_MODES = ['1p', '3p', 'selfie'];

/**
 * Google Maps 實景街景 × 麥塊全身視角與跳蹲物理統一相機控制器（v10.0）：
 * - 5F 室內實景（WALK）與 1F 北歐示範園區方圓 100m 實景（STREET_1F）支援：
 *   1. 第一人稱（'1p'）、背後第三人稱（'3p'）與正面全身自拍熱舞視角（'selfie'）一鍵／按 V 切換
 *   2. 走廊轉角智慧防穿牆拉近（cameraClipResolver + 內建碰撞步進雙重保護，牆前保留 0.22m）
 *   3. 真實重力跳躍（Space／手機跳躍鍵，支援 0.12s 離地緩衝與 5F 天花板防穿頂）與方塊平台踩踏（platformHeightResolver）
 *   4. 蹲下潛行（按住 Ctrl／按 C 切換／滑鼠右鍵按下或短按切換），降低 0.56m、移速 0.62×，並支援高台邊緣「潛行防跌落保護」
 *   5. 保留完整左鍵／單指抓曳環視、點擊地板平滑飛移、滾輪／雙指 Pinch 縮放、4K 自動導覽與鳥瞰 OrbitControls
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
    // v10.1 人物臉部朝向（Three.js 角色正臉為 +Z；相機 yaw 看向 -Z 時，背對鏡頭的模型角度 = yaw + π）
    this.characterFacingYaw = Math.PI;
    this._lastInputLen = 0;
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

    // v10.0 玩家物理座標、視角模式（1P / 3P / 正面自拍）與跳蹲物理狀態
    this.playerX = 0;
    this.playerZ = 0;
    this.playerFootY = 0;
    this.groundY = 0;
    this.extraPlatformY = 0;
    this.jumpOffsetY = 0;
    this.verticalVelocity = 0;
    this.isGrounded = true;
    this._coyoteTimer = 0;

    this.isCrouching = false;
    this.crouchBlend = 0;
    this._ctrlHoldCrouch = false;
    this._rightBtnDownAt = 0;
    this._rightBtnWasCrouching = false;

    this.speedMultiplier = 1.0;
    this.jumpMultiplier = 1.0;
    this._impulseVx = 0;
    this._impulseVz = 0;

    this.viewPersonMode = '1p';
    this.platformHeightResolver = null;
    this.cameraClipResolver = null;

    this._clipOriginVec = new THREE.Vector3();
    this._clipTargetVec = new THREE.Vector3();
    this._clipResultVec = new THREE.Vector3();
    this._lookTargetVec = new THREE.Vector3();
    this._glideAnchorVec = new THREE.Vector3();

    this.autoPointerLock = false;
    this.pureGamepadMode = false;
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
    this.onViewPersonChange = null;
    this.onPlayerJump = null;
    this.onPlayerCrouchChange = null;
    this.onPortalInteract = null;
    this.onResolveOutdoorPoint = null;

    this._bindEvents();
  }

  isStreetMode(mode = this.mode) {
    return mode === VIEW_MODES.WALK || mode === VIEW_MODES.STREET_1F;
  }

  _getBaseEyeOffset(mode = this.mode) {
    if (mode === VIEW_MODES.STREET_1F) return 1.58;
    return this.manifest?.meta?.eyeHeight ?? 1.48;
  }

  _getBaseFloorY(x = this.playerX, z = this.playerZ, mode = this.mode) {
    if (mode === VIEW_MODES.STREET_1F) return getOutdoorGroundY(x, z);
    return this.manifest?.meta?.floorElevationY ?? 19.2;
  }

  _getCurrentPlayerEyeAnchor() {
    const eyeOffset = this._getBaseEyeOffset(this.mode) - this.crouchBlend * 0.56;
    return new THREE.Vector3(this.playerX, this.playerFootY + eyeOffset, this.playerZ);
  }

  _syncPlayerHorizontalAndGround(x, z, mode = this.mode) {
    this.playerX = x;
    this.playerZ = z;
    const baseFloor = this._getBaseFloorY(x, z, mode);
    const extra =
      typeof this.platformHeightResolver === 'function'
        ? Math.max(0, Number(this.platformHeightResolver(x, z, mode, baseFloor + 0.08)) || 0)
        : 0;
    this.extraPlatformY = extra;
    this.groundY = baseFloor + extra;
    this.playerFootY = this.groundY;
    this.jumpOffsetY = 0;
    this.verticalVelocity = 0;
    this.isGrounded = true;
    this._coyoteTimer = 0;
    this._impulseVx = 0;
    this._impulseVz = 0;
  }

  // v10.1 把人臉朝向同步回「背對鏡頭」的預設角度（轉場、傳送、換場景時使用）
  _syncFacingToCamera() {
    this.characterFacingYaw = this.yaw + Math.PI;
  }

  // ---------- v10.0 視角切換（1P / 3P / 正面自拍）與跳蹲物理 API ----------
  setViewPersonMode(mode) {
    if (!VALID_VIEW_PERSON_MODES.includes(mode)) return this.viewPersonMode;
    const changed = this.viewPersonMode !== mode;
    this.viewPersonMode = mode;
    if (this.isStreetMode() && !this.transition) {
      const eyeY = this.playerFootY + this._getBaseEyeOffset(this.mode) - this.crouchBlend * 0.56;
      this._applyViewPersonCamera(eyeY);
    }
    if (changed) {
      this.onViewPersonChange?.(this.viewPersonMode);
    }
    return this.viewPersonMode;
  }

  cycleViewPersonMode() {
    const idx = VALID_VIEW_PERSON_MODES.indexOf(this.viewPersonMode);
    const next = VALID_VIEW_PERSON_MODES[(idx + 1) % VALID_VIEW_PERSON_MODES.length];
    return this.setViewPersonMode(next);
  }

  getViewPersonMode() {
    return this.viewPersonMode;
  }

  triggerJump() {
    if (!this.isStreetMode()) return false;
    if (this.autoTour) this.stopAutoTour();
    if (this.transition && this.transition.type === 'street') {
      this.transition = null;
    }
    const canJump = this.isGrounded || this._coyoteTimer <= 0.12;
    if (!canJump) return false;

    const is1F = this.mode === VIEW_MODES.STREET_1F;
    const baseVel = is1F ? 6.4 : 4.3;
    this.verticalVelocity = baseVel * this.jumpMultiplier;
    this.isGrounded = false;
    this._coyoteTimer = 99;
    this.playerFootY += 0.02;
    this.jumpOffsetY = Math.max(0.02, this.playerFootY - this.groundY);
    this.onPlayerJump?.();
    return true;
  }

  setCrouch(active) {
    const next = Boolean(active);
    if (this.isCrouching === next) return this.isCrouching;
    this.isCrouching = next;
    this.onPlayerCrouchChange?.(this.isCrouching);
    return this.isCrouching;
  }

  toggleCrouch() {
    return this.setCrouch(!this.isCrouching);
  }

  setMovementMultipliers({ speed = 1.0, jump = 1.0 } = {}) {
    if (Number.isFinite(speed)) {
      this.speedMultiplier = THREE.MathUtils.clamp(speed, 0.25, 3.5);
    }
    if (Number.isFinite(jump)) {
      this.jumpMultiplier = THREE.MathUtils.clamp(jump, 0.35, 3.0);
    }
  }

  applyVerticalBounce(velY = 8.8) {
    if (!this.isStreetMode()) return;
    if (this.transition && this.transition.type === 'street') {
      this.transition = null;
    }
    this.verticalVelocity = Math.max(2.0, Number(velY) || 8.8);
    this.isGrounded = false;
    this._coyoteTimer = 99;
    this.playerFootY += 0.03;
    this.jumpOffsetY = Math.max(0.03, this.playerFootY - this.groundY);
    this.onPlayerJump?.();
  }

  applyKnockbackImpulse(vx, vz, vy = 3.6) {
    if (!this.isStreetMode()) return;
    if (this.transition && this.transition.type === 'street') {
      this.transition = null;
    }
    this._impulseVx = Number(vx) || 0;
    this._impulseVz = Number(vz) || 0;
    if (Number.isFinite(vy) && vy > 0) {
      this.verticalVelocity = Math.max(this.verticalVelocity, vy);
      this.isGrounded = false;
      this._coyoteTimer = 99;
      this.playerFootY += 0.02;
      this.jumpOffsetY = Math.max(0.02, this.playerFootY - this.groundY);
    }
  }

  _resolveClippedCameraPos(originVec3, targetCamVec3) {
    const out = this._clipResultVec.copy(targetCamVec3);
    const fullDx = targetCamVec3.x - originVec3.x;
    const fullDy = targetCamVec3.y - originVec3.y;
    const fullDz = targetCamVec3.z - originVec3.z;
    const fullDist = Math.hypot(fullDx, fullDy, fullDz);
    if (fullDist < 0.05) return out;

    const wallClearance = 0.22;
    const minKeepDist = 0.32;

    if (typeof this.cameraClipResolver === 'function') {
      const resolved = this.cameraClipResolver(originVec3, targetCamVec3, this.mode);
      if (typeof resolved === 'number' && Number.isFinite(resolved)) {
        const hitDist = resolved <= 1.0 && fullDist > 1.05 ? resolved * fullDist : resolved;
        const safeDist = THREE.MathUtils.clamp(hitDist - wallClearance, minKeepDist, fullDist);
        const ratio = safeDist / fullDist;
        out.set(
          originVec3.x + fullDx * ratio,
          originVec3.y + fullDy * ratio,
          originVec3.z + fullDz * ratio
        );
      } else if (resolved && typeof resolved === 'object') {
        if (Number.isFinite(resolved.distance)) {
          const safeDist = THREE.MathUtils.clamp(resolved.distance - wallClearance, minKeepDist, fullDist);
          const ratio = safeDist / fullDist;
          out.set(
            originVec3.x + fullDx * ratio,
            originVec3.y + fullDy * ratio,
            originVec3.z + fullDz * ratio
          );
        } else if (Number.isFinite(resolved.x) && Number.isFinite(resolved.z)) {
          out.set(
            resolved.x,
            Number.isFinite(resolved.y) ? resolved.y : targetCamVec3.y,
            resolved.z
          );
        }
      }
    }

    // 5F 室內走廊轉角 AABB 與欄杆雙重防穿牆步進保護（確保距離牆面恆有 0.22m 淨空）
    if (this.mode === VIEW_MODES.WALK && this.collision) {
      const curDx = out.x - originVec3.x;
      const curDy = out.y - originVec3.y;
      const curDz = out.z - originVec3.z;
      const curDist = Math.hypot(curDx, curDy, curDz);
      if (curDist > minKeepDist) {
        const steps = Math.max(8, Math.ceil(curDist / 0.12));
        let lastSafeT = minKeepDist / curDist;
        let prevX = originVec3.x;
        let prevZ = originVec3.z;
        for (let i = 1; i <= steps; i += 1) {
          const t = i / steps;
          const px = originVec3.x + curDx * t;
          const pz = originVec3.z + curDz * t;
          if (
            this.collision.hitsCollider(px, pz, wallClearance) ||
            this.collision.crossesRailingOrVoid(prevX, prevZ, px, pz, 0.14)
          ) {
            out.set(
              originVec3.x + curDx * lastSafeT,
              originVec3.y + curDy * lastSafeT,
              originVec3.z + curDz * lastSafeT
            );
            break;
          }
          lastSafeT = t;
          prevX = px;
          prevZ = pz;
        }
      }
    }

    return out;
  }

  _applyViewPersonCamera(eyeY) {
    this.camera.up.set(0, 1, 0);
    if (!this.isStreetMode() || this.viewPersonMode === '1p') {
      this.camera.position.set(this.playerX, eyeY, this.playerZ);
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      return;
    }

    const is1F = this.mode === VIEW_MODES.STREET_1F;
    const crouchDrop = this.crouchBlend * 0.56;
    const minCamY = this.groundY + 0.26;
    const maxCamY = is1F
      ? this.groundY + 14.0
      : (this.manifest?.meta?.floorElevationY ?? 19.2) + 3.02;

    const origin = this._clipOriginVec.set(
      this.playerX,
      this.playerFootY + 1.28 - crouchDrop * 0.72,
      this.playerZ
    );

    if (this.viewPersonMode === '3p') {
      const baseDist = is1F ? 3.1 : 2.25;
      const orbitPitch = THREE.MathUtils.clamp(-this.pitch * 0.62, -0.42, 0.82);
      const horizDist = baseDist * Math.cos(orbitPitch);
      const idealY = THREE.MathUtils.clamp(
        eyeY + 0.45 + Math.sin(orbitPitch) * baseDist * 0.72,
        minCamY,
        maxCamY
      );
      const idealCam = this._clipTargetVec.set(
        this.playerX + Math.sin(this.yaw) * horizDist,
        idealY,
        this.playerZ + Math.cos(this.yaw) * horizDist
      );
      const finalCam = this._resolveClippedCameraPos(origin, idealCam);
      finalCam.y = THREE.MathUtils.clamp(finalCam.y, minCamY, maxCamY);
      this.camera.position.copy(finalCam);

      const lookY = THREE.MathUtils.clamp(
        this.playerFootY + 1.26 - crouchDrop * 0.72 + Math.sin(this.pitch) * 1.15,
        this.groundY + 0.35,
        maxCamY + 0.5
      );
      this._lookTargetVec.set(
        this.playerX - Math.sin(this.yaw) * 0.35,
        lookY,
        this.playerZ - Math.cos(this.yaw) * 0.35
      );
      this.camera.lookAt(this._lookTargetVec);
      return;
    }

    // 'selfie'：正面全身舞台視角（拉開至 2.65~3.25m 完整呈現頭頂皇冠名牌、臉部表情、藍白拖腳步、K-Pop 霓虹舞台與後方伴舞團）
    const selfieDist = is1F ? 3.28 : 2.65;
    const selfiePitchOffset = THREE.MathUtils.clamp(this.pitch * 0.55, -0.45, 0.55);
    const idealSelfieY = THREE.MathUtils.clamp(
      this.playerFootY + 1.26 - crouchDrop * 0.55 - selfiePitchOffset * 0.85,
      minCamY,
      maxCamY
    );
    const idealSelfieCam = this._clipTargetVec.set(
      this.playerX - Math.sin(this.yaw) * selfieDist,
      idealSelfieY,
      this.playerZ - Math.cos(this.yaw) * selfieDist
    );
    const finalSelfieCam = this._resolveClippedCameraPos(origin, idealSelfieCam);
    finalSelfieCam.y = THREE.MathUtils.clamp(finalSelfieCam.y, minCamY, maxCamY);
    this.camera.position.copy(finalSelfieCam);

    this._lookTargetVec.set(
      this.playerX,
      this.playerFootY + 0.92 - crouchDrop * 0.58,
      this.playerZ
    );
    this.camera.lookAt(this._lookTargetVec);
  }

  setFollowProvider(providerFn) {
    this.followProvider = providerFn || null;
  }

  configureFromManifest(manifest) {
    this.manifest = manifest;
    const spawn = manifest.defaultSpawn;
    const safe = this.collision.sanitizeTeleportTarget(spawn.pos[0], spawn.pos[2]);
    this._syncPlayerHorizontalAndGround(safe.x, safe.z, VIEW_MODES.WALK);
    const eyeY = this.playerFootY + manifest.meta.eyeHeight;
    this.yaw = spawn.yaw || 0;
    this._syncFacingToCamera();
    this.pitch = spawn.pitch ?? -0.03;
    this._applyViewPersonCamera(eyeY);

    this.setMode(VIEW_MODES.WALK, { immediate: true });
  }

  isMouseLookLocked() {
    return Boolean(this.isPointerLocked || this.wasdMouseLookActive);
  }

  _requestNativePointerLock() {
    if (this.pureGamepadMode) return;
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
    if (!this.isStreetMode() || this.isTouch || this.pureGamepadMode) return;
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
    if (this.autoPointerLock && this.isStreetMode() && !this.pureGamepadMode) {
      this.engageWasdLookLock();
    } else if (!this.autoPointerLock && this.isMouseLookLocked()) {
      this.releaseWasdLookLock('toggle');
    }
  }

  setPureGamepadMode(enabled) {
    const next = Boolean(enabled);
    this.pureGamepadMode = next;
    if (next && this.isMouseLookLocked()) {
      this.releaseWasdLookLock('gamepad');
    }
  }

  setJoystickInput(x, y) {
    this.joystickVector.x = x;
    this.joystickVector.y = y;
  }

  setMode(nextMode, options = {}) {
    if (!this.manifest) return;
    const { immediate = false, customSpawn = null, aerialPreset = null } = options;
    const prevWasStreet = this.isStreetMode(this.mode);

    this.mode = nextMode;
    this._syncFacingToCamera();
    this.walkVelocity.set(0, 0, 0);
    this._impulseVx = 0;
    this._impulseVz = 0;
    this.yawVel = 0;
    this.pitchVel = 0;
    this.sceneManager.setViewLightingMode(nextMode);

    if (!this.isStreetMode(nextMode)) {
      if (this.isMouseLookLocked()) {
        this.releaseWasdLookLock('mode');
      }
      if (this.isCrouching) {
        this.setCrouch(false);
      }
      this.crouchBlend = 0;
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
        this._syncPlayerHorizontalAndGround(safe.x, safe.z, VIEW_MODES.WALK);
        this.yaw = targetYaw;
        this._syncFacingToCamera();
        this.pitch = targetPitch;
        this._applyViewPersonCamera(targetPos.y - this.crouchBlend * 0.56);
      } else {
        this._startStreetGlide(targetPos, targetYaw, targetPitch, {
          zoomRush: false,
          fromOrbit: !prevWasStreet,
        });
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
        this._syncPlayerHorizontalAndGround(spawn.pos[0], spawn.pos[2], VIEW_MODES.STREET_1F);
        this.yaw = targetYaw;
        this._syncFacingToCamera();
        this.pitch = targetPitch;
        this._applyViewPersonCamera(targetPos.y - this.crouchBlend * 0.56);
      } else {
        this._startStreetGlide(targetPos, targetYaw, targetPitch, {
          zoomRush: false,
          fromOrbit: !prevWasStreet,
        });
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
    const extraEnd =
      typeof this.platformHeightResolver === 'function'
        ? Math.max(0, Number(this.platformHeightResolver(worldX, worldZ, this.mode, this.playerFootY + 0.2)) || 0)
        : 0;
    const targetY =
      (is1F ? getOutdoorGroundY(worldX, worldZ) + 1.58 : this.manifest.meta.floorElevationY + this.manifest.meta.eyeHeight) +
      extraEnd;
    const targetPos = new THREE.Vector3(worldX, targetY, worldZ);

    const startAnchor = this._getCurrentPlayerEyeAnchor();
    let pathPoints = null;
    if (Array.isArray(waypoints) && waypoints.length > 1) {
      pathPoints = [startAnchor.clone()];
      for (const wp of waypoints) {
        const wy = is1F ? getOutdoorGroundY(wp.x, wp.z) + 1.58 : this.manifest.meta.floorElevationY + this.manifest.meta.eyeHeight;
        pathPoints.push(new THREE.Vector3(wp.x, wy, wp.z));
      }
      // 確保終點精準為 targetPos
      pathPoints[pathPoints.length - 1].copy(targetPos);
    }

    let targetYaw = this.yaw;
    if (lookTowardMove && !keepYaw) {
      const dx = worldX - this.playerX;
      const dz = worldZ - this.playerZ;
      if (Math.hypot(dx, dz) > 0.6) {
        targetYaw = Math.atan2(-dx, -dz);
      }
    }
    this._startStreetGlide(targetPos, targetYaw, this.pitch, { zoomRush: true, pathPoints });
  }

  flyToRoom(room) {
    if (!room) return;
    this.stopAutoTour();
    this._syncFacingToCamera();
    this.setMode(VIEW_MODES.WALK, {
      immediate: false,
      customSpawn: room.spawn,
    });
  }

  flyToCustomPose(mode, pos, yaw, pitch = -0.04) {
    this.stopAutoTour();
    this._syncFacingToCamera();
    this.setMode(mode, {
      immediate: false,
      customSpawn: { pos, yaw, pitch },
    });
  }

  teleportTo2DPoint(worldX, worldZ, targetMode = null) {
    if (!this.manifest) return;
    this.stopAutoTour();
    this._syncFacingToCamera();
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
    this._startStreetGlide(this._getCurrentPlayerEyeAnchor(), endYaw, this.pitch, {
      zoomRush: false,
      customDuration: 0.36,
    });
  }

  alignNorth() {
    if (!this.isStreetMode()) return;
    // 本機正北方向對應 yaw = -54.64°（面對地理北方）
    const northYaw = THREE.MathUtils.degToRad(-TRUE_NORTH_OFFSET_DEG);
    this._startStreetGlide(this._getCurrentPlayerEyeAnchor(), northYaw, -0.02, {
      zoomRush: false,
      customDuration: 0.45,
    });
  }

  /**
   * 回傳目前玩家／相機朝向相對於地理正北的順時針角度（0° = 正北，90° = 東，180° = 南，270° = 西）。
   */
  getCompassBearingDeg() {
    let fx;
    let fz;
    if (this.isStreetMode()) {
      fx = -Math.sin(this.yaw);
      fz = -Math.cos(this.yaw);
    } else {
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      fx = forward.x;
      fz = forward.z;
    }
    const localAzDeg = THREE.MathUtils.radToDeg(Math.atan2(fx, -fz));
    return ((localAzDeg - TRUE_NORTH_OFFSET_DEG) % 360 + 360) % 360;
  }

  _startStreetGlide(
    endPos,
    endYaw,
    endPitch,
    { zoomRush = true, customDuration = null, pathPoints = null, fromOrbit = false } = {}
  ) {
    const useCamStart = fromOrbit || this.orbit.enabled;
    this._syncFacingToCamera();
    let startYaw = this.yaw;
    let startPitch = THREE.MathUtils.clamp(this.pitch, -1.35, 1.35);
    if (useCamStart) {
      const currentEuler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
      startYaw = currentEuler.y;
      startPitch = THREE.MathUtils.clamp(currentEuler.x, -1.35, 1.35);
    }

    const startAnchor = useCamStart ? this.camera.position.clone() : this._getCurrentPlayerEyeAnchor();

    // 若帶有轉角繞行折線，依累積弧長等速平滑過彎，絕不視覺穿切牆角！
    let pathCumLen = null;
    let totalPathLen = startAnchor.distanceTo(endPos);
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
      startPos: startAnchor,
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
    if (this.isStreetMode()) {
      return {
        x: this.playerX,
        y: this.playerFootY,
        z: this.playerZ,
        // v10.1：第三人稱／自拍視角以「人臉真正朝向」當標記方向；第一人稱沿用視線方向
        headingRad:
          this.viewPersonMode !== '1p'
            ? this.characterFacingYaw
            : Math.atan2(-Math.sin(this.yaw), -Math.cos(this.yaw)),
        compassDeg: this.getCompassBearingDeg(),
        mode: this.mode,
        viewPersonMode: this.viewPersonMode,
      };
    }
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    return {
      x: this.camera.position.x,
      y: this.camera.position.y,
      z: this.camera.position.z,
      headingRad: Math.atan2(forward.x, forward.z),
      compassDeg: this.getCompassBearingDeg(),
      mode: this.mode,
      viewPersonMode: this.viewPersonMode,
    };
  }

  getPlayerState() {
    return {
      x: this.playerX,
      y: this.playerFootY,
      z: this.playerZ,
      groundY: this.groundY,
      extraPlatformY: this.extraPlatformY,
      jumpOffsetY: this.jumpOffsetY,
      isGrounded: this.isGrounded,
      isCrouching: this.isCrouching,
      crouchBlend: this.crouchBlend,
      speed: Math.hypot(this.walkVelocity.x, this.walkVelocity.z),
      yaw: this.yaw,
      pitch: this.pitch,
      mode: this.mode,
      viewPersonMode: this.viewPersonMode,
      // v10.1 人臉朝向（模型旋轉角）與移動輸入強度
      facingYaw: this.characterFacingYaw,
      inputLen: this._lastInputLen,
      moveWorldX: Math.sin(this.characterFacingYaw),
      moveWorldZ: Math.cos(this.characterFacingYaw),
    };
  }

  getForwardVector() {
    return new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
  }

  getPlayerForwardVector() {
    if (this.viewPersonMode !== '1p') {
      return new THREE.Vector3(Math.sin(this.characterFacingYaw), 0, Math.cos(this.characterFacingYaw));
    }
    return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }

  update(dt) {
    // 0. 平滑更新蹲下潛行混合權重（0 -> 1）
    const targetCrouch = this.isCrouching && this.isStreetMode() ? 1 : 0;
    if (Math.abs(this.crouchBlend - targetCrouch) > 0.001) {
      this.crouchBlend += (targetCrouch - this.crouchBlend) * Math.min(1, dt * 14.0);
      if (Math.abs(this.crouchBlend - targetCrouch) <= 0.001) {
        this.crouchBlend = targetCrouch;
      }
    }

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

      const anchor = this._glideAnchorVec;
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
        anchor.lerpVectors(pts[segIdx], pts[segIdx + 1], localT);
      } else {
        anchor.lerpVectors(this.transition.startPos, this.transition.endPos, t);
      }

      if (this.transition.type === 'street') {
        this.yaw = this.transition.startYaw + this.transition.deltaYaw * t;
        this.characterFacingYaw = this.yaw + Math.PI;
        this.pitch = THREE.MathUtils.lerp(this.transition.startPitch, this.transition.endPitch, t);

        // 同步更新玩家物理座標與地面高度
        this.playerX = anchor.x;
        this.playerZ = anchor.z;
        const eyeBase = this._getBaseEyeOffset(this.mode);
        this.playerFootY = anchor.y - eyeBase;
        this.groundY = this.playerFootY;
        this.extraPlatformY = Math.max(0, this.groundY - this._getBaseFloorY(this.playerX, this.playerZ, this.mode));
        this.jumpOffsetY = 0;
        this.verticalVelocity = 0;
        this.isGrounded = true;
        this._coyoteTimer = 0;

        let stepBob = 0;
        if (
          this.transition.isStepWalk &&
          typeof document !== 'undefined' &&
          !document.body.classList.contains('is-cinema-mode')
        ) {
          const walkedM = t * this.transition.totalPathLen;
          const env = Math.sin(rawT * Math.PI);
          stepBob = Math.sin(walkedM * Math.PI * 1.15) * 0.011 * env;
        }
        this._applyViewPersonCamera(anchor.y - this.crouchBlend * 0.56 + stepBob);
      } else {
        this.camera.position.copy(anchor);
        const tempTarget = new THREE.Vector3().lerpVectors(
          this.transition.startTarget,
          this.transition.endTarget,
          t
        );
        this.orbit.target.copy(tempTarget);
        this.camera.up.set(0, 1, 0);
        this.camera.lookAt(tempTarget);
      }

      if (rawT >= 1) {
        const finished = this.transition;
        this.transition = null;
        if (finished.zoomRush) {
          this.camera.fov = this.targetFov;
          this.camera.updateProjectionMatrix();
        }
        if (finished.type === 'street') {
          this._syncPlayerHorizontalAndGround(this.playerX, this.playerZ, this.mode);
          this._applyViewPersonCamera(
            this.playerFootY + this._getBaseEyeOffset(this.mode) - this.crouchBlend * 0.56
          );
        } else if (finished.type === 'orbit') {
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
      if (this.isStreetMode()) {
        this.yaw += this.autoTour.panDir * 0.14 * dt;
        this._applyViewPersonCamera(
          this.playerFootY + this._getBaseEyeOffset(this.mode) - this.crouchBlend * 0.56
        );
      } else {
        this.orbit.update();
      }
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
          this.playerX += (pose.x - this.playerX) * lerpPos;
          this.playerZ += (pose.z - this.playerZ) * lerpPos;
          const baseEye = this._getBaseEyeOffset(this.mode);
          this.playerFootY = pose.y - baseEye;
          this.groundY = this.playerFootY;
          this.jumpOffsetY = 0;
          this.isGrounded = true;
          const yawDiff = normalizeAngleDelta(this.yaw, pose.yaw);
          this.yaw += yawDiff * Math.min(1, dt * 3.2);
          this.characterFacingYaw = this.yaw + Math.PI;
          this._lastInputLen = 0;
          this.pitch += (pose.pitch - this.pitch) * Math.min(1, dt * 3.2);
          this._applyViewPersonCamera(pose.y - this.crouchBlend * 0.56);
          return;
        }
      }
    }

    // 鍵盤轉向與 WASD / 虛擬搖桿 360° 移動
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
    const isSprint = !this.isCrouching && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    const baseMaxSpeed = is1F ? (isSprint ? 9.2 : 4.8) : (isSprint ? 5.8 : 3.2);
    const crouchSpeedFactor = THREE.MathUtils.lerp(1.0, 0.62, this.crouchBlend);
    const maxSpeed = baseMaxSpeed * this.speedMultiplier * crouchSpeedFactor;

    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    const rawDirX = forwardX * inputForward + rightX * inputRight;
    const rawDirZ = forwardZ * inputForward + rightZ * inputRight;
    this._lastInputLen = Math.min(1, inputLen);

    // v10.1 人臉 100% 跟著左手 360° 搖桿／WASD 的移動方向轉向（含左、右、後退與斜推）
    if (inputLen > 0.05) {
      const targetFaceYaw = Math.atan2(rawDirX, rawDirZ);
      this.characterFacingYaw +=
        normalizeAngleDelta(this.characterFacingYaw, targetFaceYaw) * Math.min(1, dt * 16.5);
    } else if (this.viewPersonMode === '1p') {
      this.characterFacingYaw = this.yaw + Math.PI;
    }
    // 3p／selfie 停下時保留目前朝向，往鏡頭走停下就能直接看到主角正臉

    const targetVx = rawDirX * maxSpeed;
    const targetVz = rawDirZ * maxSpeed;

    const accel = inputLen > 0.02 ? 16.0 : 18.0;
    const lerpFactor = Math.min(1, dt * accel);
    this.walkVelocity.x += (targetVx - this.walkVelocity.x) * lerpFactor;
    this.walkVelocity.z += (targetVz - this.walkVelocity.z) * lerpFactor;

    const totalVx = this.walkVelocity.x + this._impulseVx;
    const totalVz = this.walkVelocity.z + this._impulseVz;

    if (Math.hypot(this._impulseVx, this._impulseVz) > 0.001) {
      const kbDamp = Math.exp(-7.5 * dt);
      this._impulseVx *= kbDamp;
      this._impulseVz *= kbDamp;
      if (Math.hypot(this._impulseVx, this._impulseVz) < 0.02) {
        this._impulseVx = 0;
        this._impulseVz = 0;
      }
    }

    if (Math.hypot(totalVx, totalVz) > 0.005) {
      let candX;
      let candZ;
      const nx = this.playerX + totalVx * dt;
      const nz = this.playerZ + totalVz * dt;
      if (is1F) {
        const clamped = this.onResolveOutdoorPoint
          ? this.onResolveOutdoorPoint(nx, nz)
          : { x: THREE.MathUtils.clamp(nx, -134, 124), z: THREE.MathUtils.clamp(nz, -64, 123) };
        candX = clamped.x;
        candZ = clamped.z;
      } else {
        const next = this.collision.resolveMovement(
          this.playerX,
          this.playerZ,
          totalVx * dt,
          totalVz * dt
        );
        candX = next.x;
        candZ = next.z;
      }

      // 麥塊經典「潛行防跌落保護」：站在高起方塊平台上（extraPlatformY > 0.15）蹲下時，阻止走出方塊邊緣跌落
      if (
        this.isCrouching &&
        this.isGrounded &&
        this.extraPlatformY > 0.15 &&
        typeof this.platformHeightResolver === 'function'
      ) {
        const checkExtra = (tx, tz) =>
          Math.max(0, Number(this.platformHeightResolver(tx, tz, this.mode, this.playerFootY + 0.06)) || 0);
        const dropThreshold = 0.24;
        if (this.extraPlatformY - checkExtra(candX, candZ) > dropThreshold) {
          const safeOnX = this.extraPlatformY - checkExtra(candX, this.playerZ) <= dropThreshold;
          const safeOnZ = this.extraPlatformY - checkExtra(this.playerX, candZ) <= dropThreshold;
          if (safeOnX && !safeOnZ) {
            candZ = this.playerZ;
            this.walkVelocity.z = 0;
          } else if (safeOnZ && !safeOnX) {
            candX = this.playerX;
            this.walkVelocity.x = 0;
          } else {
            candX = this.playerX;
            candZ = this.playerZ;
            this.walkVelocity.x = 0;
            this.walkVelocity.z = 0;
          }
        }
      }

      this.playerX = candX;
      this.playerZ = candZ;
    }

    // ---------- 垂直重力、跳躍、天花板夾緊與方塊平台踩踏物理 ----------
    const baseFloorY = this._getBaseFloorY(this.playerX, this.playerZ, this.mode);
    const rawExtraY =
      typeof this.platformHeightResolver === 'function'
        ? Number(this.platformHeightResolver(this.playerX, this.playerZ, this.mode, this.playerFootY)) || 0
        : 0;
    this.extraPlatformY = Math.max(0, rawExtraY);
    const supportY = baseFloorY + this.extraPlatformY;
    this.groundY = supportY;

    if (this.isGrounded && this.verticalVelocity <= 0) {
      const stepDiff = supportY - this.playerFootY;
      if (stepDiff >= -0.14 && stepDiff <= 0.40) {
        // 地形微幅起伏或低矮台階平滑貼合
        this.playerFootY += (supportY - this.playerFootY) * Math.min(1, dt * 18.0);
        if (Math.abs(supportY - this.playerFootY) < 0.004) {
          this.playerFootY = supportY;
        }
        this._coyoteTimer = 0;
      } else if (stepDiff < -0.14) {
        // 走出高台邊緣進入自由落下（啟動 0.12s 離地起跳緩衝）
        this.isGrounded = false;
        this._coyoteTimer = 0;
      }
    }

    if (!this.isGrounded || this.verticalVelocity > 0) {
      this._coyoteTimer += dt;
      const gravity = is1F ? 16.8 : 14.8;
      this.verticalVelocity -= gravity * dt;
      this.playerFootY += this.verticalVelocity * dt;

      // 5F 室內最大頭頂高度夾緊於天花板 floorY + 3.15m 下方，絕不穿頂
      if (!is1F) {
        const headHeightFromFoot = this._getBaseEyeOffset(VIEW_MODES.WALK) + 0.18 - this.crouchBlend * 0.56;
        const maxFootY = baseFloorY + 3.15 - headHeightFromFoot;
        if (this.playerFootY > maxFootY) {
          this.playerFootY = maxFootY;
          if (this.verticalVelocity > 0) {
            this.verticalVelocity = 0;
          }
        }
      }

      if (this.verticalVelocity <= 0 && this.playerFootY <= supportY) {
        this.playerFootY = supportY;
        this.verticalVelocity = 0;
        this.isGrounded = true;
        this._coyoteTimer = 0;
      }
    }

    this.jumpOffsetY = Math.max(0, this.playerFootY - this.groundY);

    // 步行自然呼吸微幅擺動（空中跳躍時自動收斂歸零）
    const curSpeed = Math.hypot(this.walkVelocity.x, this.walkVelocity.z);
    const allowBob =
      this.isGrounded &&
      (typeof document === 'undefined' || !document.body.classList.contains('is-cinema-mode'));
    if (allowBob && curSpeed > 0.15) {
      this._walkBobPhase += curSpeed * dt * Math.PI * 1.2;
      this._walkBobAmp += (Math.min(1, curSpeed / 2.2) - this._walkBobAmp) * Math.min(1, dt * 8.0);
    } else {
      this._walkBobAmp *= Math.exp(-10.0 * dt);
    }
    const bobOffset = Math.sin(this._walkBobPhase) * 0.011 * this._walkBobAmp;

    const targetEyeY =
      this.playerFootY + this._getBaseEyeOffset(this.mode) - this.crouchBlend * 0.56 + bobOffset;
    this._applyViewPersonCamera(targetEyeY);
  }

  /**
   * 正宗 Google Street View 抓曳手感：
   * - 往右拖（dx > 0）畫面跟手往右拉（yaw += dx）
   * - 往下拖（dy > 0）畫面跟手往下拉（pitch += dy）
   * - 焦距放大（FOV 變小）時自動按比例微調靈敏度，細看遠方不飄移！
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

      // 1. 在 WASD 滑鼠置中視角鎖定模式下，按鍵盤 Alt / Tab / M / ` / Esc 解除鎖定（保留 KeyC 供順暢蹲下！）
      if (
        this.isMouseLookLocked() &&
        ['Escape', 'AltLeft', 'AltRight', 'Tab', 'KeyM', 'Backquote'].includes(e.code)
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

      // v10.0 跳躍（Space）、蹲下（按住 Ctrl 或按 C 切換）、視角切換（按 V 切換 1P / 3P / 自拍）
      if (this.isStreetMode()) {
        if (e.code === 'Space' && !e.repeat) {
          this.triggerJump();
        } else if ((e.code === 'ControlLeft' || e.code === 'ControlRight') && !e.repeat) {
          this._ctrlHoldCrouch = true;
          this.setCrouch(true);
        } else if (e.code === 'KeyC' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          this.toggleCrouch();
        } else if (e.code === 'KeyV' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          this.cycleViewPersonMode();
        }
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
        !this.pureGamepadMode &&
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
      if (
        (e.code === 'ControlLeft' || e.code === 'ControlRight') &&
        this._ctrlHoldCrouch &&
        !this.keys.has('ControlLeft') &&
        !this.keys.has('ControlRight')
      ) {
        this._ctrlHoldCrouch = false;
        this.setCrouch(false);
      }
    };

    this._onBlur = () => {
      this.keys.clear();
      this._mouseDragActive = false;
      this._touchLookPointerId = null;
      this._activeTouches.clear();
      this._rightBtnDownAt = 0;
      if (this._ctrlHoldCrouch) {
        this._ctrlHoldCrouch = false;
        this.setCrouch(false);
      }
      if (this.isMouseLookLocked()) {
        this.releaseWasdLookLock('blur');
      }
    };

    this._onContextMenu = (e) => {
      if (this.isStreetMode()) {
        e.preventDefault();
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

      // v10.0 滑鼠右鍵蹲下（支援長按蹲下放開起身，以及短按一下切換蹲下／站起，鎖定滑鼠模式下同樣即時生效！）
      if (this.isStreetMode() && e.button === 2 && e.pointerType !== 'touch') {
        e.preventDefault?.();
        this._rightBtnDownAt = performance.now();
        this._rightBtnWasCrouching = this.isCrouching;
        if (!this.isCrouching) {
          this.setCrouch(true);
        }
        return;
      }

      // 若目前已處於 WASD 滑鼠置中視角鎖定模式，點擊滑鼠不再觸發點地板移動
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
        this._downCamX = this.isStreetMode() ? this.playerX : this.camera.position.x;
        this._downCamZ = this.isStreetMode() ? this.playerZ : this.camera.position.z;
        this._downCamYaw = this.yaw;
        this._downDuringTransition = Boolean(this.transition);
      }

      if (!this.isStreetMode()) return;

      if (e.pointerType === 'touch') {
        this._activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this._activeTouches.size === 2) {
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
        if (this.autoPointerLock && !this.pureGamepadMode && !this.isPointerLocked) {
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
            const eyeY = this.playerFootY + this._getBaseEyeOffset(this.mode) - this.crouchBlend * 0.56;
            this._applyViewPersonCamera(eyeY);
          }
        }
        return;
      }

      if (e.pointerType === 'mouse' && !this._mouseDragActive && !this.isMouseLookLocked() && !this.transition) {
        this.onPointerHover?.(e.clientX, e.clientY);
        return;
      }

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
      if (e.button === 2 && this._rightBtnDownAt > 0) {
        const heldMs = performance.now() - this._rightBtnDownAt;
        this._rightBtnDownAt = 0;
        if (heldMs < 260) {
          // 短按右鍵：若按下前原本已蹲下則切換站起；若按下前為站立則維持剛切換的蹲下狀態
          if (this._rightBtnWasCrouching) {
            this.setCrouch(false);
          }
        } else {
          // 長按右鍵潛行：放開右鍵即起身
          this.setCrouch(false);
        }
        return;
      }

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
        const curRefX = this.isStreetMode() ? this.playerX : this.camera.position.x;
        const curRefZ = this.isStreetMode() ? this.playerZ : this.camera.position.z;
        const camMoved = Math.hypot(curRefX - this._downCamX, curRefZ - this._downCamZ);
        const yawMoved = Math.abs(normalizeAngleDelta(this._downCamYaw, this.yaw));
        const staleMidFlightTap =
          this._downDuringTransition && (camMoved > 0.22 || yawMoved > 0.05) && elapsedMs > 220;
        if (dist < tapMaxPx && elapsedMs < 450 && !staleMidFlightTap) {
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

    this._onPointerCancel = (e) => {
      this._rightBtnDownAt = 0;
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

    this._onGesturePrevent = (e) => {
      if (this.isStreetMode()) {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    this.domElement.addEventListener('contextmenu', this._onContextMenu);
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
    this.domElement.removeEventListener('contextmenu', this._onContextMenu);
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
