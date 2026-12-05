/**
 * 兒童百款離線遊戲樂園 — 精緻向量卡通圖案庫與防破圖保護引擎 (sprites.js)
 * 1. 將所有跨系統易變方塊豆腐字 (Unicode 13~15 如 🫧🪨🪖🪵🪙🪄🪣🪝🪺🪢🪶🪕🪘🪈🪁🪀🫐🪐🪑⬢★♪)
 *    全數升級為純手繪 HTML5 Canvas 2D 立體高光向量卡通插畫，保證任何舊電腦、平板 100% 零破圖！
 * 2. 內建即時像素級「缺字方塊偵測器 (Tofu Detector)」，萬一遇到作業系統不支援的字元，自動改繪精緻卡通徽章。
 * 3. 提供 KidsDraw.cuteFace 等可愛表情繪圖輔助，讓所有物件擁有閃亮大眼睛與紅撲撲臉頰！
 */
(function () {
  const tofuCache = new Map();
  let probeCanvas = null;
  let probeCtx = null;
  let missingHashA = null;
  let missingHashB = null;

  function computeGlyphHash(ch) {
    if (typeof document === 'undefined') return { empty: false, hash: 1 };
    if (!probeCanvas) {
      probeCanvas = document.createElement('canvas');
      probeCanvas.width = 40;
      probeCanvas.height = 40;
      if (!probeCanvas.getContext) return { empty: false, hash: 1 };
      probeCtx = probeCanvas.getContext('2d', { willReadFrequently: true });
      if (!probeCtx || !probeCtx.getImageData) return { empty: false, hash: 1 };
      missingHashA = rawHash('\uFFFF');
      missingHashB = rawHash('\u{10FFFD}');
    }
    return rawHash(ch);
  }

  function rawHash(ch) {
    probeCtx.clearRect(0, 0, 40, 40);
    probeCtx.font = '28px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    probeCtx.textAlign = 'center';
    probeCtx.textBaseline = 'middle';
    probeCtx.fillStyle = '#000';
    probeCtx.fillText(ch, 20, 20);
    const data = probeCtx.getImageData(0, 0, 40, 40).data;
    let nonEmpty = 0;
    let h = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 20) {
        nonEmpty++;
        h = ((h << 5) - h + data[i] + data[i + 3]) | 0;
      }
    }
    return { empty: nonEmpty === 0, hash: h };
  }

  function isBrokenGlyph(ch) {
    if (!ch) return true;
    if (tofuCache.has(ch)) return tofuCache.get(ch);
    try {
      const res = computeGlyphHash(ch);
      const broken = res.empty || (missingHashA && res.hash === missingHashA.hash) || (missingHashB && res.hash === missingHashB.hash);
      tofuCache.set(ch, broken);
      return broken;
    } catch (_) {
      return false;
    }
  }

  // 繪製 Toca Boca × Kirby 繪本級可愛卡通五官（水汪汪雙高光亮眸＋柔和暖棕描邊＋粉嫩漸層腮紅）
  function drawCuteFace(ctx, x, y, r, mood) {
    ctx.save();
    ctx.translate(x, y);
    const ink = '#4A2C2A'; // 繪本暖深棕描邊（比死黑更溫暖親切！）
    const eyeX = r * 0.34;
    const eyeY = -r * 0.08;
    const eyeR = Math.max(2.2, r * 0.15);

    // 粉嫩漸層軟萌腮紅
    const blushL = ctx.createRadialGradient(-r * 0.48, r * 0.14, 0, -r * 0.48, r * 0.14, r * 0.22);
    blushL.addColorStop(0, 'rgba(255, 118, 152, 0.72)');
    blushL.addColorStop(1, 'rgba(255, 118, 152, 0)');
    ctx.fillStyle = blushL;
    ctx.beginPath();
    ctx.arc(-r * 0.48, r * 0.14, r * 0.22, 0, Math.PI * 2);
    ctx.fill();

    const blushR = ctx.createRadialGradient(r * 0.48, r * 0.14, 0, r * 0.48, r * 0.14, r * 0.22);
    blushR.addColorStop(0, 'rgba(255, 118, 152, 0.72)');
    blushR.addColorStop(1, 'rgba(255, 118, 152, 0)');
    ctx.fillStyle = blushR;
    ctx.beginPath();
    ctx.arc(r * 0.48, r * 0.14, r * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // 繪製水汪汪雙光點大眼
    function drawSparkleEye(ex, ey) {
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(ex, ey, eyeR * 0.92, eyeR * 1.08, 0, 0, Math.PI * 2);
      ctx.fill();
      // 柔和下方微光瞳孔反射（星之卡比亮眼秘訣！）
      ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
      ctx.beginPath();
      ctx.ellipse(ex, ey + eyeR * 0.48, eyeR * 0.46, eyeR * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      // 主白高光點＋副星光點
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - eyeR * 0.28, ey - eyeR * 0.34, eyeR * 0.42, 0, Math.PI * 2);
      ctx.arc(ex + eyeR * 0.26, ey + eyeR * 0.26, eyeR * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    if (mood === 'wink') {
      drawSparkleEye(-eyeX, eyeY);
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(2, r * 0.085);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(eyeX, eyeY + eyeR * 0.25, eyeR, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else {
      drawSparkleEye(-eyeX, eyeY);
      drawSparkleEye(eyeX, eyeY);
    }

    // 柔和微笑嘴巴
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.8, r * 0.082);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (mood === 'surprised') {
      ctx.fillStyle = '#FB7185';
      ctx.arc(0, r * 0.22, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (mood === 'excited') {
      ctx.fillStyle = '#F43F5E';
      ctx.arc(0, r * 0.12, r * 0.24, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 可愛粉紅小舌頭
      ctx.fillStyle = '#FDA4AF';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.28, r * 0.13, r * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.arc(0, r * 0.08, r * 0.21, 0.16 * Math.PI, 0.84 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 共用軟 Q 黏土球體輔助函式（Toca Boca × 皮克斯次表面光澤立體厚塗核心！）
  function fillClayCircle(ctx, x, y, rad, topCol, midCol, botCol, strokeCol) {
    if (!(rad > 0) || !Number.isFinite(rad)) return;
    const g = ctx.createRadialGradient(x - rad * 0.32, y - rad * 0.35, rad * 0.08, x, y, rad);
    g.addColorStop(0, topCol);
    g.addColorStop(0.58, midCol);
    g.addColorStop(1, botCol);
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    // 次表面暖白邊緣反射（Rim Highlight）
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,252,240,0.38)';
    ctx.lineWidth = Math.max(1.3, rad * 0.11);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.5, rad * 0.85), 0.14 * Math.PI, 0.56 * Math.PI);
    ctx.stroke();
    ctx.restore();
    if (strokeCol) {
      ctx.lineWidth = Math.max(1.8, rad * 0.09);
      ctx.strokeStyle = strokeCol;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 頂部軟 Q 雙光點亮斑
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.beginPath();
    ctx.ellipse(x - rad * 0.28, y - rad * 0.42, Math.max(0.5, rad * 0.28), Math.max(0.5, rad * 0.14), -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.44)';
    ctx.beginPath();
    ctx.arc(x - rad * 0.06, y - rad * 0.56, Math.max(0.5, rad * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }

  // 跨瀏覽器安全圓角矩形路徑輔助（相容舊版 Safari / iPad）
  function rRectPath(ctx, x, y, w, h, rad) {
    if (!(w > 0) || !(h > 0)) return;
    const rr = Math.max(0, Math.min(rad || 4, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  // 側面動物專用雙光點水汪汪亮眸
  function drawSideEye(ctx, x, y, er) {
    const rad = Math.max(1.8, er || 3);
    ctx.fillStyle = '#4A2C2A';
    ctx.beginPath();
    ctx.ellipse(x, y, rad * 0.94, rad * 1.08, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x, y + rad * 0.45, rad * 0.44, rad * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x - rad * 0.26, y - rad * 0.34, rad * 0.42, 0, Math.PI * 2);
    ctx.arc(x + rad * 0.26, y + rad * 0.24, rad * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  // 精細手繪向量卡通精靈表（完全不依賴系統字型，100% 跨平台一致且精緻！）
  const VECTOR_SPRITES = {
    // 🫧 彩虹透明泡泡群
    '🫧'(ctx, r) {
      const bubbles = [
        { x: -r * 0.22, y: r * 0.12, br: r * 0.52 },
        { x: r * 0.35, y: -r * 0.26, br: r * 0.36 },
        { x: r * 0.26, y: r * 0.42, br: r * 0.24 }
      ];
      bubbles.forEach(b => {
        const g = ctx.createRadialGradient(b.x - b.br * 0.3, b.y - b.br * 0.3, b.br * 0.1, b.x, b.y, b.br);
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(0.55, 'rgba(125,211,252,0.65)');
        g.addColorStop(0.85, 'rgba(244,114,182,0.65)');
        g.addColorStop(1, 'rgba(167,139,250,0.85)');
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.br, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = Math.max(1.5, r * 0.06);
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(b.x - b.br * 0.32, b.y - b.br * 0.32, b.br * 0.22, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fill();
      });
    },

    // 🪨 可愛立體圓石頭
    '🪨'(ctx, r) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, r * 0.35);
      ctx.quadraticCurveTo(-r * 0.85, -r * 0.45, -r * 0.2, -r * 0.68);
      ctx.quadraticCurveTo(r * 0.5, -r * 0.78, r * 0.8, -r * 0.15);
      ctx.quadraticCurveTo(r * 0.9, r * 0.55, r * 0.25, r * 0.68);
      ctx.quadraticCurveTo(-r * 0.6, r * 0.72, -r * 0.78, r * 0.35);
      ctx.closePath();
      const g = ctx.createLinearGradient(-r, -r, r, r);
      g.addColorStop(0, '#94A3B8');
      g.addColorStop(0.6, '#64748B');
      g.addColorStop(1, '#475569');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.strokeStyle = '#334155';
      ctx.stroke();
      // 高光與呆萌小眼睛
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.22, -r * 0.34, r * 0.28, r * 0.13, -0.3, 0, Math.PI * 2);
      ctx.fill();
      drawCuteFace(ctx, 0, r * 0.08, r * 0.65, 'happy');
    },

    // 🪖 黃色工程安全帽
    '🪖'(ctx, r) {
      ctx.beginPath();
      ctx.arc(0, r * 0.15, r * 0.72, Math.PI, 0);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, -r * 0.6, 0, r * 0.2);
      g.addColorStop(0, '#FEF08A');
      g.addColorStop(0.5, '#FACC15');
      g.addColorStop(1, '#CA8A04');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.strokeStyle = '#854D0E';
      ctx.stroke();
      // 帽頂凸脊與帽簷
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(-r * 0.14, -r * 0.62, r * 0.28, r * 0.68);
      ctx.beginPath();
      ctx.roundRect(-r * 0.88, r * 0.08, r * 1.76, r * 0.26, r * 0.12);
      ctx.fillStyle = '#EAB308';
      ctx.fill();
      ctx.stroke();
    },

    // 🪵 溫暖原木漂流木
    '🪵'(ctx, r) {
      ctx.beginPath();
      ctx.roundRect(-r * 0.85, -r * 0.42, r * 1.7, r * 0.84, r * 0.35);
      ctx.fillStyle = '#92400E';
      ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.07);
      ctx.strokeStyle = '#451A03';
      ctx.stroke();
      // 年輪切面
      ctx.beginPath();
      ctx.ellipse(r * 0.58, 0, r * 0.24, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FDE68A';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(r * 0.58, 0, r * 0.11, r * 0.18, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#D97706';
      ctx.stroke();
    },

    // 🪙 閃亮立體金幣
    '🪙'(ctx, r) {
      const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 0.82);
      g.addColorStop(0, '#FEF9C3');
      g.addColorStop(0.45, '#FACC15');
      g.addColorStop(1, '#D97706');
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.strokeStyle = '#B45309';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = Math.max(1.5, r * 0.05);
      ctx.stroke();
      // 中央星星
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r * 0.38 : r * 0.17;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
    },

    // 🪄 星光仙女棒
    '🪄'(ctx, r) {
      ctx.save();
      ctx.strokeStyle = '#9333EA';
      ctx.lineWidth = Math.max(3, r * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.68, r * 0.68);
      ctx.lineTo(r * 0.25, -r * 0.25);
      ctx.stroke();
      ctx.translate(r * 0.32, -r * 0.32);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r * 0.48 : r * 0.22;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    },

    // 🪣 彩色玩具小水桶
    '🪣'(ctx, r) {
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = Math.max(2, r * 0.09);
      ctx.beginPath();
      ctx.arc(0, -r * 0.2, r * 0.56, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, -r * 0.25);
      ctx.lineTo(r * 0.62, -r * 0.25);
      ctx.lineTo(r * 0.46, r * 0.72);
      ctx.lineTo(-r * 0.46, r * 0.72);
      ctx.closePath();
      ctx.fillStyle = '#38BDF8';
      ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.07);
      ctx.strokeStyle = '#0284C7';
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-r * 0.68, -r * 0.34, r * 1.36, r * 0.2, r * 0.1);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.stroke();
    },

    // 🪝 銀亮釣鉤／抓鉤
    '🪝'(ctx, r) {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = Math.max(3, r * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -r * 0.55, r * 0.16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.38);
      ctx.lineTo(0, r * 0.25);
      ctx.arc(r * 0.28, r * 0.25, r * 0.28, Math.PI, 0, true);
      ctx.stroke();
    },

    // 🪺 溫馨鳥巢與彩蛋
    '🪺'(ctx, r) {
      ctx.beginPath();
      ctx.ellipse(0, r * 0.22, r * 0.8, r * 0.42, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fillStyle = '#B45309';
      ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.strokeStyle = '#78350F';
      ctx.stroke();
      // 兩顆小蛋
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.ellipse(-r * 0.22, r * 0.05, r * 0.22, r * 0.28, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.ellipse(r * 0.22, r * 0.05, r * 0.22, r * 0.28, 0.2, 0, Math.PI * 2);
      ctx.fill();
    },
    '🪹'(ctx, r) { VECTOR_SPRITES['🪺'](ctx, r); },

    // 🪢 拔河繩結
    '🪢'(ctx, r) {
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = Math.max(4, r * 0.24);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, 0);
      ctx.lineTo(r * 0.8, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.strokeStyle = '#92400E';
      ctx.stroke();
    },

    // 🪶 繽紛羽毛
    '🪶'(ctx, r) {
      ctx.save();
      ctx.rotate(-0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.32, r * 0.82, 0, 0, Math.PI * 2);
      const g = ctx.createLinearGradient(0, -r * 0.8, 0, r * 0.8);
      g.addColorStop(0, '#38BDF8');
      g.addColorStop(0.5, '#A78BFA');
      g.addColorStop(1, '#F472B6');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.75);
      ctx.lineTo(0, r * 0.92);
      ctx.stroke();
      ctx.restore();
    },

    // 🪁 彩色風箏
    '🪁'(ctx, r) {
      const cols = ['#EF4444', '#FACC15', '#3B82F6', '#22C55E'];
      const pts = [[0, -r * 0.8], [r * 0.62, -r * 0.1], [0, r * 0.65], [-r * 0.62, -r * 0.1]];
      for (let i = 0; i < 4; i++) {
        const p1 = pts[i], p2 = pts[(i + 1) % 4];
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.1);
        ctx.lineTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.closePath();
        ctx.fillStyle = cols[i];
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    },

    // 🪀 溜溜球
    '🪀'(ctx, r) {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2);
      ctx.fillStyle = '#EF4444';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
    },

    // 🫐 飽滿藍莓
    '🫐'(ctx, r) {
      [[-r * 0.26, r * 0.15], [r * 0.28, r * 0.12], [0, -r * 0.24]].forEach(([bx, by]) => {
        const g = ctx.createRadialGradient(bx - r * 0.12, by - r * 0.12, 2, bx, by, r * 0.45);
        g.addColorStop(0, '#93C5FD');
        g.addColorStop(0.4, '#2563EB');
        g.addColorStop(1, '#1E3A8A');
        ctx.beginPath();
        ctx.arc(bx, by, r * 0.44, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
      });
    },

    // 🪐 美麗星環土星
    '🪐'(ctx, r) {
      ctx.save();
      ctx.rotate(-0.35);
      // 後環
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.98, r * 0.32, 0, Math.PI, Math.PI * 2);
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = Math.max(3, r * 0.16);
      ctx.stroke();
      // 星球本體
      const g = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 2, 0, 0, r * 0.56);
      g.addColorStop(0, '#FEF3C7');
      g.addColorStop(0.5, '#F59E0B');
      g.addColorStop(1, '#B45309');
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      // 前環
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.98, r * 0.32, 0, 0, Math.PI);
      ctx.strokeStyle = '#FCD34D';
      ctx.lineWidth = Math.max(3, r * 0.16);
      ctx.stroke();
      ctx.restore();
    },

    // 🪑 小木椅
    '🪑'(ctx, r) {
      ctx.fillStyle = '#D97706';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 2;
      ctx.fillRect(-r * 0.45, -r * 0.75, r * 0.9, r * 0.72);
      ctx.strokeRect(-r * 0.45, -r * 0.75, r * 0.9, r * 0.72);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-r * 0.55, -r * 0.05, r * 1.1, r * 0.22);
      ctx.fillRect(-r * 0.45, r * 0.17, r * 0.18, r * 0.6);
      ctx.fillRect(r * 0.27, r * 0.17, r * 0.18, r * 0.6);
    },

    // 🪈 長笛 / 🪘 小手鼓 / 🪕 斑鳩琴
    '🪈'(ctx, r) {
      ctx.save();
      ctx.rotate(-0.6);
      ctx.fillStyle = '#FCD34D';
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-r * 0.85, -r * 0.13, r * 1.7, r * 0.26, r * 0.12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#78350F';
      [-0.35, -0.05, 0.25, 0.52].forEach(k => {
        ctx.beginPath();
        ctx.arc(r * k, 0, r * 0.06, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    },
    '🪘'(ctx, r) {
      ctx.fillStyle = '#EA580C';
      ctx.strokeStyle = '#7C2D12';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -r * 0.45);
      ctx.lineTo(r * 0.55, -r * 0.45);
      ctx.lineTo(r * 0.35, r * 0.7);
      ctx.lineTo(-r * 0.35, r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.45, r * 0.56, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    },
    '🪕'(ctx, r) {
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = Math.max(3, r * 0.16);
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, -r * 0.65);
      ctx.lineTo(r * 0.2, r * 0.2);
      ctx.stroke();
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.arc(r * 0.25, r * 0.25, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.stroke();
    },

    // ⬢ 六彩糖果六角寶石
    '⬢'(ctx, r) {
      const cols = ['#EF4444', '#F59E0B', '#FACC15', '#22C55E', '#3B82F6', '#A855F7'];
      for (let i = 0; i < 6; i++) {
        const a1 = (i * Math.PI) / 3 - Math.PI / 6;
        const a2 = ((i + 1) * Math.PI) / 3 - Math.PI / 6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a1) * r * 0.88, Math.sin(a1) * r * 0.88);
        ctx.lineTo(Math.cos(a2) * r * 0.88, Math.sin(a2) * r * 0.88);
        ctx.closePath();
        ctx.fillStyle = cols[i];
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      drawCuteFace(ctx, 0, 0, r * 0.52, 'happy');
    },

    // ★ 金色閃亮星星 & ♪ 彩色跳動音符
    '★'(ctx, r) {
      const g = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 2, 0, 0, r * 0.9);
      g.addColorStop(0, '#FEF9C3');
      g.addColorStop(0.5, '#FACC15');
      g.addColorStop(1, '#EAB308');
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r * 0.88 : r * 0.42;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
    },
    '♪'(ctx, r) {
      ctx.fillStyle = '#EC4899';
      ctx.strokeStyle = '#EC4899';
      ctx.lineWidth = Math.max(3, r * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(-r * 0.18, r * 0.42, r * 0.3, r * 0.22, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.06, r * 0.38);
      ctx.lineTo(r * 0.06, -r * 0.58);
      ctx.quadraticCurveTo(r * 0.55, -r * 0.42, r * 0.42, -r * 0.05);
      ctx.stroke();
    },

    // ==================== Toca Boca × Kirby 繪本軟 Q 人氣動物家族 ====================
    '🐶'(ctx, r) {
      const ink = '#5C3A21';
      // 垂耳
      ctx.fillStyle = '#B45309'; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.8, r * 0.08);
      ctx.beginPath(); ctx.ellipse(-r * 0.72, -r * 0.1, r * 0.26, r * 0.46, 0.28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(r * 0.72, -r * 0.1, r * 0.26, r * 0.46, -0.28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 圓胖柴犬頭
      fillClayCircle(ctx, 0, r * 0.04, r * 0.74, '#FDE68A', '#F59E0B', '#D97706', ink);
      // 奶油雙頰與吻部
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath(); ctx.ellipse(0, r * 0.28, r * 0.44, r * 0.30, 0, 0, Math.PI * 2); ctx.fill();
      // 可愛雙眉毛豆點
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath(); ctx.arc(-r * 0.26, -r * 0.26, r * 0.09, 0, Math.PI * 2); ctx.arc(r * 0.26, -r * 0.26, r * 0.09, 0, Math.PI * 2); ctx.fill();
      drawCuteFace(ctx, 0, r * 0.08, r * 0.74, 'happy');
      ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(0, r * 0.15, r * 0.12, r * 0.085, 0, 0, Math.PI * 2); ctx.fill();
    },
    '🐱'(ctx, r) {
      const ink = '#5C3A21';
      // 尖貓耳＋粉紅耳窩
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#FDBA74'; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.8, r * 0.08);
        ctx.beginPath(); ctx.moveTo(s * r * 0.2, -r * 0.56); ctx.lineTo(s * r * 0.68, -r * 0.88); ctx.lineTo(s * r * 0.70, -r * 0.2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FDA4AF';
        ctx.beginPath(); ctx.moveTo(s * r * 0.34, -r * 0.52); ctx.lineTo(s * r * 0.60, -r * 0.73); ctx.lineTo(s * r * 0.60, -r * 0.30); ctx.closePath(); ctx.fill();
      }
      fillClayCircle(ctx, 0, r * 0.08, r * 0.72, '#FFEDD5', '#FDBA74', '#FB923C', ink);
      // 額頭三道虎斑條紋
      ctx.strokeStyle = '#C2410C'; ctx.lineWidth = Math.max(1.6, r * 0.07); ctx.lineCap = 'round';
      [-0.18, 0, 0.18].forEach(ox => { ctx.beginPath(); ctx.moveTo(ox * r, -r * 0.58); ctx.lineTo(ox * r, -r * 0.38); ctx.stroke(); });
      // 可愛小鬍鬚
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.3, r * 0.05);
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(s * r * 0.45, r * 0.12); ctx.lineTo(s * r * 0.86, r * 0.06); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(s * r * 0.45, r * 0.24); ctx.lineTo(s * r * 0.84, r * 0.28); ctx.stroke();
      }
      drawCuteFace(ctx, 0, r * 0.10, r * 0.72, 'happy');
      ctx.fillStyle = '#FB7185'; ctx.beginPath(); ctx.arc(0, r * 0.14, r * 0.07, 0, Math.PI * 2); ctx.fill();
    },
    '🐰'(ctx, r) {
      const ink = '#6B4E71';
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.8, r * 0.08);
        ctx.beginPath(); ctx.ellipse(s * r * 0.30, -r * 0.56, r * 0.20, r * 0.44, s * 0.14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FBCFE8';
        ctx.beginPath(); ctx.ellipse(s * r * 0.30, -r * 0.54, r * 0.10, r * 0.30, s * 0.14, 0, Math.PI * 2); ctx.fill();
      }
      fillClayCircle(ctx, 0, r * 0.18, r * 0.66, '#FFFFFF', '#FFF5F8', '#F3E8FF', ink);
      drawCuteFace(ctx, 0, r * 0.18, r * 0.68, 'happy');
      ctx.fillStyle = '#F472B6'; ctx.beginPath(); ctx.ellipse(0, r * 0.22, r * 0.08, r * 0.06, 0, 0, Math.PI * 2); ctx.fill();
    },
    '🐼'(ctx, r) {
      const ink = '#1E293B';
      for (const s of [-1, 1]) {
        fillClayCircle(ctx, s * r * 0.56, -r * 0.54, r * 0.26, '#475569', '#1E293B', '#0F172A', ink);
      }
      fillClayCircle(ctx, 0, r * 0.08, r * 0.74, '#FFFFFF', '#F8FAFC', '#E2E8F0', ink);
      ctx.fillStyle = '#1E293B';
      ctx.beginPath(); ctx.ellipse(-r * 0.27, r * 0.0, r * 0.21, r * 0.17, -0.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.27, r * 0.0, r * 0.21, r * 0.17, 0.35, 0, Math.PI * 2); ctx.fill();
      // 熊貓亮白眼眸
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.02, r * 0.08, 0, Math.PI * 2); ctx.arc(r * 0.25, -r * 0.02, r * 0.08, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(251,113,133,0.55)';
      ctx.beginPath(); ctx.arc(-r * 0.44, r * 0.24, r * 0.12, 0, Math.PI * 2); ctx.arc(r * 0.44, r * 0.24, r * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(0, r * 0.16, r * 0.11, r * 0.075, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.8, r * 0.07); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, r * 0.22, r * 0.16, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    },
    '🐻'(ctx, r) {
      const ink = '#4A2C2A';
      for (const s of [-1, 1]) {
        fillClayCircle(ctx, s * r * 0.56, -r * 0.54, r * 0.26, '#D97706', '#B45309', '#78350F', ink);
        ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(s * r * 0.56, -r * 0.54, r * 0.13, 0, Math.PI * 2); ctx.fill();
      }
      fillClayCircle(ctx, 0, r * 0.08, r * 0.74, '#F59E0B', '#B45309', '#92400E', ink);
      ctx.fillStyle = '#FEF3C7'; ctx.beginPath(); ctx.ellipse(0, r * 0.26, r * 0.34, r * 0.26, 0, 0, Math.PI * 2); ctx.fill();
      drawCuteFace(ctx, 0, r * 0.08, r * 0.72, 'happy');
      ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(0, r * 0.16, r * 0.11, r * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    },
    '🐸'(ctx, r) {
      const ink = '#14532D';
      for (const s of [-1, 1]) {
        fillClayCircle(ctx, s * r * 0.44, -r * 0.46, r * 0.28, '#86EFAC', '#4ADE80', '#16A34A', ink);
        ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(s * r * 0.44, -r * 0.48, r * 0.18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(s * r * 0.44, -r * 0.48, r * 0.10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(s * r * 0.41, -r * 0.51, r * 0.04, 0, Math.PI * 2); ctx.fill();
      }
      const g = ctx.createRadialGradient(-r * 0.2, -r * 0.1, r * 0.1, 0, r * 0.12, r * 0.8);
      g.addColorStop(0, '#BBF7D0'); g.addColorStop(0.55, '#4ADE80'); g.addColorStop(1, '#16A34A');
      ctx.fillStyle = g; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.8, r * 0.08);
      ctx.beginPath(); ctx.ellipse(0, r * 0.14, r * 0.78, r * 0.58, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(251,113,133,0.55)';
      ctx.beginPath(); ctx.arc(-r * 0.48, r * 0.16, r * 0.14, 0, Math.PI * 2); ctx.arc(r * 0.48, r * 0.16, r * 0.14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, r * 0.08); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, r * 0.10, r * 0.34, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    },
    '🐥'(ctx, r) {
      const ink = '#78350F';
      // 呆毛
      ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = Math.max(2.2, r * 0.11); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -r * 0.65); ctx.quadraticCurveTo(r * 0.16, -r * 0.96, r * 0.02, -r * 0.94); ctx.stroke();
      // 小翅膀
      ctx.fillStyle = '#FBBF24'; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.6, r * 0.07);
      ctx.beginPath(); ctx.ellipse(-r * 0.70, r * 0.16, r * 0.22, r * 0.14, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(r * 0.70, r * 0.16, r * 0.22, r * 0.14, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      fillClayCircle(ctx, 0, r * 0.06, r * 0.70, '#FEF9C3', '#FDE047', '#F59E0B', ink);
      drawCuteFace(ctx, 0, r * 0.02, r * 0.68, 'happy');
      // 橘紅小尖嘴
      ctx.fillStyle = '#F97316'; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.4, r * 0.06);
      ctx.beginPath(); ctx.moveTo(-r * 0.16, r * 0.12); ctx.lineTo(r * 0.16, r * 0.12); ctx.lineTo(0, r * 0.30); ctx.closePath(); ctx.fill(); ctx.stroke();
    },
    '🦁'(ctx, r) {
      const ink = '#7C2D12';
      // 蓬鬆花瓣大鬃毛
      ctx.fillStyle = '#EA580C'; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.6, r * 0.07);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      fillClayCircle(ctx, 0, 0, r * 0.62, '#FEF08A', '#FBBF24', '#F59E0B', ink);
      drawCuteFace(ctx, 0, 0, r * 0.62, 'happy');
      ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(-r * 0.10, r * 0.08); ctx.lineTo(r * 0.10, r * 0.08); ctx.lineTo(0, r * 0.18); ctx.closePath(); ctx.fill();
    },
    '🐷'(ctx, r) {
      const ink = '#9D174D';
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#F9A8D4'; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.8, r * 0.08);
        ctx.beginPath(); ctx.ellipse(s * r * 0.56, -r * 0.52, r * 0.24, r * 0.28, s * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      fillClayCircle(ctx, 0, r * 0.06, r * 0.74, '#FCE7F3', '#FBCFE8', '#F472B6', ink);
      drawCuteFace(ctx, 0, -r * 0.02, r * 0.72, 'happy');
      // 粉紅豬鼻子
      ctx.fillStyle = '#F472B6'; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.6, r * 0.07);
      ctx.beginPath(); ctx.ellipse(0, r * 0.20, r * 0.28, r * 0.19, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.ellipse(-r * 0.09, r * 0.20, r * 0.05, r * 0.075, 0, 0, Math.PI * 2); ctx.ellipse(r * 0.09, r * 0.20, r * 0.05, r * 0.075, 0, 0, Math.PI * 2); ctx.fill();
    },
    '🐧'(ctx, r) {
      const ink = '#1E293B';
      fillClayCircle(ctx, 0, r * 0.04, r * 0.74, '#64748B', '#334155', '#0F172A', ink);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.ellipse(0, r * 0.20, r * 0.54, r * 0.50, 0, 0, Math.PI * 2); ctx.fill();
      drawCuteFace(ctx, 0, r * 0.06, r * 0.66, 'happy');
      ctx.fillStyle = '#F59E0B'; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.4, r * 0.06);
      ctx.beginPath(); ctx.moveTo(-r * 0.18, r * 0.16); ctx.lineTo(r * 0.18, r * 0.16); ctx.lineTo(0, r * 0.34); ctx.closePath(); ctx.fill(); ctx.stroke();
    },
    '🐝'(ctx, r) {
      const ink = '#451A03';
      // 透明發光雙翅
      ctx.fillStyle = 'rgba(224,242,254,0.88)'; ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = Math.max(1.4, r * 0.06);
      ctx.beginPath(); ctx.ellipse(-r * 0.24, -r * 0.56, r * 0.28, r * 0.20, -0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(r * 0.24, -r * 0.56, r * 0.28, r * 0.20, 0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 圓胖蜂蜜條紋身
      fillClayCircle(ctx, 0, r * 0.06, r * 0.68, '#FEF08A', '#FACC15', '#EAB308', ink);
      ctx.save(); ctx.beginPath(); ctx.arc(0, r * 0.06, r * 0.65, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = ink;
      ctx.fillRect(-r, r * 0.26, r * 2, r * 0.16);
      ctx.fillRect(-r, r * 0.52, r * 2, r * 0.16);
      ctx.restore();
      drawCuteFace(ctx, 0, -r * 0.06, r * 0.64, 'happy');
    },

    // ==================== 多汁晶亮繪本水果＆獎勵寶石 ====================
    '🍎'(ctx, r) {
      const ink = '#881337';
      ctx.strokeStyle = '#78350F'; ctx.lineWidth = Math.max(2.2, r * 0.11); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -r * 0.55); ctx.quadraticCurveTo(r * 0.08, -r * 0.88, r * 0.18, -r * 0.86); ctx.stroke();
      ctx.fillStyle = '#22C55E'; ctx.strokeStyle = '#14532D'; ctx.lineWidth = Math.max(1.4, r * 0.06);
      ctx.beginPath(); ctx.ellipse(r * 0.28, -r * 0.70, r * 0.26, r * 0.13, -0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      fillClayCircle(ctx, 0, r * 0.08, r * 0.72, '#FDA4AF', '#F43F5E', '#BE123C', ink);
      drawCuteFace(ctx, 0, r * 0.12, r * 0.64, 'happy');
    },
    '🍉'(ctx, r) {
      const ink = '#14532D';
      fillClayCircle(ctx, 0, 0, r * 0.76, '#86EFAC', '#22C55E', '#15803D', ink);
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 0.73, 0, Math.PI * 2); ctx.clip();
      ctx.strokeStyle = '#14532D'; ctx.lineWidth = Math.max(3, r * 0.14);
      [-0.42, 0, 0.42].forEach(ox => {
        ctx.beginPath(); ctx.moveTo(ox * r, -r); ctx.quadraticCurveTo((ox + 0.12) * r, 0, ox * r, r); ctx.stroke();
      });
      ctx.restore();
      drawCuteFace(ctx, 0, r * 0.04, r * 0.64, 'excited');
    },
    '🍓'(ctx, r) {
      const ink = '#9F1239';
      const g = ctx.createRadialGradient(-r * 0.22, -r * 0.22, r * 0.08, 0, r * 0.05, r * 0.85);
      g.addColorStop(0, '#FDA4AF'); g.addColorStop(0.55, '#FB7185'); g.addColorStop(1, '#E11D48');
      ctx.fillStyle = g; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.8, r * 0.08);
      ctx.beginPath();
      ctx.moveTo(0, r * 0.82);
      ctx.bezierCurveTo(-r * 0.82, r * 0.42, -r * 0.78, -r * 0.55, 0, -r * 0.48);
      ctx.bezierCurveTo(r * 0.78, -r * 0.55, r * 0.82, r * 0.42, 0, r * 0.82);
      ctx.fill(); ctx.stroke();
      // 小綠葉蒂頭
      ctx.fillStyle = '#22C55E'; ctx.strokeStyle = '#14532D'; ctx.lineWidth = Math.max(1.4, r * 0.06);
      for (const a of [-0.6, 0, 0.6]) {
        ctx.beginPath(); ctx.ellipse(Math.sin(a) * r * 0.28, -r * 0.52, r * 0.24, r * 0.12, a, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      // 金黃草莓小籽
      ctx.fillStyle = '#FEF08A';
      [[-0.36, -0.05], [0.36, -0.05], [-0.24, 0.36], [0.24, 0.36]].forEach(([sx, sy]) => {
        ctx.beginPath(); ctx.arc(sx * r, sy * r, r * 0.05, 0, Math.PI * 2); ctx.fill();
      });
      drawCuteFace(ctx, 0, r * 0.05, r * 0.56, 'happy');
    },
    '🍊'(ctx, r) {
      const ink = '#9A3412';
      ctx.fillStyle = '#22C55E'; ctx.strokeStyle = '#14532D'; ctx.lineWidth = Math.max(1.4, r * 0.06);
      ctx.beginPath(); ctx.ellipse(r * 0.24, -r * 0.72, r * 0.26, r * 0.13, -0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      fillClayCircle(ctx, 0, r * 0.06, r * 0.73, '#FDE68A', '#FB923C', '#EA580C', ink);
      drawCuteFace(ctx, 0, r * 0.08, r * 0.64, 'happy');
    },
    '🍇'(ctx, r) {
      const ink = '#4C1D95';
      ctx.fillStyle = '#22C55E'; ctx.beginPath(); ctx.ellipse(r * 0.2, -r * 0.72, r * 0.24, r * 0.12, -0.4, 0, Math.PI * 2); ctx.fill();
      const berries = [[0, 0.52], [-0.26, 0.22], [0.26, 0.22], [-0.44, -0.14], [0, -0.14], [0.44, -0.14], [-0.22, -0.44], [0.22, -0.44]];
      berries.forEach(([bx, by]) => fillClayCircle(ctx, bx * r, by * r, r * 0.26, '#E9D5FF', '#A855F7', '#7E22CE', ink));
    },
    '🍒'(ctx, r) {
      const ink = '#881337';
      ctx.strokeStyle = '#15803D'; ctx.lineWidth = Math.max(2.2, r * 0.10); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-r * 0.36, r * 0.25); ctx.quadraticCurveTo(-r * 0.12, -r * 0.45, r * 0.08, -r * 0.78); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.36, r * 0.34); ctx.quadraticCurveTo(r * 0.24, -r * 0.38, r * 0.08, -r * 0.78); ctx.stroke();
      fillClayCircle(ctx, -r * 0.36, r * 0.34, r * 0.38, '#FDA4AF', '#E11D48', '#9F1239', ink);
      fillClayCircle(ctx, r * 0.36, r * 0.42, r * 0.38, '#FDA4AF', '#F43F5E', '#BE123C', ink);
    },
    '⭐'(ctx, r) {
      const ink = '#B45309';
      const g = ctx.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.08, 0, 0, r * 0.92);
      g.addColorStop(0, '#FEF9C3'); g.addColorStop(0.55, '#FACC15'); g.addColorStop(1, '#F59E0B');
      ctx.fillStyle = g; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, r * 0.09); ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r * 0.88 : r * 0.44;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      drawCuteFace(ctx, 0, r * 0.06, r * 0.46, 'wink');
    },
    '💎'(ctx, r) {
      const g = ctx.createLinearGradient(-r * 0.7, -r * 0.7, r * 0.7, r * 0.8);
      g.addColorStop(0, '#E0F2FE'); g.addColorStop(0.45, '#38BDF8'); g.addColorStop(1, '#6366F1');
      ctx.fillStyle = g; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(2, r * 0.09); ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.48, -r * 0.56); ctx.lineTo(r * 0.48, -r * 0.56);
      ctx.lineTo(r * 0.82, -r * 0.10); ctx.lineTo(0, r * 0.82); ctx.lineTo(-r * 0.82, -r * 0.10);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = Math.max(1.4, r * 0.06);
      ctx.beginPath(); ctx.moveTo(-r * 0.82, -r * 0.10); ctx.lineTo(r * 0.82, -r * 0.10); ctx.moveTo(-r * 0.34, -r * 0.10); ctx.lineTo(0, r * 0.82); ctx.lineTo(r * 0.34, -r * 0.10); ctx.stroke();
    },
    '💣'(ctx, r) {
      ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = Math.max(2.2, r * 0.1); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(r * 0.25, -r * 0.55); ctx.quadraticCurveTo(r * 0.58, -r * 0.88, r * 0.72, -r * 0.66); ctx.stroke();
      fillClayCircle(ctx, r * 0.72, -r * 0.66, r * 0.16, '#FFFFFF', '#FEF08A', '#EF4444');
      fillClayCircle(ctx, -r * 0.06, r * 0.12, r * 0.66, '#64748B', '#334155', '#0F172A', '#020617');
    },
    '🐮'(ctx, r) {
      // 小角與耳朵
      [-1, 1].forEach(s => {
        ctx.fillStyle = '#FDE68A'; ctx.strokeStyle = '#4A2C2A'; ctx.lineWidth = Math.max(1.5, r * 0.07);
        ctx.beginPath(); ctx.ellipse(s * r * 0.36, -r * 0.68, r * 0.13, r * 0.22, s * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#334155';
        ctx.beginPath(); ctx.ellipse(s * r * 0.72, -r * 0.32, r * 0.22, r * 0.13, s * 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });
      fillClayCircle(ctx, 0, 0, r * 0.72, '#FFFFFF', '#F8FAFC', '#E2E8F0', '#4A2C2A');
      // 可愛黑白乳牛斑塊
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.ellipse(-r * 0.34, -r * 0.32, r * 0.26, r * 0.2, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.42, -r * 0.18, r * 0.16, r * 0.15, 0.2, 0, Math.PI * 2); ctx.fill();
      // 粉紅大鼻子
      ctx.fillStyle = '#FBCFE8'; ctx.strokeStyle = '#4A2C2A'; ctx.lineWidth = Math.max(1.5, r * 0.06);
      ctx.beginPath(); ctx.ellipse(0, r * 0.34, r * 0.46, r * 0.28, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#9D174D';
      ctx.beginPath(); ctx.arc(-r * 0.16, r * 0.32, r * 0.06, 0, Math.PI * 2); ctx.arc(r * 0.16, r * 0.32, r * 0.06, 0, Math.PI * 2); ctx.fill();
      drawCuteFace(ctx, 0, -r * 0.06, r * 0.56, 'happy');
    },
    '🐘'(ctx, r) {
      [-1, 1].forEach(s => {
        ctx.fillStyle = '#94A3B8'; ctx.strokeStyle = '#4A2C2A'; ctx.lineWidth = Math.max(1.8, r * 0.07);
        ctx.beginPath(); ctx.ellipse(s * r * 0.68, -r * 0.04, r * 0.34, r * 0.46, s * 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FDA4AF';
        ctx.beginPath(); ctx.ellipse(s * r * 0.66, 0, r * 0.2, r * 0.28, s * 0.15, 0, Math.PI * 2); ctx.fill();
      });
      fillClayCircle(ctx, 0, -r * 0.04, r * 0.64, '#E2E8F0', '#94A3B8', '#64748B', '#4A2C2A');
      drawCuteFace(ctx, 0, -r * 0.14, r * 0.54, 'happy');
      // 俏皮捲捲長鼻子
      ctx.strokeStyle = '#4A2C2A'; ctx.lineWidth = Math.max(4, r * 0.28); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, r * 0.08); ctx.quadraticCurveTo(0, r * 0.66, r * 0.28, r * 0.62); ctx.stroke();
      ctx.strokeStyle = '#CBD5E1'; ctx.lineWidth = Math.max(2.5, r * 0.19);
      ctx.beginPath(); ctx.moveTo(0, r * 0.08); ctx.quadraticCurveTo(0, r * 0.66, r * 0.28, r * 0.62); ctx.stroke();
    },
    '🐑'(ctx, r) {
      // 蓬鬆雲朵羊毛圈
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#4A2C2A'; ctx.lineWidth = Math.max(1.6, r * 0.07);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2); ctx.fill();
      fillClayCircle(ctx, 0, r * 0.1, r * 0.46, '#FFF7ED', '#FED7AA', '#FDBA74', '#4A2C2A');
      drawCuteFace(ctx, 0, r * 0.12, r * 0.46, 'happy');
    },
    '🦆'(ctx, r) {
      fillClayCircle(ctx, 0, r * 0.04, r * 0.72, '#FEF08A', '#FACC15', '#EAB308', '#4A2C2A');
      ctx.fillStyle = '#FB923C'; ctx.strokeStyle = '#4A2C2A'; ctx.lineWidth = Math.max(1.5, r * 0.07);
      ctx.beginPath(); ctx.ellipse(0, r * 0.32, r * 0.34, r * 0.16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      drawCuteFace(ctx, 0, -r * 0.06, r * 0.58, 'happy');
    },
    '🍐'(ctx, r) {
      ctx.strokeStyle = '#78350F'; ctx.lineWidth = Math.max(2, r * 0.1); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -r * 0.72); ctx.lineTo(r * 0.06, -r * 0.94); ctx.stroke();
      ctx.fillStyle = '#22C55E'; ctx.beginPath(); ctx.ellipse(r * 0.24, -r * 0.78, r * 0.22, r * 0.11, -0.45, 0, Math.PI * 2); ctx.fill();
      ctx.save();
      ctx.fillStyle = '#BEF264'; ctx.strokeStyle = '#4D7C0F'; ctx.lineWidth = Math.max(1.8, r * 0.07);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.74);
      ctx.bezierCurveTo(r * 0.46, -r * 0.72, r * 0.44, -r * 0.15, r * 0.68, r * 0.22);
      ctx.bezierCurveTo(r * 0.78, r * 0.72, r * 0.32, r * 0.86, 0, r * 0.86);
      ctx.bezierCurveTo(-r * 0.32, r * 0.86, -r * 0.78, r * 0.72, -r * 0.68, r * 0.22);
      ctx.bezierCurveTo(-r * 0.44, -r * 0.15, -r * 0.46, -r * 0.72, 0, -r * 0.74);
      ctx.closePath();
      const pg = ctx.createRadialGradient(-r * 0.22, -r * 0.18, r * 0.08, 0, r * 0.15, r * 0.9);
      pg.addColorStop(0, '#ECFCCB'); pg.addColorStop(0.55, '#A3E635'); pg.addColorStop(1, '#65A30D');
      ctx.fillStyle = pg; ctx.fill(); ctx.stroke();
      ctx.restore();
      drawCuteFace(ctx, 0, r * 0.24, r * 0.56, 'happy');
    },
    '🍑'(ctx, r) {
      ctx.fillStyle = '#22C55E';
      ctx.beginPath(); ctx.ellipse(r * 0.28, -r * 0.66, r * 0.28, r * 0.13, -0.4, 0, Math.PI * 2); ctx.fill();
      fillClayCircle(ctx, 0, r * 0.06, r * 0.76, '#FFE4E6', '#FB7185', '#E11D48', '#9F1239');
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = Math.max(1.8, r * 0.07);
      ctx.beginPath(); ctx.moveTo(0, -r * 0.64); ctx.quadraticCurveTo(r * 0.12, -r * 0.18, 0, r * 0.1); ctx.stroke();
      drawCuteFace(ctx, 0, r * 0.14, r * 0.62, 'happy');
    },
    '🍍'(ctx, r) {
      // 皇冠綠葉
      ctx.fillStyle = '#16A34A'; ctx.strokeStyle = '#14532D'; ctx.lineWidth = Math.max(1.4, r * 0.06);
      [-0.36, 0, 0.36].forEach(ang => {
        ctx.save(); ctx.translate(0, -r * 0.48); ctx.rotate(ang);
        ctx.beginPath(); ctx.moveTo(-r * 0.16, 0); ctx.lineTo(0, -r * 0.46); ctx.lineTo(r * 0.16, 0); ctx.closePath();
        ctx.fill(); ctx.stroke(); ctx.restore();
      });
      fillClayCircle(ctx, 0, r * 0.14, r * 0.68, '#FEF9C3', '#FACC15', '#D97706', '#92400E');
      ctx.strokeStyle = 'rgba(180,83,9,0.28)'; ctx.lineWidth = Math.max(1.2, r * 0.05);
      [-0.25, 0.25].forEach(k => {
        ctx.beginPath(); ctx.moveTo(k * r - r * 0.3, -r * 0.28); ctx.lineTo(k * r + r * 0.3, r * 0.56); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(k * r + r * 0.3, -r * 0.28); ctx.lineTo(k * r - r * 0.3, r * 0.56); ctx.stroke();
      });
      drawCuteFace(ctx, 0, r * 0.18, r * 0.56, 'happy');
    },
    '🍈'(ctx, r) {
      ctx.strokeStyle = '#15803D'; ctx.lineWidth = Math.max(2, r * 0.1); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -r * 0.72); ctx.lineTo(0, -r * 0.92); ctx.moveTo(-r * 0.16, -r * 0.92); ctx.lineTo(r * 0.16, -r * 0.92); ctx.stroke();
      fillClayCircle(ctx, 0, r * 0.06, r * 0.76, '#ECFCCB', '#86EFAC', '#22C55E', '#15803D');
      ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = Math.max(1.2, r * 0.05);
      ctx.beginPath(); ctx.arc(0, r * 0.06, r * 0.52, -0.7, 0.7); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, r * 0.06, r * 0.52, Math.PI - 0.7, Math.PI + 0.7); ctx.stroke();
      drawCuteFace(ctx, 0, r * 0.1, r * 0.62, 'happy');
    },
    '🥝'(ctx, r) {
      fillClayCircle(ctx, 0, 0, r * 0.78, '#D9F99D', '#84CC16', '#4D7C0F', '#78350F');
      ctx.fillStyle = '#ECFCCB'; ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4A2C2A';
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.055, 0, Math.PI * 2); ctx.fill();
      }
      drawCuteFace(ctx, 0, r * 0.06, r * 0.52, 'happy');
    },

    // ==================== 繪本級交通工具與太空冒險（鮮明剪影＋黏土光澤） ====================
    '🚗'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 圓潤車頂弧線
      const roofG = ctx.createLinearGradient(0, -r * 0.68, 0, r * 0.02);
      roofG.addColorStop(0, '#FDA4AF'); roofG.addColorStop(0.55, '#F43F5E'); roofG.addColorStop(1, '#BE123C');
      ctx.fillStyle = roofG; ctx.strokeStyle = ink; ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, -r * 0.02);
      ctx.quadraticCurveTo(-r * 0.46, -r * 0.66, 0, -r * 0.66);
      ctx.quadraticCurveTo(r * 0.48, -r * 0.66, r * 0.56, -r * 0.02);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 透明藍天車窗
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, -r * 0.06);
      ctx.quadraticCurveTo(-r * 0.34, -r * 0.50, 0, -r * 0.50);
      ctx.quadraticCurveTo(r * 0.36, -r * 0.50, r * 0.42, -r * 0.06);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 胖胖流線車身
      const bodyG = ctx.createLinearGradient(0, -r * 0.08, 0, r * 0.52);
      bodyG.addColorStop(0, '#FB7185'); bodyG.addColorStop(0.6, '#EF4444'); bodyG.addColorStop(1, '#B91C1C');
      rRectPath(ctx, -r * 0.88, -r * 0.08, r * 1.76, r * 0.56, r * 0.24);
      ctx.fillStyle = bodyG; ctx.fill(); ctx.stroke();
      // 車身頂部光澤高光帶
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      rRectPath(ctx, -r * 0.72, -r * 0.01, r * 1.44, r * 0.12, r * 0.06);
      ctx.fill();
      // 可愛前大燈與微笑臉
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath(); ctx.arc(r * 0.72, r * 0.14, r * 0.11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      drawCuteFace(ctx, 0, -r * 0.24, r * 0.44, 'happy');
      // 雙輪胎
      [-0.50, 0.50].forEach(wx => {
        fillClayCircle(ctx, wx * r, r * 0.48, r * 0.25, '#64748B', '#334155', '#1E293B', ink);
        ctx.fillStyle = '#E2E8F0'; ctx.beginPath(); ctx.arc(wx * r, r * 0.48, r * 0.11, 0, Math.PI * 2); ctx.fill();
      });
    },

    '🚕'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 計程車頂燈
      rRectPath(ctx, -r * 0.22, -r * 0.84, r * 0.44, r * 0.22, r * 0.08);
      ctx.fillStyle = '#FEF9C3'; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.fill(); ctx.stroke();
      // 車頂與車窗
      const roofG = ctx.createLinearGradient(0, -r * 0.64, 0, r * 0.02);
      roofG.addColorStop(0, '#FEF08A'); roofG.addColorStop(0.6, '#FACC15'); roofG.addColorStop(1, '#CA8A04');
      ctx.fillStyle = roofG;
      ctx.beginPath();
      ctx.moveTo(-r * 0.54, -r * 0.02);
      ctx.quadraticCurveTo(-r * 0.44, -r * 0.64, 0, -r * 0.64);
      ctx.quadraticCurveTo(r * 0.44, -r * 0.64, r * 0.54, -r * 0.02);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.moveTo(-r * 0.40, -r * 0.06);
      ctx.quadraticCurveTo(-r * 0.32, -r * 0.48, 0, -r * 0.48);
      ctx.quadraticCurveTo(r * 0.32, -r * 0.48, r * 0.40, -r * 0.06);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 鮮黃車身
      rRectPath(ctx, -r * 0.88, -r * 0.08, r * 1.76, r * 0.56, r * 0.22);
      ctx.fillStyle = roofG; ctx.fill(); ctx.stroke();
      // 黑白格紋側條
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? ink : '#FFFFFF';
        ctx.fillRect(-r * 0.60 + i * r * 0.20, r * 0.14, r * 0.20, r * 0.12);
      }
      drawCuteFace(ctx, 0, -r * 0.24, r * 0.42, 'happy');
      [-0.50, 0.50].forEach(wx => {
        fillClayCircle(ctx, wx * r, r * 0.48, r * 0.25, '#64748B', '#334155', '#1E293B', ink);
        ctx.fillStyle = '#FEF08A'; ctx.beginPath(); ctx.arc(wx * r, r * 0.48, r * 0.11, 0, Math.PI * 2); ctx.fill();
      });
    },

    '🚒'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 車頂閃亮警示燈（剪影辨識關鍵！）
      fillClayCircle(ctx, -r * 0.44, -r * 0.66, r * 0.16, '#BAE6FD', '#38BDF8', '#0284C7', ink);
      // 車頂伸縮雲梯（讓 #008 影子捉迷藏一眼認出消防車！）
      ctx.fillStyle = '#E2E8F0'; ctx.strokeStyle = ink; ctx.lineWidth = lw;
      rRectPath(ctx, -r * 0.18, -r * 0.78, r * 1.02, r * 0.24, r * 0.08);
      ctx.fill(); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const lx = -r * 0.04 + i * r * 0.24;
        ctx.beginPath(); ctx.moveTo(lx, -r * 0.78); ctx.lineTo(lx, -r * 0.54); ctx.stroke();
      }
      // 鮮紅消防車主車廂
      const redG = ctx.createLinearGradient(0, -r * 0.54, 0, r * 0.52);
      redG.addColorStop(0, '#FB7185'); redG.addColorStop(0.5, '#EF4444'); redG.addColorStop(1, '#B91C1C');
      rRectPath(ctx, -r * 0.88, -r * 0.52, r * 1.76, r * 1.00, r * 0.20);
      ctx.fillStyle = redG; ctx.fill(); ctx.stroke();
      // 駕駛室大車窗與可愛雙眼
      rRectPath(ctx, -r * 0.74, -r * 0.38, r * 0.56, r * 0.42, r * 0.12);
      ctx.fillStyle = '#BAE6FD'; ctx.fill(); ctx.stroke();
      drawCuteFace(ctx, -r * 0.46, -r * 0.16, r * 0.34, 'happy');
      // 白色反光條紋與水帶捲軸
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-r * 0.08, -r * 0.04, r * 0.86, r * 0.16);
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath(); ctx.arc(r * 0.36, -r * 0.26, r * 0.14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 雙大輪胎
      [-0.50, 0.50].forEach(wx => {
        fillClayCircle(ctx, wx * r, r * 0.50, r * 0.26, '#64748B', '#334155', '#1E293B', ink);
        ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(wx * r, r * 0.50, r * 0.11, 0, Math.PI * 2); ctx.fill();
      });
    },

    '🚌'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      const busG = ctx.createLinearGradient(0, -r * 0.58, 0, r * 0.52);
      busG.addColorStop(0, '#FEF08A'); busG.addColorStop(0.5, '#FACC15'); busG.addColorStop(1, '#D97706');
      rRectPath(ctx, -r * 0.88, -r * 0.56, r * 1.76, r * 1.06, r * 0.22);
      ctx.fillStyle = busG; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.fill(); ctx.stroke();
      // 三扇明亮圓角車窗
      for (let i = 0; i < 3; i++) {
        rRectPath(ctx, -r * 0.72 + i * r * 0.50, -r * 0.40, r * 0.42, r * 0.38, r * 0.10);
        ctx.fillStyle = '#BAE6FD'; ctx.fill(); ctx.stroke();
      }
      drawCuteFace(ctx, -r * 0.51, -r * 0.20, r * 0.26, 'happy');
      // 橘紅校車飾條
      ctx.fillStyle = '#FB923C';
      ctx.fillRect(-r * 0.82, r * 0.12, r * 1.64, r * 0.13);
      [-0.50, 0.50].forEach(wx => {
        fillClayCircle(ctx, wx * r, r * 0.50, r * 0.24, '#64748B', '#334155', '#1E293B', ink);
        ctx.fillStyle = '#FEF3C7'; ctx.beginPath(); ctx.arc(wx * r, r * 0.50, r * 0.10, 0, Math.PI * 2); ctx.fill();
      });
    },

    '✈'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      ctx.save();
      ctx.rotate(-0.62);
      // 寬大後掠主機翼（確保 #008 影子捉迷藏剪影超清晰！）
      const wingG = ctx.createLinearGradient(-r, -r, r, r);
      wingG.addColorStop(0, '#7DD3FC'); wingG.addColorStop(0.55, '#38BDF8'); wingG.addColorStop(1, '#0284C7');
      ctx.fillStyle = wingG; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(r * 0.18, -r * 0.14);
      ctx.lineTo(-r * 0.22, -r * 0.90);
      ctx.lineTo(-r * 0.44, -r * 0.84);
      ctx.lineTo(-r * 0.22, -r * 0.14);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(r * 0.18, r * 0.14);
      ctx.lineTo(-r * 0.22, r * 0.90);
      ctx.lineTo(-r * 0.44, r * 0.84);
      ctx.lineTo(-r * 0.22, r * 0.14);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // 尾翼雙安定面
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.moveTo(-r * 0.54, -r * 0.08);
      ctx.lineTo(-r * 0.84, -r * 0.44);
      ctx.lineTo(-r * 0.94, -r * 0.34);
      ctx.lineTo(-r * 0.78, 0);
      ctx.lineTo(-r * 0.94, r * 0.34);
      ctx.lineTo(-r * 0.84, r * 0.44);
      ctx.lineTo(-r * 0.54, r * 0.08);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // 圓潤流線機身
      const bodyG = ctx.createLinearGradient(0, -r * 0.28, 0, r * 0.28);
      bodyG.addColorStop(0, '#FFFFFF'); bodyG.addColorStop(0.65, '#F1F5F9'); bodyG.addColorStop(1, '#CBD5E1');
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.ellipse(r * 0.04, 0, r * 0.86, r * 0.26, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      // 機頭駕駛窗與微笑眼睛
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.ellipse(r * 0.52, 0, r * 0.22, r * 0.14, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      drawSideEye(ctx, r * 0.34, -r * 0.04, r * 0.09);
      ctx.restore();
    },

    '🚀'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      ctx.save();
      ctx.rotate(0.45);
      // 噴射暖橘火焰
      ctx.fillStyle = '#F97316'; ctx.strokeStyle = ink; ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-r * 0.22, r * 0.52);
      ctx.quadraticCurveTo(0, r * 1.06, r * 0.22, r * 0.52);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(-r * 0.12, r * 0.54);
      ctx.quadraticCurveTo(0, r * 0.86, r * 0.12, r * 0.54);
      ctx.closePath(); ctx.fill();
      // 左右推進尾翼
      ctx.fillStyle = '#EF4444';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.34, r * 0.10);
        ctx.quadraticCurveTo(s * r * 0.78, r * 0.32, s * r * 0.68, r * 0.68);
        ctx.lineTo(s * r * 0.26, r * 0.50);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      // 圓胖火箭船身
      const bodyG = ctx.createLinearGradient(-r * 0.4, 0, r * 0.4, 0);
      bodyG.addColorStop(0, '#FFFFFF'); bodyG.addColorStop(0.65, '#F8FAFC'); bodyG.addColorStop(1, '#CBD5E1');
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.94);
      ctx.bezierCurveTo(r * 0.52, -r * 0.48, r * 0.48, r * 0.25, r * 0.28, r * 0.58);
      ctx.lineTo(-r * 0.28, r * 0.58);
      ctx.bezierCurveTo(-r * 0.48, r * 0.25, -r * 0.52, -r * 0.48, 0, -r * 0.94);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 鮮紅鼻錐
      ctx.save(); ctx.clip();
      ctx.fillStyle = '#FB7185';
      ctx.fillRect(-r * 0.6, -r * 0.96, r * 1.2, r * 0.44);
      ctx.restore();
      ctx.stroke();
      // 湛藍圓舷窗＋可愛微笑
      fillClayCircle(ctx, 0, -r * 0.04, r * 0.28, '#E0F2FE', '#38BDF8', '#0284C7', ink);
      drawCuteFace(ctx, 0, -r * 0.03, r * 0.26, 'happy');
      ctx.restore();
    },

    '⛵'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 桅杆
      ctx.strokeStyle = '#92400E'; ctx.lineWidth = Math.max(2.6, r * 0.11); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-r * 0.02, -r * 0.86); ctx.lineTo(-r * 0.02, r * 0.42); ctx.stroke();
      // 左側暖黃前三角帆
      ctx.fillStyle = '#FEF08A'; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.06, -r * 0.78);
      ctx.quadraticCurveTo(-r * 0.66, -r * 0.16, -r * 0.72, r * 0.30);
      ctx.lineTo(-r * 0.06, r * 0.30);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 右側紅白條紋大主帆
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(r * 0.04, -r * 0.84);
      ctx.quadraticCurveTo(r * 0.78, -r * 0.18, r * 0.72, r * 0.30);
      ctx.lineTo(r * 0.04, r * 0.30);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.clip();
      ctx.fillStyle = '#FB7185';
      ctx.fillRect(0, -r * 0.32, r * 0.9, r * 0.22);
      ctx.restore(); ctx.stroke();
      // 溫暖木船身
      const hullG = ctx.createLinearGradient(0, r * 0.34, 0, r * 0.82);
      hullG.addColorStop(0, '#F59E0B'); hullG.addColorStop(1, '#B45309');
      ctx.fillStyle = hullG;
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, r * 0.36);
      ctx.lineTo(r * 0.82, r * 0.36);
      ctx.quadraticCurveTo(r * 0.64, r * 0.82, 0, r * 0.82);
      ctx.quadraticCurveTo(-r * 0.64, r * 0.82, -r * 0.82, r * 0.36);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      drawCuteFace(ctx, 0, r * 0.56, r * 0.32, 'happy');
    },

    // ==================== 繪本級恐龍、海洋生物與森友會動物 ====================
    '🦖'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 鮮明暴龍側面剪影（大頭＋背棘＋小手＋粗尾巴＋強壯後腿，#008 辨識度 100%！）
      ctx.fillStyle = '#FACC15'; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      // 可愛黃色小背棘
      [[-0.22, -0.34], [-0.42, -0.06], [-0.56, 0.20]].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.moveTo(sx * r - r * 0.14, sy * r);
        ctx.lineTo(sx * r, sy * r - r * 0.16);
        ctx.lineTo(sx * r + r * 0.12, sy * r + r * 0.10);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      });
      // 翠綠暴龍主體＋尾巴＋雙腿
      const dg = ctx.createRadialGradient(r * 0.08, -r * 0.25, r * 0.1, 0, 0, r * 0.95);
      dg.addColorStop(0, '#86EFAC'); dg.addColorStop(0.55, '#22C55E'); dg.addColorStop(1, '#15803D');
      ctx.fillStyle = dg;
      ctx.beginPath();
      // 從頭頂順時針繞口吻、下巴、胸、腿、尾、背
      ctx.moveTo(-r * 0.06, -r * 0.78);
      ctx.quadraticCurveTo(r * 0.58, -r * 0.84, r * 0.78, -r * 0.52);
      ctx.quadraticCurveTo(r * 0.82, -r * 0.28, r * 0.44, -r * 0.26);
      ctx.lineTo(r * 0.30, -r * 0.16);
      ctx.quadraticCurveTo(r * 0.48, r * 0.18, r * 0.28, r * 0.50);
      ctx.lineTo(r * 0.30, r * 0.82);
      ctx.lineTo(r * 0.06, r * 0.82);
      ctx.lineTo(r * 0.02, r * 0.56);
      ctx.lineTo(-r * 0.14, r * 0.56);
      ctx.lineTo(-r * 0.16, r * 0.82);
      ctx.lineTo(-r * 0.38, r * 0.82);
      ctx.lineTo(-r * 0.36, r * 0.48);
      // 向左揚起的大尾巴
      ctx.quadraticCurveTo(-r * 0.78, r * 0.52, -r * 0.90, r * 0.14);
      ctx.quadraticCurveTo(-r * 0.62, r * 0.22, -r * 0.44, -r * 0.02);
      ctx.quadraticCurveTo(-r * 0.30, -r * 0.56, -r * 0.06, -r * 0.78);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 淡黃色小肚皮
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath(); ctx.ellipse(r * 0.16, r * 0.18, r * 0.16, r * 0.28, -0.18, 0, Math.PI * 2); ctx.fill();
      // 俏皮小前爪
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2.2, r * 0.09); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(r * 0.28, r * 0.02); ctx.lineTo(r * 0.54, r * 0.06); ctx.stroke();
      // 水汪汪大眼、腮紅與開心笑嘴
      drawSideEye(ctx, r * 0.24, -r * 0.56, r * 0.13);
      ctx.fillStyle = 'rgba(251,113,133,0.58)';
      ctx.beginPath(); ctx.arc(r * 0.36, -r * 0.40, r * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.6, r * 0.065);
      ctx.beginPath(); ctx.moveTo(r * 0.36, -r * 0.34); ctx.quadraticCurveTo(r * 0.56, -r * 0.30, r * 0.68, -r * 0.40); ctx.stroke();
    },

    '🦕'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      const sg = ctx.createRadialGradient(-r * 0.1, -r * 0.2, r * 0.1, 0, 0, r * 0.95);
      sg.addColorStop(0, '#BAE6FD'); sg.addColorStop(0.55, '#38BDF8'); sg.addColorStop(1, '#0284C7');
      ctx.fillStyle = sg; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      // 優雅長頸龍側面剪影（長脖子＋圓圓背＋四腿＋長尾）
      ctx.beginPath();
      ctx.moveTo(r * 0.24, -r * 0.80);
      ctx.quadraticCurveTo(r * 0.72, -r * 0.84, r * 0.74, -r * 0.58);
      ctx.quadraticCurveTo(r * 0.72, -r * 0.42, r * 0.42, -r * 0.42);
      ctx.quadraticCurveTo(r * 0.36, -r * 0.02, r * 0.36, r * 0.34);
      ctx.lineTo(r * 0.38, r * 0.78); ctx.lineTo(r * 0.16, r * 0.78); ctx.lineTo(r * 0.14, r * 0.50);
      ctx.lineTo(-r * 0.16, r * 0.50); ctx.lineTo(-r * 0.18, r * 0.78); ctx.lineTo(-r * 0.40, r * 0.78);
      ctx.lineTo(-r * 0.42, r * 0.48);
      ctx.quadraticCurveTo(-r * 0.82, r * 0.58, -r * 0.92, r * 0.28);
      ctx.quadraticCurveTo(-r * 0.64, r * 0.32, -r * 0.46, r * 0.06);
      ctx.quadraticCurveTo(-r * 0.20, -r * 0.18, r * 0.14, -r * 0.02);
      ctx.quadraticCurveTo(r * 0.12, -r * 0.46, r * 0.24, -r * 0.80);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 圓點斑紋與水汪汪大眼
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.arc(-r * 0.14, r * 0.14, r * 0.11, 0, Math.PI * 2); ctx.arc(-r * 0.34, r * 0.22, r * 0.07, 0, Math.PI * 2); ctx.fill();
      drawSideEye(ctx, r * 0.48, -r * 0.64, r * 0.10);
      ctx.fillStyle = 'rgba(251,113,133,0.58)';
      ctx.beginPath(); ctx.arc(r * 0.58, -r * 0.52, r * 0.07, 0, Math.PI * 2); ctx.fill();
    },

    '🐟'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 扇形尾鰭與上下魚鰭
      ctx.fillStyle = '#38BDF8'; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.44, 0);
      ctx.lineTo(-r * 0.90, -r * 0.44);
      ctx.quadraticCurveTo(-r * 0.74, 0, -r * 0.90, r * 0.44);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.16, -r * 0.44);
      ctx.quadraticCurveTo(r * 0.06, -r * 0.82, r * 0.28, -r * 0.40);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 圓胖海洋藍魚身
      const fg = ctx.createRadialGradient(r * 0.16, -r * 0.18, r * 0.08, r * 0.08, 0, r * 0.72);
      fg.addColorStop(0, '#BAE6FD'); fg.addColorStop(0.55, '#38BDF8'); fg.addColorStop(1, '#0284C7');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(r * 0.12, 0, r * 0.68, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      // 可愛胸鰭、水汪汪亮眼與紅腮紅
      ctx.fillStyle = '#7DD3FC';
      ctx.beginPath(); ctx.ellipse(r * 0.04, r * 0.16, r * 0.20, r * 0.11, 0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      drawSideEye(ctx, r * 0.42, -r * 0.10, r * 0.13);
      ctx.fillStyle = 'rgba(251,113,133,0.58)';
      ctx.beginPath(); ctx.arc(r * 0.48, r * 0.08, r * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.6, r * 0.065); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(r * 0.62, r * 0.08, r * 0.10, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    },

    '🐠'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 飄逸黃色尾鰭與背鰭
      ctx.fillStyle = '#FACC15'; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.44, 0); ctx.lineTo(-r * 0.88, -r * 0.46); ctx.lineTo(-r * 0.88, r * 0.46);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.26, -r * 0.40); ctx.quadraticCurveTo(0, -r * 0.86, r * 0.28, -r * 0.42);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 熱帶橘白條紋魚身
      const tg = ctx.createRadialGradient(r * 0.16, -r * 0.16, r * 0.08, r * 0.10, 0, r * 0.70);
      tg.addColorStop(0, '#FED7AA'); tg.addColorStop(0.5, '#FB923C'); tg.addColorStop(1, '#EA580C');
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.ellipse(r * 0.12, 0, r * 0.66, r * 0.52, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-r * 0.18, -r * 0.6, r * 0.20, r * 1.2);
      ctx.fillRect(r * 0.14, -r * 0.6, r * 0.16, r * 1.2);
      ctx.restore(); ctx.stroke();
      drawSideEye(ctx, r * 0.46, -r * 0.08, r * 0.13);
      ctx.fillStyle = 'rgba(251,113,133,0.6)';
      ctx.beginPath(); ctx.arc(r * 0.52, r * 0.10, r * 0.085, 0, Math.PI * 2); ctx.fill();
    },

    '🐙'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 6 隻圓滾滾捲捲觸手（底部放射剪影超明顯！）
      const legs = [-0.68, -0.42, -0.15, 0.15, 0.42, 0.68];
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(4, r * 0.23); ctx.lineCap = 'round';
      legs.forEach((lx, i) => {
        const endX = lx * r * 1.18;
        const endY = r * (i % 2 === 0 ? 0.78 : 0.86);
        ctx.beginPath(); ctx.moveTo(lx * r * 0.52, r * 0.20); ctx.quadraticCurveTo(lx * r * 0.85, r * 0.64, endX, endY); ctx.stroke();
      });
      ctx.strokeStyle = '#F472B6'; ctx.lineWidth = Math.max(2.6, r * 0.15);
      legs.forEach((lx, i) => {
        const endX = lx * r * 1.18;
        const endY = r * (i % 2 === 0 ? 0.78 : 0.86);
        ctx.beginPath(); ctx.moveTo(lx * r * 0.52, r * 0.20); ctx.quadraticCurveTo(lx * r * 0.85, r * 0.64, endX, endY); ctx.stroke();
      });
      // 粉紫軟 Q 大頭
      fillClayCircle(ctx, 0, -r * 0.14, r * 0.60, '#FBCFE8', '#F472B6', '#DB2777', ink);
      drawCuteFace(ctx, 0, -r * 0.08, r * 0.58, 'happy');
    },

    '🦀'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 左右 6 隻彎彎蟹腳（#008 影子辨識核心！）
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(3, r * 0.13); ctx.lineCap = 'round';
      for (const s of [-1, 1]) {
        [-0.02, 0.22, 0.46].forEach((ly, idx) => {
          ctx.beginPath();
          ctx.moveTo(s * r * 0.52, ly * r);
          ctx.quadraticCurveTo(s * r * 0.84, (ly + 0.06) * r, s * r * (0.90 - idx * 0.05), (ly + 0.28) * r);
          ctx.stroke();
        });
      }
      // 兩支高舉大蟹螯（含開口剪影！）
      ctx.fillStyle = '#FB7185'; ctx.strokeStyle = ink; ctx.lineWidth = lw;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.42, -r * 0.18);
        ctx.lineTo(s * r * 0.66, -r * 0.52);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(s * r * 0.68, -r * 0.62, r * 0.24, s < 0 ? 0.15 * Math.PI : -0.85 * Math.PI, s < 0 ? 1.55 * Math.PI : 0.85 * Math.PI);
        ctx.lineTo(s * r * 0.68, -r * 0.62);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      // 蟹眼柄與白眼珠
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(s * r * 0.26, -r * 0.22); ctx.lineTo(s * r * 0.28, -r * 0.48); ctx.stroke();
        fillClayCircle(ctx, s * r * 0.28, -r * 0.52, r * 0.15, '#FFFFFF', '#FFFFFF', '#E2E8F0', ink);
        drawSideEye(ctx, s * r * 0.28, -r * 0.52, r * 0.085);
      }
      // 胖胖橘紅蟹殼
      const cg = ctx.createRadialGradient(-r * 0.18, -r * 0.10, r * 0.08, 0, r * 0.12, r * 0.72);
      cg.addColorStop(0, '#FDA4AF'); cg.addColorStop(0.55, '#F43F5E'); cg.addColorStop(1, '#BE123C');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.ellipse(0, r * 0.14, r * 0.64, r * 0.44, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 腮紅與微笑
      ctx.fillStyle = 'rgba(254,240,138,0.55)';
      ctx.beginPath(); ctx.arc(-r * 0.34, r * 0.18, r * 0.10, 0, Math.PI * 2); ctx.arc(r * 0.34, r * 0.18, r * 0.10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.8, r * 0.075);
      ctx.beginPath(); ctx.arc(0, r * 0.12, r * 0.22, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    },

    '🦋'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 夢幻對稱四彩翼（#008 蝴蝶剪影極致優雅清晰！）
      for (const s of [-1, 1]) {
        // 下翅
        const lg = ctx.createRadialGradient(s * r * 0.36, r * 0.34, r * 0.05, s * r * 0.38, r * 0.34, r * 0.46);
        lg.addColorStop(0, '#FDE68A'); lg.addColorStop(0.6, '#FB923C'); lg.addColorStop(1, '#EC4899');
        ctx.fillStyle = lg; ctx.strokeStyle = ink; ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.ellipse(s * r * 0.40, r * 0.34, r * 0.34, r * 0.30, s * 0.38, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // 上大翅
        const ug = ctx.createRadialGradient(s * r * 0.44, -r * 0.22, r * 0.06, s * r * 0.46, -r * 0.20, r * 0.56);
        ug.addColorStop(0, '#FBCFE8'); ug.addColorStop(0.5, '#A78BFA'); ug.addColorStop(1, '#38BDF8');
        ctx.fillStyle = ug;
        ctx.beginPath();
        ctx.ellipse(s * r * 0.48, -r * 0.20, r * 0.46, r * 0.36, -s * 0.34, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // 翅膀柔白圓點裝飾
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.beginPath(); ctx.arc(s * r * 0.58, -r * 0.26, r * 0.11, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(s * r * 0.44, r * 0.36, r * 0.08, 0, Math.PI * 2); ctx.fill();
        // 捲捲觸角
        ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.6, r * 0.065); ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s * r * 0.08, -r * 0.48);
        ctx.quadraticCurveTo(s * r * 0.24, -r * 0.84, s * r * 0.36, -r * 0.78);
        ctx.stroke();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath(); ctx.arc(s * r * 0.36, -r * 0.78, r * 0.065, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      // 可愛小身體與微笑圓頭
      ctx.fillStyle = '#F59E0B'; ctx.strokeStyle = ink; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.ellipse(0, r * 0.12, r * 0.16, r * 0.50, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      fillClayCircle(ctx, 0, -r * 0.34, r * 0.22, '#FEF08A', '#FACC15', '#EAB308', ink);
      drawCuteFace(ctx, 0, -r * 0.34, r * 0.24, 'happy');
    },

    '🦒'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 修長脖子＋小角（#008 長頸鹿招牌剪影！）
      const gg = ctx.createLinearGradient(0, -r * 0.85, 0, r * 0.88);
      gg.addColorStop(0, '#FEF08A'); gg.addColorStop(0.55, '#FACC15'); gg.addColorStop(1, '#EAB308');
      ctx.fillStyle = gg; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      // 兩支頂端帶球小鹿角與雙耳
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(s * r * 0.14, -r * 0.56); ctx.lineTo(s * r * 0.20, -r * 0.88); ctx.stroke();
        fillClayCircle(ctx, s * r * 0.20, -r * 0.88, r * 0.085, '#B45309', '#92400E', '#78350F', ink);
        ctx.fillStyle = '#FACC15';
        ctx.beginPath(); ctx.ellipse(s * r * 0.44, -r * 0.52, r * 0.18, r * 0.10, s * 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      // 長長脖子
      rRectPath(ctx, -r * 0.22, -r * 0.20, r * 0.44, r * 1.06, r * 0.18);
      ctx.fillStyle = gg; ctx.fill(); ctx.stroke();
      // 長頸鹿斑紋
      ctx.fillStyle = '#B45309';
      [[-0.08, 0.20, 0.10], [0.09, 0.46, 0.09], [-0.07, 0.68, 0.08]].forEach(([bx, by, br]) => {
        ctx.beginPath(); ctx.arc(bx * r, by * r, br * r, 0, Math.PI * 2); ctx.fill();
      });
      // 圓萌長頸鹿頭與奶油吻部
      fillClayCircle(ctx, 0, -r * 0.34, r * 0.38, '#FEF9C3', '#FACC15', '#EAB308', ink);
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath(); ctx.ellipse(0, -r * 0.18, r * 0.26, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      drawCuteFace(ctx, 0, -r * 0.34, r * 0.40, 'happy');
    },

    '🐯'(ctx, r) {
      const ink = '#4A2C2A';
      for (const s of [-1, 1]) {
        fillClayCircle(ctx, s * r * 0.56, -r * 0.52, r * 0.24, '#FDBA74', '#F97316', '#EA580C', ink);
        ctx.fillStyle = '#FEF3C7'; ctx.beginPath(); ctx.arc(s * r * 0.56, -r * 0.52, r * 0.12, 0, Math.PI * 2); ctx.fill();
      }
      fillClayCircle(ctx, 0, r * 0.08, r * 0.74, '#FDE68A', '#FB923C', '#EA580C', ink);
      // 額頭王字虎紋與雙頰條紋
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(2, r * 0.08); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.56); ctx.lineTo(0, -r * 0.32);
      ctx.moveTo(-r * 0.20, -r * 0.52); ctx.lineTo(r * 0.20, -r * 0.52);
      ctx.moveTo(-r * 0.16, -r * 0.38); ctx.lineTo(r * 0.16, -r * 0.38);
      ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(s * r * 0.68, -r * 0.02); ctx.lineTo(s * r * 0.48, r * 0.04); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(s * r * 0.66, r * 0.18); ctx.lineTo(s * r * 0.48, r * 0.18); ctx.stroke();
      }
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath(); ctx.ellipse(0, r * 0.28, r * 0.36, r * 0.24, 0, 0, Math.PI * 2); ctx.fill();
      drawCuteFace(ctx, 0, r * 0.08, r * 0.70, 'happy');
      ctx.fillStyle = '#FB7185'; ctx.beginPath(); ctx.moveTo(-r * 0.11, r * 0.12); ctx.lineTo(r * 0.11, r * 0.12); ctx.lineTo(0, r * 0.22); ctx.closePath(); ctx.fill();
    },

    '🦊'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 大尖狐狸耳
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#F97316'; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(s * r * 0.16, -r * 0.44); ctx.lineTo(s * r * 0.66, -r * 0.88); ctx.lineTo(s * r * 0.68, -r * 0.12);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        ctx.moveTo(s * r * 0.28, -r * 0.42); ctx.lineTo(s * r * 0.56, -r * 0.70); ctx.lineTo(s * r * 0.56, -r * 0.22);
        ctx.closePath(); ctx.fill();
      }
      // 尖頰狐狸臉
      const fg = ctx.createRadialGradient(-r * 0.15, -r * 0.20, r * 0.1, 0, r * 0.10, r * 0.84);
      fg.addColorStop(0, '#FDBA74'); fg.addColorStop(0.55, '#F97316'); fg.addColorStop(1, '#C2410C');
      ctx.fillStyle = fg; ctx.strokeStyle = ink; ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.52);
      ctx.quadraticCurveTo(r * 0.78, -r * 0.44, r * 0.86, r * 0.14);
      ctx.quadraticCurveTo(r * 0.52, r * 0.68, 0, r * 0.72);
      ctx.quadraticCurveTo(-r * 0.52, r * 0.68, -r * 0.86, r * 0.14);
      ctx.quadraticCurveTo(-r * 0.78, -r * 0.44, 0, -r * 0.52);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 奶油雙頰毛
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.moveTo(-r * 0.74, r * 0.16);
      ctx.quadraticCurveTo(-r * 0.28, r * 0.14, 0, r * 0.46);
      ctx.quadraticCurveTo(r * 0.28, r * 0.14, r * 0.74, r * 0.16);
      ctx.quadraticCurveTo(r * 0.42, r * 0.64, 0, r * 0.68);
      ctx.quadraticCurveTo(-r * 0.42, r * 0.64, -r * 0.74, r * 0.16);
      ctx.closePath(); ctx.fill();
      drawCuteFace(ctx, 0, r * 0.08, r * 0.66, 'happy');
      ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(0, r * 0.42, r * 0.11, 0, Math.PI * 2); ctx.fill();
    },

    '🐦'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 扇形尾羽與頭頂小呆毛
      ctx.fillStyle = '#0284C7'; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.46, r * 0.10); ctx.lineTo(-r * 0.90, -r * 0.12); ctx.lineTo(-r * 0.84, r * 0.28);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 圓胖天空藍小鳥身體
      fillClayCircle(ctx, 0, r * 0.04, r * 0.64, '#BAE6FD', '#38BDF8', '#0284C7', ink);
      // 白色圓肚與小翅膀
      ctx.fillStyle = '#F0F9FF';
      ctx.beginPath(); ctx.ellipse(r * 0.16, r * 0.34, r * 0.38, r * 0.26, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0EA5E9';
      ctx.beginPath(); ctx.ellipse(-r * 0.14, r * 0.14, r * 0.34, r * 0.22, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 金黃尖嘴與水汪汪亮眼
      ctx.fillStyle = '#FACC15';
      ctx.beginPath(); ctx.moveTo(r * 0.56, -r * 0.06); ctx.lineTo(r * 0.92, r * 0.06); ctx.lineTo(r * 0.56, r * 0.20); ctx.closePath(); ctx.fill(); ctx.stroke();
      drawSideEye(ctx, r * 0.28, -r * 0.14, r * 0.13);
      ctx.fillStyle = 'rgba(251,113,133,0.6)';
      ctx.beginPath(); ctx.arc(r * 0.36, r * 0.06, r * 0.09, 0, Math.PI * 2); ctx.fill();
    },

    // ==================== 繪本級自然花朵、彩虹與氣球 ====================
    '🌼'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.6, r * 0.07);
      // 8 片圓潤潔白花瓣
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = ink; ctx.lineWidth = lw;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.save(); ctx.rotate(a);
        ctx.beginPath(); ctx.ellipse(0, -r * 0.54, r * 0.22, r * 0.34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      fillClayCircle(ctx, 0, 0, r * 0.42, '#FEF9C3', '#FACC15', '#EAB308', ink);
      drawCuteFace(ctx, 0, 0, r * 0.42, 'happy');
    },

    '🌻'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.5, r * 0.065);
      // 10 片陽光金黃尖瓣
      ctx.strokeStyle = ink; ctx.lineWidth = lw;
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5;
        ctx.save(); ctx.rotate(a);
        ctx.fillStyle = i % 2 === 0 ? '#FACC15' : '#FBBF24';
        ctx.beginPath(); ctx.ellipse(0, -r * 0.58, r * 0.18, r * 0.32, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      fillClayCircle(ctx, 0, 0, r * 0.44, '#B45309', '#92400E', '#78350F', ink);
      // 暖色笑臉
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath(); ctx.arc(-r * 0.14, -r * 0.04, r * 0.065, 0, Math.PI * 2); ctx.arc(r * 0.14, -r * 0.04, r * 0.065, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FEF9C3'; ctx.lineWidth = Math.max(1.6, r * 0.065); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, r * 0.05, r * 0.14, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    },

    '🌈'(ctx, r) {
      const ink = '#4A2C2A';
      const bands = ['#FB7185', '#FBBF24', '#4ADE80', '#38BDF8'];
      ctx.lineCap = 'round';
      bands.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(3, r * 0.18);
        ctx.beginPath();
        ctx.arc(0, r * 0.36, Math.max(4, r * (0.80 - i * 0.15)), Math.PI, 0);
        ctx.stroke();
      });
      // 左右蓬鬆白雲底座
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.5, r * 0.065);
        ctx.beginPath();
        ctx.arc(s * r * 0.58, r * 0.38, r * 0.24, 0, Math.PI * 2);
        ctx.arc(s * r * 0.74, r * 0.44, r * 0.18, 0, Math.PI * 2);
        ctx.arc(s * r * 0.42, r * 0.44, r * 0.18, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
    },

    '🎈'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 彎彎氣球繩
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.6, r * 0.065); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, r * 0.54); ctx.quadraticCurveTo(r * 0.18, r * 0.72, -r * 0.06, r * 0.92); ctx.stroke();
      // 氣球小吹嘴
      ctx.fillStyle = '#E11D48'; ctx.strokeStyle = ink; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(0, r * 0.42); ctx.lineTo(-r * 0.14, r * 0.58); ctx.lineTo(r * 0.14, r * 0.58); ctx.closePath(); ctx.fill(); ctx.stroke();
      // 紅寶石立體氣球
      const bg = ctx.createRadialGradient(-r * 0.22, -r * 0.36, r * 0.08, 0, -r * 0.14, r * 0.76);
      bg.addColorStop(0, '#FFE4E6'); bg.addColorStop(0.28, '#FB7185'); bg.addColorStop(0.75, '#F43F5E'); bg.addColorStop(1, '#BE123C');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.ellipse(0, -r * 0.14, r * 0.58, r * 0.68, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.beginPath(); ctx.ellipse(-r * 0.24, -r * 0.44, r * 0.16, r * 0.09, -0.5, 0, Math.PI * 2); ctx.fill();
      drawCuteFace(ctx, 0, -r * 0.12, r * 0.54, 'happy');
    },

    // ==================== 繪本級美味點心與食物 ====================
    '🎂'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 3 根生日蠟燭與暖光火焰
      [-0.30, 0, 0.30].forEach((cx, i) => {
        const col = ['#38BDF8', '#F472B6', '#4ADE80'][i];
        rRectPath(ctx, cx * r - r * 0.06, -r * 0.68, r * 0.12, r * 0.34, r * 0.04);
        ctx.fillStyle = col; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.3, r * 0.055); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath(); ctx.ellipse(cx * r, -r * 0.80, r * 0.08, r * 0.13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });
      // 雙層草莓奶油蛋糕體
      rRectPath(ctx, -r * 0.56, -r * 0.36, r * 1.12, r * 0.42, r * 0.12);
      ctx.fillStyle = '#FEF3C7'; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.fill(); ctx.stroke();
      rRectPath(ctx, -r * 0.78, r * 0.02, r * 1.56, r * 0.64, r * 0.16);
      ctx.fillStyle = '#FDE68A'; ctx.fill(); ctx.stroke();
      // 粉紅融化草莓鮮奶油淋面
      ctx.fillStyle = '#FDA4AF';
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, r * 0.08);
      ctx.lineTo(r * 0.78, r * 0.08);
      ctx.lineTo(r * 0.78, r * 0.26);
      ctx.quadraticCurveTo(r * 0.48, r * 0.44, r * 0.24, r * 0.24);
      ctx.quadraticCurveTo(0, r * 0.44, -r * 0.24, r * 0.24);
      ctx.quadraticCurveTo(-r * 0.52, r * 0.44, -r * 0.78, r * 0.26);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      drawCuteFace(ctx, 0, r * 0.42, r * 0.42, 'happy');
    },

    '🍪'(ctx, r) {
      const ink = '#4A2C2A';
      fillClayCircle(ctx, 0, 0, r * 0.76, '#FDE68A', '#D97706', '#B45309', ink);
      // 濃郁巧克力豆
      ctx.fillStyle = '#4A2C2A';
      [[-0.36, -0.34, 0.11], [0.34, -0.30, 0.10], [-0.42, 0.24, 0.09], [0.40, 0.28, 0.10], [0.02, -0.48, 0.08]].forEach(([cx, cy, cr]) => {
        ctx.beginPath(); ctx.arc(cx * r, cy * r, cr * r, 0, Math.PI * 2); ctx.fill();
      });
      drawCuteFace(ctx, 0, r * 0.06, r * 0.56, 'happy');
    },

    '🍕'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 三角形黃金起司披薩切片
      const pg = ctx.createLinearGradient(0, -r * 0.76, 0, r * 0.84);
      pg.addColorStop(0, '#FEF08A'); pg.addColorStop(1, '#FACC15');
      ctx.fillStyle = pg; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, r * 0.82);
      ctx.lineTo(-r * 0.74, -r * 0.50);
      ctx.quadraticCurveTo(0, -r * 0.84, r * 0.74, -r * 0.50);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 鬆軟烘烤外圈餅皮
      ctx.strokeStyle = '#EA580C'; ctx.lineWidth = Math.max(4, r * 0.22); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.70, -r * 0.48);
      ctx.quadraticCurveTo(0, -r * 0.80, r * 0.70, -r * 0.48);
      ctx.stroke();
      // 義式臘腸片與微笑臉
      ctx.fillStyle = '#EF4444'; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.3, r * 0.055);
      [[-0.24, -0.24, 0.13], [0.26, -0.20, 0.12], [0, 0.34, 0.11]].forEach(([px, py, pr]) => {
        ctx.beginPath(); ctx.arc(px * r, py * r, pr * r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });
      drawCuteFace(ctx, 0, -r * 0.02, r * 0.44, 'happy');
    },

    '🍬'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      ctx.save(); ctx.rotate(-0.35);
      // 左右扭結糖果包裝紙（剪影辨識度滿分！）
      ctx.fillStyle = '#F472B6'; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.44, 0);
        ctx.lineTo(s * r * 0.90, -r * 0.36);
        ctx.lineTo(s * r * 0.84, 0);
        ctx.lineTo(s * r * 0.90, r * 0.36);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      fillClayCircle(ctx, 0, 0, r * 0.52, '#FBCFE8', '#FB7185', '#E11D48', ink);
      // 白色糖果渦紋
      ctx.strokeStyle = 'rgba(255,255,255,0.62)'; ctx.lineWidth = Math.max(2, r * 0.09); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.34, -0.7, 0.7); ctx.stroke();
      drawCuteFace(ctx, 0, r * 0.02, r * 0.44, 'happy');
      ctx.restore();
    },

    // ==================== 繪本級樂器、王冠、獎盃、足球與機器人 ====================
    '🎸'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      ctx.save(); ctx.rotate(0.68);
      // 吉他琴頸與琴頭
      rRectPath(ctx, -r * 0.11, -r * 0.88, r * 0.22, r * 0.86, r * 0.06);
      ctx.fillStyle = '#B45309'; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.fill(); ctx.stroke();
      rRectPath(ctx, -r * 0.17, -r * 0.96, r * 0.34, r * 0.22, r * 0.08);
      ctx.fillStyle = '#78350F'; ctx.fill(); ctx.stroke();
      // 暖紅木吉他 8 字共鳴箱
      const gg = ctx.createRadialGradient(-r * 0.15, r * 0.22, r * 0.08, 0, r * 0.36, r * 0.62);
      gg.addColorStop(0, '#FCA5A5'); gg.addColorStop(0.55, '#EF4444'); gg.addColorStop(1, '#B91C1C');
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(0, r * 0.16, r * 0.34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, r * 0.48, r * 0.44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 覆蓋中縫與音孔
      ctx.beginPath(); ctx.arc(0, r * 0.16, r * 0.31, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4A2C2A'; ctx.beginPath(); ctx.arc(0, r * 0.28, r * 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = Math.max(1.2, r * 0.045);
      ctx.beginPath(); ctx.moveTo(-r * 0.04, -r * 0.72); ctx.lineTo(-r * 0.04, r * 0.56); ctx.moveTo(r * 0.04, -r * 0.72); ctx.lineTo(r * 0.04, r * 0.56); ctx.stroke();
      ctx.restore();
    },

    '🎹'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      rRectPath(ctx, -r * 0.84, -r * 0.58, r * 1.68, r * 1.16, r * 0.18);
      ctx.fillStyle = '#334155'; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.fill(); ctx.stroke();
      // 5 個明亮白鍵
      const kw = (r * 1.48) / 5;
      for (let i = 0; i < 5; i++) {
        rRectPath(ctx, -r * 0.74 + i * kw + 1, -r * 0.36, kw - 2, r * 0.84, r * 0.06);
        ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.stroke();
      }
      // 黑鍵立體層次
      [0, 1, 3].forEach(idx => {
        rRectPath(ctx, -r * 0.74 + (idx + 0.68) * kw, -r * 0.36, kw * 0.64, r * 0.48, r * 0.05);
        ctx.fillStyle = '#1E293B'; ctx.fill(); ctx.stroke();
      });
      // 頂部彩虹燈指示點
      ['#FB7185', '#FACC15', '#4ADE80', '#38BDF8'].forEach((c, i) => {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(-r * 0.45 + i * r * 0.30, -r * 0.47, r * 0.06, 0, Math.PI * 2); ctx.fill();
      });
    },

    '👑'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      const cg = ctx.createLinearGradient(0, -r * 0.62, 0, r * 0.62);
      cg.addColorStop(0, '#FEF9C3'); cg.addColorStop(0.5, '#FACC15'); cg.addColorStop(1, '#D97706');
      ctx.fillStyle = cg; ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      // 經典三尖黃金王冠
      ctx.beginPath();
      ctx.moveTo(-r * 0.70, r * 0.52);
      ctx.lineTo(-r * 0.80, -r * 0.38);
      ctx.lineTo(-r * 0.32, r * 0.02);
      ctx.lineTo(0, -r * 0.62);
      ctx.lineTo(r * 0.32, r * 0.02);
      ctx.lineTo(r * 0.80, -r * 0.38);
      ctx.lineTo(r * 0.70, r * 0.52);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 王冠底座橫條與寶石
      rRectPath(ctx, -r * 0.72, r * 0.34, r * 1.44, r * 0.24, r * 0.10);
      ctx.fillStyle = '#F59E0B'; ctx.fill(); ctx.stroke();
      // 三尖圓珠
      [[-0.80, -0.44], [0, -0.68], [0.80, -0.44]].forEach(([px, py]) => {
        fillClayCircle(ctx, px * r, py * r, r * 0.12, '#FFFFFF', '#FEF08A', '#F59E0B', ink);
      });
      // 中央紅寶石與側藍寶石
      fillClayCircle(ctx, 0, r * 0.18, r * 0.13, '#FDA4AF', '#F43F5E', '#BE123C', ink);
      fillClayCircle(ctx, -r * 0.38, r * 0.22, r * 0.09, '#BAE6FD', '#38BDF8', '#0284C7', ink);
      fillClayCircle(ctx, r * 0.38, r * 0.22, r * 0.09, '#BAE6FD', '#38BDF8', '#0284C7', ink);
    },

    '🏆'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 兩側曲線獎盃提把
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(3.6, r * 0.16); ctx.lineCap = 'round';
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.arc(s * r * 0.50, -r * 0.24, r * 0.28, s > 0 ? -1.3 : 1.8, s > 0 ? 1.3 : 4.4); ctx.stroke();
      }
      ctx.strokeStyle = '#FACC15'; ctx.lineWidth = Math.max(2.2, r * 0.09);
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.arc(s * r * 0.50, -r * 0.24, r * 0.28, s > 0 ? -1.3 : 1.8, s > 0 ? 1.3 : 4.4); ctx.stroke();
      }
      // 底座與盃柱
      ctx.fillStyle = '#D97706'; ctx.strokeStyle = ink; ctx.lineWidth = lw;
      ctx.fillRect(-r * 0.12, r * 0.24, r * 0.24, r * 0.32); ctx.strokeRect(-r * 0.12, r * 0.24, r * 0.24, r * 0.32);
      rRectPath(ctx, -r * 0.48, r * 0.52, r * 0.96, r * 0.26, r * 0.09);
      ctx.fillStyle = '#92400E'; ctx.fill(); ctx.stroke();
      // 金燦獎盃主體
      const tg = ctx.createLinearGradient(-r * 0.5, -r * 0.7, r * 0.5, r * 0.3);
      tg.addColorStop(0, '#FEF9C3'); tg.addColorStop(0.5, '#FACC15'); tg.addColorStop(1, '#D97706');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(-r * 0.54, -r * 0.68);
      ctx.lineTo(r * 0.54, -r * 0.68);
      ctx.quadraticCurveTo(r * 0.52, r * 0.26, 0, r * 0.30);
      ctx.quadraticCurveTo(-r * 0.52, r * 0.26, -r * 0.54, -r * 0.68);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 獎盃中央星星
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r * 0.24 : r * 0.11;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, -r * 0.22 + Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, -r * 0.22 + Math.sin(a) * rad);
      }
      ctx.closePath(); ctx.fill();
    },

    '⚽'(ctx, r) {
      const ink = '#4A2C2A';
      fillClayCircle(ctx, 0, 0, r * 0.78, '#FFFFFF', '#F8FAFC', '#CBD5E1', ink);
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#334155';
      // 中央五邊形與五方拼接線
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r * 0.28, Math.sin(a) * r * 0.28);
        else ctx.lineTo(Math.cos(a) * r * 0.28, Math.sin(a) * r * 0.28);
      }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#475569'; ctx.lineWidth = Math.max(1.5, r * 0.06);
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.26, Math.sin(a) * r * 0.26); ctx.lineTo(Math.cos(a) * r * 0.80, Math.sin(a) * r * 0.80); ctx.stroke();
        ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74, r * 0.22, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    },

    '🤖'(ctx, r) {
      const ink = '#4A2C2A';
      const lw = Math.max(1.8, r * 0.075);
      // 頭頂圓珠天線
      ctx.strokeStyle = ink; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(0, -r * 0.56); ctx.lineTo(0, -r * 0.84); ctx.stroke();
      fillClayCircle(ctx, 0, -r * 0.86, r * 0.13, '#FEF08A', '#FACC15', '#EA580C', ink);
      // 左右耳朵按鈕
      for (const s of [-1, 1]) {
        rRectPath(ctx, s > 0 ? r * 0.62 : -r * 0.84, -r * 0.16, r * 0.22, r * 0.36, r * 0.08);
        ctx.fillStyle = '#FB7185'; ctx.fill(); ctx.stroke();
      }
      // 圓角金屬藍方頭
      const rg = ctx.createLinearGradient(0, -r * 0.58, 0, r * 0.66);
      rg.addColorStop(0, '#E0F2FE'); rg.addColorStop(0.55, '#93C5FD'); rg.addColorStop(1, '#3B82F6');
      rRectPath(ctx, -r * 0.66, -r * 0.56, r * 1.32, r * 1.22, r * 0.26);
      ctx.fillStyle = rg; ctx.fill(); ctx.stroke();
      // 深海藍螢幕臉罩與發光雙眼
      rRectPath(ctx, -r * 0.50, -r * 0.36, r * 1.00, r * 0.62, r * 0.16);
      ctx.fillStyle = '#1E293B'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath(); ctx.arc(-r * 0.22, -r * 0.06, r * 0.13, 0, Math.PI * 2); ctx.arc(r * 0.22, -r * 0.06, r * 0.13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.10, r * 0.05, 0, Math.PI * 2); ctx.arc(r * 0.19, -r * 0.10, r * 0.05, 0, Math.PI * 2); ctx.fill();
      // 可愛微笑條
      ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = Math.max(2, r * 0.08); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, r * 0.34, r * 0.22, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
    }
  };

  function lookupSprite(ch) {
    const clean = String(ch || '').trim();
    if (!clean) return null;
    if (VECTOR_SPRITES[clean]) return VECTOR_SPRITES[clean];
    const stripped = clean.replace(/\uFE0F/g, '');
    return VECTOR_SPRITES[stripped] || null;
  }

  function drawFallbackCuteBadge(ctx, r) {
    const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r * 0.85);
    g.addColorStop(0, '#FEF08A');
    g.addColorStop(0.55, '#FB7185');
    g.addColorStop(1, '#E11D48');
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
    drawCuteFace(ctx, 0, 0, r * 0.72, 'happy');
  }

  window.KidsSprites = {
    VECTOR_SPRITES,
    drawCuteFace,
    isBrokenGlyph,

    hasCustomSprite(ch) {
      return Boolean(lookupSprite(ch));
    },

    draw(ctx, ch, x, y, size, angle) {
      const s = (Number.isFinite(size) && size > 0) ? size : 40;
      const r = s * 0.48;
      const clean = String(ch || '').trim();
      const customFn = lookupSprite(clean);

      ctx.save();
      ctx.translate(x, y);
      if (angle) ctx.rotate(angle);
      // 重設 fillStyle 為 100% 不透明並清除虛線狀態，防止前一個繪圖的半透明陰影 rgba 影響彩色圖示透明度！
      ctx.fillStyle = '#000000';
      if (ctx.setLineDash) ctx.setLineDash([]);

      if (customFn) {
        ctx.shadowColor = 'rgba(74,44,42,0.18)';
        ctx.shadowBlur = 4;
        ctx.shadowOffsetY = 2;
        customFn(ctx, r);
        ctx.restore();
        return true;
      }

      if (isBrokenGlyph(clean)) {
        drawFallbackCuteBadge(ctx, r);
        ctx.restore();
        return true;
      }

      // 正常彩色字型加上柔和立體貼紙光暈與陰影
      ctx.font = `${Math.round(s)}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.22)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 3;
      ctx.fillText(clean, 0, 2);
      ctx.restore();
      return true;
    }
  };
})();
