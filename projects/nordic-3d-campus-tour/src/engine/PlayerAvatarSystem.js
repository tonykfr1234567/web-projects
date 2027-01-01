import * as THREE from 'three';
import { CHARACTER_STYLES, VIEW_MODES, detectTouchDevice } from './constants.js';
import {
  HEART_CLAY_PALETTE,
  buildHeartIslandRig,
  buildHeartIslandSharedGeometries,
  getHeartIslandDeptBadge,
} from './HeartIslandBuilder.js';

const GOOGLE_PROFILE_STORAGE_KEY = 'nordic_v10_google_profile';

export const AVATAR_EMOTES = [
  {
    id: 'kpop_gangnam',
    label: '江南騎馬舞',
    fullLabel: '🐴 江南騎馬舞',
    icon: '🐴',
    isDance: true,
    bpm: 132,
    loop: true,
  },
  {
    id: 'kpop_apt',
    label: 'APT. 交叉手舞',
    fullLabel: '⚡ APT. 交叉手節奏舞',
    icon: '⚡',
    isDance: true,
    bpm: 148,
    loop: true,
  },
  {
    id: 'kpop_idol',
    label: '偶像活力舞',
    fullLabel: '✨ 偶像活力舞',
    icon: '✨',
    isDance: true,
    bpm: 124,
    loop: true,
  },
  {
    id: 'backflip',
    label: '360° 後空翻',
    fullLabel: '🤸 麥塊 360° 後空翻',
    icon: '🤸',
    isDance: false,
    bpm: 120,
    loop: false,
    duration: 0.88,
  },
  {
    id: 'wave_heart',
    label: '揮手比愛心',
    fullLabel: '👋 熱情揮手比愛心',
    icon: '👋',
    isDance: false,
    bpm: 116,
    loop: true,
  },
  {
    id: 'victory_spin',
    label: '勝利旋轉歡呼',
    fullLabel: '🏆 勝利旋轉歡呼',
    icon: '🏆',
    isDance: false,
    bpm: 128,
    loop: true,
  },
];

const EMOTE_MAP = new Map(AVATAR_EMOTES.map((e) => [e.id, e]));

// 陽光活潑的小朋友／外部訪客預設配色池
const ADVENTURER_TOPS = ['hoodieOlive', 'flannelRust', 'flannelBlue', 'pmMistBlue', 'hoodieSage', 'pmVestCharcoal'];
const ADVENTURER_BOTTOMS = ['jeans', 'shortsNavy', 'shortsKhaki', 'navy', 'charcoal'];
const ADVENTURER_HAIRS_M = ['curly_short', 'messy_spikes', 'bedhead_shaggy', 'middle_part'];
const ADVENTURER_HAIRS_F = ['high_ponytail', 'messy_bun', 'bob_cut', 'wavy_long'];

function hashStringFNV1a(str) {
  let h = 0x811c9dc5;
  const s = String(str || 'adventurer');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function normalizeAngleDelta(from, to) {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function adjustHexColor(hex, factor = 1.0) {
  const c = new THREE.Color(hex);
  c.r = Math.min(1, Math.max(0, c.r * factor));
  c.g = Math.min(1, Math.max(0, c.g * factor));
  c.b = Math.min(1, Math.max(0, c.b * factor));
  return `#${c.getHexString()}`;
}

/**
 * 建立 64×64 像素風臉部 CanvasTexture（無頭 Node.js 測試環境自動回退純色 DataTexture）
 */
function createMinecraftFaceTexture(spec, skinHex, hairHex) {
  if (typeof document === 'undefined') {
    const data = new Uint8Array([242, 200, 167, 255]);
    const tex = new THREE.DataTexture(data, 1, 1);
    tex.needsUpdate = true;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  // 1. 基礎像素膚色＋微立體像素陰影邊框
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = adjustHexColor(skinHex, 0.93);
  ctx.fillRect(0, 0, 64, 6);
  ctx.fillRect(0, 56, 64, 8);
  ctx.fillRect(0, 0, 4, 64);
  ctx.fillRect(60, 0, 4, 64);

  // 2. 像素眉毛
  const isFemale = spec.gender === 'f';
  ctx.fillStyle = hairHex;
  ctx.fillRect(10, isFemale ? 20 : 19, 14, isFemale ? 3 : 4);
  ctx.fillRect(40, isFemale ? 20 : 19, 14, isFemale ? 3 : 4);

  // 3. 明亮麥塊像素大眼睛（眼白＋深邃瞳色＋晶亮高光像素點）
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(10, 26, 14, 10);
  ctx.fillRect(40, 26, 14, 10);

  const irisColor = isFemale ? '#2b3b55' : '#232020';
  ctx.fillStyle = irisColor;
  ctx.fillRect(15, 26, 9, 10);
  ctx.fillRect(40, 26, 9, 10);

  // 晶亮眼神高光
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(19, 27, 4, 4);
  ctx.fillRect(44, 27, 4, 4);

  if (isFemale) {
    // 女生微翹像素眼睫毛
    ctx.fillStyle = '#1b1616';
    ctx.fillRect(8, 25, 3, 3);
    ctx.fillRect(53, 25, 3, 3);
  }

  // 4. 溫暖腮紅像素塊
  ctx.fillStyle = isFemale ? 'rgba(245, 132, 156, 0.72)' : 'rgba(236, 148, 136, 0.45)';
  ctx.fillRect(7, 38, 9, 5);
  ctx.fillRect(48, 38, 9, 5);

  // 5. 像素鼻影與陽光微笑嘴角
  ctx.fillStyle = adjustHexColor(skinHex, 0.84);
  ctx.fillRect(30, 35, 4, 4);

  if (!isFemale && spec.face?.facialHair && spec.face.facialHair !== 'none') {
    ctx.fillStyle = 'rgba(45, 38, 35, 0.24)';
    ctx.fillRect(20, 44, 24, 12);
  }

  ctx.fillStyle = isFemale ? '#c85a68' : '#7a3e32';
  ctx.fillRect(24, 47, 16, 4);
  ctx.fillRect(21, 44, 4, 4);
  ctx.fillRect(39, 44, 4, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 建立 64×64 像素風上衣正面貼圖（呈現帽 T 抽繩口袋、西裝領帶或背心圓章）
 */
function createMinecraftTorsoTexture(spec, topHexInt) {
  if (typeof document === 'undefined') {
    const data = new Uint8Array([90, 120, 150, 255]);
    const tex = new THREE.DataTexture(data, 1, 1);
    tex.needsUpdate = true;
    return tex;
  }
  const baseHex = `#${new THREE.Color(topHexInt).getHexString()}`;
  const darkHex = adjustHexColor(baseHex, 0.82);
  const lightHex = adjustHexColor(baseHex, 1.14);

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 64, 64);

  // 像素布料邊緣層次與下擺羅紋
  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 56, 64, 8);
  ctx.fillRect(0, 0, 4, 64);
  ctx.fillRect(60, 0, 4, 64);

  const dress = String(spec.dress || '');
  const isFormal = dress.startsWith('formal_');
  const isVest = dress.includes('vest');
  const isHoodie = dress.includes('hoodie') || String(spec.top || '').startsWith('hoodie');

  if (isFormal) {
    // 白襯衫 V 領＋像素領帶＋胸前口袋巾
    ctx.fillStyle = '#f8f5ef';
    ctx.fillRect(22, 0, 20, 28);
    ctx.fillStyle = '#d95338';
    ctx.fillRect(29, 4, 6, 30);
    ctx.fillStyle = darkHex;
    ctx.fillRect(18, 0, 5, 32);
    ctx.fillRect(41, 0, 5, 32);
    ctx.fillStyle = '#38a898';
    ctx.fillRect(45, 16, 8, 5);
  } else if (isVest) {
    // 白襯衫底＋開襟背心＋圓形像素胸章
    ctx.fillStyle = '#f8f5ef';
    ctx.fillRect(25, 0, 14, 56);
    ctx.fillStyle = '#f0a83a';
    ctx.fillRect(43, 14, 9, 9);
  } else if (isHoodie) {
    // 經典工程師帽 T：領口陰影、雙白像素抽繩、袋鼠大口袋
    ctx.fillStyle = darkHex;
    ctx.fillRect(18, 0, 28, 7);
    ctx.fillRect(12, 36, 40, 18);
    ctx.fillStyle = lightHex;
    ctx.fillRect(14, 36, 36, 3);
    ctx.fillStyle = '#f5f2eb';
    ctx.fillRect(23, 5, 4, 20);
    ctx.fillRect(37, 5, 4, 20);
  } else {
    // 活力休閒上衣：亮色像素領口與能量方塊胸章
    ctx.fillStyle = '#f7f4ec';
    ctx.fillRect(22, 0, 20, 6);
    ctx.fillStyle = '#3be8e0';
    ctx.fillRect(25, 16, 14, 14);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(29, 20, 6, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 玩家專屬 3D 全身角色系統（v10.0）
 * - 支援 Google 帳號智慧連動（動態比對員工名冊，或為小朋友／外部帳號雜湊生成鮮明麥塊冒險家）
 * - 支援三種風格即時切換：'minecraft'（麥塊方塊人）、'heart_island'（政策島黏土公仔）、'acnh'（動森 Q 版）
 * - 內建 7 款體素裝備掛載（木泡棉劍、鑽石泡棉神劍、煙火魔杖、閃電加速靴、史萊姆彈簧靴、黃金皇冠、K-Pop 霓虹舞台）
 * - 內建跳躍、麥塊經典蹲下潛行、揮劍斬擊與 6 款招牌動作／韓國舞曲全身動畫
 */
export class PlayerAvatarSystem {
  constructor(scene, roster = [], options = {}) {
    this.scene = scene;
    this.roster = Array.isArray(roster) ? roster : [];
    this.isTouch = options.isTouch ?? detectTouchDevice();
    this.onMaterialsChanged = options.onMaterialsChanged || null;
    this.onProfileChange = options.onProfileChange || null;
    this.onEmoteChange = options.onEmoteChange || null;

    this.avatarStyle = Object.values(CHARACTER_STYLES).includes(options.initialStyle)
      ? options.initialStyle
      : CHARACTER_STYLES.MINECRAFT;

    this.root = new THREE.Group();
    this.root.name = 'PlayerAvatarSystemRoot';
    this.root.visible = false; // 預設 1P 隱藏，切至 3P / Selfie 自動顯示
    if (this.scene && typeof this.scene.add === 'function') {
      this.scene.add(this.root);
    }

    // 視覺旋轉與翻轉層
    this.avatarTurnGroup = new THREE.Group();
    this.avatarTurnGroup.name = 'PlayerAvatarTurnGroup';
    this.root.add(this.avatarTurnGroup);

    this.flipPivot = new THREE.Group();
    this.flipPivot.name = 'PlayerAvatarFlipPivot';
    this.avatarTurnGroup.add(this.flipPivot);

    this.modelHolder = new THREE.Group();
    this.modelHolder.name = 'PlayerAvatarModelHolder';
    this.flipPivot.add(this.modelHolder);

    // K-Pop 巨星霓虹舞台與移動殘影粒子層（不跟隨後空翻翻轉，穩固貼合角色腳底）
    this.stageGroup = new THREE.Group();
    this.stageGroup.name = 'PlayerKpopStageGroup';
    this.stageGroup.visible = false;
    this.root.add(this.stageGroup);

    this.trailGroup = new THREE.Group();
    this.trailGroup.name = 'PlayerTurboTrailGroup';
    this.root.add(this.trailGroup);

    this.nameplateSprite = null;
    this._matCache = new Map();
    this._hiSharedGeo = null;
    this._hiPropMats = null;
    this._hiDummyAcnGeo = null;

    // 骨架統一參照
    this.joints = null;
    this.sockets = {
      rightHandSocket: null,
      headSocket: null,
      leftBootSocket: null,
      rightBootSocket: null,
    };

    // 裝備狀態
    this.equippedGear = {
      weapon: null,
      boots: null,
      crown: false,
      spotlight: false,
    };
    this._slashArcMesh = null;
    this._stageTiles = [];
    this._stageBeam = null;
    this._confettiMeshes = [];
    this._trailParticles = [];
    this._trailSpawnTimer = 0;

    // 動畫與熱舞狀態
    this.activeEmote = null;
    this._emoteElapsed = 0;
    this._walkCycle = 0;
    this._visualYaw = 0;
    this._attackTimer = 0;
    this._attackDuration = 0.32;
    this._hitFlashTimer = 0;
    this._flashedMaterials = [];

    // 最新同步的玩家座標狀態
    this._lastPlayerState = {
      x: 0,
      y: 0,
      z: 0,
      mode: VIEW_MODES.WALK,
      viewPersonMode: '1p',
      speed: 0,
      isGrounded: true,
      isCrouching: false,
      crouchBlend: 0,
      yaw: 0,
    };

    // Google 帳號與角色規格
    this.googleProfile = null;
    this.matchedEmployee = null;
    this.resolvedSpec = null;

    this._buildKpopSpotlightStage();
    this._buildTurboTrailPool();

    const savedProfile = this._loadSavedProfile();
    if (savedProfile) {
      this.setGoogleProfile(savedProfile, { persist: false, silent: true });
    } else {
      this._applyResolvedIdentity(null);
    }
  }

  _getCachedMat(key, factoryFn) {
    if (!this._matCache.has(key)) {
      this._matCache.set(key, factoryFn());
    }
    return this._matCache.get(key);
  }

  _notifyMaterialsChanged() {
    this.onMaterialsChanged?.(this.root);
  }

  // ---------- Google 帳號智慧連動與員工名冊動態匹配 ----------
  _loadSavedProfile() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(GOOGLE_PROFILE_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') return parsed;
        }
      }
    } catch {}
    return null;
  }

  _saveProfile(profile) {
    try {
      if (typeof localStorage !== 'undefined') {
        if (profile) {
          localStorage.setItem(GOOGLE_PROFILE_STORAGE_KEY, JSON.stringify(profile));
        } else {
          localStorage.removeItem(GOOGLE_PROFILE_STORAGE_KEY);
        }
      }
    } catch {}
  }

  /**
   * 動態拿 empId 或 email.split('@')[0].toLowerCase() 比對傳入的 roster 陣列
   * 100% 零硬編碼信箱網域或個人隱私字串
   */
  _matchEmployeeFromProfile(profile) {
    if (!profile || !Array.isArray(this.roster) || this.roster.length === 0) return null;

    const rawEmpId = String(profile.empId || '').trim();
    if (rawEmpId) {
      const byId = this.roster.find((e) => String(e.empId || '').trim() === rawEmpId);
      if (byId) return byId;
    }

    const rawEmail = String(profile.email || '').trim();
    const localPart = rawEmail.includes('@')
      ? rawEmail.split('@')[0].trim().toLowerCase()
      : rawEmail.toLowerCase();

    if (localPart) {
      // 1. 直接匹配工號、englishName（例如 firstname.lastname）、中文姓名
      for (const emp of this.roster) {
        const eId = String(emp.empId || '').trim().toLowerCase();
        const eEng = String(emp.englishName || '').trim().toLowerCase();
        const eEngDot = eEng.replace(/\s+/g, '.');
        const eEngUnderscore = eEng.replace(/\s+/g, '_');
        const eName = String(emp.name || '').trim().toLowerCase();

        if (
          localPart === eId ||
          (eEng && (localPart === eEng || localPart === eEngDot || localPart === eEngUnderscore)) ||
          (eName && localPart === eName)
        ) {
          return emp;
        }
      }

      // 2. 去除非英數字元之完整英文字串比對（長度 >= 5 避免短字誤判）
      const cleanLocal = localPart.replace(/[^a-z]/g, '');
      if (cleanLocal.length >= 5) {
        const cleanMatch = this.roster.find((emp) => {
          const cleanEng = String(emp.englishName || '').toLowerCase().replace(/[^a-z]/g, '');
          return cleanEng.length >= 5 && (cleanLocal === cleanEng || cleanLocal.startsWith(cleanEng));
        });
        if (cleanMatch) return cleanMatch;
      }
    }

    const rawName = String(profile.name || '').trim();
    if (rawName) {
      const lowerName = rawName.toLowerCase();
      const byName = this.roster.find(
        (emp) =>
          String(emp.name || '').trim() === rawName ||
          String(emp.englishName || '').trim().toLowerCase() === lowerName
      );
      if (byName) return byName;
    }

    return null;
  }

  _generateAdventurerSpec(profile) {
    const seedKey = profile?.email || profile?.name || 'campus_adventurer';
    const h = hashStringFNV1a(seedKey);
    const isFemale = (h & 1) === 1;
    const displayName =
      String(profile?.name || '').trim() ||
      (profile?.email ? String(profile.email).split('@')[0] : '園區冒險家');

    return {
      id: `player_${h % 100000}`,
      empId: '',
      name: displayName,
      englishName: displayName,
      deptCode: '園區',
      deptName: '方塊探索隊',
      gender: isFemale ? 'f' : 'm',
      rank: 'adventurer',
      title: profile?.email ? 'Google 連動方塊冒險家' : '園區方塊冒險家',
      dress: 'casual_adventurer',
      top: ADVENTURER_TOPS[h % ADVENTURER_TOPS.length],
      bottom: ADVENTURER_BOTTOMS[(h >>> 3) % ADVENTURER_BOTTOMS.length],
      footwear: 'sneaker',
      hairStyle: isFemale
        ? ADVENTURER_HAIRS_F[(h >>> 5) % ADVENTURER_HAIRS_F.length]
        : ADVENTURER_HAIRS_M[(h >>> 5) % ADVENTURER_HAIRS_M.length],
      glasses: (h >>> 8) % 5 === 0 ? 'black_frame' : 'none',
      prop: 'none',
      face: {
        skin: (h >>> 10) % 3,
        hairCol: (h >>> 12) % 4,
        facialHair: 'none',
        blush: true,
        mouth: 'warm_smile',
      },
      outfitLabel: '🌟 陽光冒險家運動穿搭・活力方塊球鞋',
    };
  }

  setGoogleProfile(profile, { persist = true, silent = false } = {}) {
    if (!profile || (!profile.email && !profile.name && !profile.empId)) {
      this.googleProfile = null;
      if (persist) this._saveProfile(null);
      this._applyResolvedIdentity(null);
      if (!silent) this.onProfileChange?.(this.getProfileSummary());
      return this.getProfileSummary();
    }

    const normalized = {
      email: String(profile.email || '').trim(),
      name: String(profile.name || '').trim(),
      pictureUrl: String(profile.pictureUrl || '').trim(),
      empId: String(profile.empId || '').trim(),
      style: Object.values(CHARACTER_STYLES).includes(profile.style) ? profile.style : this.avatarStyle,
    };
    this.googleProfile = normalized;
    if (Object.values(CHARACTER_STYLES).includes(normalized.style)) {
      this.avatarStyle = normalized.style;
    }
    if (persist) {
      this._saveProfile(normalized);
    }

    this._applyResolvedIdentity(normalized);
    if (!silent) {
      this.onProfileChange?.(this.getProfileSummary());
    }
    return this.getProfileSummary();
  }

  clearGoogleProfile() {
    return this.setGoogleProfile(null);
  }

  getGoogleProfile() {
    return this.googleProfile;
  }

  getProfileSummary() {
    const isLinked = Boolean(this.googleProfile && (this.googleProfile.email || this.googleProfile.name || this.googleProfile.empId));
    return {
      isGoogleLinked: isLinked,
      email: this.googleProfile?.email || '',
      pictureUrl: this.googleProfile?.pictureUrl || '',
      displayName: this.resolvedSpec?.name || '園區冒險家',
      englishName: this.resolvedSpec?.englishName || '',
      badgeTitle: this.matchedEmployee
        ? `${this.matchedEmployee.deptName}｜${this.matchedEmployee.title.replace(/（.*?）/g, '')}`
        : this.resolvedSpec?.title || '園區方塊冒險家',
      empId: this.matchedEmployee?.empId || '',
      isEmployeeMatched: Boolean(this.matchedEmployee),
      outfitLabel: this.resolvedSpec?.outfitLabel || '',
      style: this.avatarStyle,
    };
  }

  _applyResolvedIdentity(profile) {
    this.matchedEmployee = this._matchEmployeeFromProfile(profile);
    if (this.matchedEmployee) {
      this.resolvedSpec = {
        ...this.matchedEmployee,
        name: profile?.name ? `${this.matchedEmployee.name}` : this.matchedEmployee.name,
      };
    } else {
      this.resolvedSpec = this._generateAdventurerSpec(profile);
    }
    this._rebuildAvatarRig();
    this._rebuildNameplateSprite();
  }

  // ---------- 三種角色風格即時切換（Minecraft / 政策島 / 動森風） ----------
  setAvatarStyle(style) {
    if (!Object.values(CHARACTER_STYLES).includes(style)) return this.avatarStyle;
    if (this.avatarStyle === style && this.joints) return this.avatarStyle;
    this.avatarStyle = style;
    if (this.googleProfile) {
      this.googleProfile.style = style;
      this._saveProfile(this.googleProfile);
    }
    this._rebuildAvatarRig();
    return this.avatarStyle;
  }

  getAvatarStyle() {
    return this.avatarStyle;
  }

  cycleAvatarStyle() {
    const order = [CHARACTER_STYLES.MINECRAFT, CHARACTER_STYLES.HEART_ISLAND, CHARACTER_STYLES.ACNH];
    const idx = order.indexOf(this.avatarStyle);
    return this.setAvatarStyle(order[(idx + 1) % order.length]);
  }

  _clearModelHolder() {
    while (this.modelHolder.children.length > 0) {
      this.modelHolder.remove(this.modelHolder.children[0]);
    }
    this.joints = null;
    this.sockets = {
      rightHandSocket: null,
      headSocket: null,
      leftBootSocket: null,
      rightBootSocket: null,
    };
    this._slashArcMesh = null;
  }

  _rebuildAvatarRig() {
    this._clearModelHolder();
    const spec = this.resolvedSpec || this._generateAdventurerSpec(null);

    if (this.avatarStyle === CHARACTER_STYLES.HEART_ISLAND) {
      this._buildHeartIslandPlayerRig(spec);
    } else if (this.avatarStyle === CHARACTER_STYLES.ACNH) {
      this._buildAcnhPlayerRig(spec);
    } else {
      this._buildMinecraftPlayerRig(spec);
    }

    this._reattachAllEquippedGear();
    this._notifyMaterialsChanged();
  }

  // ---------- 1. 正統立體關節麥塊方塊人建構器（'minecraft'） ----------
  _buildMinecraftPlayerRig(spec) {
    const isFemale = spec.gender === 'f';
    const skinHex = HEART_CLAY_PALETTE.skinHex[(spec.face?.skin ?? 0) % HEART_CLAY_PALETTE.skinHex.length];
    const hairHex = HEART_CLAY_PALETTE.hairHex[(spec.face?.hairCol ?? 0) % HEART_CLAY_PALETTE.hairHex.length];
    const topColorInt = HEART_CLAY_PALETTE.tops[spec.top] ?? HEART_CLAY_PALETTE.tops.hoodieOlive;
    const bottomColorInt = HEART_CLAY_PALETTE.bottoms[spec.bottom] ?? HEART_CLAY_PALETTE.bottoms.jeans;

    const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.78, metalness: 0.0 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.84, metalness: 0.0 });
    const topPlainMat = new THREE.MeshStandardMaterial({ color: topColorInt, roughness: 0.82, metalness: 0.0 });
    const bottomMat = new THREE.MeshStandardMaterial({ color: bottomColorInt, roughness: 0.85, metalness: 0.0 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf7f5ef, roughness: 0.76, metalness: 0.0 });
    const slipperBlueMat = new THREE.MeshStandardMaterial({ color: 0x1e6bd6, roughness: 0.68, metalness: 0.02 });
    const darkShoeMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.74, metalness: 0.04 });

    const faceTex = createMinecraftFaceTexture(spec, skinHex, hairHex);
    const faceFrontMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.76, metalness: 0.0 });
    const headMats = [skinMat, skinMat, skinMat, skinMat, faceFrontMat, skinMat];

    const torsoTex = createMinecraftTorsoTexture(spec, topColorInt);
    const torsoFrontMat = new THREE.MeshStandardMaterial({ map: torsoTex, roughness: 0.80, metalness: 0.0 });
    const torsoMats = [topPlainMat, topPlainMat, topPlainMat, topPlainMat, torsoFrontMat, topPlainMat];

    const rigRoot = new THREE.Group();
    rigRoot.name = 'MinecraftVoxelRig';
    this.modelHolder.add(rigRoot);

    // 骨盆高度 y = 0.60（腿長 0.60 踩地 y = 0）
    const pelvisPivot = new THREE.Group();
    pelvisPivot.position.set(0, 0.60, 0);
    rigRoot.add(pelvisPivot);

    const torsoPivot = new THREE.Group();
    pelvisPivot.add(torsoPivot);

    const torsoW = isFemale ? 0.37 : 0.40;
    const torsoH = 0.54;
    const torsoD = 0.21;
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(torsoW, torsoH, torsoD), torsoMats);
    torsoMesh.position.set(0, torsoH * 0.5, 0);
    torsoMesh.castShadow = !this.isTouch;
    torsoMesh.receiveShadow = true;
    torsoPivot.add(torsoMesh);

    // 帽 T 背部立體像素兜帽
    if (String(spec.dress || '').includes('hoodie') || String(spec.top || '').startsWith('hoodie')) {
      const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.17, 0.09), topPlainMat);
      hoodBack.position.set(0, 0.46, -0.13);
      torsoPivot.add(hoodBack);
    }

    // 頭部與雙層立體像素髮帽
    const headPivot = new THREE.Group();
    headPivot.position.set(0, torsoH, 0);
    torsoPivot.add(headPivot);

    const headSize = 0.42;
    const headMesh = new THREE.Mesh(new THREE.BoxGeometry(headSize, headSize, headSize), headMats);
    headMesh.position.set(0, headSize * 0.5, 0);
    headMesh.castShadow = !this.isTouch;
    headMesh.receiveShadow = true;
    headPivot.add(headMesh);

    this._attachMinecraftVoxelHair(headPivot, spec, hairMat, isFemale);

    // 立體像素眼鏡（黑框／金屬細框）
    if (spec.glasses && spec.glasses !== 'none') {
      const frameMat = new THREE.MeshStandardMaterial({
        color: spec.glasses === 'metal_thin' ? 0xd4af63 : 0x18181b,
        roughness: 0.35,
        metalness: spec.glasses === 'metal_thin' ? 0.55 : 0.1,
      });
      const glassGroup = new THREE.Group();
      const rimThickness = spec.glasses === 'metal_thin' ? 0.022 : 0.032;
      const topBarL = new THREE.Mesh(new THREE.BoxGeometry(0.14, rimThickness, 0.03), frameMat);
      topBarL.position.set(-0.105, 0.245, 0.218);
      const botBarL = topBarL.clone();
      botBarL.position.y = 0.155;
      const sideL1 = new THREE.Mesh(new THREE.BoxGeometry(rimThickness, 0.11, 0.03), frameMat);
      sideL1.position.set(-0.165, 0.20, 0.218);
      const sideL2 = sideL1.clone();
      sideL2.position.x = -0.045;

      const topBarR = topBarL.clone();
      topBarR.position.x = 0.105;
      const botBarR = botBarL.clone();
      botBarR.position.x = 0.105;
      const sideR1 = sideL1.clone();
      sideR1.position.x = 0.045;
      const sideR2 = sideL1.clone();
      sideR2.position.x = 0.165;

      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, rimThickness, 0.03), frameMat);
      bridge.position.set(0, 0.21, 0.218);

      glassGroup.add(topBarL, botBarL, sideL1, sideL2, topBarR, botBarR, sideR1, sideR2, bridge);
      headPivot.add(glassGroup);
    }

    const headSocket = new THREE.Group();
    headSocket.name = 'HeadSocket';
    headSocket.position.set(0, headSize + 0.02, 0);
    headPivot.add(headSocket);

    // 肩關節方塊雙手
    const isShortSleeve = String(spec.dress || '').includes('short') || String(spec.dress || '') === 'casual_adventurer';
    const armW = isFemale ? 0.155 : 0.175;
    const armD = 0.18;
    const buildVoxelArm = (sideSign) => {
      const pivot = new THREE.Group();
      pivot.position.set(sideSign * (torsoW * 0.5 + armW * 0.5 + 0.005), 0.49, 0);
      torsoPivot.add(pivot);

      if (isShortSleeve) {
        const sleeve = new THREE.Mesh(new THREE.BoxGeometry(armW + 0.01, 0.22, armD + 0.01), topPlainMat);
        sleeve.position.set(0, -0.07, 0);
        sleeve.castShadow = !this.isTouch;
        const forearm = new THREE.Mesh(new THREE.BoxGeometry(armW, 0.31, armD), skinMat);
        forearm.position.set(0, -0.33, 0);
        forearm.castShadow = !this.isTouch;
        pivot.add(sleeve, forearm);
      } else {
        const fullSleeve = new THREE.Mesh(new THREE.BoxGeometry(armW, 0.39, armD), topPlainMat);
        fullSleeve.position.set(0, -0.155, 0);
        fullSleeve.castShadow = !this.isTouch;
        const handBlock = new THREE.Mesh(new THREE.BoxGeometry(armW * 0.96, 0.13, armD * 0.96), skinMat);
        handBlock.position.set(0, -0.415, 0);
        pivot.add(fullSleeve, handBlock);
      }
      return pivot;
    };

    const leftArmPivot = buildVoxelArm(-1);
    const rightArmPivot = buildVoxelArm(1);

    const rightHandSocket = new THREE.Group();
    rightHandSocket.name = 'RightHandSocket';
    rightHandSocket.position.set(0, -0.43, 0.07);
    rightArmPivot.add(rightHandSocket);

    // 髖關節方塊雙腿＋立體像素鞋履（含經典台灣藍白拖！）
    const isShorts = String(spec.bottom || '').startsWith('shorts') || String(spec.dress || '').includes('shorts');
    const isSkirt = String(spec.dress || '').includes('skirt');
    if (isSkirt) {
      const skirtBox = new THREE.Mesh(new THREE.BoxGeometry(torsoW + 0.04, 0.22, torsoD + 0.04), bottomMat);
      skirtBox.position.set(0, -0.09, 0);
      pelvisPivot.add(skirtBox);
    }

    const legW = 0.182;
    const legD = 0.192;
    const buildVoxelLeg = (sideSign) => {
      const pivot = new THREE.Group();
      pivot.position.set(sideSign * 0.10, 0, 0);
      pelvisPivot.add(pivot);

      if (isShorts || isSkirt) {
        const shortsLeg = new THREE.Mesh(new THREE.BoxGeometry(legW + 0.008, 0.25, legD + 0.008), bottomMat);
        shortsLeg.position.set(0, -0.125, 0);
        const calfBare = new THREE.Mesh(new THREE.BoxGeometry(legW * 0.94, 0.29, legD * 0.94), skinMat);
        calfBare.position.set(0, -0.395, 0);
        calfBare.castShadow = !this.isTouch;
        pivot.add(shortsLeg, calfBare);
      } else {
        const trouser = new THREE.Mesh(new THREE.BoxGeometry(legW, 0.53, legD), bottomMat);
        trouser.position.set(0, -0.265, 0);
        trouser.castShadow = !this.isTouch;
        pivot.add(trouser);
      }

      // 腳底鞋履（y = -0.60 落地）
      if (spec.footwear === 'blue_white_slipper') {
        // 正宗台灣像素藍白拖：寶藍鞋底＋露出像素腳趾＋純白橫帶鑲藍條紋！
        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.044, 0.26), slipperBlueMat);
        sole.position.set(0, -0.578, 0.025);
        const bareFoot = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.052, 0.22), skinMat);
        bareFoot.position.set(0, -0.532, 0.018);
        const whiteStrap = new THREE.Mesh(new THREE.BoxGeometry(0.208, 0.046, 0.105), whiteMat);
        whiteStrap.position.set(0, -0.522, 0.032);
        const blueStripe = new THREE.Mesh(new THREE.BoxGeometry(0.212, 0.050, 0.032), slipperBlueMat);
        blueStripe.position.set(0, -0.520, 0.032);
        pivot.add(sole, bareFoot, whiteStrap, blueStripe);
      } else if (spec.footwear === 'black_slide' || spec.footwear === 'flip_flop' || spec.footwear === 'clog_slipper') {
        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.046, 0.255), darkShoeMat);
        sole.position.set(0, -0.577, 0.024);
        const bareFoot = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.05, 0.21), skinMat);
        bareFoot.position.set(0, -0.532, 0.018);
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.206, 0.046, 0.10), darkShoeMat);
        strap.position.set(0, -0.522, 0.03);
        pivot.add(sole, bareFoot, strap);
      } else {
        const isSneaker = spec.footwear === 'sneaker' || spec.footwear === 'loafer';
        const upperMat = isSneaker ? topPlainMat : darkShoeMat;
        const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.196, 0.075, 0.245), upperMat);
        shoeUpper.position.set(0, -0.538, 0.022);
        const shoeSole = new THREE.Mesh(
          new THREE.BoxGeometry(0.202, 0.032, 0.252),
          isSneaker ? whiteMat : darkShoeMat
        );
        shoeSole.position.set(0, -0.584, 0.022);
        pivot.add(shoeUpper, shoeSole);
      }

      const bootSocket = new THREE.Group();
      bootSocket.position.set(0, -0.49, 0);
      pivot.add(bootSocket);

      return { pivot, bootSocket };
    };

    const leftLegObj = buildVoxelLeg(-1);
    const rightLegObj = buildVoxelLeg(1);

    this.joints = {
      style: CHARACTER_STYLES.MINECRAFT,
      basePelvisY: 0.60,
      pelvisPivot,
      torsoPivot,
      headPivot,
      leftArmPivot,
      rightArmPivot,
      leftLegPivot: leftLegObj.pivot,
      rightLegPivot: rightLegObj.pivot,
      leftElbowPivot: null,
      rightElbowPivot: null,
      leftKneePivot: null,
      rightKneePivot: null,
    };

    this.sockets = {
      rightHandSocket,
      headSocket,
      leftBootSocket: leftLegObj.bootSocket,
      rightBootSocket: rightLegObj.bootSocket,
    };
  }

  _attachMinecraftVoxelHair(headPivot, spec, hairMat, isFemale) {
    const hs = String(spec.hairStyle || '');
    // 外層雙層立體像素髮帽（Hat Layer）
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.456, 0.095, 0.456), hairMat);
    topCap.position.set(0, 0.405, 0);
    const backCap = new THREE.Mesh(new THREE.BoxGeometry(0.454, 0.34, 0.085), hairMat);
    backCap.position.set(0, 0.24, -0.195);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.24, 0.44), hairMat);
    sideL.position.set(-0.205, 0.29, -0.01);
    const sideR = sideL.clone();
    sideR.position.x = 0.205;

    // 前額像素階梯瀏海（保留清晰眉毛與眼睛，绝不遮擋眼鏡）
    const bangs = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, hs === 'receding_senior' ? 0.055 : 0.095, 0.065),
      hairMat
    );
    bangs.position.set(0, hs === 'receding_senior' ? 0.39 : 0.365, 0.205);
    headPivot.add(topCap, backCap, sideL, sideR, bangs);

    if (hs === 'messy_spikes' || hs === 'bedhead_shaggy' || hs === 'curly_short') {
      const tuft1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.18), hairMat);
      tuft1.position.set(-0.08, 0.46, 0.05);
      const tuft2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.20), hairMat);
      tuft2.position.set(0.10, 0.455, -0.06);
      headPivot.add(tuft1, tuft2);
    }

    if (isFemale) {
      const accentMat = new THREE.MeshStandardMaterial({ color: 0xf06d88, roughness: 0.65 });
      if (hs === 'high_ponytail' || hs === 'low_ponytail') {
        const isHigh = hs === 'high_ponytail';
        const tie = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.08), accentMat);
        tie.position.set(0, isHigh ? 0.34 : 0.18, -0.24);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.32, 0.12), hairMat);
        tail.position.set(0, isHigh ? 0.20 : 0.04, -0.29);
        headPivot.add(tie, tail);
      } else if (hs === 'messy_bun') {
        for (const sgn of [-1, 1]) {
          const bun = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), hairMat);
          bun.position.set(sgn * 0.17, 0.46, -0.05);
          const ring = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.16), accentMat);
          ring.position.set(sgn * 0.17, 0.40, -0.05);
          headPivot.add(bun, ring);
        }
      } else {
        // 長直髮／波浪髮／鮑伯雙側垂片
        const longLen = hs === 'bob_cut' ? 0.22 : 0.38;
        const lockL = new THREE.Mesh(new THREE.BoxGeometry(0.085, longLen, 0.13), hairMat);
        lockL.position.set(-0.20, 0.16 - (longLen - 0.22) * 0.4, 0.09);
        const lockR = lockL.clone();
        lockR.position.x = 0.20;
        const clip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.035, 0.04), accentMat);
        clip.position.set(0.15, 0.32, 0.22);
        headPivot.add(lockL, lockR, clip);
      }
    }
  }

  // ---------- 2. HEART 政策島霧面黏土公仔建構器（'heart_island'） ----------
  _ensureHeartIslandShared() {
    if (!this._hiSharedGeo) {
      this._hiSharedGeo = buildHeartIslandSharedGeometries();
      this._hiPropMats = {
        slipperBlue: new THREE.MeshStandardMaterial({ color: 0x1e6bd6, roughness: 0.72 }),
        slipperWhite: new THREE.MeshStandardMaterial({ color: 0xf7f5ef, roughness: 0.76 }),
        slipperBlack: new THREE.MeshStandardMaterial({ color: 0x23262d, roughness: 0.76 }),
        flipFlopNavy: new THREE.MeshStandardMaterial({ color: 0x273b59, roughness: 0.76 }),
        clogGrey: new THREE.MeshStandardMaterial({ color: 0x7c8691, roughness: 0.78 }),
        headphoneBand: new THREE.MeshStandardMaterial({ color: 0x2a2d34, roughness: 0.45 }),
        headphoneAccent: new THREE.MeshStandardMaterial({ color: 0x3ca595, roughness: 0.42 }),
      };
      this._hiDummyAcnGeo = {
        flipFlopStrapsMerged: new THREE.BoxGeometry(0.08, 0.02, 0.08),
        clogUpper: new THREE.CapsuleGeometry(0.052, 0.075, 6, 10),
      };
    }
  }

  _buildHeartIslandPlayerRig(spec) {
    this._ensureHeartIslandShared();
    const { bodyRig, rig } = buildHeartIslandRig({
      spec,
      idx: 0,
      isTouch: this.isTouch,
      geo: this._hiSharedGeo,
      acnSharedGeo: this._hiDummyAcnGeo,
      propMats: this._hiPropMats,
      getCachedMat: (k, fn) => this._getCachedMat(k, fn),
      attachProps: null,
    });

    // 放大至與第一人稱眼高一致的自然全身比例
    bodyRig.scale.multiplyScalar(1.26);
    this.modelHolder.add(bodyRig);

    const headSocket = new THREE.Group();
    headSocket.position.set(0, 0.46, 0);
    rig.headPivot.add(headSocket);

    const rightHandSocket = new THREE.Group();
    rightHandSocket.position.set(0, -0.11, 0.05);
    rig.rightArm.elbowPivot.add(rightHandSocket);

    const leftBootSocket = new THREE.Group();
    leftBootSocket.position.set(0, -0.16, 0);
    rig.leftLeg.kneePivot.add(leftBootSocket);

    const rightBootSocket = new THREE.Group();
    rightBootSocket.position.set(0, -0.16, 0);
    rig.rightLeg.kneePivot.add(rightBootSocket);

    this.joints = {
      style: CHARACTER_STYLES.HEART_ISLAND,
      basePelvisY: rig.pelvisPivot.position.y,
      pelvisPivot: rig.pelvisPivot,
      torsoPivot: rig.torsoPivot,
      headPivot: rig.headPivot,
      leftArmPivot: rig.leftArm.shoulderPivot,
      rightArmPivot: rig.rightArm.shoulderPivot,
      leftLegPivot: rig.leftLeg.hipPivot,
      rightLegPivot: rig.rightLeg.hipPivot,
      leftElbowPivot: rig.leftArm.elbowPivot,
      rightElbowPivot: rig.rightArm.elbowPivot,
      leftKneePivot: rig.leftLeg.kneePivot,
      rightKneePivot: rig.rightLeg.kneePivot,
    };

    this.sockets = {
      rightHandSocket,
      headSocket,
      leftBootSocket,
      rightBootSocket,
    };
  }

  // ---------- 3. 動物森友會圓潤 Q 版關節公仔建構器（'acnh'） ----------
  _buildAcnhPlayerRig(spec) {
    const isFemale = spec.gender === 'f';
    const skinHex = HEART_CLAY_PALETTE.skinHex[(spec.face?.skin ?? 0) % HEART_CLAY_PALETTE.skinHex.length];
    const hairHex = HEART_CLAY_PALETTE.hairHex[(spec.face?.hairCol ?? 0) % HEART_CLAY_PALETTE.hairHex.length];
    const topColorInt = HEART_CLAY_PALETTE.tops[spec.top] ?? HEART_CLAY_PALETTE.tops.pmMistBlue;
    const bottomColorInt = HEART_CLAY_PALETTE.bottoms[spec.bottom] ?? HEART_CLAY_PALETTE.bottoms.jeans;

    const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.72 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.76 });
    const topMat = new THREE.MeshStandardMaterial({ color: topColorInt, roughness: 0.78 });
    const bottomMat = new THREE.MeshStandardMaterial({ color: bottomColorInt, roughness: 0.82 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0xe36646, roughness: 0.62 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x181515, roughness: 0.25 });
    const sparkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.3 });
    const blushMat = new THREE.MeshStandardMaterial({ color: 0xf48b9c, roughness: 0.75 });
    const slipperBlue = new THREE.MeshStandardMaterial({ color: 0x1e6bd6, roughness: 0.68 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8f6f0, roughness: 0.72 });

    const rigRoot = new THREE.Group();
    rigRoot.name = 'AcnhChibiRig';
    rigRoot.scale.setScalar(1.22);
    this.modelHolder.add(rigRoot);

    const pelvisPivot = new THREE.Group();
    pelvisPivot.position.set(0, 0.44, 0);
    rigRoot.add(pelvisPivot);

    const torsoPivot = new THREE.Group();
    pelvisPivot.add(torsoPivot);

    // 動森招牌 A 字微梯形圓潤身軀
    const torsoMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.175, 0.36, 20), topMat);
    torsoMesh.position.set(0, 0.18, 0);
    torsoMesh.castShadow = !this.isTouch;
    torsoPivot.add(torsoMesh);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.37, 0);
    torsoPivot.add(headPivot);

    // 麻糬臉頰圓球頭＋招牌橘紅立體三角小鼻＋星光大眼
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.245, 24, 20), skinMat);
    headMesh.scale.set(1.06, 0.95, 0.98);
    headMesh.position.set(0, 0.22, 0);
    headMesh.castShadow = !this.isTouch;
    headPivot.add(headMesh);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.052, 4), noseMat);
    nose.rotation.x = Math.PI * 0.45;
    nose.position.set(0, 0.215, 0.245);
    headPivot.add(nose);

    for (const sgn of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), eyeMat);
      eye.scale.set(0.85, 1.25, 0.45);
      eye.position.set(sgn * 0.082, 0.228, 0.224);
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.010, 8, 8), sparkMat);
      spark.position.set(sgn * 0.082 + 0.008, 0.242, 0.236);
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), blushMat);
      blush.scale.set(1.25, 0.72, 0.35);
      blush.position.set(sgn * 0.135, 0.185, 0.205);
      headPivot.add(eye, spark, blush);
    }

    // 圓弧瀏海髮帽
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.258, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hairCap.position.set(0, 0.232, -0.012);
    hairCap.rotation.x = -0.24;
    headPivot.add(hairCap);

    if (isFemale) {
      const ponytail = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), hairMat);
      ponytail.position.set(0, 0.30, -0.25);
      headPivot.add(ponytail);
    }

    if (spec.glasses && spec.glasses !== 'none') {
      const gMat = new THREE.MeshStandardMaterial({ color: 0x1a1818, roughness: 0.4 });
      for (const sgn of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.008, 8, 18), gMat);
        ring.position.set(sgn * 0.082, 0.228, 0.235);
        headPivot.add(ring);
      }
    }

    const headSocket = new THREE.Group();
    headSocket.position.set(0, 0.46, 0);
    headPivot.add(headSocket);

    const buildChibiArm = (sgn) => {
      const pivot = new THREE.Group();
      pivot.position.set(sgn * 0.17, 0.32, 0);
      torsoPivot.add(pivot);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.18, 6, 12), topMat);
      arm.position.set(0, -0.11, 0);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), skinMat);
      hand.position.set(0, -0.22, 0);
      pivot.add(arm, hand);
      return pivot;
    };

    const leftArmPivot = buildChibiArm(-1);
    const rightArmPivot = buildChibiArm(1);

    const rightHandSocket = new THREE.Group();
    rightHandSocket.position.set(0, -0.22, 0.05);
    rightArmPivot.add(rightHandSocket);

    const buildChibiLeg = (sgn) => {
      const pivot = new THREE.Group();
      pivot.position.set(sgn * 0.075, 0, 0);
      pelvisPivot.add(pivot);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.24, 6, 12), bottomMat);
      leg.position.set(0, -0.19, 0);
      pivot.add(leg);

      if (spec.footwear === 'blue_white_slipper') {
        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.03, 0.17), slipperBlue);
        sole.position.set(0, -0.425, 0.02);
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.032, 0.07), whiteMat);
        strap.position.set(0, -0.402, 0.025);
        pivot.add(sole, strap);
      } else {
        const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.065, 6, 12), whiteMat);
        shoe.rotation.x = Math.PI / 2;
        shoe.position.set(0, -0.405, 0.022);
        pivot.add(shoe);
      }

      const bootSocket = new THREE.Group();
      bootSocket.position.set(0, -0.35, 0);
      pivot.add(bootSocket);
      return { pivot, bootSocket };
    };

    const leftLegObj = buildChibiLeg(-1);
    const rightLegObj = buildChibiLeg(1);

    this.joints = {
      style: CHARACTER_STYLES.ACNH,
      basePelvisY: 0.44,
      pelvisPivot,
      torsoPivot,
      headPivot,
      leftArmPivot,
      rightArmPivot,
      leftLegPivot: leftLegObj.pivot,
      rightLegPivot: rightLegObj.pivot,
      leftElbowPivot: null,
      rightElbowPivot: null,
      leftKneePivot: null,
      rightKneePivot: null,
    };

    this.sockets = {
      rightHandSocket,
      headSocket,
      leftBootSocket: leftLegObj.bootSocket,
      rightBootSocket: rightLegObj.bootSocket,
    };
  }

  // ---------- 頭頂精緻 Canvas Sprite 名牌（含 Google 四色彩圓標章＋角色名稱＋稱號） ----------
  _rebuildNameplateSprite() {
    if (this.nameplateSprite) {
      this.avatarTurnGroup.remove(this.nameplateSprite);
      this.nameplateSprite.material?.map?.dispose?.();
      this.nameplateSprite.material?.dispose?.();
      this.nameplateSprite = null;
    }

    if (typeof document === 'undefined') return;

    const summary = this.getProfileSummary();
    const badgeInfo = getHeartIslandDeptBadge(this.resolvedSpec || {});

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 144;
    const ctx = canvas.getContext('2d');

    // 圓角毛玻璃白底膠囊外框
    const r = 52;
    const x = 16;
    const y = 16;
    const w = 480;
    const h = 108;

    ctx.save();
    ctx.shadowColor = 'rgba(15, 25, 42, 0.24)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fill();
    ctx.restore();

    ctx.lineWidth = 3.5;
    ctx.strokeStyle = summary.isGoogleLinked ? '#4285F4' : badgeInfo.accent;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.stroke();

    // 左側 Google 四色圓環標章（或園區方塊冒險星章）
    const cx = 74;
    const cy = 70;
    const cr = 34;
    if (summary.isGoogleLinked) {
      const arcs = [
        { start: -0.35, end: 0.95, color: '#4285F4' },
        { start: 0.95, end: 2.25, color: '#34A853' },
        { start: 2.25, end: 3.55, color: '#FBBC05' },
        { start: 3.55, end: 5.93, color: '#EA4335' },
      ];
      ctx.lineWidth = 9;
      for (const a of arcs) {
        ctx.beginPath();
        ctx.arc(cx, cy, cr - 5, a.start, a.end);
        ctx.strokeStyle = a.color;
        ctx.stroke();
      }
      ctx.fillStyle = '#1f2937';
      ctx.font = '800 28px "Inter", "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('G', cx, cy + 1);
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fillStyle = badgeInfo.bg;
      ctx.fill();
      ctx.fillStyle = badgeInfo.fg;
      ctx.font = '800 30px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeInfo.char, cx, cy + 2);
    }

    // 主名稱與稱號
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111827';
    ctx.font = '800 31px "Microsoft JhengHei", "PingFang TC", sans-serif';
    const titleName =
      summary.englishName && summary.englishName !== summary.displayName
        ? `${summary.displayName} (${summary.englishName})`
        : summary.displayName;
    ctx.fillText(titleName.slice(0, 18), 126, 56);

    ctx.fillStyle = '#2563eb';
    ctx.font = '700 21px "Microsoft JhengHei", "PingFang TC", sans-serif';
    ctx.fillText(summary.badgeTitle.slice(0, 22), 126, 92);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;

    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
    this.nameplateSprite = new THREE.Sprite(mat);
    this.nameplateSprite.scale.set(0.96, 0.27, 1);
    this.nameplateSprite.position.set(0, 1.82, 0);
    this.avatarTurnGroup.add(this.nameplateSprite);
  }

  // ---------- 手持與穿戴體素道具系統 ----------
  setEquippedGear(gear = {}) {
    if ('weapon' in gear) this.equippedGear.weapon = gear.weapon || null;
    if ('boots' in gear) this.equippedGear.boots = gear.boots || null;
    if ('crown' in gear) this.equippedGear.crown = Boolean(gear.crown);
    if ('spotlight' in gear) this.equippedGear.spotlight = Boolean(gear.spotlight);

    this._reattachAllEquippedGear();
    this._notifyMaterialsChanged();
    return this.getEquippedGear();
  }

  getEquippedGear() {
    return { ...this.equippedGear };
  }

  _clearGroupChildren(grp) {
    if (!grp) return;
    while (grp.children.length > 0) {
      grp.remove(grp.children[0]);
    }
  }

  _reattachAllEquippedGear() {
    const { rightHandSocket, headSocket, leftBootSocket, rightBootSocket } = this.sockets;
    this._clearGroupChildren(rightHandSocket);
    this._clearGroupChildren(headSocket);
    this._clearGroupChildren(leftBootSocket);
    this._clearGroupChildren(rightBootSocket);
    this._slashArcMesh = null;

    if (rightHandSocket && this.equippedGear.weapon) {
      const weaponGroup = this._buildVoxelWeapon(this.equippedGear.weapon);
      if (weaponGroup) rightHandSocket.add(weaponGroup);
    }

    if (headSocket && this.equippedGear.crown) {
      headSocket.add(this._buildGoldenCrown());
    }

    if (leftBootSocket && rightBootSocket && this.equippedGear.boots) {
      if (this.equippedGear.boots === 'turbo_boots') {
        leftBootSocket.add(this._buildTurboBootWing(-1));
        rightBootSocket.add(this._buildTurboBootWing(1));
      } else if (this.equippedGear.boots === 'slime_boots') {
        leftBootSocket.add(this._buildSlimeBootCuff());
        rightBootSocket.add(this._buildSlimeBootCuff());
      }
    }
  }

  _buildVoxelWeapon(weaponId) {
    const g = new THREE.Group();
    g.name = `Weapon_${weaponId}`;
    // 握持角度朝前斜上自然延伸
    g.rotation.set(Math.PI * 0.36, 0, 0);

    const handleMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.8 });

    if (weaponId === 'firework_wand') {
      const stickRed = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55 });
      const stickWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
      const goldStarMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.55,
        roughness: 0.3,
        metalness: 0.4,
      });

      for (let i = 0; i < 5; i += 1) {
        const seg = new THREE.Mesh(
          new THREE.BoxGeometry(0.055, 0.11, 0.055),
          i % 2 === 0 ? stickRed : stickWhite
        );
        seg.position.set(0, 0.06 + i * 0.11, 0);
        g.add(seg);
      }
      const starCore = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.07), goldStarMat);
      starCore.position.set(0, 0.66, 0);
      const starRot = starCore.clone();
      starRot.rotation.z = Math.PI / 4;
      g.add(starCore, starRot);
      return g;
    }

    const isDiamond = weaponId === 'foam_diamond_sword';
    const bladeMainMat = new THREE.MeshStandardMaterial({
      color: isDiamond ? 0x3be8e0 : 0xc68b59,
      emissive: isDiamond ? 0x12989e : 0x000000,
      emissiveIntensity: isDiamond ? 0.36 : 0,
      roughness: isDiamond ? 0.28 : 0.72,
      metalness: isDiamond ? 0.25 : 0.02,
    });
    const guardMat = new THREE.MeshStandardMaterial({
      color: isDiamond ? 0xfacc15 : 0x8b5a2b,
      roughness: 0.45,
      metalness: isDiamond ? 0.45 : 0.05,
    });

    // 像素劍柄、護手與階梯方塊泡棉劍刃
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.06), handleMat);
    grip.position.set(0, 0.04, 0);
    const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.06, 0.085), guardMat);
    pommel.position.set(0, -0.05, 0);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.08), guardMat);
    guard.position.set(0, 0.14, 0);

    const bladeLen = isDiamond ? 0.62 : 0.50;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.115, bladeLen, 0.048), bladeMainMat);
    blade.position.set(0, 0.17 + bladeLen * 0.5, 0);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.08, 0.046), bladeMainMat);
    tip.position.set(0, 0.17 + bladeLen + 0.035, 0);

    g.add(grip, pommel, guard, blade, tip);

    // 揮擊刀光弧面（揮砍時閃耀顯示）
    const arcGeo = new THREE.RingGeometry(0.32, isDiamond ? 0.86 : 0.68, 18, 1, -0.8, 1.8);
    const arcMat = new THREE.MeshBasicMaterial({
      color: isDiamond ? 0x5efcff : 0xfde68a,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const slashArc = new THREE.Mesh(arcGeo, arcMat);
    slashArc.rotation.y = Math.PI / 2;
    slashArc.position.set(0, 0.42, 0.12);
    slashArc.visible = false;
    g.add(slashArc);
    this._slashArcMesh = slashArc;

    return g;
  }

  _buildGoldenCrown() {
    const crown = new THREE.Group();
    crown.name = 'GoldenVoxelCrown';
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
      roughness: 0.28,
      metalness: 0.65,
    });
    const rubyMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.4 });
    const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.4 });

    const baseBand = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.075, 0.34), goldMat);
    baseBand.position.y = 0.035;
    crown.add(baseBand);

    const spikes = [
      [-0.13, 0.13],
      [0, 0.14],
      [0.13, 0.13],
      [-0.13, -0.13],
      [0, -0.14],
      [0.13, -0.13],
    ];
    for (const [sx, sz] of spikes) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.085, 0.065), goldMat);
      sp.position.set(sx, 0.105, sz);
      crown.add(sp);
    }

    const gemFront = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.03), rubyMat);
    gemFront.position.set(0, 0.045, 0.175);
    const gemL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.03), emeraldMat);
    gemL.position.set(-0.10, 0.045, 0.175);
    const gemR = gemL.clone();
    gemR.position.x = 0.10;
    crown.add(gemFront, gemL, gemR);

    return crown;
  }

  _buildTurboBootWing(sideSign) {
    const wing = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      roughness: 0.32,
      metalness: 0.5,
    });
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.06, 0.22), goldMat);
    wing.add(cuff);

    for (let i = 0; i < 3; i += 1) {
      const feather = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.055, 0.13), goldMat);
      feather.position.set(sideSign * 0.115, 0.03 + i * 0.042, -0.04 - i * 0.035);
      feather.rotation.x = 0.25;
      wing.add(feather);
    }
    return wing;
  }

  _buildSlimeBootCuff() {
    const g = new THREE.Group();
    const slimeMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x22c55e,
      emissiveIntensity: 0.32,
      roughness: 0.25,
      transparent: true,
      opacity: 0.86,
    });
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 });
    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.14, 0.27), slimeMat);
    outer.position.set(0, -0.03, 0.015);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.09, 0.20), coreMat);
    inner.position.set(0, -0.03, 0.015);
    g.add(outer, inner);
    return g;
  }

  _buildKpopSpotlightStage() {
    // 4×4 七彩霓虹方塊舞台音磚盤＋向上柔和聚光光柱＋漫天彩紙方塊
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x181826, roughness: 0.4, metalness: 0.5 });
    const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.06, 2.36), frameMat);
    baseFrame.position.y = 0.03;
    this.stageGroup.add(baseFrame);

    const tileGeo = new THREE.BoxGeometry(0.50, 0.03, 0.50);
    const neonPalette = [0xff3b8d, 0x00e5ff, 0xfde047, 0xa855f7, 0x34d399, 0xfb7185];
    this._stageTiles = [];
    for (let gx = 0; gx < 4; gx += 1) {
      for (let gz = 0; gz < 4; gz += 1) {
        const col = neonPalette[(gx * 3 + gz * 5) % neonPalette.length];
        const mat = new THREE.MeshBasicMaterial({ color: col });
        const tile = new THREE.Mesh(tileGeo, mat);
        tile.position.set((gx - 1.5) * 0.54, 0.068, (gz - 1.5) * 0.54);
        this.stageGroup.add(tile);
        this._stageTiles.push({ mesh: tile, baseHex: col, phaseOffset: gx * 0.7 + gz * 1.1 });
      }
    }

    const beamGeo = new THREE.CylinderGeometry(0.65, 1.25, 3.1, 16, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._stageBeam = new THREE.Mesh(beamGeo, beamMat);
    this._stageBeam.position.y = 1.58;
    this.stageGroup.add(this._stageBeam);

    const confettiGeo = new THREE.BoxGeometry(0.055, 0.055, 0.015);
    this._confettiMeshes = [];
    for (let i = 0; i < 20; i += 1) {
      const cMat = new THREE.MeshBasicMaterial({
        color: neonPalette[i % neonPalette.length],
        side: THREE.DoubleSide,
      });
      const cm = new THREE.Mesh(confettiGeo, cMat);
      this.stageGroup.add(cm);
      this._confettiMeshes.push({
        mesh: cm,
        angle: (i / 20) * Math.PI * 2,
        radius: 0.45 + (i % 5) * 0.16,
        speed: 0.9 + (i % 4) * 0.25,
        ySeed: (i / 20) * 2.6,
      });
    }
  }

  _buildTurboTrailPool() {
    const geo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
    for (let i = 0; i < 12; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xfacc15 : 0x38bdf8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      this.trailGroup.add(m);
      this._trailParticles.push({ mesh: m, life: 0, maxLife: 0.35, offsetX: 0, offsetY: 0, offsetZ: 0 });
    }
  }

  // ---------- 全身動作與韓國流行舞曲熱舞控制 ----------
  triggerEmote(emoteId) {
    if (!EMOTE_MAP.has(emoteId)) return null;
    this.activeEmote = emoteId;
    this._emoteElapsed = 0;
    this.onEmoteChange?.(this.getActiveDanceInfo());
    return this.getActiveDanceInfo();
  }

  stopEmote() {
    if (!this.activeEmote) return;
    this.activeEmote = null;
    this._emoteElapsed = 0;
    this.flipPivot.rotation.set(0, 0, 0);
    this.flipPivot.position.set(0, 0, 0);
    this.stageGroup.visible = false;
    this.onEmoteChange?.(this.getActiveDanceInfo());
  }

  triggerAttackSwing(moveInfo = null) {
    this._attackMove = moveInfo || { step: 1, name: '橫斬', color: '#38bdf8', duration: 0.30, isUltimate: false };
    this._attackDuration = this._attackMove.duration || 0.30;
    this._attackTimer = this._attackDuration;
    if (this._slashArcMesh?.material && this._attackMove.color) {
      this._slashArcMesh.material.color.set(this._attackMove.color);
    }
  }

  triggerHitFlash() {
    this._hitFlashTimer = 0.28;
    this._flashedMaterials = [];
    this.modelHolder.traverse((child) => {
      if (child.isMesh && child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (m.emissive) {
            this._flashedMaterials.push({
              mat: m,
              origHex: m.emissive.getHex(),
              origIntensity: m.emissiveIntensity ?? 0,
            });
            m.emissive.setHex(0xfff1a8);
            m.emissiveIntensity = 0.68;
          }
        }
      }
    });
  }

  getActiveDanceInfo() {
    const meta = this.activeEmote ? EMOTE_MAP.get(this.activeEmote) : null;
    const isDancing = Boolean(meta && meta.isDance);
    const bpm = meta ? meta.bpm : 128;
    const beatPhase = meta ? (this._emoteElapsed * bpm) / 60 : 0;
    return {
      isDancing,
      activeEmote: this.activeEmote,
      emoteId: this.activeEmote,
      beatPhase,
      bpm,
      x: this._lastPlayerState.x,
      y: this._lastPlayerState.y,
      z: this._lastPlayerState.z,
      mode: this._lastPlayerState.mode,
    };
  }

  _resetPoseNeutral() {
    if (!this.joints) return;
    const j = this.joints;
    j.pelvisPivot.position.set(0, j.basePelvisY, 0);
    j.pelvisPivot.rotation.set(0, 0, 0);
    j.torsoPivot.rotation.set(0, 0, 0);
    j.headPivot.rotation.set(0, 0, 0);
    j.leftArmPivot.rotation.set(0, 0, 0);
    j.rightArmPivot.rotation.set(0, 0, 0);
    j.leftLegPivot.rotation.set(0, 0, 0);
    j.rightLegPivot.rotation.set(0, 0, 0);
    if (j.leftElbowPivot) j.leftElbowPivot.rotation.set(0, 0, 0);
    if (j.rightElbowPivot) j.rightElbowPivot.rotation.set(0, 0, 0);
    if (j.leftKneePivot) j.leftKneePivot.rotation.set(0, 0, 0);
    if (j.rightKneePivot) j.rightKneePivot.rotation.set(0, 0, 0);
    this.flipPivot.rotation.set(0, 0, 0);
    this.flipPivot.position.set(0, 0, 0);
  }

  update(dt, elapsed, playerState) {
    if (!playerState) return;
    this._lastPlayerState = playerState;

    const isStreet = playerState.mode === VIEW_MODES.WALK || playerState.mode === VIEW_MODES.STREET_1F;
    const showBody = isStreet
      ? playerState.viewPersonMode !== '1p'
      : playerState.mode === VIEW_MODES.DOLLHOUSE;
    this.root.visible = showBody;

    // 同步角色世界腳底位置
    this.root.position.set(playerState.x, playerState.y, playerState.z);

    // v10.1 角色正臉方向：優先使用鏡頭組算出的「移動方向」臉部朝向，左手 360° 搖桿推左／右／後時人臉也跟著轉。
    // Three.js 模型正面為 +Z；若沒有 facingYaw，退回老算法 yaw + PI（背對鏡頭）。
    const isMovingNow = (playerState.inputLen || 0) > 0.05;
    let targetModelYaw = Number.isFinite(playerState.facingYaw)
      ? playerState.facingYaw
      : (playerState.yaw || 0) + Math.PI;
    // 正面自拍視角跳舞／做表情且沒在走：維持面向鏡頭（舞台方向）
    if (this.activeEmote && playerState.viewPersonMode === 'selfie' && !isMovingNow) {
      targetModelYaw = (playerState.yaw || 0) + Math.PI;
    }
    const yawDiff = normalizeAngleDelta(this._visualYaw, targetModelYaw);
    this._visualYaw += yawDiff * Math.min(1, dt * 18.0);
    this.avatarTurnGroup.rotation.y = this._visualYaw;

    // 處理受擊閃白恢復
    if (this._hitFlashTimer > 0) {
      this._hitFlashTimer -= dt;
      if (this._hitFlashTimer <= 0 && this._flashedMaterials.length > 0) {
        for (const item of this._flashedMaterials) {
          item.mat.emissive.setHex(item.origHex);
          item.mat.emissiveIntensity = item.origIntensity;
        }
        this._flashedMaterials = [];
      }
    }

    if (!this.joints) return;
    this._resetPoseNeutral();
    const j = this.joints;

    // 1. 招牌動作與韓國流行舞曲動畫
    let emoteHandledPose = false;
    if (this.activeEmote) {
      const meta = EMOTE_MAP.get(this.activeEmote);
      this._emoteElapsed += dt;
      // 所有動作與韓國舞曲統一最多維持 15 秒即自動停止
      const maxDur = meta && !meta.loop ? Math.min(15, meta.duration || 0.9) : 15;
      if (meta && this._emoteElapsed >= maxDur) {
        this.stopEmote();
      } else if (meta) {
        emoteHandledPose = true;
        this._animateEmotePose(meta, this._emoteElapsed);
      }
    }

    // 2. 若未播放全身熱舞，執行走路／跑步、跳躍與麥塊經典蹲下潛行姿勢
    if (!emoteHandledPose) {
      const speed = playerState.speed || 0;
      const crouch = playerState.crouchBlend || 0;

      if (speed > 0.08) {
        this._walkCycle += speed * dt * 3.1;
      } else {
        // 呼吸微律動
        j.leftArmPivot.rotation.z = -0.05 - Math.sin(elapsed * 2.1) * 0.025;
        j.rightArmPivot.rotation.z = 0.05 + Math.sin(elapsed * 2.1) * 0.025;
      }

      const swingAmp = Math.min(1.05, speed * 0.22) * (1 - crouch * 0.25);
      const legSwing = Math.sin(this._walkCycle) * swingAmp;
      const armSwing = -Math.sin(this._walkCycle) * swingAmp * 0.9;

      j.leftLegPivot.rotation.x = legSwing;
      j.rightLegPivot.rotation.x = -legSwing;
      j.leftArmPivot.rotation.x = armSwing;
      j.rightArmPivot.rotation.x = -armSwing;

      if (speed > 0.1 && playerState.isGrounded) {
        j.pelvisPivot.position.y = j.basePelvisY + Math.abs(Math.cos(this._walkCycle)) * 0.032 * Math.min(1, speed / 3);
      }

      // 空中起跳振臂屈膝姿勢
      if (!playerState.isGrounded) {
        j.leftArmPivot.rotation.x = -0.75;
        j.leftArmPivot.rotation.z = -0.26;
        j.rightArmPivot.rotation.x = -0.65;
        j.rightArmPivot.rotation.z = 0.26;
        j.leftLegPivot.rotation.x = 0.34;
        j.rightLegPivot.rotation.x = -0.28;
        if (j.leftKneePivot) j.leftKneePivot.rotation.x = 0.35;
        if (j.rightKneePivot) j.rightKneePivot.rotation.x = 0.35;
      }

      // 麥塊經典蹲下潛行姿勢（身體前傾 0.42 rad＋屈膝壓低＋頭部抬回平視）
      if (crouch > 0.01) {
        j.pelvisPivot.position.y -= crouch * 0.19;
        j.torsoPivot.rotation.x += crouch * 0.42;
        j.headPivot.rotation.x -= crouch * 0.34;
        j.leftLegPivot.rotation.x -= crouch * 0.52;
        j.rightLegPivot.rotation.x -= crouch * 0.52;
        if (j.leftKneePivot) j.leftKneePivot.rotation.x += crouch * 0.72;
        if (j.rightKneePivot) j.rightKneePivot.rotation.x += crouch * 0.72;
        j.leftArmPivot.rotation.x += crouch * 0.28;
        j.rightArmPivot.rotation.x += crouch * 0.28;
      }

      // 頭部微隨相機俯仰角自然上下看；角色面向鏡頭走來時反向縮放，避免低頭／抬頭反轉
      const cosRel = Math.cos(normalizeAngleDelta(this._visualYaw, (playerState.yaw || 0) + Math.PI));
      j.headPivot.rotation.x += THREE.MathUtils.clamp(-(playerState.pitch || 0) * 0.55 * cosRel, -0.45, 0.45);
    }

    // 3. 右手揮泡棉劍／魔杖連段斬擊疊加動畫（支援橫斬／挑斬／十字斬／旋風斬／流星突刺／360° 大絕）
    if (this._attackTimer > 0) {
      this._attackTimer = Math.max(0, this._attackTimer - dt);
      const p = 1 - this._attackTimer / Math.max(0.01, this._attackDuration); // 0 -> 1
      const swingCurve = Math.sin(p * Math.PI);
      const step = this._attackMove?.step || 1;
      if (this._attackMove?.isUltimate) {
        j.rightArmPivot.rotation.x = THREE.MathUtils.lerp(-2.5, 0.5, p);
        j.rightArmPivot.rotation.y = THREE.MathUtils.lerp(1.1, -1.1, p);
        j.rightArmPivot.rotation.z = 0.45 * swingCurve;
        j.torsoPivot.rotation.y += p * Math.PI * 2;
      } else if (step === 2) {
        j.rightArmPivot.rotation.x = THREE.MathUtils.lerp(0.4, -2.2, p);
        j.rightArmPivot.rotation.y = THREE.MathUtils.lerp(-0.4, 0.5, p);
        j.rightArmPivot.rotation.z = -0.22 * swingCurve;
        j.torsoPivot.rotation.y += (p - 0.5) * 0.55 * swingCurve;
      } else if (step === 4) {
        j.rightArmPivot.rotation.x = -1.25;
        j.rightArmPivot.rotation.y = 0.65;
        j.rightArmPivot.rotation.z = 0.35;
        j.torsoPivot.rotation.y += p * Math.PI * 2;
      } else {
        j.rightArmPivot.rotation.x = THREE.MathUtils.lerp(-2.15, 0.35, p);
        j.rightArmPivot.rotation.y = THREE.MathUtils.lerp(0.55, -0.65, p);
        j.rightArmPivot.rotation.z = 0.22 * swingCurve;
        j.torsoPivot.rotation.y += (0.5 - p) * 0.45 * swingCurve;
      }

      if (this._slashArcMesh) {
        this._slashArcMesh.visible = true;
        this._slashArcMesh.material.opacity = swingCurve * (this._attackMove?.isUltimate ? 0.96 : 0.78);
        const arcScale = this._attackMove?.isUltimate ? 1.85 : 1 + (step - 1) * 0.14;
        this._slashArcMesh.scale.setScalar(arcScale);
        this._slashArcMesh.rotation.z = (step % 2 === 0 ? 1 : -1) * p * (this._attackMove?.isUltimate ? 6.28 : 2.6);
      }
    } else if (this._slashArcMesh && this._slashArcMesh.visible) {
      this._slashArcMesh.visible = false;
      this._slashArcMesh.material.opacity = 0;
      this._slashArcMesh.scale.setScalar(1);
    }

    // 跳舞／做表情動作時自動收起手持泡棉劍，避免交叉手跳騎馬舞或 APT. 時擋住主角臉部；揮劍瞬間自動亮出
    if (this.sockets.rightHandSocket) {
      this.sockets.rightHandSocket.visible = Boolean(!this.activeEmote || this._attackTimer > 0);
    }

    // 名牌高度隨蹲下與皇冠微調
    if (this.nameplateSprite) {
      const crownLift = this.equippedGear.crown ? 0.12 : 0;
      this.nameplateSprite.position.y = 1.82 + crownLift - (playerState.crouchBlend || 0) * 0.28;
    }

    // 4. 更新 K-Pop 巨星霓虹舞台特效
    const danceInfo = this.getActiveDanceInfo();
    const showStage = Boolean(showBody && this.equippedGear.spotlight && danceInfo.isDancing);
    this.stageGroup.visible = showStage;
    if (showStage) {
      this._updateKpopStageVisuals(dt, danceInfo.beatPhase, elapsed);
    }

    // 5. 更新渦輪閃電加速靴殘影粒子
    this._updateTurboTrail(dt, showBody && this.equippedGear.boots === 'turbo_boots', playerState.speed || 0);
  }

  _animateEmotePose(meta, tSec) {
    const j = this.joints;
    const beat = (tSec * meta.bpm) / 60;

    if (meta.id === 'kpop_gangnam') {
      // 🐴 江南騎馬舞：彈性馬步微蹲彈跳（左・右・左・左）＋雙手交疊握韁繩＋每 4 拍右手高舉過頭旋轉甩繩！
      const bounce = Math.abs(Math.sin(beat * Math.PI));
      const sideStep = Math.sin(beat * Math.PI * 0.5);
      const barBeat = beat % 8;
      const isLasso = barBeat >= 4;

      j.pelvisPivot.position.y = j.basePelvisY - 0.08 + bounce * 0.11;
      j.pelvisPivot.position.x = sideStep * 0.065;
      j.pelvisPivot.rotation.z = sideStep * 0.07;

      j.leftLegPivot.rotation.z = -0.26;
      j.rightLegPivot.rotation.z = 0.26;
      j.leftLegPivot.rotation.x = -0.25 + Math.max(0, sideStep) * 0.42;
      j.rightLegPivot.rotation.x = -0.25 + Math.max(0, -sideStep) * 0.42;

      if (!isLasso) {
        // 雙手在胸前交疊握韁繩上下抖腕
        const wristPump = Math.sin(beat * Math.PI * 2) * 0.18;
        j.leftArmPivot.rotation.set(-1.18 + wristPump, 0.46, 0.34);
        j.rightArmPivot.rotation.set(-1.26 - wristPump * 0.8, -0.46, -0.34);
      } else {
        // 右手高舉過頭頂旋轉甩套索繩！
        const lassoAngle = beat * Math.PI * 2.5;
        j.leftArmPivot.rotation.set(-1.12, 0.42, 0.30);
        j.rightArmPivot.rotation.set(
          -2.75 + Math.sin(lassoAngle) * 0.34,
          Math.cos(lassoAngle) * 0.35,
          0.22 + Math.cos(lassoAngle) * 0.38
        );
      }
      j.headPivot.rotation.x = -0.08 + bounce * 0.16;
      j.headPivot.rotation.z = -sideStep * 0.10;
    } else if (meta.id === 'kpop_apt') {
      // ⚡ APT. 交叉手節奏舞：胸前雙手上下交替疊樓梯交叉擺動＋頭部左右俏皮點拍與扭腰！
      const halfBeatSin = Math.sin(beat * Math.PI);
      const bounce = Math.abs(Math.cos(beat * Math.PI));

      j.pelvisPivot.position.y = j.basePelvisY - 0.03 + bounce * 0.065;
      j.pelvisPivot.rotation.y = halfBeatSin * 0.24;
      j.torsoPivot.rotation.z = -halfBeatSin * 0.09;

      // 雙手在胸前上下交替疊樓梯
      j.leftArmPivot.rotation.set(-1.38 + halfBeatSin * 0.30, 0.62, 0.42);
      j.rightArmPivot.rotation.set(-1.38 - halfBeatSin * 0.30, -0.62, -0.42);

      // 頭部左右俏皮大角度點拍
      j.headPivot.rotation.z = halfBeatSin * 0.24;
      j.headPivot.rotation.y = -halfBeatSin * 0.14;

      j.leftLegPivot.rotation.x = halfBeatSin * 0.22;
      j.rightLegPivot.rotation.x = -halfBeatSin * 0.22;
    } else if (meta.id === 'kpop_idol') {
      // ✨ 偶像活力舞（Super Shy / Dynamite 風）：前半高速雙臂青春鎖舞揮動、後半頭頂大愛心！
      const barBeat = beat % 8;
      const groove = Math.sin(beat * Math.PI);
      const fastPump = Math.sin(beat * Math.PI * 2);

      j.pelvisPivot.position.y = j.basePelvisY + Math.abs(fastPump) * 0.075;

      if (barBeat < 5) {
        // 高速雙臂斜向鎖舞揮動＋輕快側踏步
        j.pelvisPivot.position.x = groove * 0.08;
        j.torsoPivot.rotation.y = groove * 0.22;
        j.leftArmPivot.rotation.set(-1.65 - groove * 0.85, 0, -0.45 + fastPump * 0.25);
        j.rightArmPivot.rotation.set(-1.65 + groove * 0.85, 0, 0.45 - fastPump * 0.25);
        j.leftLegPivot.rotation.z = -0.14 - Math.max(0, groove) * 0.22;
        j.rightLegPivot.rotation.z = 0.14 + Math.max(0, -groove) * 0.22;
        j.headPivot.rotation.z = -groove * 0.15;
      } else {
        // 頭頂大愛心招牌結尾姿勢＋俏皮單腳微勾
        j.leftArmPivot.rotation.set(-2.82, 0.25, 0.52);
        j.rightArmPivot.rotation.set(-2.82, -0.25, -0.52);
        j.headPivot.rotation.z = Math.sin(beat * Math.PI * 2) * 0.18;
        j.rightLegPivot.rotation.x = 0.35;
        if (j.rightKneePivot) j.rightKneePivot.rotation.x = 0.55;
      }
    } else if (meta.id === 'backflip') {
      // 🤸 麥塊 360° 後空翻：蓄力微蹲 -> 高躍空中完整向後翻轉 360° -> 帥氣落地
      const dur = meta.duration || 0.88;
      const p = THREE.MathUtils.clamp(tSec / dur, 0, 1);

      if (p < 0.16) {
        const prep = p / 0.16;
        j.pelvisPivot.position.y = j.basePelvisY - prep * 0.16;
        j.torsoPivot.rotation.x = prep * 0.35;
        j.leftArmPivot.rotation.x = prep * 0.75;
        j.rightArmPivot.rotation.x = prep * 0.75;
      } else if (p < 0.82) {
        const airT = (p - 0.16) / 0.66;
        const arcY = Math.sin(airT * Math.PI) * 0.96;
        this.flipPivot.position.y = arcY + 0.68;
        j.pelvisPivot.position.y = j.basePelvisY - 0.68;
        this.flipPivot.rotation.x = -airT * Math.PI * 2;
        j.leftArmPivot.rotation.x = -1.6;
        j.rightArmPivot.rotation.x = -1.6;
        j.leftLegPivot.rotation.x = -0.65;
        j.rightLegPivot.rotation.x = -0.65;
      } else {
        const landT = 1 - (p - 0.82) / 0.18;
        j.pelvisPivot.position.y = j.basePelvisY - landT * 0.12;
        j.leftArmPivot.rotation.z = -0.45 * landT;
        j.rightArmPivot.rotation.z = 0.45 * landT;
      }
    } else if (meta.id === 'wave_heart') {
      // 👋 熱情揮手比愛心
      const wave = Math.sin(tSec * 8.5);
      j.rightArmPivot.rotation.set(-2.55, 0, 0.35 + wave * 0.38);
      j.leftArmPivot.rotation.set(-1.25, 0.55, 0.45);
      j.headPivot.rotation.z = 0.14 + Math.sin(tSec * 4.25) * 0.08;
      j.pelvisPivot.position.y = j.basePelvisY + Math.abs(Math.sin(tSec * 4.25)) * 0.035;
    } else if (meta.id === 'victory_spin') {
      // 🏆 勝利旋轉歡呼
      this.flipPivot.rotation.y = tSec * Math.PI * 2.4;
      const hop = Math.abs(Math.sin(tSec * 6.5));
      j.pelvisPivot.position.y = j.basePelvisY + hop * 0.16;
      j.leftArmPivot.rotation.set(-2.75, 0, -0.38);
      j.rightArmPivot.rotation.set(-2.75, 0, 0.38);
      j.leftLegPivot.rotation.z = -0.18 * hop;
      j.rightLegPivot.rotation.z = 0.18 * hop;
    }
  }

  _updateKpopStageVisuals(dt, beatPhase, elapsed) {
    const pulse = 0.65 + 0.35 * Math.abs(Math.sin(beatPhase * Math.PI));
    for (const tile of this._stageTiles) {
      const hueShift = ((beatPhase * 0.18 + tile.phaseOffset * 0.15) % 1 + 1) % 1;
      tile.mesh.material.color.setHSL(hueShift, 0.92, 0.52 + 0.12 * pulse);
    }
    if (this._stageBeam) {
      this._stageBeam.material.opacity = 0.09 + 0.07 * pulse;
      this._stageBeam.material.color.setHSL((elapsed * 0.22) % 1, 0.9, 0.62);
    }
    for (const cf of this._confettiMeshes) {
      const fallY = 2.6 - (((elapsed * cf.speed + cf.ySeed) % 2.5));
      const ang = cf.angle + elapsed * 1.4;
      cf.mesh.position.set(Math.cos(ang) * cf.radius, Math.max(0.1, fallY), Math.sin(ang) * cf.radius);
      cf.mesh.rotation.set(elapsed * 3.2, elapsed * 2.4, ang);
    }
  }

  _updateTurboTrail(dt, active, speed) {
    if (active && speed > 0.6) {
      this._trailSpawnTimer += dt;
      if (this._trailSpawnTimer >= 0.055) {
        this._trailSpawnTimer = 0;
        const free = this._trailParticles.find((p) => p.life <= 0);
        if (free) {
          free.life = free.maxLife;
          const jitter = (Math.random() - 0.5) * 0.26;
          const backX = Math.sin(this._lastPlayerState.yaw || 0) * 0.22 + jitter;
          const backZ = Math.cos(this._lastPlayerState.yaw || 0) * 0.22 + jitter;
          free.offsetX = backX;
          free.offsetY = 0.12 + Math.random() * 0.16;
          free.offsetZ = backZ;
          free.mesh.position.set(free.offsetX, free.offsetY, free.offsetZ);
          free.mesh.visible = true;
        }
      }
    }

    for (const p of this._trailParticles) {
      if (p.life > 0) {
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
        } else {
          const ratio = p.life / p.maxLife;
          p.mesh.position.y += dt * 0.35;
          p.mesh.scale.setScalar(ratio);
          p.mesh.material.opacity = ratio * 0.78;
        }
      }
    }
  }

  dispose() {
    this.stopEmote();
    if (this.nameplateSprite) {
      this.nameplateSprite.material?.map?.dispose?.();
      this.nameplateSprite.material?.dispose?.();
    }
    this._matCache.forEach((m) => m.dispose?.());
    this._matCache.clear();
    if (this._hiSharedGeo) {
      Object.values(this._hiSharedGeo).forEach((g) => g.dispose?.());
      this._hiSharedGeo = null;
    }
    if (this.scene && typeof this.scene.remove === 'function') {
      this.scene.remove(this.root);
    }
  }
}
