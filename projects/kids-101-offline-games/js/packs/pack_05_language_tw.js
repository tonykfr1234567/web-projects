/**
 * 第 5 包：ㄅㄆㄇ 語文雙語館 (Games 041 - 050)
 * 專為臺灣幼稚園大班到國小六年級設計：
 * 涵蓋注音符號、聲韻拼讀、象形國字、相反詞、趣味成語、偏旁部首合字與國小必備雙語啟蒙！
 * 全程臺灣正體繁體中文，滑鼠指到任何注音、國字、英文、商品皆有語音導讀。
 */
(function () {
  // 臺灣標準 37 個注音符號完整順序表
  const BOPOMOFO_ALL = [
    'ㄅ', 'ㄆ', 'ㄇ', 'ㄈ', 'ㄉ', 'ㄊ', 'ㄋ', 'ㄌ',
    'ㄍ', 'ㄎ', 'ㄏ', 'ㄐ', 'ㄑ', 'ㄒ',
    'ㄓ', 'ㄔ', 'ㄕ', 'ㄖ', 'ㄗ', 'ㄘ', 'ㄙ',
    'ㄧ', 'ㄨ', 'ㄩ',
    'ㄚ', 'ㄛ', 'ㄜ', 'ㄝ', 'ㄞ', 'ㄟ', 'ㄠ', 'ㄡ',
    'ㄢ', 'ㄣ', 'ㄤ', 'ㄥ', 'ㄦ'
  ];

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  // 安全呼叫次世代引擎選用果汁特效（壓測模擬介面未實作時自動略過）
  function triggerJuice(api, opts) {
    if (!opts) return;
    if (opts.shake && typeof api.shake === 'function') api.shake(opts.shake);
    if (opts.hitstop && typeof api.hitstop === 'function') api.hitstop(opts.hitstop);
    if (opts.flashColor && typeof api.flash === 'function') api.flash(opts.flashColor, opts.flashAlpha || 0.16);
  }

  // 自動縮放不爆框文字繪製，確保任何關卡、任何字數都完美貼合框線
  function drawFitText(ctx, api, str, x, y, maxW, baseSize, minSize, color, align, strokeColor, strokeWidth) {
    const textStr = String(str ?? '');
    let fSize = baseSize;
    if (ctx && typeof ctx.measureText === 'function' && maxW > 16) {
      ctx.save();
      ctx.font = `900 ${Math.round(baseSize)}px "Microsoft JhengHei", "PingFang TC", "Heiti TC", sans-serif`;
      const measured = ctx.measureText(textStr).width;
      ctx.restore();
      if (measured > maxW) {
        fSize = Math.max(minSize || 14, Math.floor(baseSize * (maxW / measured)));
      }
    }
    api.draw.text(ctx, textStr, x, y, fSize, color, align, strokeColor, strokeWidth);
  }

  // 柔和環境飄浮光塵（增添繪本光影層次，不遮擋操作區）
  function drawAmbientDust(ctx, elapsed, count, rgbStr, minY, maxY) {
    const n = count || 10;
    const y0 = minY || 30;
    const y1 = maxY || 460;
    ctx.save();
    for (let i = 0; i < n; i++) {
      const px = -30 + ((i * 137 + elapsed * (10 + (i % 4) * 4)) % 860);
      const py = y0 + ((i * 83 + Math.sin(elapsed * 1.4 + i) * 18 + y1) % Math.max(40, y1 - y0));
      const pr = Math.max(1.2, 2.2 + (i % 3) * 1.1);
      const alpha = 0.18 + 0.28 * Math.abs(Math.sin(elapsed * 2.1 + i * 1.3));
      ctx.fillStyle = `rgba(${rgbStr || '255,255,255'},${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 立體玻璃光澤圓角卡
  function drawGlossyPanel(ctx, api, x, y, w, h, r, topCol, botCol, strokeCol, lineW) {
    if (w <= 0 || h <= 0) return;
    api.draw.roundRect(ctx, x, y + 5, w, h, r, 'rgba(15, 23, 42, 0.16)');
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, topCol);
    g.addColorStop(1, botCol);
    api.draw.roundRect(ctx, x, y, w, h, r, g, strokeCol, lineW || 3.5);
    ctx.save();
    ctx.globalAlpha = 0.34;
    api.draw.roundRect(ctx, x + 8, y + 5, Math.max(4, w - 16), Math.max(6, h * 0.28), Math.max(4, r * 0.6), '#FFFFFF');
    ctx.restore();
  }

  // 繪製具真實旋轉輻條的火車／校車立體車輪
  function drawSpinningWheel(ctx, api, cx, cy, r, angle, rimCol, hubCol) {
    const safeR = Math.max(4, r);
    api.draw.glossyBall(ctx, cx, cy, safeR, '#1E293B', rimCol || '#E2E8F0');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle || 0);
    ctx.strokeStyle = rimCol || '#FACC15';
    ctx.lineWidth = Math.max(1.8, safeR * 0.14);
    ctx.lineCap = 'round';
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (safeR * 0.68), Math.sin(a) * (safeR * 0.68));
      ctx.lineTo(-Math.cos(a) * (safeR * 0.68), -Math.sin(a) * (safeR * 0.68));
      ctx.stroke();
    }
    ctx.restore();
    api.draw.glossyBall(ctx, cx, cy, Math.max(2.5, safeR * 0.36), hubCol || '#EF4444', '#FFFFFF');
  }

  // ===========================================================================
  // 041 注音符號打地鼠（木槌揮擊殘影＋星星爆裂＋地鼠活潑呼吸與表情）
  // ===========================================================================
  registerGame({
    id: 'g041',
    num: 41,
    title: '注音符號打地鼠',
    category: 'language',
    ages: ['3-6', '7-8'],
    ageLabel: '大班～小一',
    sourceTag: '臺灣注音必玩',
    icon: '🐹',
    bgmTrack: 0,
    rulesText: '仔細聽題目唸哪一個注音符號，敲擊舉著正確注音牌的可愛地鼠！',
    setup(api) {
      const lv = api.level;
      const holeCount = lv <= 3 ? 6 : 9;
      const cols = 3;
      const rows = holeCount / 3;
      const goal = 5 + lv;
      let score = 0;
      let streak = 0;

      // 依關卡逐步擴充注音範圍，高關卡涵蓋全部 37 個注音
      const poolSize = Math.min(BOPOMOFO_ALL.length, 11 + lv * 3);
      const symbolPool = BOPOMOFO_ALL.slice(0, poolSize);
      let targetSym = symbolPool[Math.floor(Math.random() * symbolPool.length)];
      let hammerSwing = 0;
      let targetPulse = 0;
      const hammerTrails = [];
      const impactRings = [];
      const starBursts = [];

      const holes = [];
      const spacingX = 215;
      const startX = (api.W - (cols - 1) * spacingX) / 2;
      const startY = rows === 2 ? 235 : 185;
      const spacingY = rows === 2 ? 155 : 118;

      for (let i = 0; i < holeCount; i++) {
        const c = i % cols;
        const r = Math.floor(i / cols);
        holes.push({
          idx: i,
          x: startX + c * spacingX,
          y: startY + r * spacingY,
          state: 'hidden', // 'hidden' | 'rising' | 'up' | 'sinking' | 'hit' | 'oops'
          pop: 0,
          timer: 0.2 + (i % 4) * 0.35,
          sym: symbolPool[i % symbolPool.length],
          shake: 0,
          jump: 0,
          phase: i * 1.17
        });
      }

      function spawnStarBurst(x, y, isHit) {
        impactRings.push({
          x,
          y,
          r: 10,
          maxR: isHit ? 78 : 48,
          life: isHit ? 0.42 : 0.28,
          maxLife: isHit ? 0.42 : 0.28,
          color: isHit ? '#FACC15' : '#FB7185'
        });
        const count = isHit ? 10 : 5;
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + Math.random() * 0.35;
          const spd = (isHit ? 140 : 80) + Math.random() * 90;
          starBursts.push({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 35,
            size: isHit ? (8 + Math.random() * 6) : (5 + Math.random() * 3),
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 12,
            color: isHit ? ['#FACC15', '#FEF08A', '#34D399', '#38BDF8', '#FB7185'][i % 5] : '#FDA4AF',
            life: isHit ? 0.52 : 0.32,
            maxLife: isHit ? 0.52 : 0.32
          });
        }
      }

      function pickNewTarget(speakNow) {
        const prev = targetSym;
        let next = symbolPool[Math.floor(Math.random() * symbolPool.length)];
        if (symbolPool.length > 1 && next === prev) {
          next = symbolPool[(symbolPool.indexOf(prev) + 1) % symbolPool.length];
        }
        targetSym = next;
        targetPulse = 1;
        // 確保畫面上立刻有舉著新目標注音的地鼠探頭
        const alreadyUp = holes.some(h => h.state !== 'hidden' && h.state !== 'hit' && h.state !== 'oops' && h.sym === targetSym);
        if (!alreadyUp) {
          const idleHole = holes.find(h => h.state === 'hidden');
          if (idleHole) popMole(idleHole, true);
        }
        api.setScore(score, `目標 ${goal} 隻`);
        api.setPrompt(`請敲舉著「${targetSym}」的地鼠！`, speakNow);
      }

      function popMole(hole, forceTarget) {
        hole.state = 'rising';
        hole.pop = 0;
        hole.shake = 0;
        hole.jump = 0;
        hole.sym = forceTarget
          ? targetSym
          : (Math.random() < 0.45 ? targetSym : symbolPool[Math.floor(Math.random() * symbolPool.length)]);
        hole.stayTime = Math.max(1.25, 2.3 - lv * 0.09);
      }

      // 開場先選定目標，再讓兩隻地鼠探頭（其中一隻必為目標）
      pickNewTarget(true);
      if (holes[0].state === 'hidden') popMole(holes[0], true);
      const secondIdx = Math.min(holeCount - 1, 2);
      if (holes[secondIdx].state === 'hidden') popMole(holes[secondIdx], false);

      api.onUpdate((dt) => {
        if (hammerSwing > 0) {
          hammerSwing = Math.max(0, hammerSwing - dt * 5.2);
          hammerTrails.push({
            x: api.pointer.x + 24,
            y: api.pointer.y + 14,
            angle: -0.32 - hammerSwing * 0.96,
            life: 0.16,
            maxLife: 0.16
          });
          if (hammerTrails.length > 7) hammerTrails.shift();
        }
        if (targetPulse > 0) targetPulse = Math.max(0, targetPulse - dt * 2.6);

        for (let i = hammerTrails.length - 1; i >= 0; i--) {
          hammerTrails[i].life -= dt;
          if (hammerTrails[i].life <= 0) hammerTrails.splice(i, 1);
        }
        for (let i = impactRings.length - 1; i >= 0; i--) {
          const ir = impactRings[i];
          ir.life -= dt;
          if (ir.life <= 0) impactRings.splice(i, 1);
        }
        for (let i = starBursts.length - 1; i >= 0; i--) {
          const sb = starBursts[i];
          sb.x += sb.vx * dt;
          sb.y += sb.vy * dt;
          sb.vy += 260 * dt;
          sb.rot += sb.vrot * dt;
          sb.life -= dt;
          if (sb.life <= 0) starBursts.splice(i, 1);
        }

        let activeCount = 0;
        let hasTargetUp = false;
        holes.forEach(h => {
          if (h.state !== 'hidden') {
            activeCount++;
            if (h.sym === targetSym && h.state !== 'hit' && h.state !== 'oops') hasTargetUp = true;
          }
        });

        api.clearHotspots();
        holes.forEach(h => {
          if (h.shake > 0) h.shake = Math.max(0, h.shake - dt * 3.4);
          if (h.jump > 0) h.jump = Math.max(0, h.jump - dt * 3.2);

          if (h.state === 'hidden') {
            h.timer -= dt;
            if (h.timer <= 0 && activeCount < (holeCount === 6 ? 3 : 4)) {
              popMole(h, !hasTargetUp);
              activeCount++;
              if (h.sym === targetSym) hasTargetUp = true;
            }
          } else if (h.state === 'rising') {
            h.pop = Math.min(1, h.pop + dt * 4.5);
            if (h.pop >= 1) {
              h.state = 'up';
              h.timer = h.stayTime;
            }
          } else if (h.state === 'up') {
            h.timer -= dt;
            if (h.timer <= 0) h.state = 'sinking';
          } else if (h.state === 'hit' || h.state === 'oops') {
            h.timer -= dt;
            if (h.timer <= 0) h.state = 'sinking';
          } else if (h.state === 'sinking') {
            h.pop = Math.max(0, h.pop - dt * 4.5);
            if (h.pop <= 0) {
              h.state = 'hidden';
              h.timer = 0.35 + Math.random() * 0.72;
            }
          }

          if (h.pop > 0.35 && h.state !== 'hit' && h.state !== 'oops') {
            const moleY = h.y - h.pop * 54;
            api.addHotspot(
              'mole_' + h.idx,
              Math.max(0, h.x - 52),
              Math.max(66, moleY - 56),
              104,
              104,
              `注音 ${h.sym}`,
              null,
              false
            );
          }
        });

        // 右上重聽按鈕熱區
        api.addHotspot('replay_voice', 625, 14, 150, 44, `題目是注音 ${targetSym}`, () => {
          api.sfx('click');
          targetPulse = 1;
          api.speak(`請敲舉著「${targetSym}」的地鼠！`);
        }, false);
      });

      api.onPointerDown((px, py) => {
        if (px >= 625 && px <= 775 && py >= 14 && py <= 58) return;
        hammerSwing = 1;
        // 紀錄揮槌瞬間殘影軌跡
        for (let k = 0; k < 4; k++) {
          hammerTrails.push({
            x: px + 24,
            y: py + 14,
            angle: -0.22 - k * 0.26,
            life: 0.14 + k * 0.02,
            maxLife: 0.22
          });
        }

        for (let i = holes.length - 1; i >= 0; i--) {
          const h = holes[i];
          if (h.pop <= 0.3 || h.state === 'hit' || h.state === 'oops') continue;
          const moleY = h.y - h.pop * 54;
          if (Math.abs(px - h.x) <= 56 && Math.abs(py - (moleY - 8)) <= 58) {
            if (h.sym === targetSym) {
              h.state = 'hit';
              h.timer = 0.56;
              h.jump = 1;
              score++;
              streak++;
              api.sfx('pop');
              api.sfx('star');
              api.note(72 + Math.min(12, streak * 2), 0.18, 'triangle');
              triggerJuice(api, { shake: 3.4, hitstop: 0.04, flashColor: '#FEF08A', flashAlpha: 0.14 });
              spawnStarBurst(h.x, moleY - 20, true);
              api.particles(h.x, moleY - 15, ['#FACC15', '#34D399', '#FB7185', '#38BDF8'], 28);
              api.popupText(h.x, moleY - 48, `${h.sym} 答對 +1！`, '#16A34A');
              api.speak(`好棒！是 ${h.sym}！`);
              api.setScore(score, `目標 ${goal} 隻`);

              if (score >= goal) {
                api.setTimeout(() => api.winLevel(3, score * 20, '太厲害了！注音地鼠全部找對囉！'), 580);
              } else {
                api.setTimeout(() => pickNewTarget(true), 700);
              }
            } else {
              h.state = 'oops';
              h.timer = 0.5;
              h.shake = 1;
              streak = 0;
              api.sfx('bounce');
              api.sfx('wrong');
              spawnStarBurst(h.x, moleY - 14, false);
              api.popupText(h.x, moleY - 38, `這是「${h.sym}」喔`, '#E11D48');
              api.speak(`這隻舉的是 ${h.sym}，我們要找 ${targetSym} 喔！`);
            }
            break;
          }
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'meadow', elapsed);

        // 全幅 16:9 層次草地與遠山丘光影（左右延伸 -60 ~ W+60 絕不留邊）
        ctx.save();
        const grassGrad = ctx.createLinearGradient(0, 112, 0, api.H);
        grassGrad.addColorStop(0, '#A7F3D0');
        grassGrad.addColorStop(0.25, '#86EFAC');
        grassGrad.addColorStop(0.75, '#4ADE80');
        grassGrad.addColorStop(1, '#16A34A');
        ctx.fillStyle = grassGrad;
        ctx.fillRect(-60, 116, api.W + 120, api.H - 116);

        // 柔和草坡弧線光帶
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.beginPath();
        ctx.ellipse(240, 156, 360, 44, -0.04, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(610, 290, 320, 48, 0.05, 0, Math.PI * 2);
        ctx.fill();

        // 翩翩飛舞的小蝴蝶與飄浮花粉光塵
        for (let b = 0; b < 2; b++) {
          const bx = 65 + b * 665 + Math.sin(elapsed * 1.4 + b * 2) * 26;
          const by = 138 + Math.cos(elapsed * 2.3 + b) * 14;
          const wing = Math.max(2, 6 + Math.sin(elapsed * 14 + b) * 3.5);
          ctx.fillStyle = b === 0 ? '#F472B6' : '#FACC15';
          ctx.beginPath();
          ctx.ellipse(bx - 5, by, wing, 5, -0.3, 0, Math.PI * 2);
          ctx.ellipse(bx + 5, by, wing, 5, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        drawAmbientDust(ctx, elapsed, 10, '254,249,195', 110, 470);

        // 頂部立體目標告示牌（脈衝呼吸光環）與重聽鈕
        const tpScale = 1 + targetPulse * 0.07;
        ctx.save();
        ctx.translate(400, 40);
        ctx.scale(tpScale, tpScale);
        drawGlossyPanel(ctx, api, -182, -28, 364, 56, 28, '#FFFFFF', '#FFFBEB', '#F59E0B', 4.5);
        api.draw.text(ctx, `🎯 請敲舉著「${targetSym}」的地鼠`, 0, 1, 24, '#B45309');
        ctx.restore();

        const replayHover = api.pointer.x >= 625 && api.pointer.x <= 775 && api.pointer.y >= 14 && api.pointer.y <= 58;
        api.draw.pillButton(ctx, 625, 14, 150, 44, '🔊 再聽一次', '#3B82F6', '#FFFFFF', replayHover);

        // 繪製每個地洞與探頭地鼠
        holes.forEach(h => {
          const hx = h.x;
          const hy = h.y;

          // 後層深色立體土堆與洞口深邃陰影
          ctx.save();
          ctx.fillStyle = 'rgba(20, 83, 45, 0.25)';
          ctx.beginPath();
          ctx.ellipse(hx, hy + 12, 78, 22, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#78350F';
          ctx.beginPath();
          ctx.ellipse(hx, hy - 3, 68, 22, 0, Math.PI, Math.PI * 2);
          ctx.fill();
          const holeGrad = ctx.createRadialGradient(hx, hy + 3, 8, hx, hy + 1, 64);
          holeGrad.addColorStop(0, '#140701');
          holeGrad.addColorStop(1, '#3F1D0B');
          ctx.fillStyle = holeGrad;
          ctx.beginPath();
          ctx.ellipse(hx, hy + 1, 62, 20, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 裁切區域：只顯示洞口以上的地鼠身體
          if (h.pop > 0.02) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(hx - 90, hy - 154, 180, 160);
            ctx.clip();

            // 彈性伸出曲線＋待機呼吸微縮放＋答對開心跳躍＋答錯溫柔搖頭
            const easePop = h.state === 'rising' ? (1 - Math.pow(1 - h.pop, 2.2)) : h.pop;
            const breath = Math.sin(elapsed * 4.5 + h.phase) * 0.032;
            const jumpOffset = h.jump > 0 ? Math.sin(h.jump * Math.PI) * 20 : 0;
            const shakeX = h.shake > 0 ? Math.sin(h.shake * Math.PI * 5) * 9 : 0;
            const my = hy + 38 - easePop * 68 - jumpOffset;

            ctx.translate(hx + shakeX, my);
            ctx.scale(1 - breath * 0.65, 1 + breath);

            // 答對金色慶祝光暈
            if (h.state === 'hit') {
              const glow = ctx.createRadialGradient(0, -10, 6, 0, -10, 68);
              glow.addColorStop(0, 'rgba(250, 204, 21, 0.72)');
              glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
              ctx.fillStyle = glow;
              ctx.beginPath();
              ctx.arc(0, -10, 68, 0, Math.PI * 2);
              ctx.fill();
            }

            // 圓圓外耳與粉嫩內耳窩（隨呼吸微動）
            const earTilt = Math.sin(elapsed * 5 + h.phase) * 1.6;
            ctx.fillStyle = '#92400E';
            ctx.beginPath();
            ctx.arc(-29, -18 + earTilt, 12.5, 0, Math.PI * 2);
            ctx.arc(29, -18 - earTilt, 12.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FDA4AF';
            ctx.beginPath();
            ctx.arc(-29, -18 + earTilt, 6.8, 0, Math.PI * 2);
            ctx.arc(29, -18 - earTilt, 6.8, 0, Math.PI * 2);
            ctx.fill();

            // 地鼠圓滾滾漸層毛絨身體與頭頂反光
            const furGrad = ctx.createLinearGradient(-20, -32, 20, 48);
            furGrad.addColorStop(0, '#F59E0B');
            furGrad.addColorStop(0.45, '#D97706');
            furGrad.addColorStop(1, '#92400E');
            api.draw.roundRect(ctx, -38, -26, 76, 78, 36, furGrad, '#78350F', 3);
            ctx.fillStyle = 'rgba(255,255,255,0.24)';
            ctx.beginPath();
            ctx.ellipse(-12, -16, 15, 7, -0.35, 0, Math.PI * 2);
            ctx.fill();

            // 頭頂俏皮小呆毛
            ctx.strokeStyle = '#78350F';
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-3, -26); ctx.quadraticCurveTo(-9, -36, -12, -32);
            ctx.moveTo(2, -26); ctx.quadraticCurveTo(8, -37, 11, -31);
            ctx.stroke();

            // 奶黃色圓肚肚
            api.draw.roundRect(ctx, -24, 4, 48, 40, 20, '#FEF3C7');

            // 可愛臉龐、表情變化、鬍鬚與小門牙
            const blinkNow = ((elapsed + h.phase) % 3.6) < 0.14;
            if (h.state === 'hit') {
              api.draw.cuteFace(ctx, 0, -4, 26, 'excited');
              // 頭頂開心旋轉小星星
              for (let s = 0; s < 3; s++) {
                const sa = elapsed * 9 + s * ((Math.PI * 2) / 3);
                api.draw.star(ctx, Math.cos(sa) * 32, -26 + Math.sin(sa) * 8, 9, 4.5, 5, '#FACC15', '#FFFFFF');
              }
            } else if (h.state === 'oops') {
              api.draw.cuteFace(ctx, 0, -4, 25, 'surprised');
              // 可愛鼓勵小汗珠
              ctx.fillStyle = '#38BDF8';
              ctx.beginPath();
              ctx.moveTo(26, -18);
              ctx.quadraticCurveTo(32, -10, 26, -6);
              ctx.quadraticCurveTo(20, -10, 26, -18);
              ctx.fill();
            } else {
              api.draw.cuteFace(ctx, 0, -5, 25, blinkNow ? 'wink' : 'happy');
              // 兩顆白白小門牙
              api.draw.roundRect(ctx, -5, 3, 4.5, 6, 1.5, '#FFFFFF', '#92400E', 1);
              api.draw.roundRect(ctx, 0.5, 3, 4.5, 6, 1.5, '#FFFFFF', '#92400E', 1);
            }
            // 立體粉紅小鼻頭與鬍鬚
            ctx.fillStyle = '#FB7185';
            ctx.beginPath();
            ctx.ellipse(0, -3, 6.5, 4.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.65)';
            ctx.beginPath();
            ctx.arc(-2, -4.2, 1.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(120,53,15,0.55)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-16, -3); ctx.lineTo(-30, -6);
            ctx.moveTo(-16, 1); ctx.lineTo(-29, 3);
            ctx.moveTo(16, -3); ctx.lineTo(30, -6);
            ctx.moveTo(16, 1); ctx.lineTo(29, 3);
            ctx.stroke();

            // 雙手高舉立體注音木牌（帶頂部高光與答對金綠邊）
            const signY = -58;
            api.draw.roundRect(ctx, -36, signY - 24, 72, 48, 15, 'rgba(0,0,0,0.18)');
            const signFill = h.state === 'hit' ? '#DCFCE7' : (h.state === 'oops' ? '#FFE4E6' : '#FEF9C3');
            const signStroke = h.state === 'hit' ? '#22C55E' : (h.state === 'oops' ? '#FB7185' : '#EA580C');
            api.draw.roundRect(ctx, -36, signY - 26, 72, 48, 15, signFill, signStroke, 4);
            ctx.fillStyle = 'rgba(255,255,255,0.48)';
            api.draw.roundRect(ctx, -30, signY - 22, 60, 14, 7, 'rgba(255,255,255,0.48)');
            // 兩隻可愛小肉掌抓牌邊緣
            api.draw.glossyBall(ctx, -31, signY + 18, 8, '#D97706', '#78350F');
            api.draw.glossyBall(ctx, 31, signY + 18, 8, '#D97706', '#78350F');
            api.draw.text(ctx, h.sym, 0, signY - 1, 31, '#1E293B', 'center', '#FFFFFF', 3);

            ctx.restore();
          }

          // 前層立體土堆邊緣與微風搖曳小草葉
          ctx.save();
          const moundGrad = ctx.createLinearGradient(hx, hy, hx, hy + 26);
          moundGrad.addColorStop(0, '#B45309');
          moundGrad.addColorStop(1, '#78350F');
          ctx.fillStyle = moundGrad;
          ctx.beginPath();
          ctx.ellipse(hx, hy + 10, 72, 16, 0, 0, Math.PI);
          ctx.fill();
          ctx.strokeStyle = '#451A03';
          ctx.lineWidth = 3;
          ctx.stroke();
          // 洞旁搖曳嫩綠小草芽
          const swayLeaf = Math.sin(elapsed * 3.2 + h.phase) * 0.14;
          ctx.fillStyle = '#15803D';
          ctx.beginPath();
          ctx.ellipse(hx - 62, hy + 8, 9, 4.2, -0.5 + swayLeaf, 0, Math.PI * 2);
          ctx.ellipse(hx + 62, hy + 8, 9, 4.2, 0.5 - swayLeaf, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 衝擊波擴散環與 8 方向星星爆裂特效
        impactRings.forEach(ir => {
          const p = 1 - ir.life / ir.maxLife;
          const curR = Math.max(2, ir.r + (ir.maxR - ir.r) * p);
          ctx.save();
          ctx.globalAlpha = Math.max(0, (1 - p) * 0.85);
          ctx.strokeStyle = ir.color;
          ctx.lineWidth = Math.max(1.5, 6 * (1 - p));
          ctx.beginPath();
          ctx.arc(ir.x, ir.y, curR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });
        starBursts.forEach(sb => {
          const alpha = Math.max(0, sb.life / sb.maxLife);
          const sz = Math.max(2, sb.size * (0.5 + 0.5 * alpha));
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(sb.x, sb.y);
          ctx.rotate(sb.rot);
          api.draw.star(ctx, 0, 0, sz, sz * 0.45, 5, sb.color, '#FFFFFF');
          ctx.restore();
        });

        // 木槌揮擊動態殘影（Motion Blur Trails）
        hammerTrails.forEach(tr => {
          const alpha = Math.max(0, (tr.life / tr.maxLife) * 0.32);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(tr.x, tr.y);
          ctx.rotate(tr.angle);
          api.draw.roundRect(ctx, -5, -4, 10, 40, 5, '#FDE047');
          api.draw.roundRect(ctx, -23, -24, 46, 25, 11, '#FB7185');
          ctx.restore();
        });

        // 滑鼠跟隨的立體高光玩具充氣木槌（揮擊瞬間附白色速線）
        const px = api.pointer.x;
        const py = api.pointer.y;
        ctx.save();
        ctx.translate(px + 24, py + 14);
        ctx.rotate(-0.32 - hammerSwing * 0.96);
        if (hammerSwing > 0.25) {
          ctx.strokeStyle = `rgba(254, 240, 138, ${(hammerSwing * 0.75).toFixed(2)})`;
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, -8, 36, -Math.PI * 0.85, -Math.PI * 0.25);
          ctx.stroke();
        }
        api.draw.roundRect(ctx, -5, -4, 10, 42, 5, '#FDE047', '#CA8A04', 2);
        const hmGrad = ctx.createLinearGradient(-23, -24, -23, 1);
        hmGrad.addColorStop(0, '#FB7185');
        hmGrad.addColorStop(0.5, '#EF4444');
        hmGrad.addColorStop(1, '#B91C1C');
        api.draw.roundRect(ctx, -23, -24, 46, 25, 11, hmGrad, '#FFFFFF', 2.5);
        api.draw.roundRect(ctx, -25, -22, 6, 21, 3, '#FACC15');
        api.draw.roundRect(ctx, 19, -22, 6, 21, 3, '#FACC15');
        // 槌頭高光
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        api.draw.roundRect(ctx, -16, -21, 32, 7, 3.5, 'rgba(255,255,255,0.45)');
        ctx.restore();
      });
    }
  });

  // ===========================================================================
  // 042 注音小火車接龍（蓬鬆蒸汽白煙＋真實輪輻轉動＋小熊列車長表情互動）
  // ===========================================================================
  registerGame({
    id: 'g042',
    num: 42,
    title: '注音小火車接龍',
    category: 'language',
    ages: ['3-6', '7-8'],
    ageLabel: '幼稚園～小一',
    sourceTag: '注音順序學習',
    icon: '🚂',
    bgmTrack: 8,
    rulesText: '按照注音符號順序，把下方正確的注音車廂拖上去或點選掛好，讓小火車出發！',
    setup(api) {
      const lv = api.level;
      const totalTrains = lv <= 3 ? 2 : 3;
      let trainsDone = 0;

      const carCount = lv <= 3 ? 4 : 5;
      const blankCount = lv <= 2 ? 2 : (lv <= 6 ? 3 : 4);
      let cars = [];
      let choices = [];
      let dragging = null;
      let dragStartPt = null;
      let departing = false;
      let trainOffsetX = 0;
      let wheelAngle = 0;
      let bearMood = 'happy'; // 'happy' | 'excited' | 'oops'
      let bearMoodTimer = 0;
      let bearJump = 0;
      let bearShake = 0;
      const smokePuffs = [];
      const dragSparkles = [];

      const CAR_COLORS = ['#EF4444', '#F97316', '#EAB308', '#22C55E', '#3B82F6', '#A855F7'];

      function buildTrain() {
        departing = false;
        trainOffsetX = 0;
        bearMood = 'happy';
        bearMoodTimer = 0;
        const maxRange = lv <= 3 ? 14 : (lv <= 6 ? 24 : BOPOMOFO_ALL.length);
        const startIdx = Math.floor(Math.random() * Math.max(1, maxRange - carCount + 1));
        const seq = BOPOMOFO_ALL.slice(startIdx, startIdx + carCount);

        // 挑選要挖空的車廂索引
        const indices = seq.map((_, idx) => idx);
        const blankSet = new Set(shuffle(indices).slice(0, Math.min(blankCount, carCount - 1)));

        const carW = carCount === 4 ? 112 : 96;
        const gap = 14;
        const engineRight = 188;

        cars = seq.map((sym, idx) => ({
          idx,
          sym,
          x: engineRight + 22 + idx * (carW + gap) + carW / 2,
          y: 215,
          w: carW,
          h: 82,
          color: CAR_COLORS[idx % CAR_COLORS.length],
          filled: !blankSet.has(idx),
          bounce: 0,
          shake: 0
        }));

        // 下方月台候選車廂（正確缺漏符號 + 2 個干擾符號）
        const missingSyms = cars.filter(c => !c.filled).map(c => c.sym);
        const distractors = shuffle(BOPOMOFO_ALL.filter(s => !seq.includes(s))).slice(0, 2);
        const optionSyms = shuffle(missingSyms.concat(distractors));
        const optStep = Math.min(126, (api.W - 90) / optionSyms.length);
        const optStartX = (api.W - (optionSyms.length - 1) * optStep) / 2;

        choices = optionSyms.map((sym, i) => ({
          id: 'opt_' + i,
          sym,
          homeX: optStartX + i * optStep,
          homeY: 394,
          x: optStartX + i * optStep,
          y: 394,
          w: 94,
          h: 74,
          used: false,
          shake: 0,
          color: CAR_COLORS[(i + 2) % CAR_COLORS.length]
        }));

        api.setScore(trainsDone, `開動 ${totalTrains} 列火車`);
        const preview = cars.map(c => (c.filled ? c.sym : '？')).join(' → ');
        api.setPrompt(`請按順序補上空車廂：${preview}`, true);
        syncHotspots();
      }

      function syncHotspots() {
        api.clearHotspots();
        if (departing) return;
        cars.forEach(c => {
          const tip = c.filled ? `第 ${c.idx + 1} 節車廂：${c.sym}` : '空車廂，請掛上正確順序的注音';
          api.addHotspot('car_' + c.idx, c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, tip, null, false);
        });
        choices.forEach(ch => {
          if (!ch.used) {
            api.addHotspot(ch.id, ch.x - ch.w / 2, ch.y - ch.h / 2, ch.w, ch.h, `注音車廂 ${ch.sym}`, null, false);
          }
        });
      }

      function mountChoiceToCar(ch, targetCar) {
        targetCar.filled = true;
        targetCar.bounce = 1;
        ch.used = true;
        bearMood = 'excited';
        bearMoodTimer = 1.1;
        bearJump = 1;
        const filledNum = cars.filter(c => c.filled).length;
        api.sfx('correct');
        api.note(68 + filledNum * 3, 0.18, 'triangle');
        triggerJuice(api, { shake: 2.2, flashColor: '#FEF9C3', flashAlpha: 0.14 });
        api.particles(targetCar.x, targetCar.y, ['#FACC15', '#34D399', '#38BDF8'], 24);
        api.popupText(targetCar.x, targetCar.y - 52, `${ch.sym} 掛好囉！`, '#16A34A');
        api.speak(`${ch.sym}！掛對車廂囉！`);
        syncHotspots();

        if (cars.every(c => c.filled)) {
          departing = true;
          trainsDone++;
          bearMood = 'excited';
          bearMoodTimer = 2.0;
          api.clearHotspots();
          api.sfx('magic');
          api.sfx('star');
          api.note(76, 0.25, 'triangle');
          api.setTimeout(() => api.note(84, 0.35, 'triangle'), 200);
          triggerJuice(api, { shake: 3.0, hitstop: 0.05, flashColor: '#FFFFFF', flashAlpha: 0.2 });
          const fullRead = cars.map(c => c.sym).join('、');
          api.speak(`嗚嗚！${fullRead}，注音小火車出發囉！`);
          api.setScore(trainsDone, `開動 ${totalTrains} 列火車`);

          // 出發時從煙囪連噴一串喜慶白煙
          for (let s = 0; s < 6; s++) {
            smokePuffs.push({
              x: 78 + trainOffsetX - s * 4,
              y: 128 - s * 6,
              r: 12 + s * 2,
              vx: 26 + Math.random() * 14,
              vy: -48 - Math.random() * 18,
              life: 1.15,
              maxLife: 1.15,
              golden: s % 2 === 0
            });
          }

          api.setTimeout(() => {
            if (trainsDone >= totalTrains) {
              api.winLevel(3, trainsDone * 35, '好棒喔！每一列注音小火車都準時出發了！');
            } else {
              buildTrain();
            }
          }, 1750);
        }
      }

      api.onPointerDown((px, py) => {
        if (departing) return;
        for (let i = choices.length - 1; i >= 0; i--) {
          const ch = choices[i];
          if (ch.used) continue;
          if (Math.abs(px - ch.x) <= ch.w / 2 + 8 && Math.abs(py - ch.y) <= ch.h / 2 + 8) {
            dragging = ch;
            dragStartPt = { x: px, y: py };
            api.sfx('pop');
            api.speak(ch.sym);
            break;
          }
        }
      });

      api.onPointerMove((px, py) => {
        if (dragging && !departing) {
          dragging.x = px;
          dragging.y = py;
          if (Math.random() < 0.45) {
            dragSparkles.push({
              x: px + (Math.random() - 0.5) * 20,
              y: py + (Math.random() - 0.5) * 20,
              r: 3.5 + Math.random() * 3,
              color: dragging.color,
              life: 0.35,
              maxLife: 0.35
            });
            if (dragSparkles.length > 18) dragSparkles.shift();
          }
        }
      });

      api.onPointerUp((px, py) => {
        if (!dragging || departing) return;
        const ch = dragging;
        dragging = null;

        const movedDist = dragStartPt ? Math.hypot(px - dragStartPt.x, py - dragStartPt.y) : 0;
        let matchedCar = null;

        if (movedDist < 12) {
          // 輕點模式：若剛好符合第一個未填車廂或唯一對應車廂，直接飛上去掛好！
          const firstEmpty = cars.find(c => !c.filled);
          const exactEmpty = cars.find(c => !c.filled && c.sym === ch.sym);
          if (firstEmpty && firstEmpty.sym === ch.sym) {
            matchedCar = firstEmpty;
          } else if (exactEmpty) {
            matchedCar = exactEmpty;
          }
        } else {
          // 拖曳模式：檢查靠近哪一節空車廂
          const nearCar = cars.find(c => !c.filled && Math.hypot(ch.x - c.x, ch.y - c.y) <= 78);
          if (nearCar && nearCar.sym === ch.sym) {
            matchedCar = nearCar;
          } else if (nearCar) {
            nearCar.shake = 1;
            ch.shake = 1;
            bearMood = 'oops';
            bearMoodTimer = 0.95;
            bearShake = 1;
            api.sfx('wrong');
            api.popupText(nearCar.x, nearCar.y - 52, '順序不對喔！', '#E11D48');
            const prevSym = nearCar.idx > 0 ? cars[nearCar.idx - 1].sym : null;
            api.speak(prevSym ? `想一想，${prevSym} 的後面是誰呢？` : '想一想，這一格應該放哪個注音呢？');
          }
        }

        if (matchedCar) {
          mountChoiceToCar(ch, matchedCar);
        } else {
          if (movedDist < 12) {
            const firstEmpty = cars.find(c => !c.filled);
            ch.shake = 1;
            bearMood = 'oops';
            bearMoodTimer = 0.85;
            bearShake = 1;
            api.sfx('bounce');
            if (firstEmpty && firstEmpty.idx > 0) {
              api.speak(`這節是 ${ch.sym}，請找 ${cars[firstEmpty.idx - 1].sym} 後面的注音喔！`);
            }
          }
          ch.x = ch.homeX;
          ch.y = ch.homeY;
        }
      });

      api.onUpdate((dt) => {
        if (departing) {
          trainOffsetX -= 350 * dt;
          wheelAngle -= 14.5 * dt;
        } else {
          wheelAngle -= 1.1 * dt;
        }
        if (bearMoodTimer > 0) {
          bearMoodTimer -= dt;
          if (bearMoodTimer <= 0 && !departing) bearMood = 'happy';
        }
        if (bearJump > 0) bearJump = Math.max(0, bearJump - dt * 3.5);
        if (bearShake > 0) bearShake = Math.max(0, bearShake - dt * 3.2);
        cars.forEach(c => {
          if (c.bounce > 0) c.bounce = Math.max(0, c.bounce - dt * 3.2);
          if (c.shake > 0) c.shake = Math.max(0, c.shake - dt * 3.5);
        });
        choices.forEach(ch => {
          if (ch.shake > 0) ch.shake = Math.max(0, ch.shake - dt * 3.5);
        });

        if (Math.random() < (departing ? 0.58 : 0.16)) {
          smokePuffs.push({
            x: 77 + trainOffsetX + (Math.random() - 0.5) * 6,
            y: 126,
            r: 9 + Math.random() * 6,
            vx: (departing ? 42 : 20) + Math.random() * 12,
            vy: (departing ? -46 : -32) - Math.random() * 10,
            life: 1.1,
            maxLife: 1.1,
            golden: false
          });
        }
        for (let i = smokePuffs.length - 1; i >= 0; i--) {
          const sp = smokePuffs[i];
          sp.y += sp.vy * dt;
          sp.x += sp.vx * dt;
          sp.r += (departing ? 18 : 13) * dt;
          sp.life -= dt * 0.82;
          if (sp.life <= 0) smokePuffs.splice(i, 1);
        }
        for (let i = dragSparkles.length - 1; i >= 0; i--) {
          dragSparkles[i].life -= dt;
          if (dragSparkles[i].life <= 0) dragSparkles.splice(i, 1);
        }
      });

      buildTrain();

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'sunny', elapsed);
        drawAmbientDust(ctx, elapsed, 8, '255,255,255', 40, 240);

        // 全幅 16:9 碎石路基、木枕木與反光鋼軌
        ctx.save();
        ctx.fillStyle = '#D6D3D1';
        ctx.fillRect(-60, 274, api.W + 120, 24);
        ctx.fillStyle = '#92400E';
        for (let x = -54; x < api.W + 64; x += 34) {
          ctx.fillRect(x, 267, 16, 18);
          ctx.fillStyle = '#B45309';
          ctx.fillRect(x + 2, 267, 12, 4);
          ctx.fillStyle = '#92400E';
        }
        ctx.fillStyle = '#475569';
        ctx.fillRect(-60, 264, api.W + 120, 6);
        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(-60, 264, api.W + 120, 2);
        ctx.fillStyle = '#334155';
        ctx.fillRect(-60, 278, api.W + 120, 5);
        ctx.restore();

        // 蓬鬆多層次蒸汽白煙（含可愛柔藍雲底陰影）
        smokePuffs.forEach(sp => {
          const alpha = Math.max(0, sp.life / sp.maxLife);
          const sr = Math.max(2, sp.r);
          ctx.save();
          ctx.globalAlpha = alpha * 0.82;
          ctx.fillStyle = sp.golden ? '#FEF08A' : '#E0F2FE';
          ctx.beginPath();
          ctx.arc(sp.x, sp.y + 3, sr * 0.96, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(sp.x - sr * 0.25, sp.y, sr * 0.78, 0, Math.PI * 2);
          ctx.arc(sp.x + sr * 0.28, sp.y - sr * 0.12, sr * 0.72, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 整列火車（火車頭 + 車廂），加入蒸汽節奏待機微幅呼吸起伏
        const chugY = Math.sin(elapsed * (departing ? 20 : 6.5)) * (departing ? 2.4 : 1.3);
        ctx.save();
        ctx.translate(trainOffsetX, 0);

        // 鐵軌底部柔和火車投影
        ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
        ctx.beginPath();
        ctx.ellipse(380, 272, 340, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // 火車連接橫桿
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(165, 225 + chugY * 0.5);
        if (cars.length) ctx.lineTo(cars[cars.length - 1].x, 225 + chugY * 0.5);
        ctx.stroke();

        // 暖黃車頭大燈柔和錐形光束
        ctx.save();
        const beamGrad = ctx.createLinearGradient(40, 204 + chugY, -70, 204 + chugY);
        beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
        beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(40, 198 + chugY);
        ctx.lineTo(-75, 168 + chugY);
        ctx.lineTo(-75, 244 + chugY);
        ctx.lineTo(40, 212 + chugY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 火車頭主體（跟隨蒸汽呼吸微彈）
        ctx.save();
        ctx.translate(0, chugY);
        // 紅色排障器（牛欄）
        ctx.fillStyle = '#B91C1C';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(52, 224);
        ctx.lineTo(28, 252);
        ctx.lineTo(56, 252);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 蒸汽鍋爐漸層主車身與金色裝飾環
        const boilerGrad = ctx.createLinearGradient(48, 168, 48, 254);
        boilerGrad.addColorStop(0, '#F87171');
        boilerGrad.addColorStop(0.45, '#EF4444');
        boilerGrad.addColorStop(1, '#B91C1C');
        api.draw.roundRect(ctx, 48, 168, 132, 86, 18, boilerGrad, '#FFFFFF', 4);
        api.draw.roundRect(ctx, 56, 174, 114, 14, 7, 'rgba(255,255,255,0.3)');
        api.draw.roundRect(ctx, 78, 170, 10, 82, 4, '#FACC15');
        api.draw.roundRect(ctx, 104, 170, 8, 82, 4, '#FACC15');
        // 鍋爐前端微笑小臉
        api.draw.cuteFace(ctx, 64, 208, 17, departing ? 'excited' : 'happy');

        // 藍色駕駛室與弧形車頂簷
        const cabGrad = ctx.createLinearGradient(116, 132, 116, 192);
        cabGrad.addColorStop(0, '#60A5FA');
        cabGrad.addColorStop(1, '#1D4ED8');
        api.draw.roundRect(ctx, 116, 132, 66, 60, 12, cabGrad, '#FFFFFF', 3);
        api.draw.roundRect(ctx, 110, 125, 78, 12, 6, '#FACC15', '#FFFFFF', 2);
        api.draw.roundRect(ctx, 128, 142, 42, 32, 8, '#E0F2FE', '#93C5FD', 2);

        // 戴列車長帽的微笑小熊司機（帶呼吸、開心跳躍與搖頭鼓勵表情！）
        const bJumpY = bearJump > 0 ? -Math.sin(bearJump * Math.PI) * 8 : 0;
        const bShakeX = bearShake > 0 ? Math.sin(bearShake * Math.PI * 5) * 4 : 0;
        const bBlink = (elapsed % 3.8) < 0.14;
        ctx.save();
        ctx.translate(149 + bShakeX, 160 + bJumpY);
        ctx.fillStyle = '#B45309';
        ctx.beginPath();
        ctx.arc(-9, -8, 5.5, 0, Math.PI * 2);
        ctx.arc(9, -8, 5.5, 0, Math.PI * 2);
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        api.draw.roundRect(ctx, -10, -16, 20, 7, 3, '#1E3A8A', '#FACC15', 1.5);
        const faceMood = bearMood === 'excited' ? 'excited' : (bearMood === 'oops' ? 'surprised' : (bBlink ? 'wink' : 'happy'));
        api.draw.cuteFace(ctx, 0, 1, 12, faceMood);
        ctx.restore();

        // 喇叭型煙囪、金色汽笛與車頭大燈
        api.draw.roundRect(ctx, 66, 138, 22, 34, 6, '#1E293B', '#FFFFFF', 2);
        api.draw.roundRect(ctx, 61, 131, 32, 11, 5, '#FACC15', '#FFFFFF', 2);
        api.draw.roundRect(ctx, 97, 152, 10, 18, 4, '#FACC15', '#B45309', 1.5);
        api.draw.glossyBall(ctx, 44, 204, 11, '#FEF08A', '#F59E0B');
        ctx.restore();

        // 車頭真實轉動滾輪與往復金屬連桿
        [80, 120, 160].forEach(wx => {
          drawSpinningWheel(ctx, api, wx, 256, 16, wheelAngle, '#FACC15', '#EF4444');
        });
        ctx.save();
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        const rodDx = Math.cos(wheelAngle) * 5;
        const rodDy = Math.sin(wheelAngle) * 5;
        ctx.beginPath();
        ctx.moveTo(80 + rodDx, 256 + rodDy);
        ctx.lineTo(160 + rodDx, 256 + rodDy);
        ctx.stroke();
        ctx.restore();

        // 各節注音車廂（果凍彈跳＋磁吸高亮導引）
        cars.forEach(c => {
          const bounceScale = c.bounce > 0 ? 1 + Math.sin(c.bounce * Math.PI) * 0.16 : 1;
          const cShakeX = c.shake > 0 ? Math.sin(c.shake * Math.PI * 5) * 7 : 0;
          const isNearDrag = dragging && !c.filled && Math.hypot(dragging.x - c.x, dragging.y - c.y) <= 78;

          ctx.save();
          ctx.translate(c.x + cShakeX, c.y + chugY * 0.65);
          ctx.scale(bounceScale, bounceScale);
          const halfW = c.w / 2;
          const halfH = c.h / 2;

          if (c.filled) {
            api.draw.roundRect(ctx, -halfW, -halfH, c.w, c.h, 16, c.color, '#FFFFFF', 4);
            // 彩色車頂簷與玻璃高光
            api.draw.roundRect(ctx, -halfW - 3, -halfH - 5, c.w + 6, 11, 5, '#FACC15', '#FFFFFF', 2);
            api.draw.roundRect(ctx, -halfW + 10, -halfH + 12, c.w - 20, c.h - 24, 10, '#FFFFFF');
            api.draw.text(ctx, c.sym, 0, 1, 34, '#1E293B');
          } else {
            const pulseAlpha = 0.65 + Math.sin(elapsed * 5 + c.idx) * 0.22;
            ctx.save();
            ctx.setLineDash([8, 6]);
            api.draw.roundRect(
              ctx,
              -halfW,
              -halfH,
              c.w,
              c.h,
              16,
              isNearDrag ? 'rgba(254, 249, 195, 0.92)' : `rgba(255,255,255,${pulseAlpha.toFixed(2)})`,
              isNearDrag ? '#F59E0B' : '#0284C7',
              isNearDrag ? 5 : 4
            );
            ctx.restore();
            api.draw.text(ctx, '？', 0, 0, 32, isNearDrag ? '#D97706' : '#0284C7');
          }
          ctx.restore();

          // 真實旋轉車廂輪子
          drawSpinningWheel(ctx, api, c.x - c.w * 0.27, 258, 13, wheelAngle * 1.2, '#E2E8F0', '#38BDF8');
          drawSpinningWheel(ctx, api, c.x + c.w * 0.27, 258, 13, wheelAngle * 1.2, '#E2E8F0', '#38BDF8');
        });
        ctx.restore();

        // 下方立體候選車廂月台
        drawGlossyPanel(ctx, api, 28, 322, api.W - 56, 146, 24, 'rgba(255,255,255,0.94)', 'rgba(254,243,199,0.92)', '#F59E0B', 4);
        api.draw.text(ctx, '👇 點選或拖曳正確順序的注音車廂掛上火車：', 400, 344, 19, '#92400E');

        // 拖曳星塵尾跡
        dragSparkles.forEach(sp => {
          const a = Math.max(0, sp.life / sp.maxLife);
          ctx.save();
          ctx.globalAlpha = a * 0.8;
          api.draw.star(ctx, sp.x, sp.y, Math.max(2, sp.r * a), Math.max(1, sp.r * 0.45 * a), 5, sp.color, '#FFFFFF');
          ctx.restore();
        });

        // 候選車廂（非拖曳先畫，拖曳中放最頂層）
        const drawChoice = (ch) => {
          if (ch.used) return;
          const isDrag = dragging === ch;
          const hover = !dragging && Math.abs(api.pointer.x - ch.x) <= ch.w / 2 && Math.abs(api.pointer.y - ch.y) <= ch.h / 2;
          const lift = isDrag ? -8 : (hover ? -4 : 0);
          const sc = isDrag ? 1.08 : (hover ? 1.03 : 1);
          const shX = ch.shake > 0 ? Math.sin(ch.shake * Math.PI * 5) * 6 : 0;
          ctx.save();
          ctx.translate(ch.x + shX, ch.y + lift);
          ctx.scale(sc, sc);
          api.draw.roundRect(ctx, -ch.w / 2, -ch.h / 2 + 6, ch.w, ch.h, 16, 'rgba(0,0,0,0.18)');
          api.draw.roundRect(ctx, -ch.w / 2, -ch.h / 2, ch.w, ch.h, 16, ch.color, isDrag ? '#FEF08A' : '#FFFFFF', 4);
          api.draw.roundRect(ctx, -ch.w / 2 + 8, -ch.h / 2 + 8, ch.w - 16, ch.h - 20, 10, '#FFFFFF');
          api.draw.text(ctx, ch.sym, 0, -2, 32, '#1E293B');
          ctx.restore();
        };
        choices.forEach(ch => { if (ch !== dragging) drawChoice(ch); });
        if (dragging) drawChoice(dragging);
      });
    }
  });

  // ===========================================================================
  // 043 看圖拼注音學詞語（陪讀小鉛筆精靈＋田字格書法金光＋果凍音階彈跳）
  // ===========================================================================
  registerGame({
    id: 'g043',
    num: 43,
    title: '看圖拼注音學詞語',
    category: 'language',
    ages: ['3-6', '7-8'],
    ageLabel: '大班～低年級',
    sourceTag: '小一橋梁啟蒙',
    icon: '📖',
    bgmTrack: 1,
    rulesText: '看左邊的可愛圖卡，依序點選下方正確的聲母與韻母注音卡，拼出詞語並朗讀！',
    setup(api) {
      const WORDS = [
        { emoji: '🐱', word: '貓咪', char: '貓', parts: [{ label: 'ㄇ', speak: 'ㄇ' }, { label: 'ㄠ', speak: 'ㄠ，一聲' }], distract: ['ㄆ', 'ㄡ', 'ㄞ'] },
        { emoji: '🍎', word: '蘋果', char: '蘋', parts: [{ label: 'ㄆ', speak: 'ㄆ' }, { label: 'ㄧㄥˊ', speak: 'ㄧㄥ，二聲' }], distract: ['ㄅ', 'ㄢ', 'ㄨㄥ'] },
        { emoji: '🐟', word: '小魚', char: '魚', parts: [{ label: 'ㄩ', speak: 'ㄩ' }, { label: 'ˊ 二聲', speak: '二聲調號' }], distract: ['ㄨ', 'ㄧ', 'ˋ 四聲'] },
        { emoji: '🌸', word: '花朵', char: '花', parts: [{ label: 'ㄏ', speak: 'ㄏ' }, { label: 'ㄨ', speak: 'ㄨ' }, { label: 'ㄚ', speak: 'ㄚ，一聲' }], distract: ['ㄎ', 'ㄛ', 'ㄞ'] },
        { emoji: '🌙', word: '月亮', char: '月', parts: [{ label: 'ㄩ', speak: 'ㄩ' }, { label: 'ㄝˋ', speak: 'ㄝ，四聲' }], distract: ['ㄨ', 'ㄚ', 'ㄟ'] },
        { emoji: '🚗', word: '汽車', char: '車', parts: [{ label: 'ㄔ', speak: 'ㄔ' }, { label: 'ㄜ', speak: 'ㄜ，一聲' }], distract: ['ㄓ', 'ㄕ', 'ㄚ'] },
        { emoji: '🐶', word: '小狗', char: '狗', parts: [{ label: 'ㄍ', speak: 'ㄍ' }, { label: 'ㄡˇ', speak: 'ㄡ，三聲' }], distract: ['ㄎ', 'ㄠ', 'ㄢ'] },
        { emoji: '🐰', word: '兔子', char: '兔', parts: [{ label: 'ㄊ', speak: 'ㄊ' }, { label: 'ㄨˋ', speak: 'ㄨ，四聲' }], distract: ['ㄉ', 'ㄩ', 'ㄛ'] },
        { emoji: '🍉', word: '西瓜', char: '瓜', parts: [{ label: 'ㄍ', speak: 'ㄍ' }, { label: 'ㄨ', speak: 'ㄨ' }, { label: 'ㄚ', speak: 'ㄚ，一聲' }], distract: ['ㄎ', 'ㄩ', 'ㄛ'] },
        { emoji: '🐘', word: '大象', char: '象', parts: [{ label: 'ㄒ', speak: 'ㄒ' }, { label: 'ㄧ', speak: 'ㄧ' }, { label: 'ㄤˋ', speak: 'ㄤ，四聲' }], distract: ['ㄐ', 'ㄨ', 'ㄢ'] },
        { emoji: '🐮', word: '乳牛', char: '牛', parts: [{ label: 'ㄋ', speak: 'ㄋ' }, { label: 'ㄧㄡˊ', speak: 'ㄧㄡ，二聲' }], distract: ['ㄌ', 'ㄠ', 'ㄨ'] },
        { emoji: '🐻', word: '小熊', char: '熊', parts: [{ label: 'ㄒ', speak: 'ㄒ' }, { label: 'ㄩㄥˊ', speak: 'ㄩㄥ，二聲' }], distract: ['ㄑ', 'ㄧㄥ', 'ㄢ'] }
      ];

      const lv = api.level;
      const totalRounds = 3 + Math.min(4, Math.floor(lv / 2));
      const deck = shuffle(WORDS);
      let round = 0;
      let cur = null;
      let filledCount = 0;
      let tileBtns = [];
      let locked = false;
      let charCelebrate = 0;
      let mascotMood = 'happy';
      let mascotTimer = 0;
      let mascotJump = 0;
      let mascotShake = 0;
      let slotPops = [];

      function nextWord() {
        locked = false;
        cur = deck[round % deck.length];
        filledCount = 0;
        charCelebrate = 0;
        mascotMood = 'happy';
        slotPops = cur.parts.map(() => 0);

        const wrongTiles = cur.distract.map(d => ({
          label: d,
          speak: d.replace(/\(.*\)/, ''),
          isCorrect: false
        }));
        const rightTiles = cur.parts.map((p, idx) => ({
          label: p.label,
          speak: p.speak,
          partIdx: idx,
          isCorrect: true,
          picked: false
        }));

        const merged = shuffle(rightTiles.concat(wrongTiles.slice(0, lv <= 3 ? 2 : 3)));
        const btnW = merged.length <= 5 ? 116 : 108;
        const gap = merged.length <= 5 ? 18 : 13;
        const startX = (api.W - (merged.length * btnW + (merged.length - 1) * gap)) / 2;

        tileBtns = merged.map((t, i) => Object.assign({}, t, {
          x: startX + i * (btnW + gap),
          y: 374,
          w: btnW,
          h: 82,
          shake: 0
        }));

        api.setScore(round, `完成 ${totalRounds} 個詞語`);
        api.setPrompt(`「${cur.word}」的「${cur.char}」怎麼拼呢？請依序點選注音卡！`, true);
        refreshHotspots();
      }

      function refreshHotspots() {
        api.clearHotspots();
        // 左側繪本大圖卡熱區
        api.addHotspot('pic_card', 55, 65, 310, 265, `${cur.word}，目標國字是「${cur.char}」`, () => {
          api.sfx('click');
          mascotJump = 0.7;
          api.speak(`${cur.word}！我們一起來拼「${cur.char}」的注音！`);
        }, false);

        tileBtns.forEach((b, idx) => {
          if (!b.picked) {
            api.addHotspot('tile_' + idx, b.x, b.y, b.w, b.h, b.speak, () => chooseTile(b), false);
          }
        });
      }

      function chooseTile(btn) {
        if (locked || btn.picked) return;
        const expected = cur.parts[filledCount];
        if (btn.label === expected.label) {
          btn.picked = true;
          slotPops[filledCount] = 1;
          filledCount++;
          mascotMood = 'excited';
          mascotTimer = 0.9;
          mascotJump = 1;
          api.sfx('pop');
          api.note(68 + filledCount * 4, 0.16, 'triangle');
          api.particles(btn.x + btn.w / 2, btn.y + 20, ['#38BDF8', '#F472B6', '#FACC15'], 18);
          api.speak(expected.speak);
          refreshHotspots();

          if (filledCount >= cur.parts.length) {
            locked = true;
            charCelebrate = 1;
            round++;
            api.sfx('correct');
            api.sfx('star');
            api.note(84, 0.25, 'triangle');
            triggerJuice(api, { shake: 2.5, hitstop: 0.04, flashColor: '#FEF9C3', flashAlpha: 0.16 });
            api.particles(555, 195, ['#FACC15', '#34D399', '#F472B6', '#38BDF8'], 34);
            api.popupText(555, 92, `${cur.word} 拼對囉！`, '#16A34A');
            const spellRead = cur.parts.map(p => p.speak).join('、');
            api.speak(`${spellRead}，${cur.char}！${cur.word}！好棒喔！`);
            api.setScore(round, `完成 ${totalRounds} 個詞語`);

            api.setTimeout(() => {
              if (round >= totalRounds) {
                api.winLevel(3, round * 25, '太厲害了！你已經是注音拼讀小博士囉！');
              } else {
                nextWord();
              }
            }, 1450);
          }
        } else {
          btn.shake = 1;
          mascotMood = 'oops';
          mascotTimer = 0.85;
          mascotShake = 1;
          api.sfx('wrong');
          api.popupText(btn.x + btn.w / 2, btn.y - 18, `先選「${expected.label}」喔`, '#E11D48');
          api.speak(`這張是 ${btn.speak}，現在要先選「${expected.speak}」喔！`);
        }
      }

      api.onUpdate((dt) => {
        if (charCelebrate > 0) charCelebrate = Math.max(0, charCelebrate - dt * 1.4);
        if (mascotTimer > 0) {
          mascotTimer -= dt;
          if (mascotTimer <= 0 && !locked) mascotMood = 'happy';
        }
        if (mascotJump > 0) mascotJump = Math.max(0, mascotJump - dt * 3.5);
        if (mascotShake > 0) mascotShake = Math.max(0, mascotShake - dt * 3.4);
        tileBtns.forEach(b => { if (b.shake > 0) b.shake = Math.max(0, b.shake - dt * 3.6); });
        for (let i = 0; i < slotPops.length; i++) {
          if (slotPops[i] > 0) slotPops[i] = Math.max(0, slotPops[i] - dt * 3.2);
        }
      });

      nextWord();

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'wood', elapsed);
        drawAmbientDust(ctx, elapsed, 9, '254,240,138', 40, 360);

        // 左側立體繪本大圖卡
        drawGlossyPanel(ctx, api, 55, 62, 310, 268, 26, '#FFFFFF', '#FFFBEB', '#F59E0B', 5);
        const floatY = Math.sin(elapsed * 3) * 5;
        const picScale = 1 + Math.sin(elapsed * 3) * 0.03 + (charCelebrate > 0 ? Math.sin(charCelebrate * Math.PI) * 0.12 : 0);
        ctx.save();
        ctx.translate(210, 158 + floatY);
        ctx.scale(picScale, picScale);
        // 圖示柔和底暈
        const halo = ctx.createRadialGradient(0, 0, 12, 0, 0, 62);
        halo.addColorStop(0, 'rgba(253, 224, 71, 0.35)');
        halo.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, 62, 0, Math.PI * 2);
        ctx.fill();
        api.draw.emoji(ctx, cur.emoji, 0, 0, 96);
        ctx.restore();
        api.draw.roundRect(ctx, 95, 245, 230, 62, 18, '#FEF3C7', '#FBBF24', 3);
        drawFitText(ctx, api, cur.word, 210, 276, 200, 34, 22, '#92400E');

        // 圖卡左上可愛「陪讀小鉛筆精靈」（待機呼吸眨眼＋答對跳躍＋答錯溫柔搖頭）
        const pJump = mascotJump > 0 ? -Math.sin(mascotJump * Math.PI) * 14 : 0;
        const pShake = mascotShake > 0 ? Math.sin(mascotShake * Math.PI * 5) * 6 : 0;
        const pBreath = Math.sin(elapsed * 4) * 0.04;
        const pBlink = (elapsed % 3.5) < 0.14;
        ctx.save();
        ctx.translate(98 + pShake, 118 + pJump);
        ctx.rotate(-0.14 + Math.sin(elapsed * 2.4) * 0.06);
        ctx.scale(1 - pBreath * 0.5, 1 + pBreath);
        // 粉紅橡皮擦頭與銀環
        api.draw.roundRect(ctx, -14, -44, 28, 16, 7, '#FB7185', '#FFFFFF', 2);
        api.draw.roundRect(ctx, -14, -31, 28, 7, 2, '#CBD5E1', '#64748B', 1.5);
        // 鮮黃鉛筆身
        api.draw.roundRect(ctx, -14, -24, 28, 46, 5, '#FACC15', '#B45309', 2);
        // 鉛筆尖
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.moveTo(-14, 22); ctx.lineTo(14, 22); ctx.lineTo(0, 38); ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.moveTo(-5, 32); ctx.lineTo(5, 32); ctx.lineTo(0, 38); ctx.closePath();
        ctx.fill();
        const pmood = mascotMood === 'excited' ? 'excited' : (mascotMood === 'oops' ? 'surprised' : (pBlink ? 'wink' : 'happy'));
        api.draw.cuteFace(ctx, 0, -2, 13, pmood);
        ctx.restore();

        // 右側課本生字田字格 + 直式注音拼讀槽
        drawGlossyPanel(ctx, api, 395, 62, 350, 268, 26, '#FFFFFF', '#F0F9FF', '#38BDF8', 5);
        api.draw.text(ctx, '📖 國語生字拼讀卡', 570, 92, 20, '#0284C7');

        // 田字格與大國字（拼完時散發書法金光與果凍縮放）
        const gx = 435;
        const gy = 122;
        const gs = 165;
        if (locked) {
          const glowR = 96 + Math.sin(elapsed * 8) * 6;
          const cg = ctx.createRadialGradient(gx + gs / 2, gy + gs / 2, 15, gx + gs / 2, gy + gs / 2, glowR);
          cg.addColorStop(0, 'rgba(250, 204, 21, 0.52)');
          cg.addColorStop(1, 'rgba(250, 204, 21, 0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.arc(gx + gs / 2, gy + gs / 2, glowR, 0, Math.PI * 2);
          ctx.fill();
        }
        api.draw.roundRect(ctx, gx, gy, gs, gs, 14, locked ? '#FEF9C3' : '#FFFBEB', locked ? '#22C55E' : '#EF4444', 3.5);
        ctx.save();
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = locked ? 'rgba(34,197,94,0.45)' : 'rgba(239,68,68,0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(gx + gs / 2, gy); ctx.lineTo(gx + gs / 2, gy + gs);
        ctx.moveTo(gx, gy + gs / 2); ctx.lineTo(gx + gs, gy + gs / 2);
        ctx.stroke();
        ctx.restore();
        const charSc = 1 + (charCelebrate > 0 ? Math.sin(charCelebrate * Math.PI) * 0.16 : 0);
        ctx.save();
        ctx.translate(gx + gs / 2, gy + gs / 2 + 4);
        ctx.scale(charSc, charSc);
        api.draw.text(ctx, cur.char, 0, 0, 96, locked ? '#15803D' : '#1E293B');
        ctx.restore();

        // 右邊注音拼讀直槽（當前目標格呼吸脈衝高亮＋填入果凍彈跳）
        const slotCount = cur.parts.length;
        const slotH = slotCount === 2 ? 72 : 50;
        const slotGap = 10;
        const slotStartY = gy + (gs - (slotCount * slotH + (slotCount - 1) * slotGap)) / 2;

        cur.parts.forEach((p, idx) => {
          const sy = slotStartY + idx * (slotH + slotGap);
          const isFilled = idx < filledCount;
          const isCurrent = idx === filledCount && !locked;
          const sp = slotPops[idx] || 0;
          const sc = 1 + (sp > 0 ? Math.sin(sp * Math.PI) * 0.18 : (isCurrent ? Math.sin(elapsed * 6) * 0.035 : 0));
          ctx.save();
          ctx.translate(671, sy + slotH / 2);
          ctx.scale(sc, sc);
          api.draw.roundRect(
            ctx,
            -51,
            -slotH / 2,
            102,
            slotH,
            14,
            isFilled ? '#DCFCE7' : (isCurrent ? '#E0F2FE' : '#F1F5F9'),
            isFilled ? '#22C55E' : (isCurrent ? '#0284C7' : '#CBD5E1'),
            isCurrent ? 4 : 3
          );
          drawFitText(
            ctx,
            api,
            isFilled ? p.label : `(${idx + 1})`,
            0,
            1,
            88,
            p.label.length > 3 ? 21 : 28,
            14,
            isFilled ? '#15803D' : (isCurrent ? '#0369A1' : '#64748B')
          );
          ctx.restore();
        });

        // 下方高光立體粉紅果凍注音選擇卡（防爆框＋hover浮起＋錯誤溫柔輕晃）
        tileBtns.forEach(b => {
          if (b.picked) return;
          const hover = api.pointer.x >= b.x && api.pointer.x <= b.x + b.w &&
                        api.pointer.y >= b.y && api.pointer.y <= b.y + b.h;
          const dy = hover ? -4 : 0;
          const shX = b.shake > 0 ? Math.sin(b.shake * Math.PI * 5) * 7 : 0;
          const r = 24;
          ctx.save();
          ctx.translate(shX, 0);
          // 底部立體果凍厚底座與投影
          api.draw.roundRect(ctx, b.x, b.y + 8, b.w, b.h, r, 'rgba(131, 24, 67, 0.25)');
          api.draw.roundRect(ctx, b.x, b.y + 5 + dy, b.w, b.h, r, '#BE185D');

          // 果凍漸層主體
          const jellyGrad = ctx.createLinearGradient(b.x, b.y + dy, b.x, b.y + dy + b.h);
          jellyGrad.addColorStop(0, hover ? '#FBCFE8' : '#F9A8D4');
          jellyGrad.addColorStop(0.35, '#F472B6');
          jellyGrad.addColorStop(1, '#DB2777');
          api.draw.roundRect(ctx, b.x, b.y + dy, b.w, b.h, r, jellyGrad, hover ? '#FEF08A' : '#FFFFFF', 3.5);

          // 上半部晶瑩玻璃高光帶與水滴光點
          ctx.save();
          ctx.globalAlpha = 0.48;
          api.draw.roundRect(ctx, b.x + 8, b.y + dy + 5, b.w - 16, b.h * 0.4, 14, '#FFFFFF');
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.ellipse(b.x + 20, b.y + dy + 13, 7, 3.5, -0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 清晰醒目粗體注音符號（自動適配寬度絕不溢出）
          drawFitText(
            ctx,
            api,
            b.label,
            b.x + b.w / 2,
            b.y + dy + b.h / 2 + 2,
            b.w - 18,
            b.label.length >= 4 ? 25 : 28,
            16,
            '#FFFFFF',
            'center',
            '#831843',
            4.5
          );
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 044 象形文字變變變（雕花古畫軸＋流光毛筆連線＋小倉頡貓頭鷹博士）
  // ===========================================================================
  registerGame({
    id: 'g044',
    num: 44,
    title: '象形文字變變變',
    category: 'language',
    ages: ['3-6', '7-8', '9-10'],
    ageLabel: '幼稚園～中年級',
    sourceTag: '文化部繪本風',
    icon: '⛰️',
    bgmTrack: 7,
    rulesText: '觀察古老的自然圖畫與甲骨線條，拉線或點選配對演變出來的正體國字！',
    setup(api) {
      const PICTOGRAPHS = [
        { id: 'sun', picName: '太陽', emoji: '☀️', char: '日', story: '圓圓的太陽中間有一點光芒，演變成了「日」字！' },
        { id: 'moon', picName: '彎月', emoji: '🌙', char: '月', story: '彎彎的新月掛在夜空，演變成了「月」字！' },
        { id: 'mountain', picName: '高山', emoji: '⛰️', char: '山', story: '三座高高低低的山峰連在一起，演變成了「山」字！' },
        { id: 'water', picName: '流水', emoji: '🌊', char: '水', story: '彎彎曲曲流動的河水波紋，演變成了「水」字！' },
        { id: 'fire', picName: '火焰', emoji: '🔥', char: '火', story: '往上竄起的溫暖火苗，演變成了「火」字！' },
        { id: 'tree', picName: '大樹', emoji: '🌳', char: '木', story: '上面是樹枝、下面是樹根的大樹，演變成了「木」字！' },
        { id: 'elephant', picName: '大象', emoji: '🐘', char: '象', story: '長長的象鼻跟大大的身軀，演變成了「象」字！' },
        { id: 'bird', picName: '小鳥', emoji: '🐦', char: '鳥', story: '有羽毛、眼睛與爪子的小鳥，演變成了「鳥」字！' },
        { id: 'fish', picName: '小魚', emoji: '🐟', char: '魚', story: '有魚頭、魚鱗跟分叉魚尾，演變成了「魚」字！' },
        { id: 'horse', picName: '駿馬', emoji: '🐎', char: '馬', story: '飄逸鬃毛與四條長腿奔跑的駿馬，演變成了「馬」字！' }
      ];

      // 繪製粗實醒目、道地漂亮的 10 款手繪甲骨象形古文字
      function drawOracleGlyph(ctx, id, cx, cy, scale) {
        const s = scale || 1;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(s, s);
        ctx.strokeStyle = '#7C2D12';
        ctx.fillStyle = '#7C2D12';
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        if (id === 'sun') {
          ctx.arc(0, 0, 17, 0, Math.PI * 2);
          ctx.moveTo(-6, 0); ctx.lineTo(6, 0);
        } else if (id === 'moon') {
          ctx.arc(6, 0, 17, Math.PI * 0.62, Math.PI * 1.38, false);
          ctx.quadraticCurveTo(2, 0, -5, 15);
          ctx.moveTo(-5, -5); ctx.lineTo(-1, -3);
          ctx.moveTo(-5, 4); ctx.lineTo(-1, 5);
        } else if (id === 'mountain') {
          ctx.moveTo(-19, 13);
          ctx.lineTo(-12, -5);
          ctx.lineTo(-5, 13);
          ctx.lineTo(0, -16);
          ctx.lineTo(6, 13);
          ctx.lineTo(13, -4);
          ctx.lineTo(19, 13);
          ctx.moveTo(-20, 13);
          ctx.lineTo(20, 13);
        } else if (id === 'water') {
          ctx.moveTo(0, -18);
          ctx.bezierCurveTo(-9, -6, 9, 6, 0, 18);
          ctx.moveTo(-12, -12); ctx.lineTo(-9, -4);
          ctx.moveTo(-11, 5); ctx.lineTo(-8, 13);
          ctx.moveTo(11, -11); ctx.lineTo(8, -3);
          ctx.moveTo(12, 5); ctx.lineTo(9, 13);
        } else if (id === 'fire') {
          ctx.moveTo(-16, 14);
          ctx.quadraticCurveTo(-12, -2, -7, -6);
          ctx.lineTo(-3, 5);
          ctx.lineTo(0, -17);
          ctx.lineTo(4, 5);
          ctx.lineTo(8, -6);
          ctx.quadraticCurveTo(13, -2, 16, 14);
          ctx.moveTo(-14, 14); ctx.lineTo(14, 14);
        } else if (id === 'tree') {
          ctx.moveTo(0, -18); ctx.lineTo(0, 18);
          ctx.moveTo(-14, -11); ctx.quadraticCurveTo(0, -2, 14, -11);
          ctx.moveTo(-13, 14); ctx.quadraticCurveTo(0, 4, 13, 14);
        } else if (id === 'elephant') {
          ctx.moveTo(-15, -14);
          ctx.quadraticCurveTo(-20, -2, -13, 4);
          ctx.quadraticCurveTo(-8, 6, -9, 1);
          ctx.moveTo(-12, -12);
          ctx.quadraticCurveTo(2, -16, 14, -8);
          ctx.quadraticCurveTo(18, 2, 15, 13);
          ctx.moveTo(-5, -4); ctx.lineTo(-5, 15);
          ctx.moveTo(6, -3); ctx.lineTo(6, 15);
          ctx.moveTo(-4, -10); ctx.arc(-4, -9, 2.5, 0, Math.PI * 2);
        } else if (id === 'bird') {
          ctx.moveTo(-13, -9); ctx.lineTo(-6, -13);
          ctx.arc(-2, -11, 5, Math.PI, Math.PI * 2.6);
          ctx.moveTo(2, -7);
          ctx.quadraticCurveTo(15, -4, 12, 8);
          ctx.quadraticCurveTo(2, 10, -6, 5);
          ctx.moveTo(0, 8); ctx.lineTo(-3, 17);
          ctx.moveTo(0, 8); ctx.lineTo(5, 17);
        } else if (id === 'fish') {
          ctx.moveTo(0, -18);
          ctx.quadraticCurveTo(14, -4, 0, 10);
          ctx.quadraticCurveTo(-14, -4, 0, -18);
          ctx.moveTo(0, 10); ctx.lineTo(-10, 18);
          ctx.moveTo(0, 10); ctx.lineTo(10, 18);
          ctx.moveTo(-6, -5); ctx.lineTo(6, 2);
          ctx.moveTo(6, -5); ctx.lineTo(-6, 2);
        } else if (id === 'horse') {
          ctx.moveTo(-12, -6); ctx.lineTo(-6, -16); ctx.lineTo(2, -11);
          ctx.moveTo(-3, -15); ctx.lineTo(7, -17);
          ctx.moveTo(-1, -11); ctx.lineTo(9, -12);
          ctx.moveTo(-4, -8);
          ctx.quadraticCurveTo(6, -4, 12, 2);
          ctx.lineTo(16, 12);
          ctx.moveTo(-4, -4); ctx.lineTo(-7, 15);
          ctx.moveTo(3, -1); ctx.lineTo(2, 15);
          ctx.moveTo(10, 1); ctx.lineTo(9, 15);
        }
        ctx.stroke();
        ctx.restore();
      }

      const lv = api.level;
      const pairCount = Math.min(5, 3 + Math.floor((lv - 1) / 3));
      const chosen = shuffle(PICTOGRAPHS).slice(0, pairCount);
      const marginX = pairCount <= 3 ? 32 : 24;
      const stepX = (api.W - marginX * 2) / pairCount;
      const topCardW = pairCount === 3 ? 220 : (pairCount === 4 ? 172 : 140);
      const topCardH = 122;

      const topNodes = chosen.map((item, i) => ({
        item,
        x: marginX + stepX * (i + 0.5),
        y: 132,
        cardW: topCardW,
        cardH: topCardH,
        matched: false,
        pop: 0
      }));

      const bottomNodes = shuffle(chosen).map((item, i) => ({
        item,
        x: marginX + stepX * (i + 0.5),
        y: 386,
        matched: false,
        pop: 0,
        shake: 0
      }));

      let activeTop = null;
      let activeBot = null;
      let draggingLine = false;
      let matchedPairs = 0;
      let bannerText = '';
      let bannerTimer = 0;
      let owlMood = 'happy';
      let owlTimer = 0;
      let owlJump = 0;
      let owlShake = 0;

      api.setScore(0, `演變 ${pairCount} 個國字`);
      api.setPrompt('把上方的「圖畫與古字卡」拉線（或點選）配對到下方演變出的正體國字！', true);

      function syncHotspots() {
        api.clearHotspots();
        topNodes.forEach((tn, idx) => {
          api.addHotspot(
            'pic_' + idx,
            tn.x - tn.cardW / 2,
            tn.y - tn.cardH / 2,
            tn.cardW,
            tn.cardH,
            `圖畫與甲骨文：${tn.item.picName}`,
            null,
            false
          );
        });
        bottomNodes.forEach((bn, idx) => {
          api.addHotspot('chr_' + idx, bn.x - 54, bn.y - 52, 108, 104, `國字：${bn.item.char}`, null, false);
        });
      }
      syncHotspots();

      function checkConnect(tn, bn) {
        if (tn.matched || bn.matched) return;
        if (tn.item.id === bn.item.id) {
          tn.matched = true;
          bn.matched = true;
          tn.pop = 1;
          bn.pop = 1;
          tn.targetX = bn.x;
          tn.targetY = bn.y;
          matchedPairs++;
          owlMood = 'excited';
          owlTimer = 1.4;
          owlJump = 1;
          bannerText = `${tn.item.picName} ➔ 「${bn.item.char}」：${tn.item.story}`;
          bannerTimer = 3.0;
          api.sfx('magic');
          api.sfx('star');
          api.note(70 + matchedPairs * 3, 0.22, 'triangle');
          triggerJuice(api, { shake: 2.4, hitstop: 0.04, flashColor: '#FEF3C7', flashAlpha: 0.16 });
          api.particles((tn.x + bn.x) / 2, 260, ['#F59E0B', '#EF4444', '#FACC15', '#34D399'], 28);
          api.popupText(bn.x, bn.y - 62, `${tn.item.picName} 變「${bn.item.char}」！`, '#B45309');
          api.speak(tn.item.story);
          api.setScore(matchedPairs, `演變 ${pairCount} 個國字`);
          activeTop = null;
          activeBot = null;
          draggingLine = false;

          if (matchedPairs >= pairCount) {
            api.setTimeout(() => api.winLevel(3, pairCount * 30, '太精彩了！象形文字的祕密都被你發現囉！'), 1450);
          }
        } else {
          bn.shake = 1;
          owlMood = 'oops';
          owlTimer = 0.9;
          owlShake = 1;
          api.sfx('wrong');
          api.popupText(bn.x, bn.y - 56, `這是「${bn.item.char}」字喔`, '#E11D48');
          api.speak(`這是「${bn.item.char}」，再仔細看看「${tn.item.picName}」長得像哪一個國字喔！`);
          activeTop = null;
          activeBot = null;
          draggingLine = false;
        }
      }

      api.onPointerDown((px, py) => {
        const hitTop = topNodes.find(t => !t.matched && Math.abs(px - t.x) <= t.cardW / 2 + 4 && Math.abs(py - t.y) <= t.cardH / 2 + 4);
        if (hitTop) {
          if (activeBot && !activeBot.matched) {
            checkConnect(hitTop, activeBot);
            return;
          }
          activeTop = hitTop;
          activeBot = null;
          draggingLine = true;
          api.sfx('pop');
          api.speak(hitTop.item.picName);
          return;
        }
        const hitBot = bottomNodes.find(b => !b.matched && Math.hypot(px - b.x, py - b.y) <= 58);
        if (hitBot) {
          if (activeTop && !activeTop.matched) {
            checkConnect(activeTop, hitBot);
          } else {
            activeBot = hitBot;
            api.sfx('click');
            api.speak(`國字「${hitBot.item.char}」，請點選上面對應的圖畫卡喔！`);
          }
        }
      });

      api.onPointerUp((px, py) => {
        if (!draggingLine || !activeTop) return;
        const hitBot = bottomNodes.find(b => !b.matched && Math.hypot(px - b.x, py - b.y) <= 64);
        if (hitBot) {
          checkConnect(activeTop, hitBot);
        } else {
          draggingLine = false;
        }
      });

      api.onUpdate((dt) => {
        if (bannerTimer > 0) bannerTimer -= dt;
        if (owlTimer > 0) {
          owlTimer -= dt;
          if (owlTimer <= 0) owlMood = 'happy';
        }
        if (owlJump > 0) owlJump = Math.max(0, owlJump - dt * 3.4);
        if (owlShake > 0) owlShake = Math.max(0, owlShake - dt * 3.5);
        topNodes.forEach(t => { if (t.pop > 0) t.pop = Math.max(0, t.pop - dt * 3.0); });
        bottomNodes.forEach(b => {
          if (b.pop > 0) b.pop = Math.max(0, b.pop - dt * 3.0);
          if (b.shake > 0) b.shake = Math.max(0, b.shake - dt * 3.6);
        });
      });

      api.onRender((ctx, elapsed) => {
        // 全幅 16:9 典雅宣紙古畫軸底色與水墨紋理
        const bgGrad = ctx.createLinearGradient(0, 0, 0, api.H);
        bgGrad.addColorStop(0, '#FDE68A');
        bgGrad.addColorStop(0.5, '#FEF3C7');
        bgGrad.addColorStop(1, '#FDE68A');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(-60, 0, api.W + 120, api.H);

        // 左右雕花紅木捲軸軸柱裝飾
        api.draw.roundRect(ctx, -2, 10, 18, api.H - 20, 9, '#92400E', '#FDE047', 2.5);
        api.draw.roundRect(ctx, api.W - 16, 10, 18, api.H - 20, 9, '#92400E', '#FDE047', 2.5);
        drawGlossyPanel(ctx, api, 16, 18, api.W - 32, api.H - 36, 20, '#FFFDF5', '#FEF9C3', '#B45309', 5);
        drawAmbientDust(ctx, elapsed, 8, '245,158,11', 35, 450);

        // 已完成的發光毛筆金色能量連線（附游走金光粒子）
        ctx.save();
        ctx.lineCap = 'round';
        topNodes.forEach((tn, idx) => {
          if (!tn.matched) return;
          const x1 = tn.x, y1 = tn.y + tn.cardH / 2 - 4;
          const x2 = tn.targetX, y2 = tn.targetY - 50;
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
          ctx.lineWidth = 14;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          // 沿線流動的金色墨光珠
          const tProg = (elapsed * 0.75 + idx * 0.27) % 1;
          const gx = x1 + (x2 - x1) * tProg;
          const gy = y1 + (y2 - y1) * tProg;
          api.draw.glossyBall(ctx, gx, gy, 5.5, '#FEF08A', '#F59E0B');
        });

        // 正在拉動的連線
        if (activeTop && !activeTop.matched && draggingLine) {
          ctx.strokeStyle = 'rgba(239,68,68,0.28)';
          ctx.lineWidth = 11;
          ctx.beginPath();
          ctx.moveTo(activeTop.x, activeTop.y + activeTop.cardH / 2 - 4);
          ctx.lineTo(api.pointer.x, api.pointer.y);
          ctx.stroke();
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 4.5;
          ctx.setLineDash([10, 6]);
          ctx.beginPath();
          ctx.moveTo(activeTop.x, activeTop.y + activeTop.cardH / 2 - 4);
          ctx.lineTo(api.pointer.x, api.pointer.y);
          ctx.stroke();
        }
        ctx.restore();

        // 上排加寬分欄卡片：「左彩色圖案 ➔ 右甲骨象形古字」
        topNodes.forEach((tn, idx) => {
          const selected = activeTop === tn;
          const hover = !tn.matched && Math.abs(api.pointer.x - tn.x) <= tn.cardW / 2 && Math.abs(api.pointer.y - tn.y) <= tn.cardH / 2;
          const popScale = tn.pop > 0 ? 1 + Math.sin(tn.pop * Math.PI) * 0.14 : (hover ? 1.03 : 1);
          const bob = tn.matched ? 0 : Math.sin(elapsed * 2.4 + idx) * 2;
          const cw = tn.cardW;
          const ch = tn.cardH;

          ctx.save();
          ctx.translate(tn.x, tn.y + bob);
          ctx.scale(popScale, popScale);
          const left = -cw / 2;
          const top = -ch / 2;

          api.draw.roundRect(ctx, left, top + 5, cw, ch, 22, 'rgba(120,53,15,0.16)');
          api.draw.roundRect(
            ctx,
            left,
            top,
            cw,
            ch,
            22,
            tn.matched ? '#DCFCE7' : '#FFFFFF',
            tn.matched ? '#22C55E' : (selected ? '#EF4444' : (hover ? '#F59E0B' : '#D97706')),
            selected ? 5 : 3.5
          );

          // 左欄：彩色自然圖畫
          const iconSize = pairCount === 3 ? 52 : (pairCount === 4 ? 44 : 38);
          const leftColX = -cw * 0.25;
          const contentY = -12;
          api.draw.emoji(ctx, tn.item.emoji, leftColX, contentY, iconSize);

          // 中央演化箭頭
          api.draw.text(ctx, '➔', -cw * 0.01, contentY, pairCount === 5 ? 16 : 20, '#D97706');

          // 右欄：古竹簡米色方格 + 粗實醒目甲骨古字
          const boxSize = pairCount === 3 ? 66 : (pairCount === 4 ? 58 : 50);
          const rightColX = cw * 0.24;
          api.draw.roundRect(
            ctx,
            rightColX - boxSize / 2,
            contentY - boxSize / 2,
            boxSize,
            boxSize,
            14,
            tn.matched ? '#FEF08A' : '#FEF3C7',
            '#F59E0B',
            2.5
          );
          const glyphScale = pairCount === 3 ? 1.28 : (pairCount === 4 ? 1.12 : 0.96);
          drawOracleGlyph(ctx, tn.item.id, rightColX, contentY, glyphScale);

          // 底部名稱橫條（自動縮放絕不擠出邊框）
          api.draw.roundRect(ctx, left + 10, top + ch - 32, cw - 20, 24, 10, tn.matched ? '#BBF7D0' : '#FFFBEB');
          drawFitText(ctx, api, `${tn.item.picName}（古象形字）`, 0, top + ch - 19, cw - 28, pairCount >= 5 ? 14 : 16, 11, '#78350F');
          ctx.restore();
        });

        // 中央故事捲軸提示條（自動縮放絕不溢出）
        if (bannerTimer > 0 && bannerText) {
          api.draw.roundRect(ctx, 44, 236, api.W - 88, 48, 24, '#78350F', '#FDE047', 3);
          drawFitText(ctx, api, bannerText, 400, 260, api.W - 124, 18, 13, '#FEF9C3');
        } else {
          drawFitText(ctx, api, '🖌️ 觀察上方「左圖 ➔ 右古字」，點選或拉線連到下方正體國字', 400, 260, api.W - 120, 19, 14, '#92400E');
        }

        // 左下角落陪讀「小倉頡貓頭鷹博士」（待機眨眼＋答對拍翅歡呼＋答錯歪頭鼓勵）
        const oJump = owlJump > 0 ? -Math.sin(owlJump * Math.PI) * 12 : 0;
        const oShake = owlShake > 0 ? Math.sin(owlShake * Math.PI * 5) * 6 : 0;
        const oBlink = (elapsed % 3.9) < 0.14;
        ctx.save();
        ctx.translate(54 + oShake, 260 + oJump + Math.sin(elapsed * 3) * 2);
        // 博士小翅膀
        const wingFlap = owlMood === 'excited' ? Math.sin(elapsed * 22) * 0.45 : Math.sin(elapsed * 3) * 0.08;
        ctx.fillStyle = '#92400E';
        ctx.save(); ctx.rotate(-0.2 - wingFlap); ctx.beginPath(); ctx.ellipse(-18, 4, 8, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        ctx.save(); ctx.rotate(0.2 + wingFlap); ctx.beginPath(); ctx.ellipse(18, 4, 8, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        // 圓滾滾貓頭鷹身體與白肚
        ctx.fillStyle = '#B45309';
        ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath(); ctx.ellipse(0, 7, 13, 11, 0, 0, Math.PI * 2); ctx.fill();
        // 博士方帽
        api.draw.roundRect(ctx, -18, -23, 36, 7, 3, '#1E293B', '#FACC15', 1.5);
        api.draw.cuteFace(ctx, 0, -2, 16, owlMood === 'excited' ? 'excited' : (owlMood === 'oops' ? 'surprised' : (oBlink ? 'wink' : 'happy')));
        ctx.restore();

        // 下排：正體楷書國字方塊（帶立體陰影、選中發光、答錯溫柔搖頭）
        bottomNodes.forEach(bn => {
          const selectedBot = activeBot === bn;
          const hover = !bn.matched && Math.hypot(api.pointer.x - bn.x, api.pointer.y - bn.y) <= 56;
          const sc = bn.pop > 0 ? 1 + Math.sin(bn.pop * Math.PI) * 0.16 : (hover ? 1.05 : 1);
          const shX = bn.shake > 0 ? Math.sin(bn.shake * Math.PI * 5) * 7 : 0;
          ctx.save();
          ctx.translate(bn.x + shX, bn.y);
          ctx.scale(sc, sc);
          api.draw.roundRect(ctx, -52, -46, 104, 100, 20, 'rgba(120,53,15,0.18)');
          api.draw.roundRect(
            ctx,
            -52,
            -50,
            104,
            100,
            20,
            bn.matched ? '#FEF08A' : '#FFFFFF',
            bn.matched ? '#CA8A04' : (selectedBot ? '#EF4444' : (hover ? '#F59E0B' : '#78350F')),
            selectedBot ? 5 : 4
          );
          api.draw.text(ctx, bn.item.char, 0, 2, 52, bn.matched ? '#92400E' : '#1E293B');
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 045 相反詞森林拔河賽（加油彩旗＋小熊／狐狸活潑拉扯表情＋零重複麻繩）
  // ===========================================================================
  registerGame({
    id: 'g045',
    num: 45,
    title: '相反詞森林拔河賽',
    category: 'language',
    ages: ['3-6', '7-8', '9-10'],
    ageLabel: '大班～中年級',
    sourceTag: '語文反應對戰',
    icon: '🐻',
    bgmTrack: 6,
    rulesText: '小熊隊跟狐狸隊正在拔河！趕快選出正確的「相反詞」，幫小熊隊把紅絲帶拉過勝利線！',
    setup(api) {
      const PAIRS = [
        { a: '大', aIcon: '🐘', b: '小', bIcon: '🐜' },
        { a: '高', aIcon: '🦒', b: '矮', bIcon: '🍄' },
        { a: '長', aIcon: '🐍', b: '短', bIcon: '🐛' },
        { a: '快', aIcon: '🐆', b: '慢', bIcon: '🐢' },
        { a: '熱', aIcon: '☀️', b: '冷', bIcon: '⛄' },
        { a: '開', aIcon: '🔓', b: '關', bIcon: '🔒' },
        { a: '黑', aIcon: '🌑', b: '白', bIcon: '☁️' },
        { a: '多', aIcon: '🍇', b: '少', bIcon: '🍒' },
        { a: '哭', aIcon: '😢', b: '笑', bIcon: '😄' },
        { a: '亮', aIcon: '💡', b: '暗', bIcon: '🕯️' },
        { a: '重', aIcon: '🏋️', b: '輕', bIcon: '🎈' },
        { a: '進', aIcon: '➡️', b: '退', bIcon: '⬅️' }
      ];

      const lv = api.level;
      const winThreshold = -150;
      const loseThreshold = 155;
      let ropeOffset = 0; // 負值代表往左（小熊隊拉過來）
      let pullBounce = 0;
      let bearOopsTimer = 0;
      let foxCheerTimer = 0;
      let curQuestion = null;
      let options = [];
      let answeredCount = 0;
      const dustPuffs = [];

      // 將雙向題庫展開
      const allPool = [];
      PAIRS.forEach(p => {
        allPool.push({ ask: p.a, askIcon: p.aIcon, ans: p.b, ansIcon: p.bIcon });
        allPool.push({ ask: p.b, askIcon: p.bIcon, ans: p.a, ansIcon: p.aIcon });
      });

      function spawnFootDust(x, y, dir) {
        for (let i = 0; i < 6; i++) {
          dustPuffs.push({
            x: x + (Math.random() - 0.5) * 35,
            y: y + Math.random() * 6,
            vx: dir * (35 + Math.random() * 45),
            vy: -18 - Math.random() * 24,
            r: 5 + Math.random() * 5,
            life: 0.45,
            maxLife: 0.45
          });
        }
      }

      function nextRound() {
        curQuestion = allPool[Math.floor(Math.random() * allPool.length)];
        const choiceNum = lv <= 3 ? 3 : 4;
        const wrongs = shuffle(
          allPool.filter(x => x.ans !== curQuestion.ans && x.ans !== curQuestion.ask)
        ).slice(0, choiceNum - 1);

        const rawOpts = shuffle([
          { word: curQuestion.ans, icon: curQuestion.ansIcon, ok: true },
          ...wrongs.map(w => ({ word: w.ans, icon: w.ansIcon, ok: false }))
        ]);

        const btnW = choiceNum === 3 ? 185 : 155;
        const gap = 24;
        const startX = (api.W - (choiceNum * btnW + (choiceNum - 1) * gap)) / 2;

        options = rawOpts.map((o, idx) => Object.assign({}, o, {
          x: startX + idx * (btnW + gap),
          y: 368,
          w: btnW,
          h: 92,
          shake: 0
        }));

        api.setScore(`已答對 ${answeredCount} 題`);
        api.setPrompt(`「${curQuestion.ask}」的相反詞是什麼？快幫小熊隊出力！`, true);

        api.clearHotspots();
        options.forEach((opt, idx) => {
          api.addHotspot('tug_opt_' + idx, opt.x, opt.y, opt.w, opt.h, opt.word, () => pickOption(opt), false);
        });
      }

      function pickOption(opt) {
        if (opt.ok) {
          answeredCount++;
          ropeOffset -= (54 - Math.min(14, lv));
          pullBounce = 1;
          bearOopsTimer = 0;
          spawnFootDust(230 + ropeOffset * 0.4, 260, 1);
          api.sfx('correct');
          api.sfx('star');
          api.note(72 + Math.min(10, answeredCount * 2), 0.18, 'triangle');
          triggerJuice(api, { shake: 3.0, hitstop: 0.04, flashColor: '#DCFCE7', flashAlpha: 0.14 });
          api.particles(240, 235, ['#22C55E', '#FACC15', '#38BDF8'], 24);
          api.popupText(opt.x + opt.w / 2, opt.y - 18, `嘿咻！「${curQuestion.ask}↔${opt.word}」！`, '#16A34A');
          api.speak(`嘿咻！答對了，${curQuestion.ask}的相反詞是${opt.word}！`);

          if (ropeOffset <= winThreshold) {
            ropeOffset = winThreshold;
            api.setTimeout(() => api.winLevel(3, answeredCount * 25, '耶！小熊隊贏得森林拔河冠軍囉！'), 520);
          } else {
            api.setTimeout(() => nextRound(), 620);
          }
        } else {
          opt.shake = 1;
          bearOopsTimer = 0.85;
          foxCheerTimer = 0.85;
          ropeOffset = Math.min(loseThreshold - 20, ropeOffset + 22);
          spawnFootDust(560 + ropeOffset * 0.4, 260, -1);
          api.sfx('wrong');
          api.popupText(opt.x + opt.w / 2, opt.y - 18, '狐狸隊拉過去了！再想一想！', '#E11D48');
          api.speak(`哎呀，不是「${opt.word}」喔，想一想跟「${curQuestion.ask}」相反的是哪一個？`);
        }
      }

      api.onUpdate((dt) => {
        if (pullBounce > 0) pullBounce = Math.max(0, pullBounce - dt * 3.2);
        if (bearOopsTimer > 0) bearOopsTimer = Math.max(0, bearOopsTimer - dt);
        if (foxCheerTimer > 0) foxCheerTimer = Math.max(0, foxCheerTimer - dt);
        options.forEach(o => { if (o.shake > 0) o.shake = Math.max(0, o.shake - dt * 3.6); });
        for (let i = dustPuffs.length - 1; i >= 0; i--) {
          const d = dustPuffs[i];
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.r += 10 * dt;
          d.life -= dt;
          if (d.life <= 0) dustPuffs.splice(i, 1);
        }
        // 狐狸隊緩慢施加拉力，保留溫和緊張感但不欺負低年級小朋友
        const foxSpeed = 4.5 + lv * 0.9;
        if (ropeOffset < 95) {
          ropeOffset += foxSpeed * dt;
        }
      });

      nextRound();

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'meadow', elapsed);
        drawAmbientDust(ctx, elapsed, 8, '255,255,255', 60, 290);

        // 森林加油彩色小旗串（左右背景氛圍）
        ctx.save();
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-40, 26); ctx.quadraticCurveTo(90, 56, 182, 32);
        ctx.moveTo(618, 32); ctx.quadraticCurveTo(710, 56, 840, 26);
        ctx.stroke();
        const flagCols = ['#EF4444', '#FACC15', '#38BDF8', '#A855F7', '#34D399'];
        for (let f = 0; f < 5; f++) {
          const lx = 10 + f * 38;
          const ly = 42 + Math.sin(f * 0.7) * 5;
          ctx.fillStyle = flagCols[f % flagCols.length];
          ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 16, ly + 2); ctx.lineTo(lx + 7, ly + 18 + Math.sin(elapsed * 5 + f) * 2); ctx.closePath(); ctx.fill();
          const rx = 640 + f * 38;
          ctx.fillStyle = flagCols[(f + 2) % flagCols.length];
          ctx.beginPath(); ctx.moveTo(rx, ly); ctx.lineTo(rx + 16, ly - 2); ctx.lineTo(rx + 9, ly + 18 + Math.sin(elapsed * 5 + f) * 2); ctx.closePath(); ctx.fill();
        }
        ctx.restore();

        // 上方立體題目橫幅
        drawGlossyPanel(ctx, api, 185, 16, 430, 88, 24, '#FFFFFF', '#FFFBEB', '#F59E0B', 5);
        api.draw.emoji(ctx, curQuestion.askIcon, 245, 60 + Math.sin(elapsed * 3.5) * 3, 48);
        drawFitText(ctx, api, `「${curQuestion.ask}」的相反詞是 ？`, 436, 60, 310, 30, 20, '#1E293B');

        // 拔河賽道勝利線與中心線
        const centerX = 400;
        const winLineX = centerX + winThreshold;
        ctx.save();
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#16A34A';
        ctx.beginPath(); ctx.moveTo(winLineX, 145); ctx.lineTo(winLineX, 315); ctx.stroke();
        ctx.strokeStyle = '#94A3B8';
        ctx.beginPath(); ctx.moveTo(centerX, 165); ctx.lineTo(centerX, 305); ctx.stroke();
        ctx.restore();
        api.draw.text(ctx, '🚩 小熊勝利線', winLineX, 132, 17, '#15803D', 'center', '#FFFFFF', 4);

        const ropeCenterX = centerX + ropeOffset;
        const sway = Math.sin(elapsed * 7.5) * 3;

        // 腳底用力蹬地揚起的白色小塵土
        dustPuffs.forEach(d => {
          const a = Math.max(0, d.life / d.maxLife);
          ctx.save();
          ctx.globalAlpha = a * 0.72;
          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath();
          ctx.arc(d.x, d.y, Math.max(2, d.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 繪製拔河小熊隊（待機蓄力呼吸＋答對齊力後仰發光＋答錯溫柔搖頭鼓勵）
        function drawTugBear(x, y, idx) {
          const breath = Math.sin(elapsed * 4.5 + idx) * 0.03;
          const oopsShake = bearOopsTimer > 0 ? Math.sin(elapsed * 32 + idx) * 4 : 0;
          ctx.save();
          ctx.translate(x + oopsShake, y);
          ctx.scale(1 - breath * 0.5, 1 + breath);
          ctx.rotate(-0.14 - pullBounce * 0.14);
          // 腳底陰影
          ctx.fillStyle = 'rgba(0,0,0,0.14)';
          ctx.beginPath();
          ctx.ellipse(0, 36, 22, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          // 答對力量金光
          if (pullBounce > 0.25) {
            ctx.fillStyle = `rgba(250,204,21,${(pullBounce * 0.45).toFixed(2)})`;
            ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
          }
          // 圓滾滾身體與小腳
          api.draw.roundRect(ctx, -18, 6, 36, 30, 14, '#B45309', '#78350F', 2.5);
          api.draw.roundRect(ctx, -11, 12, 22, 18, 10, '#FDE68A');
          // 圓耳朵
          ctx.fillStyle = '#92400E';
          ctx.beginPath();
          ctx.arc(-16, -21, 8, 0, Math.PI * 2);
          ctx.arc(16, -21, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FDE68A';
          ctx.beginPath();
          ctx.arc(-16, -21, 4, 0, Math.PI * 2);
          ctx.arc(16, -21, 4, 0, Math.PI * 2);
          ctx.fill();
          // 熊熊大圓頭
          ctx.fillStyle = '#B45309';
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, -8, 21, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // 必勝紅頭帶
          api.draw.roundRect(ctx, -20, -21, 40, 7, 3.5, '#EF4444', '#FFFFFF', 1.5);
          const bMood = pullBounce > 0.2 ? 'excited' : (bearOopsTimer > 0 ? 'surprised' : (idx === 0 ? 'wink' : 'happy'));
          api.draw.cuteFace(ctx, 0, -5, 18, bMood);
          // 可愛加油小汗珠
          if (bearOopsTimer > 0 && idx === 0) {
            ctx.fillStyle = '#38BDF8';
            ctx.beginPath();
            ctx.moveTo(19, -18); ctx.quadraticCurveTo(24, -10, 19, -7); ctx.quadraticCurveTo(14, -10, 19, -18);
            ctx.fill();
          }
          // 粉嫩口鼻區
          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath();
          ctx.ellipse(0, -2, 6.5, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#451A03';
          ctx.beginPath();
          ctx.arc(0, -3.5, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 繪製拔河小狐狸隊（待機蓄力呼吸＋蓬鬆擺尾＋對戰表情）
        function drawTugFox(x, y, idx) {
          const breath = Math.sin(elapsed * 4.5 + idx + 1.5) * 0.03;
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(1 - breath * 0.5, 1 + breath);
          ctx.rotate(0.14 + (foxCheerTimer > 0 ? 0.1 : 0) - pullBounce * 0.08);
          // 腳底陰影
          ctx.fillStyle = 'rgba(0,0,0,0.14)';
          ctx.beginPath();
          ctx.ellipse(0, 36, 22, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          // 蓬鬆搖擺大尾巴
          const tailWag = Math.sin(elapsed * 8 + idx) * 0.18;
          ctx.save();
          ctx.rotate(tailWag);
          ctx.fillStyle = '#EA580C';
          ctx.strokeStyle = '#9A3412';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(20, 18, 15, 8, -0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(29, 13, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          // 身體
          api.draw.roundRect(ctx, -17, 6, 34, 29, 13, '#F97316', '#9A3412', 2.5);
          api.draw.roundRect(ctx, -10, 11, 20, 18, 9, '#FFF7ED');
          // 狐狸尖耳朵
          ctx.fillStyle = '#EA580C';
          ctx.beginPath();
          ctx.moveTo(-19, -12); ctx.lineTo(-15, -31); ctx.lineTo(-4, -18); ctx.closePath();
          ctx.moveTo(19, -12); ctx.lineTo(15, -31); ctx.lineTo(4, -18); ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // 狐狸圓潤臉龐與雙頰白毛
          ctx.fillStyle = '#F97316';
          ctx.beginPath();
          ctx.arc(0, -8, 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.ellipse(-10, -2, 8, 6, 0.2, 0, Math.PI * 2);
          ctx.ellipse(10, -2, 8, 6, -0.2, 0, Math.PI * 2);
          ctx.fill();
          // 活力藍頭帶
          api.draw.roundRect(ctx, -19, -20, 38, 6.5, 3, '#2563EB', '#FFFFFF', 1.5);
          const fMood = pullBounce > 0.2 ? 'surprised' : (foxCheerTimer > 0 ? 'excited' : 'happy');
          api.draw.cuteFace(ctx, 0, -5, 17, fMood);
          ctx.restore();
        }

        // 先畫兩隊角色上半身，再畫唯一一層立體粗麻繩與抓繩小手，圖層立體自然！
        const bearXs = [];
        const foxXs = [];
        for (let i = 0; i < 3; i++) {
          const bx = Math.max(48, ropeCenterX - 92 - i * 58) - pullBounce * 12;
          bearXs.push(bx);
          drawTugBear(bx, 224 + (i % 2) * 4 + sway, i);
        }
        for (let i = 0; i < 3; i++) {
          const fx = Math.min(752, ropeCenterX + 92 + i * 58) - pullBounce * 6;
          foxXs.push(fx);
          drawTugFox(fx, 224 + (i % 2) * 4 - sway, i);
        }

        // 立體絞紋拔河大麻繩
        ctx.save();
        ctx.strokeStyle = 'rgba(0,0,0,0.16)';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(42, 252); ctx.lineTo(758, 252); ctx.stroke();
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 13;
        ctx.beginPath(); ctx.moveTo(42, 248); ctx.lineTo(758, 248); ctx.stroke();
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 9]);
        ctx.stroke();
        ctx.restore();

        // 兩隊緊握麻繩的小圓手
        bearXs.forEach(bx => api.draw.glossyBall(ctx, bx + 10, 248, 7.5, '#D97706', '#78350F'));
        foxXs.forEach(fx => api.draw.glossyBall(ctx, fx - 10, 248, 7.5, '#FB923C', '#9A3412'));

        // 手繪中央立體麻繩圓結與飄揚勝利紅絲帶蝴蝶結
        ctx.save();
        ctx.translate(ropeCenterX, 248);
        const ribbonWave = Math.sin(elapsed * 9) * 3;
        ctx.fillStyle = '#EF4444';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-4, 6); ctx.lineTo(-16 + ribbonWave, 30); ctx.lineTo(-5 + ribbonWave * 0.5, 26); ctx.lineTo(0, 10); ctx.closePath();
        ctx.moveTo(4, 6); ctx.lineTo(16 + ribbonWave, 30); ctx.lineTo(5 + ribbonWave * 0.5, 26); ctx.lineTo(0, 10); ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(-13, -4, 12, 8, -0.25, 0, Math.PI * 2);
        ctx.ellipse(13, -4, 12, 8, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        api.draw.glossyBall(ctx, 0, 0, 11, '#F59E0B', '#FFFFFF');
        ctx.restore();

        // 下方相反詞高光果凍按鈕（hover浮起＋答錯輕晃＋低年級附圖示）
        options.forEach(opt => {
          const hover = api.pointer.x >= opt.x && api.pointer.x <= opt.x + opt.w &&
                        api.pointer.y >= opt.y && api.pointer.y <= opt.y + opt.h;
          const dy = hover ? -4 : 0;
          const shX = opt.shake > 0 ? Math.sin(opt.shake * Math.PI * 5) * 7 : 0;
          ctx.save();
          ctx.translate(shX, dy);
          drawGlossyPanel(ctx, api, opt.x, opt.y, opt.w, opt.h, 22, '#FFFFFF', hover ? '#EFF6FF' : '#F8FAFC', hover ? '#2563EB' : '#3B82F6', 4);
          if (lv <= 6) {
            api.draw.emoji(ctx, opt.icon, opt.x + 42, opt.y + opt.h / 2, 40);
            drawFitText(ctx, api, opt.word, opt.x + opt.w * 0.66, opt.y + opt.h / 2 + 2, opt.w * 0.52, 36, 22, '#1E293B');
          } else {
            drawFitText(ctx, api, opt.word, opt.x + opt.w / 2, opt.y + opt.h / 2 + 2, opt.w - 24, 38, 22, '#1E293B');
          }
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 046 趣味成語故事館（動態劇場聚光燈＋狀元小書僮互動＋微風搖曳發光宮燈）
  // ===========================================================================
  registerGame({
    id: 'g046',
    num: 46,
    title: '趣味成語故事館',
    category: 'language',
    ages: ['9-10', '11-12'],
    ageLabel: '國小 3–6年級',
    sourceTag: '國小語文精華',
    icon: '🐉',
    bgmTrack: 7,
    rulesText: '看舞台上的可愛情境插圖、聽白話成語故事，選出缺漏的關鍵國字完成成語！',
    setup(api) {
      // 精選 16 個國小必學趣味動物與生活成語（100% 臺灣教育部標準正體字與零破圖圖示）
      const IDIOMS = [
        { text: '井底之蛙', icons: ['🕳️', '🐸', '🌌'], blank: 3, choices: ['蛙', '魚', '龜', '鳥'], meaning: '青蛙住在窄窄的水井裡，以為天空只有井口那麼大，比喻見識很少。' },
        { text: '守株待兔', icons: ['🌳', '🐰', '😴'], blank: 3, choices: ['兔', '羊', '鹿', '貓'], meaning: '農夫坐在樹樁旁邊傻傻等兔子自己撞上來，比喻只想靠運氣卻不肯努力。' },
        { text: '畫蛇添足', icons: ['🐍', '🎨', '👣'], blank: 1, choices: ['蛇', '龍', '蟲', '魚'], meaning: '畫好了蛇卻多畫了四隻腳，比喻做了多餘的事反而把事情弄糟。' },
        { text: '對牛彈琴', icons: ['🐮', '🎵', '🎹'], blank: 1, choices: ['牛', '馬', '豬', '羊'], meaning: '對著乳牛彈奏好聽的音樂牠卻聽不懂，比喻說話不看對象。' },
        { text: '狐假虎威', icons: ['🦊', '🐯', '👑'], blank: 2, choices: ['虎', '獅', '豹', '狼'], meaning: '狐狸走在老虎前面，借著老虎的威風嚇跑百獸，比喻借別人的權勢欺負人。' },
        { text: '一石二鳥', icons: ['STONE', '🐦', '🐦'], blank: 3, choices: ['鳥', '雞', '鴨', '鵝'], meaning: '丟出一顆石頭就達成兩個目標，比喻做一件事同時得到兩種好處。' },
        { text: '馬到成功', icons: ['🐎', '🏁', '🏆'], blank: 0, choices: ['馬', '車', '人', '船'], meaning: '駿馬一奔馳到場就贏得勝利，用來祝福事情一開始就順利成功。' },
        { text: '魚躍龍門', icons: ['🐟', '🌊', '🐉'], blank: 2, choices: ['龍', '水', '大', '金'], meaning: '鯉魚奮力跳過龍門化為神龍，比喻努力奮鬥後大大進步、大放異彩。' },
        { text: '百發百中', icons: ['🏹', '🎯', '💯'], blank: 1, choices: ['發', '次', '射', '回'], meaning: '每次射箭都精準命中紅心，形容技術非常高超、十分準確。' },
        { text: '七上八下', icons: ['💓', '⬆️', '⬇️'], blank: 0, choices: ['七', '五', '三', '九'], meaning: '心裡像有水桶上上下下一樣，形容心情非常緊張不安。' },
        { text: '亡羊補牢', icons: ['🐑', '🚧', '🔨'], blank: 1, choices: ['羊', '牛', '馬', '狗'], meaning: '小羊跑掉了趕快把羊圈修補好，比喻做錯事及時補救還來得及。' },
        { text: '盲人摸象', icons: ['🙈', '🐘', '✋'], blank: 3, choices: ['象', '熊', '牛', '虎'], meaning: '只摸到大象的一部分就以為是全部，比喻看事情不夠全面。' },
        { text: '雞飛狗跳', icons: ['🐔', '💨', '🐶'], blank: 0, choices: ['雞', '鳥', '鴨', '鵝'], meaning: '雞嚇得亂飛、狗急得亂跳，形容場面非常混亂熱鬧。' },
        { text: '如魚得水', icons: ['🐟', '💧', '😊'], blank: 1, choices: ['魚', '蝦', '蛙', '龍'], meaning: '就像小魚回到了水裡一樣自在快樂，形容待在非常適合自己的環境。' },
        { text: '鶴立雞群', icons: ['🦢', '🐔', '🐔'], blank: 0, choices: ['鶴', '鳥', '鷹', '雁'], meaning: '修長高雅的仙鶴站在雞群中特別顯眼，比喻人的才能或表現非常出眾。' },
        { text: '一鳴驚人', icons: ['🐦', '🔊', '😲'], blank: 1, choices: ['鳴', '叫', '飛', '唱'], meaning: '平時安靜的小鳥一叫就讓大家大吃一驚，比喻一表現就非常傑出。' }
      ];

      const lv = api.level;
      const totalRounds = 4 + Math.min(3, Math.floor(lv / 3));
      const deck = shuffle(IDIOMS);
      let round = 0;
      let cur = null;
      let blankIdx = 0;
      let lanterns = [];
      let solved = false;
      let solveAnim = 0;
      let scholarMood = 'happy';
      let scholarTimer = 0;
      let scholarJump = 0;
      let scholarShake = 0;

      // 自繪可愛立體圓石（取代易破圖字元）
      function drawCuteStone(ctx, x, y, r) {
        ctx.save();
        ctx.translate(x, y);
        ctx.beginPath();
        ctx.moveTo(-r * 0.85, r * 0.35);
        ctx.quadraticCurveTo(-r * 0.9, -r * 0.5, -r * 0.15, -r * 0.72);
        ctx.quadraticCurveTo(r * 0.55, -r * 0.8, r * 0.85, -r * 0.1);
        ctx.quadraticCurveTo(r * 0.9, r * 0.6, r * 0.2, r * 0.72);
        ctx.quadraticCurveTo(-r * 0.65, r * 0.75, -r * 0.85, r * 0.35);
        ctx.closePath();
        const sg = ctx.createLinearGradient(-r, -r, r, r);
        sg.addColorStop(0, '#CBD5E1');
        sg.addColorStop(0.55, '#64748B');
        sg.addColorStop(1, '#475569');
        ctx.fillStyle = sg;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#334155';
        ctx.stroke();
        api.draw.cuteFace(ctx, 0, 2, r * 0.62, 'happy');
        ctx.restore();
      }

      function nextIdiom() {
        solved = false;
        solveAnim = 0;
        scholarMood = 'happy';
        cur = deck[round % deck.length];
        blankIdx = cur.blank;
        const ansChar = cur.text[blankIdx];
        const opts = shuffle(cur.choices);
        const startX = 115;
        const gap = 152;

        lanterns = opts.map((ch, idx) => ({
          char: ch,
          ok: ch === ansChar,
          x: startX + idx * gap,
          y: 380,
          w: 118,
          h: 84,
          shake: 0,
          phase: idx * 1.4
        }));

        api.setScore(round, `學會 ${totalRounds} 句成語`);
        api.setPrompt(`故事提示：${cur.meaning}`, true);

        api.clearHotspots();
        api.addHotspot('story_stage', 95, 42, 610, 174, cur.meaning, () => {
          api.sfx('click');
          scholarJump = 0.6;
          api.speak(cur.meaning);
        }, false);

        lanterns.forEach((lt, idx) => {
          api.addHotspot('lt_' + idx, lt.x, lt.y, lt.w, lt.h, `國字「${lt.char}」`, () => pickChar(lt), false);
        });
      }

      function pickChar(lt) {
        if (solved) return;
        if (lt.ok) {
          solved = true;
          solveAnim = 1;
          scholarMood = 'excited';
          scholarTimer = 1.6;
          scholarJump = 1;
          round++;
          api.sfx('correct');
          api.sfx('star');
          // 東方五聲音階喜慶琶音
          api.note(72, 0.14, 'triangle');
          api.setTimeout(() => api.note(76, 0.14, 'triangle'), 90);
          api.setTimeout(() => api.note(79, 0.22, 'triangle'), 180);
          triggerJuice(api, { shake: 2.6, hitstop: 0.04, flashColor: '#FEF08A', flashAlpha: 0.18 });
          api.particles(400, 275, ['#FACC15', '#EF4444', '#F97316', '#FFFFFF'], 34);
          api.popupText(400, 225, `🎉 ${cur.text}！`, '#B45309');
          api.speak(`答對囉！「${cur.text}」！${cur.meaning}`);
          api.setScore(round, `學會 ${totalRounds} 句成語`);

          api.setTimeout(() => {
            if (round >= totalRounds) {
              api.winLevel(3, round * 30, '太厲害了！你已經成為小小成語故事王囉！');
            } else {
              nextIdiom();
            }
          }, 1650);
        } else {
          lt.shake = 1;
          scholarMood = 'oops';
          scholarTimer = 0.9;
          scholarShake = 1;
          api.sfx('wrong');
          api.popupText(lt.x + lt.w / 2, lt.y - 16, `不是「${lt.char}」喔，聽聽看故事提示！`, '#E11D48');
          api.speak(`放「${lt.char}」不太對喔，再聽一次故事：${cur.meaning}`);
        }
      }

      api.onUpdate((dt) => {
        if (solveAnim > 0) solveAnim = Math.max(0, solveAnim - dt * 1.3);
        if (scholarTimer > 0) {
          scholarTimer -= dt;
          if (scholarTimer <= 0 && !solved) scholarMood = 'happy';
        }
        if (scholarJump > 0) scholarJump = Math.max(0, scholarJump - dt * 3.2);
        if (scholarShake > 0) scholarShake = Math.max(0, scholarShake - dt * 3.5);
        lanterns.forEach(lt => { if (lt.shake > 0) lt.shake = Math.max(0, lt.shake - dt * 3.6); });
      });

      nextIdiom();

      api.onRender((ctx, elapsed) => {
        // 紅絲絨劇場漸層背景（涵蓋全幅 16:9 延伸區）
        const g = ctx.createLinearGradient(0, 0, 0, api.H);
        g.addColorStop(0, '#7F1D1D');
        g.addColorStop(0.55, '#991B1B');
        g.addColorStop(1, '#450A0A');
        ctx.fillStyle = g;
        ctx.fillRect(-60, 0, api.W + 120, api.H);

        // 左右動態緩慢掃射的金色劇場聚光燈光柱
        ctx.save();
        const beamSway = Math.sin(elapsed * 0.9) * 35;
        const beamGrad = ctx.createLinearGradient(0, 0, 0, api.H);
        beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
        beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(150, 0); ctx.lineTo(220, 0); ctx.lineTo(440 + beamSway, api.H); ctx.lineTo(260 + beamSway, api.H);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(580, 0); ctx.lineTo(650, 0); ctx.lineTo(540 - beamSway, api.H); ctx.lineTo(360 - beamSway, api.H);
        ctx.closePath(); ctx.fill();

        const spot = ctx.createRadialGradient(400, 120, 20, 400, 160, 340);
        spot.addColorStop(0, 'rgba(254, 240, 138, 0.24)');
        spot.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = spot;
        ctx.fillRect(-60, 0, api.W + 120, api.H);
        ctx.restore();
        drawAmbientDust(ctx, elapsed, 10, '254,240,138', 35, 380);

        // 左右兩側立體紅絲絨垂墜布幕與金色束帶
        ctx.fillStyle = '#B91C1C';
        ctx.beginPath();
        ctx.moveTo(-60, 0); ctx.lineTo(84, 0);
        ctx.quadraticCurveTo(42, 160, 68, 348);
        ctx.lineTo(-60, 348);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(api.W + 60, 0); ctx.lineTo(api.W - 84, 0);
        ctx.quadraticCurveTo(api.W - 42, 160, api.W - 68, 348);
        ctx.lineTo(api.W + 60, 348);
        ctx.closePath();
        ctx.fill();
        api.draw.roundRect(ctx, 18, 178, 42, 12, 6, '#FACC15', '#B45309', 2);
        api.draw.roundRect(ctx, api.W - 60, 178, 42, 12, 6, '#FACC15', '#B45309', 2);

        // 金色劇場窗簾拱頂裝飾
        for (let i = -1; i < 9; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#DC2626' : '#B91C1C';
          ctx.beginPath();
          ctx.arc(50 + i * 100, 8, 56, 0, Math.PI);
          ctx.fill();
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        // 中央立體故事舞台畫框
        drawGlossyPanel(ctx, api, 95, 42, 610, 174, 24, '#FFFDF5', '#FEF3C7', '#FACC15', 5);
        api.draw.roundRect(ctx, 108, 198, 584, 12, 6, '#FDE68A');

        // 舞台左方可愛「狀元小書僮助教」（待機呼吸搖頭＋官帽雙翅抖動＋答對跳躍＋答錯搖頭）
        const sJump = scholarJump > 0 ? -Math.sin(scholarJump * Math.PI) * 14 : 0;
        const sShake = scholarShake > 0 ? Math.sin(scholarShake * Math.PI * 5) * 6 : 0;
        const sBreath = Math.sin(elapsed * 4.2) * 0.035;
        const sBlink = (elapsed % 3.7) < 0.14;
        ctx.save();
        ctx.translate(152 + sShake, 102 + sJump);
        ctx.scale(1 - sBreath * 0.5, 1 + sBreath);
        if (solved) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.38)';
          ctx.beginPath(); ctx.arc(0, -4, 34, 0, Math.PI * 2); ctx.fill();
        }
        // 狀元紅官帽與抖動雙翅
        const wingBounce = Math.sin(elapsed * (solved ? 16 : 5)) * 2.5;
        api.draw.roundRect(ctx, -28, -22 + wingBounce, 56, 6, 3, '#DC2626', '#FACC15', 1.5);
        api.draw.roundRect(ctx, -14, -30, 28, 15, 7, '#DC2626', '#FACC15', 2);
        // 小書僮圓臉與服裝領
        api.draw.roundRect(ctx, -14, 9, 28, 14, 7, '#DC2626', '#FACC15', 1.5);
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.arc(0, -6, 17, 0, Math.PI * 2);
        ctx.fill();
        const smood = scholarMood === 'excited' ? 'excited' : (scholarMood === 'oops' ? 'surprised' : (sBlink ? 'wink' : 'happy'));
        api.draw.cuteFace(ctx, 0, -4, 15, smood);
        ctx.restore();

        // 逐一繪製舞台情境主角圖示（大而鮮明、律動活潑）
        cur.icons.forEach((ic, idx) => {
          const ix = 310 + idx * 96;
          const iy = 96 + Math.sin(elapsed * 2.8 + idx * 1.1) * 5;
          api.draw.roundRect(ctx, ix - 36, iy - 34, 72, 68, 18, '#FEF3C7', '#FCD34D', 2.5);
          if (ic === 'STONE') {
            drawCuteStone(ctx, ix, iy + 2, 26);
          } else {
            api.draw.emoji(ctx, ic, ix, iy + 2, 48);
          }
        });

        // 雙行防爆框顯示白話解釋（絕不貼邊或超出舞台框）
        const m = cur.meaning;
        const mid = m.indexOf('，') > 0 ? m.indexOf('，') + 1 : Math.ceil(m.length / 2);
        drawFitText(ctx, api, m.slice(0, mid), 400, 156, 560, 18, 13, '#78350F');
        drawFitText(ctx, api, m.slice(mid), 400, 182, 560, 18, 13, '#78350F');

        // 四字成語卷軸字格（答對時逐字波浪彈跳發光）
        for (let i = 0; i < 4; i++) {
          const bx = 185 + i * 112;
          const by = 236;
          const isBlank = i === blankIdx && !solved;
          const waveY = solved ? -Math.abs(Math.sin(elapsed * 8 - i * 0.7)) * 8 : 0;
          const pulse = isBlank ? 1 + Math.sin(elapsed * 5.5) * 0.04 : 1;
          ctx.save();
          ctx.translate(bx + 48, by + 48 + waveY);
          ctx.scale(pulse, pulse);
          api.draw.roundRect(
            ctx,
            -48,
            -48,
            96,
            96,
            18,
            solved ? '#FEF08A' : (isBlank ? '#FEE2E2' : '#FFFFFF'),
            solved ? '#F59E0B' : (isBlank ? '#EF4444' : '#D97706'),
            4
          );
          api.draw.text(
            ctx,
            isBlank ? '？' : cur.text[i],
            0,
            2,
            46,
            isBlank ? '#EF4444' : '#1E293B'
          );
          ctx.restore();
        }

        // 下方四盞喜慶宮燈國字選項（微風輕擺＋暖燈內光暈＋hover金光＋答錯輕晃）
        lanterns.forEach(lt => {
          const cx = lt.x + lt.w / 2;
          const cy = lt.y + lt.h / 2;
          const hover = api.pointer.x >= lt.x && api.pointer.x <= lt.x + lt.w &&
                        api.pointer.y >= lt.y && api.pointer.y <= lt.y + lt.h;
          const swayAngle = Math.sin(elapsed * 2.2 + lt.phase) * 0.04;
          const shX = lt.shake > 0 ? Math.sin(lt.shake * Math.PI * 5) * 7 : 0;
          const sc = hover ? 1.06 : 1;

          ctx.save();
          ctx.translate(cx + shX, cy + (hover ? -4 : 0));
          ctx.rotate(swayAngle);
          ctx.scale(sc, sc);

          // 暖燈柔和光暈
          const glow = ctx.createRadialGradient(0, 0, 12, 0, 0, 74);
          glow.addColorStop(0, hover ? 'rgba(254, 240, 138, 0.45)' : 'rgba(251, 191, 36, 0.24)');
          glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath(); ctx.arc(0, 0, 74, 0, Math.PI * 2); ctx.fill();

          // 底部流蘇穗子
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-8, lt.h / 2); ctx.lineTo(-10, lt.h / 2 + 12);
          ctx.moveTo(0, lt.h / 2); ctx.lineTo(0, lt.h / 2 + 14);
          ctx.moveTo(8, lt.h / 2); ctx.lineTo(10, lt.h / 2 + 12);
          ctx.stroke();

          api.draw.roundRect(ctx, -lt.w / 2, -lt.h / 2 + 5, lt.w, lt.h, 28, 'rgba(0,0,0,0.28)');
          const lg = ctx.createLinearGradient(0, -lt.h / 2, 0, lt.h / 2);
          lg.addColorStop(0, hover ? '#FDE047' : '#FBBF24');
          lg.addColorStop(0.5, '#F59E0B');
          lg.addColorStop(1, '#EA580C');
          api.draw.roundRect(ctx, -lt.w / 2, -lt.h / 2, lt.w, lt.h, 28, lg, hover ? '#FFFFFF' : '#FEF08A', 4);
          // 燈籠高光與上下金蓋
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          api.draw.roundRect(ctx, -lt.w / 2 + 12, -lt.h / 2 + 7, lt.w - 24, 16, 8, 'rgba(255,255,255,0.28)');
          api.draw.roundRect(ctx, -28, -lt.h / 2 - 6, 56, 9, 4, '#B45309', '#FDE047', 2);
          api.draw.roundRect(ctx, -26, lt.h / 2 - 4, 52, 8, 4, '#B45309', '#FDE047', 2);
          api.draw.text(ctx, lt.char, 0, 2, 38, '#FFFFFF', 'center', '#78350F', 4);
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 047 部首合體魔法鍋（呼吸魔法釜鍋＋六芒星魔法光陣＋答對光柱與答錯小雲煙）
  // ===========================================================================
  registerGame({
    id: 'g047',
    num: 47,
    title: '部首合體魔法鍋',
    category: 'language',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: '識字造詞神器',
    icon: '🍲',
    bgmTrack: 2,
    rulesText: '聽語音造詞提示，挑選正確的偏旁部首積木放進魔法鍋，合成正體國字！',
    setup(api) {
      const FORMULAS = [
        { left: '木', leftSpeak: '木部', right: '木', rightSpeak: '木字', result: '林', phrase: '樹【林】', emoji: '🌲', hint: '樹「林」裡的林，兩棵樹木排在一起變成林！' },
        { left: '日', leftSpeak: '日部，太陽', right: '月', rightSpeak: '月字，月亮', result: '明', phrase: '光【明】', emoji: '🌅', hint: '光「明」的明，太陽「日」加上月亮「月」就是明！' },
        { left: '女', leftSpeak: '女部', right: '子', rightSpeak: '子字', result: '好', phrase: '友【好】', emoji: '👍', hint: '友「好」的好，「女」生跟孩「子」在一起就是好！' },
        { left: '亻(人)', leftSpeak: '人部，單人旁', right: '木', rightSpeak: '木字，大樹', result: '休', phrase: '【休】息', emoji: '🌳', hint: '「休」息的休，「人」靠在「木」頭大樹旁休息！' },
        { left: '田', leftSpeak: '田部，農田', right: '力', rightSpeak: '力部，力氣', result: '男', phrase: '【男】生', emoji: '💪', hint: '「男」生的男，在農「田」裡出「力」耕作！' },
        { left: '口', leftSpeak: '口部，嘴巴', right: '鳥', rightSpeak: '鳥字，小鳥', result: '鳴', phrase: '鳥【鳴】', emoji: '🐦', hint: '小鳥「鳴」叫的鳴，小鳥張開「口」唱歌！' },
        { left: '日', leftSpeak: '日部，太陽', right: '青', rightSpeak: '青字', result: '晴', phrase: '【晴】朗', emoji: '☀️', hint: '天氣很「晴」朗的晴，有太陽出來要選「日」加「青」！' },
        { left: '氵(水)', leftSpeak: '水部，三點水', right: '青', rightSpeak: '青字', result: '清', phrase: '【清】澈', emoji: '💧', hint: '河水很「清」澈的清，跟乾淨的水有關要選三點「水」！' },
        { left: '言', leftSpeak: '言部，說話', right: '青', rightSpeak: '青字', result: '請', phrase: '【請】問', emoji: '🗣️', hint: '有禮貌「請」問的請，說話有禮貌要選「言」部！' },
        { left: '忄(心)', leftSpeak: '心部，豎心旁', right: '青', rightSpeak: '青字', result: '情', phrase: '心【情】', emoji: '💖', hint: '心「情」快樂的情，心裡的感覺要選豎「心」旁！' },
        { left: '目', leftSpeak: '目部，眼睛', right: '青', rightSpeak: '青字', result: '睛', phrase: '眼【睛】', emoji: '👀', hint: '大眼「睛」的睛，跟眼睛有關要選「目」部！' },
        { left: '魚', leftSpeak: '魚部', right: '羊', rightSpeak: '羊字', result: '鮮', phrase: '新【鮮】', emoji: '🍲', hint: '味道新「鮮」的鮮，「魚」加上「羊」變成鮮！' },
        { left: '扌(手)', leftSpeak: '手部，提手旁', right: '包', rightSpeak: '包字', result: '抱', phrase: '擁【抱】', emoji: '🤗', hint: '溫暖擁「抱」的抱，張開雙手擁抱要選提「手」旁！' },
        { left: '足', leftSpeak: '足部，雙腳', right: '包', rightSpeak: '包字', result: '跑', phrase: '賽【跑】', emoji: '🏃', hint: '用力賽「跑」的跑，邁開雙腳奔跑要選「足」字旁！' }
      ];

      const DISTRACT_RADICALS = [
        { label: '日', speak: '日部，太陽' },
        { label: '氵(水)', speak: '水部，三點水' },
        { label: '言', speak: '言部，說話' },
        { label: '忄(心)', speak: '心部，豎心旁' },
        { label: '目', speak: '目部，眼睛' },
        { label: '口', speak: '口部，嘴巴' },
        { label: '木', speak: '木部，樹木' },
        { label: '扌(手)', speak: '手部，提手旁' },
        { label: '足', speak: '足部，雙腳' },
        { label: '火', speak: '火部，火焰' }
      ];

      const lv = api.level;
      const totalRounds = 4 + Math.min(3, Math.floor(lv / 3));
      const deck = shuffle(FORMULAS);
      let round = 0;
      let cur = null;
      let blocks = [];
      let mergedShow = false;
      let potJump = 0;
      let potShake = 0;
      let potOopsTimer = 0;
      const oopsClouds = [];

      function setupRound() {
        mergedShow = false;
        potJump = 0;
        potShake = 0;
        potOopsTimer = 0;
        cur = deck[round % deck.length];

        const pool = DISTRACT_RADICALS.filter(r => r.label !== cur.left);
        const rawChoices = shuffle([
          { label: cur.left, speak: cur.leftSpeak, ok: true },
          ...shuffle(pool).slice(0, lv <= 3 ? 3 : 4).map(r => ({ label: r.label, speak: r.speak, ok: false }))
        ]);

        const btnW = rawChoices.length === 4 ? 148 : 126;
        const gap = 16;
        const startX = (api.W - (rawChoices.length * btnW + (rawChoices.length - 1) * gap)) / 2;

        blocks = rawChoices.map((b, i) => Object.assign({}, b, {
          x: startX + i * (btnW + gap),
          y: 382,
          w: btnW,
          h: 82,
          shake: 0
        }));

        api.setScore(round, `合成 ${totalRounds} 個字`);
        api.setPrompt(`${cur.hint}`, true);

        api.clearHotspots();
        api.addHotspot('pot_hint', 175, 42, 450, 74, cur.hint, () => {
          api.sfx('click');
          api.speak(cur.hint);
        }, false);
        blocks.forEach((b, idx) => {
          api.addHotspot('rad_' + idx, b.x, b.y, b.w, b.h, b.speak, () => chooseRadical(b), false);
        });
      }

      function chooseRadical(b) {
        if (mergedShow) return;
        if (b.ok) {
          mergedShow = true;
          potJump = 1;
          round++;
          api.sfx('pop');
          api.sfx('magic');
          api.sfx('star');
          api.note(72, 0.14, 'triangle');
          api.setTimeout(() => api.note(76, 0.14, 'triangle'), 90);
          api.setTimeout(() => api.note(84, 0.24, 'triangle'), 180);
          triggerJuice(api, { shake: 3.2, hitstop: 0.05, flashColor: '#E9D5FF', flashAlpha: 0.22 });
          api.particles(400, 210, ['#A855F7', '#FACC15', '#34D399', '#38BDF8'], 36);
          api.popupText(400, 145, `${cur.left} ＋ ${cur.right} ＝ ${cur.result}！`, '#7E22CE');
          const cleanPhrase = cur.phrase.replace(/[【】]/g, '');
          api.speak(`合體成功！${cur.leftSpeak}加${cur.rightSpeak}，變成「${cleanPhrase}」的「${cur.result}」！`);
          api.setScore(round, `合成 ${totalRounds} 個字`);

          api.setTimeout(() => {
            if (round >= totalRounds) {
              api.winLevel(3, round * 30, '哇！你已經精通偏旁部首合字魔法囉！');
            } else {
              setupRound();
            }
          }, 1600);
        } else {
          b.shake = 1;
          potShake = 1;
          potOopsTimer = 0.9;
          for (let c = 0; c < 4; c++) {
            oopsClouds.push({
              x: 375 + c * 18,
              y: 174,
              r: 12 + Math.random() * 6,
              vy: -38 - Math.random() * 14,
              life: 0.75,
              maxLife: 0.75
            });
          }
          api.sfx('wrong');
          api.popupText(b.x + b.w / 2, b.y - 18, `不是「${b.label}」喔！`, '#E11D48');
          api.speak(`放「${b.speak}」合不起來喔，${cur.hint}`);
        }
      }

      api.onUpdate((dt) => {
        if (potJump > 0) potJump = Math.max(0, potJump - dt * 2.8);
        if (potShake > 0) potShake = Math.max(0, potShake - dt * 3.4);
        if (potOopsTimer > 0) potOopsTimer = Math.max(0, potOopsTimer - dt);
        blocks.forEach(b => { if (b.shake > 0) b.shake = Math.max(0, b.shake - dt * 3.6); });
        for (let i = oopsClouds.length - 1; i >= 0; i--) {
          const oc = oopsClouds[i];
          oc.y += oc.vy * dt;
          oc.r += 10 * dt;
          oc.life -= dt;
          if (oc.life <= 0) oopsClouds.splice(i, 1);
        }
      });

      setupRound();

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'space', elapsed);
        drawAmbientDust(ctx, elapsed, 12, '216,180,254', 30, 380);

        // 釜鍋後方旋轉魔法光陣
        ctx.save();
        ctx.translate(400, 245);
        ctx.rotate(elapsed * (mergedShow ? 1.8 : 0.45));
        ctx.strokeStyle = mergedShow ? 'rgba(52, 211, 153, 0.36)' : 'rgba(192, 132, 252, 0.22)';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, 148, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.arc(0, 0, 132, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();

        // 上方立體造詞提示卷軸
        const displayPhrase = mergedShow ? cur.phrase.replace(/[【】]/g, '') : cur.phrase.replace(/【.】/, '【 ？ 】');
        drawGlossyPanel(ctx, api, 165, 36, 470, 78, 22, '#FFFFFF', '#FAF5FF', '#A855F7', 4.5);
        api.draw.emoji(ctx, cur.emoji, 222, 75 + Math.sin(elapsed * 3.2) * 3, 46);
        drawFitText(ctx, api, `造詞任務：${displayPhrase}`, 428, 76, 340, 32, 20, '#1E1B4B');

        // 合成成功時的彩虹魔法光柱
        if (mergedShow) {
          ctx.save();
          const colGrad = ctx.createLinearGradient(0, 110, 0, 240);
          colGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
          colGrad.addColorStop(0.5, 'rgba(52, 211, 153, 0.32)');
          colGrad.addColorStop(1, 'rgba(168, 85, 247, 0.45)');
          ctx.fillStyle = colGrad;
          ctx.fillRect(305, 112, 190, 125);
          ctx.restore();
        }

        // 中央精緻魔法大釜鍋（含待機咕嚕呼吸縮放、答對跳躍、答錯溫柔搖頭）
        const bubbleY = Math.sin(elapsed * 4) * 5;
        const potBreath = Math.sin(elapsed * 4.6) * 0.024;
        const pJumpY = potJump > 0 ? -Math.sin(potJump * Math.PI) * 14 : 0;
        const pShakeX = potShake > 0 ? Math.sin(potShake * Math.PI * 5) * 9 : 0;

        // 鍋底雙色躍動魔法火焰
        for (let fi = -2; fi <= 2; fi++) {
          const fx = 400 + fi * 44;
          const fh = Math.max(8, 22 + Math.sin(elapsed * 12 + fi * 1.4) * 6);
          ctx.fillStyle = fi % 2 === 0 ? '#F97316' : '#EC4899';
          ctx.beginPath();
          ctx.ellipse(fx, 342, 18, fh, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.ellipse(fx, 345, 9, Math.max(4, fh * 0.55), 0, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.translate(400 + pShakeX, 260 + pJumpY);
        ctx.scale(1 + potBreath, 1 - potBreath * 0.8);
        ctx.translate(-400, -260);

        // 三隻可愛圓鍋腳
        [295, 400, 505].forEach(lx => {
          api.draw.roundRect(ctx, lx - 14, 324, 28, 22, 10, '#1E1B4B', '#A855F7', 2.5);
        });
        // 左右鑄鐵雙耳圓環
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(238, 245, 20, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(562, 245, 20, 0, Math.PI * 2); ctx.stroke();

        // 釜鍋圓鼓鼓本體與金屬高光弧
        const potGrad = ctx.createLinearGradient(235, 180, 565, 340);
        potGrad.addColorStop(0, '#5B21B6');
        potGrad.addColorStop(0.5, '#312E81');
        potGrad.addColorStop(1, '#1E1B4B');
        api.draw.roundRect(ctx, 236, 182, 328, 156, 68, potGrad, '#C084FC', 5);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.ellipse(295, 248, 24, 48, 0.25, 0, Math.PI * 2);
        ctx.fill();

        // 鍋緣厚唇邊與沸騰發光魔法藥水
        api.draw.roundRect(ctx, 226, 174, 348, 28, 14, '#581C87', '#E9D5FF', 3.5);
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(400, 188, 152, 24, 0, 0, Math.PI * 2);
        ctx.fillStyle = mergedShow ? '#34D399' : (potOopsTimer > 0 ? '#FB7185' : '#A855F7');
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#F3E8FF';
        ctx.stroke();
        ctx.restore();

        // 咕嚕咕嚕飄升的彩色魔法藥水泡泡
        for (let bi = 0; bi < 6; bi++) {
          const bx = 285 + bi * 46 + Math.sin(elapsed * 3 + bi) * 8;
          const by = 184 - ((elapsed * 28 + bi * 14) % 42);
          const br = 5 + (bi % 3) * 2.5;
          api.draw.glossyBall(ctx, bx, by, br, mergedShow ? '#6EE7B7' : '#F472B6', '#FFFFFF');
        }

        // 答錯時冒出的可愛淡紫小雲煙
        oopsClouds.forEach(oc => {
          const a = Math.max(0, oc.life / oc.maxLife);
          ctx.save();
          ctx.globalAlpha = a * 0.72;
          ctx.fillStyle = '#E9D5FF';
          ctx.beginPath(); ctx.arc(oc.x, oc.y, Math.max(2, oc.r), 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        });

        if (mergedShow) {
          // 釜鍋下方露出的開心表情與旋轉星星
          api.draw.cuteFace(ctx, 400, 308, 22, 'excited');
          api.draw.star(ctx, 304, 170 + bubbleY, 12, 6, 5, '#FACC15', '#FFFFFF');
          api.draw.star(ctx, 496, 170 - bubbleY, 12, 6, 5, '#FACC15', '#FFFFFF');
          // 合成後躍出的發光大國字卡
          drawGlossyPanel(ctx, api, 336, 134 + bubbleY, 128, 128, 24, '#FEF9C3', '#FDE047', '#F59E0B', 5);
          api.draw.text(ctx, cur.result, 400, 200 + bubbleY, 76, '#78350F');
        } else {
          // 左右兩個偏旁合體槽 + 釜鍋活潑表情
          const slotPulse = 0.2 + Math.sin(elapsed * 5) * 0.08;
          api.draw.roundRect(ctx, 274, 202, 102, 88, 18, `rgba(255,255,255,${slotPulse.toFixed(2)})`, '#FDE047', 3.5);
          api.draw.text(ctx, '？部首', 325, 246, 23, '#FDE047');
          api.draw.text(ctx, '＋', 400, 246, 32, '#FFFFFF');
          api.draw.roundRect(ctx, 424, 202, 102, 88, 18, '#FFFFFF', '#38BDF8', 4);
          api.draw.text(ctx, cur.right, 475, 248, 46, '#1E293B');
          // 釜鍋底部可愛大眼表情（答錯變驚訝鼓勵、平常眨眼微笑）
          const potBlink = (elapsed % 3.6) < 0.14;
          api.draw.cuteFace(ctx, 400, 312, 18, potOopsTimer > 0 ? 'surprised' : (potBlink ? 'wink' : 'happy'));
        }
        ctx.restore();

        // 下方立體魔法部首積木架（hover浮起＋錯誤輕晃＋自動防爆框）
        blocks.forEach(b => {
          const hover = api.pointer.x >= b.x && api.pointer.x <= b.x + b.w &&
                        api.pointer.y >= b.y && api.pointer.y <= b.y + b.h;
          const shX = b.shake > 0 ? Math.sin(b.shake * Math.PI * 5) * 7 : 0;
          const dy = hover ? -4 : 0;
          ctx.save();
          ctx.translate(shX, dy);
          api.draw.roundRect(ctx, b.x, b.y + 6, b.w, b.h, 24, 'rgba(15,23,42,0.35)');
          const bg = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
          bg.addColorStop(0, hover ? '#FDE047' : '#FBBF24');
          bg.addColorStop(1, '#D97706');
          api.draw.roundRect(ctx, b.x, b.y, b.w, b.h, 24, bg, hover ? '#FFFFFF' : '#FEF08A', 3.5);
          ctx.fillStyle = 'rgba(255,255,255,0.32)';
          api.draw.roundRect(ctx, b.x + 8, b.y + 5, b.w - 16, b.h * 0.36, 12, 'rgba(255,255,255,0.32)');
          drawFitText(ctx, api, b.label, b.x + b.w / 2, b.y + b.h / 2 + 2, b.w - 20, 26, 15, '#FFFFFF', 'center', '#78350F', 4);
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 048 ABC 字母彩虹泡泡（彈性水波肥皂泡＋破泡光環＋海底微笑小章魚助教）
  // ===========================================================================
  registerGame({
    id: 'g048',
    num: 48,
    title: 'ABC 字母彩虹泡泡',
    category: 'language',
    ages: ['3-6', '7-8'],
    ageLabel: '幼稚園～低年級',
    sourceTag: 'Starfall 雙語風',
    icon: '🔤',
    bgmTrack: 5,
    rulesText: '聽語音提示，按順序點破印著對應 ABC 大寫或小寫字母的七彩泡泡！',
    setup(api) {
      const ALPHABET = [
        { u: 'A', l: 'a', word: 'Apple', zh: '蘋果', emoji: '🍎' },
        { u: 'B', l: 'b', word: 'Bear', zh: '小熊', emoji: '🐻' },
        { u: 'C', l: 'c', word: 'Cat', zh: '貓咪', emoji: '🐱' },
        { u: 'D', l: 'd', word: 'Dog', zh: '小狗', emoji: '🐶' },
        { u: 'E', l: 'e', word: 'Elephant', zh: '大象', emoji: '🐘' },
        { u: 'F', l: 'f', word: 'Fish', zh: '小魚', emoji: '🐟' },
        { u: 'G', l: 'g', word: 'Grape', zh: '葡萄', emoji: '🍇' },
        { u: 'H', l: 'h', word: 'Hat', zh: '帽子', emoji: '🎩' },
        { u: 'I', l: 'i', word: 'Ice cream', zh: '冰淇淋', emoji: '🍦' },
        { u: 'J', l: 'j', word: 'Juice', zh: '果汁', emoji: '🧃' },
        { u: 'K', l: 'k', word: 'Koala', zh: '無尾熊', emoji: '🐨' },
        { u: 'L', l: 'l', word: 'Lion', zh: '獅子', emoji: '🦁' },
        { u: 'M', l: 'm', word: 'Monkey', zh: '猴子', emoji: '🐵' },
        { u: 'N', l: 'n', word: 'Nose', zh: '鼻子', emoji: '👃' },
        { u: 'O', l: 'o', word: 'Orange', zh: '橘子', emoji: '🍊' },
        { u: 'P', l: 'p', word: 'Pig', zh: '小豬', emoji: '🐷' },
        { u: 'Q', l: 'q', word: 'Queen', zh: '皇后', emoji: '👑' },
        { u: 'R', l: 'r', word: 'Rabbit', zh: '兔子', emoji: '🐰' },
        { u: 'S', l: 's', word: 'Sun', zh: '太陽', emoji: '☀️' },
        { u: 'T', l: 't', word: 'Tiger', zh: '老虎', emoji: '🐯' },
        { u: 'U', l: 'u', word: 'Umbrella', zh: '雨傘', emoji: '☂️' },
        { u: 'V', l: 'v', word: 'Violin', zh: '小提琴', emoji: '🎻' },
        { u: 'W', l: 'w', word: 'Watermelon', zh: '西瓜', emoji: '🍉' },
        { u: 'X', l: 'x', word: 'Xylophone', zh: '木琴', emoji: '🎶' },
        { u: 'Y', l: 'y', word: 'Yacht', zh: '遊艇', emoji: '⛵' },
        { u: 'Z', l: 'z', word: 'Zebra', zh: '斑馬', emoji: '🦓' }
      ];

      const BUBBLE_COLORS = ['#FB7185', '#FBBF24', '#34D399', '#38BDF8', '#A78BFA', '#F472B6'];

      const lv = api.level;
      const matchLowerMode = lv >= 6; // 第 6 關起進階為看大寫找小寫 a~z 泡泡！
      const seqLen = lv <= 3 ? 5 : 6;
      const startOffset = ((lv - 1) * 4) % (ALPHABET.length - seqLen + 1);
      const stageSeq = ALPHABET.slice(startOffset, startOffset + seqLen);
      let step = 0;
      const bubbles = [];
      const popRings = [];
      let spawnTimer = 0;
      let octoMood = 'happy';
      let octoTimer = 0;
      let octoJump = 0;
      let octoShake = 0;

      function announceTarget(speakNow) {
        const cur = stageSeq[step];
        api.setScore(step, `完成 ${seqLen} 個字母`);
        if (matchLowerMode) {
          api.setPrompt(`請找大寫「${cur.u}」的小寫寶寶「${cur.l}」（${cur.word} ${cur.zh}）！`, speakNow);
        } else {
          api.setPrompt(`請照順序點破字母「${cur.u}」，${cur.word} ${cur.zh}！`, speakNow);
        }
      }

      function spawnBubble(forceTarget, initY) {
        const cur = stageSeq[Math.min(step, stageSeq.length - 1)];
        const hasTargetOnScreen = bubbles.some(b => b.data.u === cur.u && b.y > 90 && b.y < api.H - 40);
        const data = (forceTarget || !hasTargetOnScreen || Math.random() < 0.45)
          ? cur
          : stageSeq[Math.floor(Math.random() * stageSeq.length)];

        const label = matchLowerMode ? data.l : data.u;
        bubbles.push({
          id: 'abc_' + Math.random().toString(36).slice(2),
          data,
          label,
          x: 105 + Math.random() * (api.W - 200),
          y: typeof initY === 'number' ? initY : api.H + 45,
          r: 44,
          vy: 42 + lv * 5 + Math.random() * 20,
          phase: Math.random() * 6.28,
          wobble: 0,
          tint: BUBBLE_COLORS[Math.floor(Math.random() * BUBBLE_COLORS.length)]
        });
      }

      for (let i = 0; i < 6; i++) {
        spawnBubble(i === 1 || i === 4, 150 + i * 56);
      }
      announceTarget(true);

      api.onUpdate((dt, elapsed) => {
        if (octoTimer > 0) {
          octoTimer -= dt;
          if (octoTimer <= 0) octoMood = 'happy';
        }
        if (octoJump > 0) octoJump = Math.max(0, octoJump - dt * 3.2);
        if (octoShake > 0) octoShake = Math.max(0, octoShake - dt * 3.4);

        for (let i = popRings.length - 1; i >= 0; i--) {
          popRings[i].life -= dt;
          if (popRings[i].life <= 0) popRings.splice(i, 1);
        }

        spawnTimer -= dt;
        if (spawnTimer <= 0 && bubbles.length < 10) {
          spawnBubble(false);
          spawnTimer = 0.55;
        }
        api.clearHotspots();
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i];
          b.y -= b.vy * dt;
          b.x = Math.max(54, Math.min(api.W - 54, b.x + Math.sin(elapsed * 2.1 + b.phase) * 24 * dt));
          if (b.wobble > 0) b.wobble = Math.max(0, b.wobble - dt * 3.5);
          if (b.y < -60) {
            bubbles.splice(i, 1);
            continue;
          }
          if (b.y > 72 && b.y < api.H - 12) {
            const hx = Math.max(0, Math.min(api.W - b.r * 2, b.x - b.r));
            const hy = Math.max(0, Math.min(api.H - b.r * 2, b.y - b.r));
            api.addHotspot(
              b.id,
              hx,
              hy,
              b.r * 2,
              b.r * 2,
              matchLowerMode ? `小寫 ${b.data.u}` : `字母 ${b.data.u}`,
              null,
              false
            );
          }
        }
      });

      api.onPointerDown((px, py) => {
        const cur = stageSeq[step];
        if (!cur) return;
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i];
          if (Math.hypot(px - b.x, py - b.y) <= b.r + 12) {
            if (b.data.u === cur.u) {
              bubbles.splice(i, 1);
              step++;
              octoMood = 'excited';
              octoTimer = 1.1;
              octoJump = 1;
              popRings.push({ x: b.x, y: b.y, r: b.r * 0.7, maxR: b.r * 2.0, color: b.tint, life: 0.42, maxLife: 0.42 });
              api.sfx('pop');
              api.sfx('star');
              api.note(68 + step * 3, 0.18, 'sine');
              triggerJuice(api, { shake: 2.2, flashColor: '#E0F2FE', flashAlpha: 0.14 });
              api.particles(b.x, b.y, [b.tint, '#FFFFFF', '#FACC15', '#38BDF8'], 28);
              api.popupText(b.x, b.y - 18, `${cur.emoji} ${cur.u}${cur.l} ${cur.word}！`, '#0284C7');
              api.speak(`${cur.u}！${cur.word}，${cur.zh}！`);

              if (step >= seqLen) {
                api.setScore(seqLen, `完成 ${seqLen} 個字母`);
                api.setTimeout(() => api.winLevel(3, seqLen * 25, 'Awesome！太棒了，ABC 彩虹泡泡全部闖關成功！'), 750);
              } else {
                spawnBubble(true, 360);
                api.setTimeout(() => announceTarget(true), 700);
              }
            } else {
              b.wobble = 1;
              octoMood = 'oops';
              octoTimer = 0.85;
              octoShake = 1;
              api.sfx('bounce');
              api.popupText(b.x, b.y - 20, `這是 ${b.label} 喔`, '#64748B');
              api.speak(`這是 ${b.data.u}，我們現在要找的是 ${cur.u}，${cur.word} ${cur.zh}喔！`);
            }
            break;
          }
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'ocean', elapsed);

        // 左下角「海底微笑小章魚助教」（待機揮觸手呼吸眨眼＋答對跳躍＋答錯溫柔搖頭）
        const oJump = octoJump > 0 ? -Math.sin(octoJump * Math.PI) * 16 : 0;
        const oShake = octoShake > 0 ? Math.sin(octoShake * Math.PI * 5) * 6 : 0;
        const oBreath = Math.sin(elapsed * 3.8) * 0.04;
        const oBlink = (elapsed % 3.6) < 0.14;
        ctx.save();
        ctx.translate(68 + oShake, 434 + oJump + Math.sin(elapsed * 2.5) * 3);
        ctx.scale(1 - oBreath * 0.5, 1 + oBreath);
        // 搖曳觸手
        ctx.strokeStyle = '#EC4899';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        for (let t = -2; t <= 2; t++) {
          const wave = Math.sin(elapsed * 5 + t) * 7;
          ctx.beginPath();
          ctx.moveTo(t * 10, 14);
          ctx.quadraticCurveTo(t * 15 + wave, 30, t * 18 - wave * 0.5, 38);
          ctx.stroke();
        }
        // 章魚粉紅大圓頭與高光
        ctx.fillStyle = '#F472B6';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.ellipse(-9, -11, 8, 4.5, -0.5, 0, Math.PI * 2); ctx.fill();
        api.draw.cuteFace(ctx, 0, 2, 19, octoMood === 'excited' ? 'excited' : (octoMood === 'oops' ? 'surprised' : (oBlink ? 'wink' : 'happy')));
        ctx.restore();

        // 頂部立體彩虹字母進度列（自動防爆框）
        const barW = seqLen * 92 + 24;
        const barX = (api.W - barW) / 2;
        drawGlossyPanel(ctx, api, barX, 12, barW, 64, 22, 'rgba(255,255,255,0.96)', 'rgba(224,242,254,0.92)', '#38BDF8', 4);
        stageSeq.forEach((item, idx) => {
          const cx = barX + 58 + idx * 92;
          const done = idx < step;
          const active = idx === step;
          const actSc = active ? 1 + Math.sin(elapsed * 6) * 0.045 : 1;
          ctx.save();
          ctx.translate(cx, 44);
          ctx.scale(actSc, actSc);
          api.draw.roundRect(
            ctx,
            -38,
            -24,
            76,
            48,
            14,
            done ? '#DCFCE7' : (active ? '#FEF08A' : '#F1F5F9'),
            done ? '#22C55E' : (active ? '#F59E0B' : '#CBD5E1'),
            active ? 3.5 : 3
          );
          const badgeLabel = matchLowerMode ? `${item.u}→${item.l}` : item.u;
          drawFitText(ctx, api, done ? `${item.emoji}${item.u}` : badgeLabel, 0, 1, 68, 22, 14, '#1E293B');
          ctx.restore();
        });

        // 泡泡破裂雙層水花擴散環
        popRings.forEach(pr => {
          const prog = 1 - pr.life / pr.maxLife;
          const rad = Math.max(2, pr.r + (pr.maxR - pr.r) * prog);
          ctx.save();
          ctx.globalAlpha = Math.max(0, (1 - prog) * 0.85);
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(1.5, 5 * (1 - prog));
          ctx.beginPath(); ctx.arc(pr.x, pr.y, rad, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = pr.color;
          ctx.lineWidth = Math.max(1, 3 * (1 - prog));
          ctx.beginPath(); ctx.arc(pr.x, pr.y, Math.max(2, rad * 0.78), 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        });

        // 繪製具彈性水波變形與雙虹彩光澤的七彩透明字母泡泡
        bubbles.forEach(b => {
          const wob = Math.sin(elapsed * 4.5 + b.phase) * 0.045 + (b.wobble > 0 ? Math.sin(b.wobble * Math.PI * 6) * 0.16 : 0);
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.scale(1 + wob, 1 - wob);
          const grad = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.3, 4, 0, 0, b.r);
          grad.addColorStop(0, 'rgba(255,255,255,0.94)');
          grad.addColorStop(0.52, 'rgba(255,255,255,0.44)');
          grad.addColorStop(0.86, b.tint);
          grad.addColorStop(1, 'rgba(255,255,255,0.92)');
          ctx.beginPath();
          ctx.arc(0, 0, b.r, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();

          // 左上主高光與右下彩虹弧反光
          ctx.beginPath();
          ctx.ellipse(-b.r * 0.32, -b.r * 0.34, 12, 6.5, -0.6, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.88)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, b.r * 0.76, 0.25, 1.1);
          ctx.stroke();
          ctx.restore();

          api.draw.text(ctx, b.label, b.x, b.y + 2, 38, '#1E293B', 'center', '#FFFFFF', 4);
        });
      });
    }
  });

  // ===========================================================================
  // 049 快樂雙語單字列車（引擎呼吸微震＋真實轉動車輪＋焦糖烘焙字母餅乾）
  // ===========================================================================
  registerGame({
    id: 'g049',
    num: 49,
    title: '快樂雙語單字列車',
    category: 'language',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: '國小必備英單',
    icon: '🚌',
    bgmTrack: 0,
    rulesText: '看圖聽中英文發音，點選正確的字母圓餅乾排上黃色雙語校車，載著單字出發！',
    setup(api) {
      const VOCAB = [
        { en: 'CAT', zh: '貓咪', topic: '可愛動物', emoji: '🐱' },
        { en: 'DOG', zh: '小狗', topic: '可愛動物', emoji: '🐶' },
        { en: 'PIG', zh: '小豬', topic: '可愛動物', emoji: '🐷' },
        { en: 'RED', zh: '紅色', topic: '繽紛顏色', emoji: '🎨', paintHex: '#EF4444' },
        { en: 'BUS', zh: '公車', topic: '交通工具', emoji: '🚌' },
        { en: 'CAR', zh: '汽車', topic: '交通工具', emoji: '🚗' },
        { en: 'SUN', zh: '太陽', topic: '自然天地', emoji: '☀️' },
        { en: 'FISH', zh: '小魚', topic: '可愛動物', emoji: '🐟' },
        { en: 'BIRD', zh: '小鳥', topic: '可愛動物', emoji: '🐦' },
        { en: 'DUCK', zh: '鴨子', topic: '可愛動物', emoji: '🦆' },
        { en: 'BEAR', zh: '小熊', topic: '可愛動物', emoji: '🐻' },
        { en: 'LION', zh: '獅子', topic: '可愛動物', emoji: '🦁' },
        { en: 'BLUE', zh: '藍色', topic: '繽紛顏色', emoji: '🎨', paintHex: '#3B82F6' },
        { en: 'MILK', zh: '牛奶', topic: '美味飲食', emoji: '🥛' },
        { en: 'CAKE', zh: '蛋糕', topic: '美味飲食', emoji: '🍰' },
        { en: 'BOOK', zh: '書本', topic: '校園生活', emoji: '📘' },
        { en: 'STAR', zh: '星星', topic: '自然天地', emoji: '⭐' },
        { en: 'SHIP', zh: '輪船', topic: '交通工具', emoji: '🚢' },
        { en: 'APPLE', zh: '蘋果', topic: '香甜水果', emoji: '🍎' },
        { en: 'GRAPE', zh: '葡萄', topic: '香甜水果', emoji: '🍇' },
        { en: 'TIGER', zh: '老虎', topic: '可愛動物', emoji: '🐯' },
        { en: 'TRAIN', zh: '火車', topic: '交通工具', emoji: '🚆' },
        { en: 'GREEN', zh: '綠色', topic: '繽紛顏色', emoji: '🎨', paintHex: '#22C55E' },
        { en: 'HAPPY', zh: '開心', topic: '日常生活', emoji: '😄' }
      ];

      const lv = api.level;
      const totalWords = 3 + Math.min(3, Math.floor(lv / 3));
      // 依關卡篩選合適單字長度（低關卡 3~4 字母，高關卡 4~5 字母）
      const filtered = VOCAB.filter(v => (lv <= 3 ? v.en.length <= 4 : v.en.length >= 4));
      const deck = shuffle(filtered.length >= totalWords ? filtered : VOCAB);

      let done = 0;
      let cur = null;
      let cursor = 0;
      let cookies = [];
      let busDriveX = 0;
      let wheelAngle = 0;
      let roadScroll = 0;
      let driving = false;
      let slotPops = [];
      let busMood = 'happy';
      let busMoodTimer = 0;
      let busBounce = 0;
      let busShake = 0;

      function nextVocab() {
        driving = false;
        busDriveX = 0;
        busMood = 'happy';
        busMoodTimer = 0;
        cur = deck[done % deck.length];
        cursor = 0;
        slotPops = cur.en.split('').map(() => 0);

        const letters = cur.en.split('');
        const extraPool = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter(c => !letters.includes(c));
        const distract = shuffle(extraPool).slice(0, lv <= 4 ? 1 : 2);
        const cookieChars = shuffle(
          letters.map((ch, idx) => ({ ch, key: 'c_' + idx }))
            .concat(distract.map((ch, idx) => ({ ch, key: 'd_' + idx })))
        );

        const stepX = Math.min(104, (api.W - 90) / cookieChars.length);
        const startX = (api.W - (cookieChars.length - 1) * stepX) / 2;

        cookies = cookieChars.map((item, i) => ({
          id: 'ck_' + i,
          ch: item.ch,
          x: startX + i * stepX,
          y: 412,
          r: 38,
          used: false,
          shake: 0
        }));

        api.setScore(done, `拼對 ${totalWords} 個單字`);
        api.setPrompt(`請把字母餅乾排上校車，拼出「${cur.zh}（${cur.en}）」！`, true);
        refreshHotspots();
      }

      function refreshHotspots() {
        api.clearHotspots();
        if (driving) return;
        api.addHotspot('vocab_card', 42, 58, 225, 255, `${cur.zh}，英文是 ${cur.en}`, () => {
          api.sfx('click');
          api.speak(`${cur.zh}，${cur.en}！`);
        }, false);

        cookies.forEach(ck => {
          if (!ck.used) {
            api.addHotspot(ck.id, ck.x - ck.r, ck.y - ck.r, ck.r * 2, ck.r * 2, `字母 ${ck.ch}`, () => pickCookie(ck), false);
          }
        });
      }

      function pickCookie(ck) {
        if (driving || ck.used) return;
        const need = cur.en[cursor];
        if (ck.ch === need) {
          ck.used = true;
          slotPops[cursor] = 1;
          cursor++;
          busMood = 'excited';
          busMoodTimer = 0.85;
          busBounce = 1;
          api.sfx('pop');
          api.note(68 + cursor * 3, 0.16, 'triangle');
          api.particles(ck.x, ck.y, ['#F59E0B', '#FACC15', '#FFFFFF'], 18);
          api.speak(ck.ch);
          refreshHotspots();

          if (cursor >= cur.en.length) {
            driving = true;
            done++;
            busMood = 'excited';
            busMoodTimer = 2.0;
            api.sfx('correct');
            api.sfx('star');
            api.note(76, 0.2, 'triangle');
            api.setTimeout(() => api.note(84, 0.3, 'triangle'), 180);
            triggerJuice(api, { shake: 2.8, hitstop: 0.04, flashColor: '#FEF9C3', flashAlpha: 0.16 });
            api.particles(520, 210, ['#FACC15', '#34D399', '#38BDF8', '#FB7185'], 34);
            api.popupText(520, 118, `${cur.en} ${cur.zh} 出發！`, '#16A34A');
            const spelled = cur.en.split('').join('、');
            api.speak(`${spelled}，${cur.en}，${cur.zh}！快樂校車出發囉！`);
            api.setScore(done, `拼對 ${totalWords} 個單字`);

            api.setTimeout(() => {
              if (done >= totalWords) {
                api.winLevel(3, done * 30, 'Wonderful！雙語單字列車順利抵達終點囉！');
              } else {
                nextVocab();
              }
            }, 1550);
          }
        } else {
          ck.shake = 1;
          busMood = 'oops';
          busMoodTimer = 0.85;
          busShake = 1;
          api.sfx('wrong');
          api.popupText(ck.x, ck.y - 45, `下一個字母是 ${need} 喔`, '#E11D48');
          api.speak(`這塊餅乾是 ${ck.ch}，下一個位置要放字母 ${need} 喔！`);
        }
      }

      api.onUpdate((dt) => {
        if (driving) {
          busDriveX += 340 * dt;
          wheelAngle += 13 * dt;
          roadScroll = (roadScroll + 160 * dt) % 42;
        } else {
          wheelAngle += 0.9 * dt;
        }
        if (busMoodTimer > 0) {
          busMoodTimer -= dt;
          if (busMoodTimer <= 0 && !driving) busMood = 'happy';
        }
        if (busBounce > 0) busBounce = Math.max(0, busBounce - dt * 3.5);
        if (busShake > 0) busShake = Math.max(0, busShake - dt * 3.4);
        cookies.forEach(ck => { if (ck.shake > 0) ck.shake = Math.max(0, ck.shake - dt * 3.6); });
        for (let i = 0; i < slotPops.length; i++) {
          if (slotPops[i] > 0) slotPops[i] = Math.max(0, slotPops[i] - dt * 3.2);
        }
      });

      nextVocab();

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'sunny', elapsed);
        drawAmbientDust(ctx, elapsed, 8, '255,255,255', 40, 250);

        // 全幅 16:9 柏油馬路與流動白色斑馬虛線
        ctx.fillStyle = '#334155';
        ctx.fillRect(-60, 286, api.W + 120, 58);
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(-60, 286, api.W + 120, 4);
        ctx.save();
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 4;
        ctx.setLineDash([24, 18]);
        ctx.lineDashOffset = roadScroll;
        ctx.beginPath();
        ctx.moveTo(-60, 315);
        ctx.lineTo(api.W + 60, 315);
        ctx.stroke();
        ctx.restore();

        // 左側立體雙語單字圖卡
        drawGlossyPanel(ctx, api, 42, 56, 225, 252, 24, '#FFFFFF', '#EFF6FF', '#3B82F6', 5);
        api.draw.roundRect(ctx, 72, 70, 165, 32, 16, '#DBEAFE');
        api.draw.text(ctx, cur.topic, 154, 86, 16, '#1D4ED8');
        const picBob = Math.sin(elapsed * 3) * 4;
        const picSc = 1 + (busBounce > 0 ? Math.sin(busBounce * Math.PI) * 0.1 : 0);
        ctx.save();
        ctx.translate(154, 162 + picBob);
        ctx.scale(picSc, picSc);
        if (cur.paintHex) {
          api.draw.glossyBall(ctx, 0, 0, 42, cur.paintHex, '#FFFFFF');
          api.draw.cuteFace(ctx, 0, 3, 30, busMood === 'excited' ? 'excited' : 'happy');
        } else {
          api.draw.emoji(ctx, cur.emoji, 0, 0, 82);
        }
        ctx.restore();
        drawFitText(ctx, api, cur.zh, 154, 236, 195, 30, 20, '#1E293B');
        if (lv <= 6) {
          drawFitText(ctx, api, cur.en, 154, 276, 195, 24, 16, '#64748B');
        }

        // 右側精緻黃色美式雙語校車（引擎怠速微彈＋答對開心跳動＋答錯輕搖）
        const idleY = Math.sin(elapsed * (driving ? 18 : 7)) * (driving ? 2.6 : 1.4);
        const bJumpY = busBounce > 0 ? -Math.sin(busBounce * Math.PI) * 7 : 0;
        const bShakeX = busShake > 0 ? Math.sin(busShake * Math.PI * 5) * 6 : 0;
        ctx.save();
        ctx.translate(busDriveX + bShakeX, 0);
        const bx = 295;
        const by = 126 + idleY + bJumpY;
        const bw = 465;
        const bh = 164;

        // 車底馬路投影
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.beginPath();
        ctx.ellipse(bx + bw / 2, 314, bw * 0.48, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        // 車頭暖黃大燈光束
        ctx.save();
        const headBeam = ctx.createLinearGradient(bx + bw, by + bh - 34, bx + bw + 95, by + bh - 34);
        headBeam.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
        headBeam.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = headBeam;
        ctx.beginPath();
        ctx.moveTo(bx + bw, by + bh - 42);
        ctx.lineTo(bx + bw + 95, by + bh - 66);
        ctx.lineTo(bx + bw + 95, by + bh - 4);
        ctx.lineTo(bx + bw, by + bh - 26);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 車尾可愛白色小噗噗煙圈
        for (let s = 0; s < 3; s++) {
          const prog = ((elapsed * (driving ? 1.8 : 0.8) + s * 0.33) % 1);
          const sx = bx - 12 - prog * 54;
          const sy = by + bh - 24 - prog * 24;
          ctx.save();
          ctx.globalAlpha = Math.max(0, (1 - prog) * 0.78);
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(sx, sy, 6 + prog * 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 車頂紅黃交替閃爍警示燈與圓弧車頂蓋
        api.draw.roundRect(ctx, bx + 45, by - 11, bw - 110, 14, 7, '#FDE047', '#CA8A04', 2.5);
        const flashOn = Math.floor(elapsed * (driving ? 8 : 4)) % 2 === 0;
        api.draw.glossyBall(ctx, bx + 68, by - 10, 9, flashOn ? '#EF4444' : '#FCA5A5', '#FFFFFF');
        api.draw.glossyBall(ctx, bx + bw - 92, by - 10, 9, !flashOn ? '#EF4444' : '#FCA5A5', '#FFFFFF');

        // 校車鮮黃主車身與玻璃高光帶
        const busGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
        busGrad.addColorStop(0, '#FEF08A');
        busGrad.addColorStop(0.28, '#FACC15');
        busGrad.addColorStop(1, '#EAB308');
        api.draw.roundRect(ctx, bx, by, bw, bh, 28, busGrad, '#B45309', 5);
        api.draw.roundRect(ctx, bx + 16, by + 6, bw - 32, 12, 6, 'rgba(255,255,255,0.38)');
        api.draw.roundRect(ctx, bx + 8, by + bh - 44, bw - 16, 7, 3.5, '#1E293B');
        api.draw.roundRect(ctx, bx + 28, by + 13, 168, 22, 10, '#1E293B');
        api.draw.text(ctx, '🚌 SCHOOL BUS', bx + 112, by + 24, 13, '#FACC15');

        // 司機大觀景窗與快樂小狗司機（隨拼字歡呼起伏）
        api.draw.roundRect(ctx, bx + bw - 88, by + 18, 70, 68, 16, '#BAE6FD', '#FFFFFF', 3.5);
        const dogBob = busMood === 'excited' ? -Math.abs(Math.sin(elapsed * 14)) * 6 : Math.sin(elapsed * 3.5) * 2;
        api.draw.emoji(ctx, '🐶', bx + bw - 53, by + 55 + dogBob, 44);
        // 後照鏡與紅色八角安全小牌
        api.draw.roundRect(ctx, bx + bw - 12, by + 30, 12, 24, 5, '#334155', '#FFFFFF', 2);
        api.draw.glossyBall(ctx, bx + bw - 82, by + 104, 13, '#EF4444', '#FFFFFF');
        api.draw.text(ctx, 'GO', bx + bw - 82, by + 105, 10, '#FFFFFF');
        // 車頭微笑小臉頰、表情變化與大燈、保險桿
        const busFaceMood = busMood === 'excited' ? 'excited' : (busMood === 'oops' ? 'surprised' : ((elapsed % 3.8) < 0.14 ? 'wink' : 'happy'));
        api.draw.cuteFace(ctx, bx + bw - 26, by + 108, 16, busFaceMood);
        api.draw.glossyBall(ctx, bx + bw - 4, by + bh - 34, 12, '#FEF08A', '#EA580C');
        api.draw.roundRect(ctx, bx - 6, by + bh - 20, bw + 14, 16, 8, '#334155', '#94A3B8', 2);

        // 真實旋轉輻條大車輪
        [bx + 95, bx + bw - 95].forEach(wx => {
          drawSpinningWheel(ctx, api, wx, 126 + bh + 4, 27, wheelAngle, '#E2E8F0', '#FACC15');
        });

        // 校車側面字母圓盤座位（填入果凍彈跳＋當前目標位柔和脈衝）
        const len = cur.en.length;
        const plateGap = len <= 4 ? 76 : 64;
        const plateStartX = bx + 44;
        for (let i = 0; i < len; i++) {
          const px = plateStartX + i * plateGap;
          const py = by + 78;
          const filled = i < cursor;
          const isCur = i === cursor && !driving;
          const sp = slotPops[i] || 0;
          const sc = 1 + (sp > 0 ? Math.sin(sp * Math.PI) * 0.22 : (isCur ? Math.sin(elapsed * 6) * 0.05 : 0));
          ctx.save();
          ctx.translate(px, py);
          ctx.scale(sc, sc);
          api.draw.glossyBall(ctx, 0, 0, 29, filled ? '#D97706' : '#FFFFFF', filled ? '#FEF08A' : (isCur ? '#3B82F6' : '#94A3B8'));
          if (filled) {
            api.draw.text(ctx, cur.en[i], 0, 2, 28, '#FFFFFF', 'center', '#78350F', 3);
          } else if (lv <= 3) {
            api.draw.text(ctx, cur.en[i], 0, 2, 26, 'rgba(148,163,184,0.48)');
          }
          ctx.restore();
        }
        ctx.restore();

        // 下方香脆烘焙字母圓餅乾托盤（hover浮起＋錯誤輕晃＋立體巧克力豆）
        drawGlossyPanel(ctx, api, 32, 352, api.W - 64, 122, 24, 'rgba(255,255,255,0.94)', 'rgba(254,243,199,0.92)', '#F59E0B', 4);
        cookies.forEach(ck => {
          if (ck.used) return;
          const hover = Math.hypot(api.pointer.x - ck.x, api.pointer.y - ck.y) <= ck.r + 4;
          const dy = hover ? -5 : 0;
          const sc = hover ? 1.08 : 1;
          const shX = ck.shake > 0 ? Math.sin(ck.shake * Math.PI * 5) * 7 : 0;
          ctx.save();
          ctx.translate(ck.x + shX, ck.y + dy);
          ctx.scale(sc, sc);
          // 餅乾烘焙雙層陰影與焦糖酥邊
          ctx.fillStyle = 'rgba(120, 53, 15, 0.22)';
          ctx.beginPath(); ctx.arc(2, 6, ck.r, 0, Math.PI * 2); ctx.fill();
          api.draw.glossyBall(ctx, 0, 0, ck.r, '#D97706', hover ? '#FEF08A' : '#FEF3C7');
          // 烘焙立體巧克力豆點綴
          ctx.fillStyle = '#78350F';
          [[-17, -15], [18, -11], [-14, 16], [17, 13], [0, -23]].forEach(([dx, dy2]) => {
            ctx.beginPath(); ctx.arc(dx, dy2, 3.2, 0, Math.PI * 2); ctx.fill();
          });
          api.draw.text(ctx, ck.ch, 0, 2, 32, '#FFFFFF', 'center', '#78350F', 4);
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 050 聽音採購小超市（超市遮陽棚＋貨架高光＋放入推車Ｑ彈回彈＋收銀雷射掃描）
  // ===========================================================================
  registerGame({
    id: 'g050',
    num: 50,
    title: '聽音採購小超市',
    category: 'language',
    ages: ['3-6', '7-8', '9-10'],
    ageLabel: '幼稚園～中年級',
    sourceTag: '聽力記憶爆款',
    icon: '🛒',
    bgmTrack: 9,
    rulesText: '仔細聽媽媽交代要買哪些東西，把超市貨架上的正確商品拖進購物推車結帳過關！',
    setup(api) {
      const GOODS = [
        { id: 'milk', name: '牛奶', emoji: '🥛' },
        { id: 'bread', name: '麵包', emoji: '🍞' },
        { id: 'egg', name: '雞蛋', emoji: '🥚' },
        { id: 'cheese', name: '起司', emoji: '🧀' },
        { id: 'watermelon', name: '西瓜', emoji: '🍉' },
        { id: 'carrot', name: '胡蘿蔔', emoji: '🥕' },
        { id: 'icecream', name: '冰淇淋', emoji: '🍦' },
        { id: 'cake', name: '蛋糕', emoji: '🍰' },
        { id: 'juice', name: '果汁', emoji: '🧃' },
        { id: 'choco', name: '巧克力', emoji: '🍫' }
      ];

      const lv = api.level;
      const needCount = lv <= 2 ? 2 : (lv <= 6 ? 3 : 4);
      const totalOrders = lv <= 3 ? 2 : 3;
      let orderDone = 0;

      let shelfItems = [];
      let shoppingList = [];
      let cartItems = [];
      let draggingItem = null;
      let dragStart = null;
      let peekTimer = 0;
      let cartBounce = 0;
      let scanFlash = 0;
      let voiceWave = 0;
      let cashierMood = 'happy';
      let cashierTimer = 0;
      let cashierJump = 0;
      let cashierShake = 0;
      const dragTrails = [];

      const CART_BOX = { x: 225, y: 344, w: 350, h: 132 };

      function speakOrderList() {
        voiceWave = 1;
        const names = shoppingList.map(g => g.name).join('、');
        api.speak(`寶貝，請幫媽媽買：${names}！總共 ${shoppingList.length} 樣東西喔！`);
      }

      function startOrder() {
        cartItems = [];
        cashierMood = 'happy';
        shoppingList = shuffle(GOODS).slice(0, needCount).map(g => Object.assign({}, g, { bought: false }));
        // 高關卡前 3.5 秒顯示紙條，之後摺起來考驗聽力記憶（隨時可點按鈕重聽）
        peekTimer = lv >= 7 ? 3.5 : 999;

        // 10 種商品整齊擺放在兩層立體木質貨架（每層 5 個）
        const arranged = shuffle(GOODS);
        shelfItems = arranged.map((g, idx) => {
          const col = idx % 5;
          const row = Math.floor(idx / 5);
          const hx = 108 + col * 146;
          const hy = row === 0 ? 128 : 246;
          return {
            good: g,
            homeX: hx,
            homeY: hy,
            x: hx,
            y: hy,
            inCart: false,
            shake: 0,
            phase: idx * 0.9
          };
        });

        const names = shoppingList.map(g => g.name).join('、');
        api.setScore(`訂單 ${orderDone + 1}/${totalOrders}（已買 0/${needCount}）`);
        api.setPrompt(
          lv >= 7
            ? `👂 仔細聽媽媽說要買什麼（共 ${needCount} 樣），拖進下方購物車！`
            : `🛒 媽媽要買：「${names}」，請拖進下方購物推車！`,
          false
        );
        speakOrderList();
        syncHotspots();
      }

      function syncHotspots() {
        api.clearHotspots();
        shelfItems.forEach((it, idx) => {
          if (!it.inCart) {
            api.addHotspot('good_' + idx, it.x - 52, it.y - 46, 104, 92, it.good.name, null, false);
          }
        });
        api.addHotspot('listen_again', 28, 368, 172, 86, '再聽一次媽媽要買什麼', () => {
          api.sfx('click');
          peekTimer = Math.max(peekTimer, 2.2);
          speakOrderList();
        }, false);
      }

      function tryPutInCart(it) {
        const wanted = shoppingList.find(w => w.id === it.good.id && !w.bought);
        if (wanted) {
          wanted.bought = true;
          it.inCart = true;
          cartItems.push({ good: it.good, pop: 1 });
          cartBounce = 1;
          scanFlash = 1;
          cashierMood = 'excited';
          cashierTimer = 1.2;
          cashierJump = 1;
          const boughtNow = cartItems.length;
          api.sfx('coin');
          api.sfx('star');
          api.note(74 + boughtNow * 3, 0.16, 'triangle');
          triggerJuice(api, { shake: 2.2, flashColor: '#DCFCE7', flashAlpha: 0.14 });
          api.particles(CART_BOX.x + CART_BOX.w / 2, CART_BOX.y + 45, ['#22C55E', '#FACC15', '#38BDF8'], 26);
          api.popupText(CART_BOX.x + CART_BOX.w / 2, CART_BOX.y - 12, `嗶！${it.good.name} 買對囉！`, '#16A34A');
          api.speak(`嗶！放進${it.good.name}！`);
          api.setScore(`訂單 ${orderDone + 1}/${totalOrders}（已買 ${boughtNow}/${needCount}）`);
          syncHotspots();

          if (boughtNow >= needCount) {
            orderDone++;
            api.sfx('correct');
            api.sfx('magic');
            triggerJuice(api, { shake: 3.0, hitstop: 0.04, flashColor: '#FEF9C3', flashAlpha: 0.18 });
            api.speak('叮咚！媽媽交代的東西全部買齊結帳囉！');
            api.setTimeout(() => {
              if (orderDone >= totalOrders) {
                api.winLevel(3, orderDone * 40, '太棒了！你是最聰明能幹的採購小幫手！');
              } else {
                startOrder();
              }
            }, 1350);
          }
        } else {
          it.shake = 1;
          cashierMood = 'oops';
          cashierTimer = 0.9;
          cashierShake = 1;
          api.sfx('wrong');
          api.popupText(it.homeX, it.homeY - 36, `這次不用買${it.good.name}喔`, '#E11D48');
          api.speak(`媽媽這次沒有要買${it.good.name}喔，點左下角可以再聽一次清單！`);
          it.x = it.homeX;
          it.y = it.homeY;
        }
      }

      api.onPointerDown((px, py) => {
        if (px >= 28 && px <= 200 && py >= 368 && py <= 454) return;
        for (let i = shelfItems.length - 1; i >= 0; i--) {
          const it = shelfItems[i];
          if (it.inCart) continue;
          if (Math.abs(px - it.x) <= 54 && Math.abs(py - it.y) <= 48) {
            draggingItem = it;
            dragStart = { x: px, y: py };
            api.sfx('pop');
            api.speak(it.good.name);
            break;
          }
        }
      });

      api.onPointerMove((px, py) => {
        if (draggingItem) {
          draggingItem.x = px;
          draggingItem.y = py;
          if (Math.random() < 0.45) {
            dragTrails.push({
              x: px + (Math.random() - 0.5) * 24,
              y: py + (Math.random() - 0.5) * 24,
              r: 4 + Math.random() * 3,
              life: 0.3,
              maxLife: 0.3
            });
            if (dragTrails.length > 16) dragTrails.shift();
          }
        }
      });

      api.onPointerUp((px, py) => {
        if (!draggingItem) return;
        const it = draggingItem;
        draggingItem = null;
        const dist = dragStart ? Math.hypot(px - dragStart.x, py - dragStart.y) : 0;

        const droppedInCart = (
          it.x >= CART_BOX.x - 30 &&
          it.x <= CART_BOX.x + CART_BOX.w + 30 &&
          it.y >= CART_BOX.y - 35
        );

        // 支援拖進推車，也支援幼兒直接輕點商品選購
        if (droppedInCart || dist < 10) {
          tryPutInCart(it);
        } else {
          api.sfx('bounce');
          it.x = it.homeX;
          it.y = it.homeY;
        }
      });

      api.onUpdate((dt) => {
        if (peekTimer > 0 && peekTimer < 500) {
          peekTimer = Math.max(0, peekTimer - dt);
        }
        if (cartBounce > 0) cartBounce = Math.max(0, cartBounce - dt * 3.4);
        if (scanFlash > 0) scanFlash = Math.max(0, scanFlash - dt * 2.8);
        if (voiceWave > 0) voiceWave = Math.max(0, voiceWave - dt * 1.8);
        if (cashierTimer > 0) {
          cashierTimer -= dt;
          if (cashierTimer <= 0 && cartItems.length < needCount) cashierMood = 'happy';
        }
        if (cashierJump > 0) cashierJump = Math.max(0, cashierJump - dt * 3.4);
        if (cashierShake > 0) cashierShake = Math.max(0, cashierShake - dt * 3.5);
        shelfItems.forEach(it => { if (it.shake > 0) it.shake = Math.max(0, it.shake - dt * 3.6); });
        cartItems.forEach(ci => { if (ci.pop > 0) ci.pop = Math.max(0, ci.pop - dt * 3.2); });
        for (let i = dragTrails.length - 1; i >= 0; i--) {
          dragTrails[i].life -= dt;
          if (dragTrails[i].life <= 0) dragTrails.splice(i, 1);
        }
      });

      startOrder();

      api.onRender((ctx, elapsed) => {
        // 全幅 16:9 溫馨明亮超市瓷磚牆面背景
        const wallGrad = ctx.createLinearGradient(0, 0, 0, api.H);
        wallGrad.addColorStop(0, '#FFFBEB');
        wallGrad.addColorStop(0.65, '#FEFCE8');
        wallGrad.addColorStop(1, '#FEF3C7');
        ctx.fillStyle = wallGrad;
        ctx.fillRect(-60, 0, api.W + 120, api.H);

        // 柔和室內磁磚底格線
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.14)';
        ctx.lineWidth = 1.5;
        for (let tx = -40; tx < api.W + 60; tx += 64) {
          ctx.beginPath(); ctx.moveTo(tx, 66); ctx.lineTo(tx, api.H); ctx.stroke();
        }
        ctx.restore();

        // 頂部天空藍橫樑＋童趣紅白條紋超市遮陽棚（Awning）
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(-60, 0, api.W + 120, 66);
        for (let ax = -60, ai = 0; ax < api.W + 80; ax += 46, ai++) {
          ctx.fillStyle = ai % 2 === 0 ? '#FB7185' : '#FFFFFF';
          ctx.beginPath();
          ctx.arc(ax + 23, 66, 23, 0, Math.PI);
          ctx.fill();
        }
        api.draw.text(ctx, '🏪 乖寶寶快樂小超市', 148, 34, 24, '#0369A1');

        // 右上角媽媽購物清單便條紙（自動防爆框字級，4 樣商品也不擠壓！）
        drawGlossyPanel(ctx, api, 305, 8, 470, 50, 16, '#FFFFFF', '#FFFBEB', '#F59E0B', 3);
        if (peekTimer > 0) {
          const summary = shoppingList.map(w => {
            const mark = w.bought ? '✅' : '⬜';
            const label = lv <= 2 ? `${w.emoji}${w.name}` : w.name;
            return `${mark}${label}`;
          }).join('  ');
          drawFitText(ctx, api, `📝 清單：${summary}`, 540, 34, 444, 18, 12, '#1E293B');
        } else {
          drawFitText(ctx, api, `👂 聽力記憶挑戰：已買 ${cartItems.length} / ${needCount} 樣（點左下重聽）`, 540, 34, 444, 18, 12, '#B45309');
        }

        // 兩層立體實木貨架層板（含投影、頂部暖光木紋高光與金屬支架）
        [176, 294].forEach(sy => {
          // 層板投影
          api.draw.roundRect(ctx, 40, sy + 9, api.W - 80, 14, 7, 'rgba(120, 53, 15, 0.16)');
          // 左右金屬三角支架
          ctx.fillStyle = '#94A3B8';
          ctx.fillRect(62, sy + 14, 12, 14);
          ctx.fillRect(api.W - 74, sy + 14, 12, 14);
          // 實木層板漸層＋頂部高光條
          const woodGrad = ctx.createLinearGradient(0, sy, 0, sy + 18);
          woodGrad.addColorStop(0, '#F59E0B');
          woodGrad.addColorStop(0.45, '#D97706');
          woodGrad.addColorStop(1, '#92400E');
          api.draw.roundRect(ctx, 36, sy, api.W - 72, 18, 8, woodGrad, '#78350F', 2);
          api.draw.roundRect(ctx, 44, sy + 2, api.W - 88, 4.5, 2.5, 'rgba(254, 243, 199, 0.72)');
        });

        // 繪製貨架上的立體高光商品卡（hover 浮起金邊＋微呼吸＋答錯溫柔輕晃）
        shelfItems.forEach(it => {
          if (it.inCart || it === draggingItem) return;
          const hover = !draggingItem && Math.abs(api.pointer.x - it.x) <= 50 && Math.abs(api.pointer.y - it.y) <= 44;
          const bob = Math.sin(elapsed * 2.5 + it.phase) * 1.5;
          const shX = it.shake > 0 ? Math.sin(it.shake * Math.PI * 5) * 7 : 0;
          const dy = hover ? -5 : 0;
          const sc = hover ? 1.06 : 1;

          ctx.save();
          ctx.translate(it.x + shX, it.y + dy + bob);
          ctx.scale(sc, sc);
          api.draw.roundRect(ctx, -48, -40, 96, 86, 18, 'rgba(15, 23, 42, 0.12)');
          api.draw.roundRect(ctx, -48, -44, 96, 86, 18, '#FFFFFF', hover ? '#F59E0B' : '#BAE6FD', hover ? 4 : 3);
          // 貨架頂部玻璃反光高光帶
          ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
          api.draw.roundRect(ctx, -40, -39, 80, 18, 8, 'rgba(224, 242, 254, 0.45)');
          api.draw.emoji(ctx, it.good.emoji, 0, -10, 46);
          drawFitText(ctx, api, it.good.name, 0, 27, 84, 17, 13, '#1E293B');
          ctx.restore();
        });

        // 左下角「再聽一次媽媽清單」大按鈕（hover浮起＋聲波擴散圈）
        const listenHover = api.pointer.x >= 28 && api.pointer.x <= 200 && api.pointer.y >= 368 && api.pointer.y <= 454;
        if (voiceWave > 0) {
          const wp = 1 - voiceWave;
          ctx.save();
          ctx.globalAlpha = Math.max(0, voiceWave * 0.6);
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(114, 411, 48 + wp * 38, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        api.draw.pillButton(ctx, 28, 368, 172, 86, '🔊 再聽清單', '#3B82F6', '#FFFFFF', listenHover);

        // 中央下方購物推車籃（放入商品時整車Ｑ彈果凍回彈！含手把、滾輪、高光與拖曳靠近亮框）
        const cartHoverDrop = draggingItem &&
          draggingItem.x >= CART_BOX.x - 30 && draggingItem.x <= CART_BOX.x + CART_BOX.w + 30 &&
          draggingItem.y >= CART_BOX.y - 35;
        const cBounceSX = 1 + (cartBounce > 0 ? Math.sin(cartBounce * Math.PI * 2) * 0.08 : 0);
        const cBounceSY = 1 - (cartBounce > 0 ? Math.sin(cartBounce * Math.PI * 2) * 0.09 : 0);
        const cartCX = CART_BOX.x + CART_BOX.w / 2;
        const cartCY = CART_BOX.y + CART_BOX.h / 2;

        ctx.save();
        ctx.translate(cartCX, cartCY);
        ctx.scale(cBounceSX, cBounceSY);
        ctx.translate(-cartCX, -cartCY);

        // 紅色推車握把
        ctx.save();
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(CART_BOX.x, CART_BOX.y + 24);
        ctx.lineTo(CART_BOX.x - 16, CART_BOX.y - 6);
        ctx.stroke();
        api.draw.roundRect(ctx, CART_BOX.x - 24, CART_BOX.y - 12, 20, 10, 5, '#DC2626', '#FFFFFF', 2);
        ctx.restore();

        // 推車立體車籃與底部滾輪
        api.draw.roundRect(ctx, CART_BOX.x, CART_BOX.y + 6, CART_BOX.w, CART_BOX.h, 24, 'rgba(15,23,42,0.16)');
        api.draw.roundRect(
          ctx,
          CART_BOX.x,
          CART_BOX.y,
          CART_BOX.w,
          CART_BOX.h,
          24,
          cartHoverDrop ? '#FEF9C3' : '#F1F5F9',
          cartHoverDrop ? '#22C55E' : '#EF4444',
          5
        );
        api.draw.glossyBall(ctx, CART_BOX.x + 56, CART_BOX.y + CART_BOX.h + 4, 12, '#334155', '#E2E8F0');
        api.draw.glossyBall(ctx, CART_BOX.x + CART_BOX.w - 56, CART_BOX.y + CART_BOX.h + 4, 12, '#334155', '#E2E8F0');
        // 購物車網格線裝飾
        ctx.save();
        ctx.strokeStyle = 'rgba(148,163,184,0.45)';
        ctx.lineWidth = 2;
        for (let gx = CART_BOX.x + 35; gx < CART_BOX.x + CART_BOX.w; gx += 35) {
          ctx.beginPath(); ctx.moveTo(gx, CART_BOX.y + 36); ctx.lineTo(gx, CART_BOX.y + CART_BOX.h - 8); ctx.stroke();
        }
        ctx.restore();
        drawFitText(
          ctx,
          api,
          `🛒 購物推車（點選或拖進這裡 ${cartItems.length}/${needCount}）`,
          CART_BOX.x + CART_BOX.w / 2,
          CART_BOX.y + 22,
          CART_BOX.w - 20,
          17,
          13,
          '#B91C1C'
        );

        // 車內已買商品（每樣跳入時果凍縮放回彈！）
        cartItems.forEach((ci, idx) => {
          const itemStep = needCount <= 3 ? 86 : 74;
          const itemStartX = CART_BOX.x + CART_BOX.w / 2 - ((needCount - 1) * itemStep) / 2;
          const cx = itemStartX + idx * itemStep;
          const cy = CART_BOX.y + 82;
          const popSc = 1 + (ci.pop > 0 ? Math.sin(ci.pop * Math.PI) * 0.28 : 0);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(popSc, popSc);
          api.draw.roundRect(ctx, -31, -30, 62, 60, 14, '#DCFCE7', '#22C55E', 3);
          api.draw.emoji(ctx, ci.good.emoji, 0, 0, 40);
          ctx.restore();
        });
        ctx.restore();

        // 右下角手繪卡通微笑收銀員姊姊（呼吸眨眼＋買對跳躍＋拿錯溫柔搖頭）與條碼掃描收銀機
        drawGlossyPanel(ctx, api, 598, 350, 176, 126, 22, '#FFFBEB', '#FEF3C7', '#F59E0B', 4);
        const cJumpY = cashierJump > 0 ? -Math.sin(cashierJump * Math.PI) * 10 : 0;
        const cShakeX = cashierShake > 0 ? Math.sin(cashierShake * Math.PI * 5) * 5 : 0;
        const cBreath = Math.sin(elapsed * 3.8) * 0.03;
        const cBlink = (elapsed % 3.7) < 0.14;

        ctx.save();
        const cx = 648 + cShakeX;
        const cy = 402 + cJumpY;
        ctx.translate(cx, cy);
        ctx.scale(1 - cBreath * 0.5, 1 + cBreath);
        // 俏麗棕髮
        ctx.fillStyle = '#78350F';
        ctx.beginPath(); ctx.arc(0, -2, 24, 0, Math.PI * 2); ctx.fill();
        // 綠色制服與黃圍裙
        api.draw.roundRect(ctx, -22, 16, 44, 28, 12, '#16A34A', '#FFFFFF', 2);
        api.draw.roundRect(ctx, -13, 20, 26, 22, 6, '#FDE047');
        // 粉嫩圓臉與可愛五官
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
        // 超市綠遮陽帽
        api.draw.roundRect(ctx, -20, -21, 40, 10, 5, '#22C55E', '#FFFFFF', 2);
        api.draw.roundRect(ctx, -23, -14, 46, 5, 2.5, '#15803D');
        const cmood = (cartItems.length >= needCount || cashierMood === 'excited')
          ? 'excited'
          : (cashierMood === 'oops' ? 'surprised' : (cBlink ? 'wink' : 'happy'));
        api.draw.cuteFace(ctx, 0, 3, 16, cmood);
        ctx.restore();

        // 右側立體條碼收銀機（掃描成功發出綠光雷射掃描線！）
        ctx.save();
        const rx = 724;
        const ry = 414;
        if (scanFlash > 0) {
          ctx.fillStyle = `rgba(74, 222, 128, ${(scanFlash * 0.45).toFixed(2)})`;
          ctx.beginPath();
          ctx.moveTo(rx - 26, ry - 4);
          ctx.lineTo(CART_BOX.x + CART_BOX.w - 18, CART_BOX.y + 42);
          ctx.lineTo(CART_BOX.x + CART_BOX.w - 18, CART_BOX.y + 92);
          ctx.closePath();
          ctx.fill();
        }
        api.draw.roundRect(ctx, rx - 28, ry - 8, 56, 34, 8, '#38BDF8', '#0284C7', 2.5);
        api.draw.roundRect(ctx, rx - 20, ry - 28, 40, 22, 6, '#0F172A', '#FFFFFF', 2);
        api.draw.text(ctx, cartItems.length >= needCount ? 'OK!' : (scanFlash > 0.3 ? '嗶!' : `$${cartItems.length}`), rx, ry - 17, 12, '#4ADE80');
        ['#FACC15', '#F472B6', '#4ADE80'].forEach((kc, ki) => {
          api.draw.roundRect(ctx, rx - 18 + ki * 13, ry + 2, 10, 8, 2, kc);
        });
        ctx.restore();
        api.draw.roundRect(ctx, 610, 442, 152, 26, 10, '#F59E0B');
        api.draw.text(ctx, '💚 快樂收銀檯', 686, 455, 15, '#FFFFFF');

        // 拖曳星塵軌跡與被拖曳放大發光的商品卡
        dragTrails.forEach(tr => {
          const a = Math.max(0, tr.life / tr.maxLife);
          ctx.save();
          ctx.globalAlpha = a * 0.8;
          api.draw.star(ctx, tr.x, tr.y, Math.max(2, tr.r * a), Math.max(1, tr.r * 0.45 * a), 5, '#FACC15', '#FFFFFF');
          ctx.restore();
        });
        if (draggingItem) {
          ctx.save();
          ctx.translate(draggingItem.x, draggingItem.y);
          ctx.scale(1.08, 1.08);
          api.draw.roundRect(ctx, -52, -40, 104, 94, 20, 'rgba(15,23,42,0.22)');
          api.draw.roundRect(ctx, -52, -48, 104, 94, 20, '#FEF9C3', '#F59E0B', 4);
          api.draw.emoji(ctx, draggingItem.good.emoji, 0, -10, 52);
          drawFitText(ctx, api, draggingItem.good.name, 0, 30, 90, 18, 14, '#1E293B');
          ctx.restore();
        }
      });
    }
  });
})();
