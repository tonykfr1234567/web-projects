/**
 * 兒童百款離線遊戲樂園 — 核心繪圖與遊戲執行引擎 (engine.js)
 * 原生支援 1920x1080 Full HD (16:9) 超高畫質渲染，完美適配電腦大螢幕、iPad mini 與 iPad Pro！
 * 內部維持 800x500 黃金安全互動座標區並自動向左右延伸 16:9 全幅卡通風景，零黑邊、零變形、零破圖！
 */
(function () {
  const LOGICAL_W = 800;
  const LOGICAL_H = 500;
  // 16:9 全螢幕邏輯總寬度 = 500 * (16/9) = 888.8889，左右各延伸 44.4444 單位風景區
  const WIDE_TOTAL_W = (LOGICAL_H * 16) / 9;
  const MARGIN_X = (WIDE_TOTAL_W - LOGICAL_W) / 2; // 44.4444
  const BG_LEFT = -60;
  const BG_RIGHT = LOGICAL_W + 60;
  const BG_WIDTH = BG_RIGHT - BG_LEFT;

  const registry = [];
  const registryMap = new Map();

  window.registerGame = function (def) {
    if (!def || !def.id) return;
    if (registryMap.has(def.id)) return;
    const normalized = Object.assign({
      totalLevels: 10,
      bgmTrack: 0,
      ageGroup: '3-12',
      sourceTag: '經典人氣爆款',
      controlsHint: '滑鼠點擊或觸控操作'
    }, def);
    registry.push(normalized);
    registryMap.set(normalized.id, normalized);
  };

  window.KidsGamesRegistry = {
    getAll() {
      return registry.slice().sort((a, b) => Number(a.num || 0) - Number(b.num || 0));
    },
    getById(id) {
      return registryMap.get(id) || null;
    },
    count() {
      return registry.length;
    }
  };

  // 每幀自動記錄畫布上繪製的所有按鈕與中文國字位置，點到任何按鈕或國字保證都會唸出來！
  let frameAutoSpeakRegions = [];
  let insideKidsDrawText = false;

  function recordAutoSpeak(x, y, w, h, text, isButton) {
    if (!text) return;
    const s = String(text).trim();
    if (!s || !/[\u4e00-\u9fffㄅ-ㄩ0-9A-Za-z]/.test(s)) return;
    if (frameAutoSpeakRegions.length < 220) {
      frameAutoSpeakRegions.push({ x, y, w, h, text: s, isButton: Boolean(isButton) });
    }
  }

  // =========================================================================
  // KidsDraw：1080p 精緻童趣卡通繪圖工具箱
  // =========================================================================
  const KidsDraw = {
    roundRect(ctx, x, y, w, h, r, fill, stroke, lineWidth) {
      if (w <= 0 || h <= 0) return;
      const radius = Math.max(0, Math.min(r || 12, w / 2, h / 2));
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.lineWidth = lineWidth || 3;
        ctx.strokeStyle = stroke;
        ctx.stroke();
      }
    },

    pillButton(ctx, x, y, w, h, label, color, textColor, isHover) {
      if (!(w > 0) || !(h > 0)) return;
      ctx.save();
      const dy = isHover ? -2.5 : 0;
      const rad = Math.max(0, Math.min(h * 0.38, w / 2, h / 2));
      const baseColor = color || '#FF6B6B';

      // 懸停柔和暖光外暈
      if (isHover) {
        ctx.save();
        ctx.globalAlpha = 0.26;
        this.roundRect(ctx, x - 3, y + dy - 3, w + 6, h + 6, rad + 3, '#FEF08A');
        ctx.restore();
      }

      // 皮克斯黏土溫潤雙層立體陰影（柔散底影 + 實體厚度邊）
      this.roundRect(ctx, x + 1, y + 6.5, w, h, rad, 'rgba(74,44,42,0.14)');
      this.roundRect(ctx, x, y + 4.5, w, h, rad, 'rgba(74,44,42,0.22)');

      // 按鈕主體
      this.roundRect(ctx, x, y + dy, w, h, rad, baseColor);

      // 次表面立體深淺光影與邊緣反射（Rim Highlight）
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x + rad, y + dy);
      ctx.arcTo(x + w, y + dy, x + w, y + dy + h, rad);
      ctx.arcTo(x + w, y + dy + h, x, y + dy + h, rad);
      ctx.arcTo(x, y + dy + h, x, y + dy, rad);
      ctx.arcTo(x, y + dy, x + w, y + dy, rad);
      ctx.closePath();
      ctx.clip();

      // 底部溫潤次表面反光與微暗立體漸層
      const bodyGrad = ctx.createLinearGradient(0, y + dy, 0, y + dy + h);
      bodyGrad.addColorStop(0, 'rgba(255,255,255,0.22)');
      bodyGrad.addColorStop(0.52, 'rgba(255,255,255,0)');
      bodyGrad.addColorStop(0.86, 'rgba(74,44,42,0.14)');
      bodyGrad.addColorStop(1, 'rgba(255,248,220,0.26)');
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(x, y + dy, w, h);

      // 頂部軟 Q 果凍光澤高光帶
      ctx.globalAlpha = isHover ? 0.38 : 0.30;
      this.roundRect(ctx, x + 7, y + dy + 3.5, Math.max(4, w - 14), Math.max(4, h * 0.36), Math.max(2, h * 0.19), '#FFFFFF');
      ctx.restore();

      // 潔白柔光描邊與次表面內緣亮框
      this.roundRect(ctx, x, y + dy, w, h, rad, null, '#FFFFFF', 3);
      if (w > 12 && h > 12) {
        ctx.save();
        ctx.globalAlpha = 0.36;
        this.roundRect(ctx, x + 2.5, y + dy + 2.5, w - 5, h - 5, Math.max(0, rad - 2.5), null, '#FFFBEB', 1.4);
        ctx.restore();
      }

      if (label !== undefined && label !== null && label !== '') {
        const str = String(label);
        // 自動防爆框字級縮放，並保底 14 邏輯單位保護兒童眼睛！
        const baseSize = Math.min(25, Math.max(14, h * 0.48));
        ctx.font = `900 ${Math.round(baseSize)}px "Microsoft JhengHei", "PingFang TC", sans-serif`;
        const measured = ctx.measureText(str).width;
        const maxTextW = Math.max(20, w - 16);
        const finalSize = measured > maxTextW ? Math.max(14, baseSize * (maxTextW / measured)) : baseSize;
        this.text(ctx, str, x + w / 2, y + dy + h / 2 + 1, finalSize, textColor || '#FFFFFF', 'center', 'rgba(74,44,42,0.32)', 3.5);
        recordAutoSpeak(x, y, w, h, str, true);
      }
      ctx.restore();
    },

    glossyBall(ctx, x, y, r, color, border) {
      if (!(r > 0) || !Number.isFinite(r)) return;
      ctx.save();
      const baseColor = color || '#FF6B6B';

      // 溫潤接觸柔影
      ctx.beginPath();
      ctx.ellipse(x + r * 0.08, y + r * 0.22, r * 0.96, r * 0.88, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(74,44,42,0.16)';
      ctx.fill();

      // 皮克斯黏土主球體徑向漸層
      const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.34, r * 0.06, x, y, r);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.24, baseColor);
      grad.addColorStop(0.84, baseColor);
      grad.addColorStop(1, baseColor);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // 球體內部次表面陰影與右下柔光邊緣反射（Rim Highlight）
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();

      const shade = ctx.createRadialGradient(x - r * 0.28, y - r * 0.32, r * 0.35, x + r * 0.1, y + r * 0.14, r * 1.08);
      shade.addColorStop(0, 'rgba(255,255,255,0)');
      shade.addColorStop(0.72, 'rgba(74,44,42,0.06)');
      shade.addColorStop(1, 'rgba(74,44,42,0.24)');
      ctx.fillStyle = shade;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);

      // 右下次表面暖白反光月牙
      ctx.strokeStyle = 'rgba(255,252,240,0.46)';
      ctx.lineWidth = Math.max(1.6, r * 0.12);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.5, r * 0.84), 0.14 * Math.PI, 0.56 * Math.PI);
      ctx.stroke();
      ctx.restore();

      if (border) {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = border;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 主副雙高光星點（黏土糖衣質感）
      ctx.beginPath();
      ctx.ellipse(x - r * 0.32, y - r * 0.34, Math.max(0.5, r * 0.26), Math.max(0.5, r * 0.14), -Math.PI / 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x - r * 0.10, y - r * 0.52, Math.max(0.5, r * 0.08), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.58)';
      ctx.fill();
      ctx.restore();
    },

    cuteFace(ctx, x, y, r, mood) {
      if (window.KidsSprites && window.KidsSprites.drawCuteFace) {
        window.KidsSprites.drawCuteFace(ctx, x, y, r, mood);
      }
    },

    star(ctx, cx, cy, outerR, innerR, points, fill, stroke) {
      if (!(outerR > 0)) return;
      const n = points || 5;
      const inR = innerR || outerR * 0.48;
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const rad = i % 2 === 0 ? outerR : inR;
        const ang = (i * Math.PI) / n - Math.PI / 2;
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = stroke;
        ctx.stroke();
      }
      ctx.restore();
    },

    emoji(ctx, char, x, y, size, angle) {
      if (window.KidsSprites && window.KidsSprites.draw) {
        window.KidsSprites.draw(ctx, char, x, y, size, angle);
        return;
      }
      ctx.save();
      ctx.translate(x, y);
      if (angle) ctx.rotate(angle);
      ctx.font = `${Math.round(size || 40)}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.2)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 3;
      ctx.fillText(char, 0, 2);
      ctx.restore();
    },

    text(ctx, str, x, y, size, color, align, strokeColor, strokeWidth) {
      const textStr = String(str ?? '');
      // 兒童護眼最小畫布邏輯字級保底 14 單位
      const fSize = Math.max(14, Math.round(size || 24));
      ctx.save();
      ctx.font = `900 ${fSize}px "Microsoft JhengHei", "PingFang TC", "Heiti TC", sans-serif`;
      ctx.textAlign = align || 'center';
      ctx.textBaseline = 'middle';
      if (strokeColor) {
        ctx.lineJoin = 'round';
        ctx.lineWidth = strokeWidth || 4;
        ctx.strokeStyle = strokeColor;
        ctx.strokeText(textStr, x, y);
      }
      ctx.fillStyle = color || '#2D3436';
      insideKidsDrawText = true;
      try {
        ctx.fillText(textStr, x, y);
      } finally {
        insideKidsDrawText = false;
      }
      const tw = ctx.measureText ? Math.max(fSize, ctx.measureText(textStr).width) : textStr.length * fSize * 0.8;
      const al = align || 'center';
      const bx = al === 'left' ? x : (al === 'right' ? x - tw : x - tw / 2);
      recordAutoSpeak(bx - 10, y - fSize * 0.72, tw + 20, fSize * 1.44, textStr, false);
      ctx.restore();
    },

    cloud(ctx, x, y, scale) {
      const s = scale || 1;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      // 柔和天空折射雲底陰影
      ctx.fillStyle = 'rgba(147, 197, 253, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 6.5, 24, 0, Math.PI * 2);
      ctx.arc(22, 1.5, 28, 0, Math.PI * 2);
      ctx.arc(48, 6.5, 22, 0, Math.PI * 2);
      ctx.arc(24, 11, 22, 0, Math.PI * 2);
      ctx.fill();
      // 暖光蓬鬆白雲主體
      const cg = ctx.createLinearGradient(0, -34, 0, 26);
      cg.addColorStop(0, 'rgba(255,253,245,0.98)');
      cg.addColorStop(0.72, 'rgba(255,255,255,0.94)');
      cg.addColorStop(1, 'rgba(224,242,254,0.92)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.arc(22, -7, 29, 0, Math.PI * 2);
      ctx.arc(48, 0, 22, 0, Math.PI * 2);
      ctx.arc(24, 8, 22, 0, Math.PI * 2);
      ctx.fill();
      // 頂部陽光金邊柔亮
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(20, -21, 16, 7, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },

    // 全幅 16:9 次世代電影級光影卡通背景（自動涵蓋 BG_LEFT ~ BG_RIGHT，1920x1080 滿版無邊界）
    bg(ctx, theme, timeSec) {
      const t = Number.isFinite(timeSec) ? timeSec : 0;
      ctx.save();
      switch (theme) {
        case 'ocean': {
          const g = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
          g.addColorStop(0, '#67E8F9');
          g.addColorStop(0.24, '#38BDF8');
          g.addColorStop(0.62, '#0284C7');
          g.addColorStop(1, '#075985');
          ctx.fillStyle = g;
          ctx.fillRect(BG_LEFT, 0, BG_WIDTH, LOGICAL_H);

          // 海面波光粼粼焦散亮帶
          const surfG = ctx.createLinearGradient(0, 0, 0, 44);
          surfG.addColorStop(0, 'rgba(224,252,255,0.52)');
          surfG.addColorStop(1, 'rgba(224,252,255,0)');
          ctx.fillStyle = surfG;
          ctx.fillRect(BG_LEFT, 0, BG_WIDTH, 44);

          // 動態焦散波紋光柱（Volumetric Underwater Caustic Shafts）
          ctx.save();
          for (let i = 0; i < 5; i++) {
            const rx = 20 + i * 195 + Math.sin(t * 0.75 + i * 1.4) * 24;
            const wTop = 36 + (i % 2) * 16;
            const rayG = ctx.createLinearGradient(rx, 0, rx + 70, LOGICAL_H * 0.92);
            rayG.addColorStop(0, 'rgba(224, 252, 255, 0.24)');
            rayG.addColorStop(0.55, 'rgba(125, 211, 252, 0.11)');
            rayG.addColorStop(1, 'rgba(125, 211, 252, 0)');
            ctx.fillStyle = rayG;
            ctx.beginPath();
            ctx.moveTo(rx, 0);
            ctx.lineTo(rx + wTop, 0);
            ctx.lineTo(rx + wTop + 108 + Math.cos(t * 0.9 + i) * 16, LOGICAL_H);
            ctx.lineTo(rx - 32 + Math.sin(t * 0.8 + i) * 12, LOGICAL_H);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          // 遠景深海山脊剪影
          ctx.fillStyle = 'rgba(3, 105, 161, 0.45)';
          ctx.beginPath();
          ctx.moveTo(BG_LEFT, LOGICAL_H);
          ctx.quadraticCurveTo(160, LOGICAL_H - 122, 390, LOGICAL_H - 72);
          ctx.quadraticCurveTo(640, LOGICAL_H - 134, BG_RIGHT, LOGICAL_H - 64);
          ctx.lineTo(BG_RIGHT, LOGICAL_H);
          ctx.closePath();
          ctx.fill();

          // 多層搖曳海底水草與海帶
          for (let i = 0; i < 8; i++) {
            const sx = -24 + i * 128;
            const sway = Math.sin(t * 1.9 + i * 0.9) * 11;
            const tall = 78 + (i % 3) * 24;
            ctx.strokeStyle = i % 3 === 0 ? '#059669' : (i % 3 === 1 ? '#10B981' : '#34D399');
            ctx.lineWidth = i % 2 === 0 ? 10 : 7.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(sx, LOGICAL_H);
            ctx.quadraticCurveTo(sx + sway, LOGICAL_H - tall * 0.55, sx - sway * 0.55, LOGICAL_H - tall);
            ctx.stroke();
          }

          // 多彩童話珊瑚礁（分枝扇形珊瑚＋圓丘珊瑚）
          ctx.save();
          // 左側粉橘分枝珊瑚
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.58)';
          ctx.lineWidth = 8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(78, LOGICAL_H - 18);
          ctx.quadraticCurveTo(64, LOGICAL_H - 54, 48, LOGICAL_H - 68);
          ctx.moveTo(78, LOGICAL_H - 26);
          ctx.quadraticCurveTo(86, LOGICAL_H - 60, 96, LOGICAL_H - 76);
          ctx.moveTo(78, LOGICAL_H - 34);
          ctx.quadraticCurveTo(106, LOGICAL_H - 48, 120, LOGICAL_H - 58);
          ctx.stroke();
          ctx.fillStyle = 'rgba(244, 114, 182, 0.45)';
          ctx.beginPath();
          ctx.arc(105, LOGICAL_H - 18, 22, Math.PI, 0);
          ctx.arc(130, LOGICAL_H - 16, 15, Math.PI, 0);
          ctx.fill();

          // 右側暖金＋紫羅蘭珊瑚礁
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
          ctx.lineWidth = 7.5;
          ctx.beginPath();
          ctx.moveTo(732, LOGICAL_H - 16);
          ctx.quadraticCurveTo(720, LOGICAL_H - 54, 706, LOGICAL_H - 68);
          ctx.moveTo(732, LOGICAL_H - 24);
          ctx.quadraticCurveTo(748, LOGICAL_H - 56, 764, LOGICAL_H - 70);
          ctx.stroke();
          ctx.fillStyle = 'rgba(167, 139, 250, 0.42)';
          ctx.beginPath();
          ctx.arc(690, LOGICAL_H - 20, 24, Math.PI, 0);
          ctx.arc(718, LOGICAL_H - 16, 17, Math.PI, 0);
          ctx.fill();
          ctx.restore();

          // 海底金色沙灘與動態焦散水波紋
          const sandG = ctx.createLinearGradient(0, LOGICAL_H - 62, 0, LOGICAL_H);
          sandG.addColorStop(0, '#FEF08A');
          sandG.addColorStop(1, '#F59E0B');
          ctx.fillStyle = sandG;
          ctx.beginPath();
          ctx.moveTo(BG_LEFT, LOGICAL_H);
          ctx.quadraticCurveTo(220, LOGICAL_H - 58, 500, LOGICAL_H - 24);
          ctx.quadraticCurveTo(700, LOGICAL_H - 8, BG_RIGHT, LOGICAL_H - 50);
          ctx.lineTo(BG_RIGHT, LOGICAL_H);
          ctx.closePath();
          ctx.fill();

          // 沙地跳動陽光焦散紋
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          for (let i = 0; i < 6; i++) {
            const cx = 40 + i * 145 + Math.sin(t * 1.4 + i) * 14;
            const cy = LOGICAL_H - 16 - (i % 2) * 8;
            const rx = Math.max(8, 28 + Math.sin(t * 2 + i) * 6);
            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, 5.5, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          // 發光浮游生物微光（Bioluminescent Plankton）
          for (let i = 0; i < 14; i++) {
            const px = BG_LEFT + ((i * 179 + Math.sin(t * 0.9 + i * 1.7) * 32 + t * 8) % BG_WIDTH + BG_WIDTH) % BG_WIDTH;
            const py = 70 + ((i * 97 + Math.cos(t * 1.1 + i) * 20) % (LOGICAL_H - 130) + (LOGICAL_H - 130)) % (LOGICAL_H - 130);
            const pa = 0.22 + 0.45 * Math.abs(Math.sin(t * 2.3 + i * 1.3));
            ctx.fillStyle = i % 2 === 0 ? `rgba(165,243,252,${pa.toFixed(2)})` : `rgba(254,240,138,${(pa * 0.85).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(px, py, 2.2 + (i % 2) * 1.2, 0, Math.PI * 2);
            ctx.fill();
          }

          // 晶瑩雙光點氣泡
          for (let i = 0; i < 16; i++) {
            const bx = ((i * 83 + Math.sin(t * 1.6 + i) * 18) % BG_WIDTH + BG_WIDTH) % BG_WIDTH + BG_LEFT;
            const by = LOGICAL_H - (((t * 36 + i * 52) % (LOGICAL_H + 30) + (LOGICAL_H + 30)) % (LOGICAL_H + 30));
            const br = 4.5 + (i % 4) * 2.8;
            ctx.strokeStyle = 'rgba(255,255,255,0.58)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(bx, by, br, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,0.52)';
            ctx.beginPath();
            ctx.arc(bx - br * 0.32, by - br * 0.32, br * 0.25, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
        case 'space': {
          const g = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
          g.addColorStop(0, '#070B19');
          g.addColorStop(0.52, '#1E1B4B');
          g.addColorStop(1, '#312E81');
          ctx.fillStyle = g;
          ctx.fillRect(BG_LEFT, 0, BG_WIDTH, LOGICAL_H);

          // 柔和流動極光星雲彩帶（Aurora Nebula Ribbons）
          ctx.save();
          const auroraCols = ['rgba(56,189,248,0.14)', 'rgba(168,85,247,0.13)', 'rgba(52,211,153,0.10)'];
          for (let a = 0; a < 3; a++) {
            ctx.strokeStyle = auroraCols[a];
            ctx.lineWidth = 34 - a * 6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            const baseY = 92 + a * 48;
            ctx.moveTo(BG_LEFT, baseY + Math.sin(t * 0.45 + a) * 24);
            ctx.bezierCurveTo(
              220, baseY - 46 + Math.cos(t * 0.55 + a) * 26,
              560, baseY + 52 + Math.sin(t * 0.5 + a * 1.4) * 24,
              BG_RIGHT, baseY - 18 + Math.cos(t * 0.4 + a) * 20
            );
            ctx.stroke();
          }
          ctx.restore();

          // 夢幻彩色星雲徑向光暈
          const neb1 = ctx.createRadialGradient(165 + Math.sin(t * 0.3) * 14, 142, 10, 165, 142, 210);
          neb1.addColorStop(0, 'rgba(167, 139, 250, 0.24)');
          neb1.addColorStop(1, 'rgba(167, 139, 250, 0)');
          ctx.fillStyle = neb1;
          ctx.fillRect(BG_LEFT, 0, BG_WIDTH, LOGICAL_H);

          const neb2 = ctx.createRadialGradient(660 + Math.cos(t * 0.28) * 14, 340, 10, 660, 340, 225);
          neb2.addColorStop(0, 'rgba(56, 189, 248, 0.20)');
          neb2.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = neb2;
          ctx.fillRect(BG_LEFT, 0, BG_WIDTH, LOGICAL_H);

          // 精緻分層土星環行星（後環 -> 漸層星球 -> 前環，左上遠景）
          ctx.save();
          ctx.translate(94, 86);
          ctx.rotate(-0.28);
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.36)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.ellipse(0, 0, 42, 12, 0, Math.PI, Math.PI * 2);
          ctx.stroke();
          const satG = ctx.createRadialGradient(-6, -6, 3, 0, 0, 22);
          satG.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
          satG.addColorStop(0.55, 'rgba(244, 114, 182, 0.56)');
          satG.addColorStop(1, 'rgba(139, 92, 246, 0.45)');
          ctx.fillStyle = satG;
          ctx.beginPath();
          ctx.arc(0, 0, 21, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.ellipse(0, 0, 42, 12, 0, 0, Math.PI);
          ctx.stroke();
          ctx.restore();

          // 遠景淡藍小衛星
          const moonG = ctx.createRadialGradient(738, 122, 2, 742, 126, 14);
          moonG.addColorStop(0, 'rgba(224,242,254,0.62)');
          moonG.addColorStop(1, 'rgba(99,102,241,0.28)');
          ctx.fillStyle = moonG;
          ctx.beginPath();
          ctx.arc(742, 126, 13, 0, Math.PI * 2);
          ctx.fill();

          // 雙軌溫柔流星雨（Meteor Shower）
          for (let m = 0; m < 2; m++) {
            const period = m === 0 ? 4.8 : 6.7;
            const phase = (t + m * 2.4) % period;
            if (phase < 0.8) {
              const mp = phase / 0.8;
              const startX = m === 0 ? 710 : 480;
              const startY = m === 0 ? 38 : 24;
              const mx = startX - mp * 270;
              const my = startY + mp * 125;
              const mg = ctx.createLinearGradient(mx, my, mx + 64, my - 30);
              mg.addColorStop(0, 'rgba(255,255,255,0.92)');
              mg.addColorStop(0.4, 'rgba(186,230,253,0.45)');
              mg.addColorStop(1, 'rgba(255,255,255,0)');
              ctx.strokeStyle = mg;
              ctx.lineWidth = m === 0 ? 2.8 : 2.1;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(mx, my);
              ctx.lineTo(mx + 64, my - 30);
              ctx.stroke();
              ctx.fillStyle = 'rgba(255,255,255,0.95)';
              ctx.beginPath();
              ctx.arc(mx, my, 2.4, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // 黃金比例隨機散佈閃爍繁星與十字星芒
          for (let i = 0; i < 64; i++) {
            const sx = BG_LEFT + ((i * 197 + i * i * 31 + 53) % BG_WIDTH);
            const sy = (i * 113 + i * i * 19 + 29) % LOGICAL_H;
            const alpha = 0.28 + 0.72 * Math.abs(Math.sin(t * 2.0 + i * 1.7));
            const r = 1.1 + (i % 3) * 0.85;
            ctx.fillStyle = i % 5 === 0 ? `rgba(253,224,71,${alpha.toFixed(2)})` : `rgba(255,255,255,${alpha.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(sx, sy, r, 0, Math.PI * 2);
            ctx.fill();
            if (i % 13 === 0 && alpha > 0.65) {
              ctx.strokeStyle = `rgba(255,255,255,${(alpha * 0.55).toFixed(2)})`;
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.moveTo(sx - 5, sy); ctx.lineTo(sx + 5, sy);
              ctx.moveTo(sx, sy - 5); ctx.lineTo(sx, sy + 5);
              ctx.stroke();
            }
          }
          break;
        }
        case 'candy': {
          const g = ctx.createLinearGradient(BG_LEFT, 0, BG_RIGHT, LOGICAL_H);
          g.addColorStop(0, '#FFE4E6');
          g.addColorStop(0.48, '#FCE7F3');
          g.addColorStop(1, '#EDE9FE');
          ctx.fillStyle = g;
          ctx.fillRect(BG_LEFT, 0, BG_WIDTH, LOGICAL_H);

          // 中心柔暖夢幻光暈
          const cg = ctx.createRadialGradient(400, 120, 20, 400, 180, 420);
          cg.addColorStop(0, 'rgba(255,255,255,0.48)');
          cg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = cg;
          ctx.fillRect(BG_LEFT, 0, BG_WIDTH, LOGICAL_H);

          // 柔光雙彩虹（內外雙道粉彩彩虹橋）
          const outerCols = ['rgba(251,113,133,0.10)', 'rgba(251,191,36,0.10)', 'rgba(56,189,248,0.10)'];
          outerCols.forEach((rc, idx) => {
            ctx.strokeStyle = rc;
            ctx.lineWidth = 12;
            ctx.beginPath();
            ctx.arc(400, LOGICAL_H + 54, 462 - idx * 13, Math.PI * 1.08, Math.PI * 1.92);
            ctx.stroke();
          });
          const innerCols = ['rgba(251,113,133,0.22)', 'rgba(251,191,36,0.22)', 'rgba(52,211,153,0.20)', 'rgba(56,189,248,0.20)', 'rgba(167,139,250,0.20)'];
          innerCols.forEach((rc, idx) => {
            ctx.strokeStyle = rc;
            ctx.lineWidth = 13;
            ctx.beginPath();
            ctx.arc(400, LOGICAL_H + 42, 392 - idx * 13, Math.PI * 1.08, Math.PI * 1.92);
            ctx.stroke();
          });

          // 飄浮柔光糖果光球（Bokeh Floating Orbs）
          const pastelCols = ['rgba(244,114,182,0.18)', 'rgba(167,139,250,0.18)', 'rgba(251,191,36,0.18)', 'rgba(56,189,248,0.18)'];
          for (let i = 0; i < 15; i++) {
            const cx = BG_LEFT + (((i * 137 + t * (9 + (i % 3) * 3)) % (BG_WIDTH + 90)) + (BG_WIDTH + 90)) % (BG_WIDTH + 90) - 45;
            const cy = ((i * 89 + 40 + Math.sin(t * 0.9 + i) * 16) % (LOGICAL_H - 40) + (LOGICAL_H - 40)) % (LOGICAL_H - 40);
            const br = 20 + (i % 3) * 13;
            ctx.fillStyle = pastelCols[i % pastelCols.length];
            ctx.beginPath();
            ctx.arc(cx, cy, br, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.beginPath();
            ctx.arc(cx - br * 0.3, cy - br * 0.3, br * 0.24, 0, Math.PI * 2);
            ctx.fill();
          }

          // 底部蓬鬆棉花糖雲邊
          ctx.fillStyle = 'rgba(255,255,255,0.74)';
          for (let x = BG_LEFT; x <= BG_RIGHT; x += 92) {
            ctx.beginPath();
            ctx.arc(x, LOGICAL_H + 12, 58, Math.PI, 0);
            ctx.fill();
          }
          break;
        }
        case 'wood': {
          const g = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
          g.addColorStop(0, '#FFFBEB');
          g.addColorStop(0.5, '#FEF3C7');
          g.addColorStop(1, '#FDE68A');
          ctx.fillStyle = g;
          ctx.fillRect(BG_LEFT, 0, BG_WIDTH, LOGICAL_H);

          // 溫暖室內聚光柔和漸層（Warm Studio Spotlight）
          const spot = ctx.createRadialGradient(400, 140, 30, 400, 220, 460);
          spot.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
          spot.addColorStop(0.65, 'rgba(254, 243, 199, 0.12)');
          spot.addColorStop(1, 'rgba(180, 83, 9, 0.12)');
          ctx.fillStyle = spot;
          ctx.fillRect(BG_LEFT, 0, BG_WIDTH, LOGICAL_H);

          // 溫潤木板縫與細緻流線木紋細節
          ctx.strokeStyle = 'rgba(180,83,9,0.12)';
          ctx.lineWidth = 2.4;
          for (let y = 38; y < LOGICAL_H; y += 52) {
            ctx.beginPath();
            ctx.moveTo(BG_LEFT, y);
            ctx.lineTo(BG_RIGHT, y);
            ctx.stroke();
          }
          ctx.strokeStyle = 'rgba(217,119,6,0.08)';
          ctx.lineWidth = 1.6;
          for (let i = 0; i < 10; i++) {
            const gy = 18 + i * 48;
            ctx.beginPath();
            ctx.moveTo(BG_LEFT, gy);
            ctx.bezierCurveTo(180, gy + ((i % 2) ? 7 : -7), 580, gy + ((i % 2) ? -6 : 6), BG_RIGHT, gy);
            ctx.stroke();
          }
          // 淡雅原木小年輪木節
          ctx.strokeStyle = 'rgba(180,83,9,0.08)';
          ctx.lineWidth = 1.5;
          [[95, 118, 22, 6], [712, 372, 26, 7], [248, 434, 18, 5]].forEach(([kx, ky, rx, ry]) => {
            ctx.beginPath();
            ctx.ellipse(kx, ky, rx, ry, 0.04, 0, Math.PI * 2);
            ctx.stroke();
          });
          break;
        }
        case 'chalkboard': {
          const wall = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
          wall.addColorStop(0, '#1B4332');
          wall.addColorStop(1, '#123123');
          ctx.fillStyle = wall;
          ctx.fillRect(BG_LEFT, 0, BG_WIDTH, LOGICAL_H);

          // 原木畫框與溫潤黑板面
          this.roundRect(ctx, 10, 10, LOGICAL_W - 20, LOGICAL_H - 20, 18, '#23533A', '#B45309', 10);
          // 教室上方柔和聚光漸層與微粉筆擦痕感
          const cSpot = ctx.createRadialGradient(400, 110, 24, 400, 210, 390);
          cSpot.addColorStop(0, 'rgba(255,255,255,0.12)');
          cSpot.addColorStop(0.6, 'rgba(255,255,255,0.03)');
          cSpot.addColorStop(1, 'rgba(0,0,0,0.16)');
          ctx.fillStyle = cSpot;
          ctx.fillRect(16, 16, LOGICAL_W - 32, LOGICAL_H - 32);
          // 木框內緣柔和反光與底部粉筆小細節
          this.roundRect(ctx, 15, 15, LOGICAL_W - 30, LOGICAL_H - 30, 14, null, 'rgba(254,243,199,0.22)', 2);
          this.roundRect(ctx, 648, LOGICAL_H - 18, 36, 6, 3, '#FFFBEB');
          this.roundRect(ctx, 694, LOGICAL_H - 18, 28, 6, 3, '#FDE047');
          break;
        }
        case 'night': {
          const g = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
          g.addColorStop(0, '#0B1120');
          g.addColorStop(0.55, '#1E293B');
          g.addColorStop(1, '#312E81');
          ctx.fillStyle = g;
          ctx.fillRect(BG_LEFT, 0, BG_WIDTH, LOGICAL_H);

          // 地平線柔霧星夜漸層
          const mist = ctx.createLinearGradient(0, LOGICAL_H - 150, 0, LOGICAL_H);
          mist.addColorStop(0, 'rgba(99,102,241,0)');
          mist.addColorStop(1, 'rgba(129,140,248,0.22)');
          ctx.fillStyle = mist;
          ctx.fillRect(BG_LEFT, LOGICAL_H - 150, BG_WIDTH, 150);

          // 閃爍星光與十字微芒
          for (let i = 0; i < 44; i++) {
            const sx = BG_LEFT + ((i * 173 + i * i * 23) % BG_WIDTH);
            const sy = (i * 97 + i * i * 13) % (LOGICAL_H * 0.76);
            const sa = 0.32 + 0.65 * Math.abs(Math.sin(t * 1.8 + i));
            ctx.fillStyle = `rgba(254,240,138,${sa.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(sx, sy, 1.3 + (i % 3) * 0.65, 0, Math.PI * 2);
            ctx.fill();
            if (i % 9 === 0 && sa > 0.7) {
              ctx.strokeStyle = `rgba(254,249,195,${(sa * 0.5).toFixed(2)})`;
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(sx - 4.5, sy); ctx.lineTo(sx + 4.5, sy);
              ctx.moveTo(sx, sy - 4.5); ctx.lineTo(sx, sy + 4.5);
              ctx.stroke();
            }
          }

          // 柔和月夜遠山剪影
          ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
          ctx.beginPath();
          ctx.ellipse(210, LOGICAL_H + 16, 380, 96, 0, Math.PI, 0);
          ctx.ellipse(650, LOGICAL_H + 18, 410, 108, 0, Math.PI, 0);
          ctx.fill();

          // 柔霧雙層月暈與發光滿月
          const mgOuter = ctx.createRadialGradient(724, 70, 24, 724, 70, 128);
          mgOuter.addColorStop(0, 'rgba(254,249,195,0.28)');
          mgOuter.addColorStop(0.5, 'rgba(199,210,254,0.12)');
          mgOuter.addColorStop(1, 'rgba(199,210,254,0)');
          ctx.fillStyle = mgOuter;
          ctx.beginPath();
          ctx.arc(724, 70, 128, 0, Math.PI * 2);
          ctx.fill();

          const mgInner = ctx.createRadialGradient(724, 70, 10, 724, 70, 66);
          mgInner.addColorStop(0, 'rgba(254,240,138,0.52)');
          mgInner.addColorStop(1, 'rgba(254,240,138,0)');
          ctx.fillStyle = mgInner;
          ctx.beginPath();
          ctx.arc(724, 70, 66, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(724, 70, 32, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(250,204,21,0.35)';
          ctx.beginPath();
          ctx.arc(714, 64, 6.5, 0, Math.PI * 2);
          ctx.arc(734, 78, 4.5, 0, Math.PI * 2);
          ctx.fill();

          // 飛舞螢火蟲柔光光暈（Dancing Fireflies）
          for (let i = 0; i < 12; i++) {
            const fx = 24 + i * 74 + Math.sin(t * (0.95 + (i % 3) * 0.2) + i * 2.1) * 32;
            const fy = LOGICAL_H - 36 - (i % 4) * 28 + Math.cos(t * 1.35 + i * 1.4) * 16;
            const fa = 0.22 + 0.65 * Math.abs(Math.sin(t * 2.2 + i * 1.3));
            const fg = ctx.createRadialGradient(fx, fy, 1, fx, fy, 12);
            fg.addColorStop(0, `rgba(217,249,157,${fa.toFixed(2)})`);
            fg.addColorStop(1, 'rgba(190,242,100,0)');
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.arc(fx, fy, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = `rgba(254,249,195,${Math.min(1, fa + 0.2).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
        case 'snow': {
          const g = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
          g.addColorStop(0, '#7DD3FC');
          g.addColorStop(0.55, '#E0F2FE');
          g.addColorStop(1, '#F8FAFC');
          ctx.fillStyle = g;
          ctx.fillRect(BG_LEFT, 0, BG_WIDTH, LOGICAL_H);

          // 冬日柔陽與冰山剪影
          const wSun = ctx.createRadialGradient(710, 74, 10, 710, 74, 90);
          wSun.addColorStop(0, 'rgba(255,255,255,0.85)');
          wSun.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = wSun;
          ctx.beginPath();
          ctx.arc(710, 74, 90, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = 'rgba(186,230,253,0.65)';
          ctx.beginPath();
          ctx.ellipse(420, LOGICAL_H + 14, 480, 124, 0, Math.PI, 0);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.ellipse(200, LOGICAL_H + 5, 340, 76, 0, Math.PI, 0);
          ctx.ellipse(640, LOGICAL_H + 5, 340, 84, 0, Math.PI, 0);
          ctx.fill();

          // 輕飄柔光雪花
          for (let i = 0; i < 24; i++) {
            const sx = BG_LEFT + (((i * 97 + Math.sin(t * 1.1 + i) * 26) % BG_WIDTH) + BG_WIDTH) % BG_WIDTH;
            const sy = ((t * (22 + (i % 3) * 8) + i * 47) % (LOGICAL_H + 20) + (LOGICAL_H + 20)) % (LOGICAL_H + 20) - 10;
            const sr = 2.2 + (i % 3) * 1.4;
            ctx.fillStyle = 'rgba(255,255,255,0.84)';
            ctx.beginPath();
            ctx.arc(sx, sy, sr, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
        case 'meadow':
        case 'sunny':
        default: {
          const isMeadow = theme === 'meadow';
          const g = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
          g.addColorStop(0, isMeadow ? '#38BDF8' : '#60A5FA');
          g.addColorStop(0.52, '#BAE6FD');
          g.addColorStop(0.86, '#E0F2FE');
          g.addColorStop(1, '#FEFCE8');
          ctx.fillStyle = g;
          ctx.fillRect(BG_LEFT, 0, BG_WIDTH, LOGICAL_H);

          // 體積光斜射陽光束（Volumetric Sunbeams）
          const sunX = 735, sunY = 64;
          ctx.save();
          for (let i = 0; i < 4; i++) {
            const spread = i * 185;
            const pulse = 0.065 + 0.025 * Math.sin(t * 0.9 + i * 1.3);
            const beamG = ctx.createLinearGradient(sunX, sunY, 120 + spread, LOGICAL_H);
            beamG.addColorStop(0, `rgba(254, 249, 195, ${(pulse * 2.1).toFixed(3)})`);
            beamG.addColorStop(0.55, `rgba(254, 240, 138, ${pulse.toFixed(3)})`);
            beamG.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = beamG;
            ctx.beginPath();
            ctx.moveTo(sunX - 10, sunY + 6);
            ctx.lineTo(sunX + 22, sunY + 14);
            ctx.lineTo(250 + spread + Math.sin(t * 0.5 + i) * 14, LOGICAL_H);
            ctx.lineTo(80 + spread + Math.sin(t * 0.5 + i) * 14, LOGICAL_H);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          // 雙層柔和暖陽大氣光暈
          const sunHaloOuter = ctx.createRadialGradient(sunX, sunY, 26, sunX, sunY, 155);
          sunHaloOuter.addColorStop(0, 'rgba(254, 249, 195, 0.36)');
          sunHaloOuter.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = sunHaloOuter;
          ctx.beginPath();
          ctx.arc(sunX, sunY, 155, 0, Math.PI * 2);
          ctx.fill();

          const sunHalo = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 88);
          sunHalo.addColorStop(0, 'rgba(254, 240, 138, 0.62)');
          sunHalo.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = sunHalo;
          ctx.beginPath();
          ctx.arc(sunX, sunY, 88, 0, Math.PI * 2);
          ctx.fill();

          // 可愛微笑太陽與旋轉光芒
          ctx.save();
          ctx.translate(sunX, sunY);
          ctx.rotate(t * 0.24);
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.62)';
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI) / 5;
            const rOut = 48 + Math.sin(t * 2.2 + i) * 2.5;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 38, Math.sin(a) * 38);
            ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
            ctx.stroke();
          }
          ctx.restore();
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(sunX, sunY, 32, 0, Math.PI * 2);
          ctx.fill();
          this.cuteFace(ctx, sunX, sunY + 2, 24, 'happy');

          // 雙層視差飄動蓬鬆雲朵
          this.cloud(ctx, (((t * 15) % (BG_WIDTH + 140)) + BG_WIDTH + 140) % (BG_WIDTH + 140) + BG_LEFT - 70, 64, 0.94);
          this.cloud(ctx, (((t * 10 + 430) % (BG_WIDTH + 140)) + BG_WIDTH + 140) % (BG_WIDTH + 140) + BG_LEFT - 70, 108, 0.72);
          this.cloud(ctx, (((t * 7 + 210) % (BG_WIDTH + 140)) + BG_WIDTH + 140) % (BG_WIDTH + 140) + BG_LEFT - 70, 142, 0.56);

          // 遠、中、近三層繪本大氣透視山丘
          // 遠山（帶淡霧藍綠空氣感）
          const farHill = ctx.createLinearGradient(0, LOGICAL_H - 135, 0, LOGICAL_H);
          farHill.addColorStop(0, '#A7F3D0');
          farHill.addColorStop(1, '#6EE7B7');
          ctx.fillStyle = farHill;
          ctx.beginPath();
          ctx.ellipse(410, LOGICAL_H + 14, 490, 134, 0, Math.PI, 0);
          ctx.fill();

          // 中景山丘（柔綠向陽草坡）
          const midHill = ctx.createLinearGradient(0, LOGICAL_H - 110, 0, LOGICAL_H);
          midHill.addColorStop(0, '#BEF264');
          midHill.addColorStop(0.35, '#86EFAC');
          midHill.addColorStop(1, '#4ADE80');
          ctx.fillStyle = midHill;
          ctx.beginPath();
          ctx.ellipse(165, LOGICAL_H + 18, 385, 106, 0, Math.PI, 0);
          ctx.fill();

          // 近景主草丘（含頂緣向陽金綠高光帶）
          const nearHill = ctx.createLinearGradient(0, LOGICAL_H - 110, 0, LOGICAL_H);
          nearHill.addColorStop(0, '#86EFAC');
          nearHill.addColorStop(0.28, '#4ADE80');
          nearHill.addColorStop(1, '#22C55E');
          ctx.fillStyle = nearHill;
          ctx.beginPath();
          ctx.ellipse(645, LOGICAL_H + 22, 410, 112, 0, Math.PI, 0);
          ctx.fill();

          // 繪本山丘上的搖曳小花朵（Toca Boca 細節感）
          const flowerCols = ['#FFFDF7', '#FEF08A', '#FBCFE8', '#BAE6FD', '#FDE68A'];
          const flowerCount = isMeadow ? 9 : 7;
          for (let i = 0; i < flowerCount; i++) {
            const fx = 18 + i * (isMeadow ? 96 : 124);
            const sway = Math.sin(t * 2.1 + i * 1.2) * 3.2;
            const fy = LOGICAL_H - 20 - (i % 3) * 12;
            ctx.fillStyle = flowerCols[i % flowerCols.length];
            ctx.beginPath();
            ctx.arc(fx + sway, fy, 4.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FACC15';
            ctx.beginPath();
            ctx.arc(fx + sway, fy, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }

          // 翩翩飛舞繪本小蝴蝶（2 隻溫柔粉彩蝴蝶穿梭山谷）
          const bflyCols = ['#F472B6', '#FACC15'];
          for (let b = 0; b < 2; b++) {
            const bx = BG_LEFT + (((t * (22 + b * 7) + b * 420) % (BG_WIDTH + 60)) + (BG_WIDTH + 60)) % (BG_WIDTH + 60) - 30;
            const by = (isMeadow ? 338 : 362) + b * 36 + Math.sin(t * 2.6 + b * 2.3) * 20;
            const flap = 0.45 + 0.55 * Math.abs(Math.sin(t * 10 + b * 1.7));
            ctx.save();
            ctx.translate(bx, by);
            ctx.fillStyle = bflyCols[b];
            ctx.globalAlpha = 0.78;
            ctx.beginPath();
            ctx.ellipse(-3.5, -2, 5.2 * flap, 3.6, -0.4, 0, Math.PI * 2);
            ctx.ellipse(3.5, -2, 5.2 * flap, 3.6, 0.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#4A2C2A';
            ctx.beginPath();
            ctx.ellipse(0, 0, 1.2, 3.6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 陽光束中緩緩飄浮的光塵花粉（Sunlit Floating Pollen Motes）
          for (let i = 0; i < 14; i++) {
            const px = BG_LEFT + (((i * 151 + t * (10 + (i % 3) * 4)) % BG_WIDTH) + BG_WIDTH) % BG_WIDTH;
            const py = 54 + ((i * 73 + Math.sin(t * 1.2 + i * 1.5) * 18) % (LOGICAL_H - 96) + (LOGICAL_H - 96)) % (LOGICAL_H - 96);
            const pa = 0.22 + 0.42 * Math.abs(Math.sin(t * 1.7 + i));
            ctx.fillStyle = `rgba(255, 251, 210, ${pa.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(px, py, 1.8 + (i % 2) * 1.1, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
      }
      ctx.restore();
    }
  };

  window.KidsDraw = KidsDraw;

  // =========================================================================
  // 正在執行的單一遊戲實例管理（1920x1080 Full HD 16:9 畫布座標轉換）
  // =========================================================================
  let activeSession = null;

  function stopActiveSession() {
    if (!activeSession) return;
    activeSession.disposed = true;
    if (activeSession.rafId) cancelAnimationFrame(activeSession.rafId);
    activeSession.timers.forEach(t => clearTimeout(t));
    activeSession.intervals.forEach(i => clearInterval(i));
    if (typeof activeSession.onCleanup === 'function') {
      try { activeSession.onCleanup(); } catch (_) {}
    }
    if (activeSession.cleanupListeners) {
      activeSession.cleanupListeners();
    }
    if (window.KidsAudio && typeof KidsAudio.setIntensity === 'function') {
      try { KidsAudio.setIntensity(0.15); } catch (_) {}
    }
    if (window.KidsCheer && typeof KidsCheer.onSessionEnd === 'function') {
      try { KidsCheer.onSessionEnd(); } catch (_) {}
    }
    activeSession = null;
  }

  function launchGameSession(gameDef, levelNumber, mountElements) {
    stopActiveSession();

    const {
      canvas,
      domLayer,
      promptTextEl,
      scorePillEl,
      levelBadgeEl,
      dpadWrap,
      modalWrap
    } = mountElements;

    const totalLevels = gameDef.totalLevels || 10;
    const lv = Math.max(1, Math.min(totalLevels, levelNumber || 1));

    // 原生 1920x1080 Full HD (16:9) 起跳，Retina iPad Pro 自動支援更高精細度（上限 2560x1440 兼顧 60fps 極致流暢）
    const dpr = Math.min(window.devicePixelRatio || 1, 1.3334);
    const physW = Math.round(1920 * dpr);
    const physH = Math.round(1080 * dpr);
    canvas.width = physW;
    canvas.height = physH;

    const scale = physH / LOGICAL_H; // 1080/500 = 2.16 * dpr，X 與 Y 等比縮放保證正圓不變形！
    const offsetX = MARGIN_X * scale; // 左右各留 44.44 邏輯單位全幅延伸風景

    const ctx = canvas.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, offsetX, 0);
    ctx.__kidsScale = scale;
    ctx.__kidsOffsetX = offsetX;

    // 讓所有遊戲即使直接使用原生 ctx.fillText 畫出的國字／注音／數字也能被點擊朗讀！
    if (ctx && !ctx.__kidsAutoSpeakPatched && typeof ctx.fillText === 'function') {
      const origFillText = ctx.fillText.bind(ctx);
      ctx.fillText = function (text, x, y, maxWidth) {
        if (!insideKidsDrawText && text !== undefined && text !== null) {
          const str = String(text).trim();
          if (str && /[\u4e00-\u9fffㄅ-ㄩ0-9A-Za-z]/.test(str)) {
            const mFont = String(ctx.font || '').match(/(\d+(?:\.\d+)?)px/);
            const fSize = mFont ? Number(mFont[1]) : 22;
            const tw = ctx.measureText ? Math.max(fSize, ctx.measureText(str).width) : str.length * fSize * 0.75;
            const al = ctx.textAlign || 'start';
            const localX = (al === 'center') ? (x - tw / 2) : ((al === 'right' || al === 'end') ? (x - tw) : x);
            const bl = ctx.textBaseline || 'alphabetic';
            const localY = bl === 'top' ? y : (bl === 'middle' ? y - fSize * 0.55 : y - fSize * 0.85);
            const curScale = ctx.__kidsScale || 1;
            const curOffX = ctx.__kidsOffsetX || 0;
            let lx = localX;
            let ly = localY;
            let lw = tw;
            let lh = fSize * 1.25;
            if (typeof ctx.getTransform === 'function') {
              const tm = ctx.getTransform();
              const sx = Math.hypot(tm.a, tm.b) / curScale;
              const sy = Math.hypot(tm.c, tm.d) / curScale;
              lx = (tm.a * localX + tm.c * localY + tm.e - curOffX) / curScale;
              ly = (tm.b * localX + tm.d * localY + tm.f) / curScale;
              lw = tw * (sx || 1);
              lh = fSize * 1.25 * (sy || 1);
            }
            recordAutoSpeak(lx - 8, ly - 6, Math.abs(lw) + 16, Math.abs(lh) + 12, str, false);
          }
        }
        return maxWidth !== undefined ? origFillText(text, x, y, maxWidth) : origFillText(text, x, y);
      };
      ctx.__kidsAutoSpeakPatched = true;
    }

    domLayer.innerHTML = '';
    domLayer.style.pointerEvents = 'none';
    dpadWrap.innerHTML = '';
    dpadWrap.classList.add('hidden');
    if (mountElements.stageWrap && mountElements.stageWrap.parentElement) {
      mountElements.stageWrap.parentElement.classList.remove('has-dpad');
    }
    modalWrap.innerHTML = '';
    modalWrap.classList.add('hidden');

    levelBadgeEl.textContent = `第 ${lv}/${totalLevels} 關`;
    levelBadgeEl.setAttribute('data-speak', `目前是第 ${lv} 關，點這裡可以選關卡`);
    scorePillEl.textContent = '⭐ 準備開始';

    let currentPrompt = gameDef.rulesText || `歡迎來到${gameDef.title}！`;
    promptTextEl.textContent = currentPrompt;
    promptTextEl.parentElement.setAttribute('data-speak', currentPrompt);

    const session = {
      disposed: false,
      ended: false,
      rafId: null,
      timers: [],
      intervals: [],
      particles: [],
      popups: [],
      ripples: [],
      shake: 0,
      hitstopTimer: 0,
      flash: { color: '#FFFFFF', alpha: 0 },
      audioIntensity: 0.15,
      lastAppliedIntensity: 0.15,
      lastComboTs: 0,
      isCelebrating: false,
      winCelebrationTime: 0,
      comboBanner: { count: 0, life: 0, maxLife: 1.2 },
      hotspots: [],
      hoveredHotspotId: null,
      keys: {},
      pointer: { x: 400, y: 250, down: false },
      startTime: performance.now(),
      lastFrame: performance.now(),
      onUpdate: null,
      onRender: null,
      onPointerDown: null,
      onPointerMove: null,
      onPointerUp: null,
      onKeyDown: null,
      onKeyUp: null,
      onCleanup: null,
      cleanupListeners: null
    };
    activeSession = session;

    function syncAudioIntensity(val) {
      if (gameDef.id === 'g101') return;
      if (window.KidsAudio && typeof KidsAudio.setIntensity === 'function') {
        const clamped = Math.max(0, Math.min(1, Number(val) || 0));
        session.lastAppliedIntensity = clamped;
        try { KidsAudio.setIntensity(clamped); } catch (_) {}
      }
    }

    function spawnCelebrationWave(originX, originY, count) {
      const palette = ['#FACC15', '#FB7185', '#38BDF8', '#A78BFA', '#34D399', '#FB923C', '#FEF08A', '#F472B6'];
      const shapes = ['ribbon', 'star', 'sparkle', 'confetti'];
      const n = count || 28;
      for (let i = 0; i < n; i++) {
        const ang = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8 + (Math.random() - 0.5) * 0.65;
        const spd = 85 + Math.random() * 195;
        const life = 1.65 + Math.random() * 1.15;
        session.particles.push({
          x: originX + (Math.random() - 0.5) * 56,
          y: originY + (Math.random() - 0.5) * 28,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 65,
          r: 5 + Math.random() * 6.5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 6.5,
          shape: shapes[i % shapes.length],
          color: palette[i % palette.length],
          slowMo: true,
          swayPhase: Math.random() * Math.PI * 2,
          glow: i % 3 === 0,
          life,
          maxLife: life
        });
      }
    }

    KidsStorage.recordGameOpen(gameDef.id, lv);
    KidsAudio.startBGM(gameDef.bgmTrack || 0);
    syncAudioIntensity(0.15);

    function toCanvasCoords(e) {
      const rect = canvas.getBoundingClientRect();
      let clientX = e.clientX;
      let clientY = e.clientY;
      if (e.touches && e.touches[0]) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      } else if (e.changedTouches && e.changedTouches[0]) {
        clientX = e.changedTouches[0].clientX;
        clientY = e.changedTouches[0].clientY;
      }
      const normX = (clientX - rect.left) / (rect.width || 1);
      const normY = (clientY - rect.top) / (rect.height || 1);
      const x = normX * WIDE_TOTAL_W - MARGIN_X;
      const y = normY * LOGICAL_H;
      return {
        x: Math.max(-MARGIN_X, Math.min(LOGICAL_W + MARGIN_X, x)),
        y: Math.max(0, Math.min(LOGICAL_H, y))
      };
    }

    function findHotspot(x, y) {
      for (let i = session.hotspots.length - 1; i >= 0; i--) {
        const h = session.hotspots[i];
        if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
          return h;
        }
      }
      return null;
    }

    function findAutoSpeak(x, y) {
      // 先優先比對按鈕，再比對中文國字文字塊
      for (let i = frameAutoSpeakRegions.length - 1; i >= 0; i--) {
        const r = frameAutoSpeakRegions[i];
        if (r.isButton && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
      }
      for (let i = frameAutoSpeakRegions.length - 1; i >= 0; i--) {
        const r = frameAutoSpeakRegions[i];
        if (!r.isButton && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
      }
      return null;
    }

    function handlePointerDown(e) {
      if (session.disposed || session.ended) return;
      if (e.cancelable && e.pointerType === 'touch') e.preventDefault();
      const pt = toCanvasCoords(e);
      session.pointer.x = pt.x;
      session.pointer.y = pt.y;
      session.pointer.down = true;
      // 柔和星光點擊波紋（全站 101 款統一觸控果汁回饋）
      session.ripples.push({
        x: pt.x,
        y: pt.y,
        r: 6,
        maxR: 34,
        life: 0.34,
        maxLife: 0.34,
        color: '#FFFFFF'
      });
      if (session.ripples.length > 10) session.ripples.shift();

      const speakBefore = window.KidsTTS && KidsTTS.getLastSpeakTime ? KidsTTS.getLastSpeakTime() : 0;
      const sfxBefore = window.KidsAudio && KidsAudio.getLastSfxTime ? KidsAudio.getLastSfxTime() : 0;

      const hit = findHotspot(pt.x, pt.y);
      if (hit) {
        if (hit.speakText && hit.speakOnClick !== false) {
          KidsTTS.speak(hit.speakText, { rate: 1.02, force: true });
        }
        if (typeof hit.onClick === 'function') {
          hit.onClick(pt.x, pt.y);
        }
      }
      if (typeof session.onPointerDown === 'function') {
        session.onPointerDown(pt.x, pt.y, e);
      }

      // 自動保底語音與音效：若點到任何熱區、畫布按鈕或國字而遊戲未自行發音，立即自動唸出來並補上輕快音效！
      const speakAfter = window.KidsTTS && KidsTTS.getLastSpeakTime ? KidsTTS.getLastSpeakTime() : 0;
      const sfxAfter = window.KidsAudio && KidsAudio.getLastSfxTime ? KidsAudio.getLastSfxTime() : 0;
      const autoHit = findAutoSpeak(pt.x, pt.y);
      if (speakAfter === speakBefore) {
        if (hit && hit.speakText) {
          KidsTTS.speak(hit.speakText, { rate: 1.02, force: true });
        } else if (autoHit && autoHit.text) {
          KidsTTS.speak(autoHit.text, { rate: 1.02, force: true });
        }
      }
      if (sfxAfter === sfxBefore && (hit || autoHit)) {
        KidsAudio.playSFX('click');
      }
    }

    function handlePointerMove(e) {
      if (session.disposed || session.ended) return;
      const pt = toCanvasCoords(e);
      session.pointer.x = pt.x;
      session.pointer.y = pt.y;

      const hit = findHotspot(pt.x, pt.y);
      if (hit) {
        canvas.style.cursor = 'pointer';
        if (session.hoveredHotspotId !== hit.id) {
          session.hoveredHotspotId = hit.id;
          if (hit.speakText) {
            KidsTTS.hoverSpeak(hit.speakText);
          }
        }
      } else {
        canvas.style.cursor = 'default';
        session.hoveredHotspotId = null;
      }

      if (typeof session.onPointerMove === 'function') {
        session.onPointerMove(pt.x, pt.y, e);
      }
    }

    function handlePointerUp(e) {
      if (session.disposed) return;
      session.pointer.down = false;
      if (!session.ended && typeof session.onPointerUp === 'function') {
        session.onPointerUp(session.pointer.x, session.pointer.y, e);
      }
    }

    function handleKeyDown(e) {
      if (session.disposed || session.ended) return;
      session.keys[e.key] = true;
      session.keys[e.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (typeof session.onKeyDown === 'function') {
        session.onKeyDown(e.key, e);
      }
    }

    function handleKeyUp(e) {
      if (session.disposed) return;
      session.keys[e.key] = false;
      session.keys[e.code] = false;
      if (typeof session.onKeyUp === 'function') {
        session.onKeyUp(e.key, e);
      }
    }

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    session.cleanupListeners = function () {
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };

    const api = {
      W: LOGICAL_W,
      H: LOGICAL_H,
      level: lv,
      totalLevels,
      canvas,
      ctx,
      dom: domLayer,
      draw: KidsDraw,
      keys: session.keys,
      pointer: session.pointer,

      enableDOMInteraction(enable) {
        domLayer.style.pointerEvents = enable !== false ? 'auto' : 'none';
      },

      setPrompt(text, speakNow) {
        currentPrompt = text;
        promptTextEl.textContent = text;
        promptTextEl.parentElement.setAttribute('data-speak', text);
        if (speakNow !== false) {
          KidsTTS.speak(text, { priority: 'high' });
        }
      },

      setScore(scoreOrText, goalText) {
        if (goalText) {
          scorePillEl.textContent = `⭐ ${scoreOrText} ／ ${goalText}`;
        } else {
          scorePillEl.textContent = `⭐ ${scoreOrText}`;
        }
        if (typeof scoreOrText === 'number') {
          KidsStorage.saveHighScore(gameDef.id, scoreOrText);
        }
      },

      speak(text, opts) { KidsTTS.speak(text, opts); },
      hoverSpeak(text) { KidsTTS.hoverSpeak(text); },
      shake(power) {
        session.shake = Math.max(session.shake, Math.min(7, Number(power) || 3.5));
      },
      hitstop(sec) {
        const dur = Number.isFinite(sec) ? Number(sec) : 0.028;
        session.hitstopTimer = Math.max(session.hitstopTimer, Math.max(0.008, Math.min(0.045, dur)));
      },
      flash(color, alpha) {
        const a = Number.isFinite(alpha) ? Number(alpha) : 0.22;
        session.flash.color = color || '#FFFFFF';
        session.flash.alpha = Math.max(session.flash.alpha, Math.max(0, Math.min(0.35, a)));
      },
      sfx(name) {
        KidsAudio.playSFX(name);
        if (window.KidsCheer && typeof KidsCheer.onSfx === 'function') {
          try { KidsCheer.onSfx(name); } catch (_) {}
        }
        if (name === 'boom') {
          session.shake = Math.max(session.shake, 4.5);
          this.flash('#FFFBEB', 0.14);
        } else if (name === 'win') {
          session.shake = Math.max(session.shake, 3.0);
        } else if (name === 'magic') {
          session.shake = Math.max(session.shake, 2.0);
          this.flash('#FEF9C3', 0.12);
        }
        if (name === 'pop' || name === 'slice' || name === 'coin' || name === 'star' || name === 'correct' || name === 'magic' || name === 'boom' || name === 'slap' || name === 'crit' || name === 'cash' || name === 'upgrade' || name === 'fever') {
          const c = (window.KidsAudio && KidsAudio.getComboCount) ? KidsAudio.getComboCount() : 0;
          if (c >= 3 && gameDef.id !== 'g102' && (name === 'pop' || name === 'slice' || name === 'coin' || name === 'star' || name === 'correct')) {
            session.comboBanner.count = c;
            session.comboBanner.life = session.comboBanner.maxLife;
          }
          // 依連擊數自動平滑提升背景音樂動態分軌熱血層次
          const boostExtra = (name === 'magic' || name === 'boom' || name === 'crit' || name === 'fever') ? 0.16 : 0;
          const nextIntensity = Math.min(1, 0.22 + Math.max(0, c - 1) * 0.12 + boostExtra);
          session.audioIntensity = Math.max(session.audioIntensity, nextIntensity);
          session.lastComboTs = performance.now();
          syncAudioIntensity(session.audioIntensity);
        }
      },
      note(midiOrFreq, dur, wave) { KidsAudio.playNote(midiOrFreq, dur, wave); },

      clearHotspots() { session.hotspots.length = 0; },
      addHotspot(id, x, y, w, h, speakText, onClick, speakOnClick) {
        session.hotspots.push({ id, x, y, w, h, speakText, onClick, speakOnClick });
      },
      setHotspots(list) {
        session.hotspots = Array.isArray(list) ? list.slice() : [];
      },

      particles(x, y, color, count) {
        const colors = Array.isArray(color)
          ? color
          : [color || '#FACC15', '#FB7185', '#38BDF8', '#A78BFA', '#34D399', '#FB923C'];
        const shapes = ['circle', 'star', 'confetti', 'sparkle'];
        const n = count || 20;
        for (let i = 0; i < n; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 65 + Math.random() * 225;
          const life = 0.65 + Math.random() * 0.48;
          session.particles.push({
            x, y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 70,
            r: 4 + Math.random() * 6,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 10,
            shape: shapes[i % shapes.length],
            color: colors[i % colors.length],
            life,
            maxLife: life
          });
        }
      },

      popupText(x, y, text, color) {
        session.popups.push({
          x: Math.max(68, Math.min(LOGICAL_W - 68, x)),
          y: Math.max(40, Math.min(LOGICAL_H - 26, y)),
          text: String(text),
          color: color || '#FF6B6B',
          life: 1.0,
          maxLife: 1.0
        });
      },

      setTimeout(fn, ms) {
        const id = window.setTimeout(() => {
          if (!session.disposed && !session.ended) fn();
        }, ms);
        session.timers.push(id);
        return id;
      },

      setInterval(fn, ms) {
        const id = window.setInterval(() => {
          if (!session.disposed && !session.ended) fn();
        }, ms);
        session.intervals.push(id);
        return id;
      },

      enableDPad(mode) {
        dpadWrap.innerHTML = '';
        dpadWrap.classList.remove('hidden');
        dpadWrap.setAttribute('data-mode', mode === 'lr' || mode === 'lr_jump' ? mode : 'all');
        if (mountElements.stageWrap && mountElements.stageWrap.parentElement) {
          mountElements.stageWrap.parentElement.classList.add('has-dpad');
        }
        const buttons = [];
        if (mode === 'lr') {
          buttons.push({ label: '◀ 左移', key: 'ArrowLeft', speak: '往左移動' });
          buttons.push({ label: '右移 ▶', key: 'ArrowRight', speak: '往右移動' });
        } else if (mode === 'lr_jump') {
          buttons.push({ label: '◀ 左', key: 'ArrowLeft', speak: '往左' });
          buttons.push({ label: '右 ▶', key: 'ArrowRight', speak: '往右' });
          buttons.push({ label: '🚀 跳躍', key: ' ', speak: '跳起來' });
        } else {
          buttons.push({ label: '◀ 左', key: 'ArrowLeft', speak: '往左' });
          buttons.push({ label: '▲ 上', key: 'ArrowUp', speak: '往上' });
          buttons.push({ label: '▼ 下', key: 'ArrowDown', speak: '往下' });
          buttons.push({ label: '右 ▶', key: 'ArrowRight', speak: '往右' });
        }
        buttons.forEach(b => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'dpad-btn';
          btn.textContent = b.label;
          btn.setAttribute('data-speak', b.speak);
          btn.setAttribute('data-key', b.key === ' ' ? 'Space' : b.key);
          const press = (ev) => {
            ev.preventDefault();
            session.keys[b.key] = true;
            if (typeof session.onKeyDown === 'function') session.onKeyDown(b.key, ev);
          };
          const release = () => {
            session.keys[b.key] = false;
            if (typeof session.onKeyUp === 'function') session.onKeyUp(b.key);
          };
          btn.addEventListener('pointerdown', press);
          btn.addEventListener('pointerup', release);
          btn.addEventListener('pointercancel', release);
          btn.addEventListener('pointerleave', release);
          dpadWrap.appendChild(btn);
        });
      },

      onUpdate(fn) { session.onUpdate = fn; },
      onRender(fn) { session.onRender = fn; },
      onPointerDown(fn) { session.onPointerDown = fn; },
      onPointerMove(fn) { session.onPointerMove = fn; },
      onPointerUp(fn) { session.onPointerUp = fn; },
      onKeyDown(fn) { session.onKeyDown = fn; },
      onKeyUp(fn) { session.onKeyUp = fn; },
      onCleanup(fn) { session.onCleanup = fn; },

      winLevel(stars, score, customMessage) {
        if (session.ended || session.disposed) return;
        session.ended = true;
        session.isCelebrating = true;
        session.winCelebrationTime = 0;
        const earnedStars = Math.max(1, Math.min(3, Math.round(stars || 3)));
        KidsStorage.saveLevelWin(gameDef.id, lv, earnedStars, score || 0, totalLevels);
        KidsAudio.playSFX('win');
        syncAudioIntensity(0.85);
        this.flash('#FEF9C3', 0.24);

        // 多波慢動作流光彩紙與星光慶典（Wave 1 即時綻放 + Wave 2/3 接續升空）
        for (let i = 0; i < 4; i++) {
          spawnCelebrationWave(155 + i * 162, 195 + (i % 2) * 55, 22);
        }
        const wave2 = window.setTimeout(() => {
          if (session.disposed) return;
          spawnCelebrationWave(240, 145, 24);
          spawnCelebrationWave(560, 145, 24);
        }, 280);
        const wave3 = window.setTimeout(() => {
          if (session.disposed) return;
          spawnCelebrationWave(400, 120, 30);
          syncAudioIntensity(0.25);
        }, 620);
        session.timers.push(wave2, wave3);

        const praiseText = customMessage || KidsTTS.praise();
        if (customMessage) KidsTTS.speak(customMessage, { priority: 'high', pitch: 1.12 });

        const hasNext = lv < totalLevels;
        const starIcons = '⭐'.repeat(earnedStars) + '☆'.repeat(3 - earnedStars);

        modalWrap.classList.remove('hidden');
        modalWrap.innerHTML = `
          <div class="stage-modal win-modal">
            <div class="modal-badge">🎉 第 ${lv} 關挑戰成功！</div>
            <div class="modal-stars" data-speak="獲得 ${earnedStars} 顆星星">${starIcons}</div>
            <p class="modal-msg" data-speak="${praiseText}">${praiseText}</p>
            <div class="modal-actions">
              <button type="button" class="toy-btn btn-secondary" id="modalReplayBtn" data-speak="再玩一次這一關">🔄 再玩一次</button>
              ${hasNext
                ? `<button type="button" class="toy-btn btn-success btn-big" id="modalNextBtn" data-speak="進入第 ${lv + 1} 關">▶ 下一關（第 ${lv + 1} 關）</button>`
                : `<button type="button" class="toy-btn btn-gold btn-big" id="modalNextBtn" data-speak="太強了全部破關，再挑戰一次最後一關">🏆 全部破關！再玩一次</button>`
              }
              <button type="button" class="toy-btn btn-home" id="modalLobbyBtn" data-speak="回到遊戲大廳選其他遊戲">🏠 回遊戲大廳</button>
            </div>
          </div>
        `;

        modalWrap.querySelector('#modalReplayBtn').onclick = () => {
          KidsAudio.playSFX('click');
          launchGameSession(gameDef, lv, mountElements);
        };
        modalWrap.querySelector('#modalNextBtn').onclick = () => {
          KidsAudio.playSFX('click');
          launchGameSession(gameDef, hasNext ? lv + 1 : lv, mountElements);
        };
        modalWrap.querySelector('#modalLobbyBtn').onclick = () => {
          KidsAudio.playSFX('click');
          if (typeof mountElements.onBackLobby === 'function') mountElements.onBackLobby();
        };
        if (window.KidsCheer && typeof KidsCheer.onWin === 'function') {
          try { KidsCheer.onWin(modalWrap, earnedStars); } catch (_) {}
        }
      },

      loseLevel(reasonText) {
        if (session.ended || session.disposed) return;
        session.ended = true;
        KidsAudio.playSFX('lose');
        syncAudioIntensity(0.15);
        if (window.KidsCheer && typeof KidsCheer.onLose === 'function') {
          try { KidsCheer.onLose(); } catch (_) {}
        }
        const msg = reasonText || KidsTTS.encourage();
        if (reasonText) KidsTTS.speak(reasonText, { priority: 'high' });

        modalWrap.classList.remove('hidden');
        modalWrap.innerHTML = `
          <div class="stage-modal retry-modal">
            <div class="modal-badge">💪 加油加油！</div>
            <div class="modal-stars">🌈✨</div>
            <p class="modal-msg" data-speak="${msg}">${msg}</p>
            <div class="modal-actions">
              <button type="button" class="toy-btn btn-success btn-big" id="modalRetryNowBtn" data-speak="再挑戰一次">🔄 再挑戰一次</button>
              <button type="button" class="toy-btn btn-home" id="modalLobbyBtn2" data-speak="回到遊戲大廳">🏠 回遊戲大廳</button>
            </div>
          </div>
        `;

        modalWrap.querySelector('#modalRetryNowBtn').onclick = () => {
          KidsAudio.playSFX('click');
          launchGameSession(gameDef, lv, mountElements);
        };
        modalWrap.querySelector('#modalLobbyBtn2').onclick = () => {
          KidsAudio.playSFX('click');
          if (typeof mountElements.onBackLobby === 'function') mountElements.onBackLobby();
        };
      }
    };

    try {
      gameDef.setup(api);
    } catch (err) {
      console.error(`遊戲 [${gameDef.id}] 初始化錯誤：`, err);
    }

    if (window.KidsCheer && typeof KidsCheer.onSessionStart === 'function') {
      try {
        KidsCheer.onSessionStart({ gameDef, level: lv, api, mountElements });
      } catch (err) {
        console.error('鼓勵系統啟動錯誤：', err);
      }
    }

    function frame(now) {
      if (session.disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - session.lastFrame) / 1000));
      session.lastFrame = now;
      const elapsed = (now - session.startTime) / 1000;

      // 擊打頓幀（Hitstop）：僅在極短 0.02~0.04s 內微停遊戲邏輯更新，營造任天堂頂級打擊爽感
      if (session.hitstopTimer > 0) {
        session.hitstopTimer = Math.max(0, session.hitstopTimer - dt);
      } else if (!session.ended && typeof session.onUpdate === 'function') {
        try {
          session.onUpdate(dt, elapsed);
        } catch (err) {
          console.error(`遊戲 [${gameDef.id}] 更新錯誤：`, err);
        }
      }

      // 連擊靜止後柔和回降音樂熱血強度，保持動態配樂張力
      if (!session.ended && gameDef.id !== 'g101' && session.audioIntensity > 0.16 && now - session.lastComboTs > 2400) {
        session.audioIntensity = Math.max(0.15, session.audioIntensity - dt * 0.28);
        if (Math.abs(session.audioIntensity - session.lastAppliedIntensity) >= 0.03 || session.audioIntensity <= 0.155) {
          syncAudioIntensity(session.audioIntensity);
        }
      }

      // 確保每一幀擁有乾淨完整的 16:9 延伸柔和底色，即使自繪背景遊戲也絕不出現左右留白
      frameAutoSpeakRegions = [];
      let shakeX = 0;
      let shakeY = 0;
      if (session.shake > 0.08) {
        shakeX = (Math.random() - 0.5) * 2 * session.shake;
        shakeY = (Math.random() - 0.5) * 2 * session.shake;
        session.shake = Math.max(0, session.shake - dt * 24);
      } else {
        session.shake = 0;
      }
      ctx.setTransform(scale, 0, 0, scale, offsetX + shakeX * scale, shakeY * scale);
      KidsDraw.bg(ctx, 'sunny', elapsed);

      if (typeof session.onRender === 'function') {
        try {
          ctx.save();
          session.onRender(ctx, elapsed);
          ctx.restore();
        } catch (err) {
          console.error(`遊戲 [${gameDef.id}] 繪圖錯誤：`, err);
        }
      }

      // 過關慶祝柔和星光光暈與旋轉金芒（Celebration Starlight Halo）
      if (session.isCelebrating) {
        session.winCelebrationTime += dt;
        const ct = session.winCelebrationTime;
        const haloAlpha = Math.min(1, ct * 2.2) * (0.68 + 0.12 * Math.sin(ct * 3.0));
        ctx.save();
        ctx.translate(LOGICAL_W * 0.5, LOGICAL_H * 0.48);
        const aura = ctx.createRadialGradient(0, 0, 20, 0, 0, 360);
        aura.addColorStop(0, `rgba(254, 249, 195, ${(0.36 * haloAlpha).toFixed(3)})`);
        aura.addColorStop(0.55, `rgba(253, 224, 71, ${(0.14 * haloAlpha).toFixed(3)})`);
        aura.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, 360, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(ct * 0.32);
        ctx.fillStyle = `rgba(255, 251, 210, ${(0.14 * haloAlpha).toFixed(3)})`;
        for (let i = 0; i < 12; i++) {
          ctx.rotate(Math.PI / 6);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-18, -320);
          ctx.lineTo(18, -320);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 觸控星光波紋層
      for (let i = session.ripples.length - 1; i >= 0; i--) {
        const rp = session.ripples[i];
        rp.life -= dt;
        if (rp.life <= 0) {
          session.ripples.splice(i, 1);
          continue;
        }
        const prog = 1 - rp.life / (rp.maxLife || 0.34);
        const curR = Math.max(1, rp.r + (rp.maxR - rp.r) * prog);
        const alpha = Math.max(0, 1 - prog);
        ctx.save();
        ctx.globalAlpha = alpha * 0.72;
        ctx.strokeStyle = rp.color || '#FFFFFF';
        ctx.lineWidth = Math.max(1.2, 4 * alpha);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, curR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 多形狀彩紙與星芒粒子層（含一般爆裂粒子與過關慢動作流光彩紙帶）
      for (let i = session.particles.length - 1; i >= 0; i--) {
        const p = session.particles[i];
        if (p.slowMo) {
          const drag = Math.pow(0.28, dt);
          p.vx *= drag;
          p.vy = p.vy * Math.pow(0.45, dt) + 108 * dt;
          p.x += (p.vx + Math.sin(elapsed * 5.2 + (p.swayPhase || 0)) * 34) * dt;
          p.y += p.vy * dt;
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 360 * dt;
        }
        p.rot = (p.rot || 0) + (p.vrot || 0) * dt;
        p.life -= dt;
        if (p.life <= 0) {
          session.particles.splice(i, 1);
          continue;
        }
        const alpha = Math.max(0, Math.min(1, p.life / (p.maxLife || 0.8)));
        const pr = Math.max(1.2, p.r * (p.slowMo ? (0.65 + 0.35 * alpha) : (0.45 + 0.55 * alpha)));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        if (p.glow) {
          ctx.fillStyle = 'rgba(255,252,220,0.38)';
          ctx.beginPath();
          ctx.arc(0, 0, pr * 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color;
        if (p.shape === 'star') {
          KidsDraw.star(ctx, 0, 0, pr * 1.25, pr * 0.55, 5, p.color);
        } else if (p.shape === 'ribbon') {
          const flutter = 0.45 + 0.55 * Math.abs(Math.cos(elapsed * 7 + (p.swayPhase || 0)));
          ctx.fillRect(-pr * 1.45, -pr * 0.48 * flutter, pr * 2.9, Math.max(1.2, pr * 0.96 * flutter));
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.fillRect(-pr * 1.2, -pr * 0.38 * flutter, pr * 1.2, Math.max(0.8, pr * 0.32 * flutter));
        } else if (p.shape === 'confetti') {
          ctx.fillRect(-pr * 1.1, -pr * 0.52, pr * 2.2, pr * 1.04);
        } else if (p.shape === 'sparkle') {
          ctx.beginPath();
          ctx.moveTo(0, -pr * 1.3);
          ctx.lineTo(pr * 0.42, -pr * 0.42);
          ctx.lineTo(pr * 1.3, 0);
          ctx.lineTo(pr * 0.42, pr * 0.42);
          ctx.lineTo(0, pr * 1.3);
          ctx.lineTo(-pr * 0.42, pr * 0.42);
          ctx.lineTo(-pr * 1.3, 0);
          ctx.lineTo(-pr * 0.42, -pr * 0.42);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, pr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 果凍彈跳浮動得分／稱讚文字
      for (let i = session.popups.length - 1; i >= 0; i--) {
        const pop = session.popups[i];
        pop.y -= 44 * dt;
        pop.life -= dt;
        if (pop.life <= 0) {
          session.popups.splice(i, 1);
          continue;
        }
        const age = (pop.maxLife || 1.0) - pop.life;
        // 任天堂果凍回彈曲線：前 0.16 秒從 0.6 -> 1.18 -> 1.0
        const bounceScale = age < 0.10
          ? 0.62 + (age / 0.10) * 0.56
          : (age < 0.22 ? 1.18 - ((age - 0.10) / 0.12) * 0.18 : 1.0);
        ctx.save();
        ctx.globalAlpha = Math.min(1, pop.life * 1.45);
        ctx.translate(pop.x, pop.y);
        ctx.scale(bounceScale, bounceScale);
        KidsDraw.text(ctx, pop.text, 0, 0, 26, pop.color, 'center', '#FFFFFF', 5.5);
        ctx.restore();
      }

      // 全球爆款連擊徽章（連擊 >= 3 時於畫布右上彈出果凍連擊提示，不遮擋主操作區）
      if (session.comboBanner.life > 0 && session.comboBanner.count >= 3 && gameDef.id !== 'g101') {
        session.comboBanner.life = Math.max(0, session.comboBanner.life - dt);
        const cb = session.comboBanner;
        const cAge = cb.maxLife - cb.life;
        const cScale = cAge < 0.12 ? 0.85 + (cAge / 0.12) * 0.30 : (cAge < 0.24 ? 1.15 - ((cAge - 0.12) / 0.12) * 0.15 : 1.0);
        ctx.save();
        ctx.globalAlpha = Math.min(1, cb.life * 2.2);
        ctx.translate(718, 66);
        ctx.scale(cScale, cScale);
        if (cb.count >= 5) {
          KidsDraw.roundRect(ctx, -73, -24, 146, 48, 24, 'rgba(250,204,21,0.34)');
        }
        KidsDraw.roundRect(ctx, -68, -20, 136, 40, 20, cb.count >= 5 ? '#F59E0B' : '#FB923C', '#FFFFFF', 3);
        KidsDraw.roundRect(ctx, -60, -16, 120, 14, 7, 'rgba(255,255,255,0.28)');
        KidsDraw.text(ctx, `🔥 ${cb.count} 連擊！`, 0, 1, 19, '#FFFFFF', 'center', '#C2410C', 3.5);
        ctx.restore();
      }

      // 輕微電影閃光回饋層（Screen Flash）
      if (session.flash.alpha > 0.004) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.35, session.flash.alpha);
        ctx.fillStyle = session.flash.color || '#FFFFFF';
        ctx.fillRect(BG_LEFT, 0, BG_WIDTH, LOGICAL_H);
        ctx.restore();
        session.flash.alpha = Math.max(0, session.flash.alpha - dt * 1.65);
      }

      // 極淡電影暖柔光暗角（保持兒童明亮舒適，絕不壓暗主畫面）
      if (gameDef.id !== 'g101') {
        ctx.save();
        const vig = ctx.createRadialGradient(LOGICAL_W * 0.5, LOGICAL_H * 0.5, 290, LOGICAL_W * 0.5, LOGICAL_H * 0.5, 565);
        vig.addColorStop(0, 'rgba(255, 252, 240, 0)');
        vig.addColorStop(0.76, 'rgba(255, 250, 240, 0)');
        vig.addColorStop(1, 'rgba(74, 44, 42, 0.085)');
        ctx.fillStyle = vig;
        ctx.fillRect(BG_LEFT, 0, BG_WIDTH, LOGICAL_H);
        ctx.restore();
      }

      if (window.KidsCheer && typeof KidsCheer.onFrame === 'function') {
        try { KidsCheer.onFrame(dt, canvas, domLayer, session.ended); } catch (_) {}
      }

      session.rafId = requestAnimationFrame(frame);
    }

    session.rafId = requestAnimationFrame(frame);
    return {
      replay() { launchGameSession(gameDef, lv, mountElements); },
      switchLevel(targetLv) { launchGameSession(gameDef, targetLv, mountElements); },
      getCurrentPrompt() { return currentPrompt; }
    };
  }

  window.KidsEngine = {
    LOGICAL_W,
    LOGICAL_H,
    WIDE_TOTAL_W,
    MARGIN_X,
    launch: launchGameSession,
    stop: stopActiveSession
  };
})();
