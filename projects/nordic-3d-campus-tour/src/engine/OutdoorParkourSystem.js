import * as THREE from 'three';
import { getOutdoorGroundY, isPointBlockedOutdoor } from './StreetViewSystem.js';

/**
 * 1F 戶外互動式體能遊樂園（v15.0 零阻擋暢通版）
 * - 所有器材嚴格配置在 100% 無碰撞阻擋區域：
 *   1. B 棟正門寬闊廣場（z = 28.5 ~ 36.5，留出正門入口 x ∈ [-4, 4] 暢通）
 *   2. 創新大道整條大馬路（x = -66 ~ +66, z = 40.0 ~ 51.5）
 *   3. 南側林蔭公園前緣（x = -48 ~ +48, z = 58.0 ~ 66.0）
 * - 每座器材皆自動讀取 getOutdoorGroundY(x, z) 真實貼地，絕不插進花台或牆壁。
 * - 所有道具上方皆掛高解析度（2x）中文名稱標牌，且強制停用 raycast 防止卡頓與 Sprite 崩潰。
 */
export class OutdoorParkourSystem {
  constructor(scene, baseGroundY = 0.16) {
    this.scene = scene;
    this.baseGroundY = baseGroundY;
    this.group = new THREE.Group();
    this.group.name = 'OutdoorParkourGroup';
    this.group.visible = false;
    this.scene.add(this.group);

    this.stairs = [];
    this.ladders = [];
    this.platforms = [];
    this.bars = [];
    this.slides = [];
    this.treadmills = [];
    this.trampolines = [];
    this.seesaws = [];
    this.spinners = [];
    this.hoops = [];
    this.kickBalls = [];
    this.pianoKeys = [];
    this.boostGates = [];
    this.launchPads = [];
    this.bowlingPins = [];
    this.mysteryBoxes = [];
    this.floatingCoins = [];

    this._treadmillStripes = [];
    this._labelMaterialCache = new Map();
    this._bounceCooldown = 0;
    this._lastToastAt = 0;
    this._lastPianoKeyIdx = -1;
    this._climbY = null;

    this._buildAllOutdoorPlaygrounds();
  }

  /**
   * 建立高解析度（2x）漂浮道具名稱標牌（同名稱共用貼圖快取，強制停用 raycast）
   */
  _addLabel(text, x, y, z, accentColor = '#38bdf8', scaleW = 2.35) {
    const key = `${text}|${accentColor}`;
    let mat = this._labelMaterialCache.get(key);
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

      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = accentColor;
      ctx.stroke();

      ctx.font = 'bold 46px "Noto Sans TC", "Microsoft JhengHei", "PingFang TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(text, 256, 66);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      this._labelMaterialCache.set(key, mat);
    }

    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(scaleW, scaleW * 0.25, 1);
    sprite.raycast = () => {};
    this.group.add(sprite);
    return sprite;
  }

  _groundY(x, z) {
    return getOutdoorGroundY(x, z);
  }

  _canPlace(x, z, pad = 1.8) {
    return !isPointBlockedOutdoor(x, z, pad);
  }

  _buildAllOutdoorPlaygrounds() {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xb9824f, roughness: 0.78 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c4f2b, roughness: 0.85 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.65 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
    const barMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.35 });
    const ladderMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.42 });
    const slideMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.28, metalness: 0.15 });

    // =========================================================================
    // 1. 主體大型體能樂園（B 棟正門右側寬闊廣場 x = 11.5, z = 34.5，走出大門右前方一眼就看得到！）
    // =========================================================================
    {
      const sx = 11.5;
      const sz = 35.0;
      const gy = this._groundY(sx, sz);
      const steps = 8;
      const stepH = 0.26;
      const stepD = 0.6;
      const stepW = 2.4;
      for (let i = 0; i < steps; i += 1) {
        const topY = gy + (i + 1) * stepH;
        const cz = sz - i * stepD;
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(stepW, (i + 1) * stepH, stepD),
          i % 2 === 0 ? woodMat : darkWoodMat
        );
        mesh.position.set(sx, gy + ((i + 1) * stepH) / 2, cz);
        this.group.add(mesh);
        this.stairs.push({
          minX: sx - stepW / 2 - 0.25,
          maxX: sx + stepW / 2 + 0.25,
          minZ: cz - stepD / 2 - 0.15,
          maxZ: cz + stepD / 2 + 0.15,
          topY,
        });
      }
      this._addLabel('🏃 爬階梯', sx, gy + 2.35, sz - 1.2, '#f59e0b');

      // 頂端觀景木平台（z ≈ 29.0，完全在 B 棟碰撞箱 23.35 外面！）
      const platH = steps * stepH;
      const platTopY = gy + platH;
      const platX = sx + 1.0;
      const platZ = sz - steps * stepD - 1.1;
      const platW = 4.6;
      const platD = 2.6;
      const platMesh = new THREE.Mesh(new THREE.BoxGeometry(platW, 0.24, platD), woodMat);
      platMesh.position.set(platX, platTopY - 0.12, platZ);
      this.group.add(platMesh);
      const pillarGeo = new THREE.BoxGeometry(0.22, platH, 0.22);
      for (const px of [platX - 2.0, platX + 2.0]) {
        for (const pz of [platZ - 1.0, platZ + 1.0]) {
          const p = new THREE.Mesh(pillarGeo, darkWoodMat);
          p.position.set(px, gy + platH / 2, pz);
          this.group.add(p);
        }
      }
      this.platforms.push({
        minX: platX - platW / 2 - 0.25,
        maxX: platX + platW / 2 + 0.25,
        minZ: platZ - platD / 2 - 0.25,
        maxZ: platZ + platD / 2 + 0.25,
        topY: platTopY,
      });

      // 🪜 天梯攀爬架（面向南側廣場，完全無阻擋）
      const ladX = platX + 1.4;
      const ladZ = platZ + platD / 2 + 0.22;
      const railGeo = new THREE.BoxGeometry(0.08, platH + 0.35, 0.08);
      const lRail = new THREE.Mesh(railGeo, ladderMat);
      lRail.position.set(ladX - 0.38, gy + (platH + 0.35) / 2, ladZ);
      const rRail = new THREE.Mesh(railGeo, ladderMat);
      rRail.position.set(ladX + 0.38, gy + (platH + 0.35) / 2, ladZ);
      this.group.add(lRail, rRail);
      const rungGeo = new THREE.BoxGeometry(0.76, 0.06, 0.08);
      for (let r = 0; r < 8; r += 1) {
        const rung = new THREE.Mesh(rungGeo, steelMat);
        rung.position.set(ladX, gy + 0.25 + r * (platH / 8), ladZ);
        this.group.add(rung);
      }
      this.ladders.push({
        minX: ladX - 0.95,
        maxX: ladX + 0.95,
        minZ: ladZ - 0.85,
        maxZ: ladZ + 0.85,
        minY: gy,
        maxY: platTopY,
      });
      this._addLabel('🪜 往上爬', ladX, platTopY + 0.95, ladZ, '#38bdf8');

      // 🤸 金黃色走單槓（從平台東側延伸 4.2m）
      const barStartX = platX + platW / 2;
      const barLen = 4.2;
      const barMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, barLen, 10), barMat);
      barMesh.rotation.z = Math.PI / 2;
      barMesh.position.set(barStartX + barLen / 2, platTopY - 0.04, platZ);
      const endPost = new THREE.Mesh(pillarGeo, steelMat);
      endPost.position.set(barStartX + barLen, gy + platH / 2, platZ);
      this.group.add(barMesh, endPost);
      this.bars.push({
        minX: barStartX - 0.3,
        maxX: barStartX + barLen + 0.35,
        minZ: platZ - 0.72,
        maxZ: platZ + 0.72,
        topY: platTopY,
      });
      this._addLabel('🤸 走單槓', barStartX + barLen / 2, platTopY + 0.95, platZ, '#fbbf24');

      // 🛝 彩虹溜滑梯（從平台西側滑下）
      const slideStartX = platX - platW / 2;
      const slideLen = 4.0;
      const slideAngle = Math.atan2(platH, slideLen);
      const slideBoard = new THREE.Mesh(
        new THREE.BoxGeometry(Math.hypot(slideLen, platH), 0.12, 1.35),
        slideMat
      );
      slideBoard.position.set(slideStartX - slideLen / 2, gy + platH / 2, platZ);
      slideBoard.rotation.z = slideAngle;
      this.group.add(slideBoard);
      this.slides.push({
        minX: slideStartX - slideLen - 0.3,
        maxX: slideStartX + 0.3,
        minZ: platZ - 0.9,
        maxZ: platZ + 0.9,
        startX: slideStartX,
        endX: slideStartX - slideLen,
        topY: platTopY,
        baseY: gy,
      });
      this._addLabel('🛝 溜滑梯', slideStartX - slideLen / 2, platTopY + 0.7, platZ, '#f472b6');
    }

    // =========================================================================
    // 2. 🪜+🤸+🛝 沿街與廣場再放 6 座「爬梯子＋高台＋走單槓＋溜滑梯」體能組
    //    全部位於完全無阻擋的開闊地帶（z = 30 ~ 62）！
    // =========================================================================
    const parkourSpots = [
      [-42, 31.5], // B 棟西南廣場
      [-16, 31.5], // B 棟正門左側廣場（出門左轉立刻就能爬！）
      [34, 31.5],  // B 棟東南廣場
      [-32, 59.5], // 南側林蔭公園西側
      [0, 59.5],   // 南側林蔭公園中央
      [32, 59.5],  // 南側林蔭公園東側
    ];
    const pH = 2.05;
    const pW = 3.2;
    const pD = 2.2;
    const pPillarGeo = new THREE.BoxGeometry(0.2, pH, 0.2);
    const pRailGeo = new THREE.BoxGeometry(0.08, pH + 0.35, 0.08);
    const pRungGeo = new THREE.BoxGeometry(0.76, 0.06, 0.08);

    for (let idx = 0; idx < parkourSpots.length; idx += 1) {
      const [px, pz] = parkourSpots[idx];
      if (!this._canPlace(px, pz, 2.2)) continue;
      const gy = this._groundY(px, pz);
      const topY = gy + pH;

      // 高台＋4 支柱子
      const plat = new THREE.Mesh(new THREE.BoxGeometry(pW, 0.22, pD), woodMat);
      plat.position.set(px, topY - 0.11, pz);
      this.group.add(plat);
      for (const dx of [-1.35, 1.35]) {
        for (const dz of [-0.85, 0.85]) {
          const pil = new THREE.Mesh(pPillarGeo, darkWoodMat);
          pil.position.set(px + dx, gy + pH / 2, pz + dz);
          this.group.add(pil);
        }
      }
      this.platforms.push({
        minX: px - pW / 2 - 0.25,
        maxX: px + pW / 2 + 0.25,
        minZ: pz - pD / 2 - 0.25,
        maxZ: pz + pD / 2 + 0.25,
        topY,
      });

      // 🪜 爬梯子（南北兩側都有或面向大馬路，靠近推搖桿就自動往上爬！）
      const lx = px - 0.5;
      const lz = pz + pD / 2 + 0.18;
      const lR = new THREE.Mesh(pRailGeo, ladderMat);
      lR.position.set(lx - 0.38, gy + (pH + 0.35) / 2, lz);
      const rR = new THREE.Mesh(pRailGeo, ladderMat);
      rR.position.set(lx + 0.38, gy + (pH + 0.35) / 2, lz);
      this.group.add(lR, rR);
      for (let r = 0; r < 7; r += 1) {
        const rung = new THREE.Mesh(pRungGeo, steelMat);
        rung.position.set(lx, gy + 0.26 + r * (pH / 7), lz);
        this.group.add(rung);
      }
      this.ladders.push({
        minX: lx - 0.95,
        maxX: lx + 0.95,
        minZ: lz - 0.85,
        maxZ: lz + 0.85,
        minY: gy,
        maxY: topY,
      });
      this._addLabel('🪜 往上爬', lx, topY + 0.9, lz + 0.2, '#38bdf8');

      // 🤸 走單槓（從平台東側延伸 4.4 公尺）
      const bStartX = px + pW / 2;
      const bLen = 4.4;
      const barMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, bLen, 10), barMat);
      barMesh.rotation.z = Math.PI / 2;
      barMesh.position.set(bStartX + bLen / 2, topY - 0.04, pz);
      const endPost = new THREE.Mesh(pPillarGeo, steelMat);
      endPost.position.set(bStartX + bLen, gy + pH / 2, pz);
      this.group.add(barMesh, endPost);
      this.bars.push({
        minX: bStartX - 0.3,
        maxX: bStartX + bLen + 0.35,
        minZ: pz - 0.72,
        maxZ: pz + 0.72,
        topY,
      });
      this._addLabel('🤸 走單槓', bStartX + bLen / 2, topY + 0.9, pz, '#fbbf24');

      // 🛝 彩虹溜滑梯（平台西側滑下來）
      const sStartX = px - pW / 2;
      const sLen = 3.8;
      const sAng = Math.atan2(pH, sLen);
      const sBoard = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(sLen, pH), 0.12, 1.3), slideMat);
      sBoard.position.set(sStartX - sLen / 2, gy + pH / 2, pz);
      sBoard.rotation.z = sAng;
      this.group.add(sBoard);
      this.slides.push({
        minX: sStartX - sLen - 0.3,
        maxX: sStartX + 0.3,
        minZ: pz - 0.85,
        maxZ: pz + 0.85,
        startX: sStartX,
        endX: sStartX - sLen,
        topY,
        baseY: gy,
      });
      this._addLabel('🛝 溜滑梯', sStartX - sLen / 2, topY + 0.65, pz, '#f472b6');
    }

    // =========================================================================
    // 3. ⚡ 16 座彩虹衝刺加速光環門（沿整條創新大道大馬路＋廣場，標牌：⚡ 加速）
    // =========================================================================
    const gateSpots = [
      [-60, 44], [-50, 44], [-40, 44], [-30, 44], [-20, 44], [-10, 44],
      [0, 44], [10, 44], [20, 44], [30, 44], [40, 44], [50, 44],
      [-26, 35], [22, 35], [-16, 52], [16, 52],
    ];
    const gateGeo = new THREE.TorusGeometry(1.6, 0.14, 8, 20, Math.PI);
    const gateMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (const [gx, gz] of gateSpots) {
      if (!this._canPlace(gx, gz, 1.5)) continue;
      const gy = this._groundY(gx, gz);
      const arch = new THREE.Mesh(gateGeo, gateMat);
      arch.position.set(gx, gy + 0.05, gz);
      this.group.add(arch);
      this._addLabel('⚡ 加速', gx, gy + 2.25, gz, '#38bdf8', 2.0);
      this.boostGates.push({ cx: gx, cz: gz, radius: 1.65, cooldown: 0 });
    }

    // =========================================================================
    // 4. 🦘 16 座彩色超彈力蹦床（廣場＋整條創新大道＋公園，標牌：🦘 彈跳床）
    // =========================================================================
    const trSpots = [
      [-56, 48, 0xec4899], [-46, 40, 0x06b6d4], [-36, 48, 0x8b5cf6], [-26, 40, 0x22c55e],
      [-16, 48, 0xf59e0b], [-6, 40, 0xef4444], [4, 48, 0x3b82f6], [14, 40, 0xa855f7],
      [24, 48, 0x10b981], [34, 40, 0xf43f5e], [44, 48, 0x06b6d4], [54, 40, 0x8b5cf6],
      [-6, 33, 0x7c3aed], [26, 34, 0xf59e0b], [-22, 56, 0x22c55e], [22, 56, 0xec4899],
    ];
    const trFrameGeo = new THREE.CylinderGeometry(1.55, 1.55, 0.32, 16);
    const trInnerGeo = new THREE.CylinderGeometry(1.25, 1.25, 0.35, 16);
    for (const [tx, tz, col] of trSpots) {
      if (!this._canPlace(tx, tz, 1.5)) continue;
      const gy = this._groundY(tx, tz);
      const f = new THREE.Mesh(trFrameGeo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }));
      f.position.set(tx, gy + 0.16, tz);
      const inner = new THREE.Mesh(trInnerGeo, darkMat);
      inner.position.set(tx, gy + 0.16, tz);
      this.group.add(f, inner);
      this._addLabel('🦘 彈跳床', tx, gy + 1.55, tz, '#c084fc', 2.0);
      this.trampolines.push({ cx: tx, cz: tz, radius: 1.55, topY: gy + 0.34 });
    }

    // =========================================================================
    // 5. ⚽ 16 顆巨型可踢滾動彩色大球（標牌同步跟著大球跑！標牌：⚽ 踢大球）
    // =========================================================================
    const ballSpots = [
      [-58, 41, 0xf43f5e], [-48, 49, 0x3b82f6], [-38, 41, 0xf59e0b], [-28, 49, 0x10b981],
      [-18, 41, 0xa855f7], [-8, 49, 0xec4899], [2, 41, 0x06b6d4], [12, 49, 0xef4444],
      [22, 41, 0x22c55e], [32, 49, 0xf97316], [42, 41, 0x8b5cf6], [52, 49, 0xeab308],
      [-10, 35, 0x14b8a6], [8, 35, 0xf43f5e], [-12, 56, 0x3b82f6], [12, 56, 0xf59e0b],
    ];
    const ballGeo = new THREE.SphereGeometry(0.62, 14, 12);
    for (const [bx, bz, col] of ballSpots) {
      if (!this._canPlace(bx, bz, 1.0)) continue;
      const gy = this._groundY(bx, bz);
      const m = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }));
      m.position.set(bx, gy + 0.62, bz);
      this.group.add(m);
      const lbl = this._addLabel('⚽ 踢大球', bx, gy + 1.65, bz, '#fb7185', 1.75);
      this.kickBalls.push({ mesh: m, label: lbl, vx: 0, vz: 0, radius: 0.62 });
    }

    // =========================================================================
    // 6. 🎹 3 組巨型 8 鍵彩虹鋼琴踏墊（鋪在創新大道大馬路上！標牌：🎹 踩鋼琴）
    // =========================================================================
    const pianoColors = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x06b6d4, 0x3b82f6, 0x8b5cf6, 0xec4899];
    const pianoNotes = ['Do 🎵', 'Re 🎵', 'Mi 🎵', 'Fa 🎵', 'Sol 🎵', 'La 🎵', 'Si 🎵', '高音 Do 🎶'];
    const keyGeo = new THREE.BoxGeometry(0.95, 0.12, 2.3);
    const pianoSets = [
      [-46.0, 44.0],
      [-4.0, 46.5],
      [36.0, 44.0],
    ];
    let pIdx = 0;
    for (const [pStartX, pZ] of pianoSets) {
      const gy = this._groundY(pStartX + 3.5, pZ);
      this._addLabel('🎹 踩鋼琴', pStartX + 3.7, gy + 1.75, pZ, '#facc15', 2.4);
      for (let i = 0; i < 8; i += 1) {
        const kx = pStartX + i * 1.05;
        const mat = new THREE.MeshStandardMaterial({ color: pianoColors[i], emissive: 0x000000, roughness: 0.4 });
        const keyMesh = new THREE.Mesh(keyGeo, mat);
        keyMesh.position.set(kx, gy + 0.06, pZ);
        this.group.add(keyMesh);
        this.pianoKeys.push({
          idx: pIdx++,
          mesh: keyMesh,
          mat,
          note: pianoNotes[i],
          minX: kx - 0.5,
          maxX: kx + 0.5,
          minZ: pZ - 1.2,
          maxZ: pZ + 1.2,
        });
      }
    }

    // =========================================================================
    // 7. 🚀 8 座超級彈射斜坡跳台（標牌：🚀 超級彈射）
    // =========================================================================
    const launchSpots = [
      [-52, 46], [-34, 42], [-14, 46], [6, 42], [26, 46], [46, 42], [-20, 36], [20, 36],
    ];
    const rampGeo = new THREE.BoxGeometry(2.2, 0.18, 1.8);
    const rampMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.45, roughness: 0.3 });
    for (const [lx, lz] of launchSpots) {
      if (!this._canPlace(lx, lz, 1.5)) continue;
      const gy = this._groundY(lx, lz);
      const ramp = new THREE.Mesh(rampGeo, rampMat);
      ramp.position.set(lx, gy + 0.32, lz);
      ramp.rotation.z = 0.28;
      this.group.add(ramp);
      this._addLabel('🚀 超級彈射', lx, gy + 1.65, lz, '#ef4444', 2.15);
      this.launchPads.push({ cx: lx, cz: lz, radius: 1.45, cooldown: 0 });
    }

    // =========================================================================
    // 8. 🎠 7 座旋轉大圓盤（廣場＋公園，標牌：🎠 旋轉盤）
    // =========================================================================
    const spinnerSpots = [
      [-34, 34, 0x10b981], [-8, 36, 0xf59e0b], [18, 36, 0xec4899], [44, 34, 0x3b82f6],
      [-40, 54, 0x8b5cf6], [0, 54, 0x14b8a6], [40, 54, 0xf97316],
    ];
    const discGeo = new THREE.CylinderGeometry(1.75, 1.75, 0.22, 16);
    const postGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6);
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.3 });
    for (const [sx, sz, col] of spinnerSpots) {
      if (!this._canPlace(sx, sz, 1.8)) continue;
      const gy = this._groundY(sx, sz);
      const sg = new THREE.Group();
      sg.position.set(sx, gy, sz);
      const disc = new THREE.Mesh(discGeo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }));
      disc.position.y = 0.11;
      sg.add(disc);
      for (let k = 0; k < 4; k += 1) {
        const a = (k * Math.PI) / 2;
        const p = new THREE.Mesh(postGeo, handleMat);
        p.position.set(Math.cos(a) * 1.25, 0.55, Math.sin(a) * 1.25);
        sg.add(p);
      }
      this.group.add(sg);
      this._addLabel('🎠 旋轉盤', sx, gy + 1.8, sz, '#34d399', 2.0);
      this.spinners.push({ group: sg, cx: sx, cz: sz, radius: 1.8, topY: gy + 0.22 });
    }

    // =========================================================================
    // 9. ⚖️ 7 座互動翹翹板（廣場＋公園，標牌：⚖️ 翹翹板）
    // =========================================================================
    const seesawSpots = [
      [-28, 36], [-12, 31], [28, 36], [48, 36],
      [-28, 54], [10, 54], [48, 54],
    ];
    const coneGeo = new THREE.ConeGeometry(0.42, 0.6, 4);
    const plankGeo = new THREE.BoxGeometry(3.6, 0.12, 0.65);
    const plankMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
    for (const [ssx, ssz] of seesawSpots) {
      if (!this._canPlace(ssx, ssz, 1.8)) continue;
      const gy = this._groundY(ssx, ssz);
      const ful = new THREE.Mesh(coneGeo, steelMat);
      ful.position.set(ssx, gy + 0.3, ssz);
      const pl = new THREE.Mesh(plankGeo, plankMat);
      pl.position.set(ssx, gy + 0.6, ssz);
      this.group.add(ful, pl);
      this._addLabel('⚖️ 翹翹板', ssx, gy + 1.65, ssz, '#fb923c', 2.0);
      this.seesaws.push({ plank: pl, cx: ssx, cz: ssz, halfLen: 1.85, halfW: 0.65, baseY: gy + 0.66 });
    }

    // =========================================================================
    // 10. 🏃 6 台戶外電動跑步機（帶滾動跑帶條紋，標牌：🏃 跑步機）
    // =========================================================================
    const tmSpots = [
      [-48, 35], [-22, 34], [6, 32], [38, 35], [-16, 54], [26, 54],
    ];
    const tmBaseGeo = new THREE.BoxGeometry(1.45, 0.18, 2.35);
    const tmScreenGeo = new THREE.BoxGeometry(1.32, 0.34, 0.12);
    const tmScreenMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.55 });
    const stripeGeo = new THREE.BoxGeometry(1.1, 0.02, 0.12);
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (const [tmx, tmz] of tmSpots) {
      if (!this._canPlace(tmx, tmz, 1.4)) continue;
      const gy = this._groundY(tmx, tmz);
      const base = new THREE.Mesh(tmBaseGeo, darkMat);
      base.position.set(tmx, gy + 0.09, tmz);
      const scr = new THREE.Mesh(tmScreenGeo, tmScreenMat);
      scr.position.set(tmx, gy + 1.2, tmz - 1.0);
      scr.rotation.x = -0.35;
      this.group.add(base, scr);
      for (let i = 0; i < 4; i += 1) {
        const st = new THREE.Mesh(stripeGeo, stripeMat);
        st.position.set(tmx, gy + 0.19, tmz - 0.9 + i * 0.6);
        this.group.add(st);
        this._treadmillStripes.push({ mesh: st, centerZ: tmz });
      }
      this._addLabel('🏃 跑步機', tmx, gy + 2.0, tmz - 0.6, '#38bdf8', 2.0);
      this.treadmills.push({
        minX: tmx - 0.85,
        maxX: tmx + 0.85,
        minZ: tmz - 1.25,
        maxZ: tmz + 1.25,
        topY: gy + 0.18,
      });
    }

    // =========================================================================
    // 11. 🎳 3 組巨型保齡球瓶陣（創新大道大馬路上，撞過去四散飛倒 3 秒自動立回！標牌：🎳 撞保齡球）
    // =========================================================================
    const bowlingCenters = [
      [-32, 46],
      [-2, 42],
      [28, 46],
    ];
    const pinGeo = new THREE.CylinderGeometry(0.14, 0.24, 1.05, 10);
    const pinMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
    const pinStripeGeo = new THREE.CylinderGeometry(0.18, 0.19, 0.14, 10);
    const pinStripeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
    const pinOffsets = [
      [0, 0], [-0.45, -0.5], [0.45, -0.5], [-0.9, -1.0], [0, -1.0], [0.9, -1.0],
    ];
    for (const [bcx, bcz] of bowlingCenters) {
      if (!this._canPlace(bcx, bcz, 1.5)) continue;
      const gy = this._groundY(bcx, bcz);
      this._addLabel('🎳 撞保齡球', bcx, gy + 1.95, bcz - 0.5, '#f87171', 2.2);
      for (const [ox, oz] of pinOffsets) {
        const pinGrp = new THREE.Group();
        const body = new THREE.Mesh(pinGeo, pinMat);
        body.position.y = 0.52;
        const stripe = new THREE.Mesh(pinStripeGeo, pinStripeMat);
        stripe.position.y = 0.72;
        pinGrp.add(body, stripe);
        pinGrp.position.set(bcx + ox, gy, bcz + oz);
        this.group.add(pinGrp);
        this.bowlingPins.push({
          group: pinGrp,
          homeX: bcx + ox,
          homeZ: bcz + oz,
          homeY: gy,
          vx: 0,
          vz: 0,
          knocked: false,
          resetTimer: 0,
        });
      }
    }

    // =========================================================================
    // 12. 🏀 3 座戶外籃球架（廣場＋公園，標牌：🏀 投籃機）
    // =========================================================================
    const hoopSpots = [[-36, 30], [42, 30], [0, 65]];
    const hPoleGeo = new THREE.CylinderGeometry(0.1, 0.12, 3.4, 10);
    const hBoardGeo = new THREE.BoxGeometry(1.5, 1.0, 0.08);
    const hBoardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    const hRimGeo = new THREE.TorusGeometry(0.28, 0.035, 8, 16);
    const hRimMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35 });
    for (const [hx, hz] of hoopSpots) {
      if (!this._canPlace(hx, hz, 1.4)) continue;
      const gy = this._groundY(hx, hz);
      const p = new THREE.Mesh(hPoleGeo, steelMat);
      p.position.set(hx, gy + 1.7, hz);
      const b = new THREE.Mesh(hBoardGeo, hBoardMat);
      b.position.set(hx, gy + 3.1, hz + 0.35);
      const r = new THREE.Mesh(hRimGeo, hRimMat);
      r.rotation.x = Math.PI / 2;
      r.position.set(hx, gy + 2.75, hz + 0.68);
      this.group.add(p, b, r);
      this._addLabel('🏀 投籃機', hx, gy + 4.15, hz + 0.5, '#ea580c', 2.2);
      this.hoops.push({ cx: hx, cz: hz + 0.7, radius: 2.3 });
    }

    // =========================================================================
    // 13. 填滿全園區開闊空地：南側大公園（z = 66~96）、C 棟前庭（x = 64~98）、西側空地（x = -96~-64）
    //     加上更多爬梯單槓、彈跳床、加速門、旋轉盤、翹翹板、大球、保齡球，以及 20 個「🎁 驚喜道具箱」與 36 顆「⭐ 撿金幣」！
    // =========================================================================
    const extraOpenParkour = [
      [-48, 74], [-16, 74], [18, 74], [48, 74], // 南側大公園中段 4 座爬梯＋單槓＋溜滑梯
      [78, 34],                                 // C 棟前庭大廣場
    ];
    for (const [px, pz] of extraOpenParkour) {
      if (!this._canPlace(px, pz, 2.4)) continue;
      const gy = this._groundY(px, pz);
      const topY = gy + pH;
      const plat = new THREE.Mesh(new THREE.BoxGeometry(pW, 0.22, pD), woodMat);
      plat.position.set(px, topY - 0.11, pz);
      this.group.add(plat);
      for (const dx of [-1.35, 1.35]) {
        for (const dz of [-0.85, 0.85]) {
          const pil = new THREE.Mesh(pPillarGeo, darkWoodMat);
          pil.position.set(px + dx, gy + pH / 2, pz + dz);
          this.group.add(pil);
        }
      }
      this.platforms.push({ minX: px - pW / 2 - 0.25, maxX: px + pW / 2 + 0.25, minZ: pz - pD / 2 - 0.25, maxZ: pz + pD / 2 + 0.25, topY });
      const lx = px - 0.5;
      const lz = pz + pD / 2 + 0.18;
      const lR = new THREE.Mesh(pRailGeo, ladderMat);
      lR.position.set(lx - 0.38, gy + (pH + 0.35) / 2, lz);
      const rR = new THREE.Mesh(pRailGeo, ladderMat);
      rR.position.set(lx + 0.38, gy + (pH + 0.35) / 2, lz);
      this.group.add(lR, rR);
      for (let r = 0; r < 7; r += 1) {
        const rung = new THREE.Mesh(pRungGeo, steelMat);
        rung.position.set(lx, gy + 0.26 + r * (pH / 7), lz);
        this.group.add(rung);
      }
      this.ladders.push({ minX: lx - 0.95, maxX: lx + 0.95, minZ: lz - 0.85, maxZ: lz + 0.85, minY: gy, maxY: topY });
      this._addLabel('🪜 往上爬', lx, topY + 0.9, lz + 0.2, '#38bdf8');
      const bStartX = px + pW / 2;
      const bLen = 4.4;
      const barMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, bLen, 10), barMat);
      barMesh.rotation.z = Math.PI / 2;
      barMesh.position.set(bStartX + bLen / 2, topY - 0.04, pz);
      const endPost = new THREE.Mesh(pPillarGeo, steelMat);
      endPost.position.set(bStartX + bLen, gy + pH / 2, pz);
      this.group.add(barMesh, endPost);
      this.bars.push({ minX: bStartX - 0.3, maxX: bStartX + bLen + 0.35, minZ: pz - 0.72, maxZ: pz + 0.72, topY });
      this._addLabel('🤸 走單槓', bStartX + bLen / 2, topY + 0.9, pz, '#fbbf24');
      const sStartX = px - pW / 2;
      const sLen = 3.8;
      const sBoard = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(sLen, pH), 0.12, 1.3), slideMat);
      sBoard.position.set(sStartX - sLen / 2, gy + pH / 2, pz);
      sBoard.rotation.z = Math.atan2(pH, sLen);
      this.group.add(sBoard);
      this.slides.push({ minX: sStartX - sLen - 0.3, maxX: sStartX + 0.3, minZ: pz - 0.85, maxZ: pz + 0.85, startX: sStartX, endX: sStartX - sLen, topY, baseY: gy });
      this._addLabel('🛝 溜滑梯', sStartX - sLen / 2, topY + 0.65, pz, '#f472b6');
    }

    // 南側公園大草坪＋東西兩翼額外鋪滿彈跳床、加速門、彈射台、旋轉盤、翹翹板與大球
    const openFieldTrampolines = [
      [-58, 66, 0xec4899], [-36, 68, 0x06b6d4], [-10, 68, 0x8b5cf6], [14, 68, 0x22c55e], [38, 68, 0xf59e0b], [58, 66, 0xef4444],
      [-50, 86, 0x3b82f6], [-24, 86, 0xa855f7], [6, 86, 0x10b981], [32, 86, 0xf43f5e], [56, 86, 0x06b6d4],
      [68, 36, 0x8b5cf6], [90, 36, 0x22c55e], [-84, 48, 0xf59e0b], [-98, 52, 0xec4899],
    ];
    for (const [tx, tz, col] of openFieldTrampolines) {
      if (!this._canPlace(tx, tz, 1.6)) continue;
      const gy = this._groundY(tx, tz);
      const f = new THREE.Mesh(trFrameGeo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }));
      f.position.set(tx, gy + 0.16, tz);
      const inner = new THREE.Mesh(trInnerGeo, darkMat);
      inner.position.set(tx, gy + 0.16, tz);
      this.group.add(f, inner);
      this._addLabel('🦘 彈跳床', tx, gy + 1.55, tz, '#c084fc', 2.0);
      this.trampolines.push({ cx: tx, cz: tz, radius: 1.55, topY: gy + 0.34 });
    }

    const openFieldGates = [
      [-60, 68], [-40, 68], [-20, 68], [0, 68], [20, 68], [40, 68], [60, 68],
      [-40, 82], [-12, 82], [16, 82], [44, 82],
      [66, 44], [82, 44], [-76, 44], [-92, 44],
    ];
    for (const [gx, gz] of openFieldGates) {
      if (!this._canPlace(gx, gz, 1.5)) continue;
      const gy = this._groundY(gx, gz);
      const arch = new THREE.Mesh(gateGeo, gateMat);
      arch.position.set(gx, gy + 0.05, gz);
      this.group.add(arch);
      this._addLabel('⚡ 加速', gx, gy + 2.25, gz, '#38bdf8', 2.0);
      this.boostGates.push({ cx: gx, cz: gz, radius: 1.65, cooldown: 0 });
    }

    const openFieldSpinners = [
      [-44, 64, 0x10b981], [-18, 64, 0xf59e0b], [12, 64, 0xec4899], [44, 64, 0x3b82f6],
      [-34, 88, 0x8b5cf6], [20, 88, 0x14b8a6], [74, 42, 0xf97316], [-80, 56, 0x22c55e],
    ];
    for (const [sx, sz, col] of openFieldSpinners) {
      if (!this._canPlace(sx, sz, 1.8)) continue;
      const gy = this._groundY(sx, sz);
      const sg = new THREE.Group();
      sg.position.set(sx, gy, sz);
      const disc = new THREE.Mesh(discGeo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }));
      disc.position.y = 0.11;
      sg.add(disc);
      for (let k = 0; k < 4; k += 1) {
        const a = (k * Math.PI) / 2;
        const p = new THREE.Mesh(postGeo, handleMat);
        p.position.set(Math.cos(a) * 1.25, 0.55, Math.sin(a) * 1.25);
        sg.add(p);
      }
      this.group.add(sg);
      this._addLabel('🎠 旋轉盤', sx, gy + 1.8, sz, '#34d399', 2.0);
      this.spinners.push({ group: sg, cx: sx, cz: sz, radius: 1.8, topY: gy + 0.22 });
    }

    const openFieldSeesaws = [
      [-56, 76], [-28, 76], [4, 76], [36, 76], [62, 76], [86, 40], [-72, 54],
    ];
    for (const [ssx, ssz] of openFieldSeesaws) {
      if (!this._canPlace(ssx, ssz, 1.8)) continue;
      const gy = this._groundY(ssx, ssz);
      const ful = new THREE.Mesh(coneGeo, steelMat);
      ful.position.set(ssx, gy + 0.3, ssz);
      const pl = new THREE.Mesh(plankGeo, plankMat);
      pl.position.set(ssx, gy + 0.6, ssz);
      this.group.add(ful, pl);
      this._addLabel('⚖️ 翹翹板', ssx, gy + 1.65, ssz, '#fb923c', 2.0);
      this.seesaws.push({ plank: pl, cx: ssx, cz: ssz, halfLen: 1.85, halfW: 0.65, baseY: gy + 0.66 });
    }

    const openFieldBalls = [
      [-52, 62, 0xf43f5e], [-30, 62, 0x3b82f6], [-6, 62, 0xf59e0b], [22, 62, 0x10b981], [50, 62, 0xa855f7],
      [-42, 80, 0xec4899], [-16, 80, 0x06b6d4], [10, 80, 0xef4444], [38, 80, 0x22c55e],
      [72, 32, 0xf97316], [88, 48, 0x8b5cf6], [-88, 44, 0xeab308],
    ];
    for (const [bx, bz, col] of openFieldBalls) {
      if (!this._canPlace(bx, bz, 1.2)) continue;
      const gy = this._groundY(bx, bz);
      const m = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }));
      m.position.set(bx, gy + 0.62, bz);
      this.group.add(m);
      const lbl = this._addLabel('⚽ 踢大球', bx, gy + 1.65, bz, '#fb7185', 1.75);
      this.kickBalls.push({ mesh: m, label: lbl, vx: 0, vz: 0, radius: 0.62 });
    }

    // 14. 🎁 20 個金色發光「驚喜道具箱」（遍布廣場、大馬路與大公園，走過去撞開獲得隨機超爽加速／彈跳／狂歡效果！）
    const boxSpots = [
      [-38, 33], [-22, 30], [-6, 36], [14, 32], [32, 35],
      [-54, 45], [-26, 45], [0, 48], [26, 45], [52, 45],
      [-46, 58], [-22, 58], [4, 58], [28, 58], [52, 58],
      [-36, 78], [-8, 78], [24, 78], [76, 38], [-82, 48],
    ];
    const boxGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    const boxMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.35,
    });
    for (const [mx, mz] of boxSpots) {
      if (!this._canPlace(mx, mz, 1.2)) continue;
      const gy = this._groundY(mx, mz);
      const box = new THREE.Mesh(boxGeo, boxMat);
      box.position.set(mx, gy + 1.15, mz);
      this.group.add(box);
      const lbl = this._addLabel('🎁 驚喜道具', mx, gy + 2.25, mz, '#facc15', 2.05);
      this.mysteryBoxes.push({ mesh: box, label: lbl, cx: mx, cz: mz, baseY: gy + 1.15, cooldown: 0 });
    }

    // 15. ⭐ 36 顆發光旋轉「撿金幣」星星道具（鋪滿各大空地通道，邊跑邊撿超有成就感！）
    const coinSpots = [];
    for (let cx = -56; cx <= 56; cx += 14) {
      coinSpots.push([cx, 37.5]);
      coinSpots.push([cx + 7, 50.5]);
      coinSpots.push([cx, 66.0]);
      coinSpots.push([cx + 7, 84.0]);
    }
    const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.14, 14);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xeab308,
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.6,
    });
    for (const [cx, cz] of coinSpots) {
      if (!this._canPlace(cx, cz, 1.0)) continue;
      const gy = this._groundY(cx, cz);
      const coin = new THREE.Mesh(coinGeo, coinMat);
      coin.rotation.x = Math.PI / 2;
      coin.position.set(cx, gy + 0.9, cz);
      this.group.add(coin);
      const lbl = this._addLabel('⭐ 撿金幣', cx, gy + 1.75, cz, '#fde047', 1.65);
      this.floatingCoins.push({ mesh: coin, label: lbl, cx, cz, baseY: gy + 0.9, cooldown: 0 });
    }

    // 強制所有 Mesh 與 Sprite 皆停用 raycast 防止卡頓與 Sprite 崩潰
    this.group.traverse((obj) => {
      if (obj.isMesh || obj.isSprite) obj.raycast = () => {};
    });
  }

  /**
   * 每幀更新所有戶外器材動態特效與玩家互動回饋
   */
  updateAndInteract(cameraRig, hud, dt, baseGroundY) {
    if (!this.group.visible) return;
    if (this._bounceCooldown > 0) this._bounceCooldown -= dt;

    const ps = cameraRig.getPlayerState();
    const x = ps.x;
    const z = ps.z;

    // 只要推搖桿任何方向或按移動／跳躍鍵，靠近爬梯子時就能順暢往上爬
    const joyMag = cameraRig.joystickVector
      ? Math.hypot(cameraRig.joystickVector.x || 0, cameraRig.joystickVector.y || 0)
      : 0;
    const climbing = Boolean(
      joyMag > 0.15 ||
      cameraRig.keys.has('KeyW') ||
      cameraRig.keys.has('KeyA') ||
      cameraRig.keys.has('KeyS') ||
      cameraRig.keys.has('KeyD') ||
      cameraRig.keys.has('ArrowUp') ||
      cameraRig.keys.has('Space')
    );

    const showTip = (msg) => {
      const now = performance.now();
      if (now - this._lastToastAt > 2400) {
        this._lastToastAt = now;
        hud?.showActivityToast?.(msg, 'day');
      }
    };

    // 1. 🏃 電動跑步機跑帶滾動動畫＋踩踏判定
    let onAnyTreadmill = false;
    for (const tm of this.treadmills) {
      if (x >= tm.minX && x <= tm.maxX && z >= tm.minZ && z <= tm.maxZ) {
        onAnyTreadmill = true;
        cameraRig.playerFootY = THREE.MathUtils.lerp(cameraRig.playerFootY, tm.topY, 0.35);
        showTip('🏃 正在戶外電動跑步機熱血衝刺！');
        break;
      }
    }
    const beltSpeed = onAnyTreadmill ? 2.8 : 0.8;
    for (const st of this._treadmillStripes) {
      st.mesh.position.z += dt * beltSpeed;
      if (st.mesh.position.z > st.centerZ + 1.1) {
        st.mesh.position.z -= 2.2;
      }
    }

    // 2. 🦘 彩色大蹦床彈射
    for (const tr of this.trampolines) {
      if (Math.hypot(x - tr.cx, z - tr.cz) <= tr.radius) {
        cameraRig.playerFootY = THREE.MathUtils.lerp(cameraRig.playerFootY, tr.topY, 0.4);
        if (this._bounceCooldown <= 0) {
          this._bounceCooldown = 0.72;
          cameraRig.triggerJump();
          if (typeof cameraRig.jumpVel === 'number') {
            cameraRig.jumpVel = Math.max(cameraRig.jumpVel, 9.5);
          }
          showTip('🦘 彈跳床起飛！Boing～');
        }
        return;
      }
    }

    // 3. 🎠 旋轉大圓盤自轉＋帶動角色轉圈
    for (const sp of this.spinners) {
      sp.group.rotation.y += dt * 1.15;
      if (Math.hypot(x - sp.cx, z - sp.cz) <= sp.radius) {
        cameraRig.playerFootY = THREE.MathUtils.lerp(cameraRig.playerFootY, sp.topY, 0.35);
        const dx = x - sp.cx;
        const dz = z - sp.cz;
        const dAng = dt * 1.15;
        const cos = Math.cos(dAng);
        const sin = Math.sin(dAng);
        cameraRig.playerX = sp.cx + dx * cos - dz * sin;
        cameraRig.playerZ = sp.cz + dx * sin + dz * cos;
        showTip('🎠 旋轉大圓盤歡樂旋轉中！');
      }
    }

    // 4. ⚖️ 互動翹翹板傾斜
    for (const ss of this.seesaws) {
      if (Math.abs(x - ss.cx) <= ss.halfLen && Math.abs(z - ss.cz) <= ss.halfW) {
        const offset = THREE.MathUtils.clamp((x - ss.cx) / ss.halfLen, -1, 1);
        ss.plank.rotation.z = THREE.MathUtils.lerp(ss.plank.rotation.z, -offset * 0.24, 0.18);
        const standY = ss.baseY + Math.sin(ss.plank.rotation.z) * (x - ss.cx);
        cameraRig.playerFootY = THREE.MathUtils.lerp(cameraRig.playerFootY, Math.max(baseGroundY + 0.15, standY), 0.35);
        showTip('⚖️ 互動翹翹板起伏中！');
      } else {
        ss.plank.rotation.z = THREE.MathUtils.lerp(ss.plank.rotation.z, 0, 0.08);
      }
    }

    // 5. 🛝 彩虹溜滑梯滑行
    for (const sl of this.slides) {
      if (x >= sl.minX && x <= sl.maxX && z >= sl.minZ && z <= sl.maxZ) {
        const ratio = THREE.MathUtils.clamp((x - sl.endX) / (sl.startX - sl.endX), 0, 1);
        const slideY = sl.baseY + ratio * (sl.topY - sl.baseY);
        cameraRig.playerFootY = THREE.MathUtils.lerp(cameraRig.playerFootY, slideY, 0.44);
        if (ratio > 0.06) {
          cameraRig.playerX -= dt * 2.8;
          showTip('🛝 彩虹溜滑梯加速滑行中！Wheee～');
        }
        return;
      }
    }

    // 6. 🏀 戶外籃球架投籃
    for (const hp of this.hoops) {
      if (Math.hypot(x - hp.cx, z - hp.cz) <= hp.radius && (cameraRig.keys.has('Space') || !cameraRig.isGrounded)) {
        showTip('🏀 漂亮灌籃進球！Swish！');
      }
    }

    // 7. ⚽ 巨型可踢大球物理滾動（標牌同步移動）
    for (const ball of this.kickBalls) {
      const bx = ball.mesh.position.x;
      const bz = ball.mesh.position.z;
      const d = Math.hypot(bx - x, bz - z);
      if (d < 1.15 && d > 0.01) {
        const push = 7.5;
        ball.vx = ((bx - x) / d) * push;
        ball.vz = ((bz - z) / d) * push;
        showTip('⚽ 漂亮起腳踢出巨型大球！');
      }
      if (Math.abs(ball.vx) > 0.02 || Math.abs(ball.vz) > 0.02) {
        ball.mesh.position.x += ball.vx * dt;
        ball.mesh.position.z += ball.vz * dt;
        ball.mesh.rotation.x += ball.vz * dt * 1.4;
        ball.mesh.rotation.z -= ball.vx * dt * 1.4;
        if (ball.label) {
          ball.label.position.x = ball.mesh.position.x;
          ball.label.position.z = ball.mesh.position.z;
        }
        ball.vx *= Math.pow(0.28, dt);
        ball.vz *= Math.pow(0.28, dt);
      }
    }

    // 8. 🎹 巨型彩虹鋼琴地磚踩踏發亮
    let hitPianoIdx = -1;
    for (const pk of this.pianoKeys) {
      const onKey = x >= pk.minX && x <= pk.maxX && z >= pk.minZ && z <= pk.maxZ;
      pk.mat.emissive.setHex(onKey ? 0x666666 : 0x000000);
      if (onKey) hitPianoIdx = pk.idx;
    }
    if (hitPianoIdx >= 0 && hitPianoIdx !== this._lastPianoKeyIdx) {
      this._lastPianoKeyIdx = hitPianoIdx;
      hud?.showActivityToast?.(`🎹 踩到彩虹鋼琴鍵：${this.pianoKeys[hitPianoIdx].note}`, 'day');
    } else if (hitPianoIdx < 0) {
      this._lastPianoKeyIdx = -1;
    }

    // 9. ⚡ 彩虹衝刺加速光環門
    for (const gate of this.boostGates) {
      if (gate.cooldown > 0) gate.cooldown -= dt;
      if (gate.cooldown <= 0 && Math.hypot(x - gate.cx, z - gate.cz) <= gate.radius) {
        gate.cooldown = 2.2;
        const faceYaw = Number.isFinite(cameraRig.characterFacingYaw) ? cameraRig.characterFacingYaw : cameraRig.yaw;
        cameraRig._impulseVx = Math.sin(faceYaw) * 10.0;
        cameraRig._impulseVz = Math.cos(faceYaw) * 10.0;
        showTip('⚡ 穿過加速光環門！極速衝刺前進！');
      }
    }

    // 10. 🚀 超級彈射斜坡跳台
    for (const pad of this.launchPads) {
      if (pad.cooldown > 0) pad.cooldown -= dt;
      if (pad.cooldown <= 0 && Math.hypot(x - pad.cx, z - pad.cz) <= pad.radius) {
        pad.cooldown = 1.5;
        cameraRig.triggerJump();
        if (typeof cameraRig.jumpVel === 'number') {
          cameraRig.jumpVel = Math.max(cameraRig.jumpVel, 10.5);
        }
        const faceYaw = Number.isFinite(cameraRig.characterFacingYaw) ? cameraRig.characterFacingYaw : cameraRig.yaw;
        cameraRig._impulseVx = Math.sin(faceYaw) * 11.5;
        cameraRig._impulseVz = Math.cos(faceYaw) * 11.5;
        showTip('🚀 超級彈射起飛！衝上雲霄！');
      }
    }

    // 11. 🎳 巨型保齡球瓶陣
    for (const pin of this.bowlingPins) {
      if (!pin.knocked) {
        const d = Math.hypot(pin.group.position.x - x, pin.group.position.z - z);
        if (d < 1.05 && d > 0.01) {
          pin.knocked = true;
          pin.resetTimer = 3.2;
          pin.vx = ((pin.group.position.x - x) / d) * 6.5;
          pin.vz = ((pin.group.position.z - z) / d) * 6.5;
          showTip('🎳 全倒 Strike！撞飛保齡球瓶！');
        }
      } else {
        pin.resetTimer -= dt;
        pin.group.position.x += pin.vx * dt;
        pin.group.position.z += pin.vz * dt;
        pin.group.rotation.x = THREE.MathUtils.lerp(pin.group.rotation.x, Math.PI / 2, 0.2);
        pin.vx *= Math.pow(0.18, dt);
        pin.vz *= Math.pow(0.18, dt);
        if (pin.resetTimer <= 0) {
          pin.knocked = false;
          pin.vx = 0;
          pin.vz = 0;
          pin.group.position.set(pin.homeX, pin.homeY, pin.homeZ);
          pin.group.rotation.set(0, 0, 0);
        }
      }
    }

    // 11B. 🎁 驚喜道具箱旋轉、撞開隨機發放超爽加速／大跳／金幣，8 秒自動重生
    const tSec = performance.now() * 0.0025;
    for (const box of this.mysteryBoxes) {
      if (box.cooldown > 0) {
        box.cooldown -= dt;
        if (box.cooldown <= 0) {
          box.mesh.visible = true;
          if (box.label) box.label.visible = true;
        }
        continue;
      }
      box.mesh.rotation.y += dt * 1.4;
      box.mesh.position.y = box.baseY + Math.sin(tSec + box.cx) * 0.14;
      if (Math.hypot(x - box.cx, z - box.cz) <= 1.25) {
        box.cooldown = 8.0;
        box.mesh.visible = false;
        if (box.label) box.label.visible = false;
        const roll = Math.floor(Math.random() * 3);
        if (roll === 0) {
          const faceYaw = Number.isFinite(cameraRig.characterFacingYaw) ? cameraRig.characterFacingYaw : cameraRig.yaw;
          cameraRig._impulseVx = Math.sin(faceYaw) * 12.0;
          cameraRig._impulseVz = Math.cos(faceYaw) * 12.0;
          hud?.showActivityToast?.('🎁 驚喜道具：極速衝刺加速！', 'day');
        } else if (roll === 1) {
          cameraRig.triggerJump();
          if (typeof cameraRig.jumpVel === 'number') cameraRig.jumpVel = Math.max(cameraRig.jumpVel, 11.2);
          hud?.showActivityToast?.('🎁 驚喜道具：超級火箭跳躍！', 'day');
        } else {
          hud?.showActivityToast?.('🎁 驚喜道具：獲得幸運金幣大禮包 +100！', 'day');
          const el = document.getElementById('game-coins-val');
          if (el) {
            const cur = parseInt(el.textContent || '0', 10) || 0;
            el.textContent = String(cur + 100);
          }
        }
      }
    }

    // 11C. ⭐ 漂浮旋轉金幣道具（走過去直接撿，10 秒自動重生）
    for (const coin of this.floatingCoins) {
      if (coin.cooldown > 0) {
        coin.cooldown -= dt;
        if (coin.cooldown <= 0) {
          coin.mesh.visible = true;
          if (coin.label) coin.label.visible = true;
        }
        continue;
      }
      coin.mesh.rotation.z += dt * 2.4;
      coin.mesh.position.y = coin.baseY + Math.sin(tSec * 1.2 + coin.cx) * 0.12;
      if (Math.hypot(x - coin.cx, z - coin.cz) <= 1.15) {
        coin.cooldown = 10.0;
        coin.mesh.visible = false;
        if (coin.label) coin.label.visible = false;
        showTip('⭐ 撿到戶外大金幣 +50！');
        const el = document.getElementById('game-coins-val');
        if (el) {
          const cur = parseInt(el.textContent || '0', 10) || 0;
          el.textContent = String(cur + 50);
        }
      }
    }

    // 12. 🪜 爬梯子／高台／🤸 走單槓／🏃 8 階階梯高程判定（逐幀勻速爬升，徹底消除瞬移！）
    const elev = this.resolveElevationWithKind(x, z, cameraRig.playerFootY, baseGroundY, dt, climbing);
    if (elev !== null) {
      if (elev.kind === 'ladder') {
        const curY = Number.isFinite(this._climbY) ? this._climbY : cameraRig.playerFootY;
        const maxStep = Math.max(0.015, dt * 1.9);
        const nextY = climbing ? Math.min(elev.maxY, curY + maxStep) : curY;
        this._climbY = Math.max(elev.minY, Math.min(elev.maxY, nextY));
        cameraRig.playerFootY = this._climbY;
        cameraRig.isGrounded = true;
        cameraRig.verticalVelocity = 0;
        if (climbing) {
          showTip('🪜 一格一格往上爬梯子中！');
        }
      } else {
        this._climbY = null;
        // 階梯／平台／單槓改由 platformHeightResolver 與平滑步進處理，單幀最大抬升 0.14m 絕不瞬移
        const diff = elev.y - cameraRig.playerFootY;
        const step = THREE.MathUtils.clamp(diff, -0.18, 0.14);
        cameraRig.playerFootY += step;
        cameraRig.isGrounded = true;
        cameraRig.verticalVelocity = 0;
        if (elev.kind === 'bar') {
          showTip('🤸 正在高空走單槓！平衡感滿分！');
        }
      }
    } else {
      this._climbY = null;
    }
  }

  /**
   * 提供給 CameraRig.platformHeightResolver 查詢的額外支撐高度（防止重力每幀把梯子／高台／單槓上的角色拉回地面造成瞬移！）
   */
  getPlatformExtraY(x, z, currentFootY, baseGroundY) {
    if (!this.group.visible) return 0;
    for (const l of this.ladders) {
      if (x >= l.minX && x <= l.maxX && z >= l.minZ && z <= l.maxZ) {
        const y = Number.isFinite(this._climbY) ? this._climbY : Math.max(l.minY, Math.min(l.maxY, currentFootY));
        return Math.max(0, y - baseGroundY);
      }
    }
    for (const p of this.platforms) {
      if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) {
        return Math.max(0, p.topY - baseGroundY);
      }
    }
    for (const b of this.bars) {
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
        return Math.max(0, b.topY - baseGroundY);
      }
    }
    for (let i = this.stairs.length - 1; i >= 0; i -= 1) {
      const s = this.stairs[i];
      if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
        return Math.max(0, s.topY - baseGroundY);
      }
    }
    return 0;
  }

  resolveElevationWithKind(x, z, curY, baseGroundY, dt, isClimbingInput) {
    if (!this.group.visible) return null;

    for (const l of this.ladders) {
      if (x >= l.minX && x <= l.maxX && z >= l.minZ && z <= l.maxZ) {
        return { y: curY, minY: l.minY, maxY: l.maxY, kind: 'ladder' };
      }
    }

    for (const p of this.platforms) {
      if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) {
        return { y: p.topY, kind: 'platform' };
      }
    }

    for (const b of this.bars) {
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
        return { y: b.topY, kind: 'bar' };
      }
    }

    for (let i = this.stairs.length - 1; i >= 0; i -= 1) {
      const s = this.stairs[i];
      if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
        return { y: s.topY, kind: 'stairs' };
      }
    }

    return null;
  }

  resolveElevation(x, z, curY, baseGroundY, dt, isClimbingInput) {
    const res = this.resolveElevationWithKind(x, z, curY, baseGroundY, dt, isClimbingInput);
    return res ? res.y : null;
  }
}
