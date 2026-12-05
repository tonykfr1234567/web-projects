/**
 * 第 9 包：🕹️ 街機運動與夜市遊樂場樂園 (Games 081 - 090)
 * 收錄 10 款反應、運動競技與臺灣夜市遊樂場爆款街機小遊戲！
 * 電影級光影層次、細膩物理粒子、極致互動打擊感、臺灣正體中文語音鼓勵與 1～10 關遞增挑戰！
 */
(function () {
  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function safeR(r) {
    return Math.max(0.5, Number.isFinite(r) ? r : 0.5);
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

  function setAudioIntensity(val) {
    if (typeof window !== 'undefined' && window.KidsAudio && typeof window.KidsAudio.setIntensity === 'function') {
      window.KidsAudio.setIntensity(clamp(val, 0, 1));
    }
  }

  function drawRadialGlow(ctx, x, y, r, innerCol, outerCol) {
    const rad = safeR(r);
    const g = ctx.createRadialGradient(x, y, safeR(rad * 0.05), x, y, rad);
    g.addColorStop(0, innerCol);
    g.addColorStop(1, outerCol || 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawStarburst(ctx, x, y, r, rot, color, rays) {
    const rad = safeR(r);
    const count = rays || 4;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.fillStyle = color || '#FEF08A';
    ctx.beginPath();
    for (let i = 0; i < count * 2; i++) {
      const dist = i % 2 === 0 ? rad : rad * 0.24;
      const ang = (i * Math.PI) / count;
      const px = Math.cos(ang) * dist;
      const py = Math.sin(ang) * dist;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ===========================================================================
  // 081 遊樂場開心打地鼠
  // ===========================================================================
  registerGame({
    id: 'g081',
    num: 81,
    title: '遊樂場開心打地鼠',
    category: 'arcade',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 3–12歲',
    sourceTag: '湯姆熊必玩',
    icon: '🔨',
    bgmTrack: 9,
    rulesText: '敲中鑽出來的地鼠得分！黃金皇冠地鼠加 30 分、安全帽地鼠要敲兩下，千萬別敲到抱愛心的小白兔喔！',
    setup(api) {
      const lv = api.level;
      const goalScore = 80 + lv * 30;
      let score = 0;
      let combo = 0;
      let won = false;
      let shakeTime = 0;
      let comboGlow = 0;

      // 建立 3x3 樹洞座標
      const holes = [];
      const startX = 210;
      const startY = 148;
      const gapX = 190;
      const gapY = 122;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          holes.push({
            idx: r * 3 + c,
            x: startX + c * gapX,
            y: startY + r * gapY,
            popDust: 0,
            occupant: null // { type, hp, maxHp, popProgress, state, holdTimer, hitFlash, squash }
          });
        }
      }

      const flyingHelmets = [];
      const hitWaves = [];
      const hitSparks = [];
      const dirtClods = [];
      let hammerSwing = 0;
      let hammerImpactFlash = 0;
      let spawnCooldown = 0.25;

      api.setScore(score, `目標 ${goalScore} 分`);
      api.setPrompt('瞄準樹洞鑽出來的地鼠敲下去！小心別敲到抱愛心的小白兔喔！', true);
      setAudioIntensity(0.32);
      if (typeof api.onCleanup === 'function') {
        api.onCleanup(() => setAudioIntensity(0.25));
      }

      function emitDirt(x, y, count) {
        for (let i = 0; i < count; i++) {
          const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
          const spd = 65 + Math.random() * 125;
          dirtClods.push({
            x: x + (Math.random() - 0.5) * 38,
            y: y + 4,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            r: 2.5 + Math.random() * 3.5,
            color: i % 3 === 0 ? '#854D0E' : (i % 3 === 1 ? '#B45309' : '#D97706'),
            life: 0.35 + Math.random() * 0.25,
            maxLife: 0.6
          });
        }
      }

      function emitImpactSparks(x, y, palette, count, burstR) {
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
          const spd = 110 + Math.random() * (burstR || 190);
          hitSparks.push({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 35,
            r: 4 + Math.random() * 6,
            rot: Math.random() * Math.PI,
            color: palette[i % palette.length],
            star: i % 2 === 0,
            life: 0.28 + Math.random() * 0.24,
            maxLife: 0.52
          });
        }
      }

      function spawnMole() {
        const emptyHoles = holes.filter(h => !h.occupant);
        if (emptyHoles.length === 0) return;
        const hole = emptyHoles[Math.floor(Math.random() * emptyHoles.length)];

        const roll = Math.random();
        let type = 'normal';
        let hp = 1;
        if (roll < 0.16 + lv * 0.01) {
          type = 'rabbit';
        } else if (roll < 0.34 + lv * 0.015) {
          type = 'gold';
        } else if (lv >= 2 && roll < 0.56 + lv * 0.02) {
          type = 'helmet';
          hp = 2;
        }

        const holdDuration = Math.max(0.65, (type === 'gold' ? 1.15 : 1.55) - lv * 0.065);
        hole.popDust = 1.0;
        emitDirt(hole.x, hole.y, 7);
        hole.occupant = {
          type,
          hp,
          maxHp: hp,
          popProgress: 0, // 0(洞底) -> 1(完全探出)
          state: 'rising', // 'rising' | 'up' | 'hiding' | 'bonked'
          holdTimer: holdDuration,
          hitFlash: 0,
          squash: 0
        };
      }

      // 開場先冒出兩隻地鼠
      spawnMole();
      spawnMole();

      function whackAt(px, py) {
        if (won) return;
        api.pointer.x = px;
        api.pointer.y = py;
        hammerSwing = 1.0;
        hammerImpactFlash = 0.22;
        hitWaves.push({ x: px, y: py, r: 8, maxR: 62, life: 0.26, maxLife: 0.26, color: '#FEF08A', rays: 0 });

        for (let i = 0; i < holes.length; i++) {
          const h = holes[i];
          const occ = h.occupant;
          if (!occ || occ.state === 'bonked' || occ.popProgress < 0.22) continue;

          const moleCenterY = h.y - 24 * occ.popProgress;
          const dx = px - h.x;
          const dy = py - moleCenterY;
          if (dx * dx + dy * dy <= 70 * 70) {
            if (occ.type === 'rabbit') {
              // 敲到抱愛心小白兔
              combo = 0;
              comboGlow = 0;
              score = Math.max(0, score - 10);
              occ.state = 'hiding';
              shakeTime = 0.25;
              setAudioIntensity(0.28);
              safeShake(api, 3.8);
              safeFlash(api, '#FDA4AF', 0.22);
              hitWaves.push({ x: h.x, y: moleCenterY, r: 10, maxR: 78, life: 0.3, maxLife: 0.3, color: '#FB7185', rays: 6 });
              api.sfx('wrong');
              api.particles(h.x, moleCenterY, ['#FDA4AF', '#FB7185'], 16);
              api.popupText(h.x, moleCenterY - 25, '別敲小白兔 -10', '#E11D48');
              api.speak('哎呀！不要敲到抱愛心的小白兔喔！');
              api.setScore(score, `目標 ${goalScore} 分`);
            } else if (occ.type === 'helmet' && occ.hp > 1) {
              // 敲飛安全帽第一下
              occ.hp = 1;
              occ.hitFlash = 0.24;
              occ.squash = 1.0;
              occ.holdTimer = Math.max(occ.holdTimer, 0.75);
              shakeTime = 0.14;
              safeHitstop(api, 0.025);
              safeShake(api, 3.5);
              safeFlash(api, '#E0F2FE', 0.16);
              hitWaves.push({ x: h.x, y: moleCenterY - 14, r: 12, maxR: 88, life: 0.3, maxLife: 0.3, color: '#38BDF8', rays: 8 });
              emitImpactSparks(h.x, moleCenterY - 18, ['#FFFFFF', '#FDE047', '#38BDF8'], 12, 220);
              flyingHelmets.push({
                x: h.x,
                y: moleCenterY - 26,
                vx: (Math.random() > 0.5 ? 1 : -1) * (125 + Math.random() * 85),
                vy: -295,
                rot: 0,
                life: 0.78,
                trail: []
              });
              api.sfx('bounce');
              api.particles(h.x, moleCenterY - 18, ['#FACC15', '#E2E8F0', '#38BDF8'], 14);
              api.popupText(h.x, moleCenterY - 32, '安全帽飛走！再敲一下！', '#0284C7');
              api.speak('安全帽飛走囉，再敲一下！', { rate: 1.12 });
            } else {
              // 成功擊中地鼠
              combo++;
              comboGlow = Math.min(1, 0.35 + combo * 0.16);
              setAudioIntensity(Math.min(1, 0.35 + combo * 0.09));
              const pts = occ.type === 'gold' ? 30 : (occ.type === 'helmet' ? 20 : 10);
              const bonus = combo >= 4 ? 5 : 0;
              const gain = pts + bonus;
              score += gain;
              occ.state = 'bonked';
              occ.squash = 1.0;
              occ.holdTimer = 0.3;
              shakeTime = occ.type === 'gold' ? 0.22 : 0.16;

              if (occ.type === 'gold') {
                safeHitstop(api, 0.04);
                safeFlash(api, '#FEF08A', 0.26);
                safeShake(api, 5.2);
                hitWaves.push({ x: h.x, y: moleCenterY, r: 12, maxR: 124, life: 0.38, maxLife: 0.38, color: '#FACC15', rays: 12 });
                hitWaves.push({ x: h.x, y: moleCenterY, r: 6, maxR: 82, life: 0.28, maxLife: 0.28, color: '#FFFFFF', rays: 0 });
                emitImpactSparks(h.x, moleCenterY, ['#FEF08A', '#FACC15', '#F59E0B', '#FFFFFF'], 18, 250);
                api.sfx('coin');
                api.particles(h.x, moleCenterY, ['#FACC15', '#FEF08A', '#F59E0B', '#FFFFFF'], 32);
                api.popupText(h.x, moleCenterY - 28, `👑 黃金地鼠 +${gain}`, '#D97706');
                api.speak('哇！黃金皇冠地鼠加三十分！', { rate: 1.08 });
              } else {
                safeHitstop(api, combo >= 4 ? 0.028 : 0.018);
                safeShake(api, combo >= 4 ? 4.2 : 2.8);
                if (combo >= 4) safeFlash(api, '#FDE68A', 0.14);
                hitWaves.push({
                  x: h.x,
                  y: moleCenterY,
                  r: 10,
                  maxR: combo >= 3 ? 98 : 80,
                  life: 0.32,
                  maxLife: 0.32,
                  color: combo >= 3 ? '#FB923C' : '#FACC15',
                  rays: combo >= 3 ? 10 : 6
                });
                emitImpactSparks(h.x, moleCenterY, ['#4ADE80', '#FACC15', '#38BDF8', '#FFFFFF'], combo >= 3 ? 14 : 10, 200);
                api.sfx('pop');
                api.particles(h.x, moleCenterY, ['#4ADE80', '#FACC15', '#38BDF8'], 20);
                api.popupText(
                  h.x,
                  moleCenterY - 26,
                  combo >= 3 ? `${combo}連擊！+${gain}` : `+${gain}`,
                  '#16A34A'
                );
                if (combo === 3 || combo === 6 || combo === 10) {
                  api.speak(`好厲害！連擊 ${combo} 次！`, { rate: 1.1 });
                }
              }

              emitDirt(h.x, h.y, 6);
              api.setScore(score, `目標 ${goalScore} 分`);
              if (score >= goalScore && !won) {
                won = true;
                safeFlash(api, '#FEF08A', 0.3);
                api.setTimeout(() => {
                  api.winLevel(3, score, '神鎚小高手！地鼠通通被你收服啦！');
                }, 380);
              }
            }
            return;
          }
        }

        // 揮空輕音效
        api.sfx('click');
      }

      api.onPointerDown((px, py) => whackAt(px, py));

      api.onUpdate((dt) => {
        if (hammerSwing > 0) hammerSwing = Math.max(0, hammerSwing - dt * 5.5);
        if (hammerImpactFlash > 0) hammerImpactFlash = Math.max(0, hammerImpactFlash - dt);
        if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
        if (comboGlow > 0) comboGlow = Math.max(0, comboGlow - dt * 0.35);

        const maxActive = Math.min(5, 2 + Math.floor(lv / 2));
        const activeCount = holes.filter(h => h.occupant !== null).length;
        spawnCooldown -= dt;
        if (spawnCooldown <= 0 && activeCount < maxActive && !won) {
          spawnMole();
          if (lv >= 5 && Math.random() < 0.35 && activeCount + 1 < maxActive) {
            spawnMole();
          }
          spawnCooldown = Math.max(0.32, 0.82 - lv * 0.045);
        }

        api.clearHotspots();
        holes.forEach(h => {
          if (h.popDust > 0) h.popDust = Math.max(0, h.popDust - dt * 2.5);
          const occ = h.occupant;
          if (!occ) return;
          if (occ.hitFlash > 0) occ.hitFlash = Math.max(0, occ.hitFlash - dt);
          if (occ.squash > 0) occ.squash = Math.max(0, occ.squash - dt * 4.5);

          const speed = 4.2 + lv * 0.25;
          if (occ.state === 'rising') {
            occ.popProgress = Math.min(1, occ.popProgress + speed * dt);
            if (occ.popProgress >= 1) occ.state = 'up';
          } else if (occ.state === 'up') {
            occ.holdTimer -= dt;
            if (occ.holdTimer <= 0) occ.state = 'hiding';
          } else if (occ.state === 'hiding') {
            occ.popProgress -= speed * dt;
            if (occ.popProgress <= 0) {
              h.occupant = null;
              return;
            }
          } else if (occ.state === 'bonked') {
            occ.holdTimer -= dt;
            occ.popProgress = Math.max(0, occ.popProgress - 3.2 * dt);
            if (occ.holdTimer <= 0) {
              h.occupant = null;
              return;
            }
          }

          const label = occ.type === 'rabbit'
            ? '愛心小白兔，不能敲喔'
            : (occ.type === 'gold' ? '黃金皇冠地鼠' : (occ.type === 'helmet' ? '安全帽地鼠' : '調皮小地鼠'));
          api.addHotspot('hole_' + h.idx, h.x - 58, h.y - 68, 116, 100, label, null, false);
        });

        for (let i = flyingHelmets.length - 1; i >= 0; i--) {
          const fh = flyingHelmets[i];
          fh.trail.push({ x: fh.x, y: fh.y });
          if (fh.trail.length > 7) fh.trail.shift();
          fh.x += fh.vx * dt;
          fh.y += fh.vy * dt;
          fh.vy += 680 * dt;
          fh.rot += 9.5 * dt;
          fh.life -= dt;
          if (fh.life <= 0) flyingHelmets.splice(i, 1);
        }

        for (let i = hitWaves.length - 1; i >= 0; i--) {
          const w = hitWaves[i];
          w.life -= dt;
          const prog = 1 - clamp(w.life / Math.max(0.05, w.maxLife), 0, 1);
          w.r = 8 + (w.maxR - 8) * (1 - Math.pow(1 - prog, 2.2));
          if (w.life <= 0) hitWaves.splice(i, 1);
        }

        for (let i = hitSparks.length - 1; i >= 0; i--) {
          const sp = hitSparks[i];
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vx *= Math.pow(0.92, dt * 60);
          sp.vy += 320 * dt;
          sp.rot += 7 * dt;
          sp.life -= dt;
          if (sp.life <= 0) hitSparks.splice(i, 1);
        }

        for (let i = dirtClods.length - 1; i >= 0; i--) {
          const d = dirtClods[i];
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.vy += 520 * dt;
          d.life -= dt;
          if (d.life <= 0) dirtClods.splice(i, 1);
        }
      });

      // 純手繪立體黃色工程安全帽（零缺字風險、戴在地鼠頭上超立體！）
      function drawHardHat(ctx, x, y, r, rot) {
        const sr = safeR(r);
        ctx.save();
        ctx.translate(x, y);
        if (rot) ctx.rotate(rot);
        // 帽盔半圓主體
        ctx.beginPath();
        ctx.arc(0, sr * 0.16, safeR(sr * 0.86), Math.PI, 0);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, -sr * 0.72, 0, sr * 0.2);
        g.addColorStop(0, '#FEF9C3');
        g.addColorStop(0.5, '#FACC15');
        g.addColorStop(1, '#CA8A04');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = Math.max(2, sr * 0.1);
        ctx.strokeStyle = '#78350F';
        ctx.stroke();
        // 帽頂立體強化中脊與側邊高光
        api.draw.roundRect(ctx, -sr * 0.16, -sr * 0.76, sr * 0.32, sr * 0.82, sr * 0.12, '#FDE047', '#A16207', Math.max(1.5, sr * 0.07));
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.beginPath();
        ctx.ellipse(-sr * 0.42, -sr * 0.28, safeR(sr * 0.18), safeR(sr * 0.09), -0.45, 0, Math.PI * 2);
        ctx.fill();
        // 立體寬帽簷
        api.draw.roundRect(ctx, -sr * 1.05, sr * 0.08, sr * 2.1, sr * 0.28, sr * 0.14, '#EAB308', '#78350F', Math.max(2, sr * 0.09));
        // 安全帽正面小星星徽章
        api.draw.star(ctx, 0, -sr * 0.22, sr * 0.22, sr * 0.1, 5, '#FFFBEB', '#B45309');
        ctx.restore();
      }

      // 純手繪可愛圓滾滾小地鼠與粉嫩愛心小白兔（電影級立體光影與彈性動態）
      function drawCritter(ctx, occ, x, y, elapsed) {
        ctx.save();
        ctx.translate(x, y);
        const bonked = occ.state === 'bonked';
        if (bonked) {
          ctx.rotate(Math.sin(elapsed * 32) * 0.18);
          ctx.scale(1.12, 0.84);
        } else if (occ.squash > 0) {
          ctx.scale(1 + occ.squash * 0.12, 1 - occ.squash * 0.12);
        } else {
          const breathe = Math.sin(elapsed * 6.5) * 0.025;
          ctx.scale(1 + breathe, 1 - breathe);
        }

        if (occ.type === 'rabbit') {
          // 柔和粉紅保護光暈
          drawRadialGlow(ctx, 0, 2, 46, 'rgba(251, 113, 133, 0.26)', 'rgba(251, 113, 133, 0)');
          // 長耳愛心小白兔
          [-14, 14].forEach((ex, idx) => {
            ctx.save();
            ctx.translate(ex, -28);
            ctx.rotate((idx === 0 ? -0.16 : 0.16) + Math.sin(elapsed * 5 + idx) * 0.06);
            api.draw.roundRect(ctx, -8, -22, 16, 32, 8, '#FFFFFF', '#F472B6', 2.5);
            api.draw.roundRect(ctx, -4, -17, 8, 22, 4, '#FBCFE8');
            ctx.restore();
          });
          // 白兔圓臉與立體漸層身體
          const rg = ctx.createLinearGradient(-28, -18, 28, 36);
          rg.addColorStop(0, '#FFFFFF');
          rg.addColorStop(1, '#FCE7F3');
          api.draw.roundRect(ctx, -28, -18, 56, 58, 26, rg, '#FDA4AF', 3);
          api.draw.cuteFace(ctx, 0, -2, 24, 'happy');
          // 抱著粉紅立體大愛心（帶高光）
          ctx.save();
          ctx.translate(0, 18 + Math.sin(elapsed * 6) * 2);
          ctx.fillStyle = '#FB7185';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 10);
          ctx.bezierCurveTo(-16, -2, -14, -14, 0, -6);
          ctx.bezierCurveTo(14, -14, 16, -2, 0, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.beginPath();
          ctx.ellipse(-5, -3, 3.2, 1.8, -0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          const isGold = occ.type === 'gold';
          const strokeCol = occ.hitFlash > 0 ? '#EF4444' : (isGold ? '#B45309' : '#78350F');

          // 黃金地鼠專屬旋轉聖光光芒與閃耀粒子環
          if (isGold) {
            ctx.save();
            ctx.rotate(elapsed * 1.8);
            for (let ri = 0; ri < 8; ri++) {
              ctx.rotate(Math.PI / 4);
              const rayG = ctx.createLinearGradient(0, 0, 0, -54);
              rayG.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
              rayG.addColorStop(1, 'rgba(254, 240, 138, 0)');
              ctx.fillStyle = rayG;
              ctx.beginPath();
              ctx.moveTo(-4, 0);
              ctx.lineTo(4, 0);
              ctx.lineTo(10, -54);
              ctx.lineTo(-10, -54);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
          }

          // 圓耳朵可愛小地鼠
          const earCol = isGold ? '#F59E0B' : '#B45309';
          [-22, 22].forEach(ex => {
            ctx.beginPath();
            ctx.arc(ex, -18, 10, 0, Math.PI * 2);
            ctx.fillStyle = earCol;
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = strokeCol;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(ex, -18, 5, 0, Math.PI * 2);
            ctx.fillStyle = isGold ? '#FEF08A' : '#FDBA74';
            ctx.fill();
          });
          // 立體受光圓滾滾身體
          const bg = ctx.createLinearGradient(-28, -22, 28, 40);
          if (isGold) {
            bg.addColorStop(0, '#FEF08A');
            bg.addColorStop(0.45, '#FACC15');
            bg.addColorStop(1, '#D97706');
          } else {
            bg.addColorStop(0, '#D97706');
            bg.addColorStop(0.55, '#B45309');
            bg.addColorStop(1, '#78350F');
          }
          api.draw.roundRect(ctx, -30, -22, 60, 66, 28, bg, strokeCol, 3);
          // 額頭受光高光斑
          ctx.fillStyle = isGold ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.22)';
          ctx.beginPath();
          ctx.ellipse(-11, -12, 10, 5, -0.4, 0, Math.PI * 2);
          ctx.fill();
          // 淺色肚皮
          ctx.fillStyle = isGold ? '#FEF9C3' : '#FDE68A';
          ctx.beginPath();
          ctx.ellipse(0, 14, 20, 22, 0, 0, Math.PI * 2);
          ctx.fill();
          // 五官表情與可愛小門牙、粉紅鼻頭
          api.draw.cuteFace(ctx, 0, -4, 25, bonked ? 'surprised' : 'happy');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(-4, 4, 8, 6);
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.ellipse(0, -3, 5, 3.5, 0, 0, Math.PI * 2);
          ctx.fill();

          if (isGold) {
            api.draw.emoji(ctx, '👑', 0, -35 + Math.sin(elapsed * 8) * 1.5, 32, -0.06);
            // 圍繞黃金地鼠閃爍的星芒光點
            for (let si = 0; si < 3; si++) {
              const sa = elapsed * 3.2 + (si * Math.PI * 2) / 3;
              const sx = Math.cos(sa) * 34;
              const sy = -10 + Math.sin(sa) * 20;
              drawStarburst(ctx, sx, sy, 6 + Math.sin(elapsed * 9 + si) * 2, elapsed * 4, '#FFFBEB', 4);
            }
          } else if (occ.type === 'helmet' && occ.hp > 1) {
            drawHardHat(ctx, 0, -24, 27, 0);
          }
          if (bonked) {
            api.draw.star(ctx, -20, -34, 10, 4.8, 5, '#FACC15', '#FFFFFF');
            api.draw.star(ctx, 20, -34, 10, 4.8, 5, '#38BDF8', '#FFFFFF');
            drawStarburst(ctx, 0, -38, 12, elapsed * 8, '#FFFBEB', 4);
          }
        }
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        ctx.save();
        if (shakeTime > 0) {
          ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
        }

        api.draw.bg(ctx, 'meadow', elapsed);

        // 街機木質立體底座外投影與核桃木外框
        api.draw.roundRect(ctx, 84, 72, 632, 408, 34, 'rgba(15, 23, 42, 0.22)');
        const frameG = ctx.createLinearGradient(88, 68, 88, 474);
        frameG.addColorStop(0, '#F59E0B');
        frameG.addColorStop(0.5, '#B45309');
        frameG.addColorStop(1, '#78350F');
        api.draw.roundRect(ctx, 88, 68, 624, 405, 32, frameG, '#FEF08A', 4);

        // 連擊發光邊框能量環（combo >= 3 閃耀火橘金光）
        if (combo >= 3 || comboGlow > 0.05) {
          ctx.save();
          ctx.shadowColor = combo >= 5 ? '#FACC15' : '#FB923C';
          ctx.shadowBlur = 18 + Math.sin(elapsed * 12) * 6;
          api.draw.roundRect(
            ctx,
            92,
            72,
            616,
            397,
            30,
            null,
            combo >= 5 ? 'rgba(254, 240, 138, 0.92)' : 'rgba(251, 146, 60, 0.8)',
            4
          );
          ctx.restore();
        }

        // 翠綠立體草地台面（受光漸層＋斜射陽光體積光束）
        const turfG = ctx.createLinearGradient(102, 80, 102, 461);
        turfG.addColorStop(0, '#BBF7D0');
        turfG.addColorStop(0.42, '#86EFAC');
        turfG.addColorStop(1, '#4ADE80');
        api.draw.roundRect(ctx, 102, 80, 596, 381, 26, turfG, '#15803D', 3.5);

        // 草地內層斜射溫暖體積光束
        ctx.save();
        ctx.beginPath();
        ctx.rect(104, 82, 592, 377);
        ctx.clip();
        for (let bi = 0; bi < 3; bi++) {
          const bx = 180 + bi * 185 + Math.sin(elapsed * 0.7 + bi) * 16;
          const beamG = ctx.createLinearGradient(bx, 80, bx - 90, 460);
          beamG.addColorStop(0, 'rgba(255, 251, 235, 0.24)');
          beamG.addColorStop(1, 'rgba(255, 251, 235, 0)');
          ctx.fillStyle = beamG;
          ctx.beginPath();
          ctx.moveTo(bx, 80);
          ctx.lineTo(bx + 78, 80);
          ctx.lineTo(bx - 28, 462);
          ctx.lineTo(bx - 104, 462);
          ctx.closePath();
          ctx.fill();
        }
        // 台面四角裝飾小花與亮銀金屬鉚釘
        [[116, 94], [684, 94], [116, 447], [684, 447]].forEach(([rx, ry]) => {
          api.draw.glossyBall(ctx, rx, ry, 5.5, '#FACC15', '#92400E');
        });
        ctx.restore();

        // 上方精緻手繪圖例提示條（零系統生僻字元）
        api.draw.roundRect(ctx, 118, 12, 540, 44, 22, 'rgba(255,255,255,0.96)', '#F59E0B', 3);
        api.draw.emoji(ctx, '🐹', 152, 34, 26);
        api.draw.text(ctx, '+10', 184, 35, 18, '#1E293B');
        api.draw.emoji(ctx, '👑', 240, 33, 26);
        api.draw.text(ctx, '+30', 274, 35, 18, '#D97706');
        drawHardHat(ctx, 336, 35, 14, 0);
        api.draw.text(ctx, '敲2下', 384, 35, 18, '#0369A1');
        api.draw.emoji(ctx, '🐰', 452, 33, 26);
        api.draw.text(ctx, '愛心兔別敲！', 536, 35, 18, '#E11D48');

        if (combo >= 2) {
          ctx.save();
          const pulse = 1 + Math.sin(elapsed * 12) * 0.04;
          ctx.translate(726, 34);
          ctx.scale(pulse, pulse);
          api.draw.pillButton(ctx, -60, -20, 120, 40, `🔥 ${combo} 連擊`, combo >= 5 ? '#EAB308' : '#F97316', '#FFFFFF', false);
          ctx.restore();
        }

        // 繪製 9 宮格立體樹洞與地鼠
        holes.forEach(h => {
          ctx.save();
          // 樹洞底部接地深色柔和投影
          ctx.fillStyle = 'rgba(20, 83, 45, 0.28)';
          ctx.beginPath();
          ctx.ellipse(h.x, h.y + 15, 69, 28, 0, 0, Math.PI * 2);
          ctx.fill();

          // 立體受光土坡外圈（上淺下深）
          const moundG = ctx.createLinearGradient(h.x, h.y - 20, h.x, h.y + 34);
          moundG.addColorStop(0, '#D97706');
          moundG.addColorStop(0.55, '#B45309');
          moundG.addColorStop(1, '#78350F');
          ctx.fillStyle = moundG;
          ctx.beginPath();
          ctx.ellipse(h.x, h.y + 8, 65, 26, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#78350F';
          ctx.stroke();

          // 黑色立體深洞內部（內壁陰影層次）
          const pitG = ctx.createRadialGradient(h.x, h.y + 9, 6, h.x, h.y + 4, 54);
          pitG.addColorStop(0, '#0F0904');
          pitG.addColorStop(0.7, '#291709');
          pitG.addColorStop(1, '#451A03');
          ctx.fillStyle = pitG;
          ctx.beginPath();
          ctx.ellipse(h.x, h.y + 4, 53, 20, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 地鼠裁切區域（從洞口往上探頭）
          const occ = h.occupant;
          if (occ && occ.popProgress > 0.02) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(h.x - 82, h.y - 108, 164, 118);
            ctx.clip();

            const offsetY = (1 - occ.popProgress) * 68;
            const my = h.y - 20 + offsetY;

            if (occ.type === 'gold') {
              drawRadialGlow(ctx, h.x, my - 4, 58 + Math.sin(elapsed * 10) * 5, 'rgba(254, 240, 138, 0.72)', 'rgba(250, 204, 21, 0)');
            }

            drawCritter(ctx, occ, h.x, my, elapsed);
            ctx.restore();
          }

          // 樹洞前緣遮罩土坡高光＋翠綠小草叢，營造立體前後景深
          ctx.save();
          ctx.strokeStyle = '#92400E';
          ctx.lineWidth = 6.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.ellipse(h.x, h.y + 8, 60, 22, 0, 0.08 * Math.PI, 0.92 * Math.PI);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(253, 230, 138, 0.35)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(h.x, h.y + 11, 56, 20, 0, 0.2 * Math.PI, 0.8 * Math.PI);
          ctx.stroke();
          // 左右萌芽草葉
          ctx.fillStyle = '#16A34A';
          [-56, 56].forEach(gx => {
            ctx.beginPath();
            ctx.ellipse(h.x + gx, h.y + 12, 7, 3.5, gx < 0 ? -0.5 : 0.5, 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.restore();
        });

        // 探頭與敲擊飛濺泥土碎粒
        dirtClods.forEach(d => {
          ctx.save();
          ctx.globalAlpha = clamp(d.life / d.maxLife, 0, 1);
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(d.x, d.y, safeR(d.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 彈飛的手繪立體安全帽與弧線殘影
        flyingHelmets.forEach(fh => {
          fh.trail.forEach((pt, idx) => {
            ctx.save();
            ctx.globalAlpha = ((idx + 1) / fh.trail.length) * 0.28;
            ctx.fillStyle = '#FEF08A';
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, safeR(4 + idx * 1.4), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          });
          drawHardHat(ctx, fh.x, fh.y, 24, fh.rot);
        });

        // 敲擊多層衝擊波紋與放射星芒線
        hitWaves.forEach(w => {
          const alpha = clamp(w.life / Math.max(0.05, w.maxLife), 0, 1);
          ctx.save();
          ctx.globalAlpha = alpha * 0.9;
          ctx.strokeStyle = w.color || '#FACC15';
          ctx.lineWidth = Math.max(1.5, 5.5 * alpha);
          ctx.beginPath();
          ctx.arc(w.x, w.y, safeR(w.r), 0, Math.PI * 2);
          ctx.stroke();
          if (w.rays > 0) {
            ctx.lineWidth = Math.max(1.5, 3.5 * alpha);
            ctx.lineCap = 'round';
            for (let ri = 0; ri < w.rays; ri++) {
              const a = (ri * Math.PI * 2) / w.rays + elapsed * 3;
              const r0 = safeR(w.r * 0.65);
              const r1 = safeR(w.r * 1.18);
              ctx.beginPath();
              ctx.moveTo(w.x + Math.cos(a) * r0, w.y + Math.sin(a) * r0);
              ctx.lineTo(w.x + Math.cos(a) * r1, w.y + Math.sin(a) * r1);
              ctx.stroke();
            }
          }
          ctx.restore();
        });

        // 敲擊星芒與高光粒子
        hitSparks.forEach(sp => {
          const alpha = clamp(sp.life / sp.maxLife, 0, 1);
          ctx.save();
          ctx.globalAlpha = alpha;
          if (sp.star) {
            drawStarburst(ctx, sp.x, sp.y, sp.r * (0.6 + alpha * 0.6), sp.rot, sp.color, 4);
          } else {
            ctx.fillStyle = sp.color;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, safeR(sp.r * 0.55 * alpha), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });

        // 陽光飄浮花粉光塵
        for (let pi = 0; pi < 10; pi++) {
          const fx = 120 + ((pi * 87 + elapsed * (12 + (pi % 3) * 4)) % 560);
          const fy = 100 + ((pi * 63 + Math.sin(elapsed * 1.5 + pi) * 28) % 340);
          ctx.fillStyle = `rgba(255, 251, 235, ${(0.25 + 0.35 * Math.abs(Math.sin(elapsed * 2 + pi))).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(fx, fy, safeR(2 + (pi % 2)), 0, Math.PI * 2);
          ctx.fill();
        }

        // 跟隨滑鼠或觸控點的立體紅黃玩具大氣槌（含揮擊殘影弧光）
        const px = api.pointer.x;
        const py = api.pointer.y;
        const hammerAngle = -0.35 - hammerSwing * 0.85;
        ctx.save();
        ctx.translate(px + 22, py + 8);
        if (hammerSwing > 0.15) {
          ctx.save();
          ctx.strokeStyle = `rgba(254, 240, 138, ${(hammerSwing * 0.65).toFixed(2)})`;
          ctx.lineWidth = 10 * hammerSwing;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, 42, -1.7, -0.4);
          ctx.stroke();
          ctx.restore();
        }
        ctx.rotate(hammerAngle);
        api.draw.roundRect(ctx, -6, -8, 12, 42, 6, '#38BDF8', '#FFFFFF', 2.5);
        const headG = ctx.createLinearGradient(0, -36, 0, -4);
        headG.addColorStop(0, '#F87171');
        headG.addColorStop(0.5, '#EF4444');
        headG.addColorStop(1, '#B91C1C');
        api.draw.roundRect(ctx, -28, -36, 56, 32, 12, headG, '#FFFFFF', 3);
        // 槌頭頂部高光反射
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(-6, -28, 14, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        api.draw.roundRect(ctx, -32, -34, 10, 28, 5, '#FACC15', '#B45309', 2);
        api.draw.roundRect(ctx, 22, -34, 10, 28, 5, '#FACC15', '#B45309', 2);
        if (hammerImpactFlash > 0) {
          drawStarburst(ctx, -32, -20, 18 * (hammerImpactFlash / 0.22), elapsed * 10, '#FFFBEB', 4);
        }
        ctx.restore();

        ctx.restore();
      });
    }
  });

  // ===========================================================================
  // 082 夢幻絨毛娃娃機
  // ===========================================================================
  registerGame({
    id: 'g082',
    num: 82,
    title: '夢幻絨毛娃娃機',
    category: 'arcade',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: '夾娃娃機爆款',
    icon: '🧸',
    bgmTrack: 2,
    rulesText: '左右移動上方金屬三爪對準可愛娃娃，按下「下爪夾娃娃！」把娃娃抓起來送回左側洞口吧！',
    setup(api) {
      const lv = api.level;
      const goalCount = 2 + Math.ceil(lv * 0.8);
      let caughtCount = 0;
      let score = 0;
      let won = false;

      api.enableDPad('lr');

      const PRIZE_TYPES = [
        { name: '絨毛小熊', emoji: '🧸', pts: 20, color: '#F59E0B' },
        { name: '夢幻獨角獸', emoji: '🦄', pts: 30, color: '#EC4899' },
        { name: '暴龍寶寶', emoji: '🦖', pts: 25, color: '#22C55E' },
        { name: '冰雪小企鵝', emoji: '🐧', pts: 20, color: '#38BDF8' },
        { name: '彩色扭蛋', emoji: '🔮', isCapsule: true, pts: 35, color: '#A855F7' }
      ];

      // 機台幾何配置
      const chuteX = 122; // 左側出物洞口中心
      const poolLeft = 215;
      const poolRight = 565;
      const floorY = 418;

      const claw = {
        x: 385,
        prevX: 385,
        cableLen: 42,
        minLen: 42,
        maxLen: 308,
        state: 'aim', // 'aim' | 'drop' | 'grab' | 'lift' | 'return' | 'release'
        openAngle: 0.48,
        grabTimer: 0,
        heldPrize: null,
        swingAngle: 0,
        swingVel: 0,
        actionFlash: 0
      };

      let chuteBeamTimer = 0;
      const chuteStars = [];

      const prizes = [];
      function populatePrizes() {
        while (prizes.length < 11) {
          const t = PRIZE_TYPES[Math.floor(Math.random() * PRIZE_TYPES.length)];
          const idx = prizes.length;
          const baseX = poolLeft + 26 + ((idx * 57 + Math.random() * 24) % (poolRight - poolLeft - 52));
          const rowLayer = idx >= 6 ? 1 : 0;
          prizes.push({
            id: 'prz_' + Math.random().toString(36).slice(2),
            spec: t,
            x: baseX,
            baseX,
            y: floorY - 26 - rowLayer * 34 - (Math.random() * 8),
            vx: (lv >= 4 ? (Math.random() > 0.5 ? 1 : -1) * (10 + lv * 3) : 0),
            wobble: Math.random() * Math.PI * 2,
            fallingInChute: false,
            vy: 0
          });
        }
      }
      populatePrizes();

      // 右側超醒目下爪按鈕區域
      const btnRect = { x: 605, y: 295, w: 175, h: 135 };

      api.setScore(`0 / ${goalCount} 隻`, `得分 ${score}`);
      api.setPrompt('左右移動金屬三爪對準喜歡的娃娃，再點大按鈕「👇 下爪夾娃娃！」', true);
      setAudioIntensity(0.32);
      if (typeof api.onCleanup === 'function') {
        api.onCleanup(() => setAudioIntensity(0.25));
      }

      function startDrop() {
        if (won || claw.state !== 'aim') return;
        claw.state = 'drop';
        claw.openAngle = 0.58;
        claw.actionFlash = 1.0;
        api.sfx('click');
        api.speak('下爪囉！', { rate: 1.1 });
      }

      api.addHotspot(
        'drop_btn',
        btnRect.x, btnRect.y, btnRect.w, btnRect.h,
        '下爪夾娃娃按鈕',
        () => startDrop(),
        false
      );

      api.onKeyDown((key) => {
        if (key === ' ' || key === 'ArrowDown' || key === 'Enter') {
          startDrop();
        }
      });

      api.onPointerMove((px, py) => {
        // 滑鼠在機台玻璃櫥窗區移動時直接平滑帶領爪子瞄準，避開右側按鈕區
        if (claw.state === 'aim' && px >= poolLeft - 20 && px <= poolRight + 20 && py < 455) {
          claw.x = clamp(px, poolLeft + 15, poolRight - 15);
        }
      });

      api.onPointerDown((px, py) => {
        // 點擊櫥窗內的娃娃也可以直接把爪子移過去或下爪（若已對準）
        if (px >= poolLeft - 15 && px <= poolRight + 15 && py >= 60 && py <= 455) {
          if (claw.state === 'aim') {
            if (Math.abs(px - claw.x) <= 36) {
              claw.x = clamp(px, poolLeft + 15, poolRight - 15);
              startDrop();
            } else {
              claw.x = clamp(px, poolLeft + 15, poolRight - 15);
              api.sfx('hover');
            }
          }
        }
      });

      api.onUpdate((dt, elapsed) => {
        if (claw.actionFlash > 0) claw.actionFlash = Math.max(0, claw.actionFlash - dt * 3.4);
        if (chuteBeamTimer > 0) chuteBeamTimer = Math.max(0, chuteBeamTimer - dt);

        // 方向鍵移動天車
        if (claw.state === 'aim') {
          const moveSpd = 240;
          if (api.keys.ArrowLeft || api.keys.a) {
            claw.x = clamp(claw.x - moveSpd * dt, poolLeft + 15, poolRight - 15);
          }
          if (api.keys.ArrowRight || api.keys.d) {
            claw.x = clamp(claw.x + moveSpd * dt, poolLeft + 15, poolRight - 15);
          }
        }

        // 物理阻尼擺盪模型：天車水平速度與夾取動作都會自然牽動三爪與娃娃擺盪
        const horizVel = (claw.x - claw.prevX) / Math.max(0.008, dt);
        claw.prevX = claw.x;
        const swingDrive = clamp(-horizVel * 0.0045, -1.6, 1.6);
        const springK = claw.heldPrize ? 22 : 30;
        const damping = claw.heldPrize ? 3.2 : 4.6;
        claw.swingVel += (swingDrive - claw.swingAngle * springK - claw.swingVel * damping) * dt;
        claw.swingAngle = clamp(claw.swingAngle + claw.swingVel * dt, -0.34, 0.34);

        // 高關卡娃娃微幅履帶擺動
        prizes.forEach(p => {
          if (p === claw.heldPrize) return;
          if (p.fallingInChute) {
            p.y += p.vy * dt;
            p.vy += 650 * dt;
          } else if (p.vx !== 0) {
            p.x += p.vx * dt;
            if (p.x < poolLeft + 24 || p.x > poolRight - 24) {
              p.vx *= -1;
              p.x = clamp(p.x, poolLeft + 24, poolRight - 24);
            }
          }
        });

        // 清除已掉進洞底的動畫物件並觸發星光慶祝光束
        for (let i = prizes.length - 1; i >= 0; i--) {
          if (prizes[i].fallingInChute && prizes[i].y > 460) {
            const donePrize = prizes[i];
            prizes.splice(i, 1);
            caughtCount++;
            score += donePrize.spec.pts;
            chuteBeamTimer = 1.35;
            for (let si = 0; si < 16; si++) {
              chuteStars.push({
                x: chuteX + (Math.random() - 0.5) * 76,
                y: 410 - Math.random() * 26,
                vx: (Math.random() - 0.5) * 48,
                vy: -120 - Math.random() * 170,
                r: 6 + Math.random() * 7,
                rot: Math.random() * Math.PI,
                color: ['#FEF08A', '#F472B6', '#38BDF8', donePrize.spec.color][si % 4],
                life: 0.7 + Math.random() * 0.55,
                maxLife: 1.25
              });
            }
            safeHitstop(api, 0.032);
            safeFlash(api, '#FEF08A', 0.22);
            safeShake(api, 3.8);
            setAudioIntensity(Math.min(1, 0.45 + (caughtCount / Math.max(1, goalCount)) * 0.5));
            api.sfx('coin');
            api.particles(chuteX, 390, [donePrize.spec.color, '#FACC15', '#4ECDC4', '#FFFFFF'], 32);
            api.popupText(chuteX + 30, 330, `🎉 夾到${donePrize.spec.name}！`, '#EC4899');
            api.speak(`太棒了！夾到${donePrize.spec.name}囉！`);
            api.setScore(`${caughtCount} / ${goalCount} 隻`, `得分 ${score}`);

            if (caughtCount >= goalCount && !won) {
              won = true;
              api.setTimeout(() => {
                api.winLevel(3, score + caughtCount * 20, '夾娃娃大神！滿滿一袋可愛娃娃帶回家！');
              }, 480);
            } else {
              populatePrizes();
            }
          }
        }

        // 更新洞口慶祝升空星光
        for (let i = chuteStars.length - 1; i >= 0; i--) {
          const st = chuteStars[i];
          st.x += st.vx * dt;
          st.y += st.vy * dt;
          st.vy *= Math.pow(0.97, dt * 60);
          st.rot += 5 * dt;
          st.life -= dt;
          if (st.life <= 0) chuteStars.splice(i, 1);
        }

        // 爪子狀態機
        const clawTipY = 78 + claw.cableLen + 26;
        if (claw.state === 'drop') {
          claw.cableLen += (210 + lv * 10) * dt;
          // 檢查是否碰到娃娃（放寬對準寬容度讓兒童與觸控好夾）
          let hitCandidate = null;
          let bestDist = 50;
          for (let i = 0; i < prizes.length; i++) {
            const p = prizes[i];
            if (p.fallingInChute) continue;
            const d = Math.hypot(p.x - claw.x, p.y - clawTipY);
            if (d < bestDist && Math.abs(p.x - claw.x) <= 44 && clawTipY >= p.y - 22) {
              bestDist = d;
              hitCandidate = p;
            }
          }
          if (hitCandidate || claw.cableLen >= claw.maxLen) {
            claw.state = 'grab';
            claw.grabTimer = 0.32;
            claw.actionFlash = 1.0;
            if (hitCandidate) {
              claw.heldPrize = hitCandidate;
              claw.swingVel += (Math.random() > 0.5 ? 1 : -1) * 1.45;
              safeShake(api, 2.4);
              api.sfx('pop');
              api.particles(hitCandidate.x, hitCandidate.y, ['#FDE047', '#FFFFFF', hitCandidate.spec.color], 14);
            } else {
              // 底部附近保夾判定（優先挑選距離爪心最近的一隻，寬容度 44px）
              let nearest = null;
              let minDx = 44;
              for (let i = 0; i < prizes.length; i++) {
                const p = prizes[i];
                const dx = Math.abs(p.x - claw.x);
                if (!p.fallingInChute && dx <= minDx) {
                  minDx = dx;
                  nearest = p;
                }
              }
              if (nearest) {
                claw.heldPrize = nearest;
                claw.swingVel += (Math.random() > 0.5 ? 1 : -1) * 1.45;
                safeShake(api, 2.4);
                api.sfx('pop');
                api.particles(nearest.x, nearest.y, ['#FDE047', '#FFFFFF'], 12);
              } else {
                api.sfx('bounce');
              }
            }
          }
        } else if (claw.state === 'grab') {
          claw.openAngle = Math.max(0.12, claw.openAngle - 1.5 * dt);
          claw.grabTimer -= dt;
          if (claw.heldPrize) {
            const swayX = Math.sin(claw.swingAngle) * (claw.cableLen * 0.14 + 14);
            claw.heldPrize.x += (claw.x + swayX - claw.heldPrize.x) * 10 * dt;
            claw.heldPrize.y = 78 + claw.cableLen + 32;
          }
          if (claw.grabTimer <= 0) {
            claw.state = 'lift';
          }
        } else if (claw.state === 'lift') {
          claw.cableLen = Math.max(claw.minLen, claw.cableLen - 195 * dt);
          if (claw.heldPrize) {
            const swayX = Math.sin(claw.swingAngle) * (claw.cableLen * 0.14 + 16) + Math.sin(elapsed * 9) * 2.5;
            claw.heldPrize.x = claw.x + swayX;
            claw.heldPrize.y = 78 + claw.cableLen + 32;
          }
          if (claw.cableLen <= claw.minLen) {
            if (claw.heldPrize) {
              claw.state = 'return';
              claw.swingVel += 1.25;
            } else {
              claw.openAngle = 0.48;
              claw.state = 'aim';
              api.popupText(claw.x, 180, '差一點點！瞄準娃娃正上方喔！', '#64748B');
            }
          }
        } else if (claw.state === 'return') {
          claw.x = Math.max(chuteX, claw.x - 210 * dt);
          if (claw.heldPrize) {
            const swayX = Math.sin(claw.swingAngle) * 24;
            claw.heldPrize.x = claw.x + swayX;
            claw.heldPrize.y = 78 + claw.cableLen + 32;
          }
          if (claw.x <= chuteX + 1) {
            claw.state = 'release';
            claw.grabTimer = 0.35;
            claw.openAngle = 0.56;
            claw.actionFlash = 1.0;
            if (claw.heldPrize) {
              claw.heldPrize.fallingInChute = true;
              claw.heldPrize.vy = 60;
              claw.heldPrize = null;
            }
          }
        } else if (claw.state === 'release') {
          claw.grabTimer -= dt;
          if (claw.grabTimer <= 0) {
            claw.x = 385;
            claw.openAngle = 0.48;
            claw.state = 'aim';
          }
        }
      });

      function drawCapsule(ctx, x, y, r, elapsed) {
        const sr = safeR(r);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.sin(elapsed * 2 + x) * 0.12);
        // 下半白色半球
        ctx.beginPath();
        ctx.arc(0, 0, sr, 0, Math.PI);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        // 上半漸層彩色半球
        const capG = ctx.createRadialGradient(-sr * 0.3, -sr * 0.4, safeR(sr * 0.1), 0, 0, sr);
        capG.addColorStop(0, '#E879F9');
        capG.addColorStop(0.6, '#A855F7');
        capG.addColorStop(1, '#7E22CE');
        ctx.beginPath();
        ctx.arc(0, 0, sr, Math.PI, Math.PI * 2);
        ctx.fillStyle = capG;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(0, 0, sr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-sr, 0);
        ctx.lineTo(sr, 0);
        ctx.stroke();
        // 玻璃反光高光點
        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        ctx.beginPath();
        ctx.ellipse(-sr * 0.38, -sr * 0.45, safeR(sr * 0.24), safeR(sr * 0.12), -0.5, 0, Math.PI * 2);
        ctx.fill();
        api.draw.star(ctx, 0, -sr * 0.45, 7, 3.5, 5, '#FDE047');
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'candy', elapsed);

        // 娃娃機粉紅霓虹外框（立體金屬漸層＋投影）
        api.draw.roundRect(ctx, 40, 28, 554, 454, 30, 'rgba(131, 24, 67, 0.22)');
        const cabG = ctx.createLinearGradient(42, 24, 590, 476);
        cabG.addColorStop(0, '#F472B6');
        cabG.addColorStop(0.5, '#EC4899');
        cabG.addColorStop(1, '#BE185D');
        api.draw.roundRect(ctx, 42, 24, 548, 452, 28, cabG, '#FDF2F8', 4);

        // 霓虹櫥窗跑馬燈珠（四邊流水呼吸閃爍！）
        const bulbCols = ['#FEF08A', '#38BDF8', '#4ADE80', '#FDE047', '#F9A8D4'];
        const chaseSpeed = chuteBeamTimer > 0 ? 16 : 6;
        let bIdx = 0;
        for (let bx = 66; bx <= 566; bx += 38) {
          [32, 466].forEach(by => {
            const lit = ((Math.floor(elapsed * chaseSpeed) + bIdx) % 3) === 0 || chuteBeamTimer > 0;
            const col = bulbCols[bIdx % bulbCols.length];
            if (lit) {
              drawRadialGlow(ctx, bx, by, 10, col, 'rgba(255,255,255,0)');
            }
            ctx.fillStyle = lit ? '#FFFFFF' : 'rgba(255,255,255,0.42)';
            ctx.beginPath();
            ctx.arc(bx, by, safeR(lit ? 4.2 : 3), 0, Math.PI * 2);
            ctx.fill();
            bIdx++;
          });
        }
        for (let by = 78; by <= 430; by += 42) {
          [52, 580].forEach(bx => {
            const lit = ((Math.floor(elapsed * chaseSpeed) + bIdx) % 3) === 0 || chuteBeamTimer > 0;
            const col = bulbCols[bIdx % bulbCols.length];
            if (lit) {
              drawRadialGlow(ctx, bx, by, 10, col, 'rgba(255,255,255,0)');
            }
            ctx.fillStyle = lit ? '#FFFFFF' : 'rgba(255,255,255,0.42)';
            ctx.beginPath();
            ctx.arc(bx, by, safeR(lit ? 4.2 : 3), 0, Math.PI * 2);
            ctx.fill();
            bIdx++;
          });
        }

        // 玻璃櫥窗內部（夢幻背光漸層＋頂部櫥窗聚光燈束）
        const winG = ctx.createLinearGradient(62, 66, 62, 434);
        winG.addColorStop(0, '#FDF2F8');
        winG.addColorStop(0.55, '#FFF1F2');
        winG.addColorStop(1, '#FCE7F3');
        api.draw.roundRect(ctx, 62, 66, 508, 368, 18, winG, '#FBCFE8', 4);

        ctx.save();
        ctx.beginPath();
        ctx.rect(64, 68, 504, 364);
        ctx.clip();
        // 櫥窗頂部三盞柔和舞台聚光錐形光
        [170, 320, 470].forEach((lx, idx) => {
          const coneG = ctx.createLinearGradient(lx, 68, lx, 420);
          coneG.addColorStop(0, idx === 1 ? 'rgba(254, 240, 138, 0.25)' : 'rgba(244, 114, 182, 0.16)');
          coneG.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = coneG;
          ctx.beginPath();
          ctx.moveTo(lx - 26, 68);
          ctx.lineTo(lx + 26, 68);
          ctx.lineTo(lx + 105, 425);
          ctx.lineTo(lx - 105, 425);
          ctx.closePath();
          ctx.fill();
        });
        ctx.restore();

        // 頂部霓虹招牌燈飾
        ctx.save();
        ctx.shadowColor = '#F472B6';
        ctx.shadowBlur = 12;
        api.draw.roundRect(ctx, 130, 32, 372, 30, 15, '#831843', '#FDE047', 2.2);
        ctx.restore();
        api.draw.text(ctx, '✨ DREAM CLAW 夢幻絨毛娃娃機 ✨', 316, 47, 17, '#FEF08A');

        // 上方鍍鉻金屬橫桿軌道
        const railG = ctx.createLinearGradient(0, 72, 0, 82);
        railG.addColorStop(0, '#E2E8F0');
        railG.addColorStop(0.5, '#94A3B8');
        railG.addColorStop(1, '#475569');
        ctx.fillStyle = railG;
        ctx.fillRect(72, 72, 488, 10);

        // 紅外線瞄準雷射光束與落點鎖定光圈
        if (claw.state === 'aim') {
          let lockTarget = null;
          let lockY = floorY - 8;
          let bestDx = 42;
          for (let i = 0; i < prizes.length; i++) {
            const p = prizes[i];
            if (p.fallingInChute) continue;
            const dx = Math.abs(p.x - claw.x);
            if (dx <= bestDx && p.y < lockY) {
              bestDx = dx;
              lockTarget = p;
              lockY = p.y;
            }
          }
          const laserColor = lockTarget ? '#10B981' : '#EC4899';
          const laserGlow = lockTarget ? 'rgba(16, 185, 129, 0.24)' : 'rgba(236, 72, 153, 0.22)';

          ctx.save();
          // 外層柔和雷射霧暈光柱
          const beamW = lockTarget ? 14 : 10;
          const beamG = ctx.createLinearGradient(claw.x - beamW, 0, claw.x + beamW, 0);
          beamG.addColorStop(0, 'rgba(255,255,255,0)');
          beamG.addColorStop(0.5, laserGlow);
          beamG.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = beamG;
          ctx.fillRect(claw.x - beamW, 120, beamW * 2, Math.max(10, lockY - 120));

          // 中央精準雷射虛線與流動能量光點
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -elapsed * 42;
          ctx.strokeStyle = laserColor;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(claw.x, 120);
          ctx.lineTo(claw.x, lockY);
          ctx.stroke();
          ctx.setLineDash([]);

          // 落點脈動雙層瞄準光圈
          const pulseR = 20 + Math.sin(elapsed * 8) * 3.5;
          drawRadialGlow(ctx, claw.x, lockY, pulseR + 12, laserGlow, 'rgba(255,255,255,0)');
          ctx.strokeStyle = laserColor;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(claw.x, lockY, safeR(pulseR), safeR(pulseR * 0.48), 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(claw.x, lockY, safeR(pulseR * 0.56), safeR(pulseR * 0.26), 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 左側出物洞口星光慶祝光束（掉入洞口時從洞內向上放射）
        if (chuteBeamTimer > 0) {
          const alpha = clamp(chuteBeamTimer / 1.35, 0, 1);
          ctx.save();
          const cBeamG = ctx.createLinearGradient(chuteX, 340, chuteX, 90);
          cBeamG.addColorStop(0, `rgba(254, 240, 138, ${(alpha * 0.72).toFixed(2)})`);
          cBeamG.addColorStop(0.5, `rgba(244, 114, 182, ${(alpha * 0.36).toFixed(2)})`);
          cBeamG.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = cBeamG;
          ctx.beginPath();
          ctx.moveTo(chuteX - 44, 326);
          ctx.lineTo(chuteX + 44, 326);
          ctx.lineTo(chuteX + 86, 86);
          ctx.lineTo(chuteX - 86, 86);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // 左側出物洞口隔板與洞箱
        const chuteBorder = chuteBeamTimer > 0 ? '#FACC15' : '#F472B6';
        api.draw.roundRect(ctx, 72, 318, 104, 110, 12, '#1E293B', chuteBorder, 4);
        api.draw.text(ctx, '🎁 洞口', 124, 344, 19, '#FDE047');
        api.draw.text(ctx, '放這裡得分', 124, 370, 14, '#E2E8F0');

        // 娃娃池底墊（軟墊高光）
        const padG = ctx.createLinearGradient(186, 412, 186, 432);
        padG.addColorStop(0, '#FBCFE8');
        padG.addColorStop(1, '#F472B6');
        api.draw.roundRect(ctx, 186, 412, 378, 20, 8, padG);

        // 繪製所有娃娃（夾起中的娃娃跟隨爪子自然搖晃角度）
        prizes.forEach(p => {
          const isHeld = p === claw.heldPrize;
          const bob = isHeld ? 0 : Math.sin(elapsed * 2.6 + p.wobble) * 2.5;
          ctx.save();
          if (isHeld) {
            ctx.translate(p.x, p.y);
            ctx.rotate(claw.swingAngle * 1.15);
            if (p.spec.isCapsule) {
              drawCapsule(ctx, 0, 0, 24, elapsed);
            } else {
              api.draw.emoji(ctx, p.spec.emoji, 0, 0, 52);
            }
          } else {
            // 底部柔和陰影
            if (!p.fallingInChute) {
              ctx.fillStyle = 'rgba(157, 23, 77, 0.14)';
              ctx.beginPath();
              ctx.ellipse(p.x, p.y + 22, 20, 7, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            if (p.spec.isCapsule) {
              drawCapsule(ctx, p.x, p.y + bob, 24, elapsed);
            } else {
              api.draw.emoji(ctx, p.spec.emoji, p.x, p.y + bob, 52);
            }
          }
          ctx.restore();
        });

        // 洞口升空星光粒子
        chuteStars.forEach(st => {
          const a = clamp(st.life / st.maxLife, 0, 1);
          ctx.save();
          ctx.globalAlpha = a;
          drawStarburst(ctx, st.x, st.y, st.r, st.rot, st.color, 4);
          ctx.restore();
        });

        // 繪製上方移動天車、物理擺盪鋼索與鍍鉻金屬三爪
        const pivotX = claw.x;
        const pivotY = 84;
        const swingSin = Math.sin(claw.swingAngle);
        const swingCos = Math.cos(claw.swingAngle);
        const headX = pivotX + swingSin * (claw.cableLen * 0.22);
        const headY = pivotY + swingCos * claw.cableLen;

        // 天車滑塊（金屬漸層＋工作指示燈）
        const cartG = ctx.createLinearGradient(claw.x - 22, 68, claw.x + 22, 86);
        cartG.addColorStop(0, '#FEF08A');
        cartG.addColorStop(0.5, '#FACC15');
        cartG.addColorStop(1, '#CA8A04');
        api.draw.roundRect(ctx, claw.x - 22, 68, 44, 18, 6, cartG, '#B45309', 2);
        api.draw.glossyBall(ctx, claw.x, 77, 3.8, claw.state === 'aim' ? '#22C55E' : '#F43F5E', '#FFFFFF');

        // 鋼索（雙層高光鋼線）
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(pivotX, pivotY);
        ctx.lineTo(headX, headY);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(pivotX - 1, pivotY);
        ctx.lineTo(headX - 1, headY);
        ctx.stroke();

        // 鍍鉻金屬三爪與開合星芒閃光
        ctx.save();
        ctx.translate(headX, headY);
        ctx.rotate(-claw.swingAngle * 0.85);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        function strokeMetalProng(drawPathFn) {
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 9;
          drawPathFn();
          ctx.stroke();
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 5.5;
          drawPathFn();
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.8;
          drawPathFn();
          ctx.stroke();
        }

        // 左爪
        ctx.save();
        ctx.rotate(claw.openAngle);
        strokeMetalProng(() => {
          ctx.beginPath();
          ctx.moveTo(-6, 0);
          ctx.lineTo(-27, 20);
          ctx.lineTo(-14, 41);
        });
        ctx.restore();
        // 右爪
        ctx.save();
        ctx.rotate(-claw.openAngle);
        strokeMetalProng(() => {
          ctx.beginPath();
          ctx.moveTo(6, 0);
          ctx.lineTo(27, 20);
          ctx.lineTo(14, 41);
        });
        ctx.restore();
        // 中爪
        strokeMetalProng(() => {
          ctx.beginPath();
          ctx.moveTo(0, 2);
          ctx.lineTo(0, 35);
        });
        // 鍍金圓頂關節與金屬光點
        api.draw.glossyBall(ctx, 0, 0, 13, '#F59E0B', '#FEF08A');
        drawStarburst(ctx, -4, -5, 5 + Math.sin(elapsed * 7) * 1.5, elapsed * 2, '#FFFFFF', 4);

        // 開合瞬間星芒閃光
        if (claw.actionFlash > 0) {
          const af = claw.actionFlash;
          drawRadialGlow(ctx, 0, 18, 36 * af + 6, `rgba(254, 240, 138, ${(af * 0.65).toFixed(2)})`, 'rgba(254, 240, 138, 0)');
          drawStarburst(ctx, -18, 22, 14 * af, elapsed * 8, '#FFFFFF', 4);
          drawStarburst(ctx, 18, 22, 14 * af, -elapsed * 8, '#FEF08A', 4);
        }
        ctx.restore();

        // 櫥窗玻璃最上層斜角光澤反光條（營造晶透壓克力感，不干擾視線）
        ctx.save();
        ctx.beginPath();
        ctx.rect(64, 68, 504, 364);
        ctx.clip();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.beginPath();
        ctx.moveTo(100, 68);
        ctx.lineTo(154, 68);
        ctx.lineTo(68, 225);
        ctx.lineTo(64, 172);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.beginPath();
        ctx.moveTo(510, 68);
        ctx.lineTo(540, 68);
        ctx.lineTo(445, 238);
        ctx.lineTo(418, 238);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 右側控制面板與進度展示卡
        api.draw.roundRect(ctx, 598, 32, 188, 242, 24, '#FFFFFF', '#F472B6', 4);
        api.draw.text(ctx, '🎯 過關目標', 692, 65, 22, '#BE185D');
        api.draw.text(ctx, `${caughtCount} / ${goalCount}`, 692, 112, 42, '#DB2777');
        api.draw.text(ctx, '隻可愛娃娃', 692, 150, 19, '#64748B');
        api.draw.roundRect(ctx, 614, 176, 156, 80, 16, '#FDF2F8');
        api.draw.text(ctx, '💡 瞄準娃娃頭頂', 692, 202, 16, '#9D174D');
        api.draw.text(ctx, '按下大按鈕夾起來！', 692, 230, 16, '#9D174D');

        // 大大的「👇 下爪夾娃娃！」果凍按鈕（可按時加柔光脈衝外框）
        const canPress = claw.state === 'aim';
        const isBtnHover =
          api.pointer.x >= btnRect.x && api.pointer.x <= btnRect.x + btnRect.w &&
          api.pointer.y >= btnRect.y && api.pointer.y <= btnRect.y + btnRect.h;
        if (canPress) {
          ctx.save();
          ctx.shadowColor = '#10B981';
          ctx.shadowBlur = 14 + Math.sin(elapsed * 7) * 5;
          api.draw.roundRect(ctx, btnRect.x - 2, btnRect.y - 2, btnRect.w + 4, btnRect.h + 4, btnRect.h * 0.39, null, 'rgba(167, 243, 208, 0.85)', 3);
          ctx.restore();
        }
        api.draw.pillButton(
          ctx,
          btnRect.x,
          btnRect.y,
          btnRect.w,
          btnRect.h,
          '',
          canPress ? '#10B981' : '#94A3B8',
          '#FFFFFF',
          isBtnHover
        );
        api.draw.emoji(ctx, '👇', btnRect.x + btnRect.w / 2, btnRect.y + 44 + (canPress ? Math.sin(elapsed * 6) * 3 : 0), 44);
        api.draw.text(ctx, canPress ? '下爪夾娃娃！' : '夾取運送中…', btnRect.x + btnRect.w / 2, btnRect.y + 96, 22, '#FFFFFF', 'center', 'rgba(0,0,0,0.3)', 4);
      });
    }
  });

  // ===========================================================================
  // 083 摩天大樓疊疊高
  // ===========================================================================
  registerGame({
    id: 'g083',
    num: 83,
    title: '摩天大樓疊疊高',
    category: 'arcade',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: 'Tower Bloxx 爆款',
    icon: '🏢',
    bgmTrack: 0,
    rulesText: '看準上方吊車左右擺動的彩色樓層，點一下畫面放下來疊在塔頂！完美對齊會閃金光加寬獎勵喔！',
    setup(api) {
      const lv = api.level;
      const goalFloors = 6 + lv * 2;
      const blockH = 38;
      const baseW = 200;
      let score = 0;
      let perfectStreak = 0;
      let goldFlash = 0;
      let towerSquash = 0;
      let won = false;

      const PALETTE = [
        { wall: '#EF4444', light: '#FCA5A5', trim: '#991B1B', win: '#FEF08A' },
        { wall: '#F97316', light: '#FDBA74', trim: '#9A3412', win: '#FFFBEB' },
        { wall: '#EAB308', light: '#FDE047', trim: '#854D0E', win: '#FEF9C3' },
        { wall: '#22C55E', light: '#86EFAC', trim: '#166534', win: '#DCFCE7' },
        { wall: '#06B6D4', light: '#67E8F9', trim: '#155E75', win: '#CFFAFE' },
        { wall: '#3B82F6', light: '#93C5FD', trim: '#1E40AF', win: '#DBEAFE' },
        { wall: '#A855F7', light: '#D8B4FE', trim: '#6B21A8', win: '#F3E8FF' },
        { wall: '#EC4899', light: '#F9A8D4', trim: '#9D174D', win: '#FCE7F3' }
      ];

      // 塔底一樓地基（世界座標 Y：地面為 440，往上遞減）
      const groundWorldY = 440;
      const tower = [
        {
          x: 400 - baseW / 2,
          y: groundWorldY - blockH,
          w: baseW,
          h: blockH,
          style: { wall: '#475569', light: '#94A3B8', trim: '#1E293B', win: '#FDE047' },
          isBase: true
        }
      ];

      const debris = [];
      const impactWaves = [];
      const dustPuffs = [];
      let cameraOffsetY = 0; // 畫面往下平移量，讓高樓始終維持在畫面下半部

      let activeBlock = null;
      let swingAngle = 0;

      function spawnNextFloor() {
        const top = tower[tower.length - 1];
        const floorNum = tower.length;
        const style = PALETTE[(floorNum - 1) % PALETTE.length];
        activeBlock = {
          w: top.w,
          h: blockH,
          x: 400 - top.w / 2,
          y: top.y - 165,
          vy: 0,
          dropping: false,
          trail: [],
          style
        };
      }

      spawnNextFloor();
      api.setScore(`0 / ${goalFloors} 層`, `得分 ${score}`);
      api.setPrompt(`點一下畫面放下樓層！成功疊高 ${goalFloors} 層就過關囉！`, true);
      setAudioIntensity(0.32);
      if (typeof api.onCleanup === 'function') {
        api.onCleanup(() => setAudioIntensity(0.25));
      }

      function emitDust(x, y, w, count, color) {
        for (let i = 0; i < count; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          dustPuffs.push({
            x: x + w * 0.5 + side * (w * 0.35 + Math.random() * 14),
            y,
            vx: side * (55 + Math.random() * 110),
            vy: -30 - Math.random() * 65,
            r: 5 + Math.random() * 6,
            color: color || 'rgba(255,255,255,0.8)',
            life: 0.38 + Math.random() * 0.22,
            maxLife: 0.6
          });
        }
      }

      function dropBlock() {
        if (won || !activeBlock || activeBlock.dropping) return;
        activeBlock.dropping = true;
        activeBlock.vy = 165;
        activeBlock.trail.length = 0;
        api.sfx('jump');
      }

      api.onPointerDown(() => dropBlock());
      api.onKeyDown((key) => {
        if (key === ' ' || key === 'ArrowDown' || key === 'Enter') dropBlock();
      });

      api.onUpdate((dt) => {
        if (goldFlash > 0) goldFlash = Math.max(0, goldFlash - dt * 2.1);
        if (towerSquash > 0) towerSquash = Math.max(0, towerSquash - dt * 4.8);

        const top = tower[tower.length - 1];
        const targetCamY = Math.max(0, 315 - top.y);
        cameraOffsetY += (targetCamY - cameraOffsetY) * Math.min(1, 6 * dt);

        for (let i = debris.length - 1; i >= 0; i--) {
          const d = debris[i];
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.vy += 760 * dt;
          d.rot += d.vrot * dt;
          d.life -= dt;
          if (d.life <= 0) debris.splice(i, 1);
        }

        for (let i = impactWaves.length - 1; i >= 0; i--) {
          const iw = impactWaves[i];
          iw.life -= dt;
          const prog = 1 - clamp(iw.life / Math.max(0.05, iw.maxLife), 0, 1);
          iw.expand = prog * iw.maxExpand;
          if (iw.life <= 0) impactWaves.splice(i, 1);
        }

        for (let i = dustPuffs.length - 1; i >= 0; i--) {
          const dp = dustPuffs[i];
          dp.x += dp.vx * dt;
          dp.y += dp.vy * dt;
          dp.vx *= Math.pow(0.92, dt * 60);
          dp.r += 10 * dt;
          dp.life -= dt;
          if (dp.life <= 0) dustPuffs.splice(i, 1);
        }

        if (!activeBlock || won) return;

        const swingSpd = 1.95 + lv * 0.18 + Math.min(1.1, tower.length * 0.04);
        swingAngle += swingSpd * dt;
        const craneAnchorX = 400 + Math.sin(swingAngle) * (135 + Math.min(45, lv * 4));
        const craneHookWorldY = top.y - 150;

        if (!activeBlock.dropping) {
          activeBlock.x = craneAnchorX - activeBlock.w / 2;
          activeBlock.y = craneHookWorldY;
        } else {
          activeBlock.trail.push({ x: activeBlock.x, y: activeBlock.y });
          if (activeBlock.trail.length > 7) activeBlock.trail.shift();

          activeBlock.vy += 1180 * dt;
          activeBlock.y += activeBlock.vy * dt;

          if (activeBlock.y + activeBlock.h >= top.y) {
            // 觸碰塔頂判定
            const topCenter = top.x + top.w / 2;
            const curCenter = activeBlock.x + activeBlock.w / 2;
            const diff = Math.abs(curCenter - topCenter);

            const overlapLeft = Math.max(top.x, activeBlock.x);
            const overlapRight = Math.min(top.x + top.w, activeBlock.x + activeBlock.w);
            const overlapW = overlapRight - overlapLeft;

            if (diff <= 15) {
              // 完美對齊！閃金光加寬獎勵！
              perfectStreak++;
              goldFlash = 1.0;
              towerSquash = 1.0;
              const rewardedW = Math.min(baseW, top.w + 10);
              const placedX = clamp(topCenter - rewardedW / 2, 110, 690 - rewardedW);
              tower.push({
                x: placedX,
                y: top.y - blockH,
                w: rewardedW,
                h: blockH,
                style: activeBlock.style,
                perfect: true
              });
              const gain = 50 + perfectStreak * 10;
              score += gain;
              impactWaves.push({
                x: placedX,
                y: top.y - blockH,
                w: rewardedW,
                h: blockH,
                expand: 0,
                maxExpand: 72,
                color: '#FACC15',
                life: 0.45,
                maxLife: 0.45
              });
              impactWaves.push({
                x: placedX,
                y: top.y - blockH,
                w: rewardedW,
                h: blockH,
                expand: 0,
                maxExpand: 42,
                color: '#FFFFFF',
                life: 0.3,
                maxLife: 0.3
              });
              emitDust(placedX, top.y, rewardedW, 10, '#FEF08A');
              safeHitstop(api, 0.036);
              safeFlash(api, '#FEF08A', 0.24);
              safeShake(api, 4.2);
              setAudioIntensity(Math.min(1, 0.42 + perfectStreak * 0.14));
              api.sfx('magic');
              api.particles(placedX + rewardedW / 2, top.y - blockH / 2 + cameraOffsetY, ['#FACC15', '#FEF08A', '#F59E0B', '#FFFFFF'], 34);
              api.popupText(400, top.y - 45 + cameraOffsetY, `✨ 完美對齊！金光加寬 +${gain}`, '#D97706');
              api.speak(perfectStreak >= 2 ? `連擊完美對齊！大樓閃金光加寬！` : '完美對齊！閃金光加寬獎勵！', { rate: 1.08 });
            } else if (overlapW >= 24) {
              // 成功疊上，切掉超出邊緣（保留友善最小寬度 56px 讓兒童不易卡死）
              perfectStreak = 0;
              towerSquash = 0.72;
              const cutW = Math.max(56, overlapW);
              const placedX = overlapW >= 56
                ? overlapLeft
                : clamp((overlapLeft + overlapRight) / 2 - cutW / 2, 110, 690 - cutW);

              // 產生切落邊角動畫塊
              if (activeBlock.x < top.x) {
                debris.push({
                  x: activeBlock.x,
                  y: top.y - blockH,
                  w: top.x - activeBlock.x,
                  h: blockH,
                  color: activeBlock.style.wall,
                  vx: -105,
                  vy: -88,
                  rot: 0,
                  vrot: -3.8,
                  life: 0.95
                });
              } else if (activeBlock.x + activeBlock.w > top.x + top.w) {
                debris.push({
                  x: top.x + top.w,
                  y: top.y - blockH,
                  w: (activeBlock.x + activeBlock.w) - (top.x + top.w),
                  h: blockH,
                  color: activeBlock.style.wall,
                  vx: 105,
                  vy: -88,
                  rot: 0,
                  vrot: 3.8,
                  life: 0.95
                });
              }

              tower.push({
                x: placedX,
                y: top.y - blockH,
                w: cutW,
                h: blockH,
                style: activeBlock.style,
                perfect: false
              });
              score += 25;
              impactWaves.push({
                x: placedX,
                y: top.y - blockH,
                w: cutW,
                h: blockH,
                expand: 0,
                maxExpand: 34,
                color: activeBlock.style.win,
                life: 0.28,
                maxLife: 0.28
              });
              emitDust(placedX, top.y, cutW, 7, 'rgba(255,255,255,0.82)');
              safeShake(api, 2.2);
              setAudioIntensity(0.35 + (tower.length / Math.max(1, goalFloors)) * 0.35);
              api.sfx('pop');
              api.particles(placedX + cutW / 2, top.y - blockH / 2 + cameraOffsetY, [activeBlock.style.win, '#FFFFFF'], 16);
              api.popupText(placedX + cutW / 2, top.y - 38 + cameraOffsetY, '+25 穩穩疊上！', '#16A34A');
            } else {
              // 歪太多完全沒對上：整塊彈飛並給新的一塊再試，不懲罰關卡重頭來
              perfectStreak = 0;
              setAudioIntensity(0.28);
              debris.push({
                x: activeBlock.x,
                y: activeBlock.y,
                w: activeBlock.w,
                h: blockH,
                color: activeBlock.style.wall,
                vx: curCenter < topCenter ? -145 : 145,
                vy: -155,
                rot: 0,
                vrot: curCenter < topCenter ? -4.2 : 4.2,
                life: 0.95
              });
              safeShake(api, 3.0);
              api.sfx('wrong');
              api.popupText(400, top.y - 40 + cameraOffsetY, '歪掉囉！瞄準塔頂正中間再點一下！', '#E11D48');
              api.speak('差一點點！等樓層擺到正中間再點一下喔！');
            }

            const builtFloors = tower.length - 1;
            api.setScore(`${builtFloors} / ${goalFloors} 層`, `得分 ${score}`);

            if (builtFloors >= goalFloors) {
              won = true;
              activeBlock = null;
              safeHitstop(api, 0.045);
              safeFlash(api, '#FEF08A', 0.32);
              safeShake(api, 5.2);
              api.setTimeout(() => {
                api.winLevel(3, score, `太壯觀啦！成功蓋好 ${goalFloors} 層摩天大樓！`);
              }, 550);
            } else {
              spawnNextFloor();
            }
          }
        }
      });

      function drawFloorBlock(ctx, x, y, w, h, style, isBase, highlightGold, isPerfect) {
        // 立體側面受光建築外牆漸層
        const wallG = ctx.createLinearGradient(x, y, x + w, y);
        wallG.addColorStop(0, style.light || style.wall);
        wallG.addColorStop(0.28, style.wall);
        wallG.addColorStop(0.84, style.wall);
        wallG.addColorStop(1, style.trim);
        api.draw.roundRect(ctx, x, y, w, h, 6, wallG, highlightGold ? '#FEF08A' : (isPerfect ? '#FACC15' : style.trim), highlightGold ? 4 : 2.5);
        // 屋簷橫條與底部陰影線
        ctx.fillStyle = style.trim;
        ctx.fillRect(x + 2, y, Math.max(2, w - 4), 6);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(x + 4, y + 6, Math.max(2, w - 8), 2.2);

        if (isBase) {
          // 一樓拱形發光大門
          const doorG = ctx.createLinearGradient(0, y + 10, 0, y + h);
          doorG.addColorStop(0, '#FEF08A');
          doorG.addColorStop(1, '#F59E0B');
          api.draw.roundRect(ctx, x + w / 2 - 18, y + 10, 36, h - 10, 8, doorG, '#92400E', 2);
        } else {
          // 彩色發光玻璃窗戶格（帶斜角鏡面反光）
          const winW = 14;
          const winH = 16;
          const gap = 10;
          const count = Math.max(1, Math.floor((w - 20) / (winW + gap)));
          const totalW = count * winW + (count - 1) * gap;
          const sx = x + (w - totalW) / 2;
          for (let i = 0; i < count; i++) {
            const wx = sx + i * (winW + gap);
            api.draw.roundRect(ctx, wx, y + 11, winW, winH, 3, style.win, 'rgba(0,0,0,0.18)', 1.5);
            ctx.fillStyle = 'rgba(255,255,255,0.65)';
            ctx.beginPath();
            ctx.moveTo(wx + 2, y + 13);
            ctx.lineTo(wx + 8, y + 13);
            ctx.lineTo(wx + 2, y + 21);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      api.onRender((ctx, elapsed) => {
        // 隨高度平滑切換：晴空 → 黃金霞光 → 深邃星際極光（延伸 16:9 滿版）
        const skyProgress = clamp(cameraOffsetY / 560, 0, 1);
        const grad = ctx.createLinearGradient(0, 0, 0, api.H);
        if (skyProgress < 0.45) {
          grad.addColorStop(0, '#0284C7');
          grad.addColorStop(0.55, '#38BDF8');
          grad.addColorStop(1, '#E0F2FE');
        } else if (skyProgress < 0.78) {
          grad.addColorStop(0, '#312E81');
          grad.addColorStop(0.5, '#C084FC');
          grad.addColorStop(1, '#FDBA74');
        } else {
          grad.addColorStop(0, '#0B1120');
          grad.addColorStop(0.55, '#1E1B4B');
          grad.addColorStop(1, '#3B82F6');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(-60, 0, 920, api.H);

        // 低空溫暖體積陽光束／高空極光彩帶與閃爍繁星
        if (skyProgress < 0.55) {
          ctx.save();
          ctx.globalAlpha = (1 - skyProgress / 0.55) * 0.2;
          for (let sbi = 0; sbi < 3; sbi++) {
            const sx = 80 + sbi * 260 + Math.sin(elapsed * 0.5 + sbi) * 20;
            ctx.fillStyle = '#FEF9C3';
            ctx.beginPath();
            ctx.moveTo(sx, 0);
            ctx.lineTo(sx + 80, 0);
            ctx.lineTo(sx + 210, api.H);
            ctx.lineTo(sx + 90, api.H);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        } else {
          ctx.save();
          const starA = clamp((skyProgress - 0.45) / 0.45, 0, 1);
          // 柔和極光絲帶
          const aurG = ctx.createLinearGradient(0, 40, 800, 180);
          aurG.addColorStop(0, `rgba(52, 211, 153, ${(starA * 0.22).toFixed(2)})`);
          aurG.addColorStop(0.5, `rgba(56, 189, 248, ${(starA * 0.24).toFixed(2)})`);
          aurG.addColorStop(1, `rgba(192, 132, 252, ${(starA * 0.22).toFixed(2)})`);
          ctx.strokeStyle = aurG;
          ctx.lineWidth = 34;
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (let ax = -40; ax <= 860; ax += 60) {
            const ay = 105 + Math.sin(elapsed * 1.1 + ax * 0.01) * 26;
            if (ax === -40) ctx.moveTo(ax, ay);
            else ctx.lineTo(ax, ay);
          }
          ctx.stroke();

          // 閃爍繁星
          for (let i = 0; i < 34; i++) {
            const sx = ((i * 157 + i * i * 19) % 900) - 50;
            const sy = (i * 53 + i * i * 7) % 280;
            const tw = 0.35 + 0.65 * Math.abs(Math.sin(elapsed * 2.4 + i));
            ctx.fillStyle = i % 4 === 0 ? `rgba(254,240,138,${(starA * tw).toFixed(2)})` : `rgba(255,255,255,${(starA * tw).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(sx, sy, safeR(1.5 + (i % 3) * 0.6), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // 視差城市天際線剪影（隨高度緩緩下沉，超強空間縱深感！）
        const skylineShift = cameraOffsetY * 0.32;
        if (skylineShift < 260) {
          ctx.save();
          ctx.translate(0, skylineShift);
          ctx.fillStyle = skyProgress > 0.45 ? 'rgba(30, 27, 75, 0.55)' : 'rgba(14, 116, 144, 0.24)';
          const buildings = [
            [-40, 320, 68, 220], [34, 355, 58, 185], [96, 295, 72, 245],
            [176, 365, 54, 175], [585, 340, 64, 200], [656, 285, 78, 255],
            [742, 330, 72, 210], [818, 355, 56, 185]
          ];
          buildings.forEach(([bx, by, bw, bh], bi) => {
            ctx.fillRect(bx, by, bw, bh);
            ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
            for (let wy = by + 16; wy < 430; wy += 24) {
              for (let wx = bx + 10; wx < bx + bw - 14; wx += 18) {
                if ((wx + wy + bi) % 3 !== 0) ctx.fillRect(wx, wy, 8, 10);
              }
            }
            ctx.fillStyle = skyProgress > 0.45 ? 'rgba(30, 27, 75, 0.55)' : 'rgba(14, 116, 144, 0.24)';
          });
          ctx.restore();
        }

        // 飄動雲朵（視差移動）
        api.draw.cloud(ctx, ((elapsed * 16) % 940) - 80, 95 + (cameraOffsetY * 0.25) % 180, 0.85);
        api.draw.cloud(ctx, ((elapsed * 11 + 430) % 940) - 80, 155 + (cameraOffsetY * 0.25) % 180, 0.7);

        // 金光閃耀背景光暈
        if (goldFlash > 0) {
          ctx.save();
          ctx.fillStyle = `rgba(250, 204, 21, ${(goldFlash * 0.26).toFixed(2)})`;
          ctx.fillRect(-60, 0, 920, api.H);
          ctx.restore();
        }

        ctx.save();
        ctx.translate(0, cameraOffsetY);

        // 城市地面與綠樹
        const grassG = ctx.createLinearGradient(0, groundWorldY, 0, groundWorldY + 120);
        grassG.addColorStop(0, '#4ADE80');
        grassG.addColorStop(1, '#16A34A');
        ctx.fillStyle = grassG;
        ctx.fillRect(-60, groundWorldY, 920, 120);
        ctx.fillStyle = '#64748B';
        ctx.fillRect(-60, groundWorldY, 920, 12);
        api.draw.emoji(ctx, '🌳', 145, groundWorldY - 22, 48);
        api.draw.emoji(ctx, '🌳', 655, groundWorldY - 22, 48);

        // 目標高度發光標線
        const goalWorldY = groundWorldY - blockH * (goalFloors + 1);
        ctx.save();
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -elapsed * 22;
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(90, goalWorldY);
        ctx.lineTo(710, goalWorldY);
        ctx.stroke();
        api.draw.pillButton(ctx, 610, goalWorldY - 18, 155, 34, `🏁 ${goalFloors} 層終點線`, '#F59E0B', '#FFFFFF', false);
        ctx.restore();

        // 已疊好的大樓樓層（頂層附果凍落地彈壓手感）
        tower.forEach((b, idx) => {
          const isTop = idx === tower.length - 1;
          ctx.save();
          if (isTop && towerSquash > 0.01) {
            const cx = b.x + b.w / 2;
            const botY = b.y + b.h;
            ctx.translate(cx, botY);
            ctx.scale(1 + towerSquash * 0.08, 1 - towerSquash * 0.14);
            ctx.translate(-cx, -botY);
          }
          drawFloorBlock(ctx, b.x, b.y, b.w, b.h, b.style, b.isBase, goldFlash > 0 && isTop, b.perfect);
          ctx.restore();
        });

        // 塔頂左右微弱金色完美對齊參考光點
        if (!won && activeBlock && !activeBlock.dropping) {
          const top = tower[tower.length - 1];
          const topCenter = top.x + top.w / 2;
          const aligned = Math.abs(activeBlock.x + activeBlock.w / 2 - topCenter) <= 15;
          ctx.save();
          ctx.strokeStyle = aligned ? 'rgba(250, 204, 21, 0.85)' : 'rgba(255, 255, 255, 0.32)';
          ctx.lineWidth = aligned ? 3 : 1.5;
          ctx.setLineDash([4, 5]);
          [top.x, top.x + top.w].forEach(gx => {
            ctx.beginPath();
            ctx.moveTo(gx, top.y);
            ctx.lineTo(gx, top.y - 120);
            ctx.stroke();
          });
          ctx.restore();
        }

        // 命中衝擊光波與落地煙塵
        impactWaves.forEach(iw => {
          const a = clamp(iw.life / Math.max(0.05, iw.maxLife), 0, 1);
          ctx.save();
          ctx.globalAlpha = a * 0.88;
          api.draw.roundRect(
            ctx,
            iw.x - iw.expand,
            iw.y - iw.expand * 0.25,
            iw.w + iw.expand * 2,
            iw.h + iw.expand * 0.5,
            10,
            null,
            iw.color,
            Math.max(1.5, 4.5 * a)
          );
          ctx.restore();
        });
        dustPuffs.forEach(dp => {
          const a = clamp(dp.life / dp.maxLife, 0, 1);
          ctx.save();
          ctx.globalAlpha = a * 0.65;
          ctx.fillStyle = dp.color;
          ctx.beginPath();
          ctx.arc(dp.x, dp.y, safeR(dp.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 過關金冠尖塔與慶祝光環
        if (won) {
          const top = tower[tower.length - 1];
          const tx = top.x + top.w / 2;
          const ty = top.y - 30;
          drawRadialGlow(ctx, tx, ty, 64 + Math.sin(elapsed * 8) * 6, 'rgba(254, 240, 138, 0.85)', 'rgba(250, 204, 21, 0)');
          drawStarburst(ctx, tx, ty, 52, elapsed * 2.2, 'rgba(254, 240, 138, 0.55)', 8);
          api.draw.emoji(ctx, '🏆', tx, ty, 54);
        }

        // 切落碎塊
        debris.forEach(d => {
          ctx.save();
          ctx.translate(d.x + d.w / 2, d.y + d.h / 2);
          ctx.rotate(d.rot);
          api.draw.roundRect(ctx, -d.w / 2, -d.h / 2, Math.max(4, d.w), d.h, 4, d.color, '#FFFFFF', 1.5);
          ctx.restore();
        });

        // 上方擺動吊車、動作流光拖尾與當前樓層
        if (activeBlock) {
          const cx = activeBlock.x + activeBlock.w / 2;
          if (!activeBlock.dropping) {
            // 吊臂鋼索、滑輪與金屬黃黑安全吊鉤
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 4.5;
            ctx.beginPath();
            ctx.moveTo(400, activeBlock.y - 135);
            ctx.lineTo(cx, activeBlock.y - 10);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(226, 232, 240, 0.7)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(399, activeBlock.y - 135);
            ctx.lineTo(cx - 1, activeBlock.y - 10);
            ctx.stroke();
            api.draw.roundRect(ctx, cx - 18, activeBlock.y - 18, 36, 18, 6, '#FACC15', '#92400E', 2.5);
            api.draw.glossyBall(ctx, cx, activeBlock.y - 9, 4.5, '#FEF08A', '#78350F');
          } else {
            // 高速下落流光殘影與兩側氣流風切線
            activeBlock.trail.forEach((tr, idx) => {
              const ratio = (idx + 1) / activeBlock.trail.length;
              ctx.save();
              ctx.globalAlpha = ratio * 0.22;
              api.draw.roundRect(ctx, tr.x, tr.y, activeBlock.w, activeBlock.h, 6, activeBlock.style.light || activeBlock.style.wall);
              ctx.restore();
            });
            ctx.save();
            ctx.strokeStyle = 'rgba(255,255,255,0.65)';
            ctx.lineWidth = 2.5;
            ctx.lineCap = 'round';
            [-12, activeBlock.w + 12].forEach(ox => {
              ctx.beginPath();
              ctx.moveTo(activeBlock.x + ox, activeBlock.y + 8);
              ctx.lineTo(activeBlock.x + ox, activeBlock.y - 36);
              ctx.stroke();
            });
            ctx.restore();
          }
          drawFloorBlock(ctx, activeBlock.x, activeBlock.y, activeBlock.w, activeBlock.h, activeBlock.style, false, false, false);
        }

        ctx.restore();

        // 左上角樓層高度表（含迷你進度條與獨立連擊標籤，零重疊）
        const builtCount = tower.length - 1;
        api.draw.roundRect(ctx, 18, 16, 178, 76, 18, 'rgba(255,255,255,0.94)', '#3B82F6', 3);
        api.draw.text(ctx, `🏢 樓高：${builtCount} 層`, 107, 36, 19, '#1E293B');
        api.draw.text(ctx, `目標：${goalFloors} 層`, 107, 58, 15, '#0284C7');
        api.draw.roundRect(ctx, 32, 72, 150, 10, 5, '#E2E8F0');
        const fpct = clamp(builtCount / Math.max(1, goalFloors), 0, 1);
        if (fpct > 0.01) {
          api.draw.roundRect(ctx, 32, 72, Math.max(10, 150 * fpct), 10, 5, '#3B82F6');
        }
        if (perfectStreak >= 2) {
          api.draw.pillButton(ctx, 18, 98, 152, 32, `✨ ${perfectStreak} 連完美！`, '#F59E0B', '#FFFFFF', false);
        }
      });
    }
  });

  // ===========================================================================
  // 084 霓虹桌上曲棍球
  // ===========================================================================
  registerGame({
    id: 'g084',
    num: 84,
    title: '霓虹桌上曲棍球',
    category: 'arcade',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'Glow Hockey 爆款',
    icon: '🏒',
    bgmTrack: 3,
    rulesText: '滑鼠控制下半場紅色發光擊球盤，把霓虹冰球高速撞進上方藍色 AI 守門員的球門！',
    setup(api) {
      const lv = api.level;
      const winTarget = 3 + Math.floor(lv / 3);
      let playerScore = 0;
      let aiScore = 0;
      let ended = false;
      let goalFreeze = 0;

      // 直立發光球桌範圍（置中，左右留霓虹記分板）
      const tbl = {
        x: 205,
        y: 16,
        w: 390,
        h: 468,
        goalW: 146
      };
      const midY = tbl.y + tbl.h / 2;
      const goalLeft = tbl.x + (tbl.w - tbl.goalW) / 2;
      const goalRight = goalLeft + tbl.goalW;

      const player = {
        x: 400,
        y: tbl.y + tbl.h - 68,
        prevX: 400,
        prevY: tbl.y + tbl.h - 68,
        vx: 0,
        vy: 0,
        r: 28,
        hitGlow: 0,
        trail: []
      };

      const ai = {
        x: 400,
        y: tbl.y + 68,
        vx: 0,
        vy: 0,
        r: 28,
        hitGlow: 0,
        trail: []
      };

      const puck = {
        x: 400,
        y: midY,
        vx: 0,
        vy: 0,
        r: 17,
        trail: []
      };

      let wallFlash = { top: 0, bot: 0, left: 0, right: 0 };
      let goalOverload = { top: 0, bot: 0 };
      const sparks = [];
      const shockwaves = [];

      function emitSparks(x, y, nx, ny, colors, count, power) {
        const baseAng = Math.atan2(ny, nx);
        for (let i = 0; i < count; i++) {
          const ang = baseAng + (Math.random() - 0.5) * 1.9;
          const spd = (140 + Math.random() * 260) * (power || 1);
          sparks.push({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            color: colors[i % colors.length],
            len: 8 + Math.random() * 12,
            life: 0.22 + Math.random() * 0.22,
            maxLife: 0.44
          });
        }
      }

      function addShockwave(x, y, maxR, color) {
        shockwaves.push({ x, y, r: 8, maxR, color, life: 0.28, maxLife: 0.28 });
      }

      function resetRound(serveToPlayer) {
        puck.x = 400;
        puck.y = midY + (serveToPlayer ? 36 : -36);
        const ang = (Math.random() * 0.8 - 0.4) + (serveToPlayer ? Math.PI / 2 : -Math.PI / 2);
        const spd = 210 + lv * 12;
        puck.vx = Math.cos(ang) * spd;
        puck.vy = Math.sin(ang) * spd;
        puck.trail.length = 0;
        ai.x = 400;
        ai.y = tbl.y + 66;
      }

      resetRound(true);
      api.setScore(`${playerScore} : ${aiScore}`, `先得 ${winTarget} 分獲勝`);
      api.setPrompt(`滑鼠移動下半場紅色圓盤擊球！先攻進上方球門得 ${winTarget} 分獲勝！`, true);
      setAudioIntensity(0.45);
      if (typeof api.onCleanup === 'function') {
        api.onCleanup(() => setAudioIntensity(0.25));
      }

      api.onPointerMove((px, py) => {
        player.x = clamp(px, tbl.x + player.r + 4, tbl.x + tbl.w - player.r - 4);
        player.y = clamp(py, midY + player.r + 4, tbl.y + tbl.h - player.r - 4);
      });

      api.onPointerDown((px, py) => {
        player.x = clamp(px, tbl.x + player.r + 4, tbl.x + tbl.w - player.r - 4);
        player.y = clamp(py, midY + player.r + 4, tbl.y + tbl.h - player.r - 4);
      });

      function collideMallet(m, isPlayer) {
        const dx = puck.x - m.x;
        const dy = puck.y - m.y;
        const dist = Math.hypot(dx, dy);
        const minDist = puck.r + m.r;
        if (dist < minDist && dist > 0.0001) {
          const nx = dx / dist;
          const ny = dy / dist;
          // 推開避免重疊
          puck.x = m.x + nx * (minDist + 1.5);
          puck.y = m.y + ny * (minDist + 1.5);

          // 計算相對反射與球拍推力
          const relVx = puck.vx - m.vx;
          const relVy = puck.vy - m.vy;
          const sepVel = relVx * nx + relVy * ny;
          if (sepVel < 0) {
            puck.vx -= 1.85 * sepVel * nx;
            puck.vy -= 1.85 * sepVel * ny;
          }
          puck.vx += m.vx * 0.55;
          puck.vy += m.vy * 0.55;

          const maxSpd = 640 + lv * 22;
          const minHitSpd = 270;
          const curSpd = Math.hypot(puck.vx, puck.vy);
          if (curSpd > maxSpd) {
            puck.vx = (puck.vx / curSpd) * maxSpd;
            puck.vy = (puck.vy / curSpd) * maxSpd;
          } else if (curSpd < minHitSpd) {
            puck.vx = nx * minHitSpd;
            puck.vy = ny * minHitSpd;
          }

          m.hitGlow = 1.0;
          const hitX = puck.x - nx * puck.r;
          const hitY = puck.y - ny * puck.r;
          const accent = isPlayer ? '#F43F5E' : '#38BDF8';
          const hardHit = curSpd > 460;
          emitSparks(hitX, hitY, nx, ny, ['#FFFFFF', '#FEF08A', accent, '#22D3EE'], hardHit ? 16 : 10, hardHit ? 1.25 : 0.9);
          addShockwave(hitX, hitY, hardHit ? 62 : 44, hardHit ? '#FEF08A' : accent);
          if (hardHit) {
            safeHitstop(api, 0.025);
            safeFlash(api, isPlayer ? '#FECDD3' : '#BAE6FD', 0.14);
            safeShake(api, 3.4);
          } else {
            safeShake(api, 1.8);
          }
          api.sfx('bounce');
          api.particles(hitX, hitY, ['#22D3EE', accent, '#FACC15'], hardHit ? 14 : 9);
        }
      }

      api.onUpdate((dt, elapsed) => {
        if (ended) return;

        // 支援鍵盤方向鍵微調玩家圓盤
        const keySpd = 340;
        if (api.keys.ArrowLeft || api.keys.a) player.x -= keySpd * dt;
        if (api.keys.ArrowRight || api.keys.d) player.x += keySpd * dt;
        if (api.keys.ArrowUp || api.keys.w) player.y -= keySpd * dt;
        if (api.keys.ArrowDown || api.keys.s) player.y += keySpd * dt;
        player.x = clamp(player.x, tbl.x + player.r + 4, tbl.x + tbl.w - player.r - 4);
        player.y = clamp(player.y, midY + player.r + 4, tbl.y + tbl.h - player.r - 4);

        player.vx = clamp((player.x - player.prevX) / Math.max(0.008, dt), -750, 750);
        player.vy = clamp((player.y - player.prevY) / Math.max(0.008, dt), -750, 750);
        player.prevX = player.x;
        player.prevY = player.y;

        if (player.hitGlow > 0) player.hitGlow = Math.max(0, player.hitGlow - dt * 3.8);
        if (ai.hitGlow > 0) ai.hitGlow = Math.max(0, ai.hitGlow - dt * 3.8);
        if (goalOverload.top > 0) goalOverload.top = Math.max(0, goalOverload.top - dt * 1.4);
        if (goalOverload.bot > 0) goalOverload.bot = Math.max(0, goalOverload.bot - dt * 1.4);

        player.trail.push({ x: player.x, y: player.y });
        if (player.trail.length > 5) player.trail.shift();
        ai.trail.push({ x: ai.x, y: ai.y });
        if (ai.trail.length > 5) ai.trail.shift();

        Object.keys(wallFlash).forEach(k => {
          if (wallFlash[k] > 0) wallFlash[k] = Math.max(0, wallFlash[k] - dt * 3.2);
        });

        // 更新電光火花與衝擊波
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vx *= Math.pow(0.9, dt * 60);
          sp.vy *= Math.pow(0.9, dt * 60);
          sp.life -= dt;
          if (sp.life <= 0) sparks.splice(i, 1);
        }
        for (let i = shockwaves.length - 1; i >= 0; i--) {
          const sw = shockwaves[i];
          sw.life -= dt;
          const prog = 1 - clamp(sw.life / Math.max(0.05, sw.maxLife), 0, 1);
          sw.r = 8 + (sw.maxR - 8) * prog;
          if (sw.life <= 0) shockwaves.splice(i, 1);
        }

        if (goalFreeze > 0) {
          goalFreeze -= dt;
          return;
        }

        // 上方藍色 AI 守門員智慧追蹤（循序漸進難度，低關卡留出球門兩側空檔讓小朋友爽快破門！）
        const aiMaxSpd = 135 + lv * 22;
        const patrolBias = Math.sin(elapsed * 2.8) * Math.max(8, 36 - lv * 2.6);
        let targetAiX = 400 + patrolBias;
        let targetAiY = tbl.y + 62;
        if (puck.y < midY + 30) {
          targetAiX = clamp(puck.x + patrolBias * 0.75, tbl.x + ai.r + 12, tbl.x + tbl.w - ai.r - 12);
          if (puck.y < midY - 20 && puck.vy > -120 && puck.y > ai.y - 10) {
            // 主動出擊推球
            targetAiY = clamp(puck.y - 8, tbl.y + ai.r + 8, midY - ai.r - 12);
          }
        } else {
          targetAiX = clamp(puck.x * 0.55 + 400 * 0.45 + patrolBias, goalLeft + 10, goalRight - 10);
        }

        const adx = targetAiX - ai.x;
        const ady = targetAiY - ai.y;
        const adist = Math.hypot(adx, ady);
        if (adist > 1) {
          const step = Math.min(adist, aiMaxSpd * dt);
          ai.vx = (adx / adist) * (step / Math.max(0.008, dt));
          ai.vy = (ady / adist) * (step / Math.max(0.008, dt));
          ai.x += (adx / adist) * step;
          ai.y += (ady / adist) * step;
        } else {
          ai.vx = 0;
          ai.vy = 0;
        }
        ai.x = clamp(ai.x, tbl.x + ai.r + 4, tbl.x + tbl.w - ai.r - 4);
        ai.y = clamp(ai.y, tbl.y + ai.r + 4, midY - ai.r - 8);

        // 子步進物理確保高速冰球絕不穿模
        const steps = 3;
        const subDt = dt / steps;
        for (let s = 0; s < steps; s++) {
          puck.x += puck.vx * subDt;
          puck.y += puck.vy * subDt;

          // 微空氣阻力避免無限暴衝，但維持最低動能不卡球
          puck.vx *= Math.pow(0.992, subDt * 60);
          puck.vy *= Math.pow(0.992, subDt * 60);

          // 左右邊牆反彈＋霓虹電光火花
          if (puck.x - puck.r < tbl.x) {
            puck.x = tbl.x + puck.r;
            puck.vx = Math.abs(puck.vx);
            wallFlash.left = 1;
            emitSparks(tbl.x + 2, puck.y, 1, 0, ['#34D399', '#FFFFFF', '#FEF08A'], 9, 0.85);
            addShockwave(tbl.x + 2, puck.y, 34, '#34D399');
            safeShake(api, 1.4);
            api.sfx('click');
          } else if (puck.x + puck.r > tbl.x + tbl.w) {
            puck.x = tbl.x + tbl.w - puck.r;
            puck.vx = -Math.abs(puck.vx);
            wallFlash.right = 1;
            emitSparks(tbl.x + tbl.w - 2, puck.y, -1, 0, ['#C084FC', '#FFFFFF', '#FEF08A'], 9, 0.85);
            addShockwave(tbl.x + tbl.w - 2, puck.y, 34, '#C084FC');
            safeShake(api, 1.4);
            api.sfx('click');
          }

          // 上方邊牆與藍色球門判定
          const inGoalX = puck.x > goalLeft + puck.r * 0.4 && puck.x < goalRight - puck.r * 0.4;
          if (puck.y - puck.r < tbl.y) {
            if (inGoalX) {
              // 玩家進球得分！
              playerScore++;
              goalOverload.top = 1.0;
              emitSparks(puck.x, tbl.y + 8, 0, 1, ['#22D3EE', '#FEF08A', '#4ADE80', '#FFFFFF'], 24, 1.4);
              addShockwave(puck.x, tbl.y + 6, 115, '#22D3EE');
              addShockwave(puck.x, tbl.y + 6, 75, '#FEF08A');
              safeHitstop(api, 0.048);
              safeFlash(api, '#FEF08A', 0.28);
              safeShake(api, 5.5);
              api.sfx('coin');
              api.particles(puck.x, tbl.y + 18, ['#22D3EE', '#FACC15', '#4ADE80', '#FFFFFF'], 38);
              api.popupText(400, 175, '⚡ 破網得分！+1', '#FACC15');
              api.setScore(`${playerScore} : ${aiScore}`, `先得 ${winTarget} 分獲勝`);
              if (playerScore >= winTarget) {
                ended = true;
                api.setTimeout(() => {
                  api.winLevel(3, playerScore * 120 - aiScore * 20, '霓虹曲棍球冠軍！你的反應超神速！');
                }, 420);
              } else {
                api.speak('好球！破網得分！', { rate: 1.1 });
                goalFreeze = 0.85;
                resetRound(false);
              }
              break;
            } else {
              puck.y = tbl.y + puck.r;
              puck.vy = Math.abs(puck.vy);
              wallFlash.top = 1;
              emitSparks(puck.x, tbl.y + 2, 0, 1, ['#38BDF8', '#FFFFFF', '#FEF08A'], 9, 0.85);
              addShockwave(puck.x, tbl.y + 2, 34, '#38BDF8');
              safeShake(api, 1.4);
              api.sfx('click');
            }
          }

          // 下方邊牆與玩家球門判定
          if (puck.y + puck.r > tbl.y + tbl.h) {
            if (inGoalX) {
              aiScore++;
              goalOverload.bot = 1.0;
              emitSparks(puck.x, tbl.y + tbl.h - 8, 0, -1, ['#FB7185', '#F43F5E', '#FFFFFF'], 20, 1.25);
              addShockwave(puck.x, tbl.y + tbl.h - 6, 98, '#F43F5E');
              safeHitstop(api, 0.04);
              safeFlash(api, '#FB7185', 0.24);
              safeShake(api, 4.8);
              api.sfx('wrong');
              api.particles(puck.x, tbl.y + tbl.h - 18, ['#FB7185', '#F43F5E'], 26);
              api.popupText(400, 325, '對手進球！守住球門反擊吧！', '#FB7185');
              api.setScore(`${playerScore} : ${aiScore}`, `先得 ${winTarget} 分獲勝`);
              if (aiScore >= winTarget) {
                ended = true;
                api.setTimeout(() => {
                  api.loseLevel('差一點點！守住下方球門再挑戰一場吧！');
                }, 450);
              } else {
                api.speak('沒關係，守住球門馬上反擊！');
                goalFreeze = 0.85;
                resetRound(true);
              }
              break;
            } else {
              puck.y = tbl.y + tbl.h - puck.r;
              puck.vy = -Math.abs(puck.vy);
              wallFlash.bot = 1;
              emitSparks(puck.x, tbl.y + tbl.h - 2, 0, -1, ['#F43F5E', '#FFFFFF', '#FEF08A'], 9, 0.85);
              addShockwave(puck.x, tbl.y + tbl.h - 2, 34, '#F43F5E');
              safeShake(api, 1.4);
              api.sfx('click');
            }
          }

          collideMallet(player, true);
          collideMallet(ai, false);

          // 四個角落圓弧導角微推力保護（防止冰球被圓盤擠死在牆角）
          const corners = [
            [tbl.x, tbl.y],
            [tbl.x + tbl.w, tbl.y],
            [tbl.x, tbl.y + tbl.h],
            [tbl.x + tbl.w, tbl.y + tbl.h]
          ];
          for (let cIdx = 0; cIdx < 4; cIdx++) {
            const cx = corners[cIdx][0];
            const cy = corners[cIdx][1];
            const cd = Math.hypot(puck.x - cx, puck.y - cy);
            if (cd < 46) {
              const pushX = (400 - puck.x) * 3.2;
              const pushY = (midY - puck.y) * 3.2;
              puck.vx += pushX * subDt;
              puck.vy += pushY * subDt;
            }
          }

          // 嚴格速度上限保護，杜絕極端反彈穿牆
          const maxCap = 620 + lv * 20;
          const spNow = Math.hypot(puck.vx, puck.vy);
          if (spNow > maxCap) {
            puck.vx = (puck.vx / spNow) * maxCap;
            puck.vy = (puck.vy / spNow) * maxCap;
          }
        }

        // 防角落靜止與水平平行彈跳死循環保護
        const totalSpd = Math.hypot(puck.vx, puck.vy);
        if (totalSpd < 135) {
          puck.vx += (400 - puck.x) * 1.1;
          puck.vy += (midY - puck.y) * 1.1 || 140;
        } else if (Math.abs(puck.vy) < 52) {
          puck.vy += (puck.y < midY ? 95 : -95) * dt * 8;
        }

        setAudioIntensity(clamp(0.35 + (totalSpd / 650) * 0.65, 0.35, 1));
        puck.trail.push({ x: puck.x, y: puck.y, spd: totalSpd });
        if (puck.trail.length > 18) puck.trail.shift();
      });

      function drawGlowMallet(ctx, m, mainColor, coreColor, glowRgba) {
        // 移動微弱殘影
        m.trail.forEach((pt, idx) => {
          const ratio = (idx + 1) / m.trail.length;
          ctx.save();
          ctx.globalAlpha = ratio * 0.14;
          ctx.fillStyle = mainColor;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, safeR(m.r * (0.72 + ratio * 0.25)), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        ctx.save();
        // 外層賽博能量光暈
        const haloR = m.r + 16 + m.hitGlow * 14;
        drawRadialGlow(ctx, m.x, m.y, haloR, glowRgba, 'rgba(0,0,0,0)');

        ctx.shadowColor = mainColor;
        ctx.shadowBlur = 18 + m.hitGlow * 14;
        ctx.beginPath();
        ctx.arc(m.x, m.y, safeR(m.r), 0, Math.PI * 2);
        const bodyG = ctx.createRadialGradient(m.x - 6, m.y - 6, 3, m.x, m.y, safeR(m.r));
        bodyG.addColorStop(0, '#334155');
        bodyG.addColorStop(1, '#0F172A');
        ctx.fillStyle = bodyG;
        ctx.fill();
        ctx.lineWidth = 5 + m.hitGlow * 2;
        ctx.strokeStyle = m.hitGlow > 0.45 ? '#FFFFFF' : mainColor;
        ctx.stroke();

        // 內層副導光環
        ctx.beginPath();
        ctx.arc(m.x, m.y, safeR(m.r * 0.72), 0, Math.PI * 2);
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.stroke();

        // 立體發光握柄核心
        api.draw.glossyBall(ctx, m.x, m.y, safeR(m.r * 0.44), coreColor, '#FFFFFF');
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        // 深邃賽博霓虹背景與科技網格（延伸 16:9 滿版）
        ctx.fillStyle = '#070B14';
        ctx.fillRect(-60, 0, 920, api.H);

        // 雙側環境霓虹散射光暈
        drawRadialGlow(ctx, 90, 260, 220, 'rgba(244, 63, 94, 0.14)', 'rgba(0,0,0,0)');
        drawRadialGlow(ctx, 710, 240, 220, 'rgba(56, 189, 248, 0.14)', 'rgba(0,0,0,0)');

        // 背景細緻賽博科技方格線
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
        ctx.lineWidth = 1;
        for (let gx = -60; gx <= 860; gx += 40) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, api.H);
          ctx.stroke();
        }
        for (let gy = 0; gy <= api.H; gy += 40) {
          ctx.beginPath();
          ctx.moveTo(-60, gy);
          ctx.lineTo(860, gy);
          ctx.stroke();
        }
        ctx.restore();

        // 左側玩家霓虹記分板（含賽點進度光珠）
        api.draw.roundRect(ctx, 22, 130, 162, 240, 22, 'rgba(17, 24, 39, 0.92)', '#F43F5E', 3);
        api.draw.text(ctx, '🔴 玩家得分', 103, 170, 21, '#FDA4AF');
        api.draw.text(ctx, String(playerScore), 103, 240, 64, '#F43F5E');
        api.draw.text(ctx, `目標 ${winTarget} 分`, 103, 304, 18, '#94A3B8');
        for (let pi = 0; pi < winTarget; pi++) {
          const px = 103 - ((winTarget - 1) * 18) / 2 + pi * 18;
          ctx.fillStyle = pi < playerScore ? '#F43F5E' : 'rgba(148,163,184,0.28)';
          ctx.beginPath();
          ctx.arc(px, 340, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // 右側電腦霓虹記分板
        api.draw.roundRect(ctx, 616, 130, 162, 240, 22, 'rgba(17, 24, 39, 0.92)', '#38BDF8', 3);
        api.draw.text(ctx, '🔵 電腦守門員', 697, 170, 20, '#7DD3FC');
        api.draw.text(ctx, String(aiScore), 697, 240, 64, '#38BDF8');
        api.draw.text(ctx, `第 ${lv} 級速度`, 697, 304, 18, '#94A3B8');
        for (let aiIdx = 0; aiIdx < winTarget; aiIdx++) {
          const ax = 697 - ((winTarget - 1) * 18) / 2 + aiIdx * 18;
          ctx.fillStyle = aiIdx < aiScore ? '#38BDF8' : 'rgba(148,163,184,0.28)';
          ctx.beginPath();
          ctx.arc(ax, 340, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // 發光冰球桌面底板與冰面光澤格紋
        const deskG = ctx.createLinearGradient(tbl.x, tbl.y, tbl.x + tbl.w, tbl.y + tbl.h);
        deskG.addColorStop(0, '#0B1324');
        deskG.addColorStop(0.5, '#0F1A33');
        deskG.addColorStop(1, '#0B1324');
        api.draw.roundRect(ctx, tbl.x, tbl.y, tbl.w, tbl.h, 22, deskG);

        // 桌面賽博掃描線與斜角冰面反光
        ctx.save();
        ctx.beginPath();
        ctx.rect(tbl.x + 6, tbl.y + 6, tbl.w - 12, tbl.h - 12);
        ctx.clip();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.lineWidth = 1;
        for (let dy = tbl.y + 24; dy < tbl.y + tbl.h; dy += 26) {
          ctx.beginPath();
          ctx.moveTo(tbl.x, dy);
          ctx.lineTo(tbl.x + tbl.w, dy);
          ctx.stroke();
        }
        // 中線與雙層呼吸中圈
        const puckSpd = Math.hypot(puck.vx, puck.vy);
        const pulseR = 56 + Math.sin(elapsed * 4.5) * 2.5 + clamp(puckSpd / 180, 0, 4);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(tbl.x + 8, midY);
        ctx.lineTo(tbl.x + tbl.w - 8, midY);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(400, midY, safeR(pulseR), 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.25)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(400, midY, safeR(pulseR * 0.62), 0, Math.PI * 2);
        ctx.stroke();

        // 上下球門禁區半圓
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(400, tbl.y, tbl.goalW / 2, 0, Math.PI);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
        ctx.beginPath();
        ctx.arc(400, tbl.y + tbl.h, tbl.goalW / 2, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // 四邊霓虹燈管邊框（避開球門開口）
        ctx.save();
        ctx.lineCap = 'round';
        // 左側青綠燈管
        ctx.shadowColor = '#34D399';
        ctx.shadowBlur = 14 + wallFlash.left * 18;
        ctx.strokeStyle = wallFlash.left > 0.15 ? '#FFFFFF' : '#34D399';
        ctx.lineWidth = 7 + wallFlash.left * 2;
        ctx.beginPath();
        ctx.moveTo(tbl.x, tbl.y + 18);
        ctx.lineTo(tbl.x, tbl.y + tbl.h - 18);
        ctx.stroke();

        // 右側亮紫燈管
        ctx.shadowColor = '#C084FC';
        ctx.shadowBlur = 14 + wallFlash.right * 18;
        ctx.strokeStyle = wallFlash.right > 0.15 ? '#FFFFFF' : '#C084FC';
        ctx.lineWidth = 7 + wallFlash.right * 2;
        ctx.beginPath();
        ctx.moveTo(tbl.x + tbl.w, tbl.y + 18);
        ctx.lineTo(tbl.x + tbl.w, tbl.y + tbl.h - 18);
        ctx.stroke();

        // 上方藍色牆（留中間球門）
        ctx.shadowColor = '#38BDF8';
        ctx.shadowBlur = 14 + wallFlash.top * 18;
        ctx.strokeStyle = wallFlash.top > 0.15 ? '#FFFFFF' : '#38BDF8';
        ctx.lineWidth = 7 + wallFlash.top * 2;
        ctx.beginPath();
        ctx.moveTo(tbl.x + 16, tbl.y);
        ctx.lineTo(goalLeft, tbl.y);
        ctx.moveTo(goalRight, tbl.y);
        ctx.lineTo(tbl.x + tbl.w - 16, tbl.y);
        ctx.stroke();

        // 下方桃紅牆（留中間球門）
        ctx.shadowColor = '#F43F5E';
        ctx.shadowBlur = 14 + wallFlash.bot * 18;
        ctx.strokeStyle = wallFlash.bot > 0.15 ? '#FFFFFF' : '#F43F5E';
        ctx.lineWidth = 7 + wallFlash.bot * 2;
        ctx.beginPath();
        ctx.moveTo(tbl.x + 16, tbl.y + tbl.h);
        ctx.lineTo(goalLeft, tbl.y + tbl.h);
        ctx.moveTo(goalRight, tbl.y + tbl.h);
        ctx.lineTo(tbl.x + tbl.w - 16, tbl.y + tbl.h);
        ctx.stroke();
        ctx.restore();

        // 上下球門動態賽博能量光柵（Energy Barrier Grid）
        function drawGoalGrid(gy, mainCol, glowCol, overload) {
          ctx.save();
          ctx.shadowColor = mainCol;
          ctx.shadowBlur = 14 + overload * 22;
          api.draw.roundRect(ctx, goalLeft, gy - 6, tbl.goalW, 12, 6, overload > 0.1 ? 'rgba(255,255,255,0.75)' : glowCol, mainCol, 2.2);
          // 流動能量橫柵線與節點
          ctx.strokeStyle = overload > 0.1 ? '#FFFFFF' : mainCol;
          ctx.lineWidth = 1.6;
          for (let lx = goalLeft + 14; lx < goalRight - 8; lx += 18) {
            const pulse = 0.4 + 0.6 * Math.abs(Math.sin(elapsed * 7 + lx * 0.08));
            ctx.globalAlpha = pulse;
            ctx.beginPath();
            ctx.moveTo(lx, gy - 5);
            ctx.lineTo(lx, gy + 5);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
          api.draw.glossyBall(ctx, goalLeft, gy, 5.5, '#FFFFFF', mainCol);
          api.draw.glossyBall(ctx, goalRight, gy, 5.5, '#FFFFFF', mainCol);
          ctx.restore();
        }
        drawGoalGrid(tbl.y, '#38BDF8', 'rgba(56,189,248,0.36)', goalOverload.top);
        drawGoalGrid(tbl.y + tbl.h, '#F43F5E', 'rgba(244,63,94,0.36)', goalOverload.bot);

        // 衝擊波光環
        shockwaves.forEach(sw => {
          const a = clamp(sw.life / Math.max(0.05, sw.maxLife), 0, 1);
          ctx.save();
          ctx.globalAlpha = a * 0.85;
          ctx.strokeStyle = sw.color;
          ctx.lineWidth = Math.max(1.5, 4.5 * a);
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, safeR(sw.r), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 冰球賽博漸層流光緞帶殘影（Ribbon Trail）
        if (puck.trail.length > 1) {
          for (let i = 1; i < puck.trail.length; i++) {
            const p0 = puck.trail[i - 1];
            const p1 = puck.trail[i];
            const ratio = i / puck.trail.length;
            const fast = (p1.spd || 0) > 420;
            ctx.save();
            ctx.globalAlpha = ratio * 0.55;
            ctx.strokeStyle = fast ? (ratio > 0.6 ? '#FEF08A' : '#22D3EE') : '#FACC15';
            ctx.lineWidth = Math.max(2, puck.r * 1.55 * ratio);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
            ctx.restore();
          }
        }

        // 冰球外圍霓虹光暈＋旋轉電光核心
        drawRadialGlow(ctx, puck.x, puck.y, puck.r * 2.2, 'rgba(250, 204, 21, 0.45)', 'rgba(250, 204, 21, 0)');
        ctx.save();
        ctx.shadowColor = '#FACC15';
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.arc(puck.x, puck.y, safeR(puck.r), 0, Math.PI * 2);
        const pkG = ctx.createRadialGradient(puck.x - 4, puck.y - 4, 2, puck.x, puck.y, safeR(puck.r));
        pkG.addColorStop(0, '#FFFFFF');
        pkG.addColorStop(0.55, '#FEF08A');
        pkG.addColorStop(1, '#F59E0B');
        ctx.fillStyle = pkG;
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
        ctx.restore();

        // 藍紅雙方霓虹球拍
        drawGlowMallet(ctx, ai, '#38BDF8', '#BAE6FD', 'rgba(56, 189, 248, 0.34)');
        drawGlowMallet(ctx, player, '#F43F5E', '#FECDD3', 'rgba(244, 63, 94, 0.34)');

        // 撞擊邊牆／球拍電光火花（帶速度方向線段）
        sparks.forEach(sp => {
          const a = clamp(sp.life / sp.maxLife, 0, 1);
          const spd = Math.max(1, Math.hypot(sp.vx, sp.vy));
          const ux = sp.vx / spd;
          const uy = sp.vy / spd;
          ctx.save();
          ctx.globalAlpha = a;
          ctx.strokeStyle = sp.color;
          ctx.lineWidth = Math.max(1.5, 3.2 * a);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y);
          ctx.lineTo(sp.x - ux * sp.len * a, sp.y - uy * sp.len * a);
          ctx.stroke();
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 085 世界盃點球神射手
  // ===========================================================================
  registerGame({
    id: 'g085',
    num: 85,
    title: '世界盃點球神射手',
    category: 'arcade',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 5–12歲',
    sourceTag: '足球運動爆款',
    icon: '⚽',
    bgmTrack: 6,
    rulesText: '點擊球門死角瞄準、或從下方足球往上滑動射門，閃過守門員手套破網得分！',
    setup(api) {
      const lv = api.level;
      const goalGoals = 4 + Math.floor(lv * 0.8);
      let goals = 0;
      let score = 0;
      let won = false;

      // 大球門幾何範圍
      const goal = {
        x: 165,
        y: 88,
        w: 470,
        h: 205
      };

      const ballHome = { x: 400, y: 432 };
      const ball = {
        x: ballHome.x,
        y: ballHome.y,
        startX: ballHome.x,
        startY: ballHome.y,
        targetX: 400,
        targetY: 165,
        curveX: 0,
        t: 0,
        state: 'ready', // 'ready' | 'flying' | 'result'
        resultTimer: 0,
        rot: 0,
        trail: []
      };

      const keeper = {
        x: 400,
        y: goal.y + goal.h - 46,
        diveX: 400,
        diveY: goal.y + goal.h - 46,
        diving: false,
        reachR: 46 + Math.min(14, lv * 1.2)
      };

      // 角落黃金加分靶心
      const bonusTarget = {
        x: goal.x + 56,
        y: goal.y + 46,
        r: 28
      };

      function randomizeBonusTarget() {
        const corners = [
          { x: goal.x + 55, y: goal.y + 46 },
          { x: goal.x + goal.w - 55, y: goal.y + 46 },
          { x: goal.x + 62, y: goal.y + goal.h - 44 },
          { x: goal.x + goal.w - 62, y: goal.y + goal.h - 44 }
        ];
        const pick = corners[Math.floor(Math.random() * corners.length)];
        bonusTarget.x = pick.x;
        bonusTarget.y = pick.y;
      }
      randomizeBonusTarget();

      let dragStart = null;
      let netShake = 0;
      let netImpactX = 400;
      let netImpactY = 175;
      let goalCelebTimer = 0;
      const stadiumConfetti = [];
      const stadiumFireworks = [];
      const goalShockwaves = [];

      function spawnStadiumCelebration(ix, iy, isWorldie) {
        goalCelebTimer = 1.35;
        goalShockwaves.push({ x: ix, y: iy, r: 10, maxR: isWorldie ? 145 : 105, color: isWorldie ? '#FACC15' : '#4ADE80', life: 0.42, maxLife: 0.42 });
        goalShockwaves.push({ x: ix, y: iy, r: 6, maxR: 72, color: '#FFFFFF', life: 0.28, maxLife: 0.28 });

        const palette = ['#FACC15', '#4ADE80', '#38BDF8', '#F43F5E', '#A855F7', '#FFFFFF'];
        // 球門後方升空煙火簇
        const bursts = isWorldie ? [220, 400, 580] : [255, 545];
        bursts.forEach((bx, bi) => {
          const by = 52 + (bi % 2) * 26;
          for (let i = 0; i < 16; i++) {
            const ang = (i / 16) * Math.PI * 2 + Math.random() * 0.25;
            const spd = 75 + Math.random() * 145;
            stadiumFireworks.push({
              x: bx,
              y: by,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 20,
              color: palette[(i + bi) % palette.length],
              r: 3 + Math.random() * 2.5,
              life: 0.65 + Math.random() * 0.4,
              maxLife: 1.05
            });
          }
        });
        // 飄落彩帶雨
        for (let ci = 0; ci < 36; ci++) {
          stadiumConfetti.push({
            x: 130 + Math.random() * 540,
            y: 35 + Math.random() * 90,
            vx: (Math.random() - 0.5) * 140,
            vy: -60 - Math.random() * 110,
            w: 6 + Math.random() * 6,
            h: 4 + Math.random() * 4,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 12,
            color: palette[ci % palette.length],
            life: 1.0 + Math.random() * 0.55,
            maxLife: 1.55
          });
        }
      }

      api.setScore(`${goals} / ${goalGoals} 球`, `得分 ${score}`);
      api.setPrompt(`點一下球門角落或拖曳足球射門！踢進 ${goalGoals} 球贏得世界盃！`, true);
      setAudioIntensity(0.4);
      if (typeof api.onCleanup === 'function') {
        api.onCleanup(() => setAudioIntensity(0.25));
      }

      function shootTo(tx, ty) {
        if (won || ball.state !== 'ready') return;
        const clampedX = clamp(tx, goal.x + 22, goal.x + goal.w - 22);
        const clampedY = clamp(ty, goal.y + 22, goal.y + goal.h - 18);

        ball.state = 'flying';
        ball.t = 0;
        ball.startX = ballHome.x;
        ball.startY = ballHome.y;
        ball.targetX = clampedX;
        ball.targetY = clampedY;
        // 香蕉球弧度
        ball.curveX = (clampedX - 400) * 0.22;
        ball.trail.length = 0;

        // 守門員飛撲方向決策（低關卡較常撲反或慢半拍，高關卡反應較快但死角仍有機會破網）
        keeper.diving = true;
        const smartChance = 0.22 + lv * 0.048;
        if (Math.random() < smartChance) {
          keeper.diveX = clamp(clampedX + (Math.random() - 0.5) * 95, goal.x + 55, goal.x + goal.w - 55);
          keeper.diveY = clamp(clampedY + (Math.random() - 0.5) * 55, goal.y + 45, goal.y + goal.h - 32);
        } else {
          // 隨機撲另一側，讓小朋友抓準空檔超有成就感
          const side = clampedX > 400 ? -1 : 1;
          keeper.diveX = clamp(400 + side * (70 + Math.random() * 130), goal.x + 55, goal.x + goal.w - 55);
          keeper.diveY = goal.y + 65 + Math.random() * 95;
        }

        // 踢球瞬間草屑飛濺
        api.particles(ballHome.x, ballHome.y + 12, ['#4ADE80', '#86EFAC', '#FEF08A'], 10);
        safeShake(api, 1.8);
        api.sfx('jump');
      }

      api.onPointerDown((px, py) => {
        if (ball.state !== 'ready' || won) return;
        // 若直接點擊球門附近，立即朝點擊處射門！
        if (py <= goal.y + goal.h + 45 && px >= goal.x - 30 && px <= goal.x + goal.w + 30) {
          shootTo(px, py);
          dragStart = null;
        } else {
          dragStart = { x: px, y: py };
        }
      });

      api.onPointerUp((px, py) => {
        if (!dragStart || ball.state !== 'ready' || won) {
          dragStart = null;
          return;
        }
        // 若直接拖到球門範圍內放開，精準射向放開位置！
        if (py <= goal.y + goal.h + 35 && px >= goal.x - 25 && px <= goal.x + goal.w + 25) {
          shootTo(px, py);
          dragStart = null;
          return;
        }
        const dx = px - dragStart.x;
        const dy = py - dragStart.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 22) {
          // 支援往上刷向球門，或往下拉彈弓瞄準
          if (dy < -15) {
            const aimX = 400 + dx * 1.45;
            const aimY = goal.y + goal.h - clamp((-dy - 20) * 1.1, 25, goal.h - 24);
            shootTo(aimX, aimY);
          } else if (dy > 15) {
            const aimX = 400 - dx * 1.45;
            const aimY = goal.y + goal.h - clamp((dy - 20) * 1.1, 25, goal.h - 24);
            shootTo(aimX, aimY);
          }
        } else if (Math.hypot(px - ballHome.x, py - ballHome.y) <= 48) {
          // 直接點球也隨機踢向瞄準角
          shootTo(goal.x + 60 + Math.random() * (goal.w - 120), goal.y + 45 + Math.random() * (goal.h - 80));
        }
        dragStart = null;
      });

      api.onUpdate((dt, elapsed) => {
        if (netShake > 0) netShake = Math.max(0, netShake - dt * 2.1);
        if (goalCelebTimer > 0) goalCelebTimer = Math.max(0, goalCelebTimer - dt);

        // 更新慶祝煙火、彩帶與破網光波
        for (let i = stadiumFireworks.length - 1; i >= 0; i--) {
          const fw = stadiumFireworks[i];
          fw.x += fw.vx * dt;
          fw.y += fw.vy * dt;
          fw.vx *= Math.pow(0.95, dt * 60);
          fw.vy += 180 * dt;
          fw.life -= dt;
          if (fw.life <= 0) stadiumFireworks.splice(i, 1);
        }
        for (let i = stadiumConfetti.length - 1; i >= 0; i--) {
          const cf = stadiumConfetti[i];
          cf.x += cf.vx * dt + Math.sin(elapsed * 6 + i) * 18 * dt;
          cf.y += cf.vy * dt;
          cf.vy += 260 * dt;
          cf.rot += cf.vrot * dt;
          cf.life -= dt;
          if (cf.life <= 0) stadiumConfetti.splice(i, 1);
        }
        for (let i = goalShockwaves.length - 1; i >= 0; i--) {
          const sw = goalShockwaves[i];
          sw.life -= dt;
          const prog = 1 - clamp(sw.life / Math.max(0.05, sw.maxLife), 0, 1);
          sw.r = 10 + (sw.maxR - 10) * prog;
          if (sw.life <= 0) goalShockwaves.splice(i, 1);
        }

        if (ball.state === 'ready') {
          // 守門員左右靈活巡邏移動
          const patrolSpd = 1.6 + lv * 0.16;
          const range = 135 + Math.min(55, lv * 5);
          keeper.x = 400 + Math.sin(elapsed * patrolSpd) * range;
          keeper.y = goal.y + goal.h - 44 + Math.abs(Math.sin(elapsed * 5)) * -6;
        } else if (ball.state === 'flying') {
          ball.t = Math.min(1, ball.t + dt * 2.15);
          ball.rot += dt * 19;

          // 二次貝茲弧線模擬香蕉球飛行
          const u = 1 - ball.t;
          const ctrlX = (ball.startX + ball.targetX) / 2 + ball.curveX;
          const ctrlY = Math.min(ball.startY, ball.targetY) - 48;
          ball.x = u * u * ball.startX + 2 * u * ball.t * ctrlX + ball.t * ball.t * ball.targetX;
          ball.y = u * u * ball.startY + 2 * u * ball.t * ctrlY + ball.t * ball.t * ball.targetY;
          ball.trail.push({ x: ball.x, y: ball.y, t: ball.t });
          if (ball.trail.length > 18) ball.trail.shift();

          // 守門員飛撲插值
          const diveSpd = (320 + lv * 22) * dt;
          const kdx = keeper.diveX - keeper.x;
          const kdy = keeper.diveY - keeper.y;
          const kd = Math.hypot(kdx, kdy);
          if (kd > 1) {
            keeper.x += (kdx / kd) * Math.min(kd, diveSpd);
            keeper.y += (kdy / kd) * Math.min(kd, diveSpd);
          }

          if (ball.t >= 1) {
            // 抵達球門平面判定
            const saveDist = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
            if (saveDist <= keeper.reachR) {
              // 被守門員撲救
              ball.state = 'result';
              ball.resultTimer = 0.85;
              safeShake(api, 2.8);
              safeFlash(api, '#E2E8F0', 0.16);
              goalShockwaves.push({ x: ball.x, y: ball.y, r: 8, maxR: 58, color: '#94A3B8', life: 0.28, maxLife: 0.28 });
              api.sfx('bounce');
              api.particles(ball.x, ball.y, ['#94A3B8', '#FFFFFF', '#FDE047'], 18);
              api.popupText(ball.x, ball.y - 24, '🧤 好險！被守門員撲出！', '#F97316');
              api.speak('哇！被守門員撲到了，看準空檔再踢一球！');
            } else {
              // 破網進球！
              goals++;
              netShake = 1.0;
              netImpactX = ball.x;
              netImpactY = ball.y;
              const hitBonus = Math.hypot(ball.x - bonusTarget.x, ball.y - bonusTarget.y) <= bonusTarget.r + 18;
              const gain = hitBonus ? 50 : 25;
              score += gain;
              ball.state = 'result';
              ball.resultTimer = 1.0;

              spawnStadiumCelebration(ball.x, ball.y, hitBonus);
              safeHitstop(api, hitBonus ? 0.05 : 0.036);
              safeFlash(api, '#FEF08A', hitBonus ? 0.3 : 0.24);
              safeShake(api, hitBonus ? 5.8 : 4.5);
              setAudioIntensity(Math.min(1, 0.5 + (goals / Math.max(1, goalGoals)) * 0.5));

              api.sfx(hitBonus ? 'magic' : 'coin');
              api.particles(ball.x, ball.y, ['#FACC15', '#4ADE80', '#38BDF8', '#F43F5E', '#FFFFFF'], 40);
              api.popupText(
                ball.x,
                ball.y - 25,
                hitBonus ? `🎯 死角世界波！+${gain}` : `⚽ GOAL 破網得分！+${gain}`,
                '#FACC15'
              );
              api.speak(hitBonus ? '世界波死角破網！太神準啦！' : '好球！破網得分！', { rate: 1.08 });
              api.setScore(`${goals} / ${goalGoals} 球`, `得分 ${score}`);

              if (goals >= goalGoals && !won) {
                won = true;
                api.setTimeout(() => {
                  api.winLevel(3, score, '世界盃金靴獎得主！全場觀眾為你歡呼！');
                }, 550);
              }
            }
          }
        } else if (ball.state === 'result') {
          if (netShake <= 0) {
            // 被撲出微彈落效果
            ball.y += 65 * dt;
          }
          ball.resultTimer -= dt;
          if (ball.resultTimer <= 0 && !won) {
            ball.state = 'ready';
            ball.x = ballHome.x;
            ball.y = ballHome.y;
            ball.trail.length = 0;
            keeper.diving = false;
            randomizeBonusTarget();
          }
        }
      });

      api.onRender((ctx, elapsed) => {
        // 世界盃夜間決賽星辰深藍夜空（延伸 16:9 滿版）
        const skyG = ctx.createLinearGradient(0, 0, 0, 260);
        skyG.addColorStop(0, '#070D1F');
        skyG.addColorStop(0.55, '#13244A');
        skyG.addColorStop(1, '#1E3A6E');
        ctx.fillStyle = skyG;
        ctx.fillRect(-60, 0, 920, 260);

        // 夜間星點
        for (let si = 0; si < 24; si++) {
          const sx = ((si * 173 + si * si * 17) % 900) - 50;
          const sy = (si * 43 + 12) % 145;
          const tw = 0.3 + 0.65 * Math.abs(Math.sin(elapsed * 2.2 + si));
          ctx.fillStyle = `rgba(255,255,255,${tw.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, safeR(1.2 + (si % 2) * 0.7), 0, Math.PI * 2);
          ctx.fill();
        }

        // 左右雙側高聳球場照明燈塔與 LED 燈陣
        const towers = [
          { x: 56, dir: 1 },
          { x: 744, dir: -1 }
        ];
        towers.forEach((tw, idx) => {
          // 燈塔鋼柱
          ctx.fillStyle = '#334155';
          ctx.fillRect(tw.x - 5, 42, 10, 145);
          // 頂部燈板
          api.draw.roundRect(ctx, tw.x - 32, 16, 64, 34, 8, '#1E293B', '#94A3B8', 2);
          // 耀眼 LED 燈泡與外光暈
          drawRadialGlow(ctx, tw.x, 33, 62, 'rgba(254, 249, 195, 0.42)', 'rgba(254, 249, 195, 0)');
          for (let r = 0; r < 2; r++) {
            for (let c = 0; c < 4; c++) {
              ctx.fillStyle = '#FFFBEB';
              ctx.beginPath();
              ctx.arc(tw.x - 21 + c * 14, 26 + r * 13, 3.6, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          // 雙側立體掃射體積聚光燈束（進球慶祝時加速掃射！）
          const sweepSpeed = goalCelebTimer > 0 ? 4.8 : 0.9;
          const sweepX = (idx === 0 ? 310 : 490) + Math.sin(elapsed * sweepSpeed + idx * 1.9) * 145;
          const beamG = ctx.createLinearGradient(tw.x, 34, sweepX, 460);
          beamG.addColorStop(0, goalCelebTimer > 0 ? 'rgba(254, 240, 138, 0.34)' : 'rgba(224, 242, 254, 0.22)');
          beamG.addColorStop(0.65, 'rgba(186, 230, 253, 0.08)');
          beamG.addColorStop(1, 'rgba(186, 230, 253, 0)');
          ctx.fillStyle = beamG;
          ctx.beginPath();
          ctx.moveTo(tw.x - 16, 42);
          ctx.lineTo(tw.x + 16, 42);
          ctx.lineTo(sweepX + 110, 470);
          ctx.lineTo(sweepX - 110, 470);
          ctx.closePath();
          ctx.fill();
        });

        // 球門後方夜空慶祝煙火粒子
        stadiumFireworks.forEach(fw => {
          const a = clamp(fw.life / fw.maxLife, 0, 1);
          ctx.save();
          ctx.globalAlpha = a;
          drawRadialGlow(ctx, fw.x, fw.y, fw.r * 2.5, fw.color, 'rgba(255,255,255,0)');
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(fw.x, fw.y, safeR(fw.r * 0.65 * a), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 夜間歡呼觀眾看台與隨機相機閃光燈
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(-60, 172, 920, 98);
        // 夜間發光電子廣告看板條
        const adG = ctx.createLinearGradient(0, 254, 800, 254);
        adG.addColorStop(0, '#0284C7');
        adG.addColorStop(0.5, '#F59E0B');
        adG.addColorStop(1, '#10B981');
        ctx.fillStyle = adG;
        ctx.fillRect(-60, 256, 920, 12);

        const cheerRate = goalCelebTimer > 0 ? 15 : 6;
        const cheerAmp = goalCelebTimer > 0 ? 6 : 2.8;
        for (let i = -2; i < 40; i++) {
          const cx = 14 + i * 22;
          const cy = 192 + (Math.abs(i) % 3) * 18 + Math.sin(elapsed * cheerRate + i) * cheerAmp;
          ctx.fillStyle = ['#EF4444', '#FACC15', '#38BDF8', '#4ADE80', '#F472B6'][Math.abs(i) % 5];
          ctx.beginPath();
          ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
          ctx.fill();
          // 觀眾席相機閃光點
          if (((Math.floor(elapsed * 7) + i * 7) % 29) === 0) {
            drawStarburst(ctx, cx, cy - 3, 9, elapsed * 5, '#FFFFFF', 4);
          }
        }

        // 夜間聚光綠茵條紋草皮
        for (let s = 0; s < 6; s++) {
          ctx.fillStyle = s % 2 === 0 ? '#16A34A' : '#15803D';
          ctx.fillRect(-60, 268 + s * 40, 920, 42);
        }

        // 夜間草皮聚光橢圓光斑（雙側聚光燈落在草皮上的柔光！）
        const spot1X = 300 + Math.sin(elapsed * 0.9) * 90;
        const spot2X = 500 + Math.sin(elapsed * 0.9 + 1.9) * 90;
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = '#BBF7D0';
        ctx.beginPath();
        ctx.ellipse(spot1X, 365, 130, 46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(spot2X, 355, 130, 46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // 中央草皮柔光聚焦
        drawRadialGlow(ctx, 400, 340, 260, 'rgba(134, 239, 172, 0.22)', 'rgba(15, 23, 42, 0.16)');

        // 禁區白線與罰球點
        ctx.strokeStyle = 'rgba(255,255,255,0.82)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(85, 292);
        ctx.lineTo(715, 292);
        ctx.lineTo(785, 500);
        ctx.moveTo(85, 292);
        ctx.lineTo(15, 500);
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(ballHome.x, ballHome.y + 22, 16, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // 繪製立體大球門與受擊彈性波動球網（破網瞬間真實鼓脹波紋！）
        const shakeOffset = netShake > 0 ? Math.sin(elapsed * 48) * 6.5 * netShake : 0;
        ctx.save();
        ctx.translate(shakeOffset, 0);
        // 球門後深框與聚光邊緣
        api.draw.roundRect(ctx, goal.x + 14, goal.y + 12, goal.w - 28, goal.h - 12, 8, 'rgba(15,23,42,0.42)', 'rgba(255,255,255,0.55)', 2);
        // 彈性波動球網格線
        ctx.strokeStyle = netShake > 0.2 ? 'rgba(254, 240, 138, 0.72)' : 'rgba(255,255,255,0.44)';
        ctx.lineWidth = netShake > 0.2 ? 2 : 1.5;
        for (let gx = goal.x + 20; gx < goal.x + goal.w - 15; gx += 22) {
          ctx.beginPath();
          for (let gy = goal.y + 6; gy <= goal.y + goal.h; gy += 20) {
            let ox = 0;
            if (netShake > 0.01) {
              const d = Math.hypot(gx - netImpactX, gy - netImpactY);
              const infl = Math.max(0, 1 - d / 160);
              ox = Math.sin(elapsed * 40 - d * 0.08) * 14 * netShake * infl;
            }
            if (gy === goal.y + 6) ctx.moveTo(gx + ox, gy);
            else ctx.lineTo(gx + ox, gy);
          }
          ctx.stroke();
        }
        for (let gy = goal.y + 18; gy < goal.y + goal.h; gy += 20) {
          ctx.beginPath();
          for (let gx = goal.x + 8; gx <= goal.x + goal.w - 8; gx += 22) {
            let oy = 0;
            if (netShake > 0.01) {
              const d = Math.hypot(gx - netImpactX, gy - netImpactY);
              const infl = Math.max(0, 1 - d / 160);
              oy = Math.sin(elapsed * 40 - d * 0.08) * 12 * netShake * infl;
            }
            if (gx === goal.x + 8) ctx.moveTo(gx, gy + oy);
            else ctx.lineTo(gx, gy + oy);
          }
          ctx.stroke();
        }
        // 白色立體發光門柱與橫樑
        ctx.save();
        ctx.shadowColor = 'rgba(255,255,255,0.65)';
        ctx.shadowBlur = 10;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 11;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(goal.x, goal.y + goal.h);
        ctx.lineTo(goal.x, goal.y);
        ctx.lineTo(goal.x + goal.w, goal.y);
        ctx.lineTo(goal.x + goal.w, goal.y + goal.h);
        ctx.stroke();
        ctx.restore();
        ctx.restore();

        // 角落黃金加分靶心
        if (ball.state === 'ready') {
          ctx.save();
          const pulse = 1 + Math.sin(elapsed * 5.5) * 0.09;
          ctx.translate(bonusTarget.x, bonusTarget.y);
          ctx.scale(pulse, pulse);
          drawRadialGlow(ctx, 0, 0, bonusTarget.r + 14, 'rgba(250, 204, 21, 0.45)', 'rgba(250, 204, 21, 0)');
          ctx.beginPath();
          ctx.arc(0, 0, safeR(bonusTarget.r), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#FEF08A';
          ctx.stroke();
          api.draw.emoji(ctx, '🎯', 0, 0, 32);
          ctx.restore();
        }

        // 手繪精緻卡通守門員角色繪製（附接地柔影）
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(keeper.x, goal.y + goal.h - 6, 28, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(keeper.x, keeper.y);
        if (keeper.diving) {
          ctx.rotate(keeper.diveX > 400 ? 0.48 : -0.48);
        }
        // 短褲與球鞋
        api.draw.roundRect(ctx, -16, 20, 14, 16, 5, '#1E3A8A', '#FFFFFF', 2);
        api.draw.roundRect(ctx, 2, 20, 14, 16, 5, '#1E3A8A', '#FFFFFF', 2);
        // 亮紅球衣身體與 1 號背號
        api.draw.roundRect(ctx, -20, -12, 40, 36, 12, '#EF4444', '#FFFFFF', 2.5);
        api.draw.text(ctx, '1', 0, 6, 18, '#FEF08A');
        // 可愛卡通臉蛋與運動帽
        ctx.beginPath();
        ctx.arc(0, -28, 16, 0, Math.PI * 2);
        ctx.fillStyle = '#FDE68A';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -32, 16.5, Math.PI, 0);
        ctx.fillStyle = '#2563EB';
        ctx.fill();
        api.draw.roundRect(ctx, -18, -34, 36, 6, 3, '#FACC15');
        api.draw.cuteFace(ctx, 0, -26, 15, keeper.diving ? 'surprised' : 'happy');
        // 左右撲救大手套
        api.draw.emoji(ctx, '🧤', -34, -6, 34, -0.4);
        api.draw.emoji(ctx, '🧤', 34, -6, 34, 0.4);
        ctx.restore();

        // 破網衝擊光環
        goalShockwaves.forEach(sw => {
          const a = clamp(sw.life / Math.max(0.05, sw.maxLife), 0, 1);
          ctx.save();
          ctx.globalAlpha = a * 0.9;
          ctx.strokeStyle = sw.color;
          ctx.lineWidth = Math.max(1.5, 5.5 * a);
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, safeR(sw.r), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 滑鼠指到球門內的動態準星預覽
        if (
          ball.state === 'ready' &&
          api.pointer.x >= goal.x && api.pointer.x <= goal.x + goal.w &&
          api.pointer.y >= goal.y && api.pointer.y <= goal.y + goal.h
        ) {
          ctx.save();
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(api.pointer.x, api.pointer.y, 18 + Math.sin(elapsed * 8) * 2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([6, 6]);
          ctx.lineDashOffset = -elapsed * 30;
          ctx.beginPath();
          ctx.moveTo(ballHome.x, ballHome.y);
          ctx.lineTo(api.pointer.x, api.pointer.y);
          ctx.stroke();
          ctx.restore();
        }

        // 拖曳瞄準線預覽
        if (dragStart && ball.state === 'ready') {
          ctx.save();
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 5;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(ballHome.x, ballHome.y);
          ctx.lineTo(api.pointer.x, api.pointer.y);
          ctx.stroke();
          ctx.restore();
        }

        // 足球地面透視陰影（起飛時與球體分離，呈現真實騰空 3D 高度感！）
        const groundShadowX = ball.state === 'ready' ? ballHome.x : (ball.startX + (ball.targetX - ball.startX) * ball.t);
        const groundShadowY = ball.state === 'ready' ? (ballHome.y + 22) : (ballHome.y + 22 + (goal.y + goal.h - (ballHome.y + 22)) * ball.t);
        const shadowRadX = safeR(ball.state === 'ready' ? 24 : (24 - ball.t * 10));
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(groundShadowX, groundShadowY, shadowRadX, safeR(shadowRadX * 0.35), 0, 0, Math.PI * 2);
        ctx.fill();

        // 足球高速射門漸層氣流光帶拖尾與旋轉氣旋感
        if (ball.trail.length > 1) {
          for (let i = 1; i < ball.trail.length; i++) {
            const p0 = ball.trail[i - 1];
            const p1 = ball.trail[i];
            const ratio = i / ball.trail.length;
            ctx.save();
            ctx.globalAlpha = ratio * 0.56;
            ctx.strokeStyle = ratio > 0.55 ? '#FEF08A' : '#38BDF8';
            ctx.lineWidth = Math.max(2, (34 - p1.t * 14) * ratio);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
            ctx.restore();
          }
        }

        // 足球本體（依透視距離縮放＋飛行時旋轉氣旋環）
        const ballScale = ball.state === 'ready' ? 62 : (62 - ball.t * 26);
        if (ball.state === 'flying') {
          ctx.save();
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(ball.x, ball.y, safeR(ballScale * 0.48), ball.rot, ball.rot + Math.PI * 1.25);
          ctx.stroke();
          ctx.restore();
        }
        api.draw.emoji(ctx, '⚽', ball.x, ball.y, ballScale, ball.rot);

        // 破網飛舞慶祝彩帶
        stadiumConfetti.forEach(cf => {
          const a = clamp(cf.life / cf.maxLife, 0, 1);
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(cf.x, cf.y);
          ctx.rotate(cf.rot);
          ctx.fillStyle = cf.color;
          ctx.fillRect(-cf.w / 2, -cf.h / 2, cf.w, cf.h);
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 086 歡樂十瓶保齡球
  // ===========================================================================
  registerGame({
    id: 'g086',
    num: 86,
    title: '歡樂十瓶保齡球',
    category: 'arcade',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: '親子運動經典',
    icon: '🎳',
    bgmTrack: 9,
    rulesText: '左右移動調整保齡球位置，看準擺動角度箭頭點擊畫面滾出保齡球！全倒 Strike 還有超嗨歡呼特效喔！',
    setup(api) {
      const lv = api.level;
      const goalPins = 10 + lv * 5;
      const bumperMode = lv <= 3; // 前 3 關開啟兒童友善防洗溝氣墊護欄！
      let totalKnocked = 0;
      let score = 0;
      let shotInFrame = 1; // 1 或 2
      let won = false;

      api.enableDPad('lr');

      const laneLeft = 240;
      const laneRight = 560;
      const laneW = laneRight - laneLeft;

      const BALL_COLORS = ['#EC4899', '#3B82F6', '#8B5CF6', '#10B981', '#F97316'];
      const ball = {
        x: 400,
        y: 438,
        vx: 0,
        vy: 0,
        r: 23,
        color: BALL_COLORS[(lv - 1) % BALL_COLORS.length],
        state: 'aim', // 'aim' | 'rolling' | 'settling'
        settleTimer: 0,
        inGutter: false,
        aimAngle: 0,
        rollPhase: 0,
        trail: []
      };

      const pinBursts = [];
      let bumperFlashL = 0;
      let bumperFlashR = 0;
      let strikeBanner = { timer: 0, text: '', isStrike: false };
      let firstImpactDone = false;

      function emitPinBurst(x, y, isChain) {
        pinBursts.push({
          x,
          y,
          r: 8,
          maxR: isChain ? 58 : 78,
          rot: Math.random() * Math.PI,
          color: isChain ? '#38BDF8' : '#FACC15',
          life: 0.34,
          maxLife: 0.34
        });
      }

      const pins = [];
      function setupTenPins() {
        pins.length = 0;
        // 標準倒三角形 4-3-2-1 十支球瓶排列
        const rows = [
          { y: 92, count: 4 },
          { y: 126, count: 3 },
          { y: 160, count: 2 },
          { y: 194, count: 1 }
        ];
        const spacingX = 48;
        rows.forEach(r => {
          const startX = 400 - ((r.count - 1) * spacingX) / 2;
          for (let i = 0; i < r.count; i++) {
            pins.push({
              x: startX + i * spacingX,
              y: r.y,
              vx: 0,
              vy: 0,
              r: 13,
              rot: 0,
              vrot: 0,
              down: false
            });
          }
        });
        shotInFrame = 1;
      }

      function resetBallForNextShot(fullRack) {
        if (fullRack) setupTenPins();
        ball.x = 400;
        ball.y = 438;
        ball.vx = 0;
        ball.vy = 0;
        ball.inGutter = false;
        ball.state = 'aim';
        ball.trail.length = 0;
        firstImpactDone = false;
        ball.color = BALL_COLORS[Math.floor(Math.random() * BALL_COLORS.length)];
      }

      setupTenPins();
      api.setScore(`${totalKnocked} / ${goalPins} 瓶`, `得分 ${score}`);
      api.setPrompt(
        bumperMode
          ? '左右調整球的位置，看準箭頭點一下滾出保齡球！（已開啟防洗溝護欄）'
          : '移動保齡球並抓準擺動箭頭角度，點一下擊倒全部球瓶吧！',
        true
      );
      setAudioIntensity(0.35);
      if (typeof api.onCleanup === 'function') {
        api.onCleanup(() => setAudioIntensity(0.25));
      }

      const rollBtn = { x: 610, y: 292, w: 168, h: 120 };
      let aimingDrag = false;
      let dragStartX = 400;

      function rollBall() {
        if (won || ball.state !== 'aim') return;
        ball.state = 'rolling';
        ball.trail.length = 0;
        firstImpactDone = false;
        const spd = 490 + lv * 14;
        ball.vx = Math.sin(ball.aimAngle) * spd;
        ball.vy = -Math.cos(ball.aimAngle) * spd;
        setAudioIntensity(0.65);
        api.sfx('jump');
      }

      api.addHotspot('roll_btn', rollBtn.x, rollBtn.y, rollBtn.w, rollBtn.h, '滾出保齡球', () => rollBall(), false);

      api.onPointerMove((px) => {
        if (ball.state === 'aim' && px >= laneLeft - 30 && px <= laneRight + 30) {
          ball.x = clamp(px, laneLeft + 32, laneRight - 32);
        }
      });

      api.onPointerDown((px, py) => {
        if (ball.state !== 'aim' || won) return;
        if (px >= rollBtn.x && px <= rollBtn.x + rollBtn.w && py >= rollBtn.y && py <= rollBtn.y + rollBtn.h) {
          return; // 由 hotspot 觸發
        }
        if (px >= laneLeft - 30 && px <= laneRight + 30) {
          ball.x = clamp(px, laneLeft + 32, laneRight - 32);
          if (py >= 380) {
            // 在下方發球區按住可左右拖曳微調位置，放開若無大幅橫移或往上滑則發球
            aimingDrag = true;
            dragStartX = px;
          } else {
            rollBall();
          }
        } else {
          rollBall();
        }
      });

      api.onPointerUp((px) => {
        if (!aimingDrag) return;
        aimingDrag = false;
        if (ball.state === 'aim' && Math.abs(px - dragStartX) < 18) {
          rollBall();
        }
      });

      api.onKeyDown((key) => {
        if (key === ' ' || key === 'ArrowUp' || key === 'Enter') rollBall();
      });

      api.onUpdate((dt, elapsed) => {
        if (bumperFlashL > 0) bumperFlashL = Math.max(0, bumperFlashL - dt * 3.5);
        if (bumperFlashR > 0) bumperFlashR = Math.max(0, bumperFlashR - dt * 3.5);
        if (strikeBanner.timer > 0) strikeBanner.timer = Math.max(0, strikeBanner.timer - dt);

        for (let i = pinBursts.length - 1; i >= 0; i--) {
          const pb = pinBursts[i];
          pb.life -= dt;
          const prog = 1 - clamp(pb.life / Math.max(0.05, pb.maxLife), 0, 1);
          pb.r = 8 + (pb.maxR - 8) * prog;
          pb.rot += 5 * dt;
          if (pb.life <= 0) pinBursts.splice(i, 1);
        }

        if (won) return;

        if (ball.state === 'aim') {
          const moveSpd = 240;
          if (api.keys.ArrowLeft || api.keys.a) ball.x = clamp(ball.x - moveSpd * dt, laneLeft + 32, laneRight - 32);
          if (api.keys.ArrowRight || api.keys.d) ball.x = clamp(ball.x + moveSpd * dt, laneLeft + 32, laneRight - 32);
          const swingSpd = 2.2 + lv * 0.18;
          ball.aimAngle = Math.sin(elapsed * swingSpd) * 0.34;
        } else if (ball.state === 'rolling') {
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          ball.rollPhase += dt * 16;
          ball.trail.push({ x: ball.x, y: ball.y });
          if (ball.trail.length > 14) ball.trail.shift();

          // 球道邊緣／防洗溝護欄判定
          if (!ball.inGutter) {
            if (ball.x - ball.r < laneLeft) {
              if (bumperMode) {
                ball.x = laneLeft + ball.r;
                ball.vx = Math.abs(ball.vx) * 0.85;
                bumperFlashL = 1.0;
                safeShake(api, 2.0);
                api.particles(laneLeft + 4, ball.y, ['#38BDF8', '#FFFFFF'], 10);
                api.sfx('bounce');
              } else {
                ball.inGutter = true;
                ball.x = laneLeft - 18;
                ball.vx = 0;
                api.popupText(ball.x, ball.y, '掉進球溝囉！', '#64748B');
              }
            } else if (ball.x + ball.r > laneRight) {
              if (bumperMode) {
                ball.x = laneRight - ball.r;
                ball.vx = -Math.abs(ball.vx) * 0.85;
                bumperFlashR = 1.0;
                safeShake(api, 2.0);
                api.particles(laneRight - 4, ball.y, ['#38BDF8', '#FFFFFF'], 10);
                api.sfx('bounce');
              } else {
                ball.inGutter = true;
                ball.x = laneRight + 18;
                ball.vx = 0;
                api.popupText(ball.x, ball.y, '掉進球溝囉！', '#64748B');
              }
            }
          }

          // 保齡球撞擊球瓶（適度放寬擊中半徑並強化扇形傳導）
          if (!ball.inGutter) {
            pins.forEach(p => {
              const dx = p.x - ball.x;
              const dy = p.y - ball.y;
              const dist = Math.hypot(dx, dy);
              if (dist < ball.r + p.r + 5 && dist > 0.001) {
                const nx = dx / dist;
                const ny = dy / dist;
                if (!p.down) {
                  p.down = true;
                  totalKnocked++;
                  score += 10;
                  emitPinBurst(p.x, p.y, false);
                  if (!firstImpactDone) {
                    firstImpactDone = true;
                    safeHitstop(api, 0.03);
                    safeShake(api, 4.4);
                    safeFlash(api, '#FEF08A', 0.16);
                  } else {
                    safeShake(api, 2.4);
                  }
                  api.sfx('pop');
                  api.particles(p.x, p.y, ['#FFFFFF', '#EF4444', '#FACC15'], 12);
                }
                p.vx = nx * 340 + ball.vx * 0.55 + (Math.random() - 0.5) * 90;
                p.vy = ny * 340 + ball.vy * 0.48;
                p.vrot = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 6);
                // 保齡球重球略微減速偏移
                ball.vx -= nx * 18;
              }
            });
          }

          if (ball.y < 35) {
            ball.state = 'settling';
            ball.settleTimer = 0.8;
          }
        }

        // 更新倒下飛散球瓶與連鎖骨牌碰撞
        pins.forEach((p, idx) => {
          if (!p.down) return;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= Math.pow(0.93, dt * 60);
          p.vy *= Math.pow(0.93, dt * 60);
          p.rot += p.vrot * dt;
          p.vrot *= Math.pow(0.94, dt * 60);

          // 飛散球瓶撞倒其他站立球瓶（骨牌連鎖全倒）！
          if (Math.hypot(p.vx, p.vy) > 36) {
            for (let j = 0; j < pins.length; j++) {
              if (idx === j || pins[j].down) continue;
              const other = pins[j];
              const d = Math.hypot(other.x - p.x, other.y - p.y);
              if (d < p.r + other.r + 12 && d > 0.001) {
                other.down = true;
                totalKnocked++;
                score += 10;
                const nx = (other.x - p.x) / d;
                const ny = (other.y - p.y) / d;
                other.vx = nx * 265 + p.vx * 0.55;
                other.vy = ny * 265 + p.vy * 0.55;
                other.vrot = (Math.random() > 0.5 ? 1 : -1) * 9;
                emitPinBurst(other.x, other.y, true);
                safeShake(api, 1.8);
                api.sfx('pop');
                api.particles(other.x, other.y, ['#FEF08A', '#EF4444', '#FFFFFF'], 9);
              }
            }
          }
        });

        if (ball.state === 'settling') {
          ball.settleTimer -= dt;
          if (ball.settleTimer <= 0) {
            const standing = pins.filter(p => !p.down).length;
            api.setScore(`${totalKnocked} / ${goalPins} 瓶`, `得分 ${score}`);

            if (standing === 0 && shotInFrame === 1) {
              // 全倒 Strike 電影級金光閃耀慶祝！
              score += 50;
              strikeBanner = { timer: 1.45, text: '⚡ STRIKE 全倒！！', isStrike: true };
              safeHitstop(api, 0.055);
              safeFlash(api, '#FEF08A', 0.34);
              safeShake(api, 6.0);
              setAudioIntensity(1.0);
              api.sfx('magic');
              api.particles(400, 150, ['#FACC15', '#FEF08A', '#EF4444', '#38BDF8', '#4ADE80'], 50);
              api.popupText(400, 210, '⚡ STRIKE 全倒！！+50', '#F59E0B');
              api.speak('全倒 Strike！太帥了！你是保齡球小國手！', { rate: 1.06 });
              api.setScore(`${totalKnocked} / ${goalPins} 瓶`, `得分 ${score}`);
            } else if (standing === 0 && shotInFrame === 2) {
              score += 25;
              strikeBanner = { timer: 1.15, text: '✨ SPARE 漂亮補中！', isStrike: false };
              safeHitstop(api, 0.032);
              safeFlash(api, '#BBF7D0', 0.24);
              safeShake(api, 4.0);
              setAudioIntensity(0.75);
              api.sfx('coin');
              api.particles(400, 150, ['#4ADE80', '#FACC15', '#FFFFFF'], 32);
              api.popupText(400, 210, '✨ SPARE 漂亮補中！+25', '#16A34A');
              api.speak('漂亮補中！十支球瓶全倒囉！');
              api.setScore(`${totalKnocked} / ${goalPins} 瓶`, `得分 ${score}`);
            } else {
              setAudioIntensity(0.35);
            }

            if (totalKnocked >= goalPins) {
              won = true;
              api.setTimeout(() => {
                api.winLevel(3, score, `神準保齡球王！成功擊倒 ${totalKnocked} 支球瓶！`);
              }, 550);
            } else if (standing === 0 || shotInFrame >= 2) {
              resetBallForNextShot(true);
            } else {
              // 清除已倒下的球瓶，留剩餘站立球瓶進行第 2 球補中
              for (let i = pins.length - 1; i >= 0; i--) {
                if (pins[i].down) pins.splice(i, 1);
              }
              shotInFrame = 2;
              resetBallForNextShot(false);
            }
          }
        }
      });

      function drawBowlingPin(ctx, p) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (!p.down) {
          ctx.fillStyle = 'rgba(120, 53, 15, 0.24)';
          ctx.beginPath();
          ctx.ellipse(0, 15, 13, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // 白色立體受光瓶身
        const pinG = ctx.createLinearGradient(-10, -18, 10, 14);
        pinG.addColorStop(0, '#FFFFFF');
        pinG.addColorStop(0.7, '#F1F5F9');
        pinG.addColorStop(1, '#CBD5E1');
        api.draw.roundRect(ctx, -10, -18, 20, 32, 9, pinG, '#94A3B8', 2);
        // 左側亮白鏡面高光
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(-6, -14, 3, 22);
        // 瓶頸兩道經典紅條紋
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-8, -7, 16, 3.5);
        ctx.fillRect(-8, -1.5, 16, 3.5);
        // 可愛迷你表情
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(-3, -12, 1.4, 0, Math.PI * 2);
        ctx.arc(3, -12, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        // 霓虹保齡球館深邃背景（延伸 16:9 滿版）
        const bgG = ctx.createLinearGradient(0, 0, 0, api.H);
        bgG.addColorStop(0, '#0F172A');
        bgG.addColorStop(1, '#1E1B4B');
        ctx.fillStyle = bgG;
        ctx.fillRect(-60, 0, 920, api.H);

        // 雙側霓虹氛圍散射
        drawRadialGlow(ctx, 110, 260, 210, 'rgba(245, 158, 11, 0.14)', 'rgba(0,0,0,0)');
        drawRadialGlow(ctx, 690, 260, 210, 'rgba(56, 189, 248, 0.14)', 'rgba(0,0,0,0)');

        // 左右兩側球溝（或發光防洗溝氣墊護欄）
        if (bumperMode) {
          ctx.fillStyle = bumperFlashL > 0 ? '#FFFFFF' : '#0284C7';
          ctx.fillRect(laneLeft - 34, 42, 34, 458);
          ctx.fillStyle = bumperFlashR > 0 ? '#FFFFFF' : '#0284C7';
          ctx.fillRect(laneRight, 42, 34, 458);
          // 護欄立體能量導光條
          ctx.fillStyle = 'rgba(186, 230, 253, 0.8)';
          ctx.fillRect(laneLeft - 10, 42, 6, 458);
          ctx.fillRect(laneRight + 4, 42, 6, 458);
        } else {
          ctx.fillStyle = '#0B1120';
          ctx.fillRect(laneLeft - 34, 42, 34, 458);
          ctx.fillRect(laneRight, 42, 34, 458);
        }

        // 拋光楓木球道＋多層木紋與天花板燈管鏡面高光反射！
        const woodG = ctx.createLinearGradient(laneLeft, 0, laneRight, 0);
        woodG.addColorStop(0, '#D97706');
        woodG.addColorStop(0.18, '#FCD34D');
        woodG.addColorStop(0.5, '#FEF3C7');
        woodG.addColorStop(0.82, '#FCD34D');
        woodG.addColorStop(1, '#D97706');
        ctx.fillStyle = woodG;
        ctx.fillRect(laneLeft, 42, laneW, 458);

        // 木板縱向條紋
        ctx.strokeStyle = 'rgba(180, 83, 9, 0.18)';
        ctx.lineWidth = 2;
        for (let lx = laneLeft + 26; lx < laneRight; lx += 26) {
          ctx.beginPath();
          ctx.moveTo(lx, 42);
          ctx.lineTo(lx, 500);
          ctx.stroke();
        }
        // 鏡面打蠟高光反射帶（模擬球館頂部霓虹光帶在拋光木道上的流動反光）
        const sheenG = ctx.createLinearGradient(0, 42, 0, 500);
        sheenG.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
        sheenG.addColorStop(0.35, 'rgba(255, 255, 255, 0.08)');
        sheenG.addColorStop(0.65, 'rgba(255, 255, 255, 0.22)');
        sheenG.addColorStop(1, 'rgba(255, 255, 255, 0.04)');
        ctx.fillStyle = sheenG;
        ctx.fillRect(laneLeft + 52, 42, 46, 458);
        ctx.fillRect(laneRight - 98, 42, 46, 458);

        // 高速滾球動態速度光線（Speed Lines）
        if (ball.state === 'rolling') {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.lineWidth = 2.4;
          ctx.lineCap = 'round';
          for (let sl = 0; sl < 6; sl++) {
            const sx = laneLeft + 18 + (sl % 2) * (laneW - 36) + (sl % 2 === 0 ? sl * 8 : -sl * 8);
            const sy = 50 + ((elapsed * 520 + sl * 95) % 430);
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx, sy + 36);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 球道中段引導小三角標記
        for (let i = -2; i <= 2; i++) {
          const ax = 400 + i * 38;
          const ay = 305 + Math.abs(i) * 14;
          ctx.fillStyle = 'rgba(180, 83, 9, 0.45)';
          ctx.beginPath();
          ctx.moveTo(ax, ay - 8);
          ctx.lineTo(ax + 6, ay + 6);
          ctx.lineTo(ax - 6, ay + 6);
          ctx.closePath();
          ctx.fill();
        }

        // 頂端擋板暗區與跑馬燈點
        api.draw.roundRect(ctx, laneLeft - 34, 18, laneW + 68, 34, 10, '#0F172A', '#F59E0B', 3);
        api.draw.text(ctx, '🎳 BOWLING ARENA 歡樂保齡球館', 400, 35, 17, '#FDE047');

        // 左側記分資訊卡
        api.draw.roundRect(ctx, 22, 95, 168, 220, 20, '#FFFFFF', '#F59E0B', 4);
        api.draw.text(ctx, '🎯 累積擊倒', 106, 132, 20, '#92400E');
        api.draw.text(ctx, `${totalKnocked}`, 106, 188, 52, '#D97706');
        api.draw.text(ctx, `目標 ${goalPins} 支球瓶`, 106, 238, 17, '#475569');
        api.draw.pillButton(ctx, 38, 262, 136, 36, `第 ${shotInFrame} / 2 球`, '#3B82F6', '#FFFFFF', false);

        // 右側提示卡與大發球按鈕
        api.draw.roundRect(ctx, 610, 95, 168, 175, 20, '#FFFFFF', '#10B981', 4);
        api.draw.text(ctx, bumperMode ? '🛡️ 氣墊護欄開啟' : '🔥 專業球溝挑戰', 694, 132, 18, '#065F46');
        api.draw.text(ctx, '一球 10 瓶全倒', 694, 175, 17, '#334155');
        api.draw.text(ctx, '⚡ STRIKE +50 分！', 694, 208, 17, '#EA580C');
        api.draw.text(ctx, '拖球調位再滾出', 694, 240, 15, '#64748B');

        api.draw.pillButton(
          ctx,
          rollBtn.x,
          rollBtn.y,
          rollBtn.w,
          rollBtn.h,
          ball.state === 'aim' ? '🎳 滾球出擊！' : '保齡球滾動中…',
          ball.state === 'aim' ? '#10B981' : '#94A3B8',
          '#FFFFFF',
          false
        );

        // 繪製球瓶
        pins.forEach(p => drawBowlingPin(ctx, p));

        // 擊瓶爆裂星芒與能量衝擊波
        pinBursts.forEach(pb => {
          const a = clamp(pb.life / Math.max(0.05, pb.maxLife), 0, 1);
          ctx.save();
          ctx.globalAlpha = a * 0.92;
          ctx.strokeStyle = pb.color;
          ctx.lineWidth = Math.max(1.5, 4.5 * a);
          ctx.beginPath();
          ctx.arc(pb.x, pb.y, safeR(pb.r), 0, Math.PI * 2);
          ctx.stroke();
          drawStarburst(ctx, pb.x, pb.y, pb.r * 0.72, pb.rot, '#FFFBEB', 6);
          ctx.restore();
        });

        // 瞄準擺動箭頭與預覽虛線
        if (ball.state === 'aim') {
          const len = 135;
          const tx = ball.x + Math.sin(ball.aimAngle) * len;
          const ty = ball.y - Math.cos(ball.aimAngle) * len;
          ctx.save();
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -elapsed * 32;
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(ball.x, ball.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.restore();
          api.draw.glossyBall(ctx, tx, ty, 8, '#EF4444', '#FFFFFF');
        }

        // 保齡球滾動流光拖尾
        if (ball.state === 'rolling' && ball.trail.length > 1) {
          for (let i = 1; i < ball.trail.length; i++) {
            const p0 = ball.trail[i - 1];
            const p1 = ball.trail[i];
            const ratio = i / ball.trail.length;
            ctx.save();
            ctx.globalAlpha = ratio * 0.36;
            ctx.strokeStyle = ball.color;
            ctx.lineWidth = Math.max(4, ball.r * 1.55 * ratio);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
            ctx.restore();
          }
        }

        // 繪製彩色三孔保齡球與拋光球道上的柔和鏡面倒影
        if (ball.y > 28) {
          ctx.save();
          ctx.globalAlpha = 0.22;
          ctx.fillStyle = ball.color;
          ctx.beginPath();
          ctx.ellipse(ball.x, ball.y + ball.r * 0.85, safeR(ball.r * 0.85), safeR(ball.r * 0.34), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          api.draw.glossyBall(ctx, ball.x, ball.y, ball.r, ball.color, '#FFFFFF');
          // 保齡球三個指孔（滾動旋轉效果）
          const holeOffsetY = Math.sin(ball.rollPhase) * 7;
          ctx.fillStyle = 'rgba(15,23,42,0.75)';
          ctx.beginPath();
          ctx.arc(ball.x - 5, ball.y - 5 + holeOffsetY, 3, 0, Math.PI * 2);
          ctx.arc(ball.x + 5, ball.y - 5 + holeOffsetY, 3, 0, Math.PI * 2);
          ctx.arc(ball.x, ball.y + 4 + holeOffsetY, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // 全倒（STRIKE）／補中（SPARE）電影級金光閃耀慶祝大特效！
        if (strikeBanner.timer > 0) {
          const alpha = clamp(strikeBanner.timer / 0.5, 0, 1);
          ctx.save();
          ctx.globalAlpha = alpha;
          // 球道中央旋轉聖光光芒（God Rays）
          if (strikeBanner.isStrike) {
            ctx.save();
            ctx.translate(400, 195);
            ctx.rotate(elapsed * 2.1);
            for (let ri = 0; ri < 12; ri++) {
              ctx.rotate(Math.PI / 6);
              const rayG = ctx.createLinearGradient(0, 0, 0, -170);
              rayG.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
              rayG.addColorStop(1, 'rgba(250, 204, 21, 0)');
              ctx.fillStyle = rayG;
              ctx.beginPath();
              ctx.moveTo(-6, 0);
              ctx.lineTo(6, 0);
              ctx.lineTo(18, -170);
              ctx.lineTo(-18, -170);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
          }
          const sc = 1 + Math.sin(elapsed * 16) * 0.05;
          ctx.translate(400, 185);
          ctx.scale(sc, sc);
          api.draw.roundRect(ctx, -148, -32, 296, 64, 32, strikeBanner.isStrike ? 'rgba(180, 83, 9, 0.92)' : 'rgba(6, 95, 70, 0.92)', '#FEF08A', 4);
          api.draw.text(ctx, strikeBanner.text, 0, 2, 28, '#FEF08A', 'center', '#78350F', 5);
          ctx.restore();
        }
      });
    }
  });

  // ===========================================================================
  // 087 臺灣夜市撈金魚
  // ===========================================================================
  registerGame({
    id: 'g087',
    num: 87,
    title: '臺灣夜市撈金魚',
    category: 'arcade',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: '臺灣夜市經典',
    icon: '🐟',
    bgmTrack: 5,
    rulesText: '移動圓形紙網對準水池裡的金魚與小烏龜，按住或點一下溫柔撈起來放進小水盆！小心別甩太急弄破紙網喔！',
    setup(api) {
      const lv = api.level;
      const goalCatch = 5 + lv * 2;
      let caughtCount = 0;
      let score = 0;
      let won = false;

      // 清涼藍色磁磚大水池範圍
      const pool = { x: 42, y: 74, w: 545, h: 400 };
      // 右側收穫小水盆
      const bowl = { cx: 692, cy: 365, r: 82, items: [] };

      // 紙網狀態
      const scoop = {
        x: 315,
        y: 270,
        prevX: 315,
        prevY: 270,
        r: 42,
        submerged: false,
        hp: 100, // 紙網耐久度 0 ~ 100
        brokenTimer: 0,
        ripples: []
      };

      const flyingCatches = [];
      const swimmers = [];
      const waterDrops = [];
      const wakeRipples = [];

      function emitSplashDrops(x, y, count, speedScale) {
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = (55 + Math.random() * 145) * (speedScale || 1);
          waterDrops.push({
            x: x + (Math.random() - 0.5) * 16,
            y: y + (Math.random() - 0.5) * 16,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 95,
            r: 2.5 + Math.random() * 3.5,
            life: 0.35 + Math.random() * 0.28,
            maxLife: 0.63
          });
        }
      }

      const SPECIES = [
        { type: 'goldfish', name: '紅金魚', color: '#EF4444', pts: 15, spd: 68, struggle: 10, size: 22 },
        { type: 'koi', name: '花錦鯉', color: '#F97316', pts: 25, spd: 86, struggle: 16, size: 27 },
        { type: 'turtle', name: '小烏龜', color: '#16A34A', pts: 30, spd: 48, struggle: 18, size: 25 }
      ];

      function spawnSwimmer() {
        const roll = Math.random();
        const spec = roll < 0.52 ? SPECIES[0] : (roll < 0.82 ? SPECIES[1] : SPECIES[2]);
        const ang = Math.random() * Math.PI * 2;
        swimmers.push({
          spec,
          x: pool.x + 55 + Math.random() * (pool.w - 110),
          y: pool.y + 55 + Math.random() * (pool.h - 110),
          ang,
          turnTimer: 0.8 + Math.random() * 1.8,
          dashBoost: 1,
          tailPhase: Math.random() * 6.28,
          wakeCooldown: Math.random() * 0.45
        });
      }

      for (let i = 0; i < 12; i++) spawnSwimmer();

      api.setScore(`${caughtCount} / ${goalCatch} 隻`, `得分 ${score}`);
      api.setPrompt(`溫柔移動紙網對準紅金魚、花錦鯉或小烏龜，點一下撈進小水盆！撈滿 ${goalCatch} 隻過關！`, true);
      setAudioIntensity(0.3);
      if (typeof api.onCleanup === 'function') {
        api.onCleanup(() => setAudioIntensity(0.25));
      }

      api.onPointerDown((px, py) => {
        if (won || scoop.brokenTimer > 0) return;
        scoop.x = px;
        scoop.y = py;
        scoop.prevX = px;
        scoop.prevY = py;
        if (px >= pool.x && px <= pool.x + pool.w && py >= pool.y && py <= pool.y + pool.h) {
          scoop.submerged = true;
          scoop.ripples.push({ x: px, y: py, r: 16, life: 0.52, maxLife: 0.52 });
          emitSplashDrops(px, py, 8, 0.72);
          api.sfx('splash');
        }
      });

      api.onPointerMove((px, py) => {
        scoop.x = px;
        scoop.y = py;
      });

      function attemptLiftCatch() {
        if (!scoop.submerged || scoop.brokenTimer > 0 || won) {
          scoop.submerged = false;
          return;
        }
        scoop.submerged = false;
        scoop.ripples.push({ x: scoop.x, y: scoop.y, r: 22, life: 0.55, maxLife: 0.55 });
        emitSplashDrops(scoop.x, scoop.y, 10, 0.9);

        // 檢查紙網圓圈內是否有魚或烏龜（友善寬容度讓觸控點擊一撈即中）
        let caughtIdx = -1;
        let minDist = scoop.r + 5;
        for (let i = 0; i < swimmers.length; i++) {
          const s = swimmers[i];
          const d = Math.hypot(s.x - scoop.x, s.y - scoop.y);
          if (d <= minDist) {
            minDist = d;
            caughtIdx = i;
          }
        }

        if (caughtIdx >= 0) {
          const target = swimmers[caughtIdx];
          // 若魚正在急衝掙扎會多扣一點紙網耐久，溫柔撈起僅扣微量耐久
          const wear = target.spec.struggle * (target.dashBoost > 1.3 ? 1.5 : 0.65) * (0.85 + lv * 0.04);
          scoop.hp -= wear;

          if (scoop.hp <= 0) {
            // 紙網破了！魚兒溜走，夜市老闆親切補一張新紙網
            scoop.hp = 0;
            scoop.brokenTimer = 1.05;
            target.dashBoost = 2.2;
            safeShake(api, 3.2);
            safeFlash(api, '#FECDD3', 0.18);
            emitSplashDrops(scoop.x, scoop.y, 14, 1.1);
            api.sfx('wrong');
            api.particles(scoop.x, scoop.y, ['#FFFFFF', '#BAE6FD'], 16);
            api.popupText(scoop.x, scoop.y - 25, '哎呀紙網破了！老闆補新網囉！', '#E11D48');
            api.speak('紙網破掉囉，老闆再送你一支新紙網，溫柔慢慢撈喔！');
          } else {
            // 成功撈起飛進右側小水盆！
            swimmers.splice(caughtIdx, 1);
            flyingCatches.push({
              spec: target.spec,
              x: target.x,
              y: target.y,
              t: 0
            });
            emitSplashDrops(target.x, target.y, 16, 1.15);
            safeShake(api, 2.2);
            if (target.spec.pts >= 25) {
              safeHitstop(api, 0.022);
              safeFlash(api, '#BAE6FD', 0.16);
            }
            api.sfx('pop');
            api.particles(target.x, target.y, ['#7DD3FC', '#FDE047', target.spec.color, '#FFFFFF'], 20);
          }
        }
      }

      api.onPointerUp(() => attemptLiftCatch());

      api.onUpdate((dt) => {
        if (won) return;

        if (scoop.brokenTimer > 0) {
          scoop.brokenTimer -= dt;
          if (scoop.brokenTimer <= 0) {
            scoop.hp = 100;
            api.sfx('magic');
            api.popupText(scoop.x, scoop.y - 24, '✨ 新紙網準備好囉！', '#0284C7');
          }
        }

        // 水中移動過急會消耗紙網耐久度
        const moveDist = Math.hypot(scoop.x - scoop.prevX, scoop.y - scoop.prevY);
        const moveSpd = moveDist / Math.max(0.008, dt);
        scoop.prevX = scoop.x;
        scoop.prevY = scoop.y;

        if (scoop.submerged && scoop.brokenTimer <= 0) {
          // 正常泡水極微耗損，快速甩動耗損明顯
          let drain = 3.2 * dt;
          if (moveSpd > 420) {
            drain += ((moveSpd - 420) * 0.048) * dt;
            if (Math.random() < 0.35) {
              scoop.ripples.push({ x: scoop.x, y: scoop.y, r: 10, life: 0.34, maxLife: 0.34 });
              emitSplashDrops(scoop.x, scoop.y, 2, 0.65);
            }
          } else if (moveSpd > 90 && Math.random() < 0.14) {
            wakeRipples.push({ x: scoop.x, y: scoop.y, r: 12, life: 0.42, maxLife: 0.42 });
          }
          scoop.hp -= drain;
          if (scoop.hp <= 0) {
            scoop.hp = 0;
            scoop.submerged = false;
            scoop.brokenTimer = 1.05;
            safeShake(api, 3.0);
            api.sfx('wrong');
            api.popupText(scoop.x, scoop.y - 25, '移動太急紙網破囉！換新網！', '#E11D48');
            api.speak('水裡移動太快紙網會破掉，溫柔慢慢移過去喔！');
          }
        }

        // 更新水池裡的紅金魚、花錦鯉與小烏龜（含游動尾波漣漪）
        swimmers.forEach(s => {
          s.tailPhase += dt * (8 + s.dashBoost * 5);
          s.dashBoost = Math.max(1, s.dashBoost - dt * 1.4);
          s.turnTimer -= dt;
          if (s.turnTimer <= 0) {
            s.ang += (Math.random() - 0.5) * 1.6;
            s.turnTimer = 0.7 + Math.random() * 1.6;
            if (lv >= 3 && Math.random() < 0.22) s.dashBoost = 1.65;
          }

          // 若玩家在水中快速亂揮，附近魚兒會稍微受驚加速
          if (scoop.submerged && moveSpd > 500 && Math.hypot(s.x - scoop.x, s.y - scoop.y) < 85) {
            s.dashBoost = 1.85;
            s.ang = Math.atan2(s.y - scoop.y, s.x - scoop.x);
          }

          const curSpd = (s.spec.spd + lv * 5) * s.dashBoost;
          s.x += Math.cos(s.ang) * curSpd * dt;
          s.y += Math.sin(s.ang) * curSpd * dt;

          // 游動尾波漣漪生成
          s.wakeCooldown -= dt * s.dashBoost;
          if (s.wakeCooldown <= 0) {
            s.wakeCooldown = s.dashBoost > 1.3 ? 0.14 : 0.42;
            const tailX = s.x - Math.cos(s.ang) * 16;
            const tailY = s.y - Math.sin(s.ang) * 16;
            wakeRipples.push({ x: tailX, y: tailY, r: 5, life: 0.55, maxLife: 0.55 });
          }

          const pad = 34;
          if (s.x < pool.x + pad) { s.x = pool.x + pad; s.ang = Math.PI - s.ang; }
          if (s.x > pool.x + pool.w - pad) { s.x = pool.x + pool.w - pad; s.ang = Math.PI - s.ang; }
          if (s.y < pool.y + pad) { s.y = pool.y + pad; s.ang = -s.ang; }
          if (s.y > pool.y + pool.h - pad) { s.y = pool.y + pool.h - pad; s.ang = -s.ang; }
        });

        // 飛入小水盆動畫
        for (let i = flyingCatches.length - 1; i >= 0; i--) {
          const fc = flyingCatches[i];
          fc.t = Math.min(1, fc.t + dt * 2.4);
          if (fc.t >= 1) {
            flyingCatches.splice(i, 1);
            caughtCount++;
            score += fc.spec.pts;
            bowl.items.push({
              spec: fc.spec,
              ang: Math.random() * 6.28,
              dist: 12 + Math.random() * 42
            });
            emitSplashDrops(bowl.cx, bowl.cy, 12, 0.85);
            setAudioIntensity(clamp(0.3 + (caughtCount / Math.max(1, goalCatch)) * 0.55, 0.3, 0.9));
            api.sfx('coin');
            api.particles(bowl.cx, bowl.cy, ['#38BDF8', '#FACC15', fc.spec.color, '#FFFFFF'], 24);
            api.popupText(bowl.cx, bowl.cy - 65, `${fc.spec.name}入盆 +${fc.spec.pts}`, '#0284C7');
            api.speak(`好厲害！撈到${fc.spec.name}囉！`, { rate: 1.08 });
            api.setScore(`${caughtCount} / ${goalCatch} 隻`, `得分 ${score}`);

            if (caughtCount >= goalCatch && !won) {
              won = true;
              safeFlash(api, '#FEF08A', 0.28);
              api.setTimeout(() => {
                api.winLevel(3, score, `夜市撈魚小達人！滿滿一盆共 ${caughtCount} 隻帶回家觀賞！`);
              }, 480);
            } else if (swimmers.length < 10) {
              spawnSwimmer();
            }
          }
        }

        for (let i = scoop.ripples.length - 1; i >= 0; i--) {
          const rp = scoop.ripples[i];
          rp.r += 78 * dt;
          rp.life -= dt;
          if (rp.life <= 0) scoop.ripples.splice(i, 1);
        }

        for (let i = wakeRipples.length - 1; i >= 0; i--) {
          const wr = wakeRipples[i];
          wr.r += 28 * dt;
          wr.life -= dt;
          if (wr.life <= 0) wakeRipples.splice(i, 1);
        }

        for (let i = waterDrops.length - 1; i >= 0; i--) {
          const wd = waterDrops[i];
          wd.x += wd.vx * dt;
          wd.y += wd.vy * dt;
          wd.vy += 420 * dt;
          wd.life -= dt;
          if (wd.life <= 0) waterDrops.splice(i, 1);
        }
      });

      function drawFishOrTurtle(ctx, spec, x, y, ang, tailPhase, scale) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.scale(scale || 1, scale || 1);

        if (spec.type === 'turtle') {
          // 可愛綠烏龜手腳划水造型
          const legSwing = Math.sin(tailPhase) * 5;
          ctx.fillStyle = 'rgba(0,0,0,0.14)';
          ctx.beginPath();
          ctx.ellipse(-2, 5, 17, 13, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#4ADE80';
          ctx.beginPath();
          ctx.arc(16, 0, 8, 0, Math.PI * 2); // 頭
          ctx.arc(6, -14 + legSwing * 0.4, 5.5, 0, Math.PI * 2);
          ctx.arc(6, 14 - legSwing * 0.4, 5.5, 0, Math.PI * 2);
          ctx.arc(-10, -13 - legSwing * 0.4, 5.5, 0, Math.PI * 2);
          ctx.arc(-10, 13 + legSwing * 0.4, 5.5, 0, Math.PI * 2);
          ctx.fill();
          // 龜殼六角紋與水潤高光
          ctx.fillStyle = '#15803D';
          ctx.beginPath();
          ctx.ellipse(-2, 0, 16, 13, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#86EFAC';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(-2, 0, 9, 7, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.42)';
          ctx.beginPath();
          ctx.ellipse(2, -4, 6, 2.6, -0.25, 0, Math.PI * 2);
          ctx.fill();
          // 閃亮小眼睛
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(19, -3, 1.8, 0, Math.PI * 2);
          ctx.arc(19, 3, 1.8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // 靈動搖尾紅金魚／三色花錦鯉（雙層飄逸薄紗尾鰭＋划水胸鰭）
          const wag = Math.sin(tailPhase) * 8;
          const finFlutter = Math.cos(tailPhase * 1.2) * 3;
          // 水底柔和投影
          ctx.fillStyle = 'rgba(0, 70, 120, 0.16)';
          ctx.beginPath();
          ctx.ellipse(0, 6, spec.size * 0.82, spec.size * 0.44, 0, 0, Math.PI * 2);
          ctx.fill();

          // 左右靈動胸鰭
          ctx.fillStyle = spec.type === 'koi' ? 'rgba(251,146,60,0.82)' : 'rgba(252,165,165,0.85)';
          ctx.beginPath();
          ctx.ellipse(2, -spec.size * 0.48, 7, 3.5, -0.5 + finFlutter * 0.08, 0, Math.PI * 2);
          ctx.ellipse(2, spec.size * 0.48, 7, 3.5, 0.5 - finFlutter * 0.08, 0, Math.PI * 2);
          ctx.fill();

          // 半透明飄逸大扇形雙尾鰭
          ctx.save();
          ctx.globalAlpha = 0.88;
          ctx.beginPath();
          ctx.moveTo(-9, 0);
          ctx.quadraticCurveTo(-20, -14 + wag * 0.6, -32, -15 + wag);
          ctx.quadraticCurveTo(-24, 0 + wag * 0.55, -32, 15 + wag);
          ctx.quadraticCurveTo(-20, 14 + wag * 0.6, -9, 0);
          ctx.closePath();
          ctx.fillStyle = spec.type === 'koi' ? '#FB923C' : '#F87171';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.72)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();

          // 圓潤立體魚身
          ctx.beginPath();
          ctx.ellipse(3, 0, spec.size * 0.8, spec.size * 0.48, 0, 0, Math.PI * 2);
          ctx.fillStyle = spec.type === 'koi' ? '#FFFBEB' : '#EF4444';
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = spec.type === 'koi' ? '#FDBA74' : '#FECACA';
          ctx.stroke();

          if (spec.type === 'koi') {
            // 花錦鯉紅橘斑紋
            ctx.fillStyle = '#EF4444';
            ctx.beginPath();
            ctx.arc(7, -2, 6.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#F97316';
            ctx.beginPath();
            ctx.arc(-4, 3, 5.2, 0, Math.PI * 2);
            ctx.fill();
          }
          // 背部水潤高光反光點
          ctx.fillStyle = 'rgba(255,255,255,0.52)';
          ctx.beginPath();
          ctx.ellipse(4, -3, spec.size * 0.38, spec.size * 0.14, 0, 0, Math.PI * 2);
          ctx.fill();

          // 圓鼓鼓水亮大眼睛
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(13, -4.5, 3.4, 0, Math.PI * 2);
          ctx.arc(13, 4.5, 3.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(14, -4.5, 2, 0, Math.PI * 2);
          ctx.arc(14, 4.5, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        // 臺灣夜市溫暖木攤桌面與夜市暖金氛圍光
        api.draw.bg(ctx, 'wood', elapsed);
        drawRadialGlow(ctx, 78, 37, 130, 'rgba(239, 68, 68, 0.24)', 'rgba(239, 68, 68, 0)');
        drawRadialGlow(ctx, 552, 37, 130, 'rgba(239, 68, 68, 0.24)', 'rgba(239, 68, 68, 0)');

        // 夜市看板與兩側暖紅發光燈籠＋暖黃串燈
        const signG = ctx.createLinearGradient(42, 12, 42, 62);
        signG.addColorStop(0, '#DC2626');
        signG.addColorStop(1, '#991B1B');
        api.draw.roundRect(ctx, 42, 12, 545, 50, 22, signG, '#FACC15', 3);
        // 暖黃夜市迷你燈泡串
        for (let bi = 0; bi < 10; bi++) {
          const lx = 122 + bi * 43;
          const glowA = 0.55 + 0.45 * Math.sin(elapsed * 4 + bi * 0.8);
          drawRadialGlow(ctx, lx, 14, 9, `rgba(254, 240, 138, ${glowA.toFixed(2)})`, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = '#FFFBEB';
          ctx.beginPath();
          ctx.arc(lx, 14, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        const lanternSway = Math.sin(elapsed * 2.4) * 0.08;
        drawRadialGlow(ctx, 78, 37, 36 + Math.sin(elapsed * 4) * 4, 'rgba(254, 202, 202, 0.65)', 'rgba(239, 68, 68, 0)');
        drawRadialGlow(ctx, 552, 37, 36 + Math.cos(elapsed * 4) * 4, 'rgba(254, 202, 202, 0.65)', 'rgba(239, 68, 68, 0)');
        api.draw.emoji(ctx, '🏮', 78, 37, 36, lanternSway);
        api.draw.emoji(ctx, '🏮', 552, 37, 36, -lanternSway);
        api.draw.text(ctx, '臺灣觀光夜市・清涼撈金魚攤', 315, 37, 22, '#FEF08A');

        // 藍色馬賽克磁磚水池外框與多層透亮清涼池水
        api.draw.roundRect(ctx, pool.x - 10, pool.y - 6, pool.w + 20, pool.h + 20, 28, 'rgba(120, 53, 15, 0.22)');
        api.draw.roundRect(ctx, pool.x - 8, pool.y - 8, pool.w + 16, pool.h + 16, 26, '#0284C7', '#E0F2FE', 5);
        const waterG = ctx.createLinearGradient(pool.x, pool.y, pool.x, pool.y + pool.h);
        waterG.addColorStop(0, '#BAE6FD');
        waterG.addColorStop(0.45, '#7DD3FC');
        waterG.addColorStop(1, '#38BDF8');
        api.draw.roundRect(ctx, pool.x, pool.y, pool.w, pool.h, 20, waterG);

        // 水池內層：紅燈籠水面倒影、動態焦散波光網格、鵝卵石與閃爍星芒水光點！
        ctx.save();
        ctx.beginPath();
        ctx.rect(pool.x + 2, pool.y + 2, pool.w - 4, pool.h - 4);
        ctx.clip();

        // 夜市紅燈籠投映於水池上緣的溫暖紅金搖曳倒影
        const reflWave = Math.sin(elapsed * 3.5) * 6;
        drawRadialGlow(ctx, 88 + reflWave, pool.y + 38, 86, 'rgba(248, 113, 113, 0.34)', 'rgba(254, 240, 138, 0)');
        drawRadialGlow(ctx, 542 - reflWave, pool.y + 38, 86, 'rgba(248, 113, 113, 0.34)', 'rgba(254, 240, 138, 0)');
        // 水面暖金燈籠橫向波光條紋倒影
        ctx.fillStyle = 'rgba(254, 215, 170, 0.26)';
        [88, 542].forEach((rx, rIdx) => {
          for (let ri = 0; ri < 4; ri++) {
            const rw = 34 - ri * 5 + Math.sin(elapsed * 4 + ri + rIdx) * 6;
            ctx.beginPath();
            ctx.ellipse(rx + Math.sin(elapsed * 3 + ri) * 5, pool.y + 18 + ri * 15, safeR(rw), 3.2, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        });

        // 動態水底焦散光波紋（兩組交錯正弦波呈現清涼波光粼粼）
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 2.2;
        for (let wy = pool.y + 36; wy < pool.y + pool.h - 20; wy += 52) {
          ctx.beginPath();
          for (let wx = pool.x + 18; wx <= pool.x + pool.w - 18; wx += 26) {
            const waveY = wy + Math.sin(elapsed * 2.5 + wx * 0.04 + wy * 0.03) * 6.5;
            if (wx === pool.x + 18) ctx.moveTo(wx, waveY);
            else ctx.lineTo(wx, waveY);
          }
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.22)';
        ctx.lineWidth = 1.6;
        for (let wx = pool.x + 56; wx < pool.x + pool.w - 24; wx += 74) {
          ctx.beginPath();
          for (let wy = pool.y + 20; wy <= pool.y + pool.h - 20; wy += 32) {
            const waveX = wx + Math.cos(elapsed * 2.1 + wy * 0.035 + wx * 0.02) * 7;
            if (wy === pool.y + 20) ctx.moveTo(waveX, wy);
            else ctx.lineTo(waveX, wy);
          }
          ctx.stroke();
        }

        // 水底彩色鵝卵石
        const pebbles = [
          [pool.x + 95, pool.y + 62, 9, '#FDE68A'],
          [pool.x + 460, pool.y + 84, 11, '#E2E8F0'],
          [pool.x + 140, pool.y + 335, 10, '#FCA5A5'],
          [pool.x + 410, pool.y + 345, 8, '#BAE6FD'],
          [pool.x + 285, pool.y + 205, 9, '#DDD6FE']
        ];
        pebbles.forEach(([px, py, pr, col]) => {
          ctx.fillStyle = col;
          ctx.globalAlpha = 0.58;
          ctx.beginPath();
          ctx.ellipse(px, py, pr * 1.2, pr * 0.85, 0.3, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;

        // 游動尾波柔和漣漪
        wakeRipples.forEach(wr => {
          const a = clamp(wr.life / Math.max(0.05, wr.maxLife), 0, 1);
          ctx.save();
          ctx.globalAlpha = a * 0.45;
          ctx.strokeStyle = '#E0F2FE';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(wr.x, wr.y, safeR(wr.r), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });
        ctx.restore();

        // 水底飄動水草裝飾
        api.draw.emoji(ctx, '🌿', pool.x + 42, pool.y + 42, 34, Math.sin(elapsed * 2) * 0.1);
        api.draw.emoji(ctx, '🌿', pool.x + pool.w - 42, pool.y + pool.h - 38, 34, Math.cos(elapsed * 2) * 0.1);

        // 游動中的金魚、花錦鯉與小烏龜
        swimmers.forEach(s => {
          drawFishOrTurtle(ctx, s.spec, s.x, s.y, s.ang, s.tailPhase, 1);
        });

        // 水面波光粼粼閃爍星芒焦散光點（位於魚群上方營造水層折射深度！）
        for (let gi = 0; gi < 9; gi++) {
          const gx = pool.x + 46 + ((gi * 113 + Math.sin(elapsed * 0.8 + gi) * 28) % (pool.w - 92));
          const gy = pool.y + 42 + ((gi * 83 + Math.cos(elapsed * 0.7 + gi) * 22) % (pool.h - 84));
          const shimmer = Math.max(0, Math.sin(elapsed * 3.6 + gi * 1.9));
          if (shimmer > 0.45) {
            ctx.save();
            ctx.globalAlpha = (shimmer - 0.45) * 1.5;
            drawStarburst(ctx, gx, gy, 7 * shimmer, elapsed * 1.5 + gi, '#FFFFFF', 4);
            ctx.restore();
          }
        }

        // 雙圈柔和擴散水面漣漪
        scoop.ripples.forEach(rp => {
          const a = clamp(rp.life / Math.max(0.05, rp.maxLife || 0.5), 0, 1);
          ctx.save();
          ctx.globalAlpha = a * 0.85;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, safeR(rp.r), 0, Math.PI * 2);
          ctx.stroke();
          if (rp.r > 12) {
            ctx.globalAlpha = a * 0.52;
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, safeR(rp.r * 0.62), 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        });

        // 右上方紙網耐久度條面板
        api.draw.roundRect(ctx, 604, 24, 178, 215, 22, '#FFFFFF', '#0284C7', 4);
        api.draw.text(ctx, '🕸️ 紙網耐久度', 693, 56, 20, '#0369A1');
        // 耐久度進度條
        api.draw.roundRect(ctx, 622, 80, 142, 24, 12, '#E2E8F0', '#94A3B8', 2);
        const hpRatio = clamp(scoop.hp / 100, 0, 1);
        const hpColor = hpRatio > 0.5 ? '#22C55E' : (hpRatio > 0.25 ? '#F59E0B' : '#EF4444');
        if (hpRatio > 0.02) {
          api.draw.roundRect(ctx, 624, 82, Math.max(12, 138 * hpRatio), 20, 10, hpColor);
        }
        api.draw.text(ctx, `${Math.ceil(scoop.hp)}%`, 693, 120, 20, hpColor);
        api.draw.text(ctx, '對準小魚點一下', 693, 158, 16, '#475569');
        api.draw.text(ctx, '或按住溫柔撈起！', 693, 184, 16, '#475569');
        api.draw.text(ctx, `目標：${caughtCount}/${goalCatch} 隻`, 693, 214, 18, '#0F172A');

        // 右下角粉紅小水盆（顯示已撈到的戰利品＋旋轉水面高光！）
        ctx.save();
        ctx.beginPath();
        ctx.arc(bowl.cx, bowl.cy + 6, bowl.r + 6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(bowl.cx, bowl.cy, bowl.r + 6, 0, Math.PI * 2);
        ctx.fillStyle = '#FB7185';
        ctx.fill();
        const bowlWaterG = ctx.createRadialGradient(bowl.cx - 18, bowl.cy - 18, 8, bowl.cx, bowl.cy, bowl.r - 4);
        bowlWaterG.addColorStop(0, '#E0F2FE');
        bowlWaterG.addColorStop(1, '#7DD3FC');
        ctx.beginPath();
        ctx.arc(bowl.cx, bowl.cy, bowl.r - 6, 0, Math.PI * 2);
        ctx.fillStyle = bowlWaterG;
        ctx.fill();
        bowl.items.forEach((it, idx) => {
          const a = it.ang + elapsed * 0.9 * (idx % 2 === 0 ? 1 : -1);
          const ix = bowl.cx + Math.cos(a) * it.dist;
          const iy = bowl.cy + Math.sin(a) * it.dist;
          drawFishOrTurtle(ctx, it.spec, ix, iy, a + Math.PI / 2, elapsed * 8 + idx, 0.65);
        });
        // 小水盆水面弧形高光
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(bowl.cx, bowl.cy, bowl.r - 16, -2.5, -1.65);
        ctx.stroke();
        ctx.restore();
        api.draw.text(ctx, `🥣 小水盆 (${caughtCount})`, bowl.cx, bowl.cy + bowl.r + 22, 19, '#881337');

        // 飛入小水盆拋物線動畫
        flyingCatches.forEach(fc => {
          const fx = fc.x + (bowl.cx - fc.x) * fc.t;
          const fy = fc.y + (bowl.cy - fc.y) * fc.t - Math.sin(fc.t * Math.PI) * 95;
          drawFishOrTurtle(ctx, fc.spec, fx, fy, fc.t * 4, elapsed * 14, 1.05);
        });

        // 撈起與水花飛濺的晶瑩立體水珠
        waterDrops.forEach(wd => {
          const a = clamp(wd.life / wd.maxLife, 0, 1);
          ctx.save();
          ctx.globalAlpha = a * 0.92;
          ctx.fillStyle = '#E0F2FE';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(wd.x, wd.y, safeR(wd.r * (0.5 + a * 0.5)), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });

        // 繪製夜市撈魚圓形棉紙網（乾燥／浸水半透明折射光澤＋耐久耗損裂紋提示！）
        ctx.save();
        ctx.translate(scoop.x, scoop.y);
        // 浸水時水下擴散柔光環
        if (scoop.submerged && scoop.brokenTimer <= 0) {
          drawRadialGlow(ctx, 0, 0, scoop.r + 14, 'rgba(224, 242, 254, 0.42)', 'rgba(56, 189, 248, 0)');
        }
        // 塑膠握柄與立體高光
        ctx.strokeStyle = '#E11D48';
        ctx.lineWidth = 11;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(scoop.r - 2, scoop.r - 2);
        ctx.lineTo(scoop.r + 36, scoop.r + 36);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(scoop.r, scoop.r - 4);
        ctx.lineTo(scoop.r + 32, scoop.r + 28);
        ctx.stroke();

        // 圓框與棉紙面
        ctx.beginPath();
        ctx.arc(0, 0, safeR(scoop.r), 0, Math.PI * 2);
        if (scoop.brokenTimer > 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.14)';
          ctx.fill();
        } else if (scoop.submerged) {
          const wetG = ctx.createRadialGradient(-10, -10, 4, 0, 0, safeR(scoop.r));
          wetG.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
          wetG.addColorStop(0.55, 'rgba(224, 242, 254, 0.46)');
          wetG.addColorStop(1, 'rgba(125, 211, 252, 0.34)');
          ctx.fillStyle = wetG;
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
          ctx.fill();
        }

        // 浸水紙面折射弧形水光反光與低耐久細裂紋提示
        if (scoop.brokenTimer <= 0) {
          ctx.strokeStyle = scoop.submerged ? 'rgba(255,255,255,0.85)' : 'rgba(226,232,240,0.65)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, safeR(scoop.r - 9), -2.4, -1.2);
          ctx.stroke();
          if (scoop.hp < 45) {
            ctx.strokeStyle = 'rgba(244, 63, 94, 0.62)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(-10, -8);
            ctx.lineTo(0, 2);
            ctx.lineTo(12, -4);
            ctx.moveTo(0, 2);
            ctx.lineTo(-4, 14);
            ctx.stroke();
          }
        }

        ctx.lineWidth = 6;
        ctx.strokeStyle = scoop.submerged ? '#0284C7' : '#FB7185';
        ctx.beginPath();
        ctx.arc(0, 0, safeR(scoop.r), 0, Math.PI * 2);
        ctx.stroke();

        if (scoop.brokenTimer > 0) {
          api.draw.emoji(ctx, '💥', 0, 0, 36);
        }
        ctx.restore();
      });
    }
  });

  // ===========================================================================
  // 088 玩具火車三線跑酷
  // ===========================================================================
  registerGame({
    id: 'g088',
    num: 88,
    title: '玩具火車三線跑酷',
    category: 'arcade',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'Subway Surfers 風',
    icon: '🛹',
    bgmTrack: 6,
    rulesText: '滑鼠點車道或按左右鍵切換跑道，按空白鍵／上鍵（或再點一下自己車道）跳過低欄杆，吸金幣衝過終點拱門！',
    setup(api) {
      const lv = api.level;
      const goalDist = 900 + lv * 220;
      let dist = 0;
      let coins = 0;
      let score = 0;
      let hearts = 3;
      let magnetTimer = 0;
      let invulnTimer = 0;
      let ended = false;
      let archSpawned = false;

      api.enableDPad('lr_jump');

      const horizonY = 118;
      const groundNearY = 445;

      // 根據深度 z (0=地平線遠處, 1=玩家所在位置) 計算透視螢幕座標與縮放
      function project(laneOffset, z) {
        // laneOffset: -1(左), 0(中), 1(右)
        const easeZ = z * z * 0.35 + z * 0.65;
        const y = horizonY + easeZ * (groundNearY - horizonY);
        const halfSpread = 52 + easeZ * 210;
        const x = 400 + laneOffset * (halfSpread * 0.68);
        const scale = 0.28 + easeZ * 0.72;
        return { x, y, scale };
      }

      const runner = {
        lane: 0, // -1, 0, 1
        visualLane: 0,
        jumpY: 0,
        vy: 0,
        jumping: false
      };

      const entities = []; // { lane, z, type: 'train'|'hurdle'|'coin'|'magnet'|'arch', collected }
      const boostSparks = [];
      const coinFlashes = [];
      let spawnTimer = 0.35;
      let touchSwipeStart = null;
      let laneDashFlash = 0;

      api.setScore(`金幣 ${coins} 枚`, `終點 0%`);
      api.setPrompt('點左右車道或滑動換道閃避玩具火車，跳躍跨過紅白低欄杆，衝向終點拱門！', true);
      setAudioIntensity(0.45);
      if (typeof api.onCleanup === 'function') {
        api.onCleanup(() => setAudioIntensity(0.25));
      }

      function emitBoostBurst(x, y, colors, count) {
        for (let i = 0; i < count; i++) {
          boostSparks.push({
            x: x + (Math.random() - 0.5) * 34,
            y: y + (Math.random() - 0.5) * 10,
            vx: (Math.random() - 0.5) * 95,
            vy: 60 + Math.random() * 140,
            r: 4 + Math.random() * 5,
            rot: Math.random() * Math.PI,
            color: colors[i % colors.length],
            life: 0.28 + Math.random() * 0.24,
            maxLife: 0.52
          });
        }
      }

      function triggerJump() {
        if (!runner.jumping && !ended) {
          runner.jumping = true;
          runner.vy = -440;
          const pPos = project(runner.visualLane, 1.0);
          emitBoostBurst(pPos.x, pPos.y - 4, ['#22D3EE', '#FEF08A', '#FFFFFF'], 10);
          api.sfx('jump');
        }
      }

      function moveLane(dir) {
        if (ended) return;
        const next = clamp(runner.lane + dir, -1, 1);
        if (next !== runner.lane) {
          runner.lane = next;
          laneDashFlash = 0.22;
          const pPos = project(runner.visualLane, 1.0);
          emitBoostBurst(pPos.x, pPos.y - 12, ['#38BDF8', '#FEF08A'], 6);
          api.sfx('hover');
        }
      }

      api.onKeyDown((key) => {
        if (key === 'ArrowLeft' || key === 'a' || key === 'A') moveLane(-1);
        else if (key === 'ArrowRight' || key === 'd' || key === 'D') moveLane(1);
        else if (key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W') triggerJump();
      });

      api.onPointerDown((px, py) => {
        if (ended) return;
        touchSwipeStart = { x: px, y: py, handled: false };
      });

      api.onPointerMove((px, py) => {
        if (ended || !touchSwipeStart || touchSwipeStart.handled || !api.pointer.down) return;
        const dx = px - touchSwipeStart.x;
        const dy = py - touchSwipeStart.y;
        if (Math.hypot(dx, dy) >= 26) {
          touchSwipeStart.handled = true;
          if (Math.abs(dx) > Math.abs(dy)) {
            moveLane(dx > 0 ? 1 : -1);
          } else if (dy < -16) {
            triggerJump();
          }
        }
      });

      api.onPointerUp((px, py) => {
        if (ended || !touchSwipeStart) {
          touchSwipeStart = null;
          return;
        }
        const wasHandled = touchSwipeStart.handled;
        touchSwipeStart = null;
        if (wasHandled) return;
        // 點擊上半畫面直接跳躍；點擊下半畫面依左中右車道切換，若點目前車道則跳躍！
        if (py < 220) {
          triggerJump();
          return;
        }
        const clickedLane = px < 305 ? -1 : (px > 495 ? 1 : 0);
        if (clickedLane === runner.lane) {
          triggerJump();
        } else {
          runner.lane = clickedLane;
          laneDashFlash = 0.22;
          api.sfx('hover');
        }
      });

      function spawnWave() {
        const lanes = [-1, 0, 1];
        const shuffled = lanes.slice().sort(() => Math.random() - 0.5);
        // 至少留一條安全通道，或低欄杆可跳過
        const obstacleCount = lv >= 4 && Math.random() < 0.55 ? 2 : 1;
        for (let i = 0; i < obstacleCount; i++) {
          const ln = shuffled[i];
          const isTrain = Math.random() < 0.48;
          entities.push({
            lane: ln,
            z: 0.02,
            type: isTrain ? 'train' : 'hurdle',
            color: ['#EF4444', '#3B82F6', '#F59E0B'][Math.floor(Math.random() * 3)]
          });
        }

        // 在安全車道生成一串金幣或磁鐵道具
        const coinLane = shuffled[obstacleCount];
        if (Math.random() < 0.16 && magnetTimer <= 0) {
          entities.push({ lane: coinLane, z: 0.02, type: 'magnet' });
        } else {
          for (let c = 0; c < 3; c++) {
            entities.push({ lane: coinLane, z: Math.max(0.01, 0.02 - c * 0.06), type: 'coin' });
          }
        }
      }

      api.onUpdate((dt) => {
        if (ended) return;

        const runSpd = 185 + lv * 18;
        dist += runSpd * dt;
        const progressPct = Math.min(100, Math.floor((dist / goalDist) * 100));

        if (magnetTimer > 0) magnetTimer = Math.max(0, magnetTimer - dt);
        if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
        if (laneDashFlash > 0) laneDashFlash = Math.max(0, laneDashFlash - dt);

        runner.visualLane += (runner.lane - runner.visualLane) * Math.min(1, 14 * dt);

        if (runner.jumping) {
          runner.jumpY += runner.vy * dt;
          runner.vy += 1180 * dt;
          if (runner.jumpY >= 0) {
            runner.jumpY = 0;
            runner.vy = 0;
            runner.jumping = false;
          }
        }

        // 噴射滑板持續釋放星光拖尾粒子
        const playerPos = project(runner.visualLane, 1.0);
        if (Math.random() < (magnetTimer > 0 ? 0.85 : 0.48)) {
          boostSparks.push({
            x: playerPos.x + (Math.random() - 0.5) * 28,
            y: playerPos.y - 4 + runner.jumpY,
            vx: (Math.random() - 0.5) * 32,
            vy: 95 + Math.random() * 75,
            r: 3.5 + Math.random() * 4,
            rot: Math.random() * Math.PI,
            color: magnetTimer > 0 ? (Math.random() > 0.5 ? '#C084FC' : '#FEF08A') : (Math.random() > 0.5 ? '#22D3EE' : '#FEF08A'),
            life: 0.25 + Math.random() * 0.2,
            maxLife: 0.45
          });
        }

        for (let i = boostSparks.length - 1; i >= 0; i--) {
          const bs = boostSparks[i];
          bs.x += bs.vx * dt;
          bs.y += bs.vy * dt;
          bs.rot += 7 * dt;
          bs.life -= dt;
          if (bs.life <= 0) boostSparks.splice(i, 1);
        }

        for (let i = coinFlashes.length - 1; i >= 0; i--) {
          const cf = coinFlashes[i];
          cf.r += 110 * dt;
          cf.life -= dt;
          if (cf.life <= 0) coinFlashes.splice(i, 1);
        }

        // 接近終點時生成終點拱門，停止生成障礙
        if (!archSpawned && dist >= goalDist - 240) {
          archSpawned = true;
          entities.push({ lane: 0, z: 0.02, type: 'arch' });
          setAudioIntensity(0.95);
          api.speak('看見彩虹終點拱門啦！衝刺過關！', { rate: 1.08 });
        } else {
          setAudioIntensity(magnetTimer > 0 ? 0.85 : clamp(0.42 + (dist / goalDist) * 0.35, 0.42, 0.8));
        }

        spawnTimer -= dt;
        if (spawnTimer <= 0 && !archSpawned) {
          spawnWave();
          spawnTimer = Math.max(0.55, 1.05 - lv * 0.04);
        }

        const zSpeed = (0.46 + lv * 0.035);

        for (let i = entities.length - 1; i >= 0; i--) {
          const e = entities[i];
          e.z += zSpeed * dt;

          // 磁鐵自動吸取金幣效果
          if (e.type === 'coin' && magnetTimer > 0 && e.z > 0.35 && !e.collected) {
            e.lane += (runner.visualLane - e.lane) * Math.min(1, 9 * dt);
          }

          if (!e.collected && e.z >= 0.91 && e.z <= 1.06) {
            if (e.type === 'arch') {
              e.collected = true;
              ended = true;
              score += 100 + coins * 10;
              safeHitstop(api, 0.05);
              safeFlash(api, '#FEF08A', 0.34);
              safeShake(api, 4.5);
              api.sfx('win');
              api.winLevel(3, score, `衝破終點拱門！沿途收集了 ${coins} 枚閃亮金幣！`);
              return;
            }

            const sameLane = Math.abs(e.lane - runner.visualLane) < 0.45;
            if (sameLane) {
              if (e.type === 'coin') {
                e.collected = true;
                coins++;
                score += 10;
                coinFlashes.push({ x: playerPos.x, y: playerPos.y - 32 + runner.jumpY, r: 8, color: '#FEF08A', life: 0.24, maxLife: 0.24 });
                emitBoostBurst(playerPos.x, playerPos.y - 26 + runner.jumpY, ['#FEF08A', '#FACC15', '#FFFFFF'], 6);
                api.sfx('coin');
                api.particles(playerPos.x, playerPos.y - 30, ['#FACC15', '#FEF08A'], 9);
              } else if (e.type === 'magnet') {
                e.collected = true;
                magnetTimer = 6.5;
                score += 30;
                coinFlashes.push({ x: playerPos.x, y: playerPos.y - 34 + runner.jumpY, r: 12, color: '#C084FC', life: 0.38, maxLife: 0.38 });
                safeHitstop(api, 0.025);
                safeFlash(api, '#E9D5FF', 0.22);
                safeShake(api, 3.0);
                api.sfx('magic');
                api.particles(playerPos.x, playerPos.y - 35, ['#A855F7', '#FEF08A', '#38BDF8'], 24);
                api.popupText(playerPos.x, playerPos.y - 75, '🧲 超級磁鐵啟動！', '#9333EA');
                api.speak('超級磁鐵啟動！金幣通通吸過來！', { rate: 1.1 });
              } else if (e.type === 'hurdle') {
                if (runner.jumpY < -36) {
                  // 帥氣跨欄成功加分
                  if (!e.jumpedOver) {
                    e.jumpedOver = true;
                    score += 15;
                    coinFlashes.push({ x: playerPos.x, y: playerPos.y - 45 + runner.jumpY, r: 10, color: '#4ADE80', life: 0.28, maxLife: 0.28 });
                    api.popupText(playerPos.x, playerPos.y - 95, '✨ 帥氣跨欄 +15', '#10B981');
                  }
                } else if (invulnTimer <= 0) {
                  e.collected = true;
                  hearts--;
                  invulnTimer = 1.25;
                  safeHitstop(api, 0.035);
                  safeFlash(api, '#FCA5A5', 0.24);
                  safeShake(api, 5.0);
                  api.sfx('wrong');
                  api.particles(playerPos.x, playerPos.y - 25, '#EF4444', 18);
                  api.popupText(playerPos.x, playerPos.y - 70, '撞到低欄杆！按跳躍跨過去喔！', '#E11D48');
                  if (hearts <= 0) {
                    ended = true;
                    api.loseLevel('差一點就到終點了！善用跳躍與換車道再衝一次吧！');
                    return;
                  }
                }
              } else if (e.type === 'train' && invulnTimer <= 0) {
                e.collected = true;
                hearts--;
                invulnTimer = 1.25;
                safeHitstop(api, 0.045);
                safeFlash(api, '#FCA5A5', 0.28);
                safeShake(api, 6.0);
                api.sfx('boom');
                api.particles(playerPos.x, playerPos.y - 30, ['#EF4444', '#FACC15', '#FFFFFF'], 24);
                api.popupText(playerPos.x, playerPos.y - 70, '撞到玩具火車！快切換車道！', '#E11D48');
                if (hearts <= 0) {
                  ended = true;
                  api.loseLevel('撞到太多火車囉！看準空車道再跑酷挑戰一次吧！');
                  return;
                }
              }
            }
          }

          if (e.collected || e.z > 1.22) {
            entities.splice(i, 1);
          }
        }

        api.setScore(`金幣 ${coins} 枚`, `終點 ${progressPct}%`);
      });

      // 手繪立體紅心與空心底心（零系統缺字風險）
      function drawHeartBadge(ctx, cx, cy, size, filled) {
        ctx.save();
        ctx.translate(cx, cy);
        const s = size / 24;
        ctx.scale(s, s);
        ctx.beginPath();
        ctx.moveTo(0, 8);
        ctx.bezierCurveTo(-13, -1, -12, -11, 0, -4);
        ctx.bezierCurveTo(12, -11, 13, -1, 0, 8);
        ctx.closePath();
        ctx.fillStyle = filled ? '#EF4444' : 'rgba(203, 213, 225, 0.55)';
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = filled ? '#FFFFFF' : '#94A3B8';
        ctx.stroke();
        ctx.restore();
      }

      // 手繪色彩鮮豔的可愛微笑玩具小火車頭（附車頭燈立體光束＋分層蒸汽煙圈！）
      function drawToyTrain(ctx, x, y, s, mainColor, elapsed) {
        const w = 98 * s;
        const h = 94 * s;
        ctx.save();
        ctx.translate(x, y);

        // 車頭雙燈向前投射的立體光束（Headlight Cones）
        if (s > 0.35) {
          [-w * 0.34, w * 0.34].forEach(lx => {
            const beamG = ctx.createLinearGradient(lx, -h * 0.24, lx, 34 * s);
            beamG.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
            beamG.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = beamG;
            ctx.beginPath();
            ctx.moveTo(lx - 4 * s, -h * 0.24);
            ctx.lineTo(lx + 4 * s, -h * 0.24);
            ctx.lineTo(lx + 24 * s, 34 * s);
            ctx.lineTo(lx - 24 * s, 34 * s);
            ctx.closePath();
            ctx.fill();
          });
        }

        // 車底柔和陰影
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.beginPath();
        ctx.ellipse(0, 3 * s, safeR(w * 0.52), safeR(8 * s), 0, 0, Math.PI * 2);
        ctx.fill();

        // 車頂金色小煙囪與 3 層飄散蒸汽煙圈！
        api.draw.roundRect(ctx, -11 * s, -h - 18 * s, 22 * s, 20 * s, 5 * s, '#F59E0B', '#FFFFFF', Math.max(1.5, 2.5 * s));
        api.draw.roundRect(ctx, -15 * s, -h - 22 * s, 30 * s, 8 * s, 4 * s, '#FACC15', '#78350F', Math.max(1.2, 2 * s));
        for (let pi = 0; pi < 3; pi++) {
          const puff = (elapsed * 2.2 + pi * 0.33) % 1;
          const px = Math.sin(elapsed * 5 + pi * 2) * (6 + puff * 10) * s;
          const py = -h - (26 + puff * 38) * s;
          const pr = safeR((6 + puff * 11) * s);
          ctx.save();
          ctx.globalAlpha = clamp((1 - puff) * 0.78, 0, 1);
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.8)';
          ctx.lineWidth = Math.max(1, 2 * s);
          ctx.beginPath();
          ctx.ellipse(px, py, pr * 1.15, pr * 0.78, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // 鮮豔車廂主體與純白貼紙邊框
        api.draw.roundRect(ctx, -w / 2, -h, w, h - 6 * s, 16 * s, mainColor, '#FFFFFF', Math.max(2, 3.8 * s));
        // 亮黃色弧形車頂簷
        api.draw.roundRect(ctx, -w * 0.54, -h - 4 * s, w * 1.08, 16 * s, 8 * s, '#FACC15', '#FFFFFF', Math.max(1.5, 2.5 * s));
        // 明亮駕駛室車窗（含斜角玻璃反光）
        api.draw.roundRect(ctx, -w * 0.36, -h * 0.8, w * 0.72, h * 0.28, 7 * s, '#E0F2FE', '#38BDF8', Math.max(1.2, 2 * s));
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.moveTo(-w * 0.3, -h * 0.78);
        ctx.lineTo(-w * 0.12, -h * 0.78);
        ctx.lineTo(-w * 0.24, -h * 0.54);
        ctx.lineTo(-w * 0.34, -h * 0.54);
        ctx.closePath();
        ctx.fill();

        // 火車頭正面圓臉徽章與可愛表情
        const faceR = safeR(Math.max(6, 19 * s));
        ctx.beginPath();
        ctx.arc(0, -h * 0.34, faceR, 0, Math.PI * 2);
        ctx.fillStyle = '#FEF9C3';
        ctx.fill();
        ctx.lineWidth = Math.max(1.5, 2.5 * s);
        ctx.strokeStyle = '#F59E0B';
        ctx.stroke();
        if (s > 0.36) {
          api.draw.cuteFace(ctx, 0, -h * 0.33, faceR * 0.9, 'happy');
        }

        // 左右發光大車頭燈＋光暈
        drawRadialGlow(ctx, -w * 0.34, -h * 0.24, 15 * s, 'rgba(254, 240, 138, 0.75)', 'rgba(254, 240, 138, 0)');
        drawRadialGlow(ctx, w * 0.34, -h * 0.24, 15 * s, 'rgba(254, 240, 138, 0.75)', 'rgba(254, 240, 138, 0)');
        api.draw.glossyBall(ctx, -w * 0.34, -h * 0.24, Math.max(3, 7.5 * s), '#FEF08A', '#F59E0B');
        api.draw.glossyBall(ctx, w * 0.34, -h * 0.24, Math.max(3, 7.5 * s), '#FEF08A', '#F59E0B');

        // 底部鮮紅排障器（牛欄）
        ctx.fillStyle = '#B91C1C';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(1.2, 2 * s);
        ctx.beginPath();
        ctx.moveTo(-w * 0.46, -2 * s);
        ctx.lineTo(w * 0.46, -2 * s);
        ctx.lineTo(w * 0.38, -14 * s);
        ctx.lineTo(-w * 0.38, -14 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 手繪超醒目跑酷主角：白色立體貼紙外框＋發光噴射滑板＋亮紅亮黃活力披風！
      function drawHeroRunner(ctx, x, y, jumpY, tilt, elapsed) {
        ctx.save();
        ctx.translate(x, y + jumpY);
        ctx.rotate(tilt);

        const capeWave = Math.sin(elapsed * 15) * 6;
        const bob = jumpY < -5 ? 0 : Math.sin(elapsed * 18) * 2.5;

        // 角色背後暖金醒目光暈（換道或磁鐵加速時更耀眼！）
        const auraR = 48 + (laneDashFlash > 0 ? 12 : 0) + (magnetTimer > 0 ? 8 : 0);
        drawRadialGlow(ctx, 0, -34, auraR, magnetTimer > 0 ? 'rgba(192, 132, 252, 0.72)' : 'rgba(254, 240, 138, 0.72)', 'rgba(254, 240, 138, 0)');

        // 1. 發光噴射滑板尾部雙色推進火焰
        const flameLen = 16 + Math.sin(elapsed * 28) * 6 + (magnetTimer > 0 ? 8 : 0);
        [-14, 14].forEach(fx => {
          ctx.fillStyle = magnetTimer > 0 ? '#C084FC' : '#38BDF8';
          ctx.beginPath();
          ctx.moveTo(fx - 6.5, -4);
          ctx.lineTo(fx + 6.5, -4);
          ctx.lineTo(fx, -4 + flameLen);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.moveTo(fx - 3.2, -4);
          ctx.lineTo(fx + 3.2, -4);
          ctx.lineTo(fx, -4 + flameLen * 0.65);
          ctx.closePath();
          ctx.fill();
        });

        // 2. 發光噴射滑板（流線霓虹青藍板身＋亮黃閃電邊條＋純白貼紙粗外框）
        ctx.save();
        ctx.shadowColor = '#22D3EE';
        ctx.shadowBlur = 14;
        api.draw.roundRect(ctx, -34, -14, 68, 15, 8, '#06B6D4', '#FFFFFF', 4);
        api.draw.roundRect(ctx, -24, -10, 48, 7, 4, '#FACC15');
        ctx.restore();
        // 滑板發光輪組
        api.draw.glossyBall(ctx, -20, 1, 5.5, '#F43F5E', '#FFFFFF');
        api.draw.glossyBall(ctx, 20, 1, 5.5, '#F43F5E', '#FFFFFF');

        // 3. 亮紅鑲亮黃邊活力飄揚披風（白色貼紙外框）
        ctx.save();
        ctx.translate(0, bob);
        ctx.beginPath();
        ctx.moveTo(-12, -46);
        ctx.lineTo(12, -46);
        ctx.quadraticCurveTo(26 + capeWave * 0.6, -24, 22 + capeWave, -12);
        ctx.quadraticCurveTo(0, -16 - capeWave * 0.3, -22 + capeWave, -12);
        ctx.quadraticCurveTo(-26 + capeWave * 0.6, -24, -12, -46);
        ctx.closePath();
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.fillStyle = '#EF4444';
        ctx.fill();
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = '#FACC15';
        ctx.stroke();

        // 4. 雙腿與白色運動鞋
        api.draw.roundRect(ctx, -13, -24, 10, 14, 5, '#1D4ED8', '#FFFFFF', 3);
        api.draw.roundRect(ctx, 3, -24, 10, 14, 5, '#1D4ED8', '#FFFFFF', 3);

        // 5. 亮黃活力運動衣身體與擺動雙臂（外加純白貼紙粗框）
        const armSwing = Math.sin(elapsed * 16) * 5;
        api.draw.roundRect(ctx, -25, -43 + armSwing * 0.4, 11, 16, 5.5, '#FACC15', '#FFFFFF', 3);
        api.draw.roundRect(ctx, 14, -43 - armSwing * 0.4, 11, 16, 5.5, '#FACC15', '#FFFFFF', 3);
        api.draw.roundRect(ctx, -16, -47, 32, 26, 11, '#FACC15', '#FFFFFF', 3.8);
        // 胸前紅色閃電活力星章
        api.draw.star(ctx, 0, -34, 8, 4, 5, '#EF4444', '#FFFFFF');

        // 6. 陽光主角大頭與亮紅黃運動帽（純白貼紙粗外框）
        ctx.beginPath();
        ctx.arc(0, -62, 16, 0, Math.PI * 2);
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
        ctx.fillStyle = '#FDE68A';
        ctx.fill();

        // 鮮紅帽頂與亮黃帽簷
        ctx.beginPath();
        ctx.arc(0, -65, 16.5, Math.PI, 0);
        ctx.closePath();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
        ctx.fillStyle = '#EF4444';
        ctx.fill();
        api.draw.roundRect(ctx, -18, -68, 36, 7, 3.5, '#FACC15', '#FFFFFF', 2.5);
        api.draw.cuteFace(ctx, 0, -59, 14, 'excited');
        ctx.restore();

        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        // 晴朗藍天、地平線陽光輝光與鮮翠活力綠地（延伸 16:9 滿版）
        api.draw.bg(ctx, 'sunny', elapsed);
        drawRadialGlow(ctx, 400, horizonY, 240, 'rgba(254, 249, 195, 0.55)', 'rgba(254, 249, 195, 0)');

        const grassG = ctx.createLinearGradient(0, horizonY, 0, api.H);
        grassG.addColorStop(0, '#BBF7D0');
        grassG.addColorStop(0.35, '#4ADE80');
        grassG.addColorStop(1, '#16A34A');
        ctx.fillStyle = grassG;
        ctx.fillRect(-60, horizonY, 920, api.H - horizonY);

        // 透視三線明亮碎石道床鋪面（遠近光影透視漸層）
        const topL = project(-1.55, 0);
        const topR = project(1.55, 0);
        const botL = project(-1.55, 1.12);
        const botR = project(1.55, 1.12);

        const bedG = ctx.createLinearGradient(0, horizonY, 0, api.H);
        bedG.addColorStop(0, '#F1F5F9');
        bedG.addColorStop(0.45, '#E2E8F0');
        bedG.addColorStop(1, '#94A3B8');
        ctx.fillStyle = bedG;
        ctx.beginPath();
        ctx.moveTo(topL.x, topL.y);
        ctx.lineTo(topR.x, topR.y);
        ctx.lineTo(botR.x, botR.y);
        ctx.lineTo(botL.x, botL.y);
        ctx.closePath();
        ctx.fill();

        // 滾動溫暖原木色鐵軌枕木動畫（鮮明活潑超立體！）
        const tieOffset = (dist * 0.008) % 0.11;
        for (let z = tieOffset; z < 1.1; z += 0.11) {
          [-1, 0, 1].forEach(ln => {
            const pL = project(ln - 0.36, z);
            const pR = project(ln + 0.36, z);
            ctx.strokeStyle = '#B45309';
            ctx.lineCap = 'round';
            ctx.lineWidth = Math.max(2.5, 8.5 * pL.scale);
            ctx.beginPath();
            ctx.moveTo(pL.x, pL.y);
            ctx.lineTo(pR.x, pR.y);
            ctx.stroke();
          });
        }

        // 每條車道的亮銀色高光雙軌鐵道與兩側鮮黃護欄線
        [-1, 0, 1].forEach(ln => {
          [-0.24, 0.24].forEach(railOff => {
            const r0 = project(ln + railOff, 0);
            const r1 = project(ln + railOff, 1.12);
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(r0.x, r0.y);
            ctx.lineTo(r1.x, r1.y);
            ctx.stroke();
            // 軌道頂面亮白陽光高光線
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(r0.x, r0.y);
            ctx.lineTo(r1.x, r1.y);
            ctx.stroke();
          });
        });

        [-1.55, -0.5, 0.5, 1.55].forEach(div => {
          const p0 = project(div, 0);
          const p1 = project(div, 1.12);
          ctx.strokeStyle = Math.abs(div) > 1 ? '#FACC15' : 'rgba(255,255,255,0.85)';
          ctx.lineWidth = Math.abs(div) > 1 ? 6 : 3;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        });

        // 兩側飛逝的玩具樹與草地小花朵裝飾
        for (let i = 0; i < 5; i++) {
          const tz = ((dist * 0.004 + i * 0.22) % 1.05);
          const treeL = project(-2.15, tz);
          const treeR = project(2.15, tz);
          api.draw.emoji(ctx, '🌲', treeL.x, treeL.y - 16 * treeL.scale, 52 * treeL.scale);
          api.draw.emoji(ctx, '🌲', treeR.x, treeR.y - 16 * treeR.scale, 52 * treeR.scale);
          const flwL = project(-1.82, (tz + 0.11) % 1.05);
          const flwR = project(1.82, (tz + 0.11) % 1.05);
          api.draw.star(ctx, flwL.x, flwL.y, 7 * flwL.scale, 3.5 * flwL.scale, 5, '#FEF08A', '#F59E0B');
          api.draw.star(ctx, flwR.x, flwR.y, 7 * flwR.scale, 3.5 * flwR.scale, 5, '#FBCFE8', '#EC4899');
        }

        // 高速兩側透視速度線＆風切光流（Speed Lines & Wind Ribbons）
        ctx.save();
        const windCount = magnetTimer > 0 ? 12 : 8;
        ctx.lineCap = 'round';
        for (let wi = 0; wi < windCount; wi++) {
          const side = wi % 2 === 0 ? -1 : 1;
          const phase = ((elapsed * (1.8 + lv * 0.15) + wi * 0.27) % 1);
          const z0 = phase * 0.85;
          const z1 = Math.min(1.12, z0 + 0.22);
          const laneOff = side * (1.68 + (wi % 3) * 0.26);
          const p0 = project(laneOff, z0);
          const p1 = project(laneOff, z1);
          ctx.strokeStyle = magnetTimer > 0
            ? `rgba(216, 180, 254, ${(0.55 * (1 - phase)).toFixed(2)})`
            : `rgba(255, 255, 255, ${(0.48 * (1 - phase)).toFixed(2)})`;
          ctx.lineWidth = Math.max(1.5, 4.2 * p1.scale);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y - 24 * p0.scale);
          ctx.lineTo(p1.x, p1.y - 24 * p1.scale);
          ctx.stroke();
        }
        ctx.restore();

        // 由遠到近排序繪製跑道物件
        const pPos = project(runner.visualLane, 1.0);
        const sorted = entities.slice().sort((a, b) => a.z - b.z);
        sorted.forEach(e => {
          if (e.z < 0) return;
          const pos = project(e.lane, e.z);
          const s = pos.scale;
          if (e.type === 'arch') {
            const pL = project(-1.45, e.z);
            const pR = project(1.45, e.z);
            const archH = 155 * s;
            ctx.save();
            // 終點拱門發光彩虹光柱
            drawRadialGlow(ctx, (pL.x + pR.x) / 2, pL.y - archH * 0.5, 160 * s, 'rgba(254, 240, 138, 0.38)', 'rgba(254, 240, 138, 0)');
            ctx.strokeStyle = '#FACC15';
            ctx.lineWidth = 14 * s;
            ctx.beginPath();
            ctx.moveTo(pL.x, pL.y);
            ctx.lineTo(pL.x, pL.y - archH);
            ctx.lineTo(pR.x, pR.y - archH);
            ctx.lineTo(pR.x, pR.y);
            ctx.stroke();
            api.draw.roundRect(ctx, pL.x, pL.y - archH - 18 * s, pR.x - pL.x, 36 * s, 12 * s, '#EF4444', '#FFFFFF', 3);
            api.draw.text(ctx, '🏁 FINISH 終點拱門 🏁', (pL.x + pR.x) / 2, pL.y - archH, Math.max(12, 24 * s), '#FEF08A');
            ctx.restore();
          } else if (e.type === 'train') {
            drawToyTrain(ctx, pos.x, pos.y, s, e.color, elapsed);
          } else if (e.type === 'hurdle') {
            const w = 90 * s;
            const h = 40 * s;
            ctx.fillStyle = '#475569';
            ctx.fillRect(pos.x - w * 0.42, pos.y - h, 7 * s, h);
            ctx.fillRect(pos.x + w * 0.42 - 7 * s, pos.y - h, 7 * s, h);
            api.draw.roundRect(ctx, pos.x - w / 2, pos.y - h, w, 20 * s, 7 * s, '#EF4444', '#FFFFFF', Math.max(1.8, 3 * s));
            // 紅白相間警示斜紋
            ctx.fillStyle = '#FEF08A';
            ctx.fillRect(pos.x - w * 0.28, pos.y - h + 4 * s, w * 0.16, 12 * s);
            ctx.fillRect(pos.x + w * 0.12, pos.y - h + 4 * s, w * 0.16, 12 * s);
          } else if (e.type === 'coin') {
            const cy = pos.y - 24 * s + Math.sin(elapsed * 6 + e.z * 8) * 4;
            const cr = safeR(Math.max(5, 19 * s));
            // 磁鐵啟動時畫出紫色磁力吸附光線！
            if (magnetTimer > 0 && e.z > 0.35) {
              ctx.save();
              ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(pos.x, cy);
              ctx.lineTo(pPos.x, pPos.y - 34 + runner.jumpY);
              ctx.stroke();
              ctx.restore();
            }
            drawRadialGlow(ctx, pos.x, cy, cr * 1.7, 'rgba(254, 240, 138, 0.45)', 'rgba(250, 204, 21, 0)');
            api.draw.glossyBall(ctx, pos.x, cy, cr, '#FACC15', '#FFFFFF');
            if (cr > 9) {
              api.draw.star(ctx, pos.x, cy, cr * 0.52, cr * 0.25, 5, '#FFFBEB');
            }
          } else if (e.type === 'magnet') {
            drawRadialGlow(ctx, pos.x, pos.y - 28 * s, 36 * s, 'rgba(192, 132, 252, 0.55)', 'rgba(168, 85, 247, 0)');
            api.draw.emoji(ctx, '🧲', pos.x, pos.y - 28 * s, Math.max(16, 46 * s));
          }
        });

        // 噴射滑板星光拖尾粒子
        boostSparks.forEach(bs => {
          const a = clamp(bs.life / bs.maxLife, 0, 1);
          ctx.save();
          ctx.globalAlpha = a;
          drawStarburst(ctx, bs.x, bs.y, bs.r * (0.5 + a * 0.6), bs.rot, bs.color, 4);
          ctx.restore();
        });

        // 玩家發光噴射滑板跑酷主角
        const shadowScale = Math.max(0.45, 1 + runner.jumpY / 180);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.beginPath();
        ctx.ellipse(pPos.x, pPos.y + 5, safeR(32 * shadowScale), safeR(10 * shadowScale), 0, 0, Math.PI * 2);
        ctx.fill();

        if (magnetTimer > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(pPos.x, pPos.y - 34 + runner.jumpY, safeR(48 + Math.sin(elapsed * 12) * 5), 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.6)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pPos.x, pPos.y - 34 + runner.jumpY, safeR(58 + Math.cos(elapsed * 10) * 4), elapsed * 4, elapsed * 4 + Math.PI * 1.3);
          ctx.stroke();
          ctx.restore();
        }

        const blinkHide = invulnTimer > 0 && Math.floor(elapsed * 16) % 2 === 0;
        if (!blinkHide) {
          const tilt = (runner.lane - runner.visualLane) * 0.22;
          drawHeroRunner(ctx, pPos.x, pPos.y, runner.jumpY, tilt, elapsed);
        }

        // 吃金幣／跨欄／磁鐵吸收光圈
        coinFlashes.forEach(cf => {
          const a = clamp(cf.life / Math.max(0.05, cf.maxLife), 0, 1);
          ctx.save();
          ctx.globalAlpha = a * 0.9;
          ctx.strokeStyle = cf.color;
          ctx.lineWidth = Math.max(1.5, 4 * a);
          ctx.beginPath();
          ctx.arc(cf.x, cf.y, safeR(cf.r), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 上方終點進度條與愛心護盾顯示
        api.draw.roundRect(ctx, 210, 14, 380, 34, 17, 'rgba(15,23,42,0.82)', '#FFFFFF', 2.5);
        const pct = clamp(dist / goalDist, 0, 1);
        if (pct > 0.02) {
          api.draw.roundRect(ctx, 214, 18, Math.max(18, 372 * pct), 26, 13, '#22C55E');
        }
        api.draw.text(ctx, `🏁 終點距離 ${Math.floor(pct * 100)}%`, 400, 31, 17, '#FFFFFF');

        // 左上角手繪立體愛心生命與磁鐵倒數（零方塊字元風險）
        api.draw.roundRect(ctx, 18, 14, 152, 40, 20, 'rgba(255,255,255,0.94)', '#F43F5E', 3);
        for (let hi = 0; hi < 3; hi++) {
          drawHeartBadge(ctx, 56 + hi * 38, 35, 24, hi < hearts);
        }

        if (magnetTimer > 0) {
          api.draw.pillButton(ctx, 612, 14, 168, 38, `🧲 磁鐵 ${magnetTimer.toFixed(1)}s`, '#9333EA', '#FFFFFF', false);
        }
      });
    }
  });

  // ===========================================================================
  // 089 旋轉西瓜插竹籤
  // ===========================================================================
  registerGame({
    id: 'g089',
    num: 89,
    title: '旋轉西瓜插竹籤',
    category: 'arcade',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'Knife Hit 爆款',
    icon: '🍉',
    bgmTrack: 3,
    rulesText: '點擊畫面把下方水果叉子射入旋轉大西瓜／甜橙邊緣！小心別撞到已經插在上面的叉子，插完爆開噴汁過關！',
    setup(api) {
      const lv = api.level;
      const isOrange = lv % 2 === 0;
      const fruitName = isOrange ? '香甜大柳橙' : '多汁大西瓜';
      const totalForks = 6 + lv;
      let remainingForks = totalForks;
      let score = 0;
      let lives = 3;
      let hitBounce = 0;
      let exploding = false;
      let explodeTimer = 0;
      let ended = false;
      let currentRotSpd = 1.65;

      const wheel = {
        cx: 400,
        cy: 196,
        r: 84,
        angle: 0
      };

      // 高關卡預插 1~3 支初始竹籤增加挑戰性
      const stuckAngles = [];
      const presetCount = lv <= 2 ? 0 : Math.min(3, Math.floor((lv - 1) / 3));
      for (let i = 0; i < presetCount; i++) {
        stuckAngles.push((i * Math.PI * 2) / presetCount);
      }

      // 附著在西瓜邊緣的加分小草莓
      let bonusBerry = lv >= 2 ? { relAngle: Math.PI * 0.5, alive: true } : null;

      let flyingFork = null; // { x, y, trail }
      const bouncedForks = [];
      const fruitChunks = [];
      const juiceDrops = [];
      const sliceWaves = [];
      const slashBeams = [];

      function emitJuiceSplash(x, y, count, power) {
        const cols = isOrange
          ? ['#F97316', '#FB923C', '#FACC15', '#FED7AA']
          : ['#EF4444', '#F87171', '#FCA5A5', '#FEF08A'];
        for (let i = 0; i < count; i++) {
          const ang = Math.PI * 0.1 + Math.random() * Math.PI * 0.8 + (power > 1.3 ? Math.random() * Math.PI * 2 : 0);
          const spd = (95 + Math.random() * 195) * (power || 1);
          juiceDrops.push({
            x: x + (Math.random() - 0.5) * 18,
            y: y + (Math.random() - 0.5) * 12,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - (power > 1.3 ? 120 : 40),
            r: 3 + Math.random() * 5.2,
            color: cols[i % cols.length],
            bead: i % 3 === 0,
            life: 0.42 + Math.random() * 0.36,
            maxLife: 0.78
          });
        }
      }

      api.setScore(`剩餘 ${remainingForks} 支`, `得分 ${score}`);
      api.setPrompt(`看準空隙點一下畫面，把全部 ${totalForks} 支水果叉射進${fruitName}裡！`, true);
      setAudioIntensity(0.4);
      if (typeof api.onCleanup === 'function') {
        api.onCleanup(() => setAudioIntensity(0.25));
      }

      function shootFork() {
        if (ended || exploding || flyingFork || remainingForks <= 0) return;
        flyingFork = { x: wheel.cx, y: 422, trail: [] };
        api.sfx('jump');
      }

      api.onPointerDown(() => shootFork());
      api.onKeyDown((key) => {
        if (key === ' ' || key === 'ArrowUp' || key === 'Enter') shootFork();
      });

      function normalizeRad(a) {
        let r = a % (Math.PI * 2);
        if (r < 0) r += Math.PI * 2;
        return r;
      }

      function shortestAngleDiff(a, b) {
        const d = Math.abs(normalizeRad(a) - normalizeRad(b));
        return Math.min(d, Math.PI * 2 - d);
      }

      function triggerFruitExplosion() {
        exploding = true;
        explodeTimer = 0.96;
        safeHitstop(api, 0.062);
        safeFlash(api, '#FEF08A', 0.35);
        safeShake(api, 6.5);
        setAudioIntensity(1.0);
        api.sfx('boom');
        api.sfx('splash');
        api.particles(
          wheel.cx,
          wheel.cy,
          isOrange ? ['#F97316', '#FACC15', '#FED7AA', '#FFFFFF'] : ['#EF4444', '#22C55E', '#FCA5A5', '#FFFFFF'],
          56
        );
        emitJuiceSplash(wheel.cx, wheel.cy, 34, 1.7);
        sliceWaves.push({ x: wheel.cx, y: wheel.cy, r: 16, maxR: 185, color: '#FEF08A', life: 0.55, maxLife: 0.55 });
        sliceWaves.push({ x: wheel.cx, y: wheel.cy, r: 10, maxR: 135, color: isOrange ? '#FB923C' : '#F87171', life: 0.42, maxLife: 0.42 });
        // 切爆十字光刃特效
        for (let si = 0; si < 4; si++) {
          slashBeams.push({
            ang: (si * Math.PI) / 4 + 0.25,
            len: 215,
            life: 0.45,
            maxLife: 0.45
          });
        }
        api.popupText(wheel.cx, wheel.cy, `💥 ${fruitName}爆開噴汁啦！！`, isOrange ? '#EA580C' : '#DC2626');
        api.speak(`太神準啦！${fruitName}切開請大家吃囉！`, { rate: 1.08 });

        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI * 2) / 8 + Math.random() * 0.3;
          const spd = 210 + Math.random() * 140;
          fruitChunks.push({
            x: wheel.cx + Math.cos(ang) * 28,
            y: wheel.cy + Math.sin(ang) * 28,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 90,
            rot: ang,
            vrot: (Math.random() - 0.5) * 9
          });
        }
      }

      api.onUpdate((dt, elapsed) => {
        if (ended) return;
        if (hitBounce > 0) hitBounce = Math.max(0, hitBounce - dt * 5.8);

        // 更新果汁水珠、衝擊弧波與切爆光刃
        for (let i = juiceDrops.length - 1; i >= 0; i--) {
          const jd = juiceDrops[i];
          jd.x += jd.vx * dt;
          jd.y += jd.vy * dt;
          jd.vy += 460 * dt;
          jd.life -= dt;
          if (jd.life <= 0) juiceDrops.splice(i, 1);
        }
        for (let i = sliceWaves.length - 1; i >= 0; i--) {
          const sw = sliceWaves[i];
          sw.life -= dt;
          const prog = 1 - clamp(sw.life / Math.max(0.05, sw.maxLife), 0, 1);
          sw.r = 12 + (sw.maxR - 12) * prog;
          if (sw.life <= 0) sliceWaves.splice(i, 1);
        }
        for (let i = slashBeams.length - 1; i >= 0; i--) {
          slashBeams[i].life -= dt;
          if (slashBeams[i].life <= 0) slashBeams.splice(i, 1);
        }

        // 隨關卡變速正反旋轉曲線
        let rotSpd = 1.65 + lv * 0.14;
        if (lv >= 3 && lv <= 6) {
          rotSpd *= 0.65 + 0.75 * Math.sin(elapsed * 1.6);
        } else if (lv >= 7) {
          rotSpd *= Math.sin(elapsed * (1.2 + lv * 0.08)) * 1.45;
        }
        currentRotSpd = rotSpd;
        if (!exploding) {
          wheel.angle += rotSpd * dt;
        }

        // 飛行中的水果叉判定
        if (flyingFork) {
          flyingFork.trail.push({ x: flyingFork.x, y: flyingFork.y });
          if (flyingFork.trail.length > 6) flyingFork.trail.shift();
          flyingFork.y -= 1350 * dt;
          if (flyingFork.y <= wheel.cy + wheel.r + 16) {
            // 正下方為 Math.PI / 2，轉為相對圓盤角度
            const hitRelAngle = normalizeRad(Math.PI / 2 - wheel.angle);

            // 是否切中邊緣加分小草莓
            if (bonusBerry && bonusBerry.alive && shortestAngleDiff(hitRelAngle, bonusBerry.relAngle) < 0.28) {
              bonusBerry.alive = false;
              score += 30;
              safeFlash(api, '#FBCFE8', 0.22);
              sliceWaves.push({ x: wheel.cx, y: wheel.cy + wheel.r, r: 8, maxR: 72, color: '#FB7185', life: 0.32, maxLife: 0.32 });
              api.sfx('coin');
              api.particles(wheel.cx, wheel.cy + wheel.r, ['#FB7185', '#FEF08A', '#FFFFFF'], 24);
              api.popupText(wheel.cx + 75, wheel.cy + wheel.r, '🍓 射中草莓 +30！', '#E11D48');
            }

            // 檢查是否撞到已插在上面的叉子
            const minSafeRad = 0.20;
            const collided = stuckAngles.some(sa => shortestAngleDiff(hitRelAngle, sa) < minSafeRad);

            if (collided) {
              // 彈飛叉子＋金屬撞擊火花
              lives--;
              bouncedForks.push({
                x: flyingFork.x,
                y: flyingFork.y,
                vx: (Math.random() > 0.5 ? 1 : -1) * 210,
                vy: 120,
                rot: 0,
                vrot: 14,
                life: 0.9
              });
              flyingFork = null;
              safeHitstop(api, 0.032);
              safeFlash(api, '#E2E8F0', 0.2);
              safeShake(api, 4.6);
              sliceWaves.push({ x: wheel.cx, y: wheel.cy + wheel.r + 14, r: 6, maxR: 64, color: '#FFFFFF', life: 0.26, maxLife: 0.26 });
              api.sfx('wrong');
              api.particles(wheel.cx, wheel.cy + wheel.r + 18, ['#FFFFFF', '#94A3B8', '#FACC15'], 18);
              api.popupText(wheel.cx, wheel.cy + wheel.r + 48, '撞到叉子彈飛囉！瞄準空隙！', '#E11D48');

              if (lives <= 0) {
                ended = true;
                api.setTimeout(() => {
                  api.loseLevel('差一點點！看準旋轉空隙再射出水果叉吧！');
                }, 480);
              } else {
                api.speak('小心別撞到上面的叉子喔，再試一支！');
              }
            } else {
              // 成功插入西瓜！爆出果汁水珠＋衝擊微震頓幀爽感
              stuckAngles.push(hitRelAngle);
              remainingForks--;
              score += 20;
              hitBounce = 1.0;
              flyingFork = null;
              emitJuiceSplash(wheel.cx, wheel.cy + wheel.r, 15, 1.0);
              sliceWaves.push({
                x: wheel.cx,
                y: wheel.cy + wheel.r,
                r: 8,
                maxR: 62,
                color: isOrange ? '#FACC15' : '#FCA5A5',
                life: 0.28,
                maxLife: 0.28
              });
              safeHitstop(api, 0.024);
              safeShake(api, 3.2);
              safeFlash(api, isOrange ? '#FED7AA' : '#FECACA', 0.14);
              setAudioIntensity(clamp(0.4 + ((totalForks - remainingForks) / Math.max(1, totalForks)) * 0.55, 0.4, 0.95));
              api.sfx('slice');
              api.particles(
                wheel.cx,
                wheel.cy + wheel.r,
                isOrange ? ['#FB923C', '#FEF08A', '#FFFFFF'] : ['#EF4444', '#86EFAC', '#FFFFFF'],
                18
              );
              api.setScore(`剩餘 ${remainingForks} 支`, `得分 ${score}`);

              if (remainingForks <= 0) {
                score += 60;
                api.setScore('全部插完！', `得分 ${score}`);
                triggerFruitExplosion();
              }
            }
          }
        }

        for (let i = bouncedForks.length - 1; i >= 0; i--) {
          const bf = bouncedForks[i];
          bf.x += bf.vx * dt;
          bf.y += bf.vy * dt;
          bf.vy += 820 * dt;
          bf.rot += bf.vrot * dt;
          bf.life -= dt;
          if (bf.life <= 0) bouncedForks.splice(i, 1);
        }

        if (exploding) {
          fruitChunks.forEach(ch => {
            ch.x += ch.vx * dt;
            ch.y += ch.vy * dt;
            ch.vy += 580 * dt;
            ch.rot += ch.vrot * dt;
          });
          explodeTimer -= dt;
          if (explodeTimer <= 0 && !ended) {
            ended = true;
            api.winLevel(3, score, `飛刀小神射手！成功切開${fruitName}！`);
          }
        }
      });

      // 繪製一支可愛彩色握柄水果叉／竹籤（金屬高光尖端朝上）
      function drawFruitFork(ctx, x, y, rot, handleColor) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot || 0);
        // 銀色金屬叉身與高光尖端
        const bladeG = ctx.createLinearGradient(-4, -44, 4, 2);
        bladeG.addColorStop(0, '#FFFFFF');
        bladeG.addColorStop(0.55, '#E2E8F0');
        bladeG.addColorStop(1, '#94A3B8');
        ctx.fillStyle = bladeG;
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-4, -34);
        ctx.lineTo(0, -45);
        ctx.lineTo(4, -34);
        ctx.lineTo(4, 2);
        ctx.lineTo(-4, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 糖果色立體握柄
        api.draw.roundRect(ctx, -8, 0, 16, 30, 7, handleColor || '#EC4899', '#FFFFFF', 2);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(-4, 5, 3, 18);
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'wood', elapsed);
        // 中央水果舞台聚焦柔光
        drawRadialGlow(
          ctx,
          wheel.cx,
          wheel.cy,
          175,
          isOrange ? 'rgba(254, 215, 170, 0.52)' : 'rgba(254, 202, 202, 0.45)',
          'rgba(255, 255, 255, 0)'
        );

        // 左側待射叉子圖示列（手繪迷你彩色水果叉）
        api.draw.roundRect(ctx, 26, 60, 138, 375, 22, 'rgba(255,255,255,0.94)', '#F59E0B', 3);
        api.draw.text(ctx, '🍴 剩餘叉子', 95, 92, 19, '#92400E');
        const forkCols = ['#EC4899', '#3B82F6', '#10B981', '#A855F7', '#F59E0B'];
        for (let i = 0; i < totalForks; i++) {
          const row = Math.floor(i / 2);
          const col = i % 2;
          const ix = 68 + col * 54;
          const iy = 138 + row * 36;
          const used = i >= remainingForks;
          ctx.save();
          ctx.globalAlpha = used ? 0.18 : 1;
          ctx.translate(ix, iy);
          ctx.scale(0.46, 0.46);
          drawFruitFork(ctx, 0, 10, 0, forkCols[i % forkCols.length]);
          ctx.restore();
        }

        // 右上角手繪立體愛心容錯顯示（零方塊字元風險）
        api.draw.roundRect(ctx, 624, 22, 152, 46, 22, 'rgba(255,255,255,0.94)', '#F43F5E', 3);
        for (let li = 0; li < 3; li++) {
          ctx.save();
          ctx.translate(662 + li * 38, 45);
          ctx.beginPath();
          ctx.moveTo(0, 8);
          ctx.bezierCurveTo(-13, -1, -12, -11, 0, -4);
          ctx.bezierCurveTo(12, -11, 13, -1, 0, 8);
          ctx.closePath();
          ctx.fillStyle = li < lives ? '#EF4444' : 'rgba(203,213,225,0.55)';
          ctx.fill();
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = li < lives ? '#FFFFFF' : '#94A3B8';
          ctx.stroke();
          ctx.restore();
        }

        const cy = wheel.cy - hitBounce * 10;

        if (!exploding) {
          // 中心水果動態旋轉能量光環（流光方向跟隨實際轉向！）
          ctx.save();
          ctx.translate(wheel.cx, cy);
          ctx.rotate(wheel.angle * 1.15);
          const auraCol = currentRotSpd >= 0
            ? (isOrange ? 'rgba(249, 115, 22, 0.48)' : 'rgba(34, 197, 94, 0.48)')
            : 'rgba(168, 85, 247, 0.55)';
          ctx.strokeStyle = auraCol;
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          for (let ri = 0; ri < 3; ri++) {
            const a0 = (ri * Math.PI * 2) / 3;
            ctx.beginPath();
            ctx.arc(0, 0, safeR(wheel.r + 14 + hitBounce * 6), a0, a0 + 1.1);
            ctx.stroke();
          }
          ctx.restore();

          // 先畫已插在圓盤邊緣隨之旋轉的水果叉子
          stuckAngles.forEach((sa, idx) => {
            const worldAng = sa + wheel.angle;
            const fx = wheel.cx + Math.cos(worldAng) * (wheel.r + 16);
            const fy = cy + Math.sin(worldAng) * (wheel.r + 16);
            const colors = ['#EC4899', '#3B82F6', '#10B981', '#A855F7', '#F59E0B'];
            drawFruitFork(ctx, fx, fy, worldAng - Math.PI / 2, colors[idx % colors.length]);
          });

          // 邊緣加分小草莓（附呼吸金光）
          if (bonusBerry && bonusBerry.alive) {
            const ba = bonusBerry.relAngle + wheel.angle;
            const bx = wheel.cx + Math.cos(ba) * (wheel.r + 18);
            const by = cy + Math.sin(ba) * (wheel.r + 18);
            drawRadialGlow(ctx, bx, by, 24, 'rgba(251, 113, 133, 0.55)', 'rgba(251, 113, 133, 0)');
            api.draw.emoji(ctx, '🍓', bx, by, 36, ba + Math.PI / 2);
          }

          // 繪製中央超多汁旋轉大西瓜／甜柳橙橫切面（含果凍回彈與水嫩果肉光澤）
          ctx.save();
          ctx.translate(wheel.cx, cy);
          const squashX = 1 + hitBounce * 0.08;
          const squashY = 1 - hitBounce * 0.08;
          ctx.scale(squashX, squashY);
          ctx.rotate(wheel.angle);

          // 底部立體陰影
          ctx.beginPath();
          ctx.arc(0, 7, safeR(wheel.r + 4), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fill();

          if (isOrange) {
            // 金黃甜橙切片（多層果肉立體光澤漸層）
            ctx.beginPath();
            ctx.arc(0, 0, safeR(wheel.r), 0, Math.PI * 2);
            ctx.fillStyle = '#EA580C';
            ctx.fill();
            ctx.beginPath();
            ctx.arc(0, 0, safeR(wheel.r - 9), 0, Math.PI * 2);
            ctx.fillStyle = '#FEF3C7';
            ctx.fill();
            const fleshG = ctx.createRadialGradient(-12, -12, 8, 0, 0, safeR(wheel.r - 15));
            fleshG.addColorStop(0, '#FDE047');
            fleshG.addColorStop(0.55, '#FB923C');
            fleshG.addColorStop(1, '#EA580C');
            ctx.beginPath();
            ctx.arc(0, 0, safeR(wheel.r - 15), 0, Math.PI * 2);
            ctx.fillStyle = fleshG;
            ctx.fill();
            // 果瓣白線
            ctx.strokeStyle = '#FEF3C7';
            ctx.lineWidth = 4;
            for (let s = 0; s < 8; s++) {
              const a = (s * Math.PI) / 4;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.lineTo(Math.cos(a) * (wheel.r - 14), Math.sin(a) * (wheel.r - 14));
              ctx.stroke();
            }
          } else {
            // 翠綠條紋外皮＋多汁鮮紅大西瓜橫切面
            ctx.beginPath();
            ctx.arc(0, 0, safeR(wheel.r), 0, Math.PI * 2);
            ctx.fillStyle = '#15803D';
            ctx.fill();
            // 翠綠外皮深淺斑紋
            ctx.strokeStyle = '#166534';
            ctx.lineWidth = 5;
            for (let st = 0; st < 12; st++) {
              const sa = (st * Math.PI * 2) / 12;
              ctx.beginPath();
              ctx.arc(0, 0, safeR(wheel.r - 3), sa, sa + 0.22);
              ctx.stroke();
            }
            ctx.beginPath();
            ctx.arc(0, 0, safeR(wheel.r - 9), 0, Math.PI * 2);
            ctx.fillStyle = '#DCFCE7';
            ctx.fill();
            const wmG = ctx.createRadialGradient(-14, -14, 10, 0, 0, safeR(wheel.r - 15));
            wmG.addColorStop(0, '#FCA5A5');
            wmG.addColorStop(0.45, '#EF4444');
            wmG.addColorStop(1, '#B91C1C');
            ctx.beginPath();
            ctx.arc(0, 0, safeR(wheel.r - 15), 0, Math.PI * 2);
            ctx.fillStyle = wmG;
            ctx.fill();
            // 西瓜光亮黑籽環繞
            for (let s = 0; s < 10; s++) {
              const a = (s * Math.PI * 2) / 10;
              ctx.fillStyle = '#1E293B';
              ctx.beginPath();
              ctx.ellipse(Math.cos(a) * 44, Math.sin(a) * 44, 5.2, 3, a, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = 'rgba(255,255,255,0.5)';
              ctx.beginPath();
              ctx.arc(Math.cos(a) * 44 - 1, Math.sin(a) * 44 - 1, 1.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // 果肉晶瑩弧形水潤高光（讓西瓜與柳橙水嫩欲滴！）
          ctx.rotate(-wheel.angle);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, safeR(wheel.r - 24), -2.55, -1.45);
          ctx.stroke();

          // 水果中心可愛調皮表情
          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, Math.PI * 2);
          ctx.fillStyle = isOrange ? 'rgba(255,251,235,0.88)' : 'rgba(254,226,226,0.82)';
          ctx.fill();
          api.draw.cuteFace(ctx, 0, 1, 20, hitBounce > 0.2 ? 'surprised' : 'happy');
          ctx.restore();
        } else {
          // 過關切爆十字光刃特效
          slashBeams.forEach(sb => {
            const a = clamp(sb.life / sb.maxLife, 0, 1);
            ctx.save();
            ctx.translate(wheel.cx, wheel.cy);
            ctx.rotate(sb.ang);
            ctx.globalAlpha = a;
            const lg = ctx.createLinearGradient(-sb.len, 0, sb.len, 0);
            lg.addColorStop(0, 'rgba(255,255,255,0)');
            lg.addColorStop(0.5, '#FEF08A');
            lg.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = lg;
            ctx.beginPath();
            ctx.ellipse(0, 0, safeR(sb.len), safeR(10 * a), 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          });

          // 爆開噴飛的水果切片塊
          fruitChunks.forEach(ch => {
            api.draw.emoji(ctx, isOrange ? '🍊' : '🍉', ch.x, ch.y, 58, ch.rot);
          });
        }

        // 插中衝擊弧波
        sliceWaves.forEach(sw => {
          const a = clamp(sw.life / Math.max(0.05, sw.maxLife), 0, 1);
          ctx.save();
          ctx.globalAlpha = a * 0.9;
          ctx.strokeStyle = sw.color;
          ctx.lineWidth = Math.max(1.5, 4.5 * a);
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, safeR(sw.r), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 多層飛濺果汁粒子＋晶瑩反光水珠
        juiceDrops.forEach(jd => {
          const a = clamp(jd.life / jd.maxLife, 0, 1);
          const jr = safeR(jd.r * (0.45 + a * 0.65));
          ctx.save();
          ctx.globalAlpha = a * 0.92;
          ctx.fillStyle = jd.bead ? 'rgba(255,255,255,0.85)' : jd.color;
          ctx.beginPath();
          ctx.arc(jd.x, jd.y, jr, 0, Math.PI * 2);
          ctx.fill();
          if (!jd.bead && jr > 2.5) {
            ctx.fillStyle = 'rgba(255,255,255,0.65)';
            ctx.beginPath();
            ctx.arc(jd.x - jr * 0.3, jd.y - jr * 0.3, safeR(jr * 0.32), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });

        // 下方待發射的水果叉子
        if (!exploding && !flyingFork && remainingForks > 0) {
          drawFruitFork(ctx, wheel.cx, 422 + Math.sin(elapsed * 6) * 3, 0, '#EC4899');
          api.draw.text(ctx, '👆 點擊畫面射出叉子！', wheel.cx, 476, 18, '#78350F');
        }

        // 飛行中的破風流光尾跡＋水果叉
        if (flyingFork) {
          flyingFork.trail.forEach((pt, idx) => {
            const ratio = (idx + 1) / flyingFork.trail.length;
            ctx.save();
            ctx.globalAlpha = ratio * 0.45;
            ctx.fillStyle = '#FEF08A';
            ctx.fillRect(pt.x - 4 * ratio, pt.y - 25, 8 * ratio, 48);
            ctx.restore();
          });
          drawFruitFork(ctx, flyingFork.x, flyingFork.y, 0, '#EC4899');
        }

        bouncedForks.forEach(bf => {
          drawFruitFork(ctx, bf.x, bf.y, bf.rot, '#94A3B8');
        });
      });
    }
  });

  // ===========================================================================
  // 090 流星雨接星星小籃
  // ===========================================================================
  registerGame({
    id: 'g090',
    num: 90,
    title: '流星雨接星星小籃',
    category: 'arcade',
    ages: ['3-6', '7-8', '9-10'],
    ageLabel: '幼稚園～中年級',
    sourceTag: '反應入門首選',
    icon: '🌠',
    bgmTrack: 4,
    rulesText: '用滑鼠或左右方向鍵移動月亮竹籃，接住金色小星星（+1）與彩虹大彗星（+3），閃開調皮閃電烏雲喔！',
    setup(api) {
      const lv = api.level;
      const goalStars = 12 + lv * 4;
      let starsCollected = 0;
      let score = 0;
      let won = false;

      api.enableDPad('lr');

      const basket = {
        x: 400,
        prevX: 400,
        y: 428,
        w: 118,
        h: 54,
        stunTimer: 0,
        catchBounce: 0,
        tilt: 0
      };

      const drops = []; // { x, y, vy, vx, type: 'star'|'comet'|'cloud', rot, trail }
      const catchWaves = [];
      const stardust = [];
      let auroraBoost = 0;
      let spawnTimer = 0.25;

      api.setScore(`⭐ ${starsCollected} / ${goalStars}`, `得分 ${score}`);
      api.setPrompt(`移動月亮竹籃接滿 ${goalStars} 顆星星！彩虹大彗星一次加 3 顆，閃開閃電烏雲喔！`, true);
      setAudioIntensity(0.32);
      if (typeof api.onCleanup === 'function') {
        api.onCleanup(() => setAudioIntensity(0.25));
      }

      function spawnDrop(customY, forceStar) {
        const roll = Math.random();
        const cloudChance = lv === 1 ? 0.14 : Math.min(0.32, 0.14 + lv * 0.02);
        const cometChance = 0.18;

        let type = 'star';
        if (forceStar) {
          type = Math.random() < 0.28 ? 'comet' : 'star';
        } else if (roll < cloudChance) {
          type = 'cloud';
        } else if (roll < cloudChance + cometChance) {
          type = 'comet';
        }

        drops.push({
          x: 85 + Math.random() * (api.W - 170),
          y: customY !== undefined ? customY : -36,
          vx: type === 'comet' ? (Math.random() - 0.5) * 90 : (Math.random() - 0.5) * 28,
          vy: (type === 'comet' ? 175 : 132) + lv * 14 + Math.random() * 40,
          type,
          rot: 0,
          trail: []
        });
      }

      // 開場立即預撒 3 顆不同高度的閃亮星星，一進關卡就有流星雨可接不空場！
      spawnDrop(225, true);
      spawnDrop(140, true);
      spawnDrop(55, true);

      api.onPointerMove((px) => {
        if (basket.stunTimer <= 0) {
          basket.x = clamp(px, basket.w / 2 + 16, api.W - basket.w / 2 - 16);
        } else {
          // 眩暈時跟隨較慢，不會完全卡死讓幼兒困惑
          basket.x += (px - basket.x) * 0.08;
          basket.x = clamp(basket.x, basket.w / 2 + 16, api.W - basket.w / 2 - 16);
        }
      });

      api.onPointerDown((px) => {
        if (basket.stunTimer <= 0) {
          basket.x = clamp(px, basket.w / 2 + 16, api.W - basket.w / 2 - 16);
        }
      });

      api.onUpdate((dt) => {
        if (won) return;

        if (basket.stunTimer > 0) basket.stunTimer = Math.max(0, basket.stunTimer - dt);
        if (basket.catchBounce > 0) basket.catchBounce = Math.max(0, basket.catchBounce - dt * 4.5);
        if (auroraBoost > 0) auroraBoost = Math.max(0, auroraBoost - dt * 0.9);

        const keySpd = basket.stunTimer > 0 ? 150 : 380;
        if (api.keys.ArrowLeft || api.keys.a) {
          basket.x = clamp(basket.x - keySpd * dt, basket.w / 2 + 16, api.W - basket.w / 2 - 16);
        }
        if (api.keys.ArrowRight || api.keys.d) {
          basket.x = clamp(basket.x + keySpd * dt, basket.w / 2 + 16, api.W - basket.w / 2 - 16);
        }

        // 依竹籃水平速度產生可愛微傾斜與星塵光尾跡
        const bvx = (basket.x - basket.prevX) / Math.max(0.008, dt);
        basket.prevX = basket.x;
        const targetTilt = clamp(bvx * 0.00035, -0.16, 0.16);
        basket.tilt += (targetTilt - basket.tilt) * Math.min(1, 14 * dt);
        if (Math.abs(bvx) > 90 && Math.random() < 0.55) {
          stardust.push({
            x: basket.x + (Math.random() - 0.5) * 44,
            y: basket.y + 16 + (Math.random() - 0.5) * 10,
            vx: -bvx * 0.08 + (Math.random() - 0.5) * 24,
            vy: -15 - Math.random() * 25,
            r: 3 + Math.random() * 3.5,
            color: basket.stunTimer > 0 ? '#C084FC' : '#FEF08A',
            life: 0.36 + Math.random() * 0.24,
            maxLife: 0.6
          });
        }

        for (let i = stardust.length - 1; i >= 0; i--) {
          const sd = stardust[i];
          sd.x += sd.vx * dt;
          sd.y += sd.vy * dt;
          sd.life -= dt;
          if (sd.life <= 0) stardust.splice(i, 1);
        }
        for (let i = catchWaves.length - 1; i >= 0; i--) {
          const cw = catchWaves[i];
          cw.life -= dt;
          const prog = 1 - clamp(cw.life / Math.max(0.05, cw.maxLife), 0, 1);
          cw.r = 14 + (cw.maxR - 14) * prog;
          if (cw.life <= 0) catchWaves.splice(i, 1);
        }

        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnDrop();
          spawnTimer = Math.max(0.32, 0.72 - lv * 0.035);
        }

        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.rot += (d.type === 'cloud' ? 0 : 2.6) * dt;

          if (d.x < 45 || d.x > api.W - 45) d.vx *= -1;

          if (d.type === 'comet' || d.type === 'star') {
            d.trail.push({ x: d.x, y: d.y });
            const maxLen = d.type === 'comet' ? 16 : 6;
            if (d.trail.length > maxLen) d.trail.shift();
          }

          // 月亮竹籃接取判定
          const hitX = Math.abs(d.x - basket.x) <= basket.w * 0.52;
          const hitY = d.y >= basket.y - 28 && d.y <= basket.y + 24;

          if (hitX && hitY) {
            drops.splice(i, 1);
            if (d.type === 'cloud') {
              basket.stunTimer = 0.85;
              basket.catchBounce = 0.8;
              starsCollected = Math.max(0, starsCollected - 2);
              score = Math.max(0, score - 10);
              catchWaves.push({ x: basket.x, y: basket.y - 10, r: 14, maxR: 86, color: '#C084FC', life: 0.36, maxLife: 0.36 });
              safeHitstop(api, 0.025);
              safeFlash(api, '#C084FC', 0.22);
              safeShake(api, 4.5);
              setAudioIntensity(0.28);
              api.sfx('wrong');
              api.particles(basket.x, basket.y - 20, ['#94A3B8', '#A855F7', '#FACC15'], 20);
              api.popupText(basket.x, basket.y - 52, '⛈️ 麻麻眩暈 -2顆星！', '#C084FC');
              api.speak('哎呀！被調皮閃電烏雲電了一下，快閃開烏雲喔！');
            } else if (d.type === 'comet') {
              starsCollected += 3;
              score += 30;
              basket.catchBounce = 1.0;
              auroraBoost = 1.0;
              catchWaves.push({ x: basket.x, y: basket.y - 14, r: 14, maxR: 122, color: '#FACC15', life: 0.45, maxLife: 0.45 });
              catchWaves.push({ x: basket.x, y: basket.y - 14, r: 10, maxR: 88, color: '#38BDF8', life: 0.34, maxLife: 0.34 });
              safeHitstop(api, 0.032);
              safeFlash(api, '#FEF08A', 0.24);
              safeShake(api, 3.8);
              setAudioIntensity(clamp(0.45 + (starsCollected / Math.max(1, goalStars)) * 0.55, 0.45, 1));
              api.sfx('magic');
              api.particles(basket.x, basket.y - 20, ['#F43F5E', '#FACC15', '#4ADE80', '#38BDF8', '#A855F7', '#FFFFFF'], 36);
              api.popupText(basket.x, basket.y - 55, '🌟 彩虹大彗星 +3 顆星！', '#FACC15');
              api.speak('哇！接到彩虹大彗星，加三顆星！', { rate: 1.08 });
            } else {
              starsCollected += 1;
              score += 10;
              basket.catchBounce = 0.65;
              catchWaves.push({ x: basket.x, y: basket.y - 14, r: 12, maxR: 62, color: '#FEF08A', life: 0.28, maxLife: 0.28 });
              setAudioIntensity(clamp(0.32 + (starsCollected / Math.max(1, goalStars)) * 0.55, 0.32, 0.9));
              api.sfx('star');
              api.particles(basket.x, basket.y - 18, ['#FACC15', '#FEF08A', '#FFFFFF'], 16);
              api.popupText(basket.x, basket.y - 46, '⭐ +1', '#FDE047');
            }

            api.setScore(`⭐ ${starsCollected} / ${goalStars}`, `得分 ${score}`);
            if (starsCollected >= goalStars && !won) {
              won = true;
              auroraBoost = 1.0;
              safeHitstop(api, 0.045);
              safeFlash(api, '#FEF08A', 0.32);
              safeShake(api, 4.5);
              api.setTimeout(() => {
                api.winLevel(3, score, `摘星小仙子！滿滿一整籃共 ${starsCollected} 顆閃亮星星！`);
              }, 420);
              return;
            }
            continue;
          }

          if (d.y > api.H + 50) {
            drops.splice(i, 1);
          }
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'space', elapsed);

        // 夢幻流動極光幕光（接到彩虹彗星時更加絢爛！）
        ctx.save();
        const aurAlpha = 0.2 + auroraBoost * 0.22;
        const aurG = ctx.createLinearGradient(-40, 50, 840, 210);
        aurG.addColorStop(0, `rgba(52, 211, 153, ${aurAlpha.toFixed(2)})`);
        aurG.addColorStop(0.4, `rgba(56, 189, 248, ${(aurAlpha * 1.1).toFixed(2)})`);
        aurG.addColorStop(0.75, `rgba(168, 85, 247, ${aurAlpha.toFixed(2)})`);
        aurG.addColorStop(1, `rgba(244, 114, 182, ${(aurAlpha * 0.85).toFixed(2)})`);
        ctx.strokeStyle = aurG;
        ctx.lineWidth = 42 + auroraBoost * 18;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let ax = -60; ax <= 860; ax += 55) {
          const ay = 135 + Math.sin(elapsed * 1.2 + ax * 0.008) * 32 + Math.cos(elapsed * 0.7 + ax * 0.015) * 14;
          if (ax === -60) ctx.moveTo(ax, ay);
          else ctx.lineTo(ax, ay);
        }
        ctx.stroke();
        ctx.restore();

        // 夢幻夜空大彎月（多層柔光月暈）與遠方童話山丘剪影
        ctx.save();
        drawRadialGlow(ctx, 705, 76, 86 + Math.sin(elapsed * 2) * 5, 'rgba(254, 240, 138, 0.36)', 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(705, 76, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(720, 68, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const hillG = ctx.createLinearGradient(0, 420, 0, api.H);
        hillG.addColorStop(0, '#312E81');
        hillG.addColorStop(1, '#1E1B4B');
        ctx.fillStyle = hillG;
        ctx.beginPath();
        ctx.ellipse(210, api.H + 10, 290, 68, 0, Math.PI, 0);
        ctx.ellipse(610, api.H + 15, 320, 76, 0, Math.PI, 0);
        ctx.fill();

        // 上方圖例提示條
        api.draw.roundRect(ctx, 215, 14, 370, 38, 19, 'rgba(30, 27, 75, 0.88)', '#818CF8', 2.5);
        api.draw.text(ctx, '⭐ 小星星+1   🌟 彩虹彗星+3   ⛈️ 烏雲閃開', 400, 33, 17, '#FEF08A');

        // 繪製掉落中的星星、彩虹大彗星與閃電烏雲（強化光暈、彗尾與閃電電弧！）
        drops.forEach(d => {
          if (d.type === 'comet') {
            const rainbow = ['#F43F5E', '#F97316', '#FACC15', '#4ADE80', '#38BDF8', '#A855F7'];
            if (d.trail.length > 1) {
              for (let ti = 1; ti < d.trail.length; ti++) {
                const p0 = d.trail[ti - 1];
                const p1 = d.trail[ti];
                const ratio = ti / d.trail.length;
                ctx.save();
                ctx.globalAlpha = ratio * 0.72;
                ctx.strokeStyle = rainbow[ti % rainbow.length];
                ctx.lineWidth = Math.max(3, 24 * ratio);
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(p0.x, p0.y);
                ctx.lineTo(p1.x, p1.y);
                ctx.stroke();
                ctx.restore();
              }
            }
            drawRadialGlow(ctx, d.x, d.y, 44, 'rgba(254, 240, 138, 0.65)', 'rgba(168, 85, 247, 0)');
            drawStarburst(ctx, d.x, d.y, 34, d.rot * 1.4, 'rgba(255, 255, 255, 0.7)', 4);
            api.draw.emoji(ctx, '🌟', d.x, d.y, 52, d.rot);
          } else if (d.type === 'cloud') {
            const cy = d.y + Math.sin(elapsed * 8) * 3;
            drawRadialGlow(ctx, d.x, cy, 38, 'rgba(168, 85, 247, 0.35)', 'rgba(168, 85, 247, 0)');
            // 烏雲下方偶發跳動紫色小閃電鋸齒光弧
            if (Math.sin(elapsed * 22 + d.x) > 0.35) {
              ctx.save();
              ctx.strokeStyle = '#FEF08A';
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.moveTo(d.x - 4, cy + 16);
              ctx.lineTo(d.x + 5, cy + 25);
              ctx.lineTo(d.x - 2, cy + 28);
              ctx.lineTo(d.x + 6, cy + 38);
              ctx.stroke();
              ctx.restore();
            }
            api.draw.emoji(ctx, '⛈️', d.x, cy, 50);
          } else {
            // 小星星柔和短流星尾跡與星芒光暈
            d.trail.forEach((pt, idx) => {
              const ratio = (idx + 1) / d.trail.length;
              ctx.save();
              ctx.globalAlpha = ratio * 0.38;
              ctx.fillStyle = '#FEF08A';
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, safeR(11 * ratio), 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            });
            drawRadialGlow(ctx, d.x, d.y, 30, 'rgba(254, 240, 138, 0.48)', 'rgba(250, 204, 21, 0)');
            api.draw.emoji(ctx, '⭐', d.x, d.y, 40, d.rot);
          }
        });

        // 竹籃移動星塵光尾跡
        stardust.forEach(sd => {
          const a = clamp(sd.life / sd.maxLife, 0, 1);
          ctx.save();
          ctx.globalAlpha = a;
          drawStarburst(ctx, sd.x, sd.y, sd.r * (0.6 + a * 0.6), elapsed * 6, sd.color, 4);
          ctx.restore();
        });

        // 接星波紋光環
        catchWaves.forEach(cw => {
          const a = clamp(cw.life / Math.max(0.05, cw.maxLife), 0, 1);
          ctx.save();
          ctx.globalAlpha = a * 0.9;
          ctx.strokeStyle = cw.color;
          ctx.lineWidth = Math.max(1.5, 4.5 * a);
          ctx.beginPath();
          ctx.arc(cw.x, cw.y, safeR(cw.r), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 繪製發光月亮藤編竹籃（含移動微傾斜、接星果凍彈跳與累積星海光暈！）
        ctx.save();
        const wobbleX = basket.stunTimer > 0 ? Math.sin(elapsed * 40) * 6 : 0;
        const fillRatio = clamp(starsCollected / Math.max(1, goalStars), 0, 1);
        ctx.translate(basket.x + wobbleX, basket.y);
        ctx.rotate(basket.tilt);
        if (basket.catchBounce > 0.01) {
          ctx.scale(1 + basket.catchBounce * 0.14, 1 - basket.catchBounce * 0.12);
        }

        // 隨進度越來越燦爛的金色星海光暈
        const auraR = 66 + fillRatio * 24 + Math.sin(elapsed * 6) * 4;
        drawRadialGlow(
          ctx,
          0,
          0,
          auraR,
          basket.stunTimer > 0 ? 'rgba(192, 132, 252, 0.42)' : `rgba(254, 240, 138, ${(0.28 + fillRatio * 0.35).toFixed(2)})`,
          'rgba(250, 204, 21, 0)'
        );

        // 籃口內累積的璀璨星光小星點
        if (starsCollected > 0 && basket.stunTimer <= 0) {
          const glowCount = Math.min(7, Math.ceil(fillRatio * 7));
          for (let gi = 0; gi < glowCount; gi++) {
            const gx = -36 + (gi / Math.max(1, glowCount - 1 || 1)) * 72;
            const gy = -12 - Math.abs(Math.sin(elapsed * 5 + gi)) * 6;
            drawStarburst(ctx, gx, gy, 6.5, elapsed * 3 + gi, '#FEF08A', 4);
          }
        }

        // 半圓發光提把
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, -4, basket.w * 0.38, Math.PI, 0);
        ctx.stroke();

        // 竹籃主體（立體琥珀金漸層）
        const bskG = ctx.createLinearGradient(0, -10, 0, 32);
        bskG.addColorStop(0, '#FBBF24');
        bskG.addColorStop(0.55, '#F59E0B');
        bskG.addColorStop(1, '#B45309');
        api.draw.roundRect(ctx, -basket.w / 2, -10, basket.w, 42, 18, bskG, '#FEF08A', 3.5);
        // 籃身編織橫紋與月亮徽章
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-basket.w / 2 + 8, 6);
        ctx.lineTo(basket.w / 2 - 8, 6);
        ctx.moveTo(-basket.w / 2 + 12, 18);
        ctx.lineTo(basket.w / 2 - 12, 18);
        ctx.stroke();
        api.draw.emoji(ctx, '🌙', 0, 10, 28);

        if (basket.stunTimer > 0) {
          api.draw.emoji(ctx, '💫', 0, -34, 34, elapsed * 6);
        }
        ctx.restore();
      });
    }
  });
})();
