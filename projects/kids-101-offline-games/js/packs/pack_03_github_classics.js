/**
 * 第 3 包：🌟 GitHub 開源經典殿堂級遊戲兒童友善美化版 (Games 021 - 030)
 * 收錄全球破萬星開源經典玩法，以 3A 遊戲手遊質感全面打磨圓潤粉彩視覺、果凍彈性物理、護盾容錯機制與繁體中文語音引導！
 */
(function () {
  // ===========================================================================
  // Pack 03 共用 3A 特效與安全防護工具箱（零 NaN、零負半徑、全防護增強 API）
  // ===========================================================================
  const PENTA_MIDI = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];

  function safeR(r) {
    return Math.max(0.5, Number.isFinite(r) ? r : 0.5);
  }

  function clampDt(dt) {
    return Math.max(0.001, Math.min(0.05, Number.isFinite(dt) ? dt : 0.016));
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

  function safeIntensity(level) {
    if (typeof window !== 'undefined' && window.KidsAudio && typeof window.KidsAudio.setIntensity === 'function') {
      window.KidsAudio.setIntensity(Math.max(0, Math.min(1, Number(level) || 0)));
    }
  }

  function playPenta(api, stepIdx, dur, wave) {
    if (!api || typeof api.note !== 'function') return;
    const idx = Math.max(0, Math.min(PENTA_MIDI.length - 1, Math.floor(stepIdx || 0)));
    api.note(PENTA_MIDI[idx], dur || 0.22, wave || 'triangle');
  }

  function drawShockwave(ctx, x, y, radius, alpha, color, lineWidth) {
    if (!(alpha > 0.01)) return;
    const r = safeR(radius);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.strokeStyle = color || '#FFFFFF';
    ctx.lineWidth = Math.max(1, lineWidth || 4);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.45));
    ctx.lineWidth = Math.max(1.5, (lineWidth || 4) * 2.2);
    ctx.beginPath();
    ctx.arc(x, y, safeR(r * 0.94), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawSparkle4(ctx, x, y, radius, color, alpha, rot) {
    if (!(alpha > 0.01)) return;
    const r = safeR(radius);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.fillStyle = color || '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.28, -r * 0.28);
    ctx.lineTo(r, 0);
    ctx.lineTo(r * 0.28, r * 0.28);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.28, r * 0.28);
    ctx.lineTo(-r, 0);
    ctx.lineTo(-r * 0.28, -r * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ===========================================================================
  // 021 數字合體 2048 萌寵版 (GitHub 2048 經典 — 王牌代表作)
  // ===========================================================================
  registerGame({
    id: 'g021',
    num: 21,
    title: '數字合體 2048 萌寵版',
    category: 'github',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'GitHub 2048 經典',
    icon: '🔢',
    bgmTrack: 7,
    controlsHint: '方向鍵、滑鼠滑動或點擊方向鈕合體方塊',
    rulesText: '滑動方塊讓一樣的動物數字撞在一起合體升級，合出目標萌寵就過關！',
    setup(api) {
      const PET_TILES = {
        2: { emoji: '🐣', name: '小黃雞', bg: '#FEF9C3', bg2: '#FDE047', fg: '#854D0E', border: '#FACC15', glow: '#FEF08A', tier: 0 },
        4: { emoji: '🐰', name: '白兔兔', bg: '#FCE7F3', bg2: '#F9A8D4', fg: '#9D174D', border: '#F472B6', glow: '#FBCFE8', tier: 1 },
        8: { emoji: '🐱', name: '小花貓', bg: '#FFEDD5', bg2: '#FDBA74', fg: '#9A3412', border: '#FB923C', glow: '#FED7AA', tier: 2 },
        16: { emoji: '🐶', name: '小柴犬', bg: '#FEE2E2', bg2: '#FCA5A5', fg: '#991B1B', border: '#F87171', glow: '#FECACA', tier: 3 },
        32: { emoji: '🐼', name: '大貓熊', bg: '#DCFCE7', bg2: '#86EFAC', fg: '#166534', border: '#4ADE80', glow: '#BBF7D0', tier: 4 },
        64: { emoji: '🦁', name: '小獅王', bg: '#FEF08A', bg2: '#FACC15', fg: '#854D0E', border: '#EAB308', glow: '#FDE047', tier: 5 },
        128: { emoji: '🐘', name: '長鼻象', bg: '#E0F2FE', bg2: '#7DD3FC', fg: '#075985', border: '#38BDF8', glow: '#BAE6FD', tier: 6 },
        256: { emoji: '🦄', name: '獨角獸', bg: '#F3E8FF', bg2: '#D8B4FE', fg: '#6B21A8', border: '#C084FC', glow: '#E9D5FF', tier: 7 },
        512: { emoji: '🐉', name: '飛天龍', bg: '#D1FAE5', bg2: '#6EE7B7', fg: '#065F46', border: '#10B981', glow: '#A7F3D0', tier: 8 },
        1024: { emoji: '👑', name: '黃金冠', bg: '#FDE68A', bg2: '#F59E0B', fg: '#78350F', border: '#F59E0B', glow: '#FCD34D', tier: 9 },
        2048: { emoji: '🌟', name: '閃亮星王', bg: '#FEF08A', bg2: '#F59E0B', fg: '#713F12', border: '#FFFFFF', glow: '#FDE047', tier: 10 }
      };

      const LEVEL_GOALS = [32, 64, 128, 256, 256, 512, 512, 1024, 1024, 2048];
      const lv = api.level;
      const goalVal = LEVEL_GOALS[Math.min(LEVEL_GOALS.length - 1, lv - 1)];
      const goalInfo = PET_TILES[goalVal] || PET_TILES[2048];

      api.enableDPad('udlr');

      const SIZE = 4;
      const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
      const spawnGrid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
      const squashGrid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
      const squashAxisGrid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0)); // 0:橫向撞擊 1:縱向撞擊

      let score = 0;
      let bestTile = 2;
      let magicWands = 2;
      let won = false;
      let dragStart = null;

      // 滑順移動插值與特效狀態
      let slideAnims = [];
      let slideProgress = 1;
      const SLIDE_DUR = 0.125;
      let pendingMergeCells = new Set();
      let pendingSpawnCell = null;
      let mergeCombo = 0;
      let mergeComboTimer = 0;
      let comboBannerTimer = 0;
      let wandSweep = 0;
      let boardTiltX = 0;
      let boardTiltY = 0;
      const btnPulse = { up: 0, down: 0, left: 0, right: 0, wand: 0 };
      const shockwaves = [];
      const sparkles = [];
      const bgDust = Array.from({ length: 18 }, (_, i) => ({
        x: ((i * 73 + 40) % 860) - 30,
        y: (i * 59 + 30) % 480,
        r: 2 + (i % 3) * 1.4,
        spd: 8 + (i % 4) * 5,
        phase: i * 1.1,
        color: ['#F472B6', '#FACC15', '#38BDF8', '#C084FC', '#4ADE80'][i % 5]
      }));

      const boardX = 248;
      const boardY = 62;
      const boardSize = 376;
      const gap = 10;
      const cellSize = (boardSize - gap * (SIZE + 1)) / SIZE;

      function cellCenter(r, c) {
        return {
          x: boardX + gap + c * (cellSize + gap) + cellSize / 2,
          y: boardY + gap + r * (cellSize + gap) + cellSize / 2
        };
      }

      function getTileMeta(val) {
        return PET_TILES[val] || { emoji: '🌟', name: '超級萌寵', bg: '#FEF08A', bg2: '#F59E0B', fg: '#713F12', border: '#FFFFFF', glow: '#FDE047', tier: 10 };
      }

      function addShockwave(x, y, maxR, color, lw) {
        shockwaves.push({ x, y, r: 10, maxR: Math.max(24, maxR), life: 0.42, maxLife: 0.42, color, lw: lw || 4 });
        if (shockwaves.length > 24) shockwaves.shift();
      }

      function addBurstSparkles(x, y, color, count) {
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
          const spd = 65 + Math.random() * 145;
          const life = 0.35 + Math.random() * 0.32;
          sparkles.push({
            x, y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 24,
            r: 4 + Math.random() * 5.5,
            rot: Math.random() * Math.PI,
            vrot: (Math.random() - 0.5) * 9,
            color: i % 3 === 0 ? '#FFFFFF' : color,
            life,
            maxLife: life
          });
        }
        if (sparkles.length > 90) sparkles.splice(0, sparkles.length - 90);
      }

      function spawnRandomTile(forcedVal, delayVisual) {
        const empties = [];
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            if (grid[r][c] === 0) empties.push([r, c]);
          }
        }
        if (!empties.length) return false;
        const [r, c] = empties[Math.floor(Math.random() * empties.length)];
        const v = forcedVal || (Math.random() < 0.82 ? 2 : 4);
        grid[r][c] = v;
        if (delayVisual) {
          pendingSpawnCell = { r, c };
        } else {
          spawnGrid[r][c] = 1;
        }
        if (v > bestTile) bestTile = v;
        return true;
      }

      // 高關卡貼心贈送起始高階萌寵，讓孩子循序漸進充滿成就感
      if (lv >= 8) {
        spawnRandomTile(128, false);
        spawnRandomTile(64, false);
      } else if (lv >= 6) {
        spawnRandomTile(64, false);
        spawnRandomTile(32, false);
      } else if (lv >= 4) {
        spawnRandomTile(16, false);
      }
      spawnRandomTile(2, false);
      spawnRandomTile(lv >= 2 ? 4 : 2, false);

      function updateHUD() {
        api.setScore(score, `目標 ${goalVal}${goalInfo.emoji}`);
        safeIntensity(Math.min(1, Math.log2(Math.max(2, bestTile)) / Math.log2(Math.max(4, goalVal))));
      }

      function hasMovesLeft() {
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            if (grid[r][c] === 0) return true;
            if (r + 1 < SIZE && grid[r][c] === grid[r + 1][c]) return true;
            if (c + 1 < SIZE && grid[r][c] === grid[r][c + 1]) return true;
          }
        }
        return false;
      }

      function settlePendingSlide() {
        if (slideProgress >= 1 && !pendingSpawnCell && pendingMergeCells.size === 0) return;
        slideProgress = 1;
        slideAnims = [];
        if (pendingSpawnCell) {
          spawnGrid[pendingSpawnCell.r][pendingSpawnCell.c] = 1;
          pendingSpawnCell = null;
        }
        pendingMergeCells.clear();
      }

      function useMagicWand() {
        if (won || magicWands <= 0) return;
        settlePendingSlide();
        btnPulse.wand = 1;
        let cleared = 0;
        const clearedPos = [];
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            if (grid[r][c] === 2 || grid[r][c] === 4) {
              grid[r][c] = 0;
              cleared++;
              clearedPos.push(cellCenter(r, c));
            }
          }
        }
        if (cleared === 0) {
          let minR = -1, minC = -1, minV = Infinity;
          for (let r = 0; r < SIZE; r++) {
            for (let c = 0; c < SIZE; c++) {
              if (grid[r][c] > 0 && grid[r][c] < minV) {
                minV = grid[r][c];
                minR = r;
                minC = c;
              }
            }
          }
          if (minR >= 0) {
            grid[minR][minC] = 0;
            cleared = 1;
            clearedPos.push(cellCenter(minR, minC));
          }
        }
        if (cleared > 0) {
          let nonZero = 0;
          for (let r = 0; r < SIZE; r++) {
            for (let c = 0; c < SIZE; c++) if (grid[r][c] > 0) nonZero++;
          }
          if (nonZero === 0) spawnRandomTile(4, false);
          magicWands--;
          wandSweep = 1;
          api.sfx('magic');
          safeShake(api, 3.2);
          safeFlash(api, '#E9D5FF', 0.22);
          clearedPos.forEach(pt => {
            addShockwave(pt.x, pt.y, 58, '#C084FC', 4);
            addBurstSparkles(pt.x, pt.y, '#C084FC', 8);
          });
          api.particles(boardX + boardSize / 2, boardY + boardSize / 2, '#A855F7', 24);
          api.popupText(boardX + boardSize / 2, boardY + 40, '✨ 魔法清出空位囉！', '#7E22CE');
          api.speak('魔法棒幫忙把小方塊清乾淨囉！');
        }
      }

      // 帶來源索引追蹤的滑動合併演算，實現真實滑順插值！
      function slideLineTracked(line) {
        const items = [];
        for (let idx = 0; idx < line.length; idx++) {
          if (line[idx] !== 0) items.push({ val: line[idx], from: idx });
        }
        const out = [];
        const moves = [];
        const mergedIndices = [];
        let gained = 0;
        let maxMerged = 0;

        for (let i = 0; i < items.length; i++) {
          const toIdx = out.length;
          if (i + 1 < items.length && items[i].val === items[i + 1].val) {
            const nv = items[i].val * 2;
            out.push(nv);
            mergedIndices.push(toIdx);
            moves.push({ from: items[i].from, to: toIdx, val: items[i].val, merged: true });
            moves.push({ from: items[i + 1].from, to: toIdx, val: items[i + 1].val, merged: true });
            gained += nv;
            if (nv > maxMerged) maxMerged = nv;
            i++;
          } else {
            out.push(items[i].val);
            moves.push({ from: items[i].from, to: toIdx, val: items[i].val, merged: false });
          }
        }
        while (out.length < SIZE) out.push(0);
        return { out, moves, mergedIndices, gained, maxMerged };
      }

      function mapIdxToRC(dir, i, j) {
        if (dir === 'left') return [i, j];
        if (dir === 'right') return [i, SIZE - 1 - j];
        if (dir === 'up') return [j, i];
        return [SIZE - 1 - j, i];
      }

      function move(dir) {
        if (won) return;
        settlePendingSlide();
        if (btnPulse[dir] !== undefined) btnPulse[dir] = 1;

        let moved = false;
        let totalGain = 0;
        let highestMerge = 0;
        let mergesThisTurn = 0;
        const nextAnims = [];
        const axis = (dir === 'up' || dir === 'down') ? 1 : 0;

        for (let i = 0; i < SIZE; i++) {
          const line = [];
          for (let j = 0; j < SIZE; j++) {
            const [r, c] = mapIdxToRC(dir, i, j);
            line.push(grid[r][c]);
          }

          const res = slideLineTracked(line);
          totalGain += res.gained;
          if (res.maxMerged > highestMerge) highestMerge = res.maxMerged;

          res.moves.forEach(m => {
            const [fr, fc] = mapIdxToRC(dir, i, m.from);
            const [tr, tc] = mapIdxToRC(dir, i, m.to);
            if (fr !== tr || fc !== tc || m.merged) {
              nextAnims.push({ fr, fc, tr, tc, val: m.val, merged: m.merged });
            }
          });

          for (let j = 0; j < SIZE; j++) {
            const [r, c] = mapIdxToRC(dir, i, j);
            if (grid[r][c] !== res.out[j]) moved = true;
            grid[r][c] = res.out[j];
            if (res.mergedIndices.includes(j)) {
              mergesThisTurn++;
              pendingMergeCells.add(`${r}_${c}`);
              squashGrid[r][c] = 1;
              squashAxisGrid[r][c] = axis;
              const pt = cellCenter(r, c);
              const meta = getTileMeta(res.out[j]);
              const waveR = res.out[j] >= 128 ? 92 : (res.out[j] >= 32 ? 72 : 54);
              addShockwave(pt.x, pt.y, waveR, meta.border, res.out[j] >= 64 ? 5.5 : 3.5);
              addBurstSparkles(pt.x, pt.y, meta.border, res.out[j] >= 64 ? 12 : 7);
              api.particles(pt.x, pt.y, [meta.border, '#FFFFFF', '#FACC15'], res.out[j] >= 64 ? 18 : 12);
            }
          }
        }

        if (!moved) {
          // 推不動時的可愛棋盤輕震提示
          boardTiltX = dir === 'left' ? -5 : (dir === 'right' ? 5 : 0);
          boardTiltY = dir === 'up' ? -5 : (dir === 'down' ? 5 : 0);
          api.sfx('hover');
          return;
        }

        // 啟動滑動動畫與微傾向推力
        slideAnims = nextAnims;
        slideProgress = 0;
        boardTiltX = dir === 'left' ? -4 : (dir === 'right' ? 4 : 0);
        boardTiltY = dir === 'up' ? -4 : (dir === 'down' ? 4 : 0);

        score += totalGain;
        if (highestMerge > 0) {
          mergeCombo = mergeComboTimer > 0 ? Math.min(12, mergeCombo + mergesThisTurn) : mergesThisTurn;
          mergeComboTimer = 2.6;
          if (mergeCombo >= 2) comboBannerTimer = 1.4;

          const tier = Math.max(0, Math.round(Math.log2(highestMerge)) - 1);
          playPenta(api, tier + Math.min(3, mergeCombo - 1), 0.24, 'triangle');
          if (highestMerge >= 64) {
            playPenta(api, tier + 2, 0.32, 'sine');
            safeShake(api, highestMerge >= 256 ? 5 : 3.2);
            safeHitstop(api, highestMerge >= 256 ? 0.045 : 0.028);
            safeFlash(api, getTileMeta(highestMerge).glow, highestMerge >= 256 ? 0.24 : 0.14);
          } else {
            safeShake(api, 1.8);
          }
          api.sfx('pop');

          if (highestMerge > bestTile) {
            bestTile = highestMerge;
            const meta = getTileMeta(highestMerge);
            api.popupText(boardX + boardSize / 2, boardY + 30, `✨ 新登場：${highestMerge} ${meta.emoji}${meta.name}！`, '#EA580C');
            if (highestMerge < goalVal) {
              api.speak(`合出 ${highestMerge} ${meta.name}囉！`);
            }
          }
        } else {
          api.sfx('click');
        }

        spawnRandomTile(null, true);
        updateHUD();

        // 檢查是否達成過關目標
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            if (grid[r][c] >= goalVal) {
              won = true;
              const meta = getTileMeta(goalVal);
              const pt = cellCenter(r, c);
              addShockwave(pt.x, pt.y, 160, '#FACC15', 7);
              addBurstSparkles(pt.x, pt.y, '#FACC15', 22);
              safeShake(api, 5.5);
              safeFlash(api, '#FEF08A', 0.32);
              api.sfx('magic');
              api.setTimeout(() => {
                api.winLevel(3, score + goalVal * 2, `太厲害了！成功合出 ${goalVal} ${meta.name}！`);
              }, 460);
              return;
            }
          }
        }

        if (!hasMovesLeft()) {
          if (magicWands > 0) {
            useMagicWand();
          } else {
            api.setTimeout(() => {
              api.loseLevel('格子塞滿囉！再挑戰一次把相同的動物合體升級吧！');
            }, 450);
          }
        }
      }

      updateHUD();
      api.setPrompt(`滑動方塊把相同動物合體，這關只要合出「${goalVal} ${goalInfo.name}${goalInfo.emoji}」就過關！`, true);

      // 註冊魔法按鈕與棋盤旁輔助方向鈕熱區
      api.clearHotspots();
      api.addHotspot('wand_btn', 20, 326, 212, 58, '魔法整理棒，幫忙清出空位', () => useMagicWand(), false);
      api.addHotspot('btn_up', 666, 200, 74, 56, '往上滑動', () => move('up'), false);
      api.addHotspot('btn_down', 666, 336, 74, 56, '往下滑動', () => move('down'), false);
      api.addHotspot('btn_left', 636, 268, 64, 56, '往左滑動', () => move('left'), false);
      api.addHotspot('btn_right', 708, 268, 64, 56, '往右滑動', () => move('right'), false);

      function isOnControlButtons(x, y) {
        if (x >= 20 && x <= 232 && y >= 326 && y <= 384) return true;
        if (x >= 632 && x <= 776 && y >= 196 && y <= 396) return true;
        return false;
      }

      api.onKeyDown((key) => {
        if (key === 'ArrowLeft' || key === 'a' || key === 'A') move('left');
        else if (key === 'ArrowRight' || key === 'd' || key === 'D') move('right');
        else if (key === 'ArrowUp' || key === 'w' || key === 'W') move('up');
        else if (key === 'ArrowDown' || key === 's' || key === 'S') move('down');
      });

      api.onPointerDown((x, y) => {
        if (!isOnControlButtons(x, y)) {
          dragStart = { x, y };
        } else {
          dragStart = null;
        }
      });

      api.onPointerUp((x, y) => {
        if (!dragStart) return;
        const dx = x - dragStart.x;
        const dy = y - dragStart.y;
        dragStart = null;
        if (Math.hypot(dx, dy) < 15) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          move(dx > 0 ? 'right' : 'left');
        } else {
          move(dy > 0 ? 'down' : 'up');
        }
      });

      api.onUpdate((rawDt) => {
        const dt = clampDt(rawDt);

        if (slideProgress < 1) {
          slideProgress = Math.min(1, slideProgress + dt / SLIDE_DUR);
          if (slideProgress >= 1) {
            settlePendingSlide();
          }
        }

        if (mergeComboTimer > 0) {
          mergeComboTimer = Math.max(0, mergeComboTimer - dt);
          if (mergeComboTimer <= 0) mergeCombo = 0;
        }
        if (comboBannerTimer > 0) comboBannerTimer = Math.max(0, comboBannerTimer - dt);
        if (wandSweep > 0) wandSweep = Math.max(0, wandSweep - dt * 2.4);

        boardTiltX *= Math.exp(-16 * dt);
        boardTiltY *= Math.exp(-16 * dt);
        Object.keys(btnPulse).forEach(k => {
          if (btnPulse[k] > 0) btnPulse[k] = Math.max(0, btnPulse[k] - dt * 5.5);
        });

        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            if (spawnGrid[r][c] > 0) spawnGrid[r][c] = Math.max(0, spawnGrid[r][c] - dt * 4.6);
            if (squashGrid[r][c] > 0) squashGrid[r][c] = Math.max(0, squashGrid[r][c] - dt * 3.1);
          }
        }

        for (let i = shockwaves.length - 1; i >= 0; i--) {
          const sw = shockwaves[i];
          sw.life -= dt;
          if (sw.life <= 0) { shockwaves.splice(i, 1); continue; }
          const p = 1 - sw.life / sw.maxLife;
          sw.r = 10 + (sw.maxR - 10) * (1 - Math.pow(1 - p, 2.4));
        }

        for (let i = sparkles.length - 1; i >= 0; i--) {
          const sp = sparkles[i];
          sp.life -= dt;
          if (sp.life <= 0) { sparkles.splice(i, 1); continue; }
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vy += 180 * dt;
          sp.rot += sp.vrot * dt;
        }

        bgDust.forEach(d => {
          d.y -= d.spd * dt;
          if (d.y < -15) {
            d.y = api.H + 15;
            d.x = ((d.x + 123) % 860) - 30;
          }
        });
      });

      function drawStarWandIcon(ctx, cx, cy, scale) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scale || 1, scale || 1);
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-10, 10);
        ctx.lineTo(4, -4);
        ctx.stroke();
        api.draw.star(ctx, 7, -7, 9, 4.2, 5, '#FACC15', '#FFFFFF');
        ctx.restore();
      }

      function drawPetTile(ctx, cx, cy, val, sx, sy, elapsed, phaseSeed) {
        const meta = getTileMeta(val);
        const half = cellSize / 2;
        const tier = meta.tier || 0;

        ctx.save();
        ctx.translate(cx, cy);

        // 高階數字發光呼吸光環（64 以上發光，256 以上雙層彩光，1024 以上黃金神聖光輪）
        if (val >= 64) {
          const pulse = 0.55 + 0.45 * Math.sin(elapsed * 4.5 + phaseSeed);
          const haloR = safeR(half * (val >= 256 ? 1.28 : 1.15) + pulse * 5);
          const halo = ctx.createRadialGradient(0, 0, safeR(half * 0.4), 0, 0, haloR);
          halo.addColorStop(0, meta.glow);
          halo.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.save();
          ctx.globalAlpha = val >= 256 ? 0.55 + pulse * 0.25 : 0.35 + pulse * 0.2;
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, 0, haloR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.scale(Math.max(0.68, sx), Math.max(0.68, sy));

        // 立體底部陰影與漸層果凍主體
        api.draw.roundRect(ctx, -half, -half + 4.5, cellSize, cellSize, 16, 'rgba(0,0,0,0.16)');
        const tileGrad = ctx.createLinearGradient(0, -half, 0, half);
        tileGrad.addColorStop(0, meta.bg);
        tileGrad.addColorStop(1, meta.bg2 || meta.bg);
        api.draw.roundRect(ctx, -half, -half, cellSize, cellSize, 16, tileGrad, meta.border, val >= 256 ? 4 : 3.2);

        // 頂部晶瑩果凍高光亮條與亮點
        api.draw.roundRect(ctx, -half + 6, -half + 4, cellSize - 12, 16, 8, 'rgba(255,255,255,0.58)');
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(-half + 13, -half + 10, 2.4, 0, Math.PI * 2);
        ctx.fill();

        // 萌寵表情活潑進化動態（數字越大越開心、越有光環！）
        let petBob = 0;
        let petTilt = 0;
        if (tier >= 6) {
          petBob = -Math.abs(Math.sin(elapsed * 5.2 + phaseSeed)) * 4.2;
          petTilt = Math.sin(elapsed * 4.5 + phaseSeed) * 0.1;
        } else if (tier >= 3) {
          petBob = Math.sin(elapsed * 4.2 + phaseSeed) * 2.2;
          petTilt = Math.sin(elapsed * 3 + phaseSeed) * 0.06;
        } else {
          petBob = Math.sin(elapsed * 2.6 + phaseSeed) * 1.1;
        }

        // 高階萌寵背後開心放射光圈與環繞星塵
        if (val >= 128) {
          const orbitAng = elapsed * 2.4 + phaseSeed;
          for (let k = 0; k < (val >= 512 ? 3 : 2); k++) {
            const a = orbitAng + (k * Math.PI * 2) / (val >= 512 ? 3 : 2);
            drawSparkle4(ctx, Math.cos(a) * 28, -12 + Math.sin(a) * 14, val >= 512 ? 5.5 : 4.2, '#FFFFFF', 0.85, elapsed * 3);
          }
        }

        // 傳奇 1024 / 2048 加上小皇冠微光飾環
        if (val >= 1024) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255,255,255,0.8)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(0, -13 + petBob, 23, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(0, -13 + petBob);
        if (petTilt) ctx.rotate(petTilt);
        api.draw.emoji(ctx, meta.emoji, 0, 0, val >= 512 ? 38 : 35);
        // 進化愉悅粉紅小腮紅微光（中階以上加倍開心！）
        if (tier >= 3) {
          ctx.fillStyle = 'rgba(251,113,133,0.42)';
          ctx.beginPath();
          ctx.ellipse(-15, 7, 4.5, 2.4, 0, 0, Math.PI * 2);
          ctx.ellipse(15, 7, 4.5, 2.4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // 數字清晰外框字體
        api.draw.text(
          ctx,
          String(val),
          0,
          23,
          val >= 1024 ? 19 : 22,
          meta.fg,
          'center',
          'rgba(255,255,255,0.85)',
          3
        );
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'candy', elapsed);

        // 環境飄浮糖果光塵
        bgDust.forEach(d => {
          const alpha = 0.22 + 0.3 * Math.abs(Math.sin(elapsed * 2 + d.phase));
          drawSparkle4(ctx, d.x + Math.sin(elapsed + d.phase) * 10, d.y, d.r * 1.9, d.color, alpha, elapsed * 0.8);
        });

        // 左側目標卡片
        api.draw.roundRect(ctx, 20, 64, 212, 242, 24, 'rgba(255,255,255,0.95)', '#F472B6', 4);
        api.draw.text(ctx, '🎯 本關過關目標', 126, 95, 20, '#BE185D');
        const goalPulse = 1 + Math.sin(elapsed * 3.6) * 0.035;
        ctx.save();
        ctx.translate(126, 176);
        ctx.scale(goalPulse, goalPulse);
        const gHalo = ctx.createRadialGradient(0, 0, 12, 0, 0, 68);
        gHalo.addColorStop(0, goalInfo.glow || '#FDE047');
        gHalo.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gHalo;
        ctx.beginPath();
        ctx.arc(0, 0, 68, 0, Math.PI * 2);
        ctx.fill();
        api.draw.roundRect(ctx, -58, -58, 116, 116, 22, goalInfo.bg, goalInfo.border, 4);
        api.draw.roundRect(ctx, -50, -52, 100, 22, 10, 'rgba(255,255,255,0.58)');
        api.draw.emoji(ctx, goalInfo.emoji, 0, -18 + Math.sin(elapsed * 4) * 2.5, 50);
        api.draw.text(ctx, String(goalVal), 0, 32, 28, goalInfo.fg, 'center', 'rgba(255,255,255,0.8)', 3);
        ctx.restore();
        api.draw.text(ctx, goalInfo.name, 126, 256, 21, '#334155');
        api.draw.text(ctx, `目前最高：${bestTile}${getTileMeta(bestTile).emoji}`, 126, 286, 16, '#64748B');

        // 星光魔法棒膠囊按鈕（附按壓縮放回饋）
        const wScale = 1 - btnPulse.wand * 0.06;
        ctx.save();
        ctx.translate(126, 355);
        ctx.scale(wScale, wScale);
        api.draw.pillButton(
          ctx, -106, -29, 212, 58,
          '',
          magicWands > 0 ? '#A855F7' : '#94A3B8',
          '#FFFFFF',
          btnPulse.wand > 0.2
        );
        drawStarWandIcon(ctx, -80, 0, 1.05 + Math.sin(elapsed * 4) * 0.06);
        api.draw.text(ctx, `魔法空位 (${magicWands})`, 10, 1, 20, '#FFFFFF', 'center', 'rgba(0,0,0,0.28)', 3.5);
        ctx.restore();
        api.draw.text(ctx, '全畫面滑動或點按鈕合體', 126, 414, 15, '#475569');

        // 連擊火花徽章（位於棋盤正上方空白區，零重疊）
        if (comboBannerTimer > 0 && mergeCombo >= 2) {
          const cbAlpha = Math.min(1, comboBannerTimer * 2.2);
          const cbScale = 1 + Math.sin(elapsed * 16) * 0.04;
          ctx.save();
          ctx.globalAlpha = cbAlpha;
          ctx.translate(boardX + boardSize / 2, 32);
          ctx.scale(cbScale, cbScale);
          api.draw.roundRect(ctx, -82, -17, 164, 34, 17, '#F97316', '#FFFFFF', 3);
          api.draw.text(ctx, `🔥 合體連擊 x${mergeCombo}！`, 0, 1, 17, '#FFFFFF', 'center', '#9A3412', 3);
          ctx.restore();
        }

        // 中央 4x4 棋盤底座（帶推力微位移回饋）
        ctx.save();
        ctx.translate(boardTiltX, boardTiltY);
        api.draw.roundRect(ctx, boardX, boardY + 7, boardSize, boardSize, 24, 'rgba(190,24,93,0.16)');
        api.draw.roundRect(ctx, boardX, boardY, boardSize, boardSize, 24, '#FBCFE8', '#FFFFFF', 5);

        // 先繪製所有空格凹槽
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            const x = boardX + gap + c * (cellSize + gap);
            const y = boardY + gap + r * (cellSize + gap);
            api.draw.roundRect(ctx, x, y, cellSize, cellSize, 16, 'rgba(255,255,255,0.62)', 'rgba(244,114,182,0.18)', 1.5);
          }
        }

        const isSliding = slideProgress < 1 && slideAnims.length > 0;
        const movingTargetKeys = new Set();
        if (isSliding) {
          slideAnims.forEach(a => movingTargetKeys.add(`${a.tr}_${a.tc}`));
        }

        // 繪製靜止在格子上的方塊
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            const val = grid[r][c];
            if (val <= 0) continue;
            if (isSliding && movingTargetKeys.has(`${r}_${c}`)) continue;
            if (pendingSpawnCell && pendingSpawnCell.r === r && pendingSpawnCell.c === c) continue;

            const pt = cellCenter(r, c);
            let sx = 1;
            let sy = 1;

            // 生成果凍彈性彈出
            const sp = spawnGrid[r][c];
            if (sp > 0) {
              const t = 1 - sp;
              const s = t < 0.65 ? (0.25 + (t / 0.65) * 0.92) : (1.17 - ((t - 0.65) / 0.35) * 0.17);
              sx *= s;
              sy *= s;
            }

            // 合體方向性果凍壓扁回彈（Squash & Stretch）
            const sq = squashGrid[r][c];
            if (sq > 0) {
              const p = 1 - sq;
              const wobble = Math.sin(p * Math.PI * 2.5) * Math.exp(-p * 3.4) * 0.28;
              const boost = Math.sin(Math.min(1, p * 2.2) * Math.PI) * 0.12;
              if (squashAxisGrid[r][c] === 0) {
                sx *= (1 - wobble + boost);
                sy *= (1 + wobble + boost);
              } else {
                sx *= (1 + wobble + boost);
                sy *= (1 - wobble + boost);
              }
            }

            drawPetTile(ctx, pt.x, pt.y, val, sx, sy, elapsed, r * 4 + c);
          }
        }

        // 繪製正在平滑插值移動的方塊（含淡雅速度殘影）
        if (isSliding) {
          const ease = 1 - Math.pow(1 - slideProgress, 3);
          slideAnims.forEach((a, idx) => {
            const p0 = cellCenter(a.fr, a.fc);
            const p1 = cellCenter(a.tr, a.tc);
            const curX = p0.x + (p1.x - p0.x) * ease;
            const curY = p0.y + (p1.y - p0.y) * ease;
            const dx = p1.x - p0.x;
            const dy = p1.y - p0.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 4) {
              const meta = getTileMeta(a.val);
              ctx.save();
              ctx.globalAlpha = 0.26 * (1 - ease);
              api.draw.roundRect(
                ctx,
                curX - dx * 0.18 - cellSize / 2 + 4,
                curY - dy * 0.18 - cellSize / 2 + 4,
                cellSize - 8,
                cellSize - 8,
                14,
                meta.glow
              );
              ctx.restore();
            }
            const stretch = Math.sin(slideProgress * Math.PI) * 0.08;
            const sx = Math.abs(dx) > Math.abs(dy) ? 1 + stretch : 1 - stretch * 0.6;
            const sy = Math.abs(dy) > Math.abs(dx) ? 1 + stretch : 1 - stretch * 0.6;
            drawPetTile(ctx, curX, curY, a.val, sx, sy, elapsed, idx);
          });
        }

        // 魔法棒紫色星光掃描波
        if (wandSweep > 0) {
          const prog = 1 - wandSweep;
          const beamX = boardX + prog * boardSize;
          ctx.save();
          ctx.beginPath();
          ctx.rect(boardX, boardY, boardSize, boardSize);
          ctx.clip();
          const wg = ctx.createLinearGradient(beamX - 48, 0, beamX + 24, 0);
          wg.addColorStop(0, 'rgba(192,132,252,0)');
          wg.addColorStop(0.65, 'rgba(192,132,252,0.55)');
          wg.addColorStop(1, 'rgba(255,255,255,0.88)');
          ctx.fillStyle = wg;
          ctx.fillRect(beamX - 48, boardY, 72, boardSize);
          ctx.restore();
        }
        ctx.restore();

        // 合體星爆衝擊波與星芒微粒
        shockwaves.forEach(sw => {
          const a = Math.max(0, sw.life / sw.maxLife);
          drawShockwave(ctx, sw.x, sw.y, sw.r, a * 0.85, sw.color, sw.lw * a);
        });
        sparkles.forEach(sp => {
          const a = Math.max(0, sp.life / sp.maxLife);
          drawSparkle4(ctx, sp.x, sp.y, sp.r * (0.5 + 0.5 * a), sp.color, a, sp.rot);
        });

        // 右側進化表與方向快捷鍵
        api.draw.roundRect(ctx, 634, 64, 142, 118, 20, 'rgba(255,255,255,0.92)', '#C084FC', 3);
        api.draw.text(ctx, '萌寵合體順序', 705, 86, 16, '#6B21A8');
        api.draw.text(ctx, '🐣→🐰→🐱→🐶', 705, 116, 17, '#334155');
        api.draw.text(ctx, '🐼→🦁→🐘→🦄', 705, 142, 17, '#334155');
        api.draw.text(ctx, '🐉→👑→🌟', 705, 166, 16, '#334155');

        const drawDirBtn = (key, x, y, w, h, label) => {
          const s = 1 - btnPulse[key] * 0.09;
          ctx.save();
          ctx.translate(x + w / 2, y + h / 2);
          ctx.scale(s, s);
          api.draw.pillButton(ctx, -w / 2, -h / 2, w, h, label, btnPulse[key] > 0.2 ? '#0284C7' : '#38BDF8', '#FFFFFF', btnPulse[key] > 0.2);
          ctx.restore();
        };
        drawDirBtn('up', 666, 200, 74, 56, '▲');
        drawDirBtn('left', 636, 268, 64, 56, '◀');
        drawDirBtn('right', 708, 268, 64, 56, '▶');
        drawDirBtn('down', 666, 336, 74, 56, '▼');
      });
    }
  });

  // ===========================================================================
  // 022 六角旋轉糖果塔 (GitHub Hextris)
  // ===========================================================================
  registerGame({
    id: 'g022',
    num: 22,
    title: '六角旋轉糖果塔',
    category: 'github',
    ages: ['9-10', '11-12'],
    ageLabel: '國小 3–6年級',
    sourceTag: 'GitHub Hextris',
    icon: '🔷',
    bgmTrack: 2,
    controlsHint: '左右方向鍵或點擊畫面左右半邊旋轉六角塔',
    rulesText: '點擊左右轉動中央彩色六邊形，讓 3 個以上同色糖果磚連在一起就能消除加分！',
    setup(api) {
      const CANDIES = [
        { id: 0, name: '草莓粉', hex: '#FB7185', light: '#FFE4E6', dark: '#E11D48' },
        { id: 1, name: '檸檬黃', hex: '#FACC15', light: '#FEF9C3', dark: '#CA8A04' },
        { id: 2, name: '藍莓藍', hex: '#38BDF8', light: '#E0F2FE', dark: '#0284C7' },
        { id: 3, name: '青蘋綠', hex: '#4ADE80', light: '#DCFCE7', dark: '#16A34A' },
        { id: 4, name: '葡萄紫', hex: '#C084FC', light: '#F3E8FF', dark: '#9333EA' }
      ];

      const lv = api.level;
      const colorCount = Math.min(5, 3 + Math.floor(lv / 4));
      const goalScore = 90 + lv * 45;
      const MAX_STACK = 7;
      const cx = 400;
      const cy = 252;
      const HEX_R = 54;
      const BLOCK_H = 21;
      const OUTER_LIMIT_R = HEX_R + MAX_STACK * BLOCK_H;

      api.enableDPad('lr');

      let score = 0;
      let rotSteps = 0;
      let visualAngle = 0;
      let angVel = 0; // 二階彈簧阻尼角速度
      let shieldLeft = 1; // 兒童友善：給 1 次糖果震波救援護盾
      const stacks = [[], [], [], [], [], []];
      const falling = [];
      let spawnTimer = 0.4;
      let lastDir = -1;

      // 3A 視覺與手感回饋狀態
      const rotGhosts = [];
      const hexWaves = [];
      const shards = [];
      let corePulse = 0;
      let coreMood = 'happy';
      let coreMoodTimer = 0;
      const btnPress = { left: 0, right: 0 };
      const ambientDust = Array.from({ length: 24 }, (_, i) => ({
        x: ((i * 89 + 20) % 880) - 40,
        y: (i * 53 + 15) % 480,
        r: 2 + (i % 3) * 1.3,
        vx: (i % 2 === 0 ? 1 : -1) * (6 + (i % 4) * 3),
        vy: -7 - (i % 3) * 4,
        phase: i * 0.9,
        color: CANDIES[i % CANDIES.length].hex
      }));

      api.setScore(score, `目標 ${goalScore} 分`);
      api.setPrompt('點畫面左邊或右邊旋轉六角塔，湊滿 3 個同色糖果磚就會開心消除喔！', true);

      function rotateHex(delta) {
        rotGhosts.push({ angle: visualAngle, life: 0.22, maxLife: 0.22, dir: delta });
        if (rotGhosts.length > 6) rotGhosts.shift();
        rotSteps += delta;
        angVel += delta * 2.4; // 輕微推進讓彈性阻尼更俐落
        if (delta < 0) btnPress.left = 1;
        else btnPress.right = 1;
        coreMood = 'wink';
        coreMoodTimer = 0.22;
        api.sfx('click');
      }

      function spawnCandyBlock() {
        let dir = Math.floor(Math.random() * 6);
        if (dir === lastDir && Math.random() < 0.7) dir = (dir + 1 + Math.floor(Math.random() * 5)) % 6;
        lastDir = dir;
        const colorObj = CANDIES[Math.floor(Math.random() * colorCount)];
        falling.push({
          worldDir: dir,
          dist: 235,
          speed: 56 + lv * 6,
          color: colorObj
        });
      }

      function checkMatches() {
        let totalRemoved = 0;
        let comboLoops = 0;
        let keepChecking = true;
        let lastBurstCol = '#F472B6';

        while (keepChecking && comboLoops < 8) {
          keepChecking = false;
          comboLoops++;
          const visited = Array.from({ length: 6 }, () => []);
          const toRemove = new Set();

          for (let s = 0; s < 6; s++) {
            for (let d = 0; d < stacks[s].length; d++) {
              if (visited[s][d]) continue;
              const targetColor = stacks[s][d].id;
              const group = [];
              const queue = [[s, d]];
              visited[s][d] = true;

              while (queue.length > 0) {
                const [cs, cd] = queue.shift();
                group.push([cs, cd]);
                const neighbors = [
                  [cs, cd - 1],
                  [cs, cd + 1],
                  [(cs + 5) % 6, cd],
                  [(cs + 1) % 6, cd]
                ];
                for (let n = 0; n < neighbors.length; n++) {
                  const [ns, nd] = neighbors[n];
                  if (nd >= 0 && nd < stacks[ns].length && !visited[ns][nd]) {
                    if (stacks[ns][nd].id === targetColor) {
                      visited[ns][nd] = true;
                      queue.push([ns, nd]);
                    }
                  }
                }
              }

              if (group.length >= 3) {
                group.forEach(([gs, gd]) => toRemove.add(`${gs}_${gd}`));
              }
            }
          }

          if (toRemove.size > 0) {
            keepChecking = true;
            totalRemoved += toRemove.size;
            for (let s = 0; s < 6; s++) {
              for (let d = stacks[s].length - 1; d >= 0; d--) {
                if (toRemove.has(`${s}_${d}`)) {
                  const removedItem = stacks[s][d];
                  lastBurstCol = removedItem.hex;
                  const ang = visualAngle - Math.PI / 2 + s * (Math.PI / 3);
                  const rad = HEX_R + (d + 0.5) * BLOCK_H;
                  const bx = cx + Math.cos(ang) * rad;
                  const by = cy + Math.sin(ang) * rad;
                  api.particles(bx, by, removedItem.hex, 12);
                  // 飛散果凍糖果碎片
                  for (let k = 0; k < 5; k++) {
                    const sa = ang + (Math.random() - 0.5) * 1.4;
                    const sp = 95 + Math.random() * 145;
                    shards.push({
                      x: bx, y: by,
                      vx: Math.cos(sa) * sp,
                      vy: Math.sin(sa) * sp - 35,
                      size: 5 + Math.random() * 5,
                      rot: Math.random() * Math.PI * 2,
                      vrot: (Math.random() - 0.5) * 12,
                      color: removedItem.hex,
                      life: 0.55 + Math.random() * 0.25,
                      maxLife: 0.8
                    });
                  }
                  stacks[s].splice(d, 1);
                }
              }
            }
            hexWaves.push({
              r: HEX_R + 12,
              maxR: OUTER_LIMIT_R + 68,
              life: 0.48,
              maxLife: 0.48,
              angle: visualAngle,
              color: lastBurstCol
            });
          }
        }

        if (totalRemoved > 0) {
          const pts = totalRemoved * 10 + (comboLoops > 1 ? comboLoops * 15 : 0);
          score += pts;
          corePulse = 1;
          coreMood = 'excited';
          coreMoodTimer = 0.85;
          api.sfx('correct');
          playPenta(api, Math.min(9, totalRemoved + comboLoops), 0.26, 'triangle');
          safeShake(api, comboLoops > 1 ? 4.8 : 2.8);
          if (comboLoops > 1 || totalRemoved >= 5) {
            safeHitstop(api, 0.04);
            safeFlash(api, lastBurstCol, 0.22);
          }
          safeIntensity(Math.min(1, score / Math.max(1, goalScore)));
          const comboTxt = comboLoops > 1 ? ` 🔥${comboLoops}連鎖！` : '';
          api.popupText(cx, cy - 38, `🍬 消除 ${totalRemoved} 塊${comboTxt} +${pts}`, '#F472B6');
          api.setScore(score, `目標 ${goalScore} 分`);
          if (score >= goalScore) {
            api.winLevel(3, score, '太神啦！你的六角糖果塔旋轉技巧一級棒！');
            return true;
          }
        }
        return false;
      }

      function checkOverflow() {
        let over = false;
        for (let s = 0; s < 6; s++) {
          if (stacks[s].length >= MAX_STACK) {
            over = true;
            break;
          }
        }
        if (!over) return;

        if (shieldLeft > 0) {
          shieldLeft--;
          for (let s = 0; s < 6; s++) {
            while (stacks[s].length > 3) stacks[s].pop();
          }
          hexWaves.push({ r: HEX_R, maxR: OUTER_LIMIT_R + 95, life: 0.65, maxLife: 0.65, angle: visualAngle, color: '#FACC15' });
          corePulse = 1.2;
          coreMood = 'excited';
          coreMoodTimer = 1.2;
          api.sfx('magic');
          safeShake(api, 5);
          safeFlash(api, '#FDE047', 0.28);
          api.particles(cx, cy, '#FACC15', 30);
          api.popupText(cx, cy - 50, '✨ 護盾幫忙消掉外圈糖果！', '#7C3AED');
          api.speak('糖果護盾啟動！幫你清掉外圈糖果，繼續加油！');
        } else {
          api.loseLevel('糖果塔疊超出警戒圈囉！試著轉動六邊形把同色糖果排在一起吧！');
        }
      }

      api.clearHotspots();
      api.addHotspot('rot_left', 22, 378, 160, 66, '往左逆時針旋轉', () => rotateHex(-1), false);
      api.addHotspot('rot_right', 618, 378, 160, 66, '往右順時針旋轉', () => rotateHex(1), false);

      api.onKeyDown((key) => {
        if (key === 'ArrowLeft' || key === 'a' || key === 'A') rotateHex(-1);
        else if (key === 'ArrowRight' || key === 'd' || key === 'D') rotateHex(1);
      });

      api.onPointerDown((x, y) => {
        if (y >= 378 && y <= 444 && (x <= 182 || x >= 618)) return;
        rotateHex(x < cx ? -1 : 1);
      });

      api.onUpdate((rawDt) => {
        const dt = clampDt(rawDt);

        // 彈性阻尼旋轉物理（具微過衝回彈手感）
        const targetAngle = rotSteps * (Math.PI / 3);
        const diff = targetAngle - visualAngle;
        angVel += diff * 320 * dt;
        angVel *= Math.exp(-15.5 * dt);
        visualAngle += angVel * dt;
        if (Math.abs(diff) < 0.0005 && Math.abs(angVel) < 0.005) {
          visualAngle = targetAngle;
          angVel = 0;
        }

        if (corePulse > 0) corePulse = Math.max(0, corePulse - dt * 3.5);
        if (coreMoodTimer > 0) {
          coreMoodTimer = Math.max(0, coreMoodTimer - dt);
          if (coreMoodTimer <= 0) coreMood = 'happy';
        }
        if (btnPress.left > 0) btnPress.left = Math.max(0, btnPress.left - dt * 6);
        if (btnPress.right > 0) btnPress.right = Math.max(0, btnPress.right - dt * 6);

        for (let s = 0; s < 6; s++) {
          for (let d = 0; d < stacks[s].length; d++) {
            if (stacks[s][d].pop > 0) {
              stacks[s][d].pop = Math.max(0, stacks[s][d].pop - dt * 5);
            }
          }
        }

        for (let i = rotGhosts.length - 1; i >= 0; i--) {
          rotGhosts[i].life -= dt;
          if (rotGhosts[i].life <= 0) rotGhosts.splice(i, 1);
        }

        for (let i = hexWaves.length - 1; i >= 0; i--) {
          const w = hexWaves[i];
          w.life -= dt;
          if (w.life <= 0) { hexWaves.splice(i, 1); continue; }
          const p = 1 - w.life / w.maxLife;
          w.r = HEX_R + (w.maxR - HEX_R) * (1 - Math.pow(1 - p, 2.2));
        }

        for (let i = shards.length - 1; i >= 0; i--) {
          const sh = shards[i];
          sh.life -= dt;
          if (sh.life <= 0) { shards.splice(i, 1); continue; }
          sh.x += sh.vx * dt;
          sh.y += sh.vy * dt;
          sh.vy += 260 * dt;
          sh.rot += sh.vrot * dt;
        }

        ambientDust.forEach(d => {
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          if (d.y < -15) d.y = api.H + 15;
          if (d.x < -55) d.x = api.W + 50;
          if (d.x > api.W + 55) d.x = -50;
        });

        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnCandyBlock();
          spawnTimer = Math.max(0.85, 1.75 - lv * 0.08);
        }

        for (let i = falling.length - 1; i >= 0; i--) {
          const b = falling[i];
          b.dist -= b.speed * dt;
          const localSide = ((b.worldDir - rotSteps) % 6 + 6) % 6;
          const landingDist = HEX_R + stacks[localSide].length * BLOCK_H;
          if (b.dist <= landingDist) {
            stacks[localSide].push({
              id: b.color.id,
              name: b.color.name,
              hex: b.color.hex,
              light: b.color.light,
              dark: b.color.dark,
              pop: 1
            });
            falling.splice(i, 1);
            corePulse = Math.max(corePulse, 0.35);
            safeShake(api, 1.4);
            api.sfx('pop');
            const wonNow = checkMatches();
            if (wonNow) return;
            checkOverflow();
          }
        }
      });

      function drawTrapezoid(ctx, baseAngle, rIn, rOut, colorObj, strokeHex, squashPop) {
        const sq = squashPop ? Math.sin(squashPop * Math.PI) * 3.2 : 0;
        const radIn = safeR(rIn - sq * 0.3);
        const radOut = safeR(Math.max(radIn + 4, rOut + sq * 0.55));
        const a1 = baseAngle - Math.PI / 6;
        const a2 = baseAngle + Math.PI / 6;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a1) * radIn, cy + Math.sin(a1) * radIn);
        ctx.lineTo(cx + Math.cos(a2) * radIn, cy + Math.sin(a2) * radIn);
        ctx.lineTo(cx + Math.cos(a2) * radOut, cy + Math.sin(a2) * radOut);
        ctx.lineTo(cx + Math.cos(a1) * radOut, cy + Math.sin(a1) * radOut);
        ctx.closePath();

        // 糖果內外雙色果凍漸層
        const midX1 = cx + Math.cos(baseAngle) * radIn;
        const midY1 = cy + Math.sin(baseAngle) * radIn;
        const midX2 = cx + Math.cos(baseAngle) * radOut;
        const midY2 = cy + Math.sin(baseAngle) * radOut;
        const tg = ctx.createLinearGradient(midX1, midY1, midX2, midY2);
        tg.addColorStop(0, colorObj.dark || colorObj.hex);
        tg.addColorStop(0.35, colorObj.hex);
        tg.addColorStop(1, colorObj.light || colorObj.hex);
        ctx.fillStyle = tg;
        ctx.fill();

        ctx.lineWidth = 2.2;
        ctx.strokeStyle = strokeHex || '#FFFFFF';
        ctx.stroke();

        // 果凍晶瑩彎月高光條
        const hr1 = radIn + (radOut - radIn) * 0.52;
        const hr2 = Math.max(hr1 + 1.5, radOut - 2.6);
        const ha1 = a1 + 0.065;
        const ha2 = a2 - 0.065;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ha1) * hr1, cy + Math.sin(ha1) * hr1);
        ctx.lineTo(cx + Math.cos(ha2) * hr1, cy + Math.sin(ha2) * hr1);
        ctx.lineTo(cx + Math.cos(ha2) * hr2, cy + Math.sin(ha2) * hr2);
        ctx.lineTo(cx + Math.cos(ha1) * hr2, cy + Math.sin(ha1) * hr2);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.46)';
        ctx.fill();
        ctx.restore();
      }

      function drawHexOutline(ctx, radius, angleOffset, strokeStyle, lineWidth, fillStyle) {
        const r = safeR(radius);
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = angleOffset - Math.PI / 2 - Math.PI / 6 + i * (Math.PI / 3);
          const vx = cx + Math.cos(ang) * r;
          const vy = cy + Math.sin(ang) * r;
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        if (fillStyle) { ctx.fillStyle = fillStyle; ctx.fill(); }
        if (strokeStyle) { ctx.lineWidth = lineWidth || 3; ctx.strokeStyle = strokeStyle; ctx.stroke(); }
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'night', elapsed);

        // 環境飄浮彩色糖果光塵
        ambientDust.forEach(d => {
          const a = 0.25 + 0.45 * Math.abs(Math.sin(elapsed * 2.2 + d.phase));
          drawSparkle4(ctx, d.x, d.y, d.r * 1.8, d.color, a, elapsed * 0.9);
        });

        // 六條柔和落軌導引輻射線
        ctx.save();
        for (let i = 0; i < 6; i++) {
          const ang = -Math.PI / 2 - Math.PI / 6 + i * (Math.PI / 3);
          ctx.strokeStyle = 'rgba(148,163,184,0.14)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * HEX_R, cy + Math.sin(ang) * HEX_R);
          ctx.lineTo(cx + Math.cos(ang) * (OUTER_LIMIT_R + 36), cy + Math.sin(ang) * (OUTER_LIMIT_R + 36));
          ctx.stroke();
        }
        ctx.restore();

        // 檢查危險高度（接近警戒線時脈動提醒）
        let maxStackH = 0;
        for (let s = 0; s < 6; s++) if (stacks[s].length > maxStackH) maxStackH = stacks[s].length;
        const dangerMode = maxStackH >= MAX_STACK - 2;

        // 外圍六角警戒線
        ctx.save();
        ctx.setLineDash([8, 6]);
        const warnAlpha = dangerMode ? (0.55 + 0.4 * Math.abs(Math.sin(elapsed * 8))) : 0.65;
        drawHexOutline(
          ctx,
          OUTER_LIMIT_R,
          0,
          dangerMode ? `rgba(251,113,133,${warnAlpha.toFixed(2)})` : 'rgba(244,114,182,0.65)',
          dangerMode ? 4 : 3,
          dangerMode ? 'rgba(244,63,94,0.08)' : 'rgba(255,255,255,0.06)'
        );
        ctx.restore();

        // 旋轉弧形殘影（轉動六角塔時的動感拖尾）
        rotGhosts.forEach(gh => {
          const ga = Math.max(0, gh.life / gh.maxLife) * 0.28;
          ctx.save();
          ctx.globalAlpha = ga;
          drawHexOutline(ctx, HEX_R + 8, gh.angle, '#38BDF8', 4, null);
          for (let s = 0; s < 6; s++) {
            if (!stacks[s].length) continue;
            const sideNormal = gh.angle - Math.PI / 2 + s * (Math.PI / 3);
            const rTop = HEX_R + stacks[s].length * BLOCK_H;
            const a1 = sideNormal - Math.PI / 6;
            const a2 = sideNormal + Math.PI / 6;
            ctx.strokeStyle = stacks[s][stacks[s].length - 1].hex;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a1) * rTop, cy + Math.sin(a1) * rTop);
            ctx.lineTo(cx + Math.cos(a2) * rTop, cy + Math.sin(a2) * rTop);
            ctx.stroke();
          }
          ctx.restore();
        });

        // 正在落下的糖果磚與目標落點預覽光帶
        falling.forEach(b => {
          const worldNormal = -Math.PI / 2 + b.worldDir * (Math.PI / 3);
          const localSide = ((b.worldDir - rotSteps) % 6 + 6) % 6;
          const landR = HEX_R + stacks[localSide].length * BLOCK_H;
          // 柔和預告光帶
          ctx.save();
          ctx.globalAlpha = 0.22;
          const a1 = worldNormal - Math.PI / 6 + 0.04;
          const a2 = worldNormal + Math.PI / 6 - 0.04;
          ctx.fillStyle = b.color.hex;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a1) * landR, cy + Math.sin(a1) * landR);
          ctx.lineTo(cx + Math.cos(a2) * landR, cy + Math.sin(a2) * landR);
          ctx.lineTo(cx + Math.cos(a2) * b.dist, cy + Math.sin(a2) * b.dist);
          ctx.lineTo(cx + Math.cos(a1) * b.dist, cy + Math.sin(a1) * b.dist);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          drawTrapezoid(ctx, worldNormal, b.dist, b.dist + BLOCK_H - 2, b.color, '#FFFFFF', 0);
        });

        // 已堆疊在六邊形各邊上的糖果磚
        for (let s = 0; s < 6; s++) {
          const sideNormal = visualAngle - Math.PI / 2 + s * (Math.PI / 3);
          for (let d = 0; d < stacks[s].length; d++) {
            const rIn = HEX_R + d * BLOCK_H + 1;
            const rOut = rIn + BLOCK_H - 2;
            drawTrapezoid(ctx, sideNormal, rIn, rOut, stacks[s][d], '#FFFFFF', stacks[s][d].pop || 0);
          }
        }

        // 三消連鎖六角爆破霓虹光波
        hexWaves.forEach(w => {
          const a = Math.max(0, w.life / w.maxLife);
          ctx.save();
          ctx.globalAlpha = a * 0.85;
          drawHexOutline(ctx, w.r, w.angle, w.color, Math.max(1.5, 6 * a), null);
          ctx.globalAlpha = a * 0.45;
          drawHexOutline(ctx, w.r * 0.92, w.angle, '#FFFFFF', Math.max(1, 3 * a), null);
          ctx.restore();
        });

        // 糖果碎塊飛散
        shards.forEach(sh => {
          const a = Math.max(0, sh.life / sh.maxLife);
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(sh.x, sh.y);
          ctx.rotate(sh.rot);
          api.draw.roundRect(ctx, -sh.size / 2, -sh.size / 2, sh.size, sh.size, 3, sh.color, '#FFFFFF', 1.5);
          ctx.restore();
        });

        // 中央彩色六邊形核心（帶消除彈跳縮放與動態微笑表情）
        const cScale = 1 + Math.sin(Math.min(1, corePulse) * Math.PI) * 0.14;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(cScale, cScale);
        for (let s = 0; s < 6; s++) {
          const a1 = visualAngle - Math.PI / 2 - Math.PI / 6 + s * (Math.PI / 3);
          const a2 = a1 + Math.PI / 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a1) * HEX_R, Math.sin(a1) * HEX_R);
          ctx.lineTo(Math.cos(a2) * HEX_R, Math.sin(a2) * HEX_R);
          ctx.closePath();
          ctx.fillStyle = CANDIES[s % CANDIES.length].hex;
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
        }
        api.draw.glossyBall(ctx, 0, 0, 26, '#FFFBEB', '#F472B6');
        api.draw.cuteFace(ctx, 0, 2, 22, coreMood);
        ctx.restore();

        // 左上護盾資訊與右上進度條（清爽無重疊）
        api.draw.roundRect(ctx, 22, 20, 206, 60, 18, 'rgba(255,255,255,0.92)', '#38BDF8', 3);
        api.draw.text(ctx, `🛡️ 糖果護盾：${shieldLeft > 0 ? '⚡備用中' : '已使用'}`, 125, 50, 18, '#0F172A');

        const prog = Math.min(1, score / Math.max(1, goalScore));
        api.draw.roundRect(ctx, 578, 20, 200, 60, 18, 'rgba(255,255,255,0.92)', '#F472B6', 3);
        api.draw.text(ctx, `🎯 進度 ${score}/${goalScore}`, 678, 39, 16, '#9D174D');
        api.draw.roundRect(ctx, 594, 54, 168, 14, 7, '#FCE7F3');
        if (prog > 0) {
          api.draw.roundRect(ctx, 594, 54, Math.max(14, 168 * prog), 14, 7, '#F472B6');
        }

        // 左右大轉向鈕（帶按壓彈性縮放）
        const ls = 1 - btnPress.left * 0.08;
        ctx.save();
        ctx.translate(102, 411);
        ctx.scale(ls, ls);
        api.draw.pillButton(ctx, -80, -33, 160, 66, '◀ 左轉', '#38BDF8', '#FFFFFF', btnPress.left > 0.2);
        ctx.restore();

        const rs = 1 - btnPress.right * 0.08;
        ctx.save();
        ctx.translate(698, 411);
        ctx.scale(rs, rs);
        api.draw.pillButton(ctx, -80, -33, 160, 66, '右轉 ▶', '#F472B6', '#FFFFFF', btnPress.right > 0.2);
        ctx.restore();
      });
    }
  });

  // ===========================================================================
  // 023 拍拍小鳥飛高高 (GitHub Clumsy Bird — 王牌代表作)
  // ===========================================================================
  registerGame({
    id: 'g023',
    num: 23,
    title: '拍拍小鳥飛高高',
    category: 'github',
    ages: ['3-6', '7-8', '9-10'],
    ageLabel: '大班～中年級',
    sourceTag: 'GitHub Clumsy Bird',
    icon: '🐤',
    bgmTrack: 0,
    controlsHint: '點擊畫面、按空白鍵或跳躍鈕讓小鳥拍翅膀',
    rulesText: '點一下畫面讓小黃鳥拍拍翅膀飛起來，有 3 顆愛心護盾保護，穿過彩色糖果柱飛進彩虹終點拱門！',
    setup(api) {
      const lv = api.level;
      const totalPipes = 5 + lv * 2;
      const pipeGap = Math.max(152, 206 - lv * 4);
      const pipeSpeed = 145 + lv * 9;
      const pipeSpacing = 255;
      const PIPE_W = 62;
      const GROUND_Y = 452;

      api.enableDPad('lr_jump');

      let hearts = 3;
      let invuln = 0;
      let passed = 0;
      let passStreak = 0;
      let score = 0;
      let started = false;
      let scrollDist = 0;

      const bird = {
        x: 175,
        y: 230,
        vy: 0,
        r: 21,
        wingAnim: 0,
        scaleX: 1,
        scaleY: 1,
        rot: 0
      };

      // 3A 視覺與動態粒子
      const feathers = [];
      const trailDots = [];
      const passRings = [];
      let trailAccum = 0;
      let finishConfettiTimer = 0;
      const bgFlock = [
        { ox: 0, oy: 0, phase: 0 },
        { ox: -22, oy: -12, phase: 1.2 },
        { ox: -26, oy: 11, phase: 2.4 }
      ];

      const PIPE_COLORS = [
        { main: '#FB7185', light: '#FFE4E6', dark: '#E11D48' },
        { main: '#FACC15', light: '#FEF9C3', dark: '#CA8A04' },
        { main: '#4ADE80', light: '#DCFCE7', dark: '#15803D' },
        { main: '#38BDF8', light: '#E0F2FE', dark: '#0284C7' },
        { main: '#C084FC', light: '#F3E8FF', dark: '#7E22CE' },
        { main: '#FB923C', light: '#FFEDD5', dark: '#C2410C' }
      ];
      const pipes = [];
      for (let i = 0; i < totalPipes; i++) {
        const minTop = 58;
        const maxTop = GROUND_Y - pipeGap - 58;
        const topH = minTop + Math.random() * (maxTop - minTop);
        const colObj = PIPE_COLORS[i % PIPE_COLORS.length];
        pipes.push({
          idx: i + 1,
          x: 470 + i * pipeSpacing,
          topH,
          gap: pipeGap,
          color: colObj.main,
          colorLight: colObj.light,
          colorDark: colObj.dark,
          scored: false,
          flash: 0
        });
      }
      const finishGate = {
        x: 470 + totalPipes * pipeSpacing + 60
      };

      function updateHUD() {
        api.setScore(`${passed}/${totalPipes}`, `護盾 ${'❤️'.repeat(Math.max(0, hearts))}`);
        safeIntensity(Math.min(1, passed / Math.max(1, totalPipes)));
      }
      updateHUD();
      api.setPrompt(`點一下畫面拍拍翅膀出發！飛過 ${totalPipes} 根彩色糖果柱抵達終點拱門吧！`, true);

      function spawnFeathers(x, y, count) {
        const cols = ['#FEF08A', '#FACC15', '#FFFFFF', '#FDE68A'];
        for (let i = 0; i < count; i++) {
          feathers.push({
            x: x - 8 + (Math.random() - 0.5) * 14,
            y: y + 4 + (Math.random() - 0.5) * 10,
            vx: -45 - Math.random() * 80,
            vy: 15 + Math.random() * 55,
            rot: (Math.random() - 0.5) * 1.4,
            vrot: (Math.random() - 0.5) * 6,
            phase: Math.random() * Math.PI * 2,
            size: 5 + Math.random() * 4,
            color: cols[i % cols.length],
            life: 0.65 + Math.random() * 0.35,
            maxLife: 1.0
          });
        }
        if (feathers.length > 48) feathers.splice(0, feathers.length - 48);
      }

      function flap() {
        if (!started) started = true;
        bird.vy = -265;
        bird.wingAnim = 0.28;
        // 拍翅瞬間縱向彈性伸展
        bird.scaleX = 0.86;
        bird.scaleY = 1.2;
        api.sfx('jump');
        spawnFeathers(bird.x, bird.y, 5);
        api.particles(bird.x - 14, bird.y + 8, '#FEF08A', 6);
      }

      api.onPointerDown(() => flap());
      api.onKeyDown((key) => {
        if (key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W') {
          flap();
        }
      });

      api.onUpdate((rawDt, elapsed) => {
        const dt = clampDt(rawDt);
        if (invuln > 0) invuln = Math.max(0, invuln - dt);
        if (bird.wingAnim > 0) bird.wingAnim = Math.max(0, bird.wingAnim - dt);

        // 彈性縮放平滑回復
        bird.scaleX += (1 - bird.scaleX) * Math.min(1, dt * 13);
        bird.scaleY += (1 - bird.scaleY) * Math.min(1, dt * 13);

        // 羽毛粒子更新
        for (let i = feathers.length - 1; i >= 0; i--) {
          const f = feathers[i];
          f.life -= dt;
          if (f.life <= 0) { feathers.splice(i, 1); continue; }
          f.x += (f.vx + Math.sin(elapsed * 8 + f.phase) * 28) * dt;
          f.y += f.vy * dt;
          f.vy = Math.min(95, f.vy + 70 * dt);
          f.rot += f.vrot * dt;
        }

        // 移動尾流光點更新
        for (let i = trailDots.length - 1; i >= 0; i--) {
          const td = trailDots[i];
          td.life -= dt;
          if (td.life <= 0) { trailDots.splice(i, 1); continue; }
          td.x -= (started ? pipeSpeed * 0.72 : 35) * dt;
        }

        // 穿管星光環擴散更新
        for (let i = passRings.length - 1; i >= 0; i--) {
          const pr = passRings[i];
          pr.life -= dt;
          if (pr.life <= 0) { passRings.splice(i, 1); continue; }
          pr.x -= (started ? pipeSpeed * 0.5 : 0) * dt;
          const p = 1 - pr.life / pr.maxLife;
          pr.r = 18 + (pr.maxR - 18) * (1 - Math.pow(1 - p, 2.3));
        }

        // 支援左右鍵微調小鳥前後飛行位置
        if (api.keys.ArrowLeft) bird.x = Math.max(90, bird.x - 130 * dt);
        if (api.keys.ArrowRight) bird.x = Math.min(280, bird.x + 130 * dt);

        if (!started) {
          bird.y = 230 + Math.sin(elapsed * 4) * 12;
          bird.rot = Math.cos(elapsed * 4) * 0.08;
          return;
        }

        scrollDist += pipeSpeed * dt;
        bird.vy += 610 * dt;
        bird.y += bird.vy * dt;

        // 滑翔平滑傾角
        const targetRot = Math.max(-0.48, Math.min(0.62, bird.vy / 480));
        bird.rot += (targetRot - bird.rot) * Math.min(1, dt * 11);

        // 生成飛行尾流光點（連穿 3 根升級七彩星光尾跡！）
        trailAccum += dt;
        if (trailAccum >= 0.036) {
          trailAccum = 0;
          const rainbow = ['#FACC15', '#FB7185', '#38BDF8', '#4ADE80', '#C084FC'];
          trailDots.push({
            x: bird.x - 20,
            y: bird.y + (Math.random() - 0.5) * 8,
            r: passStreak >= 3 ? 6.2 : 4.4,
            color: passStreak >= 3 ? rainbow[Math.floor(elapsed * 12) % rainbow.length] : '#FEF08A',
            star: passStreak >= 3,
            life: 0.44,
            maxLife: 0.44
          });
          if (trailDots.length > 36) trailDots.shift();
        }

        if (bird.y < 32) {
          bird.y = 32;
          bird.vy = 20;
        }
        // 草地溫柔彈簧保護：碰到草地自動輕輕彈起不死掉
        if (bird.y + bird.r > GROUND_Y) {
          bird.y = GROUND_Y - bird.r;
          bird.vy = -245;
          bird.scaleX = 1.26;
          bird.scaleY = 0.76;
          passRings.push({ x: bird.x, y: GROUND_Y - 6, r: 12, maxR: 54, life: 0.36, maxLife: 0.36, color: '#4ADE80' });
          api.sfx('bounce');
          api.particles(bird.x, GROUND_Y - 4, ['#4ADE80', '#86EFAC', '#FEF08A'], 10);
          api.popupText(bird.x, GROUND_Y - 35, '🌱 草地彈起來！', '#16A34A');
        }

        for (let i = 0; i < pipes.length; i++) {
          const p = pipes[i];
          p.x -= pipeSpeed * dt;
          if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 3.5);

          if (!p.scored && p.x + PIPE_W < bird.x) {
            p.scored = true;
            p.flash = 1;
            passed++;
            passStreak++;
            score += 20 + Math.min(20, (passStreak - 1) * 4);
            api.sfx('coin');
            playPenta(api, Math.min(10, passStreak - 1), 0.24, 'sine');
            safeShake(api, 1.6);
            passRings.push({
              x: p.x + PIPE_W / 2,
              y: p.topH + p.gap / 2,
              r: 22,
              maxR: 92,
              life: 0.48,
              maxLife: 0.48,
              color: '#FACC15'
            });
            api.particles(p.x + PIPE_W / 2, p.topH + p.gap / 2, ['#FACC15', '#FFFFFF', p.color], 14);
            const streakTag = passStreak >= 3 ? ` 🔥${passStreak}連穿！` : '';
            api.popupText(bird.x, bird.y - 36, `✨ 通過 ${passed}/${totalPipes}${streakTag}`, '#0284C7');
            updateHUD();
          }

          // 碰撞判定（兒童友善縮小碰撞半徑）
          const hitR = bird.r - 4;
          if (invuln <= 0 && bird.x + hitR > p.x && bird.x - hitR < p.x + PIPE_W) {
            if (bird.y - hitR < p.topH || bird.y + hitR > p.topH + p.gap) {
              hearts--;
              passStreak = 0;
              invuln = 1.25;
              bird.y = p.topH + p.gap / 2;
              bird.vy = -120;
              bird.scaleX = 1.25;
              bird.scaleY = 0.78;
              api.sfx('wrong');
              safeShake(api, 4.5);
              safeHitstop(api, 0.04);
              safeFlash(api, '#FB7185', 0.24);
              passRings.push({ x: bird.x, y: bird.y, r: 16, maxR: 78, life: 0.42, maxLife: 0.42, color: '#FB7185' });
              api.particles(bird.x, bird.y, '#FB7185', 18);
              updateHUD();
              if (hearts <= 0) {
                api.loseLevel('小黃鳥撞到糖果柱休息一下，再拍拍翅膀挑戰一次吧！');
                return;
              } else {
                api.popupText(bird.x, bird.y - 35, `❤️ 護盾保護！剩 ${hearts} 顆心`, '#E11D48');
                api.speak('護盾保護！繼續拍翅膀往前飛喔！');
              }
            }
          }
        }

        finishGate.x -= pipeSpeed * dt;
        if (finishGate.x < api.W - 40 && finishGate.x > bird.x) {
          finishConfettiTimer -= dt;
          if (finishConfettiTimer <= 0) {
            finishConfettiTimer = 0.28;
            api.particles(finishGate.x + 35, 110, ['#FACC15', '#FB7185', '#38BDF8', '#4ADE80'], 8);
          }
        }
        if (finishGate.x <= bird.x + 10) {
          score += hearts * 30;
          safeFlash(api, '#FEF08A', 0.3);
          safeShake(api, 3.5);
          api.winLevel(3, score, '好棒喔！小黃鳥順利飛進彩虹終點拱門囉！');
        }
      });

      function drawHeartIcon(ctx, hx, hy, size, filled) {
        ctx.save();
        ctx.translate(hx, hy);
        const s = size / 24;
        ctx.scale(s, s);
        ctx.beginPath();
        ctx.moveTo(0, 8);
        ctx.bezierCurveTo(-13, -2, -14, -12, -6, -12);
        ctx.bezierCurveTo(-2, -12, 0, -8, 0, -6);
        ctx.bezierCurveTo(0, -8, 2, -12, 6, -12);
        ctx.bezierCurveTo(14, -12, 13, -2, 0, 8);
        ctx.closePath();
        ctx.fillStyle = filled ? '#F43F5E' : 'rgba(148,163,184,0.35)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
        if (filled) {
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.beginPath();
          ctx.arc(-5, -7, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      function drawPipeCylinder(ctx, x, y, w, h, p, isCap) {
        if (h <= 0 || w <= 0) return;
        const grad = ctx.createLinearGradient(x, 0, x + w, 0);
        grad.addColorStop(0, p.colorDark);
        grad.addColorStop(0.22, p.color);
        grad.addColorStop(0.42, p.colorLight);
        grad.addColorStop(0.72, p.color);
        grad.addColorStop(1, p.colorDark);
        api.draw.roundRect(ctx, x + 3, y + 3, w, h, isCap ? 10 : 12, 'rgba(0,0,0,0.14)');
        api.draw.roundRect(ctx, x, y, w, h, isCap ? 10 : 12, grad, '#FFFFFF', 3.2);
        // 亮面反光亮線
        api.draw.roundRect(ctx, x + w * 0.24, y + 4, Math.max(4, w * 0.14), Math.max(4, h - 8), 4, 'rgba(255,255,255,0.48)');
        if (p.flash > 0) {
          ctx.save();
          ctx.globalAlpha = p.flash * 0.45;
          api.draw.roundRect(ctx, x, y, w, h, isCap ? 10 : 12, '#FFFFFF');
          ctx.restore();
        }
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'sunny', elapsed);

        // 遠景視差白雲與遠方小飛鳥彩蛋（V 字形拍翅飛越天空）
        const flockX = api.W + 120 - ((elapsed * 42 + 120) % 1080);
        const flockY = 104 + Math.sin(elapsed * 1.3) * 14;
        ctx.save();
        ctx.strokeStyle = 'rgba(15, 118, 110, 0.35)';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        bgFlock.forEach(fb => {
          const bx = flockX + fb.ox;
          const by = flockY + fb.oy + Math.sin(elapsed * 4 + fb.phase) * 3;
          const flapH = Math.sin(elapsed * 9 + fb.phase) * 5;
          ctx.beginPath();
          ctx.moveTo(bx - 8, by - flapH);
          ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
          ctx.quadraticCurveTo(bx + 3, by - 4, bx + 8, by - flapH);
          ctx.stroke();
        });
        ctx.restore();

        // 多層視差白雲（近慢遠快層次）
        const cloudFar = ((scrollDist * 0.16 + elapsed * 12) % 1040);
        const cloudNear = ((scrollDist * 0.38 + elapsed * 24) % 1060);
        api.draw.cloud(ctx, 880 - cloudFar, 94, 0.68);
        api.draw.cloud(ctx, 880 - ((cloudFar + 520) % 1040), 132, 0.58);
        api.draw.cloud(ctx, 890 - cloudNear, 62, 0.92);

        // 遠景淡藍粉彩山脈（0.14x 視差）
        ctx.save();
        ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
        for (let i = 0; i < 4; i++) {
          const mx = ((i * 320 - scrollDist * 0.14) % 1280 + 1280) % 1280 - 200;
          ctx.beginPath();
          ctx.ellipse(mx + 140, GROUND_Y + 26, 200, 128, 0, Math.PI, 0);
          ctx.fill();
        }
        // 中景青翠丘陵與可愛小樹（0.34x 視差）
        for (let i = 0; i < 5; i++) {
          const hx = ((i * 250 - scrollDist * 0.34) % 1250 + 1250) % 1250 - 160;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(74, 222, 128, 0.52)' : 'rgba(52, 211, 153, 0.48)';
          ctx.beginPath();
          ctx.ellipse(hx + 100, GROUND_Y + 14, 155, 74, 0, Math.PI, 0);
          ctx.fill();
          // 丘頂迷你圓樹
          const tx = hx + 100;
          const ty = GROUND_Y - 52;
          ctx.fillStyle = 'rgba(180, 83, 9, 0.45)';
          ctx.fillRect(tx - 3, ty, 6, 16);
          ctx.fillStyle = 'rgba(22, 163, 74, 0.52)';
          ctx.beginPath();
          ctx.arc(tx, ty - 4, 13, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // 繪製立體高光彩色糖果柱與過關星光環
        pipes.forEach(p => {
          if (p.x < -90 || p.x > api.W + 90) return;
          const botY = p.topH + p.gap;
          const botH = GROUND_Y - botY;

          // 上柱
          drawPipeCylinder(ctx, p.x, -12, PIPE_W, p.topH + 12, p, false);
          drawPipeCylinder(ctx, p.x - 6, p.topH - 24, PIPE_W + 12, 24, p, true);

          // 下柱
          drawPipeCylinder(ctx, p.x, botY, PIPE_W, botH + 10, p, false);
          drawPipeCylinder(ctx, p.x - 6, botY, PIPE_W + 12, 24, p, true);

          // 尚未穿過的過關金色星光導引環
          if (!p.scored) {
            const gx = p.x + PIPE_W / 2;
            const gy = p.topH + p.gap / 2 + Math.sin(elapsed * 4.5 + p.idx) * 5;
            const rx = safeR(8 + Math.abs(Math.cos(elapsed * 3.2 + p.idx)) * 8);
            ctx.save();
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.ellipse(gx, gy, rx, 26, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.ellipse(gx, gy, safeR(rx * 0.72), 20, 0, 0, Math.PI * 2);
            ctx.stroke();
            drawSparkle4(ctx, gx, gy - 26, 5.5, '#FEF08A', 0.9, elapsed * 3);
            ctx.restore();
          }

          // 柱上號碼標記
          api.draw.text(ctx, String(p.idx), p.x + PIPE_W / 2, botY + 44, 18, '#FFFFFF', 'center', 'rgba(0,0,0,0.28)', 3);
        });

        // 繪製彩虹終點拱門
        if (finishGate.x < api.W + 140) {
          const gx = finishGate.x;
          const arcCols = ['#EF4444', '#FACC15', '#4ADE80', '#38BDF8'];
          arcCols.forEach((ac, idx) => {
            ctx.save();
            ctx.strokeStyle = ac;
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(gx + 35, 62, safeR(54 - idx * 6), Math.PI, 0);
            ctx.stroke();
            ctx.restore();
          });
          drawSparkle4(ctx, gx - 20, 42, 8, '#FEF08A', 0.9, elapsed * 3);
          drawSparkle4(ctx, gx + 92, 42, 8, '#FEF08A', 0.9, -elapsed * 3);
          api.draw.roundRect(ctx, gx - 16, 85, 32, GROUND_Y - 85, 14, '#FACC15', '#FFFFFF', 4);
          api.draw.roundRect(ctx, gx + 54, 85, 32, GROUND_Y - 85, 14, '#FACC15', '#FFFFFF', 4);
          api.draw.roundRect(ctx, gx - 30, 56, 130, 48, 22, '#EC4899', '#FFFFFF', 4);
          api.draw.text(ctx, '🏁 終點拱門', gx + 35, 80, 20, '#FFFFFF');
        }

        // 柔軟彈簧草地與小花
        api.draw.roundRect(ctx, -60, GROUND_Y, api.W + 120, api.H - GROUND_Y + 10, 0, '#22C55E', '#FFFFFF', 4);
        for (let x = -48; x < api.W + 100; x += 48) {
          const sx = x - (scrollDist % 48);
          api.draw.roundRect(ctx, sx, GROUND_Y + 10, 26, 12, 6, '#86EFAC');
          const flCol = (Math.abs(Math.floor(x / 48)) % 2 === 0) ? '#FEF08A' : '#FBCFE8';
          ctx.fillStyle = flCol;
          ctx.beginPath();
          ctx.arc(sx + 36, GROUND_Y + 26, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }

        // 穿管星光擴散環
        passRings.forEach(pr => {
          const a = Math.max(0, pr.life / pr.maxLife);
          drawShockwave(ctx, pr.x, pr.y, pr.r, a * 0.9, pr.color, 5 * a);
        });

        // 飛行尾流光點
        trailDots.forEach(td => {
          const a = Math.max(0, td.life / td.maxLife);
          if (td.star) {
            drawSparkle4(ctx, td.x, td.y, td.r * (0.6 + 0.6 * a), td.color, a * 0.85, elapsed * 5);
          } else {
            ctx.save();
            ctx.globalAlpha = a * 0.72;
            ctx.fillStyle = td.color;
            ctx.beginPath();
            ctx.arc(td.x, td.y, safeR(td.r * a), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        });

        // 拍翅飄落羽毛粒子
        feathers.forEach(f => {
          const a = Math.max(0, f.life / f.maxLife);
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.fillStyle = f.color;
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(0, 0, safeR(f.size), safeR(f.size * 0.45), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });

        // 左上角手繪立體愛心護盾顯示（零缺字風險）
        api.draw.roundRect(ctx, 20, 16, 152, 44, 22, 'rgba(255,255,255,0.94)', '#FB7185', 3);
        for (let h = 0; h < 3; h++) {
          drawHeartIcon(ctx, 56 + h * 40, 39, 25, h < hearts);
        }

        // 連穿連擊徽章（置於頂部中央，不擋飛行視線）
        if (passStreak >= 2) {
          api.draw.roundRect(ctx, 326, 16, 148, 36, 18, '#F97316', '#FFFFFF', 2.8);
          api.draw.text(ctx, `🔥 連穿 x${passStreak}`, 400, 34, 17, '#FFFFFF', 'center', '#9A3412', 3);
        }

        // 繪製精緻立體拍拍小黃鳥（含伸展回彈與滑翔傾角）
        const blinkHide = invuln > 0 && Math.floor(elapsed * 16) % 2 === 0;
        if (!blinkHide) {
          const shadowScale = Math.max(0.35, 1 - (GROUND_Y - bird.y) / 420);
          ctx.fillStyle = 'rgba(0,0,0,0.14)';
          ctx.beginPath();
          ctx.ellipse(bird.x, GROUND_Y + 4, safeR(22 * shadowScale), safeR(6 * shadowScale), 0, 0, Math.PI * 2);
          ctx.fill();

          // 連穿 3 根以上開啟溫暖彩虹加速光暈
          if (passStreak >= 3) {
            const auraR = safeR(32 + Math.sin(elapsed * 10) * 3);
            const aura = ctx.createRadialGradient(bird.x, bird.y, 12, bird.x, bird.y, auraR);
            aura.addColorStop(0, 'rgba(250,204,21,0.45)');
            aura.addColorStop(1, 'rgba(250,204,21,0)');
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(bird.x, bird.y, auraR, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.save();
          ctx.translate(bird.x, bird.y);
          ctx.rotate(bird.rot);
          ctx.scale(bird.scaleX, bird.scaleY);

          // 俏皮小尾羽
          ctx.fillStyle = '#F59E0B';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-18, 2);
          ctx.lineTo(-31, -6);
          ctx.lineTo(-28, 3);
          ctx.lineTo(-32, 10);
          ctx.lineTo(-17, 9);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // 頭頂呆萌雙羽毛冠
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.ellipse(-3, -24, 4, 8, -0.35, 0, Math.PI * 2);
          ctx.ellipse(3, -24, 3.5, 7, 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // 圓滾滾漸層小鳥身體
          api.draw.glossyBall(ctx, 0, 0, bird.r + 3, '#FACC15', '#FFFFFF');

          // 奶油白圓潤小肚肚
          ctx.fillStyle = 'rgba(255,255,255,0.72)';
          ctx.beginPath();
          ctx.ellipse(4, 10, 14, 10, -0.15, 0, Math.PI * 2);
          ctx.fill();

          // 雙層橘紅立體小嘴喙（朝右微笑）
          ctx.fillStyle = '#FB923C';
          ctx.strokeStyle = '#C2410C';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(17, -6);
          ctx.quadraticCurveTo(33, -2, 31, 2);
          ctx.lineTo(17, 3);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#EA580C';
          ctx.beginPath();
          ctx.moveTo(17, 2);
          ctx.quadraticCurveTo(28, 8, 18, 9);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // 閃亮水汪汪大眼睛與粉嫩腮紅
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(9, -6, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(11, -6, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(9.8, -7.8, 1.8, 0, Math.PI * 2);
          ctx.arc(12.2, -4.5, 0.9, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = 'rgba(251,113,133,0.62)';
          ctx.beginPath();
          ctx.ellipse(6, 5, 6, 3.8, 0, 0, Math.PI * 2);
          ctx.fill();

          // 立體羽毛拍動小翅膀
          const wingAng = bird.wingAnim > 0 ? -0.78 * (bird.wingAnim / 0.28) : Math.sin(elapsed * 8) * 0.16;
          ctx.save();
          ctx.translate(-6, 2);
          ctx.rotate(wingAng);
          ctx.fillStyle = '#FEF08A';
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.ellipse(-4, 0, 12.5, 7.8, -0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          ctx.restore();
        }

        if (!started) {
          api.draw.pillButton(ctx, 250, 320, 300, 62, '👆 點一下開始拍翅膀！', '#EC4899', '#FFFFFF', true);
        }
      });
    }
  });

  // ===========================================================================
  // 024 彩虹打磚塊派對 (GitHub Breakout)
  // ===========================================================================
  registerGame({
    id: 'g024',
    num: 24,
    title: '彩虹打磚塊派對',
    category: 'github',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 5–12歲',
    sourceTag: 'GitHub Breakout',
    icon: '🧱',
    bgmTrack: 3,
    controlsHint: '移動滑鼠、觸控拖曳或按左右鍵移動微笑反彈板',
    rulesText: '左右移動微笑反彈板把彈力球彈上去，接住掉落的變寬板、分裂雙球與愛心道具，打碎所有馬卡龍磚塊！',
    setup(api) {
      const lv = api.level;
      api.enableDPad('lr');

      const MACARON = ['#FDA4AF', '#FCD34D', '#6EE7B7', '#7DD3FC', '#C4B5FD', '#F9A8D4'];
      const rows = Math.min(6, 3 + Math.floor((lv - 1) / 2));
      const cols = Math.min(9, 6 + Math.floor(lv / 3));
      const marginX = 64;
      const gap = 8;
      const brickW = (api.W - marginX * 2 - gap * (cols - 1)) / cols;
      const brickH = 26;

      let hearts = 3;
      let score = 0;
      let hitCombo = 0;
      const bricks = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (lv === 2 && (r + c) % 4 === 3) continue;
          const tough = lv >= 5 && r === 0 && (c % 2 === 0) ? 2 : 1;
          bricks.push({
            x: marginX + c * (brickW + gap),
            y: 62 + r * (brickH + gap),
            w: brickW,
            h: brickH,
            hp: tough,
            maxHp: tough,
            hitFlash: 0,
            color: MACARON[r % MACARON.length]
          });
        }
      }
      const totalBricks = bricks.length;

      const paddle = {
        x: api.W / 2,
        y: 448,
        baseW: Math.max(112, 148 - lv * 3),
        w: Math.max(112, 148 - lv * 3),
        h: 22,
        wideTimer: 0,
        bounceY: 0,
        squash: 0,
        glowFlash: 0
      };

      const baseSpeed = 285 + lv * 14;
      const balls = [];
      const drops = [];
      const debris = [];
      const shockwaves = [];

      function spawnStuckBall() {
        balls.push({
          x: paddle.x,
          y: paddle.y - 20,
          vx: baseSpeed * 0.55 * (Math.random() < 0.5 ? -1 : 1),
          vy: -baseSpeed * 0.85,
          r: 10,
          color: '#EF4444',
          stuckTimer: 0.45,
          trail: []
        });
      }
      spawnStuckBall();

      function updateHUD() {
        const left = bricks.length;
        api.setScore(`剩 ${left} 塊`, `護盾 ${'❤️'.repeat(Math.max(0, hearts))}`);
        safeIntensity(Math.min(1, 1 - left / Math.max(1, totalBricks)));
      }
      updateHUD();
      api.setPrompt('移動微笑反彈板把球彈上去，接住掉下來的彩色道具膠囊會更強喔！', true);

      function addBrickDebris(br) {
        const cx = br.x + br.w / 2;
        const cy = br.y + br.h / 2;
        for (let i = 0; i < 7; i++) {
          const ang = (Math.PI * 2 * i) / 7 + (Math.random() - 0.5) * 0.5;
          const spd = 85 + Math.random() * 145;
          debris.push({
            x: cx + (Math.random() - 0.5) * br.w * 0.6,
            y: cy + (Math.random() - 0.5) * br.h * 0.5,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 65,
            w: 7 + Math.random() * 6,
            h: 5 + Math.random() * 5,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 14,
            color: br.color,
            life: 0.52 + Math.random() * 0.25,
            maxLife: 0.77
          });
        }
        if (debris.length > 90) debris.splice(0, debris.length - 90);
      }

      function applyPowerUp(type) {
        paddle.glowFlash = 1;
        paddle.squash = 0.85;
        if (type === 'wide') {
          paddle.w = Math.min(250, paddle.baseW + 76);
          paddle.wideTimer = 14;
          shockwaves.push({ x: paddle.x, y: paddle.y, r: 16, maxR: 110, life: 0.45, maxLife: 0.45, color: '#38BDF8' });
          api.sfx('magic');
          safeFlash(api, '#BAE6FD', 0.18);
          api.popupText(paddle.x, paddle.y - 32, '↔️ 超寬微笑板！', '#0284C7');
          api.speak('反彈板變超寬囉！');
        } else if (type === 'multi') {
          const src = balls[0] || { x: paddle.x, y: paddle.y - 24, vx: 160, vy: -260 };
          if (balls.length < 6) {
            balls.push({
              x: src.x,
              y: src.y,
              vx: -Math.abs(src.vx) - 45,
              vy: -Math.abs(src.vy || baseSpeed * 0.8),
              r: 10,
              color: '#8B5CF6',
              stuckTimer: 0,
              trail: []
            });
            balls.push({
              x: src.x,
              y: src.y,
              vx: Math.abs(src.vx) + 45,
              vy: -Math.abs(src.vy || baseSpeed * 0.8),
              r: 10,
              color: '#10B981',
              stuckTimer: 0,
              trail: []
            });
          }
          shockwaves.push({ x: paddle.x, y: paddle.y, r: 16, maxR: 105, life: 0.45, maxLife: 0.45, color: '#A855F7' });
          api.sfx('star');
          safeFlash(api, '#E9D5FF', 0.18);
          api.popupText(paddle.x, paddle.y - 32, '⚽ 分裂雙倍彈力球！', '#7C3AED');
          api.speak('分裂雙球出發！');
        } else if (type === 'heart') {
          hearts = Math.min(5, hearts + 1);
          updateHUD();
          shockwaves.push({ x: paddle.x, y: paddle.y, r: 16, maxR: 100, life: 0.45, maxLife: 0.45, color: '#FB7185' });
          api.sfx('coin');
          api.popupText(paddle.x, paddle.y - 32, '❤️ 愛心 +1！', '#E11D48');
          api.speak('接到愛心能量！');
        }
      }

      api.onPointerMove((px) => {
        paddle.x = Math.max(paddle.w / 2 + 12, Math.min(api.W - paddle.w / 2 - 12, px));
      });
      api.onPointerDown((px) => {
        paddle.x = Math.max(paddle.w / 2 + 12, Math.min(api.W - paddle.w / 2 - 12, px));
        balls.forEach(b => { b.stuckTimer = 0; });
      });

      api.onUpdate((rawDt) => {
        const dt = clampDt(rawDt);
        if (api.keys.ArrowLeft || api.keys.a || api.keys.A) {
          paddle.x = Math.max(paddle.w / 2 + 12, paddle.x - 460 * dt);
        }
        if (api.keys.ArrowRight || api.keys.d || api.keys.D) {
          paddle.x = Math.min(api.W - paddle.w / 2 - 12, paddle.x + 460 * dt);
        }

        if (paddle.wideTimer > 0) {
          paddle.wideTimer -= dt;
          if (paddle.wideTimer <= 0) paddle.w = paddle.baseW;
        }
        if (paddle.bounceY > 0.05) paddle.bounceY *= Math.exp(-16 * dt);
        else paddle.bounceY = 0;
        if (paddle.squash > 0) paddle.squash = Math.max(0, paddle.squash - dt * 5.2);
        if (paddle.glowFlash > 0) paddle.glowFlash = Math.max(0, paddle.glowFlash - dt * 3.2);

        for (let k = 0; k < bricks.length; k++) {
          if (bricks[k].hitFlash > 0) bricks[k].hitFlash = Math.max(0, bricks[k].hitFlash - dt * 5);
        }

        for (let i = debris.length - 1; i >= 0; i--) {
          const d = debris[i];
          d.life -= dt;
          if (d.life <= 0) { debris.splice(i, 1); continue; }
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.vy += 420 * dt;
          d.rot += d.vrot * dt;
        }

        for (let i = shockwaves.length - 1; i >= 0; i--) {
          const sw = shockwaves[i];
          sw.life -= dt;
          if (sw.life <= 0) { shockwaves.splice(i, 1); continue; }
          const p = 1 - sw.life / sw.maxLife;
          sw.r = 10 + (sw.maxR - 10) * (1 - Math.pow(1 - p, 2.2));
        }

        // 更新彈力球
        for (let i = balls.length - 1; i >= 0; i--) {
          const b = balls[i];
          if (b.stuckTimer > 0) {
            b.stuckTimer -= dt;
            b.x = paddle.x;
            b.y = paddle.y - paddle.h / 2 - b.r - 2;
            continue;
          }

          b.trail.push({ x: b.x, y: b.y });
          if (b.trail.length > 10) b.trail.shift();

          b.x += b.vx * dt;
          b.y += b.vy * dt;

          if (b.x - b.r < 12) { b.x = 12 + b.r; b.vx = Math.abs(b.vx); api.sfx('bounce'); }
          if (b.x + b.r > api.W - 12) { b.x = api.W - 12 - b.r; b.vx = -Math.abs(b.vx); api.sfx('bounce'); }
          if (b.y - b.r < 48) { b.y = 48 + b.r; b.vy = Math.abs(b.vy); api.sfx('bounce'); }

          // 與微笑反彈板碰撞（加入彈性下陷回彈與擊球霓虹火花）
          if (
            b.vy > 0 &&
            b.y + b.r >= paddle.y - paddle.h / 2 &&
            b.y - b.r <= paddle.y + paddle.h / 2 + 6 &&
            b.x >= paddle.x - paddle.w / 2 - 8 &&
            b.x <= paddle.x + paddle.w / 2 + 8
          ) {
            let hitRatio = Math.max(-0.85, Math.min(0.85, (b.x - paddle.x) / (paddle.w / 2)));
            if (Math.abs(hitRatio) < 0.16) {
              hitRatio = (hitRatio >= 0 ? 1 : -1) * 0.22;
            }
            const spd = Math.hypot(b.vx, b.vy);
            b.vx = spd * Math.sin(hitRatio * 1.05);
            b.vy = -Math.max(150, spd * Math.cos(hitRatio * 1.05));
            b.y = paddle.y - paddle.h / 2 - b.r - 1;
            hitCombo = 0;
            paddle.bounceY = 7.5;
            paddle.squash = 1;
            paddle.glowFlash = 0.85;
            shockwaves.push({ x: b.x, y: paddle.y - paddle.h / 2, r: 6, maxR: 42, life: 0.28, maxLife: 0.28, color: '#FFFFFF' });
            api.particles(b.x, paddle.y - paddle.h / 2, ['#FACC15', '#FFFFFF', '#38BDF8'], 7);
            api.sfx('bounce');
          }

          // 與磚塊碰撞
          for (let k = bricks.length - 1; k >= 0; k--) {
            const br = bricks[k];
            if (
              b.x + b.r > br.x &&
              b.x - b.r < br.x + br.w &&
              b.y + b.r > br.y &&
              b.y - b.r < br.y + br.h
            ) {
              const overlapX = Math.min(b.x + b.r - br.x, br.x + br.w - (b.x - b.r));
              const overlapY = Math.min(b.y + b.r - br.y, br.y + br.h - (b.y - b.r));
              if (overlapX < overlapY) b.vx = -b.vx;
              else b.vy = -b.vy;

              if (Math.abs(b.vy) < 110) b.vy = (b.vy >= 0 ? 1 : -1) * 130;

              br.hp--;
              br.hitFlash = 1;
              if (br.hp <= 0) {
                const cx = br.x + br.w / 2;
                const cy = br.y + br.h / 2;
                hitCombo++;
                const bonus = Math.min(35, (hitCombo - 1) * 5);
                score += 15 + bonus;
                addBrickDebris(br);
                shockwaves.push({ x: cx, y: cy, r: 8, maxR: hitCombo >= 3 ? 62 : 44, life: 0.34, maxLife: 0.34, color: br.color });
                api.particles(cx, cy, [br.color, '#FFFFFF', '#FACC15'], hitCombo >= 3 ? 18 : 14);
                api.sfx('pop');
                playPenta(api, Math.min(10, hitCombo - 1), 0.18, 'triangle');
                if (hitCombo >= 2) {
                  api.popupText(cx, cy - 12, `🔥 ${hitCombo} 連擊 +${15 + bonus}`, hitCombo >= 4 ? '#EA580C' : '#DB2777');
                }
                if (hitCombo >= 3) {
                  safeShake(api, Math.min(4.8, 2.2 + hitCombo * 0.4));
                  safeHitstop(api, 0.028);
                  if (hitCombo >= 5) safeFlash(api, '#FEF08A', 0.15);
                } else {
                  safeShake(api, 1.5);
                }

                bricks.splice(k, 1);

                // 32% 機率掉落道具膠囊
                if (Math.random() < 0.32) {
                  const types = ['wide', 'multi', 'heart'];
                  const pick = types[Math.floor(Math.random() * types.length)];
                  drops.push({ x: cx, y: cy, vy: 135, type: pick, phase: Math.random() * 6 });
                }
                updateHUD();
                if (bricks.length === 0) {
                  safeHitstop(api, 0.05);
                  safeShake(api, 5);
                  safeFlash(api, '#FFFFFF', 0.28);
                  api.winLevel(3, score + totalBricks * 5, '太強啦！馬卡龍磚塊全部清空囉！');
                  return;
                }
              } else {
                safeShake(api, 1.5);
                api.particles(br.x + br.w / 2, br.y + br.h / 2, '#FFFFFF', 6);
                api.sfx('click');
              }
              break;
            }
          }

          // 全方位防水平卡死：確保任何反彈後球永遠保有足夠垂直速度
          if (Math.abs(b.vy) < 110) {
            const targetSpd = Math.max(baseSpeed, Math.hypot(b.vx, b.vy));
            b.vy = (b.vy >= 0 ? 1 : -1) * 135;
            const remVx = Math.sqrt(Math.max(10000, targetSpd * targetSpd - b.vy * b.vy));
            b.vx = (b.vx >= 0 ? 1 : -1) * remVx;
          }

          if (b.y - b.r > api.H + 15) {
            balls.splice(i, 1);
          }
        }

        if (balls.length === 0) {
          hearts--;
          hitCombo = 0;
          updateHUD();
          if (hearts <= 0) {
            api.loseLevel('彈力球都掉下去囉，再挑戰一次把彩虹磚塊全部打碎吧！');
            return;
          } else {
            api.sfx('wrong');
            safeShake(api, 3.5);
            api.popupText(paddle.x, paddle.y - 40, `❤️ 補發新球！剩 ${hearts} 顆心`, '#E11D48');
            spawnStuckBall();
          }
        }

        // 更新掉落道具膠囊
        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.y += d.vy * dt;
          if (
            Math.abs(d.x - paddle.x) <= paddle.w / 2 + 20 &&
            Math.abs(d.y - paddle.y) <= paddle.h / 2 + 20
          ) {
            applyPowerUp(d.type);
            drops.splice(i, 1);
          } else if (d.y > api.H + 30) {
            drops.splice(i, 1);
          }
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'candy', elapsed);

        // 頂部邊框與愛心欄
        api.draw.roundRect(ctx, 12, 10, api.W - 24, 34, 16, 'rgba(255,255,255,0.92)', '#F9A8D4', 2.5);
        api.draw.text(ctx, `❤️ 護盾：${'❤️'.repeat(Math.max(0, hearts))}   ✨ 接住掉落道具膠囊變超強！`, api.W / 2, 27, 17, '#334155');

        // 繪製立體果凍馬卡龍磚塊與可愛五官表情
        bricks.forEach(br => {
          const jx = br.hitFlash > 0 ? Math.sin(elapsed * 55) * 2.5 * br.hitFlash : 0;
          api.draw.roundRect(ctx, br.x + 1 + jx, br.y + 4, br.w, br.h, 9, 'rgba(0,0,0,0.14)');
          api.draw.roundRect(ctx, br.x + jx, br.y, br.w, br.h, 9, br.color, '#FFFFFF', 2.5);
          api.draw.roundRect(ctx, br.x + 6 + jx, br.y + 3, Math.max(8, br.w - 12), 6, 3, 'rgba(255,255,255,0.56)');
          if (br.hitFlash > 0) {
            ctx.save();
            ctx.globalAlpha = br.hitFlash * 0.55;
            api.draw.roundRect(ctx, br.x + jx, br.y, br.w, br.h, 9, '#FFFFFF');
            ctx.restore();
          }
          // 雙血磚受傷一次後顯示可愛裂紋提示
          if (br.maxHp > 1 && br.hp === 1) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(br.x + br.w * 0.25, br.y + 4);
            ctx.lineTo(br.x + br.w * 0.34, br.y + br.h * 0.52);
            ctx.lineTo(br.x + br.w * 0.22, br.y + br.h - 4);
            ctx.stroke();
            ctx.restore();
          }
          api.draw.cuteFace(ctx, br.x + br.w / 2 + jx, br.y + br.h / 2 + 1, 11, br.hp > 1 ? 'wink' : 'happy');
          if (br.hp > 1) {
            api.draw.star(ctx, br.x + br.w - 11 + jx, br.y + 8, 6.5, 3, 5, '#FACC15', '#FFFFFF');
          }
        });

        // 碎磚飛散碎片
        debris.forEach(d => {
          const a = Math.max(0, d.life / d.maxLife);
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(d.x, d.y);
          ctx.rotate(d.rot);
          api.draw.roundRect(ctx, -d.w / 2, -d.h / 2, d.w, d.h, 3, d.color, '#FFFFFF', 1.5);
          ctx.restore();
        });

        // 衝擊波環
        shockwaves.forEach(sw => {
          const a = Math.max(0, sw.life / sw.maxLife);
          drawShockwave(ctx, sw.x, sw.y, sw.r, a * 0.85, sw.color, 4 * a);
        });

        // 繪製發光掉落道具膠囊（附外圍發光光暈與旋轉閃星）
        drops.forEach(d => {
          const cfg = d.type === 'wide'
            ? { label: '↔ 變寬', bg: '#38BDF8', glow: 'rgba(56,189,248,0.45)' }
            : d.type === 'multi'
              ? { label: '⚽ 雙球', bg: '#A855F7', glow: 'rgba(168,85,247,0.45)' }
              : { label: '❤️ 愛心', bg: '#FB7185', glow: 'rgba(251,113,133,0.45)' };
          const swayX = Math.sin(elapsed * 5 + (d.phase || 0)) * 3;
          const dx = d.x + swayX;
          const haloR = safeR(28 + Math.sin(elapsed * 8 + (d.phase || 0)) * 4);
          const dg = ctx.createRadialGradient(dx, d.y, 4, dx, d.y, haloR);
          dg.addColorStop(0, cfg.glow);
          dg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = dg;
          ctx.beginPath();
          ctx.arc(dx, d.y, haloR, 0, Math.PI * 2);
          ctx.fill();

          api.draw.roundRect(ctx, dx - 36, d.y - 12, 72, 28, 14, 'rgba(0,0,0,0.16)');
          api.draw.roundRect(ctx, dx - 36, d.y - 15, 72, 28, 14, cfg.bg, '#FFFFFF', 2.6);
          api.draw.roundRect(ctx, dx - 28, d.y - 12, 56, 7, 4, 'rgba(255,255,255,0.45)');
          api.draw.text(ctx, cfg.label, dx, d.y, 15, '#FFFFFF');
          drawSparkle4(ctx, dx + 34, d.y - 12, 5, '#FEF08A', 0.9, elapsed * 4);
        });

        // 繪製精緻立體微笑反彈板（含擊球彈性下陷回彈與霓虹光邊）
        const sq = Math.sin(paddle.squash * Math.PI);
        const drawSx = 1 + sq * 0.08;
        const drawSy = 1 - sq * 0.14;
        const padCol = paddle.wideTimer > 0 ? '#38BDF8' : '#FB7185';
        const neonCol = paddle.wideTimer > 0 ? '#38BDF8' : '#F472B6';

        ctx.save();
        ctx.translate(paddle.x, paddle.y + paddle.bounceY);
        ctx.scale(drawSx, drawSy);

        // 霓虹外光邊
        const neonAlpha = paddle.wideTimer > 0 ? (0.45 + 0.3 * Math.sin(elapsed * 8)) : (0.18 + paddle.glowFlash * 0.55);
        ctx.save();
        ctx.globalAlpha = neonAlpha;
        api.draw.roundRect(ctx, -paddle.w / 2 - 5, -paddle.h / 2 - 5, paddle.w + 10, paddle.h + 10, 16, null, neonCol, 5);
        ctx.restore();

        api.draw.roundRect(ctx, -paddle.w / 2, -paddle.h / 2 + 5, paddle.w, paddle.h, 12, 'rgba(0,0,0,0.18)');
        api.draw.roundRect(ctx, -paddle.w / 2, -paddle.h / 2, paddle.w, paddle.h, 12, padCol, '#FFFFFF', 3);
        api.draw.roundRect(ctx, -paddle.w / 2 + 14, -paddle.h / 2 + 3, Math.max(12, paddle.w - 28), 6, 3, 'rgba(255,255,255,0.52)');
        api.draw.glossyBall(ctx, -paddle.w / 2 + 10, 0, 11, '#FACC15', '#FFFFFF');
        api.draw.glossyBall(ctx, paddle.w / 2 - 10, 0, 11, '#FACC15', '#FFFFFF');
        api.draw.cuteFace(ctx, 0, 1, 15, paddle.wideTimer > 0 || paddle.glowFlash > 0.3 ? 'excited' : 'happy');

        // 變寬剩餘時間小亮條
        if (paddle.wideTimer > 0) {
          const wt = Math.max(0, Math.min(1, paddle.wideTimer / 14));
          api.draw.roundRect(ctx, -paddle.w * 0.34, paddle.h / 2 + 4, Math.max(6, paddle.w * 0.68 * wt), 4, 2, '#38BDF8');
        }
        ctx.restore();

        // 繪製閃亮彈力球與高速火球拖尾殘影
        const isFireball = hitCombo >= 4;
        balls.forEach(b => {
          // 9 節漸變拖尾殘影
          for (let ti = 0; ti < b.trail.length; ti++) {
            const pt = b.trail[ti];
            const ratio = (ti + 1) / (b.trail.length + 1);
            ctx.save();
            ctx.globalAlpha = ratio * (isFireball ? 0.55 : 0.36);
            ctx.fillStyle = isFireball ? (ti % 2 === 0 ? '#FB923C' : '#FACC15') : b.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, safeR(b.r * (0.35 + 0.65 * ratio)), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          if (isFireball) {
            const fr = safeR(b.r * 1.9 + Math.sin(elapsed * 18) * 2);
            const fg = ctx.createRadialGradient(b.x, b.y, 3, b.x, b.y, fr);
            fg.addColorStop(0, 'rgba(254,240,138,0.85)');
            fg.addColorStop(0.55, 'rgba(249,115,22,0.5)');
            fg.addColorStop(1, 'rgba(249,115,22,0)');
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.arc(b.x, b.y, fr, 0, Math.PI * 2);
            ctx.fill();
          }
          api.draw.glossyBall(ctx, b.x, b.y, b.r, isFireball ? '#F97316' : b.color, '#FFFFFF');
        });
      });
    }
  });

  // ===========================================================================
  // 025 小恐龍跳仙人掌 (Chrome 離線彩蛋 — 王牌代表作)
  // ===========================================================================
  registerGame({
    id: 'g025',
    num: 25,
    title: '小恐龍跳仙人掌',
    category: 'github',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: 'Chrome 離線彩蛋',
    icon: '🦖',
    bgmTrack: 6,
    controlsHint: '點擊畫面、按空白鍵或跳躍鈕（可連按二段跳！）',
    rulesText: '點擊畫面或按空白鍵讓小恐龍跳起來（空中再按一次還能二段跳！），閃避仙人掌與翼龍衝過終點旗幟！',
    setup(api) {
      const lv = api.level;
      api.enableDPad('lr_jump');

      const GROUND_Y = 408;
      const runSpeed = 275 + lv * 16;
      const obstacleCount = 8 + lv * 2;
      let hearts = 3;
      let invuln = 0;
      let score = 0;
      let distTraveled = 0;
      let dodgeStreak = 0;

      const dino = {
        x: 138,
        y: GROUND_Y,
        vy: 0,
        jumpsLeft: 2,
        spinAngle: 0,
        scaleX: 1,
        scaleY: 1,
        wasInAir: false
      };

      // 3A 動態粒子與彩蛋狀態
      const dusts = [];
      const rings = [];
      const afterimages = [];
      const speedLines = Array.from({ length: 10 }, (_, i) => ({
        x: (i * 97) % 860,
        y: 120 + (i * 53) % 260,
        len: 36 + (i % 4) * 20,
        spd: 540 + (i % 3) * 140
      }));
      let runDustAccum = 0;
      let afterimageAccum = 0;

      const obstacles = [];
      const stars = [];
      let curX = 560;
      for (let i = 0; i < obstacleCount; i++) {
        const allowBird = lv >= 3 && i > 1 && Math.random() < 0.34;
        if (allowBird) {
          const flyHigh = Math.random() < 0.45;
          obstacles.push({
            type: 'ptero',
            x: curX,
            y: flyHigh ? GROUND_Y - 96 : GROUND_Y - 52,
            w: 44,
            h: 36,
            passed: false
          });
        } else {
          const doubleCactus = lv >= 2 && Math.random() < 0.35;
          obstacles.push({
            type: doubleCactus ? 'cactus2' : 'cactus1',
            x: curX,
            y: GROUND_Y - 26,
            w: doubleCactus ? 56 : 34,
            h: 50,
            passed: false
          });
        }
        stars.push({
          x: curX + 110,
          y: GROUND_Y - (Math.random() < 0.5 ? 115 : 42),
          collected: false
        });
        curX += Math.max(250, 340 - lv * 7) + Math.random() * 90;
      }
      const finishX = curX + 120;
      const totalRunDist = finishX - dino.x;

      function spawnDust(x, y, count, burstSpread) {
        const cols = ['#FDE68A', '#FDBA74', '#FFFBEB', '#F59E0B'];
        for (let i = 0; i < count; i++) {
          const vx = burstSpread ? ((Math.random() - 0.5) * 170 - 60) : (-80 - Math.random() * 95);
          dusts.push({
            x: x + (Math.random() - 0.5) * 18,
            y: y - 2 - Math.random() * 5,
            vx,
            vy: -25 - Math.random() * (burstSpread ? 85 : 45),
            r: 3.5 + Math.random() * 4.5,
            color: cols[i % cols.length],
            life: 0.36 + Math.random() * 0.24,
            maxLife: 0.6
          });
        }
        if (dusts.length > 60) dusts.splice(0, dusts.length - 60);
      }

      function updateHUD() {
        const pct = Math.min(100, Math.round((distTraveled / totalRunDist) * 100));
        api.setScore(`進度 ${pct}%`, `護盾 ${'❤️'.repeat(Math.max(0, hearts))}`);
        safeIntensity(Math.min(1, pct / 100));
      }
      updateHUD();
      api.setPrompt('點一下跳躍，在空中再點一下還能「二段跳」飛更高喔！衝向終點旗幟吧！', true);

      function jump() {
        if (dino.jumpsLeft > 0) {
          const isSecond = dino.jumpsLeft === 1;
          dino.vy = isSecond ? -435 : -465;
          dino.jumpsLeft--;
          dino.scaleX = isSecond ? 0.86 : 0.78;
          dino.scaleY = isSecond ? 1.2 : 1.26;
          if (isSecond) {
            dino.spinAngle = Math.PI * 2;
            rings.push({ x: dino.x, y: dino.y - 22, r: 10, maxR: 62, life: 0.38, maxLife: 0.38, color: '#FACC15' });
            api.sfx('star');
            playPenta(api, 7, 0.18, 'sine');
            api.particles(dino.x, dino.y - 20, '#FACC15', 14);
            api.popupText(dino.x, dino.y - 55, '✨ 二段跳！', '#D97706');
          } else {
            spawnDust(dino.x, GROUND_Y, 8, true);
            rings.push({ x: dino.x, y: GROUND_Y - 2, r: 8, maxR: 42, life: 0.28, maxLife: 0.28, color: '#FDE68A' });
            api.sfx('jump');
          }
        }
      }

      api.onPointerDown(() => jump());
      api.onKeyDown((key) => {
        if (key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W') {
          jump();
        }
      });

      api.onUpdate((rawDt) => {
        const dt = clampDt(rawDt);
        if (invuln > 0) invuln = Math.max(0, invuln - dt);
        if (dino.spinAngle > 0) dino.spinAngle = Math.max(0, dino.spinAngle - dt * 12);

        // 彈性形變平滑回彈
        dino.scaleX += (1 - dino.scaleX) * Math.min(1, dt * 13);
        dino.scaleY += (1 - dino.scaleY) * Math.min(1, dt * 13);

        const wasAir = dino.y < GROUND_Y - 1;
        distTraveled += runSpeed * dt;
        dino.vy += 1120 * dt;
        dino.y += dino.vy * dt;
        if (dino.y >= GROUND_Y) {
          dino.y = GROUND_Y;
          dino.vy = 0;
          dino.jumpsLeft = 2;
          dino.spinAngle = 0;
          if (wasAir) {
            // 落地壓扁回彈＋揚塵噴濺
            dino.scaleX = 1.28;
            dino.scaleY = 0.74;
            spawnDust(dino.x, GROUND_Y, 10, true);
            safeShake(api, 1.3);
          } else {
            // 奔跑揚塵節奏
            runDustAccum += dt;
            if (runDustAccum >= 0.14) {
              runDustAccum = 0;
              spawnDust(dino.x - 14, GROUND_Y, 2, false);
            }
          }
        }

        // 閃電加速尾跡或空中翻滾殘影
        if (dodgeStreak >= 3 || dino.spinAngle > 0.2) {
          afterimageAccum += dt;
          if (afterimageAccum >= 0.04) {
            afterimageAccum = 0;
            afterimages.push({
              x: dino.x,
              y: dino.y,
              spin: dino.spinAngle,
              color: dodgeStreak >= 3 ? '#38BDF8' : '#FACC15',
              life: 0.24,
              maxLife: 0.24
            });
            if (afterimages.length > 10) afterimages.shift();
          }
        }

        for (let i = afterimages.length - 1; i >= 0; i--) {
          afterimages[i].life -= dt;
          afterimages[i].x -= runSpeed * 0.55 * dt;
          if (afterimages[i].life <= 0) afterimages.splice(i, 1);
        }

        for (let i = dusts.length - 1; i >= 0; i--) {
          const du = dusts[i];
          du.life -= dt;
          if (du.life <= 0) { dusts.splice(i, 1); continue; }
          du.x += du.vx * dt;
          du.y += du.vy * dt;
          du.vy += 140 * dt;
        }

        for (let i = rings.length - 1; i >= 0; i--) {
          const rg = rings[i];
          rg.life -= dt;
          if (rg.life <= 0) { rings.splice(i, 1); continue; }
          rg.x -= runSpeed * 0.35 * dt;
          const p = 1 - rg.life / rg.maxLife;
          rg.r = 10 + (rg.maxR - 10) * (1 - Math.pow(1 - p, 2.2));
        }

        speedLines.forEach(sl => {
          sl.x -= sl.spd * dt;
          if (sl.x + sl.len < -60) {
            sl.x = api.W + 80 + Math.random() * 140;
            sl.y = 90 + Math.random() * 290;
          }
        });

        // 收集獎勵星星
        stars.forEach(st => {
          st.x -= runSpeed * dt;
          if (!st.collected && Math.hypot(st.x - dino.x, st.y - (dino.y - 26)) < 40) {
            st.collected = true;
            score += 15;
            rings.push({ x: st.x, y: st.y, r: 8, maxR: 48, life: 0.32, maxLife: 0.32, color: '#FACC15' });
            api.sfx('coin');
            playPenta(api, 8, 0.18, 'sine');
            api.particles(st.x, st.y, '#FACC15', 12);
          }
        });

        // 障礙物更新與碰撞
        for (let i = 0; i < obstacles.length; i++) {
          const ob = obstacles[i];
          ob.x -= runSpeed * dt;
          if (!ob.passed && ob.x + ob.w < dino.x - 20) {
            ob.passed = true;
            dodgeStreak++;
            score += 10 + Math.min(20, (dodgeStreak - 1) * 3);
            playPenta(api, Math.min(10, dodgeStreak - 1), 0.2, 'triangle');
            rings.push({ x: dino.x, y: dino.y - 22, r: 12, maxR: 58, life: 0.36, maxLife: 0.36, color: dodgeStreak >= 3 ? '#38BDF8' : '#4ADE80' });
            if (dodgeStreak >= 2) {
              api.popupText(dino.x + 12, dino.y - 72, `⚡ 跨障 x${dodgeStreak}！`, dodgeStreak >= 4 ? '#0284C7' : '#16A34A');
            }
          }

          if (invuln <= 0) {
            const dx = Math.abs(dino.x - ob.x);
            const dinoCenterY = dino.y - 28;
            const dy = Math.abs(dinoCenterY - ob.y);
            if (dx < ob.w * 0.36 + 11 && dy < ob.h * 0.35 + 11) {
              hearts--;
              dodgeStreak = 0;
              invuln = 1.25;
              dino.vy = -260;
              dino.scaleX = 1.26;
              dino.scaleY = 0.76;
              api.sfx('wrong');
              safeShake(api, 4.6);
              safeHitstop(api, 0.04);
              safeFlash(api, '#FB7185', 0.24);
              rings.push({ x: dino.x, y: dinoCenterY, r: 14, maxR: 75, life: 0.4, maxLife: 0.4, color: '#EF4444' });
              api.particles(dino.x, dinoCenterY, '#EF4444', 18);
              updateHUD();
              if (hearts <= 0) {
                api.loseLevel('小恐龍絆倒囉！記得善用空中二段跳，再衝刺一次吧！');
                return;
              } else {
                api.popupText(dino.x, dino.y - 65, `❤️ 護盾保護！剩 ${hearts} 顆心`, '#E11D48');
                api.speak('小心仙人掌，跳高一點喔！');
              }
            }
          }
        }

        updateHUD();
        if (distTraveled >= totalRunDist) {
          safeFlash(api, '#FEF08A', 0.3);
          safeShake(api, 3.5);
          api.winLevel(3, score + 100, '耶！小恐龍成功衝過沙漠終點線囉！');
        }
      });

      function drawCuteCactus(ctx, cx, groundY, scale, elapsed) {
        ctx.save();
        ctx.translate(cx, groundY);
        ctx.scale(scale, scale);

        // 沙地柔和陰影
        ctx.fillStyle = 'rgba(180,83,9,0.28)';
        ctx.beginPath();
        ctx.ellipse(0, 2, 21, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // 左右彎曲仙人掌手臂
        ctx.strokeStyle = '#15803D';
        ctx.lineWidth = 12;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-8, -22);
        ctx.lineTo(-18, -22);
        ctx.lineTo(-18, -36);
        ctx.moveTo(8, -18);
        ctx.lineTo(18, -18);
        ctx.lineTo(18, -31);
        ctx.stroke();

        ctx.strokeStyle = '#22C55E';
        ctx.lineWidth = 8;
        ctx.stroke();

        // 主幹與立體稜線紋理
        api.draw.roundRect(ctx, -11, -50, 22, 52, 11, '#22C55E', '#15803D', 2.5);
        api.draw.roundRect(ctx, -6, -45, 5, 40, 3, 'rgba(255,255,255,0.38)');
        ctx.strokeStyle = 'rgba(21,128,61,0.35)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(2, -44);
        ctx.lineTo(2, -4);
        ctx.stroke();
        // 點綴可愛小刺亮點
        ctx.fillStyle = 'rgba(254,249,195,0.85)';
        [[-10, -38], [10, -33], [-10, -14], [10, -12]].forEach(([sx, sy]) => {
          ctx.beginPath();
          ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
          ctx.fill();
        });

        // 頭頂迎風輕搖的雙層粉紅小花朵
        const sway = Math.sin((elapsed || 0) * 5 + cx * 0.05) * 1.8;
        const petals = 5;
        ctx.fillStyle = '#F472B6';
        for (let i = 0; i < petals; i++) {
          const a = (i * Math.PI * 2) / petals + sway * 0.05;
          ctx.beginPath();
          ctx.arc(sway + Math.cos(a) * 5.2, -52 + Math.sin(a) * 5.2, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#FBCFE8';
        for (let i = 0; i < petals; i++) {
          const a = (i * Math.PI * 2) / petals + 0.35;
          ctx.beginPath();
          ctx.arc(sway + Math.cos(a) * 3, -52 + Math.sin(a) * 3, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(sway, -52, 3.2, 0, Math.PI * 2);
        ctx.fill();

        // 仙人掌呆萌表情
        api.draw.cuteFace(ctx, 0, -29, 10, 'happy');
        ctx.restore();
      }

      function drawCutePtero(ctx, px, py, elapsed) {
        ctx.save();
        ctx.translate(px, py + Math.sin(elapsed * 9) * 6);
        const flapY = Math.sin(elapsed * 16) * 12;

        // 飛行氣流線
        ctx.strokeStyle = 'rgba(255,255,255,0.52)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(16, -6);
        ctx.lineTo(34, -6);
        ctx.moveTo(20, 4);
        ctx.lineTo(36, 4);
        ctx.stroke();

        // 拍動紫色雙翼
        ctx.fillStyle = '#A855F7';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-4, -2);
        ctx.quadraticCurveTo(8, -22 + flapY, 22, -8 + flapY);
        ctx.quadraticCurveTo(10, 4, -2, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 圓潤翼龍身體與頭冠
        api.draw.glossyBall(ctx, -4, 0, 15, '#C084FC', '#FFFFFF');
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.moveTo(-16, -2);
        ctx.lineTo(-30, 2);
        ctx.lineTo(-16, 6);
        ctx.closePath();
        ctx.fill();

        // 大眼睛與腮紅
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-10, -4, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(-11, -4, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      function drawCuteDino(ctx, dx, groundY, dy, spinAngle, elapsed, sx, sy) {
        const heightOff = groundY - dy;
        const shadowScale = Math.max(0.35, 1 - heightOff / 220);
        ctx.fillStyle = 'rgba(180,83,9,0.26)';
        ctx.beginPath();
        ctx.ellipse(dx, groundY + 3, safeR(24 * shadowScale), safeR(6 * shadowScale), 0, 0, Math.PI * 2);
        ctx.fill();

        const onGround = dy >= groundY - 1;
        const runPhase = elapsed * 18;
        const runBounce = onGround ? Math.abs(Math.sin(runPhase)) * 5.5 : 0;
        const runTilt = onGround ? Math.sin(runPhase) * 0.05 : Math.max(-0.22, Math.min(0.18, dino.vy / 1600));

        ctx.save();
        ctx.translate(dx, dy - 28 - runBounce);
        if (spinAngle > 0) ctx.rotate(spinAngle);
        else ctx.rotate(runTilt);
        ctx.scale(sx || 1, sy || 1);

        // 閃電加速模式專屬金青能量外環
        if (dodgeStreak >= 3) {
          ctx.save();
          ctx.strokeStyle = 'rgba(56,189,248,0.68)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(2, 0, safeR(32 + Math.sin(elapsed * 16) * 2.5), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 俏皮搖擺尾巴
        ctx.fillStyle = '#16A34A';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-12, 6);
        ctx.quadraticCurveTo(-32, 2 + Math.sin(elapsed * 12) * 4, -30, 14);
        ctx.quadraticCurveTo(-18, 20, -8, 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 金黃可愛圓背鰭
        [-14, -5, 4].forEach((syOff, idx) => {
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(-15 + idx * 2, syOff, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        // 交替踏步的小短腿
        const legL = onGround ? Math.sin(runPhase) * 6.5 : -4;
        const legR = onGround ? -Math.sin(runPhase) * 6.5 : 4;
        api.draw.roundRect(ctx, -10 + legL * 0.45, 16, 10, 13, 5, '#15803D', '#FFFFFF', 2);
        api.draw.roundRect(ctx, 2 + legR * 0.45, 16, 10, 13, 5, '#22C55E', '#FFFFFF', 2);

        // 圓滾滾翠綠身體與奶油黃肚皮
        api.draw.glossyBall(ctx, -2, 5, 18, '#22C55E', '#FFFFFF');
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.ellipse(5, 8, 9, 12, 0.1, 0, Math.PI * 2);
        ctx.fill();

        // 呆萌小短手
        api.draw.roundRect(ctx, 10, 1, 11, 6, 3, '#4ADE80', '#15803D', 1.8);

        // 圓潤大頭與閃亮微笑大眼
        api.draw.roundRect(ctx, -8, -25, 32, 24, 12, '#22C55E', '#FFFFFF', 2.5);
        api.draw.roundRect(ctx, -2, -22, 18, 6, 3, 'rgba(255,255,255,0.45)');
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(10, -14, 5.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(11.5, -14, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(10.5, -15.5, 1.3, 0, Math.PI * 2);
        ctx.fill();

        // 粉紅腮紅與開心微笑嘴
        ctx.fillStyle = 'rgba(251,113,133,0.6)';
        ctx.beginPath();
        ctx.ellipse(7, -7, 4.5, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(15, -8, 5, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();

        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        // 溫暖彩色沙漠天空漸層
        const sky = ctx.createLinearGradient(0, 0, 0, api.H);
        sky.addColorStop(0, '#38BDF8');
        sky.addColorStop(0.54, '#FEF08A');
        sky.addColorStop(1, '#FDBA74');
        ctx.fillStyle = sky;
        ctx.fillRect(-60, 0, api.W + 120, api.H);

        // 沙漠陽光大氣熱浪大光暈
        const sunHalo = ctx.createRadialGradient(700, 78, 22, 700, 78, 165);
        sunHalo.addColorStop(0, 'rgba(254, 240, 138, 0.62)');
        sunHalo.addColorStop(0.55, 'rgba(251, 146, 60, 0.22)');
        sunHalo.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = sunHalo;
        ctx.beginPath();
        ctx.arc(700, 78, 165, 0, Math.PI * 2);
        ctx.fill();

        // 微笑太陽與旋轉雙層光芒
        ctx.save();
        ctx.translate(700, 78);
        ctx.rotate(elapsed * 0.25);
        ctx.strokeStyle = 'rgba(251,146,60,0.58)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 42, Math.sin(a) * 42);
          ctx.lineTo(Math.cos(a) * 54, Math.sin(a) * 54);
          ctx.stroke();
        }
        ctx.restore();
        api.draw.glossyBall(ctx, 700, 78, 35, '#FB923C', '#FEF08A');
        api.draw.cuteFace(ctx, 700, 80, 25, 'happy');

        // 遠空飛過的小翼龍群背景彩蛋（不影響碰撞）
        const bgPteroX = 920 - ((elapsed * 52 + 200) % 1140);
        const bgPteroY = 128 + Math.sin(elapsed * 2.1) * 14;
        ctx.save();
        ctx.fillStyle = 'rgba(180, 83, 9, 0.24)';
        [[0, 0, 1], [34, -14, 0.78]].forEach(([ox, oy, sc], bi) => {
          const flap = Math.sin(elapsed * 10 + bi) * 6 * sc;
          const bx = bgPteroX + ox;
          const by = bgPteroY + oy;
          ctx.beginPath();
          ctx.moveTo(bx - 14 * sc, by);
          ctx.quadraticCurveTo(bx, by - 12 * sc + flap, bx + 14 * sc, by - 2 * sc);
          ctx.quadraticCurveTo(bx + 2 * sc, by + 5 * sc, bx - 14 * sc, by);
          ctx.fill();
        });
        ctx.restore();

        api.draw.cloud(ctx, 840 - ((elapsed * 35) % 980), 68, 0.9);
        api.draw.cloud(ctx, 840 - ((elapsed * 22 + 430) % 980), 112, 0.72);

        // 最遠層柔和沙丘（0.11x 視差）
        ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
        for (let i = 0; i < 4; i++) {
          const dx = ((i * 340 - distTraveled * 0.11) % 1360 + 1360) % 1360 - 220;
          ctx.beginPath();
          ctx.ellipse(dx + 160, GROUND_Y + 28, 220, 118, 0, Math.PI, 0);
          ctx.fill();
        }

        // 遠景立體雙面受光金字塔沙丘（0.22x 視差）
        for (let i = 0; i < 5; i++) {
          const px = ((i * 240 - distTraveled * 0.22) % 1200 + 1200) % 1200 - 180;
          const topX = px + 95;
          const topY = GROUND_Y - (i % 2 === 0 ? 112 : 94);
          // 亮側面
          ctx.fillStyle = i % 2 === 0 ? '#FCD34D' : '#FDE68A';
          ctx.beginPath();
          ctx.moveTo(px, GROUND_Y);
          ctx.lineTo(topX, topY);
          ctx.lineTo(px + 122, GROUND_Y);
          ctx.closePath();
          ctx.fill();
          // 背光面
          ctx.fillStyle = i % 2 === 0 ? '#F59E0B' : '#FB923C';
          ctx.beginPath();
          ctx.moveTo(px + 122, GROUND_Y);
          ctx.lineTo(topX, topY);
          ctx.lineTo(px + 190, GROUND_Y);
          ctx.closePath();
          ctx.fill();
        }

        // 地平線微弱沙漠熱浪柔光波動
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 251, 235, 0.34)';
        ctx.lineWidth = 3;
        for (let w = 0; w < 2; w++) {
          ctx.beginPath();
          for (let wx = -40; wx <= api.W + 40; wx += 40) {
            const wy = GROUND_Y - 12 - w * 14 + Math.sin(elapsed * 4.5 + wx * 0.03 + w) * 3;
            if (wx === -40) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
          ctx.stroke();
        }
        ctx.restore();

        // 閃電加速模式動態風線
        if (dodgeStreak >= 3) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          speedLines.forEach(sl => {
            ctx.beginPath();
            ctx.moveTo(sl.x, sl.y);
            ctx.lineTo(sl.x + sl.len, sl.y);
            ctx.stroke();
          });
          ctx.restore();
        }

        // 沙漠地面跑道
        api.draw.roundRect(ctx, -60, GROUND_Y, api.W + 120, api.H - GROUND_Y + 10, 0, '#F59E0B', '#B45309', 4);
        for (let x = -55; x < api.W + 110; x += 55) {
          const sx = x - (distTraveled % 55);
          api.draw.roundRect(ctx, sx, GROUND_Y + 18, 22, 8, 4, '#D97706');
          ctx.fillStyle = '#FDE68A';
          ctx.beginPath();
          ctx.arc(sx + 38, GROUND_Y + 34, 3, 0, Math.PI * 2);
          ctx.fill();
        }

        // 左上護盾資訊與頂部進度條（零重疊）
        api.draw.roundRect(ctx, 18, 12, 168, 34, 17, 'rgba(255,255,255,0.92)', '#FB7185', 2.5);
        api.draw.text(ctx, `護盾 ${'❤️'.repeat(Math.max(0, hearts))}${'♡'.repeat(Math.max(0, 3 - Math.max(0, hearts)))}`, 102, 29, 17, '#E11D48');

        const barX = 224, barY = 18, barW = 336, barH = 22;
        const pct = Math.min(1, distTraveled / totalRunDist);
        api.draw.roundRect(ctx, barX, barY, barW, barH, 11, 'rgba(255,255,255,0.9)', '#F59E0B', 3);
        api.draw.roundRect(ctx, barX + 3, barY + 3, Math.max(16, (barW - 6) * pct), barH - 6, 8, '#22C55E');
        api.draw.emoji(ctx, '🏁', barX + barW + 18, barY + 11, 24);

        // 繪製閃亮獎勵星星
        stars.forEach(st => {
          if (st.collected || st.x < -40 || st.x > api.W + 40) return;
          const sy = st.y + Math.sin(elapsed * 5 + st.x) * 4;
          const sg = ctx.createRadialGradient(st.x, sy, 2, st.x, sy, 22);
          sg.addColorStop(0, 'rgba(254,240,138,0.65)');
          sg.addColorStop(1, 'rgba(254,240,138,0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(st.x, sy, 22, 0, Math.PI * 2);
          ctx.fill();
          api.draw.star(ctx, st.x, sy, 15, 7, 5, '#FACC15', '#FFFFFF');
        });

        // 繪製手繪微笑仙人掌與小翼龍
        obstacles.forEach(ob => {
          if (ob.x < -80 || ob.x > api.W + 80) return;
          if (ob.type === 'ptero') {
            drawCutePtero(ctx, ob.x, ob.y, elapsed);
          } else if (ob.type === 'cactus2') {
            drawCuteCactus(ctx, ob.x - 14, GROUND_Y, 0.96, elapsed);
            drawCuteCactus(ctx, ob.x + 15, GROUND_Y, 0.8, elapsed);
          } else {
            drawCuteCactus(ctx, ob.x, GROUND_Y, 1.0, elapsed);
          }
        });

        // 繪製終點旗幟
        const flagScreenX = dino.x + (totalRunDist - distTraveled);
        if (flagScreenX < api.W + 100) {
          api.draw.roundRect(ctx, flagScreenX - 6, GROUND_Y - 130, 12, 130, 6, '#FFFFFF', '#1E293B', 3);
          api.draw.emoji(ctx, '🏁', flagScreenX + 20, GROUND_Y - 115 + Math.sin(elapsed * 7) * 2.5, 54);
          api.draw.text(ctx, '終點', flagScreenX + 6, GROUND_Y - 155, 22, '#B91C1C', 'center', '#FFFFFF', 4);
        }

        // 跨障光環與起跳揚塵粒子
        rings.forEach(rg => {
          const a = Math.max(0, rg.life / rg.maxLife);
          drawShockwave(ctx, rg.x, rg.y, rg.r, a * 0.85, rg.color, 4.5 * a);
        });

        dusts.forEach(du => {
          const a = Math.max(0, du.life / du.maxLife);
          ctx.save();
          ctx.globalAlpha = a * 0.82;
          ctx.fillStyle = du.color;
          ctx.beginPath();
          ctx.arc(du.x, du.y, safeR(du.r * (0.6 + 0.6 * (1 - a))), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 閃電加速／空翻尾跡殘影
        afterimages.forEach(ai => {
          const a = Math.max(0, ai.life / ai.maxLife) * 0.42;
          ctx.save();
          ctx.globalAlpha = a;
          ctx.fillStyle = ai.color;
          ctx.beginPath();
          ctx.ellipse(ai.x, ai.y - 26, 20, 22, ai.spin * 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 繪製手繪超萌奔跑小暴龍
        const blinkHide = invuln > 0 && Math.floor(elapsed * 16) % 2 === 0;
        if (!blinkHide) {
          drawCuteDino(ctx, dino.x, GROUND_Y, dino.y, dino.spinAngle, elapsed, dino.scaleX, dino.scaleY);
        }
      });
    }
  });

  // ===========================================================================
  // 026 貪吃毛毛蟲變蝴蝶 (GitHub Snake 經典)
  // ===========================================================================
  registerGame({
    id: 'g026',
    num: 26,
    title: '貪吃毛毛蟲變蝴蝶',
    category: 'github',
    ages: ['3-6', '7-8', '9-10'],
    ageLabel: '幼稚園～中年級',
    sourceTag: 'GitHub Snake 經典',
    icon: '🐛',
    bgmTrack: 1,
    controlsHint: '方向鍵、點擊畫面引導方向或按下方方向鈕',
    rulesText: '帶圓滾滾彩色毛毛蟲在格子花園裡吃紅蘋果與甜草莓，吃飽目標數量就會蛻變成美麗蝴蝶！',
    setup(api) {
      const lv = api.level;
      api.enableDPad('udlr');

      const COLS = 15;
      const ROWS = 10;
      const CELL = 40;
      const boardX = (api.W - COLS * CELL) / 2; // 100
      const boardY = 64;

      const goalFruits = 5 + lv * 2;
      const stepTime = Math.max(0.15, 0.27 - lv * 0.01);
      const BODY_COLORS = ['#4ADE80', '#22C55E', '#FACC15', '#38BDF8', '#F472B6', '#A78BFA'];

      let eaten = 0;
      let score = 0;
      let hearts = 3;
      let transforming = false;
      let transformTime = 0;
      let stepAccum = 0;

      const worm = [
        { x: 6, y: 5 },
        { x: 5, y: 5 },
        { x: 4, y: 5 }
      ];
      let prevWorm = worm.map(s => ({ x: s.x, y: s.y }));
      let dir = { x: 1, y: 0 };
      let queuedDir = { x: 1, y: 0 };
      const fruits = [];

      // 3A 視覺與手感：消化波浪膨脹、飛舞花瓣粒子與羽化魔法光環
      const bellyWaves = [];
      const petals = [];
      const eatRings = [];
      let headChomp = 0;

      function isOccupied(gx, gy) {
        if (worm.some(seg => seg.x === gx && seg.y === gy)) return true;
        if (fruits.some(f => f.x === gx && f.y === gy)) return true;
        return false;
      }

      function spawnPetals(x, y, count) {
        const cols = ['#F472B6', '#FBCFE8', '#FDE047', '#C084FC', '#38BDF8', '#FB7185'];
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
          const spd = 45 + Math.random() * 125;
          petals.push({
            x, y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 45,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 8,
            rx: 5 + Math.random() * 4,
            ry: 3 + Math.random() * 2.5,
            color: cols[i % cols.length],
            life: 0.7 + Math.random() * 0.55,
            maxLife: 1.25
          });
        }
        if (petals.length > 90) petals.splice(0, petals.length - 90);
      }

      function spawnFruit() {
        for (let tries = 0; tries < 80; tries++) {
          const gx = Math.floor(Math.random() * COLS);
          const gy = Math.floor(Math.random() * ROWS);
          if (!isOccupied(gx, gy)) {
            const isStrawberry = Math.random() < 0.38;
            fruits.push({
              x: gx,
              y: gy,
              emoji: isStrawberry ? '🍓' : '🍎',
              name: isStrawberry ? '甜草莓' : '紅蘋果',
              pts: isStrawberry ? 20 : 10,
              pop: 1
            });
            return;
          }
        }
      }
      spawnFruit();
      spawnFruit();

      function updateHUD() {
        api.setScore(`${eaten}/${goalFruits} 顆`, `護盾 ${'❤️'.repeat(Math.max(0, hearts))}`);
        safeIntensity(Math.min(1, eaten / Math.max(1, goalFruits)));
      }
      updateHUD();
      api.setPrompt(`帶小毛毛蟲吃滿 ${goalFruits} 顆蘋果或草莓，看牠蛻變成漂亮蝴蝶吧！`, true);

      function trySetDir(nx, ny) {
        if (nx === -dir.x && ny === -dir.y) return;
        queuedDir = { x: nx, y: ny };
      }

      api.onKeyDown((key) => {
        if (key === 'ArrowUp' || key === 'w' || key === 'W') trySetDir(0, -1);
        else if (key === 'ArrowDown' || key === 's' || key === 'S') trySetDir(0, 1);
        else if (key === 'ArrowLeft' || key === 'a' || key === 'A') trySetDir(-1, 0);
        else if (key === 'ArrowRight' || key === 'd' || key === 'D') trySetDir(1, 0);
      });

      let swipeOrigin = null;
      api.onPointerDown((px, py) => {
        swipeOrigin = { x: px, y: py, swiped: false };
      });
      api.onPointerMove((px, py) => {
        if (!swipeOrigin || swipeOrigin.swiped) return;
        const dx = px - swipeOrigin.x;
        const dy = py - swipeOrigin.y;
        if (Math.hypot(dx, dy) >= 18) {
          swipeOrigin.swiped = true;
          if (Math.abs(dx) > Math.abs(dy)) trySetDir(dx > 0 ? 1 : -1, 0);
          else trySetDir(0, dy > 0 ? 1 : -1);
        }
      });
      api.onPointerUp((px, py) => {
        if (swipeOrigin && !swipeOrigin.swiped) {
          const headPx = boardX + (worm[0].x + 0.5) * CELL;
          const headPy = boardY + (worm[0].y + 0.5) * CELL;
          const dx = px - headPx;
          const dy = py - headPy;
          if (Math.abs(dx) > Math.abs(dy)) {
            if (dir.x === 0) trySetDir(dx > 0 ? 1 : -1, 0);
            else trySetDir(0, dy > 0 ? 1 : -1);
          } else {
            if (dir.y === 0) trySetDir(0, dy > 0 ? 1 : -1);
            else trySetDir(dx > 0 ? 1 : -1, 0);
          }
        }
        swipeOrigin = null;
      });

      api.onUpdate((rawDt) => {
        const dt = clampDt(rawDt);

        if (headChomp > 0) headChomp = Math.max(0, headChomp - dt * 4.5);
        fruits.forEach(f => {
          if (f.pop > 0) f.pop = Math.max(0, f.pop - dt * 4.5);
        });

        for (let i = bellyWaves.length - 1; i >= 0; i--) {
          bellyWaves[i].pos += dt * 11;
          if (bellyWaves[i].pos > worm.length + 1.5) bellyWaves.splice(i, 1);
        }

        for (let i = petals.length - 1; i >= 0; i--) {
          const p = petals[i];
          p.life -= dt;
          if (p.life <= 0) { petals.splice(i, 1); continue; }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 90 * dt;
          p.vx *= Math.exp(-1.5 * dt);
          p.rot += p.vrot * dt;
        }

        for (let i = eatRings.length - 1; i >= 0; i--) {
          const er = eatRings[i];
          er.life -= dt;
          if (er.life <= 0) { eatRings.splice(i, 1); continue; }
          const p = 1 - er.life / er.maxLife;
          er.r = 10 + (er.maxR - 10) * (1 - Math.pow(1 - p, 2.2));
        }

        if (transforming) {
          transformTime += dt;
          if (Math.random() < 0.35) {
            const hx = boardX + (worm[0].x + 0.5) * CELL;
            const hy = boardY + (worm[0].y + 0.5) * CELL;
            spawnPetals(hx + (Math.random() - 0.5) * 40, hy + (Math.random() - 0.5) * 30, 2);
          }
          return;
        }

        stepAccum += dt;
        if (stepAccum < stepTime) return;
        stepAccum -= stepTime;

        if (!(queuedDir.x === -dir.x && queuedDir.y === -dir.y)) {
          dir = { x: queuedDir.x, y: queuedDir.y };
        }

        prevWorm = worm.map(s => ({ x: s.x, y: s.y }));

        // 花園邊界任意門：從一邊穿出去會從另一邊鑽回來，不撞牆挫折！
        const nx = (worm[0].x + dir.x + COLS) % COLS;
        const ny = (worm[0].y + dir.y + ROWS) % ROWS;

        // 檢查是否撞到自己身體
        const hitIdx = worm.findIndex((seg, idx) => idx < worm.length - 1 && seg.x === nx && seg.y === ny);
        if (hitIdx !== -1) {
          hearts--;
          api.sfx('wrong');
          safeShake(api, 4);
          updateHUD();
          if (hearts <= 0) {
            api.loseLevel('毛毛蟲打結囉！別灰心，再挑戰一次吃水果變蝴蝶吧！');
            return;
          } else {
            while (worm.length > 3) worm.pop();
            prevWorm = worm.map(s => ({ x: s.x, y: s.y }));
            const hPx = boardX + (nx + 0.5) * CELL;
            const hPy = boardY + (ny + 0.5) * CELL;
            api.popupText(hPx, hPy - 24, `❤️ 小心別撞到尾巴喔！`, '#E11D48');
          }
        }

        worm.unshift({ x: nx, y: ny });

        const fIdx = fruits.findIndex(f => f.x === nx && f.y === ny);
        if (fIdx !== -1) {
          const f = fruits[fIdx];
          fruits.splice(fIdx, 1);
          eaten++;
          score += f.pts;
          headChomp = 1;
          bellyWaves.push({ pos: 0 });
          const fx = boardX + (nx + 0.5) * CELL;
          const fy = boardY + (ny + 0.5) * CELL;
          eatRings.push({ x: fx, y: fy, r: 10, maxR: 56, life: 0.38, maxLife: 0.38, color: '#F472B6' });
          spawnPetals(fx, fy, 12);
          api.sfx('pop');
          playPenta(api, Math.min(10, eaten - 1), 0.22, 'triangle');
          safeShake(api, 1.8);
          api.particles(fx, fy, '#FB7185', 16);
          api.popupText(fx, fy - 20, `${f.emoji} ${f.name} +1`, '#16A34A');
          updateHUD();

          if (eaten >= goalFruits) {
            transforming = true;
            transformTime = 0;
            eatRings.push({ x: fx, y: fy, r: 14, maxR: 135, life: 0.8, maxLife: 0.8, color: '#FACC15' });
            eatRings.push({ x: fx, y: fy, r: 8, maxR: 105, life: 0.65, maxLife: 0.65, color: '#F472B6' });
            spawnPetals(fx, fy, 28);
            safeShake(api, 3.8);
            safeFlash(api, '#FBCFE8', 0.3);
            api.sfx('magic');
            api.particles(fx, fy, ['#F472B6', '#FACC15', '#38BDF8', '#A78BFA'], 36);
            api.speak('哇！毛毛蟲吃飽變成美麗的彩色蝴蝶囉！');
            api.setTimeout(() => {
              api.winLevel(3, score + 50, '太棒了！毛毛蟲成功蛻變成美麗蝴蝶🦋！');
            }, 900);
            return;
          }
          while (fruits.length < 2) spawnFruit();
        } else {
          worm.pop();
        }
      });

      function drawMagicButterfly(ctx, bx, by, elapsed, tTime) {
        const emergeScale = Math.min(1, 0.3 + tTime * 2.2);
        const flap = 0.48 + Math.abs(Math.sin(elapsed * 16)) * 0.56;
        const hoverY = by - Math.min(32, tTime * 34) - Math.sin(elapsed * 8) * 8;

        ctx.save();
        ctx.translate(bx, hoverY);

        // 旋轉七彩魔法陣雙光環
        ctx.save();
        ctx.rotate(elapsed * 1.8);
        ctx.strokeStyle = 'rgba(250,204,21,0.75)';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, safeR(54 + Math.sin(elapsed * 8) * 5), 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(244,114,182,0.68)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, safeR(40 + Math.cos(elapsed * 8) * 4), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        for (let s = 0; s < 6; s++) {
          const sa = elapsed * 2.5 + (s * Math.PI) / 3;
          drawSparkle4(ctx, Math.cos(sa) * 52, Math.sin(sa) * 52, 6, s % 2 === 0 ? '#FEF08A' : '#F472B6', 0.9, elapsed * 4);
        }

        ctx.scale(emergeScale, emergeScale);
        // 左右四片華麗彩紋翅膀
        [-1, 1].forEach(side => {
          ctx.save();
          ctx.scale(side * flap, 1);
          const wg = ctx.createRadialGradient(20, -14, 4, 22, -10, 38);
          wg.addColorStop(0, '#FEF08A');
          wg.addColorStop(0.5, '#F472B6');
          wg.addColorStop(1, '#A855F7');
          ctx.fillStyle = wg;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.5;
          // 上翅
          ctx.beginPath();
          ctx.ellipse(24, -14, 24, 18, -0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // 下翅
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.ellipse(18, 12, 16, 13, 0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // 翅上星光圓斑
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.beginPath();
          ctx.arc(28, -16, 5.5, 0, Math.PI * 2);
          ctx.arc(20, 12, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 可愛圓潤蝴蝶身體與微笑臉
        api.draw.roundRect(ctx, -7, -14, 14, 34, 7, '#FACC15', '#FFFFFF', 2);
        api.draw.glossyBall(ctx, 0, -16, 11, '#4ADE80', '#FFFFFF');
        api.draw.cuteFace(ctx, 0, -15, 9, 'excited');
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'meadow', elapsed);

        // 格子花園底板
        api.draw.roundRect(ctx, boardX - 10, boardY - 10, COLS * CELL + 20, ROWS * CELL + 20, 22, 'rgba(0,0,0,0.12)');
        api.draw.roundRect(ctx, boardX - 8, boardY - 8, COLS * CELL + 16, ROWS * CELL + 16, 20, '#FFFFFF', '#4ADE80', 5);
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#DCFCE7' : '#BBF7D0';
            ctx.fillRect(boardX + c * CELL, boardY + r * CELL, CELL, CELL);
          }
        }

        // 繪製水果與地面柔和陰影、微光環
        fruits.forEach((f, idx) => {
          const fx = boardX + (f.x + 0.5) * CELL;
          const baseFy = boardY + (f.y + 0.5) * CELL;
          const fy = baseFy + Math.sin(elapsed * 5 + idx) * 3;
          const popScale = f.pop > 0 ? 1 + Math.sin(f.pop * Math.PI) * 0.25 : 1;
          ctx.fillStyle = 'rgba(22,101,52,0.18)';
          ctx.beginPath();
          ctx.ellipse(fx, baseFy + 13, 12, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.save();
          ctx.translate(fx, fy);
          ctx.scale(popScale, popScale);
          api.draw.emoji(ctx, f.emoji, 0, 0, 33);
          ctx.restore();
        });

        // 吃果實波紋
        eatRings.forEach(er => {
          const a = Math.max(0, er.life / er.maxLife);
          drawShockwave(ctx, er.x, er.y, er.r, a * 0.85, er.color, 4.5 * a);
        });

        if (transforming) {
          const hx = boardX + (worm[0].x + 0.5) * CELL;
          const hy = boardY + (worm[0].y + 0.5) * CELL;
          drawMagicButterfly(ctx, hx, hy, elapsed, transformTime);
        } else {
          // 計算平滑格間移動進度與毛毛蟲眼珠注視下顆果實方向
          const moveT = Math.max(0, Math.min(1, stepAccum / Math.max(0.01, stepTime)));

          function getInterpPos(i) {
            const cur = worm[i];
            const prev = prevWorm[i] || cur;
            const dx = cur.x - prev.x;
            const dy = cur.y - prev.y;
            const gx = Math.abs(dx) <= 1 ? prev.x + dx * moveT : cur.x;
            const gy = Math.abs(dy) <= 1 ? prev.y + dy * moveT : cur.y;
            // 柔和身體波浪微擺動
            const waveAmp = i === 0 ? 0.6 : 2.3;
            const wave = Math.sin(elapsed * 11 - i * 0.72) * waveAmp;
            const perpX = dir.y !== 0 ? wave : 0;
            const perpY = dir.x !== 0 ? wave : 0;
            return {
              x: boardX + (gx + 0.5) * CELL + perpX,
              y: boardY + (gy + 0.5) * CELL + perpY
            };
          }

          // 從尾巴往頭部繪製圓滾滾立體彩色毛毛蟲
          for (let i = worm.length - 1; i >= 0; i--) {
            const pos = getInterpPos(i);
            const sx = pos.x;
            const sy = pos.y;

            // 消化波浪膨脹（吃果實後一路從頭鼓到尾！）
            let bellyBoost = 1;
            for (let bw = 0; bw < bellyWaves.length; bw++) {
              const distIdx = Math.abs(bellyWaves[bw].pos - i);
              if (distIdx < 1.35) {
                bellyBoost = Math.max(bellyBoost, 1 + (1 - distIdx / 1.35) * 0.34);
              }
            }
            const headBoost = i === 0 && headChomp > 0 ? (1 + Math.sin(headChomp * Math.PI) * 0.2) : 1;
            const rad = safeR((i === 0 ? 20 : Math.max(12, 17.5 - i * 0.22)) * bellyBoost * headBoost);
            const col = i === 0 ? '#22C55E' : BODY_COLORS[i % BODY_COLORS.length];

            // 地面立體柔影
            ctx.fillStyle = 'rgba(22,101,52,0.2)';
            ctx.beginPath();
            ctx.ellipse(sx, sy + rad * 0.8, safeR(rad * 0.88), safeR(5.5 * bellyBoost), 0, 0, Math.PI * 2);
            ctx.fill();

            if (i > 0) {
              const stepWiggle = Math.sin(elapsed * 14 + i * 1.2) * 3;
              api.draw.glossyBall(ctx, sx - rad * 0.55, sy + rad * 0.68 + stepWiggle, 4.2, '#FACC15', '#FFFFFF');
              api.draw.glossyBall(ctx, sx + rad * 0.55, sy + rad * 0.68 - stepWiggle, 4.2, '#FACC15', '#FFFFFF');
            }

            api.draw.glossyBall(ctx, sx, sy, rad, col, '#FFFFFF');
            // 消化膨脹高光微暈
            if (bellyBoost > 1.08) {
              ctx.save();
              ctx.globalAlpha = (bellyBoost - 1.08) * 1.4;
              ctx.strokeStyle = '#FEF08A';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(sx, sy, safeR(rad + 2), 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            if (i === 0) {
              // 計算離頭部最近的水果方向，讓眼珠即時追蹤！
              let lookX = dir.x;
              let lookY = dir.y;
              let bestD = Infinity;
              fruits.forEach(f => {
                const fx = boardX + (f.x + 0.5) * CELL;
                const fy = boardY + (f.y + 0.5) * CELL;
                const d = Math.hypot(fx - sx, fy - sy);
                if (d < bestD && d > 1) {
                  bestD = d;
                  lookX = (fx - sx) / d;
                  lookY = (fy - sy) / d;
                }
              });

              // 可愛毛毛蟲彎曲觸角與粉紅圓球
              const antSway = Math.sin(elapsed * 9) * 2.5 - dir.x * 2;
              ctx.save();
              ctx.strokeStyle = '#15803D';
              ctx.lineWidth = 2.8;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(sx - 6, sy - 15);
              ctx.quadraticCurveTo(sx - 12, sy - 23, sx - 12 + antSway, sy - 28);
              ctx.moveTo(sx + 6, sy - 15);
              ctx.quadraticCurveTo(sx + 12, sy - 23, sx + 12 + antSway, sy - 28);
              ctx.stroke();
              api.draw.glossyBall(ctx, sx - 12 + antSway, sy - 29, 4.8, '#F472B6', '#FFFFFF');
              api.draw.glossyBall(ctx, sx + 12 + antSway, sy - 29, 4.8, '#F472B6', '#FFFFFF');

              // 追蹤果實的水汪汪雙眼＋腮紅＋微笑嘴
              const faceOffX = dir.x * 2;
              const faceOffY = dir.y * 2;
              [-6.5, 6.5].forEach(ex => {
                ctx.fillStyle = '#FFFFFF';
                ctx.beginPath();
                ctx.arc(sx + ex + faceOffX, sy - 3 + faceOffY, 5.4, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#0F172A';
                ctx.beginPath();
                ctx.arc(sx + ex + faceOffX + lookX * 2.1, sy - 3 + faceOffY + lookY * 2.1, 2.8, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#FFFFFF';
                ctx.beginPath();
                ctx.arc(sx + ex + faceOffX + lookX * 1.5 - 1, sy - 4.2 + faceOffY + lookY * 1.5, 1.1, 0, Math.PI * 2);
                ctx.fill();
              });
              // 紅撲撲腮紅
              ctx.fillStyle = 'rgba(251,113,133,0.6)';
              ctx.beginPath();
              ctx.ellipse(sx - 10 + faceOffX, sy + 4 + faceOffY, 4, 2.5, 0, 0, Math.PI * 2);
              ctx.ellipse(sx + 10 + faceOffX, sy + 4 + faceOffY, 4, 2.5, 0, 0, Math.PI * 2);
              ctx.fill();
              // 開心小嘴（吃到水果時張大微笑）
              ctx.strokeStyle = '#14532D';
              ctx.lineWidth = 2.2;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.arc(sx + faceOffX, sy + 4 + faceOffY, headChomp > 0.2 ? 5.2 : 3.8, 0.1 * Math.PI, 0.9 * Math.PI);
              ctx.stroke();
              ctx.restore();
            }
          }
        }

        // 飄舞花瓣粒子層
        petals.forEach(p => {
          const a = Math.max(0, p.life / p.maxLife);
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, safeR(p.rx), safeR(p.ry), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 027 馬卡龍俄羅斯積木 (GitHub Tetris — 王牌代表作)
  // ===========================================================================
  registerGame({
    id: 'g027',
    num: 27,
    title: '馬卡龍俄羅斯積木',
    category: 'github',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'GitHub Tetris',
    icon: '🟦',
    bgmTrack: 3,
    controlsHint: '點擊畫面右側大按鈕或按方向鍵移動、旋轉與落下',
    rulesText: '移動與旋轉馬卡龍色方塊，看準底下的虛線落點陰影，把一整橫排填滿就能消除過關！',
    setup(api) {
      const lv = api.level;
      api.enableDPad('udlr');

      const COLS = 10;
      const ROWS = 16;
      const CELL = 26;
      const boardX = 108;
      const boardY = 42;
      const goalLines = 1 + lv; // 第 1 關消 2 行即過關，逐關遞增！
      const dropInterval = Math.max(0.32, 0.94 - lv * 0.055);

      const SHAPES = [
        { name: '長條', color: '#38BDF8', light: '#E0F2FE', dark: '#0284C7', mat: [[1, 1, 1, 1]] },
        { name: '方塊', color: '#FACC15', light: '#FEF9C3', dark: '#CA8A04', mat: [[1, 1], [1, 1]] },
        { name: 'T字', color: '#C084FC', light: '#F3E8FF', dark: '#7E22CE', mat: [[0, 1, 0], [1, 1, 1]] },
        { name: 'S字', color: '#4ADE80', light: '#DCFCE7', dark: '#15803D', mat: [[0, 1, 1], [1, 1, 0]] },
        { name: 'Z字', color: '#FB7185', light: '#FFE4E6', dark: '#E11D48', mat: [[1, 1, 0], [0, 1, 1]] },
        { name: 'J字', color: '#60A5FA', light: '#DBEAFE', dark: '#1D4ED8', mat: [[1, 0, 0], [1, 1, 1]] },
        { name: 'L字', color: '#FB923C', light: '#FFEDD5', dark: '#C2410C', mat: [[0, 0, 1], [1, 1, 1]] }
      ];

      const board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
      let linesCleared = 0;
      let score = 0;
      let dropTimer = 0;
      let curPiece = null;
      let nextDef = SHAPES[Math.floor(Math.random() * SHAPES.length)];

      // 3A 視覺與手感狀態：硬降速度線、消行霓虹掃描光束、馬卡龍碎塊、底盤落地彈跳
      let boardBounceY = 0;
      const dropBeams = [];
      const lockFlashes = [];
      const clearBeams = [];
      const clearShards = [];
      const btnPulse = { left: 0, right: 0, rot: 0, drop: 0 };

      function cloneMat(m) {
        return m.map(row => row.slice());
      }

      function rotateMatCW(m) {
        const R = m.length;
        const C = m[0].length;
        const out = Array.from({ length: C }, () => Array(R).fill(0));
        for (let r = 0; r < R; r++) {
          for (let c = 0; c < C; c++) {
            out[c][R - 1 - r] = m[r][c];
          }
        }
        return out;
      }

      function collides(px, py, mat) {
        for (let r = 0; r < mat.length; r++) {
          for (let c = 0; c < mat[r].length; c++) {
            if (!mat[r][c]) continue;
            const gx = px + c;
            const gy = py + r;
            if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
            if (gy >= 0 && board[gy][gx]) return true;
          }
        }
        return false;
      }

      function spawnPiece() {
        const def = nextDef;
        nextDef = SHAPES[Math.floor(Math.random() * SHAPES.length)];
        const mat = cloneMat(def.mat);
        const px = Math.floor((COLS - mat[0].length) / 2);
        const py = 0;
        curPiece = { x: px, y: py, mat, color: def.color, light: def.light, dark: def.dark, rotFlash: 0 };
        if (collides(curPiece.x, curPiece.y, curPiece.mat)) {
          api.loseLevel('積木疊到最上面囉！記得旋轉積木把橫排填滿就能消除喔！');
          return false;
        }
        return true;
      }

      function updateHUD() {
        api.setScore(`${linesCleared}/${goalLines} 行`, `分數 ${score}`);
        safeIntensity(Math.min(1, linesCleared / Math.max(1, goalLines)));
      }

      function lockAndClear(wasHardDrop) {
        const { x, y, mat, color, light, dark } = curPiece;
        for (let r = 0; r < mat.length; r++) {
          for (let c = 0; c < mat[r].length; c++) {
            if (mat[r][c] && y + r >= 0 && y + r < ROWS) {
              board[y + r][x + c] = { color, light, dark };
              lockFlashes.push({ c: x + c, r: y + r, life: 0.24, maxLife: 0.24 });
            }
          }
        }
        if (wasHardDrop) {
          boardBounceY = 6.5;
          safeShake(api, 3.0);
        }
        api.sfx('pop');

        let clearedNow = 0;
        const clearedRows = [];
        for (let r = ROWS - 1; r >= 0; r--) {
          if (board[r].every(cell => cell !== null)) {
            clearedRows.push({ r, cells: board[r].slice() });
            const py = boardY + (r + 0.5) * CELL;
            api.particles(boardX + (COLS * CELL) / 2, py, '#FACC15', 22);
            board.splice(r, 1);
            board.unshift(Array(COLS).fill(null));
            clearedNow++;
            r++; // 重新檢查剛掉下來的這一排
          }
        }

        if (clearedNow > 0) {
          // 霓虹橫向掃描光束＋飛散馬卡龍碎塊
          clearedRows.forEach((rowInfo, idx) => {
            const ry = boardY + rowInfo.r * CELL;
            clearBeams.push({
              y: ry,
              h: CELL,
              life: 0.42,
              maxLife: 0.42,
              delay: idx * 0.04,
              color: clearedNow >= 2 ? '#FACC15' : '#38BDF8'
            });
            for (let c = 0; c < COLS; c++) {
              const cellObj = rowInfo.cells[c];
              const sx = boardX + (c + 0.5) * CELL;
              const sy = ry + CELL / 2;
              for (let k = 0; k < 2; k++) {
                clearShards.push({
                  x: sx + (Math.random() - 0.5) * 10,
                  y: sy + (Math.random() - 0.5) * 8,
                  vx: (Math.random() - 0.5) * 260,
                  vy: -80 - Math.random() * 190,
                  size: 7 + Math.random() * 6,
                  rot: Math.random() * Math.PI * 2,
                  vrot: (Math.random() - 0.5) * 15,
                  color: cellObj ? cellObj.color : '#FACC15',
                  life: 0.58 + Math.random() * 0.26,
                  maxLife: 0.84
                });
              }
            }
          });
          if (clearShards.length > 110) clearShards.splice(0, clearShards.length - 110);

          linesCleared += clearedNow;
          score += clearedNow * 100 * clearedNow;
          api.sfx('correct');
          // 依消行數播放遞增五聲音階和弦＋多行頓幀閃光！
          playPenta(api, Math.min(9, linesCleared + clearedNow), 0.28, 'triangle');
          if (clearedNow >= 2) {
            playPenta(api, Math.min(10, linesCleared + clearedNow + 2), 0.34, 'sine');
            safeHitstop(api, clearedNow >= 3 ? 0.055 : 0.038);
            safeShake(api, clearedNow >= 3 ? 5.8 : 4.2);
            safeFlash(api, clearedNow >= 3 ? '#F472B6' : '#FEF08A', clearedNow >= 3 ? 0.28 : 0.2);
          } else {
            safeShake(api, 2.5);
          }

          const praiseLabel = clearedNow >= 4
            ? '👑 四排滿貫大爆發！'
            : clearedNow === 3
              ? '🔥 三排超級消除！'
              : clearedNow === 2
                ? '🌟 雙排霓虹消除！'
                : '✨ 消除 1 排！';
          api.popupText(boardX + (COLS * CELL) / 2, boardY + 140, praiseLabel, clearedNow >= 2 ? '#EA580C' : '#16A34A');
          api.speak(`好棒！消掉 ${clearedNow} 排了！`);
          updateHUD();
          if (linesCleared >= goalLines) {
            safeFlash(api, '#FEF08A', 0.3);
            api.winLevel(3, score, `太厲害了！成功消除 ${linesCleared} 排馬卡龍積木！`);
            return;
          }
        } else {
          score += 5;
          updateHUD();
        }
        spawnPiece();
      }

      function moveHoriz(dx) {
        if (!curPiece) return;
        if (dx < 0) btnPulse.left = 1;
        else btnPulse.right = 1;
        if (!collides(curPiece.x + dx, curPiece.y, curPiece.mat)) {
          curPiece.x += dx;
          api.sfx('hover');
        }
      }

      function rotatePiece() {
        if (!curPiece) return;
        btnPulse.rot = 1;
        const rotated = rotateMatCW(curPiece.mat);
        const kicks = [0, -1, 1, -2, 2];
        for (let i = 0; i < kicks.length; i++) {
          if (!collides(curPiece.x + kicks[i], curPiece.y, rotated)) {
            curPiece.x += kicks[i];
            curPiece.mat = rotated;
            curPiece.rotFlash = 1;
            api.sfx('click');
            return;
          }
        }
      }

      function softDrop() {
        if (!curPiece) return;
        if (!collides(curPiece.x, curPiece.y + 1, curPiece.mat)) {
          curPiece.y++;
          dropTimer = 0;
        } else {
          lockAndClear(false);
        }
      }

      function hardDrop() {
        if (!curPiece) return;
        btnPulse.drop = 1;
        const startY = curPiece.y;
        while (!collides(curPiece.x, curPiece.y + 1, curPiece.mat)) {
          curPiece.y++;
        }
        const endY = curPiece.y;
        if (endY > startY) {
          // 記錄硬降速度線光柱
          for (let c = 0; c < curPiece.mat[0].length; c++) {
            let hasCol = false;
            let botR = 0;
            for (let r = 0; r < curPiece.mat.length; r++) {
              if (curPiece.mat[r][c]) { hasCol = true; botR = r; }
            }
            if (hasCol) {
              dropBeams.push({
                x: boardX + (curPiece.x + c) * CELL,
                y1: boardY + startY * CELL,
                y2: boardY + (endY + botR + 1) * CELL,
                w: CELL,
                color: curPiece.color,
                life: 0.24,
                maxLife: 0.24
              });
            }
          }
          const footX = boardX + (curPiece.x + curPiece.mat[0].length / 2) * CELL;
          const footY = boardY + (endY + curPiece.mat.length) * CELL;
          api.particles(footX, footY, [curPiece.color, '#FFFFFF'], 10);
        }
        lockAndClear(true);
      }

      function getGhostY() {
        if (!curPiece) return 0;
        let gy = curPiece.y;
        while (!collides(curPiece.x, gy + 1, curPiece.mat)) {
          gy++;
        }
        return gy;
      }

      spawnPiece();
      updateHUD();
      api.setPrompt(`把馬卡龍積木排滿整橫排，這關只要消除 ${goalLines} 行就過關囉！`, true);

      // 右側四大操作鈕熱區與棋盤觸控手勢（iPad 雙重直覺操控）
      api.clearHotspots();
      api.addHotspot('tet_left', 416, 266, 158, 72, '往左移動', () => moveHoriz(-1), false);
      api.addHotspot('tet_right', 590, 266, 158, 72, '往右移動', () => moveHoriz(1), false);
      api.addHotspot('tet_rot', 416, 356, 158, 72, '旋轉積木', () => rotatePiece(), false);
      api.addHotspot('tet_drop', 590, 356, 158, 72, '直接落下', () => hardDrop(), false);

      let boardTouch = null;
      api.onPointerDown((px, py) => {
        if (px >= boardX - 12 && px <= boardX + COLS * CELL + 12 && py >= boardY - 12 && py <= boardY + ROWS * CELL + 12) {
          boardTouch = { x: px, y: py, lastStepX: px, moved: false };
        } else {
          boardTouch = null;
        }
      });
      api.onPointerMove((px, py) => {
        if (!boardTouch) return;
        const stepDx = px - boardTouch.lastStepX;
        if (Math.abs(stepDx) >= CELL) {
          const steps = Math.trunc(stepDx / CELL);
          for (let k = 0; k < Math.abs(steps); k++) moveHoriz(steps > 0 ? 1 : -1);
          boardTouch.lastStepX += steps * CELL;
          boardTouch.moved = true;
        }
        if (py - boardTouch.y >= 46 && !boardTouch.dropped) {
          boardTouch.dropped = true;
          boardTouch.moved = true;
          hardDrop();
        }
      });
      api.onPointerUp(() => {
        if (boardTouch && !boardTouch.moved) {
          rotatePiece();
        }
        boardTouch = null;
      });

      api.onKeyDown((key) => {
        if (key === 'ArrowLeft' || key === 'a' || key === 'A') moveHoriz(-1);
        else if (key === 'ArrowRight' || key === 'd' || key === 'D') moveHoriz(1);
        else if (key === 'ArrowUp' || key === 'w' || key === 'W') rotatePiece();
        else if (key === 'ArrowDown' || key === 's' || key === 'S') softDrop();
        else if (key === ' ') hardDrop();
      });

      api.onUpdate((rawDt) => {
        const dt = clampDt(rawDt);
        if (boardBounceY > 0.05) boardBounceY *= Math.exp(-18 * dt);
        else boardBounceY = 0;
        if (curPiece && curPiece.rotFlash > 0) curPiece.rotFlash = Math.max(0, curPiece.rotFlash - dt * 5);

        Object.keys(btnPulse).forEach(k => {
          if (btnPulse[k] > 0) btnPulse[k] = Math.max(0, btnPulse[k] - dt * 6);
        });

        for (let i = dropBeams.length - 1; i >= 0; i--) {
          dropBeams[i].life -= dt;
          if (dropBeams[i].life <= 0) dropBeams.splice(i, 1);
        }
        for (let i = lockFlashes.length - 1; i >= 0; i--) {
          lockFlashes[i].life -= dt;
          if (lockFlashes[i].life <= 0) lockFlashes.splice(i, 1);
        }
        for (let i = clearBeams.length - 1; i >= 0; i--) {
          const cb = clearBeams[i];
          if (cb.delay > 0) { cb.delay -= dt; continue; }
          cb.life -= dt;
          if (cb.life <= 0) clearBeams.splice(i, 1);
        }
        for (let i = clearShards.length - 1; i >= 0; i--) {
          const sh = clearShards[i];
          sh.life -= dt;
          if (sh.life <= 0) { clearShards.splice(i, 1); continue; }
          sh.x += sh.vx * dt;
          sh.y += sh.vy * dt;
          sh.vy += 420 * dt;
          sh.rot += sh.vrot * dt;
        }

        dropTimer += dt;
        if (dropTimer >= dropInterval) {
          dropTimer = 0;
          softDrop();
        }
      });

      function drawCell(ctx, px, py, size, colorOrObj, alpha, withSmile) {
        const col = typeof colorOrObj === 'string' ? colorOrObj : colorOrObj.color;
        const light = typeof colorOrObj === 'string' ? '#FFFFFF' : (colorOrObj.light || '#FFFFFF');
        const dark = typeof colorOrObj === 'string' ? col : (colorOrObj.dark || col);
        ctx.save();
        if (alpha !== undefined) ctx.globalAlpha = alpha;
        // 立體底部糖霜暗影
        api.draw.roundRect(ctx, px + 1.5, py + 2.6, size - 3, size - 3, 7, 'rgba(0,0,0,0.16)');
        // 馬卡龍雙層立體漸層主體
        const cg = ctx.createLinearGradient(px, py, px, py + size);
        cg.addColorStop(0, light);
        cg.addColorStop(0.28, col);
        cg.addColorStop(1, dark);
        api.draw.roundRect(ctx, px + 1, py + 1, size - 2, size - 2, 7, cg, '#FFFFFF', 2);
        // 頂部晶瑩糖霜高光塊與亮點
        api.draw.roundRect(ctx, px + 4, py + 3.2, size - 9, 6.2, 3.1, 'rgba(255,255,255,0.62)');
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(px + 6.5, py + 6.2, 1.9, 0, Math.PI * 2);
        ctx.fill();
        if (withSmile) {
          api.draw.cuteFace(ctx, px + size / 2, py + size / 2 + 2, 8.5, 'happy');
        }
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'candy', elapsed);

        const bw = COLS * CELL;
        const bh = ROWS * CELL;

        ctx.save();
        ctx.translate(0, boardBounceY);

        // 10x16 積木棋盤底座
        api.draw.roundRect(ctx, boardX - 8, boardY - 3, bw + 16, bh + 16, 18, 'rgba(190,24,93,0.16)');
        api.draw.roundRect(ctx, boardX - 8, boardY - 8, bw + 16, bh + 16, 18, '#FFFFFF', '#F472B6', 4);
        ctx.fillStyle = '#FDF2F8';
        ctx.fillRect(boardX, boardY, bw, bh);

        // 柔和格線
        ctx.strokeStyle = 'rgba(244,114,182,0.16)';
        ctx.lineWidth = 1;
        for (let r = 0; r <= ROWS; r++) {
          ctx.beginPath();
          ctx.moveTo(boardX, boardY + r * CELL);
          ctx.lineTo(boardX + bw, boardY + r * CELL);
          ctx.stroke();
        }
        for (let c = 0; c <= COLS; c++) {
          ctx.beginPath();
          ctx.moveTo(boardX + c * CELL, boardY);
          ctx.lineTo(boardX + c * CELL, boardY + bh);
          ctx.stroke();
        }

        // 硬降瞬間垂直霓虹速度線流
        dropBeams.forEach(db => {
          const a = Math.max(0, db.life / db.maxLife);
          const h = Math.max(4, db.y2 - db.y1);
          ctx.save();
          ctx.globalAlpha = a * 0.45;
          const bg = ctx.createLinearGradient(0, db.y1, 0, db.y2);
          bg.addColorStop(0, 'rgba(255,255,255,0)');
          bg.addColorStop(0.5, db.color);
          bg.addColorStop(1, '#FFFFFF');
          ctx.fillStyle = bg;
          ctx.fillRect(db.x + 2, db.y1, db.w - 4, h);
          // 中央高速細白線
          ctx.globalAlpha = a * 0.85;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(db.x + db.w / 2, db.y1 + h * 0.15);
          ctx.lineTo(db.x + db.w / 2, db.y2);
          ctx.stroke();
          ctx.restore();
        });

        // 已固定的馬卡龍方塊
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (board[r][c]) {
              drawCell(ctx, boardX + c * CELL, boardY + r * CELL, CELL, board[r][c], 1);
            }
          }
        }

        // 剛鎖定方塊的閃白高光回彈
        lockFlashes.forEach(lf => {
          const a = Math.max(0, lf.life / lf.maxLife);
          ctx.save();
          ctx.globalAlpha = a * 0.6;
          api.draw.roundRect(ctx, boardX + lf.c * CELL + 1, boardY + lf.r * CELL + 1, CELL - 2, CELL - 2, 7, '#FFFFFF');
          ctx.restore();
        });

        // 落點半透明發光幽靈投影與當前方塊
        if (curPiece) {
          const gy = getGhostY();
          const ghostPulse = 0.24 + 0.14 * Math.sin(elapsed * 7);

          // 柔和垂直對齊投影光帶
          if (gy > curPiece.y) {
            ctx.save();
            ctx.globalAlpha = 0.08;
            ctx.fillStyle = curPiece.color;
            for (let c = 0; c < curPiece.mat[0].length; c++) {
              let minR = ROWS, maxR = -1;
              for (let r = 0; r < curPiece.mat.length; r++) {
                if (curPiece.mat[r][c]) {
                  if (r < minR) minR = r;
                  if (r > maxR) maxR = r;
                }
              }
              if (maxR >= 0) {
                const bx = boardX + (curPiece.x + c) * CELL + 3;
                const by1 = boardY + (curPiece.y + maxR + 1) * CELL;
                const by2 = boardY + (gy + minR) * CELL;
                if (by2 > by1) ctx.fillRect(bx, by1, CELL - 6, by2 - by1);
              }
            }
            ctx.restore();
          }

          let smileDrawn = false;
          for (let r = 0; r < curPiece.mat.length; r++) {
            for (let c = 0; c < curPiece.mat[r].length; c++) {
              if (!curPiece.mat[r][c]) continue;
              // 落點半透明發光幽靈投影
              const gx = boardX + (curPiece.x + c) * CELL;
              const gpy = boardY + (gy + r) * CELL;
              ctx.save();
              ctx.globalAlpha = ghostPulse;
              api.draw.roundRect(ctx, gx + 2, gpy + 2, CELL - 4, CELL - 4, 6, curPiece.color);
              ctx.globalAlpha = 0.78;
              ctx.setLineDash([4, 3]);
              api.draw.roundRect(ctx, gx + 2, gpy + 2, CELL - 4, CELL - 4, 6, null, curPiece.color, 2.2);
              ctx.restore();

              // 真實馬卡龍果凍方塊（第一格帶可愛笑臉）
              const cxPos = boardX + (curPiece.x + c) * CELL;
              const cyPos = boardY + (curPiece.y + r) * CELL;
              drawCell(ctx, cxPos, cyPos, CELL, curPiece, 1, !smileDrawn);
              if (curPiece.rotFlash > 0) {
                ctx.save();
                ctx.globalAlpha = curPiece.rotFlash * 0.45;
                api.draw.roundRect(ctx, cxPos + 1, cyPos + 1, CELL - 2, CELL - 2, 7, '#FFFFFF');
                ctx.restore();
              }
              smileDrawn = true;
            }
          }
        }

        // 消行霓虹掃描光束
        clearBeams.forEach(cb => {
          if (cb.delay > 0) return;
          const p = 1 - cb.life / cb.maxLife;
          const a = Math.max(0, 1 - p);
          const sweepX = boardX + p * bw;
          ctx.save();
          ctx.globalAlpha = a * 0.85;
          const lg = ctx.createLinearGradient(boardX, 0, boardX + bw, 0);
          lg.addColorStop(0, '#38BDF8');
          lg.addColorStop(0.5, '#FFFFFF');
          lg.addColorStop(1, '#F472B6');
          ctx.fillStyle = lg;
          ctx.fillRect(boardX, cb.y + cb.h * (0.5 - 0.5 * a), bw, Math.max(2, cb.h * a));
          // 亮點掃描頭
          drawSparkle4(ctx, Math.min(boardX + bw, sweepX), cb.y + cb.h / 2, 16 * a, '#FEF08A', a, elapsed * 10);
          ctx.restore();
        });

        ctx.restore();

        // 消行飛散馬卡龍碎塊（在棋盤外也可自由飛濺！）
        clearShards.forEach(sh => {
          const a = Math.max(0, sh.life / sh.maxLife);
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(sh.x, sh.y);
          ctx.rotate(sh.rot);
          api.draw.roundRect(ctx, -sh.size / 2, -sh.size / 2, sh.size, sh.size, 3, sh.color, '#FFFFFF', 1.5);
          ctx.restore();
        });

        // 右側預覽區與進度面板
        api.draw.roundRect(ctx, 416, 42, 332, 198, 22, 'rgba(255,255,255,0.94)', '#C084FC', 4);
        api.draw.text(ctx, '🔮 下一個馬卡龍積木', 582, 72, 20, '#6B21A8');

        const nMat = nextDef.mat;
        const nStartX = 582 - (nMat[0].length * CELL) / 2;
        const nStartY = 122 - (nMat.length * CELL) / 2 + Math.sin(elapsed * 4) * 2;
        for (let r = 0; r < nMat.length; r++) {
          for (let c = 0; c < nMat[r].length; c++) {
            if (nMat[r][c]) {
              drawCell(ctx, nStartX + c * CELL, nStartY + r * CELL, CELL, nextDef, 1);
            }
          }
        }
        api.draw.text(ctx, `🎯 本關目標：消除 ${linesCleared} / ${goalLines} 行`, 582, 192, 19, '#BE185D');
        const lineProg = Math.min(1, linesCleared / Math.max(1, goalLines));
        api.draw.roundRect(ctx, 452, 212, 260, 14, 7, '#FCE7F3');
        if (lineProg > 0) {
          api.draw.roundRect(ctx, 452, 212, Math.max(14, 260 * lineProg), 14, 7, '#F472B6');
        }

        // 四顆超大觸控操作按鈕（附按壓縮放回饋）
        const drawTetBtn = (key, x, y, w, h, label, col) => {
          const s = 1 - btnPulse[key] * 0.08;
          ctx.save();
          ctx.translate(x + w / 2, y + h / 2);
          ctx.scale(s, s);
          api.draw.pillButton(ctx, -w / 2, -h / 2, w, h, label, col, '#FFFFFF', btnPulse[key] > 0.2);
          ctx.restore();
        };
        drawTetBtn('left', 416, 266, 158, 72, '◀ 左移', '#38BDF8');
        drawTetBtn('right', 590, 266, 158, 72, '右移 ▶', '#38BDF8');
        drawTetBtn('rot', 416, 356, 158, 72, '🔄 旋轉', '#A855F7');
        drawTetBtn('drop', 590, 356, 158, 72, '▼ 落下', '#F472B6');
      });
    }
  });

  // ===========================================================================
  // 028 小精靈吃豆迷宮 (GitHub Pac-Man — 王牌代表作)
  // ===========================================================================
  registerGame({
    id: 'g028',
    num: 28,
    title: '小精靈吃豆迷宮',
    category: 'github',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'GitHub Pac-Man',
    icon: '🟡',
    bgmTrack: 9,
    controlsHint: '方向鍵、滑鼠點擊引導方向或按下方方向鈕',
    rulesText: '控制張嘴小精靈吃光迷宮裡的能量豆！吃掉四個角落的大櫻桃🍒就能把小幽靈變藍色反吃得分！',
    setup(api) {
      const lv = api.level;
      api.enableDPad('udlr');

      const MAP_LAYOUT = [
        '###############',
        '#C...........C#',
        '#.###.###.###.#',
        '#.............#',
        '#.###.#-#.#.###',
        '-.....#G#.....-',
        '#.###.###.###.#',
        '#.............#',
        '#.###.###.###.#',
        '#C.....P.....C#',
        '###############'
      ];

      const ROWS = MAP_LAYOUT.length;    // 11
      const COLS = MAP_LAYOUT[0].length; // 15
      const CELL = 38;
      const offsetX = (api.W - COLS * CELL) / 2; // 115
      const offsetY = 50;

      const walls = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
      const dots = Array.from({ length: ROWS }, () => Array(COLS).fill(0)); // 0:空, 1:能量豆, 2:大櫻桃
      let dotsLeft = 0;
      let totalDots = 0;
      let startPac = { x: 7, y: 9 };
      let ghostHome = { x: 7, y: 5 };

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ch = MAP_LAYOUT[r][c];
          if (ch === '#') walls[r][c] = true;
          else if (ch === '.') { dots[r][c] = 1; dotsLeft++; totalDots++; }
          else if (ch === 'C') { dots[r][c] = 2; dotsLeft++; totalDots++; }
          else if (ch === 'P') startPac = { x: c, y: r };
          else if (ch === 'G') ghostHome = { x: c, y: r };
        }
      }

      let score = 0;
      let hearts = 3;
      let invuln = 0;
      let powerTimer = 0;
      let dotCombo = 0;
      let dotComboTimer = 0;
      let ghostEatCombo = 0;

      const pac = {
        x: startPac.x,
        y: startPac.y,
        dx: 0,
        dy: 0,
        wantDx: 1,
        wantDy: 0,
        speed: 4.5 + Math.min(1.2, lv * 0.1),
        chompSquash: 0
      };

      // 3A 霓虹殘影與爆裂特效
      const pacTrails = [];
      const burstWaves = [];
      const sparks = [];
      let trailAccum = 0;

      const GHOST_COLORS = ['#FB7185', '#38BDF8', '#FB923C', '#C084FC'];
      const ghostCount = Math.min(4, 2 + Math.floor((lv - 1) / 3));
      const ghosts = [];
      const spawnPoints = [
        { x: 7, y: 3, dx: 1, dy: 0 },
        { x: 3, y: 5, dx: 0, dy: -1 },
        { x: 11, y: 5, dx: 0, dy: 1 },
        { x: 7, y: 7, dx: -1, dy: 0 }
      ];
      for (let i = 0; i < ghostCount; i++) {
        const sp = spawnPoints[i];
        ghosts.push({
          x: sp.x,
          y: sp.y,
          dx: sp.dx,
          dy: sp.dy,
          color: GHOST_COLORS[i],
          respawnTimer: 0,
          speed: 2.9 + lv * 0.14
        });
      }

      function canEnter(gx, gy, isGhost) {
        const wrappedX = (gx + COLS) % COLS;
        if (gy < 0 || gy >= ROWS) return false;
        if (!isGhost && wrappedX === ghostHome.x && gy === ghostHome.y) return false;
        return !walls[gy][wrappedX];
      }

      function updateHUD() {
        api.setScore(`剩 ${dotsLeft} 顆豆`, `護盾 ${'❤️'.repeat(Math.max(0, hearts))}`);
        safeIntensity(powerTimer > 0 ? 1 : Math.min(0.85, 1 - dotsLeft / Math.max(1, totalDots)));
      }
      updateHUD();
      api.setPrompt('吃光迷宮裡的能量豆！吃到角落大櫻桃🍒就能反吃藍色小幽靈喔！', true);

      api.onKeyDown((key) => {
        if (key === 'ArrowUp' || key === 'w' || key === 'W') { pac.wantDx = 0; pac.wantDy = -1; }
        else if (key === 'ArrowDown' || key === 's' || key === 'S') { pac.wantDx = 0; pac.wantDy = 1; }
        else if (key === 'ArrowLeft' || key === 'a' || key === 'A') { pac.wantDx = -1; pac.wantDy = 0; }
        else if (key === 'ArrowRight' || key === 'd' || key === 'D') { pac.wantDx = 1; pac.wantDy = 0; }
      });

      let pacSwipe = null;
      api.onPointerDown((px, py) => {
        pacSwipe = { x: px, y: py, swiped: false };
      });
      api.onPointerMove((px, py) => {
        if (!pacSwipe || pacSwipe.swiped) return;
        const dx = px - pacSwipe.x;
        const dy = py - pacSwipe.y;
        if (Math.hypot(dx, dy) >= 16) {
          pacSwipe.swiped = true;
          if (Math.abs(dx) > Math.abs(dy)) {
            pac.wantDx = dx > 0 ? 1 : -1;
            pac.wantDy = 0;
          } else {
            pac.wantDx = 0;
            pac.wantDy = dy > 0 ? 1 : -1;
          }
        }
      });
      api.onPointerUp((px, py) => {
        if (pacSwipe && !pacSwipe.swiped) {
          const pScreenX = offsetX + (pac.x + 0.5) * CELL;
          const pScreenY = offsetY + (pac.y + 0.5) * CELL;
          const dx = px - pScreenX;
          const dy = py - pScreenY;
          if (Math.abs(dx) > Math.abs(dy)) {
            pac.wantDx = dx > 0 ? 1 : -1;
            pac.wantDy = 0;
          } else {
            pac.wantDx = 0;
            pac.wantDy = dy > 0 ? 1 : -1;
          }
        }
        pacSwipe = null;
      });

      function stepEntity(ent, dt, isGhost, curSpeed) {
        if (!isGhost && ent.wantDx === -ent.dx && ent.wantDy === -ent.dy && (ent.dx !== 0 || ent.dy !== 0)) {
          ent.dx = ent.wantDx;
          ent.dy = ent.wantDy;
        }

        const nearX = Math.round(ent.x);
        const nearY = Math.round(ent.y);
        const distCenter = Math.hypot(ent.x - nearX, ent.y - nearY);

        if (distCenter < 0.16) {
          if (!isGhost) {
            if ((ent.wantDx !== ent.dx || ent.wantDy !== ent.dy) && canEnter(nearX + ent.wantDx, nearY + ent.wantDy, false)) {
              ent.x = nearX;
              ent.y = nearY;
              ent.dx = ent.wantDx;
              ent.dy = ent.wantDy;
            } else if (!canEnter(nearX + ent.dx, nearY + ent.dy, false)) {
              ent.x = nearX;
              ent.y = nearY;
              ent.dx = 0;
              ent.dy = 0;
            }
          } else {
            const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
            const valid = dirs.filter(([vx, vy]) => canEnter(nearX + vx, nearY + vy, true));
            const nonReverse = valid.filter(([vx, vy]) => !(vx === -ent.dx && vy === -ent.dy));
            const pool = nonReverse.length > 0 ? nonReverse : valid;
            if (pool.length > 0 && (!canEnter(nearX + ent.dx, nearY + ent.dy, true) || pool.length > 1)) {
              if (ent.lastTurnKey !== `${nearX}_${nearY}`) {
                ent.lastTurnKey = `${nearX}_${nearY}`;
                const pick = pool[Math.floor(Math.random() * pool.length)];
                ent.x = nearX;
                ent.y = nearY;
                ent.dx = pick[0];
                ent.dy = pick[1];
              }
            }
          }
        } else if (isGhost) {
          ent.lastTurnKey = '';
        }

        ent.x += ent.dx * curSpeed * dt;
        ent.y += ent.dy * curSpeed * dt;
        if (ent.x < -0.45) ent.x += COLS;
        if (ent.x > COLS - 0.55) ent.x -= COLS;
      }

      api.onUpdate((rawDt) => {
        const dt = clampDt(rawDt);
        if (invuln > 0) invuln = Math.max(0, invuln - dt);
        if (powerTimer > 0) {
          powerTimer = Math.max(0, powerTimer - dt);
          if (powerTimer <= 0) {
            ghostEatCombo = 0;
            updateHUD();
          }
        }
        if (dotComboTimer > 0) {
          dotComboTimer = Math.max(0, dotComboTimer - dt);
          if (dotComboTimer <= 0) dotCombo = 0;
        }
        if (pac.chompSquash > 0) pac.chompSquash = Math.max(0, pac.chompSquash - dt * 6);

        stepEntity(pac, dt, false, pac.speed);

        // 無敵能量期間拖出霓虹殘影
        if (powerTimer > 0 && (pac.dx !== 0 || pac.dy !== 0)) {
          trailAccum += dt;
          if (trailAccum >= 0.032) {
            trailAccum = 0;
            const rainbow = ['#38BDF8', '#C084FC', '#F472B6', '#FACC15', '#4ADE80'];
            pacTrails.push({
              x: offsetX + (pac.x + 0.5) * CELL,
              y: offsetY + (pac.y + 0.5) * CELL,
              color: rainbow[pacTrails.length % rainbow.length],
              life: 0.28,
              maxLife: 0.28
            });
            if (pacTrails.length > 14) pacTrails.shift();
          }
        }

        for (let i = pacTrails.length - 1; i >= 0; i--) {
          pacTrails[i].life -= dt;
          if (pacTrails[i].life <= 0) pacTrails.splice(i, 1);
        }

        for (let i = burstWaves.length - 1; i >= 0; i--) {
          const bw = burstWaves[i];
          bw.life -= dt;
          if (bw.life <= 0) { burstWaves.splice(i, 1); continue; }
          const p = 1 - bw.life / bw.maxLife;
          bw.r = 10 + (bw.maxR - 10) * (1 - Math.pow(1 - p, 2.3));
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.life -= dt;
          if (sp.life <= 0) { sparks.splice(i, 1); continue; }
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vx *= Math.exp(-3 * dt);
          sp.vy *= Math.exp(-3 * dt);
        }

        // 檢查吃能量豆或大櫻桃
        const gx = (Math.round(pac.x) + COLS) % COLS;
        const gy = Math.round(pac.y);
        if (gy >= 0 && gy < ROWS && dots[gy][gx] > 0) {
          const item = dots[gy][gx];
          dots[gy][gx] = 0;
          dotsLeft--;
          pac.chompSquash = 1;
          const px = offsetX + (gx + 0.5) * CELL;
          const py = offsetY + (gy + 0.5) * CELL;
          if (item === 2) {
            powerTimer = 7.5;
            ghostEatCombo = 0;
            score += 50;
            burstWaves.push({ x: px, y: py, r: 10, maxR: 110, life: 0.5, maxLife: 0.5, color: '#38BDF8' });
            safeShake(api, 3.5);
            safeFlash(api, '#38BDF8', 0.22);
            api.sfx('magic');
            api.particles(px, py, '#38BDF8', 22);
            api.popupText(px, py - 20, '🍒 超級能量！快吃藍色幽靈！', '#0284C7');
            api.speak('吃到大櫻桃！小幽靈變藍色了！');
          } else {
            score += 10;
            dotCombo = dotComboTimer > 0 ? Math.min(10, dotCombo + 1) : 1;
            dotComboTimer = 0.78;
            // 連吃豆子清脆遞增五聲音階
            playPenta(api, (dotCombo - 1) % 8, 0.09, 'sine');
            for (let k = 0; k < 4; k++) {
              const a = Math.random() * Math.PI * 2;
              const s = 35 + Math.random() * 55;
              sparks.push({ x: px, y: py, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 3.5, color: '#FDE047', life: 0.22, maxLife: 0.22 });
            }
          }
          updateHUD();

          if (dotsLeft <= 0) {
            safeFlash(api, '#FEF08A', 0.3);
            safeShake(api, 4);
            api.winLevel(3, score + 100, '好厲害！迷宮裡的能量豆全部吃光光囉！');
            return;
          }
        }

        // 更新幽靈與碰撞
        for (let i = 0; i < ghosts.length; i++) {
          const g = ghosts[i];
          if (g.respawnTimer > 0) {
            g.respawnTimer -= dt;
            if (g.respawnTimer <= 0) {
              g.x = ghostHome.x;
              g.y = ghostHome.y - 1;
              g.dx = Math.random() < 0.5 ? -1 : 1;
              g.dy = 0;
            }
            continue;
          }

          const gSpd = powerTimer > 0 ? g.speed * 0.68 : g.speed;
          stepEntity(g, dt, true, gSpd);

          if (Math.hypot(pac.x - g.x, pac.y - g.y) < 0.65) {
            const px = offsetX + (g.x + 0.5) * CELL;
            const py = offsetY + (g.y + 0.5) * CELL;
            if (powerTimer > 0) {
              g.respawnTimer = 3.5;
              g.x = ghostHome.x;
              g.y = ghostHome.y;
              ghostEatCombo++;
              const bonusPts = 80 * ghostEatCombo;
              score += bonusPts;
              pac.chompSquash = 1.25;
              burstWaves.push({ x: px, y: py, r: 12, maxR: 88, life: 0.45, maxLife: 0.45, color: '#38BDF8' });
              burstWaves.push({ x: px, y: py, r: 8, maxR: 62, life: 0.36, maxLife: 0.36, color: '#FEF08A' });
              for (let k = 0; k < 14; k++) {
                const a = (Math.PI * 2 * k) / 14;
                const s = 90 + Math.random() * 120;
                sparks.push({ x: px, y: py, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 5.5, color: k % 2 === 0 ? '#38BDF8' : '#FEF08A', life: 0.44, maxLife: 0.44 });
              }
              api.sfx('star');
              playPenta(api, Math.min(10, 4 + ghostEatCombo * 2), 0.28, 'triangle');
              safeHitstop(api, 0.055);
              safeShake(api, 5.2);
              safeFlash(api, '#38BDF8', 0.25);
              api.particles(px, py, ['#38BDF8', '#FEF08A', '#FFFFFF'], 24);
              api.popupText(px, py - 22, `👻 反吃小幽靈 +${bonusPts}！`, '#2563EB');
              updateHUD();
            } else if (invuln <= 0) {
              hearts--;
              invuln = 1.6;
              pac.x = startPac.x;
              pac.y = startPac.y;
              pac.dx = 0;
              pac.dy = 0;
              api.sfx('wrong');
              safeShake(api, 4.5);
              safeHitstop(api, 0.04);
              safeFlash(api, '#FB7185', 0.24);
              burstWaves.push({ x: px, y: py, r: 12, maxR: 72, life: 0.4, maxLife: 0.4, color: '#FB7185' });
              api.particles(px, py, '#FB7185', 18);
              updateHUD();
              if (hearts <= 0) {
                api.loseLevel('被小幽靈抓到囉！記得先去吃角落的大櫻桃就能反敗為勝喔！');
                return;
              } else {
                api.popupText(offsetX + (pac.x + 0.5) * CELL, offsetY + (pac.y + 0.5) * CELL - 24, `❤️ 護盾保護！剩 ${hearts} 顆心`, '#E11D48');
                api.speak('小心小幽靈喔！');
              }
            }
          }
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'space', elapsed);

        const wallNeon = powerTimer > 0
          ? (Math.sin(elapsed * 12) > 0 ? '#C084FC' : '#38BDF8')
          : '#38BDF8';
        const wallFill = powerTimer > 0 ? '#312E81' : '#1E3A8A';

        // 迷宮底板與霓虹發光外框
        ctx.save();
        ctx.globalAlpha = 0.35;
        api.draw.roundRect(ctx, offsetX - 12, offsetY - 12, COLS * CELL + 24, ROWS * CELL + 24, 24, null, wallNeon, 8);
        ctx.restore();
        api.draw.roundRect(ctx, offsetX - 8, offsetY - 8, COLS * CELL + 16, ROWS * CELL + 16, 20, '#0B1120', wallNeon, 3.5);

        // 繪製迷宮霓虹發光牆壁（鄰接走道處高亮霓虹邊緣光！）與呼吸光暈能量豆
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const x = offsetX + c * CELL;
            const y = offsetY + r * CELL;
            if (walls[r][c]) {
              api.draw.roundRect(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 8, wallFill, 'rgba(96,165,250,0.45)', 1.6);
              api.draw.roundRect(ctx, x + 6, y + 5, CELL - 12, 5, 2.5, 'rgba(255,255,255,0.2)');
              // 僅在面向走道的外露邊繪製銳利霓虹發光邊線
              ctx.save();
              ctx.strokeStyle = wallNeon;
              ctx.lineWidth = 2.6;
              ctx.lineCap = 'round';
              if (r > 0 && !walls[r - 1][c]) {
                ctx.beginPath(); ctx.moveTo(x + 4, y + 2.5); ctx.lineTo(x + CELL - 4, y + 2.5); ctx.stroke();
              }
              if (r < ROWS - 1 && !walls[r + 1][c]) {
                ctx.beginPath(); ctx.moveTo(x + 4, y + CELL - 2.5); ctx.lineTo(x + CELL - 4, y + CELL - 2.5); ctx.stroke();
              }
              if (c > 0 && !walls[r][c - 1]) {
                ctx.beginPath(); ctx.moveTo(x + 2.5, y + 4); ctx.lineTo(x + 2.5, y + CELL - 4); ctx.stroke();
              }
              if (c < COLS - 1 && !walls[r][c + 1]) {
                ctx.beginPath(); ctx.moveTo(x + CELL - 2.5, y + 4); ctx.lineTo(x + CELL - 2.5, y + CELL - 4); ctx.stroke();
              }
              ctx.restore();
            } else if (dots[r][c] === 1) {
              const dcx = x + CELL / 2;
              const dcy = y + CELL / 2;
              const dp = 0.78 + 0.22 * Math.sin(elapsed * 4.5 + r + c);
              ctx.fillStyle = `rgba(253,224,71,${(0.24 * dp).toFixed(2)})`;
              ctx.beginPath();
              ctx.arc(dcx, dcy, safeR(9 * dp), 0, Math.PI * 2);
              ctx.fill();
              api.draw.glossyBall(ctx, dcx, dcy, 5.2, '#FDE047');
            } else if (dots[r][c] === 2) {
              const ccx = x + CELL / 2;
              const ccy = y + CELL / 2 + Math.sin(elapsed * 6) * 2.5;
              const cg = ctx.createRadialGradient(ccx, ccy, 3, ccx, ccy, 22);
              cg.addColorStop(0, 'rgba(251,113,133,0.6)');
              cg.addColorStop(1, 'rgba(251,113,133,0)');
              ctx.fillStyle = cg;
              ctx.beginPath();
              ctx.arc(ccx, ccy, 22, 0, Math.PI * 2);
              ctx.fill();
              ctx.save();
              ctx.strokeStyle = 'rgba(250,204,21,0.75)';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(ccx, ccy, safeR(15 + Math.sin(elapsed * 8) * 2), 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
              api.draw.emoji(ctx, '🍒', ccx, ccy, 25);
            }
          }
        }

        // 無敵能量期間小精靈霓虹殘影
        pacTrails.forEach(tr => {
          const a = Math.max(0, tr.life / tr.maxLife);
          ctx.save();
          ctx.globalAlpha = a * 0.42;
          ctx.fillStyle = tr.color;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, safeR(14 * (0.55 + 0.45 * a)), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 繪製立體果凍高光可愛小幽靈（眼睛追蹤小精靈＋逃跑發抖動態！）
        ghosts.forEach((g, gIdx) => {
          const isScared = powerTimer > 0;
          const shiverX = isScared ? Math.sin(elapsed * 48 + gIdx * 2) * 1.9 : 0;
          const gx = offsetX + (g.x + 0.5) * CELL + shiverX;
          const gy = offsetY + (g.y + 0.5) * CELL + Math.sin(elapsed * 6 + gIdx) * 1.6;
          if (g.respawnTimer > 0) {
            api.draw.emoji(ctx, '👀', gx, gy, 22);
            return;
          }
          const flashWhite = isScared && powerTimer < 2.0 && Math.floor(elapsed * 10) % 2 === 0;
          const bodyCol = isScared ? (flashWhite ? '#E2E8F0' : '#2563EB') : g.color;

          ctx.save();
          // 底部柔和懸浮暗影
          ctx.fillStyle = 'rgba(0,0,0,0.32)';
          ctx.beginPath();
          ctx.ellipse(gx, gy + 16, 12, 4, 0, 0, Math.PI * 2);
          ctx.fill();

          const skirtWave = Math.sin(elapsed * (isScared ? 20 : 12) + gIdx) * 2.2;
          ctx.fillStyle = bodyCol;
          ctx.beginPath();
          ctx.arc(gx, gy - 3, 14.5, Math.PI, 0);
          ctx.lineTo(gx + 14.5, gy + 13);
          ctx.lineTo(gx + 8, gy + 9 + skirtWave);
          ctx.lineTo(gx, gy + 13.5 - skirtWave);
          ctx.lineTo(gx - 8, gy + 9 + skirtWave);
          ctx.lineTo(gx - 14.5, gy + 13);
          ctx.closePath();
          ctx.fill();
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();

          // 幽靈頭頂果凍高光斑與腮紅
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath();
          ctx.ellipse(gx - 6, gy - 9, 4.5, 2.5, -0.4, 0, Math.PI * 2);
          ctx.fill();

          if (!isScared) {
            ctx.fillStyle = 'rgba(255,255,255,0.38)';
            ctx.beginPath();
            ctx.ellipse(gx - 8.5, gy + 2, 3, 1.8, 0, 0, Math.PI * 2);
            ctx.ellipse(gx + 8.5, gy + 2, 3, 1.8, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // 逃跑驚慌小冷汗滴
            const dropY = gy - 16 + ((elapsed * 18 + gIdx * 5) % 8);
            ctx.fillStyle = '#BAE6FD';
            ctx.beginPath();
            ctx.arc(gx + 13, dropY, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }

          // 鬼魂眼睛即時追蹤小精靈方向！
          const toPacX = pac.x - g.x;
          const toPacY = pac.y - g.y;
          const toDist = Math.hypot(toPacX, toPacY) || 1;
          const lookX = isScared ? (-toPacX / toDist) * 1.6 : (toPacX / toDist) * 1.9;
          const lookY = isScared ? (-toPacY / toDist) * 1.6 : (toPacY / toDist) * 1.9;

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(gx - 5, gy - 3, 4.5, 0, Math.PI * 2);
          ctx.arc(gx + 5, gy - 3, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = isScared ? '#FACC15' : '#0F172A';
          ctx.beginPath();
          ctx.arc(gx - 5 + lookX, gy - 3 + lookY, 2.3, 0, Math.PI * 2);
          ctx.arc(gx + 5 + lookX, gy - 3 + lookY, 2.3, 0, Math.PI * 2);
          ctx.fill();

          if (isScared) {
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(gx - 6, gy + 5);
            ctx.lineTo(gx - 3, gy + 3);
            ctx.lineTo(gx, gy + 5);
            ctx.lineTo(gx + 3, gy + 3);
            ctx.lineTo(gx + 6, gy + 5);
            ctx.stroke();
          } else {
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.8;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(gx, gy + 2.5, 3.2, 0.15 * Math.PI, 0.85 * Math.PI);
            ctx.stroke();
          }
          ctx.restore();
        });

        // 繪製立體高光可愛小精靈（咬豆果凍彈性＋無敵霓虹光環！）
        const blinkHide = invuln > 0 && Math.floor(elapsed * 16) % 2 === 0;
        if (!blinkHide) {
          const px = offsetX + (pac.x + 0.5) * CELL;
          const py = offsetY + (pac.y + 0.5) * CELL;
          const mouth = 0.08 + Math.abs(Math.sin(elapsed * 13)) * 0.54;
          let angle = 0;
          if (pac.dx === -1) angle = Math.PI;
          else if (pac.dy === -1) angle = -Math.PI / 2;
          else if (pac.dy === 1) angle = Math.PI / 2;

          ctx.save();
          ctx.translate(px, py);

          // 吃能量豆時全身霓虹無敵光環
          if (powerTimer > 0) {
            const auraR = safeR(26 + Math.sin(elapsed * 14) * 3.5);
            const ag = ctx.createRadialGradient(0, 0, 10, 0, 0, auraR);
            ag.addColorStop(0, 'rgba(56,189,248,0.62)');
            ag.addColorStop(0.6, 'rgba(192,132,252,0.35)');
            ag.addColorStop(1, 'rgba(192,132,252,0)');
            ctx.fillStyle = ag;
            ctx.beginPath();
            ctx.arc(0, 0, auraR, 0, Math.PI * 2);
            ctx.fill();

            ctx.save();
            ctx.rotate(elapsed * 4);
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 2.6;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.arc(0, 0, safeR(21 + Math.sin(elapsed * 12) * 1.5), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          } else {
            ctx.fillStyle = 'rgba(250,204,21,0.26)';
            ctx.beginPath();
            ctx.arc(0, 0, 19, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.rotate(angle);
          // 咬豆果凍壓扁回彈（Squash & Stretch）
          const sq = Math.sin(Math.min(1, pac.chompSquash) * Math.PI);
          ctx.scale(1 + sq * 0.16, 1 - sq * 0.12);

          const pGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, 16);
          pGrad.addColorStop(0, '#FEF9C3');
          pGrad.addColorStop(0.45, '#FACC15');
          pGrad.addColorStop(1, '#EAB308');
          ctx.fillStyle = pGrad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, 15.5, mouth, Math.PI * 2 - mouth);
          ctx.closePath();
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = powerTimer > 0 ? '#7DD3FC' : '#FFFFFF';
          ctx.stroke();

          // 閃亮大眼與紅撲撲腮紅（垂直翻轉避免朝左時眼睛倒置）
          const eyeFlip = pac.dx === -1 ? -1 : 1;
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(2, -7 * eyeFlip, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(1.2, -7.8 * eyeFlip, 1.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(244,63,94,0.55)';
          ctx.beginPath();
          ctx.arc(-3, -3 * eyeFlip, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 吃鬼魂霓虹衝擊波與星芒碎片
        burstWaves.forEach(bw => {
          const a = Math.max(0, bw.life / bw.maxLife);
          drawShockwave(ctx, bw.x, bw.y, bw.r, a * 0.9, bw.color, 5 * a);
        });
        sparks.forEach(sp => {
          const a = Math.max(0, sp.life / sp.maxLife);
          drawSparkle4(ctx, sp.x, sp.y, sp.r * a, sp.color, a, elapsed * 6);
        });

        // 頂部能量狀態提示
        if (powerTimer > 0) {
          api.draw.roundRect(ctx, 265, 10, 270, 32, 16, '#2563EB', '#7DD3FC', 2.5);
          api.draw.text(ctx, `⚡ 超級櫻桃時間：${powerTimer.toFixed(1)} 秒`, 400, 26, 17, '#FFFFFF');
        }
      });
    }
  });

  // ===========================================================================
  // 029 太空泡泡防衛隊 (GitHub Space Invaders)
  // ===========================================================================
  registerGame({
    id: 'g029',
    num: 29,
    title: '太空泡泡防衛隊',
    category: 'github',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 5–12歲',
    sourceTag: 'GitHub Space Invaders',
    icon: '🚀',
    bgmTrack: 4,
    controlsHint: '左右滑動滑鼠或按左右鍵移動太空船（自動發射星星光波！）',
    rulesText: '左右移動玩具太空船，自動與點擊發射星星光波，把整排搖擺的外星小章魚通通消滅！',
    setup(api) {
      const lv = api.level;
      api.enableDPad('lr');

      const rows = Math.min(4, 2 + Math.floor((lv - 1) / 3));
      const cols = Math.min(9, 5 + Math.floor(lv / 2));
      const ALIENS = [
        { emoji: '🛸', color: '#38BDF8', pts: 30 },
        { emoji: '👾', color: '#C084FC', pts: 20 },
        { emoji: '🐙', color: '#FB7185', pts: 15 },
        { emoji: '👾', color: '#4ADE80', pts: 15 }
      ];

      let score = 0;
      let hearts = 3;
      let invuln = 0;
      let tripleTimer = 0;
      let killCombo = 0;
      let killComboTimer = 0;
      let lastHitColor = '';
      let lastHitPos = null;

      const ship = {
        x: api.W / 2,
        prevX: api.W / 2,
        y: 444,
        fireCooldown: 0,
        recoilY: 0,
        muzzleFlash: 0,
        tilt: 0
      };

      const invaders = [];
      const spacingX = 64;
      const spacingY = 48;
      const startX = (api.W - (cols - 1) * spacingX) / 2;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const meta = ALIENS[r % ALIENS.length];
          invaders.push({
            x: startX + c * spacingX,
            y: 78 + r * spacingY,
            emoji: meta.emoji,
            color: meta.color,
            pts: meta.pts
          });
        }
      }
      const totalInvaders = invaders.length;

      let fleetDir = 1;
      const fleetBaseSpeed = 48 + lv * 8;
      let enemyShotTimer = 1.4;
      const lasers = [];
      const bubbles = [];
      const starsDrop = [];

      // 3A 視覺特效：同色連鎖波紋、重力彈跳掉落泡泡、連鎖光弧、宇宙流星
      const ripples = [];
      const bouncingBubbles = [];
      const chainArcs = [];
      const meteors = [];
      let meteorTimer = 0.8;

      function updateHUD() {
        api.setScore(`剩 ${invaders.length} 隻`, `護盾 ${'❤️'.repeat(Math.max(0, hearts))}`);
        safeIntensity(Math.min(1, 1 - invaders.length / Math.max(1, totalInvaders)));
      }
      updateHUD();
      api.setPrompt('左右滑動玩具太空船發射星星光波，把外星小章魚全部清光光吧！', true);

      function spawnBouncingBubbles(x, y, color, count) {
        const palette = [color || '#38BDF8', '#F472B6', '#FACC15', '#A78BFA', '#4ADE80'];
        for (let i = 0; i < count; i++) {
          bouncingBubbles.push({
            x: x + (Math.random() - 0.5) * 14,
            y: y + (Math.random() - 0.5) * 10,
            vx: (Math.random() - 0.5) * 190,
            vy: -70 - Math.random() * 120,
            r: 5 + Math.random() * 5,
            color: i === 0 ? (color || '#38BDF8') : palette[i % palette.length],
            bounces: 0,
            life: 1.45,
            maxLife: 1.45
          });
        }
        if (bouncingBubbles.length > 48) bouncingBubbles.splice(0, bouncingBubbles.length - 48);
      }

      function shootStar() {
        if (ship.fireCooldown > 0) return;
        ship.fireCooldown = 0.24;
        ship.recoilY = 6.2;
        ship.muzzleFlash = 1;
        api.sfx('pop');
        lasers.push({ x: ship.x, y: ship.y - 26, vx: 0, vy: -440 });
        if (tripleTimer > 0) {
          lasers.push({ x: ship.x - 14, y: ship.y - 22, vx: -95, vy: -425 });
          lasers.push({ x: ship.x + 14, y: ship.y - 22, vx: 95, vy: -425 });
        }
      }

      api.onPointerMove((px) => {
        ship.x = Math.max(46, Math.min(api.W - 46, px));
      });
      api.onPointerDown((px) => {
        ship.x = Math.max(46, Math.min(api.W - 46, px));
        ship.fireCooldown = Math.min(ship.fireCooldown, 0.04);
        shootStar();
      });
      api.onKeyDown((key) => {
        if (key === ' ' || key === 'ArrowUp') {
          ship.fireCooldown = Math.min(ship.fireCooldown, 0.04);
          shootStar();
        }
      });

      api.onUpdate((rawDt) => {
        const dt = clampDt(rawDt);
        if (invuln > 0) invuln = Math.max(0, invuln - dt);
        if (tripleTimer > 0) tripleTimer = Math.max(0, tripleTimer - dt);
        if (ship.fireCooldown > 0) ship.fireCooldown -= dt;
        if (ship.recoilY > 0.05) ship.recoilY *= Math.exp(-18 * dt);
        else ship.recoilY = 0;
        if (ship.muzzleFlash > 0) ship.muzzleFlash = Math.max(0, ship.muzzleFlash - dt * 7);
        if (killComboTimer > 0) {
          killComboTimer = Math.max(0, killComboTimer - dt);
          if (killComboTimer <= 0) { killCombo = 0; lastHitColor = ''; }
        }

        if (api.keys.ArrowLeft || api.keys.a || api.keys.A) {
          ship.x = Math.max(46, ship.x - 390 * dt);
        }
        if (api.keys.ArrowRight || api.keys.d || api.keys.D) {
          ship.x = Math.min(api.W - 46, ship.x + 390 * dt);
        }

        // 太空船水平速度微傾
        const velX = (ship.x - ship.prevX) / dt;
        ship.prevX = ship.x;
        const targetTilt = Math.max(-0.22, Math.min(0.22, velX / 1200));
        ship.tilt += (targetTilt - ship.tilt) * Math.min(1, dt * 12);

        // 背景流星生成與移動
        meteorTimer -= dt;
        if (meteorTimer <= 0) {
          meteorTimer = 1.6 + Math.random() * 2.2;
          meteors.push({
            x: 180 + Math.random() * 720,
            y: -10,
            vx: -260 - Math.random() * 140,
            vy: 140 + Math.random() * 90,
            len: 46 + Math.random() * 38,
            life: 1.1,
            maxLife: 1.1,
            color: Math.random() < 0.5 ? '#BAE6FD' : '#FEF08A'
          });
          if (meteors.length > 6) meteors.shift();
        }
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.life -= dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          if (m.life <= 0 || m.x < -120 || m.y > api.H + 80) meteors.splice(i, 1);
        }

        // 波紋、連鎖電弧與重力彈跳掉落泡泡更新
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.life -= dt;
          if (rp.life <= 0) { ripples.splice(i, 1); continue; }
          const p = 1 - rp.life / rp.maxLife;
          rp.r = 10 + (rp.maxR - 10) * (1 - Math.pow(1 - p, 2.2));
        }

        for (let i = chainArcs.length - 1; i >= 0; i--) {
          chainArcs[i].life -= dt;
          if (chainArcs[i].life <= 0) chainArcs.splice(i, 1);
        }

        const floorY = api.H - 12;
        for (let i = bouncingBubbles.length - 1; i >= 0; i--) {
          const bb = bouncingBubbles[i];
          bb.life -= dt;
          if (bb.life <= 0) { bouncingBubbles.splice(i, 1); continue; }
          bb.vy += 520 * dt;
          bb.x += bb.vx * dt;
          bb.y += bb.vy * dt;
          if (bb.y + bb.r >= floorY && bb.vy > 0) {
            bb.y = floorY - bb.r;
            bb.vy = -bb.vy * 0.58;
            bb.vx *= 0.85;
            bb.bounces++;
            if (bb.bounces >= 3) {
              ripples.push({ x: bb.x, y: bb.y, r: 4, maxR: 22, life: 0.22, maxLife: 0.22, color: bb.color });
              bouncingBubbles.splice(i, 1);
            }
          }
        }

        // 自動連續發射星星光波，對幼兒超友善！
        if (ship.fireCooldown <= 0) {
          shootStar();
        }

        // 外星小章魚整隊搖擺推進
        const speedBoost = 1 + (1 - invaders.length / Math.max(1, rows * cols)) * 0.85;
        let hitEdge = false;
        for (let i = 0; i < invaders.length; i++) {
          invaders[i].x += fleetDir * fleetBaseSpeed * speedBoost * dt;
          if (invaders[i].x < 46 && fleetDir < 0) hitEdge = true;
          if (invaders[i].x > api.W - 46 && fleetDir > 0) hitEdge = true;
        }
        if (hitEdge) {
          fleetDir = -fleetDir;
          for (let i = 0; i < invaders.length; i++) {
            invaders[i].y += 18;
            if (invaders[i].y >= ship.y - 36) {
              api.loseLevel('外星小章魚降落到基地囉！再駕駛太空船出發防衛地球吧！');
              return;
            }
          }
        }

        // 外星人偶爾吐出慢速七彩黏土泡泡
        enemyShotTimer -= dt;
        if (enemyShotTimer <= 0 && invaders.length > 0) {
          const shooter = invaders[Math.floor(Math.random() * invaders.length)];
          bubbles.push({
            x: shooter.x,
            y: shooter.y + 18,
            vy: 135 + lv * 10,
            color: shooter.color
          });
          enemyShotTimer = Math.max(0.75, 1.65 - lv * 0.08);
        }

        // 星星光波碰撞檢查
        for (let i = lasers.length - 1; i >= 0; i--) {
          const l = lasers[i];
          l.x += l.vx * dt;
          l.y += l.vy * dt;
          if (l.y < -20) {
            lasers.splice(i, 1);
            continue;
          }

          let consumed = false;
          // 星星光波打破外星泡泡並炸出重力彈跳小彩泡！
          for (let b = bubbles.length - 1; b >= 0; b--) {
            if (Math.hypot(l.x - bubbles[b].x, l.y - bubbles[b].y) < 22) {
              const bCol = bubbles[b].color || '#7DD3FC';
              ripples.push({ x: bubbles[b].x, y: bubbles[b].y, r: 8, maxR: 48, life: 0.34, maxLife: 0.34, color: bCol });
              spawnBouncingBubbles(bubbles[b].x, bubbles[b].y, bCol, 4);
              api.particles(bubbles[b].x, bubbles[b].y, bCol, 10);
              api.sfx('pop');
              bubbles.splice(b, 1);
              lasers.splice(i, 1);
              consumed = true;
              break;
            }
          }
          if (consumed) continue;

          for (let k = invaders.length - 1; k >= 0; k--) {
            const inv = invaders[k];
            if (Math.hypot(l.x - inv.x, l.y - inv.y) < 26) {
              const sameColorChain = lastHitColor === inv.color && killComboTimer > 0 && lastHitPos;
              killCombo = killComboTimer > 0 ? Math.min(10, killCombo + 1) : 1;
              killComboTimer = 1.6;
              score += inv.pts + (sameColorChain ? 10 : 0);

              ripples.push({ x: inv.x, y: inv.y, r: 10, maxR: sameColorChain ? 76 : 56, life: 0.4, maxLife: 0.4, color: inv.color });
              spawnBouncingBubbles(inv.x, inv.y, inv.color, 3);
              if (sameColorChain) {
                chainArcs.push({ x1: lastHitPos.x, y1: lastHitPos.y, x2: inv.x, y2: inv.y, color: inv.color, life: 0.28, maxLife: 0.28 });
                api.popupText(inv.x, inv.y - 18, `✨ 同色連鎖 +${inv.pts + 10}`, inv.color);
              }
              lastHitColor = inv.color;
              lastHitPos = { x: inv.x, y: inv.y };

              api.sfx('coin');
              playPenta(api, Math.min(10, killCombo - 1), 0.18, 'triangle');
              safeShake(api, sameColorChain ? 2.6 : 1.5);
              if (killCombo >= 4) safeFlash(api, inv.color, 0.12);
              api.particles(inv.x, inv.y, [inv.color, '#FFFFFF', '#FACC15'], 16);
              if (Math.random() < 0.18) {
                starsDrop.push({ x: inv.x, y: inv.y, vy: 130 });
              }
              invaders.splice(k, 1);
              lasers.splice(i, 1);
              updateHUD();

              if (invaders.length === 0) {
                safeHitstop(api, 0.05);
                safeShake(api, 4.5);
                safeFlash(api, '#FEF08A', 0.28);
                api.winLevel(3, score + hearts * 30, '太神勇了！外星小章魚全部被星星光波趕跑囉！');
                return;
              }
              break;
            }
          }
        }

        // 接取三重星光砲道具
        for (let i = starsDrop.length - 1; i >= 0; i--) {
          const sd = starsDrop[i];
          sd.y += sd.vy * dt;
          if (Math.hypot(sd.x - ship.x, sd.y - ship.y) < 38) {
            tripleTimer = 9;
            starsDrop.splice(i, 1);
            ripples.push({ x: ship.x, y: ship.y, r: 16, maxR: 110, life: 0.5, maxLife: 0.5, color: '#FACC15' });
            safeFlash(api, '#FEF08A', 0.22);
            api.sfx('magic');
            api.popupText(ship.x, ship.y - 36, '🌟 三重星光砲火力全開！', '#FACC15');
            api.speak('獲得三重星星光波！');
          } else if (sd.y > api.H + 30) {
            starsDrop.splice(i, 1);
          }
        }

        // 外星太空泡泡碰撞
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i];
          b.y += b.vy * dt;
          if (invuln <= 0 && Math.hypot(b.x - ship.x, b.y - ship.y) < 28) {
            bubbles.splice(i, 1);
            hearts--;
            killCombo = 0;
            invuln = 1.25;
            api.sfx('wrong');
            safeShake(api, 4.5);
            safeHitstop(api, 0.04);
            safeFlash(api, '#FB7185', 0.24);
            ripples.push({ x: ship.x, y: ship.y, r: 12, maxR: 72, life: 0.4, maxLife: 0.4, color: '#FB7185' });
            api.particles(ship.x, ship.y, '#FB7185', 18);
            updateHUD();
            if (hearts <= 0) {
              api.loseLevel('太空船護盾沒電囉！再充電出發保護宇宙吧！');
              return;
            } else {
              api.popupText(ship.x, ship.y - 38, `❤️ 護盾抵擋！剩 ${hearts} 顆心`, '#F43F5E');
            }
          } else if (b.y > api.H + 25) {
            bubbles.splice(i, 1);
          }
        }
      });

      function drawClayBubble(ctx, bx, by, r, color, elapsed) {
        const rad = safeR(r);
        ctx.save();
        // 外環七彩反光光暈
        const rg = ctx.createRadialGradient(bx, by, safeR(rad * 0.2), bx, by, safeR(rad * 1.45));
        rg.addColorStop(0, 'rgba(255,255,255,0.6)');
        rg.addColorStop(0.55, color || '#38BDF8');
        rg.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(bx, by, safeR(rad * 1.45), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        api.draw.glossyBall(ctx, bx, by, rad, color || '#38BDF8', '#FFFFFF');
        // 黏土七彩反光弧邊
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(bx, by, safeR(rad * 0.76), Math.PI * 0.15 + elapsed * 2, Math.PI * 0.7 + elapsed * 2);
        ctx.stroke();
        ctx.restore();
      }

      function drawCuteAlien(ctx, inv, idx, elapsed) {
        const wobble = Math.sin(elapsed * 6 + idx) * 0.14;
        const bobY = Math.sin(elapsed * 5 + idx * 0.8) * 2.5;
        ctx.save();
        ctx.translate(inv.x, inv.y + bobY);
        ctx.rotate(wobble);

        if (inv.emoji === '🛸') {
          api.draw.glossyBall(ctx, 0, -6, 13, '#BAE6FD', '#FFFFFF');
          api.draw.cuteFace(ctx, 0, -6, 9, 'happy');
          ctx.fillStyle = inv.color;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 4, 22, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          [-12, 0, 12].forEach((lx, li) => {
            ctx.fillStyle = (Math.floor(elapsed * 6 + li) % 2 === 0) ? '#FACC15' : '#FB7185';
            ctx.beginPath();
            ctx.arc(lx, 4, 3, 0, Math.PI * 2);
            ctx.fill();
          });
        } else {
          const tentWave = Math.sin(elapsed * 10 + idx) * 3;
          ctx.strokeStyle = inv.color;
          ctx.lineWidth = 5.5;
          ctx.lineCap = 'round';
          [-11, -4, 4, 11].forEach((tx, ti) => {
            ctx.beginPath();
            ctx.moveTo(tx * 0.8, 6);
            ctx.quadraticCurveTo(tx, 14, tx + (ti % 2 === 0 ? tentWave : -tentWave), 18);
            ctx.stroke();
          });
          api.draw.glossyBall(ctx, 0, -2, 16, inv.color, '#FFFFFF');
          api.draw.cuteFace(ctx, 0, 0, 12.5, 'happy');
        }
        ctx.restore();
      }

      function drawCuteSpaceship(ctx, sx, sy, tripleOn, elapsed) {
        ctx.save();
        ctx.translate(sx, sy + ship.recoilY);
        ctx.rotate(ship.tilt);

        if (tripleOn) {
          ctx.strokeStyle = 'rgba(250,204,21,0.75)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, safeR(34 + Math.sin(elapsed * 12) * 2), 0, Math.PI * 2);
          ctx.stroke();
        }

        // 發射瞬間機鼻星形閃光
        if (ship.muzzleFlash > 0) {
          drawSparkle4(ctx, 0, -32, 14 * ship.muzzleFlash, '#FEF08A', ship.muzzleFlash, elapsed * 14);
        }

        // 動態雙層推進尾焰
        const flameLen = 14 + Math.abs(Math.sin(elapsed * 24)) * 10;
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(-9, 18);
        ctx.lineTo(0, 18 + flameLen);
        ctx.lineTo(9, 18);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(-5, 18);
        ctx.lineTo(0, 14 + flameLen * 0.65);
        ctx.lineTo(5, 18);
        ctx.closePath();
        ctx.fill();

        // 左右紅色圓潤機翼
        ctx.fillStyle = '#EF4444';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-14, 2);
        ctx.quadraticCurveTo(-30, 12, -26, 22);
        ctx.lineTo(-10, 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(14, 2);
        ctx.quadraticCurveTo(30, 12, 26, 22);
        ctx.lineTo(10, 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 流線型珍珠白與天藍圓潤機身
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.moveTo(0, -28);
        ctx.quadraticCurveTo(20, -8, 16, 18);
        ctx.quadraticCurveTo(0, 22, -16, 18);
        ctx.quadraticCurveTo(-20, -8, 0, -28);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 3;
        ctx.stroke();

        // 機鼻塗裝
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.moveTo(0, -28);
        ctx.quadraticCurveTo(9, -18, 8, -13);
        ctx.lineTo(-8, -13);
        ctx.quadraticCurveTo(-9, -18, 0, -28);
        ctx.closePath();
        ctx.fill();

        // 透明水藍玻璃圓艙罩與微笑小太空人
        api.draw.glossyBall(ctx, 0, 1, 11.5, '#BAE6FD', '#0284C7');
        api.draw.cuteFace(ctx, 0, 2, 9, tripleOn ? 'excited' : 'happy');

        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'space', elapsed);

        // 宇宙呼吸星雲微光帶
        const nebShift = Math.sin(elapsed * 0.6) * 24;
        const nebA = ctx.createRadialGradient(260 + nebShift, 180, 18, 260 + nebShift, 180, 210);
        nebA.addColorStop(0, 'rgba(244, 114, 182, 0.14)');
        nebA.addColorStop(1, 'rgba(244, 114, 182, 0)');
        ctx.fillStyle = nebA;
        ctx.fillRect(-60, 0, api.W + 120, api.H);

        const nebB = ctx.createRadialGradient(580 - nebShift, 260, 18, 580 - nebShift, 260, 220);
        nebB.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
        nebB.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = nebB;
        ctx.fillRect(-60, 0, api.W + 120, api.H);

        // 動態劃過宇宙的流星群
        meteors.forEach(m => {
          const a = Math.max(0, m.life / m.maxLife);
          const norm = Math.hypot(m.vx, m.vy) || 1;
          const tx = m.x - (m.vx / norm) * m.len;
          const ty = m.y - (m.vy / norm) * m.len;
          const mg = ctx.createLinearGradient(m.x, m.y, tx, ty);
          mg.addColorStop(0, m.color);
          mg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.save();
          ctx.globalAlpha = a * 0.82;
          ctx.strokeStyle = mg;
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          drawSparkle4(ctx, m.x, m.y, 4.5, '#FFFFFF', a, elapsed * 8);
          ctx.restore();
        });

        // 發射瞄準雷射虛線（自動偵測正前方外星人並顯示準星微光！）
        ctx.save();
        ctx.strokeStyle = tripleTimer > 0 ? 'rgba(250, 204, 21, 0.42)' : 'rgba(56, 189, 248, 0.36)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 8]);
        ctx.lineDashOffset = -elapsed * 60;
        // 主瞄準虛線
        let lockInv = null;
        let lockY = 30;
        invaders.forEach(inv => {
          if (Math.abs(inv.x - ship.x) < 26 && inv.y > lockY) {
            lockY = inv.y;
            lockInv = inv;
          }
        });
        ctx.beginPath();
        ctx.moveTo(ship.x, ship.y - 32);
        ctx.lineTo(ship.x, lockInv ? lockInv.y + 18 : 30);
        ctx.stroke();
        if (tripleTimer > 0) {
          ctx.beginPath();
          ctx.moveTo(ship.x - 14, ship.y - 26);
          ctx.lineTo(ship.x - 100, 60);
          ctx.moveTo(ship.x + 14, ship.y - 26);
          ctx.lineTo(ship.x + 100, 60);
          ctx.stroke();
        }
        ctx.restore();

        // 目標外星人準星微光圈
        if (lockInv) {
          ctx.save();
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(lockInv.x, lockInv.y, safeR(24 + Math.sin(elapsed * 12) * 2), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 防衛底線光帶
        ctx.save();
        ctx.strokeStyle = 'rgba(56,189,248,0.35)';
        ctx.setLineDash([10, 8]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(20, ship.y - 32);
        ctx.lineTo(api.W - 20, ship.y - 32);
        ctx.stroke();
        ctx.restore();

        // 同色連鎖閃電光弧
        chainArcs.forEach(ca => {
          const a = Math.max(0, ca.life / ca.maxLife);
          const midX = (ca.x1 + ca.x2) / 2;
          const midY = (ca.y1 + ca.y2) / 2 - 14;
          ctx.save();
          ctx.globalAlpha = a;
          ctx.strokeStyle = ca.color;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(ca.x1, ca.y1);
          ctx.quadraticCurveTo(midX, midY, ca.x2, ca.y2);
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
        });

        // 繪製手繪立體外星小章魚與飛碟
        invaders.forEach((inv, idx) => {
          drawCuteAlien(ctx, inv, idx, elapsed);
        });

        // 同色連鎖與擊破爆裂波紋
        ripples.forEach(rp => {
          const a = Math.max(0, rp.life / rp.maxLife);
          drawShockwave(ctx, rp.x, rp.y, rp.r, a * 0.88, rp.color, 4.5 * a);
        });

        // 掉落泡泡重力彈跳特效
        bouncingBubbles.forEach(bb => {
          const a = Math.max(0, Math.min(1, bb.life * 1.4));
          ctx.save();
          ctx.globalAlpha = a;
          drawClayBubble(ctx, bb.x, bb.y, bb.r, bb.color, elapsed);
          ctx.restore();
        });

        // 繪製玩家發射的星星光波（附小尾流）
        lasers.forEach(l => {
          ctx.save();
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(l.x, l.y + 4);
          ctx.lineTo(l.x - l.vx * 0.035, l.y - l.vy * 0.035);
          ctx.stroke();
          ctx.restore();
          api.draw.star(ctx, l.x, l.y, 9.5, 4.5, 5, '#FACC15', '#FFFFFF');
        });

        // 繪製掉落的三重火力寶箱星
        starsDrop.forEach(sd => {
          api.draw.roundRect(ctx, sd.x - 26, sd.y - 14, 52, 28, 14, '#A855F7', '#FFFFFF', 2.5);
          api.draw.text(ctx, '🌟x3', sd.x, sd.y + 1, 15, '#FFFFFF');
        });

        // 繪製黏土七彩反光外星泡泡
        bubbles.forEach(b => {
          drawClayBubble(ctx, b.x, b.y, 11, b.color || '#38BDF8', elapsed);
        });

        // 繪製手繪精緻玩具太空船
        const blinkHide = invuln > 0 && Math.floor(elapsed * 16) % 2 === 0;
        if (!blinkHide) {
          drawCuteSpaceship(ctx, ship.x, ship.y, tripleTimer > 0, elapsed);
        }
      });
    }
  });

  // ===========================================================================
  // 030 花朵蜜蜂尋寶園 (GitHub Minesweeper)
  // ===========================================================================
  registerGame({
    id: 'g030',
    num: 30,
    title: '花朵蜜蜂尋寶園',
    category: 'github',
    ages: ['9-10', '11-12'],
    ageLabel: '國小 3–6年級',
    sourceTag: 'GitHub Minesweeper',
    icon: '🌻',
    bgmTrack: 7,
    controlsHint: '滑鼠點擊翻開草地，點左側按鈕或滑鼠右鍵切換插小紅旗🚩',
    rulesText: '草地底下藏著睡覺的小蜜蜂🐝！第一下點開絕對安全，看數字推理蜜蜂位置，翻開全部安全花圃就過關！',
    setup(api) {
      const lv = api.level;
      api.enableDPad('udlr');

      const CONFIGS = [
        { cols: 6, rows: 5, bees: 3 },
        { cols: 6, rows: 5, bees: 4 },
        { cols: 7, rows: 5, bees: 5 },
        { cols: 7, rows: 6, bees: 6 },
        { cols: 7, rows: 6, bees: 7 },
        { cols: 8, rows: 6, bees: 8 },
        { cols: 8, rows: 6, bees: 9 },
        { cols: 8, rows: 6, bees: 10 },
        { cols: 9, rows: 6, bees: 11 },
        { cols: 9, rows: 7, bees: 12 }
      ];
      const cfg = CONFIGS[Math.min(CONFIGS.length - 1, lv - 1)];
      const COLS = cfg.cols;
      const ROWS = cfg.rows;
      const totalBees = cfg.bees;
      const totalSafe = COLS * ROWS - totalBees;

      const CELL = Math.min(62, Math.floor(Math.min(500 / COLS, 410 / ROWS)));
      const boardW = COLS * CELL;
      const boardH = ROWS * CELL;
      const boardX = 258 + (516 - boardW) / 2;
      const boardY = (api.H - boardH) / 2 + 8;

      const NUM_COLORS = ['', '#2563EB', '#16A34A', '#DC2626', '#7C3AED', '#EA580C', '#0891B2', '#BE185D', '#1E293B'];

      const cells = Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => ({
          bee: false,
          revealed: false,
          flagged: false,
          count: 0,
          flower: Math.random() < 0.5 ? '🌸' : '🌼',
          revealDelay: 0,
          flipAnim: 1, // 0 -> 1 花瓣彈開動畫
          flagAnim: 0  // 1 -> 0 插旗彈跳動畫
        }))
      );

      let firstClickDone = false;
      let flagMode = false;
      let revealedSafe = 0;
      let flagsUsed = 0;
      let honeyShields = 2; // 兒童友善：給 2 罐蜂蜜護盾，誤觸小蜜蜂自動標記不立刻重來
      let cursor = { r: 0, c: 0 };
      let victoryMode = false;

      // 3A 視覺與手感狀態：波浪擴散光環、飄舞花瓣、按鈕回彈、巡航小蜜蜂
      const cellWaves = [];
      const gardenPetals = [];
      const btnPulse = { dig: 0, flag: 0 };
      const patrolBees = [
        { cx: boardX + boardW * 0.35, cy: boardY + boardH * 0.35, rx: Math.min(180, boardW * 0.42), ry: Math.min(110, boardH * 0.38), speed: 0.55, phase: 0.4 },
        { cx: boardX + boardW * 0.65, cy: boardY + boardH * 0.62, rx: Math.min(170, boardW * 0.38), ry: Math.min(100, boardH * 0.34), speed: 0.46, phase: 3.1 }
      ];

      function spawnGardenPetals(x, y, count, wideScreen) {
        const cols = ['#F472B6', '#FBCFE8', '#FDE047', '#C4B5FD', '#FB923C', '#FFFFFF'];
        for (let i = 0; i < count; i++) {
          const px = wideScreen ? (Math.random() * api.W) : (x + (Math.random() - 0.5) * 18);
          const py = wideScreen ? (-15 - Math.random() * 140) : (y + (Math.random() - 0.5) * 14);
          gardenPetals.push({
            x: px,
            y: py,
            vx: wideScreen ? ((Math.random() - 0.5) * 45) : ((Math.random() - 0.5) * 120),
            vy: wideScreen ? (55 + Math.random() * 65) : (-45 - Math.random() * 85),
            rx: 5 + Math.random() * 4.5,
            ry: 3 + Math.random() * 2.5,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 7,
            phase: Math.random() * 6,
            color: cols[i % cols.length],
            life: wideScreen ? (2.8 + Math.random() * 1.4) : (0.65 + Math.random() * 0.45),
            maxLife: wideScreen ? 4.2 : 1.1,
            gravity: wideScreen ? 12 : 120
          });
        }
        if (gardenPetals.length > 110) gardenPetals.splice(0, gardenPetals.length - 110);
      }

      function placeBeesSafely(safeR, safeC) {
        let placed = 0;
        while (placed < totalBees) {
          const r = Math.floor(Math.random() * ROWS);
          const c = Math.floor(Math.random() * COLS);
          if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
          if (cells[r][c].bee) continue;
          cells[r][c].bee = true;
          placed++;
        }

        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (cells[r][c].bee) continue;
            let cnt = 0;
            for (let dr = -1; dr <= 1; dr++) {
              for (let dc = -1; dc <= 1; dc++) {
                const nr = r + dr, nc = c + dc;
                if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && cells[nr][nc].bee) cnt++;
              }
            }
            cells[r][c].count = cnt;
          }
        }
      }

      function updateHUD() {
        api.setScore(`花圃 ${revealedSafe}/${totalSafe}`, `蜜蜂 ${totalBees}🐝`);
        safeIntensity(Math.min(1, revealedSafe / Math.max(1, totalSafe)));
      }
      updateHUD();
      api.setPrompt(`點開草地找花朵（第一下絕對安全）！共有 ${totalBees} 隻睡覺的小蜜蜂，用數字推理牠們在哪裡吧！`, true);

      function floodReveal(startR, startC) {
        const stack = [[startR, startC]];
        let newlyOpened = 0;
        while (stack.length > 0) {
          const [r, c] = stack.pop();
          const cell = cells[r][c];
          if (cell.revealed || cell.flagged || cell.bee) continue;
          cell.revealed = true;
          const dist = Math.hypot(r - startR, c - startC);
          cell.revealDelay = Math.min(0.45, dist * 0.048);
          cell.flipAnim = 0;
          revealedSafe++;
          newlyOpened++;
          if (cell.count === 0) {
            for (let dr = -1; dr <= 1; dr++) {
              for (let dc = -1; dc <= 1; dc++) {
                const nr = r + dr, nc = c + dc;
                if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && !cells[nr][nc].revealed) {
                  stack.push([nr, nc]);
                }
              }
            }
          }
        }
        return newlyOpened;
      }

      function toggleFlagCell(r, c) {
        const cell = cells[r][c];
        if (cell.revealed) return;
        cell.flagged = !cell.flagged;
        cell.flagAnim = 1;
        flagsUsed += cell.flagged ? 1 : -1;
        api.sfx('click');
        const cx = boardX + (c + 0.5) * CELL;
        const cy = boardY + (r + 0.5) * CELL;
        cellWaves.push({ x: cx, y: cy, r: 8, maxR: CELL * 0.85, life: 0.34, maxLife: 0.34, color: cell.flagged ? '#EF4444' : '#94A3B8' });
        api.particles(cx, cy, cell.flagged ? '#EF4444' : '#86EFAC', 8);
        api.popupText(cx, cy - 18, cell.flagged ? '🚩 插上小紅旗' : '收起小紅旗', '#DC2626');
      }

      function revealCell(r, c) {
        const cell = cells[r][c];
        if (cell.revealed || cell.flagged) return;

        if (!firstClickDone) {
          firstClickDone = true;
          placeBeesSafely(r, c);
        }

        const cx = boardX + (c + 0.5) * CELL;
        const cy = boardY + (r + 0.5) * CELL;

        if (cell.bee) {
          if (honeyShields > 0) {
            honeyShields--;
            cell.flagged = true;
            cell.flagAnim = 1;
            flagsUsed++;
            cellWaves.push({ x: cx, y: cy, r: 10, maxR: 72, life: 0.45, maxLife: 0.45, color: '#FACC15' });
            safeShake(api, 3.2);
            safeFlash(api, '#FEF08A', 0.2);
            api.sfx('bounce');
            api.particles(cx, cy, '#FACC15', 16);
            api.popupText(cx, cy - 22, `🍯 請蜜蜂吃蜂蜜！自動插旗`, '#D97706');
            api.speak('噓！這格有睡覺的小蜜蜂，用蜂蜜安撫牠並幫你插上小紅旗囉！');
            return;
          }
          for (let rr = 0; rr < ROWS; rr++) {
            for (let cc = 0; cc < COLS; cc++) {
              if (cells[rr][cc].bee) {
                cells[rr][cc].revealed = true;
                cells[rr][cc].revealDelay = 0;
                cells[rr][cc].flipAnim = 0;
              }
            }
          }
          safeShake(api, 5);
          safeFlash(api, '#FB7185', 0.26);
          api.sfx('wrong');
          api.setTimeout(() => {
            api.loseLevel('哎呀吵醒睡覺的小蜜蜂囉！看清楚旁邊的數字再挑戰一次吧！');
          }, 550);
          return;
        }

        const opened = floodReveal(r, c);
        cellWaves.push({ x: cx, y: cy, r: 10, maxR: opened > 3 ? 135 : 58, life: opened > 3 ? 0.52 : 0.34, maxLife: opened > 3 ? 0.52 : 0.34, color: '#4ADE80' });
        spawnGardenPetals(cx, cy, opened > 3 ? 14 : 6, false);
        api.sfx('pop');
        playPenta(api, Math.min(10, Math.floor((revealedSafe / Math.max(1, totalSafe)) * 9)), 0.16, 'sine');
        if (opened >= 5) safeShake(api, 2.0);
        api.particles(cx, cy, ['#4ADE80', '#F472B6', '#FACC15'], opened > 3 ? 16 : 10);
        updateHUD();

        if (revealedSafe >= totalSafe) {
          victoryMode = true;
          for (let rr = 0; rr < ROWS; rr++) {
            for (let cc = 0; cc < COLS; cc++) {
              if (cells[rr][cc].bee) {
                cells[rr][cc].flagged = true;
                cells[rr][cc].flagAnim = 1;
              }
            }
          }
          // 過關花園漫天花瓣＋彩虹光波！
          spawnGardenPetals(400, 0, 48, true);
          cellWaves.push({ x: boardX + boardW / 2, y: boardY + boardH / 2, r: 18, maxR: 260, life: 0.75, maxLife: 0.75, color: '#FACC15' });
          safeFlash(api, '#FEF08A', 0.28);
          safeShake(api, 3.2);
          api.sfx('magic');
          api.setTimeout(() => {
            api.winLevel(3, totalSafe * 15 + honeyShields * 30, '太聰明了！安全花圃全部翻開，花園開滿向日葵囉🌻！');
          }, 420);
        }
      }

      function toggleMode(forceFlag) {
        flagMode = typeof forceFlag === 'boolean' ? forceFlag : !flagMode;
        if (flagMode) btnPulse.flag = 1;
        else btnPulse.dig = 1;
        api.sfx('click');
        api.speak(flagMode ? '切換成插小紅旗模式' : '切換成翻開花圃模式');
      }

      api.clearHotspots();
      api.addHotspot('mode_dig', 14, 208, 228, 64, '翻開安全花圃模式', () => toggleMode(false), false);
      api.addHotspot('mode_flag', 14, 288, 228, 64, '插小紅旗標記蜜蜂模式', () => toggleMode(true), false);

      const onContextMenu = (ev) => ev.preventDefault();
      if (api.canvas && typeof api.canvas.addEventListener === 'function') {
        api.canvas.addEventListener('contextmenu', onContextMenu);
        api.onCleanup(() => {
          if (typeof api.canvas.removeEventListener === 'function') {
            api.canvas.removeEventListener('contextmenu', onContextMenu);
          }
        });
      }

      api.onPointerDown((px, py, ev) => {
        const c = Math.floor((px - boardX) / CELL);
        const r = Math.floor((py - boardY) / CELL);
        if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
          cursor = { r, c };
          const rightClick = ev && ev.button === 2;
          if (rightClick || flagMode) {
            toggleFlagCell(r, c);
          } else {
            revealCell(r, c);
          }
        }
      });

      api.onKeyDown((key) => {
        if (key === 'ArrowUp' || key === 'w' || key === 'W') cursor.r = (cursor.r - 1 + ROWS) % ROWS;
        else if (key === 'ArrowDown' || key === 's' || key === 'S') cursor.r = (cursor.r + 1) % ROWS;
        else if (key === 'ArrowLeft' || key === 'a' || key === 'A') cursor.c = (cursor.c - 1 + COLS) % COLS;
        else if (key === 'ArrowRight' || key === 'd' || key === 'D') cursor.c = (cursor.c + 1) % COLS;
        else if (key === 'f' || key === 'F') toggleFlagCell(cursor.r, cursor.c);
        else if (key === ' ' || key === 'Enter') {
          if (flagMode) toggleFlagCell(cursor.r, cursor.c);
          else revealCell(cursor.r, cursor.c);
        }
      });

      api.onUpdate((rawDt) => {
        const dt = clampDt(rawDt);

        if (btnPulse.dig > 0) btnPulse.dig = Math.max(0, btnPulse.dig - dt * 6);
        if (btnPulse.flag > 0) btnPulse.flag = Math.max(0, btnPulse.flag - dt * 6);

        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const cell = cells[r][c];
            if (cell.revealed && cell.flipAnim < 1) {
              if (cell.revealDelay > 0) {
                cell.revealDelay = Math.max(0, cell.revealDelay - dt);
              } else {
                const prev = cell.flipAnim;
                cell.flipAnim = Math.min(1, cell.flipAnim + dt * 5.2);
                if (prev === 0 && cell.flipAnim > 0 && cell.count === 0) {
                  const fx = boardX + (c + 0.5) * CELL;
                  const fy = boardY + (r + 0.5) * CELL;
                  spawnGardenPetals(fx, fy, 2, false);
                }
              }
            }
            if (cell.flagAnim > 0) {
              cell.flagAnim = Math.max(0, cell.flagAnim - dt * 4.8);
            }
          }
        }

        for (let i = cellWaves.length - 1; i >= 0; i--) {
          const cw = cellWaves[i];
          cw.life -= dt;
          if (cw.life <= 0) { cellWaves.splice(i, 1); continue; }
          const p = 1 - cw.life / cw.maxLife;
          cw.r = 10 + (cw.maxR - 10) * (1 - Math.pow(1 - p, 2.2));
        }

        for (let i = gardenPetals.length - 1; i >= 0; i--) {
          const gp = gardenPetals[i];
          gp.life -= dt;
          if (gp.life <= 0) { gardenPetals.splice(i, 1); continue; }
          gp.x += (gp.vx + Math.sin(gp.life * 5 + gp.phase) * 24) * dt;
          gp.y += gp.vy * dt;
          gp.vy += (gp.gravity || 90) * dt;
          gp.rot += gp.vrot * dt;
        }

        if (victoryMode && Math.random() < 0.25) {
          spawnGardenPetals(400, 0, 2, true);
        }
      });

      function drawPatrolBee(ctx, bee, elapsed) {
        const t = elapsed * bee.speed + bee.phase;
        const bx = bee.cx + Math.sin(t) * bee.rx;
        const by = bee.cy + Math.sin(t * 2) * bee.ry * 0.55;
        const vx = Math.cos(t) * bee.rx;
        const facingLeft = vx < 0;

        // 柔和虛線飛行小軌跡點
        ctx.save();
        for (let k = 1; k <= 4; k++) {
          const pt = t - k * 0.14;
          const tx = bee.cx + Math.sin(pt) * bee.rx;
          const ty = bee.cy + Math.sin(pt * 2) * bee.ry * 0.55;
          ctx.fillStyle = `rgba(255,255,255,${(0.45 - k * 0.09).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(tx, ty, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.translate(bx, by);
        if (facingLeft) ctx.scale(-1, 1);

        // 高頻振翅半透明雙翼
        const wingFlap = Math.sin(elapsed * 42 + bee.phase) * 0.45;
        ctx.save();
        ctx.translate(-2, -6);
        ctx.rotate(-0.4 + wingFlap);
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        ctx.strokeStyle = 'rgba(186,230,253,0.9)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, -4, 5.5, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // 圓滾滾黑黃條紋小身體
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 7.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 黑色蜜蜂條紋
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(-5, -6, 2.8, 12);
        ctx.fillRect(0, -6.5, 2.8, 13);

        // 亮眼與腮紅
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(6, -1.5, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(251,113,133,0.75)';
        ctx.beginPath();
        ctx.arc(5, 2.2, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'meadow', elapsed);

        // 左側模式控制面板
        api.draw.roundRect(ctx, 14, 48, 228, 142, 22, 'rgba(255,255,255,0.94)', '#FACC15', 4);
        api.draw.text(ctx, `🐝 藏有蜜蜂：${totalBees} 隻`, 128, 82, 20, '#92400E');
        api.draw.text(ctx, `🚩 已插紅旗：${flagsUsed} 支`, 128, 116, 19, '#DC2626');
        api.draw.text(ctx, `🍯 蜂蜜護盾：${'🍯'.repeat(Math.max(0, honeyShields))}${'⚪'.repeat(Math.max(0, 2 - Math.max(0, honeyShields)))}`, 128, 152, 18, '#B45309');

        const ds = 1 - btnPulse.dig * 0.06;
        ctx.save();
        ctx.translate(128, 240);
        ctx.scale(ds, ds);
        api.draw.pillButton(
          ctx, -114, -32, 228, 64,
          !flagMode ? '🌻 翻開草地 ✓' : '🌻 翻開草地',
          !flagMode ? '#22C55E' : '#94A3B8',
          '#FFFFFF',
          !flagMode
        );
        ctx.restore();

        const fs = 1 - btnPulse.flag * 0.06;
        ctx.save();
        ctx.translate(128, 320);
        ctx.scale(fs, fs);
        api.draw.pillButton(
          ctx, -114, -32, 228, 64,
          flagMode ? '🚩 插小紅旗 ✓' : '🚩 插小紅旗',
          flagMode ? '#EF4444' : '#94A3B8',
          '#FFFFFF',
          flagMode
        );
        ctx.restore();

        api.draw.roundRect(ctx, 14, 372, 228, 74, 16, 'rgba(255,255,255,0.88)', '#86EFAC', 2);
        api.draw.text(ctx, '數字代表周圍 8 格裡', 128, 397, 16, '#334155');
        api.draw.text(ctx, '有幾隻小蜜蜂在睡覺喔！', 128, 421, 16, '#334155');

        // 花圃棋盤外框
        api.draw.roundRect(ctx, boardX - 10, boardY - 12, boardW + 20, boardH + 24, 22, 'rgba(0,0,0,0.12)');
        api.draw.roundRect(ctx, boardX - 10, boardY - 10, boardW + 20, boardH + 20, 22, '#FFFFFF', '#4ADE80', 5);

        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const x = boardX + c * CELL;
            const y = boardY + r * CELL;
            const cx = x + CELL / 2;
            const cy = y + CELL / 2;
            const cell = cells[r][c];
            const showRevealed = cell.revealed && cell.revealDelay <= 0;

            if (!showRevealed) {
              const grassCol = (r + c) % 2 === 0 ? '#86EFAC' : '#4ADE80';
              api.draw.roundRect(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 10, grassCol, '#FFFFFF', 2);
              api.draw.roundRect(ctx, x + 6, y + 5, CELL - 12, 6, 3, 'rgba(255,255,255,0.38)');
              if (!cell.flagged) {
                ctx.strokeStyle = 'rgba(21,128,61,0.32)';
                ctx.lineWidth = 2;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(cx, cy + 5);
                ctx.lineTo(cx - 4, cy - 1);
                ctx.moveTo(cx, cy + 5);
                ctx.lineTo(cx + 4, cy - 2);
                ctx.stroke();
              } else {
                // 插旗彈跳回饋（由上落下壓扁回彈！）
                const fa = cell.flagAnim;
                const dropY = -fa * 14;
                const fScale = fa > 0 ? (1 + Math.sin(fa * Math.PI) * 0.28) : 1;
                const isSun = revealedSafe >= totalSafe;
                ctx.save();
                ctx.translate(cx, cy + dropY);
                if (isSun) ctx.rotate(Math.sin(elapsed * 4 + r + c) * 0.14);
                ctx.scale(fScale, fScale);
                api.draw.emoji(ctx, isSun ? '🌻' : '🚩', 0, 0, CELL * 0.56);
                ctx.restore();
              }
            } else {
              // 翻開格子花瓣彈開動畫（3D 翻轉＋果凍縮放，維持數字清晰可讀）
              const p = cell.flipAnim;
              const popScale = p < 1 ? (0.72 + Math.sin(p * Math.PI * 0.72) * 0.36) : 1;
              ctx.save();
              ctx.translate(cx, cy);
              ctx.scale(Math.max(0.7, popScale), Math.max(0.7, popScale));
              api.draw.roundRect(ctx, -CELL / 2 + 2, -CELL / 2 + 2, CELL - 4, CELL - 4, 10, '#FEF9C3', '#FDE047', 1.6);
              if (cell.bee) {
                api.draw.emoji(ctx, '🐝', 0, 0, CELL * 0.58);
              } else if (cell.count > 0) {
                api.draw.text(
                  ctx,
                  String(cell.count),
                  0,
                  1,
                  Math.round(CELL * 0.48),
                  NUM_COLORS[cell.count],
                  'center',
                  '#FFFFFF',
                  3
                );
              } else {
                ctx.save();
                ctx.rotate(Math.sin(elapsed * 2.5 + r + c) * 0.12);
                api.draw.emoji(ctx, cell.flower, 0, 0, CELL * 0.45);
                ctx.restore();
              }
              ctx.restore();
            }

            // 鍵盤選取框標示
            if (cursor.r === r && cursor.c === c) {
              api.draw.roundRect(ctx, x + 3, y + 3, CELL - 6, CELL - 6, 10, null, '#F59E0B', 3);
            }
          }
        }

        // 安全區展開波浪擴散光環
        cellWaves.forEach(cw => {
          const a = Math.max(0, cw.life / cw.maxLife);
          drawShockwave(ctx, cw.x, cw.y, cw.r, a * 0.82, cw.color, 4 * a);
        });

        // 動態巡航振翅小蜜蜂彩蛋（悠閒飛越花圃上空）
        ctx.save();
        ctx.globalAlpha = 0.85;
        patrolBees.forEach(bee => drawPatrolBee(ctx, bee, elapsed));
        ctx.restore();

        // 翻開與過關花園漫天花瓣
        gardenPetals.forEach(gp => {
          const a = Math.max(0, Math.min(1, gp.life / Math.min(0.8, gp.maxLife)));
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(gp.x, gp.y);
          ctx.rotate(gp.rot);
          ctx.fillStyle = gp.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, safeR(gp.rx), safeR(gp.ry), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      });
    }
  });
})();
