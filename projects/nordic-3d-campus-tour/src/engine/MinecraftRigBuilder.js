import * as THREE from 'three';

/**
 * v10.1 麥塊立體方塊人骨架產生器（與 PeopleSystem 走路／坐姿辦公動畫 100% 相容）。
 *
 * 骨架高度與動森／政策島公仔一致：
 * - pelvisPivot 基準高度 y = 0.44（坐辦公椅、走路上下彈跳都剛好貼地不懸空不陷地）
 * - 肩膀／手肘／髖部／膝蓋樞紐位置與動森骨架相同，手上道具（平板、冰咖啡、開發板）可直接沿用
 * - 臉部 64×64 像素貼圖直接用記憶體像素陣列繪製（不依賴瀏覽器畫布，伺服端測試也能建構）
 */

const DEFAULT_PALETTE = {
  skinHex: ['#fde0cb', '#f7cfb2', '#ecc09c', '#daa77f'],
  hairHex: ['#252124', '#4a3224', '#6b4730', '#343038'],
  ribbonHex: ['#ef6f8c', '#f2a65a', '#6eb8a3', '#8a82d6', '#e87ca8'],
  tops: {
    hoodieCharcoal: 0x454d58, hoodieOlive: 0x627c60, hoodieNavy: 0x355072, hoodieSage: 0x7da085,
    techSlate: 0x566c82, techBlack: 0x2e333c, techOlive: 0x6a8060, techNavy: 0x35547a, techSage: 0x82a38a,
    flannelRust: 0xb05c4e, flannelBlue: 0x4b7098, suitNavy: 0x2a405e, suitCharcoal: 0x3a414c,
    suitBlack: 0x272b33, suitTaupe: 0x8a7d6f, suitIvory: 0xf4eee4, pmMistBlue: 0x82a4c2, pmOat: 0xeadfce,
    pmIvory: 0xf9f5ed, pmSage: 0x8cb094, pmVestNavy: 0x38506e, pmVestCharcoal: 0x505764,
  },
  bottoms: {
    jeans: 0x48668a, jeansDark: 0x324763, charcoal: 0x39404a, black: 0x292d34, navy: 0x2c405b,
    khaki: 0xb8a68c, shortsCharcoal: 0x444c56, shortsNavy: 0x344c6b, shortsKhaki: 0xb29e80,
    sweatpantsGrey: 0x7e858e,
  },
  shoes: {
    oxfordDark: 0x2b2019, oxfordBrown: 0x6b4730, heelsDark: 0x3b2c38, loaferTaupe: 0x7d6755,
    sneakerWhite: 0xf5f2eb, clogGrey: 0x87929d,
  },
};

const MC_FACE_SIZE = 64;

function hexToRgb(hex) {
  const c = new THREE.Color(hex);
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
}

function mixRgb(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

/** 以 id 取得穩定的偽亂數（同一位同仁每次切換風格長相都一樣） */
function pseudoRand(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * 建立共用立方體幾何快取：同尺寸方塊全場 83 人共用同一份，省顯示記憶體。
 */
export function buildMinecraftSharedGeometries() {
  const cache = new Map();
  const box = (w, h, d) => {
    const key = `${w.toFixed(4)}_${h.toFixed(4)}_${d.toFixed(4)}`;
    let g = cache.get(key);
    if (!g) {
      g = new THREE.BoxGeometry(w, h, d);
      cache.set(key, g);
    }
    return g;
  };
  return {
    box,
    facePlane: new THREE.PlaneGeometry(0.34, 0.34),
    // 常用尺寸（預先建好）
    head: box(0.34, 0.34, 0.34),
    torso: box(0.30, 0.36, 0.17),
    pelvis: box(0.31, 0.13, 0.18),
    upperArm: box(0.105, 0.17, 0.105),
    foreArm: box(0.10, 0.16, 0.10),
    hand: box(0.09, 0.06, 0.09),
    thigh: box(0.13, 0.20, 0.14),
    shin: box(0.12, 0.18, 0.13),
    dispose() {
      cache.forEach((g) => g.dispose());
      cache.clear();
      this.facePlane.dispose();
    },
  };
}

/**
 * 在記憶體像素陣列上繪製 64×64 麥塊臉：男女睫毛、微笑、鬍渣、疲倦黑眼圈、眼鏡與髮型瀏海。
 */
function paintFacePixels(spec, idx, palette) {
  const W = MC_FACE_SIZE;
  const H = MC_FACE_SIZE;
  const data = new Uint8Array(W * H * 4);
  const face = spec.face || {};
  const isF = spec.gender === 'f';

  const skin = hexToRgb(palette.skinHex[(face.skin ?? idx) % palette.skinHex.length]);
  const hair = hexToRgb(palette.hairHex[(face.hairCol ?? idx) % palette.hairHex.length]);
  const dark = [42, 34, 40];
  const white = [250, 250, 252];

  // y 由上往下，buffer 第 0 列代表貼圖最下緣，因此寫入時翻轉
  const px = (x, y, rgb) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    const o = ((H - 1 - y) * W + x) * 4;
    data[o] = rgb[0];
    data[o + 1] = rgb[1];
    data[o + 2] = rgb[2];
    data[o + 3] = 255;
  };
  const rect = (x, y, w, h, rgb) => {
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) px(x + i, y + j, rgb);
  };

  rect(0, 0, W, H, skin);
  // 下巴與臉頰微陰影，營造方塊立體感
  rect(0, H - 3, W, 3, mixRgb(skin, [120, 80, 70], 0.16));

  // ---------- 髮型瀏海／鬢角 ----------
  const hs = spec.hairStyle || 'side_part_exec';
  const longSide = ['bob_cut', 'shoulder_lob', 'long_straight', 'wavy_long', 'pixie_short', 'low_ponytail'].includes(hs);
  const veryLong = ['long_straight', 'wavy_long', 'shoulder_lob'].includes(hs);
  let fringeDepth = 12;
  if (hs === 'buzz_cut') fringeDepth = 7;
  else if (hs === 'receding_senior') fringeDepth = 5;
  else if (hs === 'slick_back') fringeDepth = 8;
  else if (isF || longSide) fringeDepth = 15;
  else if (hs === 'bedhead_shaggy' || hs === 'messy_spikes') fringeDepth = 13;
  else if (hs === 'curly_short') fringeDepth = 12;
  if (hs === 'high_ponytail' || hs === 'elegant_updo') fringeDepth = 9;

  for (let x = 0; x < W; x += 1) {
    let d = fringeDepth;
    if (hs === 'messy_spikes' || hs === 'bedhead_shaggy' || hs === 'messy_bun') {
      d += Math.floor(pseudoRand(idx * 7 + x * 0.37) * 5) - 1;
    } else if (hs === 'middle_part') {
      d += Math.abs(x - 31.5) < 2 ? -4 : 2 - Math.floor(Math.abs(x - 31.5) / 10);
    } else if (hs === 'side_part_exec') {
      d += x < 18 ? 3 : x > 44 ? -2 : 0;
    } else if (hs === 'receding_senior') {
      d = x < 10 || x > 53 ? 11 : 4;
    } else if (isF || longSide) {
      d += Math.abs(x - 31.5) < 3 ? -1 : 0;
    }
    rect(x, 0, 1, Math.max(3, d), hair);
  }
  if (longSide || veryLong || isF) {
    const sideLen = veryLong ? 46 : hs === 'pixie_short' ? 26 : 34;
    rect(0, 0, 5, sideLen, hair);
    rect(W - 5, 0, 5, sideLen, hair);
  } else {
    rect(0, 0, 3, 22, hair);
    rect(W - 3, 0, 3, 22, hair);
  }

  // ---------- 眉毛 ----------
  const browCol = mixRgb(hair, [30, 24, 26], 0.4);
  const browY = fringeDepth + 3 > 26 ? 27 : Math.max(fringeDepth + 3, 24);
  if (isF) {
    rect(13, browY + 1, 7, 1, browCol);
    rect(15, browY, 5, 1, browCol);
    rect(44, browY + 1, 7, 1, browCol);
    rect(44, browY, 5, 1, browCol);
  } else {
    rect(12, browY, 9, 2, browCol);
    rect(43, browY, 9, 2, browCol);
  }

  // ---------- 眼睛（白底＋黑瞳＋高光） ----------
  const eyeY = 30;
  const drawEye = (ex, outerSign) => {
    rect(ex, eyeY, 7, 4, white);
    const pupilX = outerSign < 0 ? ex + 2 : ex + 2;
    rect(pupilX, eyeY, 3, 4, dark);
    px(pupilX, eyeY, [255, 255, 255]);
    if (isF) {
      // 女生睫毛：上緣加粗眼線＋外側翹睫毛
      rect(ex - 1, eyeY - 1, 9, 1, dark);
      px(outerSign < 0 ? ex - 2 : ex + 8, eyeY - 2, dark);
      px(outerSign < 0 ? ex - 2 : ex + 8, eyeY - 1, dark);
    }
    if (face.tired) {
      rect(ex, eyeY + 5, 7, 1, mixRgb(skin, [96, 80, 130], 0.42));
    }
  };
  drawEye(14, -1);
  drawEye(43, 1);

  // ---------- 眼鏡 ----------
  if (spec.glasses && spec.glasses !== 'none') {
    const frame = spec.glasses === 'metal_thin' ? [196, 170, 120] : [28, 30, 36];
    const round = spec.glasses === 'round_nerd';
    const thin = spec.glasses === 'metal_thin';
    const drawFrame = (x0) => {
      const x1 = x0 + 11;
      const y0 = eyeY - 3;
      const y1 = eyeY + 6;
      for (let x = x0; x <= x1; x += 1) {
        if (!(round && (x === x0 || x === x1))) {
          px(x, y0, frame);
          px(x, y1, frame);
        }
      }
      for (let y = y0; y <= y1; y += 1) {
        if (!(round && (y === y0 || y === y1))) {
          px(x0, y, frame);
          px(x1, y, frame);
        }
      }
      if (!thin) {
        for (let x = x0; x <= x1; x += 1) px(x, y0 + 1, frame);
      }
    };
    drawFrame(12);
    drawFrame(41);
    rect(24, eyeY, 17, 1, frame);
    rect(0, eyeY, 12, 1, frame);
    rect(W - 11, eyeY, 11, 1, frame);
  }

  // ---------- 鼻子、腮紅、嘴巴 ----------
  const noseCol = mixRgb(skin, [150, 90, 80], 0.32);
  rect(30, 37, 4, 3, noseCol);
  if (isF || face.blush) {
    const blush = [246, 138, 156];
    rect(10, 38, 6, 3, mixRgb(skin, blush, 0.62));
    rect(48, 38, 6, 3, mixRgb(skin, blush, 0.62));
  }

  const lipHex = {
    rose: [214, 112, 128], coral: [232, 120, 106], natural: [176, 100, 90], red: [196, 62, 72],
  };
  const lip = isF ? (lipHex[face.lip] || lipHex.rose) : [150, 84, 78];
  const mouth = face.mouth || 'warm_smile';
  if (mouth === 'smirk') {
    rect(25, 47, 12, 1, lip);
    rect(37, 46, 3, 1, lip);
    px(40, 45, lip);
  } else if (mouth === 'gentle_smile') {
    rect(26, 47, 12, 1, lip);
    px(25, 46, lip);
    px(38, 46, lip);
  } else {
    rect(24, 47, 16, 1, lip);
    rect(25, 48, 14, 1, mixRgb(lip, [255, 255, 255], 0.45));
    px(23, 46, lip);
    px(24, 46, lip);
    px(39, 46, lip);
    px(40, 46, lip);
  }
  if (isF) rect(28, 49, 8, 1, mixRgb(lip, skin, 0.4));

  // ---------- 鬍渣 ----------
  const fh = face.facialHair || 'none';
  if (fh !== 'none') {
    const stubble = mixRgb(skin, hair, 0.55);
    const dense = fh.includes('beard') || fh.includes('goatee') || fh === 'full';
    for (let y = 42; y < 60; y += 1) {
      for (let x = 8; x < 56; x += 1) {
        if (y < 50 && x > 22 && x < 42 && y > 44 && y < 49) continue; // 嘴巴留白
        const r = pseudoRand(idx * 3.1 + x * 12.9898 + y * 78.233);
        if (r < (dense ? 0.78 : 0.30)) px(x, y, stubble);
      }
    }
  }

  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 建立麥塊方塊人骨架。
 * @param {object} args
 * @param {object} args.spec 同仁／路人規格（名冊資料）
 * @param {number} args.idx 序號（影響身高、髮色與臉部細節）
 * @param {boolean} args.isTouch 觸控裝置（減少陰影開銷）
 * @param {object} args.sharedGeo buildMinecraftSharedGeometries() 傳回的共用幾何
 * @param {Function} args.getCachedMat (key, factory) => material
 * @param {Function} [args.attachProps] (spec, leftHand, rightHand) 掛上平板、筆電、冰咖啡等手持物
 * @param {object} [args.palette] 與名冊配色對應的調色盤（預設已內建）
 * @param {boolean} [args.isOutdoor] 戶外路人（不掛員工識別證）
 */
export function buildMinecraftRig({
  spec,
  idx = 0,
  isTouch = false,
  sharedGeo,
  getCachedMat,
  attachProps,
  palette = DEFAULT_PALETTE,
  isOutdoor = false,
}) {
  const geo = sharedGeo || buildMinecraftSharedGeometries();
  const matOf = typeof getCachedMat === 'function'
    ? getCachedMat
    : (key, factory) => factory();
  const pal = {
    skinHex: palette.skinHex || DEFAULT_PALETTE.skinHex,
    hairHex: palette.hairHex || DEFAULT_PALETTE.hairHex,
    ribbonHex: palette.ribbonHex || DEFAULT_PALETTE.ribbonHex,
    tops: palette.tops || DEFAULT_PALETTE.tops,
    bottoms: palette.bottoms || DEFAULT_PALETTE.bottoms,
    shoes: palette.shoes || DEFAULT_PALETTE.shoes,
  };

  const dress = spec.dress || 'business_casual';
  const isFemale = spec.gender === 'f';
  const isSloppy = dress.startsWith('sloppy_');
  const isShortSleeve = dress.includes('_tee_');
  const isShorts = dress.includes('_shorts');
  const isSkirt = dress.includes('_skirt');
  const isFormal = dress.startsWith('formal_');
  const isPmVest = dress === 'smart_pm_vest';
  const castShadow = !isTouch;

  const skinIdx = (spec.face?.skin ?? idx) % pal.skinHex.length;
  const hairIdx = (spec.face?.hairCol ?? idx) % pal.hairHex.length;
  const ribbonIdx = idx % pal.ribbonHex.length;

  const mk = (key, color, rough = 0.82, metal = 0.02) =>
    matOf(key, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.24 }));

  const skinMat = mk(`mc_skin_${skinIdx}`, pal.skinHex[skinIdx], 0.7);
  const hairMat = mk(`mc_hair_${hairIdx}`, pal.hairHex[hairIdx], 0.72);
  const ribbonMat = mk(`mc_ribbon_${ribbonIdx}`, pal.ribbonHex[ribbonIdx], 0.52, 0.04);
  const topMat = mk(`mc_top_${spec.top}`, pal.tops[spec.top] ?? pal.tops.pmOat ?? 0xeadfce, isFormal ? 0.68 : 0.84);
  const bottomMat = mk(
    `mc_bot_${spec.bottom}`,
    pal.bottoms[spec.bottom] ?? pal.bottoms.charcoal ?? 0x39404a,
    0.82
  );
  const whiteMat = mk('mc_white', 0xfbf9f5, 0.78);
  const sleeveMat = isPmVest ? whiteMat : topMat;
  const tieColors = [0x91303d, 0x294872, 0x9aa8b6];
  const tieMat = mk(`mc_tie_${idx % tieColors.length}`, tieColors[idx % tieColors.length], 0.5, 0.05);
  const darkMat = mk('mc_dark', 0x20232a, 0.4, 0.2);

  const bodyRig = new THREE.Group();
  bodyRig.name = 'MinecraftRig';
  const scaleH = isFemale ? 1.06 + (idx % 3) * 0.014 : 1.12 + (idx % 3) * 0.016;
  bodyRig.scale.setScalar(scaleH);

  const addBox = (parent, w, h, d, mat, x, y, z, shadow = false) => {
    const m = new THREE.Mesh(geo.box(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow && castShadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // ---------- 骨盆（基準高度 0.44，與動森／政策島一致） ----------
  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.y = 0.44;
  bodyRig.add(pelvisPivot);
  addBox(pelvisPivot, 0.31, 0.13, 0.18, bottomMat, 0, 0, 0);
  if (isSkirt) {
    addBox(pelvisPivot, 0.35, 0.17, 0.22, bottomMat, 0, -0.06, 0);
  }

  // ---------- 軀幹 ----------
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.02;
  pelvisPivot.add(torsoPivot);
  addBox(torsoPivot, 0.30, 0.36, 0.17, topMat, 0, 0.19, 0, true);

  if (isFormal) {
    addBox(torsoPivot, 0.085, 0.21, 0.006, whiteMat, 0, 0.255, 0.0875);
    if (!isFemale && (dress === 'formal_suit' || spec.rank === 'exec')) {
      addBox(torsoPivot, 0.028, 0.17, 0.008, tieMat, 0, 0.245, 0.091);
    }
    // 西裝領口兩片翻領
    const lapelL = addBox(torsoPivot, 0.04, 0.19, 0.008, topMat, -0.058, 0.26, 0.089);
    lapelL.rotation.z = 0.28;
    const lapelR = addBox(torsoPivot, 0.04, 0.19, 0.008, topMat, 0.058, 0.26, 0.089);
    lapelR.rotation.z = -0.28;
  } else if (isPmVest) {
    addBox(torsoPivot, 0.12, 0.24, 0.006, whiteMat, 0, 0.23, 0.0875);
  } else if (dress.startsWith('sloppy_hoodie')) {
    addBox(torsoPivot, 0.21, 0.07, 0.06, topMat, 0, 0.36, -0.095);
    addBox(torsoPivot, 0.20, 0.07, 0.008, topMat, 0, 0.07, 0.089);
  } else if (dress === 'sloppy_flannel_open') {
    addBox(torsoPivot, 0.10, 0.28, 0.006, whiteMat, 0, 0.19, 0.0875);
  }

  // 員工識別證（非西裝同仁、非戶外路人配戴）
  if (!isFormal && !isOutdoor) {
    addBox(torsoPivot, 0.02, 0.19, 0.006, mk('mc_lanyard', 0x1e7488, 0.68), 0, 0.27, 0.0875);
    addBox(torsoPivot, 0.06, 0.08, 0.008, mk('mc_badge', 0xf8fafc, 0.32), 0, 0.14, 0.09);
  }

  // ---------- 頭部（含 64×64 像素臉、立體方塊髮型、眼鏡） ----------
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.37;
  torsoPivot.add(headPivot);

  const headMesh = addBox(headPivot, 0.34, 0.34, 0.34, skinMat, 0, 0.18, 0, true);
  headMesh.name = 'MinecraftHead';

  const faceTex = paintFacePixels(spec, idx, pal);
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.74,
    metalness: 0.01,
    envMapIntensity: 0.24,
  });
  const facePlane = new THREE.Mesh(geo.facePlane, faceMat);
  facePlane.position.set(0, 0.18, 0.1715);
  headPivot.add(facePlane);

  // 髮型：頂蓋 + 後腦 + 鬢角 + 款式專屬配件
  const hs = spec.hairStyle || 'side_part_exec';
  const veryLong = ['long_straight', 'wavy_long', 'shoulder_lob'].includes(hs);
  const midLong = ['bob_cut', 'pixie_short', 'low_ponytail', 'high_ponytail'].includes(hs);
  let capH = 0.075;
  let backH = isFemale ? 0.30 : 0.24;
  let sideH = isFemale ? 0.22 : 0.15;
  if (hs === 'buzz_cut') { capH = 0.04; backH = 0.12; sideH = 0.08; }
  else if (hs === 'receding_senior') { capH = 0.03; backH = 0.2; sideH = 0.15; }
  else if (veryLong) { backH = hs === 'shoulder_lob' ? 0.40 : 0.56; sideH = 0.30; }
  else if (midLong) { backH = 0.32; sideH = 0.26; }
  const capW = hs === 'receding_senior' ? 0.30 : 0.36;
  addBox(headPivot, capW, capH, 0.36, hairMat, 0, 0.18 + 0.17 + capH / 2 - 0.005, 0, true);
  addBox(headPivot, 0.36, backH, 0.05, hairMat, 0, 0.35 - backH / 2, -0.165, true);
  addBox(headPivot, 0.025, sideH, 0.30, hairMat, -0.1825, 0.35 - sideH / 2, -0.02);
  addBox(headPivot, 0.025, sideH, 0.30, hairMat, 0.1825, 0.35 - sideH / 2, -0.02);

  if (hs === 'messy_spikes' || hs === 'bedhead_shaggy') {
    for (let i = 0; i < 5; i += 1) {
      const r = pseudoRand(idx * 5 + i);
      const sp = addBox(headPivot, 0.07, 0.07 + r * 0.05, 0.07, hairMat, -0.14 + i * 0.07, 0.43 + r * 0.03, 0.05 - (i % 2) * 0.1);
      sp.rotation.z = (r - 0.5) * 0.5;
    }
  } else if (hs === 'curly_short') {
    for (let i = 0; i < 6; i += 1) {
      addBox(headPivot, 0.09, 0.07, 0.09, hairMat, -0.12 + (i % 3) * 0.12, 0.43, -0.08 + Math.floor(i / 3) * 0.16);
    }
  } else if (hs === 'messy_bun' || hs === 'elegant_updo') {
    addBox(headPivot, 0.14, 0.12, 0.14, hairMat, 0, 0.47, -0.07, true);
    if (isFemale) addBox(headPivot, 0.16, 0.03, 0.16, ribbonMat, 0, 0.415, -0.07);
  } else if (hs === 'high_ponytail') {
    const tail = addBox(headPivot, 0.07, 0.30, 0.07, hairMat, 0, 0.27, -0.23, true);
    tail.rotation.x = 0.22;
    addBox(headPivot, 0.09, 0.04, 0.09, ribbonMat, 0, 0.40, -0.2);
  } else if (hs === 'low_ponytail') {
    const tail = addBox(headPivot, 0.07, 0.30, 0.07, hairMat, 0, 0.10, -0.23, true);
    tail.rotation.x = 0.12;
    addBox(headPivot, 0.09, 0.04, 0.09, ribbonMat, 0, 0.24, -0.2);
  } else if (isFemale && (hs === 'wavy_long' || hs === 'long_straight' || hs === 'shoulder_lob')) {
    addBox(headPivot, 0.05, 0.05, 0.05, ribbonMat, 0.19, 0.33, 0.1);
  }

  // 頭戴式耳機
  if (spec.prop === 'headphones') {
    const band = addBox(headPivot, 0.40, 0.03, 0.04, mk('mc_hp_band', 0x2a2f38, 0.34, 0.38), 0, 0.395, 0);
    band.rotation.z = 0;
    const accent = mk('mc_hp_cup', 0xd8b27c, 0.28, 0.62);
    addBox(headPivot, 0.05, 0.11, 0.11, accent, -0.205, 0.18, 0);
    addBox(headPivot, 0.05, 0.11, 0.11, accent, 0.205, 0.18, 0);
  }

  // ---------- 雙臂（肩／肘樞紐與動森骨架同位置） ----------
  const buildArm = (sideSign) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(sideSign * 0.205, 0.345, 0);
    torsoPivot.add(shoulderPivot);

    if (isShortSleeve) {
      addBox(shoulderPivot, 0.105, 0.09, 0.105, sleeveMat, 0, -0.035, 0, true);
      addBox(shoulderPivot, 0.10, 0.08, 0.10, skinMat, 0, -0.12, 0);
    } else {
      addBox(shoulderPivot, 0.105, 0.17, 0.105, sleeveMat, 0, -0.075, 0, true);
    }

    const elbowPivot = new THREE.Group();
    elbowPivot.position.y = -0.16;
    shoulderPivot.add(elbowPivot);
    addBox(elbowPivot, 0.10, 0.16, 0.10, isShortSleeve ? skinMat : sleeveMat, 0, -0.07, 0, true);
    if (!isShortSleeve && !isSloppy) {
      addBox(elbowPivot, 0.106, 0.025, 0.106, whiteMat, 0, -0.132, 0);
    }

    const hand = new THREE.Mesh(geo.hand, skinMat);
    hand.position.y = -0.158;
    hand.castShadow = false;
    hand.userData.mcHand = true;
    elbowPivot.add(hand);
    // 讓以 `arm.hand` 取手的舊版道具函式也能直接吃到手部網格
    hand.hand = hand;

    return { shoulderPivot, elbowPivot, hand };
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  attachProps?.(spec, leftArm.hand, rightArm.hand);

  // ---------- 雙腿與像素鞋履（西裝皮鞋／球鞋／台灣經典藍白拖） ----------
  const shoeKey =
    spec.footwear === 'oxford'
      ? (idx % 2 === 0 ? 'oxfordDark' : 'oxfordBrown')
      : spec.footwear === 'heels'
        ? 'heelsDark'
        : spec.footwear === 'sneaker'
          ? 'sneakerWhite'
          : 'loaferTaupe';
  const shoeMat = mk(`mc_shoe_${shoeKey}`, pal.shoes[shoeKey] ?? 0x2b2019, shoeKey.startsWith('oxford') ? 0.28 : 0.52);
  const slipperBlue = mk('mc_slip_blue', 0x1f6ec7, 0.65);
  const slipperWhite = mk('mc_slip_white', 0xf6f7f9, 0.62);
  const slipperBlack = mk('mc_slip_black', 0x282c33, 0.65);
  const flipNavy = mk('mc_flip_navy', 0x2a4464, 0.68);
  const clogGrey = mk('mc_clog_grey', 0x8994a0, 0.58);

  const addFootwear = (kneePivot) => {
    const fw = spec.footwear;
    if (fw === 'blue_white_slipper') {
      addBox(kneePivot, 0.13, 0.025, 0.19, slipperBlue, 0, -0.2175, 0.03);
      addBox(kneePivot, 0.115, 0.03, 0.15, skinMat, 0, -0.19, 0.03);
      addBox(kneePivot, 0.132, 0.02, 0.05, slipperWhite, 0, -0.183, 0.06);
      addBox(kneePivot, 0.134, 0.008, 0.05, slipperBlue, 0, -0.173, 0.06);
    } else if (fw === 'black_slide') {
      addBox(kneePivot, 0.13, 0.025, 0.19, slipperBlack, 0, -0.2175, 0.03);
      addBox(kneePivot, 0.115, 0.03, 0.15, skinMat, 0, -0.19, 0.03);
      addBox(kneePivot, 0.132, 0.022, 0.07, slipperBlack, 0, -0.183, 0.05);
    } else if (fw === 'flip_flop') {
      addBox(kneePivot, 0.13, 0.02, 0.19, flipNavy, 0, -0.22, 0.03);
      addBox(kneePivot, 0.115, 0.03, 0.15, skinMat, 0, -0.195, 0.03);
      addBox(kneePivot, 0.02, 0.02, 0.07, slipperBlack, 0, -0.18, 0.06);
      addBox(kneePivot, 0.12, 0.008, 0.012, slipperBlack, 0, -0.178, 0.045);
    } else if (fw === 'clog_slipper') {
      addBox(kneePivot, 0.135, 0.06, 0.2, clogGrey, 0, -0.205, 0.035, true);
    } else {
      addBox(kneePivot, 0.13, 0.05, 0.18, shoeMat, 0, -0.205, 0.03, true);
      if (fw === 'sneaker') {
        addBox(kneePivot, 0.134, 0.012, 0.184, whiteMat, 0, -0.226, 0.03);
      }
      if (fw === 'heels') {
        addBox(kneePivot, 0.05, 0.05, 0.04, shoeMat, 0, -0.205, -0.04);
      }
    }
  };

  const buildLeg = (sideSign) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(sideSign * 0.075, -0.02, 0);
    pelvisPivot.add(hipPivot);

    if (isSkirt) {
      addBox(hipPivot, 0.13, 0.20, 0.14, skinMat, 0, -0.09, 0, true);
    } else if (isShorts) {
      addBox(hipPivot, 0.135, 0.11, 0.145, bottomMat, 0, -0.045, 0, true);
      addBox(hipPivot, 0.12, 0.09, 0.13, skinMat, 0, -0.145, 0);
    } else {
      addBox(hipPivot, 0.13, 0.20, 0.14, bottomMat, 0, -0.09, 0, true);
    }

    const kneePivot = new THREE.Group();
    kneePivot.position.y = -0.19;
    hipPivot.add(kneePivot);
    addBox(kneePivot, 0.12, 0.18, 0.13, isShorts || isSkirt ? skinMat : bottomMat, 0, -0.09, 0, true);
    addFootwear(kneePivot);
    return { hipPivot, kneePivot };
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // 避免未使用變數告警（深色材質保留給日後眼鏡立體框擴充）
  void darkMat;

  return {
    bodyRig,
    rig: { pelvisPivot, torsoPivot, headPivot, leftArm, rightArm, leftLeg, rightLeg },
    ownedDisposables: [faceMat, faceTex],
  };
}
