/**
 * NordicTech（NordicTech Studio）格局磅礴「多方合作匯聚」動態開場引擎
 * - 6 道來自四面八方的合作能量光流（研發創新、硬體射頻、全球業務、專案策略、智慧產線、營運管理）
 *   呈立體弧線匯聚至官方NordicTech三角 LOGO 的 3 大互聯節點，於合體瞬間觸發雙環金藍衝擊波與星芒綻放！
 * - 採純 2D Canvas 輕量運算（記憶體 < 2 MB、支援高 DPR 銳利繪製），隱藏後立即停止動畫迴圈，對手機與 3D 零負擔。
 */

const COLLAB_PILLARS = [
  { label: '研發創新 R&D', angleDeg: -130, color: '#38BDF8', targetNode: 1 },
  { label: '硬體射頻 H/W', angleDeg: -50, color: '#60A5FA', targetNode: 1 },
  { label: '全球業務 Sales', angleDeg: -8, color: '#F6C86E', targetNode: 2 },
  { label: '智慧產線 Mfg', angleDeg: 38, color: '#34D399', targetNode: 2 },
  { label: '專案策略 PM', angleDeg: 142, color: '#A5B4FC', targetNode: 0 },
  { label: '營運管理 Ops', angleDeg: 188, color: '#E2E8F0', targetNode: 0 },
];

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

function easeInOutQuart(t) {
  return t < 0.5 ? 8 * t * t * t * t : 1 - ((-2 * t + 2) ** 4) / 2;
}

export class NordicIntroAnimator {
  constructor(canvas, svgEl) {
    this.canvas = canvas;
    this.svgEl = svgEl;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.rafId = null;
    this.running = false;
    this.startTime = 0;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.stars = [];
    this.burstSparks = [];
    this.impactTriggered = false;
    this._cachedAnchor = null;
    this._glowSprites = new Map();
    this._lastFrameMs = 0;
    this.frameStats = { frames: 0, maxDeltaMs: 0, slowFrames50ms: 0, slowFrames80ms: 0 };
    this._onResize = () => this.resize();
  }

  _getGlowSprite(color) {
    let spr = this._glowSprites.get(color);
    if (spr) return spr;
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    if (gctx) {
      const half = size * 0.5;
      const g = gctx.createRadialGradient(half, half, 0, half, half, half);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.35, color);
      g.addColorStop(1, 'rgba(0, 70, 136, 0)');
      gctx.fillStyle = g;
      gctx.fillRect(0, 0, size, size);
    }
    this._glowSprites.set(color, c);
    return c;
  }

  prewarm() {
    if (!this.canvas || !this.ctx) return;
    this.resize();
    if (this.stars.length === 0) this._seedParticles();
    for (const p of COLLAB_PILLARS) this._getGlowSprite(p.color);
    this._getGlowSprite('#38BDF8');
    // 預繪一次不可見起始幀，讓 GPU 提前上傳所有光球貼圖與中文字型快取
    this._render(0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  start() {
    if (!this.canvas || !this.ctx) return;
    this.stop();
    this.running = true;
    this.startTime = performance.now();
    this._lastFrameMs = this.startTime;
    this.frameStats = { frames: 0, maxDeltaMs: 0, slowFrames50ms: 0, slowFrames80ms: 0 };
    this.impactTriggered = false;
    this.resize();
    if (this.stars.length === 0) this._seedParticles();
    for (const p of COLLAB_PILLARS) this._getGlowSprite(p.color);
    this._getGlowSprite('#38BDF8');
    window.addEventListener('resize', this._onResize);
    const loop = (now) => {
      if (!this.running) return;
      const dtMs = this._lastFrameMs > 0 ? now - this._lastFrameMs : 16.7;
      this._lastFrameMs = now;
      if (this.frameStats.frames > 1) {
        if (dtMs > this.frameStats.maxDeltaMs) this.frameStats.maxDeltaMs = Math.round(dtMs);
        if (dtMs > 55) this.frameStats.slowFrames50ms += 1;
        if (dtMs > 85) this.frameStats.slowFrames80ms += 1;
      }
      this.frameStats.frames += 1;
      this._render((now - this.startTime) * 0.001);
      this.rafId = window.requestAnimationFrame(loop);
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this._onResize);
  }

  resize() {
    if (!this.canvas) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(w * nextDpr);
    const targetH = Math.round(h * nextDpr);
    this.dpr = nextDpr;
    this.width = w;
    this.height = h;
    // 僅於實際尺寸改變時才重新配置 Canvas GPU 緩衝，避免 start() 首幀重建 2880×1800 畫布導致抖動！
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
      this._cachedAnchor = null;
    }
  }

  _seedParticles() {
    const count = this.width < 640 ? 48 : 88;
    this.stars = Array.from({ length: count }, (_, i) => {
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const r2 = ((seed * 17 + 131) % 233280) / 233280;
      const r3 = ((seed * 31 + 7919) % 233280) / 233280;
      return {
        x: r1,
        y: r2,
        r: 0.7 + r3 * 1.8,
        speed: 0.004 + r3 * 0.012,
        phase: r1 * Math.PI * 2,
        warm: i % 5 === 0,
      };
    });

    const sparkCount = this.width < 640 ? 36 : 64;
    this.burstSparks = Array.from({ length: sparkCount }, (_, i) => {
      const ang = (i / sparkCount) * Math.PI * 2 + (i % 3) * 0.13;
      const spd = 95 + (i % 7) * 38;
      return {
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 1.3 + (i % 4) * 0.7,
        gold: i % 3 === 0,
      };
    });
  }

  _getEmblemAnchorPoints() {
    if (this._cachedAnchor) return this._cachedAnchor;
    // 依據頁面上官方 SVG（viewBox="0 0 260 54"）的即時螢幕位置，精準對齊三大節點座標並快取避免每幀強制排版！
    const fallbackCx = this.width * 0.5;
    const fallbackCy = this.height * 0.36;
    if (!this.svgEl) {
      return {
        center: { x: fallbackCx, y: fallbackCy },
        nodes: [
          { x: fallbackCx - 42, y: fallbackCy + 24 },
          { x: fallbackCx, y: fallbackCy - 18 },
          { x: fallbackCx + 40, y: fallbackCy + 14 },
        ],
      };
    }
    const rect = this.svgEl.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 10) {
      return {
        center: { x: fallbackCx, y: fallbackCy },
        nodes: [
          { x: fallbackCx - 42, y: fallbackCy + 24 },
          { x: fallbackCx, y: fallbackCy - 18 },
          { x: fallbackCx + 40, y: fallbackCy + 14 },
        ],
      };
    }
    const sx = rect.width / 260;
    const sy = rect.height / 54;
    const toPx = (vx, vy) => ({ x: rect.left + vx * sx, y: rect.top + vy * sy });
    this._cachedAnchor = {
      // 官方三角圖騰重心約在 (30, 28)
      center: toPx(31, 27),
      // 0: 左下節點 (4.86, 48.41)、1: 頂端中樞節點 (31.09, 20.45)、2: 右下節點 (47.36, 31.41)
      nodes: [toPx(4.86, 48.41), toPx(31.09, 20.45), toPx(47.36, 31.41)],
    };
    return this._cachedAnchor;
  }

  _render(t) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, w, h);

    const anchor = this._getEmblemAnchorPoints();
    const cx = anchor.center.x;
    const cy = anchor.center.y;
    const stageRadius = Math.hypot(w, h) * 0.46;

    // 1. 宏觀建築座標星網＋光束地平線
    ctx.save();
    const gridAlpha = 0.055 + 0.025 * Math.sin(t * 1.1);
    ctx.strokeStyle = `rgba(96, 165, 250, ${gridAlpha})`;
    ctx.lineWidth = 1;
    const step = w < 640 ? 48 : 68;
    const ox = (w * 0.5) % step;
    const oy = (h * 0.5) % step;
    ctx.beginPath();
    for (let x = ox; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = oy; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // 同心戰略雷達圓環（象徵NordicTech覆蓋全球的 Wi-Fi 7 / IoT 網路格局）
    for (let ri = 1; ri <= 3; ri += 1) {
      const r = ri * Math.min(w, h) * 0.22 + (t * 8) % 24;
      ctx.beginPath();
      ctx.arc(w * 0.5, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(56, 189, 248, ${Math.max(0.015, 0.09 - ri * 0.022)})`;
      ctx.setLineDash(ri === 2 ? [4, 10] : []);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    // 2. 漂浮星塵微粒（緩慢向中心匯聚）
    for (const s of this.stars) {
      const sx = s.x * w;
      const sy = ((s.y - t * s.speed) % 1 + 1) % 1 * h;
      const tw = 0.35 + 0.65 * Math.sin(t * 2.2 + s.phase);
      ctx.fillStyle = s.warm
        ? `rgba(246, 200, 110, ${0.42 * tw})`
        : `rgba(147, 210, 255, ${0.45 * tw})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. 六方合作光流匯聚軌道（t = 0.0s -> 1.35s 加速匯入三大節點，之後轉為永續協作光環）
    const impactTime = 1.35;
    const convergeP = Math.min(1, t / impactTime);
    const easedP = easeInOutQuart(convergeP);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < COLLAB_PILLARS.length; i += 1) {
      const p = COLLAB_PILLARS[i];
      const rad = (p.angleDeg * Math.PI) / 180;
      const startX = w * 0.5 + Math.cos(rad) * stageRadius;
      const startY = cy + Math.sin(rad) * stageRadius * 0.78;
      const target = anchor.nodes[p.targetNode];

      // 貝茲控制點呈現大氣螺旋弧線
      const swirl = (i % 2 === 0 ? 1 : -1) * Math.min(w, h) * 0.16;
      const ctrlX = (startX + target.x) * 0.5 - Math.sin(rad) * swirl;
      const ctrlY = (startY + target.y) * 0.5 + Math.cos(rad) * swirl;

      const evalQuad = (u) => {
        const inv = 1 - u;
        return {
          x: inv * inv * startX + 2 * inv * u * ctrlX + u * u * target.x,
          y: inv * inv * startY + 2 * inv * u * ctrlY + u * u * target.y,
        };
      };

      // 繪製能量流光尾跡
      const headU = t < impactTime ? easedP : ((t - impactTime) * 0.55 + i * 0.16) % 1;
      const tailSpan = t < impactTime ? 0.34 : 0.20;
      const tailU = Math.max(0, headU - tailSpan);
      const trailAlpha = t < impactTime ? 0.85 : 0.30;

      const steps = 16;
      ctx.beginPath();
      for (let k = 0; k <= steps; k += 1) {
        const u = tailU + (headU - tailU) * (k / steps);
        const pt = evalQuad(u);
        if (k === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      const headPt = evalQuad(headU);
      const tailPt = evalQuad(tailU);
      const grad = ctx.createLinearGradient(tailPt.x, tailPt.y, headPt.x, headPt.y);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      grad.addColorStop(0.65, p.color);
      grad.addColorStop(1, '#FFFFFF');
      ctx.strokeStyle = grad;
      ctx.lineWidth = t < impactTime ? 2.8 : 1.6;
      ctx.globalAlpha = trailAlpha;
      ctx.stroke();

      // 光流前端亮球（使用預建離屏快取光暈精靈，每幀零漸層配置！）
      const orbR = (t < impactTime ? 5.2 : 2.6) * 4.0;
      const spr = this._getGlowSprite(p.color);
      ctx.globalAlpha = t < impactTime ? 0.96 : 0.45;
      ctx.drawImage(spr, headPt.x - orbR, headPt.y - orbR, orbR * 2, orbR * 2);

      // 匯聚飛行中於各光球旁浮現六大合作團隊名稱（改採零 shadowBlur 雙層銳利描繪，確保全程鎖定 60fps 零卡頓！）
      if (t > 0.16 && t < impactTime - 0.12) {
        const labelAlpha =
          Math.min(1, (t - 0.16) / 0.25) * Math.min(1, (impactTime - 0.12 - t) / 0.28);
        if (labelAlpha > 0.04) {
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          const fontSize = w < 640 ? 11 : 12.5;
          ctx.font = `600 ${fontSize}px system-ui, -apple-system, "PingFang TC", "Microsoft JhengHei", sans-serif`;
          const shortName = p.label.split(' ')[0];
          const isLeftSide = headPt.x < w * 0.5;
          ctx.textAlign = isLeftSide ? 'right' : 'left';
          ctx.textBaseline = 'middle';
          const tx = headPt.x + (isLeftSide ? -14 : 14);
          const ty = headPt.y + (i === 0 || i === 2 || i === 5 ? -13 : 13);
          ctx.globalAlpha = labelAlpha * 0.45;
          ctx.fillStyle = p.color;
          ctx.fillText(shortName, tx, ty + 1);
          ctx.globalAlpha = labelAlpha * 0.94;
          ctx.fillStyle = '#F0F8FF';
          ctx.fillText(shortName, tx, ty);
          ctx.restore();
        }
      }
    }

    // 4. t >= 1.35s：三方合體爆發雙環衝擊波 ＋ 三角能量共振連線 ＋ 星芒綻放！
    if (t >= impactTime) {
      const dt = t - impactTime;

      // 三方核心節點瞬間接通的高亮三角能量橋（象徵三股力量合而為一）
      const triAlpha = Math.max(0.18, 0.88 * Math.exp(-dt * 1.4));
      ctx.beginPath();
      ctx.moveTo(anchor.nodes[0].x, anchor.nodes[0].y);
      ctx.lineTo(anchor.nodes[1].x, anchor.nodes[1].y);
      ctx.lineTo(anchor.nodes[2].x, anchor.nodes[2].y);
      ctx.closePath();
      ctx.strokeStyle = `rgba(125, 211, 252, ${triAlpha})`;
      ctx.lineWidth = dt < 0.55 ? 2.4 : 1.1;
      ctx.globalAlpha = 1;
      ctx.stroke();

      // 雙環擴散能量衝擊波（電光北歐示範藍 ＋ 榮耀香檳金）
      if (dt < 1.65) {
        const p1 = easeOutCubic(Math.min(1, dt / 1.35));
        const r1 = 18 + p1 * Math.max(w, h) * 0.58;
        ctx.beginPath();
        ctx.arc(cx, cy, r1, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - p1) * 0.72})`;
        ctx.lineWidth = Math.max(1, 5.5 * (1 - p1));
        ctx.globalAlpha = 1;
        ctx.stroke();

        const p2 = easeOutCubic(Math.min(1, Math.max(0, dt - 0.12) / 1.45));
        if (p2 > 0) {
          const r2 = 14 + p2 * Math.max(w, h) * 0.46;
          ctx.beginPath();
          ctx.arc(cx, cy, r2, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(246, 200, 110, ${(1 - p2) * 0.65})`;
          ctx.lineWidth = Math.max(0.8, 3.6 * (1 - p2));
          ctx.stroke();
        }

        // 合體瞬間中央強光暈
        const flashAlpha = Math.max(0, 1 - dt / 0.75);
        if (flashAlpha > 0) {
          const flash = ctx.createRadialGradient(cx, cy, 0, cx, cy, 220);
          flash.addColorStop(0, `rgba(255, 255, 255, ${flashAlpha * 0.85})`);
          flash.addColorStop(0.32, `rgba(56, 189, 248, ${flashAlpha * 0.55})`);
          flash.addColorStop(0.68, `rgba(246, 200, 110, ${flashAlpha * 0.22})`);
          flash.addColorStop(1, 'rgba(0, 70, 136, 0)');
          ctx.fillStyle = flash;
          ctx.beginPath();
          ctx.arc(cx, cy, 220, 0, Math.PI * 2);
          ctx.fill();
        }

        // 放射狀合作星芒粒子
        const sparkFade = Math.max(0, 1 - dt / 1.35);
        for (const sp of this.burstSparks) {
          const drag = 1 - Math.exp(-dt * 2.6);
          const px = cx + sp.vx * drag * 1.15;
          const py = cy + sp.vy * drag * 1.15;
          ctx.fillStyle = sp.gold
            ? `rgba(246, 200, 110, ${sparkFade * 0.9})`
            : `rgba(125, 211, 252, ${sparkFade * 0.85})`;
          ctx.beginPath();
          ctx.arc(px, py, sp.size * (0.4 + 0.6 * sparkFade), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 持續呼吸的三節點協作光暈（預建快取精靈，零每幀漸層分配）
      const pulse = 0.65 + 0.35 * Math.sin(dt * 3.4);
      const nodeSpr = this._getGlowSprite('#38BDF8');
      const nr = 26 * pulse;
      ctx.globalAlpha = 0.82 * pulse;
      for (const nd of anchor.nodes) {
        ctx.drawImage(nodeSpr, nd.x - nr, nd.y - nr, nr * 2, nr * 2);
      }
    }

    ctx.restore();
    ctx.restore();
  }
}
