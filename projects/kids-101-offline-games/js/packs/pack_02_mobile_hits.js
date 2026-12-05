/**
 * 第 2 包：📱 手機雙榜爆款王 (Games 011 - 020)
 * 精選 iOS App Store / Google Play 雙榜全球冠軍玩法，具備真實 2D 物理碰撞、流體模擬、拋物線與解謎機關，
 * 全程繁體中文語音導引、滑鼠指到唸名稱，關卡 1～10 難度循序漸進！
 */
(function () {
  // 共用幾何輔助：計算點 (px, py) 到線段 (x1, y1)-(x2, y2) 的最近點與距離
  function closestPointOnSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 0.0001) return { x: x1, y: y1, dist: Math.hypot(px - x1, py - y1), t: 0 };
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    const cx = x1 + t * dx;
    const cy = y1 + t * dy;
    return { x: cx, y: cy, dist: Math.hypot(px - cx, py - cy), t };
  }

  // 共用幾何輔助：判斷兩線段 AB 與 CD 是否相交
  function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
    function ccw(p1x, p1y, p2x, p2y, p3x, p3y) {
      return (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
    }
    return (
      ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
      ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
    );
  }

  // 次世代 3A 手感與安全防護輔助（相容壓測 mockApi，並確保所有半徑嚴格 >= 0.5 零 NaN）
  function safeR(r, minVal) {
    const m = minVal !== undefined ? minVal : 0.5;
    return Number.isFinite(r) ? Math.max(m, r) : m;
  }
  function fxShake(api, power) {
    if (api && typeof api.shake === 'function') api.shake(power);
  }
  function fxHitstop(api, sec) {
    if (api && typeof api.hitstop === 'function') api.hitstop(sec);
  }
  function fxFlash(api, color, alpha) {
    if (api && typeof api.flash === 'function') api.flash(color, alpha);
  }
  function setAudioHeat(val) {
    if (window.KidsAudio && typeof window.KidsAudio.setIntensity === 'function') {
      const clamped = Math.max(0, Math.min(1, Number(val) || 0));
      window.KidsAudio.setIntensity(clamped);
    }
  }

  // ===========================================================================
  // 011 合成大西瓜 (Suika Game 物理合成版 — 3A 旗艦升級)
  // ===========================================================================
  registerGame({
    id: 'g011',
    num: 11,
    title: '合成大西瓜',
    category: 'mobile',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: 'iOS/Switch 冠軍',
    icon: '🍉',
    bgmTrack: 2,
    controlsHint: '移動滑鼠對準位置，點擊放下水果，讓相同水果碰撞進化！',
    rulesText: '把一樣的水果撞在一起就會變大進化！一路從小櫻桃合成出超級大西瓜吧！',
    setup(api) {
      const TIERS = [
        { name: '櫻桃', emoji: '🍒', r: 17, color: '#EF4444', rim: '#FCA5A5', pts: 4 },
        { name: '草莓', emoji: '🍓', r: 23, color: '#FB7185', rim: '#FECDD3', pts: 8 },
        { name: '葡萄', emoji: '🍇', r: 29, color: '#A855F7', rim: '#E9D5FF', pts: 16 },
        { name: '橘子', emoji: '🍊', r: 35, color: '#F97316', rim: '#FED7AA', pts: 32 },
        { name: '蘋果', emoji: '🍎', r: 42, color: '#DC2626', rim: '#FECACA', pts: 64 },
        { name: '梨子', emoji: '🍐', r: 49, color: '#84CC16', rim: '#ECFCCB', pts: 120 },
        { name: '水蜜桃', emoji: '🍑', r: 57, color: '#F472B6', rim: '#FBCFE8', pts: 220 },
        { name: '鳳梨', emoji: '🍍', r: 65, color: '#EAB308', rim: '#FEF08A', pts: 400 },
        { name: '哈密瓜', emoji: '🍈', r: 74, color: '#4ADE80', rim: '#BBF7D0', pts: 700 },
        { name: '大西瓜', emoji: '🍉', r: 85, color: '#16A34A', rim: '#86EFAC', pts: 1200 }
      ];

      const PENTA_NOTES = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88];
      const lv = api.level;
      // 隨關卡 1~10 設定目標水果階級與達標分數（達成任一即過關）
      const targetTier = Math.min(9, 4 + Math.floor((lv + 1) / 2)); // lv1->蘋果(4), lv9~10->大西瓜(9)
      const targetScore = 90 + lv * 135;

      const BOX = { left: 220, right: 580, top: 108, bottom: 472 };
      const WARN_Y = 126;

      let score = 0;
      let highestTier = 0;
      let dropX = 400;
      let dropCooldown = 0;
      let curDropTier = 0;
      let nextDropTier = 1;
      let dangerTimer = 0;
      let isAiming = false;
      let won = false;
      let mergeChain = 0;
      let chainTimer = 0;
      let heatLevel = 0;
      let clawRecoil = 0;
      let boxGlowFlash = 0;

      const fruits = [];
      const mergeRings = [];
      const juiceDrops = [];
      const dustPuffs = [];
      const ambientMotes = [];

      // 箱內柔和果香微光浮塵（環境氛圍細節）
      for (let i = 0; i < 16; i++) {
        ambientMotes.push({
          x: BOX.left + 18 + Math.random() * (BOX.right - BOX.left - 36),
          y: BOX.top + 20 + Math.random() * (BOX.bottom - BOX.top - 40),
          r: 1.5 + Math.random() * 2.5,
          vy: -(8 + Math.random() * 14),
          phase: Math.random() * Math.PI * 2,
          alpha: 0.25 + Math.random() * 0.4
        });
      }

      api.onCleanup(() => setAudioHeat(0));

      function pickSpawnTier() {
        const maxSpawn = lv <= 2 ? 2 : 3;
        const r = Math.random();
        if (r < 0.34) return 0;
        if (r < 0.66) return 1;
        if (r < 0.88) return 2;
        return maxSpawn;
      }

      curDropTier = pickSpawnTier();
      nextDropTier = pickSpawnTier();

      function spawnDust(x, y, strength) {
        const cnt = Math.min(8, Math.max(3, Math.round(strength * 6)));
        for (let k = 0; k < cnt; k++) {
          const dir = k % 2 === 0 ? 1 : -1;
          dustPuffs.push({
            x: x + dir * (4 + Math.random() * 14),
            y: y - 2 - Math.random() * 4,
            vx: dir * (28 + Math.random() * 55 * strength),
            vy: -(12 + Math.random() * 28),
            r: 4 + Math.random() * 5 * strength,
            life: 0.36 + Math.random() * 0.16,
            maxLife: 0.52
          });
        }
        if (dustPuffs.length > 36) dustPuffs.splice(0, dustPuffs.length - 36);
      }

      function spawnJuiceSplash(x, y, color, rim, count, power) {
        const n = Math.min(24, count);
        for (let k = 0; k < n; k++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = (75 + Math.random() * 185) * power;
          juiceDrops.push({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 65 * power,
            r: 2.5 + Math.random() * 4.5,
            color: k % 3 === 0 ? rim : color,
            life: 0.48 + Math.random() * 0.28,
            maxLife: 0.76
          });
        }
        if (juiceDrops.length > 80) juiceDrops.splice(0, juiceDrops.length - 80);
      }

      function updateHUD(speakNow) {
        const goalFruit = TIERS[targetTier];
        api.setScore(`${score} 分`, `合成${goalFruit.emoji}${goalFruit.name} 或 ${targetScore}分`);
        if (speakNow) {
          api.setPrompt(`移動滑鼠放下水果，合成出「${goalFruit.name}」或滿 ${targetScore} 分就過關！`, true);
        }
      }
      updateHUD(true);

      // 建立左側進化圖鑑與右側資訊熱區
      function refreshStaticHotspots() {
        api.clearHotspots();
        TIERS.forEach((t, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const hx = 26 + col * 86;
          const hy = 98 + row * 72;
          api.addHotspot(
            'evo_' + idx,
            hx, hy, 80, 64,
            `第 ${idx + 1} 階：${t.name}${idx === targetTier ? '，這是本關目標水果喔！' : ''}`,
            null,
            true
          );
        });
        api.addHotspot('next_box', 606, 95, 170, 130, `下一顆準備的是${TIERS[nextDropTier].name}`, null, true);
        api.addHotspot('goal_box', 606, 245, 170, 155, `本關目標是合成${TIERS[targetTier].name}，或是得到 ${targetScore} 分`, null, true);
      }
      refreshStaticHotspots();

      function clampDropX(px) {
        const rad = TIERS[curDropTier].r;
        return Math.max(BOX.left + rad + 4, Math.min(BOX.right - rad - 4, px));
      }

      function dropCurrentFruit(px) {
        if (won || dropCooldown > 0) return;
        if (px < BOX.left - 35 || px > BOX.right + 35) return;
        dropX = clampDropX(px);
        fruits.push({
          id: 'f_' + Math.random().toString(36).slice(2),
          tier: curDropTier,
          x: dropX + (Math.random() - 0.5) * 1.6,
          y: BOX.top - 12,
          vx: 0,
          vy: 60,
          rot: 0,
          vrot: 0,
          scale: 1,
          squash: -0.14,
          jellyPhase: 0,
          jellyAmp: 0.14,
          glow: 0,
          age: 0,
          merged: false
        });
        clawRecoil = 1;
        api.sfx('pop');
        curDropTier = nextDropTier;
        nextDropTier = pickSpawnTier();
        dropX = clampDropX(dropX);
        dropCooldown = 0.42;
        refreshStaticHotspots();
      }

      api.onPointerMove((px) => {
        if (px >= BOX.left - 45 && px <= BOX.right + 45) {
          dropX = clampDropX(px);
        }
      });

      // 同時完美支援「iPad 按住左右滑動瞄準、放開落下」與「滑鼠/手指直接點一下落下」！
      api.onPointerDown((px) => {
        if (won) return;
        if (px >= BOX.left - 45 && px <= BOX.right + 45) {
          dropX = clampDropX(px);
          isAiming = true;
        }
      });

      api.onPointerUp(() => {
        if (!isAiming) return;
        isAiming = false;
        dropCurrentFruit(dropX);
      });

      api.onKeyDown((key) => {
        if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
          dropX = clampDropX(dropX - 28);
        } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
          dropX = clampDropX(dropX + 28);
        } else if (key === ' ' || key === 'Enter' || key === 'ArrowDown') {
          dropCurrentFruit(dropX);
        }
      });

      function checkWinCondition(newlyMadeTier) {
        if (won) return;
        if (newlyMadeTier > highestTier) highestTier = newlyMadeTier;
        if (newlyMadeTier >= targetTier || score >= targetScore) {
          won = true;
          fxFlash(api, '#FEF08A', 0.32);
          fxShake(api, 4.5);
          setAudioHeat(1);
          const madeName = TIERS[Math.max(highestTier, newlyMadeTier)].name;
          api.setTimeout(() => {
            api.winLevel(3, score, `太厲害了！成功合成出${madeName}，拿到 ${score} 分！`);
          }, 520);
        }
      }

      api.onUpdate((dt) => {
        // 更新箱內微光粒子、果汁液滴與落地灰塵
        for (let i = 0; i < ambientMotes.length; i++) {
          const m = ambientMotes[i];
          m.y += m.vy * dt;
          m.phase += dt * 1.8;
          if (m.y < BOX.top + 8) {
            m.y = BOX.bottom - 10;
            m.x = BOX.left + 18 + Math.random() * (BOX.right - BOX.left - 36);
          }
        }
        for (let i = juiceDrops.length - 1; i >= 0; i--) {
          const jd = juiceDrops[i];
          jd.vy += 680 * dt;
          jd.x += jd.vx * dt;
          jd.y += jd.vy * dt;
          jd.life -= dt;
          if (jd.life <= 0) juiceDrops.splice(i, 1);
        }
        for (let i = dustPuffs.length - 1; i >= 0; i--) {
          const dp = dustPuffs[i];
          dp.x += dp.vx * dt;
          dp.y += dp.vy * dt;
          dp.vx *= 0.92;
          dp.r += 9 * dt;
          dp.life -= dt;
          if (dp.life <= 0) dustPuffs.splice(i, 1);
        }
        if (clawRecoil > 0) clawRecoil = Math.max(0, clawRecoil - dt * 5.2);
        if (boxGlowFlash > 0) boxGlowFlash = Math.max(0, boxGlowFlash - dt * 2.4);

        if (won) return;
        if (dropCooldown > 0) dropCooldown = Math.max(0, dropCooldown - dt);
        if (chainTimer > 0) {
          chainTimer -= dt;
          if (chainTimer <= 0) mergeChain = 0;
        }

        const subSteps = 4;
        const sdt = dt / subSteps;
        const mergePairs = [];

        for (let step = 0; step < subSteps; step++) {
          for (let i = 0; i < fruits.length; i++) {
            const f = fruits[i];
            if (f.merged) continue;
            f.age += sdt;
            if (f.scale < 1) f.scale = Math.min(1, f.scale + sdt * 5.2);
            if (f.glow > 0) f.glow = Math.max(0, f.glow - sdt * 2.2);
            // 真實阻尼果凍彈跳震盪
            if (f.jellyAmp && f.jellyAmp > 0.004) {
              f.jellyPhase = (f.jellyPhase || 0) + sdt * 24;
              f.jellyAmp *= Math.pow(0.035, sdt);
              f.squash = Math.cos(f.jellyPhase) * f.jellyAmp;
            } else {
              f.squash = 0;
              f.jellyAmp = 0;
            }

            f.vy += 920 * sdt;
            f.vx *= 0.996;
            f.vy *= 0.998;
            f.x += f.vx * sdt;
            f.y += f.vy * sdt;
            f.rot += f.vrot * sdt;
            f.vrot *= 0.96;

            const r = TIERS[f.tier].r;
            if (f.x - r < BOX.left) {
              f.x = BOX.left + r;
              if (f.vx < -90) {
                f.jellyAmp = Math.max(f.jellyAmp || 0, Math.min(0.22, Math.abs(f.vx) / 1400));
                f.jellyPhase = 0;
              }
              if (f.vx < 0) f.vx = -f.vx * 0.35;
            } else if (f.x + r > BOX.right) {
              f.x = BOX.right - r;
              if (f.vx > 90) {
                f.jellyAmp = Math.max(f.jellyAmp || 0, Math.min(0.22, Math.abs(f.vx) / 1400));
                f.jellyPhase = 0;
              }
              if (f.vx > 0) f.vx = -f.vx * 0.35;
            }
            if (f.y + r > BOX.bottom) {
              f.y = BOX.bottom - r;
              if (f.vy > 115) {
                const impact = Math.min(1, f.vy / 480);
                f.jellyAmp = Math.max(f.jellyAmp || 0, Math.min(0.32, impact * 0.32));
                f.jellyPhase = 0;
                if (step === 0) spawnDust(f.x, BOX.bottom, impact);
              }
              if (f.vy > 0) f.vy = -f.vy * 0.22;
              f.vx *= 0.92;
              f.vrot = f.vx * 0.018;
            }
          }

          // 圓球碰撞與同階合成檢測
          for (let i = 0; i < fruits.length; i++) {
            const a = fruits[i];
            if (a.merged) continue;
            const ra = TIERS[a.tier].r;
            for (let j = i + 1; j < fruits.length; j++) {
              const b = fruits[j];
              if (b.merged) continue;
              const rb = TIERS[b.tier].r;
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const dist = Math.hypot(dx, dy);
              const minDist = ra + rb;
              if (dist < minDist) {
                if (a.tier === b.tier && a.tier < TIERS.length - 1) {
                  a.merged = true;
                  b.merged = true;
                  mergePairs.push({
                    tier: a.tier + 1,
                    x: (a.x + b.x) * 0.5,
                    y: (a.y + b.y) * 0.5,
                    vx: (a.vx + b.vx) * 0.3,
                    vy: Math.min(0, (a.vy + b.vy) * 0.25) - 52
                  });
                  break;
                } else {
                  const nx = dist > 0.001 ? dx / dist : 1;
                  const ny = dist > 0.001 ? dy / dist : 0;
                  const overlap = minDist - dist;
                  const ma = ra * ra;
                  const mb = rb * rb;
                  const invTotal = 1 / (ma + mb);
                  a.x -= nx * overlap * (mb * invTotal);
                  a.y -= ny * overlap * (mb * invTotal);
                  b.x += nx * overlap * (ma * invTotal);
                  b.y += ny * overlap * (ma * invTotal);

                  const rvx = b.vx - a.vx;
                  const rvy = b.vy - a.vy;
                  const velAlongNormal = rvx * nx + rvy * ny;
                  if (velAlongNormal < 0) {
                    const restitution = 0.24;
                    const jImp = -(1 + restitution) * velAlongNormal / (1 / ma + 1 / mb);
                    const ix = jImp * nx;
                    const iy = jImp * ny;
                    a.vx -= ix / ma;
                    a.vy -= iy / ma;
                    b.vx += ix / mb;
                    b.vy += iy / mb;
                    a.vrot = (a.vx / ra) * 0.45;
                    b.vrot = (b.vx / rb) * 0.45;
                    if (-velAlongNormal > 150) {
                      const bump = Math.min(0.18, (-velAlongNormal - 120) / 1400);
                      a.jellyAmp = Math.max(a.jellyAmp || 0, bump);
                      b.jellyAmp = Math.max(b.jellyAmp || 0, bump);
                      a.jellyPhase = 0;
                      b.jellyPhase = 0;
                    }
                  }
                }
              }
            }
          }
        }

        // 移除已合成舊水果並誕生新水果（含果凍彈跳＋黃金衝擊波＋連擊果汁飛濺＋遞增音階）
        if (mergePairs.length > 0) {
          for (let i = fruits.length - 1; i >= 0; i--) {
            if (fruits[i].merged) fruits.splice(i, 1);
          }
          mergePairs.forEach(mp => {
            mergeChain++;
            chainTimer = 1.65;
            const info = TIERS[mp.tier];
            const nr = info.r;
            const nx = Math.max(BOX.left + nr, Math.min(BOX.right - nr, mp.x));
            const ny = Math.min(BOX.bottom - nr, mp.y);
            fruits.push({
              id: 'f_' + Math.random().toString(36).slice(2),
              tier: mp.tier,
              x: nx,
              y: ny,
              vx: mp.vx,
              vy: mp.vy,
              rot: 0,
              vrot: 0,
              scale: 0.42,
              squash: 0.36,
              jellyPhase: 0,
              jellyAmp: 0.36 + Math.min(0.14, mp.tier * 0.015),
              glow: 1,
              age: 0.5,
              merged: false
            });
            // 黃金衝擊波環＋綻放星芒射線
            mergeRings.push({
              x: nx,
              y: ny,
              r: nr * 0.55,
              maxR: nr * (2.2 + Math.min(0.8, mp.tier * 0.08)),
              color: info.color,
              rim: info.rim,
              tier: mp.tier,
              life: 0.46,
              maxLife: 0.46
            });
            const chainBonus = mergeChain >= 2 ? Math.round(info.pts * 0.25 * (mergeChain - 1)) : 0;
            const gained = info.pts + chainBonus;
            score += gained;
            if (mp.tier > highestTier) highestTier = mp.tier;
            boxGlowFlash = Math.min(1, 0.35 + mp.tier * 0.08);

            // 合成音階遞增（五聲音階隨階級與連鎖次數一路攀升！）
            const noteIdx = Math.min(PENTA_NOTES.length - 1, mp.tier + Math.min(4, mergeChain - 1));
            api.note(PENTA_NOTES[noteIdx], 0.22, 'triangle');
            if (mp.tier >= 5 || mergeChain >= 2) {
              api.note(PENTA_NOTES[Math.min(PENTA_NOTES.length - 1, noteIdx + 2)], 0.24, 'sine');
            }
            api.sfx(mp.tier >= 4 ? 'star' : 'pop');

            // 連擊果汁飛濺＋粒子＋微震動與大型合成頓幀閃光
            spawnJuiceSplash(nx, ny, info.color, info.rim, 10 + mp.tier * 2 + mergeChain * 3, 0.9 + mp.tier * 0.08);
            api.particles(nx, ny, [info.color, info.rim, '#FACC15', '#FFFFFF'], 22 + mp.tier * 3);
            fxShake(api, Math.min(5.5, 1.4 + mp.tier * 0.45 + (mergeChain - 1) * 0.5));
            if (mp.tier >= 5 || mergeChain >= 3) {
              fxHitstop(api, mp.tier >= 7 ? 0.048 : 0.028);
              fxFlash(api, mp.tier >= 7 ? '#FEF08A' : '#FFFFFF', mp.tier >= 7 ? 0.26 : 0.16);
            }

            const chainTag = mergeChain >= 2 ? ` 🔥${mergeChain}連擊!` : '';
            api.popupText(nx, ny - 18, `${info.emoji} ${info.name} +${gained}${chainTag}`, info.color);
            if (mp.tier >= 3) {
              api.speak(mergeChain >= 2 ? `超級連擊！合成${info.name}！` : `哇！合成${info.name}！`, { rate: 1.08 });
            }
            updateHUD(false);
            checkWinCondition(mp.tier);
          });
        }

        for (let i = mergeRings.length - 1; i >= 0; i--) {
          mergeRings[i].life -= dt;
          if (mergeRings[i].life <= 0) mergeRings.splice(i, 1);
        }

        // 檢查是否滿出警戒線
        let overflowing = false;
        let maxHeightRatio = 0;
        for (let i = 0; i < fruits.length; i++) {
          const f = fruits[i];
          const topY = f.y - TIERS[f.tier].r;
          const hr = Math.max(0, Math.min(1, (BOX.bottom - topY) / (BOX.bottom - WARN_Y)));
          if (hr > maxHeightRatio) maxHeightRatio = hr;
          if (f.age > 1.8 && topY < WARN_Y) {
            overflowing = true;
          }
        }

        // 熱度連動音樂：融合最高階級、連鎖連擊與警戒緊張度
        const targetHeat = Math.min(
          1,
          (highestTier / 9) * 0.48 +
          Math.min(0.32, mergeChain * 0.12) +
          (overflowing ? 0.35 : Math.max(0, maxHeightRatio - 0.55) * 0.4)
        );
        heatLevel += (targetHeat - heatLevel) * Math.min(1, dt * 2.5);
        setAudioHeat(heatLevel);

        if (overflowing) {
          dangerTimer += dt;
          if (dangerTimer >= 2.3) {
            setAudioHeat(0);
            api.loseLevel('水果堆太高滿出盒子囉！把相同的水果放在旁邊合成消掉吧！');
          }
        } else {
          dangerTimer = Math.max(0, dangerTimer - dt * 1.5);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'wood', elapsed);

        // 左側：水果進化階梯面板（標示目標呼吸光圈與已解鎖星標）
        api.draw.roundRect(ctx, 18, 56, 184, 418, 22, 'rgba(255,255,255,0.9)', '#F59E0B', 4);
        api.draw.text(ctx, '🍒 水果進化表', 110, 80, 19, '#B45309');
        TIERS.forEach((t, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const cx = 66 + col * 86;
          const cy = 130 + row * 72;
          const isGoal = idx === targetTier;
          const isUnlocked = idx <= highestTier;
          api.draw.roundRect(
            ctx,
            cx - 38, cy - 28, 76, 58, 14,
            isGoal ? '#FEF3C7' : (isUnlocked ? '#F0FDF4' : '#F8FAFC'),
            isGoal ? '#EF4444' : (isUnlocked ? '#4ADE80' : '#E2E8F0'),
            isGoal ? 3 : 2
          );
          if (isGoal) {
            ctx.save();
            ctx.globalAlpha = 0.28 + 0.18 * Math.sin(elapsed * 5);
            api.draw.roundRect(ctx, cx - 40, cy - 30, 80, 62, 16, null, '#F59E0B', 3);
            ctx.restore();
          }
          api.draw.emoji(ctx, t.emoji, cx, cy - 6, 28);
          api.draw.text(ctx, t.name, cx, cy + 19, 13, isGoal ? '#B91C1C' : '#334155');
          if (isUnlocked && idx >= 2) {
            api.draw.star(ctx, cx + 28, cy - 19, 6.5, 3, 5, '#FACC15', '#CA8A04');
          }
        });

        // 右側：下一顆預覽與過關目標（含達標進度條）
        api.draw.roundRect(ctx, 602, 82, 180, 140, 22, 'rgba(255,255,255,0.92)', '#38BDF8', 4);
        api.draw.text(ctx, '下一顆水果', 692, 108, 19, '#0369A1');
        const nt = TIERS[nextDropTier];
        const nextBob = Math.sin(elapsed * 3.5) * 2.5;
        api.draw.glossyBall(ctx, 692, 158 + nextBob, safeR(Math.min(34, nt.r + 4)), nt.color, '#FFFFFF');
        api.draw.emoji(ctx, nt.emoji, 692, 158 + nextBob, 36);
        api.draw.text(ctx, nt.name, 692, 204, 17, '#1E293B');

        const gt = TIERS[targetTier];
        api.draw.roundRect(ctx, 602, 240, 180, 196, 22, 'rgba(255,255,255,0.92)', '#22C55E', 4);
        api.draw.text(ctx, '🎯 過關目標', 692, 266, 20, '#15803D');
        const goalPulse = 1 + Math.sin(elapsed * 4) * 0.04;
        api.draw.glossyBall(ctx, 692, 322, safeR(35 * goalPulse), gt.color, '#FFFFFF');
        api.draw.emoji(ctx, gt.emoji, 692, 322, 41 * goalPulse);
        api.draw.text(ctx, `合成「${gt.name}」`, 692, 372, 17, '#1E293B');
        api.draw.text(ctx, `或達 ${targetScore} 分`, 692, 396, 15, '#64748B');
        // 分數達標進度條
        const scorePct = Math.max(0, Math.min(1, score / Math.max(1, targetScore)));
        api.draw.roundRect(ctx, 622, 412, 140, 12, 6, '#E2E8F0');
        if (scorePct > 0.01) {
          api.draw.roundRect(ctx, 622, 412, Math.max(12, 140 * scorePct), 12, 6, '#22C55E');
        }

        // 中央透明果凍玻璃箱與柔和環境斜射陽光微光
        api.draw.roundRect(ctx, BOX.left - 8, BOX.top, BOX.right - BOX.left + 16, BOX.bottom - BOX.top + 10, 18, 'rgba(255,255,255,0.58)');
        ctx.save();
        ctx.beginPath();
        ctx.rect(BOX.left, BOX.top, BOX.right - BOX.left, BOX.bottom - BOX.top);
        ctx.clip();

        // 箱內柔和漸層斜射光束
        const beamGrad = ctx.createLinearGradient(BOX.left, BOX.top, BOX.right, BOX.bottom);
        beamGrad.addColorStop(0, `rgba(254, 249, 195, ${(0.22 + boxGlowFlash * 0.18).toFixed(2)})`);
        beamGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.08)');
        beamGrad.addColorStop(1, 'rgba(254, 215, 170, 0.16)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(BOX.left + 20, BOX.top);
        ctx.lineTo(BOX.left + 185, BOX.top);
        ctx.lineTo(BOX.right - 20, BOX.bottom);
        ctx.lineTo(BOX.left + 120, BOX.bottom);
        ctx.closePath();
        ctx.fill();

        // 飄浮果香微光粒子
        ambientMotes.forEach(m => {
          const mx = m.x + Math.sin(m.phase) * 9;
          const a = m.alpha * (0.6 + 0.4 * Math.sin(m.phase * 1.4));
          ctx.fillStyle = `rgba(254, 240, 138, ${a.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(mx, m.y, safeR(m.r), 0, Math.PI * 2);
          ctx.fill();
        });

        // 警戒危險時頂部柔和紅光呼吸提示
        if (dangerTimer > 0) {
          const redGrad = ctx.createLinearGradient(0, BOX.top, 0, WARN_Y + 42);
          redGrad.addColorStop(0, `rgba(239, 68, 68, ${(0.28 + 0.18 * Math.abs(Math.sin(elapsed * 9))).toFixed(2)})`);
          redGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = redGrad;
          ctx.fillRect(BOX.left, BOX.top, BOX.right - BOX.left, 70);
        }
        ctx.restore();

        // 瞄準輔助垂線、流動光點與待掉落水果
        if (dropCooldown <= 0.05 && !won) {
          const curInfo = TIERS[curDropTier];
          ctx.save();
          ctx.setLineDash([7, 7]);
          ctx.lineDashOffset = -elapsed * 32;
          ctx.strokeStyle = 'rgba(234,88,12,0.52)';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(dropX, BOX.top - 22);
          ctx.lineTo(dropX, BOX.bottom - 10);
          ctx.stroke();
          ctx.restore();

          // 底部柔和落點瞄準光圈
          ctx.save();
          ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
          ctx.beginPath();
          ctx.ellipse(dropX, BOX.bottom - 6, safeR(curInfo.r * 0.7), 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 上方可愛微笑雲朵與金屬夾娃娃爪子（帶釋放後座力彈動）
          const clawY = 56 - clawRecoil * 8;
          const openSpread = clawRecoil * 10;
          ctx.save();
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 4.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(dropX - 10, clawY);
          ctx.quadraticCurveTo(dropX - curInfo.r - 4 - openSpread, clawY + 12, dropX - curInfo.r * 0.75 - openSpread, clawY + 22);
          ctx.moveTo(dropX + 10, clawY);
          ctx.quadraticCurveTo(dropX + curInfo.r + 4 + openSpread, clawY + 12, dropX + curInfo.r * 0.75 + openSpread, clawY + 22);
          ctx.stroke();
          ctx.restore();
          api.draw.cloud(ctx, dropX - 24, 48 - clawRecoil * 4, 0.74);
          api.draw.cuteFace(ctx, dropX - 6, 48 - clawRecoil * 4, 16, 'happy');
          const holdBob = Math.sin(elapsed * 5) * 1.6;
          api.draw.glossyBall(ctx, dropX, 74 + holdBob, safeR(curInfo.r), curInfo.color, '#FFFFFF');
          api.draw.emoji(ctx, curInfo.emoji, dropX, 72 + holdBob, curInfo.r * 1.18);
          api.draw.cuteFace(ctx, dropX, 74 + holdBob + curInfo.r * 0.34, safeR(Math.max(10, curInfo.r * 0.42)), 'happy');
        }

        // 警戒虛線
        ctx.save();
        ctx.setLineDash([8, 6]);
        const warnAlpha = dangerTimer > 0 ? 0.55 + 0.45 * Math.abs(Math.sin(elapsed * 10)) : 0.35;
        ctx.strokeStyle = `rgba(239,68,68,${warnAlpha.toFixed(2)})`;
        ctx.lineWidth = dangerTimer > 0 ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(BOX.left, WARN_Y);
        ctx.lineTo(BOX.right, WARN_Y);
        ctx.stroke();
        ctx.restore();

        // 落地灰塵雲霧
        dustPuffs.forEach(dp => {
          const a = Math.max(0, dp.life / (dp.maxLife || 0.5));
          ctx.save();
          ctx.globalAlpha = a * 0.58;
          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath();
          ctx.arc(dp.x, dp.y, safeR(dp.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 繪製箱內所有 Q 彈可愛圓球水果（真實果凍彈跳變形、誕生金光與西瓜條紋）
        fruits.forEach(f => {
          const info = TIERS[f.tier];
          const rad = safeR(info.r * f.scale);
          const sq = Math.max(-0.32, Math.min(0.36, f.squash || 0));
          ctx.save();
          ctx.translate(f.x, f.y);

          if (f.glow > 0.02) {
            const gHalo = ctx.createRadialGradient(0, 0, safeR(rad * 0.4), 0, 0, safeR(rad * 1.48));
            gHalo.addColorStop(0, `rgba(254, 240, 138, ${(f.glow * 0.55).toFixed(2)})`);
            gHalo.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = gHalo;
            ctx.beginPath();
            ctx.arc(0, 0, safeR(rad * 1.48), 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.scale(1 + sq, 1 - sq * 0.74);
          ctx.rotate(f.rot);
          api.draw.glossyBall(ctx, 0, 0, rad, info.color, info.rim);
          if (f.tier === 9 && rad > 20) {
            ctx.strokeStyle = 'rgba(20,83,45,0.38)';
            ctx.lineWidth = 5;
            [-0.45, 0, 0.45].forEach(kx => {
              ctx.beginPath();
              ctx.arc(kx * rad, 0, safeR(rad * 0.82), -0.9, 0.9);
              ctx.stroke();
            });
          }
          api.draw.emoji(ctx, info.emoji, 0, -rad * 0.08, rad * 1.16);
          if (rad >= 22) {
            api.draw.cuteFace(ctx, 0, rad * 0.38, safeR(rad * 0.42), (f.tier >= 7 || f.glow > 0.3) ? 'excited' : 'happy');
          }
          ctx.restore();
        });

        // 連擊果汁飛濺液滴
        juiceDrops.forEach(jd => {
          const a = Math.max(0, jd.life / (jd.maxLife || 0.7));
          ctx.save();
          ctx.globalAlpha = a * 0.92;
          ctx.fillStyle = jd.color;
          ctx.beginPath();
          ctx.arc(jd.x, jd.y, safeR(jd.r * (0.4 + 0.6 * a)), 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          ctx.beginPath();
          ctx.arc(jd.x - jd.r * 0.25, jd.y - jd.r * 0.25, safeR(jd.r * 0.28, 0.5), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 合成進化多層黃金衝擊波環＋光芒星芒射線
        mergeRings.forEach(mr => {
          const p = 1 - mr.life / (mr.maxLife || 0.46);
          const easeP = 1 - Math.pow(1 - p, 3);
          const curR = safeR(mr.r + (mr.maxR - mr.r) * easeP, 2);
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p) * 0.92;
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = Math.max(1.5, 8.5 * (1 - p));
          ctx.beginPath();
          ctx.arc(mr.x, mr.y, curR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = mr.color;
          ctx.lineWidth = Math.max(1, 4.2 * (1 - p));
          ctx.beginPath();
          ctx.arc(mr.x, mr.y, safeR(curR * 0.82, 1.5), 0, Math.PI * 2);
          ctx.stroke();

          // 8 道放射黃金光芒
          const rayCount = mr.tier >= 5 ? 10 : 6;
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = Math.max(1, 3 * (1 - p));
          ctx.lineCap = 'round';
          for (let k = 0; k < rayCount; k++) {
            const ang = (k / rayCount) * Math.PI * 2 + p * 0.45;
            const r0 = curR * 0.68;
            const r1 = curR * 1.12;
            ctx.beginPath();
            ctx.moveTo(mr.x + Math.cos(ang) * r0, mr.y + Math.sin(ang) * r0);
            ctx.lineTo(mr.x + Math.cos(ang) * r1, mr.y + Math.sin(ang) * r1);
            ctx.stroke();
          }
          ctx.restore();
        });

        // 玻璃箱立體前壁反光高光條
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(BOX.left + 8, BOX.top + 14, 10, BOX.bottom - BOX.top - 34);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(BOX.right - 14, BOX.top + 24, 5, BOX.bottom - BOX.top - 52);
        ctx.restore();

        // 箱體厚實雙層立體木質外框（左、下、右 U 型框＋底座腳墊）
        api.draw.roundRect(ctx, BOX.left - 14, BOX.bottom + 2, BOX.right - BOX.left + 28, 14, 7, '#92400E');
        ctx.save();
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(BOX.left - 5, BOX.top);
        ctx.lineTo(BOX.left - 5, BOX.bottom + 5);
        ctx.lineTo(BOX.right + 5, BOX.bottom + 5);
        ctx.lineTo(BOX.right + 5, BOX.top);
        ctx.stroke();

        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(BOX.left - 5, BOX.top);
        ctx.lineTo(BOX.left - 5, BOX.bottom + 5);
        ctx.lineTo(BOX.right + 5, BOX.bottom + 5);
        ctx.lineTo(BOX.right + 5, BOX.top);
        ctx.stroke();
        ctx.restore();
      });
    }
  });

  // ===========================================================================
  // 012 水果忍者切切樂 (Fruit Ninja 刀光連擊版 — 3A 旗艦升級)
  // ===========================================================================
  registerGame({
    id: 'g012',
    num: 12,
    title: '水果忍者切切樂',
    category: 'mobile',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'iOS/Android 爆款',
    icon: '⚔️',
    bgmTrack: 3,
    controlsHint: '揮動滑鼠切開飛起的水果，一刀連切多顆拿 Combo 加分，千萬別切到紫黑炸彈💣！',
    rulesText: '揮出帥氣刀光切開水果拿高分！小心避開冒火花的紫黑炸彈，切到炸彈會扣愛心喔！',
    setup(api) {
      const FRUIT_POOL = [
        { name: '大西瓜', emoji: '🍉', skin: '#16A34A', flesh: '#EF4444' },
        { name: '紅蘋果', emoji: '🍎', skin: '#DC2626', flesh: '#FEF08A' },
        { name: '香甜橘子', emoji: '🍊', skin: '#F97316', flesh: '#FDBA74' },
        { name: '黃金鳳梨', emoji: '🍍', skin: '#EAB308', flesh: '#FEF08A' },
        { name: '水蜜桃', emoji: '🍑', skin: '#EC4899', flesh: '#FBCFE8' },
        { name: '紫葡萄', emoji: '🍇', skin: '#9333EA', flesh: '#D8B4FE' },
        { name: '奇異果', emoji: '🥝', skin: '#65A30D', flesh: '#86EFAC' }
      ];
      const COMBO_SCALE = [64, 67, 69, 72, 74, 76, 79, 81, 84, 88];

      const lv = api.level;
      const goalScore = 18 + lv * 8;
      let score = 0;
      let lives = 3;
      let waveTimer = 0.85;
      let shakeTimer = 0;
      let cheerTimer = 0;
      let heatLevel = 0;
      let won = false;

      // 連擊視窗計算
      let comboCount = 0;
      let comboTimer = 0;
      let lastComboX = 400;
      let lastComboY = 240;

      const wholeItems = [];
      const slicedHalves = [];
      const juiceSplats = [];
      const juiceDrops = [];
      const cutFlashes = [];
      const slashBursts = [];
      const bladeTrail = [];
      const bladeSparks = [];
      let prevPointer = null;

      api.onCleanup(() => setAudioHeat(0));

      // 手繪立體紅寶石愛心與空心愛心（完全淘汰易破圖的白色愛心字元）
      function drawNinjaHeart(ctx, cx, cy, r, alive) {
        const rr = safeR(r);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath();
        ctx.moveTo(0, rr * 0.82);
        ctx.bezierCurveTo(-rr * 1.32, rr * 0.08, -rr * 1.1, -rr * 0.96, 0, -rr * 0.34);
        ctx.bezierCurveTo(rr * 1.1, -rr * 0.96, rr * 1.32, rr * 0.08, 0, rr * 0.82);
        ctx.closePath();
        if (alive) {
          const g = ctx.createRadialGradient(-rr * 0.3, -rr * 0.3, 1.5, 0, 0, rr);
          g.addColorStop(0, '#FDA4AF');
          g.addColorStop(0.45, '#F43F5E');
          g.addColorStop(1, '#BE123C');
          ctx.fillStyle = g;
          ctx.fill();
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.beginPath();
          ctx.arc(-rr * 0.36, -rr * 0.34, safeR(rr * 0.18), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(148,163,184,0.28)';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#94A3B8';
          ctx.stroke();
        }
        ctx.restore();
      }

      function syncHUD() {
        api.setScore(`${score} 分`, `目標 ${goalScore} 分`);
        api.clearHotspots();
        api.addHotspot('hearts_hud', 610, 14, 172, 46, `目前還有 ${lives} 顆愛心，切到炸彈會扣一顆喔`, null, true);
      }
      syncHUD();
      api.setPrompt(`揮動滑鼠連切水果，集滿 ${goalScore} 分過關！千萬別切到紫黑炸彈喔！`, true);

      function spawnWave(isOpeningWave) {
        const count = isOpeningWave ? 3 : (2 + Math.floor(Math.random() * (2 + Math.floor(lv / 3))));
        const bombChance = isOpeningWave ? 0 : Math.min(0.28, 0.11 + lv * 0.017);
        let bombsInWave = 0;

        for (let i = 0; i < count; i++) {
          const isBomb = !isOpeningWave && bombsInWave < 2 && Math.random() < bombChance && i > 0;
          if (isBomb) bombsInWave++;
          const isGolden = !isBomb && !isOpeningWave && Math.random() < 0.12;
          const fruit = isBomb
            ? null
            : (isGolden
              ? { name: '黃金彩蛋果', emoji: '🍍', skin: '#FACC15', flesh: '#FEF08A' }
              : FRUIT_POOL[Math.floor(Math.random() * FRUIT_POOL.length)]);
          const startX = isOpeningWave
            ? 200 + i * 200 + (Math.random() - 0.5) * 35
            : 120 + Math.random() * (api.W - 240);
          const targetX = 240 + Math.random() * 320;
          const vy = isOpeningWave
            ? -(330 + Math.random() * 75)
            : -(540 + Math.random() * 135 + lv * 8);
          const flightT = (-vy / 580) * 1.1;
          const vx = (targetX - startX) / Math.max(0.8, flightT);

          wholeItems.push({
            isBomb,
            isGolden,
            fruit,
            x: startX,
            y: isOpeningWave ? (365 - (i === 1 ? 45 : 0)) : (api.H + 42),
            vx,
            vy,
            r: isBomb ? 34 : (isGolden ? 38 : 36),
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 5,
            sliced: false
          });
        }
      }

      // 開局第 0 秒立即拋出第一波 3 顆可見水果（無炸彈），畫面一打開立刻能揮刀！
      spawnWave(true);

      function sliceObject(it, cutAngle) {
        if (won) return;
        it.sliced = true;
        if (it.isBomb) {
          lives--;
          shakeTimer = 0.42;
          comboCount = 0;
          heatLevel = Math.max(0, heatLevel - 0.5);
          fxShake(api, 6.5);
          fxHitstop(api, 0.065);
          fxFlash(api, '#FEE2E2', 0.42);
          api.sfx('boom');
          api.particles(it.x, it.y, ['#1E1B4B', '#EF4444', '#F97316', '#FACC15'], 38);
          api.popupText(it.x, it.y - 15, '💥 切到炸彈 -1愛心', '#DC2626');
          syncHUD();
          if (lives <= 0) {
            setAudioHeat(0);
            api.loseLevel('3 顆愛心都炸光囉！看到冒火花的黑色炸彈要閃開喔！');
          } else {
            api.speak(`哎呀切到炸彈！還剩 ${lives} 顆愛心！`, { priority: 'high' });
          }
          return;
        }

        const f = it.fruit;
        cheerTimer = it.isGolden ? 1.1 : 0.68;

        // 多層背景果汁漬（含隨機衛星飛點與隨時間向下滴落流痕）
        const droplets = [];
        for (let k = 0; k < 5; k++) {
          const da = Math.random() * Math.PI * 2;
          const dd = 24 + Math.random() * 34;
          droplets.push({ dx: Math.cos(da) * dd, dy: Math.sin(da) * dd, r: 4 + Math.random() * 8 });
        }
        juiceSplats.push({
          x: it.x,
          y: it.y,
          r: (it.isGolden ? 36 : 28) + Math.random() * 18,
          color: f.flesh,
          rimColor: f.skin,
          alpha: 0.48,
          dripLen: 0,
          dripSpd: 14 + Math.random() * 18,
          droplets
        });
        if (juiceSplats.length > 18) juiceSplats.shift();

        // 切面噴射果汁液珠
        const dropCnt = it.isGolden ? 18 : 12;
        for (let k = 0; k < dropCnt; k++) {
          const ang = cutAngle + (Math.random() - 0.5) * 2.4;
          const spd = 110 + Math.random() * 240;
          juiceDrops.push({
            x: it.x,
            y: it.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 65,
            r: 3 + Math.random() * 4.5,
            color: k % 2 === 0 ? f.flesh : f.skin,
            life: 0.55 + Math.random() * 0.25,
            maxLife: 0.8
          });
        }
        if (juiceDrops.length > 90) juiceDrops.splice(0, juiceDrops.length - 90);

        // 沿著真實切割角度的閃光斬擊切線
        cutFlashes.push({
          x: it.x,
          y: it.y,
          angle: cutAngle,
          len: it.isGolden ? 155 : 108,
          color: it.isGolden ? '#FACC15' : f.flesh,
          life: 0.24,
          maxLife: 0.24
        });

        // 切開雙半水果沿法線旋轉彈飛
        const nx = -Math.sin(cutAngle);
        const ny = Math.cos(cutAngle);
        [-1, 1].forEach(side => {
          slicedHalves.push({
            fruit: f,
            isGolden: Boolean(it.isGolden),
            side,
            x: it.x + nx * side * 9,
            y: it.y + ny * side * 9,
            vx: it.vx * 0.55 + nx * side * (115 + Math.random() * 65),
            vy: it.vy * 0.35 + ny * side * 40 - 75,
            r: it.r,
            rot: cutAngle,
            vrot: side * (4.2 + Math.random() * 3.0),
            life: 1.45
          });
        });

        const gain = it.isGolden ? 4 : 1;
        score += gain;
        comboCount += 1;
        comboTimer = 0.30;
        lastComboX = it.x;
        lastComboY = it.y;

        // 切爆遞增彩蛋五聲音階
        const nIdx = Math.min(COMBO_SCALE.length - 1, comboCount - 1);
        api.note(COMBO_SCALE[nIdx], 0.16, 'triangle');

        if (it.isGolden) {
          // 黃金彩蛋水果：慢頓幀＋金色閃光＋彩虹音階琶音＋爆裂星光！
          fxHitstop(api, 0.055);
          fxFlash(api, '#FEF08A', 0.30);
          fxShake(api, 4.8);
          [72, 76, 79, 84].forEach((m, idx) => {
            api.note(m + idx, 0.18, 'sine');
          });
          slashBursts.push({ x: it.x, y: it.y, r: 16, maxR: 125, color: '#FACC15', life: 0.44, maxLife: 0.44 });
          api.sfx('magic');
          api.particles(it.x, it.y, ['#FACC15', '#FEF08A', '#FFFFFF', '#FB7185'], 32);
          api.popupText(it.x, it.y - 20, `🌟 黃金彩蛋果 +${gain}！`, '#D97706');
          api.speak('切中黃金彩蛋果！超級加分！', { rate: 1.1 });
        } else {
          fxShake(api, Math.min(4.2, 1.4 + comboCount * 0.45));
          if (comboCount >= 2) {
            fxHitstop(api, Math.min(0.045, 0.018 + comboCount * 0.008));
            fxFlash(api, '#FFFFFF', 0.12);
          }
          api.sfx('slice');
          api.particles(it.x, it.y, [f.skin, f.flesh, '#FFFFFF'], 18);
          api.popupText(it.x, it.y - 14, `${f.name} +1`, f.skin);
        }

        heatLevel = Math.min(1, heatLevel + (it.isGolden ? 0.35 : 0.14));
        setAudioHeat(heatLevel);
        syncHUD();

        if (score >= goalScore) {
          won = true;
          fxFlash(api, '#FEF08A', 0.32);
          setAudioHeat(1);
          api.winLevel(3, score * 12, `刀法太神準了！總共拿到 ${score} 分順利過關！`);
        }
      }

      function handleBladePoint(px, py) {
        if (won) return;
        const speed = prevPointer ? Math.hypot(px - prevPointer.x, py - prevPointer.y) : 0;
        bladeTrail.push({ x: px, y: py, life: 0.24, maxLife: 0.24, hot: comboCount >= 2 });
        if (bladeTrail.length > 26) bladeTrail.shift();

        // 刀鋒霓虹能量火花粒子
        if (speed > 7) {
          bladeSparks.push({
            x: px + (Math.random() - 0.5) * 6,
            y: py + (Math.random() - 0.5) * 6,
            vx: (Math.random() - 0.5) * 70,
            vy: (Math.random() - 0.5) * 70 + 25,
            r: 2 + Math.random() * 2.5,
            color: comboCount >= 2 ? '#FDE047' : '#38BDF8',
            life: 0.24,
            maxLife: 0.24
          });
          if (bladeSparks.length > 42) bladeSparks.shift();
        }

        const x1 = prevPointer ? prevPointer.x : px;
        const y1 = prevPointer ? prevPointer.y : py;
        const cutAngle = Math.atan2(py - y1, px - x1);
        prevPointer = { x: px, y: py };

        for (let i = wholeItems.length - 1; i >= 0; i--) {
          const it = wholeItems[i];
          if (it.sliced) continue;
          const cp = closestPointOnSegment(it.x, it.y, x1, y1, px, py);
          if (cp.dist <= it.r + 12) {
            wholeItems.splice(i, 1);
            sliceObject(it, cutAngle);
          }
        }
      }

      api.onPointerDown((x, y) => {
        prevPointer = { x, y };
        handleBladePoint(x, y);
      });
      api.onPointerMove((x, y) => {
        handleBladePoint(x, y);
      });
      api.onPointerUp(() => {
        prevPointer = null;
      });

      api.onUpdate((dt) => {
        if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
        if (cheerTimer > 0) cheerTimer = Math.max(0, cheerTimer - dt);
        heatLevel = Math.max(0, heatLevel - dt * 0.08);
        setAudioHeat(heatLevel);

        // 結算連擊獎勵（連斬 Combo 觸發慢頓幀、閃光、衝擊波環與升調音階！）
        if (!won && comboTimer > 0) {
          comboTimer -= dt;
          if (comboTimer <= 0) {
            if (comboCount >= 2) {
              const isSuper = comboCount >= 3;
              const bonus = isSuper ? comboCount * 2 : comboCount;
              score += bonus;
              cheerTimer = isSuper ? 1.3 : 0.95;
              fxHitstop(api, isSuper ? 0.055 : 0.032);
              fxFlash(api, isSuper ? '#FEF08A' : '#FFFFFF', isSuper ? 0.28 : 0.16);
              fxShake(api, isSuper ? 5.2 : 3.2);
              slashBursts.push({
                x: lastComboX,
                y: Math.max(85, lastComboY),
                r: 14,
                maxR: isSuper ? 135 : 92,
                color: isSuper ? '#EC4899' : '#FACC15',
                life: 0.42,
                maxLife: 0.42
              });
              api.sfx(isSuper ? 'magic' : 'star');
              api.note(COMBO_SCALE[Math.min(COMBO_SCALE.length - 1, comboCount + 2)], 0.22, 'sine');
              if (isSuper) {
                api.particles(lastComboX, Math.max(85, lastComboY - 20), ['#FACC15', '#FB7185', '#38BDF8', '#4ADE80'], 34);
              }
              api.popupText(
                lastComboX,
                Math.max(85, lastComboY - 42),
                isSuper ? `🌈 超級 ${comboCount} 連切 COMBO +${bonus}！` : `🔥 ${comboCount}連切 Combo +${bonus}！`,
                isSuper ? '#EC4899' : '#F59E0B'
              );
              api.speak(isSuper ? `超級 ${comboCount} 連切大爆發！加 ${bonus} 分！` : `${comboCount}連切！加 ${bonus} 分！`, { rate: 1.1 });
              syncHUD();
              if (score >= goalScore) {
                won = true;
                api.winLevel(3, score * 12, `超強連擊！總共拿到 ${score} 分順利過關！`);
                return;
              }
            }
            comboCount = 0;
          }
        }

        if (!won) {
          waveTimer -= dt;
          if (waveTimer <= 0 && wholeItems.length < 3) {
            spawnWave(false);
            waveTimer = Math.max(0.82, 1.58 - lv * 0.06);
          }
        }

        for (let i = wholeItems.length - 1; i >= 0; i--) {
          const it = wholeItems[i];
          it.x += it.vx * dt;
          it.y += it.vy * dt;
          it.vy += 560 * dt;
          it.rot += it.vrot * dt;
          if (it.y > api.H + 85 && it.vy > 0) {
            wholeItems.splice(i, 1);
          }
        }

        for (let i = slicedHalves.length - 1; i >= 0; i--) {
          const h = slicedHalves[i];
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          h.vy += 650 * dt;
          h.rot += h.vrot * dt;
          h.life -= dt;
          if (h.life <= 0 || h.y > api.H + 90) slicedHalves.splice(i, 1);
        }

        for (let i = juiceSplats.length - 1; i >= 0; i--) {
          const sp = juiceSplats[i];
          sp.alpha -= dt * 0.04;
          sp.dripLen = Math.min(sp.r * 1.45, sp.dripLen + sp.dripSpd * dt);
          if (sp.alpha <= 0) juiceSplats.splice(i, 1);
        }

        for (let i = juiceDrops.length - 1; i >= 0; i--) {
          const jd = juiceDrops[i];
          jd.vy += 640 * dt;
          jd.x += jd.vx * dt;
          jd.y += jd.vy * dt;
          jd.life -= dt;
          if (jd.life <= 0) juiceDrops.splice(i, 1);
        }

        for (let i = cutFlashes.length - 1; i >= 0; i--) {
          cutFlashes[i].life -= dt;
          if (cutFlashes[i].life <= 0) cutFlashes.splice(i, 1);
        }

        for (let i = slashBursts.length - 1; i >= 0; i--) {
          slashBursts[i].life -= dt;
          if (slashBursts[i].life <= 0) slashBursts.splice(i, 1);
        }

        for (let i = bladeTrail.length - 1; i >= 0; i--) {
          bladeTrail[i].life -= dt;
          if (bladeTrail[i].life <= 0) bladeTrail.splice(i, 1);
        }

        for (let i = bladeSparks.length - 1; i >= 0; i--) {
          const bs = bladeSparks[i];
          bs.x += bs.vx * dt;
          bs.y += bs.vy * dt;
          bs.life -= dt;
          if (bs.life <= 0) bladeSparks.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        ctx.save();
        if (shakeTimer > 0) {
          ctx.translate((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
        }

        api.draw.bg(ctx, 'wood', elapsed);

        // 日式道場木板拼縫與柔和暖燈籠光暈
        ctx.save();
        ctx.strokeStyle = 'rgba(146, 64, 14, 0.14)';
        ctx.lineWidth = 2;
        for (let bx = 80; bx < api.W; bx += 160) {
          ctx.beginPath();
          ctx.moveTo(bx, 0);
          ctx.lineTo(bx, 448);
          ctx.stroke();
        }
        // 左右上緣溫馨日式小燈籠（位於不擋 HUD 的視覺角落）
        [44, 560].forEach((lx, idx) => {
          const swing = Math.sin(elapsed * 2.1 + idx * 1.4) * 3;
          const halo = ctx.createRadialGradient(lx + swing, 42, 4, lx + swing, 42, 48);
          halo.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
          halo.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(lx + swing, 42, 48, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(lx, 0);
          ctx.lineTo(lx + swing, 24);
          ctx.stroke();
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.ellipse(lx + swing, 38, 12, 16, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(lx + swing - 6, 22, 12, 4);
          ctx.fillRect(lx + swing - 6, 51, 12, 4);
        });
        ctx.restore();

        // 日式木質水果道場料理台邊框與角落加油小廚師、鮮果木桶
        ctx.save();
        ctx.fillStyle = '#B45309';
        ctx.fillRect(-56, 0, 24, api.H);
        ctx.fillRect(api.W + 32, 0, 24, api.H);
        const deskGrad = ctx.createLinearGradient(0, 448, 0, api.H);
        deskGrad.addColorStop(0, '#D97706');
        deskGrad.addColorStop(1, '#78350F');
        ctx.fillStyle = deskGrad;
        ctx.fillRect(-60, 448, api.W + 120, api.H - 448);
        ctx.fillStyle = '#FCD34D';
        ctx.fillRect(-60, 448, api.W + 120, 5);

        // 左下角：道場鮮果木桶插畫
        ctx.save();
        ctx.translate(64, 438);
        api.draw.glossyBall(ctx, -18, -16, 16, '#16A34A', '#FFFFFF');
        api.draw.glossyBall(ctx, 16, -15, 15, '#F97316', '#FFFFFF');
        api.draw.glossyBall(ctx, 0, -24, 16, '#DC2626', '#FFFFFF');
        api.draw.roundRect(ctx, -40, -8, 80, 32, 8, '#92400E', '#451A03', 3);
        ctx.fillStyle = '#FBBF24';
        ctx.fillRect(-40, 2, 80, 5);
        ctx.restore();

        // 右下角：綁著紅色必勝忍者頭帶的可愛料理小達人角色
        ctx.save();
        const jumpY = cheerTimer > 0 ? Math.abs(Math.sin(elapsed * 16)) * 12 : Math.sin(elapsed * 3) * 3;
        ctx.translate(736, 428 - jumpY);
        api.draw.roundRect(ctx, -24, 6, 48, 34, 12, '#1E293B', '#FFFFFF', 2.5);
        ctx.fillStyle = '#FDE68A';
        ctx.strokeStyle = '#B45309';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, -12, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 紅色忍者必勝頭帶與飄動綁帶
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-22, -26, 44, 8);
        ctx.beginPath();
        ctx.moveTo(20, -24);
        ctx.lineTo(35, -30 + Math.sin(elapsed * 8) * 4);
        ctx.lineTo(32, -18 + Math.sin(elapsed * 8) * 4);
        ctx.closePath();
        ctx.fill();
        api.draw.cuteFace(ctx, 0, -9, 20, cheerTimer > 0 ? 'excited' : 'happy');
        if (cheerTimer > 0.1) {
          api.draw.star(ctx, -28, -32, 8, 3.5, 5, '#FACC15', '#FFFFFF');
          api.draw.star(ctx, 26, -34, 7, 3, 5, '#FACC15', '#FFFFFF');
        }
        ctx.restore();
        ctx.restore();

        // 多層牆面果汁漬與重力自然垂流滴落痕
        juiceSplats.forEach(sp => {
          ctx.save();
          ctx.globalAlpha = Math.max(0, sp.alpha);
          ctx.fillStyle = sp.color;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, safeR(sp.r), 0, Math.PI * 2);
          ctx.fill();
          if (sp.droplets) {
            sp.droplets.forEach(dr => {
              ctx.beginPath();
              ctx.arc(sp.x + dr.dx, sp.y + dr.dy, safeR(dr.r), 0, Math.PI * 2);
              ctx.fill();
            });
          }
          // 垂流滴落流痕
          if (sp.dripLen > 2) {
            ctx.strokeStyle = sp.color;
            ctx.lineWidth = Math.max(3, sp.r * 0.22);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(sp.x - sp.r * 0.24, sp.y + sp.r * 0.45);
            ctx.lineTo(sp.x - sp.r * 0.24, sp.y + sp.r * 0.45 + sp.dripLen);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(sp.x - sp.r * 0.24, sp.y + sp.r * 0.45 + sp.dripLen, safeR(sp.r * 0.15, 2), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });

        // 右上角手繪紅寶石愛心生命條
        api.draw.roundRect(ctx, 610, 14, 172, 46, 23, 'rgba(255,255,255,0.92)', '#FB7185', 3);
        for (let i = 0; i < 3; i++) {
          drawNinjaHeart(ctx, 646 + i * 48, 37, 14, i < lives);
        }

        // 已切開的左右半塊水果（帶立體果肉切面、白邊與果籽細節）
        slicedHalves.forEach(h => {
          const r = safeR(h.r);
          ctx.save();
          ctx.translate(h.x, h.y);
          ctx.rotate(h.rot);
          ctx.beginPath();
          if (h.side < 0) {
            ctx.arc(0, 0, r, Math.PI * 0.5, Math.PI * 1.5);
          } else {
            ctx.arc(0, 0, r, -Math.PI * 0.5, Math.PI * 0.5);
          }
          ctx.closePath();
          ctx.fillStyle = h.fruit.flesh;
          ctx.fill();
          ctx.lineWidth = 6;
          ctx.strokeStyle = h.fruit.skin;
          ctx.stroke();
          // 果肉高光與小果籽
          ctx.fillStyle = 'rgba(255,255,255,0.42)';
          ctx.beginPath();
          ctx.arc(h.side * r * 0.26, -r * 0.2, safeR(r * 0.24), 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(30,41,59,0.58)';
          [-0.35, 0, 0.35].forEach(ky => {
            ctx.beginPath();
            ctx.arc(h.side * r * 0.42, ky * r, 2.3, 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.restore();
        });

        // 整顆飛行水果、黃金彩蛋果與紫黑炸彈
        wholeItems.forEach(it => {
          const r = safeR(it.r);
          if (it.isBomb) {
            // 危險紅光脈衝外環
            ctx.save();
            const warnR = safeR(r + 8 + Math.sin(elapsed * 14) * 4);
            ctx.strokeStyle = 'rgba(239,68,68,0.55)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(it.x, it.y, warnR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
            api.draw.glossyBall(ctx, it.x, it.y, r, '#312E81', '#EF4444');
            api.draw.emoji(ctx, '💣', it.x, it.y, 52, it.rot * 0.4);
            const sx = it.x + Math.cos(it.rot * 0.4 - 0.8) * (r + 6);
            const sy = it.y + Math.sin(it.rot * 0.4 - 0.8) * (r + 6);
            api.draw.star(ctx, sx, sy, safeR(9 + Math.sin(elapsed * 25) * 3, 2), 4, 5, '#FACC15', '#EF4444');
          } else {
            if (it.isGolden) {
              ctx.save();
              const haloR = safeR(r * 1.48 + Math.sin(elapsed * 10) * 4);
              const gHalo = ctx.createRadialGradient(it.x, it.y, safeR(r * 0.3), it.x, it.y, haloR);
              gHalo.addColorStop(0, 'rgba(254, 240, 138, 0.78)');
              gHalo.addColorStop(1, 'rgba(250, 204, 21, 0)');
              ctx.fillStyle = gHalo;
              ctx.beginPath();
              ctx.arc(it.x, it.y, haloR, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
            api.draw.glossyBall(ctx, it.x, it.y, r, it.fruit.skin, it.isGolden ? '#FEF08A' : '#FFFFFF');
            api.draw.emoji(ctx, it.fruit.emoji, it.x, it.y, 54, it.rot);
            if (it.isGolden) {
              api.draw.star(ctx, it.x + r * 0.72, it.y - r * 0.72, 9, 4, 5, '#FEF08A', '#EA580C');
            }
          }
        });

        // 飛濺果汁液滴
        juiceDrops.forEach(jd => {
          const a = Math.max(0, jd.life / (jd.maxLife || 0.8));
          ctx.save();
          ctx.globalAlpha = a * 0.92;
          ctx.fillStyle = jd.color;
          ctx.beginPath();
          ctx.arc(jd.x, jd.y, safeR(jd.r * (0.4 + 0.6 * a)), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 瞬切刀光白閃斜線
        cutFlashes.forEach(cf => {
          const p = Math.max(0, cf.life / (cf.maxLife || 0.24));
          const halfL = cf.len * (0.65 + (1 - p) * 0.55) * 0.5;
          const dx = Math.cos(cf.angle) * halfL;
          const dy = Math.sin(cf.angle) * halfL;
          ctx.save();
          ctx.globalAlpha = p;
          ctx.lineCap = 'round';
          ctx.strokeStyle = cf.color;
          ctx.lineWidth = Math.max(2, 11 * p);
          ctx.beginPath();
          ctx.moveTo(cf.x - dx, cf.y - dy);
          ctx.lineTo(cf.x + dx, cf.y + dy);
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(1.2, 4.5 * p);
          ctx.beginPath();
          ctx.moveTo(cf.x - dx, cf.y - dy);
          ctx.lineTo(cf.x + dx, cf.y + dy);
          ctx.stroke();
          ctx.restore();
        });

        // 連斬 Combo 與黃金彩蛋爆裂衝擊波環
        slashBursts.forEach(sb => {
          const p = 1 - sb.life / (sb.maxLife || 0.42);
          const curR = safeR(sb.r + (sb.maxR - sb.r) * (1 - Math.pow(1 - p, 3)), 2);
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p) * 0.9;
          ctx.strokeStyle = sb.color;
          ctx.lineWidth = Math.max(1.5, 8 * (1 - p));
          ctx.beginPath();
          ctx.arc(sb.x, sb.y, curR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(1, 3 * (1 - p));
          ctx.beginPath();
          ctx.arc(sb.x, sb.y, safeR(curR * 0.84, 1.5), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 刀鋒霓虹能量火花粒子
        bladeSparks.forEach(bs => {
          const a = Math.max(0, bs.life / (bs.maxLife || 0.24));
          ctx.save();
          ctx.globalAlpha = a;
          ctx.fillStyle = bs.color;
          ctx.beginPath();
          ctx.arc(bs.x, bs.y, safeR(bs.r * a), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 次世代霓虹三層能量發光刀軌殘影＋刀尖星芒
        if (bladeTrail.length >= 2) {
          for (let i = 1; i < bladeTrail.length; i++) {
            const p0 = bladeTrail[i - 1];
            const p1 = bladeTrail[i];
            const ratio = Math.max(0.08, p1.life / (p1.maxLife || 0.24));
            const hue = p1.hot ? Math.round((40 + i * 12) % 65) : Math.round((i * 22 + elapsed * 320) % 360);
            ctx.save();
            ctx.lineCap = 'round';
            // 外層柔和霓虹發光殘影暈
            ctx.strokeStyle = `hsla(${hue}, 100%, 60%, ${(ratio * 0.34).toFixed(2)})`;
            ctx.lineWidth = 28 * ratio;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            // 中層電漿能量主軌
            ctx.strokeStyle = `hsla(${hue}, 96%, 62%, ${(ratio * 0.88).toFixed(2)})`;
            ctx.lineWidth = 15 * ratio;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            // 內層熾白高光刀鋒
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 6 * ratio;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
            ctx.restore();
          }
          const tip = bladeTrail[bladeTrail.length - 1];
          if (tip && tip.life > 0.08) {
            api.draw.star(ctx, tip.x, tip.y, 12, 4.5, 4, '#FFFFFF', '#FDE047');
          }
        }

        ctx.restore();
      });
    }
  });

  // ===========================================================================
  // 013 割繩子餵怪獸 (Cut the Rope 擺盪物理版 — 3A 旗艦升級)
  // ===========================================================================
  registerGame({
    id: 'g013',
    num: 13,
    title: '割繩子餵怪獸',
    category: 'mobile',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'App Store 經典',
    icon: '🍬',
    bgmTrack: 2,
    controlsHint: '按住滑鼠劃過繩索（或直接點繩索）剪斷它，收集星星並讓棒棒糖掉進小綠怪嘴裡！',
    rulesText: '看準擺盪角度剪斷繩索，讓甜甜的棒棒糖吃到金星星，最後掉進下方小綠怪的嘴巴裡！',
    setup(api) {
      // 10 關精心設計的繩索、星星、漂浮泡泡與小綠怪座標配置
      const STAGE_CONFIGS = [
        // Lv 1: 單繩正上方直落教學
        {
          candy: { x: 400, y: 155, vx: 60 },
          frog: { x: 400, y: 432 },
          ropes: [{ ax: 400, ay: 55, len: 105 }],
          stars: [{ x: 400, y: 245 }, { x: 400, y: 310 }, { x: 400, y: 368 }],
          bubbles: []
        },
        // Lv 2: 雙繩對稱拉住，先剪一條擺過去再剪另一條
        {
          candy: { x: 310, y: 165, vx: 0 },
          frog: { x: 485, y: 432 },
          ropes: [{ ax: 240, ay: 65, len: 130 }, { ax: 485, ay: 65, len: 195 }],
          stars: [{ x: 395, y: 215 }, { x: 485, y: 270 }, { x: 485, y: 350 }],
          bubbles: []
        },
        // Lv 3: 左右雙繩擺盪入左下怪獸
        {
          candy: { x: 495, y: 155, vx: 0 },
          frog: { x: 295, y: 432 },
          ropes: [{ ax: 295, ay: 62, len: 210 }, { ax: 565, ay: 62, len: 125 }],
          stars: [{ x: 400, y: 225 }, { x: 295, y: 278 }, { x: 295, y: 355 }],
          bubbles: []
        },
        // Lv 4: 三條繩索階梯接力
        {
          candy: { x: 255, y: 145, vx: 0 },
          frog: { x: 525, y: 432 },
          ropes: [
            { ax: 215, ay: 58, len: 110 },
            { ax: 385, ay: 58, len: 165 },
            { ax: 525, ay: 78, len: 265 }
          ],
          stars: [{ x: 345, y: 215 }, { x: 465, y: 295 }, { x: 525, y: 358 }],
          bubbles: []
        },
        // Lv 5: 漂浮泡泡登場！掉進泡泡往上升吃星，再點破泡泡掉進怪獸嘴裡
        {
          candy: { x: 400, y: 170, vx: 0 },
          frog: { x: 400, y: 435 },
          ropes: [{ ax: 400, ay: 60, len: 110 }],
          stars: [{ x: 400, y: 250 }, { x: 400, y: 125 }, { x: 400, y: 355 }],
          bubbles: [{ x: 400, y: 285 }]
        },
        // Lv 6: 雙繩擺盪進泡泡，飄到高處後點破落入右側怪獸
        {
          candy: { x: 270, y: 160, vx: 0 },
          frog: { x: 490, y: 432 },
          ropes: [{ ax: 210, ay: 62, len: 120 }, { ax: 490, ay: 62, len: 230 }],
          stars: [{ x: 380, y: 245 }, { x: 490, y: 175 }, { x: 490, y: 355 }],
          bubbles: [{ x: 490, y: 295 }]
        },
        // Lv 7: 三繩高擺幅精準剪繩
        {
          candy: { x: 555, y: 135, vx: 0 },
          frog: { x: 340, y: 432 },
          ropes: [
            { ax: 605, ay: 55, len: 105 },
            { ax: 460, ay: 55, len: 145 },
            { ax: 340, ay: 65, len: 245 }
          ],
          stars: [{ x: 475, y: 195 }, { x: 340, y: 310 }, { x: 340, y: 370 }],
          bubbles: []
        },
        // Lv 8: 左側擺入中央泡泡上升，再用上方短繩拉向怪獸
        {
          candy: { x: 260, y: 175, vx: 0 },
          frog: { x: 515, y: 432 },
          ropes: [
            { ax: 210, ay: 65, len: 125 },
            { ax: 390, ay: 65, len: 175 },
            { ax: 515, ay: 115, len: 215 }
          ],
          stars: [{ x: 390, y: 245 }, { x: 515, y: 295 }, { x: 515, y: 365 }],
          bubbles: []
        },
        // Lv 9: 雙繩加泡泡升降大挑戰
        {
          candy: { x: 520, y: 165, vx: 0 },
          frog: { x: 310, y: 432 },
          ropes: [{ ax: 575, ay: 60, len: 120 }, { ax: 310, ay: 60, len: 235 }],
          stars: [{ x: 420, y: 245 }, { x: 310, y: 165 }, { x: 310, y: 360 }],
          bubbles: [{ x: 310, y: 295 }]
        },
        // Lv 10: 終極三繩大擺盪王關
        {
          candy: { x: 225, y: 135, vx: 0 },
          frog: { x: 540, y: 432 },
          ropes: [
            { ax: 185, ay: 55, len: 108 },
            { ax: 365, ay: 55, len: 168 },
            { ax: 540, ay: 65, len: 260 }
          ],
          stars: [{ x: 345, y: 215 }, { x: 540, y: 195 }, { x: 540, y: 355 }],
          bubbles: [{ x: 540, y: 315 }]
        }
      ];

      const cfg = STAGE_CONFIGS[(api.level - 1) % STAGE_CONFIGS.length];
      let candy = null;
      let ropes = [];
      let stars = [];
      let bubbles = [];
      let starsGot = 0;
      let fed = false;
      let chewTimer = 0;
      const cutTrail = [];
      const cutSparks = [];
      const snappedRopes = [];
      const fxRings = [];
      const candyTrail = [];
      const confetti = [];
      let lastPt = null;

      api.onCleanup(() => setAudioHeat(0));

      function resetPuzzle(announce) {
        fed = false;
        chewTimer = 0;
        starsGot = 0;
        snappedRopes.length = 0;
        cutSparks.length = 0;
        fxRings.length = 0;
        candyTrail.length = 0;
        confetti.length = 0;
        setAudioHeat(0);
        candy = {
          x: cfg.candy.x,
          y: cfg.candy.y,
          vx: cfg.candy.vx || 0,
          vy: 0,
          r: 22,
          inBubble: false
        };
        ropes = cfg.ropes.map((r, i) => ({
          id: 'rope_' + i,
          ax: r.ax,
          ay: r.ay,
          len: r.len,
          tension: 0.5,
          cut: false
        }));
        stars = cfg.stars.map(s => ({ x: s.x, y: s.y, got: false }));
        bubbles = cfg.bubbles.map(b => ({ x: b.x, y: b.y, r: 34, used: false }));
        api.setScore(`星星 ${starsGot} / 3`, '餵飽小綠怪過關');
        if (announce) {
          const tip = cfg.bubbles.length > 0
            ? '剪斷繩索讓糖果飄進大泡泡，飛到小綠怪上方時點破泡泡掉進嘴裡！'
            : '滑鼠劃過或點擊繩索把它剪斷，讓棒棒糖掉進小綠怪的嘴巴裡！';
          api.setPrompt(tip, true);
        }
      }

      resetPuzzle(true);

      function cutRope(r, cutX, cutY) {
        if (r.cut || fed) return;
        r.cut = true;
        const mx = cutX !== undefined ? cutX : (r.ax + candy.x) * 0.5;
        const my = cutY !== undefined ? cutY : (r.ay + candy.y) * 0.5;
        // 紀錄兩截回彈收縮殘繩與十字刀痕光閃
        snappedRopes.push({ x1: r.ax, y1: r.ay, x2: mx, y2: my, life: 0.36, maxLife: 0.36 });
        snappedRopes.push({ x1: candy.x, y1: candy.y, x2: mx, y2: my, life: 0.32, maxLife: 0.32 });
        cutSparks.push({ x: mx, y: my, life: 0.28, maxLife: 0.28 });
        fxRings.push({ x: mx, y: my, r: 6, maxR: 42, color: '#FEF08A', life: 0.28, maxLife: 0.28 });
        fxShake(api, 1.8);
        api.sfx('slice');
        api.particles(mx, my, ['#FDE68A', '#D97706', '#FFFFFF'], 14);
      }

      api.onPointerDown((px, py) => {
        if (fed) return;
        // 右上角重試按鈕
        if (px >= 665 && px <= 782 && py >= 14 && py <= 58) {
          api.sfx('click');
          api.speak('重新掛好棒棒糖！');
          resetPuzzle(false);
          return;
        }
        // 點破包住糖果的泡泡
        if (candy.inBubble && Math.hypot(px - candy.x, py - candy.y) <= 46) {
          candy.inBubble = false;
          candy.vy = 20;
          fxRings.push({ x: candy.x, y: candy.y, r: 22, maxR: 72, color: '#7DD3FC', life: 0.36, maxLife: 0.36 });
          fxShake(api, 2.0);
          api.sfx('splash');
          api.particles(candy.x, candy.y, ['#7DD3FC', '#F472B6', '#FFFFFF'], 22);
          api.speak('戳破泡泡！');
          return;
        }
        // 點擊繩索也可直接剪斷
        for (let i = 0; i < ropes.length; i++) {
          const r = ropes[i];
          if (r.cut) continue;
          const cp = closestPointOnSegment(px, py, r.ax, r.ay, candy.x, candy.y);
          if (cp.dist <= 18) {
            cutRope(r, cp.x, cp.y);
            break;
          }
        }
        lastPt = { x: px, y: py };
        cutTrail.push({ x: px, y: py, life: 0.22, maxLife: 0.22 });
      });

      api.onPointerMove((px, py) => {
        if (fed || !api.pointer.down) return;
        cutTrail.push({ x: px, y: py, life: 0.22, maxLife: 0.22 });
        if (cutTrail.length > 20) cutTrail.shift();
        if (lastPt) {
          ropes.forEach(r => {
            if (!r.cut && segmentsIntersect(lastPt.x, lastPt.y, px, py, r.ax, r.ay, candy.x, candy.y)) {
              const cp = closestPointOnSegment((lastPt.x + px) * 0.5, (lastPt.y + py) * 0.5, r.ax, r.ay, candy.x, candy.y);
              cutRope(r, cp.x, cp.y);
            }
          });
        }
        lastPt = { x: px, y: py };
      });

      api.onPointerUp(() => {
        lastPt = null;
      });

      api.onUpdate((dt) => {
        for (let i = cutTrail.length - 1; i >= 0; i--) {
          cutTrail[i].life -= dt;
          if (cutTrail[i].life <= 0) cutTrail.splice(i, 1);
        }
        for (let i = cutSparks.length - 1; i >= 0; i--) {
          cutSparks[i].life -= dt;
          if (cutSparks[i].life <= 0) cutSparks.splice(i, 1);
        }
        for (let i = snappedRopes.length - 1; i >= 0; i--) {
          const sr = snappedRopes[i];
          sr.life -= dt;
          sr.x2 += (sr.x1 - sr.x2) * Math.min(1, dt * 11);
          sr.y2 += (sr.y1 - sr.y2) * Math.min(1, dt * 11) + 45 * dt;
          if (sr.life <= 0) snappedRopes.splice(i, 1);
        }
        for (let i = fxRings.length - 1; i >= 0; i--) {
          fxRings[i].life -= dt;
          if (fxRings[i].life <= 0) fxRings.splice(i, 1);
        }
        for (let i = candyTrail.length - 1; i >= 0; i--) {
          candyTrail[i].life -= dt;
          if (candyTrail[i].life <= 0) candyTrail.splice(i, 1);
        }
        for (let i = confetti.length - 1; i >= 0; i--) {
          const cf = confetti[i];
          cf.x += cf.vx * dt;
          cf.y += cf.vy * dt;
          cf.vy += 260 * dt;
          cf.vx *= 0.985;
          cf.rot += cf.vrot * dt;
          cf.life -= dt;
          if (cf.life <= 0) confetti.splice(i, 1);
        }

        if (fed) {
          chewTimer += dt;
          return;
        }

        const sub = 5;
        const sdt = dt / sub;
        for (let s = 0; s < sub; s++) {
          if (candy.inBubble) {
            candy.vy += (-260 - candy.vy) * 4 * sdt;
            candy.vx *= 0.94;
          } else {
            candy.vy += 640 * sdt;
            candy.vx *= 0.998;
          }
          candy.x += candy.vx * sdt;
          candy.y += candy.vy * sdt;

          // 繩索擺盪張力約束與即時張力記錄
          ropes.forEach(r => {
            if (r.cut) return;
            const dx = candy.x - r.ax;
            const dy = candy.y - r.ay;
            const dist = Math.hypot(dx, dy);
            r.tension = Math.max(0, Math.min(1, (dist / Math.max(10, r.len) - 0.82) / 0.18));
            if (dist > r.len && dist > 0.001) {
              const nx = dx / dist;
              const ny = dy / dist;
              candy.x = r.ax + nx * r.len;
              candy.y = r.ay + ny * r.len;
              r.tension = 1;
              const vDot = candy.vx * nx + candy.vy * ny;
              if (vDot > 0) {
                candy.vx -= nx * vDot * 0.98;
                candy.vy -= ny * vDot * 0.98;
              }
            }
          });
        }

        // 糖果快速擺盪時留下的甜美糖霜星塵尾跡
        if (Math.hypot(candy.vx, candy.vy) > 95) {
          candyTrail.push({
            x: candy.x + (Math.random() - 0.5) * 8,
            y: candy.y + (Math.random() - 0.5) * 8,
            r: 3 + Math.random() * 3.5,
            color: candy.inBubble ? '#7DD3FC' : '#F472B6',
            life: 0.34,
            maxLife: 0.34
          });
          if (candyTrail.length > 24) candyTrail.shift();
        }

        // 碰到漂浮泡泡：吸進泡泡中心並穩定垂直上升
        bubbles.forEach(b => {
          if (!b.used && Math.hypot(candy.x - b.x, candy.y - b.y) <= 38) {
            b.used = true;
            candy.inBubble = true;
            candy.x = b.x;
            candy.vx *= 0.12;
            candy.vy = -80;
            fxRings.push({ x: b.x, y: b.y, r: 18, maxR: 62, color: '#BAE6FD', life: 0.36, maxLife: 0.36 });
            api.sfx('pop');
            api.speak('飄起來囉！飛到怪獸上面記得點破泡泡喔！');
          }
        });

        // 吃到金星星（光環吸收＋遞增音階）
        stars.forEach(st => {
          if (!st.got && Math.hypot(candy.x - st.x, candy.y - st.y) <= 38) {
            st.got = true;
            starsGot++;
            fxRings.push({ x: st.x, y: st.y, r: 10, maxR: 58, color: '#FACC15', life: 0.40, maxLife: 0.40 });
            fxShake(api, 1.8);
            api.sfx('star');
            api.note(67 + starsGot * 4, 0.2, 'sine');
            api.particles(st.x, st.y, ['#FACC15', '#FEF08A', '#FFFFFF'], 22);
            api.popupText(st.x, st.y - 16, '⭐ 星星 +1', '#EAB308');
            api.setScore(`星星 ${starsGot} / 3`, '餵飽小綠怪過關');
            setAudioHeat(Math.min(0.85, starsGot * 0.28));
          }
        });

        // 檢查是否掉進小綠怪嘴巴（彩紙大爆發＋幸福滿足咀嚼！）
        if (Math.hypot(candy.x - cfg.frog.x, candy.y - (cfg.frog.y - 6)) <= 46) {
          fed = true;
          fxHitstop(api, 0.042);
          fxFlash(api, '#FFFBEB', 0.26);
          fxShake(api, 3.6);
          setAudioHeat(1);
          api.sfx('correct');
          [60, 64, 67, 72].forEach((m, i) => api.note(m + i * 0.01, 0.24, 'triangle'));
          fxRings.push({ x: cfg.frog.x, y: cfg.frog.y - 8, r: 16, maxR: 115, color: '#4ADE80', life: 0.52, maxLife: 0.52 });
          // 慶祝彩紙飄帶與小愛心爆發
          const cols = ['#FB7185', '#FACC15', '#38BDF8', '#4ADE80', '#A78BFA', '#FB923C'];
          for (let k = 0; k < 34; k++) {
            const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 2.1;
            const spd = 120 + Math.random() * 230;
            confetti.push({
              x: cfg.frog.x + (Math.random() - 0.5) * 24,
              y: cfg.frog.y - 16,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 60,
              w: 6 + Math.random() * 5,
              h: 4 + Math.random() * 3,
              rot: Math.random() * Math.PI * 2,
              vrot: (Math.random() - 0.5) * 12,
              color: cols[k % cols.length],
              isHeart: k % 6 === 0,
              life: 0.9 + Math.random() * 0.4,
              maxLife: 1.3
            });
          }
          api.particles(cfg.frog.x, cfg.frog.y - 10, ['#4ADE80', '#FACC15', '#FB7185', '#38BDF8'], 32);
          api.popupText(cfg.frog.x, cfg.frog.y - 55, '🍬 阿姆阿姆好好吃！', '#16A34A');
          api.setTimeout(() => {
            api.winLevel(3, 100 + starsGot * 50, `太聰明了！小綠怪吃到棒棒糖，還收集到 ${starsGot} 顆星星！`);
          }, 680);
          return;
        }

        // 飛出邊界自動重擺糖果，不讓孩子挫折
        if (candy.y > api.H + 55 || candy.y < -65 || candy.x < -55 || candy.x > api.W + 55) {
          api.sfx('bounce');
          api.popupText(400, 240, '糖果飛走囉，自動幫你掛回原位！', '#EA580C');
          api.speak('差一點點！再試一次看準時機剪繩子喔！');
          resetPuzzle(false);
        }

        // 更新語音熱區（座標嚴格限制在畫布安全區內）
        api.clearHotspots();
        api.addHotspot('retry_btn', 665, 14, 117, 44, '重新擺好棒棒糖', null, false);
        api.addHotspot('frog_spot', Math.max(0, Math.min(716, cfg.frog.x - 42)), Math.max(0, Math.min(416, cfg.frog.y - 42)), 84, 84, '肚子餓的小綠怪，把棒棒糖送進牠嘴裡', null, true);
        const cxH = Math.max(4, Math.min(api.W - 60, candy.x - 28));
        const cyH = Math.max(4, Math.min(api.H - 60, candy.y - 28));
        api.addHotspot('candy_spot', cxH, cyH, 56, 56, candy.inBubble ? '點一下戳破泡泡讓糖果往下掉' : '甜甜的彩色棒棒糖', null, false);
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'candy', elapsed);

        // 右上角重試膠囊鈕
        api.draw.pillButton(ctx, 665, 14, 117, 42, '🔄 重擺', '#F59E0B', '#FFFFFF', false);

        // 場上尚未使用的七彩透明高光泡泡（旋轉彩虹膜流光＋柔和漂浮呼吸）
        bubbles.forEach((b, bIdx) => {
          if (b.used) return;
          const bobY = b.y + Math.sin(elapsed * 2.8 + bIdx) * 4;
          const br = safeR(b.r * (1 + Math.sin(elapsed * 3.6 + bIdx) * 0.035));
          ctx.save();
          // 外圍柔和星光光暈
          const outerG = ctx.createRadialGradient(b.x, bobY, safeR(br * 0.65), b.x, bobY, safeR(br * 1.38));
          outerG.addColorStop(0, 'rgba(125,211,252,0.28)');
          outerG.addColorStop(1, 'rgba(125,211,252,0)');
          ctx.fillStyle = outerG;
          ctx.beginPath();
          ctx.arc(b.x, bobY, safeR(br * 1.38), 0, Math.PI * 2);
          ctx.fill();

          const bg = ctx.createRadialGradient(b.x - br * 0.32, bobY - br * 0.32, 2.5, b.x, bobY, br);
          bg.addColorStop(0, 'rgba(255,255,255,0.92)');
          bg.addColorStop(0.55, 'rgba(125,211,252,0.44)');
          bg.addColorStop(0.85, 'rgba(244,114,182,0.50)');
          bg.addColorStop(1, 'rgba(167,139,250,0.75)');
          ctx.fillStyle = bg;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(b.x, bobY, br, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // 旋轉彩虹薄膜流光弧
          ctx.save();
          ctx.translate(b.x, bobY);
          ctx.rotate(elapsed * 1.4 + bIdx);
          ctx.strokeStyle = 'rgba(253,224,71,0.55)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, safeR(br * 0.82), 0.2, 1.35);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(244,114,182,0.55)';
          ctx.beginPath();
          ctx.arc(0, 0, safeR(br * 0.82), 3.3, 4.4);
          ctx.stroke();
          ctx.restore();

          // 左上高光與迷你伴隨泡泡
          ctx.fillStyle = 'rgba(255,255,255,0.88)';
          ctx.beginPath();
          ctx.ellipse(b.x - br * 0.35, bobY - br * 0.35, safeR(br * 0.24), safeR(br * 0.12), -0.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(b.x + br * 0.72, bobY - br * 0.58, 6.5, 0, Math.PI * 2);
          ctx.arc(b.x - br * 0.68, bobY + br * 0.52, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 旋轉金光星星（附柔光暈＋旋轉星芒光芒）
        stars.forEach((st, i) => {
          if (st.got) return;
          const pulse = 1 + Math.sin(elapsed * 4.2 + i) * 0.11;
          ctx.save();
          ctx.translate(st.x, st.y);
          const sg = ctx.createRadialGradient(0, 0, 3, 0, 0, safeR(34 * pulse));
          sg.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
          sg.addColorStop(0.6, 'rgba(250, 204, 21, 0.24)');
          sg.addColorStop(1, 'rgba(250, 204, 21, 0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(0, 0, safeR(34 * pulse), 0, Math.PI * 2);
          ctx.fill();
          // 慢速旋轉背景光線
          ctx.save();
          ctx.rotate(elapsed * 1.1 + i);
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.65)';
          ctx.lineWidth = 2;
          for (let k = 0; k < 4; k++) {
            const a = k * Math.PI * 0.5;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
            ctx.lineTo(Math.cos(a) * 28, Math.sin(a) * 28);
            ctx.stroke();
          }
          ctx.restore();
          ctx.rotate(Math.sin(elapsed * 2.5 + i) * 0.18);
          api.draw.star(ctx, 0, 0, safeR(22 * pulse), safeR(10 * pulse), 5, '#FACC15', '#CA8A04');
          api.draw.star(ctx, -3, -3, safeR(8 * pulse), safeR(3.5 * pulse), 4, 'rgba(255,255,255,0.75)');
          ctx.restore();
        });

        // 繩索物理張力（鬆弛垂弧 vs 繃緊發光微張力）與固定金屬鉚釘
        ropes.forEach(r => {
          if (!r.cut && !fed) {
            const dx = candy.x - r.ax;
            const dy = candy.y - r.ay;
            const dist = Math.hypot(dx, dy);
            const slack = Math.max(0, r.len - dist);
            const midX = (r.ax + candy.x) * 0.5;
            const midY = (r.ay + candy.y) * 0.5 + Math.min(34, slack * 0.45);
            const taut = r.tension || 0;

            ctx.save();
            // 張力滿載時泛出柔和暖金微光
            if (taut > 0.35) {
              ctx.strokeStyle = `rgba(254, 240, 138, ${(taut * 0.52).toFixed(2)})`;
              ctx.lineWidth = 12;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(r.ax, r.ay);
              ctx.quadraticCurveTo(midX, midY, candy.x, candy.y);
              ctx.stroke();
            }

            ctx.strokeStyle = taut > 0.8 ? '#B45309' : '#92400E';
            ctx.lineWidth = 6.5 - taut * 1.0;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(r.ax, r.ay);
            ctx.quadraticCurveTo(midX, midY, candy.x, candy.y);
            ctx.stroke();

            ctx.setLineDash([5, 5]);
            ctx.strokeStyle = taut > 0.7 ? '#FEF08A' : '#FDE68A';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(r.ax, r.ay);
            ctx.quadraticCurveTo(midX, midY, candy.x, candy.y);
            ctx.stroke();
            ctx.restore();
          }
          // 立體金屬鉚釘掛環
          ctx.save();
          ctx.strokeStyle = 'rgba(255,255,255,0.65)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(r.ax, r.ay, 16, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          api.draw.glossyBall(ctx, r.ax, r.ay, 12, '#64748B', '#FFFFFF');
        });

        // 剛被剪斷的回彈殘繩
        snappedRopes.forEach(sr => {
          const a = Math.max(0, sr.life / (sr.maxLife || 0.34));
          ctx.save();
          ctx.globalAlpha = a;
          ctx.strokeStyle = '#92400E';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sr.x1, sr.y1);
          ctx.lineTo(sr.x2, sr.y2);
          ctx.stroke();
          ctx.restore();
        });

        // 繪製下方精緻可愛小綠怪（待機呼吸＋定時眨眼＋張嘴期待追蹤糖果＋咀嚼滿足彎月笑眼！）
        const fx = cfg.frog.x;
        const fy = cfg.frog.y;
        const distToCandy = Math.hypot(candy.x - fx, candy.y - fy);
        const mouthOpen = !fed && distToCandy < 168;
        const breath = fed
          ? Math.sin(chewTimer * 18) * 0.08
          : Math.sin(elapsed * 3.1) * 0.038;
        const hopY = fed ? -Math.abs(Math.sin(chewTimer * 12)) * 13 : 0;
        const isBlinking = !fed && !mouthOpen && (elapsed % 3.4) > 3.24;

        // 底座粉色軟墊＋投影
        ctx.save();
        ctx.fillStyle = 'rgba(15,23,42,0.14)';
        ctx.beginPath();
        ctx.ellipse(fx, fy + 40, 56, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        api.draw.roundRect(ctx, fx - 54, fy + 28, 108, 16, 8, '#F472B6', '#FFFFFF', 2.5);

        ctx.save();
        ctx.translate(fx, fy + hopY);
        ctx.scale(1 - breath * 0.65, 1 + breath);

        // 頭頂搖晃小觸角與圓滾滾小腳丫
        ctx.strokeStyle = '#15803D';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, -34);
        ctx.quadraticCurveTo(6, -46, 2 + Math.sin(elapsed * (mouthOpen ? 10 : 5)) * 4.5, -50);
        ctx.stroke();
        api.draw.glossyBall(ctx, 2 + Math.sin(elapsed * (mouthOpen ? 10 : 5)) * 4.5, -51, 6.5, '#86EFAC', '#15803D');

        ctx.fillStyle = '#16A34A';
        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = 3;
        [-22, 22].forEach(lx => {
          ctx.beginPath();
          ctx.ellipse(lx, 30, 12, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        // 圓滾滾翠綠身體
        const fg = ctx.createRadialGradient(-10, -10, 4, 0, 0, 38);
        fg.addColorStop(0, '#86EFAC');
        fg.addColorStop(0.55, '#22C55E');
        fg.addColorStop(1, '#16A34A');
        ctx.fillStyle = fg;
        ctx.strokeStyle = '#15803D';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 兩隻小短手（張嘴期待或吃到開心時會舉高搖擺！）
        const handLift = mouthOpen ? -14 - Math.sin(elapsed * 12) * 3 : (fed ? -16 - Math.abs(Math.sin(chewTimer * 12)) * 5 : 8);
        [-34, 34].forEach(hx => {
          ctx.beginPath();
          ctx.arc(hx, handLift, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        // 粉紅腮紅（咀嚼時鼓鼓變大）
        const cheekScale = fed ? 1.25 + Math.sin(chewTimer * 18) * 0.15 : 1;
        ctx.fillStyle = 'rgba(251,113,133,0.62)';
        ctx.beginPath();
        ctx.ellipse(-22, 2, safeR(6.5 * cheekScale), safeR(4.2 * cheekScale), 0, 0, Math.PI * 2);
        ctx.ellipse(22, 2, safeR(6.5 * cheekScale), safeR(4.2 * cheekScale), 0, 0, Math.PI * 2);
        ctx.fill();

        // 兩顆靈活大眼睛（待機自然眨眼／期待眼光追蹤／吃到滿足彎月眼）
        const lookAng = Math.atan2(candy.y - fy, candy.x - fx);
        [-13, 13].forEach(ex => {
          if (fed) {
            ctx.strokeStyle = '#14532D';
            ctx.lineWidth = 3.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(ex, -11, 8, Math.PI * 1.12, Math.PI * 1.88);
            ctx.stroke();
          } else if (isBlinking) {
            ctx.strokeStyle = '#14532D';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(ex - 8, -14);
            ctx.lineTo(ex + 8, -14);
            ctx.stroke();
          } else {
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(ex, -14, mouthOpen ? 12 : 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#14532D';
            ctx.lineWidth = 1.8;
            ctx.stroke();
            ctx.fillStyle = '#0F172A';
            ctx.beginPath();
            ctx.arc(ex + Math.cos(lookAng) * 4.2, -14 + Math.sin(lookAng) * 4.2, mouthOpen ? 5.6 : 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(ex + Math.cos(lookAng) * 4.2 - 1.6, -15.6 + Math.sin(lookAng) * 4.2, 1.9, 0, Math.PI * 2);
            ctx.fill();
          }
        });

        // 嘴巴表情（期待張嘴 / 咀嚼滿足 / 溫柔微笑）
        if (mouthOpen) {
          ctx.fillStyle = '#991B1B';
          ctx.beginPath();
          ctx.arc(0, 11, 17.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.ellipse(0, 20, 10, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(-10, -5, 7, 6);
          ctx.fillRect(3, -5, 7, 6);
        } else if (fed) {
          const chewOpen = Math.abs(Math.sin(chewTimer * 14));
          ctx.fillStyle = '#991B1B';
          ctx.beginPath();
          ctx.ellipse(0, 11, 12, safeR(3 + chewOpen * 7, 2), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#14532D';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(0, 6, 14, 0.12 * Math.PI, 0.88 * Math.PI);
          ctx.stroke();
        } else {
          ctx.strokeStyle = '#14532D';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 8, 11, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }
        ctx.restore();

        // 糖果星塵尾跡
        candyTrail.forEach(ct => {
          const a = Math.max(0, ct.life / (ct.maxLife || 0.34));
          ctx.save();
          ctx.globalAlpha = a * 0.72;
          ctx.fillStyle = ct.color;
          ctx.beginPath();
          ctx.arc(ct.x, ct.y, safeR(ct.r * a), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 手繪紅白漩渦波板糖與包覆七彩泡泡
        if (!fed) {
          ctx.save();
          ctx.translate(candy.x, candy.y);
          ctx.rotate(elapsed * 1.4);
          api.draw.glossyBall(ctx, 0, 0, safeR(candy.r), '#EC4899', '#FFFFFF');
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3.5;
          for (let k = 0; k < 4; k++) {
            const a = k * Math.PI * 0.5;
            ctx.beginPath();
            ctx.arc(0, 0, safeR(candy.r * 0.62), a, a + 0.85);
            ctx.stroke();
          }
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (candy.inBubble) {
            ctx.save();
            const cbg = ctx.createRadialGradient(candy.x - 10, candy.y - 10, 3, candy.x, candy.y, 35);
            cbg.addColorStop(0, 'rgba(255,255,255,0.72)');
            cbg.addColorStop(0.6, 'rgba(125,211,252,0.38)');
            cbg.addColorStop(1, 'rgba(244,114,182,0.56)');
            ctx.fillStyle = cbg;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(candy.x, candy.y, 35, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }

        // 光環特效（剪繩／吃星／破泡／吃糖）
        fxRings.forEach(rg => {
          const p = 1 - rg.life / (rg.maxLife || 0.36);
          const curR = safeR(rg.r + (rg.maxR - rg.r) * (1 - Math.pow(1 - p, 3)), 2);
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p) * 0.88;
          ctx.strokeStyle = rg.color;
          ctx.lineWidth = Math.max(1.5, 6 * (1 - p));
          ctx.beginPath();
          ctx.arc(rg.x, rg.y, curR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 切繩十字閃光星芒
        cutSparks.forEach(cs => {
          const a = Math.max(0, cs.life / (cs.maxLife || 0.28));
          api.draw.star(ctx, cs.x, cs.y, safeR(20 * a + 4, 2), safeR(5 * a + 1, 1), 4, '#FFFFFF', '#38BDF8');
        });

        // 吃糖果彩紙與漂浮愛心爆發
        confetti.forEach(cf => {
          const a = Math.max(0, Math.min(1, cf.life / (cf.maxLife || 1.2) * 1.4));
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(cf.x, cf.y);
          ctx.rotate(cf.rot);
          ctx.fillStyle = cf.color;
          if (cf.isHeart) {
            const hr = 6;
            ctx.beginPath();
            ctx.moveTo(0, hr * 0.8);
            ctx.bezierCurveTo(-hr * 1.2, 0, -hr, -hr, 0, -hr * 0.3);
            ctx.bezierCurveTo(hr, -hr, hr * 1.2, 0, 0, hr * 0.8);
            ctx.fill();
          } else {
            ctx.fillRect(-cf.w * 0.5, -cf.h * 0.5, cf.w, cf.h);
          }
          ctx.restore();
        });

        // 閃光發光切繩刀痕（外層青光＋熾白刀鋒）
        if (cutTrail.length >= 2) {
          for (let i = 1; i < cutTrail.length; i++) {
            const p0 = cutTrail[i - 1];
            const p1 = cutTrail[i];
            const ratio = Math.max(0.1, p1.life / (p1.maxLife || 0.22));
            ctx.save();
            ctx.lineCap = 'round';
            ctx.strokeStyle = `rgba(56, 189, 248, ${(ratio * 0.55).toFixed(2)})`;
            ctx.lineWidth = 14 * ratio;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 5 * ratio;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
            ctx.restore();
          }
        }
      });
    }
  });

  // ===========================================================================
  // 014 憤怒小鳥彈弓王 (Angry Birds 拋物線與木塊塔物理版 — 3A 旗艦升級)
  // ===========================================================================
  registerGame({
    id: 'g014',
    num: 14,
    title: '憤怒小鳥彈弓王',
    category: 'mobile',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: '全球下載破億',
    icon: '🐦',
    bgmTrack: 9,
    controlsHint: '按住左側彈弓上的小鳥往後拖曳，看準白色拋物線放開發射，撞倒木塔消滅全部綠豬！',
    rulesText: '用滑鼠把彈弓往後拉，瞄準右邊城堡裡的壞壞綠豬發射！打倒所有綠豬就過關！',
    setup(api) {
      const GROUND_Y = 438;
      const SLING = { x: 148, y: 332, maxPull: 95, power: 7.4 };
      const GRAVITY = 560;

      const lv = api.level;
      let birdsLeft = 5 + Math.ceil(lv / 2);
      let score = 0;
      let dragging = false;
      let pullX = SLING.x;
      let pullY = SLING.y;
      let activeBird = null;
      let settleTimer = 0;
      let finished = false;
      let victoryCheer = 0;
      let trailTick = 0;

      const blocks = [];
      const pigs = [];
      const flightTrail = [];
      const feathers = [];
      const debris = [];
      const shockwaves = [];
      const skyBirds = [
        { x: 120, y: 88, spd: 22, phase: 0.4, scale: 0.9 },
        { x: 152, y: 102, spd: 20, phase: 1.8, scale: 0.72 },
        { x: 460, y: 68, spd: 18, phase: 3.1, scale: 0.85 },
        { x: 640, y: 112, spd: 24, phase: 4.5, scale: 0.68 }
      ];

      api.onCleanup(() => setAudioHeat(0));

      function spawnFeathers(x, y, isYellow, count) {
        const colA = isYellow ? '#FACC15' : '#EF4444';
        const colB = isYellow ? '#FEF08A' : '#FCA5A5';
        for (let k = 0; k < count; k++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 45 + Math.random() * 115;
          feathers.push({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 35,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 9,
            color: k % 2 === 0 ? colA : colB,
            life: 0.72 + Math.random() * 0.35,
            maxLife: 1.07
          });
        }
        if (feathers.length > 60) feathers.splice(0, feathers.length - 60);
      }

      function spawnDebris(x, y, mat, count) {
        for (let k = 0; k < count; k++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 95 + Math.random() * 220;
          debris.push({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 95,
            w: mat === 'ice' ? (8 + Math.random() * 8) : (12 + Math.random() * 12),
            h: mat === 'ice' ? (8 + Math.random() * 8) : (5 + Math.random() * 5),
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 14,
            mat,
            life: 0.68 + Math.random() * 0.36,
            maxLife: 1.04
          });
        }
        if (debris.length > 90) debris.splice(0, debris.length - 90);
      }

      // 根據關卡 1~10 建立不同層數與材質的木塊／冰塊／TNT 城堡與綠豬
      function buildFortress() {
        const baseX = 505;
        const floors = Math.min(3, 1 + Math.floor((lv + 1) / 3));
        const cols = lv <= 2 ? 1 : 2;
        const spanW = 104;

        for (let f = 0; f < floors; f++) {
          const floorBottom = GROUND_Y - f * 86;
          for (let c = 0; c < cols; c++) {
            const cx = baseX + c * spanW;
            const mat = (f + c + lv) % 3 === 0 ? 'ice' : 'wood';
            const hp = mat === 'ice' ? 45 : 65;
            // 左右立柱
            blocks.push({ x: cx - 38, y: floorBottom - 68, w: 18, h: 68, vx: 0, vy: 0, hp, maxHp: hp, mat });
            blocks.push({ x: cx + 20, y: floorBottom - 68, w: 18, h: 68, vx: 0, vy: 0, hp, maxHp: hp, mat });
            // 橫樑屋頂
            blocks.push({ x: cx - 44, y: floorBottom - 86, w: 88, h: 18, vx: 0, vy: 0, hp: 60, maxHp: 60, mat: 'wood' });
            // 樓層內的綠豬
            if (f === 0 || (lv >= 3 && (f + c) % 2 === 1)) {
              pigs.push({ x: cx, y: floorBottom - 20, r: 20, vx: 0, vy: 0, hp: 40, maxHp: 40 });
            }
          }
        }
        // 屋頂守衛綠豬與高關卡 TNT 炸藥箱
        pigs.push({ x: baseX + (cols - 1) * spanW * 0.5, y: GROUND_Y - floors * 86 - 20, r: 22, vx: 0, vy: 0, hp: 45, maxHp: 45 });
        if (lv >= 4) {
          blocks.push({
            x: baseX + cols * spanW - 18,
            y: GROUND_Y - 42,
            w: 42,
            h: 42,
            vx: 0,
            vy: 0,
            hp: 25,
            maxHp: 25,
            mat: 'tnt'
          });
          pigs.push({ x: baseX + cols * spanW + 46, y: GROUND_Y - 20, r: 20, vx: 0, vy: 0, hp: 40, maxHp: 40 });
        }
      }
      buildFortress();

      function updateHUD() {
        api.setScore(`綠豬剩 ${pigs.length} 隻`, `小鳥剩 ${birdsLeft + (activeBird ? 1 : 0)} 隻`);
        api.clearHotspots();
        api.addHotspot('sling_spot', SLING.x - 55, SLING.y - 55, 110, 145, '大彈弓，按住小鳥往左後方拉開就能發射', null, false);
        pigs.forEach((pg, i) => {
          const hx = Math.max(2, Math.min(api.W - 50, pg.x - 24));
          const hy = Math.max(2, Math.min(api.H - 50, pg.y - 24));
          api.addHotspot('pig_' + i, hx, hy, 48, 48, '壞壞綠豬，用小鳥撞倒木頭砸牠', null, true);
        });
      }
      updateHUD();
      api.setPrompt(`按住左側彈弓的小鳥往後拉，瞄準撞倒木塔裡的 ${pigs.length} 隻綠豬！`, true);

      function triggerTNT(tx, ty) {
        fxHitstop(api, 0.065);
        fxFlash(api, '#FEF08A', 0.42);
        fxShake(api, 7);
        shockwaves.push({ x: tx, y: ty, r: 16, maxR: 165, color: '#F97316', life: 0.48, maxLife: 0.48 });
        shockwaves.push({ x: tx, y: ty, r: 8, maxR: 118, color: '#FEF08A', life: 0.36, maxLife: 0.36 });
        spawnDebris(tx, ty, 'wood', 14);
        api.sfx('boom');
        api.particles(tx, ty, ['#EF4444', '#F97316', '#FACC15', '#1E293B'], 42);
        api.popupText(tx, ty - 25, '💥 TNT 大爆炸！', '#DC2626');
        for (let i = blocks.length - 1; i >= 0; i--) {
          const b = blocks[i];
          const bx = b.x + b.w * 0.5;
          const by = b.y + b.h * 0.5;
          const d = Math.hypot(bx - tx, by - ty);
          if (d < 135) {
            b.hp -= 120;
            b.vx += ((bx - tx) / Math.max(20, d)) * 260;
            b.vy -= 180;
            if (b.hp <= 0) {
              spawnDebris(bx, by, b.mat, 8);
              blocks.splice(i, 1);
            }
          }
        }
        for (let i = pigs.length - 1; i >= 0; i--) {
          const pg = pigs[i];
          if (Math.hypot(pg.x - tx, pg.y - ty) < 145) {
            defeatPig(i);
          }
        }
      }

      function defeatPig(idx) {
        const pg = pigs[idx];
        if (!pg) return;
        pigs.splice(idx, 1);
        score += 100;
        fxHitstop(api, 0.036);
        fxShake(api, 3.6);
        shockwaves.push({ x: pg.x, y: pg.y, r: 10, maxR: 72, color: '#4ADE80', life: 0.36, maxLife: 0.36 });
        api.sfx('pop');
        api.note(72 + Math.min(8, (score / 100) * 2), 0.18, 'triangle');
        api.particles(pg.x, pg.y, ['#4ADE80', '#FACC15', '#FFFFFF'], 28);
        api.popupText(pg.x, pg.y - 18, '🐷 擊倒 +100！', '#16A34A');
        updateHUD();
        if (pigs.length === 0 && !finished) {
          finished = true;
          victoryCheer = 1.6;
          score += birdsLeft * 50;
          fxFlash(api, '#FEF08A', 0.34);
          setAudioHeat(1);
          [60, 64, 67, 72, 76].forEach((m, k) => api.note(m + k * 0.01, 0.25, 'triangle'));
          api.particles(SLING.x, SLING.y - 20, ['#FACC15', '#EF4444', '#38BDF8', '#4ADE80'], 34);
          api.setTimeout(() => {
            api.winLevel(3, score, `百發百中！成功打倒全部綠豬，總分 ${score} 分！`);
          }, 720);
        }
      }

      function triggerBirdBoost() {
        if (activeBird && !activeBird.boosted) {
          activeBird.boosted = true;
          activeBird.vx *= 1.45;
          fxHitstop(api, 0.025);
          fxFlash(api, '#FEF08A', 0.18);
          fxShake(api, 2.8);
          shockwaves.push({ x: activeBird.x, y: activeBird.y, r: 10, maxR: 62, color: '#FACC15', life: 0.32, maxLife: 0.32 });
          spawnFeathers(activeBird.x, activeBird.y, activeBird.isYellow, 8);
          api.sfx('magic');
          api.particles(activeBird.x, activeBird.y, ['#FACC15', '#FFFFFF', '#FB923C'], 22);
          api.popupText(activeBird.x, activeBird.y - 24, '⚡ 衝刺加速！', '#F59E0B');
        }
      }

      api.onPointerDown((px, py) => {
        if (finished) return;
        // 支援 iPad 飛行中點擊畫面任意處觸發衝刺加速！
        if (activeBird) {
          triggerBirdBoost();
          return;
        }
        if (birdsLeft <= 0) return;
        if (Math.hypot(px - SLING.x, py - SLING.y) <= 92) {
          dragging = true;
          pullX = px;
          pullY = py;
          api.sfx('click');
        }
      });

      api.onPointerMove((px, py) => {
        if (!dragging) return;
        let dx = px - SLING.x;
        let dy = py - SLING.y;
        const dist = Math.hypot(dx, dy);
        if (dist > SLING.maxPull) {
          dx = (dx / dist) * SLING.maxPull;
          dy = (dy / dist) * SLING.maxPull;
        }
        pullX = SLING.x + dx;
        pullY = SLING.y + dy;
      });

      api.onPointerUp(() => {
        if (!dragging) return;
        dragging = false;
        const dx = SLING.x - pullX;
        const dy = SLING.y - pullY;
        if (Math.hypot(dx, dy) < 18) {
          pullX = SLING.x;
          pullY = SLING.y;
          return;
        }
        birdsLeft--;
        flightTrail.length = 0;
        const isYellow = birdsLeft % 2 === 1;
        activeBird = {
          x: pullX,
          y: pullY,
          vx: dx * SLING.power,
          vy: dy * SLING.power,
          r: 19,
          rot: 0,
          isYellow,
          color: isYellow ? '#FACC15' : '#EF4444',
          boosted: false,
          hitCount: 0,
          life: 4.5
        };
        spawnFeathers(pullX, pullY, isYellow, 6);
        pullX = SLING.x;
        pullY = SLING.y;
        settleTimer = 0;
        setAudioHeat(0.55);
        api.sfx('jump');
        api.speak(isYellow ? '黃色衝刺鳥發射！再點一下螢幕會加速喔！' : '紅鳥衝呀！再點一下也能加速喔！', { rate: 1.08 });
        updateHUD();
      });

      // 鍵盤空白鍵同樣可觸發衝刺加速
      api.onKeyDown((key) => {
        if (key === ' ') triggerBirdBoost();
      });

      api.onUpdate((dt) => {
        // 遠景環境飛鳥持續悠閒翱翔
        skyBirds.forEach(sb => {
          sb.x += sb.spd * dt;
          if (sb.x > api.W + 80) sb.x = -70;
        });
        for (let i = feathers.length - 1; i >= 0; i--) {
          const ft = feathers[i];
          ft.x += ft.vx * dt;
          ft.y += ft.vy * dt;
          ft.vy += 85 * dt;
          ft.vx *= 0.96;
          ft.rot += ft.vrot * dt;
          ft.life -= dt;
          if (ft.life <= 0) feathers.splice(i, 1);
        }
        for (let i = debris.length - 1; i >= 0; i--) {
          const db = debris[i];
          db.x += db.vx * dt;
          db.y += db.vy * dt;
          db.vy += GRAVITY * 0.9 * dt;
          db.rot += db.vrot * dt;
          db.life -= dt;
          if (db.life <= 0 || db.y > GROUND_Y + 20) debris.splice(i, 1);
        }
        for (let i = shockwaves.length - 1; i >= 0; i--) {
          shockwaves[i].life -= dt;
          if (shockwaves[i].life <= 0) shockwaves.splice(i, 1);
        }
        if (victoryCheer > 0) victoryCheer = Math.max(0, victoryCheer - dt);

        if (finished) return;

        // 更新飛行中的小鳥
        if (activeBird) {
          activeBird.life -= dt;
          activeBird.vy += GRAVITY * dt;
          activeBird.x += activeBird.vx * dt;
          activeBird.y += activeBird.vy * dt;
          activeBird.rot += activeBird.vx * 0.012 * dt;

          // 飛行軌跡白點與飄散羽毛殘影
          trailTick += dt;
          if (trailTick >= 0.035 && Math.hypot(activeBird.vx, activeBird.vy) > 90) {
            trailTick = 0;
            flightTrail.push({
              x: activeBird.x,
              y: activeBird.y,
              r: activeBird.boosted ? 5.2 : 3.6,
              boosted: activeBird.boosted
            });
            if (flightTrail.length > 34) flightTrail.shift();
            if (Math.random() < (activeBird.boosted ? 0.55 : 0.22)) {
              spawnFeathers(activeBird.x, activeBird.y, activeBird.isYellow, 1);
            }
          }

          if (activeBird.y + activeBird.r > GROUND_Y) {
            activeBird.y = GROUND_Y - activeBird.r;
            activeBird.vy = -activeBird.vy * 0.42;
            activeBird.vx *= 0.72;
            if (Math.abs(activeBird.vy) > 55) {
              api.sfx('bounce');
              spawnFeathers(activeBird.x, GROUND_Y - 6, activeBird.isYellow, 3);
            }
          }

          // 小鳥撞擊木塊／冰磚／TNT（爆碎碎片＋頓幀＋閃光＋羽毛飛舞）
          for (let i = blocks.length - 1; i >= 0; i--) {
            const b = blocks[i];
            const cx = Math.max(b.x, Math.min(b.x + b.w, activeBird.x));
            const cy = Math.max(b.y, Math.min(b.y + b.h, activeBird.y));
            const dx = activeBird.x - cx;
            const dy = activeBird.y - cy;
            const d = Math.hypot(dx, dy);
            if (d < activeBird.r) {
              const spd = Math.hypot(activeBird.vx, activeBird.vy);
              b.hp -= spd * 0.24 + 28;
              b.vx += activeBird.vx * 0.48;
              b.vy += activeBird.vy * 0.25 - 40;
              activeBird.vx *= 0.58;
              activeBird.vy *= 0.65;
              activeBird.hitCount++;
              spawnFeathers(cx, cy, activeBird.isYellow, 4);
              fxShake(api, Math.min(5.2, 2.2 + spd * 0.006));
              if (spd > 240) {
                fxHitstop(api, 0.032);
                fxFlash(api, b.mat === 'ice' ? '#E0F2FE' : '#FEF3C7', 0.16);
              }
              api.sfx('bounce');
              api.particles(cx, cy, b.mat === 'ice' ? ['#BAE6FD', '#FFFFFF', '#38BDF8'] : ['#D97706', '#FDE68A', '#92400E'], 14);
              if (b.mat === 'tnt') {
                const tx = b.x + b.w * 0.5;
                const ty = b.y + b.h * 0.5;
                blocks.splice(i, 1);
                triggerTNT(tx, ty);
              } else if (b.hp <= 0) {
                score += 20;
                spawnDebris(b.x + b.w * 0.5, b.y + b.h * 0.5, b.mat, 10);
                shockwaves.push({
                  x: b.x + b.w * 0.5,
                  y: b.y + b.h * 0.5,
                  r: 8,
                  maxR: 52,
                  color: b.mat === 'ice' ? '#7DD3FC' : '#F59E0B',
                  life: 0.28,
                  maxLife: 0.28
                });
                blocks.splice(i, 1);
              }
            }
          }

          // 小鳥直接撞擊綠豬
          for (let i = pigs.length - 1; i >= 0; i--) {
            const pg = pigs[i];
            if (Math.hypot(activeBird.x - pg.x, activeBird.y - pg.y) < activeBird.r + pg.r) {
              activeBird.hitCount++;
              defeatPig(i);
            }
          }

          const stopped = Math.hypot(activeBird.vx, activeBird.vy) < 28 && activeBird.y >= GROUND_Y - activeBird.r - 4;
          if (stopped || activeBird.life <= 0 || activeBird.x > api.W + 60 || activeBird.x < -60) {
            activeBird = null;
            setAudioHeat(0.2);
            updateHUD();
          }
        }

        // 木塊重力、支撐與倒塌砸傷綠豬
        const sortedIdx = blocks.map((_, i) => i).sort((a, b) => (blocks[b].y + blocks[b].h) - (blocks[a].y + blocks[a].h));
        for (const idx of sortedIdx) {
          const b = blocks[idx];
          if (!b) continue;
          b.vy += GRAVITY * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.vx *= 0.90;

          let supportY = GROUND_Y;
          for (let j = 0; j < blocks.length; j++) {
            if (j === idx) continue;
            const o = blocks[j];
            const overlapX = Math.min(b.x + b.w, o.x + o.w) - Math.max(b.x, o.x);
            if (overlapX > 6 && b.y + b.h <= o.y + 18 && o.y < supportY) {
              supportY = o.y;
            }
          }
          if (b.y + b.h >= supportY) {
            b.y = supportY - b.h;
            b.vy = 0;
            b.vx *= 0.78;
          }
        }

        // 綠豬重力、支撐與摔落／被砸判定
        for (let i = pigs.length - 1; i >= 0; i--) {
          const pg = pigs[i];
          pg.vy += GRAVITY * dt;
          pg.x += pg.vx * dt;
          pg.y += pg.vy * dt;
          pg.vx *= 0.92;

          let supportY = GROUND_Y;
          for (let j = 0; j < blocks.length; j++) {
            const b = blocks[j];
            if (
              pg.x + pg.r > b.x &&
              pg.x - pg.r < b.x + b.w &&
              pg.y + pg.r > b.y &&
              pg.y - pg.r < b.y + b.h
            ) {
              const relSpd = Math.hypot(b.vx - pg.vx, b.vy - pg.vy);
              if (relSpd > 52) {
                pg.hp -= relSpd * 0.68;
              }
            }
            if (pg.x > b.x - 6 && pg.x < b.x + b.w + 6 && pg.y + pg.r <= b.y + 16 && b.y < supportY) {
              supportY = b.y;
            }
          }

          if (pg.y + pg.r >= supportY) {
            if (pg.vy > 120) {
              pg.hp -= pg.vy * 0.42;
            }
            pg.y = supportY - pg.r;
            pg.vy = 0;
          }

          if (pg.hp <= 0 || pg.x > api.W + 50) {
            defeatPig(i);
          }
        }

        // 小鳥全部用完且場上靜止，若還有綠豬則重試
        if (!activeBird && birdsLeft <= 0 && pigs.length > 0) {
          settleTimer += dt;
          if (settleTimer > 1.5) {
            setAudioHeat(0);
            api.loseLevel('小鳥用完囉！瞄準城堡最下面的木頭柱子撞過去會倒得更快喔！');
          }
        }
      });

      // 手繪精緻卡通彈弓小鳥（動態表情：idle / pull / fly / boost / hit / cheer）
      function drawSlingshotBird(ctx, x, y, r, isYellow, rot, mood) {
        const rr = safeR(r);
        ctx.save();
        ctx.translate(x, y);
        if (rot) ctx.rotate(rot);

        // 衝刺加速金焰光環與速度尾焰
        if (mood === 'boost') {
          const bHalo = ctx.createRadialGradient(-4, 0, safeR(rr * 0.4), -4, 0, safeR(rr * 1.9));
          bHalo.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
          bHalo.addColorStop(0.55, 'rgba(251, 146, 60, 0.45)');
          bHalo.addColorStop(1, 'rgba(251, 146, 60, 0)');
          ctx.fillStyle = bHalo;
          ctx.beginPath();
          ctx.arc(-4, 0, safeR(rr * 1.9), 0, Math.PI * 2);
          ctx.fill();
        }

        // 頭頂可愛羽冠
        ctx.fillStyle = isYellow ? '#EAB308' : '#DC2626';
        ctx.beginPath();
        ctx.ellipse(-4, -rr - 4, 6, 4, -0.5, 0, Math.PI * 2);
        ctx.ellipse(2, -rr - 2, 5, 3.5, -0.2, 0, Math.PI * 2);
        ctx.fill();

        // 圓潤立體鳥身與淺色小肚皮
        api.draw.glossyBall(ctx, 0, 0, rr, isYellow ? '#FACC15' : '#EF4444', '#FFFFFF');
        ctx.fillStyle = isYellow ? '#FEF9C3' : '#FEE2E2';
        ctx.beginPath();
        ctx.arc(2, rr * 0.42, safeR(rr * 0.55), 0, Math.PI);
        ctx.fill();

        // 眼睛與表情變化
        if (mood === 'cheer') {
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 2.8;
          ctx.lineCap = 'round';
          [-5, 6].forEach(ex => {
            ctx.beginPath();
            ctx.arc(ex, -1, 4.5, Math.PI * 1.15, Math.PI * 1.85);
            ctx.stroke();
          });
        } else if (mood === 'hit') {
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 2.4;
          [-5, 6].forEach(ex => {
            ctx.beginPath();
            ctx.moveTo(ex - 3.5, -5);
            ctx.lineTo(ex + 3.5, 1);
            ctx.moveTo(ex + 3.5, -5);
            ctx.lineTo(ex - 3.5, 1);
            ctx.stroke();
          });
        } else {
          const eyeR = mood === 'fly' || mood === 'boost' ? 5.8 : 5.2;
          [-5, 6].forEach(ex => {
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(ex, -2, eyeR, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0F172A';
            ctx.beginPath();
            ctx.arc(ex + (mood === 'pull' ? 0.5 : 1.7), -2, mood === 'boost' ? 2.8 : 2.3, 0, Math.PI * 2);
            ctx.fill();
          });
          // V 字濃眉（拉弓與衝刺時眉角更銳利有氣勢！）
          const browDrop = mood === 'pull' || mood === 'boost' ? 2 : 0;
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 3.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-11, -8 - browDrop * 0.4);
          ctx.lineTo(0, -4 + browDrop);
          ctx.lineTo(12, -8 - browDrop * 0.4);
          ctx.stroke();
        }

        // 金黃立體尖鳥喙（飛翔與歡呼時張開熱血吶喊！）
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 1.5;
        if (mood === 'fly' || mood === 'boost' || mood === 'cheer') {
          ctx.beginPath();
          ctx.moveTo(2, 0);
          ctx.lineTo(15, 2);
          ctx.lineTo(4, 5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(3, 5);
          ctx.lineTo(13, 8);
          ctx.lineTo(2, 9);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(2, 1);
          ctx.lineTo(14, 4);
          ctx.lineTo(2, 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // 手繪精緻卡通綠豬（招風豬耳＋大橢圓豬鼻雙鼻孔＋皇冠首領豬＋受傷緊張表情）
      function drawBadPiggy(ctx, x, y, r, isBoss, bruised) {
        const rr = safeR(r);
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = '#22C55E';
        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = 2.5;
        [[-rr * 0.68, -rr * 0.72], [rr * 0.68, -rr * 0.72]].forEach(([ex, ey]) => {
          ctx.beginPath();
          ctx.arc(ex, ey, safeR(rr * 0.28), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        api.draw.glossyBall(ctx, 0, 0, rr, '#4ADE80', '#15803D');

        [-rr * 0.45, rr * 0.45].forEach(ex => {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(ex, -rr * 0.15, safeR(rr * 0.24), 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#14532D';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(ex, -rr * 0.15, safeR(rr * (bruised ? 0.08 : 0.11)), 0, Math.PI * 2);
          ctx.fill();
        });

        // 招牌大綠豬鼻子與兩個深綠鼻孔
        ctx.fillStyle = '#A3E635';
        ctx.strokeStyle = '#15803D';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, rr * 0.12, safeR(rr * 0.38), safeR(rr * 0.28), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#14532D';
        ctx.beginPath();
        ctx.ellipse(-rr * 0.14, rr * 0.12, safeR(rr * 0.08), safeR(rr * 0.12), 0, 0, Math.PI * 2);
        ctx.ellipse(rr * 0.14, rr * 0.12, safeR(rr * 0.08), safeR(rr * 0.12), 0, 0, Math.PI * 2);
        ctx.fill();

        // 調皮微笑或驚嚇 O 型嘴
        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = 2.2;
        if (bruised) {
          ctx.beginPath();
          ctx.arc(0, rr * 0.56, safeR(rr * 0.16), 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(0, rr * 0.36, safeR(rr * 0.28), 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }

        if (isBoss) {
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#B45309';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-10, -rr + 2);
          ctx.lineTo(-12, -rr - 10);
          ctx.lineTo(-4, -rr - 4);
          ctx.lineTo(0, -rr - 13);
          ctx.lineTo(4, -rr - 4);
          ctx.lineTo(12, -rr - 10);
          ctx.lineTo(10, -rr + 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'sunny', elapsed);

        // 環境遠景飄雲與成群翱翔小飛鳥
        api.draw.cloud(ctx, ((elapsed * 9 + 180) % 960) - 90, 92, 0.65);
        api.draw.cloud(ctx, ((elapsed * 6 + 520) % 960) - 90, 128, 0.52);
        ctx.save();
        ctx.strokeStyle = 'rgba(30, 58, 138, 0.38)';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        skyBirds.forEach(sb => {
          const flap = Math.sin(elapsed * 7.5 + sb.phase) * 5 * sb.scale;
          const span = 10 * sb.scale;
          ctx.beginPath();
          ctx.moveTo(sb.x - span, sb.y + flap);
          ctx.quadraticCurveTo(sb.x - span * 0.4, sb.y - 4 * sb.scale, sb.x, sb.y);
          ctx.quadraticCurveTo(sb.x + span * 0.4, sb.y - 4 * sb.scale, sb.x + span, sb.y + flap);
          ctx.stroke();
        });
        ctx.restore();

        // 16:9 全幅翠綠草地地面與隨風晃動草叢
        ctx.fillStyle = '#22C55E';
        ctx.fillRect(-60, GROUND_Y, api.W + 120, api.H - GROUND_Y);
        ctx.fillStyle = '#16A34A';
        ctx.fillRect(-60, GROUND_Y, api.W + 120, 8);
        ctx.save();
        ctx.strokeStyle = '#15803D';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        for (let gx = 15; gx < api.W; gx += 78) {
          const sway = Math.sin(elapsed * 2.6 + gx * 0.05) * 4;
          ctx.beginPath();
          ctx.moveTo(gx, GROUND_Y + 4);
          ctx.quadraticCurveTo(gx + sway, GROUND_Y - 6, gx + sway * 1.4, GROUND_Y - 10);
          ctx.stroke();
        }
        ctx.restore();

        // 左下排隊待命的手繪小鳥（過關時全體高跳勝利歡呼＋金星音符！）
        const waitingCount = Math.max(0, birdsLeft - (activeBird || finished ? 0 : 1));
        for (let i = 0; i < waitingCount; i++) {
          const bx = 38 + i * 34;
          const hop = finished
            ? Math.abs(Math.sin(elapsed * 14 + i * 0.8)) * 22
            : Math.abs(Math.sin(elapsed * 4 + i)) * 5;
          drawSlingshotBird(ctx, bx, GROUND_Y - 16 - hop, 14, i % 2 === 0, 0, finished ? 'cheer' : 'idle');
          if (finished) {
            api.draw.star(ctx, bx, GROUND_Y - 46 - hop, 7, 3, 5, '#FACC15', '#FFFFFF');
          }
        }

        // Y 字木頭彈弓後叉
        ctx.save();
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 11;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(SLING.x, GROUND_Y);
        ctx.lineTo(SLING.x, SLING.y + 24);
        ctx.lineTo(SLING.x + 16, SLING.y - 8);
        ctx.stroke();
        ctx.restore();

        const birdOnSling = !activeBird && birdsLeft > 0 && !finished;
        const pullDist = dragging ? Math.hypot(SLING.x - pullX, SLING.y - pullY) : 0;
        const tension = Math.min(1, pullDist / SLING.maxPull);
        // 高張力拉弦抖動
        const jx = dragging && tension > 0.45 ? (Math.sin(elapsed * 65) * 2.2 * (tension - 0.45)) : 0;
        const jy = dragging && tension > 0.45 ? (Math.cos(elapsed * 73) * 2.2 * (tension - 0.45)) : 0;
        const bx = (dragging ? pullX : SLING.x) + jx;
        const by = (dragging ? pullY : SLING.y) + jy;
        const bandColor = tension > 0.72 ? '#7C2D12' : '#451A03';
        const bandWidth = Math.max(3, 6.2 - tension * 2.6);

        // 彈弓後橡皮筋
        if (birdOnSling) {
          ctx.save();
          if (tension > 0.65) {
            ctx.strokeStyle = `rgba(251, 146, 60, ${((tension - 0.65) * 1.4).toFixed(2)})`;
            ctx.lineWidth = bandWidth + 4;
            ctx.beginPath();
            ctx.moveTo(SLING.x + 14, SLING.y - 6);
            ctx.lineTo(bx, by);
            ctx.stroke();
          }
          ctx.strokeStyle = bandColor;
          ctx.lineWidth = bandWidth;
          ctx.beginPath();
          ctx.moveTo(SLING.x + 14, SLING.y - 6);
          ctx.lineTo(bx, by);
          ctx.stroke();
          ctx.restore();
        }

        // 拖曳發光虛線瞄準預覽點＋張力光環
        if (dragging && pullDist > 16) {
          const vx0 = (SLING.x - pullX) * SLING.power;
          const vy0 = (SLING.y - pullY) * SLING.power;
          ctx.save();
          // 拉弓張力進度光弧
          ctx.strokeStyle = tension > 0.78 ? '#EF4444' : '#FACC15';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(SLING.x, SLING.y, 34, -Math.PI * 0.5, -Math.PI * 0.5 + tension * Math.PI * 2);
          ctx.stroke();

          for (let step = 1; step <= 16; step++) {
            const t = step * 0.072 + ((elapsed * 0.45) % 0.072);
            const tx = pullX + vx0 * t;
            const ty = pullY + vy0 * t + 0.5 * GRAVITY * t * t;
            if (ty > GROUND_Y) break;
            const fade = Math.max(0.12, 1 - step / 17);
            const dotR = safeR(Math.max(2.6, 6.8 - step * 0.25));
            ctx.fillStyle = `rgba(254, 240, 138, ${(fade * 0.42).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(tx, ty, safeR(dotR * 1.85), 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = `rgba(255, 255, 255, ${fade.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(tx, ty, dotR, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // 飛行軌跡白雲圓點殘影
        flightTrail.forEach((pt, idx) => {
          const a = (idx + 1) / Math.max(1, flightTrail.length);
          ctx.save();
          ctx.globalAlpha = a * 0.68;
          ctx.fillStyle = pt.boosted ? '#FEF08A' : '#FFFFFF';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, safeR(pt.r * (0.55 + 0.45 * a)), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 待發射或飛行中的手繪小鳥
        if (birdOnSling) {
          drawSlingshotBird(ctx, bx, by, 18, birdsLeft % 2 === 0, 0, dragging ? 'pull' : 'idle');
        }
        if (activeBird) {
          const bMood = activeBird.hitCount > 0 ? 'hit' : (activeBird.boosted ? 'boost' : 'fly');
          drawSlingshotBird(ctx, activeBird.x, activeBird.y, activeBird.r, activeBird.isYellow, activeBird.rot, bMood);
        }

        // 彈弓前橡皮筋與前叉
        if (birdOnSling) {
          ctx.save();
          ctx.strokeStyle = bandColor;
          ctx.lineWidth = bandWidth;
          ctx.beginPath();
          ctx.moveTo(SLING.x - 14, SLING.y - 6);
          ctx.lineTo(bx, by);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(SLING.x, SLING.y + 24);
        ctx.lineTo(SLING.x - 16, SLING.y - 8);
        ctx.stroke();
        ctx.restore();

        // 繪製城堡木塊／冰磚／TNT（附受損裂痕與材質高光）
        blocks.forEach(b => {
          const dmgRatio = b.maxHp ? (1 - Math.max(0, b.hp) / b.maxHp) : 0;
          if (b.mat === 'tnt') {
            api.draw.roundRect(ctx, b.x, b.y, b.w, b.h, 6, '#EF4444', '#7F1D1D', 3);
            api.draw.roundRect(ctx, b.x + 4, b.y + b.h * 0.32, b.w - 8, b.h * 0.36, 3, '#FEF08A');
            api.draw.text(ctx, 'TNT', b.x + b.w * 0.5, b.y + b.h * 0.51, 13, '#991B1B');
          } else if (b.mat === 'ice') {
            api.draw.roundRect(ctx, b.x, b.y, b.w, b.h, 5, 'rgba(125,211,252,0.88)', '#0284C7', 2.5);
            ctx.save();
            ctx.strokeStyle = 'rgba(255,255,255,0.72)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(b.x + 4, b.y + b.h - 5);
            ctx.lineTo(b.x + b.w - 4, b.y + 5);
            ctx.stroke();
            ctx.restore();
          } else {
            api.draw.roundRect(ctx, b.x, b.y, b.w, b.h, 5, '#D97706', '#78350F', 2.5);
            ctx.save();
            ctx.fillStyle = '#78350F';
            ctx.beginPath();
            ctx.arc(b.x + 6, b.y + 6, 2, 0, Math.PI * 2);
            ctx.arc(b.x + b.w - 6, b.y + b.h - 6, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          // 受傷裂痕線條
          if (dmgRatio > 0.25 && b.mat !== 'tnt') {
            ctx.save();
            ctx.strokeStyle = b.mat === 'ice' ? '#FFFFFF' : '#451A03';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(b.x + b.w * 0.25, b.y + b.h * 0.2);
            ctx.lineTo(b.x + b.w * 0.52, b.y + b.h * 0.52);
            ctx.lineTo(b.x + b.w * 0.72, b.y + b.h * 0.82);
            ctx.stroke();
            ctx.restore();
          }
        });

        // 繪製手繪壞壞綠豬
        pigs.forEach(pg => {
          const bruised = pg.maxHp ? pg.hp < pg.maxHp * 0.7 : false;
          drawBadPiggy(ctx, pg.x, pg.y, pg.r, pg.r >= 22, bruised);
        });

        // 爆碎木屑與冰晶碎片
        debris.forEach(db => {
          const a = Math.max(0, db.life / (db.maxLife || 1));
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(db.x, db.y);
          ctx.rotate(db.rot);
          if (db.mat === 'ice') {
            ctx.fillStyle = '#BAE6FD';
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(0, -db.h * 0.6);
            ctx.lineTo(db.w * 0.6, db.h * 0.5);
            ctx.lineTo(-db.w * 0.6, db.h * 0.4);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fillStyle = '#D97706';
            ctx.strokeStyle = '#78350F';
            ctx.lineWidth = 1.4;
            ctx.fillRect(-db.w * 0.5, -db.h * 0.5, db.w, db.h);
            ctx.strokeRect(-db.w * 0.5, -db.h * 0.5, db.w, db.h);
          }
          ctx.restore();
        });

        // 飛舞彩色羽毛殘影
        feathers.forEach(ft => {
          const a = Math.max(0, ft.life / (ft.maxLife || 1));
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(ft.x, ft.y);
          ctx.rotate(ft.rot);
          ctx.fillStyle = ft.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, 7, 3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 撞擊與 TNT 爆破衝擊波環
        shockwaves.forEach(sw => {
          const p = 1 - sw.life / (sw.maxLife || 0.4);
          const curR = safeR(sw.r + (sw.maxR - sw.r) * (1 - Math.pow(1 - p, 3)), 2);
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p) * 0.88;
          ctx.strokeStyle = sw.color;
          ctx.lineWidth = Math.max(1.5, 8 * (1 - p));
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, curR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 015 彩色倒水分類 (Water Sort Puzzle 100%保證有解版 — 3A 質感升級)
  // ===========================================================================
  registerGame({
    id: 'g015',
    num: 15,
    title: '彩色倒水分類',
    category: 'mobile',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: '益智榜第一名',
    icon: '🧪',
    bgmTrack: 7,
    controlsHint: '先點一支試管拿起它，再點「同顏色頂端」或「空試管」把果汁倒過去！',
    rulesText: '把分層的彩色果汁倒來倒去，讓每一支試管裡都裝滿同一種顏色的果汁就過關囉！',
    setup(api) {
      const JUICES = [
        { id: 0, name: '草莓紅', hex: '#EF4444', light: '#FCA5A5' },
        { id: 1, name: '藍莓藍', hex: '#3B82F6', light: '#93C5FD' },
        { id: 2, name: '檸檬黃', hex: '#FACC15', light: '#FEF08A' },
        { id: 3, name: '奇異果綠', hex: '#22C55E', light: '#86EFAC' },
        { id: 4, name: '葡萄紫', hex: '#A855F7', light: '#D8B4FE' },
        { id: 5, name: '蜜柑橘', hex: '#F97316', light: '#FDBA74' },
        { id: 6, name: '蜜桃粉', hex: '#EC4899', light: '#F9A8D4' }
      ];

      const CAP = 4;
      const lv = api.level;
      const numColors = Math.min(7, 2 + Math.ceil(lv * 0.55)); // 3 ~ 7 種顏色
      const totalTubes = numColors + 2; // 永遠附帶 2 支空試管

      let tubes = [];
      let history = [];
      let selectedIdx = -1;
      let pourAnim = null;
      let moves = 0;
      let won = false;
      let slosh = [];
      let corkAnim = [];
      const pourDrops = [];
      const completeRings = [];

      api.onCleanup(() => setAudioHeat(0));

      function isTubeComplete(t) {
        return t.length === CAP && t.every(c => c === t[0]);
      }

      function isAllSolved(state) {
        return state.every(t => t.length === 0 || isTubeComplete(t));
      }

      function canPourState(state, from, to) {
        if (from === to) return false;
        const src = state[from];
        const dst = state[to];
        if (src.length === 0 || dst.length >= CAP) return false;
        if (isTubeComplete(src)) return false;
        const topColor = src[src.length - 1];
        if (dst.length === 0 && src.every(c => c === topColor)) return false; // 避免純色整管移去空管無意義循環
        return dst.length === 0 || dst[dst.length - 1] === topColor;
      }

      // 輕量 BFS 求解驗證器：確保開局盤面 100% 可在有限步數內解開
      function verifySolvable(initial) {
        const visited = new Set();
        const queue = [initial.map(t => t.slice())];
        let checks = 0;
        while (queue.length > 0 && checks < 900) {
          const cur = queue.shift();
          checks++;
          if (isAllSolved(cur)) return true;
          const key = cur.map(t => t.join('')).slice().sort().join('|');
          if (visited.has(key)) continue;
          visited.add(key);

          for (let i = 0; i < cur.length; i++) {
            for (let j = 0; j < cur.length; j++) {
              if (canPourState(cur, i, j)) {
                const next = cur.map(t => t.slice());
                const c = next[i][next[i].length - 1];
                while (next[i].length > 0 && next[i][next[i].length - 1] === c && next[j].length < CAP) {
                  next[j].push(next[i].pop());
                }
                queue.push(next);
              }
            }
          }
        }
        return false;
      }

      // 由完成態反向拆分洗牌，並通過 BFS 驗證 100% 保證有解且沒有已完成的滿管
      function generateSolvableDeal() {
        for (let attempt = 0; attempt < 30; attempt++) {
          const pool = [];
          for (let c = 0; c < numColors; c++) {
            for (let k = 0; k < CAP; k++) pool.push(c);
          }
          const swaps = 10 + lv * 5;
          for (let s = 0; s < swaps; s++) {
            const a = Math.floor(Math.random() * pool.length);
            const b = Math.floor(Math.random() * pool.length);
            const tmp = pool[a];
            pool[a] = pool[b];
            pool[b] = tmp;
          }
          const candidate = [];
          for (let i = 0; i < numColors; i++) {
            candidate.push(pool.slice(i * CAP, (i + 1) * CAP));
          }
          candidate.push([]);
          candidate.push([]);

          const alreadyFull = candidate.some(t => isTubeComplete(t));
          if (!alreadyFull && verifySolvable(candidate)) {
            return candidate;
          }
        }
        // 保底必過反向拆分盤面
        const fallback = [];
        for (let i = 0; i < numColors; i++) {
          const nextC = (i + 1) % numColors;
          fallback.push([i, i, nextC, nextC]);
        }
        fallback.push([]);
        fallback.push([]);
        return fallback;
      }

      const tubeRects = [];
      function layoutTubes() {
        tubeRects.length = 0;
        const tubeW = totalTubes <= 6 ? 68 : 58;
        const tubeH = 216;
        const gap = totalTubes <= 6 ? 34 : 20;
        const startX = (api.W - (totalTubes * tubeW + (totalTubes - 1) * gap)) * 0.5;
        for (let i = 0; i < totalTubes; i++) {
          tubeRects.push({
            x: startX + i * (tubeW + gap),
            y: 178,
            w: tubeW,
            h: tubeH
          });
        }
      }

      function syncHotspots() {
        const doneCount = tubes.filter(t => isTubeComplete(t)).length;
        api.setScore(`完成 ${doneCount} / ${numColors} 管`, `步數 ${moves}`);
        setAudioHeat(Math.min(0.9, doneCount / Math.max(1, numColors)));
        api.clearHotspots();
        tubeRects.forEach((tr, idx) => {
          const t = tubes[idx];
          const desc = t.length === 0
            ? `第 ${idx + 1} 支空試管`
            : `第 ${idx + 1} 支試管，最上面是${JUICES[t[t.length - 1]].name}果汁`;
          api.addHotspot('tube_' + idx, Math.max(0, tr.x - 6), Math.max(0, tr.y - 24), tr.w + 12, tr.h + 32, desc, () => clickTube(idx), false);
        });
        api.addHotspot('undo_btn', 535, 14, 118, 42, '復原上一步倒水', () => undoMove(), false);
        api.addHotspot('reset_btn', 663, 14, 118, 42, '重新整理這一關', () => startFresh(false), false);
      }

      function startFresh(speakRule) {
        won = false;
        moves = 0;
        selectedIdx = -1;
        pourAnim = null;
        history = [];
        pourDrops.length = 0;
        completeRings.length = 0;
        tubes = generateSolvableDeal();
        slosh = new Array(totalTubes).fill(0);
        corkAnim = new Array(totalTubes).fill(0);
        layoutTubes();
        syncHotspots();
        if (speakRule) {
          api.setPrompt(`請把 ${numColors} 種彩色果汁分類裝好，點試管開始倒水吧！`, true);
        } else {
          api.sfx('click');
          api.speak('已經重新排好試管囉！');
        }
      }

      function undoMove() {
        if (won || pourAnim || history.length === 0) return;
        tubes = history.pop();
        moves = Math.max(0, moves - 1);
        selectedIdx = -1;
        slosh = slosh.map(() => 0.45);
        corkAnim = tubes.map(t => isTubeComplete(t) ? 1 : 0);
        api.sfx('click');
        api.speak('復原上一步');
        syncHotspots();
      }

      function clickTube(idx) {
        if (won || pourAnim) return;
        if (selectedIdx === -1) {
          if (tubes[idx].length === 0) {
            api.sfx('bounce');
            api.speak('這是空試管，請先點有果汁的試管喔！');
            return;
          }
          if (isTubeComplete(tubes[idx])) {
            api.sfx('star');
            api.speak('這支試管已經分類裝滿囉！');
            return;
          }
          selectedIdx = idx;
          slosh[idx] = 0.85;
          const topJuice = JUICES[tubes[idx][tubes[idx].length - 1]];
          api.sfx('pop');
          api.speak(topJuice.name, { rate: 1.08 });
          return;
        }

        if (selectedIdx === idx) {
          slosh[idx] = 0.65;
          selectedIdx = -1;
          api.sfx('click');
          return;
        }

        const src = tubes[selectedIdx];
        const dst = tubes[idx];
        const color = src[src.length - 1];
        const valid = dst.length < CAP && (dst.length === 0 || dst[dst.length - 1] === color);

        if (!valid) {
          if (dst.length > 0) {
            selectedIdx = idx;
            slosh[idx] = 0.75;
            api.sfx('pop');
            api.speak(`改選${JUICES[dst[dst.length - 1]].name}`);
          } else {
            api.sfx('wrong');
          }
          return;
        }

        // 紀錄歷史並啟動流暢倒水動畫
        history.push(tubes.map(t => t.slice()));
        let count = 0;
        while (src.length > 0 && src[src.length - 1] === color && dst.length + count < CAP) {
          src.pop();
          count++;
        }
        pourAnim = {
          fromIdx: selectedIdx,
          toIdx: idx,
          color,
          count,
          progress: 0
        };
        slosh[selectedIdx] = 1.0;
        slosh[idx] = 1.0;
        selectedIdx = -1;
        moves++;
        api.sfx('splash');
        api.note(60 + color * 2, 0.14, 'sine');
      }

      startFresh(true);

      api.onUpdate((dt) => {
        for (let i = 0; i < slosh.length; i++) {
          slosh[i] = Math.max(0, slosh[i] - dt * 1.45);
          if (isTubeComplete(tubes[i]) && corkAnim[i] < 1) {
            corkAnim[i] = Math.min(1, corkAnim[i] + dt * 4.5);
          }
        }
        for (let i = pourDrops.length - 1; i >= 0; i--) {
          const pd = pourDrops[i];
          pd.x += pd.vx * dt;
          pd.y += pd.vy * dt;
          pd.vy += 420 * dt;
          pd.life -= dt;
          if (pd.life <= 0) pourDrops.splice(i, 1);
        }
        for (let i = completeRings.length - 1; i >= 0; i--) {
          completeRings[i].life -= dt;
          if (completeRings[i].life <= 0) completeRings.splice(i, 1);
        }

        if (!pourAnim) return;
        pourAnim.progress += dt * 3.1;
        slosh[pourAnim.toIdx] = 1.0;

        // 傾倒過程中在目標液面激起晶瑩果汁水花
        if (pourAnim.progress > 0.18 && pourAnim.progress < 0.9 && Math.random() < 0.55) {
          const dstR = tubeRects[pourAnim.toIdx];
          const cellH = (dstR.h - 18) / CAP;
          const surfY = dstR.y + dstR.h - 6 - (tubes[pourAnim.toIdx].length + pourAnim.count * pourAnim.progress) * cellH;
          pourDrops.push({
            x: dstR.x + dstR.w * 0.5 + (Math.random() - 0.5) * 14,
            y: surfY,
            vx: (Math.random() - 0.5) * 65,
            vy: -(45 + Math.random() * 65),
            r: 2.2 + Math.random() * 2.4,
            color: JUICES[pourAnim.color].light,
            life: 0.34,
            maxLife: 0.34
          });
        }

        if (pourAnim.progress >= 1) {
          const toIdx = pourAnim.toIdx;
          const dst = tubes[toIdx];
          for (let k = 0; k < pourAnim.count; k++) dst.push(pourAnim.color);
          const tr = tubeRects[toIdx];
          const justDone = isTubeComplete(dst);
          slosh[toIdx] = 0.9;
          pourAnim = null;
          syncHotspots();

          if (justDone) {
            corkAnim[toIdx] = 0.01;
            const jInfo = JUICES[dst[0]];
            // 完成整瓶時的彩虹星光封蓋＋和弦琶音＋微震閃光
            fxShake(api, 2.8);
            fxFlash(api, '#FFFBEB', 0.22);
            completeRings.push({ x: tr.x + tr.w * 0.5, y: tr.y, r: 14, maxR: 88, color: jInfo.hex, life: 0.55, maxLife: 0.55 });
            completeRings.push({ x: tr.x + tr.w * 0.5, y: tr.y, r: 8, maxR: 62, color: '#FACC15', life: 0.44, maxLife: 0.44 });
            [60, 64, 67, 72].forEach((m, k) => api.note(m + k * 0.01, 0.22, 'triangle'));
            api.sfx('correct');
            api.particles(tr.x + tr.w * 0.5, tr.y, [jInfo.hex, jInfo.light, '#FACC15', '#FFFFFF'], 30);
            api.popupText(tr.x + tr.w * 0.5, tr.y - 24, `✨ ${jInfo.name}完成！`, jInfo.hex);
            api.speak(`${jInfo.name}果汁裝滿囉！`);
          }

          if (isAllSolved(tubes) && !won) {
            won = true;
            setAudioHeat(1);
            fxFlash(api, '#FEF08A', 0.32);
            api.setTimeout(() => {
              api.winLevel(3, Math.max(100, numColors * 60 - moves * 2), `太厲害了！所有彩色果汁都整齊分類完成囉！`);
            }, 550);
          }
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'candy', elapsed);

        // 右上角復原與重排按鈕
        api.draw.pillButton(ctx, 535, 14, 118, 40, '↩️ 復原', history.length ? '#6366F1' : '#94A3B8', '#FFFFFF', false);
        api.draw.pillButton(ctx, 663, 14, 118, 40, '🔄 重排', '#F59E0B', '#FFFFFF', false);

        // 桌面立體木架底座與溫暖木紋反光
        api.draw.roundRect(ctx, 36, 400, api.W - 72, 24, 12, 'rgba(15,23,42,0.14)');
        api.draw.roundRect(ctx, 36, 396, api.W - 72, 24, 12, '#D97706', '#92400E', 3);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
        ctx.fillRect(48, 400, api.W - 96, 5);

        let streamStartX = 0;
        let streamStartY = 0;

        tubeRects.forEach((tr, idx) => {
          const isPicked = idx === selectedIdx;
          const isPouringSrc = pourAnim && pourAnim.fromIdx === idx;
          const isValidTarget = selectedIdx !== -1 && selectedIdx !== idx && !pourAnim &&
            tubes[idx].length < CAP &&
            (tubes[idx].length === 0 || tubes[idx][tubes[idx].length - 1] === tubes[selectedIdx][tubes[selectedIdx].length - 1]);

          let drawX = tr.x;
          let drawY = isPicked ? tr.y - 30 - Math.sin(elapsed * 5) * 2.5 : tr.y;
          let tilt = 0;

          if (isPouringSrc) {
            const dstR = tubeRects[pourAnim.toIdx];
            const dir = dstR.x >= tr.x ? 1 : -1;
            const p = Math.sin(Math.min(1, pourAnim.progress) * Math.PI);
            drawX = tr.x + (dstR.x - dir * 42 - tr.x) * p;
            drawY = tr.y - 84 * p;
            tilt = dir * 0.72 * p;
            // 計算瓶口世界座標，供傾倒流光弧線起點使用
            const cx = drawX + tr.w * 0.5;
            const cy = drawY + tr.h * 0.5;
            const mouthLx = dir * (tr.w * 0.35);
            const mouthLy = -tr.h * 0.5;
            streamStartX = cx + mouthLx * Math.cos(tilt) - mouthLy * Math.sin(tilt);
            streamStartY = cy + mouthLx * Math.sin(tilt) + mouthLy * Math.cos(tilt);
          }

          // 可倒入目標試管的柔和金色光暈提示
          if (isValidTarget) {
            ctx.save();
            ctx.globalAlpha = 0.28 + 0.16 * Math.sin(elapsed * 6);
            api.draw.roundRect(ctx, tr.x - 5, tr.y - 6, tr.w + 10, tr.h + 12, tr.w * 0.55, null, '#FACC15', 4);
            ctx.restore();
          }

          ctx.save();
          ctx.translate(drawX + tr.w * 0.5, drawY + tr.h * 0.5);
          ctx.rotate(tilt);

          const hw = tr.w * 0.5;
          const hh = tr.h * 0.5;
          const cellH = (tr.h - 18) / CAP;
          const layers = tubes[idx];
          const extraFill = pourAnim && pourAnim.toIdx === idx ? pourAnim.count * Math.min(1, pourAnim.progress) : 0;
          const topColorId = extraFill > 0 ? pourAnim.color : (layers.length > 0 ? layers[layers.length - 1] : -1);

          // 玻璃管投影與透明次表面散射管身
          api.draw.roundRect(ctx, -hw + 3, -hh + 5, tr.w, tr.h, hw, 'rgba(15,23,42,0.12)');
          api.draw.roundRect(ctx, -hw, -hh, tr.w, tr.h, hw, 'rgba(255,255,255,0.72)');

          // 管內分層彩色果汁（含波紋晃動液面、次表面漸層與微泡）
          ctx.save();
          const rx = -hw + 5;
          const ry = -hh + 6;
          const rw = tr.w - 10;
          const rh = tr.h - 11;
          const rr = Math.max(4, hw - 4);
          ctx.beginPath();
          ctx.moveTo(rx + rr, ry);
          ctx.arcTo(rx + rw, ry, rx + rw, ry + rh, rr);
          ctx.arcTo(rx + rw, ry + rh, rx, ry + rh, rr);
          ctx.arcTo(rx, ry + rh, rx, ry, rr);
          ctx.arcTo(rx, ry, rx + rw, ry, rr);
          ctx.closePath();
          ctx.clip();

          layers.forEach((cId, layerIdx) => {
            const ly = hh - 6 - (layerIdx + 1) * cellH;
            const lg = ctx.createLinearGradient(-hw, ly, hw, ly);
            lg.addColorStop(0, JUICES[cId].hex);
            lg.addColorStop(0.32, JUICES[cId].light);
            lg.addColorStop(0.68, JUICES[cId].hex);
            lg.addColorStop(1, JUICES[cId].hex);
            ctx.fillStyle = lg;
            ctx.fillRect(-hw + 4, ly, tr.w - 8, cellH + 1.5);
          });

          if (extraFill > 0) {
            const topY = hh - 6 - (layers.length + extraFill) * cellH;
            const cObj = JUICES[pourAnim.color];
            const lg = ctx.createLinearGradient(-hw, topY, hw, topY);
            lg.addColorStop(0, cObj.hex);
            lg.addColorStop(0.32, cObj.light);
            lg.addColorStop(1, cObj.hex);
            ctx.fillStyle = lg;
            ctx.fillRect(-hw + 4, topY, tr.w - 8, extraFill * cellH + 2);
          }

          // 水面自然正弦波紋晃動與亮面彎月高光
          const totalFill = layers.length + extraFill;
          if (totalFill > 0 && topColorId >= 0) {
            const meniscusY = hh - 6 - totalFill * cellH;
            const waveAmp = 1.6 + (slosh[idx] || 0) * 5.2;
            const waveFreq = elapsed * 10 + idx * 1.7;
            ctx.fillStyle = JUICES[topColorId].hex;
            ctx.beginPath();
            ctx.moveTo(-hw + 4, meniscusY + 8);
            for (let wx = -hw + 4; wx <= hw - 4; wx += 4) {
              const wy = meniscusY + Math.sin(wx * 0.14 + waveFreq) * waveAmp;
              ctx.lineTo(wx, wy);
            }
            ctx.lineTo(hw - 4, meniscusY + 8);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = 'rgba(255,255,255,0.48)';
            ctx.beginPath();
            ctx.ellipse(0, meniscusY + 2, safeR(hw - 7, 2), safeR(3.6 + (slosh[idx] || 0) * 1.4, 1.5), Math.sin(waveFreq) * 0.08, 0, Math.PI * 2);
            ctx.fill();

            // 管內晶瑩氣泡微上升
            for (let b = 0; b < 3; b++) {
              const bProg = ((elapsed * 0.45 + b * 0.37 + idx * 0.21) % 1);
              const bx = ((b - 1) * (hw * 0.45)) + Math.sin(elapsed * 3 + b) * 3;
              const by = hh - 14 - bProg * (totalFill * cellH - 12);
              if (by > meniscusY + 4) {
                ctx.fillStyle = 'rgba(255,255,255,0.42)';
                ctx.beginPath();
                ctx.arc(bx, by, 2.2 + (b % 2), 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
          ctx.restore();

          // 次表面玻璃內邊高光、雙道玻璃弧面反光條、刻度線與瓶口
          api.draw.roundRect(ctx, -hw, -hh, tr.w, tr.h, hw, null, isPicked ? '#F59E0B' : '#475569', isPicked ? 4.5 : 3.5);
          api.draw.roundRect(ctx, -hw - 5, -hh - 4, tr.w + 10, 12, 6, '#FFFFFF', isPicked ? '#F59E0B' : '#475569', 3);

          ctx.fillStyle = 'rgba(255,255,255,0.68)';
          ctx.fillRect(-hw + 8, -hh + 18, 6.5, tr.h - 42);
          ctx.fillStyle = 'rgba(255,255,255,0.34)';
          ctx.fillRect(-hw + 17, -hh + 26, 2.5, tr.h - 58);
          ctx.fillStyle = 'rgba(255,255,255,0.38)';
          ctx.fillRect(hw - 12, -hh + 24, 3.2, tr.h - 52);

          ctx.strokeStyle = 'rgba(71,85,105,0.35)';
          ctx.lineWidth = 1.5;
          for (let m = 1; m < CAP; m++) {
            const my = hh - 6 - m * cellH;
            ctx.beginPath();
            ctx.moveTo(hw - 14, my);
            ctx.lineTo(hw - 6, my);
            ctx.stroke();
          }

          // 完成滿管：彈跳軟木塞封蓋＋彩虹星光徽章！
          if (isTubeComplete(layers)) {
            const cp = corkAnim[idx] || 1;
            const dropOff = (1 - cp) * -28;
            const bounce = cp < 1 ? Math.sin(cp * Math.PI) * 5 : 0;
            api.draw.roundRect(ctx, -hw * 0.56, -hh - 16 + dropOff - bounce, hw * 1.12, 13, 4, '#D97706', '#78350F', 2);
            const starPulse = 1 + Math.sin(elapsed * 5 + idx) * 0.1;
            api.draw.star(ctx, 0, -hh - 30 + dropOff * 0.5, safeR(13 * starPulse), safeR(6 * starPulse), 5, '#FACC15', '#CA8A04');
            api.draw.star(ctx, -18, -hh - 22, 5.5, 2.5, 4, '#FFFFFF', '#38BDF8');
            api.draw.star(ctx, 18, -hh - 22, 5.5, 2.5, 4, '#FFFFFF', '#F472B6');
          }

          ctx.restore();
        });

        // 傾倒中的流光拋物線果汁弧線（外光暈＋彩色流體＋內層白高光）
        if (pourAnim && pourAnim.progress > 0.12 && pourAnim.progress < 0.94) {
          const dstR = tubeRects[pourAnim.toIdx];
          const cellH = (dstR.h - 18) / CAP;
          const endX = dstR.x + dstR.w * 0.5;
          const endY = dstR.y + dstR.h - 8 - (tubes[pourAnim.toIdx].length + pourAnim.count * pourAnim.progress) * cellH;
          const sx = streamStartX || endX;
          const sy = streamStartY || (dstR.y - 36);
          const ctrlX = (sx + endX) * 0.5;
          const ctrlY = Math.min(sy, dstR.y - 42);
          const jObj = JUICES[pourAnim.color];

          ctx.save();
          ctx.lineCap = 'round';
          ctx.strokeStyle = jObj.light;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 16;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
          ctx.stroke();

          ctx.globalAlpha = 1;
          ctx.strokeStyle = jObj.hex;
          ctx.lineWidth = 9.5;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(255,255,255,0.72)';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
          ctx.stroke();
          ctx.restore();
        }

        // 傾倒落點濺起的水花微珠
        pourDrops.forEach(pd => {
          const a = Math.max(0, pd.life / (pd.maxLife || 0.34));
          ctx.save();
          ctx.globalAlpha = a;
          ctx.fillStyle = pd.color;
          ctx.beginPath();
          ctx.arc(pd.x, pd.y, safeR(pd.r * a), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 裝滿整瓶綻放的彩虹星光波紋環
        completeRings.forEach(cr => {
          const p = 1 - cr.life / (cr.maxLife || 0.55);
          const curR = safeR(cr.r + (cr.maxR - cr.r) * (1 - Math.pow(1 - p, 3)), 2);
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p) * 0.9;
          ctx.strokeStyle = cr.color;
          ctx.lineWidth = Math.max(1.5, 7 * (1 - p));
          ctx.beginPath();
          ctx.arc(cr.x, cr.y, curR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 016 拔針救小魚 (Pull the Pin 流體水火相剋解謎版 — 3A 質感升級)
  // ===========================================================================
  registerGame({
    id: 'g016',
    num: 16,
    title: '拔針救小魚',
    category: 'mobile',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'YouTube 廣告爆款',
    icon: '🐠',
    bgmTrack: 5,
    controlsHint: '觀察藍水💧、紅岩漿🔥與機關通道，按正確順序點擊金色插銷把它拔開救小丑魚！',
    rulesText: '小丑魚快沒水啦！記得「藍水碰到紅岩漿會冷卻消掉」，千萬別讓岩漿或刺河豚碰到小魚喔！',
    setup(api) {
      const lv = api.level;
      let walls = [];
      let pins = [];
      let drops = [];
      let hazards = []; // 刺刺毒河豚
      let stones = [];  // 水滅岩漿產生的裝飾冷卻石
      let steamPuffs = [];
      let emberParticles = [];
      let waterBubbles = [];
      let pinSparks = [];
      let hearts = [];
      let fish = { x: 400, y: 416, r: 24, happy: false };
      let ended = false;
      let particleTimer = 0;

      api.onCleanup(() => setAudioHeat(0));

      // 輔助：在矩形區域內均勻生成水珠或岩漿珠
      function fillLiquid(type, x1, y1, x2, y2, cols, rows) {
        const minX = Math.min(x1, x2);
        const maxX = Math.max(x1, x2);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const px = minX + ((c + 0.5) / cols) * (maxX - minX) + (Math.random() - 0.5) * 2;
            const py = y1 + ((r + 0.5) / rows) * (y2 - y1);
            drops.push({
              type, // 'water' | 'lava'
              x: px,
              y: py,
              vx: (Math.random() - 0.5) * 8,
              vy: 0,
              r: 7,
              dead: false
            });
          }
        }
      }

      // 鏡像座標轉換（讓第 6~10 關左右配置對調，增加新鮮感）
      function mx(x, flip) {
        return flip ? 800 - x : x;
      }

      function buildStage() {
        walls = [];
        pins = [];
        drops = [];
        hazards = [];
        stones = [];
        steamPuffs = [];
        emberParticles = [];
        waterBubbles = [];
        pinSparks = [];
        hearts = [];
        ended = false;
        setAudioHeat(0);

        const pattern = (lv - 1) % 5;
        const flip = lv > 5;

        function addWall(x1, y1, x2, y2) {
          walls.push({ x1: mx(x1, flip), y1, x2: mx(x2, flip), y2 });
        }
        function addPin(numId, x1, y1, x2, y2, hx, hy, label) {
          pins.push({
            id: 'pin_' + numId,
            numId,
            label,
            x1: mx(x1, flip),
            y1,
            x2: mx(x2, flip),
            y2,
            hx: mx(hx, flip),
            hy,
            pulled: false,
            anim: 0
          });
        }

        if (pattern === 0) {
          // 型態 1 (Lv 1, 6)：直通水塔救魚
          fish = { x: mx(400, flip), y: 412, r: 24, happy: false };
          addWall(300, 75, 300, 215);
          addWall(500, 75, 500, 215);
          addWall(300, 215, 345, 295);
          addWall(500, 215, 455, 295);
          addWall(310, 295, 310, 450);
          addWall(490, 295, 490, 450);
          addWall(310, 450, 490, 450);

          addPin(1, 296, 215, 504, 215, 536, 215, '1號金色插銷');
          fillLiquid('water', mx(318, flip), 105, mx(482, flip), 202, 7, 5);
        } else if (pattern === 1) {
          // 型態 2 (Lv 2, 7)：左右雙池二選一
          fish = { x: mx(400, flip), y: 415, r: 24, happy: false };
          addWall(200, 75, 200, 195);
          addWall(355, 75, 355, 195);
          addWall(200, 195, 335, 305);
          addWall(355, 195, 385, 265);
          addWall(445, 75, 445, 195);
          addWall(600, 75, 600, 195);
          addWall(445, 195, 415, 265);
          addWall(600, 195, 465, 305);
          addWall(315, 305, 315, 452);
          addWall(485, 305, 485, 452);
          addWall(315, 452, 485, 452);

          addPin(1, 196, 195, 360, 195, 164, 195, '1號金色插銷');
          addPin(2, 440, 195, 604, 195, 636, 195, '2號金色插銷');
          fillLiquid('water', mx(216, flip), 98, mx(340, flip), 184, 6, 5);
          fillLiquid('lava', mx(460, flip), 108, mx(584, flip), 184, 5, 4);
        } else if (pattern === 2) {
          // 型態 3 (Lv 3, 8)：三層塔（水滅岩漿救魚）
          fish = { x: mx(400, flip), y: 418, r: 24, happy: false };
          addWall(305, 62, 305, 455);
          addWall(495, 62, 495, 455);
          addWall(305, 455, 495, 455);

          addPin(1, 300, 182, 500, 182, 534, 182, '上層1號插銷');
          addPin(2, 300, 302, 500, 302, 266, 302, '中層2號插銷');

          fillLiquid('water', mx(320, flip), 78, mx(480, flip), 168, 8, 5);
          fillLiquid('lava', mx(330, flip), 232, mx(470, flip), 288, 5, 3);
        } else if (pattern === 3) {
          // 型態 4 (Lv 4, 9)：斜坡排廢坑＋清泉入缸
          fish = { x: mx(305, flip), y: 418, r: 24, happy: false };

          addWall(215, 65, 215, 190);
          addWall(355, 65, 355, 190);
          addPin(3, 210, 190, 360, 190, 178, 190, '藍水池插銷');
          fillLiquid('water', mx(228, flip), 86, mx(342, flip), 178, 6, 5);

          addWall(395, 65, 395, 175);
          addWall(535, 65, 535, 215);
          addPin(1, 390, 175, 540, 175, 572, 175, '岩漿池插銷');
          fillLiquid('lava', mx(410, flip), 92, mx(522, flip), 164, 5, 4);

          addWall(395, 175, 405, 255);
          addPin(2, 225, 285, 405, 255, 192, 290, '魚缸護蓋插銷');
          addWall(405, 255, 525, 325);
          addWall(535, 215, 625, 285);

          addWall(525, 325, 525, 455);
          addWall(625, 285, 625, 455);
          addWall(525, 455, 625, 455);

          addWall(225, 190, 225, 455);
          addWall(405, 255, 390, 455);
          addWall(225, 455, 390, 455);
        } else {
          // 型態 5 (Lv 5, 10)：水火雙剋毒河豚王關
          fish = { x: mx(400, flip), y: 420, r: 24, happy: false };

          addWall(215, 62, 215, 175);
          addWall(380, 62, 380, 175);
          addWall(215, 175, 315, 238);
          addPin(1, 212, 175, 384, 175, 178, 175, '藍水1號插銷');
          fillLiquid('water', mx(230, flip), 78, mx(366, flip), 164, 7, 5);

          addWall(420, 62, 420, 175);
          addWall(585, 62, 585, 175);
          addWall(585, 175, 485, 238);
          addPin(2, 416, 175, 588, 175, 622, 175, '岩漿2號插銷');
          fillLiquid('lava', mx(438, flip), 96, mx(566, flip), 164, 5, 3);

          addWall(315, 238, 315, 456);
          addWall(485, 238, 485, 456);
          addWall(315, 456, 485, 456);
          addPin(3, 310, 322, 490, 322, 526, 322, '底層3號插銷');

          hazards.push({
            x: mx(400, flip),
            y: 288,
            vx: 42,
            vy: 0,
            r: 20,
            alive: true
          });
        }

        syncPinHotspots();
      }

      function syncPinHotspots() {
        const waterNearFish = drops.filter(d => !d.dead && d.type === 'water' && Math.hypot(d.x - fish.x, d.y - fish.y) < 75).length;
        api.setScore(`魚缸水量 ${Math.min(10, waterNearFish)} / 10`, `第 ${lv} 關`);
        api.clearHotspots();
        pins.forEach(p => {
          if (!p.pulled) {
            const minX = Math.max(0, Math.min(p.x1, p.x2, p.hx) - 14);
            const maxX = Math.min(api.W, Math.max(p.x1, p.x2, p.hx) + 14);
            const minY = Math.max(0, Math.min(p.y1, p.y2, p.hy) - 20);
            const maxY = Math.min(api.H, Math.max(p.y1, p.y2, p.hy) + 20);
            const w = Math.max(24, maxX - minX);
            const h = Math.max(24, maxY - minY);
            api.addHotspot(p.id, minX, minY, w, h, `${p.label}，點一下拔開`, () => pullPin(p), false);
          }
        });
        api.addHotspot('fish_spot', Math.max(0, Math.min(api.W - 64, fish.x - 32)), Math.max(0, Math.min(api.H - 64, fish.y - 32)), 64, 64, '口渴的小丑魚，快放清涼藍水給牠', null, true);
        api.addHotspot('reset_pin_btn', 658, 14, 122, 42, '重新開始這一關', () => {
          api.sfx('click');
          api.speak('重新開始這一關！');
          buildStage();
        }, false);
      }

      function pullPin(p) {
        if (ended || p.pulled) return;
        p.pulled = true;
        fxShake(api, 2.2);
        api.sfx('slice');
        api.note(72 + p.numId * 2, 0.14, 'triangle');
        // 拔出彈飛金屬火花與星芒
        for (let k = 0; k < 14; k++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 65 + Math.random() * 140;
          pinSparks.push({
            x: p.hx,
            y: p.hy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 30,
            r: 2.5 + Math.random() * 3,
            color: k % 2 === 0 ? '#FEF08A' : '#F59E0B',
            life: 0.42,
            maxLife: 0.42
          });
        }
        api.speak(`拔開${p.label}`);
        syncPinHotspots();
      }

      buildStage();
      api.setPrompt('仔細觀察水管路線，按照正確順序點選金色插銷救出小丑魚！', true);

      api.onUpdate((dt) => {
        // 更新裝飾與獲救特效粒子
        for (let i = steamPuffs.length - 1; i >= 0; i--) {
          const sp = steamPuffs[i];
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.r += 14 * dt;
          sp.life -= dt;
          if (sp.life <= 0) steamPuffs.splice(i, 1);
        }
        for (let i = emberParticles.length - 1; i >= 0; i--) {
          const em = emberParticles[i];
          em.x += em.vx * dt;
          em.y += em.vy * dt;
          em.life -= dt;
          if (em.life <= 0) emberParticles.splice(i, 1);
        }
        for (let i = waterBubbles.length - 1; i >= 0; i--) {
          const wb = waterBubbles[i];
          wb.x += wb.vx * dt;
          wb.y += wb.vy * dt;
          wb.life -= dt;
          if (wb.life <= 0) waterBubbles.splice(i, 1);
        }
        for (let i = pinSparks.length - 1; i >= 0; i--) {
          const ps = pinSparks[i];
          ps.x += ps.vx * dt;
          ps.y += ps.vy * dt;
          ps.vy += 320 * dt;
          ps.life -= dt;
          if (ps.life <= 0) pinSparks.splice(i, 1);
        }
        for (let i = hearts.length - 1; i >= 0; i--) {
          const ht = hearts[i];
          ht.x += ht.vx * dt;
          ht.y += ht.vy * dt;
          ht.life -= dt;
          if (ht.life <= 0) hearts.splice(i, 1);
        }

        if (ended) return;

        pins.forEach(p => {
          if (p.pulled && p.anim < 1) {
            p.anim = Math.min(1, p.anim + dt * 4.8);
          }
        });

        // 持續生成微光火星（岩漿）與水泡（流水）
        particleTimer += dt;
        if (particleTimer >= 0.09) {
          particleTimer = 0;
          for (let i = 0; i < drops.length; i += 4) {
            const d = drops[i];
            if (d.dead) continue;
            if (d.type === 'lava' && emberParticles.length < 28 && Math.random() < 0.35) {
              emberParticles.push({
                x: d.x + (Math.random() - 0.5) * 10,
                y: d.y - 4,
                vx: (Math.random() - 0.5) * 22,
                vy: -(28 + Math.random() * 40),
                r: 2 + Math.random() * 2.5,
                life: 0.52,
                maxLife: 0.52
              });
            } else if (d.type === 'water' && waterBubbles.length < 26 && Math.random() < 0.28) {
              waterBubbles.push({
                x: d.x + (Math.random() - 0.5) * 8,
                y: d.y,
                vx: (Math.random() - 0.5) * 14,
                vy: -(22 + Math.random() * 28),
                r: 2 + Math.random() * 2.6,
                life: 0.55,
                maxLife: 0.55
              });
            }
          }
        }

        const subSteps = 3;
        const sdt = dt / subSteps;
        const activeBarriers = walls.concat(pins.filter(p => p.anim < 0.35));

        for (let s = 0; s < subSteps; s++) {
          for (let i = 0; i < drops.length; i++) {
            const d = drops[i];
            if (d.dead) continue;
            d.vy = Math.min(270, d.vy + 520 * sdt);
            d.vx *= 0.994;
            d.x += d.vx * sdt;
            d.y += d.vy * sdt;

            for (let w = 0; w < activeBarriers.length; w++) {
              const b = activeBarriers[w];
              const cp = closestPointOnSegment(d.x, d.y, b.x1, b.y1, b.x2, b.y2);
              const minD = d.r + 4;
              if (cp.dist < minD) {
                const nx = cp.dist > 0.001 ? (d.x - cp.x) / cp.dist : 0;
                const ny = cp.dist > 0.001 ? (d.y - cp.y) / cp.dist : -1;
                d.x = cp.x + nx * minD;
                d.y = cp.y + ny * minD;
                const vn = d.vx * nx + d.vy * ny;
                if (vn < 0) {
                  d.vx -= 1.15 * vn * nx;
                  d.vy -= 1.15 * vn * ny;
                  if (Math.abs(ny) > 0.85 && Math.abs(d.vx) < 15) {
                    d.vx += (i % 2 === 0 ? 1 : -1) * 18;
                  }
                }
              }
            }
          }

          // 液體珠彼此排斥與「水滅岩漿」反應
          for (let i = 0; i < drops.length; i++) {
            const a = drops[i];
            if (a.dead) continue;
            for (let j = i + 1; j < drops.length; j++) {
              const b = drops[j];
              if (b.dead) continue;
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const dist = Math.hypot(dx, dy);
              if (dist < 14.5 && dist > 0.001) {
                if (a.type !== b.type) {
                  const lavaDrop = a.type === 'lava' ? a : b;
                  lavaDrop.dead = true;
                  if (stones.length < 18) {
                    stones.push({ x: lavaDrop.x, y: lavaDrop.y, life: 1.1 });
                  }
                  if (steamPuffs.length < 24) {
                    steamPuffs.push({
                      x: lavaDrop.x,
                      y: lavaDrop.y,
                      vx: (Math.random() - 0.5) * 28,
                      vy: -(38 + Math.random() * 30),
                      r: 7,
                      life: 0.62,
                      maxLife: 0.62
                    });
                  }
                  fxShake(api, 1.5);
                  api.sfx('splash');
                  api.particles(lavaDrop.x, lavaDrop.y, ['#E2E8F0', '#94A3B8', '#38BDF8'], 6);
                } else {
                  const nx = dx / dist;
                  const ny = dy / dist;
                  const push = (14.5 - dist) * 0.42;
                  a.x -= nx * push;
                  a.y -= ny * push;
                  b.x += nx * push;
                  b.y += ny * push;
                  const rvx = b.vx - a.vx;
                  const rvy = b.vy - a.vy;
                  const vn = rvx * nx + rvy * ny;
                  if (vn < 0) {
                    a.vx += nx * vn * 0.35;
                    a.vy += ny * vn * 0.35;
                    b.vx -= nx * vn * 0.35;
                    b.vy -= ny * vn * 0.35;
                  }
                }
              }
            }
          }

          // 毒河豚物理與碰撞
          hazards.forEach(hz => {
            if (!hz.alive) return;
            hz.vy = Math.min(250, hz.vy + 480 * sdt);
            hz.x += hz.vx * sdt;
            hz.y += hz.vy * sdt;
            activeBarriers.forEach(b => {
              const cp = closestPointOnSegment(hz.x, hz.y, b.x1, b.y1, b.x2, b.y2);
              const minD = hz.r + 4;
              if (cp.dist < minD) {
                const nx = cp.dist > 0.001 ? (hz.x - cp.x) / cp.dist : 0;
                const ny = cp.dist > 0.001 ? (hz.y - cp.y) / cp.dist : -1;
                hz.x = cp.x + nx * minD;
                hz.y = cp.y + ny * minD;
                if (Math.abs(nx) > 0.7) hz.vx = -hz.vx;
                if (ny < -0.5) hz.vy = 0;
              }
            });
          });
        }

        // 冷卻石淡出動畫
        for (let i = stones.length - 1; i >= 0; i--) {
          stones[i].life -= dt;
          if (stones[i].life <= 0) stones.splice(i, 1);
        }

        // 檢查紅岩漿消滅毒河豚、或毒河豚刺傷小丑魚
        hazards.forEach(hz => {
          if (!hz.alive) return;
          for (let i = 0; i < drops.length; i++) {
            const d = drops[i];
            if (!d.dead && d.type === 'lava' && Math.hypot(d.x - hz.x, d.y - hz.y) < hz.r + 10) {
              hz.alive = false;
              fxHitstop(api, 0.04);
              fxShake(api, 4.2);
              fxFlash(api, '#FFEDD5', 0.22);
              api.sfx('boom');
              api.particles(hz.x, hz.y, ['#F97316', '#FACC15', '#94A3B8'], 24);
              api.popupText(hz.x, hz.y - 18, '🐡 刺河豚消滅了！', '#EA580C');
              api.speak('太棒了！岩漿把壞壞刺河豚趕跑了，接著放藍水滅火吧！');
              break;
            }
          }
          if (hz.alive && Math.hypot(hz.x - fish.x, hz.y - fish.y) < hz.r + fish.r) {
            ended = true;
            fxShake(api, 4.5);
            api.loseLevel('哎呀！小丑魚被刺刺河豚碰到囉！先用紅岩漿把刺河豚消滅掉吧！');
          }
        });

        if (ended) return;

        // 檢查小丑魚碰到岩漿（失敗）或收集滿 10 顆藍水（過關！）
        let waterCount = 0;
        for (let i = 0; i < drops.length; i++) {
          const d = drops[i];
          if (d.dead) continue;
          const distFish = Math.hypot(d.x - fish.x, d.y - fish.y);
          if (d.type === 'lava' && distFish < fish.r + 9) {
            ended = true;
            fxShake(api, 5.5);
            fxFlash(api, '#FEE2E2', 0.3);
            api.sfx('boom');
            api.particles(fish.x, fish.y, ['#EF4444', '#F97316', '#64748B'], 28);
            api.loseLevel('滾燙的紅岩漿流到小魚身上囉！記得先排掉岩漿或用藍水冷卻它！');
            return;
          }
          if (d.type === 'water' && distFish < 72) {
            waterCount++;
          }
        }

        setAudioHeat(Math.min(0.85, waterCount * 0.085));
        api.setScore(`魚缸水量 ${Math.min(10, waterCount)} / 10`, `第 ${lv} 關`);
        if (waterCount >= 10 && !ended) {
          ended = true;
          fish.happy = true;
          fxHitstop(api, 0.04);
          fxFlash(api, '#E0F2FE', 0.28);
          fxShake(api, 3.2);
          setAudioHeat(1);
          [60, 64, 67, 72].forEach((m, k) => api.note(m + k * 0.01, 0.22, 'sine'));
          // 小丑魚獲救愛心歡呼氣泡！
          for (let k = 0; k < 10; k++) {
            hearts.push({
              x: fish.x + (Math.random() - 0.5) * 44,
              y: fish.y - 10,
              vx: (Math.random() - 0.5) * 55,
              vy: -(48 + Math.random() * 65),
              r: 6 + Math.random() * 5,
              life: 0.9 + Math.random() * 0.35,
              maxLife: 1.25
            });
          }
          api.sfx('correct');
          api.particles(fish.x, fish.y - 10, ['#38BDF8', '#7DD3FC', '#FACC15', '#FB7185'], 32);
          api.popupText(fish.x, fish.y - 42, '🐠 好涼快呀！謝謝你！', '#0284C7');
          api.setTimeout(() => {
            api.winLevel(3, 120 + lv * 20, '太聰明了！清涼的海水流進魚缸，小丑魚開心游來游去囉！');
          }, 680);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'ocean', elapsed);
        // 柔和半透明背板讓管道更清晰
        api.draw.roundRect(ctx, 130, 46, 540, 428, 28, 'rgba(15,23,42,0.48)', 'rgba(255,255,255,0.48)', 3);

        // 右上角重試鈕
        api.draw.pillButton(ctx, 658, 14, 122, 40, '🔄 重設', '#F59E0B', '#FFFFFF', false);

        // 液體水珠（清涼水波光暈）與滾燙岩漿珠（脈動火紅光暈）
        drops.forEach((d, idx) => {
          if (d.dead) return;
          ctx.save();
          if (d.type === 'water') {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
            ctx.beginPath();
            ctx.arc(d.x, d.y, safeR(d.r + 5.5), 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#38BDF8';
            ctx.beginPath();
            ctx.arc(d.x, d.y, safeR(d.r + 2.6), 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#E0F2FE';
            ctx.beginPath();
            ctx.arc(d.x - 2.2, d.y - 2.2, 2.8, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const pulse = 1 + Math.sin(elapsed * 8 + idx * 0.7) * 0.12;
            ctx.fillStyle = 'rgba(249, 115, 22, 0.32)';
            ctx.beginPath();
            ctx.arc(d.x, d.y, safeR((d.r + 6) * pulse), 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#EF4444';
            ctx.beginPath();
            ctx.arc(d.x, d.y, safeR(d.r + 2.6), 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FDE047';
            ctx.beginPath();
            ctx.arc(d.x, d.y, safeR(3.8 * pulse), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });

        // 流水上升晶瑩微泡與岩漿熾熱微光火星
        waterBubbles.forEach(wb => {
          const a = Math.max(0, wb.life / (wb.maxLife || 0.55));
          ctx.save();
          ctx.globalAlpha = a * 0.75;
          ctx.strokeStyle = '#E0F2FE';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(wb.x, wb.y, safeR(wb.r), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });
        emberParticles.forEach(em => {
          const a = Math.max(0, em.life / (em.maxLife || 0.52));
          ctx.save();
          ctx.globalAlpha = a * 0.9;
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(em.x, em.y, safeR(em.r * a), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 水滅岩漿冷卻石與上升白色蒸氣雲團
        stones.forEach(st => {
          ctx.save();
          ctx.globalAlpha = Math.max(0, st.life);
          api.draw.glossyBall(ctx, st.x, st.y, 8, '#64748B', '#CBD5E1');
          ctx.restore();
        });
        steamPuffs.forEach(sp => {
          const a = Math.max(0, sp.life / (sp.maxLife || 0.62));
          ctx.save();
          ctx.globalAlpha = a * 0.55;
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, safeR(sp.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 刺刺毒河豚（危險紫光呼吸圈＋旋轉小尖刺）
        hazards.forEach(hz => {
          if (!hz.alive) return;
          ctx.save();
          ctx.translate(hz.x, hz.y);
          ctx.strokeStyle = `rgba(216, 180, 254, ${(0.35 + 0.25 * Math.sin(elapsed * 8)).toFixed(2)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, safeR(hz.r + 10), 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#FDE047';
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4 + elapsed * 1.5;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a - 0.18) * hz.r, Math.sin(a - 0.18) * hz.r);
            ctx.lineTo(Math.cos(a) * (hz.r + 7), Math.sin(a) * (hz.r + 7));
            ctx.lineTo(Math.cos(a + 0.18) * hz.r, Math.sin(a + 0.18) * hz.r);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
          api.draw.glossyBall(ctx, hz.x, hz.y, safeR(hz.r), '#A855F7', '#FDE047');
          api.draw.emoji(ctx, '🐡', hz.x, hz.y, 34);
        });

        // 手繪精緻鮮橘白條紋可愛小丑魚（自然呼吸擺尾＋獲救歡呼）
        const fishBob = fish.happy ? Math.sin(elapsed * 12) * 7 : Math.sin(elapsed * 3.2) * 3;
        const fishBreath = 1 + Math.sin(elapsed * (fish.happy ? 10 : 4)) * 0.04;
        const fishBlink = !fish.happy && (elapsed % 3.8) > 3.65;
        ctx.save();
        ctx.translate(fish.x, fish.y + fishBob);
        ctx.scale(fishBreath, 2 - fishBreath);
        const tailWag = Math.sin(elapsed * (fish.happy ? 16 : 6.5)) * 0.28;
        // 擺動扇形尾鰭
        ctx.save();
        ctx.translate(18, 0);
        ctx.rotate(tailWag);
        ctx.fillStyle = '#F97316';
        ctx.strokeStyle = '#9A3412';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(16, -13);
        ctx.quadraticCurveTo(20, 0, 16, 13);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // 背鰭與胸鰭
        ctx.fillStyle = '#EA580C';
        ctx.beginPath();
        ctx.ellipse(-2, -16, 9, 5, -0.2, 0, Math.PI * 2);
        ctx.fill();

        // 圓潤小丑魚身體與白色條紋帶
        ctx.fillStyle = '#FB923C';
        ctx.strokeStyle = '#9A3412';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(-2, 0, 22, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-4, -14, 7, 28);
        ctx.strokeRect(-4, -14, 7, 28);

        // 水汪汪大眼睛（含自然眨眼與獲救彎月笑眼）
        if (fish.happy) {
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(-12, -3, 4.5, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        } else if (fishBlink) {
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-16, -4);
          ctx.lineTo(-8, -4);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(-12, -4, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(-13, -4, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(-14, -5, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // 獲救飄升小愛心
        hearts.forEach(ht => {
          const a = Math.max(0, ht.life / (ht.maxLife || 1.2));
          const hr = safeR(ht.r);
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(ht.x, ht.y);
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.moveTo(0, hr * 0.8);
          ctx.bezierCurveTo(-hr * 1.2, 0, -hr, -hr, 0, -hr * 0.3);
          ctx.bezierCurveTo(hr, -hr, hr * 1.2, 0, 0, hr * 0.8);
          ctx.fill();
          ctx.restore();
        });

        if (!fish.happy) {
          api.draw.roundRect(ctx, fish.x + 14, fish.y - 38 + fishBob, 46, 24, 12, 'rgba(255,255,255,0.9)', '#38BDF8', 2);
          api.draw.text(ctx, '💧?', fish.x + 37, fish.y - 25 + fishBob, 14, '#0284C7');
        }

        // 透明玻璃水道牆壁
        ctx.save();
        ctx.lineCap = 'round';
        walls.forEach(w => {
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 9;
          ctx.beginPath();
          ctx.moveTo(w.x1, w.y1);
          ctx.lineTo(w.x2, w.y2);
          ctx.stroke();

          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(w.x1, w.y1);
          ctx.lineTo(w.x2, w.y2);
          ctx.stroke();
        });
        ctx.restore();

        // 金色插銷金屬高光與拔出彈飛特效
        pins.forEach(p => {
          if (p.anim >= 1) return;
          const dirX = p.hx - (p.x1 + p.x2) * 0.5;
          const dirY = p.hy - (p.y1 + p.y2) * 0.5;
          const dLen = Math.hypot(dirX, dirY) || 1;
          const easeOut = 1 - Math.pow(1 - p.anim, 2);
          const shiftX = (dirX / dLen) * easeOut * 210;
          const shiftY = (dirY / dLen) * easeOut * 210;

          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p.anim);
          ctx.translate(shiftX, shiftY);

          // 待機柔和金環提示可拔出
          if (!p.pulled) {
            const pulseR = safeR(22 + Math.sin(elapsed * 5 + p.numId) * 3.5);
            ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(p.hx, p.hy, pulseR, 0, Math.PI * 2);
            ctx.stroke();
          }

          // 插銷立體金屬長桿＋高光白線
          ctx.strokeStyle = '#92400E';
          ctx.lineWidth = 11.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x1, p.y1);
          ctx.lineTo(p.hx, p.hy);
          ctx.stroke();

          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 6.5;
          ctx.beginPath();
          ctx.moveTo(p.x1, p.y1);
          ctx.lineTo(p.hx, p.hy);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p.x1, p.y1 - 2);
          ctx.lineTo(p.hx, p.hy - 2);
          ctx.stroke();

          // 金色拉環與編號
          api.draw.glossyBall(ctx, p.hx, p.hy, 17, '#F59E0B', '#FEF08A');
          api.draw.text(ctx, String(p.numId), p.hx, p.hy + 1, 16, '#FFFFFF', 'center', '#78350F', 3);
          ctx.restore();
        });

        // 拔針彈飛金色星光火花
        pinSparks.forEach(ps => {
          const a = Math.max(0, ps.life / (ps.maxLife || 0.42));
          ctx.save();
          ctx.globalAlpha = a;
          api.draw.star(ctx, ps.x, ps.y, safeR(ps.r * 2 * a), safeR(ps.r * 0.8 * a), 4, ps.color, '#FFFFFF');
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 017 塗鴉跳跳樂 (Doodle Jump 改編版 — 3A 質感升級)
  // ===========================================================================
  registerGame({
    id: 'g017',
    num: 17,
    title: '塗鴉跳跳樂',
    category: 'mobile',
    ages: ['3-6', '7-8', '9-10'],
    ageLabel: '大班～中年級',
    sourceTag: 'Doodle Jump 改編',
    icon: '🦘',
    bgmTrack: 0,
    controlsHint: '移動滑鼠、按鍵盤左右方向鍵或下方虛擬按鈕控制跳跳怪，一路踩踏板跳上雲端城堡！',
    rulesText: '控制可愛跳跳怪踩著踏板與彈簧墊一直往上跳！穿過畫面左邊會從右邊跑出來喔！',
    setup(api) {
      api.enableDPad('lr');

      const lv = api.level;
      const goalHeight = 950 + lv * 280; // 隨關卡 1~10 遞增目標高度
      let camY = 0; // 往上升時 camY 變負值
      let maxClimb = 0;
      let bonusCount = 0;
      let useMouseFollow = false;
      let won = false;
      let trailTick = 0;

      const hero = {
        x: 400,
        y: 390,
        vx: 0,
        vy: -560,
        r: 24,
        jetpackTime: 0,
        facing: 1,
        squash: 0.16,
        squashVel: 0
      };

      const platforms = [];
      const bonusStars = [];
      const jumpRings = [];
      const heroTrail = [];

      api.onCleanup(() => setAudioHeat(0));

      // 底部安全起始大平台
      platforms.push({ x: 310, y: 445, w: 180, h: 18, type: 'normal', vx: 0, spring: false, prop: false, broken: false, dip: 0, springAnim: 0 });

      // 往上連續鋪設保證跳得到的踏板直到終點彩虹雲端台
      let genY = 380;
      let prevMainX = 355;
      let stepIdx = 0;
      while (-genY < goalHeight - 80) {
        genY -= 58 + Math.random() * 22;
        stepIdx++;
        const w = Math.max(88, 118 - lv * 2.5);
        const minX = Math.max(55, prevMainX - 230);
        const maxX = Math.min(api.W - 55 - w, prevMainX + 230);
        const x = minX + Math.random() * Math.max(20, maxX - minX);
        prevMainX = x;
        const r = Math.random();
        let type = 'normal';
        if (lv >= 2 && r < Math.min(0.36, 0.10 + lv * 0.03)) {
          type = 'moving';
        }
        const hasSpring = type === 'normal' && Math.random() < 0.20;
        const hasProp = !hasSpring && type === 'normal' && lv >= 2 && Math.random() < 0.06;

        platforms.push({
          x,
          baseX: x,
          y: genY,
          w,
          h: 17,
          type,
          vx: type === 'moving' ? (Math.random() < 0.5 ? -1 : 1) * (65 + lv * 8) : 0,
          spring: hasSpring,
          prop: hasProp,
          broken: false,
          breakAnim: 0,
          dip: 0,
          springAnim: 0
        });

        // 每隔幾層安插一顆飄浮小星星彩蛋
        if (stepIdx % 4 === 2) {
          bonusStars.push({
            x: x + w * 0.5 + (Math.random() - 0.5) * 40,
            y: genY - 36,
            got: false,
            phase: stepIdx * 0.9
          });
        }

        // 額外穿插脆餅乾假踏板增加趣味（不影響主路徑！）
        if (lv >= 3 && Math.random() < 0.25) {
          platforms.push({
            x: 60 + Math.random() * (api.W - 160),
            y: genY + 28,
            w: 88,
            h: 16,
            type: 'fragile',
            vx: 0,
            spring: false,
            prop: false,
            broken: false,
            breakAnim: 0,
            dip: 0,
            springAnim: 0
          });
        }
      }

      // 雲端終點彩虹大平台
      const finishY = -goalHeight + 380;
      platforms.push({
        x: 140,
        y: finishY,
        w: 520,
        h: 26,
        type: 'goal',
        vx: 0,
        spring: false,
        prop: false,
        broken: false,
        dip: 0,
        springAnim: 0
      });

      api.setScore(`高度 0 m`, `目標 ${Math.round(goalHeight / 10)} m`);
      api.setPrompt(`控制長耳跳跳怪踩踏板往上跳，衝上 ${Math.round(goalHeight / 10)} 公尺高的彩虹雲端城堡！`, true);
      api.addHotspot('climb_hud', 20, 14, 210, 44, '往上跳到目標高度就能過關喔', null, true);

      // 同時支援 iPad 點擊位置導引與滑動跟隨！
      api.onPointerDown((px) => {
        useMouseFollow = true;
        hero.targetX = px;
      });
      api.onPointerMove((px) => {
        useMouseFollow = true;
        hero.targetX = px;
      });

      api.onKeyDown((key) => {
        if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'a' || key === 'd' || key === 'A' || key === 'D') {
          useMouseFollow = false;
        }
      });

      function lerpChannel(a, b, t) {
        return Math.round(a + (b - a) * t);
      }

      api.onUpdate((dt) => {
        for (let i = jumpRings.length - 1; i >= 0; i--) {
          jumpRings[i].life -= dt;
          if (jumpRings[i].life <= 0) jumpRings.splice(i, 1);
        }
        for (let i = heroTrail.length - 1; i >= 0; i--) {
          heroTrail[i].life -= dt;
          if (heroTrail[i].life <= 0) heroTrail.splice(i, 1);
        }

        if (won) return;

        // 角色起跳拉伸／落地壓扁阻尼回彈
        const targetSquash = hero.vy < -260 ? 0.22 : (hero.vy > 280 ? -0.10 : 0);
        hero.squashVel += (targetSquash - hero.squash) * 160 * dt;
        hero.squashVel *= Math.pow(0.015, dt);
        hero.squash = Math.max(-0.36, Math.min(0.32, hero.squash + hero.squashVel * dt));

        // 左右移動控制（鍵盤優先，否則平滑跟隨滑鼠）
        const leftPressed = api.keys.ArrowLeft || api.keys.KeyA || api.keys.a || api.keys.A;
        const rightPressed = api.keys.ArrowRight || api.keys.KeyD || api.keys.d || api.keys.D;

        if (leftPressed) {
          useMouseFollow = false;
          hero.vx = -340;
          hero.facing = -1;
        } else if (rightPressed) {
          useMouseFollow = false;
          hero.vx = 340;
          hero.facing = 1;
        } else if (useMouseFollow && typeof hero.targetX === 'number') {
          const diff = hero.targetX - hero.x;
          hero.vx = Math.max(-380, Math.min(380, diff * 7.5));
          if (Math.abs(diff) > 6) hero.facing = diff > 0 ? 1 : -1;
        } else {
          hero.vx *= 0.86;
        }

        // 竹蜻蜓飛衝狀態 vs 重力狀態
        const prevBottom = hero.y + hero.r;
        if (hero.jetpackTime > 0) {
          hero.jetpackTime -= dt;
          hero.vy = -760;
        } else {
          hero.vy += 1180 * dt;
        }

        hero.x += hero.vx * dt;
        hero.y += hero.vy * dt;

        // 高速上升／竹蜻蜓飛衝彩虹光軌
        trailTick += dt;
        if ((hero.jetpackTime > 0 || hero.vy < -620) && trailTick >= 0.028) {
          trailTick = 0;
          heroTrail.push({
            x: hero.x + (Math.random() - 0.5) * 10,
            y: hero.y + hero.r * 0.4,
            r: hero.jetpackTime > 0 ? 11 : 8,
            color: hero.jetpackTime > 0 ? '#FACC15' : '#38BDF8',
            life: 0.32,
            maxLife: 0.32
          });
          if (heroTrail.length > 26) heroTrail.shift();
        }

        // 經典左右穿牆
        if (hero.x < -15) hero.x = api.W + 15;
        else if (hero.x > api.W + 15) hero.x = -15;

        // 移動踏板、下沉回彈與彈簧震盪更新
        platforms.forEach(p => {
          if (p.dip > 0) p.dip = Math.max(0, p.dip - dt * 28);
          if (p.springAnim > 0) p.springAnim = Math.max(0, p.springAnim - dt * 2.2);
          if (p.type === 'moving') {
            p.x += p.vx * dt;
            const minBound = Math.max(35, (p.baseX || p.x) - 115);
            const maxBound = Math.min(api.W - 35 - p.w, (p.baseX || p.x) + 115);
            if (p.x <= minBound) { p.x = minBound; p.vx = Math.abs(p.vx); }
            else if (p.x >= maxBound) { p.x = maxBound; p.vx = -Math.abs(p.vx); }
          } else if (p.broken) {
            p.y += 320 * dt;
            p.breakAnim = Math.min(1, (p.breakAnim || 0) + dt * 3.5);
          }
        });

        // 收集沿途小星星彩蛋
        bonusStars.forEach(st => {
          if (!st.got && Math.hypot(hero.x - st.x, hero.y - st.y) < hero.r + 22) {
            st.got = true;
            bonusCount++;
            jumpRings.push({ x: st.x, y: st.y, r: 8, maxR: 52, color: '#FACC15', life: 0.34, maxLife: 0.34, isEllipse: false });
            api.sfx('star');
            api.note(72 + (bonusCount % 6) * 2, 0.16, 'sine');
            api.particles(st.x, st.y - camY, ['#FACC15', '#FEF08A', '#FFFFFF'], 16);
            api.popupText(st.x, st.y - camY - 14, '⭐ 彩蛋星星 +10！', '#D97706');
          }
        });

        // 往下落時踩踏板判定
        const curBottom = hero.y + hero.r;
        if (hero.vy > 0) {
          for (let i = 0; i < platforms.length; i++) {
            const p = platforms[i];
            if (p.broken) continue;
            if (
              hero.x + 16 >= p.x &&
              hero.x - 16 <= p.x + p.w &&
              prevBottom <= p.y + 12 &&
              curBottom >= p.y
            ) {
              if (p.type === 'fragile') {
                p.broken = true;
                p.breakAnim = 0.01;
                fxShake(api, 1.5);
                api.sfx('pop');
                api.particles(p.x + p.w * 0.5, p.y - camY, ['#F97316', '#FDBA74'], 12);
                continue;
              }

              hero.y = p.y - hero.r;
              hero.squash = -0.32;
              hero.squashVel = 5.5;
              p.dip = 8;

              if (p.type === 'goal') {
                won = true;
                hero.vy = -420;
                fxFlash(api, '#FEF08A', 0.32);
                fxShake(api, 3.8);
                setAudioHeat(1);
                api.sfx('correct');
                api.winLevel(3, Math.round(goalHeight / 2) + bonusCount * 10, '太厲害了！跳跳怪成功跳上彩虹雲端城堡囉！');
                return;
              }

              if (p.prop) {
                p.prop = false;
                hero.jetpackTime = 1.45;
                fxHitstop(api, 0.028);
                fxFlash(api, '#FEF08A', 0.2);
                fxShake(api, 3.0);
                jumpRings.push({ x: hero.x, y: p.y, r: 12, maxR: 84, color: '#38BDF8', life: 0.42, maxLife: 0.42, isEllipse: true });
                api.sfx('magic');
                api.speak('竹蜻蜓起飛！衝呀！', { rate: 1.1 });
              } else if (p.spring && Math.abs(hero.x - (p.x + p.w * 0.5)) < 34) {
                hero.vy = -920;
                p.springAnim = 1.0;
                fxHitstop(api, 0.025);
                fxFlash(api, '#FEF08A', 0.18);
                fxShake(api, 3.4);
                jumpRings.push({ x: hero.x, y: p.y, r: 10, maxR: 92, color: '#FACC15', life: 0.44, maxLife: 0.44, isEllipse: true });
                jumpRings.push({ x: hero.x, y: p.y, r: 6, maxR: 58, color: '#FB923C', life: 0.34, maxLife: 0.34, isEllipse: true });
                api.sfx('jump');
                api.note(76, 0.16, 'triangle');
                api.particles(hero.x, p.y - camY, ['#FACC15', '#FB923C', '#FFFFFF'], 22);
                api.popupText(hero.x, p.y - camY - 18, '🌀 超級彈簧跳！', '#EA580C');
              } else {
                hero.vy = -610;
                jumpRings.push({ x: hero.x, y: p.y, r: 8, maxR: 46, color: p.type === 'moving' ? '#38BDF8' : '#86EFAC', life: 0.28, maxLife: 0.28, isEllipse: true });
                api.sfx('bounce');
              }
              break;
            }
          }
        }

        // 若飛衝直接越過終點高度也算過關！
        if (hero.y <= finishY - 10 && !won) {
          won = true;
          fxFlash(api, '#FEF08A', 0.32);
          setAudioHeat(1);
          api.winLevel(3, Math.round(goalHeight / 2) + bonusCount * 10, '一飛衝天！成功抵達彩虹雲端城堡！');
          return;
        }

        // 攝影機只往上捲動
        const targetCam = hero.y - 215;
        if (targetCam < camY) {
          camY = targetCam;
        }
        const climbed = Math.max(0, Math.round((390 - hero.y) / 10));
        if (climbed > maxClimb) {
          maxClimb = climbed;
          api.setScore(`高度 ${maxClimb} m`, `目標 ${Math.round(goalHeight / 10)} m`);
        }

        // 音樂熱度隨高度與飛衝狀態動態提升
        const climbRatio = Math.max(0, Math.min(1, (-camY) / Math.max(200, goalHeight)));
        setAudioHeat(Math.min(1, climbRatio * 0.6 + (hero.jetpackTime > 0 ? 0.45 : (hero.vy < -700 ? 0.25 : 0))));

        // 掉出鏡頭底部失敗
        if (hero.y - camY > api.H + 55) {
          setAudioHeat(0);
          api.loseLevel('不小心踩空掉下來囉！看準綠色跟藍色踏板再跳一次吧！');
        }
      });

      api.onRender((ctx, elapsed) => {
        // 隨攀升高度平滑漸變的手繪方格筆記本氛圍背景（晨曦暖白 -> 晴空淡藍 -> 雲海暮紫）
        const climbRatio = Math.max(0, Math.min(1, (-camY) / Math.max(200, goalHeight)));
        let rBg, gBg, bBg;
        if (climbRatio < 0.55) {
          const t = climbRatio / 0.55;
          rBg = lerpChannel(255, 224, t);
          gBg = lerpChannel(253, 242, t);
          bBg = lerpChannel(245, 254, t);
        } else {
          const t = (climbRatio - 0.55) / 0.45;
          rBg = lerpChannel(224, 237, t);
          gBg = lerpChannel(242, 233, t);
          bBg = lerpChannel(254, 254, t);
        }
        ctx.fillStyle = `rgb(${rBg},${gBg},${bBg})`;
        ctx.fillRect(-60, 0, api.W + 120, api.H);

        const gridStep = 28;
        const offsetY = ((-camY * 0.5) % gridStep + gridStep) % gridStep;
        ctx.strokeStyle = 'rgba(56,189,248,0.20)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = -56; x <= api.W + 56; x += gridStep) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, api.H);
        }
        for (let y = offsetY; y < api.H; y += gridStep) {
          ctx.moveTo(-60, y);
          ctx.lineTo(api.W + 60, y);
        }
        ctx.stroke();

        // 視差緩動背景小雲朵與高空小星星氛圍
        for (let c = 0; c < 4; c++) {
          const cx = ((c * 240 + elapsed * (8 + c * 2)) % 920) - 60;
          const cy = ((c * 145 - camY * 0.22) % (api.H + 120) + (api.H + 120)) % (api.H + 120) - 60;
          ctx.save();
          ctx.globalAlpha = 0.45;
          api.draw.cloud(ctx, cx, cy, 0.58 + (c % 2) * 0.16);
          ctx.restore();
        }
        if (climbRatio > 0.35) {
          const starAlpha = Math.min(0.75, (climbRatio - 0.35) * 1.2);
          ctx.save();
          for (let s = 0; s < 14; s++) {
            const sx = (s * 173 + 67) % api.W;
            const sy = ((s * 97 - camY * 0.15) % api.H + api.H) % api.H;
            const tw = 0.4 + 0.6 * Math.abs(Math.sin(elapsed * 3 + s));
            ctx.globalAlpha = starAlpha * tw;
            api.draw.star(ctx, sx, sy, 5.5, 2.5, 4, '#FACC15');
          }
          ctx.restore();
        }

        // 左側筆記本紅線
        ctx.strokeStyle = 'rgba(244,63,94,0.32)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(52, 0);
        ctx.lineTo(52, api.H);
        ctx.stroke();

        // 高速上升／竹蜻蜓飛衝兩側速度線
        if (hero.jetpackTime > 0 || hero.vy < -680) {
          ctx.save();
          ctx.strokeStyle = hero.jetpackTime > 0 ? 'rgba(250, 204, 21, 0.48)' : 'rgba(56, 189, 248, 0.42)';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          for (let k = 0; k < 8; k++) {
            const lx = k < 4 ? (14 + k * 24) : (api.W - 14 - (k - 4) * 24);
            const ly = ((elapsed * 920 + k * 87) % (api.H + 120)) - 60;
            ctx.beginPath();
            ctx.moveTo(lx, ly);
            ctx.lineTo(lx, ly + 48);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 繪製小星星彩蛋
        bonusStars.forEach(st => {
          if (st.got) return;
          const sy = st.y - camY + Math.sin(elapsed * 4 + st.phase) * 5;
          if (sy < -40 || sy > api.H + 40) return;
          ctx.save();
          const sg = ctx.createRadialGradient(st.x, sy, 2, st.x, sy, 22);
          sg.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
          sg.addColorStop(1, 'rgba(250, 204, 21, 0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(st.x, sy, 22, 0, Math.PI * 2);
          ctx.fill();
          api.draw.star(ctx, st.x, sy, 13, 6, 5, '#FACC15', '#CA8A04');
          ctx.restore();
        });

        // 繪製視野內的所有踏板（含踩踏下沉回彈、移動平台推進光效、彈簧伸縮震盪）
        platforms.forEach(p => {
          const sy = p.y - camY + (p.dip || 0);
          if (sy < -60 || sy > api.H + 50) return;

          if (p.type === 'goal') {
            api.draw.roundRect(ctx, p.x, sy, p.w, p.h, 13, '#F472B6', '#FACC15', 4);
            api.draw.emoji(ctx, '🏰', p.x + p.w * 0.5, sy - 28, 54);
            api.draw.emoji(ctx, '🌈', p.x + 60, sy - 22, 38);
            api.draw.emoji(ctx, '🌈', p.x + p.w - 60, sy - 22, 38);
            api.draw.text(ctx, '🏁 雲端終點', p.x + p.w * 0.5, sy + 13, 16, '#FFFFFF');
          } else if (p.type === 'moving') {
            // 移動平台兩側微光氣流噴點
            ctx.save();
            ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
            ctx.beginPath();
            ctx.arc(p.x - 5, sy + p.h * 0.5, 5 + Math.sin(elapsed * 12) * 1.5, 0, Math.PI * 2);
            ctx.arc(p.x + p.w + 5, sy + p.h * 0.5, 5 + Math.sin(elapsed * 12) * 1.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            api.draw.roundRect(ctx, p.x, sy, p.w, p.h, 9, '#38BDF8', '#0284C7', 3);
            ctx.fillStyle = 'rgba(255,255,255,0.48)';
            ctx.fillRect(p.x + 12, sy + 3, p.w - 24, 4);
          } else if (p.type === 'fragile') {
            if (p.broken) {
              const split = (p.breakAnim || 0.2) * 18;
              ctx.save();
              ctx.globalAlpha = Math.max(0.15, 1 - (p.breakAnim || 0));
              api.draw.roundRect(ctx, p.x - split, sy, p.w * 0.48, p.h, 6, '#CBD5E1', '#64748B', 2);
              api.draw.roundRect(ctx, p.x + p.w * 0.52 + split, sy, p.w * 0.48, p.h, 6, '#CBD5E1', '#64748B', 2);
              ctx.restore();
            } else {
              api.draw.roundRect(ctx, p.x, sy, p.w, p.h, 8, '#FB923C', '#C2410C', 2.5);
              ctx.strokeStyle = '#7C2D12';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(p.x + p.w * 0.45, sy + 2);
              ctx.lineTo(p.x + p.w * 0.52, sy + p.h - 2);
              ctx.stroke();
            }
          } else {
            api.draw.roundRect(ctx, p.x, sy, p.w, p.h, 9, '#4ADE80', '#15803D', 3);
            ctx.fillStyle = 'rgba(255,255,255,0.48)';
            ctx.fillRect(p.x + 12, sy + 3, p.w - 24, 4);
          }

          // 彈簧（帶伸縮螺旋震盪動畫）
          if (p.spring) {
            const sprH = 11 + (p.springAnim ? Math.abs(Math.sin(p.springAnim * Math.PI * 3)) * 16 * p.springAnim : 0);
            const sx = p.x + p.w * 0.5;
            ctx.save();
            ctx.strokeStyle = '#92400E';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(sx - 9, sy);
            ctx.lineTo(sx + 9, sy - sprH * 0.45);
            ctx.lineTo(sx - 9, sy - sprH * 0.85);
            ctx.stroke();
            ctx.restore();
            api.draw.roundRect(ctx, sx - 14, sy - sprH - 6, 28, 8, 4, '#FACC15', '#B45309', 2);
          }
          if (p.prop) {
            api.draw.emoji(ctx, '🚁', p.x + p.w * 0.5, sy - 18 + Math.sin(elapsed * 6) * 2, 28);
          }
        });

        // 起跳／彈簧震盪光波環
        jumpRings.forEach(jr => {
          const p = 1 - jr.life / (jr.maxLife || 0.34);
          const curR = safeR(jr.r + (jr.maxR - jr.r) * (1 - Math.pow(1 - p, 3)), 2);
          const ry = jr.y - camY;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p) * 0.85;
          ctx.strokeStyle = jr.color;
          ctx.lineWidth = Math.max(1.5, 5.5 * (1 - p));
          ctx.beginPath();
          if (jr.isEllipse) {
            ctx.ellipse(jr.x, ry, curR, safeR(curR * 0.34, 1.5), 0, 0, Math.PI * 2);
          } else {
            ctx.arc(jr.x, ry, curR, 0, Math.PI * 2);
          }
          ctx.stroke();
          ctx.restore();
        });

        // 飛行上升光軌殘影
        heroTrail.forEach(tr => {
          const a = Math.max(0, tr.life / (tr.maxLife || 0.32));
          ctx.save();
          ctx.globalAlpha = a * 0.55;
          ctx.fillStyle = tr.color;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y - camY, safeR(tr.r * a), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 純手繪 Q 彈可愛塗鴉跳跳怪（彈性拉伸壓扁＋軟Q長耳朵＋圓肚皮＋彈力小腳丫！）
        const hx = hero.x;
        const hy = hero.y - camY;
        const scaleY = Math.max(0.68, Math.min(1.32, 1 + hero.squash));
        const scaleX = Math.max(0.72, Math.min(1.36, 1 - hero.squash * 0.78));
        const earDroop = Math.max(-0.35, Math.min(0.45, hero.vy * 0.0006));
        const legKick = hero.vy < 0 ? 6 : -2;

        ctx.save();
        ctx.translate(hx, hy);
        ctx.scale(hero.facing * scaleX, scaleY);

        [[-10, -0.25 - earDroop], [9, 0.25 + earDroop]].forEach(([ex, ang]) => {
          ctx.save();
          ctx.translate(ex, -hero.r + 4);
          ctx.rotate(ang);
          ctx.fillStyle = '#84CC16';
          ctx.strokeStyle = '#365314';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(0, -14, 7.5, 16, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FDA4AF';
          ctx.beginPath();
          ctx.ellipse(0, -13, 3.8, 10, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        ctx.fillStyle = '#65A30D';
        ctx.strokeStyle = '#365314';
        ctx.lineWidth = 2.6;
        [-13, 0, 13].forEach((lx, idx) => {
          const ly = hero.r - 2 + legKick + (idx === 1 ? 2 : 0);
          ctx.beginPath();
          ctx.moveTo(lx - 3, hero.r - 8);
          ctx.lineTo(lx - 3, ly);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(lx + 1, ly + 2, 6.5, 4.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        const bg = ctx.createRadialGradient(-6, -6, 3, 0, 0, safeR(hero.r));
        bg.addColorStop(0, '#D9F99D');
        bg.addColorStop(0.55, '#A3E635');
        bg.addColorStop(1, '#65A30D');
        ctx.fillStyle = bg;
        ctx.strokeStyle = '#365314';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, safeR(hero.r), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.ellipse(2, 8, 13, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#A3E635';
        ctx.beginPath();
        ctx.ellipse(-hero.r + 1, 3, 6.5, 4.5, -0.4, 0, Math.PI * 2);
        ctx.ellipse(hero.r - 1, 3, 6.5, 4.5, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        api.draw.cuteFace(ctx, 2, -2, 19, hero.vy < -350 || hero.jetpackTime > 0 ? 'excited' : 'happy');

        if (hero.jetpackTime > 0) {
          ctx.fillStyle = '#EF4444';
          ctx.strokeStyle = '#7F1D1D';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, -hero.r + 2, 12, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 4;
          const bladeW = Math.cos(elapsed * 35) * 22;
          ctx.beginPath();
          ctx.moveTo(0, -hero.r - 10);
          ctx.lineTo(0, -hero.r - 17);
          ctx.moveTo(-bladeW, -hero.r - 17);
          ctx.lineTo(bladeW, -hero.r - 17);
          ctx.stroke();
        }
        ctx.restore();
      });
    }
  });

  // ===========================================================================
  // 018 螺旋塔碎碎球 (Stack Ball 3D圓環粉碎版 — 3A 質感升級)
  // ===========================================================================
  registerGame({
    id: 'g018',
    num: 18,
    title: '螺旋塔碎碎球',
    category: 'mobile',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'Stack Ball 爆款',
    icon: '🏀',
    bgmTrack: 6,
    controlsHint: '按住滑鼠左鍵或空白鍵讓小球往下猛砸彩色圓盤！遇到黑色鐵塊快放開手停住！',
    rulesText: '按住不放就能一路擊碎彩色圓環！小心避開旋轉的黑色鐵塊，集滿連擊火焰連黑鐵都能撞碎喔！',
    setup(api) {
      const PALETTES = [
        ['#FF6B6B', '#C83E3E', '#FCA5A5'],
        ['#4ECDC4', '#249EA0', '#A7F3D0'],
        ['#FACC15', '#CA8A04', '#FEF08A'],
        ['#A855F7', '#7E22CE', '#E9D5FF'],
        ['#FB923C', '#C2410C', '#FED7AA'],
        ['#EC4899', '#BE185D', '#FBCFE8']
      ];

      const lv = api.level;
      const totalRings = 15 + lv * 3; // 18 ~ 45 層
      const SEGMENTS = 8;
      const RING_STEP_Y = 30;
      const BALL_SCREEN_X = 400;
      const BALL_ORBIT_FRONT_Y = 235; // 圓環正前方球落點位置

      const pal = PALETTES[(lv - 1) % PALETTES.length];
      const rings = [];

      // 生成每一層圓環的 8 個扇形（true 代表黑色堅硬鐵塊，false 代表彩色可碎區塊）
      for (let i = 0; i < totalRings; i++) {
        const blackCount = Math.min(3, 1 + Math.floor((lv + (i % 3)) / 4));
        const segs = new Array(SEGMENTS).fill(false);
        const startSlot = (i * 2 + Math.floor(Math.random() * 2)) % SEGMENTS;
        for (let b = 0; b < blackCount; b++) {
          segs[(startSlot + b) % SEGMENTS] = true;
        }
        rings.push({
          index: i,
          y: i * RING_STEP_Y,
          offsetAng: i * 0.24,
          segs,
          broken: false
        });
      }

      let curRingIdx = 0;
      let towerAngle = 0;
      let camY = 0;
      let ballOffsetY = -28; // 相對於目前頂層圓環的高度
      let ballVy = 0;
      let ballSquash = 0;
      let smashing = false;
      let comboCharge = 0;
      let feverTime = 0;
      let shieldUsed = false; // 第 1~2 關給一次撞黑鐵彈開保護
      let won = false;
      let trailTick = 0;

      const shards = [];
      const impactRings = [];
      const ballTrail = [];
      const fireParticles = [];

      api.onCleanup(() => setAudioHeat(0));

      function syncHUD() {
        api.setScore(`擊碎 ${curRingIdx} / ${totalRings} 層`, feverTime > 0 ? '🔥 無敵火焰球！' : '按住往下砸');
      }
      syncHUD();
      api.setPrompt(`按住滑鼠左鍵擊碎全部 ${totalRings} 層彩色圓盤，看到黑色鐵塊記得放開手喔！`, true);
      api.addHotspot('stack_tower', 250, 95, 300, 360, '旋轉圓環塔，按住滑鼠擊碎彩色區塊，避開黑色鐵塊', null, false);

      function breakTopRing(r) {
        r.broken = true;
        curRingIdx++;
        ballSquash = -0.26;
        // 產生 8 塊旋轉飛散立體碎片
        for (let s = 0; s < SEGMENTS; s++) {
          const ang = (s / SEGMENTS) * Math.PI * 2 + towerAngle + r.offsetAng;
          shards.push({
            x: BALL_SCREEN_X + Math.cos(ang) * 95,
            y: BALL_ORBIT_FRONT_Y + Math.sin(ang) * 28,
            vx: Math.cos(ang) * (170 + Math.random() * 110),
            vy: -105 - Math.random() * 90,
            rot: ang,
            vrot: (Math.random() - 0.5) * 14,
            color: r.segs[s] ? '#1E293B' : pal[0],
            hi: r.segs[s] ? '#64748B' : pal[2],
            life: 0.62,
            maxLife: 0.62
          });
        }
        impactRings.push({
          x: BALL_SCREEN_X,
          y: BALL_ORBIT_FRONT_Y,
          r: 22,
          maxR: feverTime > 0 ? 155 : 118,
          color: feverTime > 0 ? '#FACC15' : pal[0],
          life: 0.34,
          maxLife: 0.34
        });
        fxShake(api, feverTime > 0 ? 3.4 : 2.1);
        if (curRingIdx % 5 === 0) {
          fxHitstop(api, 0.022);
          fxFlash(api, feverTime > 0 ? '#FEF08A' : '#FFFFFF', 0.14);
        }
        api.note(58 + (curRingIdx % 12), 0.09, 'triangle');
        syncHUD();

        if (curRingIdx >= totalRings && !won) {
          won = true;
          smashing = false;
          fxHitstop(api, 0.055);
          fxFlash(api, '#FEF08A', 0.34);
          fxShake(api, 5.2);
          setAudioHeat(1);
          api.sfx('win');
          api.particles(BALL_SCREEN_X, BALL_ORBIT_FRONT_Y + 25, [pal[0], '#FACC15', '#38BDF8', '#FFFFFF'], 42);
          api.setTimeout(() => {
            api.winLevel(3, totalRings * 25, `太暢快了！一口氣砸穿全部 ${totalRings} 層螺旋塔！`);
          }, 550);
        }
      }

      api.onUpdate((dt, elapsed) => {
        for (let i = shards.length - 1; i >= 0; i--) {
          const sh = shards[i];
          sh.x += sh.vx * dt;
          sh.y += sh.vy * dt;
          sh.vy += 560 * dt;
          sh.rot += sh.vrot * dt;
          sh.life -= dt;
          if (sh.life <= 0) shards.splice(i, 1);
        }
        for (let i = impactRings.length - 1; i >= 0; i--) {
          impactRings[i].life -= dt;
          if (impactRings[i].life <= 0) impactRings.splice(i, 1);
        }
        for (let i = ballTrail.length - 1; i >= 0; i--) {
          ballTrail[i].life -= dt;
          if (ballTrail[i].life <= 0) ballTrail.splice(i, 1);
        }
        for (let i = fireParticles.length - 1; i >= 0; i--) {
          const fp = fireParticles[i];
          fp.x += fp.vx * dt;
          fp.y += fp.vy * dt;
          fp.life -= dt;
          if (fp.life <= 0) fireParticles.splice(i, 1);
        }

        if (won) return;

        // 彈跳球壓扁回彈平滑衰減
        ballSquash *= Math.pow(0.015, dt);

        // 圓塔旋轉（高關卡加入平緩正反轉韻律）
        const baseRotSpd = 1.55 + lv * 0.14;
        const dir = lv >= 6 && Math.sin(elapsed * 0.75) < -0.6 ? -0.8 : 1;
        towerAngle += baseRotSpd * dir * dt;

        smashing = Boolean(api.pointer.down || api.keys[' '] || api.keys.Space || api.keys.ArrowDown);

        if (feverTime > 0) {
          feverTime = Math.max(0, feverTime - dt);
          if (feverTime === 0) syncHUD();
        }
        if (!smashing) {
          comboCharge = Math.max(0, comboCharge - dt * 5);
        }

        setAudioHeat(feverTime > 0 ? 1 : Math.min(0.8, (comboCharge / 9) * 0.7 + (smashing ? 0.25 : 0)));

        const topY = curRingIdx * RING_STEP_Y;
        camY += (topY - camY) * Math.min(1, dt * 12);

        const curBy = BALL_ORBIT_FRONT_Y + ballOffsetY - 16;
        trailTick += dt;
        if (trailTick >= 0.025) {
          trailTick = 0;
          ballTrail.push({
            x: BALL_SCREEN_X,
            y: curBy,
            r: smashing ? 18 : 13,
            color: feverTime > 0 ? '#EF4444' : (smashing ? '#FACC15' : pal[0]),
            life: 0.22,
            maxLife: 0.22
          });
          if (ballTrail.length > 16) ballTrail.shift();

          if (feverTime > 0 || smashing) {
            fireParticles.push({
              x: BALL_SCREEN_X + (Math.random() - 0.5) * 24,
              y: curBy - 6,
              vx: (Math.random() - 0.5) * 65,
              vy: -(90 + Math.random() * 120),
              r: feverTime > 0 ? (4.5 + Math.random() * 4.5) : (3 + Math.random() * 3),
              color: Math.random() < 0.5 ? '#FEF08A' : (feverTime > 0 ? '#EF4444' : '#FB923C'),
              life: 0.34,
              maxLife: 0.34
            });
            if (fireParticles.length > 36) fireParticles.shift();
          }
        }

        if (smashing) {
          ballOffsetY += 560 * dt;
          while (curRingIdx < totalRings && (camY + ballOffsetY) >= rings[curRingIdx].y - 4) {
            const ring = rings[curRingIdx];
            const relAng = ((Math.PI * 0.5 - (towerAngle + ring.offsetAng)) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
            const segIdx = Math.floor((relAng / (Math.PI * 2)) * SEGMENTS) % SEGMENTS;
            const hitBlack = ring.segs[segIdx];

            if (hitBlack && feverTime <= 0) {
              if (lv <= 2 && !shieldUsed) {
                shieldUsed = true;
                smashing = false;
                api.pointer.down = false;
                ballOffsetY = -42;
                ballVy = -260;
                ballSquash = -0.34;
                comboCharge = 0;
                fxShake(api, 4.5);
                fxFlash(api, '#FEF3C7', 0.24);
                api.sfx('wrong');
                api.popupText(BALL_SCREEN_X, BALL_ORBIT_FRONT_Y - 45, '🛡️ 護盾擋住一次！看到黑色要放開手喔！', '#F59E0B');
                api.speak('小心！撞到黑色鐵塊囉，轉到彩色再按住往下砸！');
                break;
              } else {
                fxHitstop(api, 0.06);
                fxShake(api, 6.5);
                fxFlash(api, '#FEE2E2', 0.36);
                setAudioHeat(0);
                api.sfx('boom');
                api.particles(BALL_SCREEN_X, BALL_ORBIT_FRONT_Y, ['#1E293B', '#EF4444', '#FACC15'], 32);
                api.loseLevel('撞到堅硬的黑色鐵塊碎掉囉！看到黑色轉過來記得先放開滑鼠喔！');
                return;
              }
            } else {
              breakTopRing(ring);
              comboCharge += 1;
              if (comboCharge >= 9 && feverTime <= 0) {
                feverTime = 2.4;
                comboCharge = 0;
                fxHitstop(api, 0.048);
                fxFlash(api, '#FEF08A', 0.32);
                fxShake(api, 5.2);
                api.sfx('magic');
                [64, 67, 72, 76].forEach((m, k) => api.note(m + k * 0.01, 0.2, 'triangle'));
                api.popupText(BALL_SCREEN_X, BALL_ORBIT_FRONT_Y - 50, '🔥 無敵火焰球啟動！連黑鐵都能撞碎！', '#EF4444');
                api.speak('超級火焰球衝刺！', { rate: 1.12 });
              }
            }
          }
          const surfaceOff = (curRingIdx < totalRings ? rings[curRingIdx].y : totalRings * RING_STEP_Y) - camY;
          if (ballOffsetY > surfaceOff) ballOffsetY = surfaceOff;
        } else {
          // 未按住時：在頂層圓盤上方輕快安全彈跳（壓扁回彈＋落地波紋）
          ballVy += 980 * dt;
          ballOffsetY += ballVy * dt;
          if (ballOffsetY >= 0) {
            ballOffsetY = 0;
            ballVy = -290;
            ballSquash = -0.32;
            impactRings.push({
              x: BALL_SCREEN_X,
              y: BALL_ORBIT_FRONT_Y - 2,
              r: 10,
              maxR: 46,
              color: '#FFFFFF',
              life: 0.26,
              maxLife: 0.26
            });
            api.sfx('bounce');
          }
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'snow', elapsed);

        // 無敵火焰球衝刺兩側燃燒速度線
        if (feverTime > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
          ctx.lineWidth = 3.5;
          ctx.lineCap = 'round';
          for (let k = 0; k < 8; k++) {
            const lx = k < 4 ? (18 + k * 26) : (api.W - 18 - (k - 4) * 26);
            const ly = ((elapsed * 1100 + k * 93) % (api.H + 120)) - 60;
            ctx.beginPath();
            ctx.moveTo(lx, ly);
            ctx.lineTo(lx, ly + 62);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 頂部進度條
        const pct = Math.min(1, curRingIdx / totalRings);
        api.draw.roundRect(ctx, 220, 18, 360, 22, 11, 'rgba(255,255,255,0.88)', '#94A3B8', 2);
        if (pct > 0) {
          api.draw.roundRect(ctx, 223, 21, Math.max(18, 354 * pct), 16, 8, feverTime > 0 ? '#EF4444' : pal[0]);
        }

        // 中央白色立體螺旋圓柱塔芯（帶立體明暗漸層＋旋轉斜紋高光）
        const pillarGrad = ctx.createLinearGradient(356, 0, 444, 0);
        pillarGrad.addColorStop(0, '#94A3B8');
        pillarGrad.addColorStop(0.28, '#F8FAFC');
        pillarGrad.addColorStop(0.55, '#FFFFFF');
        pillarGrad.addColorStop(0.85, '#CBD5E1');
        pillarGrad.addColorStop(1, '#64748B');
        ctx.fillStyle = pillarGrad;
        ctx.fillRect(356, 70, 88, api.H - 70);

        // 螺旋柱動態旋轉高光斜帶
        ctx.save();
        ctx.beginPath();
        ctx.rect(356, 70, 88, api.H - 70);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,0.52)';
        ctx.lineWidth = 7;
        const spiralOff = ((towerAngle * 22 + camY * 0.6) % 52 + 52) % 52;
        for (let y = 40 - spiralOff; y < api.H + 60; y += 52) {
          ctx.beginPath();
          ctx.moveTo(352, y);
          ctx.lineTo(448, y + 26);
          ctx.stroke();
        }
        ctx.restore();

        ctx.beginPath();
        ctx.ellipse(400, 70, 44, 14, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#F8FAFC';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#94A3B8';
        ctx.stroke();

        // 底部終點勝利底座
        const finishScreenY = (totalRings * RING_STEP_Y - camY) + BALL_ORBIT_FRONT_Y - 36;
        if (finishScreenY < api.H + 60) {
          ctx.save();
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.ellipse(BALL_SCREEN_X, finishScreenY + 18, 155, 44, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#B45309';
          ctx.stroke();
          api.draw.text(ctx, '🏆 終點勝利台 🏆', BALL_SCREEN_X, finishScreenY + 20, 20, '#78350F');
          ctx.restore();
        }

        // 由下而上繪製可見範圍內的偽 3D 橢圓扇形圓盤（含受光高光與黑鐵金屬反光）
        const lastVisible = Math.min(totalRings - 1, curRingIdx + 10);
        for (let idx = lastVisible; idx >= curRingIdx; idx--) {
          const ring = rings[idx];
          if (ring.broken) continue;
          const centerY = (ring.y - camY) + BALL_ORBIT_FRONT_Y - 38;
          const rxOut = 132;
          const ryOut = 38;
          const rxIn = 46;
          const ryIn = 14;
          const thick = 14;

          for (let pass = 0; pass < 2; pass++) {
            for (let s = 0; s < SEGMENTS; s++) {
              const a0 = (s / SEGMENTS) * Math.PI * 2 + towerAngle + ring.offsetAng + 0.03;
              const a1 = ((s + 1) / SEGMENTS) * Math.PI * 2 + towerAngle + ring.offsetAng - 0.03;
              const midAng = (a0 + a1) * 0.5;
              const midSin = Math.sin(midAng);
              if (pass === 0 && midSin >= 0) continue;
              if (pass === 1 && midSin < 0) continue;

              const isBlack = ring.segs[s];
              const isLit = Math.cos(midAng + 0.8) > 0.35;
              const topColor = isBlack ? (isLit ? '#475569' : '#1E293B') : (isLit ? pal[2] : pal[0]);
              const sideColor = isBlack ? '#0F172A' : pal[1];

              ctx.save();
              ctx.fillStyle = sideColor;
              ctx.beginPath();
              ctx.ellipse(BALL_SCREEN_X, centerY + thick, rxOut, ryOut, 0, a0, a1);
              ctx.ellipse(BALL_SCREEN_X, centerY, rxOut, ryOut, 0, a1, a0, true);
              ctx.closePath();
              ctx.fill();

              ctx.fillStyle = topColor;
              ctx.strokeStyle = isBlack ? '#94A3B8' : '#FFFFFF';
              ctx.lineWidth = isBlack ? 2 : 1.5;
              ctx.beginPath();
              ctx.ellipse(BALL_SCREEN_X, centerY, rxOut, ryOut, 0, a0, a1);
              ctx.ellipse(BALL_SCREEN_X, centerY, rxIn, ryIn, 0, a1, a0, true);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();

              // 黑色鐵塊專屬警示亮點（讓孩子在高速轉動下也絕不看錯）
              if (isBlack && pass === 1) {
                const mx = BALL_SCREEN_X + Math.cos(midAng) * 90;
                const my = centerY + Math.sin(midAng) * 26;
                ctx.fillStyle = '#EF4444';
                ctx.beginPath();
                ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.restore();
            }
          }
        }

        // 著地與擊碎擴散波紋環
        impactRings.forEach(ir => {
          const p = 1 - ir.life / (ir.maxLife || 0.34);
          const curR = safeR(ir.r + (ir.maxR - ir.r) * (1 - Math.pow(1 - p, 3)), 2);
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p) * 0.85;
          ctx.strokeStyle = ir.color;
          ctx.lineWidth = Math.max(1.5, 6 * (1 - p));
          ctx.beginPath();
          ctx.ellipse(ir.x, ir.y, curR, safeR(curR * 0.3, 1.5), 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 旋轉爆裂圓盤碎片
        shards.forEach(sh => {
          const a = Math.max(0, sh.life / (sh.maxLife || 0.62));
          ctx.save();
          ctx.globalAlpha = Math.min(1, a * 1.4);
          ctx.translate(sh.x, sh.y);
          ctx.rotate(sh.rot);
          api.draw.roundRect(ctx, -15, -8, 30, 16, 4, sh.color, sh.hi, 1.8);
          ctx.restore();
        });

        // 霓虹能量光尾殘影與燃燒火星粒子
        ballTrail.forEach(bt => {
          const a = Math.max(0, bt.life / (bt.maxLife || 0.22));
          ctx.save();
          ctx.globalAlpha = a * 0.42;
          ctx.fillStyle = bt.color;
          ctx.beginPath();
          ctx.arc(bt.x, bt.y, safeR(bt.r * a), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
        fireParticles.forEach(fp => {
          const a = Math.max(0, fp.life / (fp.maxLife || 0.34));
          ctx.save();
          ctx.globalAlpha = a * 0.92;
          ctx.fillStyle = fp.color;
          ctx.beginPath();
          ctx.arc(fp.x, fp.y, safeR(fp.r * a), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 彈跳火球（壓扁回彈＋燃燒烈焰光環＋連擊充能環＋無畏表情）
        const by = BALL_ORBIT_FRONT_Y + ballOffsetY - 16;
        const sq = smashing ? 0.16 : ballSquash;
        const scaleY = Math.max(0.68, Math.min(1.24, 1 + sq));
        const scaleX = Math.max(0.78, Math.min(1.36, 1 - sq * 0.8));

        if (feverTime > 0 || smashing) {
          ctx.save();
          const flamePulse = 1 + Math.sin(elapsed * 26) * 0.12;
          ctx.fillStyle = feverTime > 0 ? 'rgba(239,68,68,0.52)' : 'rgba(250,204,21,0.40)';
          ctx.beginPath();
          ctx.ellipse(BALL_SCREEN_X, by - 22, safeR(22 * flamePulse), safeR(40 * flamePulse), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = feverTime > 0 ? 'rgba(254,240,138,0.78)' : 'rgba(255,255,255,0.55)';
          ctx.beginPath();
          ctx.ellipse(BALL_SCREEN_X, by - 15, safeR(12 * flamePulse), safeR(24 * flamePulse), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (comboCharge > 0 && feverTime <= 0) {
          ctx.save();
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(BALL_SCREEN_X, by, 26, -Math.PI * 0.5, -Math.PI * 0.5 + (Math.min(9, comboCharge) / 9) * Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.translate(BALL_SCREEN_X, by);
        ctx.scale(scaleX, scaleY);
        api.draw.glossyBall(ctx, 0, 0, 20, feverTime > 0 ? '#EF4444' : '#F97316', '#FFFFFF');
        api.draw.cuteFace(ctx, 0, 2, 16, feverTime > 0 || smashing ? 'excited' : 'happy');
        ctx.restore();
      });
    }
  });

  // ===========================================================================
  // 019 變色球過圓環 (Color Switch 霓虹四色光環版 — 3A 質感升級)
  // ===========================================================================
  registerGame({
    id: 'g019',
    num: 19,
    title: '變色球過圓環',
    category: 'mobile',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'Color Switch 爆款',
    icon: '🎡',
    bgmTrack: 4,
    controlsHint: '點擊畫面或按空白鍵／向上鍵讓小球輕跳往上，只能穿過「跟小球同顏色」的光環喔！',
    rulesText: '看清楚小球現在是什麼顏色！點畫面往上跳，穿過一樣顏色的旋轉圓環，一路拿到頂端黃金皇冠！',
    setup(api) {
      const SW_COLORS = [
        { name: '紅色', hex: '#FF4757', glow: 'rgba(255,71,87,0.45)' },
        { name: '黃色', hex: '#FFD32A', glow: 'rgba(255,211,42,0.45)' },
        { name: '藍色', hex: '#1E90FF', glow: 'rgba(30,144,255,0.45)' },
        { name: '紫色', hex: '#A55EEA', glow: 'rgba(165,94,234,0.45)' }
      ];

      const lv = api.level;
      const obstacleCount = 2 + Math.ceil(lv * 0.7); // 3 ~ 9 座霓虹機關
      const SPACING = 285;

      const ball = {
        x: 400,
        y: 390,
        vy: 0,
        r: 13,
        colorIdx: Math.floor(Math.random() * 4),
        restY: 390, // 安全雲朵檢查點：放手不會摔死，會停在最近檢查點雲朵上！
        squash: 0,
        popScale: 0
      };

      let camY = 0;
      let starsGot = 0;
      let won = false;
      let trailTick = 0;

      const obstacles = [];
      const switchers = [];
      const ballTrail = [];
      const flapSparks = [];
      const switchWaves = [];

      api.onCleanup(() => setAudioHeat(0));

      for (let i = 0; i < obstacleCount; i++) {
        const oy = 185 - i * SPACING;
        const kind = (lv >= 4 && i % 3 === 1) ? 'bar' : 'ring';
        obstacles.push({
          kind,
          y: oy,
          radius: 92,
          thick: 16,
          angle: (i * 0.8),
          rotSpd: (i % 2 === 0 ? 1 : -1) * (1.15 + lv * 0.08),
          barShift: 0,
          starGot: false
        });
        if (i < obstacleCount - 1) {
          switchers.push({
            y: oy - SPACING * 0.52,
            used: false
          });
        }
      }

      const crownY = 185 - (obstacleCount - 1) * SPACING - 175;

      function syncHUD() {
        const cName = SW_COLORS[ball.colorIdx].name;
        api.setScore(`通過 ${starsGot} / ${obstacleCount} 環`, `目前：${cName}球`);
        setAudioHeat(Math.min(0.9, starsGot / Math.max(1, obstacleCount)));
        api.clearHotspots();
        api.addHotspot('color_badge', 20, 14, 195, 44, `小球現在是${cName}，請對準${cName}穿過去`, null, true);
      }
      syncHUD();
      api.setPrompt(`小球現在是「${SW_COLORS[ball.colorIdx].name}」，點畫面往上跳穿過${SW_COLORS[ball.colorIdx].name}光環吧！`, true);

      function flap() {
        if (won) return;
        ball.vy = -315;
        ball.squash = 0.28;
        const col = SW_COLORS[ball.colorIdx].hex;
        for (let k = 0; k < 7; k++) {
          flapSparks.push({
            x: ball.x + (Math.random() - 0.5) * 14,
            y: ball.y + ball.r * 0.6,
            vx: (Math.random() - 0.5) * 90,
            vy: 45 + Math.random() * 85,
            r: 2.2 + Math.random() * 2.6,
            color: k % 2 === 0 ? col : '#FFFFFF',
            life: 0.34,
            maxLife: 0.34
          });
        }
        if (flapSparks.length > 48) flapSparks.splice(0, flapSparks.length - 48);
        api.sfx('jump');
      }

      api.onPointerDown(() => flap());
      api.onKeyDown((key) => {
        if (key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W') {
          flap();
        }
      });

      api.onUpdate((dt) => {
        for (let i = ballTrail.length - 1; i >= 0; i--) {
          ballTrail[i].life -= dt;
          if (ballTrail[i].life <= 0) ballTrail.splice(i, 1);
        }
        for (let i = flapSparks.length - 1; i >= 0; i--) {
          const fs = flapSparks[i];
          fs.x += fs.vx * dt;
          fs.y += fs.vy * dt;
          fs.life -= dt;
          if (fs.life <= 0) flapSparks.splice(i, 1);
        }
        for (let i = switchWaves.length - 1; i >= 0; i--) {
          switchWaves[i].life -= dt;
          if (switchWaves[i].life <= 0) switchWaves.splice(i, 1);
        }

        if (won) return;

        ball.squash *= Math.pow(0.02, dt);
        ball.popScale = Math.max(0, ball.popScale - dt * 3.5);
        ball.vy += 760 * dt;
        ball.y += ball.vy * dt;

        // 球體平滑霓虹拖尾取樣
        trailTick += dt;
        if (trailTick >= 0.022) {
          trailTick = 0;
          ballTrail.push({
            x: ball.x,
            y: ball.y,
            r: ball.r * 0.88,
            color: SW_COLORS[ball.colorIdx].hex,
            life: 0.28,
            maxLife: 0.28
          });
          if (ballTrail.length > 18) ballTrail.shift();
        }

        // 安全檢查點雲朵承接
        if (ball.y > ball.restY) {
          if (ball.vy > 140) ball.squash = -0.22;
          ball.y = ball.restY;
          ball.vy = 0;
        }

        const desiredCam = ball.y - 310;
        if (desiredCam < camY) {
          camY += (desiredCam - camY) * Math.min(1, dt * 8);
        }

        // 更新所有機關旋轉／橫移與碰撞判定
        for (let i = 0; i < obstacles.length; i++) {
          const ob = obstacles[i];
          ob.angle += ob.rotSpd * dt;
          ob.barShift = (ob.barShift + (115 + lv * 8) * dt) % 480;

          // 圓環中心星星收集
          if (!ob.starGot && Math.abs(ball.y - ob.y) < 24) {
            ob.starGot = true;
            starsGot++;
            switchWaves.push({ x: ball.x, y: ob.y, r: 10, maxR: 78, color: '#FFD32A', life: 0.42, maxLife: 0.42 });
            fxShake(api, 2.0);
            api.sfx('star');
            api.note(67 + (starsGot % 7) * 2, 0.16, 'sine');
            api.particles(ball.x, ob.y - camY, ['#FFD32A', '#FFFFFF', SW_COLORS[ball.colorIdx].hex], 22);
            syncHUD();
          }

          if (ob.kind === 'ring') {
            const dy = ball.y - ob.y;
            const dist = Math.abs(dy);
            const innerHit = ob.radius - ob.thick * 0.5 - ball.r + 4;
            const outerHit = ob.radius + ob.thick * 0.5 + ball.r - 4;
            if (dist >= innerHit && dist <= outerHit) {
              const worldAng = dy >= 0 ? Math.PI * 0.5 : Math.PI * 1.5;
              const relAng = ((worldAng - ob.angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
              const sector = Math.floor(relAng / (Math.PI * 0.5)) % 4;
              const nearPrev = ((worldAng - 0.08 - ob.angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
              const nearNext = ((worldAng + 0.08 - ob.angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
              const okEdge = (Math.floor(nearPrev / (Math.PI * 0.5)) % 4 === ball.colorIdx) ||
                             (Math.floor(nearNext / (Math.PI * 0.5)) % 4 === ball.colorIdx);
              if (sector !== ball.colorIdx && !okEdge) {
                fxHitstop(api, 0.055);
                fxShake(api, 5.5);
                fxFlash(api, '#FEE2E2', 0.34);
                setAudioHeat(0);
                api.sfx('boom');
                api.particles(ball.x, ball.y - camY, SW_COLORS.map(c => c.hex), 34);
                api.loseLevel(`撞到${SW_COLORS[sector].name}囉！小球是${SW_COLORS[ball.colorIdx].name}，要等${SW_COLORS[ball.colorIdx].name}轉過來再穿過去喔！`);
                return;
              }
            }
          } else {
            if (Math.abs(ball.y - ob.y) < ball.r + 7) {
              const localX = ((ball.x - ob.barShift) % 480 + 480) % 480;
              const seg = Math.floor(localX / 120) % 4;
              const segL = Math.floor(((localX - 8 + 480) % 480) / 120) % 4;
              const segR = Math.floor(((localX + 8) % 480) / 120) % 4;
              if (seg !== ball.colorIdx && segL !== ball.colorIdx && segR !== ball.colorIdx) {
                fxHitstop(api, 0.055);
                fxShake(api, 5.5);
                fxFlash(api, '#FEE2E2', 0.34);
                setAudioHeat(0);
                api.sfx('boom');
                api.particles(ball.x, ball.y - camY, SW_COLORS.map(c => c.hex), 34);
                api.loseLevel(`碰到${SW_COLORS[seg].name}光條囉！看準${SW_COLORS[ball.colorIdx].name}滑到中間時再跳過去吧！`);
                return;
              }
            }
          }
        }

        // 吃到變色魔法球：綻放雙層新顏色衝擊波環＋短頓幀閃光＋推進安全雲朵！
        switchers.forEach(sw => {
          if (!sw.used && Math.abs(ball.y - sw.y) < 24) {
            sw.used = true;
            ball.colorIdx = (ball.colorIdx + 1 + Math.floor(Math.random() * 3)) % 4;
            ball.restY = sw.y + 18;
            ball.popScale = 1.0;
            const newCol = SW_COLORS[ball.colorIdx];
            switchWaves.push({ x: ball.x, y: sw.y, r: 12, maxR: 118, color: newCol.hex, life: 0.48, maxLife: 0.48 });
            switchWaves.push({ x: ball.x, y: sw.y, r: 6, maxR: 78, color: '#FFFFFF', life: 0.36, maxLife: 0.36 });
            fxHitstop(api, 0.028);
            fxFlash(api, newCol.hex, 0.16);
            fxShake(api, 2.8);
            api.sfx('magic');
            api.note(72 + ball.colorIdx * 2, 0.18, 'triangle');
            api.particles(ball.x, sw.y - camY, SW_COLORS.map(c => c.hex), 26);
            api.popupText(ball.x, sw.y - camY - 24, `✨ 變成${newCol.name}！`, newCol.hex);
            api.speak(`變成${newCol.name}囉！`, { rate: 1.08 });
            syncHUD();
          }
        });

        // 抵達頂端星門黃金皇冠：盛大星門爆裂慶祝！
        if (ball.y <= crownY + 28 && !won) {
          won = true;
          fxHitstop(api, 0.055);
          fxFlash(api, '#FEF08A', 0.36);
          fxShake(api, 5.2);
          setAudioHeat(1);
          SW_COLORS.forEach((c, idx) => {
            switchWaves.push({ x: 400, y: crownY, r: 16 + idx * 10, maxR: 145 + idx * 24, color: c.hex, life: 0.58 + idx * 0.06, maxLife: 0.58 + idx * 0.06 });
          });
          [60, 64, 67, 72, 76].forEach((m, k) => api.note(m + k * 0.01, 0.24, 'triangle'));
          api.sfx('win');
          api.particles(ball.x, crownY - camY, ['#FFD32A', '#FF4757', '#1E90FF', '#A55EEA', '#FFFFFF'], 48);
          api.winLevel(3, obstacleCount * 60, '太神準了！成功穿過全部彩色光環，奪得黃金皇冠！');
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'space', elapsed);

        // 左上角目前小球顏色醒目高對比標籤
        const curCol = SW_COLORS[ball.colorIdx];
        api.draw.roundRect(ctx, 18, 14, 212, 48, 24, 'rgba(15,23,42,0.92)', curCol.hex, 4);
        api.draw.glossyBall(ctx, 48, 38, 13, curCol.hex, '#FFFFFF');
        api.draw.text(ctx, `小球顏色：${curCol.name}`, 134, 39, 18, '#FFFFFF');

        // 蓬鬆微笑白雲安全檢查點起跳墊
        const restScreenY = ball.restY - camY;
        if (restScreenY > -20 && restScreenY < api.H + 40) {
          api.draw.cloud(ctx, 376, restScreenY + ball.r + 8, 0.72);
          api.draw.text(ctx, '☁️ 安全起跳雲', 400, restScreenY + ball.r + 34, 15, '#E0F2FE');
        }

        // 繪製霓虹多層柔和發光旋轉四色圓環與移動四色光條
        obstacles.forEach(ob => {
          const sy = ob.y - camY;
          if (sy < -140 || sy > api.H + 140) return;

          if (!ob.starGot) {
            const stPulse = 1 + Math.sin(elapsed * 5) * 0.1;
            ctx.save();
            const sg = ctx.createRadialGradient(400, sy, 2, 400, sy, safeR(28 * stPulse));
            sg.addColorStop(0, 'rgba(255,211,42,0.55)');
            sg.addColorStop(1, 'rgba(255,211,42,0)');
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.arc(400, sy, safeR(28 * stPulse), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            api.draw.star(ctx, 400, sy, safeR(19 * stPulse), safeR(8.5 * stPulse), 5, '#FFD32A', '#FFFFFF');
          }

          if (ob.kind === 'ring') {
            ctx.save();
            // 外層廣域柔和霓虹光暈
            ctx.globalAlpha = 0.16;
            ctx.lineWidth = ob.thick + 18;
            for (let s = 0; s < 4; s++) {
              ctx.strokeStyle = SW_COLORS[s].hex;
              ctx.beginPath();
              ctx.arc(400, sy, ob.radius, ob.angle + s * Math.PI * 0.5, ob.angle + (s + 1) * Math.PI * 0.5);
              ctx.stroke();
            }
            // 中層霓虹發光帶
            ctx.globalAlpha = 0.34;
            ctx.lineWidth = ob.thick + 8;
            for (let s = 0; s < 4; s++) {
              ctx.strokeStyle = SW_COLORS[s].hex;
              ctx.beginPath();
              ctx.arc(400, sy, ob.radius, ob.angle + s * Math.PI * 0.5, ob.angle + (s + 1) * Math.PI * 0.5);
              ctx.stroke();
            }
            // 實心高飽和霓虹管主體
            ctx.globalAlpha = 1;
            ctx.lineWidth = ob.thick;
            for (let s = 0; s < 4; s++) {
              ctx.strokeStyle = SW_COLORS[s].hex;
              ctx.beginPath();
              ctx.arc(400, sy, ob.radius, ob.angle + s * Math.PI * 0.5, ob.angle + (s + 1) * Math.PI * 0.5);
              ctx.stroke();
            }
            // 管身中央高亮玻璃絲線與四個交界亮點
            ctx.globalAlpha = 0.55;
            ctx.lineWidth = 3;
            ctx.strokeStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(400, sy, ob.radius, 0, Math.PI * 2);
            ctx.stroke();
            for (let s = 0; s < 4; s++) {
              const ja = ob.angle + s * Math.PI * 0.5;
              ctx.fillStyle = '#FFFFFF';
              ctx.beginPath();
              ctx.arc(400 + Math.cos(ja) * ob.radius, sy + Math.sin(ja) * ob.radius, 3.2, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          } else {
            for (let xBase = -480; xBase <= 800; xBase += 480) {
              for (let s = 0; s < 4; s++) {
                const bx = xBase + ob.barShift + s * 120;
                ctx.save();
                ctx.globalAlpha = 0.26;
                api.draw.roundRect(ctx, bx - 2, sy - 13, 124, 26, 12, SW_COLORS[s].hex);
                ctx.restore();
                api.draw.roundRect(ctx, bx, sy - 9, 120, 18, 8, SW_COLORS[s].hex, 'rgba(255,255,255,0.68)', 1.5);
                ctx.fillStyle = 'rgba(255,255,255,0.45)';
                ctx.fillRect(bx + 10, sy - 5, 100, 3.5);
              }
            }
          }
        });

        // 繪製變色魔法球（外圈微光脈衝＋四色高速旋轉能量核）
        switchers.forEach(sw => {
          if (sw.used) return;
          const sy = sw.y - camY;
          if (sy < -40 || sy > api.H + 40) return;
          ctx.save();
          ctx.translate(400, sy);
          const swPulse = 1 + Math.sin(elapsed * 6) * 0.1;
          ctx.strokeStyle = 'rgba(255,255,255,0.42)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, safeR(23 * swPulse), 0, Math.PI * 2);
          ctx.stroke();

          ctx.rotate(elapsed * 2.8);
          for (let s = 0; s < 4; s++) {
            ctx.fillStyle = SW_COLORS[s].hex;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, 17, s * Math.PI * 0.5, (s + 1) * Math.PI * 0.5);
            ctx.closePath();
            ctx.fill();
          }
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 17, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 頂端終點旋轉「星際星門」＋黃金大皇冠
        const csy = crownY - camY;
        if (csy > -100 && csy < api.H + 80) {
          ctx.save();
          ctx.translate(400, csy);
          // 雙層反向旋轉彩虹星門光環
          ctx.save();
          ctx.rotate(elapsed * 1.6);
          for (let s = 0; s < 4; s++) {
            ctx.strokeStyle = SW_COLORS[s].hex;
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(0, 0, 50, s * Math.PI * 0.5 + 0.12, (s + 1) * Math.PI * 0.5 - 0.12);
            ctx.stroke();
          }
          ctx.restore();
          ctx.save();
          ctx.rotate(-elapsed * 2.2);
          ctx.setLineDash([6, 8]);
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 62, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          for (let k = 0; k < 6; k++) {
            const a = elapsed * 1.8 + (k / 6) * Math.PI * 2;
            api.draw.star(ctx, Math.cos(a) * 56, Math.sin(a) * 56, 6, 2.5, 4, '#FEF08A');
          }
          ctx.restore();

          api.draw.glossyBall(ctx, 400, csy, 38, 'rgba(250,204,21,0.32)', '#FFD32A');
          api.draw.emoji(ctx, '👑', 400, csy, 56, Math.sin(elapsed * 3) * 0.08);
          api.draw.text(ctx, '終點星門皇冠', 400, csy - 68, 17, '#FEF08A');
        }

        // 變色瞬間衝擊波環與吃星／過關星門爆裂波紋
        switchWaves.forEach(sw => {
          const p = 1 - sw.life / (sw.maxLife || 0.45);
          const curR = safeR(sw.r + (sw.maxR - sw.r) * (1 - Math.pow(1 - p, 3)), 2);
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p) * 0.92;
          ctx.strokeStyle = sw.color;
          ctx.lineWidth = Math.max(1.5, 7 * (1 - p));
          ctx.beginPath();
          ctx.arc(sw.x, sw.y - camY, curR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 球體霓虹拖尾與跳躍星光粒子
        ballTrail.forEach(bt => {
          const a = Math.max(0, bt.life / (bt.maxLife || 0.28));
          ctx.save();
          ctx.globalAlpha = a * 0.48;
          ctx.fillStyle = bt.color;
          ctx.beginPath();
          ctx.arc(bt.x, bt.y - camY, safeR(bt.r * a), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
        flapSparks.forEach(fs => {
          const a = Math.max(0, fs.life / (fs.maxLife || 0.34));
          ctx.save();
          ctx.globalAlpha = a;
          api.draw.star(ctx, fs.x, fs.y - camY, safeR(fs.r * 1.8 * a), safeR(fs.r * 0.7 * a), 4, fs.color);
          ctx.restore();
        });

        // 玩家變色發光小球（附霓虹外暈、變色果凍縮放與靈動可愛大眼）
        const bsy = ball.y - camY;
        const popMul = 1 + Math.sin(ball.popScale * Math.PI) * 0.38;
        const scY = Math.max(0.75, Math.min(1.28, (1 + ball.squash) * popMul));
        const scX = Math.max(0.78, Math.min(1.32, (1 - ball.squash * 0.75) * popMul));

        ctx.save();
        const bGlow = ctx.createRadialGradient(ball.x, bsy, 4, ball.x, bsy, safeR(ball.r * 2.4));
        bGlow.addColorStop(0, curCol.glow);
        bGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = bGlow;
        ctx.beginPath();
        ctx.arc(ball.x, bsy, safeR(ball.r * 2.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(ball.x, bsy);
        ctx.scale(scX, scY);
        api.draw.glossyBall(ctx, 0, 0, safeR(ball.r + 1), curCol.hex, '#FFFFFF');
        api.draw.cuteFace(ctx, 0, 1, 11, ball.vy < -180 ? 'excited' : 'happy');
        ctx.restore();
      });
    }
  });

  // ===========================================================================
  // 020 黑洞大吞噬 (Hole.io 可愛公園小鎮吞噬版 — 3A 質感升級)
  // ===========================================================================
  registerGame({
    id: 'g020',
    num: 20,
    title: '黑洞大吞噬',
    category: 'mobile',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: 'Hole.io 可愛版',
    icon: '🕳️',
    bgmTrack: 9,
    controlsHint: '移動滑鼠或用方向鍵控制彩色魔法漩渦，從小蘑菇與花朵開始吃，越變越大把小木屋也吞掉！',
    rulesText: '先吃腳下亮綠圈的小物品讓魔法漩渦長大，接著就能吞下大樹、汽車跟整棟小木屋囉！',
    setup(api) {
      api.enableDPad('udlr');

      // 手繪可愛雙人公園木長椅（徹底取代高風險 Unicode 椅子字元，100% 零破圖！）
      function drawParkBench(ctx, x, y, size, rot) {
        const s = (size || 36) / 38;
        ctx.save();
        ctx.translate(x, y);
        if (rot) ctx.rotate(rot);
        ctx.scale(s, s);
        ctx.fillStyle = '#334155';
        ctx.fillRect(-16, -12, 4, 26);
        ctx.fillRect(12, -12, 4, 26);
        api.draw.roundRect(ctx, -19, -13, 38, 6, 3, '#D97706', '#78350F', 1.8);
        api.draw.roundRect(ctx, -19, -5, 38, 6, 3, '#F59E0B', '#78350F', 1.8);
        api.draw.roundRect(ctx, -21, 3, 42, 7, 3, '#FBBF24', '#78350F', 2);
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-19, -2);
        ctx.lineTo(-19, 9);
        ctx.moveTo(19, -2);
        ctx.lineTo(19, 9);
        ctx.stroke();
        ctx.restore();
      }

      const TIER_DEFS = [
        { tier: 0, reqR: 18, grow: 1.8, size: 28, pts: 10, list: [{ n: '紅蘑菇', e: '🍄' }, { n: '粉紅花朵', e: '🌸' }, { n: '甜草莓', e: '🍓' }] },
        { tier: 1, reqR: 30, grow: 2.6, size: 38, pts: 25, list: [{ n: '小灌木', e: '🌿' }, { n: '公園長椅', e: 'bench' }, { n: '腳踏車', e: '🚲' }] },
        { tier: 2, reqR: 44, grow: 3.8, size: 50, pts: 50, list: [{ n: '大果樹', e: '🌳' }, { n: '紅小汽車', e: '🚗' }, { n: '冰淇淋車', e: '🍦' }] },
        { tier: 3, reqR: 60, grow: 5.2, size: 64, pts: 90, list: [{ n: '黃色校車', e: '🚌' }, { n: '露營帳篷', e: '⛺' }, { n: '噴水池', e: '⛲' }] },
        { tier: 4, reqR: 78, grow: 7.5, size: 80, pts: 160, list: [{ n: '童話小木屋', e: '🏠' }, { n: '摩天輪', e: '🎡' }, { n: '小鎮城堡', e: '🏰' }] }
      ];

      const WORLD_W = 1260;
      const WORLD_H = 880;
      const lv = api.level;
      const maxTierInLv = Math.min(4, 2 + Math.floor(lv / 3)); // Lv1~2 到汽車大樹，Lv6~10 到小木屋城堡！
      let timeLeft = 75 + lv * 5;
      let score = 0;
      let eatenCount = 0;
      let won = false;
      let mouseActive = false;

      const hole = {
        x: WORLD_W * 0.5,
        y: WORLD_H * 0.5,
        r: 24,
        displayR: 24,
        pulse: 0
      };

      const props = [];
      const levelUpWaves = [];
      const swallowTrails = [];
      const parkFlowers = [];
      const parkButterflies = [];

      // 公園環境微縮花叢與飄飛蝴蝶裝飾
      const flowerColors = ['#FEF08A', '#FBCFE8', '#FFFFFF', '#BAE6FD', '#FDE68A'];
      for (let i = 0; i < 42; i++) {
        parkFlowers.push({
          x: 60 + ((i * 211 + 83) % (WORLD_W - 120)),
          y: 60 + ((i * 157 + 47) % (WORLD_H - 120)),
          color: flowerColors[i % flowerColors.length],
          r: 3.5 + (i % 3) * 1.4
        });
      }
      for (let i = 0; i < 8; i++) {
        parkButterflies.push({
          baseX: 160 + (i * 150) % (WORLD_W - 320),
          baseY: 140 + (i * 190) % (WORLD_H - 280),
          phase: i * 1.3,
          color: i % 2 === 0 ? '#F472B6' : '#FACC15'
        });
      }

      api.onCleanup(() => setAudioHeat(0));

      const countsPerTier = [18, 12, 9, lv >= 3 ? 6 : 0, lv >= 6 ? 5 : 0];

      countsPerTier.forEach((cnt, tIdx) => {
        if (tIdx > maxTierInLv || cnt <= 0) return;
        const def = TIER_DEFS[tIdx];
        for (let i = 0; i < cnt; i++) {
          let px = 80 + Math.random() * (WORLD_W - 160);
          let py = 80 + Math.random() * (WORLD_H - 160);
          if (tIdx === 0 && i < 5) {
            const ang = (i / 5) * Math.PI * 2;
            px = hole.x + Math.cos(ang) * 95;
            py = hole.y + Math.sin(ang) * 95;
          } else if (Math.hypot(px - hole.x, py - hole.y) < 110) {
            px += 160;
          }
          const pick = def.list[i % def.list.length];
          props.push({
            tier: tIdx,
            name: pick.n,
            emoji: pick.e,
            reqR: def.reqR,
            grow: def.grow,
            size: def.size,
            pts: def.pts,
            x: px,
            y: py,
            swallowing: false,
            swallowProg: 0,
            swallowAng: 0,
            swallowDist: 0,
            eaten: false
          });
        }
      });

      const goalEat = Math.max(12, Math.floor(props.length * 0.76));

      function syncHUD() {
        api.setScore(`吞噬 ${eatenCount} / ${goalEat} 個`, `剩 ${Math.ceil(timeLeft)} 秒`);
      }
      syncHUD();
      api.setPrompt(`移動彩色魔法漩渦，先吃綠色光圈的小蘑菇花朵長大，吞滿 ${goalEat} 個物品過關！`, true);
      api.addHotspot('hole_center', 340, 190, 120, 120, '彩色魔法漩渦，移動滑鼠控制方向去吃周圍的小物品', null, false);

      api.onPointerMove(() => {
        mouseActive = true;
      });
      api.onPointerDown(() => {
        mouseActive = true;
      });

      api.onUpdate((dt) => {
        for (let i = levelUpWaves.length - 1; i >= 0; i--) {
          levelUpWaves[i].life -= dt;
          if (levelUpWaves[i].life <= 0) levelUpWaves.splice(i, 1);
        }
        for (let i = swallowTrails.length - 1; i >= 0; i--) {
          swallowTrails[i].life -= dt;
          if (swallowTrails[i].life <= 0) swallowTrails.splice(i, 1);
        }

        if (won) return;

        timeLeft -= dt;
        if (timeLeft <= 0) {
          timeLeft = 0;
          setAudioHeat(0);
          syncHUD();
          api.loseLevel('時間到囉！記得先專心吃亮綠色光圈的小蘑菇跟花朵，變大之後吃車子跟房子超快喔！');
          return;
        }

        let kx = 0;
        let ky = 0;
        if (api.keys.ArrowLeft || api.keys.KeyA || api.keys.a || api.keys.A) kx -= 1;
        if (api.keys.ArrowRight || api.keys.KeyD || api.keys.d || api.keys.D) kx += 1;
        if (api.keys.ArrowUp || api.keys.KeyW || api.keys.w || api.keys.W) ky -= 1;
        if (api.keys.ArrowDown || api.keys.KeyS || api.keys.s || api.keys.S) ky += 1;

        const moveSpd = 245 + hole.r * 0.9;
        if (kx !== 0 || ky !== 0) {
          mouseActive = false;
          const kLen = Math.hypot(kx, ky);
          hole.x += (kx / kLen) * moveSpd * dt;
          hole.y += (ky / kLen) * moveSpd * dt;
        } else if (mouseActive) {
          const dx = api.pointer.x - api.W * 0.5;
          const dy = api.pointer.y - api.H * 0.5;
          const d = Math.hypot(dx, dy);
          if (d > 14) {
            const factor = Math.min(1, d / 110);
            hole.x += (dx / d) * moveSpd * factor * dt;
            hole.y += (dy / d) * moveSpd * factor * dt;
          }
        }

        hole.x = Math.max(45, Math.min(WORLD_W - 45, hole.x));
        hole.y = Math.max(45, Math.min(WORLD_H - 45, hole.y));
        hole.displayR += (hole.r - hole.displayR) * Math.min(1, dt * 8);
        hole.pulse = Math.max(0, hole.pulse - dt * 4.2);

        const camX = hole.x - api.W * 0.5;
        const camY = hole.y - api.H * 0.5;

        // 檢查吞噬範圍與阿基米德螺旋吸入動態
        for (let i = 0; i < props.length; i++) {
          const p = props[i];
          if (p.eaten) continue;

          if (p.swallowing) {
            p.swallowProg += dt * 3.8;
            const prog = Math.min(1, p.swallowProg);
            const curAng = p.swallowAng + prog * 4.8;
            const curDist = p.swallowDist * Math.pow(1 - prog, 1.45);
            p.x = hole.x + Math.cos(curAng) * curDist;
            p.y = hole.y + Math.sin(curAng) * curDist;

            if (Math.random() < 0.45 && swallowTrails.length < 48) {
              swallowTrails.push({
                x: p.x,
                y: p.y,
                r: Math.max(2, (1 - prog) * 7),
                color: p.tier >= 3 ? '#FACC15' : '#38BDF8',
                life: 0.28,
                maxLife: 0.28
              });
            }

            if (p.swallowProg >= 1) {
              p.eaten = true;
              eatenCount++;
              score += p.pts;
              hole.pulse = Math.min(1, 0.42 + p.tier * 0.16);
              const prevR = hole.r;
              hole.r = Math.min(115, hole.r + p.grow);

              fxShake(api, Math.min(3.5, 1.1 + p.tier * 0.55));
              api.note(55 + p.tier * 4 + (eatenCount % 5), 0.12, 'sine');
              api.particles(hole.x - camX, hole.y - camY, ['#A855F7', '#38BDF8', '#FACC15', '#4ADE80'], 14 + p.tier * 3);
              api.popupText(hole.x - camX, hole.y - camY - 26, `${p.name} +${p.pts}`, '#16A34A');

              // 升級解鎖更大物品：全場震動重力衝擊波光環＋頓幀閃光＋音樂升溫！
              TIER_DEFS.forEach(td => {
                if (prevR < td.reqR && hole.r >= td.reqR && td.tier <= maxTierInLv) {
                  fxHitstop(api, 0.042);
                  fxShake(api, 5.2);
                  fxFlash(api, '#FEF08A', 0.26);
                  levelUpWaves.push({ x: hole.x, y: hole.y, r: hole.displayR, maxR: hole.displayR + 175, color: '#FACC15', life: 0.62, maxLife: 0.62 });
                  levelUpWaves.push({ x: hole.x, y: hole.y, r: hole.displayR * 0.8, maxR: hole.displayR + 120, color: '#EC4899', life: 0.48, maxLife: 0.48 });
                  [60, 64, 67, 72].forEach((m, k) => api.note(m + k * 0.01, 0.22, 'triangle'));
                  api.sfx('magic');
                  api.popupText(hole.x - camX, hole.y - camY - 56, '🌟 漩渦升級變大啦！', '#D97706');
                  api.speak(`魔法漩渦變大囉！現在可以吃${td.list[0].n}跟${td.list[1].n}了！`, { rate: 1.08 });
                }
              });

              setAudioHeat(Math.min(0.95, eatenCount / Math.max(1, goalEat)));
              syncHUD();
              if (eatenCount >= goalEat && !won) {
                won = true;
                fxFlash(api, '#FEF08A', 0.34);
                fxShake(api, 5.0);
                setAudioHeat(1);
                api.setTimeout(() => {
                  api.winLevel(3, score + Math.round(timeLeft) * 5, `大胃王冠軍！成功吞下 ${eatenCount} 個物品，拿到 ${score} 分！`);
                }, 480);
                return;
              }
            }
          } else if (hole.r >= p.reqR) {
            const dist = Math.hypot(p.x - hole.x, p.y - hole.y);
            if (dist < hole.r * 0.92 + 8) {
              p.swallowing = true;
              p.swallowAng = Math.atan2(p.y - hole.y, p.x - hole.x);
              p.swallowDist = Math.max(8, dist);
            }
          }
        }

        syncHUD();
      });

      api.onRender((ctx, elapsed) => {
        const camX = hole.x - api.W * 0.5;
        const camY = hole.y - api.H * 0.5;

        // 16:9 滿版陽光草皮棋盤公園底圖
        ctx.fillStyle = '#86EFAC';
        ctx.fillRect(-60, 0, api.W + 120, api.H);

        const tile = 80;
        const startGX = Math.floor((camX - 60) / tile) * tile;
        const startGY = Math.floor(camY / tile) * tile;
        ctx.fillStyle = '#4ADE80';
        for (let gx = startGX; gx < camX + api.W + 60 + tile; gx += tile) {
          for (let gy = startGY; gy < camY + api.H + tile; gy += tile) {
            const ix = Math.round(gx / tile);
            const iy = Math.round(gy / tile);
            if ((ix + iy) % 2 === 0) {
              ctx.fillRect(gx - camX, gy - camY, tile, tile);
            }
          }
        }

        // 十字鵝卵石公園步道＋中央圓形小廣場＋地磚紋理
        ctx.fillStyle = '#FDE68A';
        ctx.fillRect(0 - camX, WORLD_H * 0.5 - 38 - camY, WORLD_W, 76);
        ctx.fillRect(WORLD_W * 0.5 - 38 - camX, 0 - camY, 76, WORLD_H);
        ctx.strokeStyle = 'rgba(180, 83, 9, 0.18)';
        ctx.lineWidth = 2;
        for (let px = 40; px < WORLD_W; px += 48) {
          const sx = px - camX;
          if (sx > -70 && sx < api.W + 70) {
            ctx.beginPath();
            ctx.moveTo(sx, WORLD_H * 0.5 - 36 - camY);
            ctx.lineTo(sx, WORLD_H * 0.5 + 36 - camY);
            ctx.stroke();
          }
        }
        for (let py = 40; py < WORLD_H; py += 48) {
          const sy = py - camY;
          if (sy > -20 && sy < api.H + 20) {
            ctx.beginPath();
            ctx.moveTo(WORLD_W * 0.5 - 36 - camX, sy);
            ctx.lineTo(WORLD_W * 0.5 + 36 - camX, sy);
            ctx.stroke();
          }
        }
        // 中央廣場圓環花磚裝飾
        ctx.save();
        ctx.fillStyle = '#FEF3C7';
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(WORLD_W * 0.5 - camX, WORLD_H * 0.5 - camY, 64, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // 公園環境小花叢裝飾
        parkFlowers.forEach(fl => {
          const sx = fl.x - camX;
          const sy = fl.y - camY;
          if (sx < -60 || sx > api.W + 60 || sy < -20 || sy > api.H + 20) return;
          ctx.fillStyle = fl.color;
          ctx.beginPath();
          ctx.arc(sx, sy, safeR(fl.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(sx, sy, safeR(fl.r * 0.42), 0, Math.PI * 2);
          ctx.fill();
        });

        // 世界白色木柵欄邊界與立體木柱
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 10;
        ctx.strokeRect(-camX, -camY, WORLD_W, WORLD_H);

        // 繪製次世代黑洞吸積盤（動態旋轉光渦＋重力波紋＋繞行吸積星塵）
        const hx = hole.x - camX;
        const hy = hole.y - camY;
        const hr = safeR(hole.displayR * (1 + hole.pulse * 0.12), 8);

        // 週期向內聚攏的重力波紋環
        ctx.save();
        for (let w = 0; w < 2; w++) {
          const wp = ((elapsed * 0.9 + w * 0.5) % 1);
          const waveR = safeR(hr + 12 + (1 - wp) * 34);
          ctx.strokeStyle = `rgba(167, 139, 250, ${(wp * (1 - wp) * 1.4).toFixed(2)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(hx, hy, waveR, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();

        // 黑洞廣域紫藍吸積柔光暈
        ctx.save();
        const outerHalo = ctx.createRadialGradient(hx, hy, safeR(hr * 0.7), hx, hy, safeR(hr * 1.82));
        outerHalo.addColorStop(0, 'rgba(168, 85, 247, 0.48)');
        outerHalo.addColorStop(0.55, 'rgba(56, 189, 248, 0.24)');
        outerHalo.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = outerHalo;
        ctx.beginPath();
        ctx.arc(hx, hy, safeR(hr * 1.82), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(hx, hy);
        // 外圈高速旋轉彩虹電漿吸積盤
        ctx.save();
        ctx.rotate(elapsed * 2.6);
        const ringGrad = ctx.createLinearGradient(-hr, -hr, hr, hr);
        ringGrad.addColorStop(0, '#EC4899');
        ringGrad.addColorStop(0.35, '#A855F7');
        ringGrad.addColorStop(0.7, '#38BDF8');
        ringGrad.addColorStop(1, '#FACC15');
        ctx.fillStyle = ringGrad;
        ctx.beginPath();
        ctx.arc(0, 0, safeR(hr + 8), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 熾亮事件視界白金細圈
        ctx.strokeStyle = 'rgba(255,255,255,0.78)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, safeR(hr + 1.5), 0, Math.PI * 2);
        ctx.stroke();

        // 深邃紫黑漩渦核心
        const coreGrad = ctx.createRadialGradient(0, 0, safeR(hr * 0.12), 0, 0, hr);
        coreGrad.addColorStop(0, '#020617');
        coreGrad.addColorStop(0.68, '#1E1B4B');
        coreGrad.addColorStop(1, '#4C1D95');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(0, 0, hr, 0, Math.PI * 2);
        ctx.fill();

        // 雙層反向旋轉光渦弧線＋繞行吸積星塵粒子
        ctx.save();
        ctx.rotate(elapsed * 3.4);
        ctx.strokeStyle = 'rgba(196, 181, 253, 0.62)';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI * 0.5;
          ctx.beginPath();
          ctx.arc(0, 0, safeR(hr * 0.68), a, a + 0.95);
          ctx.stroke();
        }
        ctx.restore();

        ctx.save();
        ctx.rotate(-elapsed * 4.8);
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.58)';
        ctx.lineWidth = 2;
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(0, 0, safeR(hr * 0.38), a, a + 1.05);
          ctx.stroke();
        }
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + elapsed * 1.4;
          const dr = hr * (1.12 + 0.18 * Math.sin(elapsed * 4 + k));
          ctx.fillStyle = k % 2 === 0 ? '#FEF08A' : '#E0F2FE';
          ctx.beginPath();
          ctx.arc(Math.cos(a) * dr, Math.sin(a) * dr, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        ctx.restore();

        // 螺旋吸入流光尾跡
        swallowTrails.forEach(st => {
          const a = Math.max(0, st.life / (st.maxLife || 0.28));
          ctx.save();
          ctx.globalAlpha = a * 0.68;
          ctx.fillStyle = st.color;
          ctx.beginPath();
          ctx.arc(st.x - camX, st.y - camY, safeR(st.r * a), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 升級擴大瞬間全場震動光環
        levelUpWaves.forEach(lw => {
          const p = 1 - lw.life / (lw.maxLife || 0.55);
          const curR = safeR(lw.r + (lw.maxR - lw.r) * (1 - Math.pow(1 - p, 3)), 4);
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p) * 0.9;
          ctx.strokeStyle = lw.color;
          ctx.lineWidth = Math.max(2, 9 * (1 - p));
          ctx.beginPath();
          ctx.arc(lw.x - camX, lw.y - camY, curR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 依 Y 座標排序繪製場上所有小鎮物品
        const visibleProps = props.filter(p => !p.eaten);
        visibleProps.sort((a, b) => a.y - b.y);

        visibleProps.forEach(p => {
          const sx = p.x - camX;
          const sy = p.y - camY;
          if (sx < -90 || sx > api.W + 90 || sy < -90 || sy > api.H + 90) return;

          const canEat = hole.r >= p.reqR;
          const scale = p.swallowing ? Math.max(0.08, 1 - p.swallowProg * 0.92) : 1;
          const rot = p.swallowing ? p.swallowProg * 7.5 : 0;

          if (!p.swallowing) {
            ctx.save();
            if (canEat) {
              const pulseRing = 1 + Math.sin(elapsed * 5 + p.x * 0.05) * 0.05;
              ctx.strokeStyle = 'rgba(22,163,74,0.78)';
              ctx.fillStyle = 'rgba(255,255,255,0.45)';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.ellipse(sx, sy + p.size * 0.28, safeR(p.size * 0.54 * pulseRing), safeR(p.size * 0.25 * pulseRing), 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            } else {
              ctx.fillStyle = 'rgba(15,23,42,0.16)';
              ctx.beginPath();
              ctx.ellipse(sx, sy + p.size * 0.3, safeR(p.size * 0.44), safeR(p.size * 0.18), 0, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          if (p.emoji === 'bench') {
            drawParkBench(ctx, sx, sy, p.size * scale, rot);
          } else {
            api.draw.emoji(ctx, p.emoji, sx, sy, p.size * scale, rot);
          }
        });

        // 公園飛舞小蝴蝶環境裝飾
        parkButterflies.forEach(bf => {
          const bx = bf.baseX + Math.sin(elapsed * 0.9 + bf.phase) * 75 - camX;
          const by = bf.baseY + Math.cos(elapsed * 1.2 + bf.phase) * 45 - camY;
          if (bx < -40 || bx > api.W + 40 || by < -20 || by > api.H + 20) return;
          const wing = Math.abs(Math.sin(elapsed * 14 + bf.phase)) * 5.5 + 1.5;
          ctx.save();
          ctx.translate(bx, by);
          ctx.fillStyle = bf.color;
          ctx.beginPath();
          ctx.ellipse(-wing * 0.6, 0, safeR(wing), 3.5, -0.3, 0, Math.PI * 2);
          ctx.ellipse(wing * 0.6, 0, safeR(wing), 3.5, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 邊緣雷達小箭頭：指引最近一顆可吞噬物品的方向，不怕找不到！
        let nearest = null;
        let bestDist = Infinity;
        for (let i = 0; i < visibleProps.length; i++) {
          const p = visibleProps[i];
          if (hole.r >= p.reqR && !p.swallowing) {
            const sx = p.x - camX;
            const sy = p.y - camY;
            if (sx < 20 || sx > api.W - 20 || sy < 20 || sy > api.H - 20) {
              const d = Math.hypot(p.x - hole.x, p.y - hole.y);
              if (d < bestDist) {
                bestDist = d;
                nearest = p;
              }
            }
          }
        }
        if (nearest) {
          const ang = Math.atan2(nearest.y - hole.y, nearest.x - hole.x);
          const rx = api.W * 0.5 + Math.cos(ang) * 210;
          const ry = api.H * 0.5 + Math.sin(ang) * 175;
          api.draw.glossyBall(ctx, rx, ry, 20, '#FACC15', '#FFFFFF');
          if (nearest.emoji === 'bench') {
            drawParkBench(ctx, rx, ry, 21, 0);
          } else {
            api.draw.emoji(ctx, nearest.emoji, rx, ry, 22);
          }
        }
      });
    }
  });
})();
