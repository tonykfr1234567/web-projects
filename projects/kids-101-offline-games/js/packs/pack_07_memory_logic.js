/**
 * 第 7 包：🧩 記憶力、空間感與邏輯解謎樂園 (Games 061 - 070)
 * 精選 10 款經典益智解謎爆款，每關皆保證 100% 有解，支援繁體中文語音提示與無挫折引導！
 * 次世代繪本級美術光影、角色生動表情動畫與頂級互動手感全面升級版。
 */
(function () {
  // ===========================================================================
  // Pack 07 共用次世代光影、角色表情與互動手感工具庫（100% 離線安全防護）
  // ===========================================================================
  function safeR(v) {
    return Math.max(0.1, Number.isFinite(v) ? v : 0.1);
  }
  function safeShake(api, power) {
    if (api && typeof api.shake === 'function') api.shake(power);
  }
  function safeHitstop(api, sec) {
    if (api && typeof api.hitstop === 'function') api.hitstop(sec);
  }
  function safeFlash(api, color, alpha) {
    if (api && typeof api.flash === 'function') api.flash(color, alpha);
  }

  // 環境飄浮微光粒子／星塵（提升大氣縱深氛圍）
  function drawAmbientMotes(ctx, elapsed, count, colors, xMin, xMax, yMin, yMax) {
    const x0 = xMin !== undefined ? xMin : -30;
    const x1 = xMax !== undefined ? xMax : 830;
    const y0 = yMin !== undefined ? yMin : 10;
    const y1 = yMax !== undefined ? yMax : 490;
    const spanX = Math.max(10, x1 - x0);
    const spanY = Math.max(10, y1 - y0);
    const palette = colors || ['rgba(255,255,255,0.6)', 'rgba(254,240,138,0.55)', 'rgba(186,230,253,0.55)'];
    ctx.save();
    for (let i = 0; i < count; i++) {
      const speed = 10 + (i % 5) * 4;
      const px = x0 + (((i * 173 + elapsed * speed + Math.sin(elapsed * 0.9 + i) * 18) % spanX) + spanX) % spanX;
      const py = y0 + (((i * 97 - elapsed * (speed * 0.45) + Math.cos(elapsed * 1.1 + i * 1.7) * 12) % spanY) + spanY) % spanY;
      const pulse = 0.35 + 0.65 * Math.abs(Math.sin(elapsed * 1.8 + i * 1.3));
      const r = safeR(1.6 + (i % 3) * 1.25);
      ctx.globalAlpha = pulse * 0.72;
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 擴散霓虹／金光脈衝圓環
  function drawPulseRing(ctx, x, y, r, color, alpha, lineWidth) {
    const rad = safeR(r);
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.strokeStyle = color || '#FDE047';
    ctx.lineWidth = Math.max(1, lineWidth || 3);
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 繪本級生動表情五官（自然待機眨眼、開心笑眼、歡呼大笑、溫柔鼓勵微笑、驚訝小嘴）
  function drawExpressiveFace(ctx, x, y, r, mood, elapsed, seed) {
    const rad = safeR(r);
    const t = elapsed || 0;
    const ph = (t + (seed || 0) * 0.73) % 3.6;
    const isBlinking = (mood === 'idle' || mood === 'thinking') && ph > 3.44;
    const ink = '#4A2C2A';
    const eyeX = rad * 0.33;
    const eyeY = -rad * 0.08;
    const eyeR = safeR(Math.max(1.8, rad * 0.155));

    ctx.save();
    ctx.translate(x, y);

    // 軟萌漸層腮紅
    const blushR = safeR(rad * 0.22);
    const blushAlpha = (mood === 'happy' || mood === 'cheer') ? 0.85 : 0.58;
    [-1, 1].forEach(side => {
      const bx = side * rad * 0.48;
      const by = rad * 0.14;
      const bg = ctx.createRadialGradient(bx, by, 0.1, bx, by, blushR);
      bg.addColorStop(0, `rgba(255, 118, 152, ${blushAlpha})`);
      bg.addColorStop(1, 'rgba(255, 118, 152, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, blushR, 0, Math.PI * 2);
      ctx.fill();
    });

    function drawSparkleEye(ex, ey) {
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(ex, ey, safeR(eyeR * 0.9), safeR(eyeR * 1.08), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
      ctx.beginPath();
      ctx.ellipse(ex, ey + eyeR * 0.45, safeR(eyeR * 0.46), safeR(eyeR * 0.24), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - eyeR * 0.28, ey - eyeR * 0.34, safeR(eyeR * 0.42), 0, Math.PI * 2);
      ctx.arc(ex + eyeR * 0.25, ey + eyeR * 0.24, safeR(eyeR * 0.18), 0, Math.PI * 2);
      ctx.fill();
    }

    function drawHappyArcEye(ex, ey) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.8, rad * 0.095);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, ey + eyeR * 0.32, safeR(eyeR * 1.02), Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }

    if (mood === 'cheer' || mood === 'happy') {
      drawHappyArcEye(-eyeX, eyeY);
      drawHappyArcEye(eyeX, eyeY);
    } else if (mood === 'encourage') {
      drawSparkleEye(-eyeX, eyeY);
      drawHappyArcEye(eyeX, eyeY);
    } else if (isBlinking) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.8, rad * 0.085);
      ctx.lineCap = 'round';
      [-eyeX, eyeX].forEach(ex => {
        ctx.beginPath();
        ctx.moveTo(ex - eyeR, eyeY);
        ctx.quadraticCurveTo(ex, eyeY + eyeR * 0.42, ex + eyeR, eyeY);
        ctx.stroke();
      });
    } else {
      drawSparkleEye(-eyeX, eyeY);
      drawSparkleEye(eyeX, eyeY);
    }

    // 嘴巴表情
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.8, rad * 0.085);
    ctx.lineCap = 'round';
    if (mood === 'cheer') {
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.arc(0, rad * 0.18, safeR(rad * 0.24), 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (mood === 'surprised') {
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.ellipse(0, rad * 0.24, safeR(rad * 0.13), safeR(rad * 0.16), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (mood === 'encourage') {
      ctx.beginPath();
      ctx.moveTo(-rad * 0.16, rad * 0.24);
      ctx.quadraticCurveTo(0, rad * 0.34, rad * 0.16, rad * 0.22);
      ctx.stroke();
    } else if (mood === 'thinking') {
      ctx.beginPath();
      ctx.moveTo(-rad * 0.12, rad * 0.24);
      ctx.lineTo(rad * 0.12, rad * 0.22);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, rad * 0.14, safeR(rad * 0.2), 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 通用圓滾滾繪本伴遊小精靈（待機呼吸＋答對跳躍發光＋答錯溫柔搖頭鼓勵）
  function drawHelperMascot(ctx, x, y, r, bodyCol, earCol, mood, elapsed, reactionTimer, badgeText) {
    const rad = safeR(r);
    const t = elapsed || 0;
    const rt = Math.max(0, reactionTimer || 0);
    const breathe = 1 + Math.sin(t * 3.1) * 0.035;
    let jumpY = Math.sin(t * 2.4) * 2.5;
    let rot = 0;
    if (mood === 'cheer' && rt > 0) {
      jumpY -= Math.abs(Math.sin(rt * Math.PI * 3)) * 12;
      rot = Math.sin(rt * Math.PI * 4) * 0.12;
    } else if (mood === 'encourage' && rt > 0) {
      rot = Math.sin(rt * Math.PI * 5) * 0.16;
    }

    ctx.save();
    ctx.translate(x, y + jumpY);
    ctx.rotate(rot);
    ctx.scale(breathe, 2 - breathe);

    // 答對時的暖金光暈
    if (mood === 'cheer' && rt > 0) {
      const gR = safeR(rad * 1.65);
      const hg = ctx.createRadialGradient(0, 0, safeR(rad * 0.3), 0, 0, gR);
      hg.addColorStop(0, 'rgba(253,224,71,0.58)');
      hg.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(0, 0, gR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 底部柔影
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.ellipse(0, rad * 1.04, safeR(rad * 0.78), safeR(rad * 0.2), 0, 0, Math.PI * 2);
    ctx.fill();

    // 可愛小耳朵
    [-1, 1].forEach(side => {
      ctx.fillStyle = earCol || bodyCol;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(side * rad * 0.66, -rad * 0.66, safeR(rad * 0.34), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FBCFE8';
      ctx.beginPath();
      ctx.arc(side * rad * 0.66, -rad * 0.66, safeR(rad * 0.18), 0, Math.PI * 2);
      ctx.fill();
    });

    // 圓潤立體頭身漸層
    const bg = ctx.createRadialGradient(-rad * 0.3, -rad * 0.32, safeR(rad * 0.1), 0, 0, rad);
    bg.addColorStop(0, '#FFFFFF');
    bg.addColorStop(0.28, bodyCol);
    bg.addColorStop(1, earCol || bodyCol);
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 表面高光點
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-rad * 0.32, -rad * 0.42, safeR(rad * 0.28), safeR(rad * 0.14), -0.45, 0, Math.PI * 2);
    ctx.fill();

    drawExpressiveFace(ctx, 0, rad * 0.04, rad * 0.84, mood, t, x * 0.03);
    ctx.restore();

    if (badgeText && rt > 0) {
      ctx.save();
      const bx = Math.max(66, Math.min(734, x));
      const by = Math.max(24, y - rad - 22);
      ctx.globalAlpha = Math.min(1, rt * 2.2);
      ctx.fillStyle = mood === 'encourage' ? 'rgba(255, 247, 237, 0.96)' : 'rgba(254, 249, 195, 0.96)';
      ctx.strokeStyle = mood === 'encourage' ? '#FB923C' : '#EAB308';
      ctx.lineWidth = 2.5;
      const bw = Math.max(76, String(badgeText).length * 14 + 20);
      const rx = bx - bw / 2;
      const ry = by - 14;
      const bh = 28;
      const rr = 14;
      ctx.beginPath();
      ctx.moveTo(rx + rr, ry);
      ctx.arcTo(rx + bw, ry, rx + bw, ry + bh, rr);
      ctx.arcTo(rx + bw, ry + bh, rx, ry + bh, rr);
      ctx.arcTo(rx, ry + bh, rx, ry, rr);
      ctx.arcTo(rx, ry, rx + bw, ry, rr);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.font = '900 14px "Microsoft JhengHei", "PingFang TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = mood === 'encourage' ? '#9A3412' : '#854D0E';
      ctx.fillText(badgeText, bx, by + 1);
      ctx.restore();
    }
  }

  // ===========================================================================
  // 061 動物翻翻樂記憶卡
  // ===========================================================================
  registerGame({
    id: 'g061',
    num: 61,
    title: '動物翻翻樂記憶卡',
    category: 'logic',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 3–12歲',
    sourceTag: '經典記憶王',
    icon: '🃏',
    bgmTrack: 1,
    rulesText: '開局先偷看 1.5 秒記住位置，翻出兩張一樣的可愛動物就能配對得分！',
    setup(api) {
      const ANIMAL_POOL = [
        { name: '小無尾熊', emoji: '🐨', bg: '#E0F2FE', bg2: '#BAE6FD', border: '#38BDF8' },
        { name: '大獅子', emoji: '🦁', bg: '#FEF3C7', bg2: '#FDE68A', border: '#F59E0B' },
        { name: '圓圓貓熊', emoji: '🐼', bg: '#DCFCE7', bg2: '#BBF7D0', border: '#22C55E' },
        { name: '長耳小兔', emoji: '🐰', bg: '#FCE7F3', bg2: '#FBCFE8', border: '#EC4899' },
        { name: '聰明狐狸', emoji: '🦊', bg: '#FFEDD5', bg2: '#FED7AA', border: '#F97316' },
        { name: '快樂青蛙', emoji: '🐸', bg: '#ECFCCB', bg2: '#D9F99D', border: '#84CC16' },
        { name: '淘氣小猴', emoji: '🐵', bg: '#FEF9C3', bg2: '#FEF08A', border: '#EAB308' },
        { name: '粉紅小豬', emoji: '🐷', bg: '#FFE4E6', bg2: '#FECDD3', border: '#FB7185' },
        { name: '搖擺企鵝', emoji: '🐧', bg: '#E0E7FF', bg2: '#C7D2FE', border: '#6366F1' },
        { name: '威風老虎', emoji: '🐯', bg: '#FED7AA', bg2: '#FDBA74', border: '#EA580C' },
        { name: '彩虹獨角獸', emoji: '🦄', bg: '#F3E8FF', bg2: '#E9D5FF', border: '#A855F7' },
        { name: '微笑章魚', emoji: '🐙', bg: '#FECDD3', bg2: '#FDA4AF', border: '#F43F5E' }
      ];

      // 第 1 關 2×2（4 張）、第 2 關 2×3（6 張）、一路遞增到 4×4（16 張）與 4×5（20 張）
      const LAYOUTS = [
        [2, 2], // Lv 1: 4 張
        [2, 3], // Lv 2: 6 張
        [2, 4], // Lv 3: 8 張
        [2, 5], // Lv 4: 10 張
        [3, 4], // Lv 5: 12 張
        [3, 4], // Lv 6: 12 張
        [4, 4], // Lv 7: 16 張
        [4, 4], // Lv 8: 16 張
        [4, 5], // Lv 9: 20 張
        [4, 5]  // Lv 10: 20 張
      ];

      const lv = api.level;
      const [rows, cols] = LAYOUTS[Math.min(LAYOUTS.length - 1, lv - 1)];
      const totalPairs = (rows * cols) / 2;

      const shuffledPool = ANIMAL_POOL.slice().sort(() => Math.random() - 0.5).slice(0, totalPairs);
      const deckData = shuffledPool.concat(shuffledPool).sort(() => Math.random() - 0.5);

      const gapX = cols >= 5 ? 12 : 16;
      const gapY = rows >= 4 ? 10 : 14;
      const availW = 684;
      const availH = 408;
      const maxW = Math.floor((availW - (cols - 1) * gapX) / cols);
      const maxH = Math.floor((availH - (rows - 1) * gapY) / rows);
      const cardH = Math.min(148, maxH);
      const cardW = Math.min(138, maxW, Math.round(cardH * 1.12));
      const startX = Math.round((api.W - (cols * cardW + (cols - 1) * gapX)) / 2);
      const startY = Math.round(64 + (availH - (rows * cardH + (rows - 1) * gapY)) / 2);

      const cards = deckData.map((animal, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        return {
          idx,
          animal,
          x: startX + c * (cardW + gapX),
          y: startY + r * (cardH + gapY),
          w: cardW,
          h: cardH,
          flip: 1,        // 開局直接亮牌偷看 1.5 秒
          targetFlip: 1,
          matched: false,
          celebrate: 0,
          wobble: 0,      // 翻錯溫柔搖晃計時器
          glint: 0,       // 翻面瞬間斜向光掃過進度 (0~1)
          matchHalo: 0    // 配對成功金光擴散光環
        };
      });

      let phase = 'peek'; // 'peek' | 'play' | 'busy'
      let peekTimer = 1.5;
      let flippedPair = [];
      let matchedCount = 0;
      let moves = 0;
      let streak = 0;
      let mascotMood = 'idle';
      let mascotTimer = 0;
      let mascotMsg = '';
      const goldRings = [];

      api.setScore(`0 / ${totalPairs} 對`, '記憶配對');
      api.setPrompt('快偷看 1.5 秒！記住可愛小動物躲在哪裡喔！', true);

      function syncHotspots() {
        api.clearHotspots();
        if (phase === 'peek') return;
        cards.forEach((card, i) => {
          if (!card.matched) {
            api.addHotspot(
              'card_' + i,
              Math.max(0, card.x),
              Math.max(0, card.y),
              Math.max(10, card.w),
              Math.max(10, card.h),
              card.targetFlip > 0.5 ? card.animal.name : `第 ${i + 1} 張記憶卡`,
              null,
              false
            );
          }
        });
      }

      api.onPointerDown((px, py) => {
        if (phase !== 'play') return;
        for (let i = 0; i < cards.length; i++) {
          const card = cards[i];
          if (card.matched || card.targetFlip > 0.5) continue;
          if (px >= card.x - 4 && px <= card.x + card.w + 4 && py >= card.y - 4 && py <= card.y + card.h + 4) {
            card.targetFlip = 1;
            card.glint = 1;
            flippedPair.push(card);
            api.sfx('pop');
            api.note(64 + (flippedPair.length - 1) * 5, 0.16, 'triangle');
            api.speak(`${card.animal.name}！`, { rate: 1.06 });

            if (flippedPair.length === 2) {
              moves++;
              phase = 'busy';
              const [c1, c2] = flippedPair;
              if (c1.animal.name === c2.animal.name) {
                api.setTimeout(() => {
                  c1.matched = true;
                  c2.matched = true;
                  c1.celebrate = 1;
                  c2.celebrate = 1;
                  c1.matchHalo = 1;
                  c2.matchHalo = 1;
                  matchedCount++;
                  streak++;
                  flippedPair = [];

                  mascotMood = 'cheer';
                  mascotTimer = 1.2;
                  mascotMsg = streak >= 2 ? `太神了 ${streak} 連對！` : '配對成功！';

                  goldRings.push(
                    { x: c1.x + c1.w / 2, y: c1.y + c1.h / 2, life: 0.72, maxLife: 0.72, color: '#FACC15' },
                    { x: c2.x + c2.w / 2, y: c2.y + c2.h / 2, life: 0.72, maxLife: 0.72, color: '#FACC15' }
                  );

                  api.sfx('correct');
                  if (streak >= 2) api.sfx('star');
                  api.note(67 + Math.min(12, streak * 2), 0.24, 'triangle');
                  safeShake(api, 2.2);
                  safeHitstop(api, 0.035);
                  safeFlash(api, '#FFF8DC', 0.14);

                  api.particles(c1.x + c1.w / 2, c1.y + c1.h / 2, [c1.animal.border, '#FACC15', '#FFFFFF'], 18);
                  api.particles(c2.x + c2.w / 2, c2.y + c2.h / 2, [c2.animal.border, '#FACC15', '#FFFFFF'], 18);
                  api.popupText((c1.x + c2.x + cardW) / 2, Math.max(82, Math.min(c1.y, c2.y)), `${c1.animal.name}配對成功！`, '#16A34A');
                  api.setScore(`${matchedCount} / ${totalPairs} 對`, `翻牌 ${moves} 次`);
                  syncHotspots();

                  if (matchedCount >= totalPairs) {
                    api.sfx('magic');
                    safeFlash(api, '#FEF08A', 0.22);
                    const bonus = Math.max(20, totalPairs * 35 - Math.max(0, moves - totalPairs) * 4);
                    api.setTimeout(() => api.winLevel(3, bonus, '太厲害了！所有動物記憶卡都配對成功囉！'), 540);
                  } else {
                    phase = 'play';
                  }
                }, 340);
              } else {
                // 翻錯溫柔搖晃提示與軟萌安撫
                streak = 0;
                api.setTimeout(() => {
                  c1.wobble = 1;
                  c2.wobble = 1;
                  mascotMood = 'encourage';
                  mascotTimer = 1.1;
                  mascotMsg = '記住位置再試喔！';
                  api.sfx('bounce');
                }, 320);
                api.setTimeout(() => {
                  c1.targetFlip = 0;
                  c2.targetFlip = 0;
                  c1.glint = 0.85;
                  c2.glint = 0.85;
                  flippedPair = [];
                  phase = 'play';
                  syncHotspots();
                }, 900);
              }
            }
            break;
          }
        }
      });

      api.onUpdate((dt) => {
        if (phase === 'peek') {
          peekTimer -= dt;
          if (peekTimer <= 0) {
            peekTimer = 0;
            phase = 'play';
            cards.forEach(c => { c.targetFlip = 0; c.glint = 0.9; });
            api.sfx('click');
            api.setPrompt('開始翻牌囉！找出兩張一模一樣的小動物吧！', true);
            syncHotspots();
          }
        }

        if (mascotTimer > 0) {
          mascotTimer = Math.max(0, mascotTimer - dt);
          if (mascotTimer === 0) mascotMood = 'idle';
        }

        for (let i = goldRings.length - 1; i >= 0; i--) {
          goldRings[i].life -= dt;
          if (goldRings[i].life <= 0) goldRings.splice(i, 1);
        }

        cards.forEach(card => {
          const diff = card.targetFlip - card.flip;
          if (Math.abs(diff) > 0.004) {
            card.flip += Math.sign(diff) * Math.min(Math.abs(diff), dt * 5.6);
          } else {
            card.flip = card.targetFlip;
          }
          if (card.celebrate > 0) card.celebrate = Math.max(0, card.celebrate - dt * 1.45);
          if (card.wobble > 0) card.wobble = Math.max(0, card.wobble - dt * 2.0);
          if (card.glint > 0) card.glint = Math.max(0, card.glint - dt * 2.2);
          if (card.matchHalo > 0) card.matchHalo = Math.max(0, card.matchHalo - dt * 1.3);
        });
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'candy', elapsed);
        drawAmbientMotes(ctx, elapsed, 16, ['rgba(255,255,255,0.75)', 'rgba(253,224,71,0.55)', 'rgba(244,114,182,0.45)']);

        // 左上伴遊小星靈吉祥物（待機呼吸眨眼／配對歡呼／翻錯溫柔搖頭）
        drawHelperMascot(ctx, 56, 36, 22, '#A78BFA', '#7C3AED', mascotMood, elapsed, mascotTimer, mascotMsg);

        // 上方玻璃質感狀態列
        if (phase === 'peek') {
          const ratio = Math.max(0, peekTimer / 1.5);
          api.draw.roundRect(ctx, 200, 14, 400, 38, 19, 'rgba(255,255,255,0.95)', '#F59E0B', 3);
          const barGrad = ctx.createLinearGradient(206, 20, 594, 20);
          barGrad.addColorStop(0, '#FDE047');
          barGrad.addColorStop(0.5, '#FACC15');
          barGrad.addColorStop(1, '#FB923C');
          api.draw.roundRect(ctx, 206, 20, Math.max(16, 388 * ratio), 26, 13, barGrad);
          api.draw.text(ctx, `👀 偷看記憶時間：${peekTimer.toFixed(1)} 秒`, 400, 33, 18, '#78350F');
        } else {
          api.draw.roundRect(ctx, 220, 14, 360, 38, 19, 'rgba(255,255,255,0.94)', '#A855F7', 3);
          const fillRatio = totalPairs > 0 ? matchedCount / totalPairs : 0;
          if (fillRatio > 0) {
            api.draw.roundRect(ctx, 225, 19, Math.max(14, 350 * fillRatio), 28, 14, 'rgba(233, 213, 255, 0.72)');
          }
          api.draw.text(ctx, `🃏 已找到 ${matchedCount} / ${totalPairs} 對小動物`, 400, 33, 18, '#581C87');
        }

        // 配對成功金光擴散光環（卡片底層）
        goldRings.forEach(ring => {
          const p = 1 - ring.life / ring.maxLife;
          const r1 = safeR(22 + p * 74);
          const r2 = safeR(14 + p * 52);
          drawPulseRing(ctx, ring.x, ring.y, r1, '#FACC15', (1 - p) * 0.9, 5 * (1 - p) + 1.5);
          drawPulseRing(ctx, ring.x, ring.y, r2, '#FFFFFF', (1 - p) * 0.75, 2.5);
        });

        cards.forEach((card, idx) => {
          const cx = card.x + card.w / 2;
          const cy = card.y + card.h / 2;

          // 絲滑 3D 餘弦透視翻牌縮放曲線（cos 壓縮 + 翻面中微放大立體浮起）
          const angle = (1 - card.flip) * Math.PI;
          const rawCos = Math.cos(angle);
          const scaleX = Math.max(0.05, Math.abs(rawCos));
          const flipLift = Math.sin(card.flip * Math.PI);
          const breathe = (!card.matched && card.flip < 0.1) ? (1 + Math.sin(elapsed * 2.4 + idx * 0.7) * 0.015) : 1;
          const popScale = (1 + flipLift * 0.09 + (card.celebrate > 0 ? Math.sin(card.celebrate * Math.PI) * 0.14 : 0)) * breathe;
          const jumpY = (card.celebrate > 0 ? -Math.sin(card.celebrate * Math.PI) * 18 : 0) - flipLift * 8;
          const wobbleRot = card.wobble > 0 ? Math.sin(card.wobble * Math.PI * 5) * 0.11 * card.wobble : (card.celebrate > 0 ? Math.sin(card.celebrate * Math.PI * 3) * 0.06 : 0);

          ctx.save();
          ctx.translate(cx, cy + jumpY);
          ctx.rotate(wobbleRot);

          // 配對成功金色外光環呼吸
          if (card.matched) {
            const glowR = safeR(Math.max(card.w, card.h) * 0.66);
            const gHalo = ctx.createRadialGradient(0, 0, safeR(glowR * 0.25), 0, 0, glowR);
            const haloA = 0.22 + card.matchHalo * 0.45 + Math.sin(elapsed * 3.5 + idx) * 0.06;
            gHalo.addColorStop(0, `rgba(250, 204, 21, ${Math.min(0.85, haloA).toFixed(2)})`);
            gHalo.addColorStop(1, 'rgba(250, 204, 21, 0)');
            ctx.fillStyle = gHalo;
            ctx.beginPath();
            ctx.arc(0, 0, glowR, 0, Math.PI * 2);
            ctx.fill();
          }

          // 動態立體接地投影
          const shadowOffY = 5 + flipLift * 9;
          ctx.save();
          ctx.scale(scaleX * popScale, popScale);
          api.draw.roundRect(ctx, -card.w / 2 + 2, -card.h / 2 + shadowOffY, card.w, card.h, 16, 'rgba(15,23,42,0.18)');

          // 3D 翻牌側邊厚實感（翻轉經過側面時顯露白金邊緣厚度）
          if (flipLift > 0.12) {
            const thick = Math.max(2, flipLift * 8);
            const dir = rawCos >= 0 ? -1 : 1;
            api.draw.roundRect(ctx, -card.w / 2 + dir * thick, -card.h / 2, card.w, card.h, 16, '#E2E8F0');
          }

          if (card.flip >= 0.5) {
            // 正面：動物角色卡（漸層底色 + 玻璃高光 + 生動呼吸小動物）
            const borderCol = card.wobble > 0 ? '#FB923C' : (card.matched ? '#F59E0B' : card.animal.border);
            api.draw.roundRect(ctx, -card.w / 2, -card.h / 2, card.w, card.h, 16, '#FFFFFF', borderCol, card.matched ? 5 : 4);

            const faceGrad = ctx.createLinearGradient(0, -card.h / 2, 0, card.h / 2);
            faceGrad.addColorStop(0, '#FFFFFF');
            faceGrad.addColorStop(0.28, card.animal.bg);
            faceGrad.addColorStop(1, card.animal.bg2 || card.animal.bg);
            api.draw.roundRect(ctx, -card.w / 2 + 6, -card.h / 2 + 6, card.w - 12, card.h - 12, 12, faceGrad);

            // 柔和頂部玻璃弧形反光
            ctx.save();
            ctx.fillStyle = 'rgba(255,255,255,0.62)';
            ctx.beginPath();
            ctx.ellipse(0, -card.h * 0.28, safeR(card.w * 0.36), safeR(card.h * 0.14), 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // 小動物待機微呼吸與答對開心擺動
            const animBob = Math.sin(elapsed * 3.8 + idx) * 2.2;
            const animS = 1 + Math.sin(elapsed * 3.2 + idx) * 0.04;
            const showText = card.h >= 86;
            const emojiY = (showText ? -card.h * 0.11 : 0) + animBob;
            const emojiSize = Math.min(card.w * 0.54, card.h * (showText ? 0.48 : 0.62)) * animS;
            api.draw.emoji(ctx, card.animal.emoji, 0, emojiY, emojiSize);

            if (showText) {
              const fontSize = Math.max(12, Math.min(17, Math.floor(card.w * 0.15)));
              api.draw.roundRect(ctx, -card.w * 0.42, card.h * 0.19, card.w * 0.84, card.h * 0.22, 8, 'rgba(255,255,255,0.9)', card.animal.border, 1.2);
              api.draw.text(ctx, card.animal.name, 0, card.h * 0.31, fontSize, '#1E293B');
            }
            if (card.matched) {
              const starSpin = 1 + Math.sin(elapsed * 5 + idx) * 0.12;
              api.draw.star(ctx, card.w / 2 - 17, -card.h / 2 + 17, safeR(11 * starSpin), safeR(5 * starSpin), 5, '#FACC15', '#FFFFFF');
            }
          } else {
            // 背面：皇家幾何星空紋飾卡背
            api.draw.roundRect(ctx, -card.w / 2, -card.h / 2, card.w, card.h, 16, '#3730A3', '#FFFFFF', 4);
            const bgGrad = ctx.createLinearGradient(-card.w / 2, -card.h / 2, card.w / 2, card.h / 2);
            bgGrad.addColorStop(0, '#818CF8');
            bgGrad.addColorStop(0.5, '#6366F1');
            bgGrad.addColorStop(1, '#312E81');
            api.draw.roundRect(ctx, -card.w / 2 + 6, -card.h / 2 + 6, card.w - 12, card.h - 12, 11, bgGrad, 'rgba(254,240,138,0.82)', 2);

            // 幾何菱格細紋
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.lineWidth = 1.2;
            const innerW = card.w - 18;
            const innerH = card.h - 18;
            ctx.beginPath();
            ctx.moveTo(0, -innerH * 0.46);
            ctx.lineTo(innerW * 0.46, 0);
            ctx.lineTo(0, innerH * 0.46);
            ctx.lineTo(-innerW * 0.46, 0);
            ctx.closePath();
            ctx.stroke();

            // 雙重金色星軌圓環
            const ringR = safeR(Math.min(card.w, card.h) * 0.31);
            ctx.strokeStyle = 'rgba(254, 240, 138, 0.5)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.arc(0, 0, ringR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
            ctx.beginPath();
            ctx.arc(0, 0, safeR(ringR * 0.72), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            // 四角幾何四芒星花紋
            const cornerX = card.w / 2 - 16;
            const cornerY = card.h / 2 - 16;
            const miniR = safeR(Math.max(4.5, Math.min(card.w, card.h) * 0.068));
            if (card.w >= 70 && card.h >= 70) {
              [[-cornerX, -cornerY], [cornerX, -cornerY], [-cornerX, cornerY], [cornerX, cornerY]].forEach(([sx, sy]) => {
                api.draw.star(ctx, sx, sy, miniR, safeR(miniR * 0.45), 4, '#FEF08A');
              });
            }

            // 旋轉軌道星塵小珠
            ctx.fillStyle = 'rgba(255,255,255,0.82)';
            for (let k = 0; k < 4; k++) {
              const ang = elapsed * 0.8 + (k * Math.PI) / 2 + idx * 0.5;
              ctx.beginPath();
              ctx.arc(Math.cos(ang) * ringR * 0.86, Math.sin(ang) * ringR * 0.86, 2.2, 0, Math.PI * 2);
              ctx.fill();
            }

            // 中央立體金星
            const starR = safeR(Math.min(card.w, card.h) * 0.22);
            api.draw.star(ctx, 0, Math.sin(elapsed * 2.2 + idx) * 2, starR, safeR(starR * 0.48), 5, '#FDE047', '#FFFFFF');
          }

          // 翻面瞬間斜向銀白高光掃過（Specular Light Sweep）
          if (card.glint > 0.02 || card.celebrate > 0.2) {
            const gp = card.glint > 0.02 ? (1 - card.glint) : (1 - card.celebrate);
            ctx.save();
            ctx.beginPath();
            ctx.rect(-card.w / 2 + 4, -card.h / 2 + 4, Math.max(1, card.w - 8), Math.max(1, card.h - 8));
            ctx.clip();
            const sweepX = -card.w + gp * card.w * 2.4;
            const sg = ctx.createLinearGradient(sweepX - 24, -card.h / 2, sweepX + 24, card.h / 2);
            sg.addColorStop(0, 'rgba(255,255,255,0)');
            sg.addColorStop(0.5, 'rgba(255,255,255,0.68)');
            sg.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = sg;
            ctx.fillRect(-card.w / 2, -card.h / 2, card.w, card.h);
            ctx.restore();
          }

          ctx.restore();
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 062 西蒙燈光音樂記憶
  // ===========================================================================
  registerGame({
    id: 'g062',
    num: 62,
    title: '西蒙燈光音樂記憶',
    category: 'logic',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: 'Simon 記憶機',
    icon: '🚨',
    bgmTrack: 2,
    rulesText: '看清楚紅、黃、藍、綠果凍燈閃爍的順序，換你照著順序按出來！按錯可以重聽喔！',
    setup(api) {
      const CX = 400;
      const CY = 276;
      const INNER_R = 64;
      const OUTER_R = 192;
      const GAP_ANG = 0.075;

      const PADS = [
        {
          id: 0, name: '紅燈 Do', short: '紅',
          startAng: Math.PI + GAP_ANG, endAng: Math.PI * 1.5 - GAP_ANG,
          hx: 214, hy: 88, hw: 176, hh: 176,
          base: '#B91C1C', mid: '#DC2626', lit: '#FCA5A5', rim: '#EF4444', neon: '#FB7185',
          notes: [60, 67, 72], fruit: 'strawberry'
        },
        {
          id: 1, name: '黃燈 Mi', short: '黃',
          startAng: Math.PI * 1.5 + GAP_ANG, endAng: Math.PI * 2 - GAP_ANG,
          hx: 410, hy: 88, hw: 176, hh: 176,
          base: '#A16207', mid: '#CA8A04', lit: '#FEF08A', rim: '#FACC15', neon: '#FDE047',
          notes: [64, 71, 76], fruit: 'lemon'
        },
        {
          id: 2, name: '藍燈 Sol', short: '藍',
          startAng: Math.PI * 0.5 + GAP_ANG, endAng: Math.PI - GAP_ANG,
          hx: 214, hy: 284, hw: 176, hh: 176,
          base: '#1D4ED8', mid: '#2563EB', lit: '#93C5FD', rim: '#3B82F6', neon: '#38BDF8',
          notes: [67, 74, 79], fruit: 'blueberry'
        },
        {
          id: 3, name: '綠燈 高音Do', short: '綠',
          startAng: GAP_ANG, endAng: Math.PI * 0.5 - GAP_ANG,
          hx: 410, hy: 284, hw: 176, hh: 176,
          base: '#15803D', mid: '#16A34A', lit: '#86EFAC', rim: '#22C55E', neon: '#4ADE80',
          notes: [72, 79, 84], fruit: 'apple'
        }
      ];

      function padCenter(p) {
        const midA = (p.startAng + p.endAng) / 2;
        const midR = (INNER_R + OUTER_R) * 0.52;
        return { x: CX + Math.cos(midA) * midR, y: CY + Math.sin(midA) * midR };
      }

      // 手繪精緻晶瑩水果徽章（100% 跨系統零破圖）
      function drawSimonFruit(ctx, type, cx, cy, size) {
        const r = safeR(size * 0.46);
        ctx.save();
        ctx.translate(cx, cy);
        if (type === 'strawberry') {
          ctx.beginPath();
          ctx.moveTo(0, r * 0.92);
          ctx.bezierCurveTo(-r * 0.95, r * 0.35, -r * 0.85, -r * 0.65, 0, -r * 0.52);
          ctx.bezierCurveTo(r * 0.85, -r * 0.65, r * 0.95, r * 0.35, 0, r * 0.92);
          ctx.fillStyle = '#FB7185';
          ctx.fill();
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = '#9F1239';
          ctx.stroke();
          ctx.fillStyle = '#FEF08A';
          [[-0.32, -0.1], [0.32, -0.1], [0, 0.15], [-0.24, 0.38], [0.24, 0.38], [0, 0.6]].forEach(([sx, sy]) => {
            ctx.beginPath(); ctx.arc(r * sx, r * sy, 2.1, 0, Math.PI * 2); ctx.fill();
          });
          ctx.fillStyle = '#22C55E';
          [-0.45, 0, 0.45].forEach(lx => {
            ctx.beginPath(); ctx.ellipse(r * lx, -r * 0.56, safeR(r * 0.28), safeR(r * 0.14), lx * 0.5, 0, Math.PI * 2); ctx.fill();
          });
        } else if (type === 'lemon') {
          ctx.save();
          ctx.rotate(-0.35);
          ctx.beginPath();
          ctx.ellipse(0, 0, safeR(r * 0.92), safeR(r * 0.66), 0, 0, Math.PI * 2);
          ctx.fillStyle = '#FDE047';
          ctx.fill();
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = '#A16207';
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.72)';
          ctx.beginPath(); ctx.ellipse(-r * 0.2, -r * 0.22, safeR(r * 0.34), safeR(r * 0.13), -0.2, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          ctx.fillStyle = '#22C55E';
          ctx.beginPath(); ctx.ellipse(r * 0.35, -r * 0.58, safeR(r * 0.28), safeR(r * 0.13), 0.4, 0, Math.PI * 2); ctx.fill();
        } else if (type === 'blueberry') {
          ctx.fillStyle = '#4ADE80';
          ctx.strokeStyle = '#15803D';
          ctx.lineWidth = 2;
          [[-0.35, -0.58, -0.5], [0.35, -0.58, 0.5]].forEach(([lx, ly, rot]) => {
            ctx.save(); ctx.translate(r * lx, r * ly); ctx.rotate(rot);
            ctx.beginPath(); ctx.ellipse(0, 0, safeR(r * 0.34), safeR(r * 0.16), 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.restore();
          });
          [[-0.34, 0.22, 0.48], [0.34, 0.22, 0.48], [0, -0.18, 0.52]].forEach(([bx, by, br]) => {
            const bRad = safeR(r * br);
            const g = ctx.createRadialGradient(r * (bx - 0.14), r * (by - 0.14), safeR(bRad * 0.15), r * bx, r * by, bRad);
            g.addColorStop(0, '#BAE6FD');
            g.addColorStop(0.45, '#2563EB');
            g.addColorStop(1, '#1E3A8A');
            ctx.beginPath(); ctx.arc(r * bx, r * by, bRad, 0, Math.PI * 2);
            ctx.fillStyle = g; ctx.fill();
            ctx.lineWidth = 1.8; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.beginPath(); ctx.arc(r * (bx - 0.15), r * (by - 0.15), safeR(r * 0.11), 0, Math.PI * 2); ctx.fill();
          });
        } else {
          ctx.beginPath();
          ctx.arc(0, r * 0.08, safeR(r * 0.74), 0, Math.PI * 2);
          ctx.fillStyle = '#4ADE80';
          ctx.fill();
          ctx.strokeStyle = '#15803D';
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(0, -r * 0.55); ctx.lineTo(r * 0.1, -r * 0.88); ctx.stroke();
          ctx.fillStyle = '#FDE047';
          ctx.beginPath(); ctx.ellipse(r * 0.34, -r * 0.72, safeR(r * 0.26), safeR(r * 0.13), 0.35, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.beginPath(); ctx.ellipse(-r * 0.26, -r * 0.16, safeR(r * 0.2), safeR(r * 0.12), -0.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      const lv = api.level;
      const seqLen = 2 + lv; // 長度 = 2 + level
      const sequence = [];
      for (let i = 0; i < seqLen; i++) {
        let next = Math.floor(Math.random() * 4);
        if (i >= 2 && sequence[i - 1] === next && sequence[i - 2] === next) {
          next = (next + 1 + Math.floor(Math.random() * 3)) % 4;
        }
        sequence.push(next);
      }

      let state = 'waiting'; // 'demo' | 'input' | 'celebrate'
      let activePad = -1;
      let activeGlow = 0;
      let demoIndex = -1;
      let playerIndex = 0;
      let mistakes = 0;
      let demoToken = 0;
      let corePulse = 0;
      let mascotMood = 'idle';
      let mascotTimer = 0;
      let mascotMsg = '';
      const neonPulses = [];
      const padGlows = [0, 0, 0, 0];

      const replayBtn = { x: 634, y: 242, w: 142, h: 66 };

      function triggerChord(padId, duration, comboBoost) {
        const p = PADS[padId];
        if (!p) return;
        activePad = padId;
        activeGlow = 1;
        padGlows[padId] = 1;
        corePulse = 1;
        const dur = duration || 0.36;
        // 音高分層立體三和聲
        api.note(p.notes[0], dur, 'triangle');
        api.note(p.notes[1], dur * 0.68, 'sine');
        api.note(p.notes[2], dur * 0.85, 'sine');
        if (comboBoost) {
          api.note(p.notes[2] + 12, dur * 0.38, 'sine');
        }
        const pc = padCenter(p);
        neonPulses.push(
          { x: CX, y: CY, r: 62, maxR: 255, life: 0.62, maxLife: 0.62, color: p.neon },
          { x: pc.x, y: pc.y, r: 16, maxR: 112, life: 0.48, maxLife: 0.48, color: p.lit }
        );
      }

      function playDemo(introText) {
        demoToken++;
        const myToken = demoToken;
        state = 'demo';
        playerIndex = 0;
        demoIndex = -1;
        api.setScore(`進度 0 / ${seqLen}`, `第 ${lv} 關旋律`);
        api.setPrompt(introText || `仔細聽喔！電腦要示範 ${seqLen} 個燈光音符！`, true);

        const stepMs = Math.max(430, 680 - lv * 22);
        sequence.forEach((padId, idx) => {
          api.setTimeout(() => {
            if (myToken !== demoToken) return;
            demoIndex = idx;
            triggerChord(padId, (stepMs * 0.72) / 1000, false);
          }, 700 + idx * stepMs);
        });

        api.setTimeout(() => {
          if (myToken !== demoToken) return;
          activePad = -1;
          demoIndex = -1;
          state = 'input';
          api.sfx('pop');
          api.setPrompt(`換你囉！請照剛剛的順序按出 ${seqLen} 個發光扇形鍵！`, true);
        }, 750 + seqLen * stepMs);
      }

      function setupHotspots() {
        api.clearHotspots();
        PADS.forEach(p => {
          api.addHotspot('pad_' + p.id, p.hx, p.hy, p.hw, p.hh, p.name, null, false);
        });
        api.addHotspot('replay_demo', replayBtn.x, replayBtn.y, replayBtn.w, replayBtn.h, '再聽一次示範', null, false);
      }
      setupHotspots();

      function handlePressPad(padId) {
        if (state !== 'input') return;
        const pad = PADS[padId];
        const expected = sequence[playerIndex];

        if (padId === expected) {
          triggerChord(padId, 0.34, playerIndex >= 2);
          const pc = padCenter(pad);
          api.particles(pc.x, pc.y, [pad.rim, pad.lit, '#FFFFFF'], 16);
          playerIndex++;
          mascotMood = 'happy';
          mascotTimer = 0.65;
          mascotMsg = `讚！${playerIndex}/${seqLen}`;
          safeShake(api, 1.5);
          api.setScore(`進度 ${playerIndex} / ${seqLen}`, `第 ${lv} 關旋律`);

          if (playerIndex >= seqLen) {
            state = 'celebrate';
            mascotMood = 'cheer';
            mascotTimer = 1.6;
            mascotMsg = '音樂記憶天才！';
            api.sfx('correct');
            api.sfx('magic');
            safeShake(api, 3.2);
            safeHitstop(api, 0.045);
            safeFlash(api, '#FEF08A', 0.2);
            api.particles(CX, CY, ['#FB7185', '#FDE047', '#38BDF8', '#4ADE80'], 36);
            api.popupText(400, 232, '🎵 全部按對囉！超強記憶力！', '#FACC15');
            const score = Math.max(60, seqLen * 30 - mistakes * 10);
            api.setTimeout(() => {
              api.winLevel(3, score, `太棒了！${seqLen} 個燈光旋律完全記住囉！`);
            }, 720);
          }
        } else {
          mistakes++;
          activePad = padId;
          activeGlow = 0.65;
          padGlows[padId] = 0.65;
          mascotMood = 'encourage';
          mascotTimer = 1.4;
          mascotMsg = '再聽一次喔！';
          api.sfx('wrong');
          safeShake(api, 2.4);
          api.popupText(400, 236, '沒關係，再看一次燈光順序喔！', '#FB923C');
          state = 'waiting';
          api.setTimeout(() => {
            playDemo('沒關係，我們再仔細看一次燈光閃爍順序喔！');
          }, 880);
        }
      }

      api.onPointerDown((px, py) => {
        if (state === 'input' && px >= replayBtn.x && px <= replayBtn.x + replayBtn.w && py >= replayBtn.y && py <= replayBtn.y + replayBtn.h) {
          api.sfx('click');
          playDemo('好喔，再聽一次示範旋律！');
          return;
        }
        if (state !== 'input') return;
        const dx = px - CX;
        const dy = py - CY;
        const dist = Math.hypot(dx, dy);
        if (dist >= INNER_R - 14 && dist <= OUTER_R + 18) {
          let hitId = -1;
          if (dx < 0 && dy < 0) hitId = 0;
          else if (dx >= 0 && dy < 0) hitId = 1;
          else if (dx < 0 && dy >= 0) hitId = 2;
          else hitId = 3;
          handlePressPad(hitId);
        }
      });

      api.onKeyDown((key) => {
        if (state !== 'input') return;
        if (key === '1') handlePressPad(0);
        else if (key === '2') handlePressPad(1);
        else if (key === '3') handlePressPad(2);
        else if (key === '4') handlePressPad(3);
      });

      api.onUpdate((dt) => {
        if (activeGlow > 0) {
          activeGlow = Math.max(0, activeGlow - dt * 2.4);
          if (activeGlow === 0 && state !== 'demo') activePad = -1;
        }
        for (let i = 0; i < 4; i++) {
          if (padGlows[i] > 0) padGlows[i] = Math.max(0, padGlows[i] - dt * 2.4);
        }
        if (corePulse > 0) corePulse = Math.max(0, corePulse - dt * 2.8);
        if (mascotTimer > 0) {
          mascotTimer = Math.max(0, mascotTimer - dt);
          if (mascotTimer === 0) mascotMood = 'idle';
        }
        for (let i = neonPulses.length - 1; i >= 0; i--) {
          neonPulses[i].life -= dt;
          if (neonPulses[i].life <= 0) neonPulses.splice(i, 1);
        }
      });

      function drawSectorPath(ctx, cx, cy, rIn, rOut, a0, a1) {
        const ri = safeR(rIn);
        const ro = safeR(rOut);
        ctx.beginPath();
        ctx.arc(cx, cy, ro, a0, a1);
        ctx.arc(cx, cy, ri, a1, a0, true);
        ctx.closePath();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'space', elapsed);

        // 次世代音樂舞台氛圍射燈（隨亮燈顏色即時染色擺動！）
        const spotCol = (activePad >= 0 && activeGlow > 0.08)
          ? PADS[activePad].neon
          : (state === 'celebrate' ? PADS[Math.floor(elapsed * 8) % 4].neon : '#818CF8');
        ctx.save();
        [110, 690].forEach((sx, idx) => {
          const sway = Math.sin(elapsed * 1.4 + idx * 2.1) * 55;
          const beamG = ctx.createLinearGradient(sx, 0, CX + sway, 480);
          beamG.addColorStop(0, spotCol);
          beamG.addColorStop(1, 'rgba(15,23,42,0)');
          ctx.globalAlpha = 0.16 + corePulse * 0.16;
          ctx.fillStyle = beamG;
          ctx.beginPath();
          ctx.moveTo(sx - 18, 0);
          ctx.lineTo(sx + 18, 0);
          ctx.lineTo(CX + sway + 135, 500);
          ctx.lineTo(CX + sway - 135, 500);
          ctx.closePath();
          ctx.fill();
        });
        ctx.restore();

        drawAmbientMotes(ctx, elapsed, 18, ['rgba(255,255,255,0.75)', 'rgba(125,211,252,0.65)', 'rgba(244,114,182,0.55)']);

        // 舞台底部反光光暈
        const stageHalo = ctx.createRadialGradient(CX, CY, 30, CX, CY, 248);
        stageHalo.addColorStop(0, 'rgba(99, 102, 241, 0.28)');
        stageHalo.addColorStop(0.65, 'rgba(56, 189, 248, 0.1)');
        stageHalo.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = stageHalo;
        ctx.beginPath();
        ctx.arc(CX, CY, 248, 0, Math.PI * 2);
        ctx.fill();

        // 上方音符進度水晶珠列
        const dotGap = Math.min(34, Math.floor(540 / seqLen));
        const dotsStartX = 400 - ((seqLen - 1) * dotGap) / 2;
        api.draw.roundRect(ctx, 110, 14, 580, 48, 24, 'rgba(15,23,42,0.82)', '#818CF8', 3);
        for (let i = 0; i < seqLen; i++) {
          const dx = dotsStartX + i * dotGap;
          const dy = 38;
          let col = '#334155';
          let isActiveDot = false;
          if (state === 'demo' && i <= demoIndex) {
            col = PADS[sequence[i]].rim;
            isActiveDot = i === demoIndex;
          } else if ((state === 'input' || state === 'celebrate') && i < playerIndex) {
            col = PADS[sequence[i]].rim;
            isActiveDot = i === playerIndex - 1;
          }
          const ballR = safeR(Math.min(11.5, dotGap * 0.35) + (isActiveDot ? Math.sin(elapsed * 10) * 1.5 : 0));
          if (isActiveDot) {
            drawPulseRing(ctx, dx, dy, ballR + 5, col, 0.7, 2.5);
          }
          api.draw.glossyBall(ctx, dx, dy, ballR, col, '#FFFFFF');
        }

        // 舞台霓虹脈衝擴散光環
        neonPulses.forEach(np => {
          const prog = 1 - np.life / np.maxLife;
          const r = safeR(np.r + (np.maxR - np.r) * prog);
          drawPulseRing(ctx, np.x, np.y, r, np.color, (1 - prog) * 0.85, Math.max(1.5, 6 * (1 - prog)));
        });

        // 西蒙次世代圓形金屬舞台底座（立體厚影 + 外圈導光環）
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.arc(CX, CY + 10, OUTER_R + 18, 0, Math.PI * 2);
        ctx.fill();

        const rimGrad = ctx.createLinearGradient(CX - OUTER_R, CY - OUTER_R, CX + OUTER_R, CY + OUTER_R);
        rimGrad.addColorStop(0, '#475569');
        rimGrad.addColorStop(0.5, '#1E293B');
        rimGrad.addColorStop(1, '#0F172A');
        ctx.fillStyle = rimGrad;
        ctx.beginPath();
        ctx.arc(CX, CY, OUTER_R + 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = state === 'celebrate' ? '#FDE047' : '#6366F1';
        ctx.stroke();
        ctx.restore();

        // 四片立體發光扇形燈板
        PADS.forEach(p => {
          const glow = state === 'celebrate' ? (0.65 + 0.35 * Math.sin(elapsed * 10 + p.id)) : padGlows[p.id];
          const isLit = glow > 0.08;
          const liftR = isLit ? 4 * glow : 0;

          ctx.save();
          // 底部深色厚度
          drawSectorPath(ctx, CX, CY + 6, INNER_R, OUTER_R + liftR, p.startAng, p.endAng);
          ctx.fillStyle = 'rgba(0,0,0,0.42)';
          ctx.fill();

          // 主發光扇形漸層
          if (isLit) {
            ctx.shadowColor = p.neon;
            ctx.shadowBlur = 28 * glow;
          }
          const pc = padCenter(p);
          const pGrad = ctx.createRadialGradient(pc.x, pc.y, 8, CX, CY, OUTER_R + 6);
          if (isLit) {
            pGrad.addColorStop(0, '#FFFFFF');
            pGrad.addColorStop(0.35, p.lit);
            pGrad.addColorStop(1, p.rim);
          } else {
            pGrad.addColorStop(0, p.mid);
            pGrad.addColorStop(1, p.base);
          }
          drawSectorPath(ctx, CX, CY - liftR * 0.4, INNER_R, OUTER_R + liftR, p.startAng, p.endAng);
          ctx.fillStyle = pGrad;
          ctx.fill();
          ctx.lineWidth = isLit ? 5 : 3;
          ctx.strokeStyle = isLit ? '#FFFFFF' : 'rgba(255,255,255,0.65)';
          ctx.stroke();

          // 內弧果凍高光光帶
          ctx.shadowBlur = 0;
          drawSectorPath(ctx, CX, CY - liftR * 0.4, INNER_R + 10, OUTER_R - 18, p.startAng + 0.04, p.endAng - 0.04);
          ctx.fillStyle = isLit ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.12)';
          ctx.fill();
          ctx.restore();

          // 水果徽章與音符名稱
          const midA = (p.startAng + p.endAng) / 2;
          const fx = CX + Math.cos(midA) * 124;
          const fy = CY + Math.sin(midA) * 124 - (isLit ? 6 : 2);
          drawSimonFruit(ctx, p.fruit, fx, fy - 8, isLit ? 46 : 40);
          api.draw.text(
            ctx,
            p.name,
            fx,
            fy + 28,
            17,
            isLit ? '#0F172A' : '#FFFFFF',
            'center',
            isLit ? '#FFFFFF' : 'rgba(0,0,0,0.5)',
            3.5
          );
        });

        // 中央音符律動圓盤（等化器光環＋生動表情音樂精靈）
        ctx.save();
        const discR = safeR(58 + corePulse * 4);
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(CX, CY, discR + 4, 0, Math.PI * 2);
        ctx.fill();

        const discGrad = ctx.createRadialGradient(CX - 12, CY - 14, 4, CX, CY, discR);
        discGrad.addColorStop(0, state === 'input' ? '#34D399' : '#FCD34D');
        discGrad.addColorStop(0.7, state === 'input' ? '#059669' : '#D97706');
        discGrad.addColorStop(1, '#1E293B');
        ctx.fillStyle = discGrad;
        ctx.beginPath();
        ctx.arc(CX, CY, discR, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        // 環形等化器音浪刻度
        const eqBars = 16;
        for (let b = 0; b < eqBars; b++) {
          const ang = (b / eqBars) * Math.PI * 2 + elapsed * 0.6;
          const amp = 4 + Math.abs(Math.sin(elapsed * 7 + b * 1.3)) * (4 + corePulse * 11);
          ctx.strokeStyle = isNaN(amp) ? '#FFFFFF' : (corePulse > 0.1 ? '#FEF08A' : 'rgba(255,255,255,0.45)');
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(CX + Math.cos(ang) * (discR - 6), CY + Math.sin(ang) * (discR - 6));
          ctx.lineTo(CX + Math.cos(ang) * (discR - 6 - amp * 0.45), CY + Math.sin(ang) * (discR - 6 - amp * 0.45));
          ctx.stroke();
        }
        ctx.restore();

        // 中央可愛表情與狀態字
        const coreMood = state === 'celebrate' ? 'cheer' : (mascotMood === 'encourage' ? 'encourage' : (state === 'input' ? 'happy' : 'idle'));
        drawExpressiveFace(ctx, CX, CY - 10, 26, coreMood, elapsed, 2);
        api.draw.text(ctx, state === 'input' ? '換你按' : (state === 'celebrate' ? '太強啦' : '請看燈'), CX, CY + 23, 17, '#FFFFFF', 'center', 'rgba(0,0,0,0.55)', 3.5);

        // 左側伴遊音樂小精靈（會隨節奏彈跳＋表情變化）
        drawHelperMascot(ctx, 96, 276, 34, '#38BDF8', '#2563EB', mascotMood, elapsed, mascotTimer, mascotMsg);
        api.draw.emoji(ctx, state === 'input' ? '🎧' : '🎶', 96, 212 + Math.sin(elapsed * 4) * 6, 34);

        // 右側「再聽一次」發光膠囊按鈕
        if (state === 'input') {
          api.draw.pillButton(ctx, replayBtn.x, replayBtn.y, replayBtn.w, replayBtn.h, '🔊 重聽', '#8B5CF6', '#FFFFFF', false);
        } else {
          api.draw.roundRect(ctx, replayBtn.x, replayBtn.y + 8, replayBtn.w, 50, 25, 'rgba(30,41,59,0.75)', '#6366F1', 2.5);
          api.draw.text(ctx, state === 'celebrate' ? '🌟 滿分！' : '🎵 播放中', replayBtn.x + replayBtn.w / 2, replayBtn.y + 33, 17, '#E0E7FF');
        }
      });

      playDemo();
    }
  });

  // ===========================================================================
  // 063 繪本大家來找碴
  // ===========================================================================
  registerGame({
    id: 'g063',
    num: 63,
    title: '繪本大家來找碴',
    category: 'logic',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: '觀察力冠軍',
    icon: '🔍',
    bgmTrack: 7,
    rulesText: '左右兩張卡通圖畫有幾個地方不一樣喔！點出左圖或右圖的不同處畫上綠圈圈！',
    setup(api) {
      const lv = api.level;
      const diffCount = 3 + Math.min(3, Math.floor(lv / 3));
      const totalItems = Math.min(14, 10 + Math.floor(lv / 2));

      const leftBox = { x: 22, y: 64, w: 364, h: 414 };
      const rightBox = { x: 414, y: 64, w: 364, h: 414 };
      const hintBtn = { x: 652, y: 8, w: 126, h: 38 };

      // 14 個精心排版不重疊的場景元素槽位（相對畫框座標 364x414）
      const SCENE_SLOTS = [
        { rx: 56,  ry: 52,  size: 46, base: '☀️', alt: '🌝', label: '太陽與月亮' },
        { rx: 182, ry: 48,  size: 46, base: '🌈', alt: '🎈', label: '天空彩虹' },
        { rx: 306, ry: 54,  size: 42, base: '☁️', alt: '✈️', label: '白雲與飛機' },
        { rx: 118, ry: 102, size: 38, base: '🦋', alt: '🐝', label: '飛舞昆蟲' },
        { rx: 252, ry: 104, size: 38, base: '🕊️', alt: 'KITE_CUSTOM', label: '小鳥與風箏' },
        { rx: 58,  ry: 166, size: 50, base: '🌳', alt: '🌲', label: '森林大樹' },
        { rx: 184, ry: 168, size: 54, base: '🏠', alt: '🏰', label: '可愛房子' },
        { rx: 308, ry: 168, size: 48, base: '🌻', alt: '🍄', label: '花朵與蘑菇' },
        { rx: 60,  ry: 266, size: 42, base: '🌷', alt: '🌹', label: '花園鮮花' },
        { rx: 184, ry: 270, size: 48, base: '🚗', alt: '🚌', label: '馬路車子' },
        { rx: 306, ry: 266, size: 42, base: '🐞', alt: '🐌', label: '草地小蟲' },
        { rx: 66,  ry: 358, size: 48, base: '🐶', alt: '🐱', label: '可愛寵物' },
        { rx: 184, ry: 362, size: 46, base: '🍰', alt: '🍉', label: '野餐點心' },
        { rx: 302, ry: 358, size: 48, base: '🐰', alt: '🐿️', label: '森林動物' }
      ];

      const activeSlots = SCENE_SLOTS.slice(0, totalItems);
      const shuffledIndices = activeSlots.map((_, i) => i).sort(() => Math.random() - 0.5);
      const diffSet = new Set(shuffledIndices.slice(0, diffCount));

      const items = activeSlots.map((s, idx) => {
        const isDiff = diffSet.has(idx);
        const mode = isDiff ? (idx % 4 === 1 ? 'move' : 'swap') : 'same';
        const shiftX = mode === 'move' ? (s.rx > 182 ? -28 : 28) : 0;
        const shiftY = mode === 'move' ? (s.ry > 220 ? -20 : 20) : 0;
        return {
          idx,
          label: s.label,
          size: s.size,
          lx: s.rx,
          ly: s.ry,
          rx: s.rx + shiftX,
          ry: s.ry + shiftY,
          leftEmoji: s.base,
          rightEmoji: mode === 'swap' ? s.alt : s.base,
          isDiff,
          mode,
          found: false,
          foundAnim: 0,
          hintFlash: 0
        };
      });

      let foundCount = 0;
      let mascotMood = 'idle';
      let mascotTimer = 0;
      let mascotMsg = '';
      const missProbes = [];
      const foundRings = [];
      const starPopTimers = Array(diffCount).fill(0);

      const skyThemes = [
        ['#7DD3FC', '#E0F2FE', '#86EFAC', '#4ADE80'],
        ['#FDE68A', '#FEF3C7', '#A7F3D0', '#34D399'],
        ['#C4B5FD', '#EDE9FE', '#BBF7D0', '#4ADE80']
      ];
      const palette = skyThemes[(lv - 1) % skyThemes.length];

      api.setScore(`找到 0 / ${diffCount} 個`, '大家來找碴');
      api.setPrompt(`請仔細比對左右兩張繪本，找出 ${diffCount} 個不一樣的地方！`, true);

      function syncHotspots() {
        api.clearHotspots();
        api.addHotspot('hint_btn', hintBtn.x, hintBtn.y, hintBtn.w, hintBtn.h, '提示一個還沒找到的地方', null, false);
      }
      syncHotspots();

      function useHint() {
        const target = items.find(it => it.isDiff && !it.found);
        if (!target) return;
        target.hintFlash = 2.6;
        mascotMood = 'happy';
        mascotTimer = 1.2;
        mascotMsg = '看看發光處！';
        api.sfx('magic');
        api.note(76, 0.22, 'sine');
        api.speak(`提示你喔，看看「${target.label}」附近有哪裡不一樣！`);
      }

      api.onPointerDown((px, py) => {
        if (px >= hintBtn.x && px <= hintBtn.x + hintBtn.w && py >= hintBtn.y && py <= hintBtn.y + hintBtn.h) {
          useHint();
          return;
        }

        let hitDiff = null;
        let bestDist = 44;
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          if (!it.isDiff || it.found) continue;
          const dLeft = Math.hypot(px - (leftBox.x + it.lx), py - (leftBox.y + it.ly));
          const dRight = Math.hypot(px - (rightBox.x + it.rx), py - (rightBox.y + it.ry));
          const minD = Math.min(dLeft, dRight);
          if (minD <= bestDist) {
            bestDist = minD;
            hitDiff = it;
          }
        }

        if (hitDiff) {
          hitDiff.found = true;
          hitDiff.foundAnim = 1;
          hitDiff.hintFlash = 0;
          if (foundCount < starPopTimers.length) starPopTimers[foundCount] = 1;
          foundCount++;

          mascotMood = 'cheer';
          mascotTimer = 1.25;
          mascotMsg = foundCount >= diffCount ? '全部找到了！' : '好眼力喔！';

          const lx = leftBox.x + hitDiff.lx;
          const ly = leftBox.y + hitDiff.ly;
          const rx = rightBox.x + hitDiff.rx;
          const ry = rightBox.y + hitDiff.ry;
          foundRings.push(
            { x: lx, y: ly, life: 0.7, maxLife: 0.7 },
            { x: rx, y: ry, life: 0.7, maxLife: 0.7 }
          );

          api.sfx('correct');
          api.sfx('star');
          api.note(65 + foundCount * 3, 0.24, 'triangle');
          safeShake(api, 2.0);
          safeHitstop(api, 0.03);
          safeFlash(api, '#DCFCE7', 0.14);

          api.particles(lx, ly, ['#22C55E', '#FACC15', '#FFFFFF'], 18);
          api.particles(rx, ry, ['#22C55E', '#FACC15', '#FFFFFF'], 18);
          const msg = hitDiff.mode === 'move' ? `${hitDiff.label}位置不同！` : `${hitDiff.label}圖案不同！`;
          api.popupText(px, Math.max(88, py - 24), `⭕ ${msg}`, '#16A34A');
          api.speak(`好眼力！找到${msg}`);
          api.setScore(`找到 ${foundCount} / ${diffCount} 個`, '大家來找碴');

          if (foundCount >= diffCount) {
            api.sfx('magic');
            safeFlash(api, '#FEF08A', 0.2);
            api.setTimeout(() => {
              api.winLevel(3, diffCount * 35, '太神啦！所有不一樣的地方都被你找出來囉！');
            }, 640);
          }
        } else if (
          (px >= leftBox.x && px <= leftBox.x + leftBox.w && py >= leftBox.y && py <= leftBox.y + leftBox.h) ||
          (px >= rightBox.x && px <= rightBox.x + rightBox.w && py >= rightBox.y && py <= rightBox.y + rightBox.h)
        ) {
          mascotMood = 'encourage';
          mascotTimer = 1.0;
          mascotMsg = '再仔細找找！';
          missProbes.push({ x: px, y: py, life: 0.55, maxLife: 0.55 });
          api.sfx('bounce');
          api.popupText(px, Math.max(88, py - 15), '這裡兩邊一樣喔～', '#64748B');
        }
      });

      api.onUpdate((dt) => {
        items.forEach(it => {
          if (it.hintFlash > 0) it.hintFlash = Math.max(0, it.hintFlash - dt);
          if (it.foundAnim > 0) it.foundAnim = Math.max(0, it.foundAnim - dt * 2.2);
        });
        for (let i = 0; i < starPopTimers.length; i++) {
          if (starPopTimers[i] > 0) starPopTimers[i] = Math.max(0, starPopTimers[i] - dt * 2.0);
        }
        if (mascotTimer > 0) {
          mascotTimer = Math.max(0, mascotTimer - dt);
          if (mascotTimer === 0) mascotMood = 'idle';
        }
        for (let i = missProbes.length - 1; i >= 0; i--) {
          missProbes[i].life -= dt;
          if (missProbes[i].life <= 0) missProbes.splice(i, 1);
        }
        for (let i = foundRings.length - 1; i >= 0; i--) {
          foundRings[i].life -= dt;
          if (foundRings[i].life <= 0) foundRings.splice(i, 1);
        }
      });

      // 手繪精緻彩色菱形風箏（含飄逸尾巴與粉紅蝴蝶結）
      function drawCuteKite(ctx, x, y, size, elapsed) {
        const r = safeR(size * 0.5);
        const sway = Math.sin((elapsed || 0) * 3.4) * 0.08;
        ctx.save();
        ctx.translate(x, y - 2);
        ctx.rotate(sway);
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.62);
        ctx.quadraticCurveTo(r * 0.35, r * 0.92, -r * 0.1, r * 1.18);
        ctx.stroke();
        ctx.fillStyle = '#EC4899';
        [[r * 0.14, r * 0.85], [-r * 0.02, r * 1.08]].forEach(([bx, by]) => {
          ctx.beginPath();
          ctx.moveTo(bx, by); ctx.lineTo(bx - 6, by - 4); ctx.lineTo(bx - 6, by + 4); ctx.closePath(); ctx.fill();
          ctx.beginPath();
          ctx.moveTo(bx, by); ctx.lineTo(bx + 6, by - 4); ctx.lineTo(bx + 6, by + 4); ctx.closePath(); ctx.fill();
        });
        const cols = ['#EF4444', '#FACC15', '#3B82F6', '#22C55E'];
        const pts = [[0, -r * 0.82], [r * 0.65, -r * 0.1], [0, r * 0.66], [-r * 0.65, -r * 0.1]];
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
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.restore();
      }

      function drawPicturePanel(ctx, box, isRight, elapsed) {
        ctx.save();
        // 精裝立體繪本紙張厚邊與投影
        api.draw.roundRect(ctx, box.x + (isRight ? 4 : -4), box.y + 6, box.w, box.h, 20, 'rgba(71,36,12,0.22)');
        api.draw.roundRect(ctx, box.x + (isRight ? 3 : -3), box.y + 3, box.w, box.h, 20, '#F1F5F9', '#CBD5E1', 2);
        api.draw.roundRect(ctx, box.x, box.y, box.w, box.h, 20, '#FFFFFF', isRight ? '#F97316' : '#3B82F6', 5);

        // 裁切內部風景畫布
        ctx.beginPath();
        ctx.rect(box.x + 6, box.y + 6, box.w - 12, box.h - 12);
        ctx.clip();

        const g = ctx.createLinearGradient(0, box.y, 0, box.y + box.h);
        g.addColorStop(0, palette[0]);
        g.addColorStop(0.52, palette[1]);
        g.addColorStop(0.53, palette[2]);
        g.addColorStop(1, palette[3]);
        ctx.fillStyle = g;
        ctx.fillRect(box.x, box.y, box.w, box.h);

        // 柔和陽光斜射光束（左右一致增添繪本氛圍）
        ctx.save();
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.moveTo(box.x + 15, box.y);
        ctx.lineTo(box.x + 115, box.y);
        ctx.lineTo(box.x + 215, box.y + 230);
        ctx.lineTo(box.x + 75, box.y + 230);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 遠處小山丘與鄉間小徑
        ctx.fillStyle = '#86EFAC';
        ctx.beginPath();
        ctx.ellipse(box.x + 95, box.y + 225, 130, 42, 0, Math.PI, 0);
        ctx.ellipse(box.x + 280, box.y + 225, 125, 48, 0, Math.PI, 0);
        ctx.fill();

        // 鄉間白色小木柵欄
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(box.x + 14, box.y + 208, 118, 4);
        ctx.fillRect(box.x + 234, box.y + 208, 118, 4);
        for (let fx = 20; fx <= 125; fx += 20) {
          api.draw.roundRect(ctx, box.x + fx, box.y + 198, 7, 22, 3, '#FFFFFF');
          api.draw.roundRect(ctx, box.x + 220 + fx, box.y + 198, 7, 22, 3, '#FFFFFF');
        }

        // 鵝卵石小路
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.moveTo(box.x + 158, box.y + 218);
        ctx.lineTo(box.x + 210, box.y + 218);
        ctx.lineTo(box.x + 236, box.y + box.h);
        ctx.lineTo(box.x + 132, box.y + box.h);
        ctx.closePath();
        ctx.fill();

        // 繪製所有場景元素（左右同步微呼吸，不干擾比對）
        items.forEach(it => {
          const ix = box.x + (isRight ? it.rx : it.lx);
          const iy = box.y + (isRight ? it.ry : it.ly);
          const ch = isRight ? it.rightEmoji : it.leftEmoji;
          const gentleBob = Math.sin(elapsed * 2.4 + it.idx * 0.9) * 1.6;

          // 提示發光旋轉瞄準環
          if (it.hintFlash > 0) {
            ctx.save();
            const hR = safeR(32 + Math.sin(elapsed * 12) * 5);
            const hGrad = ctx.createRadialGradient(ix, iy, 4, ix, iy, safeR(hR + 14));
            hGrad.addColorStop(0, 'rgba(250, 204, 21, 0.42)');
            hGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
            ctx.fillStyle = hGrad;
            ctx.beginPath();
            ctx.arc(ix, iy, safeR(hR + 14), 0, Math.PI * 2);
            ctx.fill();

            ctx.translate(ix, iy);
            ctx.rotate(elapsed * 2.8);
            ctx.beginPath();
            ctx.arc(0, 0, hR, 0, Math.PI * 2);
            ctx.strokeStyle = '#FACC15';
            ctx.lineWidth = 4.5;
            ctx.setLineDash([8, 6]);
            ctx.stroke();
            ctx.restore();
          }

          if (ch === 'KITE_CUSTOM') {
            drawCuteKite(ctx, ix, iy + gentleBob, it.size, elapsed);
          } else {
            api.draw.emoji(ctx, ch, ix, iy + gentleBob, it.size);
          }

          // 已找到處：放大鏡發光綠圈選動畫＋星芒徽章！
          if (it.found) {
            const popS = it.foundAnim > 0 ? (1 + Math.sin(it.foundAnim * Math.PI) * 0.34) : 1;
            const ringR = safeR(31 * popS);
            ctx.save();
            ctx.shadowColor = '#22C55E';
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(ix, iy, ringR, 0, Math.PI * 2);
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 9;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(ix, iy, ringR, 0, Math.PI * 2);
            ctx.strokeStyle = '#16A34A';
            ctx.lineWidth = 5;
            ctx.stroke();
            ctx.restore();
            api.draw.star(ctx, ix + ringR * 0.72, iy - ringR * 0.72, 9, 4.2, 5, '#FDE047', '#FFFFFF');
          }
        });

        // 書脊內側微陰影（營造真實翻開繪本立體感）
        const spineGrad = isRight
          ? ctx.createLinearGradient(box.x + 6, 0, box.x + 28, 0)
          : ctx.createLinearGradient(box.x + box.w - 28, 0, box.x + box.w - 6, 0);
        if (isRight) {
          spineGrad.addColorStop(0, 'rgba(15, 23, 42, 0.22)');
          spineGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
          ctx.fillStyle = spineGrad;
          ctx.fillRect(box.x + 6, box.y + 6, 22, box.h - 12);
        } else {
          spineGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
          spineGrad.addColorStop(1, 'rgba(15, 23, 42, 0.22)');
          ctx.fillStyle = spineGrad;
          ctx.fillRect(box.x + box.w - 28, box.y + 6, 22, box.h - 12);
        }

        ctx.restore();

        // 左圖 / 右圖小標籤（與上方進度列留出充裕間距，零重疊）
        api.draw.roundRect(ctx, box.x + 14, box.y - 11, 96, 24, 12, isRight ? '#F97316' : '#3B82F6', '#FFFFFF', 2);
        api.draw.text(ctx, isRight ? '右邊繪本' : '左邊原圖', box.x + 62, box.y + 1, 14, '#FFFFFF');
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'wood', elapsed);
        drawAmbientMotes(ctx, elapsed, 12, ['rgba(255,255,255,0.6)', 'rgba(254,240,138,0.5)']);

        // 左上小小偵探伴遊吉祥物
        drawHelperMascot(ctx, 54, 29, 20, '#FBBF24', '#D97706', mascotMood, elapsed, mascotTimer, mascotMsg);

        // 上方進度星星槽位條
        api.draw.roundRect(ctx, 180, 8, 444, 38, 19, 'rgba(255,255,255,0.95)', '#16A34A', 3);
        api.draw.text(ctx, `🔍 已找出 ${foundCount}/${diffCount}`, 254, 27, 17, '#14532D');
        const starStep = Math.min(34, Math.floor(220 / Math.max(1, diffCount)));
        const starStart = 352;
        for (let i = 0; i < diffCount; i++) {
          const sx = starStart + i * starStep;
          const isLit = i < foundCount;
          const pop = starPopTimers[i] > 0 ? (1 + Math.sin(starPopTimers[i] * Math.PI) * 0.45) : 1;
          const sr = safeR((isLit ? 12 : 9.5) * pop);
          api.draw.star(ctx, sx, 27, sr, safeR(sr * 0.48), 5, isLit ? '#FACC15' : '#E2E8F0', isLit ? '#B45309' : '#94A3B8');
        }

        api.draw.pillButton(ctx, hintBtn.x, hintBtn.y, hintBtn.w, hintBtn.h, '💡 提示', '#F59E0B', '#FFFFFF', false);

        drawPicturePanel(ctx, leftBox, false, elapsed);
        drawPicturePanel(ctx, rightBox, true, elapsed);

        // 找到不同處時的發光擴散環
        foundRings.forEach(fr => {
          const p = 1 - fr.life / fr.maxLife;
          drawPulseRing(ctx, fr.x, fr.y, safeR(24 + p * 46), '#4ADE80', (1 - p) * 0.9, 4 * (1 - p) + 1);
        });

        // 點錯時的溫柔放大鏡探測波紋
        missProbes.forEach(mp => {
          const p = 1 - mp.life / mp.maxLife;
          drawPulseRing(ctx, mp.x, mp.y, safeR(10 + p * 26), '#94A3B8', (1 - p) * 0.65, 2.5);
        });

        // 中央繪本書脊裝飾放大鏡徽章
        api.draw.glossyBall(ctx, 400, 270, 20, '#FEF08A', '#F59E0B');
        api.draw.emoji(ctx, '🔍', 400, 270 + Math.sin(elapsed * 3) * 1.5, 22);
      });
    }
  });

  // ===========================================================================
  // 064 彩色拼圖鑲嵌王
  // ===========================================================================
  registerGame({
    id: 'g064',
    num: 64,
    title: '彩色拼圖鑲嵌王',
    category: 'logic',
    ages: ['3-6', '7-8', '9-10'],
    ageLabel: '幼稚園～中年級',
    sourceTag: '空間拼圖爆款',
    icon: '🧩',
    bgmTrack: 8,
    rulesText: '把右邊的彩色拼圖方塊拖進中央木盤，剛剛好填滿整個圖形輪廓就過關囉！',
    setup(api) {
      const SHAPES = [
        { name: '寶藏小木箱', pieces: 2, mask: ['111', '111'] },
        { name: '彩虹小階梯', pieces: 3, mask: ['110', '111', '011'] },
        { name: '九宮格魔方', pieces: 3, mask: ['111', '111', '111'] },
        { name: '童話小蘑菇', pieces: 3, mask: ['0110', '1111', '0110', '0110'] },
        { name: '閃耀十字星', pieces: 4, mask: ['0110', '1111', '1111', '0110'] },
        { name: '快樂小帆船', pieces: 4, mask: ['0010', '0110', '1111', '0111'] },
        { name: '森林小木屋', pieces: 4, mask: ['0110', '1111', '1111', '1111'] },
        { name: '超級機器人', pieces: 5, mask: ['1001', '1111', '1111', '0110'] },
        { name: '甜心大寶石', pieces: 5, mask: ['01010', '11111', '11111', '01110'] },
        { name: '黃金大皇冠', pieces: 5, mask: ['10101', '11111', '11111', '11111'] }
      ];

      const PIECE_COLORS = [
        { main: '#EF4444', light: '#FCA5A5', dark: '#B91C1C', name: '紅色拼圖' },
        { main: '#3B82F6', light: '#93C5FD', dark: '#1D4ED8', name: '藍色拼圖' },
        { main: '#22C55E', light: '#86EFAC', dark: '#15803D', name: '綠色拼圖' },
        { main: '#F59E0B', light: '#FDE68A', dark: '#B45309', name: '橘黃拼圖' },
        { main: '#A855F7', light: '#D8B4FE', dark: '#7E22CE', name: '紫色拼圖' }
      ];

      const lv = api.level;
      const spec = SHAPES[Math.min(SHAPES.length - 1, lv - 1)];
      const rows = spec.mask.length;
      const cols = spec.mask[0].length;
      const cellSize = Math.min(68, Math.floor(330 / Math.max(rows, cols)));
      const boardW = cols * cellSize;
      const boardH = rows * cellSize;
      const boardX = Math.round(235 - boardW / 2);
      const boardY = Math.round(276 - boardH / 2);

      const targetCells = [];
      const validKeySet = new Set();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (spec.mask[r][c] === '1') {
            targetCells.push({ r, c, key: `${r},${c}` });
            validKeySet.add(`${r},${c}`);
          }
        }
      }

      function partitionIntoPolyominoes(cells, k) {
        const assign = new Map();
        const groups = [];
        const shuffled = cells.slice().sort(() => Math.random() - 0.5);
        for (let i = 0; i < k && i < shuffled.length; i++) {
          const seed = shuffled[i];
          assign.set(seed.key, i);
          groups.push([seed]);
        }
        let progress = true;
        while (assign.size < cells.length && progress) {
          progress = false;
          const order = groups.map((_, idx) => idx).sort((a, b) => groups[a].length - groups[b].length);
          for (const gIdx of order) {
            const candidates = [];
            for (const cell of groups[gIdx]) {
              const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
              for (const [dr, dc] of dirs) {
                const nk = `${cell.r + dr},${cell.c + dc}`;
                if (validKeySet.has(nk) && !assign.has(nk)) {
                  candidates.push({ r: cell.r + dr, c: cell.c + dc, key: nk });
                }
              }
            }
            if (candidates.length > 0) {
              const pick = candidates[Math.floor(Math.random() * candidates.length)];
              assign.set(pick.key, gIdx);
              groups[gIdx].push(pick);
              progress = true;
            }
          }
        }
        while (assign.size < cells.length) {
          for (const cell of cells) {
            if (assign.has(cell.key)) continue;
            const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
            for (const [dr, dc] of dirs) {
              const nk = `${cell.r + dr},${cell.c + dc}`;
              if (assign.has(nk)) {
                const gIdx = assign.get(nk);
                assign.set(cell.key, gIdx);
                groups[gIdx].push(cell);
                break;
              }
            }
          }
        }
        for (let i = groups.length - 1; i >= 0; i--) {
          if (groups[i].length === 1 && groups.filter(g => g.length > 0).length > 1) {
            const single = groups[i][0];
            let targetG = -1;
            const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
            for (const [dr, dc] of dirs) {
              const nk = `${single.r + dr},${single.c + dc}`;
              const g = assign.get(nk);
              if (g !== undefined && g !== i && groups[g] && groups[g].length > 0) {
                targetG = g;
                break;
              }
            }
            if (targetG !== -1) {
              assign.set(single.key, targetG);
              groups[targetG].push(single);
              groups[i] = [];
            }
          }
        }
        return groups.filter(g => g.length > 0);
      }

      const rawGroups = partitionIntoPolyominoes(targetCells, spec.pieces);

      const trayScale = 0.56;
      const pieces = rawGroups.map((cells, idx) => {
        const minR = Math.min(...cells.map(c => c.r));
        const minC = Math.min(...cells.map(c => c.c));
        const maxR = Math.max(...cells.map(c => c.r));
        const maxC = Math.max(...cells.map(c => c.c));
        const offsets = cells.map(c => ({ dr: c.r - minR, dc: c.c - minC }));
        const spanW = (maxC - minC + 1) * cellSize;
        const spanH = (maxR - minR + 1) * cellSize;

        const trayCol = idx % 2;
        const trayRow = Math.floor(idx / 2);
        const homeCx = 535 + trayCol * 155;
        const homeCy = 138 + trayRow * 124;

        return {
          id: idx,
          color: PIECE_COLORS[idx % PIECE_COLORS.length],
          ansR: minR,
          ansC: minC,
          offsets,
          wRows: maxR - minR + 1,
          wCols: maxC - minC + 1,
          spanW,
          spanH,
          homeCx,
          homeCy,
          cx: homeCx,
          cy: homeCy,
          targetCx: homeCx,
          targetCy: homeCy,
          placed: false,
          gridR: -1,
          gridC: -1,
          snapJelly: 0,    // 吸附果凍回彈與金邊閃爍計時
          goldGlow: 0
        };
      });

      const hintBtn = { x: 465, y: 444, w: 145, h: 42 };
      const resetBtn = { x: 625, y: 444, w: 130, h: 42 };

      let dragging = null;
      let dragOffsetX = 0;
      let dragOffsetY = 0;
      let mascotMood = 'idle';
      let mascotTimer = 0;
      let mascotMsg = '';
      let winSweep = 0;
      const dragTrail = [];

      function updateProgress(speakWin) {
        const placedPieces = pieces.filter(p => p.placed).length;
        api.setScore(`${placedPieces} / ${pieces.length} 塊`, spec.name);
        if (placedPieces === pieces.length && speakWin) {
          winSweep = 1;
          mascotMood = 'cheer';
          mascotTimer = 1.8;
          mascotMsg = '完美鑲嵌！';
          api.sfx('magic');
          api.sfx('win');
          safeShake(api, 3.0);
          safeHitstop(api, 0.045);
          safeFlash(api, '#FEF08A', 0.22);
          api.particles(boardX + boardW / 2, boardY + boardH / 2, ['#FACC15', '#4ADE80', '#38BDF8', '#FB7185'], 36);
          api.setTimeout(() => {
            api.winLevel(3, targetCells.length * 20, `好棒喔！成功拼出完整的「${spec.name}」囉！`);
          }, 560);
        }
      }

      api.setPrompt(`請把右邊的彩色拼圖拖進格子，拼出「${spec.name}」！`, true);
      updateProgress(false);
      api.addHotspot('hint_piece', hintBtn.x, hintBtn.y, hintBtn.w, hintBtn.h, '幫我放好一塊拼圖', null, false);
      api.addHotspot('reset_board', resetBtn.x, resetBtn.y, resetBtn.w, resetBtn.h, '全部拿回托盤重拼', null, false);

      function canPlaceAt(piece, anchorR, anchorC) {
        for (const off of piece.offsets) {
          const r = anchorR + off.dr;
          const c = anchorC + off.dc;
          if (!validKeySet.has(`${r},${c}`)) return false;
          for (const other of pieces) {
            if (other === piece || !other.placed) continue;
            for (const oOff of other.offsets) {
              if (other.gridR + oOff.dr === r && other.gridC + oOff.dc === c) {
                return false;
              }
            }
          }
        }
        return true;
      }

      function autoHintOne() {
        if (dragging) return;
        const target = pieces.find(p => !p.placed || p.gridR !== p.ansR || p.gridC !== p.ansC);
        if (!target) return;

        const neededKeys = new Set(target.offsets.map(o => `${target.ansR + o.dr},${target.ansC + o.dc}`));
        pieces.forEach(other => {
          if (other === target || !other.placed) return;
          const conflict = other.offsets.some(o => neededKeys.has(`${other.gridR + o.dr},${other.gridC + o.dc}`));
          if (conflict) {
            other.placed = false;
            other.targetCx = other.homeCx;
            other.targetCy = other.homeCy;
          }
        });

        target.placed = true;
        target.gridR = target.ansR;
        target.gridC = target.ansC;
        target.cx = boardX + target.gridC * cellSize + target.spanW / 2;
        target.cy = boardY + target.gridR * cellSize + target.spanH / 2;
        target.targetCx = target.cx;
        target.targetCy = target.cy;
        target.snapJelly = 1;
        target.goldGlow = 1;
        mascotMood = 'happy';
        mascotTimer = 1.0;
        mascotMsg = '幫你拼好一塊！';
        api.sfx('magic');
        api.note(72, 0.22, 'triangle');
        api.particles(target.cx, target.cy, [target.color.main, '#FDE047', '#FFFFFF'], 22);
        api.speak(`幫你放好${target.color.name}囉！`);
        updateProgress(true);
      }

      api.onPointerDown((px, py) => {
        if (px >= hintBtn.x && px <= hintBtn.x + hintBtn.w && py >= hintBtn.y && py <= hintBtn.y + hintBtn.h) {
          autoHintOne();
          return;
        }
        if (px >= resetBtn.x && px <= resetBtn.x + resetBtn.w && py >= resetBtn.y && py <= resetBtn.y + resetBtn.h) {
          api.sfx('click');
          pieces.forEach(p => {
            p.placed = false;
            p.targetCx = p.homeCx;
            p.targetCy = p.homeCy;
          });
          updateProgress(false);
          return;
        }

        for (let i = pieces.length - 1; i >= 0; i--) {
          const p = pieces[i];
          const sc = p.placed ? 1 : trayScale;
          const wScaled = p.spanW * sc;
          const hScaled = p.spanH * sc;
          const left = p.cx - wScaled / 2;
          const top = p.cy - hScaled / 2;
          let hit = false;
          const pad = p.placed ? 6 : 14;
          for (const off of p.offsets) {
            const bx = left + off.dc * cellSize * sc;
            const by = top + off.dr * cellSize * sc;
            const bs = cellSize * sc;
            if (px >= bx - pad && px <= bx + bs + pad && py >= by - pad && py <= by + bs + pad) {
              hit = true;
              break;
            }
          }
          if (!hit && !p.placed) {
            if (px >= left - 12 && px <= left + wScaled + 12 && py >= top - 12 && py <= top + hScaled + 12) {
              hit = true;
            }
          }
          if (hit) {
            p.placed = false;
            dragging = p;
            dragOffsetX = p.cx - px;
            dragOffsetY = p.cy - py;
            p.cx = px + dragOffsetX;
            p.cy = py + dragOffsetY;
            p.targetCx = p.cx;
            p.targetCy = p.cy;
            api.sfx('pop');
            api.note(62 + p.id * 3, 0.14, 'sine');
            updateProgress(false);
            break;
          }
        }
      });

      api.onPointerMove((px, py) => {
        if (!dragging) return;
        dragging.cx = px + dragOffsetX;
        dragging.cy = py + dragOffsetY;
        dragging.targetCx = dragging.cx;
        dragging.targetCy = dragging.cy;
        dragTrail.push({ x: dragging.cx, y: dragging.cy, color: dragging.color.light, life: 0.28, maxLife: 0.28 });
        if (dragTrail.length > 14) dragTrail.shift();
      });

      api.onPointerUp(() => {
        if (!dragging) return;
        const p = dragging;
        const topLeftX = p.cx - p.spanW / 2;
        const topLeftY = p.cy - p.spanH / 2;
        const snapC = Math.round((topLeftX - boardX) / cellSize);
        const snapR = Math.round((topLeftY - boardY) / cellSize);
        const snapX = boardX + snapC * cellSize + p.spanW / 2;
        const snapY = boardY + snapR * cellSize + p.spanH / 2;

        if (Math.hypot(p.cx - snapX, p.cy - snapY) <= cellSize * 0.95 && canPlaceAt(p, snapR, snapC)) {
          p.placed = true;
          p.gridR = snapR;
          p.gridC = snapC;
          p.cx = snapX;
          p.cy = snapY;
          p.targetCx = snapX;
          p.targetCy = snapY;
          p.snapJelly = 1;
          p.goldGlow = 1;

          const placedNow = pieces.filter(x => x.placed).length;
          mascotMood = 'happy';
          mascotTimer = 0.95;
          mascotMsg = '卡進去囉！';
          api.sfx('correct');
          api.note(64 + placedNow * 3, 0.22, 'triangle');
          safeShake(api, 1.8);
          api.particles(p.cx, p.cy, [p.color.main, '#FDE047', '#FFFFFF'], 18);
          updateProgress(true);
        } else {
          mascotMood = 'encourage';
          mascotTimer = 0.95;
          mascotMsg = '換個位置試試！';
          api.sfx('bounce');
          p.placed = false;
          p.targetCx = p.homeCx;
          p.targetCy = p.homeCy;
        }
        dragging = null;
      });

      api.onUpdate((dt) => {
        pieces.forEach(p => {
          if (p !== dragging) {
            p.cx += (p.targetCx - p.cx) * Math.min(1, dt * 14);
            p.cy += (p.targetCy - p.cy) * Math.min(1, dt * 14);
          }
          if (p.snapJelly > 0) p.snapJelly = Math.max(0, p.snapJelly - dt * 2.6);
          if (p.goldGlow > 0) p.goldGlow = Math.max(0, p.goldGlow - dt * 1.4);
        });
        if (mascotTimer > 0) {
          mascotTimer = Math.max(0, mascotTimer - dt);
          if (mascotTimer === 0) mascotMood = 'idle';
        }
        if (winSweep > 0) winSweep = Math.max(0, winSweep - dt * 1.1);
        for (let i = dragTrail.length - 1; i >= 0; i--) {
          dragTrail[i].life -= dt;
          if (dragTrail[i].life <= 0) dragTrail.splice(i, 1);
        }
      });

      function drawPolyomino(ctx, p, scale, alpha, elapsed, isDraggingPiece) {
        const jelly = p.snapJelly > 0 ? Math.sin(p.snapJelly * Math.PI * 3) * 0.14 * p.snapJelly : 0;
        const idleBreathe = (!p.placed && !isDraggingPiece) ? (1 + Math.sin(elapsed * 2.6 + p.id * 1.1) * 0.025) : 1;
        const sx = (1 + jelly) * idleBreathe * (isDraggingPiece ? 1.05 : 1);
        const sy = (1 - jelly * 0.85) * idleBreathe * (isDraggingPiece ? 1.05 : 1);
        const cs = cellSize * scale;

        ctx.save();
        ctx.translate(p.cx, p.cy);
        ctx.scale(sx, sy);
        if (alpha !== undefined) ctx.globalAlpha = alpha;

        const startX = -(p.spanW * scale) / 2;
        const startY = -(p.spanH * scale) / 2;

        for (const off of p.offsets) {
          const x = startX + off.dc * cs;
          const y = startY + off.dr * cs;
          const shadowOff = isDraggingPiece ? 9 : 4;
          api.draw.roundRect(ctx, x + 2, y + shadowOff, cs - 3, cs - 3, 10 * scale, isDraggingPiece ? 'rgba(15,23,42,0.28)' : 'rgba(0,0,0,0.18)');

          // 果凍立體漸層積木塊
          const cg = ctx.createLinearGradient(x, y, x, y + cs);
          cg.addColorStop(0, p.color.light);
          cg.addColorStop(0.28, p.color.main);
          cg.addColorStop(1, p.color.dark);
          const strokeCol = p.goldGlow > 0.05 ? '#FDE047' : '#FFFFFF';
          api.draw.roundRect(ctx, x + 1, y + 1, cs - 3, cs - 3, 10 * scale, cg, strokeCol, Math.max(2, (p.goldGlow > 0.05 ? 4.5 : 3) * scale));

          // 頂部玻璃反光高光條
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          api.draw.roundRect(ctx, x + 6 * scale, y + 5 * scale, Math.max(4, cs - 14 * scale), Math.max(3, cs * 0.26), 6 * scale, 'rgba(255,255,255,0.42)');

          // 精緻立體浮雕圓凸點
          const knobR = safeR(cs * 0.17);
          ctx.beginPath();
          ctx.arc(x + cs / 2, y + cs * 0.56, knobR, 0, Math.PI * 2);
          ctx.fillStyle = p.color.light;
          ctx.fill();
          ctx.lineWidth = Math.max(1.2, 1.8 * scale);
          ctx.strokeStyle = p.color.dark;
          ctx.stroke();

          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          ctx.beginPath();
          ctx.arc(x + cs / 2 - knobR * 0.3, y + cs * 0.56 - knobR * 0.3, safeR(knobR * 0.32), 0, Math.PI * 2);
          ctx.fill();
        }

        // 吸附瞬間金邊閃爍光星
        if (p.goldGlow > 0.08) {
          ctx.save();
          ctx.globalAlpha = p.goldGlow * 0.9;
          api.draw.star(ctx, 0, 0, safeR(22 * p.goldGlow), safeR(9 * p.goldGlow), 4, '#FEF08A', '#FFFFFF');
          ctx.restore();
        }
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'wood', elapsed);
        drawAmbientMotes(ctx, elapsed, 14, ['rgba(255,255,255,0.65)', 'rgba(253,224,71,0.5)']);

        // 左側溫潤木紋鑲嵌底盤
        api.draw.roundRect(ctx, 26, 56, 418, 430, 28, 'rgba(120,53,15,0.2)');
        api.draw.roundRect(ctx, 26, 50, 418, 430, 28, '#FEF3C7', '#D97706', 5);
        // 細緻木紋與四角裝飾鉚釘
        ctx.save();
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.12)';
        ctx.lineWidth = 2;
        for (let ly = 86; ly < 468; ly += 32) {
          ctx.beginPath();
          ctx.moveTo(42, ly);
          ctx.quadraticCurveTo(235, ly + ((ly % 64 === 0) ? 4 : -4), 428, ly);
          ctx.stroke();
        }
        [[46, 70], [424, 70], [46, 460], [424, 460]].forEach(([rx, ry]) => {
          api.draw.glossyBall(ctx, rx, ry, 5.5, '#F59E0B', '#92400E');
        });
        ctx.restore();

        // 積木小精靈吉祥物＋目標標題
        drawHelperMascot(ctx, 64, 28, 19, '#34D399', '#059669', mascotMood, elapsed, mascotTimer, mascotMsg);
        api.draw.text(ctx, `🧩 目標圖形：${spec.name}`, 235, 80, 22, '#92400E');

        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (spec.mask[r][c] === '1') {
              const gx = boardX + c * cellSize;
              const gy = boardY + r * cellSize;
              api.draw.roundRect(ctx, gx + 1, gy + 1, cellSize - 2, cellSize - 2, 10, '#78350F', '#B45309', 2);
              api.draw.roundRect(ctx, gx + 5, gy + 5, cellSize - 10, cellSize - 10, 7, '#92400E');
              // 柔和凹槽中央提示小點
              ctx.fillStyle = 'rgba(254, 243, 199, 0.25)';
              ctx.beginPath();
              ctx.arc(gx + cellSize / 2, gy + cellSize / 2, 4, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // 右側毛玻璃拼圖托盤
        api.draw.roundRect(ctx, 456, 54, 318, 378, 26, 'rgba(15,23,42,0.12)');
        api.draw.roundRect(ctx, 456, 50, 318, 378, 26, 'rgba(255,255,255,0.9)', '#CBD5E1', 4);
        api.draw.text(ctx, '拖曳下方彩色方塊', 615, 76, 19, '#334155');

        // 拖曳彩色光塵尾跡
        dragTrail.forEach(tr => {
          const p = tr.life / tr.maxLife;
          ctx.save();
          ctx.globalAlpha = p * 0.55;
          ctx.fillStyle = tr.color;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, safeR(10 * p), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 拖曳時的棋盤吸附金綠呼吸預覽框
        if (dragging) {
          const topLeftX = dragging.cx - dragging.spanW / 2;
          const topLeftY = dragging.cy - dragging.spanH / 2;
          const snapC = Math.round((topLeftX - boardX) / cellSize);
          const snapR = Math.round((topLeftY - boardY) / cellSize);
          const snapX = boardX + snapC * cellSize + dragging.spanW / 2;
          const snapY = boardY + snapR * cellSize + dragging.spanH / 2;
          if (Math.hypot(dragging.cx - snapX, dragging.cy - snapY) <= cellSize * 0.9) {
            const ok = canPlaceAt(dragging, snapR, snapC);
            const pulse = 0.4 + 0.25 * Math.sin(elapsed * 10);
            for (const off of dragging.offsets) {
              const rx = boardX + (snapC + off.dc) * cellSize;
              const ry = boardY + (snapR + off.dr) * cellSize;
              api.draw.roundRect(
                ctx, rx + 2, ry + 2, cellSize - 4, cellSize - 4, 9,
                ok ? `rgba(34,197,94,${pulse.toFixed(2)})` : 'rgba(239,68,68,0.36)',
                ok ? '#FDE047' : '#EF4444',
                3.5
              );
            }
          }
        }

        pieces.forEach(p => {
          if (p === dragging) return;
          drawPolyomino(ctx, p, p.placed ? 1 : trayScale, 1, elapsed, false);
        });
        if (dragging) {
          drawPolyomino(ctx, dragging, 1, 0.96, elapsed, true);
        }

        // 全部拼完時的黃金閃光掃描波
        if (winSweep > 0.02) {
          const p = 1 - winSweep;
          drawPulseRing(ctx, boardX + boardW / 2, boardY + boardH / 2, safeR(30 + p * 185), '#FACC15', winSweep * 0.95, 7 * winSweep + 2);
        }

        api.draw.pillButton(ctx, hintBtn.x, hintBtn.y, hintBtn.w, hintBtn.h, '💡 提示一塊', '#F59E0B', '#FFFFFF', false);
        api.draw.pillButton(ctx, resetBtn.x, resetBtn.y, resetBtn.w, resetBtn.h, '🔄 重排', '#64748B', '#FFFFFF', false);
      });
    }
  });

  // ===========================================================================
  // 065 森林松鼠走迷宮
  // ===========================================================================
  registerGame({
    id: 'g065',
    num: 65,
    title: '森林松鼠走迷宮',
    category: 'logic',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: '動態迷宮探險',
    icon: '🐿️',
    bgmTrack: 1,
    rulesText: '用方向鍵、畫面按鈕或滑鼠拖曳，帶小松鼠沿路吃橡實，走到右下角紅旗出口！',
    setup(api) {
      const MAZE_SIZES = [
        [5, 5],   // Lv 1
        [6, 5],   // Lv 2
        [7, 6],   // Lv 3
        [8, 6],   // Lv 4
        [9, 7],   // Lv 5
        [10, 7],  // Lv 6
        [11, 8],  // Lv 7
        [12, 8],  // Lv 8
        [12, 9],  // Lv 9
        [13, 9]   // Lv 10
      ];

      const lv = api.level;
      const [cols, rows] = MAZE_SIZES[Math.min(MAZE_SIZES.length - 1, lv - 1)];

      const grid = [];
      for (let r = 0; r < rows; r++) {
        const rowArr = [];
        for (let c = 0; c < cols; c++) {
          rowArr.push({ r, c, visited: false, walls: { N: true, E: true, S: true, W: true } });
        }
        grid.push(rowArr);
      }

      const DIRS = [
        { k: 'N', opp: 'S', dr: -1, dc: 0 },
        { k: 'E', opp: 'W', dr: 0, dc: 1 },
        { k: 'S', opp: 'N', dr: 1, dc: 0 },
        { k: 'W', opp: 'E', dr: 0, dc: -1 }
      ];

      const stack = [grid[0][0]];
      grid[0][0].visited = true;
      while (stack.length > 0) {
        const cur = stack[stack.length - 1];
        const neighbors = [];
        for (const d of DIRS) {
          const nr = cur.r + d.dr;
          const nc = cur.c + d.dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !grid[nr][nc].visited) {
            neighbors.push({ cell: grid[nr][nc], dir: d });
          }
        }
        if (neighbors.length > 0) {
          const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
          cur.walls[pick.dir.k] = false;
          pick.cell.walls[pick.dir.opp] = false;
          pick.cell.visited = true;
          stack.push(pick.cell);
        } else {
          stack.pop();
        }
      }

      const parentMap = new Map();
      const q = [{ r: 0, c: 0 }];
      parentMap.set('0,0', null);
      while (q.length > 0) {
        const cur = q.shift();
        if (cur.r === rows - 1 && cur.c === cols - 1) break;
        const cell = grid[cur.r][cur.c];
        for (const d of DIRS) {
          if (!cell.walls[d.k]) {
            const nr = cur.r + d.dr;
            const nc = cur.c + d.dc;
            const nk = `${nr},${nc}`;
            if (!parentMap.has(nk)) {
              parentMap.set(nk, cur);
              q.push({ r: nr, c: nc });
            }
          }
        }
      }

      const solutionPath = [];
      let trace = { r: rows - 1, c: cols - 1 };
      while (trace) {
        solutionPath.unshift(trace);
        trace = parentMap.get(`${trace.r},${trace.c}`) || null;
      }

      const acorns = [];
      const acornTotal = 3;
      for (let i = 1; i <= acornTotal; i++) {
        const idx = Math.max(1, Math.min(solutionPath.length - 2, Math.floor((solutionPath.length * i) / (acornTotal + 1))));
        const pt = solutionPath[idx];
        if (!acorns.some(a => a.r === pt.r && a.c === pt.c)) {
          acorns.push({ r: pt.r, c: pt.c, eaten: false });
        }
      }

      const maxW = 730;
      const maxH = 385;
      const cellSize = Math.min(Math.floor(maxW / cols), Math.floor(maxH / rows), 66);
      const mazeW = cols * cellSize;
      const mazeH = rows * cellSize;
      const startX = Math.round((api.W - mazeW) / 2);
      const startY = Math.round(52 + (maxH - mazeH) / 2);

      const player = {
        r: 0,
        c: 0,
        drawX: startX + cellSize / 2,
        drawY: startY + cellSize / 2,
        facing: 1,
        hop: 0,         // 踏步微跳弧線 (0~1)
        bumpTimer: 0,   // 撞牆溫柔搖頭回饋
        happyTimer: 0,  // 吃到橡果開心大笑
        tailEnergy: 0
      };
      const visitedTrail = new Set(['0,0']);
      const footDust = [];
      // 飄浮落葉粒子
      const leaves = Array.from({ length: 12 }, (_, i) => ({
        x: (i * 77 + 20) % 820,
        y: (i * 53) % 480,
        speedY: 16 + (i % 4) * 7,
        speedX: 12 + (i % 3) * 6,
        phase: i * 1.1,
        size: 5 + (i % 3) * 2.2,
        color: ['#F97316', '#FACC15', '#4ADE80', '#FB923C'][i % 4]
      }));

      let acornsEaten = 0;
      let draggingMaze = false;
      let keyRepeatTimer = 0;
      let won = false;

      api.enableDPad('udlr');
      api.setScore(`🌰 0 / ${acorns.length}`, `${cols}×${rows} 森林迷宮`);
      api.setPrompt('帶小松鼠穿過綠樹籬吃橡實🌰，走到右下角紅旗🚩出口吧！', true);

      function canStep(r1, c1, r2, c2) {
        if (r2 < 0 || r2 >= rows || c2 < 0 || c2 >= cols) return false;
        const dr = r2 - r1;
        const dc = c2 - c1;
        const cell = grid[r1][c1];
        if (dr === -1 && dc === 0) return !cell.walls.N;
        if (dr === 1 && dc === 0) return !cell.walls.S;
        if (dr === 0 && dc === 1) return !cell.walls.E;
        if (dr === 0 && dc === -1) return !cell.walls.W;
        return false;
      }

      function tryMove(dr, dc) {
        if (won) return false;
        if (dc !== 0) player.facing = dc > 0 ? 1 : -1;
        const nr = player.r + dr;
        const nc = player.c + dc;
        if (!canStep(player.r, player.c, nr, nc)) {
          if (player.bumpTimer <= 0.05) {
            player.bumpTimer = 0.55;
            api.sfx('bounce');
          }
          return false;
        }

        const prevX = startX + player.c * cellSize + cellSize / 2;
        const prevY = startY + player.r * cellSize + cellSize / 2;
        footDust.push({ x: prevX, y: prevY + cellSize * 0.2, life: 0.42, maxLife: 0.42 });
        if (footDust.length > 16) footDust.shift();

        player.r = nr;
        player.c = nc;
        player.hop = 1;
        player.tailEnergy = 1;
        visitedTrail.add(`${nr},${nc}`);
        api.sfx('click');

        for (const ac of acorns) {
          if (!ac.eaten && ac.r === nr && ac.c === nc) {
            ac.eaten = true;
            acornsEaten++;
            player.happyTimer = 1.15;
            const ax = startX + nc * cellSize + cellSize / 2;
            const ay = startY + nr * cellSize + cellSize / 2;
            api.sfx('coin');
            api.note(67 + acornsEaten * 4, 0.22, 'triangle');
            safeShake(api, 1.8);
            api.particles(ax, ay, ['#F59E0B', '#FDE047', '#FFFFFF'], 20);
            api.popupText(ax, Math.max(70, ay - 16), '香脆橡實 +1！', '#D97706');
            api.speak('吃到橡實囉！');
            api.setScore(`🌰 ${acornsEaten} / ${acorns.length}`, `${cols}×${rows} 森林迷宮`);
          }
        }

        if (nr === rows - 1 && nc === cols - 1) {
          won = true;
          player.happyTimer = 2.0;
          const gx = startX + nc * cellSize + cellSize / 2;
          const gy = startY + nr * cellSize + cellSize / 2;
          api.sfx('correct');
          api.sfx('magic');
          safeShake(api, 3.0);
          safeHitstop(api, 0.045);
          safeFlash(api, '#FEF9C3', 0.22);
          api.particles(gx, gy, ['#EF4444', '#FACC15', '#4ADE80'], 32);
          api.setTimeout(() => {
            api.winLevel(3, 100 + acornsEaten * 30 + lv * 15, '太棒囉！小松鼠帶著滿滿的橡實走出森林迷宮啦！');
          }, 480);
        }
        return true;
      }

      function stepTowardCoord(px, py, maxAutoSteps) {
        if (won) return;
        const tc = Math.floor((px - startX) / cellSize);
        const tr = Math.floor((py - startY) / cellSize);
        if (tr < 0 || tr >= rows || tc < 0 || tc >= cols) return;
        if (tr === player.r && tc === player.c) return;

        if (Math.abs(tr - player.r) + Math.abs(tc - player.c) === 1) {
          tryMove(tr - player.r, tc - player.c);
          return;
        }
        const limit = maxAutoSteps || 5;
        const prev = new Map();
        const bfsQ = [{ r: player.r, c: player.c, d: 0 }];
        prev.set(`${player.r},${player.c}`, null);
        let foundTarget = false;
        while (bfsQ.length > 0) {
          const cur = bfsQ.shift();
          if (cur.r === tr && cur.c === tc) {
            foundTarget = true;
            break;
          }
          if (cur.d >= limit) continue;
          for (const dir of DIRS) {
            const nr = cur.r + dir.dr;
            const nc = cur.c + dir.dc;
            const key = `${nr},${nc}`;
            if (!prev.has(key) && canStep(cur.r, cur.c, nr, nc)) {
              prev.set(key, cur);
              bfsQ.push({ r: nr, c: nc, d: cur.d + 1 });
            }
          }
        }
        if (foundTarget) {
          const steps = [];
          let cur = { r: tr, c: tc };
          while (cur && !(cur.r === player.r && cur.c === player.c)) {
            steps.unshift(cur);
            cur = prev.get(`${cur.r},${cur.c}`);
          }
          for (const st of steps) {
            if (won) break;
            if (!tryMove(st.r - player.r, st.c - player.c)) break;
          }
        }
      }

      api.onPointerDown((px, py) => {
        draggingMaze = true;
        stepTowardCoord(px, py, 6);
      });

      api.onPointerMove((px, py) => {
        if (!draggingMaze) return;
        stepTowardCoord(px, py, 3);
      });

      api.onPointerUp(() => {
        draggingMaze = false;
      });

      api.onKeyDown((key) => {
        if (key === 'ArrowUp' || key === 'w' || key === 'W') { tryMove(-1, 0); keyRepeatTimer = 0.22; }
        else if (key === 'ArrowDown' || key === 's' || key === 'S') { tryMove(1, 0); keyRepeatTimer = 0.22; }
        else if (key === 'ArrowLeft' || key === 'a' || key === 'A') { tryMove(0, -1); keyRepeatTimer = 0.22; }
        else if (key === 'ArrowRight' || key === 'd' || key === 'D') { tryMove(0, 1); keyRepeatTimer = 0.22; }
      });

      api.onUpdate((dt) => {
        keyRepeatTimer -= dt;
        if (keyRepeatTimer <= 0) {
          let moved = false;
          if (api.keys.ArrowUp || api.keys.KeyW) moved = tryMove(-1, 0);
          else if (api.keys.ArrowDown || api.keys.KeyS) moved = tryMove(1, 0);
          else if (api.keys.ArrowLeft || api.keys.KeyA) moved = tryMove(0, -1);
          else if (api.keys.ArrowRight || api.keys.KeyD) moved = tryMove(0, 1);
          if (moved) keyRepeatTimer = 0.13;
        }

        const targetX = startX + player.c * cellSize + cellSize / 2;
        const targetY = startY + player.r * cellSize + cellSize / 2;
        player.drawX += (targetX - player.drawX) * Math.min(1, dt * 18);
        player.drawY += (targetY - player.drawY) * Math.min(1, dt * 18);

        if (player.hop > 0) player.hop = Math.max(0, player.hop - dt * 5.2);
        if (player.bumpTimer > 0) player.bumpTimer = Math.max(0, player.bumpTimer - dt * 1.9);
        if (player.happyTimer > 0) player.happyTimer = Math.max(0, player.happyTimer - dt);
        if (player.tailEnergy > 0) player.tailEnergy = Math.max(0, player.tailEnergy - dt * 2.2);

        for (let i = footDust.length - 1; i >= 0; i--) {
          footDust[i].life -= dt;
          if (footDust[i].life <= 0) footDust.splice(i, 1);
        }

        leaves.forEach(lf => {
          lf.y += lf.speedY * dt;
          lf.x += (lf.speedX + Math.sin(lf.phase + lf.y * 0.03) * 14) * dt;
          if (lf.y > 515) { lf.y = -15; lf.x = (lf.x + 170) % 820; }
          if (lf.x > 840) lf.x = -20;
        });
      });

      // 手繪超萌森林小松鼠（蓬鬆大尾巴擺動＋踏步微跳＋眨眼與表情變化！）
      function drawCuteSquirrel(ctx, x, y, size, elapsed) {
        const s = safeR(size * 0.48);
        const hopLift = Math.sin(player.hop * Math.PI) * s * 0.42;
        const breathe = 1 + Math.sin(elapsed * 3.8) * 0.04;
        const bumpShake = player.bumpTimer > 0 ? Math.sin(player.bumpTimer * Math.PI * 6) * 0.16 : 0;
        const tailWag = Math.sin(elapsed * (5.5 + player.tailEnergy * 8)) * (0.18 + player.tailEnergy * 0.18);

        ctx.save();
        ctx.translate(x, y);

        // 落地柔影（隨跳起變小變淡）
        const shScale = Math.max(0.55, 1 - hopLift / (s * 1.4));
        ctx.fillStyle = 'rgba(20, 83, 45, 0.28)';
        ctx.beginPath();
        ctx.ellipse(0, s * 0.72, safeR(s * 0.65 * shScale), safeR(s * 0.22 * shScale), 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(0, -hopLift);
        ctx.rotate(bumpShake);
        ctx.scale(player.facing * breathe, 2 - breathe);

        // 蓬鬆焦糖捲尾巴（隨步頻活潑擺動）
        ctx.save();
        ctx.translate(-s * 0.42, s * 0.12);
        ctx.rotate(tailWag);
        const tailGrad = ctx.createRadialGradient(-s * 0.35, -s * 0.45, safeR(s * 0.1), -s * 0.22, -s * 0.3, safeR(s * 0.85));
        tailGrad.addColorStop(0, '#FDBA74');
        tailGrad.addColorStop(0.55, '#EA580C');
        tailGrad.addColorStop(1, '#9A3412');
        ctx.fillStyle = tailGrad;
        ctx.strokeStyle = '#7C2D12';
        ctx.lineWidth = Math.max(1.4, s * 0.09);
        ctx.beginPath();
        ctx.ellipse(-s * 0.32, -s * 0.35, safeR(s * 0.44), safeR(s * 0.62), -0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 尾尖奶油蓬鬆斑
        ctx.fillStyle = '#FFEDD5';
        ctx.beginPath();
        ctx.ellipse(-s * 0.46, -s * 0.68, safeR(s * 0.2), safeR(s * 0.24), -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 可愛圓耳朵
        [-0.36, 0.22].forEach(ex => {
          ctx.fillStyle = '#EA580C';
          ctx.strokeStyle = '#7C2D12';
          ctx.lineWidth = Math.max(1.3, s * 0.08);
          ctx.beginPath();
          ctx.ellipse(s * ex, -s * 0.62, safeR(s * 0.22), safeR(s * 0.3), ex * 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FED7AA';
          ctx.beginPath();
          ctx.ellipse(s * ex, -s * 0.6, safeR(s * 0.11), safeR(s * 0.16), ex * 0.4, 0, Math.PI * 2);
          ctx.fill();
        });

        // 圓滾滾身體與小肚肚
        const bodyGrad = ctx.createRadialGradient(s * 0.1, -s * 0.18, safeR(s * 0.08), 0, 0, safeR(s * 0.85));
        bodyGrad.addColorStop(0, '#FDBA74');
        bodyGrad.addColorStop(0.65, '#EA580C');
        bodyGrad.addColorStop(1, '#C2410C');
        ctx.fillStyle = bodyGrad;
        ctx.strokeStyle = '#7C2D12';
        ctx.lineWidth = Math.max(1.5, s * 0.09);
        ctx.beginPath();
        ctx.arc(0, -s * 0.05, safeR(s * 0.66), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 奶油肚肚
        ctx.fillStyle = '#FFF7ED';
        ctx.beginPath();
        ctx.ellipse(s * 0.16, s * 0.25, safeR(s * 0.34), safeR(s * 0.26), 0, 0, Math.PI * 2);
        ctx.fill();

        // 生動表情五官
        const sqMood = player.happyTimer > 0 ? 'cheer' : (player.bumpTimer > 0 ? 'surprised' : 'idle');
        drawExpressiveFace(ctx, s * 0.12, -s * 0.12, safeR(s * 0.68), sqMood, elapsed, 4);

        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'meadow', elapsed);

        // 森林陽光斜射光束
        ctx.save();
        ctx.globalAlpha = 0.11;
        ctx.fillStyle = '#FEF9C3';
        for (let i = 0; i < 3; i++) {
          const bx = 70 + i * 260 + Math.sin(elapsed * 0.6 + i) * 14;
          ctx.beginPath();
          ctx.moveTo(bx, 0);
          ctx.lineTo(bx + 65, 0);
          ctx.lineTo(bx + 150, 500);
          ctx.lineTo(bx + 25, 500);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // 草地迷宮厚實立體外框底板
        api.draw.roundRect(ctx, startX - 10, startY - 6, mazeW + 20, mazeH + 20, 18, 'rgba(20,83,45,0.28)');
        api.draw.roundRect(ctx, startX - 10, startY - 10, mazeW + 20, mazeH + 20, 18, '#15803D', '#14532D', 4);
        ctx.fillStyle = '#DCFCE7';
        ctx.fillRect(startX, startY, mazeW, mazeH);

        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const gx = startX + c * cellSize;
            const gy = startY + r * cellSize;
            ctx.fillStyle = (r + c) % 2 === 0 ? '#DCFCE7' : '#BBF7D0';
            ctx.fillRect(gx, gy, cellSize, cellSize);
            if (visitedTrail.has(`${r},${c}`)) {
              ctx.fillStyle = 'rgba(250, 204, 21, 0.32)';
              ctx.beginPath();
              ctx.arc(gx + cellSize / 2, gy + cellSize / 2, safeR(cellSize * 0.2), 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // 踏步小草塵粒子
        footDust.forEach(fd => {
          const p = fd.life / fd.maxLife;
          ctx.save();
          ctx.globalAlpha = p * 0.55;
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(fd.x, fd.y, safeR(cellSize * 0.14 * (1.2 - p * 0.4)), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 樹籬迷宮牆壁
        const wallFlowers = [];
        ctx.save();
        ctx.lineCap = 'round';
        const wallW = Math.max(5, Math.round(cellSize * 0.15));

        function collectAndPathWalls() {
          ctx.beginPath();
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const cell = grid[r][c];
              const x = startX + c * cellSize;
              const y = startY + r * cellSize;
              if (cell.walls.N) {
                ctx.moveTo(x, y); ctx.lineTo(x + cellSize, y);
                if ((r * 7 + c * 13) % 3 === 0) wallFlowers.push({ x: x + cellSize * 0.5, y, seed: r * 17 + c });
              }
              if (cell.walls.W) {
                ctx.moveTo(x, y); ctx.lineTo(x, y + cellSize);
                if ((r * 11 + c * 5) % 3 === 1) wallFlowers.push({ x, y: y + cellSize * 0.5, seed: r * 23 + c * 3 });
              }
              if (r === rows - 1 && cell.walls.S) {
                ctx.moveTo(x, y + cellSize); ctx.lineTo(x + cellSize, y + cellSize);
                if (c % 2 === 0) wallFlowers.push({ x: x + cellSize * 0.5, y: y + cellSize, seed: c * 19 + 7 });
              }
              if (c === cols - 1 && cell.walls.E) {
                ctx.moveTo(x + cellSize, y); ctx.lineTo(x + cellSize, y + cellSize);
                if (r % 2 === 1) wallFlowers.push({ x: x + cellSize, y: y + cellSize * 0.5, seed: r * 29 + 5 });
              }
            }
          }
        }

        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = wallW + 3;
        collectAndPathWalls();
        ctx.stroke();

        wallFlowers.length = 0;
        ctx.strokeStyle = '#16A34A';
        ctx.lineWidth = Math.max(2.5, wallW - 2);
        collectAndPathWalls();
        ctx.stroke();

        const flowerPalette = ['#FB7185', '#FDE047', '#F472B6', '#FFFFFF', '#93C5FD'];
        const flR = safeR(Math.max(2.2, Math.min(3.8, cellSize * 0.065)));
        wallFlowers.forEach(fl => {
          const petalCol = flowerPalette[fl.seed % flowerPalette.length];
          const sway = Math.sin(elapsed * 2.5 + fl.seed) * 0.7;
          ctx.fillStyle = petalCol;
          for (let p = 0; p < 5; p++) {
            const ang = (p * Math.PI * 2) / 5 + (fl.seed % 4) * 0.3;
            ctx.beginPath();
            ctx.arc(fl.x + sway + Math.cos(ang) * flR * 1.15, fl.y + Math.sin(ang) * flR * 1.15, safeR(flR * 0.78), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = petalCol === '#FDE047' ? '#EA580C' : '#FACC15';
          ctx.beginPath();
          ctx.arc(fl.x + sway, fl.y, safeR(flR * 0.65), 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();

        // 閃亮旋轉光環橡實
        acorns.forEach((ac, idx) => {
          if (ac.eaten) return;
          const ax = startX + ac.c * cellSize + cellSize / 2;
          const ay = startY + ac.r * cellSize + cellSize / 2 + Math.sin(elapsed * 4 + idx) * 3;
          const glowR = safeR(cellSize * 0.36);
          const ag = ctx.createRadialGradient(ax, ay, 2, ax, ay, glowR);
          ag.addColorStop(0, 'rgba(253, 224, 71, 0.65)');
          ag.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = ag;
          ctx.beginPath();
          ctx.arc(ax, ay, glowR, 0, Math.PI * 2);
          ctx.fill();
          api.draw.emoji(ctx, '🌰', ax, ay, cellSize * 0.56);
        });

        // 紅旗終點＋暖金召喚光環
        const exitX = startX + (cols - 1) * cellSize + cellSize / 2;
        const exitY = startY + (rows - 1) * cellSize + cellSize / 2;
        const pulseR = safeR(cellSize * (0.36 + 0.06 * Math.sin(elapsed * 5)));
        drawPulseRing(ctx, exitX, exitY, pulseR, '#EF4444', 0.65, 2.5);
        api.draw.roundRect(ctx, exitX - cellSize * 0.36, exitY - cellSize * 0.36, cellSize * 0.72, cellSize * 0.72, 10, 'rgba(254,202,202,0.8)', '#EF4444', 2);
        api.draw.emoji(ctx, '🚩', exitX, exitY + Math.sin(elapsed * 5) * 2, cellSize * 0.62);

        // 主角手繪小松鼠
        drawCuteSquirrel(ctx, player.drawX, player.drawY, cellSize * 0.88, elapsed);

        // 前景飄浮落葉粒子（輕透不遮擋視線）
        ctx.save();
        leaves.forEach(lf => {
          ctx.save();
          ctx.globalAlpha = 0.52;
          ctx.translate(lf.x, lf.y);
          ctx.rotate(elapsed * 1.4 + lf.phase);
          ctx.fillStyle = lf.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, safeR(lf.size), safeR(lf.size * 0.48), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
        ctx.restore();
      });
    }
  });

  // ===========================================================================
  // 066 停車場塞車華容道
  // ===========================================================================
  registerGame({
    id: 'g066',
    num: 66,
    title: '停車場塞車華容道',
    category: 'logic',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'Rush Hour 經典',
    icon: '🚗',
    bgmTrack: 6,
    rulesText: '前後拖曳擋路的車子讓出通道，幫第 3 排的紅色消防車一路往右開出大門！',
    setup(api) {
      // 精選設計 10 個保證 100% 有解、無重疊且由簡入深的 6×6 經典關卡（經 BFS 嚴格驗證最短步數由 2 步遞增至 16 步！）
      const LEVELS = [
        // Lv 1 (2 步)
        [
          { r: 2, c: 1, len: 2, dir: 'H', hero: true },
          { r: 1, c: 4, len: 2, dir: 'V' },
          { r: 4, c: 1, len: 3, dir: 'H' }
        ],
        // Lv 2 (3 步)
        [
          { r: 2, c: 0, len: 2, dir: 'H', hero: true },
          { r: 1, c: 2, len: 3, dir: 'V' },
          { r: 4, c: 2, len: 2, dir: 'H' },
          { r: 0, c: 4, len: 2, dir: 'V' }
        ],
        // Lv 3 (4 步)
        [
          { r: 2, c: 0, len: 2, dir: 'H', hero: true },
          { r: 0, c: 2, len: 3, dir: 'V' },
          { r: 3, c: 1, len: 2, dir: 'H' },
          { r: 3, c: 0, len: 2, dir: 'V' },
          { r: 2, c: 4, len: 2, dir: 'V' }
        ],
        // Lv 4 (5 步)
        [
          { r: 2, c: 1, len: 2, dir: 'H', hero: true },
          { r: 0, c: 1, len: 2, dir: 'V' },
          { r: 0, c: 2, len: 2, dir: 'H' },
          { r: 1, c: 3, len: 2, dir: 'V' },
          { r: 0, c: 4, len: 3, dir: 'V' },
          { r: 3, c: 2, len: 2, dir: 'H' },
          { r: 4, c: 4, len: 2, dir: 'H' }
        ],
        // Lv 5 (6 步)
        [
          { r: 2, c: 1, len: 2, dir: 'H', hero: true },
          { r: 2, c: 4, len: 2, dir: 'V' },
          { r: 5, c: 2, len: 2, dir: 'H' },
          { r: 4, c: 2, len: 3, dir: 'H' },
          { r: 1, c: 0, len: 2, dir: 'H' },
          { r: 1, c: 4, len: 2, dir: 'H' },
          { r: 3, c: 0, len: 3, dir: 'V' },
          { r: 0, c: 3, len: 3, dir: 'H' },
          { r: 0, c: 0, len: 3, dir: 'H' },
          { r: 3, c: 1, len: 3, dir: 'V' }
        ],
        // Lv 6 (8 步)
        [
          { r: 2, c: 0, len: 2, dir: 'H', hero: true },
          { r: 0, c: 1, len: 3, dir: 'H' },
          { r: 3, c: 4, len: 2, dir: 'H' },
          { r: 0, c: 4, len: 3, dir: 'V' },
          { r: 1, c: 1, len: 2, dir: 'H' },
          { r: 4, c: 0, len: 3, dir: 'H' },
          { r: 0, c: 5, len: 3, dir: 'V' },
          { r: 1, c: 3, len: 3, dir: 'V' },
          { r: 5, c: 1, len: 3, dir: 'H' }
        ],
        // Lv 7 (9 步)
        [
          { r: 2, c: 0, len: 2, dir: 'H', hero: true },
          { r: 0, c: 2, len: 3, dir: 'V' },
          { r: 0, c: 3, len: 2, dir: 'H' },
          { r: 1, c: 4, len: 2, dir: 'V' },
          { r: 2, c: 5, len: 3, dir: 'V' },
          { r: 3, c: 1, len: 2, dir: 'H' },
          { r: 3, c: 3, len: 2, dir: 'V' },
          { r: 4, c: 0, len: 2, dir: 'V' },
          { r: 5, c: 2, len: 3, dir: 'H' }
        ],
        // Lv 8 (11 步)
        [
          { r: 2, c: 0, len: 2, dir: 'H', hero: true },
          { r: 4, c: 3, len: 2, dir: 'H' },
          { r: 1, c: 4, len: 2, dir: 'V' },
          { r: 5, c: 1, len: 2, dir: 'H' },
          { r: 0, c: 1, len: 2, dir: 'H' },
          { r: 3, c: 2, len: 2, dir: 'V' },
          { r: 1, c: 5, len: 2, dir: 'V' },
          { r: 1, c: 3, len: 2, dir: 'V' },
          { r: 3, c: 3, len: 2, dir: 'H' },
          { r: 0, c: 3, len: 2, dir: 'H' },
          { r: 1, c: 2, len: 2, dir: 'V' }
        ],
        // Lv 9 (13 步)
        [
          { r: 2, c: 1, len: 2, dir: 'H', hero: true },
          { r: 4, c: 0, len: 2, dir: 'V' },
          { r: 0, c: 2, len: 2, dir: 'V' },
          { r: 4, c: 3, len: 2, dir: 'V' },
          { r: 4, c: 1, len: 2, dir: 'H' },
          { r: 1, c: 3, len: 2, dir: 'V' },
          { r: 4, c: 4, len: 2, dir: 'H' },
          { r: 2, c: 4, len: 2, dir: 'V' },
          { r: 0, c: 3, len: 3, dir: 'H' },
          { r: 1, c: 5, len: 2, dir: 'V' },
          { r: 3, c: 0, len: 2, dir: 'H' }
        ],
        // Lv 10 (16 步經典壓軸關)
        [
          { r: 2, c: 0, len: 2, dir: 'H', hero: true },
          { r: 2, c: 2, len: 2, dir: 'V' },
          { r: 4, c: 0, len: 3, dir: 'H' },
          { r: 1, c: 3, len: 2, dir: 'H' },
          { r: 1, c: 5, len: 3, dir: 'V' },
          { r: 2, c: 3, len: 2, dir: 'V' },
          { r: 0, c: 0, len: 2, dir: 'V' },
          { r: 0, c: 1, len: 3, dir: 'H' },
          { r: 1, c: 1, len: 2, dir: 'H' },
          { r: 3, c: 4, len: 2, dir: 'V' }
        ]
      ];

      const CAR_THEMES = [
        { fill: '#3B82F6', light: '#60A5FA', dark: '#1D4ED8', roof: '#93C5FD', name: '藍色小汽車' },
        { fill: '#22C55E', light: '#4ADE80', dark: '#15803D', roof: '#86EFAC', name: '綠色休旅車' },
        { fill: '#F59E0B', light: '#FBBF24', dark: '#B45309', roof: '#FDE68A', name: '黃色計程車' },
        { fill: '#A855F7', light: '#C084FC', dark: '#7E22CE', roof: '#D8B4FE', name: '紫色敞篷車' },
        { fill: '#EC4899', light: '#F472B6', dark: '#BE185D', roof: '#FBCFE8', name: '粉紅甜點車' },
        { fill: '#06B6D4', light: '#22D3EE', dark: '#0E7490', roof: '#A5F3FC', name: '水藍小貨車' },
        { fill: '#F97316', light: '#FB923C', dark: '#C2410C', roof: '#FED7AA', name: '橘色大巴士' },
        { fill: '#6366F1', light: '#818CF8', dark: '#4338CA', roof: '#C7D2FE', name: '靛藍廂型車' }
      ];

      const lv = api.level;
      const cell = 66;
      const boardSize = cell * 6; // 396
      const boardX = 115;
      const boardY = 64;
      const resetBtn = { x: 604, y: 406, w: 156, h: 48 };

      let cars = [];
      let moves = 0;
      let dragging = null;
      let escaping = false;
      let escapeTimer = 0;
      let gateLift = 0;
      let mascotMood = 'idle';
      let mascotTimer = 0;
      let mascotMsg = '';
      const afterimages = [];
      const escapeTrails = [];

      function initBoard() {
        const template = LEVELS[Math.min(LEVELS.length - 1, lv - 1)];
        cars = template.map((c, idx) => {
          const theme = c.hero
            ? { fill: '#EF4444', light: '#F87171', dark: '#B91C1C', roof: '#FCA5A5', name: '紅色消防車' }
            : CAR_THEMES[idx % CAR_THEMES.length];
          return {
            id: idx,
            r: c.r,
            c: c.c,
            drawR: c.r,
            drawC: c.c,
            len: c.len,
            dir: c.dir,
            hero: !!c.hero,
            theme,
            bounce: 0,      // 輪胎與車身停止回彈
            brakeGlow: 0,   // 剎車尾燈微亮強化
            stuckShake: 0   // 動彈不得時溫柔小晃動
          };
        });
        moves = 0;
        dragging = null;
        escaping = false;
        escapeTimer = 0;
        gateLift = 0;
        afterimages.length = 0;
        escapeTrails.length = 0;
        api.setScore(`移動 ${moves} 步`, '塞車華容道');
      }

      initBoard();
      api.setPrompt('拖曳其他車子讓開道路，幫紅色消防車🚒從右邊大門開出去！', true);
      api.addHotspot('reset_parking', resetBtn.x, resetBtn.y, resetBtn.w, resetBtn.h, '重新排列停車場', null, false);

      function getMoveBounds(car) {
        const occ = Array.from({ length: 6 }, () => Array(6).fill(false));
        cars.forEach(other => {
          if (other === car) return;
          for (let k = 0; k < other.len; k++) {
            const rr = other.dir === 'V' ? other.r + k : other.r;
            const cc = other.dir === 'H' ? other.c + k : other.c;
            if (rr >= 0 && rr < 6 && cc >= 0 && cc < 6) occ[rr][cc] = true;
          }
        });

        if (car.dir === 'H') {
          let minC = car.c;
          while (minC - 1 >= 0 && !occ[car.r][minC - 1]) minC--;
          let maxC = car.c;
          while (maxC + car.len < 6 && !occ[car.r][maxC + car.len]) maxC++;
          return { min: minC, max: maxC };
        } else {
          let minR = car.r;
          while (minR - 1 >= 0 && !occ[minR - 1][car.c]) minR--;
          let maxR = car.r;
          while (maxR + car.len < 6 && !occ[maxR + car.len][car.c]) maxR++;
          return { min: minR, max: maxR };
        }
      }

      function spawnAfterimage(car) {
        const pad = 5;
        const x = boardX + car.drawC * cell + pad;
        const y = boardY + car.drawR * cell + pad;
        const w = (car.dir === 'H' ? car.len : 1) * cell - pad * 2;
        const h = (car.dir === 'V' ? car.len : 1) * cell - pad * 2;
        afterimages.push({ x, y, w, h, color: car.theme.light, life: 0.24, maxLife: 0.24 });
        if (afterimages.length > 22) afterimages.shift();
      }

      api.onPointerDown((px, py) => {
        if (escaping) return;
        if (px >= resetBtn.x && px <= resetBtn.x + resetBtn.w && py >= resetBtn.y && py <= resetBtn.y + resetBtn.h) {
          api.sfx('click');
          initBoard();
          api.speak('重新排列好囉，再試試看！');
          return;
        }

        for (let i = cars.length - 1; i >= 0; i--) {
          const car = cars[i];
          const x = boardX + car.drawC * cell;
          const y = boardY + car.drawR * cell;
          const w = (car.dir === 'H' ? car.len : 1) * cell;
          const h = (car.dir === 'V' ? car.len : 1) * cell;
          if (px >= x && px <= x + w && py >= y && py <= y + h) {
            const bounds = getMoveBounds(car);
            if (bounds.min === bounds.max) {
              car.stuckShake = 1;
              mascotMood = 'encourage';
              mascotTimer = 1.05;
              mascotMsg = '先移開擋路車！';
              api.sfx('bounce');
              api.popupText(x + w / 2, Math.max(82, y - 10), '被擋住囉～先移別台車！', '#FB923C');
              break;
            }
            dragging = {
              car,
              startPx: px,
              startPy: py,
              origR: car.r,
              origC: car.c,
              lastTrailC: car.drawC,
              lastTrailR: car.drawR,
              min: bounds.min,
              max: bounds.max
            };
            car.bounce = 0.5;
            api.sfx('pop');
            break;
          }
        }
      });

      api.onPointerMove((px, py) => {
        if (!dragging || escaping) return;
        const { car, startPx, startPy, origR, origC, min, max } = dragging;
        if (car.dir === 'H') {
          const deltaC = (px - startPx) / cell;
          car.drawC = Math.max(min, Math.min(max, origC + deltaC));
          if (Math.abs(car.drawC - dragging.lastTrailC) > 0.22) {
            spawnAfterimage(car);
            dragging.lastTrailC = car.drawC;
          }
        } else {
          const deltaR = (py - startPy) / cell;
          car.drawR = Math.max(min, Math.min(max, origR + deltaR));
          if (Math.abs(car.drawR - dragging.lastTrailR) > 0.22) {
            spawnAfterimage(car);
            dragging.lastTrailR = car.drawR;
          }
        }
      });

      api.onPointerUp((px, py) => {
        if (!dragging || escaping) return;
        const { car, startPx, startPy, origR, origC, min, max } = dragging;
        const upX = Number.isFinite(px) ? px : startPx;
        const upY = Number.isFinite(py) ? py : startPy;
        const dragDist = Math.hypot(upX - startPx, upY - startPy);

        if (car.dir === 'H') {
          car.c = Math.max(min, Math.min(max, Math.round(car.drawC)));
          if (car.c === origC && dragDist < 8 && min < max) {
            const centerPx = boardX + (origC + car.len / 2) * cell;
            if ((upX >= centerPx && origC + 1 <= max) || origC - 1 < min) {
              car.c = Math.min(max, origC + 1);
            } else if (origC - 1 >= min) {
              car.c = Math.max(min, origC - 1);
            }
          }
          if (car.c !== origC) spawnAfterimage(car);
          car.drawC = car.c;
        } else {
          car.r = Math.max(min, Math.min(max, Math.round(car.drawR)));
          if (car.r === origR && dragDist < 8 && min < max) {
            const centerPy = boardY + (origR + car.len / 2) * cell;
            if ((upY >= centerPy && origR + 1 <= max) || origR - 1 < min) {
              car.r = Math.min(max, origR + 1);
            } else if (origR - 1 >= min) {
              car.r = Math.max(min, origR - 1);
            }
          }
          if (car.r !== origR) spawnAfterimage(car);
          car.drawR = car.r;
        }
        if (car.r !== origR || car.c !== origC) {
          moves++;
          car.bounce = 1;
          car.brakeGlow = 1;
          mascotMood = 'happy';
          mascotTimer = 0.65;
          mascotMsg = '開得真順！';
          api.sfx('click');
          api.note(58 + (moves % 6) * 2, 0.14, 'triangle');
          api.setScore(`移動 ${moves} 步`, '塞車華容道');
        }
        dragging = null;

        // 檢查紅色消防車是否開到最右側出口 (r=2, c=4)！
        const hero = cars.find(c => c.hero);
        if (hero && hero.c === 4) {
          escaping = true;
          escapeTimer = 0;
          mascotMood = 'cheer';
          mascotTimer = 2.0;
          mascotMsg = '全速出發啦！';
          api.sfx('magic');
          api.sfx('star');
          safeShake(api, 3.8);
          safeHitstop(api, 0.05);
          safeFlash(api, '#FFF8DC', 0.22);
          api.speak('嗚——哇！通道打開了，紅色消防車順利出發囉！');
          api.particles(boardX + boardSize + 20, boardY + 2.5 * cell, ['#EF4444', '#FACC15', '#38BDF8', '#FFFFFF'], 36);
          api.particles(boardX + boardSize + 130, boardY + 2.0 * cell, ['#FACC15', '#FB7185', '#4ADE80'], 28);
          const finalScore = Math.max(80, 260 - moves * 4 + lv * 15);
          api.setTimeout(() => {
            api.winLevel(3, finalScore, `超聰明的小隊長！只用 ${moves} 步就幫消防車開出停車場囉！`);
          }, 820);
        }
      });

      api.onUpdate((dt) => {
        const hero = cars.find(c => c.hero);
        // 偵測出口前是否暢通，暢通或逃脫中時道閘自動升起！
        let clearToExit = false;
        if (hero) {
          const b = getMoveBounds(hero);
          clearToExit = escaping || b.max >= 4;
        }
        gateLift += ((clearToExit ? 1 : 0) - gateLift) * Math.min(1, dt * 8);

        if (escaping && hero) {
          escapeTimer += dt;
          hero.drawC += dt * 5.6;
          const tailX = boardX + hero.drawC * cell + 8;
          const tailY = boardY + (hero.drawR + 0.5) * cell;
          escapeTrails.push({
            x: tailX,
            y: tailY + (Math.random() - 0.5) * 18,
            r: 8 + Math.random() * 8,
            color: Math.random() < 0.5 ? '#FDE047' : '#FB923C',
            life: 0.45,
            maxLife: 0.45
          });
          if (escapeTrails.length > 36) escapeTrails.shift();
        }

        cars.forEach(car => {
          if (car.bounce > 0) car.bounce = Math.max(0, car.bounce - dt * 3.4);
          if (car.brakeGlow > 0) car.brakeGlow = Math.max(0, car.brakeGlow - dt * 1.8);
          if (car.stuckShake > 0) car.stuckShake = Math.max(0, car.stuckShake - dt * 3.2);
        });

        for (let i = afterimages.length - 1; i >= 0; i--) {
          afterimages[i].life -= dt;
          if (afterimages[i].life <= 0) afterimages.splice(i, 1);
        }
        for (let i = escapeTrails.length - 1; i >= 0; i--) {
          escapeTrails[i].life -= dt;
          escapeTrails[i].x -= dt * 35;
          if (escapeTrails[i].life <= 0) escapeTrails.splice(i, 1);
        }
        if (mascotTimer > 0) {
          mascotTimer = Math.max(0, mascotTimer - dt);
          if (mascotTimer === 0) mascotMood = 'idle';
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'sunny', elapsed);
        drawAmbientMotes(ctx, elapsed, 10, ['rgba(255,255,255,0.55)', 'rgba(254,240,138,0.45)']);

        // 停車場厚實立體圍牆外框
        api.draw.roundRect(ctx, boardX - 14, boardY - 8, boardSize + 28, boardSize + 28, 20, 'rgba(15,23,42,0.3)');
        api.draw.roundRect(ctx, boardX - 14, boardY - 14, boardSize + 28, boardSize + 28, 20, '#475569', '#1E293B', 5);
        const roadGrad = ctx.createLinearGradient(boardX, boardY, boardX, boardY + boardSize);
        roadGrad.addColorStop(0, '#334155');
        roadGrad.addColorStop(0.5, '#293548');
        roadGrad.addColorStop(1, '#1E293B');
        ctx.fillStyle = roadGrad;
        ctx.fillRect(boardX, boardY, boardSize, boardSize);

        // 右側第 3 排出口跑道延伸到畫面右邊
        const exitY = boardY + 2 * cell;
        ctx.fillStyle = '#293548';
        ctx.fillRect(boardX + boardSize - 4, exitY + 2, 295, cell - 4);
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(boardX + boardSize, exitY + 3);
        ctx.lineTo(boardX + boardSize + 285, exitY + 3);
        ctx.moveTo(boardX + boardSize, exitY + cell - 3);
        ctx.lineTo(boardX + boardSize + 285, exitY + cell - 3);
        ctx.stroke();

        // 出口跑道金色動態導引箭頭（流光波浪導引！）
        ctx.save();
        for (let k = 0; k < 5; k++) {
          const ax = boardX + boardSize + 22 + k * 48 + ((elapsed * 55) % 48);
          if (ax > 792) continue;
          const pulse = 0.45 + 0.55 * Math.sin(elapsed * 6 - k * 0.9);
          ctx.globalAlpha = pulse;
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(ax - 10, exitY + cell * 0.3);
          ctx.lineTo(ax + 4, exitY + cell * 0.5);
          ctx.lineTo(ax - 10, exitY + cell * 0.7);
          ctx.stroke();
        }
        ctx.restore();

        // 停車格虛線
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 2;
        for (let r = 0; r <= 6; r++) {
          ctx.beginPath();
          ctx.moveTo(boardX, boardY + r * cell);
          ctx.lineTo(boardX + boardSize, boardY + r * cell);
          ctx.stroke();
        }
        for (let c = 0; c <= 6; c++) {
          ctx.beginPath();
          ctx.moveTo(boardX + c * cell, boardY);
          ctx.lineTo(boardX + c * cell, boardY + boardSize);
          ctx.stroke();
        }

        // 出口紅白自動感應道閘（通道暢通時平順升起）
        ctx.save();
        const gatePivotX = boardX + boardSize + 7;
        const gatePivotY = exitY - 2;
        ctx.translate(gatePivotX, gatePivotY);
        ctx.rotate(-gateLift * (Math.PI * 0.46));
        api.draw.roundRect(ctx, -4, 0, 8, cell + 4, 4, '#FFFFFF', '#991B1B', 1.5);
        ctx.fillStyle = '#EF4444';
        for (let gy = 6; gy < cell; gy += 16) {
          ctx.fillRect(-3, gy, 6, 8);
        }
        ctx.restore();
        api.draw.glossyBall(ctx, gatePivotX, gatePivotY, 7, gateLift > 0.5 ? '#22C55E' : '#F59E0B', '#FFFFFF');

        // 右側出口閃爍指示牌
        const arrowShift = Math.sin(elapsed * 6) * 5;
        api.draw.roundRect(ctx, 570, exitY - 48, 200, 38, 19, '#16A34A', '#FFFFFF', 3);
        api.draw.text(ctx, '🚒 消防車出口 ▶', 670 + arrowShift * 0.4, exitY - 29, 18, '#FFFFFF');

        // 車輛滑動速度殘影尾流
        afterimages.forEach(ai => {
          const p = ai.life / ai.maxLife;
          ctx.save();
          ctx.globalAlpha = p * 0.34;
          api.draw.roundRect(ctx, ai.x, ai.y, ai.w, ai.h, 14, ai.color);
          ctx.restore();
        });

        // 主角紅車衝刺慶祝火焰光尾
        escapeTrails.forEach(tr => {
          const p = tr.life / tr.maxLife;
          ctx.save();
          ctx.globalAlpha = p * 0.85;
          ctx.fillStyle = tr.color;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, safeR(tr.r * p), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 繪製所有車輛（先畫柔和車頭燈光束，再畫精緻烤漆立體車身）
        cars.forEach(car => {
          const pad = 5;
          const isBeingDragged = dragging && dragging.car === car;
          const stuckOff = car.stuckShake > 0 ? Math.sin(car.stuckShake * Math.PI * 6) * 4 : 0;
          const x = boardX + car.drawC * cell + pad + (car.dir === 'H' ? stuckOff : 0);
          const y = boardY + car.drawR * cell + pad + (car.dir === 'V' ? stuckOff : 0);
          const w = (car.dir === 'H' ? car.len : 1) * cell - pad * 2;
          const h = (car.dir === 'V' ? car.len : 1) * cell - pad * 2;
          const bounceS = car.bounce > 0 ? Math.sin(car.bounce * Math.PI * 2) * 0.05 : 0;

          ctx.save();
          ctx.translate(x + w / 2, y + h / 2);
          ctx.scale(1 + bounceS, 1 - bounceS * 0.8);
          ctx.translate(-(x + w / 2), -(y + h / 2));

          // 車頭燈柔光錐形光束（拖曳或逃脫時更亮！）
          const beamAlpha = (isBeingDragged || (car.hero && escaping)) ? 0.34 : 0.16;
          ctx.save();
          if (car.dir === 'H') {
            const bg = ctx.createLinearGradient(x + w, y + h / 2, x + w + 48, y + h / 2);
            bg.addColorStop(0, `rgba(254, 240, 138, ${beamAlpha})`);
            bg.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = bg;
            ctx.beginPath();
            ctx.moveTo(x + w - 2, y + 8);
            ctx.lineTo(x + w + 46, y - 4);
            ctx.lineTo(x + w + 46, y + h + 4);
            ctx.lineTo(x + w - 2, y + h - 8);
            ctx.closePath();
            ctx.fill();
          } else {
            const bg = ctx.createLinearGradient(x + w / 2, y + h, x + w / 2, y + h + 44);
            bg.addColorStop(0, `rgba(254, 240, 138, ${beamAlpha})`);
            bg.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = bg;
            ctx.beginPath();
            ctx.moveTo(x + 8, y + h - 2);
            ctx.lineTo(x - 4, y + h + 42);
            ctx.lineTo(x + w + 4, y + h + 42);
            ctx.lineTo(x + w - 8, y + h - 2);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          // 立體輪胎（滑動回彈微凸）
          const tireBump = car.bounce > 0 ? Math.sin(car.bounce * Math.PI * 2) * 1.4 : 0;
          ctx.fillStyle = '#0F172A';
          if (car.dir === 'H') {
            ctx.fillRect(x + 10, y - 3 - tireBump, 18, 6);
            ctx.fillRect(x + w - 28, y - 3 - tireBump, 18, 6);
            ctx.fillRect(x + 10, y + h - 3 + tireBump, 18, 6);
            ctx.fillRect(x + w - 28, y + h - 3 + tireBump, 18, 6);
          } else {
            ctx.fillRect(x - 3 - tireBump, y + 10, 6, 18);
            ctx.fillRect(x + w - 3 + tireBump, y + 10, 6, 18);
            ctx.fillRect(x - 3 - tireBump, y + h - 28, 6, 18);
            ctx.fillRect(x + w - 3 + tireBump, y + h - 28, 6, 18);
          }

          // 車底厚實陰影與金屬烤漆漸層車身
          api.draw.roundRect(ctx, x + 2, y + 5, w, h, 14, 'rgba(0,0,0,0.34)');
          const bodyGrad = car.dir === 'H'
            ? ctx.createLinearGradient(x, y, x, y + h)
            : ctx.createLinearGradient(x, y, x + w, y);
          bodyGrad.addColorStop(0, car.theme.light);
          bodyGrad.addColorStop(0.38, car.theme.fill);
          bodyGrad.addColorStop(1, car.theme.dark);
          api.draw.roundRect(ctx, x, y, w, h, 14, bodyGrad, isBeingDragged ? '#FDE047' : '#FFFFFF', isBeingDragged ? 3.5 : 2.6);

          if (car.dir === 'H') {
            // 車頭大燈與車尾微亮紅寶石剎車燈
            ctx.fillStyle = '#FEF08A';
            ctx.beginPath();
            ctx.ellipse(x + w - 3, y + 11, 4, 5.5, 0, 0, Math.PI * 2);
            ctx.ellipse(x + w - 3, y + h - 11, 4, 5.5, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = car.brakeGlow > 0.1 ? '#FF2E4C' : '#FCA5A5';
            ctx.fillRect(x + 1, y + 8, 4.5, 9);
            ctx.fillRect(x + 1, y + h - 17, 4.5, 9);

            // 立體車頂座艙＋透光烤漆擋風玻璃
            api.draw.roundRect(ctx, x + 12, y + 8, w - 24, h - 16, 9, car.theme.roof, 'rgba(255,255,255,0.75)', 1.5);
            const winG = ctx.createLinearGradient(x + w - 30, y + 10, x + w - 14, y + h - 10);
            winG.addColorStop(0, '#E0F2FE');
            winG.addColorStop(0.5, '#7DD3FC');
            winG.addColorStop(1, '#38BDF8');
            api.draw.roundRect(ctx, x + w - 28, y + 10, 13, h - 20, 5, winG, '#FFFFFF', 1.2);
            // 雙斜向鏡面高光反光帶
            ctx.save();
            ctx.strokeStyle = 'rgba(255,255,255,0.82)';
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x + 20, y + 13);
            ctx.lineTo(x + 32, y + h - 15);
            ctx.moveTo(x + 31, y + 13);
            ctx.lineTo(x + 39, y + h - 22);
            ctx.stroke();
            ctx.restore();
          } else {
            ctx.fillStyle = '#FEF08A';
            ctx.beginPath();
            ctx.ellipse(x + 11, y + h - 3, 5.5, 4, 0, 0, Math.PI * 2);
            ctx.ellipse(x + w - 11, y + h - 3, 5.5, 4, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = car.brakeGlow > 0.1 ? '#FF2E4C' : '#FCA5A5';
            ctx.fillRect(x + 8, y + 1, 9, 4.5);
            ctx.fillRect(x + w - 17, y + 1, 9, 4.5);

            api.draw.roundRect(ctx, x + 8, y + 12, w - 16, h - 24, 9, car.theme.roof, 'rgba(255,255,255,0.75)', 1.5);
            const winG = ctx.createLinearGradient(x + 10, y + h - 30, x + w - 10, y + h - 14);
            winG.addColorStop(0, '#E0F2FE');
            winG.addColorStop(0.5, '#7DD3FC');
            winG.addColorStop(1, '#38BDF8');
            api.draw.roundRect(ctx, x + 10, y + h - 28, w - 20, 13, 5, winG, '#FFFFFF', 1.2);
            ctx.save();
            ctx.strokeStyle = 'rgba(255,255,255,0.82)';
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x + 13, y + 22);
            ctx.lineTo(x + w - 15, y + 34);
            ctx.moveTo(x + 13, y + 32);
            ctx.lineTo(x + w - 22, y + 40);
            ctx.stroke();
            ctx.restore();
          }

          if (car.hero) {
            // 消防車白色救援雲梯與爆閃雙色警燈（含路面光暈！）
            api.draw.roundRect(ctx, x + 16, y + h / 2 - 7, w * 0.42, 14, 4, '#FFFFFF', '#94A3B8', 1.5);
            ctx.strokeStyle = '#CBD5E1';
            ctx.lineWidth = 2;
            for (let lx = x + 22; lx < x + 14 + w * 0.42; lx += 8) {
              ctx.beginPath(); ctx.moveTo(lx, y + h / 2 - 6); ctx.lineTo(lx, y + h / 2 + 6); ctx.stroke();
            }
            const sirenToggle = Math.floor(elapsed * 9) % 2 === 0;
            const sirenCol = sirenToggle ? '#FEF08A' : '#38BDF8';
            const sx = x + w * 0.72;
            const sy = y + h / 2;
            const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 28);
            sg.addColorStop(0, sirenToggle ? 'rgba(254,240,138,0.65)' : 'rgba(56,189,248,0.65)');
            sg.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.arc(sx, sy, 28, 0, Math.PI * 2);
            ctx.fill();
            api.draw.glossyBall(ctx, sx, sy, 9.5, sirenCol, '#FFFFFF');
          } else {
            if (car.dir === 'H') {
              api.draw.text(ctx, '◀ ▶', x + w / 2 - 2, y + h / 2, 15, '#1E293B');
            } else {
              api.draw.text(ctx, '▲', x + w / 2, y + h / 2 - 12, 13, '#1E293B');
              api.draw.text(ctx, '▼', x + w / 2, y + h / 2 + 6, 13, '#1E293B');
            }
          }

          ctx.restore();
        });

        // 右側交通指揮小精靈（與上方出口及下方按鈕零重疊）
        drawHelperMascot(ctx, 682, 332, 30, '#FB7185', '#E11D48', mascotMood, elapsed, mascotTimer, mascotMsg);

        api.draw.pillButton(ctx, resetBtn.x, resetBtn.y, resetBtn.w, resetBtn.h, '🔄 重新排車', '#F59E0B', '#FFFFFF', false);
      });
    }
  });

  // ===========================================================================
  // 067 水管工花園接水樂
  // ===========================================================================
  registerGame({
    id: 'g067',
    num: 67,
    title: '水管工花園接水樂',
    category: 'logic',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'Pipe Mania 爆款',
    icon: '🚰',
    bgmTrack: 5,
    rulesText: '點擊水管順時針轉 90 度，把左邊水龍頭的清涼藍水一路接到右邊的向日葵盆栽吧！',
    setup(api) {
      const SIZES = [
        [4, 3], [4, 3], // Lv 1-2
        [5, 3], [5, 3], // Lv 3-4
        [5, 4], [5, 4], // Lv 5-6
        [6, 4], [6, 4], // Lv 7-8
        [6, 5], [6, 5]  // Lv 9-10
      ];

      const lv = api.level;
      const [cols, rows] = SIZES[Math.min(SIZES.length - 1, lv - 1)];
      const startRow = Math.floor(Math.random() * rows);
      const endRow = Math.floor(Math.random() * rows);

      const DR = [-1, 0, 1, 0];
      const DC = [0, 1, 0, -1];

      function buildGuaranteedPath() {
        const minLen = cols + Math.min(rows - 1, Math.floor(lv / 3));
        let best = null;

        function dfs(r, c, visited, path) {
          if (r === endRow && c === cols - 1) {
            if (path.length >= minLen || !best) best = path.slice();
            return path.length >= minLen;
          }
          const dirs = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
          for (const d of dirs) {
            const nr = r + DR[d];
            const nc = c + DC[d];
            const key = `${nr},${nc}`;
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited.has(key)) {
              visited.add(key);
              path.push({ r: nr, c: nc });
              if (dfs(nr, nc, visited, path)) return true;
              path.pop();
              visited.delete(key);
            }
          }
          return false;
        }

        const initVis = new Set([`${startRow},0`]);
        dfs(startRow, 0, initVis, [{ r: startRow, c: 0 }]);
        return best;
      }

      const mainPath = buildGuaranteedPath();

      function getOpenings(type, rot) {
        const k = ((rot % 4) + 4) % 4;
        if (type === 'straight') {
          return k % 2 === 0 ? [0, 2] : [1, 3];
        }
        return [k, (k + 1) % 4];
      }

      const board = Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (__, c) => ({
          r,
          c,
          type: Math.random() < 0.45 ? 'straight' : 'corner',
          rot: Math.floor(Math.random() * 4),
          animAngle: 0,
          spinPop: 0,
          onPath: false,
          wet: false
        }))
      );

      for (let i = 0; i < mainPath.length; i++) {
        const cur = mainPath[i];
        const inDir = i === 0
          ? 3
          : (() => {
              const prev = mainPath[i - 1];
              for (let d = 0; d < 4; d++) {
                if (cur.r + DR[d] === prev.r && cur.c + DC[d] === prev.c) return d;
              }
              return 3;
            })();
        const outDir = i === mainPath.length - 1
          ? 1
          : (() => {
              const nxt = mainPath[i + 1];
              for (let d = 0; d < 4; d++) {
                if (cur.r + DR[d] === nxt.r && cur.c + DC[d] === nxt.c) return d;
              }
              return 1;
            })();

        const tile = board[cur.r][cur.c];
        tile.onPath = true;
        if (Math.abs(inDir - outDir) === 2) {
          tile.type = 'straight';
          tile.solRot = (inDir === 0 || inDir === 2) ? 0 : 1;
        } else {
          tile.type = 'corner';
          for (let k = 0; k < 4; k++) {
            const ops = getOpenings('corner', k);
            if (ops.includes(inDir) && ops.includes(outDir)) {
              tile.solRot = k;
              break;
            }
          }
        }
        tile.rot = tile.solRot;
      }

      function evaluateFlow() {
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            board[r][c].wet = false;
            board[r][c].flowIn = -1;
            board[r][c].flowOut = -1;
            board[r][c].flowStep = 0;
          }
        }
        let r = startRow;
        let c = 0;
        let enterFrom = 3;
        const visited = new Set();
        let stepCount = 0;

        while (r >= 0 && r < rows && c >= 0 && c < cols) {
          const key = `${r},${c}`;
          if (visited.has(key)) return false;
          const tile = board[r][c];
          const ops = getOpenings(tile.type, tile.rot);
          if (!ops.includes(enterFrom)) return false;

          visited.add(key);
          const exitDir = ops[0] === enterFrom ? ops[1] : ops[0];
          tile.wet = true;
          tile.flowIn = enterFrom;
          tile.flowOut = exitDir;
          tile.flowStep = stepCount++;

          if (r === endRow && c === cols - 1 && exitDir === 1) {
            return true;
          }
          r += DR[exitDir];
          c += DC[exitDir];
          enterFrom = (exitDir + 2) % 4;
        }
        return false;
      }

      mainPath.forEach(pt => {
        const t = board[pt.r][pt.c];
        const step = t.type === 'straight' ? 1 : (1 + Math.floor(Math.random() * 3));
        if (Math.random() < 0.85) t.rot = (t.rot + step) % 4;
      });
      if (evaluateFlow()) {
        const first = board[mainPath[0].r][mainPath[0].c];
        first.rot = (first.rot + 1) % 4;
        evaluateFlow();
      }

      const cellSize = Math.min(82, Math.floor(540 / cols), Math.floor(390 / rows));
      const gridW = cols * cellSize;
      const gridH = rows * cellSize;
      const gridX = Math.round((api.W - gridW) / 2);
      const gridY = Math.round(62 + (400 - gridH) / 2);

      let clicks = 0;
      let solved = false;
      let bloomAnim = 0;
      let lastWetCount = board.flat().filter(t => t.wet).length;
      const splashDroplets = [];
      const waterRipples = [];

      api.setScore('點擊旋轉水管', `${cols}×${rows} 花園管線`);
      api.setPrompt('點一下水管順時針轉 90 度，把藍水從左邊水龍頭接到右邊向日葵吧！', true);

      board.forEach(rowArr => {
        rowArr.forEach(tile => {
          api.addHotspot(
            `pipe_${tile.r}_${tile.c}`,
            gridX + tile.c * cellSize,
            gridY + tile.r * cellSize,
            cellSize,
            cellSize,
            tile.type === 'straight' ? '直水管' : '彎水管',
            null,
            false
          );
        });
      });

      function spawnPipeSplash(cx, cy, wet) {
        const n = wet ? 10 : 6;
        for (let i = 0; i < n; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 45 + Math.random() * 85;
          splashDroplets.push({
            x: cx,
            y: cy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 30,
            r: 2.5 + Math.random() * 3,
            color: wet ? '#38BDF8' : '#BAE6FD',
            life: 0.42,
            maxLife: 0.42
          });
        }
        waterRipples.push({ x: cx, y: cy, life: 0.45, maxLife: 0.45, color: wet ? '#38BDF8' : '#E0F2FE' });
      }

      api.onPointerDown((px, py) => {
        if (solved) return;
        const c = Math.floor((px - gridX) / cellSize);
        const r = Math.floor((py - gridY) / cellSize);
        if (r < 0 || r >= rows || c < 0 || c >= cols) return;

        const tile = board[r][c];
        tile.rot = (tile.rot + 1) % 4;
        tile.animAngle = -Math.PI / 2;
        tile.spinPop = 1;
        clicks++;
        api.sfx('click');

        const connected = evaluateFlow();
        const wetCount = board.flat().filter(t => t.wet).length;
        const tcx = gridX + c * cellSize + cellSize / 2;
        const tcy = gridY + r * cellSize + cellSize / 2;
        spawnPipeSplash(tcx, tcy, tile.wet);

        if (wetCount > lastWetCount && !connected) {
          api.sfx('splash');
          api.note(62 + Math.min(18, wetCount * 2), 0.18, 'sine');
        }
        lastWetCount = wetCount;
        api.setScore(`已導水 ${wetCount} 格`, `轉動 ${clicks} 次`);

        if (connected) {
          solved = true;
          bloomAnim = 0.01;
          api.sfx('splash');
          api.sfx('correct');
          api.sfx('magic');
          safeShake(api, 2.8);
          safeHitstop(api, 0.045);
          safeFlash(api, '#E0F2FE', 0.22);
          const fxX = gridX + gridW + 46;
          const fxY = gridY + endRow * cellSize + cellSize / 2;
          api.particles(fxX, fxY, ['#38BDF8', '#FACC15', '#4ADE80', '#FFFFFF'], 36);
          api.popupText(400, 112, '🌻 水管接通囉！向日葵開心綻放啦！', '#0284C7');
          api.speak('太棒了！清涼的水流過去，向日葵開心綻放囉！');
          api.setTimeout(() => {
            api.winLevel(3, mainPath.length * 25 + lv * 15, '超厲害的小小水管工！向日葵喝飽水燦爛開花囉！');
          }, 1150);
        }
      });

      api.onUpdate((dt) => {
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const t = board[r][c];
            if (Math.abs(t.animAngle) > 0.01) {
              t.animAngle *= Math.pow(0.001, dt * 4.2);
            } else {
              t.animAngle = 0;
            }
            if (t.spinPop > 0) t.spinPop = Math.max(0, t.spinPop - dt * 4.5);
          }
        }
        if (solved && bloomAnim < 1) {
          bloomAnim = Math.min(1, bloomAnim + dt * 1.9);
        }
        for (let i = splashDroplets.length - 1; i >= 0; i--) {
          const sp = splashDroplets[i];
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vy += 240 * dt;
          sp.life -= dt;
          if (sp.life <= 0) splashDroplets.splice(i, 1);
        }
        for (let i = waterRipples.length - 1; i >= 0; i--) {
          waterRipples[i].life -= dt;
          if (waterRipples[i].life <= 0) waterRipples.splice(i, 1);
        }
      });

      function drawPipeTile(ctx, tile, elapsed) {
        const cx = gridX + tile.c * cellSize + cellSize / 2;
        const cy = gridY + tile.r * cellSize + cellSize / 2;
        const half = cellSize / 2;
        const pipeW = Math.round(cellSize * 0.38);
        const popScale = tile.spinPop > 0 ? (1 + Math.sin(tile.spinPop * Math.PI) * 0.12) : 1;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(popScale, popScale);
        ctx.rotate((tile.rot * Math.PI) / 2 + tile.animAngle);

        const outerCol = tile.wet ? '#0284C7' : '#64748B';
        const innerCol = tile.wet ? '#38BDF8' : '#CBD5E1';
        const shineCol = tile.wet ? '#E0F2FE' : '#F8FAFC';
        const flangeCol = tile.wet ? '#0369A1' : '#475569';
        const flangeRim = tile.wet ? '#7DD3FC' : '#94A3B8';

        function drawFlange(fx, fy, fw, fh, horizontal) {
          api.draw.roundRect(ctx, fx, fy, fw, fh, 4, flangeCol, flangeRim, 1.5);
          ctx.fillStyle = '#E2E8F0';
          if (horizontal) {
            ctx.beginPath();
            ctx.arc(fx + fw * 0.22, fy + fh / 2, 2.2, 0, Math.PI * 2);
            ctx.arc(fx + fw * 0.78, fy + fh / 2, 2.2, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(fx + fw / 2, fy + fh * 0.22, 2.2, 0, Math.PI * 2);
            ctx.arc(fx + fw / 2, fy + fh * 0.78, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (tile.wet) {
          ctx.shadowColor = '#38BDF8';
          ctx.shadowBlur = 10;
        }

        if (tile.type === 'straight') {
          ctx.fillStyle = 'rgba(15,23,42,0.22)';
          ctx.fillRect(-pipeW / 2 + 2, -half + 3, pipeW, cellSize);
          ctx.fillStyle = outerCol;
          ctx.fillRect(-pipeW / 2, -half, pipeW, cellSize);
          ctx.fillStyle = innerCol;
          ctx.fillRect(-pipeW * 0.3, -half, pipeW * 0.6, cellSize);
          ctx.fillStyle = shineCol;
          ctx.fillRect(-pipeW * 0.16, -half, pipeW * 0.14, cellSize);
          ctx.shadowBlur = 0;
          drawFlange(-pipeW * 0.7, -half + 1, pipeW * 1.4, 10, true);
          drawFlange(-pipeW * 0.7, half - 11, pipeW * 1.4, 10, true);
        } else {
          ctx.strokeStyle = outerCol;
          ctx.lineWidth = pipeW;
          ctx.lineCap = 'butt';
          ctx.beginPath();
          ctx.moveTo(0, -half);
          ctx.lineTo(0, 0);
          ctx.lineTo(half, 0);
          ctx.stroke();
          ctx.fillStyle = outerCol;
          ctx.beginPath();
          ctx.arc(0, 0, safeR(pipeW / 2), 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = innerCol;
          ctx.lineWidth = pipeW * 0.6;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(0, -half);
          ctx.lineTo(0, 0);
          ctx.lineTo(half, 0);
          ctx.stroke();

          ctx.strokeStyle = shineCol;
          ctx.lineWidth = pipeW * 0.16;
          ctx.beginPath();
          ctx.moveTo(-pipeW * 0.1, -half);
          ctx.lineTo(-pipeW * 0.1, -pipeW * 0.1);
          ctx.lineTo(half, -pipeW * 0.1);
          ctx.stroke();

          ctx.shadowBlur = 0;
          drawFlange(-pipeW * 0.7, -half + 1, pipeW * 1.4, 10, true);
          drawFlange(half - 11, -pipeW * 0.7, 10, pipeW * 1.4, false);
        }
        ctx.restore();

        // 已通水管內：流動藍光水流粒子與晶瑩水滴
        if (tile.wet && Math.abs(tile.animAngle) < 0.15 && tile.flowIn >= 0 && tile.flowOut >= 0) {
          const edgeOffset = [
            [0, -half], [half, 0], [0, half], [-half, 0]
          ];
          const pStart = edgeOffset[tile.flowIn];
          const pEnd = edgeOffset[tile.flowOut];
          const dropR = safeR(Math.max(3.2, pipeW * 0.17));

          ctx.save();
          ctx.translate(cx, cy);
          for (let k = 0; k < 3; k++) {
            const prog = ((elapsed * 1.85 - tile.flowStep * 0.32 + k * 0.333) % 1 + 1) % 1;
            let dx, dy;
            if (prog < 0.5) {
              const u = prog * 2;
              dx = pStart[0] * (1 - u);
              dy = pStart[1] * (1 - u);
            } else {
              const u = (prog - 0.5) * 2;
              dx = pEnd[0] * u;
              dy = pEnd[1] * u;
            }
            // 藍光水脈外暈
            const wg = ctx.createRadialGradient(dx, dy, 0.5, dx, dy, safeR(dropR * 2.2));
            wg.addColorStop(0, 'rgba(186, 230, 253, 0.92)');
            wg.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = wg;
            ctx.beginPath();
            ctx.arc(dx, dy, safeR(dropR * 2.2), 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#E0F2FE';
            ctx.beginPath();
            ctx.arc(dx, dy, dropR, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(dx - dropR * 0.3, dy - dropR * 0.3, safeR(dropR * 0.4), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // 手繪超萌盆栽幼苗／盛開微笑向日葵
      function drawGardenSunflower(ctx, cx, cy, elapsed) {
        const sway = Math.sin(elapsed * (solved ? 6 : 2.6)) * (solved ? 0.11 : 0.05);
        const bloom = solved ? Math.min(1, bloomAnim) : 0;
        ctx.save();
        ctx.translate(cx, cy + 8);
        ctx.rotate(sway);

        // 紅陶花盆
        ctx.fillStyle = '#EA580C';
        ctx.strokeStyle = '#9A3412';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-16, 8);
        ctx.lineTo(16, 8);
        ctx.lineTo(12, 24);
        ctx.lineTo(-12, 24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        api.draw.roundRect(ctx, -19, 3, 38, 7, 3, '#F97316', '#9A3412', 1.8);

        // 翠綠花莖與雙葉
        ctx.strokeStyle = '#16A34A';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 4);
        ctx.lineTo(0, solved ? -16 : -10);
        ctx.stroke();
        ctx.fillStyle = '#4ADE80';
        ctx.beginPath();
        ctx.ellipse(-9, -3, 8, 4.2, -0.45, 0, Math.PI * 2);
        ctx.ellipse(9, -3, 8, 4.2, 0.45, 0, Math.PI * 2);
        ctx.fill();

        if (solved) {
          // 盛開燦爛向日葵花冠＋開心大笑表情！
          const headY = -18 - Math.abs(Math.sin(elapsed * 7)) * 4;
          const pScale = 0.5 + 0.55 * bloom;
          ctx.save();
          ctx.translate(0, headY);
          ctx.scale(pScale, pScale);
          for (let i = 0; i < 12; i++) {
            const a = (i * Math.PI * 2) / 12 + elapsed * 0.6;
            ctx.save();
            ctx.rotate(a);
            ctx.fillStyle = i % 2 === 0 ? '#FACC15' : '#FDE047';
            ctx.strokeStyle = '#CA8A04';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.ellipse(0, -17, 5.2, 9.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          api.draw.glossyBall(ctx, 0, 0, 14, '#B45309', '#78350F');
          drawExpressiveFace(ctx, 0, 1, 12.5, 'cheer', elapsed, 7);
          ctx.restore();
        } else {
          // 期待澆水的可愛小花苞臉
          api.draw.glossyBall(ctx, 0, -14, 11, '#86EFAC', '#15803D');
          drawExpressiveFace(ctx, 0, -13, 10, 'idle', elapsed, 3);
        }
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'meadow', elapsed);
        drawAmbientMotes(ctx, elapsed, 14, ['rgba(255,255,255,0.65)', 'rgba(186,230,253,0.6)', 'rgba(254,240,138,0.5)']);

        // 花園土壤網格厚實立體底盤
        api.draw.roundRect(ctx, gridX - 12, gridY - 7, gridW + 24, gridH + 24, 20, 'rgba(69,26,3,0.28)');
        api.draw.roundRect(ctx, gridX - 12, gridY - 12, gridW + 24, gridH + 24, 20, '#92400E', '#78350F', 5);

        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const x = gridX + c * cellSize;
            const y = gridY + r * cellSize;
            api.draw.roundRect(ctx, x + 2, y + 2, cellSize - 4, cellSize - 4, 10, (r + c) % 2 === 0 ? '#FEF3C7' : '#FDE68A', '#F59E0B', 1.5);
          }
        }

        // 左側進水水龍頭（帶持續藍光進水脈衝）
        const inY = gridY + startRow * cellSize + cellSize / 2;
        const inGlow = ctx.createRadialGradient(gridX - 36, inY, 4, gridX - 36, inY, 46);
        inGlow.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
        inGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = inGlow;
        ctx.beginPath();
        ctx.arc(gridX - 36, inY, 46, 0, Math.PI * 2);
        ctx.fill();

        api.draw.roundRect(ctx, gridX - 66, inY - 34, 58, 68, 16, '#E0F2FE', '#0284C7', 4);
        ctx.fillStyle = '#0284C7';
        ctx.fillRect(gridX - 14, inY - 12, 16, 24);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(gridX - 12, inY - 6, 14, 12);
        api.draw.emoji(ctx, '🚰', gridX - 38, inY - 2 + Math.sin(elapsed * 3.2) * 1.5, 38);

        // 右側向日葵花盆與接水口
        const outY = gridY + endRow * cellSize + cellSize / 2;
        if (solved) {
          const sunGlow = ctx.createRadialGradient(gridX + gridW + 41, outY, 6, gridX + gridW + 41, outY, 58);
          sunGlow.addColorStop(0, 'rgba(250, 204, 21, 0.55)');
          sunGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
          ctx.fillStyle = sunGlow;
          ctx.beginPath();
          ctx.arc(gridX + gridW + 41, outY, 58, 0, Math.PI * 2);
          ctx.fill();
        }
        api.draw.roundRect(ctx, gridX + gridW + 8, outY - 36, 66, 72, 16, solved ? '#DCFCE7' : '#FFFBEB', solved ? '#16A34A' : '#D97706', 4);
        ctx.fillStyle = solved ? '#38BDF8' : '#64748B';
        ctx.fillRect(gridX + gridW - 2, outY - 12, 16, 24);
        drawGardenSunflower(ctx, gridX + gridW + 41, outY, elapsed);

        // 繪製每一格水管
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            drawPipeTile(ctx, board[r][c], elapsed);
          }
        }

        // 旋轉清脆水花粒子與水波擴散圈
        waterRipples.forEach(wr => {
          const p = 1 - wr.life / wr.maxLife;
          drawPulseRing(ctx, wr.x, wr.y, safeR(10 + p * 34), wr.color, (1 - p) * 0.8, 3 * (1 - p) + 1);
        });
        splashDroplets.forEach(sp => {
          const p = sp.life / sp.maxLife;
          ctx.save();
          ctx.globalAlpha = p * 0.9;
          ctx.fillStyle = sp.color;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, safeR(sp.r * p), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 068 彩虹甜甜圈河內塔
  // ===========================================================================
  registerGame({
    id: 'g068',
    num: 68,
    title: '彩虹甜甜圈河內塔',
    category: 'logic',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: '經典數學益智',
    icon: '🍩',
    bgmTrack: 8,
    rulesText: '點擊或拖曳最上層的甜甜圈，把整座彩虹塔搬到最右邊的金盤柱！大圈不能壓在小圈上喔！',
    setup(api) {
      const lv = api.level;
      const diskCount = lv <= 2 ? 3 : (lv <= 6 ? 4 : 5);
      const minMoves = Math.pow(2, diskCount) - 1;

      const DONUT_STYLES = [
        { size: 1, name: '草莓小圈', base: '#FB7185', dark: '#E11D48', icing: '#FFE4E6', border: '#BE123C' },
        { size: 2, name: '檸檬二圈', base: '#FACC15', dark: '#CA8A04', icing: '#FEF9C3', border: '#A16207' },
        { size: 3, name: '薄荷三圈', base: '#4ADE80', dark: '#16A34A', icing: '#DCFCE7', border: '#15803D' },
        { size: 4, name: '藍莓四圈', base: '#60A5FA', dark: '#2563EB', icing: '#DBEAFE', border: '#1D4ED8' },
        { size: 5, name: '葡萄大圈', base: '#C084FC', dark: '#7E22CE', icing: '#F3E8FF', border: '#6B21A8' }
      ];

      const pegXs = [175, 400, 625];
      const baseTopY = 408;
      const pegTopY = 148;
      const diskH = 38;
      const resetBtn = { x: 645, y: 14, w: 132, h: 38 };

      let pegs = [[], [], []];
      let selectedPeg = -1;
      let dragging = null;
      let moves = 0;
      let won = false;
      let winWave = 0;
      let mascotMood = 'idle';
      let mascotTimer = 0;
      let mascotMsg = '';
      // 追蹤每塊甜甜圈的落柱回彈與搖晃動畫狀態（key = diskSize）
      const diskAnims = {};
      for (let s = 1; s <= 5; s++) {
        diskAnims[s] = { dropOffset: 0, bounce: 0, wobble: 0 };
      }

      function initTower() {
        pegs = [[], [], []];
        for (let s = diskCount; s >= 1; s--) {
          pegs[0].push(s);
          diskAnims[s] = { dropOffset: 0, bounce: 0, wobble: 0 };
        }
        selectedPeg = -1;
        dragging = null;
        moves = 0;
        won = false;
        winWave = 0;
        api.setScore(`步數 0（最少 ${minMoves} 步）`, `${diskCount} 層甜甜圈`);
      }

      initTower();
      api.setPrompt(`請把左邊 ${diskCount} 層彩虹甜甜圈全部移到最右邊的金盤柱！記得大圈不能壓小圈喔！`, true);

      pegXs.forEach((px, idx) => {
        const names = ['左邊木柱', '中間木柱', '右邊目標金盤柱'];
        api.addHotspot('peg_' + idx, px - 102, 125, 204, 310, names[idx], null, false);
      });
      api.addHotspot('reset_hanoi', resetBtn.x, resetBtn.y, resetBtn.w, resetBtn.h, '重新開始河內塔', null, false);

      function nearestPeg(px) {
        let best = 0;
        let bestDist = Infinity;
        pegXs.forEach((x, i) => {
          const d = Math.abs(px - x);
          if (d < bestDist) { bestDist = d; best = i; }
        });
        return bestDist <= 118 ? best : -1;
      }

      function tryMovePegToPeg(fromIdx, toIdx) {
        if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return false;
        const src = pegs[fromIdx];
        const dst = pegs[toIdx];
        if (src.length === 0) return false;
        const movingDisk = src[src.length - 1];
        const topDest = dst.length > 0 ? dst[dst.length - 1] : Infinity;

        if (movingDisk > topDest) {
          diskAnims[movingDisk].wobble = 1;
          mascotMood = 'encourage';
          mascotTimer = 1.25;
          mascotMsg = '小圈要放上面喔！';
          api.sfx('wrong');
          safeShake(api, 2.2);
          api.popupText(pegXs[toIdx], 150, '大甜甜圈不能壓在小圈上喔！', '#E11D48');
          api.speak('大甜甜圈不能壓在小甜甜圈上面喔！');
          return false;
        }

        src.pop();
        dst.push(movingDisk);
        moves++;
        selectedPeg = -1;

        // 觸發落柱重力落下＋Q 彈果凍壓扁回彈！
        diskAnims[movingDisk].dropOffset = -56;
        diskAnims[movingDisk].bounce = 1;

        const landY = baseTopY - 18 - (dst.length - 1) * diskH;
        const st = DONUT_STYLES[movingDisk - 1];
        api.sfx('pop');
        api.note(60 + (diskCount - movingDisk) * 3, 0.24, 'triangle');
        safeShake(api, 1.4);
        api.particles(pegXs[toIdx], landY, [st.base, st.icing, '#FDE047'], 12);
        mascotMood = 'happy';
        mascotTimer = 0.7;
        mascotMsg = '放得真穩！';
        api.setScore(`步數 ${moves}（最少 ${minMoves} 步）`, `${diskCount} 層甜甜圈`);

        if (pegs[2].length === diskCount) {
          won = true;
          winWave = 1;
          mascotMood = 'cheer';
          mascotTimer = 2.0;
          mascotMsg = '彩虹塔大成功！';
          api.sfx('correct');
          api.sfx('magic');
          safeShake(api, 3.0);
          safeHitstop(api, 0.045);
          safeFlash(api, '#FEF08A', 0.22);
          api.particles(pegXs[2], 240, ['#FACC15', '#FB7185', '#4ADE80', '#60A5FA', '#C084FC'], 38);
          const score = Math.max(100, diskCount * 60 + Math.max(0, (minMoves * 2 - moves) * 5));
          api.setTimeout(() => {
            api.winLevel(3, score, `太聰明囉！成功把 ${diskCount} 層彩虹甜甜圈搬到金盤柱啦！`);
          }, 640);
        }
        return true;
      }

      api.onPointerDown((px, py) => {
        if (won) return;
        if (px >= resetBtn.x && px <= resetBtn.x + resetBtn.w && py >= resetBtn.y && py <= resetBtn.y + resetBtn.h) {
          api.sfx('click');
          initTower();
          return;
        }

        const pIdx = nearestPeg(px);
        if (pIdx === -1 || py < 90 || py > 465) return;

        if (selectedPeg !== -1 && selectedPeg !== pIdx) {
          tryMovePegToPeg(selectedPeg, pIdx);
          dragging = null;
          return;
        }

        if (pegs[pIdx].length > 0) {
          const topDisk = pegs[pIdx][pegs[pIdx].length - 1];
          const wasAlreadySelected = selectedPeg === pIdx;
          selectedPeg = pIdx;
          dragging = {
            fromPeg: pIdx,
            disk: topDisk,
            x: px,
            y: py,
            startX: px,
            startY: py,
            maxDist: 0,
            isDraggingNow: false,
            wasAlreadySelected
          };
          api.sfx('click');
        }
      });

      api.onPointerMove((px, py) => {
        if (!dragging || won) return;
        const dist = Math.hypot(px - dragging.startX, py - dragging.startY);
        if (dist > dragging.maxDist) dragging.maxDist = dist;
        if (dragging.maxDist > 22) {
          dragging.isDraggingNow = true;
        }
        dragging.x = px;
        dragging.y = py;
      });

      api.onPointerUp((px) => {
        if (!dragging || won) return;
        const upX = Number.isFinite(px) ? px : dragging.x;
        if (dragging.isDraggingNow) {
          const targetIdx = nearestPeg(upX);
          if (targetIdx !== -1 && targetIdx !== dragging.fromPeg) {
            tryMovePegToPeg(dragging.fromPeg, targetIdx);
          }
          selectedPeg = -1;
        } else if (dragging.wasAlreadySelected) {
          selectedPeg = -1;
          api.sfx('bounce');
        }
        dragging = null;
      });

      api.onUpdate((dt) => {
        for (let s = 1; s <= 5; s++) {
          const a = diskAnims[s];
          if (a.dropOffset < -0.5) {
            a.dropOffset += (-a.dropOffset) * Math.min(1, dt * 16);
          } else {
            a.dropOffset = 0;
          }
          if (a.bounce > 0) a.bounce = Math.max(0, a.bounce - dt * 2.5);
          if (a.wobble > 0) a.wobble = Math.max(0, a.wobble - dt * 2.8);
        }
        if (mascotTimer > 0) {
          mascotTimer = Math.max(0, mascotTimer - dt);
          if (mascotTimer === 0) mascotMood = 'idle';
        }
        if (won && winWave > 0) {
          winWave = Math.max(0, winWave - dt * 0.7);
        }
      });

      function drawDonut(ctx, diskSize, cx, cy, isTopDisk, isSelectedDisk, elapsed) {
        const style = DONUT_STYLES[diskSize - 1];
        const anim = diskAnims[diskSize];
        const w = 68 + diskSize * 24;
        const h = diskH - 4;
        const squash = anim.bounce > 0 ? Math.sin(anim.bounce * Math.PI * 3) * 0.14 * anim.bounce : 0;
        const wobRot = anim.wobble > 0 ? Math.sin(anim.wobble * Math.PI * 6) * 0.12 : 0;
        const winHop = won ? -Math.abs(Math.sin(elapsed * 8 - diskSize * 0.6)) * 10 : 0;

        ctx.save();
        ctx.translate(cx, cy + anim.dropOffset + winHop);
        ctx.rotate(wobRot);
        ctx.scale(1 + squash, 1 - squash * 0.85);

        const x = -w / 2;
        const y = -h / 2;

        // 鬆軟甜甜圈麵包體立體陰影與漸層
        api.draw.roundRect(ctx, x + 2, y + 5, w, h, h / 2, 'rgba(0,0,0,0.2)');
        const bodyGrad = ctx.createLinearGradient(0, y, 0, y + h);
        bodyGrad.addColorStop(0, style.base);
        bodyGrad.addColorStop(0.65, style.base);
        bodyGrad.addColorStop(1, style.dark);
        api.draw.roundRect(ctx, x, y, w, h, h / 2, bodyGrad, style.border, 3);

        // 上層厚實波浪滴落糖霜帶（附亮白鏡面光澤）
        api.draw.roundRect(ctx, x + 4, y + 2, w - 8, h * 0.56, h * 0.3, style.icing);
        const drips = 3 + diskSize;
        ctx.fillStyle = style.icing;
        for (let d = 0; d < drips; d++) {
          const dx = x + 14 + ((w - 28) * d) / Math.max(1, drips - 1);
          ctx.beginPath();
          ctx.arc(dx, y + h * 0.56, 4.8, 0, Math.PI * 2);
          ctx.fill();
        }
        api.draw.roundRect(ctx, x + 12, y + 4.5, w * 0.34, 4.5, 2.2, 'rgba(255,255,255,0.85)');

        // 繽紛彩色立體巧克力米糖粒
        const sprinkleCols = ['#EF4444', '#3B82F6', '#22C55E', '#F59E0B', '#EC4899', '#8B5CF6'];
        const spCount = 5 + diskSize;
        for (let i = 0; i < spCount; i++) {
          const sx = x + 14 + ((w - 28) * i) / (spCount - 1);
          const sy = y + 8 + (i % 2) * 4.5;
          if (Math.abs(sx) < 16) continue;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(((i % 3) - 1) * 0.55 + 0.25);
          api.draw.roundRect(ctx, -4.5, -2, 9, 4, 2, sprinkleCols[(i + diskSize) % sprinkleCols.length]);
          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          ctx.fillRect(-2.5, -1.2, 4, 1.2);
          ctx.restore();
        }

        // 中央尺寸小徽章（頂層甜甜圈旁附帶可愛小表情！）
        api.draw.glossyBall(ctx, 0, 2, 11.5, '#FFFFFF', style.border);
        api.draw.text(ctx, String(diskSize), 0, 3, 15, '#1E293B');

        if (isTopDisk && w >= 92) {
          const faceMood = won ? 'cheer' : (anim.wobble > 0 ? 'surprised' : (isSelectedDisk ? 'happy' : 'idle'));
          drawExpressiveFace(ctx, -w * 0.28, 2, 10, faceMood, elapsed, diskSize * 2);
        }

        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'candy', elapsed);
        drawAmbientMotes(ctx, elapsed, 16, ['rgba(255,255,255,0.8)', 'rgba(253,224,71,0.55)', 'rgba(251,113,133,0.45)']);

        // 左上甜點小主廚伴遊吉祥物
        drawHelperMascot(ctx, 56, 36, 22, '#FBBF24', '#D97706', mascotMood, elapsed, mascotTimer, mascotMsg);
        api.draw.pillButton(ctx, resetBtn.x, resetBtn.y, resetBtn.w, resetBtn.h, '🔄 重新開始', '#8B5CF6', '#FFFFFF', false);

        // 甜點木桌台面（溫潤木紋＋投影）
        api.draw.roundRect(ctx, 48, baseTopY + 23, api.W - 96, 56, 20, 'rgba(120,53,15,0.22)');
        const tableGrad = ctx.createLinearGradient(0, baseTopY + 18, 0, baseTopY + 74);
        tableGrad.addColorStop(0, '#F59E0B');
        tableGrad.addColorStop(0.45, '#D97706');
        tableGrad.addColorStop(1, '#B45309');
        api.draw.roundRect(ctx, 48, baseTopY + 18, api.W - 96, 56, 20, tableGrad, '#92400E', 5);
        api.draw.roundRect(ctx, 64, baseTopY + 24, api.W - 128, 7, 3.5, 'rgba(255,255,255,0.28)');

        // 三根拋光柱子與目標金盤光環
        pegXs.forEach((px, idx) => {
          const isGoal = idx === 2;
          const isSelected = selectedPeg === idx;

          if (isGoal) {
            const gHalo = ctx.createRadialGradient(px, 280, 12, px, 280, 130);
            gHalo.addColorStop(0, 'rgba(253, 224, 71, 0.28)');
            gHalo.addColorStop(1, 'rgba(253, 224, 71, 0)');
            ctx.fillStyle = gHalo;
            ctx.beginPath();
            ctx.arc(px, 280, 130, 0, Math.PI * 2);
            ctx.fill();

            api.draw.roundRect(ctx, px - 78, 96, 156, 34, 17, '#FEF08A', '#EAB308', 3);
            api.draw.text(ctx, '🏆 目標金盤柱', px, 113, 17, '#854D0E');
          }

          // 直柱金屬立體漸層
          const pegGrad = ctx.createLinearGradient(px - 10, 0, px + 10, 0);
          pegGrad.addColorStop(0, isGoal ? '#CA8A04' : '#B45309');
          pegGrad.addColorStop(0.35, isGoal ? '#FEF08A' : '#FCD34D');
          pegGrad.addColorStop(0.7, isGoal ? '#FACC15' : '#F59E0B');
          pegGrad.addColorStop(1, isGoal ? '#A16207' : '#92400E');
          api.draw.roundRect(
            ctx,
            px - 10,
            pegTopY,
            20,
            baseTopY - pegTopY + 8,
            10,
            pegGrad,
            isSelected ? '#22C55E' : (isGoal ? '#CA8A04' : '#B45309'),
            3
          );
          // 頂端圓珠飾頭
          api.draw.glossyBall(ctx, px, pegTopY, 9, isGoal ? '#FDE047' : '#FBBF24', isGoal ? '#CA8A04' : '#B45309');

          // 底座盤
          api.draw.roundRect(
            ctx,
            px - 96,
            baseTopY,
            192,
            22,
            11,
            isGoal ? '#FDE047' : '#FBBF24',
            isGoal ? '#CA8A04' : '#B45309',
            3
          );
          api.draw.roundRect(ctx, px - 84, baseTopY + 3, 168, 5, 2.5, 'rgba(255,255,255,0.45)');
        });

        // 繪製各柱上的甜甜圈
        pegs.forEach((stack, pIdx) => {
          stack.forEach((diskSize, levelIdx) => {
            const isTop = levelIdx === stack.length - 1;
            if (isTop && dragging && dragging.isDraggingNow && dragging.fromPeg === pIdx) {
              return;
            }
            const cx = pegXs[pIdx];
            const isSel = isTop && selectedPeg === pIdx;
            const lift = isSel ? -36 + Math.sin(elapsed * 7) * 4 : 0;
            const cy = baseTopY - 18 - levelIdx * diskH + lift;
            drawDonut(ctx, diskSize, cx, cy, isTop, isSel, elapsed);
          });
        });

        if (dragging && dragging.isDraggingNow) {
          drawDonut(ctx, dragging.disk, dragging.x, dragging.y, true, true, elapsed);
        }
      });
    }
  });

  // ===========================================================================
  // 069 星空一筆畫連連看
  // ===========================================================================
  registerGame({
    id: 'g069',
    num: 69,
    title: '星空一筆畫連連看',
    category: 'logic',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: '歐拉路徑解謎',
    icon: '✨',
    bgmTrack: 4,
    rulesText: '依序點選或滑過相鄰的星星，把每一條星座虛線都點亮成金線，不能重複走同一條線喔！',
    setup(api) {
      const CONSTELLATIONS = [
        {
          name: '閃亮小鑽石座',
          nodes: [[400, 110], [250, 265], [550, 265], [400, 420]],
          edges: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3]]
        },
        {
          name: '銀河蝴蝶結座',
          nodes: [[220, 145], [220, 385], [400, 265], [580, 145], [580, 385]],
          edges: [[0, 1], [0, 2], [1, 2], [2, 3], [2, 4], [3, 4]]
        },
        {
          name: '童話三角屋座',
          nodes: [[400, 96], [265, 225], [535, 225], [265, 415], [535, 415]],
          edges: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [1, 4]]
        },
        {
          name: '時光魔法沙漏座',
          nodes: [[265, 108], [535, 108], [400, 245], [265, 365], [535, 365], [400, 442]],
          edges: [[0, 1], [0, 2], [1, 2], [2, 3], [2, 4], [3, 4], [3, 5], [4, 5]]
        },
        {
          name: '皇家五芒星陣',
          nodes: [[400, 95], [575, 222], [508, 422], [292, 422], [225, 222]],
          edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [0, 2], [2, 4], [4, 1], [1, 3], [3, 0]]
        },
        {
          name: '經典聖誕小屋座',
          nodes: [[400, 95], [265, 222], [535, 222], [265, 420], [535, 420]],
          edges: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [1, 4], [2, 3]]
        },
        {
          name: '璀璨切割寶石座',
          nodes: [[400, 92], [255, 185], [545, 185], [255, 345], [545, 345], [400, 438]],
          edges: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 5], [1, 2], [3, 4], [1, 4], [2, 3]]
        },
        {
          name: '國王三尖皇冠座',
          nodes: [[195, 145], [310, 265], [400, 120], [490, 265], [605, 145], [245, 415], [555, 415]],
          edges: [[0, 5], [0, 1], [2, 1], [2, 3], [4, 3], [4, 6], [5, 1], [1, 3], [3, 6], [5, 6], [1, 6], [3, 5]]
        },
        {
          name: '星際大火箭座',
          nodes: [[400, 88], [310, 195], [490, 195], [310, 365], [490, 365], [195, 418], [605, 418]],
          edges: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [1, 4], [2, 3], [5, 1], [5, 3], [6, 2], [6, 4]]
        },
        {
          name: '夢幻雙翼彩蝶座',
          nodes: [[400, 265], [275, 165], [175, 265], [275, 365], [525, 165], [625, 265], [525, 365], [400, 95], [400, 435]],
          edges: [
            [0, 1], [1, 2], [2, 3], [3, 0],
            [0, 4], [4, 5], [5, 6], [6, 0],
            [7, 1], [7, 4], [1, 4],
            [8, 3], [8, 6], [3, 6],
            [7, 0], [0, 8]
          ]
        }
      ];

      const lv = api.level;
      const data = CONSTELLATIONS[Math.min(CONSTELLATIONS.length - 1, lv - 1)];
      const nodes = data.nodes.map(([x, y], i) => ({ id: i, x, y, deg: 0, pop: 0 }));
      const edges = data.edges.map(([u, v], i) => {
        nodes[u].deg++;
        nodes[v].deg++;
        return { id: i, u, v, used: false, litFlash: 0 };
      });

      const oddNodes = nodes.filter(n => n.deg % 2 === 1).map(n => n.id);
      const undoBtn = { x: 24, y: 432, w: 132, h: 46 };
      const resetBtn = { x: 644, y: 432, w: 132, h: 46 };

      let pathNodes = [];
      let pathEdges = [];
      let isDragging = false;
      let won = false;
      let deadEndTimer = 0;
      const starTrails = [];
      const pulseRings = [];

      function updateStatus() {
        api.setScore(`點亮 ${pathEdges.length} / ${edges.length} 條星線`, data.name);
      }

      function resetTrail(speakHint) {
        edges.forEach(e => { e.used = false; e.litFlash = 0; });
        pathNodes = [];
        pathEdges = [];
        deadEndTimer = 0;
        updateStatus();
        if (speakHint) {
          if (oddNodes.length === 2) {
            api.speak('重來一筆！小秘訣：試試看從有粉紅光圈的星星開始連喔！');
          } else {
            api.speak('重來一筆！從任何一顆星星開始都可以喔！');
          }
        }
      }

      function undoStep() {
        if (won || pathNodes.length === 0) return;
        if (pathEdges.length === 0) {
          pathNodes = [];
        } else {
          const lastEdgeId = pathEdges.pop();
          edges[lastEdgeId].used = false;
          pathNodes.pop();
        }
        deadEndTimer = 0;
        api.sfx('bounce');
        updateStatus();
      }

      const startMsg = oddNodes.length === 2
        ? `請一筆畫點亮「${data.name}」！提示：從有粉紅光圈的星星出發最容易成功喔！`
        : `請一筆畫點亮「${data.name}」！從任何一顆閃亮星星出發都可以喔！`;
      api.setPrompt(startMsg, true);
      updateStatus();

      nodes.forEach((n, idx) => {
        api.addHotspot('star_' + idx, n.x - 26, n.y - 26, 52, 52, `第 ${idx + 1} 顆星星`, null, false);
      });
      api.addHotspot('undo_euler', undoBtn.x, undoBtn.y, undoBtn.w, undoBtn.h, '退回上一步', null, false);
      api.addHotspot('reset_euler', resetBtn.x, resetBtn.y, resetBtn.w, resetBtn.h, '重來一筆重新連線', null, false);

      function findUnusedEdge(a, b) {
        return edges.find(e => !e.used && ((e.u === a && e.v === b) || (e.u === b && e.v === a))) || null;
      }

      function trySelectNode(nodeId) {
        if (won) return;
        if (pathNodes.length === 0) {
          pathNodes.push(nodeId);
          nodes[nodeId].pop = 1;
          pulseRings.push({ x: nodes[nodeId].x, y: nodes[nodeId].y, life: 0.55, maxLife: 0.55, color: '#4ADE80' });
          api.sfx('pop');
          api.note(60, 0.2, 'sine');
          api.particles(nodes[nodeId].x, nodes[nodeId].y, ['#FDE047', '#FFFFFF'], 14);
          return;
        }

        const curId = pathNodes[pathNodes.length - 1];
        if (curId === nodeId) return;

        if (pathNodes.length >= 2 && pathNodes[pathNodes.length - 2] === nodeId) {
          undoStep();
          return;
        }

        const edge = findUnusedEdge(curId, nodeId);
        if (edge) {
          edge.used = true;
          edge.litFlash = 1;
          pathEdges.push(edge.id);
          pathNodes.push(nodeId);
          nodes[nodeId].pop = 1;
          deadEndTimer = 0;

          pulseRings.push({ x: nodes[nodeId].x, y: nodes[nodeId].y, life: 0.55, maxLife: 0.55, color: '#FDE047' });
          const scale = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
          api.note(scale[(pathEdges.length - 1) % scale.length], 0.28, 'triangle');
          api.particles(nodes[nodeId].x, nodes[nodeId].y, ['#FACC15', '#38BDF8', '#FFFFFF'], 16);
          updateStatus();

          if (pathEdges.length === edges.length) {
            won = true;
            api.sfx('magic');
            api.sfx('star');
            safeShake(api, 3.0);
            safeHitstop(api, 0.045);
            safeFlash(api, '#FEF9C3', 0.22);
            nodes.forEach(n => {
              n.pop = 1;
              pulseRings.push({ x: n.x, y: n.y, life: 0.9, maxLife: 0.9, color: '#FDE047' });
              api.particles(n.x, n.y, ['#FDE047', '#38BDF8', '#F472B6'], 14);
            });
            api.popupText(400, 240, `✨ ${data.name}點亮成功！`, '#FDE047');
            api.setTimeout(() => {
              api.winLevel(3, edges.length * 25 + lv * 15, `哇！你用一筆畫成功點亮了美麗的「${data.name}」！`);
            }, 760);
          } else {
            const hasMove = edges.some(e => !e.used && (e.u === nodeId || e.v === nodeId));
            if (!hasMove) {
              deadEndTimer = 1.6;
              api.sfx('wrong');
              safeShake(api, 2.0);
              api.popupText(nodes[nodeId].x, Math.max(76, nodes[nodeId].y - 34), '沒路走囉～點右下「重來一筆」試試！', '#FB923C');
            }
          }
        }
      }

      function hitNodeAt(px, py, hitR) {
        const rad = hitR || 32;
        let bestIdx = -1;
        let bestD = rad;
        for (let i = 0; i < nodes.length; i++) {
          const d = Math.hypot(px - nodes[i].x, py - nodes[i].y);
          if (d <= bestD) {
            bestD = d;
            bestIdx = i;
          }
        }
        return bestIdx;
      }

      api.onPointerDown((px, py) => {
        if (px >= undoBtn.x && px <= undoBtn.x + undoBtn.w && py >= undoBtn.y && py <= undoBtn.y + undoBtn.h) {
          undoStep();
          return;
        }
        if (px >= resetBtn.x && px <= resetBtn.x + resetBtn.w && py >= resetBtn.y && py <= resetBtn.y + resetBtn.h) {
          api.sfx('click');
          resetTrail(true);
          return;
        }
        isDragging = true;
        const nIdx = hitNodeAt(px, py, 36);
        if (nIdx !== -1) trySelectNode(nIdx);
      });

      api.onPointerMove((px, py) => {
        if (!isDragging || won) return;
        starTrails.push({ x: px, y: py, life: 0.34, maxLife: 0.34 });
        if (starTrails.length > 26) starTrails.shift();
        const nIdx = hitNodeAt(px, py, 30);
        if (nIdx !== -1) trySelectNode(nIdx);
      });

      api.onPointerUp(() => {
        isDragging = false;
      });

      api.onUpdate((dt) => {
        nodes.forEach(n => {
          if (n.pop > 0) n.pop = Math.max(0, n.pop - dt * 2.8);
        });
        edges.forEach(e => {
          if (e.litFlash > 0) e.litFlash = Math.max(0, e.litFlash - dt * 2.4);
        });
        if (deadEndTimer > 0) deadEndTimer = Math.max(0, deadEndTimer - dt);
        for (let i = starTrails.length - 1; i >= 0; i--) {
          starTrails[i].life -= dt;
          if (starTrails[i].life <= 0) starTrails.splice(i, 1);
        }
        for (let i = pulseRings.length - 1; i >= 0; i--) {
          pulseRings[i].life -= dt;
          if (pulseRings[i].life <= 0) pulseRings.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'space', elapsed);
        drawAmbientMotes(ctx, elapsed, 22, ['rgba(255,255,255,0.8)', 'rgba(253,224,71,0.65)', 'rgba(125,211,252,0.6)']);

        // 星座名稱橫幅（玻璃發光邊框）
        api.draw.roundRect(ctx, 240, 14, 320, 38, 19, 'rgba(30,27,75,0.88)', '#818CF8', 3);
        api.draw.text(ctx, `✨ ${data.name}`, 400, 33, 20, '#FEF08A');

        // 1. 尚未走過的星座虛線
        edges.forEach(e => {
          if (e.used) return;
          const a = nodes[e.u];
          const b = nodes[e.v];
          ctx.save();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.setLineDash([10, 10]);
          ctx.lineDashOffset = -elapsed * 12;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          ctx.restore();
        });

        // 2. 已點亮的璀璨三層黃金星座連線＋雙向流光粒子
        edges.forEach((e, eIdx) => {
          if (!e.used) return;
          const a = nodes[e.u];
          const b = nodes[e.v];
          ctx.save();
          // 外層暖金霓虹光暈
          ctx.shadowColor = '#FACC15';
          ctx.shadowBlur = 18 + e.litFlash * 16;
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
          ctx.lineWidth = 13 + e.litFlash * 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();

          // 中層明亮黃金線
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 7.5;
          ctx.stroke();

          // 核心雪白星絲
          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.4;
          ctx.stroke();

          // 雙顆穿梭流光星塵粒子
          for (let k = 0; k < 2; k++) {
            const flowT = (elapsed * 0.95 + eIdx * 0.23 + k * 0.5) % 1;
            const fx = a.x + (b.x - a.x) * flowT;
            const fy = a.y + (b.y - a.y) * flowT;
            const fg = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, 9);
            fg.addColorStop(0, 'rgba(255,255,255,0.95)');
            fg.addColorStop(1, 'rgba(253,224,71,0)');
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.arc(fx, fy, 9, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });

        // 3. 拖曳彗星流光尾跡與連線預覽光束
        starTrails.forEach(tr => {
          const p = tr.life / tr.maxLife;
          ctx.save();
          ctx.globalAlpha = p * 0.72;
          api.draw.star(ctx, tr.x, tr.y, safeR(7 * p), safeR(3 * p), 4, '#FEF08A');
          ctx.restore();
        });

        const curNodeId = pathNodes.length > 0 ? pathNodes[pathNodes.length - 1] : -1;
        if (isDragging && curNodeId !== -1 && !won) {
          const cur = nodes[curNodeId];
          ctx.save();
          ctx.shadowColor = '#FDE047';
          ctx.shadowBlur = 12;
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
          ctx.lineWidth = 4.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cur.x, cur.y);
          ctx.lineTo(api.pointer.x, api.pointer.y);
          ctx.stroke();
          ctx.restore();
        }

        // 點亮擴散光環
        pulseRings.forEach(pr => {
          const p = 1 - pr.life / pr.maxLife;
          drawPulseRing(ctx, pr.x, pr.y, safeR(16 + p * 44), pr.color, (1 - p) * 0.9, 3.5 * (1 - p) + 1);
        });

        // 4. 繪製生動擬人化星星節點（呼吸＋眨眼微笑／開心大笑／死路溫柔搖頭）
        nodes.forEach((n, idx) => {
          const isCurrent = idx === curNodeId;
          const isVisited = pathNodes.includes(idx);
          const isSuggestedStart = pathNodes.length === 0 && oddNodes.includes(idx);

          if (isSuggestedStart) {
            ctx.save();
            ctx.translate(n.x, n.y);
            ctx.rotate(elapsed * 1.6);
            ctx.beginPath();
            ctx.arc(0, 0, safeR(27 + Math.sin(elapsed * 5) * 4), 0, Math.PI * 2);
            ctx.strokeStyle = '#F472B6';
            ctx.lineWidth = 3.5;
            ctx.setLineDash([7, 5]);
            ctx.stroke();
            ctx.restore();
          }

          if (isCurrent && !won) {
            ctx.save();
            const curR = safeR(29 + Math.sin(elapsed * 7) * 3.5);
            ctx.beginPath();
            ctx.arc(n.x, n.y, curR, 0, Math.PI * 2);
            ctx.fillStyle = deadEndTimer > 0 ? 'rgba(251, 146, 60, 0.28)' : 'rgba(74, 222, 128, 0.26)';
            ctx.fill();
            ctx.strokeStyle = deadEndTimer > 0 ? '#FB923C' : '#4ADE80';
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.restore();
          }

          const popScale = n.pop > 0 ? (1 + Math.sin(n.pop * Math.PI) * 0.35) : 1;
          const winJump = won ? -Math.abs(Math.sin(elapsed * 7 + idx * 0.6)) * 8 : 0;
          const deadWobble = (isCurrent && deadEndTimer > 0) ? Math.sin(elapsed * 22) * 3.5 : 0;
          const outerR = safeR((isCurrent ? 24 : 20) * popScale);
          const starFill = isCurrent ? (deadEndTimer > 0 ? '#FDBA74' : '#4ADE80') : (isVisited || won ? '#FDE047' : '#E0E7FF');
          const starStroke = isCurrent ? '#FFFFFF' : (isVisited || won ? '#F59E0B' : '#6366F1');

          ctx.save();
          ctx.translate(n.x + deadWobble, n.y + winJump);
          api.draw.star(ctx, 0, 0, outerR, safeR(outerR * 0.54), 5, starFill, starStroke);
          if (isCurrent || isVisited || won) {
            const fMood = won ? 'cheer' : (isCurrent && deadEndTimer > 0 ? 'encourage' : (isCurrent ? 'happy' : 'idle'));
            drawExpressiveFace(ctx, 0, 1, safeR(outerR * 0.48), fMood, elapsed, idx * 1.7);
          }
          ctx.restore();
        });

        api.draw.pillButton(ctx, undoBtn.x, undoBtn.y, undoBtn.w, undoBtn.h, '↩ 退一步', '#6366F1', '#FFFFFF', false);
        api.draw.pillButton(ctx, resetBtn.x, resetBtn.y, resetBtn.w, resetBtn.h, '🔄 重來一筆', '#EC4899', '#FFFFFF', false);
      });
    }
  });

  // ===========================================================================
  // 070 魔術師猜猜哪一杯
  // ===========================================================================
  registerGame({
    id: 'g070',
    num: 70,
    title: '魔術師猜猜哪一杯',
    category: 'logic',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: '動態專注力王',
    icon: '🎩',
    bgmTrack: 9,
    rulesText: '看清楚幸運金星藏進哪一個紅金魔術杯，眼睛緊緊盯著杯子交換，停下來後點對杯子！',
    setup(api) {
      const lv = api.level;
      const cupCount = lv <= 3 ? 3 : (lv <= 7 ? 4 : 5);
      const totalSwaps = 3 + lv * 2;
      const swapDuration = Math.max(0.23, 0.56 - lv * 0.03);
      const roundsNeeded = lv <= 4 ? 2 : 3;

      const spacing = Math.min(155, Math.floor(660 / cupCount));
      const startX = 400 - ((cupCount - 1) * spacing) / 2;
      const baseY = 338;

      function slotX(slotIdx) {
        return startX + slotIdx * spacing;
      }

      const cups = Array.from({ length: cupCount }, (_, i) => ({
        id: i,
        slot: i,
        x: slotX(i),
        y: baseY,
        lift: 0,
        targetLift: 0,
        hasStar: false,
        zOrder: 0,
        wobble: 0
      }));

      let streak = 0;
      let phase = 'intro'; // 'reveal_start' | 'cover' | 'shuffle' | 'guess' | 'result'
      let timer = 0;
      let swapsLeft = 0;
      let activeSwap = null;
      let starPos = { x: slotX(0), y: baseY + 18, visible: true };
      let lastSwapKey = '';
      let magicianMood = 'idle';
      let magicianTimer = 0;
      let revealBurst = 0;
      const shuffleTrails = [];
      const revealRings = [];

      function syncCupHotspots(enable) {
        api.clearHotspots();
        if (!enable) return;
        const sorted = cups.slice().sort((a, b) => a.slot - b.slot);
        sorted.forEach((cup, idx) => {
          api.addHotspot(
            'cup_' + cup.id,
            Math.max(0, cup.x - 54),
            Math.max(0, cup.y - 78),
            108,
            126,
            `左起第 ${idx + 1} 個魔術杯`,
            null,
            false
          );
        });
      }

      function startRound(speakMsg) {
        syncCupHotspots(false);
        cups.forEach((c, idx) => {
          c.slot = idx;
          c.x = slotX(idx);
          c.y = baseY;
          c.lift = 0;
          c.targetLift = 0;
          c.hasStar = false;
          c.zOrder = 0;
          c.wobble = 0;
        });

        const luckyCup = cups[Math.floor(Math.random() * cupCount)];
        luckyCup.hasStar = true;
        luckyCup.targetLift = 86;
        starPos = { x: luckyCup.x, y: baseY + 14, visible: true };

        phase = 'reveal_start';
        timer = 1.25;
        swapsLeft = totalSwaps;
        activeSwap = null;
        lastSwapKey = '';
        magicianMood = 'happy';
        magicianTimer = 1.1;
        revealBurst = 0.6;
        shuffleTrails.length = 0;

        api.setScore(`連勝 ${streak} / ${roundsNeeded} 回合`, `${cupCount} 杯魔術秀`);
        api.setPrompt(speakMsg || '眼睛看仔細囉！幸運金星藏進這一個紅金魔術杯裡！', true);
      }

      function beginNextSwap() {
        if (swapsLeft <= 0) {
          phase = 'guess';
          cups.forEach(c => { c.x = slotX(c.slot); c.y = baseY; c.zOrder = 0; });
          magicianMood = 'idle';
          syncCupHotspots(true);
          api.sfx('pop');
          api.note(72, 0.2, 'triangle');
          api.setPrompt('停下來囉！請問幸運金星⭐現在在哪一個魔術杯下面呢？', true);
          return;
        }

        let a = 0;
        let b = 1;
        for (let tries = 0; tries < 8; tries++) {
          a = Math.floor(Math.random() * cupCount);
          b = Math.floor(Math.random() * cupCount);
          if (a === b) continue;
          const key = a < b ? `${a}-${b}` : `${b}-${a}`;
          if (key !== lastSwapKey || cupCount < 3) {
            lastSwapKey = key;
            break;
          }
        }
        if (a === b) b = (a + 1) % cupCount;

        const cupA = cups[a];
        const cupB = cups[b];
        const slotA = cupA.slot;
        const slotB = cupB.slot;
        cupA.slot = slotB;
        cupB.slot = slotA;

        activeSwap = {
          cupA,
          cupB,
          fromAx: slotX(slotA),
          toAx: slotX(slotB),
          fromBx: slotX(slotB),
          toBx: slotX(slotA),
          elapsed: 0,
          dur: swapDuration,
          trailAcc: 0
        };
        swapsLeft--;
        api.sfx('hover');
      }

      api.onPointerDown((px, py) => {
        if (phase !== 'guess') return;
        for (let i = 0; i < cups.length; i++) {
          const cup = cups[i];
          if (Math.abs(px - cup.x) <= 54 && py >= cup.y - 82 && py <= cup.y + 48) {
            phase = 'result';
            syncCupHotspots(false);
            cup.targetLift = 90;

            const realCup = cups.find(c => c.hasStar);
            starPos.x = realCup.x;
            starPos.y = baseY + 14;
            starPos.visible = true;
            revealBurst = 1;

            if (cup.hasStar) {
              streak++;
              magicianMood = 'cheer';
              magicianTimer = 1.6;
              revealRings.push(
                { x: cup.x, y: baseY + 10, life: 0.78, maxLife: 0.78, color: '#FDE047' },
                { x: cup.x, y: baseY + 10, life: 0.56, maxLife: 0.56, color: '#FFFFFF' }
              );
              api.sfx('correct');
              api.sfx('star');
              api.note(67 + streak * 4, 0.28, 'triangle');
              safeShake(api, 2.8);
              safeHitstop(api, 0.04);
              safeFlash(api, '#FEF08A', 0.18);
              api.particles(cup.x, cup.y - 10, ['#FACC15', '#EF4444', '#FEF08A', '#FFFFFF'], 32);
              api.popupText(cup.x, Math.max(92, cup.y - 95), '⭐ 猜中了！太神準啦！', '#FACC15');
              api.speak('哇！猜中了，幸運金星就在這一杯！');
              api.setScore(`連勝 ${streak} / ${roundsNeeded} 回合`, `${cupCount} 杯魔術秀`);

              api.setTimeout(() => {
                if (streak >= roundsNeeded) {
                  api.sfx('magic');
                  api.winLevel(3, streak * 45 + totalSwaps * 8, '太厲害的大魔術師眼力！完全沒被魔術杯騙到喔！');
                } else {
                  startRound(`答對 ${streak} 次囉！再接再厲看下一回合！`);
                }
              }, 1250);
            } else {
              streak = 0;
              cup.wobble = 1;
              magicianMood = 'encourage';
              magicianTimer = 1.8;
              api.sfx('wrong');
              safeShake(api, 2.0);
              api.popupText(cup.x, Math.max(92, cup.y - 90), '空空的耶～看那邊！', '#FB923C');
              api.setTimeout(() => {
                realCup.targetLift = 90;
                revealRings.push({ x: realCup.x, y: baseY + 10, life: 0.72, maxLife: 0.72, color: '#FACC15' });
                api.speak('原來幸運金星跑到這一杯囉！沒關係，我們再挑戰一次！');
              }, 350);
              api.setTimeout(() => {
                startRound('再看仔細一次喔！盯緊藏著金星的杯子！');
              }, 1900);
            }
            break;
          }
        }
      });

      api.onUpdate((dt) => {
        cups.forEach(c => {
          c.lift += (c.targetLift - c.lift) * Math.min(1, dt * 10);
          if (c.wobble > 0) c.wobble = Math.max(0, c.wobble - dt * 2.4);
        });
        if (magicianTimer > 0) {
          magicianTimer = Math.max(0, magicianTimer - dt);
          if (magicianTimer === 0 && phase !== 'shuffle') magicianMood = 'idle';
        }
        if (revealBurst > 0) revealBurst = Math.max(0, revealBurst - dt * 1.4);

        for (let i = shuffleTrails.length - 1; i >= 0; i--) {
          shuffleTrails[i].life -= dt;
          if (shuffleTrails[i].life <= 0) shuffleTrails.splice(i, 1);
        }
        for (let i = revealRings.length - 1; i >= 0; i--) {
          revealRings[i].life -= dt;
          if (revealRings[i].life <= 0) revealRings.splice(i, 1);
        }

        if (phase === 'reveal_start') {
          timer -= dt;
          if (timer <= 0) {
            cups.forEach(c => { c.targetLift = 0; });
            phase = 'cover';
            timer = 0.55;
            api.sfx('click');
          }
        } else if (phase === 'cover') {
          timer -= dt;
          if (timer <= 0) {
            starPos.visible = false;
            phase = 'shuffle';
            magicianMood = 'thinking';
            api.setPrompt('魔術杯開始高速交換囉！眼睛緊緊盯住它！', false);
            beginNextSwap();
          }
        } else if (phase === 'shuffle' && activeSwap) {
          activeSwap.elapsed += dt;
          activeSwap.trailAcc += dt;
          const t = Math.min(1, activeSwap.elapsed / activeSwap.dur);
          const ease = 0.5 - 0.5 * Math.cos(t * Math.PI);
          const arc = Math.sin(t * Math.PI) * 44;

          activeSwap.cupA.x = activeSwap.fromAx + (activeSwap.toAx - activeSwap.fromAx) * ease;
          activeSwap.cupA.y = baseY + arc;
          activeSwap.cupA.zOrder = 1;

          activeSwap.cupB.x = activeSwap.fromBx + (activeSwap.toBx - activeSwap.fromBx) * ease;
          activeSwap.cupB.y = baseY - arc;
          activeSwap.cupB.zOrder = -1;

          if (activeSwap.trailAcc >= 0.032) {
            activeSwap.trailAcc = 0;
            shuffleTrails.push(
              { x: activeSwap.cupA.x, y: activeSwap.cupA.y - 16, color: '#FCA5A5', life: 0.24, maxLife: 0.24 },
              { x: activeSwap.cupB.x, y: activeSwap.cupB.y - 16, color: '#FDE047', life: 0.24, maxLife: 0.24 }
            );
            if (shuffleTrails.length > 32) shuffleTrails.splice(0, 2);
          }

          if (t >= 1) {
            activeSwap.cupA.x = activeSwap.toAx;
            activeSwap.cupA.y = baseY;
            activeSwap.cupA.zOrder = 0;
            activeSwap.cupB.x = activeSwap.toBx;
            activeSwap.cupB.y = baseY;
            activeSwap.cupB.zOrder = 0;
            activeSwap = null;
            beginNextSwap();
          }
        }
      });

      function drawMagicCup(ctx, cup, elapsed) {
        const cx = cup.x;
        const cy = cup.y - cup.lift;
        const wobRot = cup.wobble > 0 ? Math.sin(cup.wobble * Math.PI * 6) * 0.14 : 0;
        const hoverBreath = phase === 'guess' ? Math.sin(elapsed * 3.5 + cup.id) * 1.8 : 0;
        ctx.save();

        // 桌面杯影
        const shadowScale = Math.max(0.52, 1 - cup.lift / 190);
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.ellipse(cup.x, cup.y + 34, safeR(48 * shadowScale), safeR(13 * shadowScale), 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(cx, cy + hoverBreath);
        ctx.rotate(wobRot);

        const topW = 58;
        const botW = 92;
        const h = 98;
        const topY = -64;
        const botY = topY + h;

        // 紅金絲緞漸層梯形杯身
        const grad = ctx.createLinearGradient(-botW / 2, topY, botW / 2, topY);
        grad.addColorStop(0, '#7F1D1D');
        grad.addColorStop(0.28, '#EF4444');
        grad.addColorStop(0.48, '#FCA5A5');
        grad.addColorStop(0.72, '#DC2626');
        grad.addColorStop(1, '#7F1D1D');

        ctx.beginPath();
        ctx.moveTo(-topW / 2, topY);
        ctx.lineTo(topW / 2, topY);
        ctx.lineTo(botW / 2, botY);
        ctx.lineTo(-botW / 2, botY);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#FDE047';
        ctx.stroke();

        // 絲緞斜向高光條
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.moveTo(-topW * 0.18, topY + 6);
        ctx.lineTo(topW * 0.04, topY + 6);
        ctx.lineTo(botW * 0.02, botY - 8);
        ctx.lineTo(-botW * 0.24, botY - 8);
        ctx.closePath();
        ctx.fill();

        // 皇家金邊高光絲帶腰帶與閃星
        ctx.beginPath();
        ctx.moveTo(-36, topY + 46);
        ctx.lineTo(36, topY + 46);
        ctx.lineTo(39, topY + 58);
        ctx.lineTo(-39, topY + 58);
        ctx.closePath();
        const ribGrad = ctx.createLinearGradient(-39, 0, 39, 0);
        ribGrad.addColorStop(0, '#CA8A04');
        ribGrad.addColorStop(0.45, '#FEF08A');
        ribGrad.addColorStop(1, '#CA8A04');
        ctx.fillStyle = ribGrad;
        ctx.fill();
        api.draw.star(ctx, 0, topY + 52, 9.5, 4.2, 4, '#FFFFFF');

        api.draw.roundRect(ctx, -botW / 2 - 4, botY - 8, botW + 8, 14, 7, '#FACC15', '#B45309', 2);
        api.draw.roundRect(ctx, -topW / 2 - 2, topY - 5, topW + 4, 10, 5, '#FDE047', '#B45309', 2);

        ctx.restore();
      }

      // 手繪皮克斯風可愛魔術師（高禮帽高光絲帶＋發光魔術棒＋生動眨眼與表情變化！）
      function drawMagicianCharacter(ctx, cx, cy, elapsed) {
        const floatY = Math.sin(elapsed * 2.8) * 3;
        const cheerJump = (magicianMood === 'cheer' && magicianTimer > 0) ? -Math.abs(Math.sin(elapsed * 12)) * 9 : 0;
        const encRot = (magicianMood === 'encourage' && magicianTimer > 0) ? Math.sin(elapsed * 14) * 0.1 : 0;

        ctx.save();
        ctx.translate(cx, cy + floatY + cheerJump);
        ctx.rotate(encRot);

        // 魔術棒（洗牌或答對時揮舞閃耀星軌！）
        ctx.save();
        const wandWave = phase === 'shuffle'
          ? Math.sin(elapsed * 16) * 0.35
          : (magicianMood === 'cheer' ? Math.sin(elapsed * 12) * 0.28 : Math.sin(elapsed * 3.5) * 0.08);
        ctx.translate(54, 10);
        ctx.rotate(0.42 + wandWave);
        api.draw.roundRect(ctx, -3.5, -28, 7, 54, 3.5, '#1E293B', '#F8FAFC', 1.4);
        api.draw.roundRect(ctx, -3.5, -28, 7, 13, 3, '#FFFFFF');
        api.draw.roundRect(ctx, -3.5, 16, 7, 10, 3, '#FFFFFF');
        const tipGlow = ctx.createRadialGradient(0, -34, 2, 0, -34, 22);
        tipGlow.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
        tipGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = tipGlow;
        ctx.beginPath();
        ctx.arc(0, -34, 22, 0, Math.PI * 2);
        ctx.fill();
        api.draw.star(ctx, 0, -34, 11, 4.8, 5, '#FDE047', '#FFFFFF');
        ctx.restore();

        // 魔術師可愛圓潤臉蛋（位在高禮帽下緣，總高度嚴格不壓到狀態條！）
        const faceGrad = ctx.createRadialGradient(-6, 22, 3, 0, 26, 28);
        faceGrad.addColorStop(0, '#FFF5E6');
        faceGrad.addColorStop(1, '#FDBA8C');
        ctx.fillStyle = faceGrad;
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 28, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 可愛表情五官
        drawExpressiveFace(ctx, 0, 28, 21, magicianMood, elapsed, 9);

        // 俏皮小蝴蝶領結
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.moveTo(0, 50); ctx.lineTo(-12, 45); ctx.lineTo(-12, 55); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, 50); ctx.lineTo(12, 45); ctx.lineTo(12, 55); ctx.closePath(); ctx.fill();
        api.draw.glossyBall(ctx, 0, 50, 3.5, '#FACC15', '#B45309');

        // 寬弧形黑絲絨高禮帽帽簷
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 8, 48, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 高禮帽帽筒＋高光絲緞質感
        const hatGrad = ctx.createLinearGradient(-30, -42, 30, -42);
        hatGrad.addColorStop(0, '#0F172A');
        hatGrad.addColorStop(0.32, '#475569');
        hatGrad.addColorStop(0.6, '#1E293B');
        hatGrad.addColorStop(1, '#020617');
        ctx.beginPath();
        ctx.moveTo(-30, -40);
        ctx.lineTo(30, -40);
        ctx.lineTo(25, 7);
        ctx.lineTo(-25, 7);
        ctx.closePath();
        ctx.fillStyle = hatGrad;
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.ellipse(0, -40, 30, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 高光紅絲絨帽帶與純金方扣
        const bandG = ctx.createLinearGradient(-26, 0, 26, 0);
        bandG.addColorStop(0, '#991B1B');
        bandG.addColorStop(0.45, '#F87171');
        bandG.addColorStop(1, '#991B1B');
        api.draw.roundRect(ctx, -26, -6, 52, 12, 4, bandG, '#7F1D1D', 1.5);
        api.draw.roundRect(ctx, -8, -8, 16, 15, 4, '#FACC15', '#B45309', 2);
        api.draw.roundRect(ctx, -3.5, -4, 7, 7, 2, '#991B1B');

        // 兩側魔法小閃星
        api.draw.star(ctx, -58, -14 + Math.sin(elapsed * 4) * 3, 8, 3.5, 4, '#FEF08A');
        api.draw.star(ctx, 68, -20 + Math.cos(elapsed * 4) * 3, 7, 3, 4, '#F472B6');
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'night', elapsed);

        // 雙道劇院黃金聚光燈射束
        ctx.save();
        [170, 630].forEach((sx, idx) => {
          const sway = Math.sin(elapsed * 1.1 + idx * 2.4) * 42;
          const beam = ctx.createLinearGradient(sx, 0, 400 + sway, 460);
          beam.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
          beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(sx - 20, 0);
          ctx.lineTo(sx + 20, 0);
          ctx.lineTo(400 + sway + 170, 480);
          ctx.lineTo(400 + sway - 170, 480);
          ctx.closePath();
          ctx.fill();
        });
        ctx.restore();

        drawAmbientMotes(ctx, elapsed, 18, ['rgba(254,240,138,0.72)', 'rgba(255,255,255,0.65)', 'rgba(244,114,182,0.5)']);

        // 豪華歌劇院紅絲絨垂墜布幕與金色綁繩
        const curtainCols = ['#991B1B', '#DC2626', '#B91C1C'];
        for (let i = 0; i < 3; i++) {
          api.draw.roundRect(ctx, -8 + i * 20, -10, 28, 315 - i * 14, 14, curtainCols[i % 3], '#7F1D1D', 2);
          api.draw.roundRect(ctx, api.W - 20 - i * 20, -10, 28, 315 - i * 14, 14, curtainCols[i % 3], '#7F1D1D', 2);
        }
        for (let x = 0; x < api.W; x += 80) {
          ctx.fillStyle = (x / 80) % 2 === 0 ? '#B91C1C' : '#DC2626';
          ctx.beginPath();
          ctx.arc(x + 40, 0, 46, 0, Math.PI);
          ctx.fill();
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
        api.draw.glossyBall(ctx, 36, 215, 10, '#FACC15', '#B45309');
        api.draw.glossyBall(ctx, api.W - 36, 215, 10, '#FACC15', '#B45309');

        // 鑲金邊流蘇紅絲絨豪華魔術桌
        api.draw.roundRect(ctx, 34, 286, api.W - 68, 194, 38, '#7F1D1D', '#FACC15', 5);
        const velvetGrad = ctx.createRadialGradient(400, 355, 30, 400, 365, 360);
        velvetGrad.addColorStop(0, '#DC2626');
        velvetGrad.addColorStop(0.58, '#B91C1C');
        velvetGrad.addColorStop(1, '#7F1D1D');
        api.draw.roundRect(ctx, 48, 298, api.W - 96, 166, 30, velvetGrad, 'rgba(253, 224, 71, 0.55)', 2);

        for (let tx = 86; tx <= api.W - 86; tx += 44) {
          api.draw.roundRect(ctx, tx - 3, 464, 6, 14, 3, '#FACC15');
        }

        // 生動表情大魔術師與頂部連勝狀態條（零重疊佈局）
        drawMagicianCharacter(ctx, 400, 74, elapsed);
        api.draw.roundRect(ctx, 250, 140, 300, 36, 18, 'rgba(15,23,42,0.88)', '#FACC15', 2.5);
        const statusLabel = phase === 'shuffle'
          ? `🔄 剩餘換位：${swapsLeft + (activeSwap ? 1 : 0)} 次`
          : `🏆 連續猜中：${streak} / ${roundsNeeded} 回合`;
        api.draw.text(ctx, statusLabel, 400, 158, 18, '#FEF08A');

        // 洗牌殘影軌跡（流光半透明橢圓尾跡）
        shuffleTrails.forEach(tr => {
          const p = tr.life / tr.maxLife;
          ctx.save();
          ctx.globalAlpha = p * 0.32;
          ctx.fillStyle = tr.color;
          ctx.beginPath();
          ctx.ellipse(tr.x, tr.y, safeR(26 * p), safeR(38 * p), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 揭曉時星光四射光芒與幸運金星
        if (starPos.visible) {
          ctx.save();
          if (revealBurst > 0.05) {
            ctx.translate(starPos.x, starPos.y);
            ctx.rotate(elapsed * 2.5);
            ctx.strokeStyle = `rgba(254, 240, 138, ${(revealBurst * 0.78).toFixed(2)})`;
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            for (let r = 0; r < 8; r++) {
              const ang = (r * Math.PI) / 4;
              ctx.beginPath();
              ctx.moveTo(Math.cos(ang) * 20, Math.sin(ang) * 20);
              ctx.lineTo(Math.cos(ang) * (36 + revealBurst * 26), Math.sin(ang) * (36 + revealBurst * 26));
              ctx.stroke();
            }
            ctx.restore();
            ctx.save();
          }
          ctx.shadowColor = '#FACC15';
          ctx.shadowBlur = 22;
          api.draw.star(ctx, starPos.x, starPos.y + Math.sin(elapsed * 6) * 3, 25, 11.5, 5, '#FDE047', '#F59E0B');
          ctx.restore();
        }

        // 揭曉擴散光環
        revealRings.forEach(rr => {
          const p = 1 - rr.life / rr.maxLife;
          drawPulseRing(ctx, rr.x, rr.y, safeR(18 + p * 78), rr.color, (1 - p) * 0.92, 5 * (1 - p) + 1.5);
        });

        // 依前後景深排序繪製魔術杯
        const sortedCups = cups.slice().sort((a, b) => (a.zOrder - b.zOrder) || (a.y - b.y));
        sortedCups.forEach(cup => drawMagicCup(ctx, cup, elapsed));
      });

      startRound();
    }
  });
})();
