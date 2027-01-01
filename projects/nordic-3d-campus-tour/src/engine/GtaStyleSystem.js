import * as THREE from 'three';
import { getOutdoorGroundY, isPointBlockedOutdoor } from './StreetViewSystem.js';
import { VIEW_MODES } from './constants.js';

/**
 * 🔊 俠盜獵車手專屬 Web Audio 合成音效引擎（零外部音檔依賴、100% 即時發聲）
 */
class GtaSoundEngine {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.sirenTimer = 0;
    this.sirenToggle = false;
  }

  ensureCtx() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playIgnition() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // 車門關上低頻砰聲＋引擎轟鳴點火
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(55, now);
    osc.frequency.exponentialRampToValueAtTime(165, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.45);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  playHorn() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const freq of [392, 494]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
      gain.gain.setValueAtTime(0.11, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }
  }

  playNitro() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.38);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.7);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.78);
  }

  playPunchAndCash() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // 重擊砰聲
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(150, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    tGain.gain.setValueAtTime(0.26, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    thud.connect(tGain);
    tGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.17);

    // 鈔票金幣雙音叮噹
    for (let i = 0; i < 2; i += 1) {
      const cOsc = ctx.createOscillator();
      const cGain = ctx.createGain();
      cOsc.type = 'sine';
      cOsc.frequency.setValueAtTime(i === 0 ? 988 : 1318, now + 0.08 + i * 0.07);
      cGain.gain.setValueAtTime(0.12, now + 0.08 + i * 0.07);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22 + i * 0.07);
      cOsc.connect(cGain);
      cGain.connect(ctx.destination);
      cOsc.start(now + 0.08 + i * 0.07);
      cOsc.stop(now + 0.24 + i * 0.07);
    }
  }

  updateEngineLoop(active, speedRatio, nitroOn) {
    if (!active) {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
      }
      return;
    }
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (!this.engineOsc) {
      this.engineOsc = ctx.createOscillator();
      this.engineGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 56;
      this.engineGain.gain.value = 0.0001;
      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(ctx.destination);
      this.engineOsc.start();
    }
    const targetFreq = 52 + Math.min(1.4, speedRatio) * 115 + (nitroOn ? 45 : 0);
    const targetVol = 0.045 + Math.min(1, speedRatio) * 0.075 + (nitroOn ? 0.04 : 0);
    this.engineOsc.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.06);
    this.engineGain.gain.setTargetAtTime(targetVol, ctx.currentTime, 0.08);
  }

  updateSiren(dt, wantedStars) {
    if (wantedStars < 2) {
      this.sirenTimer = 0;
      return;
    }
    this.sirenTimer -= dt;
    if (this.sirenTimer > 0) return;
    this.sirenTimer = 0.55;
    this.sirenToggle = !this.sirenToggle;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.sirenToggle ? 740 : 560, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);
  }
}

/**
 * 🕶️ 俠盜獵車手風格系統（GTA Mode — v15.2 手感音效全面升級版）
 */
export class GtaStyleSystem {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.wantedStars = 0; // 0 ~ 5
    this.drivingCar = null;
    this.nitroTimer = 0;
    this.knockedAgents = new Map();
    this.sfx = new GtaSoundEngine();

    this.group = new THREE.Group();
    this.group.name = 'GtaStyleWorldGroup';
    this.group.visible = false;
    this.scene.add(this.group);

    this.cars = [];
    this._labelCache = new Map();
    this._sirenPhase = 0;
    this._lastToastAt = 0;
    this._policeHitCooldown = 0;
    this._nearbyCar = null;

    this._onUiSync = null;
    this._buildStreetCars();
  }

  _makeLabel(text, accentColor = '#f59e0b', scaleW = 2.45) {
    const key = `${text}|${accentColor}`;
    let mat = this._labelCache.get(key);
    if (!mat) {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 512, 128);

      const rx = 18;
      const ry = 18;
      const rw = 476;
      const rh = 92;
      const rad = 46;
      ctx.beginPath();
      ctx.moveTo(rx + rad, ry);
      ctx.lineTo(rx + rw - rad, ry);
      ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rad);
      ctx.lineTo(rx + rw, ry + rh - rad);
      ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rad, ry + rh);
      ctx.lineTo(rx + rad, ry + rh);
      ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rad);
      ctx.lineTo(rx, ry + rad);
      ctx.quadraticCurveTo(rx, ry, rx + rad, ry);
      ctx.closePath();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = accentColor;
      ctx.stroke();

      ctx.font = 'bold 46px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(text, 256, 66);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      this._labelCache.set(key, mat);
    }
    const sp = new THREE.Sprite(mat);
    sp.scale.set(scaleW, scaleW * 0.25, 1);
    sp.raycast = () => {};
    return sp;
  }

  _createCarMesh(spec) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: spec.color,
      roughness: 0.28,
      metalness: 0.45,
    });
    const cabinMat = new THREE.MeshStandardMaterial({
      color: spec.isPolice ? 0xffffff : 0x1e293b,
      roughness: 0.25,
      metalness: 0.55,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.15,
      metalness: 0.7,
    });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.7 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    const len = spec.len || 4.1;
    const wid = spec.wid || 1.95;
    const hBody = spec.hBody || 0.72;

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(wid, hBody, len), bodyMat);
    chassis.position.y = 0.58;
    g.add(chassis);

    const cabLen = spec.isSports ? len * 0.46 : len * 0.56;
    const cabH = spec.isSports ? 0.52 : 0.68;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.84, cabH, cabLen), cabinMat);
    cabin.position.set(0, 0.58 + hBody / 2 + cabH / 2 - 0.04, -0.15);
    g.add(cabin);

    const wind = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.86, cabH * 0.68, cabLen * 0.82), glassMat);
    wind.position.set(0, 0.58 + hBody / 2 + cabH / 2 - 0.02, -0.15);
    g.add(wind);

    for (const sx of [-wid * 0.34, wid * 0.34]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), headMat);
      hl.position.set(sx, 0.62, len / 2 + 0.02);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.08), tailMat);
      tl.position.set(sx, 0.62, -len / 2 - 0.02);
      g.add(hl, tl);
    }

    const wheels = [];
    const wGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 12);
    wGeo.rotateZ(Math.PI / 2);
    const rGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.28, 8);
    rGeo.rotateZ(Math.PI / 2);
    for (const wx of [-wid * 0.5, wid * 0.5]) {
      for (const wz of [len * 0.3, -len * 0.3]) {
        const wg = new THREE.Group();
        wg.add(new THREE.Mesh(wGeo, wheelMat), new THREE.Mesh(rGeo, rimMat));
        wg.position.set(wx, 0.36, wz);
        g.add(wg);
        wheels.push(wg);
      }
    }

    // 醒目可搶車底座發光光環（方便一眼辨認每台可上車的汽車）
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.2, 2.55, 24),
      new THREE.MeshBasicMaterial({ color: spec.accent || '#f59e0b', side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    g.add(ring);

    let redLight = null;
    let blueLight = null;
    if (spec.isTaxi) {
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.22, 0.26),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      sign.position.set(0, 0.58 + hBody / 2 + cabH + 0.08, -0.1);
      g.add(sign);
    }
    if (spec.isPolice) {
      const rMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });
      const bMat = new THREE.MeshBasicMaterial({ color: 0x1d4ed8 });
      redLight = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.28), rMat);
      redLight.position.set(-0.28, 0.58 + hBody / 2 + cabH + 0.06, -0.1);
      blueLight = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.28), bMat);
      blueLight.position.set(0.28, 0.58 + hBody / 2 + cabH + 0.06, -0.1);
      g.add(redLight, blueLight);
    }

    const nitroFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 1.5, 8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
    );
    nitroFlame.rotation.x = -Math.PI / 2;
    nitroFlame.position.set(0, 0.45, -len / 2 - 0.75);
    nitroFlame.visible = false;
    g.add(nitroFlame);

    const label = this._makeLabel(spec.label, spec.accent || '#f59e0b', 2.5);
    label.position.set(0, 2.55, 0);
    g.add(label);

    g.traverse((obj) => {
      if (obj.isMesh || obj.isSprite) obj.raycast = () => {};
    });

    return { group: g, wheels, redLight, blueLight, nitroFlame, label, ring };
  }

  _buildStreetCars() {
    const specs = [
      // 6 台停在 B 棟正門與路邊隨時可秒搶（離大門最近！）
      { id: 'super_red', label: '🏎️ 搶紅色超跑', accent: '#ef4444', color: 0xef4444, isSports: true, x: -8, z: 36.5, yaw: Math.PI / 2, parked: true, maxSpeed: 22 },
      { id: 'super_gold', label: '🏎️ 搶黃金超跑', accent: '#f59e0b', color: 0xf59e0b, isSports: true, x: 8, z: 36.5, yaw: -Math.PI / 2, parked: true, maxSpeed: 23 },
      { id: 'taxi_1', label: '🚕 搶計程車', accent: '#facc15', color: 0xfacc15, isTaxi: true, x: -24, z: 36.5, yaw: Math.PI / 2, parked: true, maxSpeed: 18 },
      { id: 'suv_cyber', label: '🚙 搶裝甲休旅', accent: '#38bdf8', color: 0x0ea5e9, hBody: 0.9, x: 24, z: 36.5, yaw: -Math.PI / 2, parked: true, maxSpeed: 19 },
      { id: 'park_west', label: '🏎️ 搶翡翠超跑', accent: '#10b981', color: 0x10b981, isSports: true, x: -42, z: 36.5, yaw: Math.PI / 2, parked: true, maxSpeed: 22 },
      { id: 'park_east', label: '🚚 搶戰術皮卡', accent: '#f97316', color: 0xf97316, len: 4.5, hBody: 0.85, x: 42, z: 36.5, yaw: -Math.PI / 2, parked: true, maxSpeed: 19 },

      // 6 台在創新大道雙向車道自動巡航
      { id: 'cruise_1', label: '🏎️ 搶霓虹跑車', accent: '#a855f7', color: 0xa855f7, isSports: true, x: -55, z: 42.2, yaw: Math.PI / 2, laneZ: 42.2, dir: 1, cruiseSpeed: 8.2, maxSpeed: 22 },
      { id: 'cruise_2', label: '🚕 搶計程車', accent: '#facc15', color: 0xfacc15, isTaxi: true, x: -10, z: 42.2, yaw: Math.PI / 2, laneZ: 42.2, dir: 1, cruiseSpeed: 7.2, maxSpeed: 18 },
      { id: 'cruise_3', label: '🚙 搶越野吉普', accent: '#22c55e', color: 0x16a34a, hBody: 0.92, x: 40, z: 42.2, yaw: Math.PI / 2, laneZ: 42.2, dir: 1, cruiseSpeed: 7.0, maxSpeed: 19 },
      { id: 'cruise_4', label: '🚗 搶粉紅跑車', accent: '#ec4899', color: 0xec4899, isSports: true, x: 60, z: 47.4, yaw: -Math.PI / 2, laneZ: 47.4, dir: -1, cruiseSpeed: 8.4, maxSpeed: 22 },
      { id: 'cruise_5', label: '🚚 搶街頭皮卡', accent: '#f97316', color: 0xf97316, len: 4.5, hBody: 0.85, x: 15, z: 47.4, yaw: -Math.PI / 2, laneZ: 47.4, dir: -1, cruiseSpeed: 6.8, maxSpeed: 18 },
      { id: 'cruise_6', label: '🚗 搶銀翼轎車', accent: '#94a3b8', color: 0xcbd5e1, x: -45, z: 47.4, yaw: -Math.PI / 2, laneZ: 47.4, dir: -1, cruiseSpeed: 7.5, maxSpeed: 19 },

      // 2 台警車
      { id: 'police_1', label: '🚔 搶警車', accent: '#3b82f6', color: 0x111827, isPolice: true, x: -72, z: 42.2, yaw: Math.PI / 2, laneZ: 42.2, dir: 1, cruiseSpeed: 8.8, maxSpeed: 21 },
      { id: 'police_2', label: '🚔 搶警車', accent: '#ef4444', color: 0x111827, isPolice: true, x: 72, z: 47.4, yaw: -Math.PI / 2, laneZ: 47.4, dir: -1, cruiseSpeed: 8.8, maxSpeed: 21 },
    ];

    for (const spec of specs) {
      const built = this._createCarMesh(spec);
      const gy = getOutdoorGroundY(spec.x, spec.z);
      built.group.position.set(spec.x, gy, spec.z);
      built.group.rotation.y = spec.yaw;
      this.group.add(built.group);
      this.cars.push({
        spec,
        ...built,
        x: spec.x,
        z: spec.z,
        yaw: spec.yaw,
        speed: 0,
        stolen: false,
      });
    }
  }

  _toast(hud, msg) {
    const now = performance.now();
    if (now - this._lastToastAt > 1800) {
      this._lastToastAt = now;
      hud?.showActivityToast?.(msg, 'day');
    }
  }

  _addCoins(amount) {
    const el = document.getElementById('game-coins-val');
    if (el) {
      const cur = parseInt(el.textContent || '0', 10) || 0;
      el.textContent = String(Math.max(0, cur + amount));
    }
  }

  findClosestCar(px, pz, maxDist = 7.5) {
    let best = null;
    let bestD = maxDist;
    for (const car of this.cars) {
      if (car === this.drivingCar) continue;
      const d = Math.hypot(car.x - px, car.z - pz);
      if (d < bestD) {
        bestD = d;
        best = car;
      }
    }
    return best;
  }

  addWantedStar(delta = 1, hud = null, reason = '') {
    const prev = this.wantedStars;
    this.wantedStars = Math.min(5, Math.max(0, this.wantedStars + delta));
    if (this.wantedStars > prev && hud) {
      const starsStr = '⭐'.repeat(this.wantedStars);
      this._toast(hud, `🚨 通緝上升！${starsStr}${reason ? `（${reason}）` : ''}`);
    }
    this._syncUi();
  }

  clearWanted(hud = null) {
    this.wantedStars = 0;
    if (hud) {
      hud.showActivityToast?.('🕶️ 成功消星逃脫！警車解除追捕！', 'day');
    }
    this._syncUi();
  }

  setActive(nextActive, cameraRig, playerAvatar, hud) {
    const flag = Boolean(nextActive);
    if (this.active === flag) return;
    this.active = flag;
    this.sfx.ensureCtx();
    this.group.visible = flag && cameraRig?.mode === VIEW_MODES.STREET_1F;

    if (!flag) {
      if (this.drivingCar) {
        this.exitCar(cameraRig, playerAvatar, hud, true);
      }
      this.sfx.updateEngineLoop(false, 0, false);
      this.wantedStars = 0;
      this._nearbyCar = null;
      this.group.visible = false;
    } else {
      if (cameraRig && cameraRig.mode !== VIEW_MODES.STREET_1F) {
        cameraRig.setMode(VIEW_MODES.STREET_1F, {
          immediate: true,
          customSpawn: { pos: [0.0, getOutdoorGroundY(0, 35.0) + 1.58, 35.0], yaw: Math.PI, pitch: 0.04 },
        });
      }
      this.group.visible = true;
      hud?.showActivityToast?.('🕶️ 已切換【俠盜獵車手模式】！走近有發光圈的汽車按「搶車上車」即可開走！', 'day');
    }
    this._syncUi();
  }

  toggleCar(cameraRig, playerAvatar, hud) {
    if (!this.active) return false;
    this.sfx.ensureCtx();
    if (this.drivingCar) {
      this.exitCar(cameraRig, playerAvatar, hud);
      return true;
    }
    // 即時掃描 7.5m 內最近的車，確保停在路邊的每一台車都 100% 秒上車！
    const ps = cameraRig.getPlayerState();
    const target = this.findClosestCar(ps.x, ps.z, 7.5) || this._nearbyCar;
    if (target) {
      this.enterCar(target, cameraRig, playerAvatar, hud);
      return true;
    }
    this._toast(hud, '🚗 附近 7 公尺內沒有可搶的車！走近地上有發光光環的汽車就能秒上車！');
    return false;
  }

  enterCar(car, cameraRig, playerAvatar, hud) {
    this.drivingCar = car;
    car.stolen = true;
    car.speed = 0;
    if (playerAvatar?.root) {
      playerAvatar.root.visible = false;
    }
    cameraRig.drivingCameraBoost = true;
    cameraRig.playerX = car.x;
    cameraRig.playerZ = car.z;
    cameraRig.playerFootY = getOutdoorGroundY(car.x, car.z);
    cameraRig.characterFacingYaw = car.yaw;
    cameraRig.yaw = car.yaw + Math.PI;
    if (car.label) car.label.visible = false;
    if (car.ring) car.ring.visible = false;

    this.sfx.playIgnition();
    const starGain = car.spec.isPolice ? 2 : 1;
    this.addWantedStar(starGain, hud, car.spec.isPolice ? '大膽搶奪警車' : `搶走${car.spec.label.replace(/^[^\s]+\s*/, '')}`);
    hud?.showActivityToast?.('🚗 上車發動成功！推搖桿自由飆車、點「⚡ 氮氣」噴火衝刺、點揮劍按喇叭！', 'day');
    this._syncUi();
  }

  exitCar(cameraRig, playerAvatar, hud, silent = false) {
    const car = this.drivingCar;
    if (!car) return;
    car.speed = 0;
    if (car.nitroFlame) car.nitroFlame.visible = false;
    if (car.label) car.label.visible = true;
    if (car.ring) car.ring.visible = true;
    this.drivingCar = null;
    this.nitroTimer = 0;
    if (cameraRig) cameraRig.drivingCameraBoost = false;
    this.sfx.updateEngineLoop(false, 0, false);

    const sideX = car.x + Math.cos(car.yaw) * 2.2;
    const sideZ = car.z - Math.sin(car.yaw) * 2.2;
    const safe = cameraRig?.onResolveOutdoorPoint
      ? cameraRig.onResolveOutdoorPoint(sideX, sideZ)
      : { x: sideX, z: sideZ };
    cameraRig.playerX = safe.x;
    cameraRig.playerZ = safe.z;
    cameraRig.playerFootY = getOutdoorGroundY(safe.x, safe.z);
    if (playerAvatar?.root) {
      playerAvatar.root.visible = true;
    }
    if (!silent && hud) {
      hud.showActivityToast?.('🚪 帥氣跳車！隨時可再搶其他車或街頭開打！', 'day');
    }
    this._syncUi();
  }

  triggerNitro(hud) {
    if (!this.active || !this.drivingCar) return;
    this.nitroTimer = 2.0;
    this.sfx.playNitro();
    this._toast(hud, '🔥 氮氣渦輪全開！極速狂飆！');
  }

  /**
   * 玩家在俠盜獵車手模式下點揮劍／Enter：
   * - 開車時：按雙音喇叭「叭～叭～」！
   * - 走路時：重擊打飛路人／辦公室同仁並噴鈔票！
   */
  onPlayerPunch(cameraRig, peopleSystem, hud) {
    if (!this.active) return;
    this.sfx.ensureCtx();
    if (this.drivingCar) {
      this.sfx.playHorn();
      this._toast(hud, '📢 叭～叭～！閃開啦！');
      return;
    }
    if (!peopleSystem) return;
    const ps = cameraRig.getPlayerState();
    const pool = ps.mode === VIEW_MODES.STREET_1F ? (peopleSystem.outdoorAgents || []) : (peopleSystem.agents || []);
    let hitCount = 0;
    for (const agent of pool) {
      if (!agent?.group) continue;
      const dx = agent.group.position.x - ps.x;
      const dz = agent.group.position.z - ps.z;
      const d = Math.hypot(dx, dz);
      if (d <= 3.5 && d > 0.01) {
        this.knockedAgents.set(agent, {
          vx: (dx / d) * 8.5,
          vz: (dz / d) * 8.5,
          timer: 1.8,
        });
        hitCount += 1;
      }
    }
    if (hitCount > 0) {
      const cash = hitCount * 150;
      this._addCoins(cash);
      this.sfx.playPunchAndCash();
      this.addWantedStar(1, hud, `街頭扁飛 ${hitCount} 人`);
      hud?.showActivityToast?.(`👊 俠盜重擊打飛 ${hitCount} 人！搶到鈔票 +$${cash}！`, 'day');
    }
  }

  _syncUi() {
    if (typeof this._onUiSync === 'function') {
      this._onUiSync({
        active: this.active,
        wantedStars: this.wantedStars,
        driving: Boolean(this.drivingCar),
        nearbyCarLabel: this._nearbyCar ? this._nearbyCar.spec.label : '',
      });
    }
  }

  update(dt, cameraRig, peopleSystem, playerAvatar, hud) {
    const is1F = cameraRig?.mode === VIEW_MODES.STREET_1F;
    this.group.visible = this.active && is1F;
    if (!this.active) {
      this.sfx.updateEngineLoop(false, 0, false);
      return;
    }

    for (const [agent, st] of this.knockedAgents.entries()) {
      st.timer -= dt;
      agent.group.position.x += st.vx * dt;
      agent.group.position.z += st.vz * dt;
      agent.group.rotation.x = THREE.MathUtils.lerp(agent.group.rotation.x, Math.PI / 2, 0.25);
      st.vx *= Math.pow(0.22, dt);
      st.vz *= Math.pow(0.22, dt);
      if (st.timer <= 0) {
        agent.group.rotation.x = 0;
        this.knockedAgents.delete(agent);
      }
    }

    if (!is1F) {
      if (this.drivingCar) this.exitCar(cameraRig, playerAvatar, hud, true);
      this.sfx.updateEngineLoop(false, 0, false);
      return;
    }

    this._sirenPhase += dt * 10;
    if (this._policeHitCooldown > 0) this._policeHitCooldown -= dt;
    if (this.nitroTimer > 0) this.nitroTimer -= dt;
    this.sfx.updateSiren(dt, this.wantedStars);

    const ps = cameraRig.getPlayerState();

    // 2. 開車控制（修正方向：完全對齊 CameraRig 的 joystickVector.y 正向往前！）
    if (this.drivingCar) {
      const car = this.drivingCar;
      if (playerAvatar?.root) playerAvatar.root.visible = false;
      cameraRig.drivingCameraBoost = true;

      let inputForward = 0;
      let inputRight = 0;
      if (cameraRig.joystickVector) {
        inputRight += cameraRig.joystickVector.x || 0;
        inputForward += cameraRig.joystickVector.y || 0; // 正值＝往前推！
      }
      if (cameraRig.keys.has('KeyW') || cameraRig.keys.has('ArrowUp')) inputForward += 1;
      if (cameraRig.keys.has('KeyS') || cameraRig.keys.has('ArrowDown')) inputForward -= 1;
      if (cameraRig.keys.has('KeyD') || cameraRig.keys.has('ArrowRight')) inputRight += 1;
      if (cameraRig.keys.has('KeyA') || cameraRig.keys.has('ArrowLeft')) inputRight -= 1;
      if (cameraRig.keys.has('Space')) {
        if (this.nitroTimer <= 0.05) this.sfx.playNitro();
        this.nitroTimer = Math.max(this.nitroTimer, 0.3);
      }

      const mag = Math.min(1, Math.hypot(inputRight, inputForward));
      const forwardX = -Math.sin(cameraRig.yaw);
      const forwardZ = -Math.cos(cameraRig.yaw);
      const rightX = Math.cos(cameraRig.yaw);
      const rightZ = -Math.sin(cameraRig.yaw);

      const nitroBoost = this.nitroTimer > 0 ? 1.55 : 1.0;
      const topSpeed = (car.spec.maxSpeed || 20) * nitroBoost;

      if (mag > 0.08) {
        const dirX = forwardX * inputForward + rightX * inputRight;
        const dirZ = forwardZ * inputForward + rightZ * inputRight;
        const targetYaw = Math.atan2(dirX, dirZ);
        let diff = targetYaw - car.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        car.yaw += diff * Math.min(1, dt * 9.0);
        car.speed = THREE.MathUtils.lerp(car.speed, topSpeed * mag, Math.min(1, dt * 5.5));
      } else {
        car.speed *= Math.pow(0.12, dt);
        if (Math.abs(car.speed) < 0.08) car.speed = 0;
      }

      const nx = car.x + Math.sin(car.yaw) * car.speed * dt;
      const nz = car.z + Math.cos(car.yaw) * car.speed * dt;
      const resolved = cameraRig.onResolveOutdoorPoint
        ? cameraRig.onResolveOutdoorPoint(nx, nz)
        : { x: nx, z: nz };

      car.x = resolved.x;
      car.z = resolved.z;
      const gy = getOutdoorGroundY(car.x, car.z);
      car.group.position.set(car.x, gy, car.z);
      car.group.rotation.y = car.yaw;

      for (const w of car.wheels) {
        w.rotation.x += car.speed * dt * 2.6;
      }
      if (car.nitroFlame) {
        car.nitroFlame.visible = this.nitroTimer > 0 && car.speed > 2;
      }

      // 即時更新引擎音效頻率
      this.sfx.updateEngineLoop(true, car.speed / (car.spec.maxSpeed || 20), this.nitroTimer > 0);

      cameraRig.playerX = car.x;
      cameraRig.playerZ = car.z;
      cameraRig.playerFootY = gy;
      cameraRig.characterFacingYaw = car.yaw;
      cameraRig.walkVelocity.x = 0;
      cameraRig.walkVelocity.z = 0;

      // 開車高速撞飛 1F 路人
      if (car.speed > 4.2 && peopleSystem?.outdoorAgents) {
        for (const ag of peopleSystem.outdoorAgents) {
          if (!ag?.group || this.knockedAgents.has(ag)) continue;
          const dx = ag.group.position.x - car.x;
          const dz = ag.group.position.z - car.z;
          const d = Math.hypot(dx, dz);
          if (d < 2.7 && d > 0.01) {
            this.knockedAgents.set(ag, {
              vx: (dx / d) * (car.speed * 0.85 + 6),
              vz: (dz / d) * (car.speed * 0.85 + 6),
              timer: 2.2,
            });
            this._addCoins(200);
            this.sfx.playPunchAndCash();
            this.addWantedStar(1, hud, '開車撞飛路人');
            this._toast(hud, '💥 飆車撞飛路人！噴出鈔票 +$200！');
          }
        }
      }
    } else {
      this.sfx.updateEngineLoop(false, 0, false);
    }

    // 3. 更新其餘所有車輛與最近可搶車（放寬至 6.8m）
    for (const car of this.cars) {
      if (car === this.drivingCar) continue;

      if (car.spec.isPolice && car.redLight && car.blueLight) {
        const chasing = this.wantedStars >= 2;
        const blink = Math.sin(this._sirenPhase) > 0;
        car.redLight.visible = !chasing || blink;
        car.blueLight.visible = !chasing || !blink;
      }

      if (!car.spec.parked && !car.stolen && car.spec.cruiseSpeed) {
        // 包含警車在內的所有巡航車皆乖乖沿創新大道雙向車道行駛，不再開上人行道黏著玩家後面跑
        car.x += car.spec.dir * car.spec.cruiseSpeed * dt;
        if (car.x > 96) car.x = -96;
        if (car.x < -96) car.x = 96;
        car.z = car.spec.laneZ;
        car.yaw = car.spec.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        car.group.position.set(car.x, getOutdoorGroundY(car.x, car.z), car.z);
        car.group.rotation.y = car.yaw;
        for (const w of car.wheels) w.rotation.x += car.spec.cruiseSpeed * dt * 2.2;
      }
    }

    const closestCar = this.drivingCar ? null : this.findClosestCar(ps.x, ps.z, 6.8);
    if (closestCar !== this._nearbyCar) {
      this._nearbyCar = closestCar;
      this._syncUi();
    }
  }
}
