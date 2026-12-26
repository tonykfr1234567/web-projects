/**
 * 雙模式拍照體態成果模擬引擎
 * - generateDemoPersonDataUrl(stage): 內建高品質正面全身運動服示範人像（支援 'baseline' 與 'postworkout'）
 * - simulatePhysiqueOutcome(...):
 *    模式 A (local-sculpt): 36×48 雙線性變形網格（Bilinear Mesh Grid）高斯徑向雕塑與局部肌肉陰影微對比強化
 *    模式 B (gemini-api): 選填雲端 Gemini 影像生成 API（失敗或額度不足時自動無縫降級回模式 A）
 */

import { INTENSITY_LEVELS, computePrescription } from './prescription-store.js';

const FALLBACK_TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function hasDomCanvas() {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

function createCanvas(width, height) {
  if (!hasDomCanvas()) return null;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * 繪製高品質運動服正面全身示範人像
 * @param {'baseline'|'postworkout'} stage - 'baseline' 訓練前基準體態 | 'postworkout' 訓練後緊實線條體態
 * @returns {string} PNG Data URL
 */
export function generateDemoPersonDataUrl(stage = 'baseline') {
  const W = 540;
  const H = 720;
  const canvas = createCanvas(W, H);
  if (!canvas) return FALLBACK_TINY_PNG;

  const ctx = canvas.getContext('2d');
  const isPost = stage === 'postworkout';

  // 1. 現代室內健身棚拍柔和漸層背景
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#162033');
  bgGrad.addColorStop(0.68, '#1e293b');
  bgGrad.addColorStop(0.74, '#0f172a');
  bgGrad.addColorStop(1, '#111827');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 背光柔和聚光燈
  const spotGrad = ctx.createRadialGradient(W * 0.5, H * 0.34, 30, W * 0.5, H * 0.38, 300);
  spotGrad.addColorStop(0, isPost ? 'rgba(56, 189, 248, 0.17)' : 'rgba(148, 163, 184, 0.13)');
  spotGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = spotGrad;
  ctx.fillRect(0, 0, W, H);

  // 背景測量等高參考細線（方便肉眼觀察肩寬與腰圍變化）
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
  ctx.lineWidth = 1;
  for (let y = 110; y <= 620; y += 60) {
    ctx.beginPath();
    ctx.moveTo(48, y);
    ctx.lineTo(W - 48, y);
    ctx.stroke();
  }
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(W * 0.5, 60);
  ctx.lineTo(W * 0.5, 675);
  ctx.stroke();
  ctx.setLineDash([]);

  // 地板運動地墊與腳底陰影
  ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
  ctx.beginPath();
  ctx.ellipse(W * 0.5, 668, 118, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  const cx = W * 0.5;

  // 體態幾何參數：訓練前基準 vs 訓練後緊實線條
  const shoulderHalf = isPost ? 92 : 85;
  const chestHalf = isPost ? 73 : 70;
  const waistHalf = isPost ? 53 : 63;
  const hipHalf = isPost ? 64 : 68;
  const armThick = isPost ? 25 : 22;
  const forearmThick = isPost ? 19.5 : 18;
  const thighWidth = isPost ? 38 : 36;

  const skinBase = isPost ? '#e7b897' : '#e4b79a';
  const skinShadow = isPost ? '#c48d69' : '#c89677';
  const topMain = isPost ? '#1d4ed8' : '#334155';
  const topDark = isPost ? '#1e3a8a' : '#1e293b';
  const shortsMain = '#0f172a';

  // 2. 頸部與斜方肌
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.moveTo(cx - 19, 132);
  ctx.lineTo(cx + 19, 132);
  ctx.lineTo(cx + 38, 168);
  ctx.lineTo(cx - 38, 168);
  ctx.closePath();
  ctx.fill();

  // 頭部輪廓與短髮造型
  ctx.fillStyle = skinBase;
  ctx.beginPath();
  ctx.ellipse(cx, 102, 31, 38, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.ellipse(cx, 82, 32, 22, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // 3. 左右手臂（三角肌 -> 二頭肌 -> 前臂 -> 手掌）
  for (const dir of [-1, 1]) {
    const sx = cx + dir * (shoulderHalf - 6);
    const sy = 182;
    const ex = cx + dir * (shoulderHalf + 14);
    const ey = 278;
    const wx = cx + dir * (shoulderHalf + 20);
    const wy = 368;

    // 三角肌立體球面
    const deltGrad = ctx.createRadialGradient(
      sx + dir * 4,
      sy + 6,
      4,
      sx,
      sy + 12,
      armThick * 1.25
    );
    deltGrad.addColorStop(0, '#f3cbb0');
    deltGrad.addColorStop(1, skinShadow);
    ctx.fillStyle = deltGrad;
    ctx.beginPath();
    ctx.ellipse(sx + dir * 4, sy + 14, armThick * 0.96, armThick * 1.28, dir * -0.15, 0, Math.PI * 2);
    ctx.fill();

    // 上臂（二頭／三頭）
    ctx.strokeStyle = skinBase;
    ctx.lineCap = 'round';
    ctx.lineWidth = armThick * 1.65;
    ctx.beginPath();
    ctx.moveTo(sx + dir * 6, sy + 22);
    ctx.quadraticCurveTo(
      cx + dir * (shoulderHalf + (isPost ? 18 : 11)),
      (sy + ey) * 0.5,
      ex,
      ey
    );
    ctx.stroke();

    // 前臂
    ctx.lineWidth = forearmThick * 1.5;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(wx, wy);
    ctx.stroke();

    // 手掌
    ctx.fillStyle = skinBase;
    ctx.beginPath();
    ctx.ellipse(wx + dir * 2, wy + 16, 12, 17, dir * 0.1, 0, Math.PI * 2);
    ctx.fill();

    // 訓練後手臂肌肉分隔陰影線
    if (isPost) {
      ctx.strokeStyle = 'rgba(138, 86, 54, 0.34)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sx + dir * 5, sy + 24, armThick * 0.85, dir > 0 ? 0.4 : 1.7, dir > 0 ? 1.4 : 2.7);
      ctx.stroke();
    }
  }

  // 4. 左右腿部（股四頭肌 -> 膝蓋 -> 小腿 -> 訓練鞋）
  for (const dir of [-1, 1]) {
    const hipX = cx + dir * (hipHalf * 0.54);
    const kneeX = cx + dir * (hipHalf * 0.58);
    const ankleX = cx + dir * (hipHalf * 0.56);

    // 大腿
    ctx.strokeStyle = skinBase;
    ctx.lineCap = 'round';
    ctx.lineWidth = thighWidth * 1.55;
    ctx.beginPath();
    ctx.moveTo(hipX, 430);
    ctx.quadraticCurveTo(
      hipX + dir * (isPost ? 8 : 3),
      485,
      kneeX,
      535
    );
    ctx.stroke();

    // 小腿
    ctx.lineWidth = (thighWidth - 9) * 1.45;
    ctx.beginPath();
    ctx.moveTo(kneeX, 535);
    ctx.quadraticCurveTo(kneeX + dir * 4, 582, ankleX, 640);
    ctx.stroke();

    if (isPost) {
      // 股四頭肌立體陰影線
      ctx.strokeStyle = 'rgba(138, 86, 54, 0.28)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(hipX + dir * 5, 458);
      ctx.quadraticCurveTo(hipX + dir * 10, 492, kneeX + dir * 3, 522);
      ctx.stroke();
    }

    // 運動襪與訓練鞋
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(ankleX - 13, 625, 26, 18);

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(ankleX + dir * 4, 654, 24, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(ankleX - 16, 659, 36, 4);
  }

  // 5. 運動訓練短褲（髖部至大腿中段）
  ctx.fillStyle = shortsMain;
  ctx.beginPath();
  ctx.moveTo(cx - waistHalf - 3, 358);
  ctx.lineTo(cx + waistHalf + 3, 358);
  ctx.quadraticCurveTo(cx + hipHalf + 8, 415, cx + hipHalf + 5, 468);
  ctx.lineTo(cx + 8, 468);
  ctx.lineTo(cx, 430);
  ctx.lineTo(cx - 8, 468);
  ctx.lineTo(cx - hipHalf - 5, 468);
  ctx.quadraticCurveTo(cx - hipHalf - 8, 415, cx - waistHalf - 3, 358);
  ctx.closePath();
  ctx.fill();

  // 短褲鬆緊腰帶邊線
  ctx.fillStyle = '#334155';
  ctx.fillRect(cx - waistHalf - 2, 354, (waistHalf + 2) * 2, 10);

  // 6. 上身機能修身運動背心（清晰肩線、胸廓與腰線曲線）
  const torsoGrad = ctx.createLinearGradient(cx - shoulderHalf, 162, cx + shoulderHalf, 362);
  torsoGrad.addColorStop(0, topMain);
  torsoGrad.addColorStop(0.5, isPost ? '#2563eb' : '#475569');
  torsoGrad.addColorStop(1, topDark);

  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 38, 160);
  ctx.quadraticCurveTo(cx, 174, cx + 38, 160);
  ctx.lineTo(cx + shoulderHalf - 8, 172);
  // 右側袖口弧線至上胸背
  ctx.quadraticCurveTo(cx + chestHalf + 4, 212, cx + chestHalf + 6, 238);
  // 右側胸背往腰腹收束曲線
  ctx.bezierCurveTo(
    cx + chestHalf + 2,
    275,
    cx + waistHalf + (isPost ? 1 : 9),
    315,
    cx + waistHalf + 2,
    358
  );
  ctx.lineTo(cx - waistHalf - 2, 358);
  // 左側腰腹往上胸背曲線
  ctx.bezierCurveTo(
    cx - waistHalf - (isPost ? 1 : 9),
    315,
    cx - chestHalf - 2,
    275,
    cx - chestHalf - 6,
    238
  );
  ctx.quadraticCurveTo(cx - chestHalf - 4, 212, cx - shoulderHalf + 8, 172);
  ctx.closePath();
  ctx.fill();

  // 胸廓與核心肌肉立體剪裁光影線
  ctx.strokeStyle = isPost ? 'rgba(191, 219, 254, 0.34)' : 'rgba(203, 213, 225, 0.16)';
  ctx.lineWidth = isPost ? 2.4 : 1.5;

  // 左右胸肌下緣弧線
  ctx.beginPath();
  ctx.moveTo(cx - chestHalf + 10, 232);
  ctx.quadraticCurveTo(cx - 26, 250, cx - 5, 238);
  ctx.moveTo(cx + chestHalf - 10, 232);
  ctx.quadraticCurveTo(cx + 26, 250, cx + 5, 238);
  ctx.stroke();

  if (isPost) {
    // 訓練後緊實核心線條（馬甲外框與腹直肌中線光影）
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.38)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx, 242);
    ctx.lineTo(cx, 342);
    ctx.moveTo(cx - 24, 258);
    ctx.quadraticCurveTo(cx - 28, 302, cx - 20, 342);
    ctx.moveTo(cx + 24, 258);
    ctx.quadraticCurveTo(cx + 28, 302, cx + 20, 342);
    ctx.stroke();
  }

  return canvas.toDataURL('image/png');
}

/**
 * 將圖片 Data URL 載入為 HTMLImageElement
 */
function loadImageFromDataUrl(dataUrl) {
  return new Promise((resolve, reject) => {
    if (typeof Image === 'undefined') {
      reject(new Error('目前執行環境無瀏覽器影像解碼器'));
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('無法載入輸入照片 Data URL'));
    img.src = dataUrl;
  });
}

/**
 * 依據 MediaPipe 33 點 landmarks 或標準正面人像比例計算軀幹變形錨點（正規化 0~1）
 */
function resolveBodyAnchors(landmarks) {
  if (Array.isArray(landmarks) && landmarks.length >= 25) {
    const lShoulder = landmarks[11];
    const rShoulder = landmarks[12];
    const lHip = landmarks[23];
    const rHip = landmarks[24];
    if (lShoulder && rShoulder && lHip && rHip) {
      const cx = clamp((lShoulder.x + rShoulder.x + lHip.x + rHip.x) / 4, 0.25, 0.75);
      const shoulderY = clamp((lShoulder.y + rShoulder.y) / 2, 0.14, 0.45);
      const hipY = clamp((lHip.y + rHip.y) / 2, shoulderY + 0.16, 0.78);
      const shoulderHalfW = clamp(Math.abs(rShoulder.x - lShoulder.x) * 0.58, 0.11, 0.30);
      const waistY = shoulderY + (hipY - shoulderY) * 0.66;
      const chestY = shoulderY + (hipY - shoulderY) * 0.28;
      const thighY = clamp(hipY + (hipY - shoulderY) * 0.42, 0.50, 0.88);
      return { cx, shoulderY, chestY, waistY, hipY, thighY, shoulderHalfW };
    }
  }

  // 預設正面全身／七分身構圖錨點（與 generateDemoPersonDataUrl 及標準全身自拍對齊）
  return {
    cx: 0.5,
    shoulderY: 0.255,
    chestY: 0.325,
    waistY: 0.445,
    hipY: 0.525,
    thighY: 0.66,
    shoulderHalfW: 0.168
  };
}

/**
 * 模式 A：36×48 雙線性變形網格（Bilinear Mesh Grid）高斯徑向體態雕塑與局部肌肉陰影強化
 */
function runLocalBilinearMeshSculpt(img, anchors, metrics) {
  const maxSide = 760;
  let W = img.naturalWidth || img.width || 540;
  let H = img.naturalHeight || img.height || 720;
  if (Math.max(W, H) > maxSide) {
    const scale = maxSide / Math.max(W, H);
    W = Math.round(W * scale);
    H = Math.round(H * scale);
  }

  const srcCanvas = createCanvas(W, H);
  const srcCtx = srcCanvas.getContext('2d');
  srcCtx.drawImage(img, 0, 0, W, H);
  const srcData = srcCtx.getImageData(0, 0, W, H);
  const srcPixels = srcData.data;

  const GRID_COLS = 36;
  const GRID_ROWS = 48;
  const nodesX = GRID_COLS + 1;
  const nodesY = GRID_ROWS + 1;

  // 儲存每個網格節點的反向採樣位移 (dx, dy)（單位：像素）
  const meshDx = new Float32Array(nodesX * nodesY);
  const meshDy = new Float32Array(nodesX * nodesY);
  // 同時儲存每個節點的局部肌肉微對比強化權重 [0..1]
  const meshToneMask = new Float32Array(nodesX * nodesY);

  const shoulderExpandFrac = clamp(metrics.shoulderRatioDeltaPct / 100, 0.02, 0.075);
  const waistTightenFrac = clamp(Math.abs(metrics.waistRatioDeltaPct) / 100, 0.025, 0.095);
  const armExpandFrac = shoulderExpandFrac * 0.65;
  const thighSculptFrac = shoulderExpandFrac * 0.35;

  const { cx, shoulderY, chestY, waistY, thighY, shoulderHalfW } = anchors;

  for (let r = 0; r < nodesY; r += 1) {
    const ny = r / GRID_ROWS;
    // 畫布上下邊界平滑歸零窗，避免邊框撕裂
    const borderFadeY = clamp(Math.min(ny / 0.08, (1 - ny) / 0.08), 0, 1);

    for (let c = 0; c < nodesX; c += 1) {
      const nx = c / GRID_COLS;
      const borderFadeX = clamp(Math.min(nx / 0.08, (1 - nx) / 0.08), 0, 1);
      const borderFade = borderFadeX * borderFadeY;

      const relX = nx - cx;
      const absRelX = Math.abs(relX);
      const signX = relX >= 0 ? 1 : -1;

      // 1. 三角肌與上背闊肌倒三角向外擴展（反向採樣點往中心偏移 -> 視覺向外擴展）
      const dyShoulder = (ny - shoulderY) / 0.095;
      const dxShoulder = (absRelX - shoulderHalfW * 1.05) / (shoulderHalfW * 0.72);
      const gShoulder = Math.exp(-0.5 * (dxShoulder * dxShoulder + dyShoulder * dyShoulder));

      // 上背闊肌銜接帶
      const dyLat = (ny - chestY) / 0.085;
      const dxLat = (absRelX - shoulderHalfW * 0.88) / (shoulderHalfW * 0.65);
      const gLat = Math.exp(-0.5 * (dxLat * dxLat + dyLat * dyLat));

      // 2. 上臂二頭／三頭飽滿度擴展
      const dyArm = (ny - (shoulderY + 0.09)) / 0.09;
      const dxArm = (absRelX - shoulderHalfW * 1.24) / (shoulderHalfW * 0.52);
      const gArm = Math.exp(-0.5 * (dxArm * dxArm + dyArm * dyArm));

      // 3. 腰腹核心曲線向內收緊（反向採樣點往外側偏移 -> 視覺向中軸收緊）
      const dyWaist = (ny - waistY) / 0.105;
      const dxWaist = (absRelX - shoulderHalfW * 0.72) / (shoulderHalfW * 0.68);
      const gWaist = Math.exp(-0.5 * (dxWaist * dxWaist + dyWaist * dyWaist));

      // 4. 大腿股四頭肌外廓緊實線條
      const dyThigh = (ny - thighY) / 0.10;
      const dxThigh = (absRelX - shoulderHalfW * 0.62) / (shoulderHalfW * 0.55);
      const gThigh = Math.exp(-0.5 * (dxThigh * dxThigh + dyThigh * dyThigh));

      // 中軸平滑鎖定（避免拉扯臉部、拉鍊或肚臍中心線）
      const centerLock = clamp(absRelX / (shoulderHalfW * 0.35), 0, 1);

      const expandNorm =
        (gShoulder * shoulderExpandFrac * 0.44 +
          gLat * shoulderExpandFrac * 0.30 +
          gArm * armExpandFrac * 0.24 +
          gThigh * thighSculptFrac * 0.18) *
        centerLock;

      const tightenNorm = gWaist * waistTightenFrac * 0.52 * centerLock;

      // 反向採樣偏移：向外擴展為 -signX，向內收緊為 +signX
      const offsetNormX = (-expandNorm + tightenNorm) * signX * borderFade;
      // 胸廓微上提緊實感
      const liftNormY = (gLat * 0.004 + gWaist * 0.003) * borderFade;

      const idx = r * nodesX + c;
      meshDx[idx] = offsetNormX * W;
      meshDy[idx] = liftNormY * H;

      // 核心與肩胸手臂局部微對比肌肉陰影強化遮罩
      const dyCore = (ny - (chestY + 0.07)) / 0.14;
      const dxCore = absRelX / (shoulderHalfW * 1.15);
      const gCore = Math.exp(-0.5 * (dxCore * dxCore + dyCore * dyCore));
      meshToneMask[idx] = clamp((gCore * 0.85 + gShoulder * 0.5 + gArm * 0.5) * borderFade, 0, 1);
    }
  }

  const outCanvas = createCanvas(W, H);
  const outCtx = outCanvas.getContext('2d');
  const outImgData = outCtx.createImageData(W, H);
  const dstPixels = outImgData.data;

  const cellW = W / GRID_COLS;
  const cellH = H / GRID_ROWS;

  // 第一階段：36×48 雙線性網格插值 + 原圖雙線性像素重採樣
  for (let y = 0; y < H; y += 1) {
    const gy = clamp(y / cellH, 0, GRID_ROWS - 1e-6);
    const r0 = Math.floor(gy);
    const r1 = r0 + 1;
    const fy = gy - r0;
    const ify = 1 - fy;

    const row0Offset = r0 * nodesX;
    const row1Offset = r1 * nodesX;

    for (let x = 0; x < W; x += 1) {
      const gx = clamp(x / cellW, 0, GRID_COLS - 1e-6);
      const c0 = Math.floor(gx);
      const c1 = c0 + 1;
      const fx = gx - c0;
      const ifx = 1 - fx;

      const w00 = ifx * ify;
      const w10 = fx * ify;
      const w01 = ifx * fy;
      const w11 = fx * fy;

      const i00 = row0Offset + c0;
      const i10 = row0Offset + c1;
      const i01 = row1Offset + c0;
      const i11 = row1Offset + c1;

      const dx =
        meshDx[i00] * w00 + meshDx[i10] * w10 + meshDx[i01] * w01 + meshDx[i11] * w11;
      const dy =
        meshDy[i00] * w00 + meshDy[i10] * w10 + meshDy[i01] * w01 + meshDy[i11] * w11;

      const sx = clamp(x + dx, 0, W - 1.001);
      const sy = clamp(y + dy, 0, H - 1.001);

      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const tx = sx - x0;
      const ty = sy - y0;
      const itx = 1 - tx;
      const ity = 1 - ty;

      const p00 = (y0 * W + x0) * 4;
      const p10 = p00 + 4;
      const p01 = p00 + W * 4;
      const p11 = p01 + 4;

      const pw00 = itx * ity;
      const pw10 = tx * ity;
      const pw01 = itx * ty;
      const pw11 = tx * ty;

      const outIdx = (y * W + x) * 4;
      dstPixels[outIdx] =
        srcPixels[p00] * pw00 +
        srcPixels[p10] * pw10 +
        srcPixels[p01] * pw01 +
        srcPixels[p11] * pw11;
      dstPixels[outIdx + 1] =
        srcPixels[p00 + 1] * pw00 +
        srcPixels[p10 + 1] * pw10 +
        srcPixels[p01 + 1] * pw01 +
        srcPixels[p11 + 1] * pw11;
      dstPixels[outIdx + 2] =
        srcPixels[p00 + 2] * pw00 +
        srcPixels[p10 + 2] * pw10 +
        srcPixels[p01 + 2] * pw01 +
        srcPixels[p11 + 2] * pw11;
      dstPixels[outIdx + 3] = 255;
    }
  }

  // 第二階段：手臂與核心局部微對比肌肉陰影強化（Local Micro-Contrast Clarity）
  const definitionStrength = clamp(
    0.12 + metrics.muscleGainKg * 0.045 + metrics.fatLossKg * 0.025,
    0.12,
    0.30
  );
  const copyPixels = new Uint8ClampedArray(dstPixels);
  const radius = Math.max(2, Math.round(W / 150));

  for (let y = radius; y < H - radius; y += 1) {
    const r0 = Math.min(GRID_ROWS, Math.round((y / H) * GRID_ROWS));
    for (let x = radius; x < W - radius; x += 1) {
      const c0 = Math.min(GRID_COLS, Math.round((x / W) * GRID_COLS));
      const mask = meshToneMask[r0 * nodesX + c0];
      if (mask < 0.05) continue;

      const centerIdx = (y * W + x) * 4;
      const leftIdx = (y * W + (x - radius)) * 4;
      const rightIdx = (y * W + (x + radius)) * 4;
      const upIdx = ((y - radius) * W + x) * 4;
      const downIdx = ((y + radius) * W + x) * 4;

      const gain = definitionStrength * mask;
      for (let ch = 0; ch < 3; ch += 1) {
        const val = copyPixels[centerIdx + ch];
        const neighborAvg =
          (copyPixels[leftIdx + ch] +
            copyPixels[rightIdx + ch] +
            copyPixels[upIdx + ch] +
            copyPixels[downIdx + ch]) *
          0.25;
        const detail = val - neighborAvg;
        dstPixels[centerIdx + ch] = clamp(Math.round(val + detail * gain * 1.6), 0, 255);
      }
    }
  }

  outCtx.putImageData(outImgData, 0, 0);
  return outCanvas;
}

/**
 * 在模擬成果照上繪製模擬指標徽章產出 annotatedPreviewDataUrl
 */
function renderAnnotatedPreview(cleanCanvasOrImg, metrics, modeBadgeText) {
  const W = cleanCanvasOrImg.width || cleanCanvasOrImg.naturalWidth || 540;
  const H = cleanCanvasOrImg.height || cleanCanvasOrImg.naturalHeight || 720;
  const canvas = createCanvas(W, H);
  if (!canvas) return FALLBACK_TINY_PNG;

  const ctx = canvas.getContext('2d');
  ctx.drawImage(cleanCanvasOrImg, 0, 0, W, H);

  const scale = W / 540;
  const pad = Math.round(14 * scale);

  // 頂部標籤膠囊
  const topH = Math.round(36 * scale);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  drawRoundedRect(ctx, pad, pad, Math.round(256 * scale), topH, Math.round(18 * scale));
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.font = `600 ${Math.max(11, Math.round(13 * scale))}px system-ui, -apple-system, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `✨ ${metrics.targetWeeks} 週預期成果模擬｜${modeBadgeText}`,
    pad + Math.round(12 * scale),
    pad + topH / 2
  );

  // 底部四格指標毛玻璃橫幅
  const barH = Math.round(74 * scale);
  const barY = H - barH - pad;
  const barW = W - pad * 2;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  drawRoundedRect(ctx, pad, barY, barW, barH, Math.round(14 * scale));
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const items = [
    {
      title: '預期體重',
      value: `${metrics.expectedWeightKg.toFixed(1)} kg`,
      color: '#38bdf8'
    },
    {
      title: '肩背倒三角',
      value: `+${metrics.shoulderRatioDeltaPct.toFixed(1)}%`,
      color: '#34d399'
    },
    {
      title: '腰腹收緊',
      value: `${metrics.waistRatioDeltaPct.toFixed(1)}%`,
      color: '#34d399'
    },
    {
      title: '增肌 / 減脂',
      value: `+${metrics.muscleGainKg.toFixed(1)} / -${metrics.fatLossKg.toFixed(1)} kg`,
      color: '#fbbf24'
    }
  ];

  const colW = barW / items.length;
  items.forEach((item, i) => {
    const cx = pad + colW * i + colW * 0.5;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `500 ${Math.max(10, Math.round(11 * scale))}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(item.title, cx, barY + Math.round(24 * scale));

    ctx.fillStyle = item.color;
    ctx.font = `700 ${Math.max(11, Math.round(13.5 * scale))}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(item.value, cx, barY + Math.round(49 * scale));
  });
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}

/**
 * 解析 Data URL 取得 mimeType 與純 Base64 字串
 */
function parseDataUrl(dataUrl) {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl || '');
  if (!match) return null;
  return { mimeType: match[1], base64Data: match[2] };
}

/**
 * 模式 B：呼叫雲端 Gemini 多模態影像生成 REST API
 */
async function requestGeminiPhysiqueImage({ photoDataUrl, metrics, geminiConfig }) {
  const parsed = parseDataUrl(photoDataUrl);
  if (!parsed) {
    throw new Error('基準照片格式非有效 Base64 Data URL');
  }

  const apiKey = geminiConfig.apiKey.trim();
  const preferredModel = geminiConfig.model?.trim() || 'gemini-2.5-flash-image';
  const candidateModels =
    preferredModel === 'gemini-2.0-flash-exp-image-generation'
      ? [preferredModel, 'gemini-2.5-flash-image']
      : [preferredModel, 'gemini-2.0-flash-exp-image-generation'];

  const promptText = [
    'Edit this fitness baseline photo to realistically simulate healthy athletic physique progress after',
    `${metrics.targetWeeks} weeks of structured resistance training.`,
    `Target body changes: body weight from ${metrics.currentWeightKg} kg to ${metrics.expectedWeightKg} kg,`,
    `lean muscle gain +${metrics.muscleGainKg} kg, fat loss -${metrics.fatLossKg} kg,`,
    `deltoid/upper-back width subtly enhanced by +${metrics.shoulderRatioDeltaPct}%,`,
    `waistline tightened by ${metrics.waistRatioDeltaPct}%, natural core and arm tone.`,
    'Keep the exact same person identity, face, outfit, camera framing, and background unchanged.'
  ].join(' ');

  let lastError = null;

  for (const modelName of candidateModels) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        modelName
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: promptText },
                {
                  inlineData: {
                    mimeType: parsed.mimeType,
                    data: parsed.base64Data
                  }
                }
              ]
            }
          ],
          generationConfig: {
            responseModalities: ['TEXT', 'IMAGE']
          }
        })
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        throw new Error(`HTTP ${response.status} (${modelName}): ${errBody.slice(0, 120)}`);
      }

      const json = await response.json();
      const parts = json?.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find(
        (p) => p?.inlineData?.data && /^image\//i.test(p?.inlineData?.mimeType || 'image/png')
      );

      if (imgPart) {
        return `data:${imgPart.inlineData.mimeType || 'image/png'};base64,${imgPart.inlineData.data}`;
      }
      throw new Error(`模型 ${modelName} 未回傳影像區塊`);
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('雲端生圖服務呼叫失敗');
}

/**
 * 雙模式拍照體態成果模擬主入口
 */
export async function simulatePhysiqueOutcome({
  photoDataUrl,
  landmarks = null,
  profile = {},
  prescription = null,
  mode = 'auto',
  geminiConfig = null
} = {}) {
  const activePrescription = prescription || computePrescription(profile);
  const inputPhotoUrl = photoDataUrl || generateDemoPersonDataUrl('baseline');

  const currentWeightKg = Number((Number(profile?.weightKg) || 70).toFixed(1));
  const expectedWeightKg = Number(
    (Number(activePrescription?.projectedEndWeightKg) || currentWeightKg).toFixed(1)
  );
  const muscleGainKg = Number(
    Math.max(0.1, Number(activePrescription?.projectedMuscleDeltaKg) || 0.8).toFixed(2)
  );
  const fatLossKg = Number(
    Math.max(0.1, Math.abs(Number(activePrescription?.projectedFatDeltaKg) || -1.5)).toFixed(2)
  );
  const targetWeeks = Math.round(
    Number(activePrescription?.targetWeeks || profile?.targetWeeks || 8)
  );

  const shoulderRatioDeltaPct = Number(
    clamp(2.0 + muscleGainKg * 1.85, 2.0, 7.5).toFixed(1)
  );
  const waistRatioDeltaPct = Number(
    (-clamp(2.5 + fatLossKg * 1.45, 2.5, 9.5)).toFixed(1)
  );

  const metrics = {
    currentWeightKg,
    expectedWeightKg,
    shoulderRatioDeltaPct,
    waistRatioDeltaPct,
    muscleGainKg,
    fatLossKg,
    targetWeeks
  };

  const intensityObj =
    INTENSITY_LEVELS.find((lvl) => lvl.id === profile?.intensityId) || INTENSITY_LEVELS[1];
  const sets = activePrescription?.activeSets || 4;
  const reps = activePrescription?.activeReps || 10;
  const weeklyDays = activePrescription?.weeklyDays || profile?.weeklyDays || 3;

  const shouldTryGemini =
    mode !== 'local-sculpt' &&
    Boolean(geminiConfig?.apiKey && String(geminiConfig.apiKey).trim().length > 0) &&
    typeof fetch === 'function';

  let usedMode = 'local-sculpt';
  let fallbackNotice = '';
  let simulatedDataUrl = inputPhotoUrl;
  let annotatedPreviewDataUrl = inputPhotoUrl;

  if (shouldTryGemini) {
    try {
      const geminiImgUrl = await requestGeminiPhysiqueImage({
        photoDataUrl: inputPhotoUrl,
        metrics,
        geminiConfig
      });
      simulatedDataUrl = geminiImgUrl;
      usedMode = 'gemini-api';

      if (hasDomCanvas()) {
        const cloudImg = await loadImageFromDataUrl(geminiImgUrl);
        annotatedPreviewDataUrl = renderAnnotatedPreview(cloudImg, metrics, '雲端 AI 擬真生圖');
      } else {
        annotatedPreviewDataUrl = geminiImgUrl;
      }
    } catch {
      usedMode = 'local-sculpt';
      fallbackNotice =
        '（註：雲端 Gemini 生圖目前額度不足或連線受限，已自動切換為本機離線網格雕塑引擎完成模擬，照片全程保留於本機。）';
    }
  }

  if (usedMode === 'local-sculpt') {
    if (hasDomCanvas()) {
      const baseImg = await loadImageFromDataUrl(inputPhotoUrl);
      const anchors = resolveBodyAnchors(landmarks);
      const sculptedCanvas = runLocalBilinearMeshSculpt(baseImg, anchors, metrics);
      simulatedDataUrl = sculptedCanvas.toDataURL('image/png');
      annotatedPreviewDataUrl = renderAnnotatedPreview(
        sculptedCanvas,
        metrics,
        '本機網格體態雕塑'
      );
    } else {
      simulatedDataUrl = inputPhotoUrl;
      annotatedPreviewDataUrl = inputPhotoUrl;
    }
  }

  const summaryText =
    `**${targetWeeks} 週預期體態模擬結果：體重由 ${currentWeightKg.toFixed(1)} kg 調整至 ${expectedWeightKg.toFixed(1)} kg（預估增肌 +${muscleGainKg.toFixed(2)} kg、減脂 -${fatLossKg.toFixed(2)} kg，肩背倒三角比例 +${shoulderRatioDeltaPct.toFixed(1)}%、腰腹曲線 ${waistRatioDeltaPct.toFixed(1)}%）**。` +
    `前因：目前基準體重為 ${currentWeightKg.toFixed(1)} kg，若只看體重計容易忽略肌肉增加與脂肪下降的視覺體態變化；` +
    `對策：按每週 ${weeklyDays} 天執行「${intensityObj.label}」處方，每次嚴格完成標準 ${sets} 組 × ${reps} 下阻力訓練；` +
    `後果：預計 ${targetWeeks} 週後三角肌與上背線條更飽滿、核心腰線明顯收緊，達成健康且肉眼可見的身形進步。${fallbackNotice}`;

  return {
    simulatedDataUrl,
    annotatedPreviewDataUrl,
    usedMode,
    summaryText,
    metrics
  };
}
