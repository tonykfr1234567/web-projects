import * as THREE from 'three';
import { VIEW_MODES } from './constants.js';

/**
 * 🕊️ 和平相處 × ⚔️ 全園區大亂鬥 × 🔴⚪ 紅白對決系統（v14.0 主動混戰＋補血包＋淘汰傳送 1F 版）
 * - 移除披風，改以清晰頭頂隊伍標記＋人名＋即時 HP 血條辨識
 * - 紅白對決：紅隊與白隊 AI 主動互相追打；大亂鬥：全場所有人主動混戰
 * - 5F 辦公室隨機生成旋轉 3D 補血包（🏥），玩家與同仁皆可撿取補血
 * - 血條清零者自動淘汰傳送到 1F 戶外，左上角即時更新「辦公室目前剩餘人數」
 * - 玩家血量歸零自動傳送 1F 戶外；重新進入 5F 辦公室即自動恢復滿血繼續戰鬥
 */
export class TeamBattleSystem {
  constructor(scene) {
    this.scene = scene;
    this.mode = 'peace'; // 'peace' | 'brawl' | 'redwhite'
    this.playerTeam = 'red';
    this.playerHp = 100;
    this.playerMaxHp = 100;
    this.playerKo = 0;
    this.playerEliminated = false;

    this._agentData = new Map(); // agent -> { name, team, hp, maxHp, alive, attackCd, label, weaponMesh, weaponName }
    this._maxActiveLabels = 14;
    this._weaponPoolDefs = [
      { id: 'pot_lid', name: '不鏽鋼鍋蓋' },
      { id: 'spatula', name: '炒菜鍋鏟' },
      { id: 'frying_pan', name: '平底鍋' },
      { id: 'keyboard', name: '機械鍵盤' },
      { id: 'broom', name: '掃把' },
      { id: 'umbrella', name: '雨傘' },
      { id: 'baguette', name: '法國長棍' },
      { id: 'foam_bat', name: '泡棉球棒' },
    ];
    this._medkits = []; // { mesh, x, z, active, respawnTimer }
    this._medkitGroup = new THREE.Group();
    this._medkitGroup.name = 'BattleMedkitGroup';
    this._medkitGroup.visible = false;
    this.scene?.add(this._medkitGroup);

    this._aiTickAccum = 0;
    this._lastPlayerHitAt = 0;
    this._lastMode = VIEW_MODES.WALK;
    this._onAliveCountChange = null;

    this._buildMedkitPool();
  }

  _buildMedkitPool() {
    // 預先建立 6 個 5F 室內安全點位的 3D 十字補血包（皆停用 raycast 防卡死）
    const spots = [
      [0.8, -1.2],
      [-5.2, -2.5],
      [6.4, -2.0],
      [-12.0, -3.5],
      [12.5, -1.5],
      [-2.5, 4.5],
    ];
    const boxGeo = new THREE.BoxGeometry(0.42, 0.3, 0.42);
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const crossHGeo = new THREE.BoxGeometry(0.28, 0.08, 0.08);
    const crossVGeo = new THREE.BoxGeometry(0.08, 0.08, 0.28);
    const redMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    for (const [x, z] of spots) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(boxGeo, whiteMat);
      body.raycast = () => {};
      const ch = new THREE.Mesh(crossHGeo, redMat);
      ch.position.y = 0.16;
      ch.raycast = () => {};
      const cv = new THREE.Mesh(crossVGeo, redMat);
      cv.position.y = 0.16;
      cv.raycast = () => {};
      g.add(body, ch, cv);
      g.position.set(x, 0.45, z);
      g.visible = false;
      this._medkitGroup.add(g);
      this._medkits.push({ mesh: g, x, z, active: false, respawnTimer: 0 });
    }
  }

  _createLabelSprite(name, team, hp, maxHp) {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);
    const tex = new THREE.CanvasTexture(canvas);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.25, 0.38, 1);
    sprite.renderOrder = 20;
    // 徹底停用 Raycaster，杜絕 THREE.Sprite 未設 camera 導致 matrixWorld 報錯凍結
    sprite.raycast = () => {};
    const rec = { canvas, ctx, tex, sprite };
    this._redrawLabel(rec, name, team, hp, maxHp);
    return rec;
  }

  _redrawLabel(rec, name, team, hp, maxHp) {
    if (!rec) return;
    const { ctx, tex } = rec;
    const w = 160;
    const h = 48;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = team === 'red'
      ? 'rgba(153, 27, 27, 0.88)'
      : team === 'white'
        ? 'rgba(51, 65, 85, 0.88)'
        : 'rgba(15, 23, 42, 0.86)';
    ctx.fillRect(4, 4, w - 8, h - 8);
    ctx.lineWidth = 2;
    ctx.strokeStyle = team === 'red' ? '#f87171' : team === 'white' ? '#f8fafc' : '#fbbf24';
    ctx.strokeRect(4, 4, w - 8, h - 8);

    const prefix = team === 'red' ? '🔴 ' : team === 'white' ? '⚪ ' : '⚔️ ';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px "Microsoft JhengHei", "PingFang TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${prefix}${name}`, w / 2, 16);

    const barX = 14;
    const barY = 30;
    const barW = w - 28;
    const barH = 9;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(barX, barY, barW, barH);
    const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(barX, barY, Math.round(barW * ratio), barH);

    tex.needsUpdate = true;
  }

  _createRandomWeaponMesh(idx) {
    const def = this._weaponPoolDefs[idx % this._weaponPoolDefs.length];
    const g = new THREE.Group();
    g.name = `BattleWeapon_${def.id}`;
    const steelMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1 });
    const darkMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
    const woodMat = new THREE.MeshBasicMaterial({ color: 0xb45309 });

    if (def.id === 'pot_lid') {
      // 🛡️ 不鏽鋼鍋蓋（圓盤＋蓋鈕）
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.30, 0.04, 14), steelMat);
      lid.rotation.x = Math.PI / 2;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), darkMat);
      knob.position.z = 0.04;
      g.add(lid, knob);
    } else if (def.id === 'spatula') {
      // 🥄 炒菜鍋鏟（長柄＋鏟面）
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.04), woodMat);
      handle.position.y = 0.16;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.02), steelMat);
      blade.position.y = 0.44;
      g.add(handle, blade);
    } else if (def.id === 'frying_pan') {
      // 🍳 平底鍋
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.05), darkMat);
      handle.position.y = 0.12;
      const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.06, 14), darkMat);
      pan.rotation.x = Math.PI / 2;
      pan.position.y = 0.44;
      g.add(handle, pan);
    } else if (def.id === 'keyboard') {
      // ⌨️ 機械鍵盤
      const kb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.05), darkMat);
      kb.position.y = 0.22;
      const keys = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.12, 0.06), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      keys.position.y = 0.22;
      g.add(kb, keys);
    } else if (def.id === 'broom') {
      // 🧹 辦公室掃把
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 8), woodMat);
      stick.position.y = 0.35;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.08), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
      head.position.y = 0.78;
      g.add(stick, head);
    } else if (def.id === 'umbrella') {
      // ☂️ 彩色雨傘
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 8), darkMat);
      shaft.position.y = 0.32;
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 10), new THREE.MeshBasicMaterial({ color: 0xec4899 }));
      canopy.position.y = 0.68;
      g.add(shaft, canopy);
    } else if (def.id === 'baguette') {
      // 🥖 法國長棍麵包
      const bread = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.52, 4, 8), new THREE.MeshBasicMaterial({ color: 0xd97706 }));
      bread.position.y = 0.32;
      g.add(bread);
    } else {
      // 🏏 泡棉棒球棍
      const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.03, 0.68, 10), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
      bat.position.y = 0.32;
      g.add(bat);
    }

    g.traverse((obj) => {
      if (obj.isMesh) obj.raycast = () => {};
    });
    // 固定在角色右手前方舉起位置
    g.position.set(0.36, 0.92, 0.28);
    g.rotation.set(0.45, 0, -0.18);
    return { mesh: g, name: def.name };
  }

  _syncPlayerHeartsUI(hud, campusGame = null) {
    const hearts = Math.max(0, Math.min(5, Math.ceil((this.playerHp / this.playerMaxHp) * 5)));
    // 關鍵修復：同步寫回 campusGame.hearts，避免 CampusGameSystem 每幀把愛心蓋回 5 顆滿血！
    if (campusGame) {
      if (typeof campusGame.hearts === 'number') campusGame.hearts = hearts;
      if (typeof campusGame.playerHearts === 'number') campusGame.playerHearts = hearts;
    }
    const el = document.getElementById('game-hearts-val');
    if (el) {
      el.textContent = '❤️'.repeat(hearts) + '🤍'.repeat(5 - hearts);
    }
    return hearts;
  }

  getAliveSummary() {
    let total = this.playerEliminated ? 0 : 1;
    let red = !this.playerEliminated && this.playerTeam === 'red' ? 1 : 0;
    let white = !this.playerEliminated && this.playerTeam === 'white' ? 1 : 0;
    for (const [, info] of this._agentData.entries()) {
      if (!info.alive) continue;
      total += 1;
      if (info.team === 'red') red += 1;
      else if (info.team === 'white') white += 1;
    }
    return { total, red, white, mode: this.mode };
  }

  _emitAliveSummary() {
    this._onAliveCountChange?.(this.getAliveSummary());
  }

  setMode(nextMode, peopleSystem, playerAvatar, hud, playerState = null, campusGame = null) {
    const target = ['peace', 'brawl', 'redwhite'].includes(nextMode) ? nextMode : 'peace';
    this.clear();
    this.mode = target;
    this.playerHp = this.playerMaxHp;
    this.playerEliminated = false;
    this.playerKo = 0;
    this.playerTeam = 'red';
    this._syncPlayerHeartsUI(hud, campusGame);

    if (target === 'peace') {
      this._medkitGroup.visible = false;
      this._emitAliveSummary();
      hud?.showActivityToast?.('🕊️ 已切換至「和平相處」模式，全員恢復滿血自由逛園區！', 'day');
      return this.mode;
    }

    const px = playerState?.x ?? 0;
    const pz = playerState?.z ?? 0;
    // 僅針對 5F 辦公室同仁開打（淘汰者會被自動傳送離開 5F 辦公室至 1F）
    const officeAgents = (peopleSystem?.agents || []).filter((ag) => ag?.group);
    const floorY = peopleSystem?.floorY ?? 0;

    // 啟動補血包在 5F 隨機出現
    this._medkitGroup.visible = true;
    this._medkits.forEach((mk, i) => {
      mk.active = i < 4; // 同時場上出現 4 個補血包，其餘輪替
      mk.respawnTimer = mk.active ? 0 : 4 + i * 2;
      mk.mesh.position.set(mk.x, floorY + 0.42, mk.z);
      mk.mesh.visible = mk.active;
    });

    const sorted = officeAgents
      .map((ag, idx) => ({
        ag,
        idx,
        dist: Math.hypot((ag.group.position.x || 0) - px, (ag.group.position.z || 0) - pz),
      }))
      .sort((a, b) => a.dist - b.dist);

    sorted.forEach(({ ag, idx }, rank) => {
      const team = target === 'redwhite' ? (idx % 2 === 0 ? 'red' : 'white') : 'ffa';
      const name = ag.spec?.name || '夥伴';
      const maxHp = 100;
      const origVisible = ag.group.visible;
      ag.group.visible = true;

      let label = null;
      let weapon = null;
      try {
        weapon = this._createRandomWeaponMesh(idx);
        ag.group.add(weapon.mesh);
      } catch {}
      if (rank < this._maxActiveLabels) {
        try {
          label = this._createLabelSprite(name, team, maxHp, maxHp);
          label.sprite.position.set(0, 2.08, 0);
          ag.group.add(label.sprite);
        } catch {}
      }

      ag._battleOverride = true;
      this._agentData.set(ag, {
        name,
        team,
        hp: maxHp,
        maxHp,
        alive: true,
        attackCd: 0.25 + Math.random() * 0.8,
        swingTimer: 0,
        runPhase: Math.random() * Math.PI * 2,
        label,
        weaponMesh: weapon?.mesh || null,
        weaponName: weapon?.name || '泡棉武器',
        origVisible,
      });
    });

    this._emitAliveSummary();
    if (target === 'redwhite') {
      hud?.showActivityToast?.('🔴⚪ 紅白對決開打！紅隊與白隊已全面開戰，注意閃避並撿補血包！', 'day');
    } else {
      hud?.showActivityToast?.('⚔️ 辦公室大亂鬥開打！全員混戰，血量歸零將被傳送至 1F！', 'day');
    }
    return this.mode;
  }

  /**
   * 玩家重新進入 5F 辦公室時，自動恢復滿血繼續戰鬥
   */
  _checkPlayerReenterOffice(cameraRig, hud, campusGame) {
    const curMode = cameraRig.mode;
    if (this._lastMode === VIEW_MODES.STREET_1F && curMode === VIEW_MODES.WALK) {
      if (this.mode !== 'peace' && (this.playerEliminated || this.playerHp < this.playerMaxHp)) {
        this.playerHp = this.playerMaxHp;
        this.playerEliminated = false;
        this._syncPlayerHeartsUI(hud, campusGame);
        this._emitAliveSummary();
        hud?.showActivityToast?.('❤️ 已重新進入 5F 辦公室！生命值恢復滿血，繼續戰鬥！', 'day');
      }
    }
    this._lastMode = curMode;
  }

  _eliminateAgent(ag, info, hud, byPlayer = false, campusGame = null) {
    if (!info.alive) return;
    info.alive = false;
    info.hp = 0;
    // 自動傳送離開 5F 辦公室（到 1F 休養）
    if (ag.group) ag.group.visible = false;
    if (info.label?.sprite) info.label.sprite.visible = false;
    if (byPlayer) {
      this.playerKo += 1;
      campusGame?.addCoins?.(25);
      hud?.showActivityToast?.(`💥 擊倒 ${info.name}（已傳送至 1F！+25 金幣）`, 'day');
    }
    this._emitAliveSummary();
  }

  _damagePlayer(amount, cameraRig, hud, campusGame) {
    if (this.playerEliminated || cameraRig.mode !== VIEW_MODES.WALK) return;
    const now = performance.now();
    if (now - this._lastPlayerHitAt < 900) return; // 玩家受擊短暫無敵保護（0.9秒），避免瞬間被圍毆秒殺
    this._lastPlayerHitAt = now;

    // 每次受擊剛好扣 1 顆愛心（20 HP），畫面愛心與真實血量 100% 一致
    this.playerHp = Math.max(0, this.playerHp - 20);
    const remainHearts = this._syncPlayerHeartsUI(hud, campusGame);

    if (remainHearts <= 0 || this.playerHp <= 0) {
      this.playerHp = 0;
      this.playerEliminated = true;
      this._syncPlayerHeartsUI(hud, campusGame);
      this._emitAliveSummary();
      hud?.showActivityToast?.('💥 5 顆愛心已全數歸零！自動傳送到 1F 戶外，重新進入 5F 辦公室即可滿血再戰！', 'day');
      cameraRig.setMode(VIEW_MODES.STREET_1F);
    } else {
      hud?.showActivityToast?.(`💢 遭到攻擊！剩餘 ${remainHearts} 顆愛心（快撿 🏥 補血包！）`, 'day');
    }
  }

  /**
   * 每幀更新：AI 主動互打、補血包旋轉與撿取、重進 5F 恢復滿血
   */
  update(dt, cameraRig, peopleSystem, campusGame, hud) {
    this._checkPlayerReenterOffice(cameraRig, hud, campusGame);
    if (this.mode === 'peace') return;

    // 每幀確保左上角愛心數與真實血量同步，絕不被其他系統蓋回滿血
    this._syncPlayerHeartsUI(hud, campusGame);

    const inOffice = cameraRig.mode === VIEW_MODES.WALK;
    this._medkitGroup.visible = inOffice;
    if (!inOffice) return;

    const ps = cameraRig.getPlayerState();
    const px = ps.x;
    const pz = ps.z;

    // 1. 補血包旋轉動畫與玩家／AI 撿取判定
    const t = performance.now() * 0.0025;
    for (const mk of this._medkits) {
      if (!mk.active) {
        mk.respawnTimer -= dt;
        if (mk.respawnTimer <= 0) {
          mk.active = true;
          mk.mesh.visible = true;
        }
        continue;
      }
      mk.mesh.rotation.y += dt * 1.8;
      mk.mesh.position.y = (peopleSystem?.floorY ?? 0) + 0.42 + Math.sin(t + mk.x) * 0.08;

      // 玩家撿取補血包
      if (!this.playerEliminated && this.playerHp < this.playerMaxHp && Math.hypot(px - mk.x, pz - mk.z) <= 1.35) {
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 40);
        this._syncPlayerHeartsUI(hud, campusGame);
        mk.active = false;
        mk.mesh.visible = false;
        mk.respawnTimer = 8.0;
        hud?.showActivityToast?.('🏥 撿到補血包！恢復 +2 顆愛心生命值！', 'day');
      }
    }

    // 2. 每幀平滑更新所有存活同仁的武器揮舞動畫與追擊移動（徹底擺脫座位束縛）
    const floorY = peopleSystem?.floorY ?? 0;
    const aliveEntries = [];
    for (const [ag, info] of this._agentData.entries()) {
      if (info.alive && ag.group?.visible) {
        aliveEntries.push([ag, info]);
        if (info.swingTimer > 0) {
          info.swingTimer = Math.max(0, info.swingTimer - dt);
          const sp = 1 - info.swingTimer / 0.42; // 0 -> 1
          const swingArc = Math.sin(sp * Math.PI);
          if (info.weaponMesh) {
            info.weaponMesh.rotation.x = 0.45 + swingArc * 1.75;
            info.weaponMesh.rotation.z = -0.18 - swingArc * 0.55;
          }
          if (ag.rig?.rightArm?.shoulderPivot) {
            ag.rig.rightArm.shoulderPivot.rotation.x = -0.5 - swingArc * 1.85;
          }
          ag.group.position.y = floorY + swingArc * 0.14;
        } else {
          if (info.weaponMesh) {
            info.weaponMesh.rotation.x = 0.45;
            info.weaponMesh.rotation.z = -0.18;
          }
          ag.group.position.y = floorY;
        }
      }
    }

    // 每 0.05 秒更新全場 69 人主動找對手追擊與揮武器打人（流暢又省 CPU）
    this._aiTickAccum += dt;
    if (this._aiTickAccum < 0.05) return;
    const stepDt = this._aiTickAccum;
    this._aiTickAccum = 0;

    // 動態確保離主角最近的 14 位存活同仁有血條標籤
    const nearSorted = aliveEntries
      .map(([ag, info]) => ({
        ag,
        info,
        dist: Math.hypot(ag.group.position.x - px, ag.group.position.z - pz),
      }))
      .sort((a, b) => a.dist - b.dist);

    nearSorted.forEach(({ ag, info }, idx) => {
      if (idx < this._maxActiveLabels) {
        if (!info.label) {
          try {
            info.label = this._createLabelSprite(info.name, info.team, info.hp, info.maxHp);
            info.label.sprite.position.set(0, 2.08, 0);
            ag.group.add(info.label.sprite);
          } catch {}
        } else {
          info.label.sprite.visible = true;
        }
      } else if (info.label?.sprite) {
        info.label.sprite.visible = false;
      }
    });

    // 全體存活同仁主動全場搜尋最近敵人、奔跑追擊並揮舞武器打人
    for (let i = 0; i < aliveEntries.length; i += 1) {
      const [ag, info] = aliveEntries[i];
      if (!info.alive) continue;
      info.attackCd = Math.max(0, info.attackCd - stepDt);
      const ax = ag.group.position.x;
      const az = ag.group.position.z;

      // 受傷同仁路過補血包自動補血
      if (info.hp < info.maxHp * 0.75) {
        for (const mk of this._medkits) {
          if (mk.active && Math.hypot(ax - mk.x, az - mk.z) <= 1.35) {
            info.hp = Math.min(info.maxHp, info.hp + 45);
            mk.active = false;
            mk.mesh.visible = false;
            mk.respawnTimer = 8.0;
            this._redrawLabel(info.label, info.name, info.team, info.hp, info.maxHp);
            break;
          }
        }
      }

      // 全樓層搜尋最近敵對目標（不設短距離死角，確保所有人都能找到對手開打！）
      let targetX = null;
      let targetZ = null;
      let targetAgent = null;
      let targetInfo = null;
      let targetIsPlayer = false;
      let bestDist = 999.0;

      const canHitPlayer = !this.playerEliminated && (this.mode === 'brawl' || info.team !== this.playerTeam);
      if (canHitPlayer) {
        const dp = Math.hypot(px - ax, pz - az);
        if (dp < bestDist) {
          bestDist = dp;
          targetX = px;
          targetZ = pz;
          targetIsPlayer = true;
        }
      }

      for (let j = 0; j < aliveEntries.length; j += 1) {
        if (i === j) continue;
        const [otherAg, otherInfo] = aliveEntries[j];
        if (!otherInfo.alive) continue;
        if (this.mode === 'redwhite' && info.team === otherInfo.team) continue;
        const d = Math.hypot(otherAg.group.position.x - ax, otherAg.group.position.z - az);
        if (d < bestDist) {
          bestDist = d;
          targetX = otherAg.group.position.x;
          targetZ = otherAg.group.position.z;
          targetAgent = otherAg;
          targetInfo = otherInfo;
          targetIsPlayer = false;
        }
      }

      if (targetX === null) continue;

      const dx = targetX - ax;
      const dz = targetZ - az;
      ag.group.rotation.y = Math.atan2(dx, dz);

      if (bestDist > 1.55) {
        const moveStep = Math.min(bestDist - 1.25, stepDt * 2.35);
        ag.group.position.x += (dx / bestDist) * moveStep;
        ag.group.position.z += (dz / bestDist) * moveStep;
        // 奔跑邁步擺腿動畫
        info.runPhase += stepDt * 12;
        const legSwing = Math.sin(info.runPhase) * 0.55;
        if (ag.rig?.leftLeg?.hipPivot) ag.rig.leftLeg.hipPivot.rotation.x = legSwing;
        if (ag.rig?.rightLeg?.hipPivot) ag.rig.rightLeg.hipPivot.rotation.x = -legSwing;
        if (ag.rig?.leftArm?.shoulderPivot) ag.rig.leftArm.shoulderPivot.rotation.x = -legSwing * 0.7;
      } else if (info.attackCd <= 0) {
        // 進入近戰距離：全力揮舞手中武器（鍋蓋／鍋鏟／平底鍋／鍵盤等）打人！
        info.attackCd = 0.85 + Math.random() * 0.55;
        info.swingTimer = 0.42;
        const dmg = 16 + Math.floor(Math.random() * 12);

        if (targetIsPlayer) {
          this._damagePlayer(dmg, cameraRig, hud, campusGame);
        } else if (targetAgent && targetInfo?.alive) {
          targetInfo.hp = Math.max(0, targetInfo.hp - dmg);
          if (targetInfo.hp <= 0) {
            this._eliminateAgent(targetAgent, targetInfo, hud, false, campusGame);
          } else {
            this._redrawLabel(targetInfo.label, targetInfo.name, targetInfo.team, targetInfo.hp, targetInfo.maxHp);
          }
        }
      }
    }
  }

  handlePlayerSlash(playerState, damage, campusGame, hud) {
    if (this.mode === 'peace' || this.playerEliminated) return 0;
    const px = playerState.x;
    const pz = playerState.z;
    let hits = 0;

    for (const [ag, info] of this._agentData.entries()) {
      if (!info.alive || !ag.group?.visible) continue;
      if (this.mode === 'redwhite' && info.team === this.playerTeam) continue;
      const ax = ag.group.position.x;
      const az = ag.group.position.z;
      if (Math.hypot(ax - px, az - pz) <= 2.85) {
        hits += 1;
        info.hp = Math.max(0, info.hp - damage);
        if (!info.label) {
          try {
            info.label = this._createLabelSprite(info.name, info.team, info.hp, info.maxHp);
            info.label.sprite.position.set(0, 2.08, 0);
            ag.group.add(info.label.sprite);
          } catch {}
        }
        if (info.hp <= 0) {
          this._eliminateAgent(ag, info, hud, true, campusGame);
        } else {
          this._redrawLabel(info.label, info.name, info.team, info.hp, info.maxHp);
        }
      }
    }
    return hits;
  }

  clear() {
    for (const [ag, info] of this._agentData.entries()) {
      if (ag) ag._battleOverride = false;
      if (ag?.group) ag.group.visible = true;
      if (info.weaponMesh && info.weaponMesh.parent) info.weaponMesh.parent.remove(info.weaponMesh);
      if (info.label?.sprite && info.label.sprite.parent) info.label.sprite.parent.remove(info.label.sprite);
      info.label?.tex?.dispose?.();
      info.label?.sprite?.material?.dispose?.();
    }
    this._agentData.clear();
    for (const mk of this._medkits) {
      mk.active = false;
      mk.mesh.visible = false;
    }
    this._medkitGroup.visible = false;
  }
}
