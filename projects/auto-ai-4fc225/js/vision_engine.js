// 第一引擎：手機本機端 60fps 零額度即時測光、逆光色溫診斷、視覺重心追蹤與攝影機全參數推算引擎

const SAMPLE_W = 160;
const SAMPLE_H = 120;

export class LocalVisionCoachEngine {
  constructor() {
    this.probeCanvas = document.createElement('canvas');
    this.probeCanvas.width = SAMPLE_W;
    this.probeCanvas.height = SAMPLE_H;
    this.probeCtx = this.probeCanvas.getContext('2d', { willReadFrequently: true });
    this.smoothSubject = { x: 0.5, y: 0.45 };
  }

  /**
   * 對當前取景畫面進行即時光線、色溫、主體位置與陀螺儀綜合評估
   */
  analyzeFrame(sourceCanvas, scheme, imu, spotPoint = null) {
    this.probeCtx.drawImage(sourceCanvas, 0, 0, SAMPLE_W, SAMPLE_H);
    const { data } = this.probeCtx.getImageData(0, 0, SAMPLE_W, SAMPLE_H);

    const histLuma = new Uint32Array(64);
    const histR = new Uint32Array(64);
    const histB = new Uint32Array(64);

    let sumLuma = 0;
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let overExposedCount = 0;
    let underExposedCount = 0;

    let leftLuma = 0;
    let rightLuma = 0;
    let topLuma = 0;
    let centerLuma = 0;
    let centerPixels = 0;
    let outerLuma = 0;
    let outerPixels = 0;

    // 顯著主體與人像膚色/對比重心偵測
    let weightSum = 0;
    let weightedX = 0;
    let weightedY = 0;

    const totalPixels = SAMPLE_W * SAMPLE_H;
    const spotX = spotPoint ? Math.floor(spotPoint.x * SAMPLE_W) : Math.floor(scheme.anchor.x * SAMPLE_W);
    const spotY = spotPoint ? Math.floor(spotPoint.y * SAMPLE_H) : Math.floor(scheme.anchor.y * SAMPLE_H);
    let spotLumaSum = 0;
    let spotCount = 0;

    for (let y = 0; y < SAMPLE_H; y++) {
      const ny = y / SAMPLE_H;
      for (let x = 0; x < SAMPLE_W; x++) {
        const nx = x / SAMPLE_W;
        const idx = (y * SAMPLE_W + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        sumLuma += luma;
        sumR += r;
        sumG += g;
        sumB += b;

        const binL = Math.min(63, luma >> 2);
        histLuma[binL]++;
        histR[Math.min(63, r >> 2)]++;
        histB[Math.min(63, b >> 2)]++;

        if (luma > 246 || r > 250 || g > 250 || b > 250) overExposedCount++;
        if (luma < 12) underExposedCount++;

        if (nx < 0.5) leftLuma += luma;
        else rightLuma += luma;
        if (ny < 0.38) topLuma += luma;

        const inCenter = nx > 0.25 && nx < 0.75 && ny > 0.2 && ny < 0.82;
        if (inCenter) {
          centerLuma += luma;
          centerPixels++;
        } else {
          outerLuma += luma;
          outerPixels++;
        }

        if (Math.abs(x - spotX) <= 10 && Math.abs(y - spotY) <= 10) {
          spotLumaSum += luma;
          spotCount++;
        }

        // 計算膚色機率與局部邊緣顯著度作為主體追蹤權重
        const isWarmSkinTone = r > 85 && g > 50 && b > 35 && r > g && g > b && (r - b) > 22 && (r - g) < 75;
        const centerPrior = 1.0 - 0.55 * Math.hypot(nx - 0.5, ny - 0.48);
        let saliency = 0;
        if (isWarmSkinTone) {
          saliency = 3.2 * centerPrior;
        } else if (luma > 45 && luma < 225) {
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          saliency = (0.35 + (sat / 255) * 1.4) * centerPrior;
        }
        if (saliency > 0.35) {
          weightSum += saliency;
          weightedX += nx * saliency;
          weightedY += ny * saliency;
        }
      }
    }

    const avgLuma = sumLuma / totalPixels;
    const avgR = sumR / totalPixels;
    const avgB = sumB / totalPixels;
    const overPct = (overExposedCount / totalPixels) * 100;
    const underPct = (underExposedCount / totalPixels) * 100;
    const centerMean = centerPixels ? centerLuma / centerPixels : avgLuma;
    const outerMean = outerPixels ? outerLuma / outerPixels : avgLuma;
    const spotMean = spotCount ? spotLumaSum / spotCount : centerMean;

    // 平滑追蹤主體中心點
    if (weightSum > 20) {
      const rawX = weightedX / weightSum;
      const rawY = weightedY / weightSum;
      this.smoothSubject.x = this.smoothSubject.x * 0.78 + rawX * 0.22;
      this.smoothSubject.y = this.smoothSubject.y * 0.78 + rawY * 0.22;
    }

    // 判斷光線方向與逆光比
    const backlightRatio = outerMean / Math.max(18, spotMean);
    const lrDiff = (rightLuma - leftLuma) / (totalPixels * 0.5);
    let lightDirection = '均勻柔光';
    let lightIcon = '⛅';
    if (backlightRatio > 1.42 || (overPct > 6.5 && spotMean < 112)) {
      lightDirection = '強逆光（主體偏暗）';
      lightIcon = '🌅';
    } else if (lrDiff > 22) {
      lightDirection = '右側斜順光（立體感佳）';
      lightIcon = '☀️';
    } else if (lrDiff < -22) {
      lightDirection = '左側斜順光（立體感佳）';
      lightIcon = '☀️';
    } else if (avgLuma < 56) {
      lightDirection = '低光源夜色';
      lightIcon = '🌙';
    } else if (topLuma / (totalPixels * 0.38) > avgLuma * 1.32) {
      lightDirection = '頂光較強（注意眼窩陰影）';
      lightIcon = '🔆';
    }

    // 推算環境色溫與建議白平衡 WB (Kelvin)
    const rbRatio = (avgR + 1) / (avgB + 1);
    let recWb = 5400;
    let wbReason = '自然日光色溫均衡，鎖定 5400K 還原乾淨膚色';
    if (rbRatio > 1.36) {
      recWb = 4300;
      wbReason = '現場偏暖黃光，調低色溫至 4300K 可消除臉色暗黃';
    } else if (rbRatio > 1.18) {
      recWb = 5000;
      wbReason = '午後暖陽光線，設定 5000K 保留溫暖氛圍且不過黃';
    } else if (rbRatio < 0.88) {
      recWb = 6300;
      wbReason = '現場偏冷藍陰影，拉高色溫至 6300K 增添溫暖紅潤感';
    }

    // 推算最佳曝光補償 EV、感光度 ISO 與快門速度 Shutter
    let recEv = 0.0;
    let evReason = '現場明暗均衡，維持 0.0 EV 直出自然層次';
    if (backlightRatio > 1.42 && overPct < 10) {
      recEv = 0.4;
      evReason = '偵測到逆光臉部偏暗，建議 +0.4 EV 或點擊人物臉部鎖定點測光';
    } else if (overPct > 7.5 || avgLuma > 168) {
      recEv = -0.7;
      evReason = `高光過曝達 ${overPct.toFixed(1)}%，壓低 EV -0.7 保住亮部細節與光影氛圍`;
    } else if (overPct > 2.8 || avgLuma > 136) {
      recEv = -0.3;
      evReason = '微降 -0.3 EV 可讓皮膚與木柵欄光影更有立體電影感';
    } else if (avgLuma < 65) {
      recEv = 0.3;
      evReason = '環境偏暗，微調 +0.3 EV 提亮主體暗部細節';
    }

    let recIso = 100;
    let recShutter = '1/250';
    let isoReason = '光線充足，鎖定低感光 ISO 100 獲得最純淨零噪點畫質';
    let shutterReason = '1/250 秒高速快門可凝結髮絲微風與表情瞬間';

    if (avgLuma < 48) {
      recIso = 1250;
      recShutter = '1/60';
      isoReason = '夜景低光源，提高至 ISO 1250 確保曝光充足';
      shutterReason = '1/60 秒為手持安全快門底線，按快門時請雙手夾緊防手震';
    } else if (avgLuma < 85) {
      recIso = 400;
      recShutter = '1/125';
      isoReason = '室內或陰影環境，ISO 400 兼顧純淨度與快門穩定';
      shutterReason = '1/125 秒安全快門，適合靜態擺拍人像與餐桌美食';
    } else if (avgLuma > 158) {
      recIso = 64;
      recShutter = '1/800';
      isoReason = '強日照環境，降至最低原生 ISO 64 取得最大動態範圍';
      shutterReason = '1/800 秒高速快門壓制強光，保留天空與高光層次';
    }

    // 推薦光圈 Aperture (f/1.4 ~ f/16) 與景深白話原因
    const recAperture = scheme.recAperture || 1.8;
    let apertureReason = `f/${recAperture.toFixed(1)} 大光圈可柔和虛化背景雜物，突顯主角眼神與立體感`;
    if (recAperture >= 5.0) {
      apertureReason = `f/${recAperture.toFixed(1)} 中小光圈可加深景深，確保前景人物與遠方建築線條都清晰銳利`;
    } else if (recAperture >= 3.5) {
      apertureReason = `f/${recAperture.toFixed(1)} 適中光圈可確保雙人前後站位都在清晰合焦範圍內`;
    } else if (scheme.id === 'food_45deg') {
      apertureReason = `f/${recAperture.toFixed(1)} 微淺景深讓前排主菜清晰誘人、後排杯盤自然柔化`;
    }

    // 推薦大師色調濾鏡
    let recFilter = 'clean_portrait';
    if (scheme.id === 'backlight_glow' || rbRatio > 1.25) recFilter = 'warm_gold';
    else if (scheme.id === 'street_perspective' || avgLuma < 55) recFilter = 'cinema_teal';
    else if (scheme.id === 'thirds_portrait') recFilter = 'fuji_air';

    // 計算陀螺儀機位高度/俯仰與水平偏差
    const pitchDiff = imu.pitch - scheme.targetPitch; // 正值代表仰太高，負值代表俯太低
    const rollDiff = imu.roll - scheme.targetRoll;
    const dx = scheme.anchor.x - this.smoothSubject.x;
    const dy = scheme.anchor.y - this.smoothSubject.y;
    const subjectDist = Math.hypot(dx, dy);

    // 計算 0~100 綜合構圖光影大師評分
    const pitchPenalty = Math.min(26, Math.abs(pitchDiff) * 1.6);
    const rollPenalty = Math.min(22, Math.abs(rollDiff) * 2.4);
    const posPenalty = Math.min(28, subjectDist * 65);
    const expPenalty = overPct > 12 ? 12 : (underPct > 45 ? 10 : 0);
    const score = Math.max(42, Math.min(99, Math.round(98 - pitchPenalty - rollPenalty - posPenalty - expPenalty)));

    // 產生最直白、零廢話的一句話即時指導口令（優先順序：水平歪斜 > 機位高度俯仰 > 主體構圖對位 > 光線微調 > 完美快門）
    let headline = '穩住當前高度 · 構圖與光線極佳，請按快門！';
    let aligned = false;

    if (Math.abs(rollDiff) > 2.8) {
      headline = rollDiff > 0
        ? `畫面往右歪斜 ${Math.abs(rollDiff).toFixed(1)}°，請向左微轉手機回正水平`
        : `畫面往左歪斜 ${Math.abs(rollDiff).toFixed(1)}°，請向右微轉手機回正水平`;
    } else if (Math.abs(pitchDiff) > 4.2) {
      if (scheme.id === 'food_45deg') {
        headline = pitchDiff > 0
          ? `手機再往前傾俯拍 ${Math.abs(pitchDiff).toFixed(0)}°，對準 45° 美食立體角`
          : `俯拍太垂直了，手機稍微抬起 ${Math.abs(pitchDiff).toFixed(0)}° 拍出食物高度`;
      } else {
        headline = pitchDiff < 0
          ? `機位偏高顯腿短！請蹲低約 10 公分並微仰鏡頭 +${scheme.targetPitch}°`
          : `仰角過高（+${imu.pitch.toFixed(0)}°），請稍微站高並讓鏡頭回平`;
      }
    } else if (subjectDist > 0.14) {
      const moveH = dx > 0.08 ? '把鏡頭往左微移（讓主角落入右側黃金點）' : (dx < -0.08 ? '把鏡頭往右微移（讓主角落入左側黃金點）' : '');
      const moveV = dy > 0.09 ? '鏡頭稍微往上帶' : (dy < -0.09 ? '鏡頭稍微往下壓' : '');
      headline = [moveH, moveV].filter(Boolean).join('，') || '跟著畫面綠色箭頭將主體對準黃金圓環';
    } else {
      aligned = true;
      headline = '穩住當前高度 · 機位與黃金構圖已完美鎖定！';
    }

    const subline = `${lightDirection} · 建議 f/${recAperture.toFixed(1)} / EV ${recEv >= 0 ? '+' : ''}${recEv.toFixed(1)} / ISO ${recIso} / ${recWb}K`;

    return {
      score,
      aligned,
      headline,
      subline,
      lightDirection,
      lightIcon,
      overPct,
      underPct,
      avgLuma,
      backlightRatio,
      subjectPos: { ...this.smoothSubject },
      histograms: { histLuma, histR, histB },
      recommendations: {
        aperture: recAperture,
        ev: recEv,
        iso: recIso,
        shutter: recShutter,
        wb: recWb,
        zoom: scheme.recZoom,
        filter: recFilter,
        reasons: {
          aperture: apertureReason,
          ev: evReason,
          iso: isoReason,
          shutter: shutterReason,
          wb: wbReason
        }
      }
    };
  }

  /**
   * 繪製右上角即時 RGB 與亮度直方圖
   */
  drawHistogram(canvas, histograms) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const { histLuma, histR, histB } = histograms;
    let maxVal = 1;
    for (let i = 2; i < 62; i++) {
      if (histLuma[i] > maxVal) maxVal = histLuma[i];
    }

    const drawCurve = (arr, fillStyle, strokeStyle) => {
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i < 64; i++) {
        const x = (i / 63) * w;
        const norm = Math.min(1, arr[i] / maxVal);
        const y = h - Math.pow(norm, 0.65) * (h - 6);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    };

    drawCurve(histB, 'rgba(56, 189, 248, 0.22)', 'rgba(56, 189, 248, 0.6)');
    drawCurve(histR, 'rgba(248, 113, 113, 0.20)', 'rgba(248, 113, 113, 0.55)');
    drawCurve(histLuma, 'rgba(248, 250, 252, 0.28)', 'rgba(52, 211, 153, 0.9)');
  }
}
