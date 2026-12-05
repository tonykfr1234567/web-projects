/**
 * 第 10 包：♟️ 經典棋盤對戰策略與自然科學探索 (Games 091 - 100)
 * 收錄井字棋進化戰、四子連珠、五子棋、動物黑白棋、糖果三消、彩虹泡泡龍，
 * 以及環保垃圾分類、太陽系八大行星、小小元素煉金術師與第 100 號壓軸恐龍化石挖掘！
 */
(function () {

  // ===========================================================================
  // 第 10 包電影級光影、物理粒子與互動回饋共用工具（Pack 10 Cinematic VFX）
  // ===========================================================================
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
    if (typeof window !== 'undefined' && window.KidsAudio && typeof window.KidsAudio.setIntensity === 'function') {
      window.KidsAudio.setIntensity(val);
    }
  }

  const VFX = {
    roundPath(ctx, x, y, w, h, r) {
      const rw = Math.max(1, w);
      const rh = Math.max(1, h);
      const rad = Math.max(0, Math.min(r || 12, rw / 2, rh / 2));
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + rw, y, x + rw, y + rh, rad);
      ctx.arcTo(x + rw, y + rh, x, y + rh, rad);
      ctx.arcTo(x, y + rh, x, y, rad);
      ctx.arcTo(x, y, x + rw, y, rad);
      ctx.closePath();
    },

    // 立體棋盤木紋／拋光光澤斜射反光與邊緣高光
    drawBoardSurface(ctx, x, y, w, h, r, elapsed, opts) {
      const o = opts || {};
      const t = elapsed || 0;
      ctx.save();

      this.roundPath(ctx, x + 2, y + 9, w, h, r);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
      ctx.fill();

      if (o.depthColor) {
        this.roundPath(ctx, x, y + 5, w, h, r);
        ctx.fillStyle = o.depthColor;
        ctx.fill();
      }

      this.roundPath(ctx, x, y, w, h, r);
      const baseGrad = ctx.createLinearGradient(x, y, x + w * 0.85, y + h);
      baseGrad.addColorStop(0, o.topColor || '#FEF3C7');
      baseGrad.addColorStop(0.55, o.midColor || o.topColor || '#FDE68A');
      baseGrad.addColorStop(1, o.botColor || '#F59E0B');
      ctx.fillStyle = baseGrad;
      ctx.fill();

      ctx.save();
      this.roundPath(ctx, x, y, w, h, r);
      ctx.clip();

      if (o.woodGrain) {
        ctx.strokeStyle = o.grainColor || 'rgba(120, 53, 15, 0.13)';
        ctx.lineWidth = 2;
        const lines = o.grainLines || 16;
        for (let i = 0; i < lines; i++) {
          const gy = y + ((i + 0.5) / lines) * h;
          const wave = Math.sin(i * 1.41) * 8;
          ctx.beginPath();
          ctx.moveTo(x - 10, gy);
          ctx.bezierCurveTo(x + w * 0.33, gy + wave, x + w * 0.66, gy - wave, x + w + 10, gy + wave * 0.4);
          ctx.stroke();
        }
      }

      const topReflect = ctx.createLinearGradient(x, y, x, y + h * 0.36);
      topReflect.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
      topReflect.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = topReflect;
      ctx.fillRect(x, y, w, h * 0.36);

      // 斜射拋光反光流光掃過
      const sweepPhase = ((t * 0.22) % 2.4) - 0.5;
      const sx = x + sweepPhase * (w + h);
      const sa = o.sheenAlpha || 0.16;
      const sheenGrad = ctx.createLinearGradient(sx - 68, y, sx + 68, y + h * 0.85);
      sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      sheenGrad.addColorStop(0.45, `rgba(255, 255, 255, ${sa.toFixed(2)})`);
      sheenGrad.addColorStop(0.52, `rgba(255, 255, 255, ${Math.min(0.45, sa * 1.55).toFixed(2)})`);
      sheenGrad.addColorStop(0.6, `rgba(255, 255, 255, ${sa.toFixed(2)})`);
      sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheenGrad;
      ctx.fillRect(x, y, w, h);

      const innerShade = ctx.createLinearGradient(x, y + h - 22, x, y + h);
      innerShade.addColorStop(0, 'rgba(0, 0, 0, 0)');
      innerShade.addColorStop(1, 'rgba(15, 23, 42, 0.20)');
      ctx.fillStyle = innerShade;
      ctx.fillRect(x, y + h - 22, w, 22);
      ctx.restore();

      if (o.borderColor) {
        this.roundPath(ctx, x, y, w, h, r);
        ctx.lineWidth = o.borderWidth || 4.5;
        ctx.strokeStyle = o.borderColor;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(x + Math.max(12, r), y + 2.5);
      ctx.lineTo(x + w - Math.max(12, r), y + 2.5);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.restore();
    },

    // 璀璨四芒星點
    drawSparkle(ctx, x, y, size, color, alpha, rot) {
      const s = Math.max(0.5, size || 6);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha !== undefined ? alpha : 1));
      ctx.translate(x, y);
      if (rot) ctx.rotate(rot);
      ctx.fillStyle = color || '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.quadraticCurveTo(s * 0.14, -s * 0.14, s, 0);
      ctx.quadraticCurveTo(s * 0.14, s * 0.14, 0, s);
      ctx.quadraticCurveTo(-s * 0.14, s * 0.14, -s, 0);
      ctx.quadraticCurveTo(-s * 0.14, -s * 0.14, 0, -s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },

    // 電影級雙層霓虹能量光束＋流動星點
    drawNeonBeam(ctx, x1, y1, x2, y2, elapsed, coreColor, glowColor, baseWidth) {
      const t = elapsed || 0;
      const bw = Math.max(3, baseWidth || 10);
      const pulse = 0.88 + 0.18 * Math.sin(t * 9);
      ctx.save();
      ctx.lineCap = 'round';

      // 外層霓虹擴散光暈
      ctx.globalAlpha = 0.34;
      ctx.strokeStyle = glowColor || '#FACC15';
      ctx.lineWidth = bw * 2.5 * pulse;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // 中層霓虹能量管
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = coreColor || '#22C55E';
      ctx.lineWidth = bw * 1.15 * pulse;
      ctx.shadowColor = glowColor || '#FACC15';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // 內層高熱白芯電漿
      ctx.shadowBlur = 8;
      ctx.shadowColor = '#FFFFFF';
      ctx.globalAlpha = 0.96;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2, bw * 0.42);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // 沿光束流動的星光粒子
      ctx.shadowBlur = 0;
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const starCount = Math.max(4, Math.min(12, Math.floor(dist / 34)));
      const nx = dist > 0.1 ? -(y2 - y1) / dist : 0;
      const ny = dist > 0.1 ? (x2 - x1) / dist : 0;
      for (let i = 0; i < starCount; i++) {
        const u = (t * 0.82 + i / starCount) % 1;
        const sway = Math.sin(t * 8 + i * 2.1) * (bw * 0.42);
        const px = x1 + (x2 - x1) * u + nx * sway;
        const py = y1 + (y2 - y1) * u + ny * sway;
        const sr = 5.5 + 3.2 * Math.abs(Math.sin(t * 7 + i));
        this.drawSparkle(ctx, px, py, sr, i % 2 === 0 ? '#FFFFFF' : (glowColor || '#FEF08A'), 0.92, t * 3 + i);
      }

      // 端點星芒耀斑
      [[x1, y1], [x2, y2]].forEach(([ex, ey], idx) => {
        const er = Math.max(1, bw * 1.65 * (0.9 + 0.15 * Math.sin(t * 10 + idx)));
        const eg = ctx.createRadialGradient(ex, ey, 0.5, ex, ey, er);
        eg.addColorStop(0, 'rgba(255,255,255,0.95)');
        eg.addColorStop(0.45, glowColor || '#FACC15');
        eg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
        this.drawSparkle(ctx, ex, ey, bw * 1.25, '#FFFFFF', 0.95, t * 2.4 + idx);
      });

      ctx.restore();
    },

    spawnRipple(list, x, y, maxR, color, opts) {
      const o = opts || {};
      list.push({
        x, y,
        age: 0,
        dur: o.dur || 0.48,
        startR: Math.max(1, o.startR || 6),
        maxR: Math.max(8, maxR || 44),
        color: color || '#38BDF8',
        color2: o.color2 || '#FFFFFF',
        lineW: o.lineW || 4,
        doubleRing: o.doubleRing !== false
      });
      if (list.length > 32) list.shift();
    },

    updateRipples(list, dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        list[i].age += dt;
        if (list[i].age >= list[i].dur) list.splice(i, 1);
      }
    },

    drawRipples(ctx, list) {
      if (!list.length) return;
      ctx.save();
      for (let i = 0; i < list.length; i++) {
        const rp = list[i];
        const p = Math.max(0, Math.min(1, rp.age / Math.max(0.05, rp.dur)));
        const ease = 1 - Math.pow(1 - p, 3);
        const rad = Math.max(0.5, rp.startR + (rp.maxR - rp.startR) * ease);
        const alpha = Math.max(0, 1 - p);

        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = Math.max(1, rp.lineW * (1 - p * 0.62));
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rad, 0, Math.PI * 2);
        ctx.stroke();

        if (rp.doubleRing) {
          const rad2 = Math.max(0.5, rp.startR + (rp.maxR * 0.66 - rp.startR) * ease);
          ctx.globalAlpha = alpha * 0.62;
          ctx.strokeStyle = rp.color2;
          ctx.lineWidth = Math.max(0.8, rp.lineW * 0.52 * (1 - p * 0.5));
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rad2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    },

    drawCardAura(ctx, x, y, w, h, r, glowColor, active, elapsed) {
      ctx.save();
      this.roundPath(ctx, x + 2, y + 6, w, h, r);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.fill();
      if (active) {
        const pulse = 0.24 + 0.16 * Math.sin((elapsed || 0) * 5.5);
        this.roundPath(ctx, x - 4, y - 4, w + 8, h + 8, r + 4);
        ctx.strokeStyle = glowColor;
        ctx.globalAlpha = pulse;
        ctx.lineWidth = 7;
        ctx.stroke();
      }
      ctx.restore();
    },

    drawCardTopSheen(ctx, x, y, w, h, r) {
      ctx.save();
      this.roundPath(ctx, x + 3, y + 3, Math.max(4, w - 6), Math.max(4, h * 0.36), Math.max(4, r - 3));
      const g = ctx.createLinearGradient(x, y, x, y + h * 0.38);
      g.addColorStop(0, 'rgba(255,255,255,0.52)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
    },

    updateParticles(list, dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.age += dt;
        if (p.age >= p.life) {
          list.splice(i, 1);
          continue;
        }
        p.vy += (p.g || 0) * dt;
        p.vx *= (p.drag || 1);
        p.vy *= (p.drag || 1);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.vrot) p.rot = (p.rot || 0) + p.vrot * dt;
      }
    },

    drawParticles(ctx, list) {
      if (!list.length) return;
      ctx.save();
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        const t = Math.max(0, Math.min(1, p.age / Math.max(0.05, p.life)));
        const alpha = (1 - t) * (p.alpha !== undefined ? p.alpha : 1);
        const rad = Math.max(0.5, (p.r || 4) * (p.grow ? (0.7 + t * 1.15) : (1 - t * 0.45)));
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        if (p.kind === 'sparkle') {
          this.drawSparkle(ctx, p.x, p.y, rad * 1.35, p.color, alpha, p.rot || 0);
        } else if (p.kind === 'chip') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot || 0);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(-rad, -rad * 0.5);
          ctx.lineTo(rad * 0.85, -rad * 0.75);
          ctx.lineTo(rad, rad * 0.65);
          ctx.lineTo(-rad * 0.6, rad * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.24)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  };

  // ===========================================================================
  // 091 萌寵井字棋進化戰
  // ===========================================================================
  registerGame({
    id: 'g091',
    num: 91,
    title: '萌寵井字棋進化戰',
    category: 'board_sci',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: '桌遊入門必玩',
    icon: '⭕',
    bgmTrack: 7,
    rulesText: '小狗對戰小貓！點選空格放下小狗棋，橫、直、斜先連成指定數量就過關！',
    setup(api) {
      const lv = api.level;
      // 第 1~4 關：3x3 三連勝；第 5~7 關：4x4 四連勝；第 8~10 關：5x5 四連勝
      const N = lv <= 4 ? 3 : (lv <= 7 ? 4 : 5);
      const winLen = lv <= 4 ? 3 : 4;
      let board = Array.from({ length: N }, () => Array(N).fill(0)); // 0:空, 1:小狗玩家, 2:小貓AI
      let placeAnim = Array.from({ length: N }, () => Array(N).fill(0));
      let ripples = [];
      let turn = 1; // 1: 玩家, 2: AI
      let gameOver = false;
      let winLine = null;
      let lastMove = null;
      let drawCount = 0;
      let matchSeq = 0;

      const boardSize = 376;
      const cellSize = boardSize / N;
      const boardX = (api.W - boardSize) / 2;
      const boardY = 76;

      function updateUI(msg, speakIt) {
        api.setScore(`${N}×${N} 棋盤`, `連成 ${winLen} 隻獲勝`);
        if (msg) api.setPrompt(msg, speakIt);
      }

      function syncHotspots() {
        api.clearHotspots();
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            const x = boardX + c * cellSize;
            const y = boardY + r * cellSize;
            const stateText = board[r][c] === 1
              ? '小狗棋'
              : (board[r][c] === 2 ? '小貓棋' : `第 ${r + 1} 排第 ${c + 1} 格空位`);
            api.addHotspot(`cell_${r}_${c}`, x + 3, y + 3, cellSize - 6, cellSize - 6, stateText, null, false);
          }
        }
        api.addHotspot('reset_btn', 648, 395, 128, 48, '重新開始這一局', null, false);
      }

      function resetBoard(msg, speakIt) {
        matchSeq++;
        board = Array.from({ length: N }, () => Array(N).fill(0));
        placeAnim = Array.from({ length: N }, () => Array(N).fill(0));
        ripples = [];
        turn = 1;
        gameOver = false;
        winLine = null;
        lastMove = null;
        safeIntensity(0.25);
        syncHotspots();
        updateUI(msg || `第 ${lv} 關：${N}×${N} 棋盤，連成 ${winLen} 隻小狗就贏囉！請先下！`, speakIt);
      }

      function checkResult() {
        const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            const p = board[r][c];
            if (!p) continue;
            for (const [dr, dc] of dirs) {
              const endR = r + dr * (winLen - 1);
              const endC = c + dc * (winLen - 1);
              if (endR < 0 || endR >= N || endC < 0 || endC >= N) continue;
              const cells = [[r, c]];
              let ok = true;
              for (let k = 1; k < winLen; k++) {
                if (board[r + dr * k][c + dc * k] !== p) {
                  ok = false;
                  break;
                }
                cells.push([r + dr * k, c + dc * k]);
              }
              if (ok) return { winner: p, cells };
            }
          }
        }
        let full = true;
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            if (board[r][c] === 0) full = false;
          }
        }
        return full ? { winner: 3, cells: null } : null;
      }

      function evaluateCell(r, c, aiFocus) {
        const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
        let total = 0;
        for (const [dr, dc] of dirs) {
          // 掃描所有包含 (r,c) 且長度為 winLen 的線段視窗
          for (let offset = -(winLen - 1); offset <= 0; offset++) {
            const sr = r + dr * offset;
            const sc = c + dc * offset;
            const er = sr + dr * (winLen - 1);
            const ec = sc + dc * (winLen - 1);
            if (sr < 0 || sr >= N || sc < 0 || sc >= N || er < 0 || er >= N || ec < 0 || ec >= N) continue;
            let cnt1 = 0;
            let cnt2 = 0;
            for (let k = 0; k < winLen; k++) {
              const v = board[sr + dr * k][sc + dc * k];
              if (v === 1) cnt1++;
              else if (v === 2) cnt2++;
            }
            if (cnt1 > 0 && cnt2 > 0) continue; // 該線段已被雙方堵死
            if (cnt2 > 0 && cnt1 === 0) {
              total += Math.pow(12, cnt2) * (1.05 + aiFocus * 0.25);
            } else if (cnt1 > 0 && cnt2 === 0) {
              total += Math.pow(11, cnt1) * (0.75 + aiFocus * 0.45);
            } else {
              total += 2;
            }
          }
        }
        // 偏好靠近中心的位置
        const center = (N - 1) / 2;
        const dist = Math.abs(r - center) + Math.abs(c - center);
        total += Math.max(0, 6 - dist * 1.5);
        return total;
      }

      function pickAIMove() {
        const empties = [];
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            if (board[r][c] === 0) empties.push([r, c]);
          }
        }
        if (!empties.length) return null;

        // 1. 測試一步獲勝（第 2 關以上必搶，第 1 關溫柔讓步 50%）
        if (lv >= 2 || Math.random() < 0.5) {
          for (const [r, c] of empties) {
            board[r][c] = 2;
            const res = checkResult();
            board[r][c] = 0;
            if (res && res.winner === 2) return [r, c];
          }
        }

        // 2. 測試阻擋玩家一步獲勝（機率隨關卡提升：lv1:35%, lv2:60%, lv3:80%, lv4+:96%~100%）
        const blockProb = lv === 1 ? 0.35 : (lv === 2 ? 0.6 : (lv === 3 ? 0.8 : Math.min(1, 0.88 + lv * 0.015)));
        if (Math.random() < blockProb) {
          for (const [r, c] of empties) {
            board[r][c] = 1;
            const res = checkResult();
            board[r][c] = 0;
            if (res && res.winner === 1) return [r, c];
          }
        }

        // 低關卡或多次平手加賽時溫柔讓步，避免幼兒卡在平手迴圈
        if ((lv <= 2 && Math.random() < 0.55) || (drawCount >= 2 && Math.random() < 0.45)) {
          return empties[Math.floor(Math.random() * empties.length)];
        }

        // 3. 啟發式攻守評分
        const aiFocus = lv / 10;
        let bestMove = empties[0];
        let bestScore = -1;
        for (const [r, c] of empties) {
          const sc = evaluateCell(r, c, aiFocus) + Math.random() * (lv <= 5 ? 8 : 3);
          if (sc > bestScore) {
            bestScore = sc;
            bestMove = [r, c];
          }
        }
        return bestMove;
      }

      function handleOutcome(res) {
        if (!res) return false;
        gameOver = true;
        const seq = matchSeq;
        if (res.winner === 1) {
          winLine = res.cells;
          api.sfx('correct');
          safeHitstop(api, 0.04);
          safeFlash(api, '#FEF08A', 0.24);
          safeShake(api, 4.5);
          safeIntensity(0.9);
          res.cells.forEach(([r, c]) => {
            const wx = boardX + (c + 0.5) * cellSize;
            const wy = boardY + (r + 0.5) * cellSize;
            api.particles(wx, wy, ['#38BDF8', '#FACC15', '#4ADE80'], 16);
            VFX.spawnRipple(ripples, wx, wy, cellSize * 0.88, '#FACC15', { color2: '#38BDF8', dur: 0.72, lineW: 5 });
          });
          const bonus = 100 + lv * 25;
          api.popupText(400, 240, `🐶 小狗 ${winLen} 連勝！`, '#0284C7');
          api.setTimeout(() => {
            if (seq !== matchSeq) return;
            api.winLevel(3, bonus, `太棒了！小狗成功連成 ${winLen} 顆，贏得井字棋對戰！`);
          }, 850);
        } else if (res.winner === 2) {
          winLine = res.cells;
          api.sfx('wrong');
          safeShake(api, 3.2);
          safeFlash(api, '#FDA4AF', 0.16);
          res.cells.forEach(([r, c]) => {
            const wx = boardX + (c + 0.5) * cellSize;
            const wy = boardY + (r + 0.5) * cellSize;
            VFX.spawnRipple(ripples, wx, wy, cellSize * 0.76, '#F43F5E', { color2: '#FDE047', dur: 0.65, lineW: 4.5 });
          });
          api.popupText(400, 240, '🐱 小貓連成一線啦！', '#E11D48');
          api.setTimeout(() => {
            if (seq !== matchSeq) return;
            api.loseLevel('小貓搶先連成一線囉！觀察牠的棋子提早擋住，再挑戰一次吧！');
          }, 950);
        } else {
          drawCount++;
          api.sfx('bounce');
          api.popupText(400, 240, '🤝 平手！清盤再戰一局！', '#D97706');
          api.speak('勢均力敵平手囉！棋盤清空，換你再進攻一次！');
          api.setTimeout(() => {
            if (seq !== matchSeq) return;
            resetBoard(`平手加賽第 ${drawCount + 1} 局！看準雙向連線機會進攻吧！`, false);
          }, 1150);
        }
        return true;
      }

      api.onPointerDown((px, py) => {
        if (px >= 648 && px <= 776 && py >= 395 && py <= 443) {
          api.sfx('click');
          resetBoard('已重新開局，輪到小狗先下喔！', true);
          return;
        }
        if (gameOver || turn !== 1) return;
        const c = Math.floor((px - boardX) / cellSize);
        const r = Math.floor((py - boardY) / cellSize);
        if (r < 0 || r >= N || c < 0 || c >= N) return;
        if (board[r][c] !== 0) {
          api.sfx('bounce');
          return;
        }

        board[r][c] = 1;
        placeAnim[r][c] = 1.0;
        lastMove = [r, c];
        const mx = boardX + (c + 0.5) * cellSize;
        const my = boardY + (r + 0.5) * cellSize;
        api.sfx('pop');
        safeShake(api, 1.8);
        VFX.spawnRipple(ripples, mx, my, cellSize * 0.72, '#38BDF8', { color2: '#BAE6FD', dur: 0.48, lineW: 4.2 });
        api.particles(mx, my, ['#60A5FA', '#BAE6FD', '#FDE047'], 12);
        syncHotspots();

        if (handleOutcome(checkResult())) return;

        turn = 2;
        const seq = matchSeq;
        updateUI('小貓正在動腦筋思考下一步…', false);

        api.setTimeout(() => {
          if (gameOver || seq !== matchSeq || turn !== 2) return;
          const mv = pickAIMove();
          if (!mv) return;
          const [ar, ac] = mv;
          board[ar][ac] = 2;
          placeAnim[ar][ac] = 1.0;
          lastMove = [ar, ac];
          const ax = boardX + (ac + 0.5) * cellSize;
          const ay = boardY + (ar + 0.5) * cellSize;
          api.sfx('click');
          safeShake(api, 1.4);
          VFX.spawnRipple(ripples, ax, ay, cellSize * 0.68, '#FB7185', { color2: '#FDBA74', dur: 0.46, lineW: 3.8 });
          api.particles(ax, ay, ['#FDA4AF', '#FDBA74'], 8);
          syncHotspots();

          if (handleOutcome(checkResult())) return;
          turn = 1;
          updateUI(`輪到小狗囉！湊成 ${winLen} 隻一直線就贏了！`, false);
        }, 420);
      });

      api.onUpdate((dt) => {
        VFX.updateRipples(ripples, dt);
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            if (placeAnim[r][c] > 0) {
              placeAnim[r][c] = Math.max(0, placeAnim[r][c] - dt * 4.2);
            }
          }
        }
      });

      resetBoard(null, true);

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'meadow', elapsed);

        // 頂部標題橫幅（含鏡面高光）
        api.draw.roundRect(ctx, 220, 14, 360, 46, 23, 'rgba(255,255,255,0.94)', '#38BDF8', 4);
        VFX.drawCardTopSheen(ctx, 220, 14, 360, 46, 23);
        api.draw.text(ctx, `${N}×${N} 進化井字棋（目標：${winLen} 連勝）`, 400, 38, 21, '#0F172A');

        // 左側玩家小狗卡片
        const dogActive = turn === 1 && !gameOver;
        VFX.drawCardAura(ctx, 22, 110, 162, 210, 24, '#22C55E', dogActive, elapsed);
        api.draw.roundRect(ctx, 22, 110, 162, 210, 24, '#FFFFFF', dogActive ? '#22C55E' : '#CBD5E1', dogActive ? 5 : 3);
        VFX.drawCardTopSheen(ctx, 22, 110, 162, 210, 24);
        api.draw.glossyBall(ctx, 103, 178, 42, '#DBEAFE', '#3B82F6');
        api.draw.emoji(ctx, '🐶', 103, 178 + (dogActive ? Math.sin(elapsed * 6) * 4 : 0), 54);
        api.draw.text(ctx, '玩家：汪汪隊', 103, 246, 20, '#1E3A8A');
        api.draw.pillButton(ctx, 38, 268, 130, 36, dogActive ? '輪到你囉！' : '等待中', dogActive ? '#22C55E' : '#94A3B8', '#FFFFFF', false);

        // 右側電腦小貓卡片
        const catActive = turn === 2 && !gameOver;
        VFX.drawCardAura(ctx, 616, 110, 162, 210, 24, '#F97316', catActive, elapsed);
        api.draw.roundRect(ctx, 616, 110, 162, 210, 24, '#FFFFFF', catActive ? '#F97316' : '#CBD5E1', catActive ? 5 : 3);
        VFX.drawCardTopSheen(ctx, 616, 110, 162, 210, 24);
        api.draw.glossyBall(ctx, 697, 178, 42, '#FFEDD5', '#F97316');
        api.draw.emoji(ctx, '🐱', 697, 178 + (catActive ? Math.sin(elapsed * 8) * 5 : 0), 54);
        api.draw.text(ctx, `電腦：Lv.${lv} 小貓`, 697, 246, 19, '#9A3412');
        api.draw.pillButton(ctx, 632, 268, 130, 36, catActive ? '思考中…' : '準備接招', catActive ? '#F97316' : '#94A3B8', '#FFFFFF', false);

        // 重新開局按鈕
        api.draw.pillButton(ctx, 648, 395, 128, 48, '🔄 重開一局', '#6366F1', '#FFFFFF', false);

        // 中央立體木紋拋光棋盤外框（斜射反光＋邊緣高光）
        VFX.drawBoardSurface(ctx, boardX - 14, boardY - 14, boardSize + 28, boardSize + 28, 26, elapsed, {
          topColor: '#FEF3C7',
          midColor: '#FDE68A',
          botColor: '#F59E0B',
          depthColor: '#B45309',
          borderColor: '#D97706',
          borderWidth: 5,
          woodGrain: true,
          grainColor: 'rgba(146, 64, 14, 0.14)',
          sheenAlpha: 0.22
        });

        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            const cx = boardX + c * cellSize;
            const cy = boardY + r * cellSize;
            const isHover = !gameOver && turn === 1 && board[r][c] === 0 &&
              api.pointer.x >= cx && api.pointer.x < cx + cellSize &&
              api.pointer.y >= cy && api.pointer.y < cy + cellSize;
            const isLast = lastMove && lastMove[0] === r && lastMove[1] === c;
            const isWinCell = winLine && winLine.some(([wr, wc]) => wr === r && wc === c);

            let cellBg = '#FFFDF7';
            let borderCol = '#F59E0B';
            if (isWinCell) {
              cellBg = '#FEF08A';
              borderCol = '#22C55E';
            } else if (isHover) {
              cellBg = '#E0F2FE';
              borderCol = '#0EA5E9';
            } else if (isLast) {
              borderCol = '#FB923C';
            }

            // 棋格凹槽柔和陰影與立體磚面
            api.draw.roundRect(ctx, cx + 4, cy + 6, cellSize - 8, cellSize - 8, 16, 'rgba(120,53,15,0.14)');
            api.draw.roundRect(ctx, cx + 4, cy + 4, cellSize - 8, cellSize - 8, 16, cellBg, borderCol, isWinCell ? 4.5 : (isHover ? 4 : 3));
            VFX.drawCardTopSheen(ctx, cx + 5, cy + 5, cellSize - 10, cellSize - 10, 14);

            const midX = cx + cellSize / 2;
            const midY = cy + cellSize / 2;
            const radius = Math.max(8, cellSize * 0.36);

            // 勝利格子底部呼吸光暈
            if (isWinCell) {
              const wr = Math.max(1, cellSize * 0.44 * (0.94 + 0.08 * Math.sin(elapsed * 8)));
              const wg = ctx.createRadialGradient(midX, midY, 1, midX, midY, wr);
              wg.addColorStop(0, 'rgba(250,204,21,0.58)');
              wg.addColorStop(1, 'rgba(250,204,21,0)');
              ctx.save();
              ctx.fillStyle = wg;
              ctx.beginPath();
              ctx.arc(midX, midY, wr, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }

            if (board[r][c] === 1 || board[r][c] === 2) {
              const pa = placeAnim[r][c] || 0;
              const popScale = pa > 0 ? (1 + Math.sin(pa * Math.PI) * 0.24 - pa * 0.14) : 1;
              const winBob = isWinCell ? Math.sin(elapsed * 9 + r + c) * 3 : 0;
              ctx.save();
              ctx.translate(midX, midY + winBob);
              ctx.scale(popScale, popScale);
              if (board[r][c] === 1) {
                api.draw.glossyBall(ctx, 0, 0, radius, '#60A5FA', isLast ? '#FEF08A' : '#2563EB');
                api.draw.emoji(ctx, '🐶', 0, 0, cellSize * 0.52);
              } else {
                api.draw.glossyBall(ctx, 0, 0, radius, '#FDA4AF', isLast ? '#FEF08A' : '#E11D48');
                api.draw.emoji(ctx, '🐱', 0, 0, cellSize * 0.52);
              }
              ctx.restore();
              if (isLast && !winLine) {
                ctx.save();
                ctx.strokeStyle = board[r][c] === 1 ? '#38BDF8' : '#FB7185';
                ctx.globalAlpha = 0.5 + 0.35 * Math.sin(elapsed * 6);
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(midX, midY, Math.max(1, radius + 4), 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
              }
            } else if (isHover) {
              ctx.save();
              ctx.globalAlpha = 0.42 + 0.12 * Math.sin(elapsed * 7);
              api.draw.glossyBall(ctx, midX, midY, radius * 0.88, '#93C5FD', '#38BDF8');
              api.draw.emoji(ctx, '🐶', midX, midY, cellSize * 0.44);
              ctx.restore();
            }
          }
        }

        // 落子擴散光環波紋
        VFX.drawRipples(ctx, ripples);

        // 勝利電影級雙層霓虹能量光束＋流動星點
        if (winLine && winLine.length >= 2) {
          const [sr, sc] = winLine[0];
          const [er, ec] = winLine[winLine.length - 1];
          const x1 = boardX + (sc + 0.5) * cellSize;
          const y1 = boardY + (sr + 0.5) * cellSize;
          const x2 = boardX + (ec + 0.5) * cellSize;
          const y2 = boardY + (er + 0.5) * cellSize;
          const pWin = board[sr][sc] === 1;
          VFX.drawNeonBeam(ctx, x1, y1, x2, y2, elapsed, pWin ? '#22C55E' : '#F43F5E', pWin ? '#FACC15' : '#FB7185', 11);
        }
      });
    }
  });

  // ===========================================================================
  // 092 四子連珠重力棋
  // ===========================================================================
  registerGame({
    id: 'g092',
    num: 92,
    title: '四子連珠重力棋',
    category: 'board_sci',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'Connect Four 經典',
    icon: '🔴',
    bgmTrack: 7,
    rulesText: '點選藍色棋架任一直行，紅圓棋從頂端落下，橫、直、斜先連成 4 顆發光獲勝！',
    setup(api) {
      const lv = api.level;
      const COLS = 7;
      const ROWS = 6;
      const cell = 64;
      const boardW = COLS * cell; // 448
      const boardH = ROWS * cell; // 384
      const boardX = (api.W - boardW) / 2; // 176
      const boardY = 82;

      let board = Array.from({ length: ROWS }, () => Array(COLS).fill(0)); // 0:空, 1:紅棋玩家, 2:黃棋電腦
      let landSquash = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
      let ripples = [];
      let dropTrail = [];
      let turn = 1;
      let gameOver = false;
      let winCells = null;
      let dropping = null; // { col, targetRow, y, vy, player, bounced }
      let lastPlaced = null;
      let matchSeq = 0;

      function setupHotspots() {
        api.clearHotspots();
        for (let c = 0; c < COLS; c++) {
          api.addHotspot(
            `col_${c}`,
            boardX + c * cell,
            24,
            cell,
            boardH + 58,
            `投入第 ${c + 1} 行`,
            null,
            false
          );
        }
        api.addHotspot('c4_reset', 642, 405, 136, 46, '重新開始棋局', null, false);
      }

      function resetGame(msg, speakIt) {
        matchSeq++;
        board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
        landSquash = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
        ripples = [];
        dropTrail = [];
        turn = 1;
        gameOver = false;
        winCells = null;
        dropping = null;
        lastPlaced = null;
        safeIntensity(0.25);
        setupHotspots();
        api.setScore(`第 ${lv} 關`, '四子連珠獲勝');
        api.setPrompt(msg || '點擊任一直行投下紅圓棋，比電腦先連成 4 顆一直線！', speakIt);
      }

      function getDropRow(b, col) {
        for (let r = ROWS - 1; r >= 0; r--) {
          if (b[r][col] === 0) return r;
        }
        return -1;
      }

      function checkFour(b) {
        const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const p = b[r][c];
            if (!p) continue;
            for (const [dr, dc] of dirs) {
              const er = r + dr * 3;
              const ec = c + dc * 3;
              if (er < 0 || er >= ROWS || ec < 0 || ec >= COLS) continue;
              if (b[r + dr][c + dc] === p && b[r + dr * 2][c + dc * 2] === p && b[er][ec] === p) {
                return {
                  winner: p,
                  cells: [[r, c], [r + dr, c + dc], [r + dr * 2, c + dc * 2], [er, ec]]
                };
              }
            }
          }
        }
        let full = true;
        for (let c = 0; c < COLS; c++) {
          if (b[0][c] === 0) full = false;
        }
        return full ? { winner: 3, cells: null } : null;
      }

      function scoreWindow(w0, w1, w2, w3) {
        let ai = 0;
        let hu = 0;
        const arr = [w0, w1, w2, w3];
        for (let i = 0; i < 4; i++) {
          if (arr[i] === 2) ai++;
          else if (arr[i] === 1) hu++;
        }
        if (ai > 0 && hu > 0) return 0;
        if (ai === 4) return 10000;
        if (hu === 4) return -10000;
        if (ai === 3) return 45;
        if (ai === 2) return 9;
        if (hu === 3) return -52;
        if (hu === 2) return -10;
        return 0;
      }

      function evalBoard(b) {
        let sc = 0;
        // 中央行優勢
        for (let r = 0; r < ROWS; r++) {
          if (b[r][3] === 2) sc += 5;
          else if (b[r][3] === 1) sc -= 5;
        }
        // 橫向
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c <= COLS - 4; c++) {
            sc += scoreWindow(b[r][c], b[r][c + 1], b[r][c + 2], b[r][c + 3]);
          }
        }
        // 直向
        for (let c = 0; c < COLS; c++) {
          for (let r = 0; r <= ROWS - 4; r++) {
            sc += scoreWindow(b[r][c], b[r + 1][c], b[r + 2][c], b[r + 3][c]);
          }
        }
        // 斜向
        for (let r = 0; r <= ROWS - 4; r++) {
          for (let c = 0; c <= COLS - 4; c++) {
            sc += scoreWindow(b[r][c], b[r + 1][c + 1], b[r + 2][c + 2], b[r + 3][c + 3]);
            sc += scoreWindow(b[r + 3][c], b[r + 2][c + 1], b[r + 1][c + 2], b[r][c + 3]);
          }
        }
        return sc;
      }

      function minimax(b, depth, alpha, beta, maximizing) {
        const res = checkFour(b);
        if (res) {
          if (res.winner === 2) return 100000 + depth * 100;
          if (res.winner === 1) return -100000 - depth * 100;
          return 0;
        }
        if (depth === 0) return evalBoard(b);

        const order = [3, 2, 4, 1, 5, 0, 6];
        if (maximizing) {
          let best = -Infinity;
          for (const c of order) {
            const r = getDropRow(b, c);
            if (r < 0) continue;
            b[r][c] = 2;
            const val = minimax(b, depth - 1, alpha, beta, false);
            b[r][c] = 0;
            if (val > best) best = val;
            if (best > alpha) alpha = best;
            if (alpha >= beta) break;
          }
          return best;
        } else {
          let best = Infinity;
          for (const c of order) {
            const r = getDropRow(b, c);
            if (r < 0) continue;
            b[r][c] = 1;
            const val = minimax(b, depth - 1, alpha, beta, true);
            b[r][c] = 0;
            if (val < best) best = val;
            if (best < beta) beta = best;
            if (alpha >= beta) break;
          }
          return best;
        }
      }

      function chooseAICol() {
        const order = [3, 2, 4, 1, 5, 0, 6];
        const valid = order.filter(c => getDropRow(board, c) >= 0);
        if (!valid.length) return -1;

        // 一步獲勝檢查
        for (const c of valid) {
          const r = getDropRow(board, c);
          board[r][c] = 2;
          const win = checkFour(board);
          board[r][c] = 0;
          if (win && win.winner === 2) return c;
        }

        // 低關卡溫柔模式
        if (lv <= 2) {
          if (Math.random() < (lv === 1 ? 0.5 : 0.78)) {
            for (const c of valid) {
              const r = getDropRow(board, c);
              board[r][c] = 1;
              const win = checkFour(board);
              board[r][c] = 0;
              if (win && win.winner === 1) return c;
            }
          }
          return valid[Math.floor(Math.random() * Math.min(valid.length, 4))];
        }

        const depth = lv <= 4 ? 2 : (lv <= 7 ? 3 : 4);
        let bestScore = -Infinity;
        const scored = [];
        for (const c of valid) {
          const r = getDropRow(board, c);
          board[r][c] = 2;
          const sc = minimax(board, depth - 1, -Infinity, Infinity, false) + (Math.random() * (lv <= 6 ? 6 : 2));
          board[r][c] = 0;
          scored.push({ c, sc });
          if (sc > bestScore) bestScore = sc;
        }
        const topCandidates = scored.filter(it => it.sc >= bestScore - 3);
        return topCandidates[Math.floor(Math.random() * topCandidates.length)].c;
      }

      function startDrop(col, player) {
        const targetRow = getDropRow(board, col);
        if (targetRow < 0) {
          api.sfx('bounce');
          return false;
        }
        dropping = {
          col,
          targetRow,
          y: boardY - 34,
          targetY: boardY + (targetRow + 0.5) * cell,
          vy: 120,
          player,
          bounced: false
        };
        api.sfx('pop');
        return true;
      }

      function finishDrop() {
        const { col, targetRow, player } = dropping;
        board[targetRow][col] = player;
        landSquash[targetRow][col] = 1.0;
        lastPlaced = [targetRow, col];
        dropping = null;
        dropTrail = [];
        api.sfx('bounce');
        const ix = boardX + (col + 0.5) * cell;
        const iy = boardY + (targetRow + 0.5) * cell;
        const ringCol = player === 1 ? '#FB7185' : '#FDE047';
        VFX.spawnRipple(ripples, ix, iy, 56, ringCol, { color2: '#FFFFFF', dur: 0.52, lineW: 4.5 });
        api.particles(ix, iy, [ringCol, '#FFFFFF'], 9);
        safeShake(api, 1.8);

        const seq = matchSeq;
        const res = checkFour(board);
        if (res) {
          gameOver = true;
          if (res.winner === 1) {
            winCells = res.cells;
            api.sfx('correct');
            safeHitstop(api, 0.045);
            safeFlash(api, '#FEF08A', 0.25);
            safeShake(api, 5);
            safeIntensity(0.92);
            res.cells.forEach(([r, c]) => {
              const wx = boardX + (c + 0.5) * cell;
              const wy = boardY + (r + 0.5) * cell;
              api.particles(wx, wy, ['#EF4444', '#FDE047', '#FFFFFF'], 18);
              VFX.spawnRipple(ripples, wx, wy, 64, '#FDE047', { color2: '#FB7185', dur: 0.72, lineW: 5 });
            });
            api.popupText(400, 220, '🔴 四子連珠勝利！', '#DC2626');
            api.setTimeout(() => {
              if (seq !== matchSeq) return;
              api.winLevel(3, 150 + lv * 30, '太精彩了！四顆紅圓棋連成一線，成功戰勝電腦！');
            }, 900);
          } else if (res.winner === 2) {
            winCells = res.cells;
            api.sfx('wrong');
            safeShake(api, 3.6);
            safeFlash(api, '#FDE047', 0.16);
            res.cells.forEach(([r, c]) => {
              const wx = boardX + (c + 0.5) * cell;
              const wy = boardY + (r + 0.5) * cell;
              VFX.spawnRipple(ripples, wx, wy, 58, '#FACC15', { color2: '#FFFFFF', dur: 0.65, lineW: 4.5 });
            });
            api.popupText(400, 220, '⚡ 電腦黃棋連成四顆囉！', '#D97706');
            api.setTimeout(() => {
              if (seq !== matchSeq) return;
              api.loseLevel('黃棋搶先連成四顆囉！注意斜線方向的雙向連結，再試一次吧！');
            }, 950);
          } else {
            api.popupText(400, 220, '棋架滿了平手！再戰一局！', '#0284C7');
            api.speak('棋盤下滿平手囉！自動清空棋架，換你先攻！');
            api.setTimeout(() => {
              if (seq !== matchSeq) return;
              resetGame('平手加賽！先搶佔中間第 4 行會更容易連線喔！', false);
            }, 1100);
          }
          return;
        }

        if (player === 1) {
          turn = 2;
          api.setPrompt('輪到電腦投下黃圓棋…', false);
          api.setTimeout(() => {
            if (gameOver || seq !== matchSeq || turn !== 2 || dropping) return;
            const aiCol = chooseAICol();
            if (aiCol >= 0) startDrop(aiCol, 2);
          }, 360);
        } else {
          turn = 1;
          api.setPrompt('輪到你囉！點選任一直行落下紅圓棋！', false);
        }
      }

      api.onPointerDown((px, py) => {
        if (px >= 642 && px <= 778 && py >= 405 && py <= 451) {
          api.sfx('click');
          resetGame('已重新開局，請點選任一直行投下紅圓棋！', true);
          return;
        }
        if (gameOver || turn !== 1 || dropping) return;
        const col = Math.floor((px - boardX) / cell);
        if (col < 0 || col >= COLS) return;
        startDrop(col, 1);
      });

      api.onUpdate((dt) => {
        VFX.updateRipples(ripples, dt);
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (landSquash[r][c] > 0) {
              landSquash[r][c] = Math.max(0, landSquash[r][c] - dt * 4.5);
            }
          }
        }
        for (let i = dropTrail.length - 1; i >= 0; i--) {
          dropTrail[i].age += dt;
          if (dropTrail[i].age >= 0.22) dropTrail.splice(i, 1);
        }
        if (!dropping) return;
        dropping.vy += 1750 * dt;
        dropping.y += dropping.vy * dt;
        dropTrail.push({
          x: boardX + (dropping.col + 0.5) * cell,
          y: dropping.y,
          color: dropping.player === 1 ? '#FB7185' : '#FDE047',
          age: 0
        });
        if (dropTrail.length > 10) dropTrail.shift();

        if (dropping.y >= dropping.targetY) {
          if (!dropping.bounced && dropping.vy > 260) {
            dropping.y = dropping.targetY;
            dropping.vy = -dropping.vy * 0.28;
            dropping.bounced = true;
            api.sfx('click');
            const hx = boardX + (dropping.col + 0.5) * cell;
            const hy = dropping.targetY;
            VFX.spawnRipple(ripples, hx, hy, 44, dropping.player === 1 ? '#FCA5A5' : '#FEF08A', { color2: '#FFFFFF', dur: 0.36, lineW: 3.5 });
            safeShake(api, 2.2);
          } else {
            dropping.y = dropping.targetY;
            finishDrop();
          }
        }
      });

      resetGame(null, true);

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'sunny', elapsed);

        // 左側紅方資訊卡
        const p1Active = turn === 1 && !gameOver;
        VFX.drawCardAura(ctx, 18, 108, 142, 195, 22, '#EF4444', p1Active, elapsed);
        api.draw.roundRect(ctx, 18, 108, 142, 195, 22, '#FFFFFF', p1Active ? '#EF4444' : '#CBD5E1', p1Active ? 5 : 3);
        VFX.drawCardTopSheen(ctx, 18, 108, 142, 195, 22);
        api.draw.glossyBall(ctx, 89, 168, 30, '#EF4444', '#FFFFFF');
        api.draw.text(ctx, '玩家紅棋', 89, 222, 20, '#991B1B');
        api.draw.pillButton(ctx, 30, 248, 118, 36, p1Active ? '請投棋！' : '等待中', p1Active ? '#EF4444' : '#94A3B8', '#FFFFFF', false);

        // 右側黃方資訊卡
        const p2Active = turn === 2 && !gameOver;
        VFX.drawCardAura(ctx, 640, 108, 142, 195, 22, '#EAB308', p2Active, elapsed);
        api.draw.roundRect(ctx, 640, 108, 142, 195, 22, '#FFFFFF', p2Active ? '#EAB308' : '#CBD5E1', p2Active ? 5 : 3);
        VFX.drawCardTopSheen(ctx, 640, 108, 142, 195, 22);
        api.draw.glossyBall(ctx, 711, 168, 30, '#FACC15', '#FFFFFF');
        api.draw.text(ctx, `電腦 Lv.${lv}`, 711, 222, 20, '#854D0E');
        api.draw.pillButton(ctx, 652, 248, 118, 36, p2Active ? '思考中…' : '待命中', p2Active ? '#EAB308' : '#94A3B8', '#FFFFFF', false);

        api.draw.pillButton(ctx, 642, 405, 136, 46, '🔄 重新開局', '#3B82F6', '#FFFFFF', false);

        // 頂部滑鼠預覽紅棋與呼吸瞄準光柱
        const hoverCol = Math.floor((api.pointer.x - boardX) / cell);
        const canDropHover = !gameOver && turn === 1 && !dropping && hoverCol >= 0 && hoverCol < COLS && getDropRow(board, hoverCol) >= 0;
        if (canDropHover) {
          const hx = boardX + (hoverCol + 0.5) * cell;
          const hy = 46 + Math.sin(elapsed * 7) * 5;
          // 柔和發光落子光環
          const hg = ctx.createRadialGradient(hx, hy, 4, hx, hy, 34);
          hg.addColorStop(0, 'rgba(254,202,202,0.55)');
          hg.addColorStop(1, 'rgba(239,68,68,0)');
          ctx.save();
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.arc(hx, hy, 34, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          api.draw.glossyBall(ctx, hx, hy, 24, '#EF4444', '#FFFFFF');
          api.draw.text(ctx, '▼', hx, hy + 30, 16, '#DC2626', 'center', '#FFFFFF', 3);
        }

        // 正在落下的動態棋子與高速光尾
        if (dropTrail.length) {
          ctx.save();
          dropTrail.forEach(tr => {
            const alpha = Math.max(0, 1 - tr.age / 0.22) * 0.42;
            const trR = Math.max(2, 22 * (1 - tr.age / 0.25));
            ctx.globalAlpha = alpha;
            ctx.fillStyle = tr.color;
            ctx.beginPath();
            ctx.arc(tr.x, tr.y, trR, 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.restore();
        }
        if (dropping) {
          const dx = boardX + (dropping.col + 0.5) * cell;
          const colHex = dropping.player === 1 ? '#EF4444' : '#FACC15';
          api.draw.glossyBall(ctx, dx, dropping.y, 25, colHex, '#FFFFFF');
        }

        // 藍色立體拋光棋架底座與斜射反光主體
        api.draw.roundRect(ctx, boardX - 20, boardY + boardH + 2, boardW + 40, 22, 11, 'rgba(15,23,42,0.28)');
        api.draw.roundRect(ctx, boardX - 18, boardY + boardH - 4, boardW + 36, 22, 11, '#1E3A8A', '#172554', 3);
        VFX.drawBoardSurface(ctx, boardX - 10, boardY - 10, boardW + 20, boardH + 18, 20, elapsed, {
          topColor: '#3B82F6',
          midColor: '#2563EB',
          botColor: '#1E40AF',
          depthColor: '#172554',
          borderColor: '#93C5FD',
          borderWidth: 4.5,
          woodGrain: false,
          sheenAlpha: 0.24
        });

        // 滑鼠懸停直行微光指引光柱
        if (canDropHover) {
          ctx.save();
          const colGrad = ctx.createLinearGradient(0, boardY, 0, boardY + boardH);
          colGrad.addColorStop(0, 'rgba(255,255,255,0.22)');
          colGrad.addColorStop(1, 'rgba(186,230,253,0.06)');
          ctx.fillStyle = colGrad;
          ctx.fillRect(boardX + hoverCol * cell + 4, boardY - 4, cell - 8, boardH + 8);
          ctx.restore();
        }

        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const cx = boardX + (c + 0.5) * cell;
            const cy = boardY + (r + 0.5) * cell;
            const v = board[r][c];
            const isWin = winCells && winCells.some(([wr, wc]) => wr === r && wc === c);
            const isLast = lastPlaced && lastPlaced[0] === r && lastPlaced[1] === c;

            // 立體圓孔凹槽內陰影與底緣亮邊高光
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx, cy, 26, 0, Math.PI * 2);
            ctx.fillStyle = v === 0 ? '#E0F2FE' : '#1E3A8A';
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = isWin ? '#4ADE80' : '#1E40AF';
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cx, cy, 26, 0.15 * Math.PI, 0.85 * Math.PI);
            ctx.strokeStyle = 'rgba(191,219,254,0.48)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();

            if (v === 1 || v === 2) {
              const sq = landSquash[r][c] || 0;
              const sx = 1 + Math.sin(sq * Math.PI * 2) * sq * 0.14;
              const sy = 1 - Math.sin(sq * Math.PI * 2) * sq * 0.14;
              const colorHex = v === 1 ? '#EF4444' : '#FACC15';
              ctx.save();
              ctx.translate(cx, cy);
              ctx.scale(sx, sy);
              api.draw.glossyBall(ctx, 0, 0, 25, colorHex, isWin ? '#FFFFFF' : (v === 1 ? '#B91C1C' : '#CA8A04'));
              // 質感浮雕內圈
              ctx.beginPath();
              ctx.arc(0, 0, 19, 0, Math.PI * 2);
              ctx.strokeStyle = 'rgba(255,255,255,0.34)';
              ctx.lineWidth = 2;
              ctx.stroke();
              if (isWin) {
                api.draw.star(ctx, 0, 0, 13, 6, 5, '#FFFFFF');
              } else {
                api.draw.cuteFace(ctx, 0, 1, 16, 'happy');
                if (isLast) {
                  ctx.beginPath();
                  ctx.arc(0, -15, 3.8, 0, Math.PI * 2);
                  ctx.fillStyle = '#FFFFFF';
                  ctx.fill();
                }
              }
              ctx.restore();
            } else if (canDropHover && hoverCol === c && getDropRow(board, c) === r) {
              ctx.save();
              ctx.globalAlpha = 0.36 + 0.14 * Math.sin(elapsed * 7);
              api.draw.glossyBall(ctx, cx, cy, 24, '#EF4444');
              ctx.beginPath();
              ctx.arc(cx, cy, 25, 0, Math.PI * 2);
              ctx.strokeStyle = '#FEF08A';
              ctx.lineWidth = 2.5;
              ctx.stroke();
              ctx.restore();
            }
          }
        }

        // 落子撞擊光波波紋
        VFX.drawRipples(ctx, ripples);

        // 勝利電影級雙層霓虹能量光束＋流動星點
        if (winCells && winCells.length === 4) {
          const [sr, sc] = winCells[0];
          const [er, ec] = winCells[3];
          const pWin = board[sr][sc] === 1;
          VFX.drawNeonBeam(
            ctx,
            boardX + (sc + 0.5) * cell,
            boardY + (sr + 0.5) * cell,
            boardX + (ec + 0.5) * cell,
            boardY + (er + 0.5) * cell,
            elapsed,
            pWin ? '#FB7185' : '#FACC15',
            '#FEF08A',
            10
          );
        }
      });
    }
  });

  // ===========================================================================
  // 093 五子棋小大師
  // ===========================================================================
  registerGame({
    id: 'g093',
    num: 93,
    title: '五子棋小大師',
    category: 'board_sci',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: '經典策略棋王',
    icon: '⚫',
    bgmTrack: 1,
    rulesText: '11×11 木紋五子棋盤，玩家執黑子先下！白棋連成活三或衝四時會閃黃框提醒防守喔！',
    setup(api) {
      const lv = api.level;
      const SIZE = 11;
      const STEP = 38;
      const gridSpan = (SIZE - 1) * STEP; // 380
      const gridX = (api.W - gridSpan) / 2; // 210
      const gridY = 66;

      let board = Array.from({ length: SIZE }, () => Array(SIZE).fill(0)); // 0:空, 1:黑子玩家, 2:白子AI
      let placeAnim = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
      let ripples = [];
      let turn = 1;
      let gameOver = false;
      let winCells = null;
      let lastMove = null;
      let dangerSpots = []; // 白棋活三或衝四的閃黃框提醒座標
      let matchSeq = 0;

      function syncHotspots() {
        api.clearHotspots();
        api.addHotspot('gomoku_board', gridX - 20, gridY - 20, gridSpan + 40, gridSpan + 40, '五子棋盤交叉點', null, false);
        api.addHotspot('gomoku_reset', 632, 405, 144, 46, '重新開始五子棋', null, false);
      }

      function resetGame(msg, speakIt) {
        matchSeq++;
        board = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
        placeAnim = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
        ripples = [];
        turn = 1;
        gameOver = false;
        winCells = null;
        lastMove = null;
        dangerSpots = [];
        safeIntensity(0.25);
        syncHotspots();
        api.setScore(`第 ${lv} 關`, '五子連珠獲勝');
        api.setPrompt(msg || '執黑子先手！點擊木棋盤交叉點，橫、直、斜先連成 5 顆黑棋過關！', speakIt);
      }

      function checkFive(b) {
        const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            const p = b[r][c];
            if (!p) continue;
            for (const [dr, dc] of dirs) {
              const er = r + dr * 4;
              const ec = c + dc * 4;
              if (er < 0 || er >= SIZE || ec < 0 || ec >= SIZE) continue;
              const cells = [[r, c]];
              let ok = true;
              for (let k = 1; k < 5; k++) {
                if (b[r + dr * k][c + dc * k] !== p) {
                  ok = false;
                  break;
                }
                cells.push([r + dr * k, c + dc * k]);
              }
              if (ok) return { winner: p, cells };
            }
          }
        }
        let full = true;
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            if (b[r][c] === 0) full = false;
          }
        }
        return full ? { winner: 3, cells: null } : null;
      }

      // 評估某個顏色在 (r, c) 落子後的單點連子威力
      function evalPointForColor(b, r, c, color) {
        const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
        let total = 0;
        for (const [dr, dc] of dirs) {
          let count = 1;
          let openEnds = 0;

          let k = 1;
          while (r + dr * k >= 0 && r + dr * k < SIZE && c + dc * k >= 0 && c + dc * k < SIZE && b[r + dr * k][c + dc * k] === color) {
            count++;
            k++;
          }
          if (r + dr * k >= 0 && r + dr * k < SIZE && c + dc * k >= 0 && c + dc * k < SIZE && b[r + dr * k][c + dc * k] === 0) {
            openEnds++;
          }

          let m = 1;
          while (r - dr * m >= 0 && r - dr * m < SIZE && c - dc * m >= 0 && c - dc * m < SIZE && b[r - dr * m][c - dc * m] === color) {
            count++;
            m++;
          }
          if (r - dr * m >= 0 && r - dr * m < SIZE && c - dc * m >= 0 && c - dc * m < SIZE && b[r - dr * m][c - dc * m] === 0) {
            openEnds++;
          }

          if (count >= 5) total += 100000;
          else if (count === 4 && openEnds === 2) total += 18000;
          else if (count === 4 && openEnds === 1) total += 4200;
          else if (count === 3 && openEnds === 2) total += 2600;
          else if (count === 3 && openEnds === 1) total += 420;
          else if (count === 2 && openEnds === 2) total += 260;
          else if (count === 2 && openEnds === 1) total += 55;
          else if (openEnds === 2) total += 12;
        }
        return total;
      }

      // 偵測白棋目前盤面是否形成「活三」或「衝四」，回傳需要閃黃框提醒的防守交叉點
      function computeWhiteDangerSpots() {
        const spots = [];
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            if (board[r][c] !== 0) continue;
            const threat = evalPointForColor(board, r, c, 2);
            // threat >= 18000 代表白棋下這格會變活四（即目前白棋已有活三！）或 >= 100000 直接成五（目前已有四子！）
            if (threat >= 18000) {
              spots.push({ r, c, urgent: threat >= 100000 });
            }
          }
        }
        return spots;
      }

      function pickAIMove() {
        const candidates = [];
        let hasStone = false;
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            if (board[r][c] !== 0) {
              hasStone = true;
              continue;
            }
            // 只考慮距離既有棋子 2 格內的空位以提升效率與棋感
            let near = false;
            for (let nr = Math.max(0, r - 2); nr <= Math.min(SIZE - 1, r + 2) && !near; nr++) {
              for (let nc = Math.max(0, c - 2); nc <= Math.min(SIZE - 1, c + 2); nc++) {
                if (board[nr][nc] !== 0) { near = true; break; }
              }
            }
            if (near) candidates.push([r, c]);
          }
        }
        if (!hasStone) return [5, 5];
        if (!candidates.length) return [5, 5];

        // 隨關卡調整 AI 敏銳度
        const defenseWeight = lv <= 2 ? 0.72 : (lv <= 5 ? 0.95 : 1.08);
        const attackWeight = 0.7 + lv * 0.05;
        const noise = lv <= 3 ? 280 : (lv <= 6 ? 90 : 22);

        let best = candidates[0];
        let bestSc = -1;
        for (const [r, c] of candidates) {
          const atk = evalPointForColor(board, r, c, 2);
          const def = evalPointForColor(board, r, c, 1);

          // 必勝與必擋優先
          let sc = atk * attackWeight + def * defenseWeight;
          if (atk >= 100000) sc = 900000;
          else if (def >= 100000 && (lv >= 2 || Math.random() < 0.75)) sc = 800000;
          else if (atk >= 18000 && lv >= 4) sc += 30000;
          else if (def >= 18000 && (lv >= 3 || Math.random() < 0.65)) sc += 26000;

          const centerDist = Math.abs(r - 5) + Math.abs(c - 5);
          sc += Math.max(0, 18 - centerDist * 2) + Math.random() * noise;
          if (sc > bestSc) {
            bestSc = sc;
            best = [r, c];
          }
        }
        return best;
      }

      api.onPointerDown((px, py) => {
        if (px >= 632 && px <= 776 && py >= 405 && py <= 451) {
          api.sfx('click');
          resetGame('已重新開局，請在交叉點落下黑棋！', true);
          return;
        }
        if (gameOver || turn !== 1) return;
        const c = Math.round((px - gridX) / STEP);
        const r = Math.round((py - gridY) / STEP);
        if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return;
        const exactX = gridX + c * STEP;
        const exactY = gridY + r * STEP;
        if (Math.hypot(px - exactX, py - exactY) > STEP * 0.65) return;
        if (board[r][c] !== 0) {
          api.sfx('bounce');
          return;
        }

        board[r][c] = 1;
        placeAnim[r][c] = 1.0;
        lastMove = [r, c];
        dangerSpots = [];
        api.sfx('pop');
        safeShake(api, 1.5);
        VFX.spawnRipple(ripples, exactX, exactY, 34, '#38BDF8', { color2: '#FDE047', dur: 0.45, lineW: 3.4 });
        api.particles(exactX, exactY, ['#38BDF8', '#E2E8F0'], 6);

        const seq = matchSeq;
        const res1 = checkFive(board);
        if (res1) {
          gameOver = true;
          if (res1.winner === 1) {
            winCells = res1.cells;
            api.sfx('correct');
            safeHitstop(api, 0.05);
            safeFlash(api, '#FEF08A', 0.26);
            safeShake(api, 5);
            safeIntensity(0.95);
            res1.cells.forEach(([wr, wc]) => {
              const wx = gridX + wc * STEP;
              const wy = gridY + wr * STEP;
              api.particles(wx, wy, ['#FACC15', '#4ADE80', '#FFFFFF'], 16);
              VFX.spawnRipple(ripples, wx, wy, 48, '#FACC15', { color2: '#22C55E', dur: 0.72, lineW: 4.5 });
            });
            api.popupText(400, 230, '⚫ 五子連珠！小大師獲勝！', '#16A34A');
            api.setTimeout(() => {
              if (seq !== matchSeq) return;
              api.winLevel(3, 180 + lv * 35, '恭喜五子棋小大師！黑棋漂亮連成五子過關！');
            }, 900);
          } else {
            api.setTimeout(() => {
              if (seq !== matchSeq) return;
              resetGame('平手滿盤！自動重開新局，繼續挑戰！', true);
            }, 900);
          }
          return;
        }

        turn = 2;
        api.setPrompt('白棋大師思考中…', false);

        api.setTimeout(() => {
          if (gameOver || seq !== matchSeq || turn !== 2) return;
          const [ar, ac] = pickAIMove();
          board[ar][ac] = 2;
          placeAnim[ar][ac] = 1.0;
          lastMove = [ar, ac];
          const ax = gridX + ac * STEP;
          const ay = gridY + ar * STEP;
          api.sfx('click');
          safeShake(api, 1.3);
          VFX.spawnRipple(ripples, ax, ay, 32, '#F8FAFC', { color2: '#FB7185', dur: 0.44, lineW: 3.2 });

          const res2 = checkFive(board);
          if (res2) {
            gameOver = true;
            if (res2.winner === 2) {
              winCells = res2.cells;
              api.sfx('wrong');
              safeShake(api, 3.8);
              safeFlash(api, '#FDA4AF', 0.16);
              res2.cells.forEach(([wr, wc]) => {
                VFX.spawnRipple(ripples, gridX + wc * STEP, gridY + wr * STEP, 44, '#FB7185', { color2: '#FFFFFF', dur: 0.65, lineW: 4 });
              });
              api.popupText(400, 230, '⚪ 白棋連成五顆囉！', '#E11D48');
              api.setTimeout(() => {
                if (seq !== matchSeq) return;
                api.loseLevel('白棋連成五子囉！下次看到閃黃框提醒時記得先堵住它喔！');
              }, 950);
            } else {
              api.setTimeout(() => {
                if (seq !== matchSeq) return;
                resetGame('平手滿盤！自動重開新局！', true);
              }, 900);
            }
            return;
          }

          turn = 1;
          dangerSpots = computeWhiteDangerSpots();
          if (dangerSpots.length > 0) {
            api.sfx('bounce');
            safeIntensity(0.65);
            api.setPrompt('⚠️ 小心！白棋連成危險活三／衝四了，快看閃黃框的位置擋住它！', true);
          } else {
            api.setPrompt('輪到黑棋落子！試著同時往兩個方向造出活三吧！', false);
          }
        }, 380);
      });

      api.onUpdate((dt) => {
        VFX.updateRipples(ripples, dt);
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            if (placeAnim[r][c] > 0) {
              placeAnim[r][c] = Math.max(0, placeAnim[r][c] - dt * 4.5);
            }
          }
        }
      });

      resetGame(null, true);

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'wood', elapsed);

        // 左側黑子面板
        const p1Active = turn === 1 && !gameOver;
        VFX.drawCardAura(ctx, 18, 86, 154, 215, 22, '#0F172A', p1Active, elapsed);
        api.draw.roundRect(ctx, 18, 86, 154, 215, 22, '#FFFFFF', p1Active ? '#1E293B' : '#CBD5E1', p1Active ? 5 : 3);
        VFX.drawCardTopSheen(ctx, 18, 86, 154, 215, 22);
        api.draw.glossyBall(ctx, 95, 148, 28, '#1E293B', '#64748B');
        api.draw.text(ctx, '玩家：黑子', 95, 202, 20, '#0F172A');
        api.draw.pillButton(ctx, 32, 232, 126, 38, p1Active ? '輪到你下' : '等待中', p1Active ? '#0F172A' : '#94A3B8', '#FFFFFF', false);

        if (dangerSpots.length > 0 && !gameOver) {
          VFX.drawCardAura(ctx, 18, 322, 154, 96, 18, '#F59E0B', true, elapsed);
          api.draw.roundRect(ctx, 18, 322, 154, 96, 18, '#FEF08A', '#F59E0B', 4);
          api.draw.text(ctx, '🛡️ 防守提示', 95, 352, 19, '#B45309');
          api.draw.text(ctx, '請留意閃黃框！', 95, 386, 17, '#92400E');
        }

        // 右側白子面板
        const p2Active = turn === 2 && !gameOver;
        VFX.drawCardAura(ctx, 628, 86, 154, 215, 22, '#0284C7', p2Active, elapsed);
        api.draw.roundRect(ctx, 628, 86, 154, 215, 22, '#FFFFFF', p2Active ? '#0284C7' : '#CBD5E1', p2Active ? 5 : 3);
        VFX.drawCardTopSheen(ctx, 628, 86, 154, 215, 22);
        api.draw.glossyBall(ctx, 705, 148, 28, '#F8FAFC', '#94A3B8');
        api.draw.text(ctx, `白棋 Lv.${lv}`, 705, 202, 20, '#334155');
        api.draw.pillButton(ctx, 642, 232, 126, 38, p2Active ? '思考中…' : '觀察棋局', p2Active ? '#0284C7' : '#94A3B8', '#FFFFFF', false);

        api.draw.pillButton(ctx, 632, 405, 144, 46, '🔄 重新對局', '#D97706', '#FFFFFF', false);

        // 精緻立體榧木紋五子棋盤（外框底座＋拋光木紋面＋斜射反光與邊緣高光）
        VFX.drawBoardSurface(ctx, gridX - 24, gridY - 24, gridSpan + 48, gridSpan + 48, 18, elapsed, {
          topColor: '#F59E0B',
          midColor: '#D97706',
          botColor: '#B45309',
          depthColor: '#78350F',
          borderColor: '#92400E',
          borderWidth: 5,
          woodGrain: true,
          grainColor: 'rgba(120, 53, 15, 0.2)',
          sheenAlpha: 0.14
        });
        VFX.drawBoardSurface(ctx, gridX - 16, gridY - 16, gridSpan + 32, gridSpan + 32, 12, elapsed, {
          topColor: '#FEF3C7',
          midColor: '#FDE68A',
          botColor: '#FCD34D',
          borderColor: 'rgba(146, 64, 14, 0.45)',
          borderWidth: 2,
          woodGrain: true,
          grainLines: 20,
          grainColor: 'rgba(146, 64, 14, 0.13)',
          sheenAlpha: 0.24
        });

        // 雕刻格線與古銅星位點
        ctx.save();
        for (let i = 0; i < SIZE; i++) {
          ctx.strokeStyle = 'rgba(255,255,255,0.28)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(gridX, gridY + i * STEP + 1);
          ctx.lineTo(gridX + gridSpan, gridY + i * STEP + 1);
          ctx.moveTo(gridX + i * STEP + 1, gridY);
          ctx.lineTo(gridX + i * STEP + 1, gridY + gridSpan);
          ctx.stroke();

          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(gridX, gridY + i * STEP);
          ctx.lineTo(gridX + gridSpan, gridY + i * STEP);
          ctx.moveTo(gridX + i * STEP, gridY);
          ctx.lineTo(gridX + i * STEP, gridY + gridSpan);
          ctx.stroke();
        }
        // 星位點（微金鑲嵌質感）
        const stars = [[2, 2], [2, 8], [5, 5], [8, 2], [8, 8]];
        stars.forEach(([sr, sc]) => {
          const stX = gridX + sc * STEP;
          const stY = gridY + sr * STEP;
          ctx.fillStyle = '#78350F';
          ctx.beginPath();
          ctx.arc(stX, stY, 4.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(254, 240, 138, 0.65)';
          ctx.beginPath();
          ctx.arc(stX - 1.2, stY - 1.2, 1.5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();

        // 滑鼠瞄準預覽黑棋與十字微光瞄準框
        const hc = Math.round((api.pointer.x - gridX) / STEP);
        const hr = Math.round((api.pointer.y - gridY) / STEP);
        if (!gameOver && turn === 1 && hr >= 0 && hr < SIZE && hc >= 0 && hc < SIZE && board[hr][hc] === 0) {
          const hx = gridX + hc * STEP;
          const hy = gridY + hr * STEP;
          if (Math.hypot(api.pointer.x - hx, api.pointer.y - hy) <= STEP * 0.58) {
            ctx.save();
            ctx.strokeStyle = 'rgba(14, 165, 233, 0.72)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(hx, hy, 18 + Math.sin(elapsed * 7) * 1.5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 0.4;
            api.draw.glossyBall(ctx, hx, hy, 15, '#0F172A');
            ctx.restore();
          }
        }

        // 閃爍黃框與脈動雷達環防守提醒
        if (!gameOver && dangerSpots.length > 0) {
          const pulse = 0.55 + 0.45 * Math.abs(Math.sin(elapsed * 7));
          dangerSpots.forEach(sp => {
            const sx = gridX + sp.c * STEP;
            const sy = gridY + sp.r * STEP;
            const radarR = Math.max(4, 14 + ((elapsed * 22) % 14));
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - (radarR - 14) / 14) * 0.75;
            ctx.strokeStyle = sp.urgent ? '#EF4444' : '#F59E0B';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(sx, sy, radarR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = pulse;
            api.draw.roundRect(ctx, sx - 17, sy - 17, 34, 34, 8, 'rgba(250,204,21,0.36)', sp.urgent ? '#EF4444' : '#F59E0B', 4);
            ctx.restore();
          });
        }

        // 繪製立體曜石黑子與貝殼白子
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            const v = board[r][c];
            if (!v) continue;
            const sx = gridX + c * STEP;
            const sy = gridY + r * STEP;
            const isWin = winCells && winCells.some(([wr, wc]) => wr === r && wc === c);
            const isLast = lastMove && lastMove[0] === r && lastMove[1] === c;
            const pa = placeAnim[r][c] || 0;
            const popS = pa > 0 ? (1 + Math.sin(pa * Math.PI) * 0.22 - pa * 0.1) : 1;

            ctx.save();
            ctx.translate(sx, sy);
            ctx.scale(popS, popS);
            if (v === 1) {
              api.draw.glossyBall(ctx, 0, 0, 16, '#1E293B', isWin ? '#4ADE80' : '#0F172A');
              // 黑曜石微藍反光邊緣
              ctx.beginPath();
              ctx.arc(0, 0, 13.5, 0.25 * Math.PI, 0.85 * Math.PI);
              ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
              ctx.lineWidth = 1.6;
              ctx.stroke();
            } else {
              api.draw.glossyBall(ctx, 0, 0, 16, '#F8FAFC', isWin ? '#FB7185' : '#94A3B8');
              ctx.beginPath();
              ctx.arc(0, 0, 13.5, 0.2 * Math.PI, 0.8 * Math.PI);
              ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
              ctx.lineWidth = 1.5;
              ctx.stroke();
            }

            if (isLast && !isWin) {
              ctx.beginPath();
              ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
              ctx.fillStyle = v === 1 ? '#38BDF8' : '#EF4444';
              ctx.fill();
              ctx.beginPath();
              ctx.arc(0, 0, 7.5 + Math.sin(elapsed * 6) * 1.2, 0, Math.PI * 2);
              ctx.strokeStyle = v === 1 ? 'rgba(56,189,248,0.65)' : 'rgba(239,68,68,0.65)';
              ctx.lineWidth = 1.8;
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        // 落子擴散光環波紋
        VFX.drawRipples(ctx, ripples);

        // 五連勝利電影級雙層霓虹能量光束＋流動星點
        if (winCells && winCells.length === 5) {
          const [sr, sc] = winCells[0];
          const [er, ec] = winCells[4];
          const pWin = board[sr][sc] === 1;
          VFX.drawNeonBeam(
            ctx,
            gridX + sc * STEP,
            gridY + sr * STEP,
            gridX + ec * STEP,
            gridY + er * STEP,
            elapsed,
            pWin ? '#22C55E' : '#F43F5E',
            '#FACC15',
            9
          );
        }
      });
    }
  });

  // ===========================================================================
  // 094 動物黑白翻翻棋
  // ===========================================================================
  registerGame({
    id: 'g094',
    num: 94,
    title: '動物黑白翻翻棋',
    category: 'board_sci',
    ages: ['9-10', '11-12'],
    ageLabel: '國小 3–6年級',
    sourceTag: 'Othello 黑白棋',
    icon: '🐼',
    bgmTrack: 8,
    rulesText: '點擊標示小綠點的合法位置放下熊貓棋，把夾住的對手棋子全部翻過來，終局棋數多就贏！',
    setup(api) {
      const lv = api.level;
      const N = lv <= 4 ? 6 : 8; // 前 4 關 6x6 快速局，後 6 關 8x8 標準局
      const boardPx = 408;
      const cell = boardPx / N;
      const boardX = (api.W - boardPx) / 2; // 196
      const boardY = 58;

      let board = [];
      let flipTimer = []; // 翻轉動畫計時（可大於 1 形成波浪延遲）
      let placeAnim = [];
      let ripples = [];
      let lastMove = null;
      let winSide = 0;
      let turn = 1; // 1: 熊貓黑棋(玩家), 2: 白兔白棋(電腦)
      let validMoves = [];
      let gameOver = false;
      let matchSeq = 0;

      const DIRS = [
        [-1, -1], [-1, 0], [-1, 1],
        [0, -1],           [0, 1],
        [1, -1],  [1, 0],  [1, 1]
      ];

      function getFlips(b, r, c, color) {
        if (b[r][c] !== 0) return [];
        const opp = color === 1 ? 2 : 1;
        const all = [];
        for (const [dr, dc] of DIRS) {
          const line = [];
          let nr = r + dr;
          let nc = c + dc;
          while (nr >= 0 && nr < N && nc >= 0 && nc < N && b[nr][nc] === opp) {
            line.push([nr, nc]);
            nr += dr;
            nc += dc;
          }
          if (line.length > 0 && nr >= 0 && nr < N && nc >= 0 && nc < N && b[nr][nc] === color) {
            for (const pt of line) all.push(pt);
          }
        }
        return all;
      }

      function computeValidMoves(b, color) {
        const list = [];
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            const flips = getFlips(b, r, c, color);
            if (flips.length > 0) list.push({ r, c, flips });
          }
        }
        return list;
      }

      function countPieces() {
        let p1 = 0;
        let p2 = 0;
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            if (board[r][c] === 1) p1++;
            else if (board[r][c] === 2) p2++;
          }
        }
        return { p1, p2 };
      }

      function syncHotspots() {
        api.clearHotspots();
        validMoves.forEach(m => {
          api.addHotspot(
            `othello_${m.r}_${m.c}`,
            boardX + m.c * cell,
            boardY + m.r * cell,
            cell,
            cell,
            `可翻轉 ${m.flips.length} 顆棋子`,
            null,
            false
          );
        });
        api.addHotspot('othello_reset', 626, 405, 152, 46, '重新開始翻翻棋', null, false);
      }

      function resetGame(msg, speakIt) {
        matchSeq++;
        board = Array.from({ length: N }, () => Array(N).fill(0));
        flipTimer = Array.from({ length: N }, () => Array(N).fill(0));
        placeAnim = Array.from({ length: N }, () => Array(N).fill(0));
        ripples = [];
        lastMove = null;
        winSide = 0;
        const mid = N / 2;
        board[mid - 1][mid - 1] = 2;
        board[mid][mid] = 2;
        board[mid - 1][mid] = 1;
        board[mid][mid - 1] = 1;
        turn = 1;
        gameOver = false;
        safeIntensity(0.25);
        validMoves = computeValidMoves(board, 1);
        syncHotspots();
        const cnt = countPieces();
        api.setScore(`🐼 ${cnt.p1} : ${cnt.p2} 🐰`, `${N}×${N} 棋盤`);
        api.setPrompt(msg || `第 ${lv} 關（${N}×${N}）：點擊閃動小綠點放下熊貓棋，搶佔四個角落最有利喔！`, speakIt);
      }

      function finishMatch() {
        gameOver = true;
        const seq = matchSeq;
        const { p1, p2 } = countPieces();
        api.setScore(`🐼 ${p1} : ${p2} 🐰`, '終局結算');
        if (p1 > p2) {
          winSide = 1;
          api.sfx('correct');
          safeHitstop(api, 0.04);
          safeFlash(api, '#FEF08A', 0.24);
          safeShake(api, 4.5);
          safeIntensity(0.95);
          VFX.spawnRipple(ripples, boardX + boardPx / 2, boardY + boardPx / 2, boardPx * 0.65, '#4ADE80', { color2: '#FACC15', dur: 0.85, lineW: 6 });
          api.popupText(400, 235, `🐼 熊貓棋 ${p1} 比 ${p2} 獲勝！`, '#16A34A');
          api.setTimeout(() => {
            if (seq !== matchSeq) return;
            api.winLevel(3, p1 * 15 + lv * 20, `太厲害了！熊貓棋以 ${p1} 比 ${p2} 贏得黑白翻翻棋勝利！`);
          }, 950);
        } else if (p1 === p2) {
          api.sfx('bounce');
          api.popupText(400, 235, `🤝 ${p1} 比 ${p2} 平手！再戰一局！`, '#0284C7');
          api.speak('雙方棋數一樣平手囉！自動重開一局，試著搶下四個角落贏過對手吧！');
          api.setTimeout(() => {
            if (seq !== matchSeq) return;
            resetGame('平手加賽！先搶下棋盤四個角落的熊貓棋就不會被翻走喔！', false);
          }, 1300);
        } else {
          winSide = 2;
          api.sfx('wrong');
          safeShake(api, 3.0);
          safeFlash(api, '#FBCFE8', 0.16);
          api.popupText(400, 235, `🐰 對手 ${p2} 比 ${p1} 領先`, '#E11D48');
          api.setTimeout(() => {
            if (seq !== matchSeq) return;
            api.loseLevel(`這次對手有 ${p2} 顆，我們有 ${p1} 顆。秘訣：優先搶佔四個角落與邊緣，再試一次吧！`);
          }, 1050);
        }
      }

      function pickOthelloAIMove(moves) {
        if (lv <= 2) {
          // 低關卡單純貪吃最多顆，讓玩家很容易搶到角落反敗為勝
          const sorted = moves.slice().sort((a, b) => b.flips.length - a.flips.length);
          return sorted[Math.floor(Math.random() * Math.min(2, sorted.length))];
        }
        let best = moves[0];
        let bestSc = -Infinity;
        for (const m of moves) {
          const { r, c, flips } = m;
          let sc = flips.length * (lv <= 5 ? 3 : 1.8);
          const isCorner = (r === 0 || r === N - 1) && (c === 0 || c === N - 1);
          const nearCorner = (r <= 1 || r >= N - 2) && (c <= 1 || c >= N - 2);
          const isEdge = r === 0 || r === N - 1 || c === 0 || c === N - 1;

          if (isCorner) sc += 120;
          else if (nearCorner && lv >= 5) sc -= 28;
          else if (isEdge) sc += 14;

          if (lv >= 7) {
            // 高關卡評估對手下一步的行動力
            const copy = board.map(row => row.slice());
            copy[r][c] = 2;
            flips.forEach(([fr, fc]) => { copy[fr][fc] = 2; });
            const oppMoves = computeValidMoves(copy, 1);
            sc -= oppMoves.length * 2.5;
          }
          sc += Math.random() * 4;
          if (sc > bestSc) {
            bestSc = sc;
            best = m;
          }
        }
        return best;
      }

      function advanceTurn(nextColor) {
        const nextMoves = computeValidMoves(board, nextColor);
        const otherColor = nextColor === 1 ? 2 : 1;
        const otherMoves = computeValidMoves(board, otherColor);

        const cnt = countPieces();
        api.setScore(`🐼 ${cnt.p1} : ${cnt.p2} 🐰`, `${N}×${N} 棋盤`);

        if (nextMoves.length === 0 && otherMoves.length === 0) {
          finishMatch();
          return;
        }

        const seq = matchSeq;
        if (nextMoves.length === 0) {
          // 無合法步，自動跳過回合
          if (nextColor === 1) {
            api.popupText(400, 240, '熊貓暫無位置可下，跳過一回！', '#D97706');
            api.speak('目前沒有可夾住的位置，輪到白兔繼續下！');
            turn = 2;
            validMoves = [];
            syncHotspots();
            api.setTimeout(() => {
              if (seq === matchSeq) runAITurn();
            }, 800);
          } else {
            api.popupText(400, 240, '白兔無處可下！換你連下！', '#16A34A');
            api.speak('白兔沒有位置可以下，換熊貓繼續進攻！');
            turn = 1;
            validMoves = otherMoves;
            syncHotspots();
          }
          return;
        }

        turn = nextColor;
        validMoves = nextColor === 1 ? nextMoves : [];
        syncHotspots();

        if (turn === 2) {
          api.setPrompt('白兔正在尋找翻棋位置…', false);
          api.setTimeout(() => {
            if (seq === matchSeq) runAITurn();
          }, 560);
        } else {
          api.setPrompt(`輪到熊貓囉！目前有 ${nextMoves.length} 個小綠點位置可以翻轉對手！`, false);
        }
      }

      function applyMove(r, c, flips, color) {
        board[r][c] = color;
        placeAnim[r][c] = 1.0;
        lastMove = [r, c];
        const px = boardX + (c + 0.5) * cell;
        const py = boardY + (r + 0.5) * cell;
        const ringCol = color === 1 ? '#4ADE80' : '#F472B6';
        api.sfx('pop');
        safeShake(api, flips.length >= 3 ? 2.6 : 1.7);
        VFX.spawnRipple(ripples, px, py, cell * 0.82, ringCol, { color2: '#FEF08A', dur: 0.48, lineW: 4 });

        flips.forEach(([fr, fc], idx) => {
          board[fr][fc] = color;
          flipTimer[fr][fc] = 1.0 + Math.min(0.65, idx * 0.14);
          const fx = boardX + (fc + 0.5) * cell;
          const fy = boardY + (fr + 0.5) * cell;
          VFX.spawnRipple(ripples, fx, fy, cell * 0.72, color === 1 ? '#FACC15' : '#F9A8D4', { color2: '#FFFFFF', dur: 0.55 + idx * 0.04, lineW: 3.4 });
          if (idx < 6) {
            api.setTimeout(() => {
              api.note(64 + idx * 2, 0.09, 'sine');
              api.particles(fx, fy, color === 1 ? ['#4ADE80', '#FDE047'] : ['#F472B6', '#FFFFFF'], 6);
            }, idx * 55);
          }
        });
        if (flips.length >= 3) {
          safeFlash(api, color === 1 ? '#BBF7D0' : '#FBCFE8', 0.14);
          safeIntensity(0.7);
        }
        api.particles(px, py, color === 1 ? ['#22C55E', '#FDE047'] : ['#F472B6', '#FBCFE8'], 14);
      }

      function runAITurn() {
        if (gameOver || turn !== 2) return;
        const aiMoves = computeValidMoves(board, 2);
        if (!aiMoves.length) {
          advanceTurn(1);
          return;
        }
        const chosen = pickOthelloAIMove(aiMoves);
        applyMove(chosen.r, chosen.c, chosen.flips, 2);
        advanceTurn(1);
      }

      api.onPointerDown((px, py) => {
        if (px >= 626 && px <= 778 && py >= 405 && py <= 451) {
          api.sfx('click');
          resetGame('已重新開局！點擊小綠點放下熊貓棋！', true);
          return;
        }
        if (gameOver || turn !== 1) return;
        const c = Math.floor((px - boardX) / cell);
        const r = Math.floor((py - boardY) / cell);
        const found = validMoves.find(m => m.r === r && m.c === c);
        if (!found) {
          if (r >= 0 && r < N && c >= 0 && c < N) {
            api.sfx('bounce');
            api.popupText(px, py - 15, '要點有小綠點的位置喔！', '#475569');
          }
          return;
        }
        applyMove(r, c, found.flips, 1);
        advanceTurn(2);
      });

      api.onUpdate((dt) => {
        VFX.updateRipples(ripples, dt);
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            if (flipTimer[r][c] > 0) {
              flipTimer[r][c] = Math.max(0, flipTimer[r][c] - dt * 2.8);
            }
            if (placeAnim[r][c] > 0) {
              placeAnim[r][c] = Math.max(0, placeAnim[r][c] - dt * 4.5);
            }
          }
        }
      });

      resetGame(null, true);

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'meadow', elapsed);
        const { p1, p2 } = countPieces();

        // 左側熊貓計分卡
        const p1Act = turn === 1 && !gameOver;
        VFX.drawCardAura(ctx, 18, 92, 158, 225, 22, '#16A34A', p1Act, elapsed);
        api.draw.roundRect(ctx, 18, 92, 158, 225, 22, '#FFFFFF', p1Act ? '#16A34A' : '#CBD5E1', p1Act ? 5 : 3);
        VFX.drawCardTopSheen(ctx, 18, 92, 158, 225, 22);
        api.draw.glossyBall(ctx, 97, 152, 32, '#1E293B', '#475569');
        api.draw.emoji(ctx, '🐼', 97, 152, 42);
        api.draw.text(ctx, `熊貓棋：${p1} 顆`, 97, 212, 21, '#0F172A');
        api.draw.pillButton(ctx, 32, 245, 130, 38, p1Act ? '輪到你囉' : '等待中', p1Act ? '#16A34A' : '#94A3B8', '#FFFFFF', false);

        // 右側白兔計分卡
        const p2Act = turn === 2 && !gameOver;
        VFX.drawCardAura(ctx, 624, 92, 158, 225, 22, '#EC4899', p2Act, elapsed);
        api.draw.roundRect(ctx, 624, 92, 158, 225, 22, '#FFFFFF', p2Act ? '#EC4899' : '#CBD5E1', p2Act ? 5 : 3);
        VFX.drawCardTopSheen(ctx, 624, 92, 158, 225, 22);
        api.draw.glossyBall(ctx, 703, 152, 32, '#F8FAFC', '#CBD5E1');
        api.draw.emoji(ctx, '🐰', 703, 152, 42);
        api.draw.text(ctx, `白兔棋：${p2} 顆`, 703, 212, 21, '#334155');
        api.draw.pillButton(ctx, 638, 245, 130, 38, p2Act ? '思考中…' : `電腦 Lv.${lv}`, p2Act ? '#EC4899' : '#94A3B8', '#FFFFFF', false);

        api.draw.pillButton(ctx, 626, 405, 152, 46, '🔄 重新開局', '#0284C7', '#FFFFFF', false);

        // 找出目前滑鼠懸停的合法步（用以發光預覽會被翻轉的對手棋子）
        let hoveredMove = null;
        if (!gameOver && turn === 1) {
          hoveredMove = validMoves.find(m =>
            api.pointer.x >= boardX + m.c * cell && api.pointer.x < boardX + (m.c + 1) * cell &&
            api.pointer.y >= boardY + m.r * cell && api.pointer.y < boardY + (m.r + 1) * cell
          ) || null;
        }

        // 立體胡桃木鑲金翠綠絨面棋盤（木紋外框＋斜射拋光反光＋邊緣高光）
        VFX.drawBoardSurface(ctx, boardX - 14, boardY - 14, boardPx + 28, boardPx + 28, 20, elapsed, {
          topColor: '#166534',
          midColor: '#14532D',
          botColor: '#052E16',
          depthColor: '#022C22',
          borderColor: '#FACC15',
          borderWidth: 4.5,
          woodGrain: true,
          grainColor: 'rgba(250, 204, 21, 0.12)',
          sheenAlpha: 0.18
        });

        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            const cx = boardX + c * cell;
            const cy = boardY + r * cell;
            const shade = (r + c) % 2 === 0 ? '#22C55E' : '#16A34A';
            const willFlip = hoveredMove && hoveredMove.flips.some(([fr, fc]) => fr === r && fc === c);
            api.draw.roundRect(ctx, cx + 1.5, cy + 1.5, cell - 3, cell - 3, 6, shade, willFlip ? '#FDE047' : 'rgba(20,83,45,0.28)', willFlip ? 3 : 1);
            // 棋格微光頂邊
            ctx.save();
            ctx.fillStyle = 'rgba(255,255,255,0.09)';
            ctx.fillRect(cx + 3, cy + 2.5, cell - 6, 3);
            ctx.restore();

            const v = board[r][c];
            const midX = cx + cell / 2;
            const midY = cy + cell / 2;

            if (v !== 0) {
              const ftRaw = flipTimer[r][c] || 0;
              const ft = Math.min(1, ftRaw);
              const isActivelyFlipping = ftRaw > 0 && ftRaw <= 1.0;
              const scaleX = isActivelyFlipping ? Math.max(0.14, Math.abs(Math.cos(ft * Math.PI))) : 1;
              const flipLift = isActivelyFlipping ? Math.sin(ft * Math.PI) * 0.18 : 0;
              const pa = placeAnim[r][c] || 0;
              const popScale = pa > 0 ? (1 + Math.sin(pa * Math.PI) * 0.22 - pa * 0.1) : 1;
              const pr = Math.max(6, cell * 0.4);

              // 翻棋光暈翻轉特效（翻面瞬間散發炫亮光環與光輝）
              if (isActivelyFlipping) {
                const glowIntensity = Math.sin(ft * Math.PI);
                const gr = Math.max(4, pr * (1.2 + glowIntensity * 0.75));
                const fg = ctx.createRadialGradient(midX, midY, 1, midX, midY, gr);
                fg.addColorStop(0, 'rgba(255,255,255,0.88)');
                fg.addColorStop(0.5, v === 1 ? 'rgba(74,222,128,0.62)' : 'rgba(244,114,182,0.62)');
                fg.addColorStop(1, 'rgba(255,255,255,0)');
                ctx.save();
                ctx.fillStyle = fg;
                ctx.beginPath();
                ctx.arc(midX, midY, gr, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }

              ctx.save();
              ctx.translate(midX, midY);
              ctx.scale(scaleX * popScale * (1 + flipLift), popScale * (1 + flipLift));
              if (v === 1) {
                api.draw.glossyBall(ctx, 0, 0, pr, '#1E293B', isActivelyFlipping ? '#FDE047' : '#FFFFFF');
                // 可愛立體熊貓圓耳與白臉黑眼圈
                ctx.fillStyle = '#0F172A';
                ctx.beginPath();
                ctx.arc(-pr * 0.52, -pr * 0.48, Math.max(1, pr * 0.24), 0, Math.PI * 2);
                ctx.arc(pr * 0.52, -pr * 0.48, Math.max(1, pr * 0.24), 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#FFFFFF';
                ctx.beginPath();
                ctx.arc(0, pr * 0.06, Math.max(1, pr * 0.62), 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#1E293B';
                ctx.beginPath();
                ctx.ellipse(-pr * 0.24, -pr * 0.02, Math.max(1, pr * 0.16), Math.max(1, pr * 0.12), -0.3, 0, Math.PI * 2);
                ctx.ellipse(pr * 0.24, -pr * 0.02, Math.max(1, pr * 0.16), Math.max(1, pr * 0.12), 0.3, 0, Math.PI * 2);
                ctx.fill();
                api.draw.cuteFace(ctx, 0, pr * 0.08, pr * 0.52, 'happy');
              } else {
                api.draw.glossyBall(ctx, 0, 0, pr, '#FFFFFF', isActivelyFlipping ? '#F9A8D4' : '#94A3B8');
                // 可愛粉耳白兔棋
                ctx.fillStyle = '#FBCFE8';
                ctx.strokeStyle = '#F472B6';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.ellipse(-pr * 0.28, -pr * 0.44, Math.max(1, pr * 0.15), Math.max(1, pr * 0.32), -0.15, 0, Math.PI * 2);
                ctx.ellipse(pr * 0.28, -pr * 0.44, Math.max(1, pr * 0.15), Math.max(1, pr * 0.32), 0.15, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                api.draw.cuteFace(ctx, 0, pr * 0.12, pr * 0.58, 'happy');
              }
              ctx.restore();

              if (isActivelyFlipping && Math.abs(ft - 0.5) < 0.24) {
                VFX.drawSparkle(ctx, midX, midY, pr * 0.9, '#FEF08A', 0.95, elapsed * 6);
              }
              if (lastMove && lastMove[0] === r && lastMove[1] === c && !gameOver) {
                ctx.save();
                ctx.strokeStyle = '#FEF08A';
                ctx.lineWidth = 2.4;
                ctx.globalAlpha = 0.65 + 0.3 * Math.sin(elapsed * 6);
                ctx.beginPath();
                ctx.arc(midX, midY, Math.max(1, pr + 3), 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
              }
            }
          }
        }

        // 棋盤表面柔光斜射掃描層
        ctx.save();
        VFX.roundPath(ctx, boardX, boardY, boardPx, boardPx, 8);
        ctx.clip();
        const oSweep = ((elapsed * 0.18) % 2.6) - 0.6;
        const osx = boardX + oSweep * (boardPx * 1.5);
        const osg = ctx.createLinearGradient(osx - 50, boardY, osx + 50, boardY + boardPx);
        osg.addColorStop(0, 'rgba(255,255,255,0)');
        osg.addColorStop(0.5, 'rgba(255,255,255,0.12)');
        osg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = osg;
        ctx.fillRect(boardX, boardY, boardPx, boardPx);
        ctx.restore();

        // 標示所有合法可下位置的小綠點與懸停翻轉數預覽
        if (!gameOver && turn === 1) {
          const pulse = 6 + Math.sin(elapsed * 6) * 2;
          validMoves.forEach(m => {
            const mx = boardX + (m.c + 0.5) * cell;
            const my = boardY + (m.r + 0.5) * cell;
            const isHover = hoveredMove === m;
            ctx.save();
            if (isHover) {
              ctx.strokeStyle = '#FEF08A';
              ctx.lineWidth = 2.5;
              ctx.setLineDash([5, 4]);
              ctx.lineDashOffset = -elapsed * 18;
              ctx.beginPath();
              ctx.arc(mx, my, Math.max(4, cell * 0.42), 0, Math.PI * 2);
              ctx.stroke();
              ctx.setLineDash([]);
            }
            ctx.beginPath();
            ctx.arc(mx, my, Math.max(2, isHover ? cell * 0.34 : pulse + 3), 0, Math.PI * 2);
            ctx.fillStyle = isHover ? 'rgba(187,247,208,0.92)' : '#BBF7D0';
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = '#FFFFFF';
            ctx.stroke();
            ctx.restore();
            if (isHover) {
              api.draw.text(ctx, `+${m.flips.length}`, mx, my + 1, 18, '#14532D');
            }
          });
        }

        // 落子與翻棋擴散光環波紋
        VFX.drawRipples(ctx, ripples);

        // 終局勝利電影級雙層霓虹能量邊框光束＋流動星點
        if (winSide === 1 || winSide === 2) {
          const bx1 = boardX - 8, by1 = boardY - 8;
          const bx2 = boardX + boardPx + 8, by2 = boardY + boardPx + 8;
          const core = winSide === 1 ? '#4ADE80' : '#F472B6';
          const glow = winSide === 1 ? '#FACC15' : '#FBCFE8';
          VFX.drawNeonBeam(ctx, bx1, by1, bx2, by1, elapsed, core, glow, 7);
          VFX.drawNeonBeam(ctx, bx2, by1, bx2, by2, elapsed + 0.3, core, glow, 7);
          VFX.drawNeonBeam(ctx, bx2, by2, bx1, by2, elapsed + 0.6, core, glow, 7);
          VFX.drawNeonBeam(ctx, bx1, by2, bx1, by1, elapsed + 0.9, core, glow, 7);
        }
      });
    }
  });

  // ===========================================================================
  // 095 糖果寶石三消樂
  // ===========================================================================
  registerGame({
    id: 'g095',
    num: 95,
    title: '糖果寶石三消樂',
    category: 'board_sci',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 5–12歲',
    sourceTag: 'Candy Crush 爆款',
    icon: '🍬',
    bgmTrack: 2,
    rulesText: '點擊或滑動交換相鄰兩顆糖果，湊滿 3 顆以上連線消除！連續 Combo 大加分，達成目標分數過關！',
    setup(api) {
      const lv = api.level;
      const ROWS = 7;
      const COLS = 7;
      const cell = 58;
      const boardPx = COLS * cell; // 406
      const boardX = 330;
      const boardY = 48;

      const CANDY_POOL = [
        { id: 0, name: '紅草莓糖', emoji: '🍓', color: '#FB7185', bg: '#FFE4E6' },
        { id: 1, name: '甜橘子糖', emoji: '🍊', color: '#F97316', bg: '#FFEDD5' },
        { id: 2, name: '黃檸檬糖', emoji: '🍋', color: '#EAB308', bg: '#FEF9C3' },
        { id: 3, name: '青蘋果糖', emoji: '🍏', color: '#22C55E', bg: '#DCFCE7' },
        { id: 4, name: '紫葡萄糖', emoji: '🍇', color: '#A855F7', bg: '#F3E8FF' },
        { id: 5, name: '藍鑽寶石', emoji: '💎', color: '#0EA5E9', bg: '#E0F2FE' }
      ];
      const numTypes = lv <= 3 ? 5 : 6;
      const goalScore = 360 + lv * 140;

      let score = 0;
      let combo = 0;
      let maxCombo = 0;
      let state = 'IDLE'; // IDLE | SWAPPING | CLEARING | FALLING
      let stateTimer = 0;
      let idleHintTimer = 0;
      let hintPair = null;

      // 盤面每格儲存 { type, yOffset, scale }
      let grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
      let selected = null;
      let dragStart = null;
      let swapInfo = null; // { r1, c1, r2, c2, reverting }
      let matchedSet = [];
      let shockwaves = [];
      let bolts = [];
      let localSparks = [];

      const RAINBOW_COLS = ['#FB7185', '#F97316', '#FACC15', '#4ADE80', '#38BDF8', '#C084FC'];

      function spawnLightningArc(x1, y1, x2, y2, color) {
        const segs = 6;
        const pts = [{ x: x1, y: y1 }];
        const dist = Math.hypot(x2 - x1, y2 - y1);
        const nx = dist > 1 ? -(y2 - y1) / dist : 0;
        const ny = dist > 1 ? (x2 - x1) / dist : 0;
        for (let i = 1; i < segs; i++) {
          const u = i / segs;
          const jitter = (Math.random() - 0.5) * Math.min(26, dist * 0.26);
          pts.push({
            x: x1 + (x2 - x1) * u + nx * jitter,
            y: y1 + (y2 - y1) * u + ny * jitter
          });
        }
        pts.push({ x: x2, y: y2 });
        bolts.push({ pts, color: color || '#38BDF8', age: 0, dur: 0.34 });
        if (bolts.length > 26) bolts.shift();
      }

      // 繪製立體切割糖果寶石（多面體高光、呼吸微光與斜射折光）
      function drawCutGem(ctx, info, elapsed, seed, isSel, isHint) {
        const r = 23;
        const breath = 0.5 + 0.5 * Math.sin(elapsed * 3.6 + seed);

        // 呼吸微光底暈
        const auraR = Math.max(4, r * (1.16 + breath * 0.14 + (isSel ? 0.2 : 0)));
        const ag = ctx.createRadialGradient(0, 0, 2, 0, 0, auraR);
        ag.addColorStop(0, info.color);
        ag.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.save();
        ctx.globalAlpha = isSel ? 0.52 : (isHint ? 0.42 : 0.18 + breath * 0.12);
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(0, 0, auraR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 八角立體切割寶石主體
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4 + Math.PI / 8;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();

        // 底部柔和立體影與寶石漸層
        const gg = ctx.createLinearGradient(-r, -r, r, r);
        gg.addColorStop(0, '#FFFFFF');
        gg.addColorStop(0.28, info.bg);
        gg.addColorStop(0.78, info.color);
        gg.addColorStop(1, info.color);
        ctx.fillStyle = gg;
        ctx.fill();
        ctx.lineWidth = isSel ? 3 : 2;
        ctx.strokeStyle = isSel ? '#FEF08A' : 'rgba(255,255,255,0.88)';
        ctx.stroke();

        // 內部立體切面（冠部三角高光面＋腰線切面＋底部折射光）
        const ir = r * 0.64;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4 + Math.PI / 8;
          const px = Math.cos(a) * ir;
          const py = Math.sin(a) * ir;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.52)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // 上方斜切鑽石反光三角形
        ctx.beginPath();
        ctx.moveTo(-r * 0.58, -r * 0.58);
        ctx.lineTo(r * 0.45, -r * 0.72);
        ctx.lineTo(0, -r * 0.15);
        ctx.closePath();
        ctx.fillStyle = `rgba(255,255,255,${(0.45 + breath * 0.25).toFixed(2)})`;
        ctx.fill();

        // 下方折射反光邊
        ctx.beginPath();
        ctx.moveTo(-r * 0.42, r * 0.68);
        ctx.lineTo(r * 0.52, r * 0.55);
        ctx.lineTo(r * 0.22, r * 0.85);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.36)';
        ctx.fill();
        ctx.restore();

        // 糖果主體圖案
        api.draw.emoji(ctx, info.emoji, 0, 1, 30);

        // 偶發閃爍星芒高光點
        const glint = Math.sin(elapsed * 4.2 + seed * 1.9);
        if (glint > 0.72 || isSel) {
          VFX.drawSparkle(ctx, -r * 0.52, -r * 0.52, isSel ? 7 : 5.5, '#FFFFFF', isSel ? 0.95 : (glint - 0.72) * 3.2, elapsed * 2);
        }
      }

      function randType() {
        return Math.floor(Math.random() * numTypes);
      }

      function findMatchesOnTypes(typeMat) {
        const mark = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
        // 橫向
        for (let r = 0; r < ROWS; r++) {
          let run = 1;
          for (let c = 1; c <= COLS; c++) {
            if (c < COLS && typeMat[r][c] >= 0 && typeMat[r][c] === typeMat[r][c - 1]) {
              run++;
            } else {
              if (run >= 3) {
                for (let k = c - run; k < c; k++) mark[r][k] = true;
              }
              run = 1;
            }
          }
        }
        // 直向
        for (let c = 0; c < COLS; c++) {
          let run = 1;
          for (let r = 1; r <= ROWS; r++) {
            if (r < ROWS && typeMat[r][c] >= 0 && typeMat[r][c] === typeMat[r - 1][c]) {
              run++;
            } else {
              if (run >= 3) {
                for (let k = r - run; k < r; k++) mark[k][c] = true;
              }
              run = 1;
            }
          }
        }
        const list = [];
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (mark[r][c]) list.push([r, c]);
          }
        }
        return list;
      }

      function findAnyValidSwap() {
        const mat = grid.map(row => row.map(it => (it ? it.type : -1)));
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (c + 1 < COLS) {
              const t = mat[r][c]; mat[r][c] = mat[r][c + 1]; mat[r][c + 1] = t;
              if (findMatchesOnTypes(mat).length > 0) return [[r, c], [r, c + 1]];
              mat[r][c + 1] = mat[r][c]; mat[r][c] = t;
            }
            if (r + 1 < ROWS) {
              const t = mat[r][c]; mat[r][c] = mat[r + 1][c]; mat[r + 1][c] = t;
              if (findMatchesOnTypes(mat).length > 0) return [[r, c], [r + 1, c]];
              mat[r + 1][c] = mat[r][c]; mat[r][c] = t;
            }
          }
        }
        return null;
      }

      function buildFreshBoard() {
        let tries = 0;
        do {
          tries++;
          for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
              let t = randType();
              let guard = 0;
              while (
                guard < 20 &&
                ((c >= 2 && grid[r][c - 1].type === t && grid[r][c - 2].type === t) ||
                 (r >= 2 && grid[r - 1][c].type === t && grid[r - 2][c].type === t))
              ) {
                t = randType();
                guard++;
              }
              grid[r][c] = { type: t, yOffset: 0, scale: 1 };
            }
          }
          hintPair = findAnyValidSwap();
        } while (!hintPair && tries < 25);
      }

      function syncHotspots() {
        api.clearHotspots();
        api.addHotspot('candy_grid', boardX, boardY, boardPx, boardPx, '點選相鄰糖果交換連線', null, false);
        api.addHotspot('candy_shuffle', 55, 392, 210, 48, '魔法重新洗牌', null, false);
      }

      function updateHUD() {
        api.setScore(`${score} 分`, `目標 ${goalScore} 分`);
      }

      function startSwap(r1, c1, r2, c2) {
        selected = null;
        hintPair = null;
        idleHintTimer = 0;
        state = 'SWAPPING';
        stateTimer = 0;
        swapInfo = { r1, c1, r2, c2, reverting: false };
        api.sfx('click');
      }

      function triggerMatches(matches) {
        matchedSet = matches;
        combo++;
        if (combo > maxCombo) maxCombo = combo;
        const gained = matches.length * 20 * combo + (matches.length >= 4 ? 45 : 0);
        score += gained;
        updateHUD();

        // 計算連消中心點與炫彩衝擊波、閃電光暈、彩虹星光爆發
        let sumX = 0;
        let sumY = 0;
        const pts = matches.map(([r, c]) => {
          const px = boardX + (c + 0.5) * cell;
          const py = boardY + (r + 0.5) * cell;
          sumX += px;
          sumY += py;
          return { r, c, x: px, y: py, color: CANDY_POOL[grid[r][c].type].color };
        });
        const cenX = sumX / Math.max(1, pts.length);
        const cenY = sumY / Math.max(1, pts.length);

        // 炫彩擴散衝擊波（中心大波紋＋各顆寶石彩色衝擊波）
        VFX.spawnRipple(shockwaves, cenX, cenY, 72 + combo * 24 + matches.length * 8, RAINBOW_COLS[(combo - 1) % RAINBOW_COLS.length], {
          color2: '#FEF08A',
          dur: 0.54,
          lineW: 5.5
        });
        pts.forEach((pt, idx) => {
          VFX.spawnRipple(shockwaves, pt.x, pt.y, 44 + combo * 8, pt.color, {
            color2: '#FFFFFF',
            dur: 0.42,
            lineW: 3.6
          });
          // 彩虹四芒星光粒子爆發
          const spCount = combo >= 2 ? 6 : 4;
          for (let k = 0; k < spCount; k++) {
            const ang = (Math.PI * 2 * k) / spCount + Math.random() * 0.6;
            const spd = 75 + Math.random() * 145 + combo * 22;
            localSparks.push({
              x: pt.x,
              y: pt.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 35,
              g: 210,
              drag: 0.98,
              r: 5 + Math.random() * 4,
              rot: Math.random() * Math.PI,
              vrot: (Math.random() - 0.5) * 9,
              color: combo >= 2 ? RAINBOW_COLS[(idx + k) % RAINBOW_COLS.length] : pt.color,
              kind: 'sparkle',
              age: 0,
              life: 0.5 + Math.random() * 0.3
            });
          }
          // 連線閃電電弧串聯同組消除寶石
          if (idx > 0) {
            spawnLightningArc(pts[idx - 1].x, pts[idx - 1].y, pt.x, pt.y, combo >= 2 ? RAINBOW_COLS[idx % RAINBOW_COLS.length] : pt.color);
          }
        });
        if (pts.length >= 3) {
          spawnLightningArc(pts[0].x, pts[0].y, pts[pts.length - 1].x, pts[pts.length - 1].y, '#FEF08A');
        }

        // 高連擊與大消搭配輕微閃光、頓幀、微震動與動態配樂升溫
        safeShake(api, Math.min(6, 1.6 + combo * 1.1 + (matches.length >= 4 ? 1.2 : 0)));
        if (combo >= 2 || matches.length >= 4) {
          safeHitstop(api, Math.min(0.055, 0.026 + combo * 0.008));
          safeFlash(api, combo >= 3 ? '#FEF08A' : '#FBCFE8', Math.min(0.24, 0.1 + combo * 0.04));
          safeIntensity(Math.min(1, 0.4 + combo * 0.2));
        }

        api.note(60 + Math.min(16, combo * 2), 0.16, 'triangle');
        if (combo >= 2) {
          api.sfx('star');
          api.popupText(boardX + boardPx / 2, boardY + boardPx / 2 - 20, `🔥 連鎖 Combo x${combo}！+${gained}`, '#EC4899');
        } else {
          api.sfx('pop');
          const [mr, mc] = matches[0];
          api.popupText(boardX + (mc + 0.5) * cell, boardY + (mr + 0.5) * cell, `+${gained}`, '#16A34A');
        }

        matches.forEach(([r, c]) => {
          const info = CANDY_POOL[grid[r][c].type];
          api.particles(boardX + (c + 0.5) * cell, boardY + (r + 0.5) * cell, [info.color, '#FEF08A', '#FFFFFF'], 9);
        });

        state = 'CLEARING';
        stateTimer = 0;
      }

      function applyGravityRefill() {
        matchedSet.forEach(([r, c]) => {
          grid[r][c] = null;
        });
        matchedSet = [];

        for (let c = 0; c < COLS; c++) {
          let writeRow = ROWS - 1;
          for (let r = ROWS - 1; r >= 0; r--) {
            if (grid[r][c] !== null) {
              const item = grid[r][c];
              const dropCells = writeRow - r;
              grid[writeRow][c] = item;
              if (writeRow !== r) grid[r][c] = null;
              item.yOffset = -dropCells * cell;
              item.scale = 1;
              writeRow--;
            }
          }
          let spawnIdx = 1;
          for (let r = writeRow; r >= 0; r--) {
            grid[r][c] = {
              type: randType(),
              yOffset: -(writeRow + 1 + spawnIdx) * cell * 0.75,
              scale: 1
            };
            spawnIdx++;
          }
        }
        state = 'FALLING';
        stateTimer = 0;
      }

      buildFreshBoard();
      syncHotspots();
      updateHUD();
      api.setPrompt(`第 ${lv} 關：點擊或滑動相鄰的兩顆水果糖果，湊成 3 顆以上連線拿滿 ${goalScore} 分！`, true);

      api.onPointerDown((px, py) => {
        if (px >= 55 && px <= 265 && py >= 392 && py <= 440) {
          if (state !== 'IDLE') return;
          api.sfx('magic');
          buildFreshBoard();
          selected = null;
          api.particles(boardX + boardPx / 2, boardY + boardPx / 2, '#A855F7', 26);
          api.popupText(boardX + boardPx / 2, boardY + boardPx / 2, '✨ 魔法洗牌完成！', '#7E22CE');
          return;
        }
        if (state !== 'IDLE') return;
        const c = Math.floor((px - boardX) / cell);
        const r = Math.floor((py - boardY) / cell);
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS) {
          selected = null;
          dragStart = null;
          return;
        }
        // 記錄觸控／滑鼠按下起點，相容「直接滑動交換」與「先後點擊兩格交換」雙模式！
        dragStart = { r, c, x: px, y: py, swiped: false };
      });

      api.onPointerMove((px, py) => {
        if (state !== 'IDLE' || !dragStart || dragStart.swiped || !api.pointer.down) return;
        const dx = px - dragStart.x;
        const dy = py - dragStart.y;
        if (Math.hypot(dx, dy) >= 18) {
          const sr = dragStart.r;
          const sc = dragStart.c;
          let tr = sr;
          let tc = sc;
          if (Math.abs(dx) > Math.abs(dy)) tc += dx > 0 ? 1 : -1;
          else tr += dy > 0 ? 1 : -1;
          dragStart.swiped = true;
          if (tr >= 0 && tr < ROWS && tc >= 0 && tc < COLS) {
            combo = 0;
            startSwap(sr, sc, tr, tc);
          }
        }
      });

      api.onPointerUp((px, py) => {
        if (!dragStart) return;
        const info = dragStart;
        dragStart = null;
        if (state !== 'IDLE' || info.swiped) return;

        // 若放開時產生短促快速滑掃 (Flick)，同樣支援滑動交換
        const dx = px - info.x;
        const dy = py - info.y;
        if (Math.hypot(dx, dy) >= 18) {
          let tr = info.r;
          let tc = info.c;
          if (Math.abs(dx) > Math.abs(dy)) tc += dx > 0 ? 1 : -1;
          else tr += dy > 0 ? 1 : -1;
          if (tr >= 0 && tr < ROWS && tc >= 0 && tc < COLS) {
            combo = 0;
            startSwap(info.r, info.c, tr, tc);
          }
          return;
        }

        // 純點擊選取／相鄰兩格點擊交換
        const r = info.r;
        const c = info.c;
        if (!selected) {
          selected = { r, c };
          api.sfx('hover');
        } else if (selected.r === r && selected.c === c) {
          selected = null;
        } else if (Math.abs(selected.r - r) + Math.abs(selected.c - c) === 1) {
          combo = 0;
          startSwap(selected.r, selected.c, r, c);
        } else {
          selected = { r, c };
          api.sfx('hover');
        }
      });

      api.onUpdate((dt) => {
        VFX.updateRipples(shockwaves, dt);
        VFX.updateParticles(localSparks, dt);
        for (let i = bolts.length - 1; i >= 0; i--) {
          bolts[i].age += dt;
          if (bolts[i].age >= bolts[i].dur) bolts.splice(i, 1);
        }

        if (state === 'IDLE') {
          idleHintTimer += dt;
          if (idleHintTimer >= 4.2 && !hintPair) {
            hintPair = findAnyValidSwap();
          }
          return;
        }

        if (state === 'SWAPPING') {
          stateTimer += dt / 0.18;
          if (stateTimer >= 1) {
            const { r1, c1, r2, c2, reverting } = swapInfo;
            const tmp = grid[r1][c1];
            grid[r1][c1] = grid[r2][c2];
            grid[r2][c2] = tmp;

            if (reverting) {
              swapInfo = null;
              state = 'IDLE';
              return;
            }

            const mat = grid.map(row => row.map(it => it.type));
            const matches = findMatchesOnTypes(mat);
            if (matches.length > 0) {
              swapInfo = null;
              triggerMatches(matches);
            } else {
              // 交換無連線，彈回原位
              api.sfx('bounce');
              swapInfo = { r1, c1, r2, c2, reverting: true };
              stateTimer = 0;
            }
          }
        } else if (state === 'CLEARING') {
          stateTimer += dt / 0.22;
          matchedSet.forEach(([r, c]) => {
            if (grid[r][c]) grid[r][c].scale = Math.max(0.05, 1 - stateTimer);
          });
          if (stateTimer >= 1) {
            applyGravityRefill();
          }
        } else if (state === 'FALLING') {
          let moving = false;
          for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
              const it = grid[r][c];
              if (it.yOffset < 0) {
                it.yOffset = Math.min(0, it.yOffset + 580 * dt);
                if (it.yOffset < 0) moving = true;
              }
            }
          }
          if (!moving) {
            const mat = grid.map(row => row.map(it => it.type));
            const nextMatches = findMatchesOnTypes(mat);
            if (nextMatches.length > 0) {
              triggerMatches(nextMatches);
            } else {
              if (score >= goalScore) {
                state = 'WIN';
                safeHitstop(api, 0.045);
                safeFlash(api, '#FEF08A', 0.26);
                safeShake(api, 4.5);
                safeIntensity(0.95);
                api.winLevel(3, score, `好甜蜜的連擊！拿到 ${score} 分，最高 ${maxCombo} 連消過關！`);
                return;
              }
              const valid = findAnyValidSwap();
              if (!valid) {
                api.sfx('magic');
                buildFreshBoard();
                api.popupText(boardX + boardPx / 2, boardY + boardPx / 2, '🌈 盤面無解，自動魔法洗牌！', '#9333EA');
                api.speak('盤面沒有可消除的組合，幫你自動魔法洗牌囉！');
              }
              safeIntensity(0.25);
              state = 'IDLE';
              idleHintTimer = 0;
              hintPair = null;
            }
          }
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'candy', elapsed);

        // 左側糖果分數與進度面板（含立體陰影與頂部玻璃反光）
        VFX.drawCardAura(ctx, 32, 52, 256, 320, 26, '#EC4899', combo >= 2, elapsed);
        api.draw.roundRect(ctx, 32, 52, 256, 320, 26, '#FFFFFF', '#F472B6', 5);
        VFX.drawCardTopSheen(ctx, 32, 52, 256, 320, 26);
        api.draw.text(ctx, '🍬 糖果目標進度', 160, 92, 23, '#BE185D');
        api.draw.text(ctx, `${score} ／ ${goalScore}`, 160, 138, 28, '#0F172A');

        // 糖果虹彩微光進度條
        const ratio = Math.min(1, score / goalScore);
        api.draw.roundRect(ctx, 56, 168, 208, 28, 14, '#FCE7F3', '#F9A8D4', 3);
        if (ratio > 0.02) {
          const pw = Math.max(22, 202 * ratio);
          ctx.save();
          VFX.roundPath(ctx, 59, 171, pw, 22, 11);
          const pg = ctx.createLinearGradient(59, 171, 59 + pw, 171);
          pg.addColorStop(0, '#FB7185');
          pg.addColorStop(0.55, '#EC4899');
          pg.addColorStop(1, '#A855F7');
          ctx.fillStyle = pg;
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          VFX.roundPath(ctx, 63, 173, Math.max(6, pw - 8), 8, 4);
          ctx.fill();
          ctx.restore();
          VFX.drawSparkle(ctx, 59 + pw - 6, 182, 7.5, '#FEF08A', 0.9, elapsed * 4);
        }

        api.draw.roundRect(ctx, 56, 218, 208, 66, 18, '#FDF4FF', '#E879F9', 3);
        api.draw.text(ctx, `最高連鎖：Combo x${Math.max(1, maxCombo)}`, 160, 251, 19, '#86198F');

        api.draw.text(ctx, '點選兩顆相鄰糖果交換', 160, 315, 17, '#64748B');
        api.draw.text(ctx, '4 顆以上連線有額外加分！', 160, 342, 17, '#DB2777');

        api.draw.pillButton(ctx, 55, 392, 210, 48, '🔀 魔法重新洗牌', '#A855F7', '#FFFFFF', false);

        // 右側 7x7 繽紛琉璃糖果盤（立體水晶框＋斜射拋光反光）
        VFX.drawBoardSurface(ctx, boardX - 12, boardY - 12, boardPx + 24, boardPx + 24, 24, elapsed, {
          topColor: '#FFF5F8',
          midColor: '#FDF2F8',
          botColor: '#F3E8FF',
          depthColor: '#DB2777',
          borderColor: '#F472B6',
          borderWidth: 5,
          woodGrain: false,
          sheenAlpha: 0.2
        });

        ctx.save();
        ctx.beginPath();
        ctx.rect(boardX - 4, boardY - 6, boardPx + 8, boardPx + 12);
        ctx.clip();

        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const gx = boardX + c * cell;
            const gy = boardY + r * cell;
            const isSel = selected && selected.r === r && selected.c === c;
            const isHint = state === 'IDLE' && idleHintTimer >= 4.2 && hintPair &&
              ((hintPair[0][0] === r && hintPair[0][1] === c) || (hintPair[1][0] === r && hintPair[1][1] === c));

            api.draw.roundRect(
              ctx,
              gx + 3,
              gy + 3,
              cell - 6,
              cell - 6,
              14,
              (r + c) % 2 === 0 ? '#FFF1F2' : '#FAF5FF',
              isSel ? '#EC4899' : (isHint ? '#FACC15' : 'rgba(244,114,182,0.22)'),
              isSel || isHint ? 4 : 2
            );
          }
        }

        // 繪製立體切割糖果寶石本體（含交換與掉落插值）
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const it = grid[r][c];
            if (!it) continue;
            let drawX = boardX + (c + 0.5) * cell;
            let drawY = boardY + (r + 0.5) * cell + (it.yOffset || 0);

            if (state === 'SWAPPING' && swapInfo) {
              const t = swapInfo.reverting ? (1 - stateTimer) : stateTimer;
              if (r === swapInfo.r1 && c === swapInfo.c1) {
                drawX += (swapInfo.c2 - swapInfo.c1) * cell * t;
                drawY += (swapInfo.r2 - swapInfo.r1) * cell * t;
              } else if (r === swapInfo.r2 && c === swapInfo.c2) {
                drawX += (swapInfo.c1 - swapInfo.c2) * cell * t;
                drawY += (swapInfo.r1 - swapInfo.r2) * cell * t;
              }
            }

            const isSel = selected && selected.r === r && selected.c === c;
            const isHint = state === 'IDLE' && idleHintTimer >= 4.2 && hintPair &&
              ((hintPair[0][0] === r && hintPair[0][1] === c) || (hintPair[1][0] === r && hintPair[1][1] === c));
            const pulse = isSel ? 1.15 : (isHint ? 1 + Math.sin(elapsed * 8) * 0.09 : 1);
            const sc = (it.scale || 1) * pulse;
            const info = CANDY_POOL[it.type];

            ctx.save();
            ctx.translate(drawX, drawY);
            ctx.scale(sc, sc);
            drawCutGem(ctx, info, elapsed, r * 1.3 + c * 0.9, isSel, isHint);
            ctx.restore();
          }
        }
        ctx.restore();

        // 連消閃電電弧與炫彩光暈
        if (bolts.length) {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          bolts.forEach(b => {
            const a = Math.max(0, 1 - b.age / Math.max(0.05, b.dur));
            ctx.globalAlpha = a * 0.55;
            ctx.strokeStyle = b.color;
            ctx.lineWidth = 9 * a;
            ctx.shadowColor = b.color;
            ctx.shadowBlur = 14;
            ctx.beginPath();
            b.pts.forEach((pt, idx) => {
              if (idx === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            });
            ctx.stroke();

            ctx.globalAlpha = a * 0.95;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = Math.max(1.5, 3.2 * a);
            ctx.stroke();
          });
          ctx.restore();
        }

        // 炫彩擴散衝擊波與彩虹星光爆發
        VFX.drawRipples(ctx, shockwaves);
        VFX.drawParticles(ctx, localSparks);
      });
    }
  });

  // ===========================================================================
  // 096 彩虹泡泡龍射擊
  // ===========================================================================
  registerGame({
    id: 'g096',
    num: 96,
    title: '彩虹泡泡龍射擊',
    category: 'board_sci',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 5–12歲',
    sourceTag: 'Puzzle Bobble 經典',
    icon: '🔮',
    bgmTrack: 5,
    rulesText: '移動或按住拖曳瞄準（支援左右牆壁反彈虛線！），點擊或放開發射彩色泡泡，湊滿 3 顆同色爆破並讓懸空泡泡整串掉落！',
    setup(api) {
      const lv = api.level;
      const boxX = 180;
      const boxY = 26;
      const boxW = 440;
      const boxH = 448;
      const R = 20; // 直徑 40，偶數排 11 顆剛好 440px！
      const ROW_H = 34;
      const MAX_ROWS = 11;

      const PALETTE = [
        { id: 0, name: '紅泡泡', hex: '#EF4444' },
        { id: 1, name: '黃泡泡', hex: '#FACC15' },
        { id: 2, name: '藍泡泡', hex: '#3B82F6' },
        { id: 3, name: '綠泡泡', hex: '#22C55E' },
        { id: 4, name: '紫泡泡', hex: '#A855F7' },
        { id: 5, name: '粉橘泡', hex: '#FB923C' }
      ];
      const colorCount = lv <= 3 ? 4 : (lv <= 7 ? 5 : 6);
      const goalPopped = 16 + lv * 5;

      // 偶數列 11 格，奇數列 10 格
      const grid = Array.from({ length: MAX_ROWS }, (_, r) => Array(r % 2 === 0 ? 11 : 10).fill(-1));
      const launcherX = boxX + boxW / 2; // 400
      const launcherY = boxY + boxH - 28; // 446

      let curColor = 0;
      let nextColor = 1;
      let aimAngle = -Math.PI / 2;
      let shot = null; // { x, y, vx, vy, color }
      let fallingBubbles = [];
      let ripples = [];
      let starRain = [];
      let shotTrail = [];
      let launchRecoil = 0;
      let poppedTotal = 0;
      let score = 0;
      let ended = false;
      const RAINBOW_SPARKS = ['#FEF08A', '#38BDF8', '#F472B6', '#4ADE80', '#C084FC', '#FFFFFF'];

      function spawnStarRain(x, y, count, mainCol) {
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 50 + Math.random() * 140;
          starRain.push({
            x, y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 65,
            g: 260,
            drag: 0.985,
            r: 4.5 + Math.random() * 4.5,
            rot: Math.random() * Math.PI,
            vrot: (Math.random() - 0.5) * 10,
            color: i % 3 === 0 && mainCol ? mainCol : RAINBOW_SPARKS[i % RAINBOW_SPARKS.length],
            kind: 'sparkle',
            age: 0,
            life: 0.55 + Math.random() * 0.35
          });
        }
        if (starRain.length > 90) starRain.splice(0, starRain.length - 90);
      }

      function cellCenter(r, c) {
        const offset = (r % 2 === 1) ? R : 0;
        return {
          x: boxX + R + offset + c * (R * 2),
          y: boxY + R + 6 + r * ROW_H
        };
      }

      function getNeighbors(r, c) {
        const odd = r % 2 === 1;
        const deltas = odd
          ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]]
          : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
        const res = [];
        for (const [dr, dc] of deltas) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < MAX_ROWS && nc >= 0 && nc < grid[nr].length) {
            res.push([nr, nc]);
          }
        }
        return res;
      }

      function pickAvailableColor() {
        const present = new Set();
        for (let r = 0; r < MAX_ROWS; r++) {
          for (let c = 0; c < grid[r].length; c++) {
            if (grid[r][c] >= 0) present.add(grid[r][c]);
          }
        }
        const arr = present.size > 0 ? Array.from(present) : Array.from({ length: colorCount }, (_, i) => i);
        return arr[Math.floor(Math.random() * arr.length)];
      }

      function initGrid() {
        const initRows = Math.min(6, 3 + Math.ceil(lv / 3));
        for (let r = 0; r < initRows; r++) {
          for (let c = 0; c < grid[r].length; c++) {
            // 留少許小通道讓小朋友有機會一發打斷懸空泡泡串！
            if (r >= 2 && (c === 2 || c === grid[r].length - 3) && Math.random() < 0.22) continue;
            grid[r][c] = Math.floor(Math.random() * colorCount);
          }
        }
        curColor = pickAvailableColor();
        nextColor = pickAvailableColor();
      }

      function countRemaining() {
        let cnt = 0;
        let topCnt = 0;
        for (let r = 0; r < MAX_ROWS; r++) {
          for (let c = 0; c < grid[r].length; c++) {
            if (grid[r][c] >= 0) {
              cnt++;
              if (r === 0) topCnt++;
            }
          }
        }
        return { cnt, topCnt };
      }

      function updateHUD() {
        api.setScore(`消除 ${poppedTotal} / ${goalPopped}`, `${score} 分`);
      }

      function updateAimFromPointer(px, py) {
        const dx = px - launcherX;
        const dy = py - launcherY;
        if (dy > -20) {
          aimAngle = dx < 0 ? -Math.PI * 0.88 : -Math.PI * 0.12;
        } else {
          const ang = Math.atan2(dy, dx);
          aimAngle = Math.max(-Math.PI * 0.9, Math.min(-Math.PI * 0.1, ang));
        }
      }

      function snapAndResolve(bx, by, color) {
        // 尋找距離最近且為合法連通（頂排或鄰接既有泡泡）的空格
        let bestCell = null;
        let bestDist = Infinity;
        for (let r = 0; r < MAX_ROWS; r++) {
          for (let c = 0; c < grid[r].length; c++) {
            if (grid[r][c] !== -1) continue;
            const connected = r === 0 || getNeighbors(r, c).some(([nr, nc]) => grid[nr][nc] >= 0);
            if (!connected) continue;
            const pos = cellCenter(r, c);
            const d = Math.hypot(bx - pos.x, by - pos.y);
            if (d < bestDist) {
              bestDist = d;
              bestCell = [r, c];
            }
          }
        }
        if (!bestCell) return;

        const [sr, sc] = bestCell;
        grid[sr][sc] = color;
        api.sfx('click');

        // 1. BFS 找同色連通群
        const cluster = [[sr, sc]];
        const visited = new Set([`${sr}_${sc}`]);
        let idx = 0;
        while (idx < cluster.length) {
          const [cr, cc] = cluster[idx++];
          for (const [nr, nc] of getNeighbors(cr, cc)) {
            const key = `${nr}_${nc}`;
            if (!visited.has(key) && grid[nr][nc] === color) {
              visited.add(key);
              cluster.push([nr, nc]);
            }
          }
        }

        if (cluster.length >= 3) {
          api.sfx('pop');
          const hitPos = cellCenter(sr, sc);
          VFX.spawnRipple(ripples, hitPos.x, hitPos.y, 76 + cluster.length * 10, PALETTE[color].hex, { color2: '#FEF08A', dur: 0.56, lineW: 5 });
          cluster.forEach(([cr, cc]) => {
            const pos = cellCenter(cr, cc);
            api.particles(pos.x, pos.y, [PALETTE[color].hex, '#FFFFFF', '#FEF08A'], 12);
            VFX.spawnRipple(ripples, pos.x, pos.y, 44, PALETTE[color].hex, { color2: '#FFFFFF', dur: 0.44, lineW: 3.5 });
            spawnStarRain(pos.x, pos.y, 5, PALETTE[color].hex);
            grid[cr][cc] = -1;
          });
          poppedTotal += cluster.length;
          score += cluster.length * 20;

          // 2. 檢查未連通至頂排的懸空泡泡串，整串掉落加分！
          const anchored = new Set();
          const q = [];
          for (let c = 0; c < grid[0].length; c++) {
            if (grid[0][c] >= 0) {
              anchored.add(`0_${c}`);
              q.push([0, c]);
            }
          }
          let qi = 0;
          while (qi < q.length) {
            const [qr, qc] = q[qi++];
            for (const [nr, nc] of getNeighbors(qr, qc)) {
              const k = `${nr}_${nc}`;
              if (!anchored.has(k) && grid[nr][nc] >= 0) {
                anchored.add(k);
                q.push([nr, nc]);
              }
            }
          }

          let droppedCount = 0;
          for (let r = 0; r < MAX_ROWS; r++) {
            for (let c = 0; c < grid[r].length; c++) {
              if (grid[r][c] >= 0 && !anchored.has(`${r}_${c}`)) {
                const pos = cellCenter(r, c);
                fallingBubbles.push({
                  x: pos.x,
                  y: pos.y,
                  vx: (Math.random() - 0.5) * 90,
                  vy: -60 - Math.random() * 60,
                  color: grid[r][c],
                  sparkAcc: 0
                });
                VFX.spawnRipple(ripples, pos.x, pos.y, 38, '#FEF08A', { color2: PALETTE[grid[r][c]].hex, dur: 0.42, lineW: 3 });
                grid[r][c] = -1;
                droppedCount++;
              }
            }
          }

          safeShake(api, Math.min(5.5, 1.8 + cluster.length * 0.45 + droppedCount * 0.35));
          if (cluster.length >= 4 || droppedCount > 0) {
            safeHitstop(api, 0.035);
            safeFlash(api, '#E0F2FE', 0.18);
            safeIntensity(Math.min(1, 0.45 + (cluster.length + droppedCount) * 0.08));
          }

          if (droppedCount > 0) {
            poppedTotal += droppedCount;
            score += droppedCount * 35;
            api.sfx('star');
            api.popupText(hitPos.x, hitPos.y, `🌈 懸空掉落 +${droppedCount} 顆！`, '#F59E0B');
          } else {
            api.popupText(hitPos.x, hitPos.y, `啵啵 +${cluster.length * 20}`, PALETTE[color].hex);
          }
        } else {
          const pos = cellCenter(sr, sc);
          VFX.spawnRipple(ripples, pos.x, pos.y, 32, PALETTE[color].hex, { color2: '#FFFFFF', dur: 0.36, lineW: 2.8, doubleRing: false });
        }

        updateHUD();

        // 檢查過關（消滿目標數量 或 清空頂排）
        const rem = countRemaining();
        if (poppedTotal >= goalPopped || rem.cnt === 0 || rem.topCnt === 0) {
          ended = true;
          safeHitstop(api, 0.045);
          safeFlash(api, '#FEF08A', 0.24);
          safeShake(api, 4.5);
          safeIntensity(0.95);
          api.setTimeout(() => {
            api.winLevel(3, score + 150, `神準泡泡射手！共消除 ${poppedTotal} 顆彩虹泡泡過關！`);
          }, 550);
          return;
        }

        // 檢查是否堆到底線（第 10 排）
        const bottomReached = grid[MAX_ROWS - 1].some(v => v >= 0);
        if (bottomReached) {
          ended = true;
          api.setTimeout(() => {
            api.loseLevel('泡泡太靠近發射器囉！利用左右牆壁反彈瞄準上層同色泡泡試試看！');
          }, 550);
          return;
        }

        curColor = nextColor;
        nextColor = pickAvailableColor();
      }

      // 計算含牆壁反彈發光折射點標記的瞄準軌跡
      function traceAimPath() {
        const pts = [{ x: launcherX, y: launcherY, bounce: false }];
        let x = launcherX;
        let y = launcherY;
        let vx = Math.cos(aimAngle) * 10;
        let vy = Math.sin(aimAngle) * 10;
        for (let step = 0; step < 95; step++) {
          x += vx;
          y += vy;
          if (x <= boxX + R) {
            x = boxX + R;
            vx = -vx;
            pts.push({ x, y, bounce: true });
          } else if (x >= boxX + boxW - R) {
            x = boxX + boxW - R;
            vx = -vx;
            pts.push({ x, y, bounce: true });
          }
          if (y <= boxY + R + 6) {
            pts.push({ x, y: boxY + R + 6, bounce: false });
            break;
          }
          let hit = false;
          for (let r = 0; r < MAX_ROWS && !hit; r++) {
            for (let c = 0; c < grid[r].length; c++) {
              if (grid[r][c] < 0) continue;
              const pos = cellCenter(r, c);
              if (Math.hypot(x - pos.x, y - pos.y) <= R * 1.85) {
                pts.push({ x, y, bounce: false });
                hit = true;
                break;
              }
            }
          }
          if (hit) break;
          if (step === 94) pts.push({ x, y, bounce: false });
        }
        return pts;
      }

      initGrid();
      updateHUD();
      api.clearHotspots();
      api.addHotspot('swap_bubble', 36, 365, 120, 88, '點這裡可以交換下一顆泡泡顏色', null, false);
      api.setPrompt(`第 ${lv} 關：移動滑鼠用反彈虛線瞄準，消滿 ${goalPopped} 顆泡泡或清空頂排就過關！`, true);

      let aimingTouch = false;

      api.onPointerMove((px, py) => {
        updateAimFromPointer(px, py);
      });

      api.onPointerDown((px, py) => {
        if (ended || shot) return;
        // 左下角點擊交換待發泡泡顏色
        if (px >= 32 && px <= 162 && py >= 355 && py <= 460) {
          const tmp = curColor;
          curColor = nextColor;
          nextColor = tmp;
          aimingTouch = false;
          api.sfx('bounce');
          VFX.spawnRipple(ripples, 96, 422, 42, PALETTE[curColor].hex, { color2: '#FFFFFF', dur: 0.38, lineW: 3 });
          api.popupText(96, 355, '已交換泡泡！', '#0284C7');
          return;
        }
        updateAimFromPointer(px, py);
        aimingTouch = true;
      });

      api.onPointerUp((px, py) => {
        if (!aimingTouch) return;
        aimingTouch = false;
        if (ended || shot) return;
        updateAimFromPointer(px, py);
        const speed = 760;
        shot = {
          x: launcherX,
          y: launcherY,
          vx: Math.cos(aimAngle) * speed,
          vy: Math.sin(aimAngle) * speed,
          color: curColor
        };
        shotTrail = [];
        launchRecoil = 1.0;
        VFX.spawnRipple(ripples, launcherX, launcherY, 46, PALETTE[curColor].hex, { color2: '#FEF08A', dur: 0.36, lineW: 3.5 });
        api.sfx('jump');
      });

      api.onUpdate((dt) => {
        VFX.updateRipples(ripples, dt);
        VFX.updateParticles(starRain, dt);
        if (launchRecoil > 0) launchRecoil = Math.max(0, launchRecoil - dt * 6);
        for (let i = shotTrail.length - 1; i >= 0; i--) {
          shotTrail[i].age += dt;
          if (shotTrail[i].age >= 0.22) shotTrail.splice(i, 1);
        }

        // 掉落懸空泡泡物理動畫與連續星雨尾流
        for (let i = fallingBubbles.length - 1; i >= 0; i--) {
          const fb = fallingBubbles[i];
          fb.x += fb.vx * dt;
          fb.y += fb.vy * dt;
          fb.vy += 980 * dt;
          fb.sparkAcc = (fb.sparkAcc || 0) + dt;
          if (fb.sparkAcc >= 0.05) {
            fb.sparkAcc = 0;
            starRain.push({
              x: fb.x + (Math.random() - 0.5) * 14,
              y: fb.y,
              vx: (Math.random() - 0.5) * 30,
              vy: -25 - Math.random() * 25,
              g: 120,
              drag: 0.98,
              r: 4.2 + Math.random() * 2.5,
              rot: Math.random() * Math.PI,
              vrot: 6,
              color: Math.random() < 0.5 ? '#FEF08A' : PALETTE[fb.color].hex,
              kind: 'sparkle',
              age: 0,
              life: 0.42
            });
          }
          if (fb.y > api.H + 30) {
            api.particles(fb.x, api.H - 18, [PALETTE[fb.color].hex, '#FEF08A', '#FFFFFF'], 8);
            spawnStarRain(fb.x, api.H - 14, 6, PALETTE[fb.color].hex);
            VFX.spawnRipple(ripples, fb.x, api.H - 16, 48, '#FEF08A', { color2: PALETTE[fb.color].hex, dur: 0.45, lineW: 3.5 });
            fallingBubbles.splice(i, 1);
          }
        }

        if (!shot || ended) return;
        const subSteps = 3;
        const subDt = dt / subSteps;
        for (let s = 0; s < subSteps; s++) {
          shot.x += shot.vx * subDt;
          shot.y += shot.vy * subDt;

          if (shot.x <= boxX + R) {
            shot.x = boxX + R;
            shot.vx = Math.abs(shot.vx);
            api.sfx('bounce');
            safeShake(api, 1.3);
            VFX.spawnRipple(ripples, boxX + 4, shot.y, 38, '#7DD3FC', { color2: '#FEF08A', dur: 0.36, lineW: 3.2 });
            spawnStarRain(boxX + 10, shot.y, 4, '#7DD3FC');
          } else if (shot.x >= boxX + boxW - R) {
            shot.x = boxX + boxW - R;
            shot.vx = -Math.abs(shot.vx);
            api.sfx('bounce');
            safeShake(api, 1.3);
            VFX.spawnRipple(ripples, boxX + boxW - 4, shot.y, 38, '#7DD3FC', { color2: '#FEF08A', dur: 0.36, lineW: 3.2 });
            spawnStarRain(boxX + boxW - 10, shot.y, 4, '#7DD3FC');
          }

          if (shot.y <= boxY + R + 6) {
            const landed = shot;
            shot = null;
            shotTrail = [];
            snapAndResolve(landed.x, boxY + R + 6, landed.color);
            break;
          }

          let collided = false;
          for (let r = 0; r < MAX_ROWS && !collided; r++) {
            for (let c = 0; c < grid[r].length; c++) {
              if (grid[r][c] < 0) continue;
              const pos = cellCenter(r, c);
              if (Math.hypot(shot.x - pos.x, shot.y - pos.y) <= R * 1.86) {
                collided = true;
                break;
              }
            }
          }
          if (collided) {
            const landed = shot;
            shot = null;
            shotTrail = [];
            snapAndResolve(landed.x, landed.y, landed.color);
            break;
          }
        }
        if (shot) {
          shotTrail.push({ x: shot.x, y: shot.y, color: PALETTE[shot.color].hex, age: 0 });
          if (shotTrail.length > 10) shotTrail.shift();
        }
      });

      // 純手繪彩虹薄膜反光立體泡泡＋可愛小表情
      function drawHappyBubble(ctx, x, y, r, hexColor, mood, elapsed) {
        const rr = Math.max(2, r);
        const t = elapsed || 0;
        api.draw.glossyBall(ctx, x, y, rr, hexColor, '#FFFFFF');
        ctx.save();
        // 彩虹肥皂薄膜折射弧光（青色／洋紅／金光隨時間微動）
        const phase = Math.sin(t * 2.4 + x * 0.025 + y * 0.02);
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.58)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, rr * 0.82), -Math.PI * 0.82 + phase * 0.14, -Math.PI * 0.25 + phase * 0.14);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(244, 114, 182, 0.50)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, rr * 0.74), 0.12 * Math.PI - phase * 0.12, 0.68 * Math.PI - phase * 0.12);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(254, 240, 138, 0.58)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, rr * 0.64), 0.35 * Math.PI, 0.82 * Math.PI);
        ctx.stroke();

        // 右下微光亮點
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.beginPath();
        ctx.arc(x + rr * 0.34, y + rr * 0.36, Math.max(0.8, rr * 0.11), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        api.draw.cuteFace(ctx, x, y + 1, rr * 0.76, mood || 'happy');
      }

      // 右側提示卡專屬手繪七彩透明泡泡群圖示（零系統缺字風險）
      function drawBubbleClusterIcon(ctx, cx, cy) {
        const list = [
          { dx: -12, dy: 6, r: 16, col: '#38BDF8', mood: 'happy' },
          { dx: 13, dy: -8, r: 13, col: '#FB7185', mood: 'wink' },
          { dx: 10, dy: 14, r: 9, col: '#FACC15', mood: 'happy' }
        ];
        list.forEach(b => {
          api.draw.glossyBall(ctx, cx + b.dx, cy + b.dy, b.r, b.col, '#FFFFFF');
          if (b.r >= 12) api.draw.cuteFace(ctx, cx + b.dx, cy + b.dy + 1, b.r * 0.75, b.mood);
        });
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'ocean', elapsed);

        // 左側資訊與交換泡泡卡
        VFX.drawCardAura(ctx, 22, 60, 142, 165, 22, '#38BDF8', false, elapsed);
        api.draw.roundRect(ctx, 22, 60, 142, 165, 22, 'rgba(255,255,255,0.94)', '#38BDF8', 4);
        VFX.drawCardTopSheen(ctx, 22, 60, 142, 165, 22);
        api.draw.text(ctx, '🎯 過關目標', 93, 96, 20, '#0369A1');
        api.draw.text(ctx, `${poppedTotal} / ${goalPopped}`, 93, 138, 26, '#0F172A');
        api.draw.text(ctx, '或清空頂排！', 93, 178, 17, '#0284C7');

        VFX.drawCardAura(ctx, 32, 355, 128, 102, 22, '#F472B6', !shot && !ended, elapsed);
        api.draw.roundRect(ctx, 32, 355, 128, 102, 22, 'rgba(255,255,255,0.94)', '#F472B6', 4);
        VFX.drawCardTopSheen(ctx, 32, 355, 128, 102, 22);
        api.draw.text(ctx, '下一顆(點我換)', 96, 380, 15, '#9D174D');
        drawHappyBubble(ctx, 96, 422, R, PALETTE[nextColor].hex, 'wink', elapsed);

        // 右側小技巧提示卡
        VFX.drawCardAura(ctx, 636, 95, 144, 210, 22, '#FACC15', false, elapsed);
        api.draw.roundRect(ctx, 636, 95, 144, 210, 22, 'rgba(255,255,255,0.94)', '#FACC15', 4);
        VFX.drawCardTopSheen(ctx, 636, 95, 144, 210, 22);
        drawBubbleClusterIcon(ctx, 708, 142);
        api.draw.text(ctx, '反彈秘訣', 708, 190, 20, '#B45309');
        api.draw.text(ctx, '瞄準左右牆壁', 708, 224, 16, '#475569');
        api.draw.text(ctx, '打斷上層連接', 708, 250, 16, '#475569');
        api.draw.text(ctx, '整串掉落超爽！', 708, 276, 16, '#EA580C');

        // 中央立體海洋水晶射擊框（左右折射邊緣高光）
        api.draw.roundRect(ctx, boxX - 8, boxY - 6, boxW + 16, boxH + 12, 20, 'rgba(15,23,42,0.62)', '#7DD3FC', 5);
        ctx.save();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(boxX - 2, boxY + 14);
        ctx.lineTo(boxX - 2, boxY + boxH - 14);
        ctx.moveTo(boxX + boxW + 2, boxY + 14);
        ctx.lineTo(boxX + boxW + 2, boxY + boxH - 14);
        ctx.stroke();
        ctx.restore();

        // 底部警戒虛線
        const warnY = boxY + (MAX_ROWS - 1) * ROW_H + 8;
        ctx.save();
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = 'rgba(248,113,113,0.68)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(boxX + 6, warnY);
        ctx.lineTo(boxX + boxW - 6, warnY);
        ctx.stroke();
        ctx.restore();

        // 繪製頂端彩虹薄膜反光泡泡群
        for (let r = 0; r < MAX_ROWS; r++) {
          for (let c = 0; c < grid[r].length; c++) {
            const colId = grid[r][c];
            if (colId < 0) continue;
            const pos = cellCenter(r, c);
            drawHappyBubble(ctx, pos.x, pos.y, R - 1, PALETTE[colId].hex, (r + c) % 5 === 0 ? 'wink' : 'happy', elapsed);
          }
        }

        // 繪製掉落中的懸空泡泡
        fallingBubbles.forEach(fb => {
          drawHappyBubble(ctx, fb.x, fb.y, R - 1, PALETTE[fb.color].hex, 'surprised', elapsed);
        });

        // 繪製發光瞄準虛線＋動態流動光點＋牆面反彈發光折射點
        if (!shot && !ended) {
          const pts = traceAimPath();
          const curHex = PALETTE[curColor].hex;
          ctx.save();
          // 外層發光虛線
          ctx.setLineDash([8, 8]);
          ctx.lineDashOffset = -elapsed * 34;
          ctx.strokeStyle = curHex;
          ctx.globalAlpha = 0.42;
          ctx.lineWidth = 8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          pts.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.stroke();

          // 內層亮金虛線
          ctx.globalAlpha = 0.94;
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.setLineDash([]);

          // 動態流動光點沿整條折線滑行
          const segLens = [];
          let totalLen = 0;
          for (let i = 0; i < pts.length - 1; i++) {
            const dl = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
            segLens.push(dl);
            totalLen += dl;
          }
          if (totalLen > 10) {
            const spacing = 34;
            const offset = (elapsed * 95) % spacing;
            for (let d = offset; d < totalLen; d += spacing) {
              let acc = 0;
              for (let i = 0; i < segLens.length; i++) {
                if (d <= acc + segLens[i] || i === segLens.length - 1) {
                  const u = segLens[i] > 0.1 ? (d - acc) / segLens[i] : 0;
                  const bx = pts[i].x + (pts[i + 1].x - pts[i].x) * u;
                  const by = pts[i].y + (pts[i + 1].y - pts[i].y) * u;
                  ctx.fillStyle = '#FFFFFF';
                  ctx.beginPath();
                  ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
                  ctx.fill();
                  VFX.drawSparkle(ctx, bx, by, 5.5, '#FEF08A', 0.85, elapsed * 3);
                  break;
                }
                acc += segLens[i];
              }
            }
          }

          // 牆面反彈發光折射點（脈動菱星＋青金折射光環）
          pts.forEach((pt, idx) => {
            if (!pt.bounce) return;
            const br = Math.max(4, 15 + Math.sin(elapsed * 9 + idx) * 3);
            const bg = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, br);
            bg.addColorStop(0, 'rgba(255,255,255,0.95)');
            bg.addColorStop(0.45, 'rgba(56,189,248,0.72)');
            bg.addColorStop(1, 'rgba(56,189,248,0)');
            ctx.fillStyle = bg;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, br, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, Math.max(3, 9 + Math.sin(elapsed * 8) * 1.8), 0, Math.PI * 2);
            ctx.stroke();
            VFX.drawSparkle(ctx, pt.x, pt.y, 11, '#FFFFFF', 0.95, elapsed * 4);
          });

          // 落點旋轉光環準星
          const endPt = pts[pts.length - 1];
          ctx.translate(endPt.x, endPt.y);
          ctx.rotate(elapsed * 3);
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(0, 0, 11, 0, Math.PI * 2);
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.8;
          ctx.stroke();
          ctx.restore();
        }

        // 發射台底部旋轉雙層魔法光環（同色能量輝光＋旋轉符文虛線環＋星點）
        ctx.save();
        const curColHex = PALETTE[curColor].hex;
        const haloR = Math.max(12, 46 + Math.sin(elapsed * 5) * 3);
        const haloG = ctx.createRadialGradient(launcherX, launcherY, 4, launcherX, launcherY, haloR);
        haloG.addColorStop(0, 'rgba(255,255,255,0.45)');
        haloG.addColorStop(0.45, curColHex);
        haloG.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = haloG;
        ctx.beginPath();
        ctx.arc(launcherX, launcherY, haloR, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.85;
        ctx.translate(launcherX, launcherY);
        ctx.save();
        ctx.rotate(elapsed * 1.4);
        ctx.strokeStyle = '#7DD3FC';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, 38, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          VFX.drawSparkle(ctx, Math.cos(a) * 38, Math.sin(a) * 38, 6.5, '#FEF08A', 0.95, elapsed * 3);
        }
        ctx.restore();

        ctx.save();
        ctx.rotate(-elapsed * 2.1);
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, 29, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.restore();

        // 發射砲塔（含後座力微彈與金屬光澤）
        ctx.save();
        ctx.translate(launcherX, launcherY);
        ctx.rotate(aimAngle + Math.PI / 2);
        const kick = launchRecoil * 7;
        api.draw.roundRect(ctx, -12, -38 + kick, 24, 38, 8, '#FACC15', '#FFFFFF', 3);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(-7, -34 + kick, 6, 26);
        ctx.restore();

        api.draw.roundRect(ctx, launcherX - 38, launcherY + 6, 76, 22, 10, '#38BDF8', '#FFFFFF', 3);
        VFX.drawCardTopSheen(ctx, launcherX - 38, launcherY + 6, 76, 22, 10);

        // 飛行泡泡光尾
        if (shotTrail.length) {
          ctx.save();
          shotTrail.forEach(tr => {
            const a = Math.max(0, 1 - tr.age / 0.22) * 0.45;
            const trR = Math.max(2, (R - 2) * (1 - tr.age / 0.24));
            ctx.globalAlpha = a;
            ctx.fillStyle = tr.color;
            ctx.beginPath();
            ctx.arc(tr.x, tr.y, trR, 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.restore();
        }

        if (!shot) {
          drawHappyBubble(ctx, launcherX, launcherY, R, PALETTE[curColor].hex, 'happy', elapsed);
        } else {
          drawHappyBubble(ctx, shot.x, shot.y, R, PALETTE[shot.color].hex, 'excited', elapsed);
        }

        // 連爆能量波紋與掉落星雨粒子
        VFX.drawRipples(ctx, ripples);
        VFX.drawParticles(ctx, starRain);
      });
    }
  });

  // ===========================================================================
  // 097 環保小尖兵垃圾分類
  // ===========================================================================
  registerGame({
    id: 'g097',
    num: 97,
    title: '環保小尖兵垃圾分類',
    category: 'board_sci',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: '臺灣生活素養',
    icon: '♻️',
    bgmTrack: 0,
    rulesText: '把輸送帶送來的物品拖曳或點選投進正確的回收桶，聽語音學臺灣環保小知識！',
    setup(api) {
      const lv = api.level;
      const BINS = [
        { id: 'plastic_metal', name: '塑膠金屬回收', short: '塑膠金屬', icon: '♻️', color: '#2563EB', light: '#DBEAFE' },
        { id: 'paper',         name: '紙類回收',     short: '紙類回收', icon: '📄', color: '#16A34A', light: '#DCFCE7' },
        { id: 'food',          name: '廚餘桶',       short: '廚餘桶',   icon: '🍎', color: '#EA580C', light: '#FFEDD5' },
        { id: 'battery',       name: '有害電池回收', short: '有害電池', icon: '🔋', color: '#9333EA', light: '#F3E8FF' },
        { id: 'trash',         name: '一般垃圾',     short: '一般垃圾', icon: '🗑️', color: '#475569', light: '#F1F5F9' }
      ];

      const ITEMS_DB = [
        { name: '寶特瓶', emoji: '🥤', bin: 'plastic_metal', tip: '寶特瓶沖乾淨壓扁回收，可以抽絲做成環保運動衣喔！' },
        { name: '鐵鋁罐', emoji: '🥫', bin: 'plastic_metal', tip: '鐵鋁罐回收重新熔煉，比開採新礦石省下九成電力喔！' },
        { name: '牛奶塑膠瓶', emoji: '🍼', bin: 'plastic_metal', tip: '乾淨塑膠瓶屬於塑膠容器回收，能再製成生活用品！' },
        { name: '快遞紙箱', emoji: '📦', bin: 'paper', tip: '紙箱撕掉膠帶攤平回收，可以拯救森林裡好多大樹喔！' },
        { name: '舊報紙', emoji: '📰', bin: 'paper', tip: '舊報紙整理好放進紙類回收，就能變成再生紙漿喔！' },
        { name: '舊雜誌書本', emoji: '📚', bin: 'paper', tip: '不看的舊雜誌回收再利用，節約珍貴的造紙水資源！' },
        { name: '香蕉皮', emoji: '🍌', bin: 'food', tip: '香蕉皮放進廚餘桶，發酵後可以變成滋養土壤的有機堆肥！' },
        { name: '蘋果核', emoji: '🍎', bin: 'food', tip: '啃完的蘋果核屬於廚餘，千萬別混進紙類或塑膠桶喔！' },
        { name: '西瓜皮', emoji: '🍉', bin: 'food', tip: '水果皮投進廚餘桶，能讓垃圾減量又做成營養肥料！' },
        { name: '廢乾電池', emoji: '🔋', bin: 'battery', tip: '廢電池含有重金屬，專桶回收才不會污染大地與水源喔！' },
        { name: '壞鈕扣電池', emoji: '⌚', bin: 'battery', tip: '手錶裡的小鈕扣電池也要放進有害電池回收桶喔！' },
        { name: '舊行動電源', emoji: '📱', bin: 'battery', tip: '舊行動電源裡面是鋰電池，一定要交給電池回收不能亂丟！' },
        { name: '髒衛生紙', emoji: '🗑️', bin: 'trash', tip: '擦過的髒衛生紙纖維太短又有污垢，要丟一般垃圾不能回收喔！' },
        { name: '用過的竹筷', emoji: '🥢', bin: 'trash', tip: '用過的免洗竹筷屬於一般垃圾，出門自備環保筷最棒了！' },
        { name: '破陶瓷碗', emoji: '🥣', bin: 'trash', tip: '破掉的陶瓷碗不是塑膠也不是玻璃瓶，包好丟一般垃圾喔！' }
      ];

      const goal = 6 + lv * 2;
      let sortedCount = 0;
      let score = 0;
      let streak = 0;
      let won = false;
      const beltY = 188;
      const beltSpeed = 42 + lv * 6;
      const itemsOnBelt = [];
      const ecoRipples = [];
      const ecoSparks = [];
      const absorbFx = [];
      let spawnTimer = 0.2;
      let draggingItem = null;
      let selectedItem = null;
      let flyingItem = null; // 點選投遞拋物線動畫

      // 計算五個大分類桶座標
      const binW = 140;
      const binH = 152;
      const gap = 14;
      const startX = (api.W - (BINS.length * binW + (BINS.length - 1) * gap)) / 2; // 22
      const binY = 324;
      BINS.forEach((b, i) => {
        b.x = startX + i * (binW + gap);
        b.y = binY;
        b.w = binW;
        b.h = binH;
        b.bounce = 0;
        b.glow = 0;
        b.wobble = 0;
      });

      function updateHUD() {
        api.setScore(`已分類 ${sortedCount} / ${goal} 件`, `${score} 分`);
      }

      function spawnItem() {
        if (itemsOnBelt.length >= 4) return;
        // 確保不與左端剛出來的物品重疊
        if (itemsOnBelt.some(it => !it.dragging && it.x < 185)) return;
        const data = ITEMS_DB[Math.floor(Math.random() * ITEMS_DB.length)];
        const item = {
          uid: 'eco_' + Math.random().toString(36).slice(2),
          data,
          x: 65,
          y: beltY - 26,
          dragging: false
        };
        itemsOnBelt.push(item);
        if (!selectedItem) selectedItem = item;
      }

      for (let i = 0; i < 3; i++) {
        const data = ITEMS_DB[(i * 3 + Math.floor(Math.random() * 3)) % ITEMS_DB.length];
        itemsOnBelt.push({
          uid: 'eco_init_' + i,
          data,
          x: 150 + i * 210,
          y: beltY - 26,
          dragging: false
        });
      }
      selectedItem = itemsOnBelt[itemsOnBelt.length - 1];

      function syncHotspots() {
        api.clearHotspots();
        BINS.forEach(b => {
          api.addHotspot('bin_' + b.id, b.x, b.y, b.w, b.h, b.name, null, false);
        });
        itemsOnBelt.forEach(it => {
          api.addHotspot(it.uid, it.x - 42, it.y - 42, 84, 84, it.data.name, null, false);
        });
      }

      function judgeSort(item, bin) {
        const idx = itemsOnBelt.indexOf(item);
        const binCx = bin.x + bin.w / 2;
        const binMouthY = bin.y + 18;
        if (item.data.bin === bin.id) {
          if (idx >= 0) itemsOnBelt.splice(idx, 1);
          if (selectedItem === item) {
            selectedItem = itemsOnBelt.length ? itemsOnBelt[itemsOnBelt.length - 1] : null;
          }
          sortedCount++;
          streak++;
          const bonus = streak >= 3 ? 10 : 0;
          score += 25 + bonus;
          bin.bounce = 1;
          bin.glow = 1;
          updateHUD();

          // 環保綠光吸收入桶動態特效＋雙層綠金星芒波紋
          absorbFx.push({
            sx: item.x,
            sy: item.y,
            tx: binCx,
            ty: binMouthY + 12,
            emoji: item.data.emoji,
            color: bin.color,
            age: 0,
            dur: 0.36
          });
          VFX.spawnRipple(ecoRipples, binCx, binMouthY + 14, 82, '#22C55E', { color2: '#FDE047', dur: 0.62, lineW: 5 });
          VFX.spawnRipple(ecoRipples, binCx, binMouthY + 14, 52, '#4ADE80', { color2: '#FFFFFF', dur: 0.44, lineW: 3.5 });
          for (let k = 0; k < 14; k++) {
            const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
            const spd = 70 + Math.random() * 140;
            ecoSparks.push({
              x: binCx + (Math.random() - 0.5) * 44,
              y: binMouthY + 8,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 35,
              g: 160,
              drag: 0.98,
              r: 5 + Math.random() * 4.5,
              rot: Math.random() * Math.PI,
              vrot: (Math.random() - 0.5) * 8,
              color: k % 3 === 0 ? '#FEF08A' : (k % 2 === 0 ? '#4ADE80' : '#22C55E'),
              kind: 'sparkle',
              age: 0,
              life: 0.58 + Math.random() * 0.3
            });
          }

          api.sfx('correct');
          if (streak >= 2) {
            api.note(64 + Math.min(12, streak * 2), 0.14, 'triangle');
          }
          safeShake(api, 2.0);
          safeFlash(api, '#DCFCE7', 0.14);
          safeIntensity(Math.min(0.9, 0.3 + streak * 0.12));
          api.particles(binCx, bin.y + 24, ['#22C55E', '#4ADE80', '#FDE047', bin.color], 22);
          api.popupText(binCx, bin.y - 18, streak >= 2 ? `✨ ${item.data.name}！連對 x${streak}` : `✅ ${item.data.name} 分對囉！`, '#16A34A');
          api.setPrompt(`好棒！${item.data.tip}`, true);

          if (sortedCount >= goal && !won) {
            won = true;
            safeHitstop(api, 0.04);
            safeFlash(api, '#BBF7D0', 0.24);
            safeShake(api, 4.0);
            safeIntensity(0.95);
            api.setTimeout(() => {
              api.winLevel(3, score + 100, `太讚了！你成功分對 ${sortedCount} 件資源，是守護地球的環保小尖兵！`);
            }, 950);
          } else if (!won && itemsOnBelt.length === 0) {
            spawnItem();
          }
        } else {
          const rightBin = BINS.find(b => b.id === item.data.bin);
          streak = 0;
          bin.wobble = 1;
          safeIntensity(0.25);
          api.sfx('wrong');
          item.dragging = false;
          item.y = beltY - 26;
          item.x = Math.max(90, Math.min(api.W - 90, item.x));
          api.popupText(binCx, bin.y - 18, `❌ 應放「${rightBin.short}」喔`, '#E11D48');
          api.setPrompt(`哎呀！「${item.data.name}」要投進「${rightBin.name}」才對喔，再試一下！`, true);
        }
      }

      updateHUD();
      syncHotspots();
      api.setPrompt(`第 ${lv} 關：拖曳輸送帶上的物品，或點物品再點下方分類桶，分對 ${goal} 件過關！`, true);

      api.onPointerDown((px, py) => {
        if (won || flyingItem) return;
        // 1. 檢查是否點到輸送帶上的物品（支援直接拖曳 或 點選切換目標）
        for (let i = itemsOnBelt.length - 1; i >= 0; i--) {
          const it = itemsOnBelt[i];
          if (Math.hypot(px - it.x, py - it.y) <= 50) {
            draggingItem = it;
            selectedItem = it;
            it.dragging = true;
            api.sfx('pop');
            api.speak(it.data.name);
            return;
          }
        }
        // 2. 檢查是否直接點選下方的分類桶（將目前已選取或最前方物品投進去）
        for (const b of BINS) {
          if (px >= b.x - 6 && px <= b.x + b.w + 6 && py >= b.y - 10 && py <= b.y + b.h + 10) {
            const targetItem = (selectedItem && itemsOnBelt.includes(selectedItem))
              ? selectedItem
              : (itemsOnBelt.length ? itemsOnBelt.reduce((a, c) => (c.x > a.x ? c : a), itemsOnBelt[0]) : null);
            if (!targetItem) return;
            api.sfx('jump');
            flyingItem = {
              item: targetItem,
              bin: b,
              sx: targetItem.x,
              sy: targetItem.y,
              tx: b.x + b.w / 2,
              ty: b.y + 36,
              t: 0
            };
            return;
          }
        }
      });

      api.onPointerMove((px, py) => {
        if (draggingItem) {
          draggingItem.x = px;
          draggingItem.y = py;
        }
      });

      api.onPointerUp((px, py) => {
        if (!draggingItem) return;
        const item = draggingItem;
        draggingItem = null;
        item.dragging = false;

        const hitBin = BINS.find(b =>
          (px >= b.x - 10 && px <= b.x + b.w + 10 && py >= b.y - 32 && py <= b.y + b.h + 14) ||
          (item.x >= b.x - 10 && item.x <= b.x + b.w + 10 && item.y >= b.y - 32 && item.y <= b.y + b.h + 14)
        );
        if (hitBin) {
          judgeSort(item, hitBin);
        } else {
          item.y = beltY - 26;
          item.x = Math.max(70, Math.min(api.W - 70, item.x));
        }
      });

      api.onUpdate((dt) => {
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnItem();
          spawnTimer = Math.max(1.3, 2.5 - lv * 0.1);
        }

        itemsOnBelt.forEach(it => {
          if (!it.dragging && (!flyingItem || flyingItem.item !== it)) {
            it.x += beltSpeed * dt;
            if (it.x > api.W - 55) {
              it.x = 65; // 循環回左端，不懲罰小朋友
            }
          }
        });

        if (flyingItem) {
          flyingItem.t += dt / 0.28;
          const t = Math.min(1, flyingItem.t);
          flyingItem.item.x = flyingItem.sx + (flyingItem.tx - flyingItem.sx) * t;
          flyingItem.item.y = flyingItem.sy + (flyingItem.ty - flyingItem.sy) * t - Math.sin(t * Math.PI) * 65;
          if (t >= 1) {
            const done = flyingItem;
            flyingItem = null;
            judgeSort(done.item, done.bin);
          }
        }

        BINS.forEach(b => {
          if (b.bounce > 0) b.bounce = Math.max(0, b.bounce - dt * 3.8);
          if (b.glow > 0) b.glow = Math.max(0, b.glow - dt * 1.6);
          if (b.wobble > 0) b.wobble = Math.max(0, b.wobble - dt * 4.5);
        });
        VFX.updateRipples(ecoRipples, dt);
        VFX.updateParticles(ecoSparks, dt);
        for (let i = absorbFx.length - 1; i >= 0; i--) {
          absorbFx[i].age += dt;
          if (absorbFx[i].age >= absorbFx[i].dur) absorbFx.splice(i, 1);
        }

        syncHotspots();
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'sunny', elapsed);

        // 場景光影層次：斜射體積暖陽光束與飄浮陽光微塵
        ctx.save();
        for (let i = 0; i < 3; i++) {
          const rx = 120 + i * 245 + Math.sin(elapsed * 0.55 + i) * 18;
          const beamG = ctx.createLinearGradient(rx, 0, rx + 70, 460);
          beamG.addColorStop(0, 'rgba(254, 249, 195, 0.22)');
          beamG.addColorStop(1, 'rgba(254, 249, 195, 0)');
          ctx.fillStyle = beamG;
          ctx.beginPath();
          ctx.moveTo(rx, 0);
          ctx.lineTo(rx + 64, 0);
          ctx.lineTo(rx + 158, 470);
          ctx.lineTo(rx + 42, 470);
          ctx.closePath();
          ctx.fill();
        }
        // 飄浮光塵微粒
        for (let i = 0; i < 10; i++) {
          const dx = (i * 89 + elapsed * 14 + Math.sin(elapsed + i) * 20) % 800;
          const dy = 70 + ((i * 47 + Math.cos(elapsed * 0.9 + i) * 18) % 240);
          const da = 0.28 + 0.32 * Math.abs(Math.sin(elapsed * 2 + i));
          VFX.drawSparkle(ctx, dx, dy, 3.6 + (i % 2), '#FFFBEB', da, elapsed);
        }
        // 地面環保工作站台面陰影
        const floorG = ctx.createLinearGradient(0, 445, 0, 500);
        floorG.addColorStop(0, 'rgba(22, 101, 52, 0.14)');
        floorG.addColorStop(1, 'rgba(20, 83, 45, 0.28)');
        ctx.fillStyle = floorG;
        ctx.fillRect(-60, 448, 920, 52);
        ctx.restore();

        // 頂部環保知識標語板（含高光反光）
        api.draw.roundRect(ctx, 185, 16, 430, 50, 25, 'rgba(255,255,255,0.95)', '#16A34A', 4);
        VFX.drawCardTopSheen(ctx, 185, 16, 430, 50, 25);
        api.draw.text(ctx, '🌱 愛護臺灣地球：資源分類回收站', 400, 42, 22, '#14532D');

        // 環保連對動態獎勵徽章（不重疊頂部標題）
        if (streak >= 2) {
          const sPulse = 1 + Math.sin(elapsed * 8) * 0.04;
          ctx.save();
          ctx.translate(706, 41);
          ctx.scale(sPulse, sPulse);
          api.draw.roundRect(ctx, -68, -20, 136, 40, 20, '#16A34A', '#FEF08A', 3);
          api.draw.text(ctx, `🌿 連對 x${streak}`, 0, 1, 17, '#FFFFFF');
          ctx.restore();
        }

        // 輸送帶金屬立體底座支架與動態履帶
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.20)';
        ctx.fillRect(92, beltY + 38, 18, 42);
        ctx.fillRect(api.W - 110, beltY + 38, 18, 42);
        ctx.restore();
        api.draw.roundRect(ctx, 36, beltY + 5, api.W - 72, 42, 21, 'rgba(15,23,42,0.22)');
        api.draw.roundRect(ctx, 36, beltY, api.W - 72, 42, 21, '#334155', '#0F172A', 4);
        // 輸送帶上緣金屬反光與流動導引箭紋
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(58, beltY + 4, api.W - 116, 7);
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 4;
        const stripeOffset = (elapsed * beltSpeed) % 36;
        for (let x = 62 + stripeOffset; x < api.W - 62; x += 36) {
          ctx.beginPath();
          ctx.moveTo(x, beltY + 8);
          ctx.lineTo(x + 6, beltY + 21);
          ctx.lineTo(x, beltY + 34);
          ctx.stroke();
        }
        ctx.restore();
        // 左右旋轉齒輪轉輪
        [62, api.W - 62].forEach(wx => {
          api.draw.glossyBall(ctx, wx, beltY + 21, 16, '#64748B', '#CBD5E1');
          ctx.save();
          ctx.translate(wx, beltY + 21);
          ctx.rotate(elapsed * 2.6);
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-8, 0); ctx.lineTo(8, 0);
          ctx.moveTo(0, -8); ctx.lineTo(0, 8);
          ctx.stroke();
          ctx.restore();
        });

        // 下方五座高光立體彩色環保分類桶
        BINS.forEach(b => {
          const hover = api.pointer.x >= b.x && api.pointer.x <= b.x + b.w &&
                        api.pointer.y >= b.y - 15 && api.pointer.y <= b.y + b.h;
          const dy = hover ? -5 : -Math.sin(b.bounce * Math.PI) * 11;
          const wobX = b.wobble > 0 ? Math.sin(b.wobble * Math.PI * 5) * 6 * b.wobble : 0;
          const bx = b.x + wobX;
          const by = b.y + dy;
          const bcx = bx + b.w / 2;

          // 桶底落地接觸陰影
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
          ctx.beginPath();
          ctx.ellipse(bcx, b.y + b.h + 3, b.w * 0.48, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 答對時的環保綠光吸收入桶光柱
          if (b.glow > 0.02) {
            ctx.save();
            const pillarG = ctx.createLinearGradient(bcx, by - 68, bcx, by + 26);
            pillarG.addColorStop(0, 'rgba(74, 222, 128, 0)');
            pillarG.addColorStop(0.65, `rgba(74, 222, 128, ${(0.42 * b.glow).toFixed(2)})`);
            pillarG.addColorStop(1, `rgba(254, 240, 138, ${(0.58 * b.glow).toFixed(2)})`);
            ctx.fillStyle = pillarG;
            ctx.beginPath();
            ctx.moveTo(bx + 6, by - 68);
            ctx.lineTo(bx + b.w - 6, by - 68);
            ctx.lineTo(bx + b.w - 14, by + 24);
            ctx.lineTo(bx + 14, by + 24);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          // 立體桶身＋拋光光澤高光＋桶蓋微開互動感
          api.draw.roundRect(ctx, bx, by + 14, b.w, b.h - 14, 20, b.color, b.glow > 0.1 ? '#FEF08A' : '#FFFFFF', 4);
          // 圓柱感左緣拋光反光條與右側立體暗面
          ctx.save();
          VFX.roundPath(ctx, bx + 3, by + 16, b.w - 6, b.h - 18, 17);
          ctx.clip();
          const cylG = ctx.createLinearGradient(bx, by, bx + b.w, by);
          cylG.addColorStop(0, 'rgba(255,255,255,0.30)');
          cylG.addColorStop(0.24, 'rgba(255,255,255,0.08)');
          cylG.addColorStop(0.76, 'rgba(0,0,0,0)');
          cylG.addColorStop(1, 'rgba(15,23,42,0.22)');
          ctx.fillStyle = cylG;
          ctx.fillRect(bx, by + 14, b.w, b.h - 14);
          // 動態斜光掃過桶身
          const bSweep = ((elapsed * 0.25 + b.x * 0.002) % 2.8) - 0.5;
          const bsx = bx + bSweep * (b.w + 90);
          const bsg = ctx.createLinearGradient(bsx - 24, by, bsx + 24, by + b.h);
          bsg.addColorStop(0, 'rgba(255,255,255,0)');
          bsg.addColorStop(0.5, 'rgba(255,255,255,0.24)');
          bsg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = bsg;
          ctx.fillRect(bx, by + 14, b.w, b.h - 14);
          ctx.restore();

          // 桶蓋（懸停或吸收時微揚，透出柔和綠光投入口）
          const lidLift = (hover || draggingItem) ? -5 : (b.glow > 0.1 ? -7 * b.glow : 0);
          if (lidLift < -1) {
            api.draw.roundRect(ctx, bx + 10, by + 8, b.w - 20, 12, 6, b.glow > 0.1 ? '#4ADE80' : '#0F172A');
          }
          api.draw.roundRect(ctx, bx - 4, by + lidLift, b.w + 8, 24, 12, b.color, '#FFFFFF', 3);
          VFX.drawCardTopSheen(ctx, bx - 4, by + lidLift, b.w + 8, 24, 12);

          api.draw.roundRect(ctx, bx + 12, by + 34, b.w - 24, 72, 14, b.light, 'rgba(255,255,255,0.75)', 2);
          api.draw.emoji(ctx, b.icon, bcx, by + 70, 40);
          api.draw.text(ctx, b.short, bcx, by + 126, 18, '#FFFFFF', 'center', 'rgba(0,0,0,0.35)', 4);

          if (b.glow > 0.05) {
            VFX.drawSparkle(ctx, bx + 18, by + 16, 10 * b.glow, '#FEF08A', b.glow, elapsed * 5);
            VFX.drawSparkle(ctx, bx + b.w - 18, by + 22, 8 * b.glow, '#4ADE80', b.glow, -elapsed * 5);
          }
        });

        // 吸收入桶渦流縮放動態特效
        absorbFx.forEach(fx => {
          const p = Math.max(0, Math.min(1, fx.age / Math.max(0.05, fx.dur)));
          const ease = p * p;
          const x = fx.sx + (fx.tx - fx.sx) * ease;
          const y = fx.sy + (fx.ty - fx.sy) * ease;
          const sc = Math.max(0.15, 1 - p * 0.85);
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p);
          ctx.translate(x, y);
          ctx.rotate(p * Math.PI * 2.2);
          ctx.scale(sc, sc);
          const ag = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
          ag.addColorStop(0, 'rgba(74, 222, 128, 0.72)');
          ag.addColorStop(1, 'rgba(74, 222, 128, 0)');
          ctx.fillStyle = ag;
          ctx.beginPath();
          ctx.arc(0, 0, 34, 0, Math.PI * 2);
          ctx.fill();
          api.draw.emoji(ctx, fx.emoji, 0, 0, 40);
          ctx.restore();
        });

        // 輸送帶上的立體物品卡片
        itemsOnBelt.forEach(it => {
          const isSel = selectedItem === it;
          VFX.drawCardAura(ctx, it.x - 44, it.y - 44, 88, 84, 20, it.dragging ? '#F59E0B' : '#22C55E', it.dragging || isSel, elapsed);
          api.draw.roundRect(
            ctx,
            it.x - 44,
            it.y - 44,
            88,
            84,
            20,
            '#FFFFFF',
            it.dragging ? '#F59E0B' : (isSel ? '#22C55E' : '#38BDF8'),
            it.dragging || isSel ? 4.5 : 3
          );
          VFX.drawCardTopSheen(ctx, it.x - 44, it.y - 44, 88, 84, 20);
          api.draw.emoji(ctx, it.data.emoji, it.x, it.y - 9, 44);
          api.draw.text(ctx, it.data.name, it.x, it.y + 26, 15, '#1E293B');
        });

        // 環保綠光星芒波紋與星光粒子
        VFX.drawRipples(ctx, ecoRipples);
        VFX.drawParticles(ctx, ecoSparks);
      });
    }
  });

  // ===========================================================================
  // 098 太陽系八大行星探險
  // ===========================================================================
  registerGame({
    id: 'g098',
    num: 98,
    title: '太陽系八大行星探險',
    category: 'board_sci',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: '自然天文科普',
    icon: '🌍',
    bgmTrack: 4,
    rulesText: '金色太陽在左方發光！把八大行星拖回正確軌道或點選歸位、回答行星特徵挑戰，聆聽天文科普知識！',
    setup(api) {
      const lv = api.level;
      const PLANETS = [
        {
          order: 1, id: 'mercury', name: '水星', r: 14, color: '#94A3B8', accent: '#64748B',
          fact: '水星離太陽最近，公轉速度最快，白天高達四百度、晚上卻零下一百多度喔！',
          quiz: '哪一顆行星離太陽最近，而且繞太陽公轉跑得最快呢？'
        },
        {
          order: 2, id: 'venus', name: '金星', r: 18, color: '#FBBF24', accent: '#D97706',
          fact: '金星包著厚厚的二氧化碳雲層，是太陽系最熱的行星，也是夜空超亮的啟明星！',
          quiz: '哪一顆行星有超強溫室效應，是太陽系表面溫度最高、最熱的行星？'
        },
        {
          order: 3, id: 'earth', name: '地球', r: 19, color: '#2563EB', accent: '#22C55E',
          fact: '地球是我們美麗的家園，表面有七成是液態海洋，還有氧氣孕育豐富生命！',
          quiz: '哪一顆藍色行星擁有廣闊液態海洋與氧氣，是人類和萬物居住的家園？'
        },
        {
          order: 4, id: 'mars', name: '火星', r: 16, color: '#EF4444', accent: '#B91C1C',
          fact: '火星土壤富含氧化鐵所以紅通通的，上面還有太陽系最高的奧林帕斯火山喔！',
          quiz: '哪一顆行星表面充滿紅通通的氧化鐵，科學家派了好多探測車去探險？'
        },
        {
          order: 5, id: 'jupiter', name: '木星', r: 30, color: '#FB923C', accent: '#C2410C',
          fact: '木星是太陽系體積最大的巨無霸氣態行星，上面的大紅斑是持續幾百年的超級風暴！',
          quiz: '哪一顆是太陽系最大的巨無霸行星，表面還有一個比地球還大的大紅斑風暴？'
        },
        {
          order: 6, id: 'saturn', name: '土星', r: 25, color: '#FDE047', accent: '#CA8A04', hasRing: true,
          fact: '土星擁有最華麗的冰晶岩石星環，而且平均密度比水還小，放進大水池會浮起來喔！',
          quiz: '哪一顆行星戴著最寬最美麗的冰晶星環，而且平均密度比水還要小？'
        },
        {
          order: 7, id: 'uranus', name: '天王星', r: 21, color: '#38BDF8', accent: '#0284C7', tiltRing: true,
          fact: '天王星是一顆冰巨行星，呈現迷人的青藍色，最特別的是它是橫躺著自轉滾動的喔！',
          quiz: '哪一顆青藍色的冰巨行星非常特別，是「躺著」一邊滾動一邊繞太陽轉？'
        },
        {
          order: 8, id: 'neptune', name: '海王星', r: 20, color: '#3B82F6', accent: '#1D4ED8',
          fact: '海王星是離太陽最遙遠的第 8 顆行星，呈現深邃寶石藍，那裡的風速是太陽系最快的！',
          quiz: '哪一顆深藍色行星排在第八軌道離太陽最遙遠，擁有太陽系最快的超音速強風？'
        }
      ];

      // 8 條橢圓軌道在 y=218 水平軸上的落點 X 座標
      const sunX = -26;
      const sunY = 218;
      const orbitXs = [108, 182, 260, 336, 428, 528, 624, 712];
      const orbitYs = [196, 238, 192, 242, 206, 232, 194, 236];

      // 全數手繪精緻紋理八大行星（含太陽側大氣邊緣光 Rim Light 與夜側立體明暗分界）
      const PLANET_RIMS = {
        mercury: '#E2E8F0',
        venus: '#FEF08A',
        earth: '#38BDF8',
        mars: '#FCA5A5',
        jupiter: '#FDBA74',
        saturn: '#FEF08A',
        uranus: '#67E8F9',
        neptune: '#60A5FA'
      };

      function drawPlanetBody(ctx, p, x, y, scale) {
        const s = scale || 1;
        const r = Math.max(4, p.r * s);
        const rimCol = PLANET_RIMS[p.id] || '#BAE6FD';
        ctx.save();
        ctx.translate(x, y);

        // 行星外層柔和星際大氣微光暈（Atmosphere Glow）
        const atmR = Math.max(5, r * 1.48);
        const atmG = ctx.createRadialGradient(-r * 0.25, -r * 0.1, Math.max(1, r * 0.65), 0, 0, atmR);
        atmG.addColorStop(0, rimCol);
        atmG.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.save();
        ctx.globalAlpha = 0.34;
        ctx.fillStyle = atmG;
        ctx.beginPath();
        ctx.arc(0, 0, atmR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (p.hasRing) {
          ctx.save();
          ctx.rotate(-0.32);
          ctx.beginPath();
          ctx.ellipse(0, 0, Math.max(2, r * 2.1), Math.max(1, r * 0.64), 0, Math.PI, Math.PI * 2);
          ctx.strokeStyle = 'rgba(254,240,138,0.88)';
          ctx.lineWidth = 6 * s;
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(0, 0, Math.max(2, r * 1.65), Math.max(1, r * 0.46), 0, Math.PI, Math.PI * 2);
          ctx.strokeStyle = 'rgba(217,119,6,0.55)';
          ctx.lineWidth = 2.5 * s;
          ctx.stroke();
          ctx.restore();
        }

        api.draw.glossyBall(ctx, 0, 0, r, p.color, '#FFFFFF');

        // 球體內部紋理裁切區
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1, r - 1.5), 0, Math.PI * 2);
        ctx.clip();

        if (p.id === 'mercury') {
          ctx.fillStyle = 'rgba(71,85,105,0.45)';
          ctx.beginPath();
          ctx.arc(-r * 0.3, -r * 0.15, Math.max(1, r * 0.22), 0, Math.PI * 2);
          ctx.arc(r * 0.32, r * 0.28, Math.max(1, r * 0.18), 0, Math.PI * 2);
          ctx.arc(r * 0.1, -r * 0.42, Math.max(1, r * 0.14), 0, Math.PI * 2);
          ctx.fill();
        } else if (p.id === 'venus') {
          ctx.strokeStyle = 'rgba(254,243,199,0.72)';
          ctx.lineWidth = 3 * s;
          ctx.beginPath();
          ctx.arc(0, -r * 0.5, Math.max(1, r * 0.9), 0.2 * Math.PI, 0.8 * Math.PI);
          ctx.moveTo(-r * 0.8, r * 0.2);
          ctx.quadraticCurveTo(0, r * 0.45, r * 0.8, r * 0.12);
          ctx.stroke();
        } else if (p.id === 'earth') {
          ctx.fillStyle = '#22C55E';
          ctx.beginPath();
          ctx.arc(-r * 0.28, -r * 0.15, Math.max(1, r * 0.38), 0, Math.PI * 2);
          ctx.arc(r * 0.32, r * 0.25, Math.max(1, r * 0.32), 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.72)';
          ctx.lineWidth = 2.2 * s;
          ctx.beginPath();
          ctx.moveTo(-r * 0.6, r * 0.35);
          ctx.quadraticCurveTo(0, r * 0.18, r * 0.55, -r * 0.22);
          ctx.stroke();
        } else if (p.id === 'mars') {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath();
          ctx.ellipse(0, -r * 0.82, Math.max(1, r * 0.42), Math.max(1, r * 0.18), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(127,29,29,0.45)';
          ctx.lineWidth = 2.5 * s;
          ctx.beginPath();
          ctx.moveTo(-r * 0.45, r * 0.1);
          ctx.lineTo(r * 0.35, r * 0.28);
          ctx.stroke();
        } else if (p.id === 'jupiter') {
          ctx.fillStyle = 'rgba(254,243,199,0.55)';
          ctx.fillRect(-r, -r * 0.48, r * 2, r * 0.22);
          ctx.fillRect(-r, r * 0.05, r * 2, r * 0.2);
          ctx.strokeStyle = 'rgba(194,65,12,0.55)';
          ctx.lineWidth = 3.5 * s;
          ctx.beginPath();
          ctx.moveTo(-r, -r * 0.18); ctx.lineTo(r, -r * 0.18);
          ctx.moveTo(-r, r * 0.34); ctx.lineTo(r, r * 0.34);
          ctx.stroke();
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.ellipse(r * 0.28, r * 0.22, Math.max(1, r * 0.28), Math.max(1, r * 0.18), 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.id === 'saturn') {
          ctx.strokeStyle = 'rgba(202,138,4,0.42)';
          ctx.lineWidth = 3 * s;
          ctx.beginPath();
          ctx.moveTo(-r, -r * 0.22); ctx.lineTo(r, -r * 0.22);
          ctx.moveTo(-r, r * 0.2); ctx.lineTo(r, r * 0.2);
          ctx.stroke();
        } else if (p.id === 'neptune') {
          ctx.fillStyle = 'rgba(30,58,138,0.65)';
          ctx.beginPath();
          ctx.ellipse(-r * 0.22, r * 0.14, Math.max(1, r * 0.26), Math.max(1, r * 0.16), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(186,230,253,0.65)';
          ctx.lineWidth = 2 * s;
          ctx.beginPath();
          ctx.moveTo(-r * 0.55, -r * 0.26); ctx.lineTo(r * 0.55, -r * 0.18);
          ctx.stroke();
        }

        // 背對太陽右側柔和夜側陰影（立體星球感）
        const shadeG = ctx.createLinearGradient(-r * 0.2, 0, r * 1.05, r * 0.25);
        shadeG.addColorStop(0, 'rgba(15, 23, 42, 0)');
        shadeG.addColorStop(0.58, 'rgba(15, 23, 42, 0.16)');
        shadeG.addColorStop(1, 'rgba(2, 6, 23, 0.46)');
        ctx.fillStyle = shadeG;
        ctx.fillRect(-r, -r, r * 2, r * 2);

        // 面向太陽左側行星大氣邊緣光（Rim Light）
        ctx.strokeStyle = rimCol;
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = Math.max(2, 3.2 * s);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1, r - 2.2), Math.PI * 0.62, Math.PI * 1.42);
        ctx.stroke();
        ctx.restore();

        if (p.hasRing) {
          ctx.save();
          ctx.rotate(-0.32);
          ctx.beginPath();
          ctx.ellipse(0, 0, Math.max(2, r * 2.1), Math.max(1, r * 0.64), 0, 0, Math.PI);
          ctx.strokeStyle = 'rgba(253,224,71,0.95)';
          ctx.lineWidth = 6 * s;
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(0, 0, Math.max(2, r * 1.65), Math.max(1, r * 0.46), 0, 0, Math.PI);
          ctx.strokeStyle = 'rgba(217,119,6,0.65)';
          ctx.lineWidth = 2.5 * s;
          ctx.stroke();
          ctx.restore();
        } else if (p.tiltRing) {
          ctx.save();
          ctx.rotate(1.35);
          ctx.beginPath();
          ctx.ellipse(0, 0, Math.max(2, r * 1.68), Math.max(1, r * 0.38), 0, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(186,230,253,0.85)';
          ctx.lineWidth = 3.2 * s;
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      // 關卡規劃：
      // 第 1 關：歸位內太陽系 4 顆（水金地火），外 4 顆已就位
      // 第 2 關：歸位外太陽系 4 顆（木土天海），內 4 顆已就位
      // 第 3~5 關：完整 8 大行星全部打亂歸位！
      // 第 6~10 關：先歸位隨機缺漏的 4~6 顆行星，再進行 3~4 題「天文博士特徵挑戰」！
      let missingIndices = [];
      if (lv === 1) missingIndices = [0, 1, 2, 3];
      else if (lv === 2) missingIndices = [4, 5, 6, 7];
      else if (lv <= 5) missingIndices = [0, 1, 2, 3, 4, 5, 6, 7];
      else {
        const count = Math.min(6, 4 + Math.floor((lv - 6) / 2));
        missingIndices = [0, 1, 2, 3, 4, 5, 6, 7].sort(() => Math.random() - 0.5).slice(0, count);
      }

      const placed = PLANETS.map((_, idx) => !missingIndices.includes(idx));
      const trayItems = missingIndices
        .slice()
        .sort(() => Math.random() - 0.5)
        .map((pIdx) => ({
          pIdx,
          planet: PLANETS[pIdx],
          homeX: 0,
          homeY: 425,
          x: 0,
          y: 425,
          done: false
        }));

      function layoutTray() {
        const active = trayItems.filter(t => !t.done);
        const span = Math.min(92, (api.W - 100) / Math.max(1, active.length));
        const startX = 400 - ((active.length - 1) * span) / 2;
        active.forEach((it, idx) => {
          it.homeX = startX + idx * span;
          it.homeY = 426;
          if (dragging !== it) {
            it.x = it.homeX;
            it.y = it.homeY;
          }
        });
      }

      let phase = 'ORBIT'; // ORBIT | QUIZ
      let dragging = null;
      let selectedTray = null;
      let score = 0;
      let won = false;
      let factBanner = '離太陽由近到遠口訣：水、金、地、火、木、土、天、海！';
      const holoScans = [];
      const orbitRipples = [];

      function triggerHoloScan(x, y, r, color) {
        holoScans.push({
          x, y,
          r: Math.max(24, r || 36),
          color: color || '#38BDF8',
          age: 0,
          dur: 1.05
        });
        if (holoScans.length > 14) holoScans.shift();
      }

      // 全息掃描光環（雙層旋轉分段光弧＋雷達刻度＋掃描光條）
      function drawHoloScan(ctx, sc, elapsed) {
        const p = Math.max(0, Math.min(1, sc.age / Math.max(0.1, sc.dur)));
        const alpha = p < 0.18 ? p / 0.18 : Math.max(0, 1 - (p - 0.18) / 0.82);
        const rad = Math.max(10, sc.r * (0.86 + Math.sin(p * Math.PI * 0.65) * 0.28));
        ctx.save();
        ctx.translate(sc.x, sc.y);
        ctx.globalAlpha = alpha * 0.9;

        // 外層順時針三段式全息弧
        ctx.save();
        ctx.rotate(elapsed * 2.6 + p * 2.2);
        ctx.strokeStyle = sc.color;
        ctx.lineWidth = 2.8;
        for (let i = 0; i < 3; i++) {
          const a0 = i * ((Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.arc(0, 0, rad, a0, a0 + Math.PI * 0.42);
          ctx.stroke();
        }
        ctx.restore();

        // 內層逆時針虛線刻度環
        ctx.save();
        ctx.rotate(-elapsed * 3.4);
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(4, rad * 0.78), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // 水平全息掃描線上下掃過
        const scanY = (Math.sin(p * Math.PI * 2.5)) * (rad * 0.72);
        const halfW = Math.sqrt(Math.max(1, rad * rad * 0.72 - scanY * scanY));
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-halfW, scanY);
        ctx.lineTo(halfW, scanY);
        ctx.stroke();

        // 四方位瞄準小角標
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        const t1 = rad + 3;
        const t2 = rad + 9;
        for (let i = 0; i < 4; i++) {
          const a = i * (Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * t1, Math.sin(a) * t1);
          ctx.lineTo(Math.cos(a) * t2, Math.sin(a) * t2);
          ctx.stroke();
        }
        ctx.restore();
      }

      const quizTotal = lv >= 6 ? (3 + Math.floor((lv - 6) / 2)) : 0;
      let quizDone = 0;
      let quizQueue = [];
      let currentQuizPlanet = null;

      layoutTray();

      function syncHotspots() {
        api.clearHotspots();
        PLANETS.forEach((p, idx) => {
          const ox = orbitXs[idx];
          const oy = orbitYs[idx];
          const label = placed[idx] ? `第 ${idx + 1} 軌道：${p.name}` : `第 ${idx + 1} 號行星軌道`;
          api.addHotspot(`orbit_${idx}`, ox - 34, oy - 34, 68, 68, label, null, false);
        });
        trayItems.forEach(it => {
          if (!it.done) {
            api.addHotspot(`tray_${it.pIdx}`, it.x - 36, it.y - 36, 72, 76, it.planet.name, null, false);
          }
        });
      }

      function updateHUD() {
        const placedCount = placed.filter(Boolean).length;
        if (phase === 'ORBIT') {
          api.setScore(`軌道歸位 ${placedCount} / 8`, `${score} 分`);
        } else {
          api.setScore(`行星問答 ${quizDone} / ${quizTotal}`, `${score} 分`);
        }
      }

      function startNextQuiz() {
        if (quizDone >= quizTotal) {
          if (!won) {
            won = true;
            api.setTimeout(() => {
              api.winLevel(3, score + 120, '太強了！八大行星軌道與科學特徵全部精通，榮獲小小天文學家勳章！');
            }, 700);
          }
          return;
        }
        currentQuizPlanet = quizQueue[quizDone];
        updateHUD();
        factBanner = `🔭 博士提問：${currentQuizPlanet.quiz}`;
        api.setPrompt(`請點擊軌道上的正確行星：${currentQuizPlanet.quiz}`, true);
      }

      function placePlanetIntoOrbit(trayIt, orbitIdx) {
        if (trayIt.pIdx === orbitIdx && !placed[orbitIdx]) {
          trayIt.done = true;
          placed[orbitIdx] = true;
          selectedTray = null;
          score += 30;
          const p = PLANETS[orbitIdx];
          factBanner = `✨ ${p.name}（第 ${orbitIdx + 1} 軌道）：${p.fact}`;
          api.sfx('correct');
          safeHitstop(api, 0.03);
          safeFlash(api, '#BAE6FD', 0.16);
          safeShake(api, 2.4);
          safeIntensity(0.45 + placed.filter(Boolean).length * 0.06);
          triggerHoloScan(orbitXs[orbitIdx], orbitYs[orbitIdx], p.r + 24, '#38BDF8');
          VFX.spawnRipple(orbitRipples, orbitXs[orbitIdx], orbitYs[orbitIdx], p.r + 48, p.color, { color2: '#FEF08A', dur: 0.62, lineW: 4.2 });
          api.particles(orbitXs[orbitIdx], orbitYs[orbitIdx], [p.color, '#FEF08A', '#7DD3FC'], 24);
          api.popupText(orbitXs[orbitIdx], orbitYs[orbitIdx] - 36, `${p.name}歸位！`, '#FACC15');
          api.speak(`放對了！${p.fact}`);
          layoutTray();
          syncHotspots();
          updateHUD();

          if (placed.every(Boolean)) {
            if (quizTotal > 0) {
              phase = 'QUIZ';
              quizQueue = PLANETS.slice().sort(() => Math.random() - 0.5).slice(0, quizTotal);
              api.setTimeout(() => startNextQuiz(), 1500);
            } else if (!won) {
              won = true;
              safeFlash(api, '#FEF08A', 0.25);
              safeShake(api, 4.2);
              safeIntensity(0.95);
              api.setTimeout(() => {
                api.winLevel(3, score + 100, '太棒了！太陽系八大行星全部回到正確軌道運行囉！');
              }, 1400);
            }
          }
        } else {
          api.sfx('wrong');
          trayIt.x = trayIt.homeX;
          trayIt.y = trayIt.homeY;
          triggerHoloScan(orbitXs[orbitIdx], orbitYs[orbitIdx], 32, '#FB7185');
          api.popupText(orbitXs[orbitIdx], orbitYs[orbitIdx] - 30, `這裡是第 ${orbitIdx + 1} 軌道喔`, '#FB7185');
          api.speak(`這條是第 ${orbitIdx + 1} 軌道，想想看「水金地火木土天海」的順序喔！`);
        }
      }

      syncHotspots();
      updateHUD();
      api.setPrompt(`第 ${lv} 關：把下方的行星拖回或點選放進太陽系第 ①～⑧ 號正確軌道吧！（口訣：水金地火木土天海）`, true);

      api.onPointerDown((px, py) => {
        if (won) return;
        if (phase === 'ORBIT') {
          for (let i = trayItems.length - 1; i >= 0; i--) {
            const it = trayItems[i];
            if (it.done) continue;
            if (Math.hypot(px - it.x, py - it.y) <= 42) {
              dragging = it;
              selectedTray = it;
              api.sfx('pop');
              triggerHoloScan(it.x, it.y - 6, it.planet.r + 18, '#38BDF8');
              api.speak(it.planet.name);
              return;
            }
          }
          // 支援先點選下方行星，再點上方軌道歸位（寬鬆感應半徑適配 iPad 觸控！）
          if (selectedTray && !selectedTray.done) {
            for (let idx = 0; idx < 8; idx++) {
              if (!placed[idx] && Math.hypot(px - orbitXs[idx], py - orbitYs[idx]) <= 48) {
                placePlanetIntoOrbit(selectedTray, idx);
                return;
              }
            }
          }
          // 點擊已在軌道上的行星也可聽科普介紹並觸發全息掃描
          for (let idx = 0; idx < 8; idx++) {
            if (placed[idx] && Math.hypot(px - orbitXs[idx], py - orbitYs[idx]) <= 36) {
              const p = PLANETS[idx];
              factBanner = `🌟 ${p.name}：${p.fact}`;
              api.sfx('click');
              triggerHoloScan(orbitXs[idx], orbitYs[idx], p.r + 22, '#7DD3FC');
              VFX.spawnRipple(orbitRipples, orbitXs[idx], orbitYs[idx], p.r + 34, '#38BDF8', { color2: '#FFFFFF', dur: 0.45, lineW: 3 });
              api.speak(`${p.name}。${p.fact}`);
              return;
            }
          }
        } else if (phase === 'QUIZ' && currentQuizPlanet) {
          for (let idx = 0; idx < 8; idx++) {
            if (Math.hypot(px - orbitXs[idx], py - orbitYs[idx]) <= 42) {
              const picked = PLANETS[idx];
              if (picked.id === currentQuizPlanet.id) {
                quizDone++;
                score += 40;
                api.sfx('correct');
                safeHitstop(api, 0.03);
                safeFlash(api, '#BBF7D0', 0.16);
                safeShake(api, 2.5);
                triggerHoloScan(orbitXs[idx], orbitYs[idx], picked.r + 26, '#4ADE80');
                VFX.spawnRipple(orbitRipples, orbitXs[idx], orbitYs[idx], picked.r + 50, '#4ADE80', { color2: '#FEF08A', dur: 0.6, lineW: 4.5 });
                api.particles(orbitXs[idx], orbitYs[idx], [picked.color, '#4ADE80', '#FEF08A'], 26);
                api.popupText(orbitXs[idx], orbitYs[idx] - 38, `答對了！是${picked.name}！`, '#4ADE80');
                api.speak(`答對囉！就是${picked.name}！`);
                currentQuizPlanet = null;
                updateHUD();
                api.setTimeout(() => startNextQuiz(), 1100);
              } else {
                api.sfx('wrong');
                triggerHoloScan(orbitXs[idx], orbitYs[idx], picked.r + 22, '#FB7185');
                api.popupText(orbitXs[idx], orbitYs[idx] - 38, `這是${picked.name}喔`, '#FB7185');
                api.speak(`這是${picked.name}，再聽一次題目找找看喔！`);
              }
              break;
            }
          }
        }
      });

      api.onPointerMove((px, py) => {
        if (dragging) {
          dragging.x = px;
          dragging.y = py;
        }
      });

      api.onPointerUp((px, py) => {
        if (!dragging) return;
        const item = dragging;
        dragging = null;
        let hitOrbit = -1;
        let minD = 60;
        for (let idx = 0; idx < 8; idx++) {
          if (placed[idx]) continue;
          const d = Math.hypot(px - orbitXs[idx], py - orbitYs[idx]);
          if (d < minD) {
            minD = d;
            hitOrbit = idx;
          }
        }
        if (hitOrbit >= 0) {
          placePlanetIntoOrbit(item, hitOrbit);
        } else {
          item.x = item.homeX;
          item.y = item.homeY;
        }
      });

      api.onUpdate((dt) => {
        VFX.updateRipples(orbitRipples, dt);
        for (let i = holoScans.length - 1; i >= 0; i--) {
          holoScans[i].age += dt;
          if (holoScans[i].age >= holoScans[i].dur) holoScans.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'space', elapsed);

        // 深空星雲微光層（動態緩慢呼吸的多層彩色星雲與遠景星芒）
        ctx.save();
        const nebShift = Math.sin(elapsed * 0.4) * 18;
        const nebA = ctx.createRadialGradient(540 + nebShift, 130, 12, 540 + nebShift, 130, 230);
        nebA.addColorStop(0, 'rgba(192, 132, 252, 0.22)');
        nebA.addColorStop(0.55, 'rgba(99, 102, 241, 0.10)');
        nebA.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = nebA;
        ctx.fillRect(-60, 0, 920, 500);

        const nebB = ctx.createRadialGradient(340 - nebShift, 310, 10, 340 - nebShift, 310, 210);
        nebB.addColorStop(0, 'rgba(34, 211, 238, 0.18)');
        nebB.addColorStop(0.6, 'rgba(59, 130, 246, 0.08)');
        nebB.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = nebB;
        ctx.fillRect(-60, 0, 920, 500);

        const nebC = ctx.createRadialGradient(720, 320 + nebShift * 0.6, 8, 720, 320 + nebShift * 0.6, 175);
        nebC.addColorStop(0, 'rgba(244, 114, 182, 0.16)');
        nebC.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = nebC;
        ctx.fillRect(-60, 0, 920, 500);

        // 閃爍遠方深空四芒亮星
        for (let si = 0; si < 9; si++) {
          const sx = 120 + ((si * 179 + 41) % 660);
          const sy = 76 + ((si * 97 + 23) % 270);
          const sa = 0.35 + 0.55 * Math.abs(Math.sin(elapsed * 2.2 + si * 1.4));
          VFX.drawSparkle(ctx, sx, sy, 3.8 + (si % 3), si % 2 === 0 ? '#E0F2FE' : '#FEF08A', sa, elapsed * 0.5 + si);
        }
        ctx.restore();

        // 頂部科普知識橫幅
        api.draw.roundRect(ctx, 24, 14, api.W - 48, 46, 20, 'rgba(15,23,42,0.86)', '#38BDF8', 2.5);
        VFX.drawCardTopSheen(ctx, 24, 14, api.W - 48, 46, 20);
        api.draw.text(ctx, factBanner, 400, 38, 17, '#F8FAFC');

        // 左方太陽多層動態脈動發光日冕與耀斑光暈
        ctx.save();
        // 1. 外層廣域太陽風光暈
        const outerR = Math.max(80, 172 + Math.sin(elapsed * 2.1) * 10);
        const outerBloom = ctx.createRadialGradient(sunX, sunY, 40, sunX, sunY, outerR);
        outerBloom.addColorStop(0, 'rgba(254, 240, 138, 0.48)');
        outerBloom.addColorStop(0.5, 'rgba(249, 115, 22, 0.22)');
        outerBloom.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = outerBloom;
        ctx.beginPath();
        ctx.arc(sunX, sunY, outerR, 0, Math.PI * 2);
        ctx.fill();

        // 2. 雙層逆向旋轉脈動日冕火焰尖芒
        for (let layer = 0; layer < 2; layer++) {
          ctx.save();
          ctx.translate(sunX, sunY);
          ctx.rotate(elapsed * (layer === 0 ? 0.22 : -0.34));
          const rays = layer === 0 ? 18 : 14;
          for (let ri = 0; ri < rays; ri++) {
            const ang = (ri / rays) * Math.PI * 2;
            const len = (layer === 0 ? 118 : 102) + Math.sin(elapsed * 4.2 + ri * 1.3 + layer) * 12;
            const spread = layer === 0 ? 0.14 : 0.18;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang - spread) * 66, Math.sin(ang - spread) * 66);
            ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
            ctx.lineTo(Math.cos(ang + spread) * 66, Math.sin(ang + spread) * 66);
            ctx.closePath();
            ctx.fillStyle = layer === 0 ? 'rgba(251, 146, 60, 0.28)' : 'rgba(254, 240, 138, 0.32)';
            ctx.fill();
          }
          ctx.restore();
        }

        // 3. 動態日珥耀斑拱弧（Solar Prominence Flares）
        ctx.save();
        ctx.translate(sunX, sunY);
        for (let fi = 0; fi < 3; fi++) {
          const fAng = -0.58 + fi * 0.58 + Math.sin(elapsed * 1.4 + fi) * 0.08;
          const fx = Math.cos(fAng) * 74;
          const fy = Math.sin(fAng) * 74;
          const fRad = Math.max(6, 16 + Math.sin(elapsed * 3.5 + fi * 2) * 5);
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(fx, fy, fRad, fAng - 1.1, fAng + 1.1);
          ctx.stroke();
        }
        ctx.restore();

        // 4. 中層熾熱日冕球與太陽本體
        const midCoronaR = Math.max(40, 128 + Math.sin(elapsed * 3.2) * 7);
        const corona = ctx.createRadialGradient(sunX, sunY, 30, sunX, sunY, midCoronaR);
        corona.addColorStop(0, '#FFFBEB');
        corona.addColorStop(0.38, '#FACC15');
        corona.addColorStop(0.72, 'rgba(249,115,22,0.52)');
        corona.addColorStop(1, 'rgba(249,115,22,0)');
        ctx.fillStyle = corona;
        ctx.beginPath();
        ctx.arc(sunX, sunY, midCoronaR, 0, Math.PI * 2);
        ctx.fill();

        api.draw.glossyBall(ctx, sunX, sunY, 74, '#F59E0B', '#FEF08A');
        api.draw.cuteFace(ctx, 18, sunY - 18, 22, 'happy');
        api.draw.text(ctx, '太陽', 24, sunY + 14, 19, '#FFFBEB', 'center', '#B45309', 4);
        ctx.restore();

        // 八條橢圓行星公轉軌道（柔和星塵微光漸層光帶＋流動軌道星塵微粒）
        for (let idx = 0; idx < 8; idx++) {
          const rx = Math.max(20, orbitXs[idx] - sunX);
          const ry = Math.max(20, 175 + idx * 18);
          const isPlaced = placed[idx];
          ctx.save();
          // 外層柔和星塵漸層光帶
          const dustGrad = ctx.createLinearGradient(orbitXs[idx], sunY - 120, orbitXs[idx], sunY + 120);
          if (isPlaced) {
            dustGrad.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
            dustGrad.addColorStop(0.5, 'rgba(125, 211, 252, 0.24)');
            dustGrad.addColorStop(1, 'rgba(167, 139, 250, 0.06)');
          } else {
            dustGrad.addColorStop(0, 'rgba(250, 204, 21, 0.08)');
            dustGrad.addColorStop(0.5, 'rgba(253, 224, 71, 0.30)');
            dustGrad.addColorStop(1, 'rgba(250, 204, 21, 0.08)');
          }
          ctx.beginPath();
          ctx.ellipse(sunX, sunY, rx, ry, 0, -0.62, 0.62);
          ctx.strokeStyle = dustGrad;
          ctx.lineWidth = isPlaced ? 9 : 10;
          ctx.stroke();

          // 清晰核心軌道線
          ctx.beginPath();
          ctx.ellipse(sunX, sunY, rx, ry, 0, -0.62, 0.62);
          ctx.strokeStyle = isPlaced ? 'rgba(125,211,252,0.52)' : 'rgba(250,204,21,0.72)';
          ctx.lineWidth = isPlaced ? 2 : 2.5;
          if (!isPlaced) ctx.setLineDash([6, 6]);
          ctx.stroke();
          ctx.setLineDash([]);

          // 沿公轉軌道流動的星塵微光點
          for (let m = 0; m < 3; m++) {
            const ang = -0.56 + (((elapsed * (0.14 - idx * 0.008) + m * 0.33 + idx * 0.17) % 1) * 1.12);
            const dx = sunX + Math.cos(ang) * rx;
            const dy = sunY + Math.sin(ang) * ry;
            const da = 0.45 + 0.45 * Math.sin(elapsed * 4 + idx + m * 2);
            ctx.fillStyle = isPlaced ? `rgba(186,230,253,${da.toFixed(2)})` : `rgba(254,240,138,${da.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(dx, dy, 1.8 + (m % 2) * 0.8, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // 軌道上的行星或待歸位全息虛線座
        for (let idx = 0; idx < 8; idx++) {
          const p = PLANETS[idx];
          const ox = orbitXs[idx];
          const oy = orbitYs[idx] + (placed[idx] ? Math.sin(elapsed * (2.4 - idx * 0.18) + idx) * 6 : 0);

          if (placed[idx]) {
            drawPlanetBody(ctx, p, ox, oy, 1);
            api.draw.text(ctx, `${idx + 1}.${p.name}`, ox, oy + p.r + 18, 15, '#E0F2FE', 'center', '#0F172A', 3);
          } else {
            ctx.save();
            // 待定位脈動全息指引環
            if (selectedTray || dragging) {
              ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(ox, oy, 29 + Math.sin(elapsed * 6 + idx) * 3, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.beginPath();
            ctx.arc(ox, oy, 24, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(30,41,59,0.75)';
            ctx.fill();
            ctx.setLineDash([5, 4]);
            ctx.lineDashOffset = -elapsed * 16;
            ctx.lineWidth = 3;
            ctx.strokeStyle = '#FACC15';
            ctx.stroke();
            ctx.restore();
            api.draw.text(ctx, `第${idx + 1}軌`, ox, oy + 1, 15, '#FEF08A');
          }
        }

        // 點選與歸位全息掃描光環＋星際波紋
        VFX.drawRipples(ctx, orbitRipples);
        holoScans.forEach(sc => drawHoloScan(ctx, sc, elapsed));

        // 下方太空艙托盤（僅在 ORBIT 階段顯示）
        if (phase === 'ORBIT') {
          api.draw.roundRect(ctx, 40, 366, api.W - 80, 118, 24, 'rgba(15,23,42,0.88)', '#6366F1', 3);
          VFX.drawCardTopSheen(ctx, 40, 366, api.W - 80, 118, 24);
          trayItems.forEach(it => {
            if (it.done) return;
            const isSel = selectedTray === it;
            if (isSel && dragging !== it) {
              api.draw.roundRect(ctx, it.x - 38, it.y - 38, 76, 86, 16, 'rgba(56,189,248,0.24)', '#38BDF8', 3);
              // 持續鎖定全息外圈
              ctx.save();
              ctx.translate(it.x, it.y - 6);
              ctx.rotate(elapsed * 2.2);
              ctx.strokeStyle = '#7DD3FC';
              ctx.lineWidth = 2;
              ctx.setLineDash([6, 5]);
              ctx.beginPath();
              ctx.arc(0, 0, Math.max(16, it.planet.r + 9), 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
            drawPlanetBody(ctx, it.planet, it.x, it.y - 6, 0.92);
            api.draw.text(ctx, it.planet.name, it.x, it.y + 32, 16, '#FFFFFF', 'center', '#0F172A', 3);
          });
        } else {
          api.draw.roundRect(ctx, 130, 386, 540, 82, 22, 'rgba(15,23,42,0.92)', '#FACC15', 4);
          VFX.drawCardTopSheen(ctx, 130, 386, 540, 82, 22);
          api.draw.text(ctx, '🌟 天文博士挑戰：請直接點選上方軌道裡的正確行星！', 400, 427, 20, '#FEF08A');
        }
      });
    }
  });

  // ===========================================================================
  // 099 小小元素煉金術師
  // ===========================================================================
  registerGame({
    id: 'g099',
    num: 99,
    title: '小小元素煉金術師',
    category: 'board_sci',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'Little Alchemy 爆款',
    icon: '⚗️',
    bgmTrack: 7,
    rulesText: '從水、火、土、風四大基礎元素出發，點選兩個元素放進合成台創造新事物，合成出本關目標元素過關！',
    setup(api) {
      const lv = api.level;

      // 24 種趣味自然科學元素定義
      const ELEMENTS = {
        water:     { id: 'water',     name: '水',       emoji: '💧', color: '#38BDF8', desc: '生命之源的清澈液態水' },
        fire:      { id: 'fire',      name: '火',       emoji: '🔥', color: '#EF4444', desc: '帶來光與熱的火焰能量' },
        earth:     { id: 'earth',     name: '土',       emoji: '🌍', color: '#B45309', desc: '孕育萬物的大地土壤' },
        air:       { id: 'air',       name: '風',       emoji: '💨', color: '#94A3B8', desc: '流動的空氣與微風' },
        steam:     { id: 'steam',     name: '蒸氣',     emoji: '♨️', color: '#CBD5E1', desc: '水遇到高溫沸騰蒸發變成熱騰騰的水蒸氣！' },
        mud:       { id: 'mud',       name: '泥巴',     emoji: '🏺', color: '#92400E', desc: '土壤混合水分變成軟綿綿的泥巴！' },
        brick:     { id: 'brick',     name: '磚塊',     emoji: '🧱', color: '#DC2626', desc: '泥巴經過烈火高溫燒製，變成蓋房子的堅固紅磚塊！' },
        rain:      { id: 'rain',      name: '雲雨',     emoji: '🌧️', color: '#0284C7', desc: '水氣隨風飄上高空凝結成雲，降下甘甜雨水！' },
        sun:       { id: 'sun',       name: '陽光',     emoji: '☀️', color: '#FACC15', desc: '熾熱能量在天空閃耀，化為溫暖的陽光！' },
        rainbow:   { id: 'rainbow',   name: '彩虹',     emoji: '🌈', color: '#EC4899', desc: '雨後陽光穿過空氣中的小水滴折射出七彩彩虹！' },
        plant:     { id: 'plant',     name: '植物',     emoji: '🌱', color: '#22C55E', desc: '雨水滋潤大地土壤，種子發芽長出綠色植物！' },
        lava:      { id: 'lava',      name: '岩漿',     emoji: '🌋', color: '#EA580C', desc: '地底泥土與岩石受高溫融化，變成滾燙的火山岩漿！' },
        stone:     { id: 'stone',     name: '岩石',     emoji: '⛰️', color: '#64748B', desc: '滾燙岩漿遇水冷卻凝固，變成堅硬的岩石！' },
        sand:      { id: 'sand',      name: '沙子',     emoji: '🏖️', color: '#FDE047', desc: '大地岩石經過強風吹拂風化，磨成細細的沙子！' },
        glass:     { id: 'glass',     name: '玻璃',     emoji: '🔮', color: '#818CF8', desc: '石英沙在超高溫下熔融冷卻，變成晶瑩剔透的玻璃！' },
        ocean:     { id: 'ocean',     name: '大海',     emoji: '🌊', color: '#1D4ED8', desc: '無數水流匯聚在一起，形成廣闊無邊的大海！' },
        swamp:     { id: 'swamp',     name: '泥沼',     emoji: '🌿', color: '#15803D', desc: '泥巴地積滿豐沛水草，形成遠古生態泥沼！' },
        tree:      { id: 'tree',      name: '大樹',     emoji: '🌳', color: '#16A34A', desc: '植物吸收陽光進行光合作用，長成枝繁葉茂的大樹！' },
        flower:    { id: 'flower',    name: '花朵',     emoji: '🌻', color: '#F59E0B', desc: '植物受到陽光與雨水滋養，綻放燦爛花朵！' },
        fish:      { id: 'fish',      name: '海洋魚類', emoji: '🐠', color: '#06B6D4', desc: '大海裡有了藻類植物與氧氣，游出繽紛小魚！' },
        hourglass: { id: 'hourglass', name: '時間沙漏', emoji: '⏳', color: '#D97706', desc: '把細沙裝進透明玻璃瓶，做成計算光陰的時間沙漏！' },
        dino:      { id: 'dino',      name: '恐龍',     emoji: '🦕', color: '#10B981', desc: '遠古茂密植物叢林與泥沼歷經漫長演化，誕生了巨大恐龍！' },
        house:     { id: 'house',     name: '溫馨磚房', emoji: '🏠', color: '#F97316', desc: '用堅固磚塊砌牆搭配玻璃窗，蓋成遮風避雨的溫暖房屋！' },
        fossil:    { id: 'fossil',    name: '恐龍化石', emoji: '🦴', color: '#A8A29E', desc: '恐龍骨骼深埋地層礦化，變成珍貴的自然博物館化石！' }
      };

      // 25+ 種連鎖合成配方表（無順序之分）
      const RECIPES = [
        ['water', 'fire', 'steam'],
        ['water', 'earth', 'mud'],
        ['mud', 'fire', 'brick'],
        ['water', 'air', 'rain'],
        ['fire', 'air', 'sun'],
        ['fire', 'fire', 'sun'],
        ['rain', 'sun', 'rainbow'],
        ['steam', 'sun', 'rainbow'],
        ['earth', 'rain', 'plant'],
        ['mud', 'sun', 'plant'],
        ['fire', 'earth', 'lava'],
        ['fire', 'sand', 'glass'],
        ['fire', 'stone', 'lava'],
        ['lava', 'water', 'stone'],
        ['lava', 'air', 'stone'],
        ['earth', 'air', 'sand'],
        ['stone', 'air', 'sand'],
        ['water', 'water', 'ocean'],
        ['mud', 'rain', 'swamp'],
        ['plant', 'mud', 'swamp'],
        ['plant', 'water', 'swamp'],
        ['plant', 'sun', 'tree'],
        ['plant', 'rain', 'flower'],
        ['ocean', 'plant', 'fish'],
        ['sand', 'glass', 'hourglass'],
        ['plant', 'swamp', 'dino'],
        ['plant', 'hourglass', 'dino'],
        ['fish', 'earth', 'dino'],
        ['brick', 'brick', 'house'],
        ['brick', 'glass', 'house'],
        ['dino', 'earth', 'fossil'],
        ['dino', 'stone', 'fossil']
      ];

      // 1~10 關循序漸進的本關目標元素
      const LEVEL_GOALS = [
        ['steam', 'mud'],          // Lv1: 水+火=蒸氣, 水+土=泥巴
        ['brick', 'rain'],         // Lv2: 泥巴+火=磚塊, 水+風=雲雨
        ['sun', 'rainbow'],        // Lv3: 火+風=陽光, 雲雨+陽光=彩虹
        ['lava', 'stone'],         // Lv4: 火+土=岩漿, 岩漿+水=岩石
        ['sand', 'glass'],         // Lv5: 土+風=沙子, 沙子+火=玻璃
        ['plant', 'tree'],         // Lv6: 土+雲雨=植物, 植物+陽光=大樹
        ['swamp', 'dino'],         // Lv7: 泥巴+雲雨=泥沼, 植物+泥沼=恐龍
        ['ocean', 'fish'],         // Lv8: 水+水=大海, 大海+植物=海洋魚類
        ['brick', 'house'],        // Lv9: 磚塊+磚塊(或玻璃)=溫馨磚房
        ['hourglass', 'dino', 'fossil'] // Lv10: 時間沙漏、恐龍、恐龍化石大滿貫！
      ];

      const targets = LEVEL_GOALS[lv - 1] || ['rainbow'];
      const unlocked = ['water', 'fire', 'earth', 'air'];
      let page = 0;
      const PER_PAGE = 16; // 4x4 網格

      let slotA = null;
      let slotB = null;
      let brewing = false;
      let lastDiscovery = null;
      let score = 0;
      let won = false;
      let draggingEl = null; // 支援觸控拖曳元素進合成台 { id, x, y, startX, startY, moved }
      const alchemyRipples = [];
      const alchemySparks = [];
      const arcaneArcs = [];
      let magicPillar = null; // { age, dur, color, isNew }
      const ARCANE_COLS = ['#FACC15', '#C084FC', '#38BDF8', '#F472B6', '#4ADE80'];

      function spawnArcaneArc(x1, y1, x2, y2, color, dur) {
        const segs = 7;
        const pts = [{ x: x1, y: y1 }];
        const dist = Math.hypot(x2 - x1, y2 - y1);
        const nx = dist > 1 ? -(y2 - y1) / dist : 0;
        const ny = dist > 1 ? (x2 - x1) / dist : 0;
        for (let i = 1; i < segs; i++) {
          const u = i / segs;
          const bend = Math.sin(u * Math.PI) * Math.min(28, dist * 0.18);
          const jitter = (Math.random() - 0.5) * 18 + bend * (Math.random() < 0.5 ? 1 : -1) * 0.4;
          pts.push({
            x: x1 + (x2 - x1) * u + nx * jitter,
            y: y1 + (y2 - y1) * u + ny * jitter
          });
        }
        pts.push({ x: x2, y: y2 });
        arcaneArcs.push({ pts, color: color || '#C084FC', age: 0, dur: dur || 0.36 });
        if (arcaneArcs.length > 22) arcaneArcs.shift();
      }

      function spawnAlchemyBurst(cx, cy, mainCol, count) {
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / Math.max(1, count) + Math.random() * 0.4;
          const spd = 60 + Math.random() * 155;
          alchemySparks.push({
            x: cx, y: cy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 40,
            g: 120,
            drag: 0.975,
            r: 5 + Math.random() * 4.5,
            rot: Math.random() * Math.PI,
            vrot: (Math.random() - 0.5) * 10,
            color: i % 3 === 0 ? mainCol : ARCANE_COLS[i % ARCANE_COLS.length],
            kind: 'sparkle',
            age: 0,
            life: 0.65 + Math.random() * 0.35
          });
        }
        if (alchemySparks.length > 90) alchemySparks.splice(0, alchemySparks.length - 90);
      }

      function lookupRecipe(a, b) {
        for (const [x, y, res] of RECIPES) {
          if ((x === a && y === b) || (x === b && y === a)) return res;
        }
        return null;
      }

      // 自動推理下一步可合成目標的貼心提示
      function getSmartHint() {
        const missingTarget = targets.find(t => !unlocked.includes(t));
        if (!missingTarget) return '目標全部達成！準備過關慶祝囉！';

        // 找一個「雙材料都已解鎖」且能往目標推進的配方
        // 先看能不能直接合出 missingTarget
        for (const [a, b, res] of RECIPES) {
          if (res === missingTarget && unlocked.includes(a) && unlocked.includes(b)) {
            return `試試把「${ELEMENTS[a].emoji}${ELEMENTS[a].name}」＋「${ELEMENTS[b].emoji}${ELEMENTS[b].name}」合成${ELEMENTS[res].name}！`;
          }
        }
        // 否則找合成 missingTarget 所需的前置材料
        for (const [a, b, res] of RECIPES) {
          if (res === missingTarget) {
            const need = !unlocked.includes(a) ? a : b;
            for (const [x, y, r2] of RECIPES) {
              if (r2 === need && unlocked.includes(x) && unlocked.includes(y)) {
                return `先用「${ELEMENTS[x].emoji}${ELEMENTS[x].name}」＋「${ELEMENTS[y].emoji}${ELEMENTS[y].name}」做出${ELEMENTS[need].name}喔！`;
              }
            }
            // 再往上一層找
            for (const [x, y, r2] of RECIPES) {
              if (r2 === need) {
                const need2 = !unlocked.includes(x) ? x : y;
                for (const [m, n, r3] of RECIPES) {
                  if (r3 === need2 && unlocked.includes(m) && unlocked.includes(n)) {
                    return `先試試「${ELEMENTS[m].emoji}${ELEMENTS[m].name}」＋「${ELEMENTS[n].emoji}${ELEMENTS[n].name}」做出${ELEMENTS[need2].name}！`;
                  }
                }
              }
            }
          }
        }
        return '試著組合兩個已解鎖元素探索新配方吧！';
      }

      function updateHUD() {
        const doneCnt = targets.filter(t => unlocked.includes(t)).length;
        api.setScore(`目標 ${doneCnt} / ${targets.length}`, `圖鑑 ${unlocked.length} 種`);
      }

      function syncHotspots() {
        api.clearHotspots();
        const slice = unlocked.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
        slice.forEach((id, idx) => {
          const c = idx % 4;
          const r = Math.floor(idx / 4);
          const x = 30 + c * 102;
          const y = 78 + r * 86;
          api.addHotspot('el_' + id, x, y, 94, 78, ELEMENTS[id].name, null, false);
        });
        api.addHotspot('hint_btn', 474, 416, 150, 48, '聽聽合成靈感提示', null, false);
        api.addHotspot('clear_slot', 636, 416, 134, 48, '清空合成台', null, false);
      }

      function checkCombine() {
        if (!slotA || !slotB) return;
        brewing = true;
        // 合成前雙槽魔力電弧向中央煉金核心匯聚牽引
        spawnArcaneArc(534, 274, 622, 274, ELEMENTS[slotA].color, 0.38);
        spawnArcaneArc(710, 274, 622, 274, ELEMENTS[slotB].color, 0.38);
        VFX.spawnRipple(alchemyRipples, 622, 274, 68, '#C084FC', { color2: '#FEF08A', dur: 0.4, lineW: 3.5 });
        api.setTimeout(() => {
          const resId = lookupRecipe(slotA, slotB);
          if (resId) {
            const el = ELEMENTS[resId];
            const isNew = !unlocked.includes(resId);
            if (isNew) {
              unlocked.push(resId);
              page = Math.floor((unlocked.length - 1) / PER_PAGE);
              score += 50;
            } else {
              score += 10;
            }
            lastDiscovery = el;
            // 合成瞬間炫彩魔法陣爆發光柱＋衝擊波＋星光爆發＋閃光與微震動
            magicPillar = { age: 0, dur: 0.96, color: el.color, isNew };
            VFX.spawnRipple(alchemyRipples, 622, 274, 128, el.color, { color2: '#FEF08A', dur: 0.72, lineW: 6 });
            VFX.spawnRipple(alchemyRipples, 622, 274, 88, '#FFFFFF', { color2: '#C084FC', dur: 0.54, lineW: 4 });
            spawnAlchemyBurst(622, 274, el.color, 26);
            safeHitstop(api, 0.04);
            safeFlash(api, '#FEF08A', 0.25);
            safeShake(api, 4.2);
            safeIntensity(isNew ? 0.85 : 0.55);

            api.sfx('magic');
            api.particles(624, 274, [el.color, '#FACC15', '#C084FC', '#38BDF8'], 30);
            api.popupText(624, 225, `${isNew ? '✨ 新元素：' : '合成：'}${el.emoji}${el.name}！`, el.color);
            api.setPrompt(`${el.emoji} ${el.name}：${el.desc}`, true);
            slotA = null;
            slotB = null;
            brewing = false;
            syncHotspots();
            updateHUD();

            if (!won && targets.every(t => unlocked.includes(t))) {
              won = true;
              safeFlash(api, '#FDE047', 0.28);
              safeIntensity(1.0);
              api.setTimeout(() => {
                api.winLevel(3, score + 120, `太神奇了！你成功煉出本關所有目標元素，真是天才煉金術師！`);
              }, 1150);
            }
          } else {
            api.sfx('bounce');
            VFX.spawnRipple(alchemyRipples, 622, 274, 62, '#94A3B8', { color2: '#CBD5E1', dur: 0.42, lineW: 3 });
            api.popupText(624, 240, '💨 這兩個元素沒反應喔！', '#64748B');
            api.speak('這兩種元素加在一起沒有變化，換個組合或點下方靈感提示試試看！');
            slotA = null;
            slotB = null;
            brewing = false;
          }
        }, 340);
      }

      syncHotspots();
      updateHUD();
      const targetNames = targets.map(t => `${ELEMENTS[t].emoji}${ELEMENTS[t].name}`).join('、');
      api.setPrompt(`第 ${lv} 關目標：合成出「${targetNames}」！點左邊元素放進合成台吧！`, true);

      function feedSlot(pickedId, fromX, fromY) {
        const el = ELEMENTS[pickedId];
        const sx = fromX !== undefined ? fromX : 230;
        const sy = fromY !== undefined ? fromY : 250;
        if (!slotA) {
          slotA = pickedId;
          spawnArcaneArc(sx, sy, 534, 274, el.color, 0.34);
          VFX.spawnRipple(alchemyRipples, 534, 274, 48, el.color, { color2: '#FEF08A', dur: 0.44, lineW: 3.6 });
          spawnAlchemyBurst(534, 274, el.color, 8);
          safeShake(api, 1.3);
        } else if (!slotB) {
          slotB = pickedId;
          spawnArcaneArc(sx, sy, 710, 274, el.color, 0.34);
          VFX.spawnRipple(alchemyRipples, 710, 274, 48, el.color, { color2: '#FEF08A', dur: 0.44, lineW: 3.6 });
          spawnAlchemyBurst(710, 274, el.color, 8);
          safeShake(api, 1.6);
          checkCombine();
        }
      }

      // 手繪精緻元素圖示（泥巴與岩石採用純手繪立體可愛造型，零系統缺字風險！）
      function drawAlchemyElement(ctx, el, cx, cy, size) {
        const r = size * 0.48;
        if (el.id === 'mud') {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.fillStyle = '#92400E';
          ctx.strokeStyle = '#451A03';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, r * 0.22, r * 0.88, r * 0.56, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, -r * 0.14, r * 0.56, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          api.draw.cuteFace(ctx, 0, r * 0.08, r * 0.62, 'happy');
          ctx.restore();
          return;
        }
        if (el.id === 'stone') {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.beginPath();
          ctx.moveTo(-r * 0.78, r * 0.35);
          ctx.quadraticCurveTo(-r * 0.85, -r * 0.45, -r * 0.2, -r * 0.68);
          ctx.quadraticCurveTo(r * 0.5, -r * 0.78, r * 0.8, -r * 0.15);
          ctx.quadraticCurveTo(r * 0.9, r * 0.55, r * 0.25, r * 0.68);
          ctx.quadraticCurveTo(-r * 0.6, r * 0.72, -r * 0.78, r * 0.35);
          ctx.closePath();
          ctx.fillStyle = '#64748B';
          ctx.fill();
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = '#334155';
          ctx.stroke();
          api.draw.cuteFace(ctx, 0, r * 0.08, r * 0.64, 'happy');
          ctx.restore();
          return;
        }
        api.draw.emoji(ctx, el.emoji, cx, cy, size);
      }

      api.onPointerDown((px, py) => {
        if (brewing || won) return;
        // 點選或拖曳左側 4x4 元素卡
        const slice = unlocked.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
        for (let idx = 0; idx < slice.length; idx++) {
          const c = idx % 4;
          const r = Math.floor(idx / 4);
          const x = 30 + c * 102;
          const y = 78 + r * 86;
          if (px >= x && px <= x + 94 && py >= y && py <= y + 78) {
            const pickedId = slice[idx];
            api.sfx('pop');
            api.speak(ELEMENTS[pickedId].name);
            draggingEl = { id: pickedId, x: px, y: py, startX: px, startY: py, moved: false };
            return;
          }
        }

        // 分頁切換按鈕（當解鎖超過 16 種時）
        if (unlocked.length > PER_PAGE) {
          if (px >= 90 && px <= 210 && py >= 428 && py <= 468) {
            page = Math.max(0, page - 1);
            api.sfx('click');
            syncHotspots();
            return;
          }
          if (px >= 240 && px <= 360 && py >= 428 && py <= 468) {
            page = Math.min(Math.floor((unlocked.length - 1) / PER_PAGE), page + 1);
            api.sfx('click');
            syncHotspots();
            return;
          }
        }

        // 點擊合成槽退回元素
        if (px >= 492 && px <= 576 && py >= 232 && py <= 316 && slotA) {
          slotA = null;
          api.sfx('click');
          return;
        }

        // 靈感提示按鈕
        if (px >= 474 && px <= 624 && py >= 416 && py <= 464) {
          api.sfx('star');
          const hint = getSmartHint();
          api.setPrompt(`💡 靈感提示：${hint}`, true);
          return;
        }

        // 清空合成台按鈕
        if (px >= 636 && px <= 770 && py >= 416 && py <= 464) {
          slotA = null;
          slotB = null;
          api.sfx('click');
        }
      });

      api.onPointerMove((px, py) => {
        if (!draggingEl) return;
        draggingEl.x = px;
        draggingEl.y = py;
        if (Math.hypot(px - draggingEl.startX, py - draggingEl.startY) >= 14) {
          draggingEl.moved = true;
        }
      });

      api.onPointerUp((px, py) => {
        if (!draggingEl) return;
        const drag = draggingEl;
        draggingEl = null;
        if (brewing || won) return;
        // 純點選直接送進合成槽；若是拖曳，拖到右側合成台區域即送進合成槽！
        if (!drag.moved || (px >= 450 && px <= 790 && py >= 170 && py <= 410)) {
          feedSlot(drag.id, drag.moved ? px : drag.startX, drag.moved ? py : drag.startY);
        }
      });

      api.onUpdate((dt) => {
        VFX.updateRipples(alchemyRipples, dt);
        VFX.updateParticles(alchemySparks, dt);
        for (let i = arcaneArcs.length - 1; i >= 0; i--) {
          arcaneArcs[i].age += dt;
          if (arcaneArcs[i].age >= arcaneArcs[i].dur) arcaneArcs.splice(i, 1);
        }
        if (magicPillar) {
          magicPillar.age += dt;
          if (magicPillar.age >= magicPillar.dur) magicPillar = null;
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'candy', elapsed);

        // 左側：已解鎖元素圖鑑架（立體光澤與柔影）
        VFX.drawCardAura(ctx, 18, 22, 428, 456, 24, '#8B5CF6', false, elapsed);
        api.draw.roundRect(ctx, 18, 22, 428, 456, 24, 'rgba(255,255,255,0.94)', '#8B5CF6', 4);
        VFX.drawCardTopSheen(ctx, 18, 22, 428, 456, 24);
        api.draw.text(ctx, `📜 已解鎖元素圖鑑（${unlocked.length} 種）`, 232, 50, 21, '#4C1D95');

        const slice = unlocked.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
        slice.forEach((id, idx) => {
          const el = ELEMENTS[id];
          const c = idx % 4;
          const r = Math.floor(idx / 4);
          const x = 30 + c * 102;
          const y = 78 + r * 86;
          const isTargetDone = targets.includes(id);

          api.draw.roundRect(ctx, x, y, 94, 78, 16, isTargetDone ? '#FEF9C3' : '#F8FAFC', el.color, 3);
          VFX.drawCardTopSheen(ctx, x, y, 94, 78, 16);
          drawAlchemyElement(ctx, el, x + 47, y + 30, 34);
          api.draw.text(ctx, el.name, x + 47, y + 61, 15, '#1E293B');
        });

        if (unlocked.length > PER_PAGE) {
          api.draw.pillButton(ctx, 90, 428, 120, 38, '◀ 上一頁', page > 0 ? '#6366F1' : '#CBD5E1', '#FFFFFF', false);
          api.draw.pillButton(ctx, 240, 428, 120, 38, '下一頁 ▶', (page + 1) * PER_PAGE < unlocked.length ? '#6366F1' : '#CBD5E1', '#FFFFFF', false);
        }

        // 右上：本關目標元素面板
        VFX.drawCardAura(ctx, 462, 18, 320, 156, 24, '#F59E0B', false, elapsed);
        api.draw.roundRect(ctx, 462, 18, 320, 156, 24, '#FFFFFF', '#F59E0B', 4);
        VFX.drawCardTopSheen(ctx, 462, 18, 320, 156, 24);
        api.draw.text(ctx, '🎯 本關煉金目標', 622, 42, 19, '#B45309');

        const tGap = 300 / targets.length;
        targets.forEach((tid, idx) => {
          const el = ELEMENTS[tid];
          const tx = 472 + tGap * (idx + 0.5);
          const done = unlocked.includes(tid);
          api.draw.roundRect(ctx, tx - 44, 62, 88, 66, 16, done ? '#DCFCE7' : '#F1F5F9', done ? '#22C55E' : '#CBD5E1', 3);
          drawAlchemyElement(ctx, el, tx, 86, 28);
          api.draw.text(ctx, `${done ? '✅' : ''}${el.name}`, tx, 114, 14, '#0F172A');
        });
        api.draw.text(ctx, getSmartHint(), 622, 152, 12.5, '#7C2D12');

        // 右中：升級版魔法煉金鍋台與旋轉符文幾何合成陣
        const alchActive = Boolean(slotA || slotB || brewing || magicPillar);
        VFX.drawCardAura(ctx, 462, 184, 320, 216, 24, brewing || magicPillar ? '#FACC15' : '#A855F7', alchActive, elapsed);
        api.draw.roundRect(ctx, 462, 184, 320, 216, 24, '#1E1B4B', '#A855F7', 4);

        // 裁切於煉金台內的深邃星光背景與底部旋轉魔法合成陣光環
        ctx.save();
        VFX.roundPath(ctx, 465, 187, 314, 210, 21);
        ctx.clip();

        // 鍋台底部神祕紫金能量光暈
        const arrayCx = 622;
        const arrayCy = 278;
        const energyLevel = magicPillar ? 1.0 : (brewing ? 0.92 : (slotA ? 0.62 : 0.35));
        const chamberG = ctx.createRadialGradient(arrayCx, arrayCy, 8, arrayCx, arrayCy, 138);
        chamberG.addColorStop(0, magicPillar ? magicPillar.color : (brewing ? 'rgba(250,204,21,0.52)' : 'rgba(168,85,247,0.42)'));
        chamberG.addColorStop(0.55, 'rgba(79,70,229,0.22)');
        chamberG.addColorStop(1, 'rgba(15,23,42,0)');
        ctx.fillStyle = chamberG;
        ctx.fillRect(462, 184, 320, 216);

        // 底部旋轉魔法合成陣（符文幾何外圈＋雙三角六芒陣＋軌道星點）
        const spinSpd = brewing || magicPillar ? 2.4 : (slotA ? 0.95 : 0.42);
        ctx.save();
        ctx.translate(arrayCx, arrayCy);

        // 外層順時針符文刻度光圈
        ctx.save();
        ctx.rotate(elapsed * spinSpd);
        ctx.strokeStyle = brewing || magicPillar ? 'rgba(254, 240, 138, 0.85)' : 'rgba(192, 132, 252, 0.56)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 84, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 74, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(129, 140, 248, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        // 24 道幾何符文短線與鑽石刻點
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2;
          const r1 = k % 4 === 0 ? 70 : 75;
          const r2 = k % 4 === 0 ? 88 : 83;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
          ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
          ctx.strokeStyle = k % 4 === 0 ? 'rgba(254, 240, 138, 0.85)' : 'rgba(192, 132, 252, 0.48)';
          ctx.lineWidth = k % 4 === 0 ? 2 : 1.2;
          ctx.stroke();
        }
        // 6 顆繞行軌道星點
        for (let s = 0; s < 6; s++) {
          const sa = (s / 6) * Math.PI * 2;
          VFX.drawSparkle(ctx, Math.cos(sa) * 84, Math.sin(sa) * 84, 5.5 + energyLevel * 2.5, s % 2 === 0 ? '#FEF08A' : '#7DD3FC', 0.88, elapsed * 3);
        }
        ctx.restore();

        // 內層逆時針六芒星幾何魔法陣（雙疊正三角形）
        ctx.save();
        ctx.rotate(-elapsed * spinSpd * 1.35);
        ctx.strokeStyle = brewing || magicPillar ? 'rgba(56, 189, 248, 0.82)' : 'rgba(167, 139, 250, 0.44)';
        ctx.lineWidth = 1.8;
        for (let tri = 0; tri < 2; tri++) {
          ctx.beginPath();
          for (let v = 0; v < 3; v++) {
            const a = (v / 3) * Math.PI * 2 + (tri * Math.PI) / 3;
            const px = Math.cos(a) * 62;
            const py = Math.sin(a) * 62;
            if (v === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.52)';
        ctx.stroke();
        ctx.restore();
        ctx.restore();

        // 煉金鍋台中央微型神祕熔爐底座徽記（在「＋」下方微微發光）
        ctx.save();
        ctx.fillStyle = 'rgba(30, 27, 75, 0.88)';
        ctx.strokeStyle = '#C084FC';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(arrayCx, 304, 28, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const brewG = ctx.createRadialGradient(arrayCx, 300, 1, arrayCx, 300, 20);
        brewG.addColorStop(0, '#FEF08A');
        brewG.addColorStop(0.55, slotA ? ELEMENTS[slotA].color : '#A855F7');
        brewG.addColorStop(1, 'rgba(168,85,247,0)');
        ctx.fillStyle = brewG;
        ctx.beginPath();
        ctx.ellipse(arrayCx, 300, 20, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.restore(); // 結束煉金台內部裁切

        api.draw.text(ctx, '⚗️ 魔法元素合成台', 622, 210, 20, '#E9D5FF');

        // Slot A（含元素進駐發光外框與持續牽引細電弧）
        api.draw.roundRect(ctx, 492, 232, 84, 84, 18, slotA ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.12)', slotA ? ELEMENTS[slotA].color : '#C084FC', slotA ? 3.8 : 3);
        if (slotA) {
          drawAlchemyElement(ctx, ELEMENTS[slotA], 534, 266, 40);
          api.draw.text(ctx, ELEMENTS[slotA].name, 534, 300, 15, '#FFFFFF');
          // 柔和能量線牽引向中央核心
          ctx.save();
          ctx.strokeStyle = ELEMENTS[slotA].color;
          ctx.globalAlpha = 0.55 + 0.3 * Math.sin(elapsed * 12);
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(576, 274);
          ctx.quadraticCurveTo(596, 274 + Math.sin(elapsed * 14) * 8, 610, 274);
          ctx.stroke();
          ctx.restore();
        } else {
          api.draw.text(ctx, '點選元素', 534, 274, 15, '#94A3B8');
        }

        // 中央發光「＋」核心符號
        ctx.save();
        ctx.shadowColor = brewing ? '#FACC15' : '#C084FC';
        ctx.shadowBlur = brewing ? 16 : 8;
        api.draw.text(ctx, '＋', 622, 274, 32, '#FACC15');
        ctx.restore();

        // Slot B
        api.draw.roundRect(ctx, 668, 232, 84, 84, 18, slotB ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.12)', slotB ? ELEMENTS[slotB].color : '#C084FC', slotB ? 3.8 : 3);
        if (slotB) {
          drawAlchemyElement(ctx, ELEMENTS[slotB], 710, 266, 40);
          api.draw.text(ctx, ELEMENTS[slotB].name, 710, 300, 15, '#FFFFFF');
          ctx.save();
          ctx.strokeStyle = ELEMENTS[slotB].color;
          ctx.globalAlpha = 0.55 + 0.3 * Math.sin(elapsed * 12 + 1.5);
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(668, 274);
          ctx.quadraticCurveTo(648, 274 - Math.sin(elapsed * 14) * 8, 634, 274);
          ctx.stroke();
          ctx.restore();
        } else {
          api.draw.text(ctx, '點選元素', 710, 274, 15, '#94A3B8');
        }

        // 最新發現展示條
        if (lastDiscovery) {
          api.draw.roundRect(ctx, 482, 332, 280, 52, 16, 'rgba(255,255,255,0.14)', lastDiscovery.color, 2.5);
          api.draw.text(ctx, `最新合成：${lastDiscovery.emoji} ${lastDiscovery.name}`, 622, 358, 18, '#FEF08A');
        } else {
          api.draw.text(ctx, '可點選或拖曳元素，同種也能相加喔！', 622, 358, 15, '#CBD5E1');
        }

        // 合成瞬間炫彩魔法陣爆發光柱（垂直昇騰能量柱＋多重上升光環）
        if (magicPillar) {
          const p = Math.max(0, Math.min(1, magicPillar.age / Math.max(0.1, magicPillar.dur)));
          const alpha = p < 0.2 ? p / 0.2 : Math.max(0, 1 - (p - 0.2) / 0.8);
          const colW = Math.max(8, (64 + Math.sin(p * Math.PI) * 56) * (1 - p * 0.35));
          ctx.save();
          // 外層炫彩光柱
          const pilG = ctx.createLinearGradient(622 - colW, 274, 622 + colW, 274);
          pilG.addColorStop(0, 'rgba(255,255,255,0)');
          pilG.addColorStop(0.28, magicPillar.color);
          pilG.addColorStop(0.5, '#FFFFFF');
          pilG.addColorStop(0.72, '#FEF08A');
          pilG.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalAlpha = alpha * 0.72;
          ctx.fillStyle = pilG;
          ctx.fillRect(622 - colW, 130, colW * 2, 235);

          // 上升符文橢圓光圈
          for (let ri = 0; ri < 3; ri++) {
            const rp = (p * 1.4 + ri * 0.25) % 1;
            const ry = 320 - rp * 170;
            ctx.globalAlpha = alpha * (1 - rp) * 0.9;
            ctx.strokeStyle = ri % 2 === 0 ? '#FEF08A' : magicPillar.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(622, ry, Math.max(8, 36 + rp * 48), Math.max(4, 10 + rp * 12), 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 投入元素魔法電弧牽引特效
        if (arcaneArcs.length) {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          arcaneArcs.forEach(arc => {
            const a = Math.max(0, 1 - arc.age / Math.max(0.05, arc.dur));
            ctx.globalAlpha = a * 0.58;
            ctx.strokeStyle = arc.color;
            ctx.lineWidth = 8 * a;
            ctx.shadowColor = arc.color;
            ctx.shadowBlur = 14;
            ctx.beginPath();
            arc.pts.forEach((pt, idx) => {
              if (idx === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            });
            ctx.stroke();

            ctx.globalAlpha = a * 0.95;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = Math.max(1.5, 2.8 * a);
            ctx.stroke();
          });
          ctx.restore();
        }

        // 合成衝擊波紋與炫彩魔力星光
        VFX.drawRipples(ctx, alchemyRipples);
        VFX.drawParticles(ctx, alchemySparks);

        // 下方輔助按鈕
        api.draw.pillButton(ctx, 474, 416, 150, 48, '💡 靈感提示', '#F59E0B', '#FFFFFF', false);
        api.draw.pillButton(ctx, 636, 416, 134, 48, '🧹 清空台面', '#64748B', '#FFFFFF', false);

        // 拖曳中的浮動元素卡（附發光拖尾魔環）
        if (draggingEl && draggingEl.moved) {
          const del = ELEMENTS[draggingEl.id];
          VFX.drawCardAura(ctx, draggingEl.x - 42, draggingEl.y - 38, 84, 76, 16, del.color, true, elapsed);
          api.draw.roundRect(ctx, draggingEl.x - 42, draggingEl.y - 38, 84, 76, 16, '#FFFBEB', del.color, 3.5);
          drawAlchemyElement(ctx, del, draggingEl.x, draggingEl.y - 8, 36);
          api.draw.text(ctx, del.name, draggingEl.x, draggingEl.y + 24, 14, '#1E293B');
        }
      });
    }
  });

  // ===========================================================================
  // 100 恐龍化石挖掘大隊長（第 100 號壓軸遊戲！）
  // ===========================================================================
  registerGame({
    id: 'g100',
    num: 100,
    title: '恐龍化石挖掘大隊長',
    category: 'board_sci',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: '自然博物館爆款',
    icon: '🦴',
    bgmTrack: 9,
    rulesText: '第 100 號壓軸遊戲！先用小刷子刷開沙土找出恐龍骨頭化石，再把骨頭拖回發光骨架完成復活怒吼慶祝！',
    setup(api) {
      const lv = api.level;

      // 三大人氣恐龍輪番登場
      const DINOS = [
        {
          id: 'trex',
          name: '霸王暴龍',
          emoji: '🦖',
          color: '#16A34A',
          roarText: '吼～～嗚！我是白堊紀最強壯的霸王暴龍，咬合力是陸地動物第一名喔！',
          parts: [
            { id: 'skull', name: '暴龍大頭骨', kind: 'skull', slotX: 525, slotY: 145 },
            { id: 'ribs',  name: '強壯胸肋骨', kind: 'ribs',  slotX: 405, slotY: 195 },
            { id: 'tail',  name: '平衡長尾骨', kind: 'tail',  slotX: 245, slotY: 220 },
            { id: 'legs',  name: '粗壯後腿骨', kind: 'legs',  slotX: 410, slotY: 285 },
            { id: 'claws', name: '迷你前爪骨', kind: 'claws', slotX: 495, slotY: 225 }
          ]
        },
        {
          id: 'tricera',
          name: '勇猛三角龍',
          emoji: '🦕',
          color: '#EA580C',
          roarText: '哞吼～～！我是頭上有三隻大角和堅固頭盾的草食勇士三角龍！',
          parts: [
            { id: 'skull', name: '三角頭盾骨', kind: 'tricera_skull', slotX: 530, slotY: 185 },
            { id: 'ribs',  name: '厚實胸肋骨', kind: 'ribs',          slotX: 395, slotY: 195 },
            { id: 'tail',  name: '結實尾椎骨', kind: 'tail',          slotX: 245, slotY: 215 },
            { id: 'legs',  name: '穩重後腿骨', kind: 'legs',          slotX: 350, slotY: 285 },
            { id: 'flegs', name: '強健前腿骨', kind: 'legs',          slotX: 465, slotY: 285 }
          ]
        },
        {
          id: 'brachio',
          name: '巨型腕龍',
          emoji: '🦕',
          color: '#0284C7',
          roarText: '嗚～～吼！我是脖子超長、身高像四層樓一樣高的溫柔巨人腕龍！',
          parts: [
            { id: 'skull', name: '高聳頭頸骨', kind: 'neck_skull', slotX: 525, slotY: 125 },
            { id: 'ribs',  name: '巨大胸肋骨', kind: 'ribs',       slotX: 405, slotY: 205 },
            { id: 'tail',  name: '長鞭尾椎骨', kind: 'tail',       slotX: 245, slotY: 235 },
            { id: 'legs',  name: '柱狀前腿骨', kind: 'legs',       slotX: 455, slotY: 290 },
            { id: 'blegs', name: '穩固後腿骨', kind: 'legs',       slotX: 355, slotY: 290 }
          ]
        }
      ];

      const dino = DINOS[(lv - 1) % DINOS.length];
      const partCount = lv <= 3 ? 4 : 5;
      const activeParts = dino.parts.slice(0, partCount).map(p => Object.assign({}, p, {
        dug: false,
        assembled: false,
        cells: [],
        trayX: 0,
        trayY: 0,
        x: 0,
        y: 0
      }));

      // 客製化繪製各種恐龍化石骨頭部位（清晰好辨認）
      function drawBonePart(ctx, kind, cx, cy, scale, isGhost) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scale || 1, scale || 1);
        const fill = isGhost ? 'rgba(255,255,255,0.16)' : '#FAF8F5';
        const stroke = isGhost ? '#FACC15' : '#78716C';
        ctx.lineWidth = isGhost ? 3 : 3.5;
        if (isGhost) ctx.setLineDash([6, 5]);
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;

        if (kind === 'skull' || kind === 'tricera_skull') {
          // 恐龍頭骨與牙齒／頭盾
          if (kind === 'tricera_skull') {
            ctx.beginPath();
            ctx.arc(-12, -8, 22, 0, Math.PI * 2);
            ctx.rect(-8, -14, 38, 24);
            ctx.fill();
            ctx.stroke();
          } else {
            api.draw.roundRect(ctx, -28, -20, 56, 30, 12, fill, stroke, 3.5);
          }
          // 眼窩
          ctx.setLineDash([]);
          ctx.fillStyle = isGhost ? 'rgba(250,204,21,0.4)' : '#334155';
          ctx.beginPath();
          ctx.arc(4, -7, 7, 0, Math.PI * 2);
          ctx.fill();
          if (kind === 'tricera_skull') {
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(14, -12); ctx.lineTo(36, -26);
            ctx.moveTo(22, -2); ctx.lineTo(40, -6);
            ctx.stroke();
          } else {
            // 尖牙
            ctx.fillStyle = isGhost ? '#FEF08A' : '#FFFFFF';
            for (let t = -16; t <= 18; t += 9) {
              ctx.beginPath();
              ctx.moveTo(t, 10);
              ctx.lineTo(t + 4, 19);
              ctx.lineTo(t + 8, 10);
              ctx.fill();
            }
          }
        } else if (kind === 'neck_skull') {
          ctx.beginPath();
          ctx.moveTo(-18, 28);
          ctx.quadraticCurveTo(-4, -10, 16, -24);
          ctx.lineTo(30, -20);
          ctx.quadraticCurveTo(10, -2, -4, 28);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (kind === 'ribs') {
          // 脊椎橫樑＋四根弧形肋骨
          ctx.beginPath();
          ctx.moveTo(-34, -16);
          ctx.lineTo(34, -16);
          ctx.stroke();
          for (let i = -24; i <= 24; i += 16) {
            ctx.beginPath();
            ctx.arc(i, 2, 18, -Math.PI * 0.45, Math.PI * 0.55);
            ctx.stroke();
          }
        } else if (kind === 'tail') {
          // 漸細弧形尾椎骨節
          for (let i = 0; i < 5; i++) {
            const tx = -30 + i * 15;
            const ty = 8 - i * 3;
            const r = 9 - i * 1.2;
            ctx.beginPath();
            ctx.arc(tx, ty, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else if (kind === 'claws') {
          ctx.beginPath();
          ctx.moveTo(-16, -14);
          ctx.lineTo(8, 6);
          ctx.lineTo(20, 4);
          ctx.moveTo(8, 6);
          ctx.lineTo(16, 16);
          ctx.stroke();
        } else {
          // 粗壯腿骨（兩端關節球）
          ctx.beginPath();
          ctx.rect(-9, -24, 18, 48);
          ctx.fill();
          ctx.stroke();
          [-24, 24].forEach(by => {
            ctx.beginPath();
            ctx.arc(-8, by, 9, 0, Math.PI * 2);
            ctx.arc(8, by, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          });
        }
        ctx.restore();
      }

      // 第一階段：7x4 考古沙土坑
      const D_COLS = 7;
      const D_ROWS = 4;
      const tile = 68;
      const pitX = 48;
      const pitY = 104;
      const maxHardness = lv <= 3 ? 1 : (lv <= 7 ? 2 : 3);

      const dirt = Array.from({ length: D_ROWS }, () =>
        Array.from({ length: D_COLS }, () => ({
          hp: 1 + Math.floor(Math.random() * maxHardness),
          maxHp: maxHardness,
          cooldown: 0
        }))
      );

      // 將每個化石部位隨機埋入不重疊的 2 格沙土下
      const allSlots = [];
      for (let r = 0; r < D_ROWS; r++) {
        for (let c = 0; c < D_COLS - 1; c += 2) {
          allSlots.push([[r, c], [r, c + 1]]);
        }
      }
      allSlots.sort(() => Math.random() - 0.5);
      activeParts.forEach((p, idx) => {
        p.cells = allSlots[idx];
      });

      let phase = 'DIG'; // DIG | ASSEMBLE | ROAR
      let digDoneLock = false;
      let won = false;
      let score = 0;
      let draggingPart = null;
      let selectedPart = null;
      let roarTimer = 0;
      const digDust = [];
      const digRipples = [];
      const sacredRays = [];
      const brushSwish = [];
      let allDugGlow = 0;

      function isCellUnderFossil(r, c) {
        return activeParts.some(p => p.cells.some(([cr, cc]) => cr === r && cc === c));
      }

      function spawnSacredRays(x, y, maxR, dur) {
        sacredRays.push({ x, y, maxR: Math.max(40, maxR || 110), age: 0, dur: dur || 1.25 });
        if (sacredRays.length > 10) sacredRays.shift();
      }

      function spawnGoldenStardust(x, y, count) {
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 25 + Math.random() * 95;
          digDust.push({
            x: x + (Math.random() - 0.5) * 32,
            y: y + (Math.random() - 0.5) * 24,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 55,
            g: 40,
            drag: 0.97,
            r: 4.5 + Math.random() * 4.5,
            rot: Math.random() * Math.PI,
            vrot: (Math.random() - 0.5) * 7,
            color: i % 3 === 0 ? '#FFFFFF' : (i % 2 === 0 ? '#FEF08A' : '#FACC15'),
            kind: 'sparkle',
            age: 0,
            life: 0.75 + Math.random() * 0.45
          });
        }
        if (digDust.length > 130) digDust.splice(0, digDust.length - 130);
      }

      function spawnExcavationDebris(cx, cy, hpLeft) {
        const dustCols = ['#FDE68A', '#F59E0B', '#D97706', '#FEF3C7'];
        const chipCols = ['#78350F', '#92400E', '#B45309', '#57534E'];
        // 飛揚沙塵霧粒
        for (let i = 0; i < 7; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 30 + Math.random() * 80;
          digDust.push({
            x: cx + (Math.random() - 0.5) * 22,
            y: cy + (Math.random() - 0.5) * 22,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 35,
            g: 35,
            drag: 0.94,
            r: 7 + Math.random() * 6,
            grow: true,
            alpha: 0.55,
            color: dustCols[i % dustCols.length],
            kind: 'circle',
            age: 0,
            life: 0.42 + Math.random() * 0.25
          });
        }
        // 飛濺碎石顆粒
        const chipCount = hpLeft === 0 ? 8 : 5;
        for (let i = 0; i < chipCount; i++) {
          const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
          const spd = 85 + Math.random() * 145;
          digDust.push({
            x: cx + (Math.random() - 0.5) * 18,
            y: cy + (Math.random() - 0.5) * 14,
            vx: Math.cos(ang) * spd + (Math.random() - 0.5) * 60,
            vy: Math.sin(ang) * spd - 30,
            g: 480,
            drag: 0.99,
            r: 3.5 + Math.random() * 3.5,
            rot: Math.random() * Math.PI,
            vrot: (Math.random() - 0.5) * 14,
            color: chipCols[i % chipCols.length],
            kind: 'chip',
            age: 0,
            life: 0.48 + Math.random() * 0.28
          });
        }
        if (digDust.length > 130) digDust.splice(0, digDust.length - 130);
      }

      // 繪製溫暖神聖金光射線（敲中與揭露化石、整副出土慶祝）
      function drawSacredRayBurst(ctx, ray, elapsed) {
        const p = Math.max(0, Math.min(1, ray.age / Math.max(0.1, ray.dur)));
        const alpha = p < 0.18 ? p / 0.18 : Math.max(0, 1 - (p - 0.18) / 0.82);
        const rad = Math.max(12, ray.maxR * (0.55 + Math.sin(p * Math.PI * 0.65) * 0.52));
        ctx.save();
        ctx.translate(ray.x, ray.y);
        ctx.globalAlpha = alpha * 0.72;

        // 中心溫暖神聖光暈
        const coreG = ctx.createRadialGradient(0, 0, 2, 0, 0, rad);
        coreG.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
        coreG.addColorStop(0.4, 'rgba(253, 224, 71, 0.55)');
        coreG.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = coreG;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();

        // 12 道緩慢旋轉神聖金色光芒束
        ctx.rotate(elapsed * 0.65 + p * 0.9);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const spread = i % 2 === 0 ? 0.11 : 0.06;
          const len = rad * (i % 2 === 0 ? 1.12 : 0.82);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a - spread) * len, Math.sin(a - spread) * len);
          ctx.lineTo(Math.cos(a + spread) * len, Math.sin(a + spread) * len);
          ctx.closePath();
          ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.48)' : 'rgba(255, 255, 255, 0.42)';
          ctx.fill();
        }
        ctx.restore();
      }

      function updateHUD() {
        if (phase === 'DIG') {
          const dugCnt = activeParts.filter(p => p.dug).length;
          api.setScore(`出土化石 ${dugCnt} / ${activeParts.length}`, `${dino.name}`);
        } else {
          const asmCnt = activeParts.filter(p => p.assembled).length;
          api.setScore(`拼裝骨架 ${asmCnt} / ${activeParts.length}`, `${dino.name}`);
        }
      }

      function enterAssemblePhase() {
        phase = 'ASSEMBLE';
        const spacing = (api.W - 140) / activeParts.length;
        activeParts.forEach((p, idx) => {
          p.trayX = 70 + spacing * (idx + 0.5);
          p.trayY = 428;
          p.x = p.trayX;
          p.y = p.trayY;
        });
        api.clearHotspots();
        activeParts.forEach(p => {
          api.addHotspot('bone_' + p.id, p.trayX - 46, p.trayY - 38, 92, 76, p.name, null, false);
          api.addHotspot('slot_' + p.id, p.slotX - 46, p.slotY - 38, 92, 76, `${p.name}的骨架位置`, null, false);
        });
        updateHUD();
        api.sfx('magic');
        api.setPrompt(`化石全部出土囉！現在請把下方的骨頭拖回中央「${dino.name}」的發光骨架輪廓！`, true);
      }

      function brushAt(px, py, isClick) {
        if (phase !== 'DIG' || digDoneLock) return;
        const c = Math.floor((px - pitX) / tile);
        const r = Math.floor((py - pitY) / tile);
        if (r < 0 || r >= D_ROWS || c < 0 || c >= D_COLS) return;
        const d = dirt[r][c];
        if (d.hp <= 0) return;
        if (!isClick && d.cooldown > 0) return;

        d.hp--;
        d.cooldown = 0.12;
        score += 5;
        const tx = pitX + (c + 0.5) * tile;
        const ty = pitY + (r + 0.5) * tile;
        api.sfx(d.hp === 0 ? 'pop' : 'hover');
        safeShake(api, d.hp === 0 ? 2.5 : 1.4);
        spawnExcavationDebris(tx, ty, d.hp);
        VFX.spawnRipple(digRipples, tx, ty, d.hp === 0 ? 46 : 32, '#F59E0B', { color2: '#FEF3C7', dur: 0.38, lineW: 3, doubleRing: d.hp === 0 });
        api.particles(tx, ty, ['#FDE68A', '#D97706', '#FEF3C7'], 8);

        // 敲中並揭露恐龍化石局部時立即散發溫暖金光與閃爍星塵！
        if (d.hp === 0 && isCellUnderFossil(r, c)) {
          spawnSacredRays(tx, ty, 78, 0.95);
          spawnGoldenStardust(tx, ty, 10);
          api.note(76, 0.12, 'triangle');
        }

        // 檢查是否有化石部位完全露出
        activeParts.forEach(p => {
          if (p.dug) return;
          const uncovered = p.cells.every(([cr, cc]) => dirt[cr][cc].hp <= 0);
          if (uncovered) {
            p.dug = true;
            score += 35;
            const [[r0, c0], [r1, c1]] = p.cells;
            const midX = pitX + ((c0 + c1 + 1) / 2) * tile;
            const midY = pitY + ((r0 + r1 + 1) / 2) * tile;
            api.sfx('correct');
            safeHitstop(api, 0.035);
            safeFlash(api, '#FEF08A', 0.22);
            safeShake(api, 3.8);
            const dugNow = activeParts.filter(x => x.dug).length;
            safeIntensity(Math.min(0.95, 0.35 + dugNow * 0.14));
            spawnSacredRays(midX, midY, 130, 1.4);
            spawnGoldenStardust(midX, midY, 18);
            VFX.spawnRipple(digRipples, midX, midY, 86, '#FACC15', { color2: '#FFFFFF', dur: 0.68, lineW: 5 });
            api.particles(midX, midY, ['#FACC15', '#FEF08A', '#FFFFFF'], 24);
            api.popupText(midX, midY - 20, `🦴 挖到${p.name}！`, '#16A34A');
            api.speak(`太棒了！挖到${p.name}了！`);
            updateHUD();
          }
        });

        // 整副化石全部出土時盛大金光慶祝！
        if (!digDoneLock && activeParts.every(p => p.dug)) {
          digDoneLock = true;
          allDugGlow = 1.0;
          const pitCx = pitX + (D_COLS * tile) / 2;
          const pitCy = pitY + (D_ROWS * tile) / 2;
          spawnSacredRays(pitCx, pitCy, 250, 1.5);
          spawnGoldenStardust(pitCx, pitCy, 32);
          VFX.spawnRipple(digRipples, pitCx, pitCy, 220, '#FACC15', { color2: '#FEF08A', dur: 0.9, lineW: 6.5 });
          safeFlash(api, '#FDE047', 0.3);
          safeShake(api, 4.5);
          safeIntensity(0.9);
          api.setTimeout(() => enterAssemblePhase(), 980);
        }
      }

      function trySnapBone(part, px, py) {
        if (Math.hypot(px - part.slotX, py - part.slotY) <= 76) {
          part.assembled = true;
          part.x = part.slotX;
          part.y = part.slotY;
          selectedPart = null;
          score += 45;
          api.sfx('correct');
          safeHitstop(api, 0.03);
          safeFlash(api, '#FEF08A', 0.16);
          safeShake(api, 2.5);
          spawnSacredRays(part.slotX, part.slotY, 105, 1.0);
          spawnGoldenStardust(part.slotX, part.slotY, 16);
          VFX.spawnRipple(digRipples, part.slotX, part.slotY, 72, '#FACC15', { color2: '#FFFFFF', dur: 0.58, lineW: 4.5 });
          api.particles(part.slotX, part.slotY, ['#FACC15', '#FEF08A', '#4ADE80'], 24);
          api.popupText(part.slotX, part.slotY - 30, `✨ ${part.name}拼好囉！`, '#22C55E');
          api.speak(`${part.name}安裝完成！`);
          updateHUD();

          if (!won && activeParts.every(p => p.assembled)) {
            won = true;
            phase = 'ROAR';
            roarTimer = 0;
            api.sfx('boom');
            safeHitstop(api, 0.05);
            safeFlash(api, '#FEF08A', 0.32);
            safeShake(api, 5.5);
            safeIntensity(1.0);
            spawnSacredRays(400, 230, 260, 2.4);
            spawnGoldenStardust(400, 230, 36);
            api.setTimeout(() => api.sfx('win'), 350);
            api.particles(395, 210, [dino.color, '#FACC15', '#EF4444', '#38BDF8'], 45);
            api.setPrompt(`🎉 復活成功！${dino.roarText}`, true);
            api.setTimeout(() => {
              api.winLevel(3, score + 200, `恭喜恐龍化石挖掘大隊長！成功復原${dino.name}，完成第 100 號壓軸大挑戰！`);
            }, 2400);
          }
          return true;
        }
        part.x = part.trayX;
        part.y = part.trayY;
        api.sfx('bounce');
        return false;
      }

      updateHUD();
      api.clearHotspots();
      api.addHotspot('dig_pit', pitX, pitY, D_COLS * tile, D_ROWS * tile, '用小刷子刷開沙土找恐龍化石', null, false);
      api.setPrompt(`第 ${lv} 關：移動滑鼠小刷子或點擊沙土方塊，把地底的「${dino.name}」骨頭化石通通挖出來！`, true);

      api.onPointerDown((px, py) => {
        if (phase === 'DIG') {
          brushAt(px, py, true);
        } else if (phase === 'ASSEMBLE') {
          for (let i = activeParts.length - 1; i >= 0; i--) {
            const p = activeParts[i];
            if (p.assembled) continue;
            if (Math.hypot(px - p.x, py - p.y) <= 48) {
              draggingPart = p;
              selectedPart = p;
              api.sfx('pop');
              api.speak(p.name);
              return;
            }
          }
          if (selectedPart && !selectedPart.assembled) {
            if (Math.hypot(px - selectedPart.slotX, py - selectedPart.slotY) <= 68) {
              trySnapBone(selectedPart, selectedPart.slotX, selectedPart.slotY);
            }
          }
        }
      });

      api.onPointerMove((px, py) => {
        if (phase === 'DIG') {
          brushSwish.push({ x: px, y: py, age: 0 });
          if (brushSwish.length > 10) brushSwish.shift();
          brushAt(px, py, false);
        } else if (phase === 'ASSEMBLE' && draggingPart) {
          draggingPart.x = px;
          draggingPart.y = py;
        }
      });

      api.onPointerUp((px, py) => {
        if (phase === 'ASSEMBLE' && draggingPart) {
          const p = draggingPart;
          draggingPart = null;
          trySnapBone(p, px, py);
        }
      });

      api.onUpdate((dt) => {
        VFX.updateRipples(digRipples, dt);
        VFX.updateParticles(digDust, dt);
        for (let i = sacredRays.length - 1; i >= 0; i--) {
          sacredRays[i].age += dt;
          if (sacredRays[i].age >= sacredRays[i].dur) sacredRays.splice(i, 1);
        }
        for (let i = brushSwish.length - 1; i >= 0; i--) {
          brushSwish[i].age += dt;
          if (brushSwish[i].age >= 0.2) brushSwish.splice(i, 1);
        }
        if (allDugGlow > 0) allDugGlow = Math.max(0, allDugGlow - dt * 0.8);

        if (phase === 'DIG') {
          for (let r = 0; r < D_ROWS; r++) {
            for (let c = 0; c < D_COLS; c++) {
              if (dirt[r][c].cooldown > 0) {
                dirt[r][c].cooldown = Math.max(0, dirt[r][c].cooldown - dt);
              }
            }
          }
        } else if (phase === 'ROAR') {
          roarTimer += dt;
        }
      });

      // 第二階段復活壓軸演出：超可愛全手繪彩色卡通恐龍歡呼動畫！
      function drawCuteCartoonDino(ctx, dinoId, cx, cy, elapsed) {
        ctx.save();
        ctx.translate(cx, cy);
        const wag = Math.sin(elapsed * 12) * 8;
        const stepL = Math.sin(elapsed * 10) * 5;
        const stepR = -stepL;

        if (dinoId === 'trex') {
          // 1. 翠綠霸王暴龍（含純白貼紙外框、圓肚皮、萌萌小短手、張嘴歡呼）
          // 搖擺長尾巴與背鰭
          ctx.beginPath();
          ctx.moveTo(-24, 22);
          ctx.quadraticCurveTo(-86, 30 + wag, -110, 4 + wag * 1.4);
          ctx.quadraticCurveTo(-78, -2 + wag * 0.6, -22, -6);
          ctx.closePath();
          ctx.lineWidth = 8;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineJoin = 'round';
          ctx.stroke();
          ctx.fillStyle = '#22C55E';
          ctx.fill();

          // 背部可愛三角小背鰭
          [[-42, -16], [-26, -34], [-10, -52]].forEach(([sx, sy]) => {
            ctx.fillStyle = '#FACC15';
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(sx, sy, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          });

          // 強壯雙腿踏步
          api.draw.roundRect(ctx, -28, 42 + stepL, 26, 32, 12, '#16A34A', '#FFFFFF', 4);
          api.draw.roundRect(ctx, 8, 42 + stepR, 26, 32, 12, '#16A34A', '#FFFFFF', 4);

          // 圓胖翠綠身體與奶黃圓肚皮
          api.draw.roundRect(ctx, -42, -26, 84, 82, 38, '#22C55E', '#FFFFFF', 5);
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.ellipse(10, 18, 26, 30, 0, 0, Math.PI * 2);
          ctx.fill();

          // 超萌揮動小短爪
          ctx.save();
          ctx.translate(34, 4);
          ctx.rotate(Math.sin(elapsed * 16) * 0.35);
          api.draw.roundRect(ctx, -4, -6, 26, 13, 6.5, '#4ADE80', '#FFFFFF', 3);
          ctx.restore();

          // 霸王暴龍可愛大頭與歡呼大嘴
          api.draw.roundRect(ctx, -18, -76, 88, 58, 26, '#22C55E', '#FFFFFF', 5);
          // 歡呼微笑大嘴與圓潤小白牙
          ctx.fillStyle = '#E11D48';
          ctx.beginPath();
          ctx.arc(38, -36, 18, 0, Math.PI);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          [-8, 0, 8].forEach(tx => {
            ctx.beginPath();
            ctx.arc(38 + tx, -36, 3.5, 0, Math.PI);
            ctx.fill();
          });
          // 水汪汪閃亮大眼與紅撲撲腮紅
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(16, -54, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(18, -54, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(16, -56, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(251, 113, 133, 0.65)';
          ctx.beginPath();
          ctx.ellipse(12, -40, 8, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (dinoId === 'tricera') {
          // 2. 亮橘勇猛三角龍（波浪黃斑大頭盾＋三隻圓角＋踏步四足）
          ctx.beginPath();
          ctx.moveTo(-45, 16);
          ctx.quadraticCurveTo(-96, 22 + wag, -112, 2 + wag);
          ctx.quadraticCurveTo(-84, -4 + wag * 0.5, -42, -6);
          ctx.closePath();
          ctx.lineWidth = 7;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
          ctx.fillStyle = '#F97316';
          ctx.fill();

          // 四隻穩重可愛小胖腿
          api.draw.roundRect(ctx, -46, 38 + stepL, 22, 30, 10, '#EA580C', '#FFFFFF', 3.5);
          api.draw.roundRect(ctx, -18, 40 + stepR, 22, 30, 10, '#EA580C', '#FFFFFF', 3.5);
          api.draw.roundRect(ctx, 14, 38 + stepL, 22, 30, 10, '#EA580C', '#FFFFFF', 3.5);
          api.draw.roundRect(ctx, 38, 40 + stepR, 22, 30, 10, '#EA580C', '#FFFFFF', 3.5);

          // 圓滾滾橘色身體與肚皮
          api.draw.roundRect(ctx, -56, -24, 106, 72, 34, '#FB923C', '#FFFFFF', 5);
          ctx.fillStyle = '#FFEDD5';
          ctx.beginPath();
          ctx.ellipse(-4, 26, 36, 18, 0, 0, Math.PI * 2);
          ctx.fill();

          // 華麗扇形大頭盾與黃色圓斑
          ctx.beginPath();
          ctx.arc(24, -22, 42, Math.PI * 0.65, Math.PI * 1.85);
          ctx.closePath();
          ctx.lineWidth = 6;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
          ctx.fillStyle = '#EA580C';
          ctx.fill();
          [[-6, -42], [8, -54], [26, -56]].forEach(([bx, by]) => {
            ctx.fillStyle = '#FDE047';
            ctx.beginPath();
            ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
            ctx.fill();
          });

          // 可愛三角龍臉蛋與三隻神氣米白圓角
          api.draw.roundRect(ctx, 14, -40, 68, 52, 24, '#FB923C', '#FFFFFF', 4.5);
          ctx.lineCap = 'round';
          ctx.strokeStyle = '#FEF9C3';
          ctx.lineWidth = 9;
          ctx.beginPath();
          ctx.moveTo(42, -36); ctx.lineTo(66, -58);
          ctx.moveTo(56, -32); ctx.lineTo(80, -50);
          ctx.moveTo(74, -18); ctx.lineTo(88, -28);
          ctx.stroke();
          api.draw.cuteFace(ctx, 50, -14, 24, 'excited');
        } else {
          // 3. 天藍溫柔巨型腕龍（優雅超長脖子＋水藍斑點＋嘴叼翠綠小嫩葉）
          ctx.beginPath();
          ctx.moveTo(-42, 24);
          ctx.quadraticCurveTo(-98, 34 + wag, -118, 8 + wag * 1.2);
          ctx.quadraticCurveTo(-86, 4 + wag * 0.5, -38, 2);
          ctx.closePath();
          ctx.lineWidth = 7;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
          ctx.fillStyle = '#38BDF8';
          ctx.fill();

          // 柱狀可愛四腿
          api.draw.roundRect(ctx, -44, 36 + stepL, 22, 34, 10, '#0284C7', '#FFFFFF', 3.5);
          api.draw.roundRect(ctx, -16, 38 + stepR, 22, 34, 10, '#0284C7', '#FFFFFF', 3.5);
          api.draw.roundRect(ctx, 12, 36 + stepL, 22, 34, 10, '#0284C7', '#FFFFFF', 3.5);
          api.draw.roundRect(ctx, 36, 38 + stepR, 22, 34, 10, '#0284C7', '#FFFFFF', 3.5);

          // 圓潤天藍身體與斑點
          api.draw.roundRect(ctx, -50, -14, 98, 64, 30, '#38BDF8', '#FFFFFF', 5);
          ctx.fillStyle = '#BAE6FD';
          [[-22, 6, 9], [-4, 18, 7], [14, 8, 8]].forEach(([dx, dy, dr]) => {
            ctx.beginPath();
            ctx.arc(dx, dy, dr, 0, Math.PI * 2);
            ctx.fill();
          });

          // 優雅彎曲長脖子與可愛腕龍頭
          ctx.lineCap = 'round';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 34;
          ctx.beginPath();
          ctx.moveTo(24, -4);
          ctx.quadraticCurveTo(36, -48, 52, -74);
          ctx.stroke();
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 25;
          ctx.stroke();

          api.draw.roundRect(ctx, 34, -96, 54, 38, 18, '#38BDF8', '#FFFFFF', 4.5);
          // 嘴邊叼著可愛翠綠嫩葉
          ctx.fillStyle = '#22C55E';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(92, -72, 12, 6, 0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          api.draw.cuteFace(ctx, 64, -77, 19, 'excited');
        }
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        if (phase === 'DIG') {
          api.draw.bg(ctx, 'wood', elapsed);

          // 峽谷考古現場暖陽斜射光束與地層氛圍光影
          ctx.save();
          const sunG = ctx.createLinearGradient(0, 0, 560, 480);
          sunG.addColorStop(0, 'rgba(254, 243, 199, 0.34)');
          sunG.addColorStop(0.55, 'rgba(217, 119, 6, 0.08)');
          sunG.addColorStop(1, 'rgba(120, 53, 15, 0.22)');
          ctx.fillStyle = sunG;
          ctx.fillRect(-60, 0, 920, 500);
          for (let i = 0; i < 3; i++) {
            const sx = 65 + i * 165 + Math.sin(elapsed * 0.5 + i) * 14;
            const sg = ctx.createLinearGradient(sx, 0, sx + 95, 420);
            sg.addColorStop(0, 'rgba(255, 251, 235, 0.22)');
            sg.addColorStop(1, 'rgba(255, 251, 235, 0)');
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.moveTo(sx, 0);
            ctx.lineTo(sx + 54, 0);
            ctx.lineTo(sx + 135, 430);
            ctx.lineTo(sx + 38, 430);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          // 頂部考古隊橫幅（含金屬高光）
          api.draw.roundRect(ctx, 48, 22, 476, 56, 22, '#78350F', '#FACC15', 4);
          VFX.drawCardTopSheen(ctx, 48, 22, 476, 56, 22);
          api.draw.text(ctx, `⛏️ 第一階段：刷開沙土尋找「${dino.name}」化石`, 286, 51, 20, '#FEF9C3');

          // 立體地層岩壁挖掘坑外框（多層沉積岩層色帶＋內凹岩影＋光影層次）
          const pitW = D_COLS * tile;
          const pitH = D_ROWS * tile;
          ctx.save();
          // 岩坑外投深影
          VFX.roundPath(ctx, pitX - 12, pitY - 6, pitW + 28, pitH + 28, 24);
          ctx.fillStyle = 'rgba(28, 25, 23, 0.34)';
          ctx.fill();
          // 沉積岩壁框本體
          VFX.roundPath(ctx, pitX - 14, pitY - 14, pitW + 28, pitH + 28, 24);
          const wallGrad = ctx.createLinearGradient(pitX, pitY - 14, pitX, pitY + pitH + 14);
          wallGrad.addColorStop(0, '#A8A29E');
          wallGrad.addColorStop(0.28, '#78716C');
          wallGrad.addColorStop(0.68, '#57534E');
          wallGrad.addColorStop(1, '#44403C');
          ctx.fillStyle = wallGrad;
          ctx.fill();
          // 岩壁水平沉積層理刻紋
          ctx.save();
          VFX.roundPath(ctx, pitX - 14, pitY - 14, pitW + 28, pitH + 28, 24);
          ctx.clip();
          const strataY = [0.18, 0.42, 0.66, 0.85];
          strataY.forEach((sy, idx) => {
            const yy = pitY - 14 + sy * (pitH + 28);
            ctx.strokeStyle = idx % 2 === 0 ? 'rgba(254, 243, 199, 0.18)' : 'rgba(28, 25, 23, 0.28)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(pitX - 16, yy);
            ctx.bezierCurveTo(pitX + pitW * 0.3, yy + 4, pitX + pitW * 0.7, yy - 4, pitX + pitW + 16, yy + 2);
            ctx.stroke();
          });
          ctx.restore();
          VFX.roundPath(ctx, pitX - 14, pitY - 14, pitW + 28, pitH + 28, 24);
          ctx.strokeStyle = '#D6D3D1';
          ctx.lineWidth = 3.5;
          ctx.stroke();
          ctx.restore();

          // 挖掘坑底層平整岩床（未挖開前底色一致，絕不透出骨頭白邊！）
          const bedGrad = ctx.createLinearGradient(pitX, pitY, pitX + pitW, pitY + pitH);
          bedGrad.addColorStop(0, '#3F3B37');
          bedGrad.addColorStop(0.55, '#44403C');
          bedGrad.addColorStop(1, '#292524');
          ctx.fillStyle = bedGrad;
          ctx.fillRect(pitX, pitY, pitW, pitH);
          // 岩床微細岩紋（僅在揭露底層可見）
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
          ctx.lineWidth = 2;
          for (let ly = pitY + 24; ly < pitY + pitH; ly += 36) {
            ctx.beginPath();
            ctx.moveTo(pitX + 4, ly);
            ctx.lineTo(pitX + pitW - 4, ly + 4);
            ctx.stroke();
          }
          ctx.restore();

          // 關鍵遮罩保護：僅在沙土已刷除（hp <= 0）的格子範圍內裁切繪製底下尚未完全出土的骨頭！
          // 未刷開的沙土格底下 100% 不會從縫隙或圓角露出一絲白線！
          ctx.save();
          ctx.beginPath();
          for (let r = 0; r < D_ROWS; r++) {
            for (let c = 0; c < D_COLS; c++) {
              if (dirt[r][c].hp <= 0) {
                ctx.rect(pitX + c * tile, pitY + r * tile, tile, tile);
              }
            }
          }
          ctx.clip();
          activeParts.forEach(p => {
            if (p.dug) return;
            const [[r0, c0], [r1, c1]] = p.cells;
            const mx = pitX + ((c0 + c1 + 1) / 2) * tile;
            const my = pitY + ((r0 + r1 + 1) / 2) * tile;
            // 局部露出時隱約散發柔和神聖金暈
            const pGlow = ctx.createRadialGradient(mx, my, 4, mx, my, 52);
            pGlow.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
            pGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
            ctx.fillStyle = pGlow;
            ctx.beginPath();
            ctx.arc(mx, my, 52, 0, Math.PI * 2);
            ctx.fill();
            drawBonePart(ctx, p.kind, mx, my, 0.92, false);
          });
          ctx.restore();

          // 已完整挖開（兩格全開）的化石部位顯示神聖金光底暈、閃亮出土造型與星塵閃爍
          activeParts.forEach((p, idx) => {
            if (!p.dug) return;
            const [[r0, c0], [r1, c1]] = p.cells;
            const mx = pitX + ((c0 + c1 + 1) / 2) * tile;
            const my = pitY + ((r0 + r1 + 1) / 2) * tile;
            const haloR = Math.max(12, 58 + Math.sin(elapsed * 4.5 + idx) * 6);
            const gHalo = ctx.createRadialGradient(mx, my, 4, mx, my, haloR);
            gHalo.addColorStop(0, 'rgba(254, 240, 138, 0.56)');
            gHalo.addColorStop(0.6, 'rgba(250, 204, 21, 0.20)');
            gHalo.addColorStop(1, 'rgba(250, 204, 21, 0)');
            ctx.save();
            ctx.fillStyle = gHalo;
            ctx.beginPath();
            ctx.arc(mx, my, haloR, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            api.draw.roundRect(ctx, mx - 54, my - 26, 108, 52, 14, 'rgba(250,204,21,0.22)', '#FACC15', 2.5);
            drawBonePart(ctx, p.kind, mx, my - 2, 0.72, false);
            api.draw.text(ctx, '✅ 已出土', mx, my + 19, 13, '#FEF08A', 'center', '#14532D', 3);
            VFX.drawSparkle(ctx, mx - 42, my - 16, 6 + Math.sin(elapsed * 6 + idx) * 2, '#FEF08A', 0.9, elapsed * 2);
            VFX.drawSparkle(ctx, mx + 42, my - 12, 5 + Math.cos(elapsed * 5 + idx) * 2, '#FFFFFF', 0.85, -elapsed * 2);
          });

          // 繪製覆蓋在上面的立體地層岩土方塊（無縫底墊＋沉積紋理＋光照邊緣＋碎裂紋）
          for (let r = 0; r < D_ROWS; r++) {
            for (let c = 0; c < D_COLS; c++) {
              const d = dirt[r][c];
              if (d.hp <= 0) continue;
              const x = pitX + c * tile;
              const y = pitY + r * tile;
              const palettes = [
                { top: '#FEF08A', bot: '#F59E0B', rim: '#B45309', band: 'rgba(180,83,9,0.16)' },
                { top: '#FBBF24', bot: '#D97706', rim: '#92400E', band: 'rgba(120,53,15,0.22)' },
                { top: '#D97706', bot: '#92400E', rim: '#78350F', band: 'rgba(69,26,3,0.26)' }
              ];
              const pal = palettes[Math.min(2, d.hp - 1)];
              ctx.fillStyle = '#78350F';
              ctx.fillRect(x, y, tile, tile);

              ctx.save();
              VFX.roundPath(ctx, x + 1.5, y + 1.5, tile - 3, tile - 3, 8);
              const tg = ctx.createLinearGradient(x, y, x, y + tile);
              tg.addColorStop(0, pal.top);
              tg.addColorStop(1, pal.bot);
              ctx.fillStyle = tg;
              ctx.fill();
              ctx.strokeStyle = pal.rim;
              ctx.lineWidth = 2;
              ctx.stroke();

              // 地層水平沉積條紋與立體頂緣受光邊
              ctx.fillStyle = 'rgba(255,255,255,0.28)';
              ctx.fillRect(x + 5, y + 3, tile - 10, 4);
              ctx.fillStyle = pal.band;
              ctx.fillRect(x + 4, y + 20, tile - 8, 5);
              ctx.fillRect(x + 4, y + 42, tile - 8, 6);

              // 沙礫石子點綴
              ctx.fillStyle = 'rgba(120,53,15,0.34)';
              ctx.beginPath();
              ctx.arc(x + 17 + ((r + c) % 3) * 2, y + 24, 3.2, 0, Math.PI * 2);
              ctx.arc(x + 47, y + 46, 4, 0, Math.PI * 2);
              ctx.arc(x + 34, y + 14, 2.2, 0, Math.PI * 2);
              ctx.fill();

              // 敲鑿裂紋
              if (d.hp < d.maxHp) {
                ctx.strokeStyle = 'rgba(69, 26, 3, 0.58)';
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(x + 14, y + 48);
                ctx.lineTo(x + 34, y + 31);
                ctx.lineTo(x + 52, y + 38);
                ctx.moveTo(x + 34, y + 31);
                ctx.lineTo(x + 28, y + 16);
                ctx.stroke();
              }
              ctx.restore();
            }
          }

          // 挖掘坑頂緣與左緣立體內凹投影（提升地層深度）
          ctx.save();
          const pitTopShadow = ctx.createLinearGradient(pitX, pitY, pitX, pitY + 14);
          pitTopShadow.addColorStop(0, 'rgba(15, 23, 42, 0.32)');
          pitTopShadow.addColorStop(1, 'rgba(15, 23, 42, 0)');
          ctx.fillStyle = pitTopShadow;
          ctx.fillRect(pitX, pitY, pitW, 14);
          ctx.restore();

          // 溫暖神聖金光射線、挖掘飛揚沙塵與碎石顆粒、波紋
          sacredRays.forEach(ray => drawSacredRayBurst(ctx, ray, elapsed));
          VFX.drawRipples(ctx, digRipples);
          VFX.drawParticles(ctx, digDust);

          // 整副化石全部出土時全坑金光慶祝外框！
          if (allDugGlow > 0.02) {
            ctx.save();
            ctx.globalAlpha = allDugGlow * 0.75;
            VFX.roundPath(ctx, pitX - 10, pitY - 10, pitW + 20, pitH + 20, 22);
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 8;
            ctx.shadowColor = '#FACC15';
            ctx.shadowBlur = 22;
            ctx.stroke();
            ctx.restore();
          }

          // 右側：考古收藏箱清單（含高光與出土金框）
          VFX.drawCardAura(ctx, 552, 26, 226, 444, 24, '#F59E0B', allDugGlow > 0.1, elapsed);
          api.draw.roundRect(ctx, 552, 26, 226, 444, 24, '#FFFFFF', '#D97706', 4);
          VFX.drawCardTopSheen(ctx, 552, 26, 226, 444, 24);
          api.draw.text(ctx, '🦴 考古收藏箱', 665, 62, 22, '#92400E');
          activeParts.forEach((p, idx) => {
            const py = 102 + idx * 70;
            api.draw.roundRect(ctx, 570, py, 190, 56, 14, p.dug ? '#FEF9C3' : '#F1F5F9', p.dug ? '#F59E0B' : '#CBD5E1', 3);
            api.draw.text(ctx, `${p.dug ? '🦴 ' : '❓ '}${p.name}`, 665, py + 28, 17, p.dug ? '#92400E' : '#64748B');
            if (p.dug) {
              VFX.drawSparkle(ctx, 748, py + 14, 6, '#FACC15', 0.9, elapsed * 3 + idx);
            }
          });

          // 刷子揮動沙金尾跡與可愛小刷子游標
          if (brushSwish.length > 1) {
            ctx.save();
            ctx.lineCap = 'round';
            for (let i = 1; i < brushSwish.length; i++) {
              const a = Math.max(0, 1 - brushSwish[i].age / 0.2) * 0.45;
              ctx.strokeStyle = `rgba(254, 240, 138, ${a.toFixed(2)})`;
              ctx.lineWidth = Math.max(1.5, 9 * (i / brushSwish.length));
              ctx.beginPath();
              ctx.moveTo(brushSwish[i - 1].x, brushSwish[i - 1].y);
              ctx.lineTo(brushSwish[i].x, brushSwish[i].y);
              ctx.stroke();
            }
            ctx.restore();
          }
          api.draw.emoji(ctx, '🖌️', api.pointer.x + 14, api.pointer.y - 14, 38, Math.sin(elapsed * 14) * 0.25);
        } else {
          // 第二階段 & 復活慶祝：自然博物館展廳（雙側交叉聚光燈與飄浮金塵）
          api.draw.bg(ctx, 'night', elapsed);

          ctx.save();
          // 左右交錯博物館體積聚光燈束
          const beamL = ctx.createLinearGradient(240, 0, 420, 360);
          beamL.addColorStop(0, 'rgba(254,240,138,0.28)');
          beamL.addColorStop(1, 'rgba(254,240,138,0.02)');
          ctx.fillStyle = beamL;
          ctx.beginPath();
          ctx.moveTo(190, 0); ctx.lineTo(340, 0); ctx.lineTo(580, 355); ctx.lineTo(135, 355);
          ctx.closePath();
          ctx.fill();

          const beamR = ctx.createLinearGradient(560, 0, 380, 360);
          beamR.addColorStop(0, 'rgba(186,230,253,0.22)');
          beamR.addColorStop(1, 'rgba(186,230,253,0.02)');
          ctx.fillStyle = beamR;
          ctx.beginPath();
          ctx.moveTo(460, 0); ctx.lineTo(610, 0); ctx.lineTo(665, 355); ctx.lineTo(220, 355);
          ctx.closePath();
          ctx.fill();

          // 博物館空中飄浮金色微塵
          for (let mi = 0; mi < 12; mi++) {
            const mx = 160 + ((mi * 57 + elapsed * 12) % 480);
            const my = 75 + ((mi * 41 + Math.sin(elapsed * 1.4 + mi) * 24) % 240);
            const ma = 0.25 + 0.45 * Math.abs(Math.sin(elapsed * 2.5 + mi));
            VFX.drawSparkle(ctx, mx, my, 3.5 + (mi % 2), '#FEF08A', ma, elapsed);
          }
          ctx.restore();

          api.draw.roundRect(ctx, 150, 326, 500, 26, 12, '#B91C1C', '#FACC15', 3);
          VFX.drawCardTopSheen(ctx, 150, 326, 500, 26, 12);

          if (phase === 'ASSEMBLE') {
            api.draw.roundRect(ctx, 180, 16, 440, 46, 22, 'rgba(255,255,255,0.94)', '#FACC15', 4);
            VFX.drawCardTopSheen(ctx, 180, 16, 440, 46, 22);
            api.draw.text(ctx, `🏛️ 第二階段：把化石拼回「${dino.name}」發光骨架！`, 400, 40, 19, '#0F172A');

            // 骨架連接脊椎虛線與各部位輪廓
            ctx.save();
            ctx.setLineDash([8, 6]);
            ctx.lineDashOffset = -elapsed * 14;
            ctx.strokeStyle = 'rgba(250,204,21,0.62)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(245, 220);
            ctx.quadraticCurveTo(395, 185, 525, 155);
            ctx.stroke();
            ctx.restore();

            activeParts.forEach(p => {
              if (p.assembled) {
                drawBonePart(ctx, p.kind, p.slotX, p.slotY, 1.15, false);
              } else {
                const gr = Math.max(18, 42 + Math.sin(elapsed * 5) * 4);
                const sg = ctx.createRadialGradient(p.slotX, p.slotY, 4, p.slotX, p.slotY, gr);
                sg.addColorStop(0, 'rgba(254, 240, 138, 0.28)');
                sg.addColorStop(1, 'rgba(254, 240, 138, 0)');
                ctx.save();
                ctx.fillStyle = sg;
                ctx.beginPath();
                ctx.arc(p.slotX, p.slotY, gr, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
                drawBonePart(ctx, p.kind, p.slotX, p.slotY, 1.15, true);
                api.draw.text(ctx, p.name, p.slotX, p.slotY + 34, 13, '#FEF08A');
              }
            });

            sacredRays.forEach(ray => drawSacredRayBurst(ctx, ray, elapsed));
            VFX.drawRipples(ctx, digRipples);
            VFX.drawParticles(ctx, digDust);

            // 下方骨頭托盤
            api.draw.roundRect(ctx, 36, 368, api.W - 72, 114, 22, 'rgba(255,255,255,0.95)', '#38BDF8', 4);
            VFX.drawCardTopSheen(ctx, 36, 368, api.W - 72, 114, 22);
            activeParts.forEach(p => {
              if (p.assembled) return;
              if (selectedPart === p && draggingPart !== p) {
                api.draw.roundRect(ctx, p.x - 48, p.y - 38, 96, 80, 16, '#FEF9C3', '#F59E0B', 3);
              }
              drawBonePart(ctx, p.kind, p.x, p.y - 6, 0.92, false);
              api.draw.text(ctx, p.name, p.x, p.y + 34, 14, '#1E293B');
            });
          } else if (phase === 'ROAR') {
            // 壓軸復活怒吼歡呼演出（神聖金光放射光束＋超可愛手繪彩色卡通恐龍＋五彩紙花）！
            const shakeX = Math.sin(elapsed * 24) * 4;
            const bounceY = -Math.abs(Math.sin(elapsed * 7.5)) * 20;

            // 旋轉神聖金光慶祝光芒背光
            ctx.save();
            ctx.translate(400, 232);
            ctx.rotate(elapsed * 0.45);
            for (let ri = 0; ri < 14; ri++) {
              const a = (ri / 14) * Math.PI * 2;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.lineTo(Math.cos(a - 0.08) * 280, Math.sin(a - 0.08) * 280);
              ctx.lineTo(Math.cos(a + 0.08) * 280, Math.sin(a + 0.08) * 280);
              ctx.closePath();
              ctx.fillStyle = ri % 2 === 0 ? 'rgba(254, 240, 138, 0.16)' : 'rgba(250, 204, 21, 0.10)';
              ctx.fill();
            }
            ctx.restore();

            // 震天歡呼音波光環
            for (let ring = 0; ring < 3; ring++) {
              const rad = Math.max(4, ((roarTimer * 180 + ring * 65) % 220) + 40);
              ctx.save();
              ctx.beginPath();
              ctx.arc(400, 220, rad, 0, Math.PI * 2);
              ctx.strokeStyle = `rgba(250,204,21,${Math.max(0, 1 - rad / 260).toFixed(2)})`;
              ctx.lineWidth = 5;
              ctx.stroke();
              ctx.restore();
            }

            // 漫天繽紛慶祝紙花
            const confettiCols = ['#EF4444', '#FACC15', '#38BDF8', '#4ADE80', '#F472B6', '#A855F7'];
            for (let ci = 0; ci < 24; ci++) {
              const cx = 80 + ((ci * 73 + elapsed * 35 * (ci % 2 === 0 ? 1 : -1) + 6400) % 640);
              const cy = ((ci * 59 + roarTimer * 140) % 340) + 40;
              ctx.save();
              ctx.translate(cx, cy);
              ctx.rotate(elapsed * 4 + ci);
              ctx.fillStyle = confettiCols[ci % confettiCols.length];
              ctx.fillRect(-6, -3.5, 12, 7);
              ctx.restore();
            }

            sacredRays.forEach(ray => drawSacredRayBurst(ctx, ray, elapsed));
            VFX.drawParticles(ctx, digDust);

            api.draw.roundRect(ctx, 145, 16, 510, 52, 24, '#FEF08A', '#EA580C', 5);
            VFX.drawCardTopSheen(ctx, 145, 16, 510, 52, 24);
            api.draw.text(ctx, `🎉 吼～～嗚！「${dino.name}」復活歡呼啦！`, 400, 42, 24, '#9A3412');

            // 舞台投影與超萌手繪彩色卡通恐龍本尊！
            ctx.fillStyle = 'rgba(0,0,0,0.28)';
            ctx.beginPath();
            ctx.ellipse(400 + shakeX, 326, 78, 12, 0, 0, Math.PI * 2);
            ctx.fill();
            drawCuteCartoonDino(ctx, dino.id, 405 + shakeX, 248 + bounceY, elapsed);

            api.draw.roundRect(ctx, 64, 382, 672, 74, 22, 'rgba(255,255,255,0.96)', dino.color, 4);
            VFX.drawCardTopSheen(ctx, 64, 382, 672, 74, 22);
            api.draw.text(ctx, dino.roarText, 400, 419, 18, '#0F172A');
          }
        }
      });
    }
  });

})();
