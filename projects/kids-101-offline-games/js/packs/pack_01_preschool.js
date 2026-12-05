/**
 * 第 1 包：🎈 幼兒啟蒙樂園 (Games 001 - 010)
 * 適合幼稚園 3–6 歲與低年級，全程大圖示、滑鼠指到唸繁體中文、iPad 觸控最佳化、溫和無壓力闖關！
 */
(function () {
  const COLORS = [
    { name: '紅色', hex: '#EF4444', light: '#FCA5A5', dark: '#B91C1C' },
    { name: '黃色', hex: '#FACC15', light: '#FEF08A', dark: '#CA8A04' },
    { name: '藍色', hex: '#3B82F6', light: '#93C5FD', dark: '#1D4ED8' },
    { name: '綠色', hex: '#22C55E', light: '#86EFAC', dark: '#15803D' },
    { name: '紫色', hex: '#A855F7', light: '#D8B4FE', dark: '#7E22CE' },
    { name: '粉紅色', hex: '#EC4899', light: '#F9A8D4', dark: '#BE185D' },
    { name: '橘色', hex: '#F97316', light: '#FDBA74', dark: '#C2410C' }
  ];

  // ===========================================================================
  // 次世代手感與環境生命力共用微引擎（零外部依賴、完全向下相容測試環境）
  // ===========================================================================
  const PENTA_NOTES = [60, 62, 64, 67, 69, 72, 74, 76, 79, 84];

  function safeShake(api, power) {
    if (api && typeof api.shake === 'function') api.shake(power);
  }
  function safeHitstop(api, sec) {
    if (api && typeof api.hitstop === 'function') api.hitstop(sec);
  }
  function safeFlash(api, color, alpha) {
    if (api && typeof api.flash === 'function') api.flash(color, alpha);
  }
  function safeIntensity(val) {
    if (window.KidsAudio && typeof window.KidsAudio.setIntensity === 'function') {
      window.KidsAudio.setIntensity(Math.max(0, Math.min(1, val)));
    }
  }
  function playComboNote(api, stepIndex, dur) {
    if (api && typeof api.note === 'function') {
      const idx = Math.max(0, Math.floor(stepIndex)) % PENTA_NOTES.length;
      api.note(PENTA_NOTES[idx], dur || 0.14);
    }
  }

  // 安全熱區註冊（確保完全落於 800x500 畫布內，零越界警告）
  function addSafeHotspot(api, id, x, y, w, h, speakText, onClick, speakOnClick) {
    const x1 = Math.max(0, x);
    const y1 = Math.max(0, y);
    const x2 = Math.min(api.W, x + w);
    const y2 = Math.min(api.H, y + h);
    if (x2 - x1 >= 12 && y2 - y1 >= 12) {
      api.addHotspot(id, x1, y1, x2 - x1, y2 - y1, speakText, onClick, speakOnClick);
    }
  }

  // 更新並繪製擴散衝擊波光環
  function updateAndDrawRings(ctx, rings, dt) {
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      if (dt > 0) rg.life -= dt;
      if (rg.life <= 0) {
        rings.splice(i, 1);
        continue;
      }
      const p = 1 - rg.life / Math.max(0.01, rg.maxLife);
      const rad = Math.max(1, rg.r + (rg.maxR - rg.r) * (1 - Math.pow(1 - p, 2.2)));
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - p) * (rg.alpha || 0.85));
      ctx.strokeStyle = rg.color || '#FFFFFF';
      ctx.lineWidth = Math.max(1.2, (rg.lineWidth || 5) * (1 - p * 0.7));
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 環境生命力：翩翩飛舞的小彩蝶與高空滑翔雲雀
  function drawAmbientButterflies(ctx, elapsed, count) {
    const n = count || 2;
    const wingCols = ['#F472B6', '#FACC15', '#38BDF8', '#C084FC'];
    for (let i = 0; i < n; i++) {
      const bx = ((elapsed * (26 + i * 9) + i * 310) % 920) - 60;
      const by = 92 + i * 74 + Math.sin(elapsed * 2.4 + i * 2.1) * 26;
      const flap = Math.max(0.18, Math.abs(Math.sin(elapsed * 11 + i * 1.7)));
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.cos(elapsed * 2.4 + i * 2.1) * 0.22);
      ctx.fillStyle = wingCols[i % wingCols.length];
      ctx.beginPath();
      ctx.ellipse(-4, -3, Math.max(1, 6.5 * flap), 5, -0.35, 0, Math.PI * 2);
      ctx.ellipse(4, -3, Math.max(1, 6.5 * flap), 5, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.ellipse(-3, 3, Math.max(0.8, 4.2 * flap), 3.2, 0.3, 0, Math.PI * 2);
      ctx.ellipse(3, 3, Math.max(0.8, 4.2 * flap), 3.2, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4A2C2A';
      ctx.beginPath();
      ctx.ellipse(0, 0, 1.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawAmbientSkyBirds(ctx, elapsed) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const x = ((elapsed * (18 + i * 6) + i * 260) % 940) - 70;
      const y = 42 + i * 24 + Math.sin(elapsed * 1.5 + i) * 7;
      const wing = Math.sin(elapsed * 6.5 + i * 1.8) * 5;
      ctx.beginPath();
      ctx.moveTo(x - 10, y + wing);
      ctx.quadraticCurveTo(x - 4, y - 5, x, y);
      ctx.quadraticCurveTo(x + 4, y - 5, x + 10, y + wing);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawAmbientSparkles(ctx, elapsed, count, color) {
    const n = count || 10;
    ctx.save();
    for (let i = 0; i < n; i++) {
      const sx = ((i * 97 + elapsed * (8 + (i % 3) * 4)) % 880) - 40;
      const sy = 56 + ((i * 61) % 360) + Math.sin(elapsed * 1.8 + i) * 14;
      const tw = 0.25 + 0.55 * Math.abs(Math.sin(elapsed * 2.5 + i * 1.3));
      const r = Math.max(1.2, 2.2 + (i % 3) * 1.3);
      ctx.globalAlpha = tw;
      ctx.fillStyle = color || '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 勝利旋轉光芒背景（用於答對或揭曉瞬間）
  function drawSunburst(ctx, cx, cy, r, elapsed, color) {
    const rad = Math.max(8, r);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(elapsed * 1.4);
    ctx.fillStyle = color || 'rgba(250, 204, 21, 0.26)';
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI * 2) / 10;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, rad, a, a + Math.PI / 16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // ===========================================================================
  // 共用精緻向量卡通繪圖輔助函式（100% 零破圖、支援 16:9 寬畫面與 iPad Safari）
  // ===========================================================================

  // 繪製草地上的微笑五瓣小花朵
  function drawMeadowFlower(ctx, x, y, scale, petalColor, elapsed) {
    const s = scale || 1;
    const sway = Math.sin((elapsed || 0) * 2.2 + x * 0.05) * 3 * s;
    ctx.save();
    // 翠綠花莖與小葉片
    ctx.strokeStyle = '#16A34A';
    ctx.lineWidth = 3.2 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y + 18 * s);
    ctx.quadraticCurveTo(x + sway * 0.5, y + 8 * s, x + sway, y);
    ctx.stroke();

    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.ellipse(x - 5 * s + sway * 0.4, y + 10 * s, 6 * s, 3 * s, -0.4, 0, Math.PI * 2);
    ctx.ellipse(x + 5 * s + sway * 0.4, y + 11 * s, 6 * s, 3 * s, 0.4, 0, Math.PI * 2);
    ctx.fill();

    // 五片圓潤花瓣
    ctx.translate(x + sway, y);
    ctx.fillStyle = petalColor || '#FB7185';
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 7.5 * s, Math.sin(a) * 7.5 * s, 5.5 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    // 金黃花蕊與迷你笑臉
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();
    ctx.restore();
  }

  // 手繪立體呆萌泥巴石頭球（完全取代高風險 Unicode 13+ 石頭字元）
  function drawCuteMudStone(ctx, api, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);

    // 不規則圓潤立體石頭輪廓
    ctx.beginPath();
    ctx.moveTo(-r * 0.84, r * 0.28);
    ctx.quadraticCurveTo(-r * 0.92, -r * 0.48, -r * 0.24, -r * 0.78);
    ctx.quadraticCurveTo(r * 0.48, -r * 0.88, r * 0.84, -r * 0.22);
    ctx.quadraticCurveTo(r * 0.94, r * 0.52, r * 0.28, r * 0.78);
    ctx.quadraticCurveTo(-r * 0.56, r * 0.84, -r * 0.84, r * 0.28);
    ctx.closePath();

    const g = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#A8A29E');
    g.addColorStop(0.55, '#78716C');
    g.addColorStop(1, '#57534E');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#44403C';
    ctx.stroke();

    // 石頭高光與泥巴斑點
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.25, -r * 0.42, r * 0.28, r * 0.13, -0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(68,64,60,0.45)';
    ctx.beginPath();
    ctx.arc(r * 0.44, -r * 0.25, r * 0.11, 0, Math.PI * 2);
    ctx.arc(-r * 0.48, r * 0.32, r * 0.09, 0, Math.PI * 2);
    ctx.fill();

    // 呆萌小表情
    api.draw.cuteFace(ctx, 0, r * 0.08, r * 0.65, 'surprised');
    ctx.restore();
  }

  // 手繪木製料理台、左下水果竹籃與右下加油小廚師（供 #003 豐富背景）
  function drawChefKitchenBackdrop(ctx, api, elapsed, cheerTimer) {
    // 左右延伸原木邊柱與頂部紅白野餐格紋布簾
    ctx.save();
    ctx.fillStyle = '#D97706';
    ctx.fillRect(-55, 0, 26, api.H);
    ctx.fillRect(api.W + 29, 0, 26, api.H);

    // 頂部波浪野餐巾裝飾邊
    for (let i = -1; i < 18; i++) {
      const bx = i * 52;
      ctx.fillStyle = i % 2 === 0 ? '#FCA5A5' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(bx + 26, 4, 27, 0, Math.PI);
      ctx.fill();
    }

    // 底部厚實原木料理台面
    const deskY = 444;
    const dg = ctx.createLinearGradient(0, deskY, 0, api.H);
    dg.addColorStop(0, '#F59E0B');
    dg.addColorStop(0.25, '#D97706');
    dg.addColorStop(1, '#92400E');
    ctx.fillStyle = dg;
    ctx.fillRect(-60, deskY, api.W + 120, api.H - deskY);
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(-60, deskY, api.W + 120, 6);

    // 料理台鉚釘細節
    [30, 220, 400, 580, 770].forEach(nx => {
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.arc(nx, 474, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // 左下角：豐盛編織水果籃插畫
    ctx.save();
    ctx.translate(68, 434);
    // 籃內繽紛水果（蘋果、橘子、香蕉）
    api.draw.glossyBall(ctx, -20, -16, 17, '#EF4444', '#FFFFFF');
    api.draw.glossyBall(ctx, 16, -15, 16, '#F97316', '#FFFFFF');
    api.draw.glossyBall(ctx, -2, -24, 17, '#22C55E', '#FFFFFF');
    // 綠葉點綴
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.ellipse(-20, -34, 6, 3, -0.4, 0, Math.PI * 2);
    ctx.ellipse(18, -32, 6, 3, 0.4, 0, Math.PI * 2);
    ctx.fill();
    // 竹編籃身
    ctx.beginPath();
    ctx.moveTo(-44, -8);
    ctx.lineTo(44, -8);
    ctx.lineTo(32, 24);
    ctx.lineTo(-32, 24);
    ctx.closePath();
    ctx.fillStyle = '#D97706';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#78350F';
    ctx.stroke();
    // 籃網斜紋與籃口邊條
    ctx.strokeStyle = 'rgba(254,243,199,0.55)';
    ctx.lineWidth = 2;
    for (let k = -24; k <= 24; k += 16) {
      ctx.beginPath();
      ctx.moveTo(k - 6, -6);
      ctx.lineTo(k + 6, 22);
      ctx.stroke();
    }
    api.draw.roundRect(ctx, -48, -13, 96, 11, 5, '#F59E0B', '#78350F', 2.5);
    ctx.restore();

    // 右下角：戴著高廚師帽加油打氣的可愛小廚師角色
    ctx.save();
    const isCheering = (cheerTimer || 0) > 0;
    const bounce = isCheering ? Math.abs(Math.sin(elapsed * 16)) * 10 : Math.sin(elapsed * 3.2) * 3;
    ctx.translate(734, 424 - bounce);

    // 廚師白袍身體與紅領巾
    api.draw.roundRect(ctx, -26, 6, 52, 36, 14, '#FFFFFF', '#CBD5E1', 2.5);
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.moveTo(-14, 8);
    ctx.lineTo(14, 8);
    ctx.lineTo(0, 24);
    ctx.closePath();
    ctx.fill();

    // 揮動的小木湯匙手
    ctx.save();
    ctx.translate(-28, 14);
    ctx.rotate(isCheering ? Math.sin(elapsed * 18) * 0.45 - 0.5 : Math.sin(elapsed * 4) * 0.2 - 0.3);
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-14, -22);
    ctx.stroke();
    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.ellipse(-16, -26, 7, 9, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 圓潤臉蛋與可愛五官
    ctx.fillStyle = '#FDE68A';
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -12, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    api.draw.cuteFace(ctx, 0, -10, 21, isCheering ? 'excited' : 'happy');

    // 蓬鬆雲朵高廚師帽
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-13, -38, 12, 0, Math.PI * 2);
    ctx.arc(13, -38, 12, 0, Math.PI * 2);
    ctx.arc(0, -44, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    api.draw.roundRect(ctx, -20, -34, 40, 11, 4, '#FFFFFF', '#CBD5E1', 2);
    ctx.restore();

    ctx.restore();
  }

  // 手繪立體卡通黃色橡皮小鴨（供 #005）
  function drawRubberDuck(ctx, x, y, scale, tilt) {
    const s = scale || 1;
    ctx.save();
    ctx.translate(x, y);
    if (tilt) ctx.rotate(tilt);
    ctx.scale(s, s);

    // 水面柔和倒影光圈
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 26, 38, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // 圓滾滾金黃鴨身與翹尾巴
    const bg = ctx.createRadialGradient(-8, 2, 4, 0, 8, 34);
    bg.addColorStop(0, '#FEF08A');
    bg.addColorStop(0.55, '#FACC15');
    bg.addColorStop(1, '#EAB308');
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-26, 6);
    ctx.quadraticCurveTo(-36, -6, -28, -10);
    ctx.quadraticCurveTo(-18, -4, -12, -2);
    ctx.quadraticCurveTo(22, -4, 28, 10);
    ctx.quadraticCurveTo(28, 26, 0, 26);
    ctx.quadraticCurveTo(-26, 26, -26, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 立體小翅膀
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.ellipse(-4, 11, 13, 8, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 圓圓鴨頭
    const hg = ctx.createRadialGradient(8, -22, 3, 12, -16, 20);
    hg.addColorStop(0, '#FEF9C3');
    hg.addColorStop(0.6, '#FACC15');
    hg.addColorStop(1, '#EAB308');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(12, -16, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 橘紅可愛扁嘴巴
    ctx.fillStyle = '#F97316';
    ctx.strokeStyle = '#C2410C';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(30, -14, 9, 5.5, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 閃亮大眼睛與粉紅腮紅
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(17, -19, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(15.8, -20.2, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(251,113,133,0.6)';
    ctx.beginPath();
    ctx.ellipse(12, -11, 4.5, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // 跨平台 iPad Safari 100% 相容剪影渲染器（不依賴易失效的 ctx.filter）
  let silhouetteCanvas = null;
  let silhouetteCtx = null;
  function drawSilhouette(ctx, api, emoji, x, y, size) {
    if (typeof document !== 'undefined') {
      if (!silhouetteCanvas) {
        silhouetteCanvas = document.createElement('canvas');
        silhouetteCanvas.width = 128;
        silhouetteCanvas.height = 128;
        silhouetteCtx = silhouetteCanvas.getContext ? silhouetteCanvas.getContext('2d') : null;
      }
      if (silhouetteCtx && typeof ctx.drawImage === 'function') {
        silhouetteCtx.save();
        silhouetteCtx.clearRect(0, 0, 128, 128);
        silhouetteCtx.globalCompositeOperation = 'source-over';
        api.draw.emoji(silhouetteCtx, emoji, 64, 64, 82);
        silhouetteCtx.globalCompositeOperation = 'source-in';
        silhouetteCtx.fillStyle = '#1E293B';
        silhouetteCtx.fillRect(0, 0, 128, 128);
        silhouetteCtx.restore();
        const drawSz = size * 1.56;
        ctx.drawImage(silhouetteCanvas, x - drawSz * 0.5, y - drawSz * 0.5, drawSz, drawSz);
        return;
      }
    }
    api.draw.emoji(ctx, emoji, x, y, size);
  }

  // 手繪躲貓貓 6 款精緻遮蔽物（完全不使用任何高風險 Unicode 13+ 字元！）
  function drawPeekCover(ctx, api, kind, x, y, r, angle) {
    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    switch (kind) {
      case 'gift': {
        api.draw.roundRect(ctx, -r * 0.78, -r * 0.55, r * 1.56, r * 1.32, 10, '#FB7185', '#BE185D', 3);
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(-r * 0.16, -r * 0.55, r * 0.32, r * 1.32);
        api.draw.roundRect(ctx, -r * 0.86, -r * 0.68, r * 1.72, r * 0.32, 8, '#F43F5E', '#BE185D', 3);
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(-r * 0.18, -r * 0.68, r * 0.36, r * 0.32);
        // 頂部蝴蝶結
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(-r * 0.24, -r * 0.82, r * 0.22, r * 0.14, -0.4, 0, Math.PI * 2);
        ctx.ellipse(r * 0.24, -r * 0.82, r * 0.22, r * 0.14, 0.4, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'bush': {
        ctx.fillStyle = '#16A34A';
        ctx.beginPath();
        ctx.arc(-r * 0.44, r * 0.18, r * 0.48, 0, Math.PI * 2);
        ctx.arc(r * 0.44, r * 0.18, r * 0.48, 0, Math.PI * 2);
        ctx.arc(0, -r * 0.22, r * 0.58, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4ADE80';
        ctx.beginPath();
        ctx.arc(-r * 0.32, r * 0.12, r * 0.36, 0, Math.PI * 2);
        ctx.arc(r * 0.32, r * 0.12, r * 0.36, 0, Math.PI * 2);
        ctx.arc(0, -r * 0.24, r * 0.44, 0, Math.PI * 2);
        ctx.fill();
        // 小紅果實點綴
        ctx.fillStyle = '#EF4444';
        [[-0.28, -0.1], [0.25, -0.18], [0.05, 0.2]].forEach(([fx, fy]) => {
          ctx.beginPath();
          ctx.arc(r * fx, r * fy, 4.5, 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      }
      case 'tent': {
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.85);
        ctx.lineTo(r * 0.9, r * 0.72);
        ctx.lineTo(-r * 0.9, r * 0.72);
        ctx.closePath();
        ctx.fillStyle = '#F59E0B';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#92400E';
        ctx.stroke();
        // 帳篷門簾
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.1);
        ctx.lineTo(r * 0.34, r * 0.72);
        ctx.lineTo(-r * 0.34, r * 0.72);
        ctx.closePath();
        ctx.fillStyle = '#78350F';
        ctx.fill();
        // 小旗子
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.85);
        ctx.lineTo(r * 0.35, -r * 0.72);
        ctx.lineTo(0, -r * 0.58);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'box': {
        api.draw.roundRect(ctx, -r * 0.78, -r * 0.48, r * 1.56, r * 1.25, 8, '#D97706', '#78350F', 3);
        ctx.fillStyle = '#FBBF24';
        ctx.fillRect(-r * 0.78, -r * 0.48, r * 1.56, r * 0.26);
        ctx.strokeStyle = '#FEF3C7';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.48);
        ctx.lineTo(0, r * 0.15);
        ctx.stroke();
        api.draw.cuteFace(ctx, 0, r * 0.35, r * 0.45, 'happy');
        break;
      }
      case 'sofa': {
        api.draw.roundRect(ctx, -r * 0.72, -r * 0.58, r * 1.44, r * 0.92, 16, '#A855F7', '#6B21A8', 3);
        api.draw.roundRect(ctx, -r * 0.92, -r * 0.15, r * 0.36, r * 0.82, 12, '#C084FC', '#6B21A8', 2.5);
        api.draw.roundRect(ctx, r * 0.56, -r * 0.15, r * 0.36, r * 0.82, 12, '#C084FC', '#6B21A8', 2.5);
        api.draw.roundRect(ctx, -r * 0.65, r * 0.12, r * 1.3, r * 0.55, 10, '#E9D5FF', '#6B21A8', 2.5);
        break;
      }
      case 'bucket':
      default: {
        // 手繪彩色玩具小水桶
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, -r * 0.28, r * 0.58, Math.PI, 0);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-r * 0.68, -r * 0.32);
        ctx.lineTo(r * 0.68, -r * 0.32);
        ctx.lineTo(r * 0.5, r * 0.74);
        ctx.lineTo(-r * 0.5, r * 0.74);
        ctx.closePath();
        ctx.fillStyle = '#38BDF8';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#0284C7';
        ctx.stroke();

        api.draw.roundRect(ctx, -r * 0.76, -r * 0.44, r * 1.52, r * 0.24, 9, '#FACC15', '#CA8A04', 2.5);
        api.draw.star(ctx, 0, r * 0.22, r * 0.28, r * 0.13, 5, '#FEF08A', '#CA8A04');
        break;
      }
    }
    ctx.restore();
  }

  // ===========================================================================
  // 001 彩色氣球砰砰樂
  // ===========================================================================
  registerGame({
    id: 'g001',
    num: 1,
    title: '彩色氣球砰砰樂',
    category: 'preschool',
    ages: ['3-6', '7-8'],
    ageLabel: '幼稚園 3–6歲',
    sourceTag: 'YouTube Kids 爆款',
    icon: '🎈',
    bgmTrack: 0,
    rulesText: '聽語音提示，點破指定顏色的漂亮氣球！',
    setup(api) {
      const lv = api.level;
      const freeMode = lv <= 2; // 前 2 關點任何氣球都得分並唸顏色，第 3 關起指定顏色！
      const goal = 5 + lv * 2;
      let score = 0;
      let won = false;
      let combo = 0;
      let comboTimer = 0;
      let badgePop = 1.0;
      let targetColor = COLORS[Math.floor(Math.random() * Math.min(COLORS.length, 3 + lv))];
      const balloons = [];
      const popRings = [];
      const ribbons = [];
      let spawnTimer = 0;
      let lastDt = 0.016;

      function updateGoalPrompt(speakIt) {
        api.setScore(score, `目標 ${goal} 顆`);
        if (freeMode) {
          api.setPrompt('點點看飄起來的彩色笑臉氣球，聽聽看是什麼顏色！', speakIt);
        } else {
          api.setPrompt(`請幫我點破「${targetColor.name}」的氣球喔！`, speakIt);
        }
      }

      function spawnBalloon(forceTarget) {
        const pool = COLORS.slice(0, Math.min(COLORS.length, 3 + lv));
        const hasTargetOnStage = balloons.some(b => b.color.name === targetColor.name);
        const c = (!freeMode && (forceTarget || !hasTargetOnStage || Math.random() < 0.5))
          ? targetColor
          : pool[Math.floor(Math.random() * pool.length)];
        const r = Math.max(35, 48 - lv);
        balloons.push({
          id: 'b_' + Math.random().toString(36).slice(2),
          x: 75 + Math.random() * (api.W - 150),
          y: api.H + r + 12,
          r,
          vy: 50 + lv * 9 + Math.random() * 26,
          wobble: Math.random() * Math.PI * 2,
          mood: Math.random() < 0.25 ? 'wink' : 'happy',
          color: c,
          boing: 0,
          vxPush: 0,
          spawnScale: 0.2
        });
      }

      for (let i = 0; i < 6; i++) {
        spawnBalloon(i === 0);
        balloons[i].y = 135 + i * 62;
        balloons[i].spawnScale = 1;
      }
      updateGoalPrompt(true);

      api.onUpdate((dt, elapsed) => {
        lastDt = dt;
        if (won) return;
        if (badgePop > 0) badgePop = Math.max(0, badgePop - dt * 2.8);
        if (comboTimer > 0) {
          comboTimer -= dt;
          if (comboTimer <= 0) {
            combo = 0;
            safeIntensity(0.25);
          }
        }
        spawnTimer -= dt;
        if (spawnTimer <= 0 && balloons.length < 11) {
          spawnBalloon(false);
          spawnTimer = Math.max(0.42, 0.92 - lv * 0.04);
        }

        // 更新飛散緞帶碎紙
        for (let i = ribbons.length - 1; i >= 0; i--) {
          const rb = ribbons[i];
          rb.x += rb.vx * dt;
          rb.y += rb.vy * dt;
          rb.vy += 240 * dt;
          rb.rot += rb.vrot * dt;
          rb.life -= dt;
          if (rb.life <= 0) ribbons.splice(i, 1);
        }

        api.clearHotspots();
        for (let i = balloons.length - 1; i >= 0; i--) {
          const b = balloons[i];
          b.y -= b.vy * dt;
          b.x += (Math.sin(elapsed * 2.2 + b.wobble) * 22 + b.vxPush) * dt;
          b.vxPush *= Math.pow(0.08, dt);
          if (b.x < b.r + 16) b.x = b.r + 16;
          if (b.x > api.W - b.r - 16) b.x = api.W - b.r - 16;
          if (b.boing > 0) b.boing = Math.max(0, b.boing - dt * 2.6);
          if (b.spawnScale < 1) b.spawnScale = Math.min(1, b.spawnScale + dt * 4.5);
          if (b.y < -b.r - 40) {
            balloons.splice(i, 1);
            continue;
          }
          addSafeHotspot(api, b.id, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2.2, `${b.color.name}氣球`, null, false);
        }
      });

      api.onPointerDown((px, py) => {
        if (won) return;
        for (let i = balloons.length - 1; i >= 0; i--) {
          const b = balloons[i];
          const dx = px - b.x;
          const dy = py - b.y;
          if (dx * dx + dy * dy <= (b.r + 14) * (b.r + 14)) {
            if (freeMode || b.color.name === targetColor.name) {
              balloons.splice(i, 1);
              score++;
              combo++;
              comboTimer = 2.4;
              safeIntensity(Math.min(1, 0.35 + combo * 0.14));
              api.sfx('pop');
              playComboNote(api, combo - 1, 0.14);
              if (combo >= 3) {
                api.sfx('star');
                safeFlash(api, b.color.light, 0.16);
                safeHitstop(api, 0.02);
                safeShake(api, 2.2);
              }
              popRings.push({ x: b.x, y: b.y, r: b.r * 0.5, maxR: b.r * 2.4, color: b.color.hex, life: 0.36, maxLife: 0.36, lineWidth: 6 });
              popRings.push({ x: b.x, y: b.y, r: b.r * 0.25, maxR: b.r * 1.7, color: '#FFFFFF', life: 0.28, maxLife: 0.28, lineWidth: 3.5 });
              for (let k = 0; k < 6; k++) {
                const ang = (k / 6) * Math.PI * 2 + Math.random() * 0.4;
                ribbons.push({
                  x: b.x, y: b.y,
                  vx: Math.cos(ang) * (95 + Math.random() * 85),
                  vy: Math.sin(ang) * (95 + Math.random() * 65) - 70,
                  rot: Math.random() * 6.28,
                  vrot: (Math.random() - 0.5) * 14,
                  color: k % 2 === 0 ? b.color.hex : '#FEF08A',
                  life: 0.65,
                  maxLife: 0.65
                });
              }
              api.particles(b.x, b.y, [b.color.hex, b.color.light, '#FFFFFF', '#FEF08A'], combo >= 3 ? 30 : 22);
              api.popupText(b.x, b.y, combo >= 3 ? `✨ ${b.color.name} ${combo}連擊！` : `${b.color.name} +1`, b.color.hex);
              api.speak(`${b.color.name}！好棒！`);
              api.setScore(score, `目標 ${goal} 顆`);

              if (score >= goal) {
                won = true;
                safeFlash(api, '#FEF08A', 0.22);
                api.winLevel(3, score * 10);
                return;
              }
              if (!freeMode && score % 3 === 0) {
                const pool = COLORS.slice(0, Math.min(COLORS.length, 3 + lv));
                targetColor = pool[Math.floor(Math.random() * pool.length)];
                badgePop = 1.0;
                if (!balloons.some(item => item.color.name === targetColor.name)) {
                  spawnBalloon(true);
                  balloons[balloons.length - 1].y = api.H - 40;
                }
                updateGoalPrompt(false);
                api.setTimeout(() => api.speak(`接下來請幫我找${targetColor.name}的氣球喔！`), 650);
              }
            } else {
              combo = 0;
              b.boing = 1.0;
              b.vxPush = (b.x < px ? -1 : 1) * 130;
              api.sfx('bounce');
              popRings.push({ x: b.x, y: b.y, r: b.r * 0.8, maxR: b.r * 1.45, color: '#FFFFFF', life: 0.24, maxLife: 0.24, lineWidth: 3 });
              api.popupText(b.x, b.y - 20, `這是${b.color.name}喔`, '#475569');
              api.speak(`這是${b.color.name}，我們要找的是${targetColor.name}喔！`);
            }
            break;
          }
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'sunny', elapsed);
        drawAmbientSkyBirds(ctx, elapsed);
        drawAmbientSparkles(ctx, elapsed, 8, '#FEF9C3');
        drawAmbientButterflies(ctx, elapsed, 2);

        // 草地微笑小花點綴
        drawMeadowFlower(ctx, 72, 456, 1.0, '#FB7185', elapsed);
        drawMeadowFlower(ctx, 215, 468, 0.85, '#FACC15', elapsed);
        drawMeadowFlower(ctx, 610, 464, 0.95, '#C084FC', elapsed);
        drawMeadowFlower(ctx, 738, 454, 1.05, '#FB7185', elapsed);

        if (!freeMode) {
          const bpScale = 1 + Math.sin(badgePop * Math.PI) * 0.14;
          ctx.save();
          ctx.translate(400, 39);
          ctx.scale(bpScale, bpScale);
          api.draw.roundRect(ctx, -134, -22, 268, 50, 25, 'rgba(0,0,0,0.12)');
          api.draw.roundRect(ctx, -134, -25, 268, 50, 25, 'rgba(255,255,255,0.96)', targetColor.hex, 4);
          api.draw.glossyBall(ctx, -96, 0, 16, targetColor.hex, '#FFFFFF');
          api.draw.text(ctx, `目標：${targetColor.name}`, 18, 1, 22, '#1E293B');
          ctx.restore();
        }

        balloons.forEach(b => {
          const isMatchTarget = !freeMode && b.color.name === targetColor.name;
          const swing = Math.sin(elapsed * 3.5 + b.wobble) * 5;
          const tilt = Math.sin(elapsed * 2.4 + b.wobble) * 0.08 + (b.boing > 0 ? Math.sin(b.boing * 22) * 0.25 * b.boing : 0);
          const breathe = Math.sin(elapsed * 4.2 + b.wobble) * 0.04;
          const boingWave = b.boing > 0 ? Math.sin(b.boing * 26) * 0.18 * b.boing : 0;
          const sx = Math.max(0.2, (0.95 + breathe + boingWave) * b.spawnScale);
          const sy = Math.max(0.2, (1.05 - breathe - boingWave) * b.spawnScale);

          // 底部草地柔和投影（氣球愈接近草地投影愈明顯）
          if (b.y > 260) {
            const shAlpha = Math.max(0.03, Math.min(0.18, (b.y - 260) / 1400));
            ctx.save();
            ctx.fillStyle = `rgba(15, 23, 42, ${shAlpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(b.x, 476, Math.max(8, b.r * 0.65), 7, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 柔和升空星點尾流
          ctx.save();
          ctx.globalAlpha = 0.38;
          ctx.fillStyle = b.color.light;
          ctx.beginPath();
          ctx.arc(b.x + swing * 0.6, b.y + b.r * 1.48, Math.max(2, 3.5 + Math.sin(elapsed * 6 + b.wobble)), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 指定目標色柔和呼吸光環（溫柔引導幼童視線）
          if (isMatchTarget) {
            const haloR = Math.max(10, b.r * (1.14 + Math.sin(elapsed * 5 + b.wobble) * 0.06));
            ctx.save();
            ctx.globalAlpha = 0.35 + Math.sin(elapsed * 5 + b.wobble) * 0.15;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(b.x, b.y, haloR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // 飄動棉線
          ctx.save();
          ctx.strokeStyle = 'rgba(255,255,255,0.88)';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(b.x, b.y + b.r * 1.04);
          ctx.quadraticCurveTo(b.x + 10 + swing, b.y + b.r + 22, b.x - 4 + swing, b.y + b.r + 42);
          ctx.stroke();

          // 立體吹嘴小三角與蝴蝶結緞帶
          ctx.fillStyle = b.color.hex;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(b.x, b.y + b.r * 0.95);
          ctx.lineTo(b.x - 8, b.y + b.r * 1.13);
          ctx.lineTo(b.x + 8, b.y + b.r * 1.13);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // 精緻小蝴蝶結
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.ellipse(b.x - 7, b.y + b.r * 1.08, 6, 3.5, -0.3, 0, Math.PI * 2);
          ctx.ellipse(b.x + 7, b.y + b.r * 1.08, 6, 3.5, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 氣球立體水滴圓潤本體＋呼吸果凍縮放＋搖擺
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(tilt);
          ctx.scale(sx, sy);
          api.draw.glossyBall(ctx, 0, 0, b.r, b.color.hex, '#FFFFFF');
          // 次表面柔和反光月牙
          ctx.fillStyle = 'rgba(255,255,255,0.78)';
          ctx.beginPath();
          ctx.arc(-b.r * 0.12, -b.r * 0.52, Math.max(1, b.r * 0.08), 0, Math.PI * 2);
          ctx.fill();
          // 超萌大眼睛微笑臉蛋
          api.draw.cuteFace(ctx, 0, 3, b.r * 0.62, b.boing > 0.15 ? 'surprised' : b.mood);
          ctx.restore();
        });

        // 飛舞彩帶碎片與爆裂衝擊波光環
        ribbons.forEach(rb => {
          ctx.save();
          ctx.globalAlpha = Math.max(0, rb.life / rb.maxLife);
          ctx.translate(rb.x, rb.y);
          ctx.rotate(rb.rot);
          ctx.fillStyle = rb.color;
          ctx.fillRect(-7, -3, 14, 6);
          ctx.restore();
        });
        updateAndDrawRings(ctx, popRings, lastDt);
      });
    }
  });

  // ===========================================================================
  // 002 動物叫聲猜猜看
  // ===========================================================================
  registerGame({
    id: 'g002',
    num: 2,
    title: '動物叫聲猜猜看',
    category: 'preschool',
    ages: ['3-6'],
    ageLabel: '幼稚園 3–6歲',
    sourceTag: 'PBS Kids 爆款',
    icon: '🐶',
    bgmTrack: 1,
    rulesText: '聽聽看是誰的叫聲？滑鼠指到動物會唸名字，點對就得分！',
    setup(api) {
      const ANIMALS = [
        { name: '小狗', emoji: '🐶', sound: '汪汪汪！', border: '#60A5FA', midi: 67 },
        { name: '小貓', emoji: '🐱', sound: '喵嗚～喵嗚！', border: '#F472B6', midi: 74 },
        { name: '小鴨子', emoji: '🦆', sound: '呱呱呱！', border: '#FACC15', midi: 71 },
        { name: '乳牛', emoji: '🐮', sound: '哞～～哞！', border: '#94A3B8', midi: 55 },
        { name: '小青蛙', emoji: '🐸', sound: '嘓嘓嘓！', border: '#4ADE80', midi: 62 },
        { name: '大獅子', emoji: '🦁', sound: '吼～～嗚！', border: '#FB923C', midi: 52 },
        { name: '小綿羊', emoji: '🐑', sound: '咩～～咩！', border: '#A78BFA', midi: 69 },
        { name: '大公雞', emoji: '🐓', sound: '咕咕咕咕！', border: '#F87171', midi: 76 },
        { name: '粉紅小豬', emoji: '🐷', sound: '哼哼哼！', border: '#FB7185', midi: 60 },
        { name: '長鼻大象', emoji: '🐘', sound: '叭～～嗚！', border: '#38BDF8', midi: 50 }
      ];

      const lv = api.level;
      const choiceCount = Math.min(6, 3 + Math.floor((lv - 1) / 2));
      const roundsNeeded = 3 + Math.min(5, Math.floor(lv / 2));
      let round = 0;
      let choices = [];
      let answer = null;
      let jumpAnim = 0;
      let soundWaveTimer = 1.6;
      const rings = [];
      const floatNotes = [];
      let lastDt = 0.016;

      function spawnSoundNotes(cx, cy, color) {
        const glyphs = ['♪', '♫', '✨'];
        for (let k = 0; k < 5; k++) {
          floatNotes.push({
            x: cx + (Math.random() - 0.5) * 70,
            y: cy - 10,
            vx: (Math.random() - 0.5) * 48,
            vy: -55 - Math.random() * 45,
            text: glyphs[k % glyphs.length],
            color: color || '#8B5CF6',
            life: 1.0,
            maxLife: 1.0
          });
        }
      }

      function nextQuestion() {
        const shuffled = ANIMALS.map(a => Object.assign({}, a)).sort(() => Math.random() - 0.5);
        choices = shuffled.slice(0, choiceCount);
        answer = choices[Math.floor(Math.random() * choices.length)];
        jumpAnim = 0;
        soundWaveTimer = 1.8;
        api.setScore(round, `共 ${roundsNeeded} 題`);
        api.setPrompt(`${answer.sound} 請問這是哪一隻動物的叫聲呢？`, true);
        if (answer.midi) api.note(answer.midi, 0.16);

        api.clearHotspots();
        const cols = choiceCount <= 3 ? choiceCount : 3;
        const rows = Math.ceil(choiceCount / cols);
        const cardW = 192;
        const cardH = rows === 1 ? 212 : 166;
        const gapX = 36;
        const gapY = 24;
        const startX = (api.W - (cols * cardW + (cols - 1) * gapX)) / 2;
        const startY = rows === 1 ? 156 : 106;

        choices.forEach((item, idx) => {
          const c = idx % cols;
          const r = Math.floor(idx / cols);
          item.x = startX + c * (cardW + gapX);
          item.y = startY + r * (cardH + gapY);
          item.w = cardW;
          item.h = cardH;
          item.shakeTimer = 0;
          item.enterAnim = 0;
          api.addHotspot(
            'ani_' + idx,
            item.x, item.y, item.w, item.h,
            item.name,
            () => pickAnimal(item),
            false
          );
        });
        // 點上方叫聲橫幅可以重聽叫聲
        api.addHotspot('replay_sound', 220, 18, 360, 56, `${answer.sound}請問這是誰的叫聲？`, () => {
          soundWaveTimer = 1.8;
          api.sfx('click');
          if (answer && answer.midi) api.note(answer.midi, 0.16);
          spawnSoundNotes(400, 46, '#8B5CF6');
          api.speak(`${answer.sound} 請問這是哪一隻動物的叫聲呢？`);
        }, false);
      }

      function pickAnimal(item) {
        if (jumpAnim > 0) return;
        if (item.name === answer.name) {
          round++;
          jumpAnim = 1.1;
          api.sfx('correct');
          playComboNote(api, round - 1, 0.16);
          api.setTimeout(() => playComboNote(api, round + 1, 0.18), 110);
          safeFlash(api, '#FEF08A', 0.18);
          safeHitstop(api, 0.02);
          safeShake(api, 2.2);
          safeIntensity(Math.min(1, 0.35 + (round / roundsNeeded) * 0.55));
          const cx = item.x + item.w / 2;
          const cy = item.y + item.h / 2;
          rings.push({ x: cx, y: cy, r: 28, maxR: 135, color: '#22C55E', life: 0.45, maxLife: 0.45, lineWidth: 6 });
          rings.push({ x: cx, y: cy, r: 16, maxR: 98, color: '#FACC15', life: 0.36, maxLife: 0.36, lineWidth: 4 });
          spawnSoundNotes(cx, cy - 20, item.border);
          api.particles(cx, cy, ['#FACC15', '#22C55E', item.border, '#FFFFFF'], 30);
          api.popupText(cx, item.y + 20, `答對了！是${item.name}！`, '#16A34A');
          api.speak(`答對囉！${item.sound}就是可愛的${item.name}！`);
          api.setScore(round, `共 ${roundsNeeded} 題`);

          api.setTimeout(() => {
            if (round >= roundsNeeded) {
              api.winLevel(3, round * 20);
            } else {
              nextQuestion();
            }
          }, 1100);
        } else {
          item.shakeTimer = 0.45;
          api.sfx('wrong');
          if (item.midi) api.note(item.midi, 0.12);
          api.popupText(item.x + item.w / 2, item.y + 20, `這是${item.name}（${item.sound}）`, '#E11D48');
          api.speak(`這是${item.name}，牠是${item.sound}再找找看誰是${answer.sound}`);
        }
      }

      nextQuestion();

      api.onUpdate((dt) => {
        lastDt = dt;
        if (soundWaveTimer > 0) soundWaveTimer = Math.max(0, soundWaveTimer - dt);
        choices.forEach(item => {
          if (item.shakeTimer > 0) item.shakeTimer = Math.max(0, item.shakeTimer - dt);
          if (item.enterAnim < 1) item.enterAnim = Math.min(1, item.enterAnim + dt * 4.5);
        });
        for (let i = floatNotes.length - 1; i >= 0; i--) {
          const fn = floatNotes[i];
          fn.x += fn.vx * dt;
          fn.y += fn.vy * dt;
          fn.life -= dt;
          if (fn.life <= 0) floatNotes.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'meadow', elapsed);
        drawAmbientSkyBirds(ctx, elapsed);
        drawAmbientButterflies(ctx, elapsed, 3);
        drawAmbientSparkles(ctx, elapsed, 8, '#FEF9C3');
        drawMeadowFlower(ctx, 56, 456, 1.0, '#FB7185', elapsed);
        drawMeadowFlower(ctx, 185, 466, 0.85, '#C084FC', elapsed);
        drawMeadowFlower(ctx, 615, 466, 0.85, '#38BDF8', elapsed);
        drawMeadowFlower(ctx, 744, 456, 1.0, '#FACC15', elapsed);

        // 頂部可愛叫聲氣泡牌＋動態聲波擴散弧線（點一下可重聽）
        if (answer) {
          const hoverReplay = api.pointer.x >= 220 && api.pointer.x <= 580 && api.pointer.y >= 18 && api.pointer.y <= 74;
          if (soundWaveTimer > 0) {
            ctx.save();
            for (let w = 0; w < 2; w++) {
              const p = ((elapsed * 2.2 + w * 0.5) % 1);
              ctx.globalAlpha = Math.max(0, (1 - p) * 0.55);
              ctx.strokeStyle = '#A78BFA';
              ctx.lineWidth = 3.5;
              const off = 14 + p * 34;
              ctx.beginPath();
              ctx.arc(224 - off * 0.4, 45, Math.max(4, 14 + p * 18), Math.PI * 0.72, Math.PI * 1.28);
              ctx.stroke();
              ctx.beginPath();
              ctx.arc(576 + off * 0.4, 45, Math.max(4, 14 + p * 18), -Math.PI * 0.28, Math.PI * 0.28);
              ctx.stroke();
            }
            ctx.restore();
          }
          api.draw.pillButton(ctx, 230, 20, 340, 50, `🔊 「${answer.sound}」點我重聽`, '#8B5CF6', '#FFFFFF', hoverReplay);
        }

        choices.forEach((item, idx) => {
          const isWinner = jumpAnim > 0 && item.name === answer.name;
          const isHovered = !jumpAnim && api.pointer.x >= item.x && api.pointer.x <= item.x + item.w && api.pointer.y >= item.y && api.pointer.y <= item.y + item.h;
          const shakeX = item.shakeTimer > 0 ? Math.sin(item.shakeTimer * 44) * 9 * (item.shakeTimer / 0.45) : 0;
          const bounceY = isWinner
            ? -Math.abs(Math.sin(elapsed * 12)) * 24
            : (isHovered ? -6 : Math.sin(elapsed * 3 + idx) * 4);
          const cx = item.x + item.w / 2 + shakeX;
          const cy = item.y + item.h / 2 + bounceY;

          // 果凍進場與勝利壓扁回彈（進場起始縮放 ≥ 0.68 避免首幀文字過小）
          const ent = item.enterAnim;
          const entScale = ent < 1 ? (0.68 + 0.32 * ent + Math.sin(ent * Math.PI) * 0.12) : 1;
          const winStretch = isWinner ? Math.sin(elapsed * 24) * 0.08 : 0;
          const hoverScale = isHovered ? 1.05 : 1;
          const sx = Math.max(0.2, entScale * hoverScale * (1 - winStretch));
          const sy = Math.max(0.2, entScale * hoverScale * (1 + winStretch));

          if (isWinner) {
            drawSunburst(ctx, cx, cy, item.w * 0.78, elapsed, 'rgba(250, 204, 21, 0.34)');
          }

          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(sx, sy);

          // 立體卡片投影與發光邊框
          api.draw.roundRect(ctx, -item.w / 2, -item.h / 2 + 8, item.w, item.h, 26, 'rgba(0,0,0,0.16)');
          if (isHovered || isWinner) {
            api.draw.roundRect(ctx, -item.w / 2 - 4, -item.h / 2 - 4, item.w + 8, item.h + 8, 30, null, isWinner ? 'rgba(34,197,94,0.5)' : 'rgba(250,204,21,0.65)', 6);
          }
          api.draw.roundRect(ctx, -item.w / 2, -item.h / 2, item.w, item.h, 26, '#FFFFFF', isWinner ? '#22C55E' : item.border, 5);

          // 柔和內底圈與頂部高光條
          ctx.fillStyle = isWinner ? '#DCFCE7' : '#F0F9FF';
          ctx.beginPath();
          ctx.arc(0, -item.h * 0.08, Math.max(6, item.h * 0.27), 0, Math.PI * 2);
          ctx.fill();

          // 動物呼吸縮放與微微搖擺
          const aniTilt = isWinner ? Math.sin(elapsed * 16) * 0.16 : Math.sin(elapsed * 2.8 + idx * 1.4) * 0.055;
          const aniBreath = 1 + Math.sin(elapsed * 3.6 + idx) * 0.045;
          ctx.save();
          ctx.translate(0, -item.h * 0.08);
          ctx.scale(aniBreath, 2 - aniBreath);
          api.draw.emoji(ctx, item.emoji, 0, 0, item.h * 0.46, aniTilt);
          ctx.restore();

          api.draw.roundRect(ctx, -item.w / 2 + 18, item.h * 0.21, item.w - 36, item.h * 0.21, 14, isWinner ? '#BBF7D0' : '#FEF9C3');
          api.draw.text(ctx, item.name, 0, item.h * 0.32, 23, '#1E293B');
          ctx.restore();
        });

        // 飄浮音符與衝擊波
        floatNotes.forEach(fn => {
          ctx.save();
          ctx.globalAlpha = Math.max(0, fn.life / fn.maxLife);
          api.draw.text(ctx, fn.text, fn.x, fn.y, 26, fn.color, 'center', '#FFFFFF', 4);
          ctx.restore();
        });
        updateAndDrawRings(ctx, rings, lastDt);
      });
    }
  });

  // ===========================================================================
  // 003 水果切切看幼兒版
  // ===========================================================================
  registerGame({
    id: 'g003',
    num: 3,
    title: '水果切切看幼兒版',
    category: 'preschool',
    ages: ['3-6', '7-8'],
    ageLabel: '幼稚園 3–6歲',
    sourceTag: 'iOS 幼兒爆款',
    icon: '🍎',
    bgmTrack: 2,
    rulesText: '滑鼠揮過去或點一下切開水果，聽語音認識美味水果！小心別切到泥巴石頭喔！',
    setup(api) {
      const FRUITS = [
        { name: '紅蘋果', emoji: '🍎', color: '#EF4444', flesh: '#FEF08A' },
        { name: '甜西瓜', emoji: '🍉', color: '#16A34A', flesh: '#FB7185' },
        { name: '黃香蕉', emoji: '🍌', color: '#FACC15', flesh: '#FEF9C3' },
        { name: '紫葡萄', emoji: '🍇', color: '#A855F7', flesh: '#E9D5FF' },
        { name: '大橘子', emoji: '🍊', color: '#F97316', flesh: '#FDBA74' },
        { name: '紅草莓', emoji: '🍓', color: '#FB7185', flesh: '#FFE4E6' },
        { name: '香鳳梨', emoji: '🍍', color: '#EAB308', flesh: '#FEF08A' },
        { name: '水蜜桃', emoji: '🍑', color: '#F472B6', flesh: '#FCE7F3' }
      ];

      const lv = api.level;
      const goal = 8 + lv * 3;
      let score = 0;
      let won = false;
      let cheerTimer = 0;
      let sliceCombo = 0;
      let sliceComboTimer = 0;
      const items = [];
      const halves = [];
      const trail = [];
      const splats = [];
      const rings = [];
      let spawnTimer = 0.72;
      let lastDt = 0.016;

      api.setScore(score, `切開 ${goal} 顆`);
      api.setPrompt('滑鼠滑過去或點一下大水果，把它切開噴果汁吧！', true);

      function launchFruit(initialVisible, indexHint) {
        const hasMud = !initialVisible && lv >= 4 && Math.random() < 0.18;
        const f = hasMud
          ? { name: '泥巴石頭', color: '#64748B', flesh: '#94A3B8', isMud: true }
          : FRUITS[Math.floor(Math.random() * FRUITS.length)];

        const x = initialVisible
          ? 210 + (indexHint || 0) * 190 + (Math.random() - 0.5) * 40
          : 120 + Math.random() * (api.W - 240);
        const y = initialVisible
          ? 345 - (indexHint === 1 ? 45 : 0)
          : api.H + 36;
        const vy = initialVisible
          ? -(290 + Math.random() * 75)
          : -(470 + Math.random() * 125);

        items.push({
          x,
          y,
          vx: (api.W / 2 - x) * (0.28 + Math.random() * 0.28),
          vy,
          rot: 0,
          vrot: (Math.random() - 0.5) * 3.5,
          r: 45,
          data: f,
          sliced: false
        });
      }

      // 開局第 0 秒立即拋出 3 顆畫面可見的大水果，絕不出現空白等待！
      for (let k = 0; k < 3; k++) {
        launchFruit(true, k);
      }

      function trySliceAt(px, py) {
        if (won) return;
        trail.push({ x: px, y: py, life: 0.26, maxLife: 0.26 });
        if (trail.length > 26) trail.shift();

        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          if (it.sliced) continue;
          const dx = px - it.x;
          const dy = py - it.y;
          if (dx * dx + dy * dy <= (it.r + 16) * (it.r + 16)) {
            it.sliced = true;
            items.splice(i, 1);

            if (it.data.isMud) {
              sliceCombo = 0;
              api.sfx('wrong');
              safeShake(api, 3.8);
              rings.push({ x: it.x, y: it.y, r: 16, maxR: 78, color: '#78716C', life: 0.32, maxLife: 0.32, lineWidth: 5 });
              api.particles(it.x, it.y, ['#78716C', '#A8A29E', '#57534E'], 18);
              api.popupText(it.x, it.y, '哎呀！是泥巴石頭！', '#475569');
              api.speak('哎呀，切到石頭了，要切水果喔！');
            } else {
              score++;
              sliceCombo++;
              sliceComboTimer = 0.65;
              cheerTimer = 0.85;
              safeIntensity(Math.min(1, 0.35 + sliceCombo * 0.16));

              // 背景果汁噴濺漬痕（柔和半透明、自然淡出）
              const drops = [];
              for (let d = 0; d < 6; d++) {
                const a = (d / 6) * Math.PI * 2 + Math.random() * 0.5;
                drops.push({ ox: Math.cos(a) * (18 + Math.random() * 24), oy: Math.sin(a) * (18 + Math.random() * 24), r: 5 + Math.random() * 9 });
              }
              splats.push({ x: it.x, y: it.y, color: it.data.color, r: 24 + Math.random() * 10, drops, life: 3.2, maxLife: 3.2 });
              if (splats.length > 10) splats.shift();

              rings.push({ x: it.x, y: it.y, r: 18, maxR: 92, color: it.data.color, life: 0.32, maxLife: 0.32, lineWidth: 5 });
              [-1, 1].forEach(side => {
                halves.push({
                  x: it.x + side * 10,
                  y: it.y,
                  vx: it.vx * 0.5 + side * 125,
                  vy: -135,
                  rot: side * 0.4,
                  vrot: side * 4.5,
                  r: 36,
                  side,
                  skin: it.data.color,
                  flesh: it.data.flesh,
                  life: 0.95
                });
              });

              api.sfx('slice');
              playComboNote(api, sliceCombo - 1, 0.14);
              if (sliceCombo >= 2) {
                api.sfx('star');
                safeHitstop(api, 0.025);
                safeFlash(api, '#FEF08A', 0.16);
                safeShake(api, 2.8);
              }
              api.particles(it.x, it.y, [it.data.color, it.data.flesh, '#FFFFFF'], sliceCombo >= 2 ? 32 : 24);
              api.popupText(it.x, it.y, sliceCombo >= 2 ? `⚡ ${sliceCombo}連切！${it.data.name}` : `${it.data.name} +1`, it.data.color);
              api.speak(it.data.name, { rate: 1.08 });
              api.setScore(score, `切開 ${goal} 顆`);
              if (score >= goal) {
                won = true;
                safeFlash(api, '#FEF08A', 0.22);
                api.winLevel(3, score * 15);
                return;
              }
            }
          }
        }
      }

      api.onPointerDown((x, y) => trySliceAt(x, y));
      api.onPointerMove((x, y) => {
        // 對幼兒與 iPad 滑動超友善：手指或滑鼠揮過去立刻切開！
        trySliceAt(x, y);
      });

      api.onUpdate((dt) => {
        lastDt = dt;
        if (cheerTimer > 0) cheerTimer = Math.max(0, cheerTimer - dt);
        if (sliceComboTimer > 0) {
          sliceComboTimer -= dt;
          if (sliceComboTimer <= 0) sliceCombo = 0;
        }
        if (!won) {
          spawnTimer -= dt;
          if (spawnTimer <= 0) {
            const batch = 1 + (Math.random() < 0.5 ? 1 : 0);
            for (let b = 0; b < batch; b++) launchFruit(false, b);
            spawnTimer = Math.max(0.62, 1.18 - lv * 0.05);
          }
        }
        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.x += it.vx * dt;
          it.y += it.vy * dt;
          it.vy += 490 * dt;
          it.rot += it.vrot * dt;
          if (it.y > api.H + 80 && it.vy > 0) items.splice(i, 1);
        }
        for (let i = halves.length - 1; i >= 0; i--) {
          const h = halves[i];
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          h.vy += 580 * dt;
          h.rot += h.vrot * dt;
          h.life -= dt;
          if (h.life <= 0 || h.y > api.H + 80) halves.splice(i, 1);
        }
        for (let i = splats.length - 1; i >= 0; i--) {
          splats[i].life -= dt;
          if (splats[i].life <= 0) splats.splice(i, 1);
        }
        for (let i = trail.length - 1; i >= 0; i--) {
          trail[i].life -= dt;
          if (trail[i].life <= 0) trail.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'wood', elapsed);
        drawAmbientSparkles(ctx, elapsed, 8, '#FEF3C7');

        // 留在木板背景上的柔和果汁飛濺漬痕
        splats.forEach(sp => {
          const a = Math.max(0, Math.min(0.28, (sp.life / sp.maxLife) * 0.28));
          ctx.save();
          ctx.globalAlpha = a;
          ctx.fillStyle = sp.color;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, Math.max(2, sp.r), 0, Math.PI * 2);
          ctx.fill();
          sp.drops.forEach(dr => {
            ctx.beginPath();
            ctx.arc(sp.x + dr.ox, sp.y + dr.oy, Math.max(1, dr.r), 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.restore();
        });

        drawChefKitchenBackdrop(ctx, api, elapsed, cheerTimer);

        // 小廚師開心歡呼時頭頂浮起小星星
        if (cheerTimer > 0) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, cheerTimer * 1.6);
          api.draw.star(ctx, 710, 355 - (0.85 - cheerTimer) * 26, 11, 5, 5, '#FACC15', '#FFFFFF');
          api.draw.star(ctx, 758, 362 - (0.85 - cheerTimer) * 22, 9, 4, 5, '#FB7185', '#FFFFFF');
          ctx.restore();
        }

        // 已切開彈飛的鮮嫩半顆果肉
        halves.forEach(h => {
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, h.life * 1.8));
          ctx.translate(h.x, h.y);
          ctx.rotate(h.rot);
          ctx.beginPath();
          if (h.side < 0) ctx.arc(0, 0, Math.max(4, h.r), Math.PI * 0.5, Math.PI * 1.5);
          else ctx.arc(0, 0, Math.max(4, h.r), -Math.PI * 0.5, Math.PI * 0.5);
          ctx.closePath();
          ctx.fillStyle = h.flesh;
          ctx.fill();
          ctx.lineWidth = 6;
          ctx.strokeStyle = h.skin;
          ctx.stroke();
          ctx.restore();
        });

        // 飛行中的大水果與手繪泥巴石頭（含柔和立體投影與微幅呼吸光暈）
        items.forEach(it => {
          if (it.data.isMud) {
            drawCuteMudStone(ctx, api, it.x, it.y, it.r * 0.92, it.rot);
          } else {
            const stretch = Math.max(0.88, Math.min(1.14, 1 + Math.abs(it.vy) * 0.00018));
            ctx.save();
            ctx.translate(it.x, it.y);
            ctx.scale(1 / stretch, stretch);
            // 立體微陰影
            ctx.fillStyle = 'rgba(0,0,0,0.14)';
            ctx.beginPath();
            ctx.arc(3, 6, Math.max(6, it.r), 0, Math.PI * 2);
            ctx.fill();
            // 晶亮果汁外圈
            ctx.beginPath();
            ctx.arc(0, 0, Math.max(6, it.r), 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            ctx.fill();
            ctx.lineWidth = 3.5;
            ctx.strokeStyle = it.data.color;
            ctx.stroke();
            api.draw.emoji(ctx, it.data.emoji, 0, 0, 68, it.rot);
            ctx.restore();
          }
        });

        updateAndDrawRings(ctx, rings, lastDt);

        // 霓虹彩虹果香刀光軌跡（漸細鋒芒＋發光刀尖星芒）
        if (trail.length > 1) {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let i = 1; i < trail.length; i++) {
            const p0 = trail[i - 1];
            const p1 = trail[i];
            const ratio = i / trail.length;
            const alpha = Math.max(0, (p1.life / p1.maxLife) * ratio);
            ctx.globalAlpha = alpha * 0.72;
            ctx.strokeStyle = `hsl(${(elapsed * 220 + i * 16) % 360}, 95%, 62%)`;
            ctx.lineWidth = Math.max(2, 16 * ratio);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            ctx.globalAlpha = alpha * 0.95;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = Math.max(1.5, 6.5 * ratio);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
          const tip = trail[trail.length - 1];
          api.draw.star(ctx, tip.x, tip.y, 12, 4.5, 4, '#FFFFFF', '#FACC15');
          ctx.restore();
        }
      });
    }
  });

  // ===========================================================================
  // 004 形狀積木塞塞樂
  // ===========================================================================
  registerGame({
    id: 'g004',
    num: 4,
    title: '形狀積木塞塞樂',
    category: 'preschool',
    ages: ['3-6'],
    ageLabel: '幼稚園 3–6歲',
    sourceTag: '蒙特梭利經典',
    icon: '🔷',
    bgmTrack: 8,
    rulesText: '用滑鼠或手指拖曳下方的微笑形狀積木，放進上面一樣形狀的木盒洞口裡！',
    setup(api) {
      const SHAPES = [
        { id: 'circle', name: '圓形', color: '#EF4444' },
        { id: 'square', name: '正方形', color: '#3B82F6' },
        { id: 'triangle', name: '三角形', color: '#22C55E' },
        { id: 'star', name: '五角星形', color: '#FACC15' },
        { id: 'diamond', name: '菱形', color: '#A855F7' },
        { id: 'heart', name: '愛心形', color: '#EC4899' }
      ];

      function drawShape(ctx, type, cx, cy, r, fill, stroke, lineWidth) {
        const rad = Math.max(4, r);
        ctx.save();
        ctx.beginPath();
        if (type === 'circle') {
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        } else if (type === 'square') {
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(cx - rad * 0.86, cy - rad * 0.86, rad * 1.72, rad * 1.72, 10);
          } else {
            ctx.rect(cx - rad * 0.86, cy - rad * 0.86, rad * 1.72, rad * 1.72);
          }
        } else if (type === 'triangle') {
          ctx.moveTo(cx, cy - rad * 1.02);
          ctx.lineTo(cx + rad * 0.96, cy + rad * 0.82);
          ctx.lineTo(cx - rad * 0.96, cy + rad * 0.82);
          ctx.closePath();
        } else if (type === 'diamond') {
          ctx.moveTo(cx, cy - rad * 1.06);
          ctx.lineTo(cx + rad * 0.88, cy);
          ctx.lineTo(cx, cy + rad * 1.06);
          ctx.lineTo(cx - rad * 0.88, cy);
          ctx.closePath();
        } else if (type === 'heart') {
          ctx.moveTo(cx, cy + rad * 0.88);
          ctx.bezierCurveTo(cx - rad * 1.32, cy + rad * 0.12, cx - rad * 1.12, cy - rad * 0.96, cx, cy - rad * 0.36);
          ctx.bezierCurveTo(cx + rad * 1.12, cy - rad * 0.96, cx + rad * 1.32, cy + rad * 0.12, cx, cy + rad * 0.88);
        } else {
          for (let i = 0; i < 10; i++) {
            const rr = i % 2 === 0 ? rad * 1.06 : rad * 0.48;
            const ang = (i * Math.PI) / 5 - Math.PI / 2;
            const px = cx + Math.cos(ang) * rr;
            const py = cy + Math.sin(ang) * rr;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        }
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) {
          ctx.lineJoin = 'round';
          ctx.lineWidth = lineWidth || 4;
          ctx.strokeStyle = stroke;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 繪製木盒角落立體十字螺絲釘
      function drawScrew(ctx, x, y) {
        ctx.save();
        ctx.fillStyle = '#CBD5E1';
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x - 4.5, y);
        ctx.lineTo(x + 4.5, y);
        ctx.moveTo(x, y - 4.5);
        ctx.lineTo(x, y + 4.5);
        ctx.stroke();
        ctx.restore();
      }

      const count = Math.min(6, 3 + Math.floor(api.level / 2));
      const pool = SHAPES.slice().sort(() => Math.random() - 0.5).slice(0, count);
      const spacing = (api.W - 80) / (count + 1);

      const slots = pool.map((s, idx) => ({
        shape: s,
        x: 40 + spacing * (idx + 1),
        y: 152,
        filled: false,
        popAnim: 0
      }));

      const pieces = pool.slice().sort(() => Math.random() - 0.5).map((s, idx) => ({
        shape: s,
        homeX: 40 + spacing * (idx + 1),
        homeY: 376,
        x: 40 + spacing * (idx + 1),
        y: 376,
        placed: false,
        returning: false
      }));

      let dragging = null;
      let tappedPiece = null; // 支援 iPad 點一下選取、再點洞口放入！
      let matchedCount = 0;
      const rings = [];
      const dragTrail = [];
      let lastDt = 0.016;

      api.setScore(0, `完成 ${count} 個`);
      api.setPrompt('把下面的微笑形狀積木，拉進上面一樣形狀的木盒洞口吧！', true);

      function placeIntoSlot(piece, slot) {
        slot.filled = true;
        slot.popAnim = 1.0;
        piece.placed = true;
        piece.returning = false;
        piece.x = slot.x;
        piece.y = slot.y;
        tappedPiece = null;
        matchedCount++;
        api.sfx('correct');
        playComboNote(api, matchedCount - 1, 0.16);
        safeShake(api, 2.2);
        safeHitstop(api, 0.02);
        safeFlash(api, '#FEF08A', 0.14);
        safeIntensity(Math.min(1, 0.35 + (matchedCount / count) * 0.55));
        rings.push({ x: slot.x, y: slot.y, r: 22, maxR: 96, color: piece.shape.color, life: 0.42, maxLife: 0.42, lineWidth: 6 });
        rings.push({ x: slot.x, y: slot.y, r: 12, maxR: 70, color: '#FFFFFF', life: 0.32, maxLife: 0.32, lineWidth: 3.5 });
        api.particles(slot.x, slot.y, [piece.shape.color, '#FEF08A', '#FFFFFF'], 28);
        api.popupText(slot.x, slot.y - 45, `${piece.shape.name}放對囉！`, '#16A34A');
        api.speak(`好棒！${piece.shape.name}放進去了！`);
        api.setScore(matchedCount, `完成 ${count} 個`);
        syncHotspots();
        if (matchedCount >= count) {
          api.sfx('star');
          api.setTimeout(() => api.winLevel(3, count * 25), 550);
        }
      }

      function syncHotspots() {
        api.clearHotspots();
        slots.forEach((sl, idx) => {
          addSafeHotspot(api, 'slot_' + idx, sl.x - 48, sl.y - 48, 96, 96, `${sl.shape.name}的洞口`, null, false);
        });
        pieces.forEach((p, idx) => {
          if (!p.placed) {
            addSafeHotspot(api, 'piece_' + idx, p.x - 48, p.y - 48, 96, 96, p.shape.name, null, false);
          }
        });
      }
      syncHotspots();

      api.onUpdate((dt) => {
        lastDt = dt;
        slots.forEach(sl => {
          if (sl.popAnim > 0) sl.popAnim = Math.max(0, sl.popAnim - dt * 2.8);
        });
        pieces.forEach(p => {
          if (p.returning && dragging !== p && !p.placed) {
            p.x += (p.homeX - p.x) * Math.min(1, dt * 14);
            p.y += (p.homeY - p.y) * Math.min(1, dt * 14);
            if (Math.hypot(p.x - p.homeX, p.y - p.homeY) < 1.2) {
              p.x = p.homeX;
              p.y = p.homeY;
              p.returning = false;
            }
          }
        });
        for (let i = dragTrail.length - 1; i >= 0; i--) {
          dragTrail[i].life -= dt;
          if (dragTrail[i].life <= 0) dragTrail.splice(i, 1);
        }
      });

      api.onPointerDown((px, py) => {
        // 若已點選某塊積木且直接點上方洞口，支援點擊放入
        if (tappedPiece && !tappedPiece.placed) {
          const hitSlot = slots.find(s => !s.filled && Math.hypot(px - s.x, py - s.y) <= 60);
          if (hitSlot) {
            if (hitSlot.shape.id === tappedPiece.shape.id) {
              placeIntoSlot(tappedPiece, hitSlot);
            } else {
              api.sfx('bounce');
              rings.push({ x: hitSlot.x, y: hitSlot.y, r: 24, maxR: 60, color: '#F59E0B', life: 0.25, maxLife: 0.25, lineWidth: 3 });
              api.speak(`這裡是${hitSlot.shape.name}的洞口喔！`);
            }
            return;
          }
        }

        for (let i = pieces.length - 1; i >= 0; i--) {
          const p = pieces[i];
          if (p.placed) continue;
          if (Math.hypot(px - p.x, py - p.y) <= 54) {
            dragging = p;
            dragging.returning = false;
            tappedPiece = p;
            api.sfx('pop');
            api.speak(p.shape.name);
            break;
          }
        }
      });

      api.onPointerMove((px, py) => {
        if (dragging) {
          dragging.x = px;
          dragging.y = py;
          dragTrail.push({ x: px, y: py, color: dragging.shape.color, life: 0.34, maxLife: 0.34 });
          if (dragTrail.length > 22) dragTrail.shift();
        }
      });

      api.onPointerUp(() => {
        if (!dragging) return;
        const targetSlot = slots.find(s => s.shape.id === dragging.shape.id && !s.filled);
        if (targetSlot && Math.hypot(dragging.x - targetSlot.x, dragging.y - targetSlot.y) <= 78) {
          placeIntoSlot(dragging, targetSlot);
        } else {
          if (Math.hypot(dragging.x - dragging.homeX, dragging.y - dragging.homeY) > 18) {
            api.sfx('bounce');
          }
          dragging.returning = true;
        }
        dragging = null;
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'wood', elapsed);
        drawAmbientSparkles(ctx, elapsed, 8, '#FEF9C3');

        // 上方精緻蒙特梭利木紋玩具盒（含立體陰影、木紋線與四角銀螺絲釘）
        api.draw.roundRect(ctx, 36, 66, api.W - 72, 188, 28, 'rgba(120,53,15,0.28)');
        api.draw.roundRect(ctx, 36, 58, api.W - 72, 186, 28, '#F59E0B', '#92400E', 5);
        api.draw.roundRect(ctx, 48, 70, api.W - 96, 162, 20, '#FBBF24', '#D97706', 2.5);

        // 木盒橫向溫潤木紋
        ctx.save();
        ctx.strokeStyle = 'rgba(180,83,9,0.16)';
        ctx.lineWidth = 2.5;
        [98, 136, 174, 210].forEach(wy => {
          ctx.beginPath();
          ctx.moveTo(56, wy);
          ctx.lineTo(api.W - 56, wy);
          ctx.stroke();
        });
        ctx.restore();

        // 四角立體螺絲釘
        drawScrew(ctx, 62, 82);
        drawScrew(ctx, api.W - 62, 82);
        drawScrew(ctx, 62, 220);
        drawScrew(ctx, api.W - 62, 220);

        const activePiece = dragging || tappedPiece;

        // 洞口與已嵌入的微笑積木
        slots.forEach(sl => {
          const isMagneticHint = !sl.filled && activePiece && !activePiece.placed && activePiece.shape.id === sl.shape.id &&
            (!dragging || Math.hypot(dragging.x - sl.x, dragging.y - sl.y) < 145);

          if (sl.filled) {
            const pWave = sl.popAnim > 0 ? Math.sin(sl.popAnim * Math.PI * 2) * 0.16 * sl.popAnim : 0;
            const sScaleX = Math.max(0.4, 1 + pWave);
            const sScaleY = Math.max(0.4, 1 - pWave * 0.8);
            ctx.save();
            ctx.translate(sl.x, sl.y);
            ctx.scale(sScaleX, sScaleY);
            drawShape(ctx, sl.shape.id, 0, 3, 44, 'rgba(0,0,0,0.18)');
            drawShape(ctx, sl.shape.id, 0, 0, 44, sl.shape.color, '#FFFFFF', 4);
            api.draw.cuteFace(ctx, 0, sl.shape.id === 'triangle' ? 10 : 2, 24, 'excited');
            ctx.restore();
          } else {
            if (isMagneticHint) {
              const pulseR = Math.max(12, 52 + Math.sin(elapsed * 8) * 5);
              ctx.save();
              ctx.globalAlpha = 0.45 + Math.sin(elapsed * 8) * 0.2;
              ctx.strokeStyle = '#FEF08A';
              ctx.lineWidth = 5;
              ctx.beginPath();
              ctx.arc(sl.x, sl.y, pulseR, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
            drawShape(ctx, sl.shape.id, sl.x, sl.y, 45, '#5C240A', isMagneticHint ? '#FEF08A' : '#FDE68A', isMagneticHint ? 4.5 : 3.5);
          }
          api.draw.text(ctx, sl.shape.name, sl.x, sl.y + 66, 18, '#FFFFFF', 'center', '#78350F', 4);
        });

        // 拖曳星塵光軌
        dragTrail.forEach(tr => {
          const a = Math.max(0, tr.life / tr.maxLife);
          ctx.save();
          ctx.globalAlpha = a * 0.68;
          ctx.fillStyle = tr.color;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, Math.max(1.5, 9 * a), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 下方待放入的彩色微笑積木（先畫未拖曳，再畫拖曳中置頂）
        const drawList = pieces.slice().sort((a, b) => (a === dragging ? 1 : b === dragging ? -1 : 0));
        drawList.forEach((p, idx) => {
          if (p.placed) return;
          const isDrag = dragging === p;
          const isSel = tappedPiece === p && !dragging;
          const bob = isDrag ? 0 : Math.sin(elapsed * 3.2 + p.homeX) * 3.5;
          const breathe = isDrag ? 1.13 : (isSel ? 1.07 : 1 + Math.sin(elapsed * 3.6 + idx) * 0.035);
          const tilt = isDrag ? Math.sin(elapsed * 10) * 0.04 : Math.sin(elapsed * 2.2 + idx) * 0.035;

          ctx.save();
          ctx.translate(p.x, p.y + bob);
          ctx.rotate(tilt);
          ctx.scale(breathe, breathe);
          drawShape(ctx, p.shape.id, 3, isDrag ? 12 : 6, 44, isDrag ? 'rgba(0,0,0,0.24)' : 'rgba(0,0,0,0.18)');
          drawShape(ctx, p.shape.id, 0, 0, 44, p.shape.color, isSel || isDrag ? '#FEF08A' : '#FFFFFF', isSel || isDrag ? 6 : 4);
          api.draw.cuteFace(ctx, 0, p.shape.id === 'triangle' ? 10 : 2, 24, isDrag ? 'excited' : 'happy');
          ctx.restore();

          if (!isDrag) {
            api.draw.text(ctx, p.shape.name, p.x, p.y + 64, 19, '#1E293B');
          }
        });

        updateAndDrawRings(ctx, rings, lastDt);
      });
    }
  });

  // ===========================================================================
  // 005 小鴨彩虹泡泡浴
  // ===========================================================================
  registerGame({
    id: 'g005',
    num: 5,
    title: '小鴨彩虹泡泡浴',
    category: 'preschool',
    ages: ['3-6'],
    ageLabel: '幼稚園 3–6歲',
    sourceTag: 'YouTube 幼兒推薦',
    icon: '🛁',
    bgmTrack: 5,
    rulesText: '戳破肥皂泡泡，幫黃色小鴨收集藏在泡泡裡的洗澡小玩具！',
    setup(api) {
      const TOYS = [
        { name: '金色星星', emoji: '⭐' },
        { name: '紅螃蟹', emoji: '🦀' },
        { name: '熱帶小魚', emoji: '🐠' },
        { name: '小海豚', emoji: '🐬' },
        { name: '小章魚', emoji: '🐙' },
        { name: '彩色貝殼', emoji: '🐚' }
      ];
      const lv = api.level;
      const goal = 5 + lv * 2;
      let collected = 0;
      let won = false;
      let combo = 0;
      let comboTimer = 0;
      let duckHop = 0;
      const bubbles = [];
      const popRings = [];
      const droplets = [];
      const rescuedToys = [];
      let timer = 0;
      let lastDt = 0.016;
      let lastElapsed = 0;

      api.setScore(0, `收集 ${goal} 個玩具`);
      api.setPrompt('點破七彩大泡泡，把裡面的可愛洗澡玩具救出來吧！', true);

      function addBubble(customX, customY, forceNoToy) {
        const toyBubblesCount = bubbles.filter(b => b.toy).length;
        const hasToy = !forceNoToy && (toyBubblesCount < 2 || Math.random() < 0.68);
        const toy = hasToy ? TOYS[Math.floor(Math.random() * TOYS.length)] : null;
        bubbles.push({
          id: 'bub_' + Math.random().toString(36).slice(2),
          x: customX !== undefined ? customX : 85 + Math.random() * (api.W - 170),
          y: customY !== undefined ? customY : api.H - 36,
          r: toy ? 43 : 26 + Math.random() * 6,
          vy: 42 + lv * 6.5 + Math.random() * 24,
          phase: Math.random() * 6.28,
          hueShift: Math.random() * 360,
          toy
        });
      }

      for (let i = 0; i < 6; i++) {
        addBubble();
        bubbles[i].y = 140 + i * 52;
      }

      api.onPointerDown((px, py) => {
        if (won) return;
        // 彩蛋互動：點到黃色橡皮小鴨會開心跳起來吐出一串七彩小泡泡！
        const duckX = 130 + Math.sin(lastElapsed * 1.6) * 26;
        const duckY = 418;
        if (Math.hypot(px - duckX, py - duckY) <= 52) {
          duckHop = 1.0;
          api.sfx('bounce');
          api.note(76, 0.1);
          api.setTimeout(() => api.note(81, 0.1), 80);
          popRings.push({ x: duckX, y: duckY + 18, r: 18, maxR: 72, color: '#BAE6FD', life: 0.4, maxLife: 0.4, lineWidth: 4 });
          api.popupText(duckX, duckY - 52, '呱呱～好舒服！', '#D97706');
          for (let k = 0; k < 3; k++) {
            addBubble(duckX + 34 + k * 24, duckY - 26 - k * 14, true);
          }
          return;
        }

        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i];
          if (Math.hypot(px - b.x, py - b.y) <= b.r + 14) {
            bubbles.splice(i, 1);
            combo++;
            comboTimer = 2.2;
            safeIntensity(Math.min(1, 0.32 + combo * 0.12));
            api.sfx('pop');
            playComboNote(api, combo - 1, 0.13);
            popRings.push({ x: b.x, y: b.y, r: b.r * 0.65, maxR: b.r * 2.1, color: '#FFFFFF', life: 0.34, maxLife: 0.34, lineWidth: 4.5 });
            popRings.push({ x: b.x, y: b.y, r: b.r * 0.35, maxR: b.r * 1.6, color: '#7DD3FC', life: 0.28, maxLife: 0.28, lineWidth: 3 });
            for (let d = 0; d < 8; d++) {
              const ang = (d / 8) * Math.PI * 2 + Math.random() * 0.4;
              droplets.push({
                x: b.x, y: b.y,
                vx: Math.cos(ang) * (85 + Math.random() * 75),
                vy: Math.sin(ang) * (85 + Math.random() * 65) - 55,
                r: 3 + Math.random() * 3.5,
                life: 0.55,
                maxLife: 0.55
              });
            }
            api.particles(b.x, b.y, ['#7DD3FC', '#F472B6', '#FDE047', '#FFFFFF'], b.toy ? 26 : 16);
            if (b.toy) {
              collected++;
              duckHop = 0.85;
              api.sfx('star');
              if (combo >= 3) {
                safeFlash(api, '#BAE6FD', 0.16);
                safeHitstop(api, 0.02);
              }
              rescuedToys.push({
                emoji: b.toy.emoji,
                x: b.x, y: b.y,
                sx: b.x, sy: b.y,
                tx: duckX + 12, ty: duckY - 12,
                t: 0
              });
              api.popupText(b.x, b.y, `${b.toy.emoji} ${b.toy.name}!`, '#0284C7');
              api.speak(`找到${b.toy.name}！`);
              api.setScore(collected, `收集 ${goal} 個玩具`);
              if (collected >= goal) {
                won = true;
                safeFlash(api, '#FEF08A', 0.22);
                api.winLevel(3, collected * 15);
                return;
              }
            }
            break;
          }
        }
      });

      api.onUpdate((dt, elapsed) => {
        lastDt = dt;
        lastElapsed = elapsed;
        if (duckHop > 0) duckHop = Math.max(0, duckHop - dt * 2.4);
        if (comboTimer > 0) {
          comboTimer -= dt;
          if (comboTimer <= 0) {
            combo = 0;
            safeIntensity(0.25);
          }
        }
        for (let i = droplets.length - 1; i >= 0; i--) {
          const dr = droplets[i];
          dr.x += dr.vx * dt;
          dr.y += dr.vy * dt;
          dr.vy += 290 * dt;
          dr.life -= dt;
          if (dr.life <= 0) droplets.splice(i, 1);
        }
        for (let i = rescuedToys.length - 1; i >= 0; i--) {
          const rt = rescuedToys[i];
          rt.t += dt * 2.1;
          if (rt.t >= 1) {
            rescuedToys.splice(i, 1);
            continue;
          }
          const u = rt.t;
          rt.x = rt.sx + (rt.tx - rt.sx) * u;
          rt.y = rt.sy + (rt.ty - rt.sy) * u - Math.sin(u * Math.PI) * 90;
        }
        if (won) return;
        timer -= dt;
        if (timer <= 0 && bubbles.length < 12) {
          addBubble();
          timer = 0.52;
        }
        api.clearHotspots();
        const duckX = 130 + Math.sin(elapsed * 1.6) * 26;
        addSafeHotspot(api, 'rubber_duck', duckX - 45, 365, 90, 80, '愛洗澡的黃色小鴨', null, true);

        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i];
          b.y -= b.vy * dt;
          b.x += Math.sin(elapsed * 2 + b.phase) * 24 * dt;
          if (b.x < b.r + 10) b.x = b.r + 10;
          if (b.x > api.W - b.r - 10) b.x = api.W - b.r - 10;
          if (b.y < -55) {
            bubbles.splice(i, 1);
            continue;
          }
          addSafeHotspot(api, b.id, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2, b.toy ? `藏著${b.toy.name}的大泡泡` : '七彩肥皂泡泡', null, false);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'ocean', elapsed);
        drawAmbientSparkles(ctx, elapsed, 10, '#E0F2FE');

        // 浴缸水面柔光波紋彩蛋
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 3;
        for (let w = 0; w < 3; w++) {
          const wy = 398 + w * 14;
          ctx.beginPath();
          for (let wx = -40; wx <= api.W + 40; wx += 40) {
            const dy = Math.sin(elapsed * 2.6 + wx * 0.03 + w * 1.4) * 4;
            if (wx === -40) ctx.moveTo(wx, wy + dy);
            else ctx.lineTo(wx, wy + dy);
          }
          ctx.stroke();
        }
        ctx.restore();

        // 底部白色陶瓷浴缸邊與滿滿綿密肥皂泡沫邊！
        ctx.save();
        // 後層粉藍泡沫陰影
        ctx.fillStyle = 'rgba(224,242,254,0.88)';
        for (let fx = -45; fx <= api.W + 45; fx += 44) {
          const fr = Math.max(8, 28 + (Math.abs(fx) % 3) * 5 + Math.sin(elapsed * 2.4 + fx * 0.04) * 3);
          ctx.beginPath();
          ctx.arc(fx, 444, fr, 0, Math.PI * 2);
          ctx.fill();
        }
        // 前層純白蓬鬆綿密泡沫團
        ctx.fillStyle = '#FFFFFF';
        for (let fx = -25; fx <= api.W + 45; fx += 38) {
          const fr = Math.max(8, 24 + ((Math.abs(fx) + 11) % 3) * 5 + Math.cos(elapsed * 2.8 + fx * 0.05) * 2.5);
          ctx.beginPath();
          ctx.arc(fx, 454, fr, 0, Math.PI * 2);
          ctx.fill();
        }
        // 白色立體浴缸上沿瓷邊
        api.draw.roundRect(ctx, -60, 468, api.W + 120, 38, 16, '#F8FAFC', '#BAE6FD', 4);
        ctx.restore();

        // 手繪立體黃色橡皮小鴨在水面與泡沫間開心搖擺＋點擊壓扁跳躍
        const duckX = 130 + Math.sin(elapsed * 1.6) * 26;
        const hopOffset = duckHop > 0 ? Math.sin(duckHop * Math.PI) * 34 : 0;
        const duckY = 418 + Math.cos(elapsed * 3) * 5 - hopOffset;
        const duckTilt = Math.sin(elapsed * 2.5) * 0.08 + (duckHop > 0 ? Math.sin(duckHop * Math.PI * 2) * 0.14 : 0);
        const duckSquash = duckHop > 0 ? Math.sin(duckHop * Math.PI * 3) * 0.12 : 0;
        ctx.save();
        ctx.translate(duckX, duckY);
        ctx.scale(Math.max(0.5, 1 - duckSquash), Math.max(0.5, 1 + duckSquash));
        drawRubberDuck(ctx, 0, 0, 1.12, duckTilt);
        ctx.restore();

        // 被救出飛向小鴨的玩具弧線動畫
        rescuedToys.forEach(rt => {
          const sc = Math.max(0.3, 1.15 - rt.t * 0.45);
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - rt.t * 0.4);
          api.draw.star(ctx, rt.x, rt.y, Math.max(4, 24 * sc), Math.max(2, 10 * sc), 5, 'rgba(250,204,21,0.55)');
          api.draw.emoji(ctx, rt.emoji, rt.x, rt.y, Math.max(16, 44 * sc), rt.t * 1.4);
          ctx.restore();
        });

        // 晶瑩七彩透明高光泡泡與洗澡小玩具（含呼吸軟彈形變＋七彩虹膜反光）
        bubbles.forEach(b => {
          const wob = Math.sin(elapsed * 4.5 + b.phase) * 0.055;
          const sx = Math.max(0.5, 1 + wob);
          const sy = Math.max(0.5, 1 - wob);
          const safeR = Math.max(6, b.r);

          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.scale(sx, sy);

          if (b.toy) {
            api.draw.emoji(ctx, b.toy.emoji, 0, 0, 40, Math.sin(elapsed * 3 + b.phase) * 0.12);
          }

          const hue1 = (elapsed * 45 + b.hueShift) % 360;
          const hue2 = (hue1 + 110) % 360;
          const grad = ctx.createRadialGradient(-safeR * 0.32, -safeR * 0.32, Math.max(1, safeR * 0.08), 0, 0, safeR);
          grad.addColorStop(0, 'rgba(255,255,255,0.82)');
          grad.addColorStop(0.5, `hsla(${hue1}, 90%, 82%, 0.25)`);
          grad.addColorStop(0.84, `hsla(${hue2}, 90%, 72%, 0.42)`);
          grad.addColorStop(1, 'rgba(255,255,255,0.68)');
          ctx.beginPath();
          ctx.arc(0, 0, safeR, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = 'rgba(255,255,255,0.94)';
          ctx.stroke();

          // 泡泡左上月牙閃亮高光＋右下反光點
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.beginPath();
          ctx.ellipse(-safeR * 0.35, -safeR * 0.35, Math.max(1, safeR * 0.24), Math.max(1, safeR * 0.12), -0.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.beginPath();
          ctx.arc(safeR * 0.32, safeR * 0.32, Math.max(1, safeR * 0.08), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 飛濺晶瑩水珠與虹光衝擊波
        droplets.forEach(dr => {
          ctx.save();
          ctx.globalAlpha = Math.max(0, dr.life / dr.maxLife);
          ctx.fillStyle = '#E0F2FE';
          ctx.beginPath();
          ctx.arc(dr.x, dr.y, Math.max(1, dr.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
        updateAndDrawRings(ctx, popRings, lastDt);
      });
    }
  });

  // ===========================================================================
  // 006 魔法調色盤小畫家
  // ===========================================================================
  registerGame({
    id: 'g006',
    num: 6,
    title: '魔法調色盤小畫家',
    category: 'preschool',
    ages: ['3-6', '7-8'],
    ageLabel: '幼稚園～低年級',
    sourceTag: 'YouTube 色彩爆款',
    icon: '🎨',
    bgmTrack: 2,
    rulesText: '挑選兩罐不同顏色的顏料倒進魔法鍋，調出小精靈想要的漂亮顏色！',
    setup(api) {
      const RECIPES = [
        { a: '紅', b: '黃', target: '橘色', hex: '#F97316', hint: '試試看紅色加黃色喔' },
        { a: '藍', b: '黃', target: '綠色', hex: '#22C55E', hint: '試試看藍色加黃色喔' },
        { a: '紅', b: '藍', target: '紫色', hex: '#A855F7', hint: '試試看紅色加藍色喔' },
        { a: '紅', b: '白', target: '粉紅色', hex: '#F472B6', hint: '試試看紅色加白色喔' },
        { a: '藍', b: '白', target: '天空藍', hex: '#38BDF8', hint: '試試看藍色加白色喔' },
        { a: '黑', b: '白', target: '灰色', hex: '#94A3B8', hint: '試試看黑色加白色喔' }
      ];

      const PAINTS = [
        { id: '紅', name: '紅色顏料', hex: '#EF4444' },
        { id: '黃', name: '黃色顏料', hex: '#FACC15' },
        { id: '藍', name: '藍色顏料', hex: '#2563EB' },
        { id: '白', name: '白色顏料', hex: '#F8FAFC' },
        { id: '黑', name: '黑色顏料', hex: '#1E293B' }
      ];

      const totalRounds = 3 + Math.min(4, Math.floor(api.level / 2));
      let done = 0;
      let curRecipe = null;
      let picked = [];
      let potColor = '#E2E8F0';
      let potBounce = 0;
      let potWobble = 0;
      let locked = false;
      const pourArcs = [];
      const rings = [];
      let lastDt = 0.016;

      // 五罐顏料桶精準水平置中（136, 268, 400, 532, 664）
      function getBucketPos(i) {
        return { bx: 136 + i * 132, by: 382 };
      }

      function setupRound() {
        locked = false;
        const maxPool = api.level <= 2 ? 3 : RECIPES.length;
        curRecipe = RECIPES[Math.floor(Math.random() * maxPool)];
        picked = [];
        potColor = '#E2E8F0';
        potBounce = 0.4;
        api.setScore(done, `調對 ${totalRounds} 種顏色`);
        const prompt = api.level <= 3
          ? `小精靈想變成「${curRecipe.target}」（提示：${curRecipe.hint}）`
          : `請選兩罐顏料，幫小精靈調出「${curRecipe.target}」！`;
        api.setPrompt(prompt, true);

        api.clearHotspots();
        PAINTS.forEach((p, i) => {
          const { bx, by } = getBucketPos(i);
          addSafeHotspot(api, 'paint_' + i, bx - 48, by - 52, 96, 104, p.name, () => addPaint(p, i), false);
        });
      }

      function addPaint(p, idx) {
        if (locked || picked.length >= 2) return;
        if (picked.length === 1 && picked[0].id === p.id) {
          api.sfx('bounce');
          api.speak(`已經倒過${p.name}囉，請選另一罐不同顏色的顏料喔！`);
          return;
        }
        picked.push(p);
        potColor = p.hex;
        potBounce = 1.0;
        const { bx, by } = getBucketPos(idx !== undefined ? idx : PAINTS.indexOf(p));
        pourArcs.push({ sx: bx, sy: by - 44, tx: 400, ty: 172, color: p.hex, life: 0.48, maxLife: 0.48 });
        rings.push({ x: 400, y: 174, r: 16, maxR: 86, color: p.hex, life: 0.38, maxLife: 0.38, lineWidth: 5 });
        api.sfx('pop');
        api.note(picked.length === 1 ? 64 : 69, 0.14);
        api.particles(400, 174, [p.hex, '#FFFFFF'], 14);
        api.speak(p.name);

        if (picked.length === 2) {
          locked = true;
          const ids = [picked[0].id, picked[1].id].sort().join('+');
          const ans = [curRecipe.a, curRecipe.b].sort().join('+');
          if (ids === ans) {
            potColor = curRecipe.hex;
            potBounce = 1.25;
            done++;
            api.sfx('magic');
            playComboNote(api, done, 0.16);
            api.setTimeout(() => playComboNote(api, done + 2, 0.18), 100);
            api.setTimeout(() => playComboNote(api, done + 4, 0.22), 200);
            safeFlash(api, curRecipe.hex, 0.2);
            safeShake(api, 2.8);
            safeHitstop(api, 0.025);
            safeIntensity(Math.min(1, 0.35 + (done / totalRounds) * 0.55));
            rings.push({ x: 400, y: 185, r: 28, maxR: 155, color: curRecipe.hex, life: 0.52, maxLife: 0.52, lineWidth: 7 });
            rings.push({ x: 640, y: 128, r: 20, maxR: 105, color: '#FEF08A', life: 0.48, maxLife: 0.48, lineWidth: 5 });
            api.particles(400, 195, [curRecipe.hex, '#FACC15', '#FFFFFF'], 36);
            api.particles(640, 128, [curRecipe.hex, '#FEF08A', '#FFFFFF'], 22);
            api.popupText(400, 138, `✨ 成功調出${curRecipe.target}！`, curRecipe.hex);
            api.speak(`哇！${picked[0].id}色加${picked[1].id}色變成漂亮的${curRecipe.target}囉！`);
            api.setScore(done, `調對 ${totalRounds} 種顏色`);
            api.setTimeout(() => {
              if (done >= totalRounds) api.winLevel(3, done * 25);
              else setupRound();
            }, 1200);
          } else {
            potWobble = 0.65;
            api.sfx('wrong');
            api.particles(400, 174, ['#94A3B8', '#CBD5E1', '#FFFFFF'], 14);
            api.popupText(400, 145, '顏色不對喔，再試一次！', '#E11D48');
            api.speak(`這樣調出來不是${curRecipe.target}喔，${curRecipe.hint}`);
            api.setTimeout(() => {
              picked = [];
              potColor = '#E2E8F0';
              locked = false;
            }, 950);
          }
        }
      }

      setupRound();

      api.onUpdate((dt) => {
        lastDt = dt;
        if (potBounce > 0) potBounce = Math.max(0, potBounce - dt * 2.6);
        if (potWobble > 0) potWobble = Math.max(0, potWobble - dt * 2.2);
        for (let i = pourArcs.length - 1; i >= 0; i--) {
          pourArcs[i].life -= dt;
          if (pourArcs[i].life <= 0) pourArcs.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'candy', elapsed);
        drawAmbientSparkles(ctx, elapsed, 12, '#FFFFFF');

        // 左上目標色卡（微幅呼吸光暈）
        const cardBob = Math.sin(elapsed * 2.4) * 3;
        api.draw.roundRect(ctx, 52, 60 + cardBob, 214, 150, 24, 'rgba(0,0,0,0.12)');
        api.draw.roundRect(ctx, 52, 54 + cardBob, 214, 150, 24, '#FFFFFF', curRecipe.hex, 5);
        api.draw.glossyBall(ctx, 159, 112 + cardBob, 35, curRecipe.hex, '#FFFFFF');
        api.draw.cuteFace(ctx, 159, 114 + cardBob, 22, 'happy');
        api.draw.text(ctx, `目標：${curRecipe.target}`, 159, 176 + cardBob, 22, '#1E293B');

        // 魔法大釜柔和底座投影＋壓扁回彈與晃動動畫
        const potSquash = potBounce > 0 ? Math.sin(potBounce * Math.PI * 2.5) * 0.12 * potBounce : 0;
        const potShakeX = potWobble > 0 ? Math.sin(potWobble * 38) * 8 * potWobble : 0;
        ctx.save();
        ctx.fillStyle = 'rgba(15,23,42,0.18)';
        ctx.beginPath();
        ctx.ellipse(400 + potShakeX, 294, 86, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(400 + potShakeX, 230);
        ctx.scale(Math.max(0.5, 1 + potSquash), Math.max(0.5, 1 - potSquash));

        // 左右圓耳握把
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(-84, -12, 16, Math.PI * 0.5, Math.PI * 1.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(84, -12, 16, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.stroke();

        api.draw.roundRect(ctx, -88, -66, 176, 128, 48, '#334155', '#0F172A', 5);
        // 鍋身光澤反光條
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.ellipse(-44, 0, 12, 34, -0.18, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.ellipse(0, -56, 78, 24, 0, 0, Math.PI * 2);
        ctx.fillStyle = potColor;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        // 鍋面漩渦反光波紋與咕嚕小泡泡
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, -56, Math.max(6, 36 + Math.sin(elapsed * 4) * 8), Math.max(3, 10 + Math.sin(elapsed * 4) * 2), 0, 0, Math.PI * 2);
        ctx.stroke();
        for (let b = 0; b < 3; b++) {
          const bx = -32 + b * 32;
          const by = -62 - Math.abs(Math.sin(elapsed * 3.4 + b)) * 14;
          api.draw.glossyBall(ctx, bx, by, 7 + b * 1.5, potColor, '#FFFFFF');
        }
        api.draw.text(ctx, picked.length ? picked.map(x => x.id).join(' ＋ ') : '點下方顏料倒入', 0, 10, 20, '#FFFFFF');
        ctx.restore();

        // 顏料拋物線傾倒魔法流光弧線
        pourArcs.forEach(arc => {
          const p = 1 - arc.life / arc.maxLife;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p * 0.7);
          ctx.strokeStyle = arc.color;
          ctx.lineWidth = Math.max(4, 14 * (1 - p * 0.5));
          ctx.lineCap = 'round';
          ctx.beginPath();
          const cx = (arc.sx + arc.tx) * 0.5;
          const cy = Math.min(arc.sy, arc.ty) - 95;
          ctx.moveTo(arc.sx, arc.sy);
          ctx.quadraticCurveTo(cx, cy, arc.tx, arc.ty);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.75)';
          ctx.lineWidth = Math.max(1.5, 4 * (1 - p * 0.5));
          ctx.stroke();
          ctx.restore();
        });

        // 右側戴皇冠小翅膀的色彩魔法小精靈（靈動振翅＋配對成功旋轉光芒）
        const spY = 128 + Math.sin(elapsed * 3.2) * 8;
        const isMatched = picked.length === 2 && potColor === curRecipe.hex;
        if (isMatched) {
          drawSunburst(ctx, 640, spY, 86, elapsed, 'rgba(250, 204, 21, 0.36)');
        }
        const wingFlap = Math.sin(elapsed * (isMatched ? 22 : 11)) * 0.28;
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.82)';
        ctx.strokeStyle = '#93C5FD';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(596, spY - 4, 23, 13, -0.35 + wingFlap, 0, Math.PI * 2);
        ctx.ellipse(684, spY - 4, 23, 13, 0.35 - wingFlap, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        api.draw.glossyBall(ctx, 640, spY, isMatched ? 50 : 46, isMatched ? curRecipe.hex : '#FFFFFF', isMatched ? '#FACC15' : '#94A3B8');
        api.draw.cuteFace(ctx, 640, spY + 4, 34, isMatched ? 'excited' : 'happy');
        api.draw.star(ctx, 640, spY - 52, 15, 6.5, 5, '#FACC15', '#CA8A04');

        // 下方五罐水平置中立體顏料桶（懸停浮起＋選中微傾倒）
        PAINTS.forEach((p, i) => {
          const { bx, by } = getBucketPos(i);
          const isChosen = picked.some(item => item.id === p.id);
          const isHover = !locked && Math.abs(api.pointer.x - bx) <= 46 && Math.abs(api.pointer.y - by) <= 52;
          const dy = isChosen ? -14 : (isHover ? -7 : Math.sin(elapsed * 2.5 + i) * 2);
          const tilt = isChosen ? (bx < 400 ? 0.14 : (bx > 400 ? -0.14 : 0)) : 0;

          ctx.save();
          ctx.fillStyle = 'rgba(15,23,42,0.14)';
          ctx.beginPath();
          ctx.ellipse(bx, by + 54, 40, 9, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.translate(bx, by + dy);
          ctx.rotate(tilt);

          // 金屬提把弧線
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, -34, 34, Math.PI, 0);
          ctx.stroke();

          api.draw.roundRect(ctx, -42, -38, 84, 86, 16, p.hex, isChosen ? '#F59E0B' : (isHover ? '#FFFFFF' : '#334155'), isChosen || isHover ? 5 : 4);
          api.draw.roundRect(ctx, -46, -42, 92, 14, 7, '#E2E8F0', '#334155', 3);
          // 罐身白色高光條與滴落顏料裝飾
          ctx.fillStyle = 'rgba(255,255,255,0.36)';
          ctx.fillRect(-32, -22, 8, 56);
          api.draw.text(ctx, p.id, 0, 8, 28, p.id === '白' || p.id === '黃' ? '#1E293B' : '#FFFFFF');
          ctx.restore();
        });

        updateAndDrawRings(ctx, rings, lastDt);
      });
    }
  });

  // ===========================================================================
  // 007 比大小歡樂蹺蹺板
  // ===========================================================================
  registerGame({
    id: 'g007',
    num: 7,
    title: '比大小歡樂蹺蹺板',
    category: 'preschool',
    ages: ['3-6', '7-8'],
    ageLabel: '幼稚園 3–6歲',
    sourceTag: 'ABCya 邏輯爆款',
    icon: '⚖️',
    bgmTrack: 0,
    rulesText: '聽聽看題目問哪一個比較重或比較輕？點選正確的角色吧！',
    setup(api) {
      const ITEMS = [
        { name: '小螞蟻', emoji: '🐜', weight: 1 },
        { name: '紅櫻桃', emoji: '🍒', weight: 2 },
        { name: '小老鼠', emoji: '🐭', weight: 4 },
        { name: '小花貓', emoji: '🐱', weight: 8 },
        { name: '大西瓜', emoji: '🍉', weight: 12 },
        { name: '小綿羊', emoji: '🐑', weight: 25 },
        { name: '大獅子', emoji: '🦁', weight: 60 },
        { name: '大公車', emoji: '🚌', weight: 150 },
        { name: '大象', emoji: '🐘', weight: 220 },
        { name: '藍鯨魚', emoji: '🐋', weight: 500 }
      ];

      const totalRounds = 4 + Math.min(5, Math.floor(api.level / 2));
      let round = 0;
      let leftItem = null;
      let rightItem = null;
      let askHeavy = true;
      let locked = false;
      let winnerSide = null;
      let wrongShakeSide = null;
      let wrongShakeTimer = 0;
      let curTilt = 0;
      let tiltVel = 0;
      const rings = [];
      let lastDt = 0.016;

      function nextPair() {
        locked = false;
        winnerSide = null;
        wrongShakeSide = null;
        wrongShakeTimer = 0;
        const a = ITEMS[Math.floor(Math.random() * ITEMS.length)];
        let b = ITEMS[Math.floor(Math.random() * ITEMS.length)];
        while (b.weight === a.weight) {
          b = ITEMS[Math.floor(Math.random() * ITEMS.length)];
        }
        leftItem = a;
        rightItem = b;
        askHeavy = api.level <= 2 ? true : Math.random() < 0.55;
        api.setScore(round, `共 ${totalRounds} 題`);
        const q = askHeavy
          ? `請問「${leftItem.name}」跟「${rightItem.name}」，哪一個比較大、比較重呢？`
          : `請問「${leftItem.name}」跟「${rightItem.name}」，哪一個比較小、比較輕呢？`;
        api.setPrompt(q, true);

        // 完整涵蓋蹺蹺板傾斜上下的點擊區，絕不漏點
        api.clearHotspots();
        addSafeHotspot(api, 'left', 125, 130, 210, 230, leftItem.name, () => choose('left'), false);
        addSafeHotspot(api, 'right', 465, 130, 210, 230, rightItem.name, () => choose('right'), false);
      }

      function choose(side) {
        if (locked) return;
        const picked = side === 'left' ? leftItem : rightItem;
        const other = side === 'left' ? rightItem : leftItem;
        const ok = askHeavy ? picked.weight > other.weight : picked.weight < other.weight;
        if (ok) {
          locked = true;
          winnerSide = side;
          round++;
          api.sfx('correct');
          playComboNote(api, round - 1, 0.16);
          api.setTimeout(() => playComboNote(api, round + 1, 0.18), 110);
          safeShake(api, 2.4);
          safeFlash(api, '#FEF08A', 0.16);
          safeHitstop(api, 0.02);
          safeIntensity(Math.min(1, 0.35 + (round / totalRounds) * 0.55));
          const cx = side === 'left' ? 230 : 570;
          rings.push({ x: cx, y: 235, r: 24, maxR: 125, color: '#22C55E', life: 0.45, maxLife: 0.45, lineWidth: 6 });
          api.particles(cx, 220, ['#22C55E', '#FACC15', '#FFFFFF'], 30);
          // 較重那側觸地時揚起小草花粒子
          const heavyX = leftItem.weight > rightItem.weight ? 185 : 615;
          api.particles(heavyX, 392, ['#86EFAC', '#FDE047', '#FFFFFF'], 14);
          api.popupText(cx, 135, '答對囉！', '#16A34A');
          api.speak(`答對了！${picked.name}比較${askHeavy ? '重' : '輕'}！`);
          api.setScore(round, `共 ${totalRounds} 題`);
          api.setTimeout(() => {
            if (round >= totalRounds) api.winLevel(3, round * 20);
            else nextPair();
          }, 1050);
        } else {
          wrongShakeSide = side;
          wrongShakeTimer = 0.45;
          api.sfx('wrong');
          api.speak(`再想一想喔，我們要找比較${askHeavy ? '重' : '輕'}的那一個！`);
        }
      }

      nextPair();

      api.onUpdate((dt, elapsed) => {
        lastDt = dt;
        if (wrongShakeTimer > 0) wrongShakeTimer = Math.max(0, wrongShakeTimer - dt);
        const targetTilt = locked
          ? (leftItem.weight > rightItem.weight ? -0.19 : 0.19)
          : Math.sin(elapsed * 2.1) * 0.045;
        // 彈性物理蹺蹺板阻尼擺盪
        const force = (targetTilt - curTilt) * 42;
        tiltVel = (tiltVel + force * dt) * Math.pow(0.08, dt);
        curTilt += tiltVel * dt;
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'meadow', elapsed);
        drawAmbientSkyBirds(ctx, elapsed);
        drawAmbientButterflies(ctx, elapsed, 2);
        drawAmbientSparkles(ctx, elapsed, 7, '#FEF9C3');

        // 精緻公園草地與搖曳五瓣小花朵
        drawMeadowFlower(ctx, 64, 446, 1.05, '#FB7185', elapsed);
        drawMeadowFlower(ctx, 148, 462, 0.85, '#FACC15', elapsed);
        drawMeadowFlower(ctx, 275, 456, 0.9, '#C084FC', elapsed);
        drawMeadowFlower(ctx, 528, 458, 0.9, '#38BDF8', elapsed);
        drawMeadowFlower(ctx, 656, 462, 0.85, '#FACC15', elapsed);
        drawMeadowFlower(ctx, 738, 446, 1.05, '#FB7185', elapsed);

        // 題目重點提示徽章
        api.draw.roundRect(ctx, 290, 24, 220, 46, 23, 'rgba(0,0,0,0.12)');
        api.draw.roundRect(ctx, 290, 20, 220, 46, 23, '#FFFFFF', askHeavy ? '#EA580C' : '#0284C7', 4);
        api.draw.text(ctx, askHeavy ? '請找：比較重 ⬇️' : '請找：比較輕 ⬆️', 400, 44, 21, askHeavy ? '#C2410C' : '#0369A1');

        const hoverLeft = !locked && api.pointer.x >= 125 && api.pointer.x <= 335 && api.pointer.y >= 130 && api.pointer.y <= 360;
        const hoverRight = !locked && api.pointer.x >= 465 && api.pointer.x <= 675 && api.pointer.y >= 130 && api.pointer.y <= 360;

        // 精緻蹺蹺板底座（地面柔和投影＋木質橫墊＋立體彩繪三角支座＋中央金色轉軸）
        ctx.save();
        ctx.fillStyle = 'rgba(15,23,42,0.18)';
        ctx.beginPath();
        ctx.ellipse(400, 450, 92, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        api.draw.roundRect(ctx, 332, 430, 136, 18, 9, '#92400E', '#451A03', 3);
        const baseGrad = ctx.createLinearGradient(355, 345, 445, 434);
        baseGrad.addColorStop(0, '#FB923C');
        baseGrad.addColorStop(1, '#C2410C');
        ctx.fillStyle = baseGrad;
        ctx.strokeStyle = '#7C2D12';
        ctx.lineWidth = 4;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(400, 340);
        ctx.lineTo(448, 432);
        ctx.lineTo(352, 432);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 旋轉橫樑、兩端安全握把與左右角色卡片
        ctx.translate(400, 345);
        ctx.rotate(curTilt);

        // 左右安全小扶手握把
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-88, -12);
        ctx.lineTo(-88, -32);
        ctx.lineTo(-70, -32);
        ctx.moveTo(88, -12);
        ctx.lineTo(88, -32);
        ctx.lineTo(70, -32);
        ctx.stroke();

        api.draw.roundRect(ctx, -270, -13, 540, 26, 13, '#F59E0B', '#FFFFFF', 3.5);

        // 左角色托盤與卡片（含呼吸動態、答對光芒、選錯晃動與懸停放大）
        const leftShake = wrongShakeSide === 'left' && wrongShakeTimer > 0 ? Math.sin(wrongShakeTimer * 44) * 8 : 0;
        const leftWin = winnerSide === 'left';
        const leftScale = leftWin ? 1.07 + Math.sin(elapsed * 14) * 0.04 : (hoverLeft ? 1.05 : 1);
        api.draw.roundRect(ctx, -225, -22, 110, 10, 5, '#0284C7');
        ctx.save();
        ctx.translate(-170 + leftShake, -100);
        if (leftWin) drawSunburst(ctx, 0, 0, 112, elapsed, 'rgba(34, 197, 94, 0.3)');
        ctx.scale(leftScale, leftScale);
        api.draw.roundRect(ctx, -85, -72, 170, 156, 24, 'rgba(0,0,0,0.14)');
        api.draw.roundRect(ctx, -85, -78, 170, 156, 24, '#FFFFFF', leftWin ? '#22C55E' : (hoverLeft ? '#FACC15' : '#38BDF8'), leftWin || hoverLeft ? 5.5 : 4.5);
        const leftBreath = 1 + Math.sin(elapsed * 3.5) * 0.045;
        ctx.save();
        ctx.translate(0, -14);
        ctx.scale(leftBreath, 2 - leftBreath);
        api.draw.emoji(ctx, leftItem.emoji, 0, 0, 68, Math.sin(elapsed * 2.6) * 0.05);
        ctx.restore();
        api.draw.text(ctx, leftItem.name, 0, 56, 22, '#1E293B');
        ctx.restore();

        // 右角色托盤與卡片
        const rightShake = wrongShakeSide === 'right' && wrongShakeTimer > 0 ? Math.sin(wrongShakeTimer * 44) * 8 : 0;
        const rightWin = winnerSide === 'right';
        const rightScale = rightWin ? 1.07 + Math.sin(elapsed * 14) * 0.04 : (hoverRight ? 1.05 : 1);
        api.draw.roundRect(ctx, 115, -22, 110, 10, 5, '#E11D48');
        ctx.save();
        ctx.translate(170 + rightShake, -100);
        if (rightWin) drawSunburst(ctx, 0, 0, 112, elapsed, 'rgba(34, 197, 94, 0.3)');
        ctx.scale(rightScale, rightScale);
        api.draw.roundRect(ctx, -85, -72, 170, 156, 24, 'rgba(0,0,0,0.14)');
        api.draw.roundRect(ctx, -85, -78, 170, 156, 24, '#FFFFFF', rightWin ? '#22C55E' : (hoverRight ? '#FACC15' : '#FB7185'), rightWin || hoverRight ? 5.5 : 4.5);
        const rightBreath = 1 + Math.sin(elapsed * 3.5 + 1.5) * 0.045;
        ctx.save();
        ctx.translate(0, -14);
        ctx.scale(rightBreath, 2 - rightBreath);
        api.draw.emoji(ctx, rightItem.emoji, 0, 0, 68, Math.sin(elapsed * 2.6 + 1.5) * 0.05);
        ctx.restore();
        api.draw.text(ctx, rightItem.name, 0, 56, 22, '#1E293B');
        ctx.restore();

        // 中心金色軸承大鉚釘
        api.draw.glossyBall(ctx, 0, 0, 15, '#FACC15', '#78350F');
        ctx.restore();

        updateAndDrawRings(ctx, rings, lastDt);
      });
    }
  });

  // ===========================================================================
  // 008 影子捉迷藏配對
  // ===========================================================================
  registerGame({
    id: 'g008',
    num: 8,
    title: '影子捉迷藏配對',
    category: 'preschool',
    ages: ['3-6'],
    ageLabel: '幼稚園 3–6歲',
    sourceTag: '視覺認知爆款',
    icon: '🦕',
    bgmTrack: 1,
    rulesText: '看上面的神祕黑影，把下面對應的可愛圖案拖上去配對吧！',
    setup(api) {
      const POOL = [
        { name: '暴龍', emoji: '🦖' },
        { name: '小飛機', emoji: '✈️' },
        { name: '大螃蟹', emoji: '🦀' },
        { name: '小兔子', emoji: '🐰' },
        { name: '花蝴蝶', emoji: '🦋' },
        { name: '大帆船', emoji: '⛵' },
        { name: '長頸鹿', emoji: '🦒' },
        { name: '消防車', emoji: '🚒' }
      ];

      const n = Math.min(5, 3 + Math.floor((api.level - 1) / 3));
      const chosen = POOL.slice().sort(() => Math.random() - 0.5).slice(0, n);
      const stepX = api.W / (n + 1);

      const shadows = chosen.map((item, i) => ({
        item,
        x: stepX * (i + 1),
        y: 152,
        matched: false,
        revealAnim: 0
      }));

      const cards = chosen.slice().sort(() => Math.random() - 0.5).map((item, i) => ({
        item,
        homeX: stepX * (i + 1),
        homeY: 368,
        x: stepX * (i + 1),
        y: 368,
        done: false,
        returning: false
      }));

      let dragCard = null;
      let selectedCard = null;
      let doneCount = 0;
      const rings = [];
      const dragTrail = [];
      let lastDt = 0.016;
      api.setScore(0, `配對 ${n} 個影子`);
      api.setPrompt('仔細看看上面的黑影是誰？把下面的彩色圖案拉上去配對！', true);

      function matchPair(card, sh) {
        sh.matched = true;
        sh.revealAnim = 1.0;
        card.done = true;
        card.returning = false;
        selectedCard = null;
        doneCount++;
        api.sfx('correct');
        playComboNote(api, doneCount - 1, 0.16);
        safeShake(api, 2.2);
        safeHitstop(api, 0.02);
        safeFlash(api, '#FEF08A', 0.16);
        safeIntensity(Math.min(1, 0.35 + (doneCount / n) * 0.55));
        rings.push({ x: sh.x, y: sh.y, r: 24, maxR: 108, color: '#22C55E', life: 0.44, maxLife: 0.44, lineWidth: 6 });
        rings.push({ x: sh.x, y: sh.y, r: 14, maxR: 78, color: '#FACC15', life: 0.34, maxLife: 0.34, lineWidth: 3.5 });
        api.particles(sh.x, sh.y, ['#FACC15', '#22C55E', '#38BDF8', '#FFFFFF'], 28);
        api.popupText(sh.x, sh.y - 52, `${sh.item.name}配對成功！`, '#16A34A');
        api.speak(`找到${sh.item.name}的影子囉！`);
        api.setScore(doneCount, `配對 ${n} 個影子`);
        refreshHotspots();
        if (doneCount >= n) {
          api.sfx('star');
          api.setTimeout(() => api.winLevel(3, n * 25), 550);
        }
      }

      function refreshHotspots() {
        api.clearHotspots();
        shadows.forEach((sh, idx) => {
          addSafeHotspot(api, 'sh_' + idx, sh.x - 56, sh.y - 56, 112, 118, sh.matched ? sh.item.name : '這是誰的影子呢？', null, false);
        });
        cards.forEach((c, idx) => {
          if (!c.done) {
            addSafeHotspot(api, 'c_' + idx, c.x - 54, c.y - 54, 108, 112, c.item.name, null, false);
          }
        });
      }
      refreshHotspots();

      api.onUpdate((dt) => {
        lastDt = dt;
        shadows.forEach(sh => {
          if (sh.revealAnim > 0) sh.revealAnim = Math.max(0, sh.revealAnim - dt * 2.5);
        });
        cards.forEach(c => {
          if (c.returning && dragCard !== c && !c.done) {
            c.x += (c.homeX - c.x) * Math.min(1, dt * 14);
            c.y += (c.homeY - c.y) * Math.min(1, dt * 14);
            if (Math.hypot(c.x - c.homeX, c.y - c.homeY) < 1.2) {
              c.x = c.homeX;
              c.y = c.homeY;
              c.returning = false;
            }
          }
        });
        for (let i = dragTrail.length - 1; i >= 0; i--) {
          dragTrail[i].life -= dt;
          if (dragTrail[i].life <= 0) dragTrail.splice(i, 1);
        }
      });

      api.onPointerDown((px, py) => {
        // 支援 iPad 點一下圖卡、再點一下上方影子完成配對
        if (selectedCard && !selectedCard.done) {
          const hitSh = shadows.find(s => !s.matched && Math.hypot(px - s.x, py - s.y) <= 64);
          if (hitSh) {
            if (hitSh.item.name === selectedCard.item.name) {
              matchPair(selectedCard, hitSh);
            } else {
              api.sfx('bounce');
              rings.push({ x: hitSh.x, y: hitSh.y, r: 28, maxR: 68, color: '#94A3B8', life: 0.25, maxLife: 0.25, lineWidth: 3 });
              api.speak('形狀不太一樣喔，再仔細看看影子！');
            }
            return;
          }
        }

        for (let i = cards.length - 1; i >= 0; i--) {
          const c = cards[i];
          if (c.done) continue;
          if (Math.hypot(px - c.x, py - c.y) <= 58) {
            dragCard = c;
            dragCard.returning = false;
            selectedCard = c;
            api.sfx('pop');
            api.speak(c.item.name);
            break;
          }
        }
      });

      api.onPointerMove((px, py) => {
        if (dragCard) {
          dragCard.x = px;
          dragCard.y = py;
          dragTrail.push({ x: px, y: py, life: 0.3, maxLife: 0.3 });
          if (dragTrail.length > 20) dragTrail.shift();
        }
      });

      api.onPointerUp(() => {
        if (!dragCard) return;
        const sh = shadows.find(s => !s.matched && s.item.name === dragCard.item.name);
        if (sh && Math.hypot(dragCard.x - sh.x, dragCard.y - sh.y) <= 80) {
          matchPair(dragCard, sh);
        } else {
          if (Math.hypot(dragCard.x - dragCard.homeX, dragCard.y - dragCard.homeY) > 18) {
            api.sfx('bounce');
          }
          dragCard.returning = true;
        }
        dragCard = null;
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'sunny', elapsed);
        drawAmbientSkyBirds(ctx, elapsed);
        drawAmbientButterflies(ctx, elapsed, 2);
        drawMeadowFlower(ctx, 56, 464, 0.9, '#FB7185', elapsed);
        drawMeadowFlower(ctx, 744, 464, 0.9, '#FACC15', elapsed);

        // 上排神祕剪影卡（純白高對比底色，100% 維持剪影輪廓清晰無遮擋！）
        shadows.forEach(s => {
          const nearMatch = dragCard && !s.matched && Math.hypot(dragCard.x - s.x, dragCard.y - s.y) <= 82;
          const popWave = s.revealAnim > 0 ? Math.sin(s.revealAnim * Math.PI * 2) * 0.14 * s.revealAnim : 0;
          ctx.save();
          ctx.translate(s.x, s.y);
          if (s.matched && s.revealAnim > 0) {
            drawSunburst(ctx, 0, 0, 96, elapsed, 'rgba(250, 204, 21, 0.34)');
          }
          ctx.scale(Math.max(0.5, 1 + popWave), Math.max(0.5, 1 - popWave * 0.7));
          api.draw.roundRect(ctx, -58, -52, 116, 120, 24, 'rgba(0,0,0,0.12)');
          api.draw.roundRect(ctx, -58, -58, 116, 120, 24, '#FFFFFF', s.matched ? '#22C55E' : (nearMatch ? '#F59E0B' : '#94A3B8'), nearMatch ? 5.5 : 4.5);
          if (s.matched) {
            api.draw.emoji(ctx, s.item.emoji, 0, -8, 62, Math.sin(elapsed * 3.2) * 0.05);
            api.draw.text(ctx, s.item.name, 0, 42, 18, '#15803D');
          } else {
            drawSilhouette(ctx, api, s.item.emoji, 0, -6, 62);
            api.draw.text(ctx, '？', 36, -34, 22, '#64748B');
          }
          ctx.restore();
        });

        // 拖曳金粉軌跡
        dragTrail.forEach(tr => {
          const a = Math.max(0, tr.life / tr.maxLife);
          ctx.save();
          ctx.globalAlpha = a * 0.65;
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, Math.max(1.5, 8 * a), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 下排彩色配對卡（未拖曳自然呼吸、拖曳時放大投影置頂）
        const drawCards = cards.slice().sort((a, b) => (a === dragCard ? 1 : b === dragCard ? -1 : 0));
        drawCards.forEach((c, idx) => {
          if (c.done) return;
          const isDrag = dragCard === c;
          const isSel = selectedCard === c && !dragCard;
          const bob = isDrag ? 0 : Math.sin(elapsed * 3 + idx * 1.4) * 3;
          const sc = isDrag ? 1.1 : (isSel ? 1.06 : 1 + Math.sin(elapsed * 3.4 + idx) * 0.025);
          ctx.save();
          ctx.translate(c.x, c.y + bob);
          ctx.scale(sc, sc);
          api.draw.roundRect(ctx, -55, isDrag ? -42 : -48, 110, 114, 22, isDrag ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.14)');
          api.draw.roundRect(ctx, -55, -54, 110, 114, 22, '#FEF9C3', isSel || isDrag ? '#F97316' : '#FACC15', isSel || isDrag ? 5.5 : 4);
          api.draw.emoji(ctx, c.item.emoji, 0, -10, 58, isDrag ? Math.sin(elapsed * 10) * 0.06 : 0);
          api.draw.text(ctx, c.item.name, 0, 39, 18, '#1E293B');
          ctx.restore();
        });

        updateAndDrawRings(ctx, rings, lastDt);
      });
    }
  });

  // ===========================================================================
  // 009 小雞點點數數看 (1-20)
  // ===========================================================================
  registerGame({
    id: 'g009',
    num: 9,
    title: '小雞點點數數看',
    category: 'preschool',
    ages: ['3-6', '7-8'],
    ageLabel: '幼稚園 3–6歲',
    sourceTag: '數感啟蒙爆款',
    icon: '🐥',
    bgmTrack: 0,
    rulesText: '點一點草地上的小黃雞，跟著語音一隻一隻數進溫馨紅頂雞舍裡！',
    setup(api) {
      const target = Math.min(18, 2 + api.level * 2);
      const totalChicks = target + 3;
      let counted = 0;
      let coopBounce = 0;
      const chicks = [];
      const rings = [];
      const starTrails = [];
      let lastDt = 0.016;

      for (let i = 0; i < totalChicks; i++) {
        const col = i % 6;
        const row = Math.floor(i / 6);
        chicks.push({
          id: 'ch_' + i,
          x: 68 + col * 82 + Math.random() * 18,
          y: 120 + row * 86 + Math.random() * 16,
          sx: 0,
          sy: 0,
          vx: (Math.random() < 0.5 ? -1 : 1) * (18 + Math.random() * 20),
          vy: (Math.random() < 0.5 ? -1 : 1) * (18 + Math.random() * 20),
          inCoop: false,
          flightT: 0,
          coopIndex: -1
        });
      }

      api.setScore(`0 / ${target} 隻`);
      api.setPrompt(`請幫雞媽媽點選「${target}」隻小黃雞回家睡覺！`, true);

      api.onPointerDown((px, py) => {
        if (counted >= target) return;
        for (let i = 0; i < chicks.length; i++) {
          const ch = chicks[i];
          if (ch.inCoop) continue;
          if (Math.hypot(px - ch.x, py - ch.y) <= 46) {
            ch.inCoop = true;
            ch.sx = ch.x;
            ch.sy = ch.y;
            ch.flightT = 0;
            ch.coopIndex = counted;
            counted++;
            api.sfx('pop');
            playComboNote(api, counted - 1, 0.15);
            safeIntensity(Math.min(1, 0.3 + (counted / target) * 0.6));
            rings.push({ x: ch.x, y: ch.y, r: 14, maxR: 64, color: '#FACC15', life: 0.34, maxLife: 0.34, lineWidth: 4.5 });
            api.particles(ch.x, ch.y, ['#FACC15', '#FEF08A', '#FFFFFF'], 20);
            api.popupText(ch.x, ch.y - 26, String(counted), '#EA580C');
            api.speak(`${counted}！`, { rate: 1.08 });
            api.setScore(`${counted} / ${target} 隻`);

            if (counted >= target) {
              api.sfx('star');
              safeFlash(api, '#FEF08A', 0.2);
              api.setTimeout(() => {
                api.winLevel(3, target * 15, `太棒了！總共數了 ${target} 隻小雞回家囉！`);
              }, 750);
            }
            break;
          }
        }
      });

      api.onUpdate((dt) => {
        lastDt = dt;
        if (coopBounce > 0) coopBounce = Math.max(0, coopBounce - dt * 3.2);
        for (let i = starTrails.length - 1; i >= 0; i--) {
          starTrails[i].life -= dt;
          if (starTrails[i].life <= 0) starTrails.splice(i, 1);
        }

        api.clearHotspots();
        addSafeHotspot(api, 'coop_house', 565, 65, 220, 405, `小雞的家，已經回來 ${counted} 隻，目標 ${target} 隻`, null, true);

        chicks.forEach(ch => {
          if (ch.inCoop) {
            const tx = 602 + (ch.coopIndex % 4) * 44;
            const ty = 205 + Math.floor(ch.coopIndex / 4) * 44;
            if (ch.flightT < 1) {
              ch.flightT = Math.min(1, ch.flightT + dt * 2.3);
              const u = ch.flightT;
              const ease = 1 - Math.pow(1 - u, 2.2);
              ch.x = ch.sx + (tx - ch.sx) * ease;
              ch.y = ch.sy + (ty - ch.sy) * ease - Math.sin(u * Math.PI) * 95;
              if (Math.random() < 0.5) {
                starTrails.push({ x: ch.x, y: ch.y, life: 0.32, maxLife: 0.32 });
              }
              if (ch.flightT >= 1) {
                coopBounce = 1.0;
                rings.push({ x: tx, y: ty, r: 8, maxR: 38, color: '#FACC15', life: 0.28, maxLife: 0.28, lineWidth: 3 });
              }
            } else {
              ch.x += (tx - ch.x) * 8 * dt;
              ch.y += (ty - ch.y) * 8 * dt;
            }
          } else {
            ch.x += ch.vx * dt;
            ch.y += ch.vy * dt;
            // 安全絕對值反彈夾回邊界，絕不卡牆抖動
            if (ch.x < 58) { ch.x = 58; ch.vx = Math.abs(ch.vx); }
            else if (ch.x > 518) { ch.x = 518; ch.vx = -Math.abs(ch.vx); }
            if (ch.y < 112) { ch.y = 112; ch.vy = Math.abs(ch.vy); }
            else if (ch.y > 436) { ch.y = 436; ch.vy = -Math.abs(ch.vy); }
            addSafeHotspot(api, ch.id, ch.x - 32, ch.y - 32, 64, 64, '可愛小黃雞，點一下數回家', null, false);
          }
        });
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'meadow', elapsed);
        drawAmbientSkyBirds(ctx, elapsed);
        drawAmbientButterflies(ctx, elapsed, 2);

        // 草地微笑小花點綴
        drawMeadowFlower(ctx, 88, 464, 0.9, '#FB7185', elapsed);
        drawMeadowFlower(ctx, 265, 468, 0.85, '#FACC15', elapsed);
        drawMeadowFlower(ctx, 445, 462, 0.95, '#C084FC', elapsed);

        // =====================================================================
        // 右側精緻「小雞的家」：磚紅煙囪＋冒小雲煙＋紅色三角斜屋頂＋拱窗＋白色尖頭木柵欄
        // =====================================================================
        const houseX = 568;
        const houseW = 212;
        const roofPeakX = houseX + houseW * 0.5;
        const cBounceY = coopBounce > 0 ? Math.sin(coopBounce * Math.PI) * 6 : 0;

        // 煙囪冒出的可愛小圓煙朵
        ctx.save();
        for (let s = 0; s < 3; s++) {
          const prog = ((elapsed * 0.6 + s * 0.33) % 1);
          ctx.globalAlpha = (1 - prog) * 0.72;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(734 + Math.sin(elapsed * 2 + s) * 5, 62 - prog * 36, Math.max(3, 7 + prog * 9), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // 雞舍柔和投影與到達彈性跳動
        ctx.save();
        ctx.translate(0, -cBounceY);
        // 磚紅立體小煙囪
        api.draw.roundRect(ctx, 718, 66, 30, 56, 5, '#B91C1C', '#7F1D1D', 3);
        api.draw.roundRect(ctx, 713, 62, 40, 11, 4, '#EF4444', '#7F1D1D', 2.5);

        // 雞舍溫暖米黃木牆主體
        api.draw.roundRect(ctx, houseX, 132, houseW, 332, 20, '#FEF3C7', '#D97706', 5);
        api.draw.roundRect(ctx, houseX + 12, 172, houseW - 24, 255, 16, '#FFFBEB', '#FCD34D', 2.5);

        // 可愛紅色三角屋頂與白色波浪屋簷
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(roofPeakX, 56);
        ctx.lineTo(houseX + houseW + 16, 140);
        ctx.lineTo(houseX - 16, 140);
        ctx.closePath();
        const rg = ctx.createLinearGradient(0, 56, 0, 140);
        rg.addColorStop(0, '#F87171');
        rg.addColorStop(0.5, '#EF4444');
        rg.addColorStop(1, '#DC2626');
        ctx.fillStyle = rg;
        ctx.fill();
        ctx.lineWidth = 4.5;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#991B1B';
        ctx.stroke();

        // 閣樓圓形小天窗
        ctx.fillStyle = '#BAE6FD';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(roofPeakX, 106, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // 屋簷計數招牌
        api.draw.roundRect(ctx, houseX + 18, 138, houseW - 36, 34, 14, '#EF4444', '#FFFFFF', 2.5);
        api.draw.text(ctx, `小雞的家 (${counted} / ${target})`, roofPeakX, 155, 18, '#FFFFFF');

        // 先畫屋內已經落地安頓的可愛小雞（溫暖搖擺呼吸）
        chicks.forEach((ch, idx) => {
          if (!ch.inCoop || ch.flightT < 1) return;
          const cozyBob = Math.sin(elapsed * 3.5 + idx) * 2.5;
          api.draw.emoji(ctx, '🐥', ch.x, ch.y + cozyBob, 35, Math.sin(elapsed * 2.6 + idx) * 0.08);
        });

        // 雞舍前方整排精緻白色尖頭木柵欄！
        ctx.save();
        api.draw.roundRect(ctx, houseX - 6, 434, houseW + 12, 8, 4, '#E2E8F0', '#94A3B8', 1.5);
        api.draw.roundRect(ctx, houseX - 6, 450, houseW + 12, 8, 4, '#E2E8F0', '#94A3B8', 1.5);
        for (let px = houseX + 4; px <= houseX + houseW - 18; px += 24) {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px + 7, 416);
          ctx.lineTo(px + 14, 426);
          ctx.lineTo(px + 14, 466);
          ctx.lineTo(px, 466);
          ctx.lineTo(px, 426);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
        ctx.restore();

        // 飛回家途中的星光軌跡
        starTrails.forEach(st => {
          const a = Math.max(0, st.life / st.maxLife);
          ctx.save();
          ctx.globalAlpha = a * 0.85;
          api.draw.star(ctx, st.x, st.y, Math.max(2, 9 * a), Math.max(1, 4 * a), 5, '#FEF08A');
          ctx.restore();
        });

        // 草地上蹦蹦跳跳的小黃雞（動態朝向＋跳躍壓扁回彈＋投影縮放）
        chicks.forEach((ch, idx) => {
          if (ch.inCoop && ch.flightT >= 1) return;
          if (ch.inCoop && ch.flightT < 1) {
            // 正在高跳飛往雞舍的小黃雞
            const fScale = 1.15 - ch.flightT * 0.25;
            ctx.save();
            ctx.translate(ch.x, ch.y);
            ctx.scale(fScale, fScale);
            api.draw.emoji(ctx, '🐥', 0, 0, 48, Math.sin(ch.flightT * Math.PI * 2) * 0.2);
            ctx.restore();
            return;
          }
          const phase = Math.sin(elapsed * 5.6 + idx);
          const hop = Math.abs(phase) * 9;
          const squash = hop < 2 ? 0.1 : -0.06;
          const shadowScale = Math.max(0.65, 1 - hop * 0.03);
          const faceDir = ch.vx < 0 ? 1 : -1;
          ctx.save();
          ctx.fillStyle = 'rgba(0,0,0,0.14)';
          ctx.beginPath();
          ctx.ellipse(ch.x, ch.y + 22, Math.max(6, 18 * shadowScale), Math.max(2, 6 * shadowScale), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.translate(ch.x, ch.y - hop);
          ctx.scale(faceDir * (1 + squash), 1 - squash);
          api.draw.emoji(ctx, '🐥', 0, 0, 50);
          ctx.restore();
        });

        updateAndDrawRings(ctx, rings, lastDt);
      });
    }
  });

  // ===========================================================================
  // 010 躲貓貓翻翻屋
  // ===========================================================================
  registerGame({
    id: 'g010',
    num: 10,
    title: '躲貓貓翻翻屋',
    category: 'preschool',
    ages: ['3-6'],
    ageLabel: '幼稚園 3–6歲',
    sourceTag: '幼兒互動繪本風',
    icon: '🏠',
    bgmTrack: 8,
    rulesText: '禮物盒、小帳篷跟玩具桶在搖動！仔細聽要找誰，翻開躲貓貓的好朋友！',
    setup(api) {
      const FRIENDS = [
        { name: '長耳朵小兔', emoji: '🐰' },
        { name: '可愛小熊貓', emoji: '🐼' },
        { name: '小猴子', emoji: '🐵' },
        { name: '小無尾熊', emoji: '🐨' },
        { name: '小狐狸', emoji: '🦊' },
        { name: '小老虎', emoji: '🐯' }
      ];
      const COVER_KINDS = ['gift', 'bush', 'tent', 'box', 'sofa', 'bucket'];

      const boxCount = Math.min(6, 3 + Math.floor(api.level / 2));
      const rounds = 3 + Math.floor(api.level / 3);
      let curRound = 0;
      let spots = [];
      let targetFriend = null;
      let revealing = false;
      const rings = [];
      let lastDt = 0.016;

      function startRound() {
        revealing = false;
        const pickedFriends = FRIENDS.slice().sort(() => Math.random() - 0.5).slice(0, boxCount);
        targetFriend = pickedFriends[Math.floor(Math.random() * pickedFriends.length)];

        // 依每排數量精準對稱置中於 400
        const topCount = boxCount <= 3 ? boxCount : Math.ceil(boxCount / 2);
        const botCount = boxCount - topCount;
        const gapX = 205;

        spots = pickedFriends.map((fr, i) => {
          const isTop = i < topCount;
          const rowCount = isTop ? topCount : botCount;
          const colIdx = isTop ? i : i - topCount;
          const rowStartX = api.W * 0.5 - ((rowCount - 1) * gapX) * 0.5;
          const rowY = botCount === 0 ? 255 : (isTop ? 168 : 352);
          return {
            friend: fr,
            cover: COVER_KINDS[i % COVER_KINDS.length],
            x: rowStartX + colIdx * gapX,
            y: rowY,
            opened: false,
            openAnim: 0,
            isWinner: false
          };
        });

        api.setScore(curRound, `找到 ${rounds} 次`);
        api.setPrompt(`躲貓貓開始囉！請幫我找找「${targetFriend.name}」躲在哪裡？`, true);

        api.clearHotspots();
        spots.forEach((sp, idx) => {
          addSafeHotspot(api, 'sp_' + idx, sp.x - 76, sp.y - 72, 152, 148, `點開看看是不是${targetFriend.name}`, () => openSpot(sp), false);
        });
      }

      function openSpot(sp) {
        if (revealing || sp.opened) return;
        sp.opened = true;
        sp.openAnim = 1.0;
        if (sp.friend.name === targetFriend.name) {
          revealing = true;
          sp.isWinner = true;
          curRound++;
          api.sfx('correct');
          playComboNote(api, curRound - 1, 0.15);
          api.setTimeout(() => playComboNote(api, curRound + 1, 0.18), 100);
          safeFlash(api, '#FEF08A', 0.18);
          safeShake(api, 2.5);
          safeHitstop(api, 0.025);
          safeIntensity(Math.min(1, 0.35 + (curRound / rounds) * 0.55));
          rings.push({ x: sp.x, y: sp.y, r: 26, maxR: 128, color: '#34D399', life: 0.48, maxLife: 0.48, lineWidth: 6 });
          rings.push({ x: sp.x, y: sp.y, r: 16, maxR: 92, color: '#FACC15', life: 0.36, maxLife: 0.36, lineWidth: 4 });
          api.particles(sp.x, sp.y, ['#34D399', '#FACC15', '#F472B6', '#FFFFFF'], 34);
          api.popupText(sp.x, sp.y - 52, `🎉 找到${sp.friend.name}囉！`, '#16A34A');
          api.speak(`找到囉！${sp.friend.name}躲在這裡！`);
          api.setScore(curRound, `找到 ${rounds} 次`);
          api.setTimeout(() => {
            if (curRound >= rounds) api.winLevel(3, curRound * 25);
            else startRound();
          }, 1100);
        } else {
          api.sfx('pop');
          api.note(67, 0.11);
          api.setTimeout(() => api.note(72, 0.11), 85);
          rings.push({ x: sp.x, y: sp.y, r: 20, maxR: 84, color: '#F472B6', life: 0.32, maxLife: 0.32, lineWidth: 4 });
          api.particles(sp.x, sp.y, ['#F9A8D4', '#FEF08A', '#FFFFFF'], 14);
          api.popupText(sp.x, sp.y - 46, `哇！是${sp.friend.name}！`, '#DB2777');
          api.speak(`哇，這裡躲的是${sp.friend.name}，繼續找${targetFriend.name}喔！`);
        }
      }

      startRound();

      api.onUpdate((dt) => {
        lastDt = dt;
        spots.forEach(sp => {
          if (sp.openAnim > 0) sp.openAnim = Math.max(0, sp.openAnim - dt * 2.6);
        });
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'candy', elapsed);
        drawAmbientSparkles(ctx, elapsed, 12, '#FFFFFF');
        drawAmbientButterflies(ctx, elapsed, 2);

        // 頂部要找的好朋友提示牌
        if (targetFriend) {
          api.draw.roundRect(ctx, 255, 20, 290, 50, 25, 'rgba(0,0,0,0.12)');
          api.draw.roundRect(ctx, 255, 16, 290, 50, 25, 'rgba(255,255,255,0.96)', '#EC4899', 4);
          api.draw.emoji(ctx, targetFriend.emoji, 296, 41, 34, Math.sin(elapsed * 3.5) * 0.08);
          api.draw.text(ctx, `請找：${targetFriend.name}`, 430, 42, 21, '#1E293B');
        }

        spots.forEach((sp, i) => {
          const isHover = !sp.opened && !revealing && Math.abs(api.pointer.x - sp.x) <= 78 && Math.abs(api.pointer.y - sp.y) <= 74;
          const shake = !sp.opened ? Math.sin(elapsed * 7 + i * 2) * (isHover ? 0.11 : 0.06) : 0;
          const popWave = sp.openAnim > 0 ? Math.sin(sp.openAnim * Math.PI * 2) * 0.15 * sp.openAnim : 0;
          const cardScaleX = Math.max(0.5, (isHover ? 1.05 : 1) + popWave);
          const cardScaleY = Math.max(0.5, (isHover ? 1.05 : 1) - popWave * 0.7);

          ctx.save();
          ctx.translate(sp.x, sp.y);
          if (sp.isWinner) {
            drawSunburst(ctx, 0, 0, 118, elapsed, 'rgba(250, 204, 21, 0.36)');
          }
          ctx.scale(cardScaleX, cardScaleY);

          api.draw.roundRect(ctx, -78, -66, 156, 148, 26, 'rgba(0,0,0,0.14)');
          if (isHover) {
            api.draw.roundRect(ctx, -82, -76, 164, 156, 30, null, 'rgba(250,204,21,0.72)', 5);
          }
          api.draw.roundRect(ctx, -78, -72, 156, 148, 26, '#FFFFFF', sp.isWinner ? '#22C55E' : (sp.opened ? '#34D399' : '#F472B6'), 4.5);

          if (sp.opened) {
            const happyHop = sp.isWinner ? -Math.abs(Math.sin(elapsed * 11)) * 14 : Math.sin(elapsed * 4 + i) * 3;
            api.draw.emoji(ctx, sp.friend.emoji, 0, -10 + happyHop, 68, Math.sin(elapsed * 5 + i) * 0.08);
            api.draw.text(ctx, sp.friend.name, 0, 48, 19, '#1E293B');
          } else {
            // 偷探出半個小頭線索（生動微幅探頭上下張望，幫助小朋友觀察推理）
            const peekBob = Math.sin(elapsed * 3.8 + i * 1.9) * 5;
            api.draw.emoji(ctx, sp.friend.emoji, 28, -34 + peekBob, 36, Math.sin(elapsed * 4 + i) * 0.12);
            drawPeekCover(ctx, api, sp.cover, -4, 8, 42, shake);
          }
          ctx.restore();
        });

        updateAndDrawRings(ctx, rings, lastDt);
      });
    }
  });
})();
