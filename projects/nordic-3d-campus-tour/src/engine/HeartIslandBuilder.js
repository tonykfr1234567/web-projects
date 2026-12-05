import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * HEART 政策島（https://puma.taipei/heart-island）霧面黏土微縮公仔建構器
 * 忠實重現政策島實機公仔美學：
 * - 圓潤霧面軟質黏土／乙烯基公仔質感（高粗糙度、零黑邊描線、溫潤莫蘭迪與暖橘配色）
 * - ~2.35 頭身純圓球頭直接落於圓潤膠囊軀幹上（無細長脖子、無鼻子）
 * - 立體黑豆橢圓眼（女生附晶亮高光與微翹睫毛）、招牌 3D 凸起粉紅橢圓腮紅膠囊、極簡無嘴或細弧微笑
 * - 粗框立體圓眼鏡、Puma 同款立體背心＋圓形胸章、雙排扣針織開襟外套、工程師藍白拖／黑運動拖
 * - 男女 17 款霧面黏土髮型 100% 獨立零重疊（男 8 款含 Puma 招牌泡泡捲球／澎鬆抓髮；女 9 款含圓弧鮑伯／雙丸子／高馬尾）
 */

function mergeParts(parts) {
  const normalized = parts.map(({ geo, pos, rot, scale }) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(rot?.[0] || 0, rot?.[1] || 0, rot?.[2] || 0)
    );
    const p = new THREE.Vector3(pos?.[0] || 0, pos?.[1] || 0, pos?.[2] || 0);
    const s = new THREE.Vector3(scale?.[0] ?? 1, scale?.[1] ?? 1, scale?.[2] ?? 1);
    m.compose(p, q, s);
    g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    return g;
  });
  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  return merged;
}

// 政策島溫潤霧面黏土配色表（對齊 puma.taipei/heart-island 暖橘、鼠尾草綠、焦糖棕、湖水藍與莫蘭迪色系）
export const HEART_CLAY_PALETTE = {
  skinHex: ['#f2c8a7', '#e6b793', '#d9a47e', '#c8916b'],
  hairHex: ['#1d1816', '#33241c', '#533928', '#2a262c'],
  blushMaleHex: '#ec9c94',
  blushFemaleHex: '#f58ca0',
  badgePinHex: ['#2f9e8e', '#e55628', '#e2a33a', '#4d82b8', '#d96b83'],
  scarfAccentHex: ['#2f9e8e', '#e55628', '#dca23c', '#5c85b5', '#d6788e'],
  hairAccentHex: ['#e55628', '#f0a64b', '#3ca595', '#e47c96', '#7b84cf'],
  tops: {
    // 工程師偏溫暖霧面莫蘭迪／政策島鼠尾草與磚橘色調
    hoodieCharcoal: 0x4b535e,
    hoodieOlive: 0x5d967e,     // 經典政策島鼠尾草青綠（同截圖左公仔）
    hoodieNavy: 0x3e5c7a,
    hoodieSage: 0x6ea68e,
    techSlate: 0x5c768e,
    techBlack: 0x343942,
    techOlive: 0x63947a,
    techNavy: 0x3c5b7c,
    techSage: 0x73a88f,
    flannelRust: 0xde633a,     // 政策島招牌暖橘紅（同 Puma 背心色系）
    flannelBlue: 0x4f7ba3,
    // 主管正式霧面西裝／開襟外套（保有政策島焦糖棕與深炭藍質感）
    suitNavy: 0x2d435f,
    suitCharcoal: 0x3d4450,
    suitBlack: 0x2a2e36,
    suitTaupe: 0x9c7248,       // 政策島暖焦糖駝色大衣（同截圖自訂角色）
    suitIvory: 0xf4eee4,
    // PM／業務／管理知性霧面毛衣與背心
    pmMistBlue: 0x6e9bc0,
    pmOat: 0xe6d4bc,
    pmIvory: 0xf7f2e8,
    pmSage: 0x6ba188,
    pmVestNavy: 0x385575,
    pmVestCharcoal: 0xe25b2d,  // 政策島 Puma 橘紅背心點綴！
  },
  bottoms: {
    jeans: 0x4a6484,
    jeansDark: 0x323b4a,
    charcoal: 0x383d46,
    black: 0x252830,
    navy: 0x2d3c52,
    khaki: 0xb79f80,
    shortsCharcoal: 0x454c57,
    shortsNavy: 0x364b68,
    shortsKhaki: 0xb29876,
    sweatpantsGrey: 0x7a818c,
  },
  shoes: {
    oxfordDark: 0x2a201b,
    oxfordBrown: 0x5c3c28,
    heelsDark: 0x3a2a36,
    loaferTaupe: 0x7a6250,
    sneakerWhite: 0xf5f1e8,    // Puma 同款純白厚底方圓鞋！
    clogGrey: 0x86919c,
  },
};

/**
 * 依據部門代碼回傳 HEART 政策島風格圓形單字標章（對應截圖中「公」「長」圓形粉彩徽章）
 */
export function getHeartIslandDeptBadge(spec) {
  const code = String(spec.deptCode || '');
  if (spec.isOutdoor || code === '1F' || code === '園區' || code.includes('棟') || code.includes('公園') || code.includes('北側') || code.includes('南側') || code === '1F-4F' || code === '6F') {
    return { char: '園', bg: '#e3f3ee', fg: '#1f7a68', accent: '#2f9e8e' };
  }
  if (code === '1000') return { char: '總', bg: '#fde9df', fg: '#c9431a', accent: '#e55628' };
  if (code.startsWith('5')) return { char: '研', bg: '#e2f1ea', fg: '#236e56', accent: '#2f9e8e' };
  if (code === '4100') return { char: '硬', bg: '#e4eef8', fg: '#24588a', accent: '#3b73a8' };
  if (code === '3300') return { char: '產', bg: '#e7eff4', fg: '#2d5c78', accent: '#427aa1' };
  if (code === '2000' || code === '2001' || code === '2100' || code === '7000') {
    return { char: '業', bg: '#fdf0df', fg: '#b36319', accent: '#e57a28' };
  }
  if (code === '8000' || code === '8100') return { char: '專', bg: '#eae8fa', fg: '#53459e', accent: '#7263c2' };
  if (code === '6400' || code === '2200' || code === '3000') {
    return { char: '運', bg: '#e5f1f6', fg: '#276580', accent: '#3d8aa8' };
  }
  if (code === '6100') return { char: '財', bg: '#fae8ee', fg: '#a83c63', accent: '#d15a85' };
  if (code === '6300') return { char: '資', bg: '#e5eff7', fg: '#2a5f8a', accent: '#3c7eb3' };
  if (code === '2300') return { char: '服', bg: '#f6eddf', fg: '#966224', accent: '#c98838' };
  return { char: '管', bg: '#eef1e6', fg: '#4b6844', accent: '#6d8f64' };
}

/**
 * 預建所有 HEART 政策島共用幾何（一次建置、83 位角色共用，維持超低 Draw Calls 與零 VRAM 浪費）
 */
export function buildHeartIslandSharedGeometries() {
  // 1. 政策島圓潤膠囊軀幹（男較厚實、女略纖細，頂端呈柔和半球與大圓頭無縫銜接）
  const torsoM = new THREE.CapsuleGeometry(0.156, 0.145, 10, 22);
  torsoM.scale(1.0, 1.0, 0.90);
  torsoM.translate(0, 0.198, 0);

  const torsoF = new THREE.CapsuleGeometry(0.142, 0.148, 10, 22);
  torsoF.scale(0.98, 1.0, 0.90);
  torsoF.translate(0, 0.194, 0);

  // 政策島 Puma 同款立體開襟背心／西裝外罩（左右圓潤黏土外殼＋完整背部包覆，正中央留出俐落白襯衫線條！）
  const buildOuterShell = (r, h, gapHalfAngle = 0.26) => {
    const phiLen = Math.PI * 2 - gapHalfAngle * 2;
    const phiStart = gapHalfAngle; // Three.js Cylinder phi=0 在 +Z，從 +gapHalfAngle 繞背後到 2PI - gapHalfAngle，正前方留出白襯衫開口
    const shell = new THREE.CylinderGeometry(r * 0.96, r, h, 24, 1, true, phiStart, phiLen);
    shell.scale(1.0, 1.0, 0.91);
    const topCap = new THREE.TorusGeometry(r * 0.94, 0.017, 8, 22, phiLen);
    topCap.rotateX(Math.PI / 2);
    topCap.rotateY(-Math.PI * 0.5 - gapHalfAngle);
    topCap.scale(1.0, 1.0, 0.91);
    const botCap = new THREE.TorusGeometry(r * 0.98, 0.017, 8, 22, phiLen);
    botCap.rotateX(Math.PI / 2);
    botCap.rotateY(-Math.PI * 0.5 - gapHalfAngle);
    botCap.scale(1.0, 1.0, 0.91);
    const merged = mergeParts([
      { geo: shell, pos: [0, 0.20, 0] },
      { geo: topCap, pos: [0, 0.20 + h * 0.5, 0] },
      { geo: botCap, pos: [0, 0.20 - h * 0.5, 0] },
    ]);
    shell.dispose();
    topCap.dispose();
    botCap.dispose();
    return merged;
  };
  const vestShellM = buildOuterShell(0.165, 0.255, 0.26);
  const vestShellF = buildOuterShell(0.151, 0.248, 0.26);

  // 政策島女生霧面黏土 A 字傘裙（由下往上排列頂點確保 LatheGeometry 法線 100% 朝外、正面完全實心平滑！）
  const skirtPts = [
    new THREE.Vector2(0.0, -0.130),
    new THREE.Vector2(0.178, -0.130),
    new THREE.Vector2(0.188, -0.115),
    new THREE.Vector2(0.168, -0.01),
    new THREE.Vector2(0.146, 0.08),
    new THREE.Vector2(0.0, 0.08),
  ];
  const skirtClay = new THREE.LatheGeometry(skirtPts, 24);
  skirtClay.scale(1.0, 1.0, 0.91);
  skirtClay.computeVertexNormals();

  // 政策島細節配件：圓形立體胸章（同 Puma 橘背心上的青綠圓章）、白口袋標牌、針織外套圓鈕扣與前袋、小領巾／領帶
  const roundBadge = new THREE.CylinderGeometry(0.031, 0.031, 0.016, 16);
  roundBadge.rotateX(Math.PI / 2);

  const chestTag = new THREE.BoxGeometry(0.044, 0.088, 0.020);
  const buttonDot = new THREE.SphereGeometry(0.013, 10, 8);
  const cardiganButtons = mergeParts([
    { geo: buttonDot, pos: [0, 0.235, 0.148] },
    { geo: buttonDot, pos: [0, 0.155, 0.150] },
  ]);
  const pocketBox = new THREE.BoxGeometry(0.056, 0.052, 0.018);
  const cardiganPockets = mergeParts([
    { geo: pocketBox, pos: [-0.072, 0.125, 0.136], rot: [0, -0.35, 0] },
    { geo: pocketBox, pos: [0.072, 0.125, 0.136], rot: [0, 0.35, 0] },
  ]);
  buttonDot.dispose();
  pocketBox.dispose();

  const scarfKnot = new THREE.SphereGeometry(0.028, 10, 8);
  const scarfTab = new THREE.CapsuleGeometry(0.018, 0.068, 6, 10);
  const clayTieOrScarf = mergeParts([
    { geo: scarfKnot, pos: [0, 0.318, 0.126], scale: [1.15, 0.85, 0.85] },
    { geo: scarfTab, pos: [0, 0.258, 0.138], rot: [0.06, 0, 0], scale: [1.05, 1.0, 0.55] },
  ]);
  scarfKnot.dispose();
  scarfTab.dispose();

  // 工程師帽 T 圓潤兜帽＋袋鼠前袋＋雙條可愛拉繩
  const hoodBack = new THREE.SphereGeometry(0.132, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const hoodiePocket = new THREE.CapsuleGeometry(0.046, 0.115, 6, 12);
  hoodiePocket.rotateZ(Math.PI / 2);
  hoodiePocket.scale(1.0, 1.0, 0.58);
  const stringGeo = new THREE.CapsuleGeometry(0.006, 0.085, 4, 8);
  const hoodStrings = mergeParts([
    { geo: stringGeo, pos: [-0.036, 0.285, 0.146], rot: [0.08, 0, 0.06] },
    { geo: stringGeo, pos: [0.036, 0.285, 0.146], rot: [0.08, 0, -0.06] },
  ]);
  stringGeo.dispose();

  // 2. 政策島招牌純圓大頭（無突出耳朵、無三角形鼻子，光滑如精品盲盒公仔！）
  const headM = new THREE.SphereGeometry(0.242, 28, 22);
  headM.scale(1.03, 0.96, 0.99);
  headM.computeVertexNormals();

  const headF = new THREE.SphereGeometry(0.234, 28, 22);
  headF.scale(1.02, 0.96, 0.99);
  headF.computeVertexNormals();

  // 3. 3D 雕刻五官（精算貼合橢球表面，4K 放大依舊零鋸齒！）
  const buildEyeBeads = (rx, ry, rz, isFemale) => {
    const bead = new THREE.SphereGeometry(1, 14, 10);
    const ex = isFemale ? 0.066 : 0.068;
    const ey = 0.212;
    const dy = ey - 0.222;
    const ez = Math.sqrt(Math.max(0.01, 1 - (ex / rx) ** 2 - (dy / ry) ** 2)) * rz;
    const sw = isFemale ? 0.0205 : 0.0185;
    const sh = isFemale ? 0.0295 : 0.0268;
    const parts = [
      { geo: bead, pos: [-ex, ey, ez], rot: [0, -0.26, 0], scale: [sw, sh, 0.012] },
      { geo: bead, pos: [ex, ey, ez], rot: [0, 0.26, 0], scale: [sw, sh, 0.012] },
    ];
    if (isFemale) {
      // 女生專屬微翹立體小睫毛（讓極簡政策島風格依然一眼區分男生／女生！）
      const lash = new THREE.CapsuleGeometry(0.0042, 0.016, 4, 8);
      parts.push(
        { geo: lash, pos: [-(ex + 0.021), ey + 0.017, ez - 0.003], rot: [0, -0.34, 0.62] },
        { geo: lash, pos: [ex + 0.021, ey + 0.017, ez - 0.003], rot: [0, 0.34, -0.62] },
        { geo: lash, pos: [-(ex + 0.024), ey + 0.004, ez - 0.005], rot: [0, -0.36, 1.05] },
        { geo: lash, pos: [ex + 0.024, ey + 0.004, ez - 0.005], rot: [0, 0.36, -1.05] }
      );
      const merged = mergeParts(parts);
      bead.dispose();
      lash.dispose();
      return merged;
    }
    const merged = mergeParts(parts);
    bead.dispose();
    return merged;
  };
  const eyesMale = buildEyeBeads(0.249, 0.232, 0.240, false);
  const eyesFemale = buildEyeBeads(0.239, 0.225, 0.232, true);

  // 女生眼睛星光小白點（3D 圓球高光）
  const sparkDot = new THREE.SphereGeometry(0.0062, 10, 8);
  const eyeSparklesF = mergeParts([
    { geo: sparkDot, pos: [-0.073, 0.222, 0.230] },
    { geo: sparkDot, pos: [0.059, 0.222, 0.230] },
  ]);
  sparkDot.dispose();

  // 開心瞇眼弧線款（少量開朗角色穿插，增加群像生動感！）
  const happyArc = new THREE.TorusGeometry(0.022, 0.0052, 6, 14, Math.PI);
  const eyesHappyM = mergeParts([
    { geo: happyArc, pos: [-0.068, 0.208, 0.231], rot: [0, -0.25, 0] },
    { geo: happyArc, pos: [0.068, 0.208, 0.231], rot: [0, 0.25, 0] },
  ]);
  const eyesHappyF = mergeParts([
    { geo: happyArc, pos: [-0.066, 0.208, 0.224], rot: [0, -0.25, 0] },
    { geo: happyArc, pos: [0.066, 0.208, 0.224], rot: [0, 0.25, 0] },
  ]);
  happyArc.dispose();

  // 政策島最具辨識度靈魂標誌：雙頰 3D 凸起粉紅橢圓腮紅膠囊！
  const buildBlushPills = (rx, ry, rz) => {
    const pill = new THREE.SphereGeometry(1, 12, 8);
    const bx = rx * 0.48;
    const by = 0.172;
    const dy = by - 0.222;
    const bz = Math.sqrt(Math.max(0.01, 1 - (bx / rx) ** 2 - (dy / ry) ** 2)) * rz;
    const merged = mergeParts([
      { geo: pill, pos: [-bx, by, bz], rot: [0.14, -0.50, 0.06], scale: [0.029, 0.0138, 0.011] },
      { geo: pill, pos: [bx, by, bz], rot: [0.14, 0.50, -0.06], scale: [0.029, 0.0138, 0.011] },
    ]);
    pill.dispose();
    return merged;
  };
  const blushM = buildBlushPills(0.249, 0.232, 0.240);
  const blushF = buildBlushPills(0.239, 0.225, 0.232);

  // 政策島細弧 U 型微笑（同 step_32 左側自訂公仔）
  const smileArcBase = new THREE.TorusGeometry(0.028, 0.0048, 6, 16, Math.PI * 0.72);
  const smileM = mergeParts([
    { geo: smileArcBase, pos: [0, 0.184, 0.236], rot: [0.16, 0, Math.PI + Math.PI * 0.14] },
  ]);
  const smileF = mergeParts([
    { geo: smileArcBase, pos: [0, 0.184, 0.228], rot: [0.16, 0, Math.PI + Math.PI * 0.14] },
  ]);
  smileArcBase.dispose();

  // 政策島圓潤修剪短鬍（供 D015 曾昱辰等蓄鬍同仁）
  const beardCup = new THREE.SphereGeometry(0.245, 22, 12, Math.PI * 0.24, Math.PI * 0.52, Math.PI * 0.62, Math.PI * 0.26);
  beardCup.scale(1.03, 0.96, 1.0);
  beardCup.translate(0, 0.222, 0.004);

  // Puma 同款粗黑圓框眼鏡 & 細金圓框眼鏡（含鏡架側腳！）
  const buildClayGlasses = (ringR, tubeR, zOff) => {
    const ring = new THREE.TorusGeometry(ringR, tubeR, 10, 22);
    const bridge = new THREE.BoxGeometry(0.036, tubeR * 1.4, tubeR * 1.3);
    const temple = new THREE.BoxGeometry(0.010, tubeR * 1.1, 0.135);
    const merged = mergeParts([
      { geo: ring, pos: [-0.070, 0.212, zOff], rot: [0, -0.14, 0] },
      { geo: ring, pos: [0.070, 0.212, zOff], rot: [0, 0.14, 0] },
      { geo: bridge, pos: [0, 0.218, zOff + 0.005] },
      { geo: temple, pos: [-0.135, 0.214, zOff - 0.068], rot: [0, 0.26, 0] },
      { geo: temple, pos: [0.135, 0.214, zOff - 0.068], rot: [0, -0.26, 0] },
    ]);
    ring.dispose();
    bridge.dispose();
    temple.dispose();
    return merged;
  };
  const glassesBlackM = buildClayGlasses(0.056, 0.0112, 0.238);
  const glassesBlackF = buildClayGlasses(0.054, 0.0105, 0.231);
  const glassesThinM = buildClayGlasses(0.055, 0.0058, 0.238);
  const glassesThinF = buildClayGlasses(0.053, 0.0055, 0.231);

  // 4. 政策島圓筒分離感小手臂＋圓球小手（對齊 step_22 雙側膠囊袖與圓球手）
  const armUpperFull = new THREE.CapsuleGeometry(0.045, 0.095, 8, 14);
  armUpperFull.translate(0, -0.052, 0);
  const armUpperShort = new THREE.CapsuleGeometry(0.047, 0.052, 8, 14);
  armUpperShort.translate(0, -0.030, 0);
  const armUpperSkinExt = new THREE.CylinderGeometry(0.040, 0.038, 0.058, 12);
  armUpperSkinExt.translate(0, -0.092, 0);

  const armLowerFull = new THREE.CapsuleGeometry(0.043, 0.068, 8, 14);
  armLowerFull.translate(0, -0.038, 0);
  const armLowerSkin = new THREE.CapsuleGeometry(0.038, 0.064, 8, 14);
  armLowerSkin.translate(0, -0.038, 0);

  const ballHand = new THREE.SphereGeometry(0.042, 14, 10);

  // 5. 政策島直筒圓柱雙腿＋厚實方圓塊狀鞋（對齊 step_22 經典公仔腿與白底塊狀鞋！）
  const hipCap = new THREE.SphereGeometry(0.060, 12, 10);
  const thighCyl = new THREE.CylinderGeometry(0.058, 0.054, 0.19, 14);
  const thighShortsCyl = new THREE.CylinderGeometry(0.066, 0.062, 0.145, 14);
  const thighFull = mergeParts([
    { geo: hipCap, pos: [0, 0, 0] },
    { geo: thighCyl, pos: [0, -0.095, 0] },
  ]);
  const thighShortsFull = mergeParts([
    { geo: hipCap, pos: [0, 0, 0] },
    { geo: thighShortsCyl, pos: [0, -0.072, 0] },
  ]);
  const kneeCap = new THREE.SphereGeometry(0.052, 12, 10);
  const shinCyl = new THREE.CylinderGeometry(0.053, 0.049, 0.175, 14);
  const shinBareCyl = new THREE.CylinderGeometry(0.047, 0.043, 0.175, 14);
  const shinFull = mergeParts([
    { geo: kneeCap, pos: [0, 0, 0] },
    { geo: shinCyl, pos: [0, -0.088, 0] },
  ]);
  const shinBareFull = mergeParts([
    { geo: kneeCap, pos: [0, 0, 0] },
    { geo: shinBareCyl, pos: [0, -0.088, 0] },
  ]);
  hipCap.dispose();
  thighShortsCyl.dispose();
  kneeCap.dispose();
  shinCyl.dispose();
  shinBareCyl.dispose();

  // 方圓塊狀鞋鞋面與厚實奶油白鞋底（底面精準對齊 y = -0.228，落地零懸浮！）
  const blockMid = new THREE.BoxGeometry(0.106, 0.048, 0.128);
  const blockFront = new THREE.CylinderGeometry(0.053, 0.053, 0.048, 14);
  const blockShoeUpper = mergeParts([
    { geo: blockMid, pos: [0, -0.188, 0.014] },
    { geo: blockFront, pos: [0, -0.188, 0.074] },
  ]);
  const soleMid = new THREE.BoxGeometry(0.112, 0.024, 0.132);
  const soleFront = new THREE.CylinderGeometry(0.056, 0.056, 0.024, 14);
  const blockShoeSole = mergeParts([
    { geo: soleMid, pos: [0, -0.216, 0.015] },
    { geo: soleFront, pos: [0, -0.216, 0.075] },
  ]);
  blockMid.dispose();
  blockFront.dispose();
  soleMid.dispose();
  soleFront.dispose();

  // 政策島黏土風格工程師藍白拖／黑運動拖（塊狀平底＋厚黏土弧帶＋圓萌裸腳趾）
  const slipBaseBox = new THREE.BoxGeometry(0.114, 0.024, 0.145);
  const slipBaseToe = new THREE.CylinderGeometry(0.057, 0.057, 0.024, 14);
  const claySlipperBase = mergeParts([
    { geo: slipBaseBox, pos: [0, -0.216, 0.025] },
    { geo: slipBaseToe, pos: [0, -0.216, 0.095] },
  ]);
  slipBaseBox.dispose();
  slipBaseToe.dispose();
  const clayFootCap = new THREE.CapsuleGeometry(0.044, 0.082, 6, 12);
  const clayToe = new THREE.SphereGeometry(0.014, 8, 6);
  const clayBareFoot = mergeParts([
    { geo: clayFootCap, pos: [0, -0.194, 0.045], rot: [Math.PI / 2, 0, 0], scale: [1.06, 1.0, 0.66] },
    { geo: clayToe, pos: [-0.024, -0.198, 0.115] },
    { geo: clayToe, pos: [0.0, -0.198, 0.120] },
    { geo: clayToe, pos: [0.024, -0.198, 0.115] },
  ]);
  clayFootCap.dispose();
  clayToe.dispose();

  const claySlipperStrap = new THREE.CylinderGeometry(0.059, 0.059, 0.092, 14, 1, false, -Math.PI * 0.48, Math.PI * 0.96);
  const claySlipperStripe = new THREE.CylinderGeometry(0.061, 0.061, 0.028, 14, 1, false, -Math.PI * 0.45, Math.PI * 0.90);

  // 6. 政策島 17 款霧面黏土雕塑髮型（男 8 款 vs 女 9 款，100% 獨立零重疊！）
  // 核心基底：厚實光滑黏土西瓜皮帽（配合負 X 旋轉，正面呈政策島經典齊平直瀏海，背面完整包覆！）
  const hairCapM = new THREE.SphereGeometry(0.258, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.54);
  hairCapM.scale(1.03, 0.97, 1.0);
  const hairCapF = new THREE.SphereGeometry(0.250, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.54);
  hairCapF.scale(1.02, 0.97, 1.0);
  const hairCapBuzz = new THREE.SphereGeometry(0.249, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.50);
  hairCapBuzz.scale(1.03, 0.96, 1.0);

  // 男生 Puma 招牌蓬鬆泡泡球頭（對應 step_22 右側 Puma 公仔！多顆圓潤霧面黏土球疊成蓬鬆捲髮＋兩側耳上泡泡）
  const puff = new THREE.SphereGeometry(0.084, 14, 12);
  const hairPumaCurlyCluster = mergeParts([
    { geo: puff, pos: [0.0, 0.490, 0.015], scale: [1.18, 0.95, 1.12] },
    { geo: puff, pos: [-0.115, 0.465, 0.035], scale: [1.05, 0.92, 1.05] },
    { geo: puff, pos: [0.115, 0.465, 0.035], scale: [1.05, 0.92, 1.05] },
    { geo: puff, pos: [-0.205, 0.378, 0.010], scale: [0.95, 0.92, 0.95] }, // 招牌左右側圓球！
    { geo: puff, pos: [0.205, 0.378, 0.010], scale: [0.95, 0.92, 0.95] },
    { geo: puff, pos: [0.0, 0.455, -0.105], scale: [1.15, 0.96, 1.08] },
    { geo: puff, pos: [-0.125, 0.430, -0.095], scale: [1.0, 0.95, 1.0] },
    { geo: puff, pos: [0.125, 0.430, -0.095], scale: [1.0, 0.95, 1.0] },
    { geo: puff, pos: [-0.068, 0.422, 0.135], scale: [0.95, 0.72, 0.92] },
    { geo: puff, pos: [0.068, 0.422, 0.135], scale: [0.95, 0.72, 0.92] },
  ]);

  // 男生工程師隨性抓髮／呆毛黏土球簇（圓潤黏土語彙，不尖銳）
  const hairMessyClayTufts = mergeParts([
    { geo: puff, pos: [0.0, 0.482, 0.055], scale: [1.10, 0.78, 1.15] },
    { geo: puff, pos: [-0.115, 0.452, 0.045], rot: [0, 0, 0.35], scale: [0.96, 0.74, 1.08] },
    { geo: puff, pos: [0.115, 0.452, 0.045], rot: [0, 0, -0.35], scale: [0.96, 0.74, 1.08] },
    { geo: puff, pos: [0.040, 0.505, -0.035], scale: [0.92, 0.85, 0.92] },
    { geo: puff, pos: [-0.085, 0.432, -0.095], scale: [1.02, 0.82, 1.0] },
  ]);

  const cowlick = new THREE.CapsuleGeometry(0.028, 0.080, 6, 10);
  const hairBedheadClay = mergeParts([
    { geo: cowlick, pos: [0.025, 0.502, 0.010], rot: [0.15, 0, -0.38] },
    { geo: puff, pos: [-0.125, 0.438, 0.040], scale: [0.88, 0.70, 0.95] },
    { geo: puff, pos: [0.125, 0.438, 0.040], scale: [0.88, 0.70, 0.95] },
  ]);
  cowlick.dispose();

  // 男生主管俐落側分／中分黏土紋理脊
  const ridge = new THREE.CapsuleGeometry(0.045, 0.155, 8, 12);
  const hairSidePartRidge = mergeParts([
    { geo: ridge, pos: [-0.045, 0.448, 0.065], rot: [0.28, -0.25, 1.28], scale: [1.0, 1.0, 0.65] },
  ]);
  const hairMiddlePartRidge = mergeParts([
    { geo: ridge, pos: [-0.092, 0.412, 0.112], rot: [0.22, -0.35, 0.92], scale: [0.82, 0.72, 0.60] },
    { geo: ridge, pos: [0.092, 0.412, 0.112], rot: [0.22, 0.35, -0.92], scale: [0.82, 0.72, 0.60] },
  ]);
  ridge.dispose();

  // 女生圓弧霧面黏土鮑伯頭後罩（對應 step_32 左側角色：柔和圓潤內彎貼臉！）
  const bobPts = [
    new THREE.Vector2(0.246, 0.22),
    new THREE.Vector2(0.264, 0.10),
    new THREE.Vector2(0.256, -0.02),
    new THREE.Vector2(0.224, -0.10),
    new THREE.Vector2(0.185, -0.105),
  ];
  const hairClayBob = new THREE.LatheGeometry(bobPts, 26, Math.PI * 0.50, Math.PI * 1.00);
  hairClayBob.computeVertexNormals();

  // 女生柔順長直黏土背髮
  const longPts = [
    new THREE.Vector2(0.246, 0.22),
    new THREE.Vector2(0.264, 0.08),
    new THREE.Vector2(0.260, -0.11),
    new THREE.Vector2(0.244, -0.26),
    new THREE.Vector2(0.195, -0.29),
  ];
  const hairClayLong = new THREE.LatheGeometry(longPts, 26, Math.PI * 0.52, Math.PI * 0.96);
  hairClayLong.computeVertexNormals();

  // 女生圓潤貼臉側髮鬢（柔和黏土膠囊，絕不遮眼睛與腮紅）
  const cheekLock = new THREE.CapsuleGeometry(0.050, 0.18, 8, 12);
  const hairClaySideLocks = mergeParts([
    { geo: cheekLock, pos: [-0.214, 0.162, 0.048], rot: [0.06, 0, 0.10] },
    { geo: cheekLock, pos: [0.214, 0.162, 0.048], rot: [0.06, 0, -0.10] },
  ]);
  cheekLock.dispose();

  // 女生波浪長髮圓潤泡泡尾
  const hairClayWaveHem = mergeParts([
    { geo: puff, pos: [-0.175, 0.015, -0.075], scale: [1.05, 0.95, 1.05] },
    { geo: puff, pos: [-0.088, -0.012, -0.152], scale: [1.08, 0.95, 1.05] },
    { geo: puff, pos: [0.0, -0.018, -0.170], scale: [1.10, 0.95, 1.05] },
    { geo: puff, pos: [0.088, -0.012, -0.152], scale: [1.08, 0.95, 1.05] },
    { geo: puff, pos: [0.175, 0.015, -0.075], scale: [1.05, 0.95, 1.05] },
  ]);

  // 女生政策島雙丸子頭（兩顆圓滾滾霧面黏土大丸子）
  const bunSphere = new THREE.SphereGeometry(0.106, 16, 12);
  const hairClayTwinBuns = mergeParts([
    { geo: bunSphere, pos: [-0.168, 0.442, -0.055] },
    { geo: bunSphere, pos: [0.168, 0.442, -0.055] },
  ]);

  // 女生圓潤水滴狀黏土馬尾
  const ponyPts = [
    new THREE.Vector2(0.044, 0.11),
    new THREE.Vector2(0.098, 0.01),
    new THREE.Vector2(0.088, -0.12),
    new THREE.Vector2(0.044, -0.22),
    new THREE.Vector2(0.0, -0.24),
  ];
  const hairClayPonytail = new THREE.LatheGeometry(ponyPts, 18);
  hairClayPonytail.computeVertexNormals();

  // 女生政策島圓點小髮夾與圓潤髮箍
  const dotClip = new THREE.SphereGeometry(0.022, 10, 8);
  const hairClayClips = mergeParts([
    { geo: dotClip, pos: [0.162, 0.348, 0.145], scale: [1.25, 0.72, 0.62] },
    { geo: dotClip, pos: [0.188, 0.312, 0.122], scale: [1.05, 0.65, 0.58] },
  ]);
  dotClip.dispose();
  puff.dispose();

  return {
    torsoM,
    torsoF,
    vestShellM,
    vestShellF,
    skirtClay,
    roundBadge,
    chestTag,
    cardiganButtons,
    cardiganPockets,
    clayTieOrScarf,
    hoodBack,
    hoodiePocket,
    hoodStrings,
    pelvis: new THREE.SphereGeometry(0.146, 16, 12),
    collarRing: new THREE.TorusGeometry(0.082, 0.020, 8, 18),
    headM,
    headF,
    eyesMale,
    eyesFemale,
    eyeSparklesF,
    eyesHappyM,
    eyesHappyF,
    blushM,
    blushF,
    smileM,
    smileF,
    beardCup,
    glassesBlackM,
    glassesBlackF,
    glassesThinM,
    glassesThinF,
    armUpperFull,
    armUpperShort,
    armUpperSkinExt,
    armLowerFull,
    armLowerSkin,
    ballHand,
    hipCap: new THREE.SphereGeometry(0.060, 12, 10),
    thigh: thighCyl,
    thighFull,
    thighShortsFull,
    shinFull,
    shinBareFull,
    blockShoeUpper,
    blockShoeSole,
    heelBlock: new THREE.BoxGeometry(0.046, 0.036, 0.046),
    claySlipperBase,
    clayBareFoot,
    claySlipperStrap,
    claySlipperStripe,
    hairCapM,
    hairCapF,
    hairCapBuzz,
    hairPumaCurlyCluster,
    hairMessyClayTufts,
    hairBedheadClay,
    hairSidePartRidge,
    hairMiddlePartRidge,
    hairClayBob,
    hairClayLong,
    hairClaySideLocks,
    hairClayWaveHem,
    hairClayTwinBuns,
    hairClayBunSingle: bunSphere,
    hairClayPonytail,
    hairClayClips,
    hairHeadband: new THREE.TorusGeometry(0.252, 0.020, 8, 24, Math.PI),
    hairScrunchie: new THREE.TorusGeometry(0.056, 0.022, 8, 16),
    headphoneArc: new THREE.TorusGeometry(0.264, 0.022, 8, 22, Math.PI),
    headphoneCup: new THREE.CylinderGeometry(0.068, 0.068, 0.042, 14),
  };
}

/**
 * 建構單一 HEART 政策島霧面黏土公仔的 bodyRig 與骨架節點（與 ACNH 骨架介面 100% 相容）
 */
export function buildHeartIslandRig({
  spec,
  idx,
  isTouch,
  geo,
  acnSharedGeo,
  propMats,
  getCachedMat,
  attachProps,
}) {
  const isFemale = spec.gender === 'f';
  const isSloppyEng = spec.dress.startsWith('sloppy_');
  const isShortSleeve = spec.dress.includes('_tee_');
  const isShorts = spec.dress.includes('_shorts');
  const isSkirt = spec.dress.includes('_skirt');
  const isFormal = spec.dress.startsWith('formal_');
  const isPmVest = spec.dress === 'smart_pm_vest';
  const isOpenFlannel = spec.dress === 'sloppy_flannel_open';
  const hasGlasses = Boolean(spec.glasses && spec.glasses !== 'none');

  // 政策島比例高度（與動森公仔相近，確保 5F 辦公椅正坐、2C 深沙發坐姿與 1F 步道高度 100% 無穿模）
  const scaleH = isFemale ? 0.96 + (idx % 3) * 0.015 : 1.02 + (idx % 3) * 0.016;

  const skinIdx = (spec.face?.skin ?? idx) % HEART_CLAY_PALETTE.skinHex.length;
  const hairIdx = (spec.face?.hairCol ?? idx) % HEART_CLAY_PALETTE.hairHex.length;
  const badgeIdx = idx % HEART_CLAY_PALETTE.badgePinHex.length;
  const accentIdx = idx % HEART_CLAY_PALETTE.hairAccentHex.length;

  // 霧面黏土標準材質（roughness 0.84–0.90、metalness 0、低環境鏡面反射，呈現純粹軟質黏土手感）
  const skinMat = getCachedMat(`hi_skin_${skinIdx}`, () => new THREE.MeshStandardMaterial({
    color: HEART_CLAY_PALETTE.skinHex[skinIdx],
    roughness: 0.84,
    metalness: 0.0,
    envMapIntensity: 0.18,
  }));

  const hairMat = getCachedMat(`hi_hair_${hairIdx}`, () => new THREE.MeshStandardMaterial({
    color: HEART_CLAY_PALETTE.hairHex[hairIdx],
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.14,
  }));

  const eyeBlackMat = getCachedMat('hi_eye_black', () => new THREE.MeshStandardMaterial({
    color: 0x171413,
    roughness: 0.30,
    metalness: 0.02,
    envMapIntensity: 0.35,
  }));

  const eyeSparkMat = getCachedMat('hi_eye_spark', () => new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.20,
    metalness: 0.0,
    emissive: 0xffffff,
    emissiveIntensity: 0.25,
  }));

  const blushMat = getCachedMat(isFemale ? 'hi_blush_f' : 'hi_blush_m', () => new THREE.MeshStandardMaterial({
    color: isFemale ? HEART_CLAY_PALETTE.blushFemaleHex : HEART_CLAY_PALETTE.blushMaleHex,
    roughness: 0.82,
    metalness: 0.0,
    envMapIntensity: 0.15,
  }));

  const smileMat = getCachedMat('hi_smile_dark', () => new THREE.MeshStandardMaterial({
    color: 0x261d19,
    roughness: 0.72,
    metalness: 0.0,
  }));

  const whiteShirtClay = getCachedMat('hi_shirt_white', () => new THREE.MeshStandardMaterial({
    color: 0xf9f5ee,
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.16,
  }));

  const topColor = HEART_CLAY_PALETTE.tops[spec.top] ?? HEART_CLAY_PALETTE.tops.pmOat;
  const topMat = getCachedMat(`hi_top_${spec.top}`, () => new THREE.MeshStandardMaterial({
    color: topColor,
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.16,
  }));

  const bottomColor = HEART_CLAY_PALETTE.bottoms[spec.bottom] ?? HEART_CLAY_PALETTE.bottoms.charcoal;
  const bottomMat = getCachedMat(`hi_bot_${spec.bottom}`, () => new THREE.MeshStandardMaterial({
    color: bottomColor,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.15,
  }));

  const badgeMat = getCachedMat(`hi_badge_${badgeIdx}`, () => new THREE.MeshStandardMaterial({
    color: HEART_CLAY_PALETTE.badgePinHex[badgeIdx],
    roughness: 0.66,
    metalness: 0.02,
    envMapIntensity: 0.24,
  }));

  const scarfMat = getCachedMat(`hi_scarf_${badgeIdx}`, () => new THREE.MeshStandardMaterial({
    color: HEART_CLAY_PALETTE.scarfAccentHex[badgeIdx],
    roughness: 0.82,
    metalness: 0.0,
  }));

  const hairAccentMat = getCachedMat(`hi_hairacc_${accentIdx}`, () => new THREE.MeshStandardMaterial({
    color: HEART_CLAY_PALETTE.hairAccentHex[accentIdx],
    roughness: 0.76,
    metalness: 0.02,
  }));

  const glassesClayBlack = getCachedMat('hi_glasses_black', () => new THREE.MeshStandardMaterial({
    color: 0x1a1818,
    roughness: 0.42,
    metalness: 0.08,
    envMapIntensity: 0.28,
  }));

  const glassesClayGold = getCachedMat('hi_glasses_gold', () => new THREE.MeshStandardMaterial({
    color: 0xc9a96e,
    roughness: 0.34,
    metalness: 0.55,
    envMapIntensity: 0.45,
  }));

  const shoeKey =
    spec.footwear === 'oxford'
      ? idx % 2 === 0 ? 'oxfordDark' : 'oxfordBrown'
      : spec.footwear === 'heels'
        ? 'heelsDark'
        : spec.footwear === 'sneaker'
          ? 'sneakerWhite'
          : 'loaferTaupe';
  const shoeMat = getCachedMat(`hi_shoe_${shoeKey}`, () => new THREE.MeshStandardMaterial({
    color: HEART_CLAY_PALETTE.shoes[shoeKey],
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: 0.18,
  }));

  const bodyRig = new THREE.Group();
  bodyRig.name = 'HeartIslandRig';
  bodyRig.scale.setScalar(scaleH);

  // === 1. 骨盆與圓潤膠囊軀幹 ===
  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.y = 0.44;
  bodyRig.add(pelvisPivot);

  const pelvisMesh = new THREE.Mesh(geo.pelvis, bottomMat);
  pelvisMesh.scale.set(1.02, 0.76, 0.88);
  pelvisPivot.add(pelvisMesh);

  if (isSkirt) {
    const skirtMesh = new THREE.Mesh(geo.skirtClay, bottomMat);
    skirtMesh.position.y = 0.02;
    pelvisPivot.add(skirtMesh);
  }

  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.02;
  pelvisPivot.add(torsoPivot);

  // 層次感穿搭：Puma 同款立體背心／正式開襟西裝／敞開格紋襯衫，底層為純白霧面膠囊內衣！
  const usesLayeredShell = isFormal || isPmVest || isOpenFlannel;
  const baseTorsoMat = usesLayeredShell ? whiteShirtClay : topMat;
  const torsoMesh = new THREE.Mesh(isFemale ? geo.torsoF : geo.torsoM, baseTorsoMat);
  torsoMesh.castShadow = !isTouch;
  torsoMesh.receiveShadow = true;
  if (isSloppyEng && !usesLayeredShell) {
    torsoMesh.scale.set(1.05, 1.0, 1.05);
  }
  torsoPivot.add(torsoMesh);

  if (usesLayeredShell) {
    const shell = new THREE.Mesh(isFemale ? geo.vestShellF : geo.vestShellM, topMat);
    shell.castShadow = !isTouch;
    shell.receiveShadow = true;
    torsoPivot.add(shell);

    if (isPmVest) {
      // Puma 同款右胸白口袋牌＋左胸立體彩色圓形胸章！
      const tag = new THREE.Mesh(geo.chestTag, whiteShirtClay);
      tag.position.set(-0.062, 0.244, isFemale ? 0.134 : 0.146);
      tag.rotation.y = -0.34;
      const pin = new THREE.Mesh(geo.roundBadge, badgeMat);
      pin.position.set(0.068, 0.242, isFemale ? 0.136 : 0.148);
      pin.rotation.y = 0.36;
      torsoPivot.add(tag, pin);
    } else if (isFormal) {
      // 主管正式霧面西裝：立體小領帶／領巾＋圓形胸章
      const tieOrScarf = new THREE.Mesh(geo.clayTieOrScarf, scarfMat);
      tieOrScarf.position.z = isFemale ? -0.008 : 0.002;
      const pin = new THREE.Mesh(geo.roundBadge, badgeMat);
      pin.scale.setScalar(0.72);
      pin.position.set(0.068, 0.252, isFemale ? 0.132 : 0.144);
      pin.rotation.y = 0.36;
      torsoPivot.add(tieOrScarf, pin);
    }
  } else if (spec.dress.startsWith('sloppy_hoodie')) {
    // 工程師寬鬆霧面帽 T：圓潤後兜帽＋前口袋＋雙條白拉繩
    const hood = new THREE.Mesh(geo.hoodBack, topMat);
    hood.position.set(0, 0.348, -0.088);
    hood.rotation.x = -0.64;
    const pocket = new THREE.Mesh(geo.hoodiePocket, topMat);
    pocket.position.set(0, 0.118, 0.134);
    const strings = new THREE.Mesh(geo.hoodStrings, whiteShirtClay);
    torsoPivot.add(hood, pocket, strings);
  } else if (spec.dress === 'business_casual' || spec.dress === 'office_skirt') {
    // 同 step_32 左側角色：針織開襟外套圓鈕扣＋雙口袋＋對比色小領巾
    const buttons = new THREE.Mesh(geo.cardiganButtons, bottomMat);
    const pockets = new THREE.Mesh(geo.cardiganPockets, topMat);
    const scarf = new THREE.Mesh(geo.clayTieOrScarf, scarfMat);
    if (isFemale) {
      buttons.position.z = -0.010;
      pockets.position.z = -0.010;
      scarf.position.z = -0.010;
    }
    torsoPivot.add(buttons, pockets, scarf);
  } else {
    // 簡約圓領（同 step_22 左側鼠尾草綠公仔＋圓形小胸章）
    const collar = new THREE.Mesh(geo.collarRing, topMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, isFemale ? 0.355 : 0.364, 0.008);
    const pin = new THREE.Mesh(geo.roundBadge, badgeMat);
    pin.scale.setScalar(0.68);
    pin.position.set(0.066, 0.248, isFemale ? 0.130 : 0.142);
    pin.rotation.y = 0.38;
    torsoPivot.add(collar, pin);
  }

  // === 2. 政策島純圓球頭＋3D 五官＋立體粉紅腮紅＋17 款黏土髮型 ===
  const headPivot = new THREE.Group();
  headPivot.position.y = isFemale ? 0.372 : 0.384;
  torsoPivot.add(headPivot);

  const head = new THREE.Mesh(isFemale ? geo.headF : geo.headM, skinMat);
  head.position.y = 0.222;
  head.castShadow = !isTouch;
  head.receiveShadow = true;
  headPivot.add(head);

  // 雙眼（3D 立體黑豆眼，女生附白星高光與立體小睫毛；少數開朗角色配瞇眼笑弧）
  const useHappyEyes = !hasGlasses && spec.face?.mouth === 'warm_smile' && idx % 6 === 4;
  if (useHappyEyes) {
    headPivot.add(new THREE.Mesh(isFemale ? geo.eyesHappyF : geo.eyesHappyM, eyeBlackMat));
  } else {
    headPivot.add(new THREE.Mesh(isFemale ? geo.eyesFemale : geo.eyesMale, eyeBlackMat));
    if (isFemale) {
      headPivot.add(new THREE.Mesh(geo.eyeSparklesF, eyeSparkMat));
    }
  }

  // 招牌 3D 凸起粉紅橢圓腮紅膠囊（完全無鼻子！）
  headPivot.add(new THREE.Mesh(isFemale ? geo.blushF : geo.blushM, blushMat));

  // 極簡嘴巴（依性格區分：約 40% 保有 step_22 純粹無嘴呆萌風，60% 配 step_32 細弧 U 型微笑）
  const showSmile = isFemale
    ? spec.face?.mouth !== 'calm'
    : spec.face?.mouth === 'warm_smile' && idx % 3 !== 0;
  if (showSmile) {
    headPivot.add(new THREE.Mesh(isFemale ? geo.smileF : geo.smileM, smileMat));
  }

  // 蓄鬍同仁圓潤黏土鬍
  if (!isFemale && spec.face?.facialHair === 'full_trimmed') {
    headPivot.add(new THREE.Mesh(geo.beardCup, hairMat));
  }

  // 政策島立體圓框眼鏡（Puma 同款粗黑框 / 細金屬框）
  if (hasGlasses) {
    const isThin = spec.glasses === 'metal_thin';
    const gMat = isThin ? glassesClayGold : glassesClayBlack;
    const gGeo = isThin
      ? (isFemale ? geo.glassesThinF : geo.glassesThinM)
      : (isFemale ? geo.glassesBlackF : geo.glassesBlackM);
    headPivot.add(new THREE.Mesh(gGeo, gMat));
  }

  // 頭戴式耳機
  if (spec.prop === 'headphones') {
    const arc = new THREE.Mesh(geo.headphoneArc, propMats.headphoneBand);
    arc.position.set(0, 0.236, 0.0);
    const cupL = new THREE.Mesh(geo.headphoneCup, propMats.headphoneAccent);
    cupL.rotation.z = Math.PI / 2;
    cupL.position.set(-0.258, 0.214, 0.0);
    const cupR = cupL.clone();
    cupR.position.x = 0.258;
    headPivot.add(arc, cupL, cupR);
  }

  // 17 款霧面黏土髮型雕塑（負 X 旋轉確保平直齊瀏海清楚高於雙眼與眼鏡框，且後腦完整包覆零禿頭！）
  _buildHeartIslandHair(headPivot, spec, geo, hairMat, hairAccentMat, glassesClayGold, isFemale, hasGlasses);

  // === 3. 政策島圓潤膠囊雙臂＋獨立圓球小手 ===
  const sleeveMat = isPmVest ? whiteShirtClay : topMat;
  const buildArm = (sideSign) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(sideSign * (isFemale ? 0.164 : 0.180), isFemale ? 0.324 : 0.334, 0);
    torsoPivot.add(shoulderPivot);

    if (isShortSleeve) {
      shoulderPivot.add(new THREE.Mesh(geo.armUpperShort, sleeveMat));
      shoulderPivot.add(new THREE.Mesh(geo.armUpperSkinExt, skinMat));
    } else {
      shoulderPivot.add(new THREE.Mesh(geo.armUpperFull, sleeveMat));
    }

    const elbowPivot = new THREE.Group();
    elbowPivot.position.y = -0.145;
    shoulderPivot.add(elbowPivot);

    elbowPivot.add(new THREE.Mesh(isShortSleeve ? geo.armLowerSkin : geo.armLowerFull, isShortSleeve ? skinMat : sleeveMat));

    const hand = new THREE.Mesh(geo.ballHand, skinMat);
    hand.position.y = -0.105;
    elbowPivot.add(hand);

    return { shoulderPivot, elbowPivot, hand };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  if (attachProps) {
    attachProps(spec, leftArm, rightArm);
  }

  // === 4. 政策島直筒雙腿＋方圓塊狀鞋／霧面黏土藍白拖 ===
  const buildLeg = (sideSign) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(sideSign * (isFemale ? 0.066 : 0.072), -0.02, 0);
    pelvisPivot.add(hipPivot);

    if (isSkirt) {
      const cap = new THREE.Mesh(geo.hipCap, bottomMat);
      const thigh = new THREE.Mesh(geo.thigh, skinMat);
      thigh.position.y = -0.095;
      hipPivot.add(cap, thigh);
    } else {
      hipPivot.add(new THREE.Mesh(isShorts ? geo.thighShortsFull : geo.thighFull, bottomMat));
    }

    const kneePivot = new THREE.Group();
    kneePivot.position.y = -0.19;
    hipPivot.add(kneePivot);

    const bareLowerLeg = isShorts || isSkirt;
    kneePivot.add(new THREE.Mesh(bareLowerLeg ? geo.shinBareFull : geo.shinFull, bareLowerLeg ? skinMat : bottomMat));

    _attachHeartIslandFootwear(kneePivot, spec.footwear, skinMat, shoeMat, whiteShirtClay, geo, acnSharedGeo, propMats);
    return { hipPivot, kneePivot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  return {
    bodyRig,
    rig: { pelvisPivot, torsoPivot, headPivot, leftArm, rightArm, leftLeg, rightLeg },
  };
}

function _buildHeartIslandHair(headPivot, spec, geo, hairMat, accentMat, goldMat, isFemale, hasGlasses) {
  const hs = spec.hairStyle;

  if (hs === 'buzz_cut') {
    const cap = new THREE.Mesh(geo.hairCapBuzz, hairMat);
    cap.position.set(0, 0.228, -0.008);
    cap.rotation.x = hasGlasses ? -0.32 : -0.26;
    headPivot.add(cap);
    return;
  }

  // 基礎厚實黏土西瓜皮帽（負 X 旋轉控制前額平直齊瀏海高度：眼鏡角略上掀 -0.29 避開粗圓鏡框，其餘 -0.23！）
  const cap = new THREE.Mesh(isFemale ? geo.hairCapF : geo.hairCapM, hairMat);
  cap.position.set(0, 0.228, -0.008);
  const baseTilt =
    hs === 'receding_senior'
      ? -0.44
      : hs === 'slick_back'
        ? -0.36
        : hasGlasses
          ? -0.29
          : -0.23;
  cap.rotation.x = baseTilt;
  headPivot.add(cap);

  // 男生 8 款黏土髮型
  if (hs === 'curly_short') {
    // Puma 同款招牌蓬鬆泡泡球頭！
    headPivot.add(new THREE.Mesh(geo.hairPumaCurlyCluster, hairMat));
  } else if (hs === 'messy_spikes') {
    headPivot.add(new THREE.Mesh(geo.hairMessyClayTufts, hairMat));
  } else if (hs === 'bedhead_shaggy') {
    headPivot.add(new THREE.Mesh(geo.hairBedheadClay, hairMat));
  } else if (hs === 'side_part_exec') {
    headPivot.add(new THREE.Mesh(geo.hairSidePartRidge, hairMat));
  } else if (hs === 'middle_part') {
    headPivot.add(new THREE.Mesh(geo.hairMiddlePartRidge, hairMat));
  } else if (hs === 'bob_cut' || hs === 'shoulder_lob') {
    // 女生經典政策島內彎圓潤黏土鮑伯／及肩髮（同 step_32）
    const back = new THREE.Mesh(geo.hairClayBob, hairMat);
    back.position.set(0, hs === 'shoulder_lob' ? 0.175 : 0.198, -0.010);
    back.scale.set(1.01, hs === 'shoulder_lob' ? 1.18 : 1.0, 1.0);
    headPivot.add(back, new THREE.Mesh(geo.hairClayClips, accentMat));
  } else if (hs === 'long_straight' || hs === 'wavy_long') {
    // 女生柔順長直髮（圓潤髮箍）與波浪泡泡長髮（可愛雙圓夾）
    const back = new THREE.Mesh(geo.hairClayLong, hairMat);
    back.position.set(0, 0.196, -0.014);
    back.scale.set(hs === 'wavy_long' ? 1.06 : 1.01, 1.0, hs === 'wavy_long' ? 1.05 : 1.0);
    headPivot.add(back, new THREE.Mesh(geo.hairClaySideLocks, hairMat));
    if (hs === 'wavy_long') {
      headPivot.add(new THREE.Mesh(geo.hairClayWaveHem, hairMat));
      headPivot.add(new THREE.Mesh(geo.hairClayClips, accentMat));
    } else {
      const band = new THREE.Mesh(geo.hairHeadband, accentMat);
      band.position.set(0, 0.244, 0.022);
      band.rotation.x = -0.18;
      headPivot.add(band);
    }
  } else if (hs === 'messy_bun') {
    // 女生超萌政策島霧面黏土雙丸子頭＋彩色黏土髮圈
    headPivot.add(new THREE.Mesh(geo.hairClayTwinBuns, hairMat));
    for (const sgn of [-1, 1]) {
      const ring = new THREE.Mesh(geo.hairScrunchie, accentMat);
      ring.position.set(sgn * 0.146, 0.408, -0.048);
      ring.rotation.set(0.32, 0, sgn * -0.58);
      headPivot.add(ring);
    }
  } else if (hs === 'high_ponytail' || hs === 'low_ponytail') {
    const isHigh = hs === 'high_ponytail';
    const tail = new THREE.Mesh(geo.hairClayPonytail, hairMat);
    tail.position.set(0, isHigh ? 0.280 : 0.135, isHigh ? -0.258 : -0.236);
    tail.rotation.x = isHigh ? 0.42 : 0.22;
    const scrunchie = new THREE.Mesh(geo.hairScrunchie, accentMat);
    scrunchie.position.set(0, isHigh ? 0.356 : 0.205, isHigh ? -0.222 : -0.214);
    scrunchie.rotation.x = Math.PI * 0.42;
    const sideLocks = new THREE.Mesh(geo.hairClaySideLocks, hairMat);
    sideLocks.scale.set(0.95, 0.62, 0.92);
    sideLocks.position.y = 0.095;
    headPivot.add(tail, scrunchie, sideLocks, new THREE.Mesh(geo.hairClayClips, accentMat));
  } else if (hs === 'elegant_updo') {
    const bun = new THREE.Mesh(geo.hairClayBunSingle, hairMat);
    bun.position.set(0, 0.315, -0.224);
    const band = new THREE.Mesh(geo.hairHeadband, goldMat);
    band.position.set(0, 0.246, 0.020);
    band.rotation.x = -0.20;
    const sideLocks = new THREE.Mesh(geo.hairClaySideLocks, hairMat);
    sideLocks.scale.set(0.94, 0.56, 0.90);
    sideLocks.position.y = 0.110;
    headPivot.add(bun, band, sideLocks);
  } else if (hs === 'pixie_short') {
    headPivot.add(new THREE.Mesh(geo.hairClayClips, accentMat));
  }
}

function _attachHeartIslandFootwear(kneePivot, footwear, skinMat, shoeMat, whiteMat, geo, acnSharedGeo, propMats) {
  if (footwear === 'blue_white_slipper' || footwear === 'black_slide' || footwear === 'flip_flop') {
    const isBlueWhite = footwear === 'blue_white_slipper';
    const isFlip = footwear === 'flip_flop';
    const soleMat = isBlueWhite
      ? propMats.slipperBlue
      : isFlip
        ? propMats.flipFlopNavy
        : propMats.slipperBlack;

    kneePivot.add(
      new THREE.Mesh(geo.claySlipperBase, soleMat),
      new THREE.Mesh(geo.clayBareFoot, skinMat)
    );

    if (isFlip) {
      kneePivot.add(new THREE.Mesh(acnSharedGeo.flipFlopStrapsMerged, propMats.slipperBlack));
    } else {
      const strap = new THREE.Mesh(
        geo.claySlipperStrap,
        isBlueWhite ? propMats.slipperWhite : propMats.slipperBlack
      );
      strap.rotation.z = Math.PI / 2;
      strap.position.set(0, -0.188, 0.056);
      kneePivot.add(strap);

      if (isBlueWhite) {
        const stripe = new THREE.Mesh(geo.claySlipperStripe, propMats.slipperBlue);
        stripe.rotation.z = Math.PI / 2;
        stripe.position.set(0, -0.187, 0.056);
        kneePivot.add(stripe);
      }
    }
  } else if (footwear === 'clog_slipper') {
    const clog = new THREE.Mesh(acnSharedGeo.clogUpper, propMats.clogGrey);
    clog.rotation.x = Math.PI / 2;
    clog.scale.set(1.08, 1.0, 0.76);
    clog.position.set(0, -0.194, 0.046);
    kneePivot.add(clog);
  } else {
    // 政策島標誌性方圓厚底塊狀公仔鞋（白底或同色厚底，同 step_22 Puma 小白鞋與左公仔深棕塊狀鞋！）
    const useWhiteSole = footwear === 'sneaker' || footwear === 'loafer';
    kneePivot.add(
      new THREE.Mesh(geo.blockShoeUpper, shoeMat),
      new THREE.Mesh(geo.blockShoeSole, useWhiteSole ? whiteMat : shoeMat)
    );
    if (footwear === 'heels') {
      const heel = new THREE.Mesh(geo.heelBlock, shoeMat);
      heel.position.set(0, -0.208, -0.042);
      kneePivot.add(heel);
    }
  }
}
