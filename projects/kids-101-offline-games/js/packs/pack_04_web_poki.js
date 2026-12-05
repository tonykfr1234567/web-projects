/**
 * 第 4 包：🌐 Poki / CrazyGames 全球最紅免下載網頁爆款小遊戲 (Games 031 - 040)
 * 精選全球兒童與國小生最愛玩的 10 款物理街機與益智爆款，完整內建真實物理手感、繁體中文語音與 1～10 關挑戰！
 */
(function () {
  // 工具函式：點到線段最短距離與投影點（供物理碰撞使用）
  function closestPointOnSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 0.0001) return { x: x1, y: y1, t: 0 };
    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return { x: x1 + t * dx, y: y1 + t * dy, t };
  }

  // 次世代 3A 安全特效與音訊強度包裝（確保於測試環境與實機皆零報錯）
  function safeShake(api, power) {
    if (api && typeof api.shake === 'function') api.shake(power);
  }
  function safeHitstop(api, sec) {
    if (api && typeof api.hitstop === 'function') api.hitstop(sec);
  }
  function safeFlash(api, color, alpha) {
    if (api && typeof api.flash === 'function') api.flash(color, alpha);
  }
  function safeSetIntensity(val) {
    if (typeof window !== 'undefined' && window.KidsAudio && typeof window.KidsAudio.setIntensity === 'function') {
      window.KidsAudio.setIntensity(Math.max(0, Math.min(1, Number(val) || 0)));
    }
  }
  function safeCleanupIntensity(api) {
    if (api && typeof api.onCleanup === 'function') {
      api.onCleanup(() => safeSetIntensity(0.2));
    }
  }

  // 共用高質感向量視覺元件（全面內建半徑安全防護，零 NaN／零負半徑）
  const PENTA_MIDI = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
  function playPentaNote(api, stepIdx, dur, wave) {
    if (!api || typeof api.note !== 'function') return;
    const idx = Math.max(0, Math.min(PENTA_MIDI.length - 1, Math.floor(stepIdx)));
    api.note(PENTA_MIDI[idx], dur || 0.14, wave || 'triangle');
  }
  function drawRadialGlow(ctx, x, y, r, innerCol, outerCol) {
    const rad = Math.max(1, Number(r) || 1);
    const g = ctx.createRadialGradient(x, y, Math.max(0.5, rad * 0.06), x, y, rad);
    g.addColorStop(0, innerCol);
    g.addColorStop(1, outerCol || 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  function drawShockwaveRing(ctx, x, y, progress, maxR, color, baseWidth) {
    const p = Math.max(0, Math.min(1, progress));
    const curR = Math.max(1, 6 + (Math.max(8, maxR) - 6) * p);
    const alpha = Math.max(0, 1 - p);
    ctx.save();
    ctx.globalAlpha = alpha * 0.88;
    ctx.strokeStyle = color || '#FEF08A';
    ctx.lineWidth = Math.max(1, (baseWidth || 6) * (1 - p * 0.72));
    ctx.beginPath();
    ctx.arc(x, y, curR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  function drawSpeedLines(ctx, w, h, intensity, elapsed, color) {
    if (intensity <= 0.02) return;
    ctx.save();
    ctx.strokeStyle = color || '#FFFFFF';
    ctx.lineCap = 'round';
    const count = 14;
    for (let i = 0; i < count; i++) {
      const seed = (i * 97.3 + Math.floor(elapsed * 22) * 31.7) % 100;
      const sideTop = i % 2 === 0;
      const ly = sideTop ? (14 + (seed % 120)) : (h - 14 - (seed % 120));
      const lx = ((seed * 13 + elapsed * 1400) % (w + 180)) - 90;
      const len = 45 + (i % 4) * 28 + intensity * 45;
      ctx.globalAlpha = Math.min(0.45, intensity * (0.22 + (i % 3) * 0.08));
      ctx.lineWidth = 1.6 + (i % 2) * 1.2;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - len, ly);
      ctx.stroke();
    }
    ctx.restore();
  }
  function spawnConfettiBurst(arr, x, y, count) {
    const cols = ['#FACC15', '#FB7185', '#38BDF8', '#4ADE80', '#A855F7', '#F97316'];
    for (let i = 0; i < (count || 28); i++) {
      const ang = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8;
      const spd = 120 + Math.random() * 260;
      arr.push({
        x, y,
        vx: Math.cos(ang) * spd + (Math.random() - 0.5) * 90,
        vy: Math.sin(ang) * spd - 60,
        w: 6 + Math.random() * 6,
        h: 3.5 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        phase: Math.random() * Math.PI * 2,
        color: cols[i % cols.length],
        life: 1.5 + Math.random() * 1.1,
        maxLife: 2.6
      });
    }
  }
  function updateAndDrawConfetti(ctx, arr, dt, elapsed) {
    for (let i = arr.length - 1; i >= 0; i--) {
      const c = arr[i];
      if (dt > 0) {
        c.vy += 320 * dt;
        c.vx *= Math.pow(0.55, dt);
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;
        c.life -= dt;
      }
      if (c.life <= 0) {
        arr.splice(i, 1);
        continue;
      }
      if (ctx) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        const flip = Math.cos(elapsed * 10 + c.phase);
        ctx.scale(1, Math.max(0.22, Math.abs(flip)));
        ctx.globalAlpha = Math.min(1, c.life * 1.4);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.restore();
      }
    }
  }

  // ===========================================================================
  // 031 恐龍蛋平衡車 (Poki 爆款 Eggy Car)
  // ===========================================================================
  registerGame({
    id: 'g031',
    num: 31,
    title: '恐龍蛋平衡車',
    category: 'poki',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'Poki 爆款 Eggy Car',
    icon: '🥚',
    bgmTrack: 6,
    controlsHint: '按左右方向鍵或畫面大油門／煞車鈕，保持恐龍蛋平衡抵達終點！',
    rulesText: '開著敞篷玩具車爬過波浪山丘，小心控制油門與煞車別讓恐龍蛋掉下來，抵達終點孵出小恐龍！',
    setup(api) {
      const lv = api.level;
      const finishX = 1550 + lv * 260;
      const hillAmp1 = 22 + lv * 3.2;
      const hillAmp2 = 12 + lv * 2.0;
      const seedPhase = lv * 1.37;

      api.enableDPad('lr');
      safeCleanupIntensity(api);
      safeSetIntensity(0.28);

      let carX = 120;
      let carVx = 0;
      let carAngle = 0;
      let prevSlope = 0;
      let pitchOffset = 0;
      let wheelRot = 0;

      // 真實避震彈簧位移與速度
      let suspY = 0;
      let suspVy = 0;
      let dustTimer = 0;
      let smokeTimer = 0;

      // 恐龍蛋在車頂凹槽內的相對位移 (-38 ~ +38)
      let eggOffset = 0;
      let eggVel = 0;
      let eggShield = 1; // 兒童友善：1 次棉花糖軟墊自動接住保護
      let eggDropped = false;
      let dropEgg = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, cracked: false, timer: 0 };

      let hatching = false;
      let hatchTimer = 0;
      let score = 0;

      // 局部 3A 粒子特效群（輪胎揚塵、排氣管煙圈、光環衝擊波、衝線彩帶）
      const dustList = [];
      const smokeList = [];
      const rings = [];
      const confetti = [];

      // 沿途金幣生成
      const coins = [];
      for (let wx = 300; wx < finishX - 120; wx += 135) {
        coins.push({
          x: wx,
          collected: false,
          bob: Math.random() * Math.PI * 2
        });
      }

      // 坡道風景草叢與小花預先散佈
      const flora = [];
      const flowerColors = ['#FB7185', '#FEF08A', '#F472B6', '#38BDF8', '#FFFFFF'];
      for (let fx = 90; fx < finishX + 120; fx += 68) {
        flora.push({
          x: fx + ((fx * 19) % 34),
          scale: 0.75 + ((fx * 7) % 10) * 0.055,
          hasFlower: (fx % 3) !== 0,
          flowerCol: flowerColors[Math.floor(fx / 68) % flowerColors.length],
          phase: (fx * 0.04) % (Math.PI * 2)
        });
      }

      function getTerrainY(wx) {
        const base = 375;
        if (wx <= 190 || wx >= finishX - 50) return base;
        const fadeIn = Math.min(1, (wx - 190) / 150);
        const fadeOut = Math.min(1, (finishX - 50 - wx) / 150);
        const env = fadeIn * fadeOut;
        const w1 = Math.sin((wx - 190) * 0.011 + seedPhase) * hillAmp1;
        const w2 = Math.sin((wx - 190) * 0.023 + seedPhase * 1.7) * hillAmp2;
        return base - (w1 + w2) * env;
      }

      api.setScore(0, '抵達終點旗');
      api.setPrompt('按右鍵踩油門前進、上坡下坡適時按左鍵煞車，別讓恐龍蛋滾掉囉！', true);

      // 畫布左右半邊全區域觸控踏板判定（iPad 雙手大拇指隨處可按！）
      function getPedalInput() {
        let left = !!(api.keys.ArrowLeft || api.keys.KeyA || api.keys.a);
        let right = !!(api.keys.ArrowRight || api.keys.KeyD || api.keys.d);
        if (api.pointer.down) {
          if (api.pointer.x < api.W * 0.5) left = true;
          else right = true;
        }
        return { left, right };
      }

      api.onUpdate((dt, elapsed) => {
        // 更新局部分散特效粒子
        for (let i = dustList.length - 1; i >= 0; i--) {
          const p = dustList[i];
          p.vy += 180 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.r += 7 * dt;
          p.life -= dt;
          if (p.life <= 0) dustList.splice(i, 1);
        }
        for (let i = smokeList.length - 1; i >= 0; i--) {
          const s = smokeList[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.r += 14 * dt;
          s.life -= dt;
          if (s.life <= 0) smokeList.splice(i, 1);
        }
        for (let i = rings.length - 1; i >= 0; i--) {
          rings[i].t += dt;
          if (rings[i].t >= rings[i].dur) rings.splice(i, 1);
        }
        updateAndDrawConfetti(null, confetti, dt, elapsed);

        if (hatching) {
          hatchTimer += dt;
          carVx *= 0.9;
          suspVy += (-suspY * 140 - suspVy * 11) * dt;
          suspY += suspVy * dt;
          if (hatchTimer >= 1.2) {
            api.winLevel(3, score + 100 + lv * 20, '太棒了！恐龍蛋平安抵達終點，孵出可愛小暴龍囉！');
          }
          return;
        }

        if (eggDropped) {
          dropEgg.vy += 680 * dt;
          dropEgg.x += dropEgg.vx * dt;
          dropEgg.y += dropEgg.vy * dt;
          dropEgg.rot += dropEgg.vx * 0.02 * dt;
          const groundY = getTerrainY(dropEgg.x) - 14;
          if (dropEgg.y >= groundY && !dropEgg.cracked) {
            dropEgg.y = groundY;
            dropEgg.vy = 0;
            dropEgg.vx *= 0.2;
            dropEgg.cracked = true;
            api.sfx('wrong');
            safeShake(api, 3.5);
            api.particles(dropEgg.x - (carX - 230), dropEgg.y, ['#FEF08A', '#FFFFFF', '#F97316'], 20);
          }
          if (dropEgg.cracked) {
            dropEgg.timer += dt;
            if (dropEgg.timer > 0.75) {
              api.loseLevel('哎呀！恐龍蛋滾下車破掉囉！遇到大斜坡記得放開油門或輕按煞車保持平衡喔！');
            }
          }
          return;
        }

        const { left, right } = getPedalInput();
        const prevVx = carVx;

        // 前後輪地形高度與坡度
        const yBack = getTerrainY(carX - 28);
        const yFront = getTerrainY(carX + 28);
        const targetSlope = Math.atan2(yFront - yBack, 56);

        // 油門與煞車加速度
        let driveAccel = 0;
        if (right) driveAccel += 360;
        if (left) driveAccel -= 340;

        // 斜坡重力下滑分量
        const slopeGravity = Math.sin(targetSlope) * 320;
        carVx += (driveAccel - slopeGravity) * dt;
        carVx *= Math.pow(0.42, dt); // 滾動阻力
        carVx = Math.max(-180, Math.min(310, carVx));

        carX = Math.max(70, carX + carVx * dt);
        wheelRot += (carVx * dt) / 20;

        // 計算車身真實加速度與坡度起伏驅動的避震彈簧
        const realAccel = (carVx - prevVx) / Math.max(0.008, dt);
        const slopeDelta = targetSlope - prevSlope;
        prevSlope = targetSlope;
        suspVy += (-slopeDelta * 145 + Math.abs(realAccel) * 0.008) * (Math.abs(carVx) > 25 ? 1 : 0.25);
        // 路面微小顛簸
        if (Math.abs(carVx) > 40) {
          suspVy += Math.sin(carX * 0.19) * 14 * dt;
        }
        suspVy += (-suspY * 145 - suspVy * 10.5) * dt;
        suspY = Math.max(-9, Math.min(9, suspY + suspVy * dt));

        const targetPitch = Math.max(-0.14, Math.min(0.14, -realAccel * 0.00028));
        pitchOffset += (targetPitch - pitchOffset) * Math.min(1, dt * 8);
        carAngle = targetSlope + pitchOffset;

        // 輪胎揚塵與排氣管煙圈粒子生成
        dustTimer -= dt;
        if ((Math.abs(carVx) > 42 || right || left) && dustTimer <= 0) {
          dustTimer = Math.abs(carVx) > 150 ? 0.045 : 0.085;
          const braking = left && carVx > 60;
          const backY = getTerrainY(carX - 28);
          dustList.push({
            x: carX - 32 + (Math.random() - 0.5) * 10,
            y: backY - 3,
            vx: -carVx * 0.28 - 25 - Math.random() * 35,
            vy: -32 - Math.random() * 48,
            r: braking ? 4.2 : 5 + Math.random() * 3.5,
            color: braking ? '#FB923C' : (Math.random() < 0.35 ? '#84CC16' : '#D6B88A'),
            life: 0.42 + Math.random() * 0.22,
            maxLife: 0.64
          });
        }
        smokeTimer -= dt;
        if (smokeTimer <= 0 && (right || Math.abs(carVx) > 25)) {
          smokeTimer = right ? 0.11 : 0.24;
          const cosA = Math.cos(carAngle);
          const sinA = Math.sin(carAngle);
          const baseCarY = (yBack + yFront) * 0.5 - 24 + suspY;
          smokeList.push({
            x: carX - 56 * cosA - 6 * sinA,
            y: baseCarY - 56 * sinA + 6 * cosA,
            vx: -38 - Math.random() * 22,
            vy: -28 - Math.random() * 18,
            r: 4.5,
            life: 0.65,
            maxLife: 0.65
          });
        }

        // 恐龍蛋在車頂淺碗凹槽內的滾動物理
        const gravityPull = Math.sin(carAngle) * (390 + lv * 14);
        const inertiaPush = -realAccel * (0.30 + lv * 0.012);
        const bowlSpring = -eggOffset * 2.1; // 淺碗凹槽微弱置中力
        eggVel += (gravityPull + inertiaPush + bowlSpring) * dt;
        eggVel *= Math.pow(0.28, dt);
        eggOffset += eggVel * dt;

        // 依車速與恐龍蛋晃動危險度平滑調整 BGM 動態張力
        const speedNorm = Math.min(1, Math.abs(carVx) / 280);
        const dangerNorm = Math.min(1, Math.abs(eggOffset) / 36);
        safeSetIntensity(0.25 + speedNorm * 0.35 + dangerNorm * 0.35);

        // 檢查恐龍蛋是否滾出車頂凹槽
        if (Math.abs(eggOffset) > 40) {
          if (eggShield > 0) {
            eggShield--;
            eggOffset = Math.sign(eggOffset) * 16;
            eggVel = -Math.sign(eggOffset) * 45;
            carVx *= 0.45;
            suspVy += 95;
            api.sfx('bounce');
            safeShake(api, 3.2);
            safeFlash(api, '#E0F2FE', 0.22);
            const shieldY = (yBack + yFront) * 0.5 - 55;
            rings.push({ x: carX, y: shieldY, t: 0, dur: 0.55, maxR: 72, color: '#38BDF8', world: true });
            api.particles(230, shieldY, ['#FEF08A', '#BAE6FD', '#FFFFFF'], 18);
            api.popupText(230, shieldY - 22, '☁️ 軟墊接住恐龍蛋！請慢行！', '#0284C7');
          } else {
            eggDropped = true;
            const carY = (yBack + yFront) * 0.5 - 26;
            const cosA = Math.cos(carAngle);
            const sinA = Math.sin(carAngle);
            dropEgg.x = carX + eggOffset * cosA + 22 * sinA;
            dropEgg.y = carY + eggOffset * sinA - 22 * cosA;
            dropEgg.vx = carVx * 0.6 + eggVel * 0.8;
            dropEgg.vy = -90;
            dropEgg.rot = carAngle;
            dropEgg.cracked = false;
            dropEgg.timer = 0;
            api.sfx('pop');
            return;
          }
        }

        // 收集沿途金幣
        const carCenterY = (yBack + yFront) * 0.5 - 32;
        coins.forEach((c, idx) => {
          if (c.collected) return;
          const cy = getTerrainY(c.x) - 52 + Math.sin(elapsed * 3.5 + c.bob) * 5;
          if (Math.hypot(carX - c.x, carCenterY - cy) < 52) {
            c.collected = true;
            score += 20;
            api.sfx('coin');
            playPentaNote(api, (score / 20) % 7, 0.11, 'triangle');
            rings.push({ x: c.x, y: cy, t: 0, dur: 0.36, maxR: 38, color: '#FACC15', world: true });
            api.particles(c.x - (carX - 230), cy, ['#FACC15', '#FEF08A', '#FFFFFF'], 14);
            api.popupText(c.x - (carX - 230), cy - 18, '+20', '#D97706');
            api.setScore(score, '抵達終點旗');
          }
        });

        // 抵達終點判定（平穩衝線彩帶＋閃光頓幀＋升調慶祝音階）
        if (carX >= finishX) {
          hatching = true;
          hatchTimer = 0;
          eggOffset = 0;
          suspVy = -110;
          api.sfx('magic');
          playPentaNote(api, 4, 0.12);
          playPentaNote(api, 6, 0.14);
          playPentaNote(api, 8, 0.22);
          safeHitstop(api, 0.04);
          safeFlash(api, '#FEF08A', 0.26);
          safeShake(api, 3.2);
          safeSetIntensity(0.95);
          rings.push({ x: 230, y: carCenterY - 25, t: 0, dur: 0.7, maxR: 120, color: '#4ADE80', world: false });
          spawnConfettiBurst(confetti, 230, carCenterY - 30, 40);
          spawnConfettiBurst(confetti, 340, carCenterY - 60, 26);
          api.particles(230, carCenterY - 25, ['#4ADE80', '#FACC15', '#FB7185', '#38BDF8'], 32);
          api.popupText(260, carCenterY - 58, '🎉 咔嚓！平安孵出小恐龍！', '#16A34A');
        }
      });

      function drawCozyNest(ctx, nx, ny) {
        ctx.save();
        ctx.translate(nx, ny);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath();
        ctx.ellipse(0, 8, 28, 7, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.ellipse(0, -4, 23, 9, 0, Math.PI, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#B45309';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, -3, 26, 13, 0, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-18, 1); ctx.lineTo(18, 3);
        ctx.moveTo(-14, 6); ctx.lineTo(15, -1);
        ctx.stroke();

        ctx.fillStyle = '#4ADE80';
        ctx.beginPath();
        ctx.ellipse(-24, -2, 6, 3.5, -0.5, 0, Math.PI * 2);
        ctx.ellipse(24, -1, 6, 3.5, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'sunny', elapsed);
        const camX = carX - 230;

        // 遠景多層飄雲與視差青山風景層次
        for (let c = 0; c < 4; c++) {
          const cx = (((c * 290 - camX * 0.14 + elapsed * (8 + c * 2)) % 1080) + 1080) % 1080 - 110;
          const cy = 54 + (c % 2) * 34;
          api.draw.cloud(ctx, cx, cy, 0.62 + (c % 3) * 0.16);
        }

        // 遠山（慢速視差）
        ctx.save();
        ctx.fillStyle = 'rgba(134, 239, 172, 0.65)';
        ctx.beginPath();
        ctx.moveTo(-60, api.H);
        for (let sx = -60; sx <= api.W + 60; sx += 24) {
          const wx = sx + camX * 0.22;
          const hy = 315 - Math.sin(wx * 0.0045) * 44 - Math.cos(wx * 0.009) * 20;
          ctx.lineTo(sx, hy);
        }
        ctx.lineTo(api.W + 60, api.H);
        ctx.closePath();
        ctx.fill();

        // 中景丘陵與遠處樹冠剪影（中速視差）
        ctx.fillStyle = 'rgba(74, 222, 128, 0.52)';
        ctx.beginPath();
        ctx.moveTo(-60, api.H);
        for (let sx = -60; sx <= api.W + 60; sx += 20) {
          const wx = sx + camX * 0.46;
          const hy = 345 - Math.sin(wx * 0.007 + 1.2) * 28 - Math.sin(wx * 0.015) * 11;
          ctx.lineTo(sx, hy);
        }
        ctx.lineTo(api.W + 60, api.H);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 繪製波浪山丘地形
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-60, api.H);
        for (let sx = -60; sx <= api.W + 60; sx += 8) {
          const wy = getTerrainY(sx + camX);
          ctx.lineTo(sx, wy);
        }
        ctx.lineTo(api.W + 60, api.H);
        ctx.closePath();
        const dirtGrad = ctx.createLinearGradient(0, 280, 0, api.H);
        dirtGrad.addColorStop(0, '#84CC16');
        dirtGrad.addColorStop(0.14, '#65A30D');
        dirtGrad.addColorStop(0.15, '#D97706');
        dirtGrad.addColorStop(1, '#92400E');
        ctx.fillStyle = dirtGrad;
        ctx.fill();

        // 地層溫暖鵝卵石紋理點綴
        ctx.fillStyle = 'rgba(120, 53, 15, 0.24)';
        const pebbleStart = Math.floor((camX - 80) / 85) * 85;
        for (let px = pebbleStart; px < camX + api.W + 100; px += 85) {
          const sx = px - camX;
          const wy = getTerrainY(px);
          ctx.beginPath();
          ctx.ellipse(sx, wy + 34 + (px % 23), 12, 6, 0.15, 0, Math.PI * 2);
          ctx.ellipse(sx + 36, wy + 62 + (px % 19), 8, 4.5, -0.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // 翠綠草皮立體陰影與高光頂線
        ctx.beginPath();
        for (let sx = -60; sx <= api.W + 60; sx += 8) {
          const wy = getTerrainY(sx + camX) + 5;
          if (sx === -60) ctx.moveTo(sx, wy);
          else ctx.lineTo(sx, wy);
        }
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#15803D';
        ctx.stroke();

        ctx.beginPath();
        for (let sx = -60; sx <= api.W + 60; sx += 8) {
          const wy = getTerrainY(sx + camX);
          if (sx === -60) ctx.moveTo(sx, wy);
          else ctx.lineTo(sx, wy);
        }
        ctx.lineWidth = 9;
        ctx.strokeStyle = '#4ADE80';
        ctx.stroke();
        ctx.restore();

        // 坡道搖曳小草叢與野花
        flora.forEach(fl => {
          const sx = fl.x - camX;
          if (sx < -30 || sx > api.W + 30) return;
          const sy = getTerrainY(fl.x);
          const sway = Math.sin(elapsed * 3.2 + fl.phase) * 3.5;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.scale(fl.scale, fl.scale);
          ctx.strokeStyle = '#16A34A';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 1); ctx.quadraticCurveTo(-5 + sway * 0.5, -8, -8 + sway, -13);
          ctx.moveTo(0, 1); ctx.quadraticCurveTo(sway * 0.6, -10, sway, -16);
          ctx.moveTo(0, 1); ctx.quadraticCurveTo(5 + sway * 0.5, -7, 8 + sway, -12);
          ctx.stroke();
          if (fl.hasFlower) {
            ctx.fillStyle = fl.flowerCol;
            ctx.beginPath();
            ctx.arc(sway, -16, 4.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FACC15';
            ctx.beginPath();
            ctx.arc(sway, -16, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });

        // 里程提示路標（50% 處）
        const midX = 120 + (finishX - 120) * 0.5;
        const midSX = midX - camX;
        if (midSX > -50 && midSX < api.W + 50) {
          const my = getTerrainY(midX);
          ctx.fillStyle = '#78350F';
          ctx.fillRect(midSX - 3, my - 46, 6, 46);
          api.draw.roundRect(ctx, midSX - 28, my - 64, 56, 24, 7, '#FEF08A', '#B45309', 2);
          api.draw.text(ctx, '一半囉', midSX, my - 52, 13, '#92400E');
        }

        // 繪製沿途閃亮星幣（光暈＋純向量五角星）
        coins.forEach(c => {
          if (c.collected) return;
          const sx = c.x - camX;
          if (sx < -30 || sx > api.W + 30) return;
          const sy = getTerrainY(c.x) - 52 + Math.sin(elapsed * 3.5 + c.bob) * 5;
          drawRadialGlow(ctx, sx, sy, 24, 'rgba(250,204,21,0.45)', 'rgba(250,204,21,0)');
          api.draw.glossyBall(ctx, sx, sy, 15, '#FACC15', '#FFFFFF');
          api.draw.star(ctx, sx, sy, 8, 3.8, 5, '#FFFBEB', '#B45309');
        });

        // 繪製終點旗與手繪溫馨恐龍鳥巢
        const flagSX = finishX - camX;
        if (flagSX > -80 && flagSX < api.W + 100) {
          const fy = getTerrainY(finishX);
          const wave = Math.sin(elapsed * 6) * 4;
          ctx.fillStyle = '#78350F';
          ctx.fillRect(flagSX, fy - 98, 7, 98);
          api.draw.glossyBall(ctx, flagSX + 3.5, fy - 100, 6, '#FACC15', '#FFFFFF');
          api.draw.roundRect(ctx, flagSX + 7, fy - 95 + wave * 0.3, 68, 36, 8, '#EF4444', '#FFFFFF', 3);
          api.draw.text(ctx, '終點', flagSX + 41, fy - 76 + wave * 0.3, 18, '#FFFFFF');
          drawCozyNest(ctx, flagSX + 54, fy - 8);
        }

        // 排氣管可愛煙圈
        smokeList.forEach(s => {
          const sx = s.x - camX;
          const alpha = Math.max(0, s.life / s.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha * 0.62;
          ctx.strokeStyle = '#FFFFFF';
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, s.y, Math.max(0.5, s.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });

        // 輪胎揚塵與火星粒子
        dustList.forEach(p => {
          const sx = p.x - camX;
          const alpha = Math.max(0, p.life / p.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha * 0.78;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(sx, p.y, Math.max(0.5, p.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 繪製精緻立體敞篷玩具車與獨立避震車輪
        const yBack = getTerrainY(carX - 28);
        const yFront = getTerrainY(carX + 28);
        const carScreenX = 230;
        const carScreenY = (yBack + yFront) * 0.5 - 24;

        ctx.save();
        ctx.translate(carScreenX, carScreenY);
        ctx.rotate(carAngle);

        // 車底柔和地面投影
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(0, 26, Math.max(20, 48 - suspY * 0.5), 7, 0, 0, Math.PI * 2);
        ctx.fill();

        // 左右避震彈簧連桿（連接輪軸與上下彈跳的車身）
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        [-30, 30].forEach(wx => {
          ctx.beginPath();
          ctx.moveTo(wx, 14);
          ctx.lineTo(wx - 4, 8 + suspY * 0.5);
          ctx.lineTo(wx + 4, 4 + suspY * 0.7);
          ctx.lineTo(wx, suspY);
          ctx.stroke();
        });

        // 車身上半部套用避震彈跳位移 suspY
        ctx.save();
        ctx.translate(0, suspY);

        // 排氣管
        api.draw.roundRect(ctx, -60, 4, 14, 7, 3, '#64748B', '#CBD5E1', 1.5);

        // 可愛微笑小駕駛員（位於後座偏右）
        api.draw.glossyBall(ctx, 8, -22, 11, '#FDE68A', '#FFFFFF');
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(8, -24, 11.5, Math.PI, 0);
        ctx.fill();
        const danger = Math.abs(eggOffset) > 25 && !eggDropped && !hatching;
        const mildTilt = Math.abs(eggOffset) > 15 && !danger;
        api.draw.cuteFace(ctx, 10, -20, 8.5, hatching ? 'excited' : (danger ? 'surprised' : 'happy'));

        // 車頂凹槽托盤（危險時閃爍粉紅光提醒）
        const dangerPulse = danger ? (0.5 + 0.5 * Math.sin(elapsed * 18)) : 0;
        api.draw.roundRect(ctx, -45, -24, 90, 15, 8, danger ? (dangerPulse > 0.5 ? '#FCA5A5' : '#F87171') : '#FDE047', '#FFFFFF', 3);

        // 敞篷跑車流線車身、高光條紋與保險桿
        api.draw.roundRect(ctx, -52, -12, 104, 27, 13, '#EF4444', '#FFFFFF', 3);
        api.draw.roundRect(ctx, -44, -8, 88, 7, 3.5, 'rgba(255,255,255,0.42)');
        api.draw.roundRect(ctx, -56, 2, 10, 11, 5, '#E2E8F0', '#64748B', 2);
        api.draw.roundRect(ctx, 46, 2, 10, 11, 5, '#E2E8F0', '#64748B', 2);
        // 車頭燈與柔和光束
        api.draw.roundRect(ctx, 45, -8, 8, 9, 4, '#FEF08A', '#FFFFFF', 1.5);
        api.draw.roundRect(ctx, 19, -22, 20, 13, 5, '#BAE6FD', '#FFFFFF', 2.5);

        // 車頂上的表情恐龍蛋或孵出的可愛小恐龍
        if (!eggDropped) {
          if (hatching) {
            const jumpY = -38 - Math.abs(Math.sin(elapsed * 12)) * 20;
            // 金色孵化光暈
            drawRadialGlow(ctx, -6, jumpY, 34, 'rgba(250,204,21,0.55)', 'rgba(250,204,21,0)');
            // 裂開的蛋殼底座
            ctx.fillStyle = '#FEF9C3';
            ctx.strokeStyle = '#CA8A04';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(-6, -24, 15, 0, Math.PI);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // 歡呼小暴龍
            api.draw.glossyBall(ctx, -6, jumpY, 20, '#4ADE80', '#FFFFFF');
            ctx.fillStyle = '#FACC15';
            ctx.beginPath();
            ctx.arc(-18, jumpY - 11, 4.5, 0, Math.PI * 2);
            ctx.arc(-12, jumpY - 17, 4.5, 0, Math.PI * 2);
            ctx.fill();
            api.draw.cuteFace(ctx, -4, jumpY + 2, 15, 'excited');
          } else {
            ctx.save();
            const eggX = -6 + eggOffset * 0.85;
            const eggY = -38;
            ctx.translate(eggX, eggY);

            // 棉花糖軟墊保護光暈（eggShield > 0）或危險紅光脈衝
            if (danger) {
              drawRadialGlow(ctx, 0, 0, 34 + dangerPulse * 7, 'rgba(239,68,68,0.42)', 'rgba(239,68,68,0)');
            } else if (eggShield > 0) {
              drawRadialGlow(ctx, 0, 0, 32 + Math.sin(elapsed * 4) * 3, 'rgba(56,189,248,0.34)', 'rgba(56,189,248,0)');
              ctx.save();
              ctx.rotate(elapsed * 1.4);
              ctx.strokeStyle = 'rgba(186,230,253,0.85)';
              ctx.lineWidth = 2.2;
              ctx.setLineDash([6, 5]);
              ctx.beginPath();
              ctx.arc(0, 0, 27, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            ctx.rotate(eggOffset * 0.032);
            // 繪製立體高光斑點恐龍蛋與四段神態
            const eGrad = ctx.createRadialGradient(-6, -8, 2, 0, 0, 24);
            eGrad.addColorStop(0, '#FFFFFF');
            eGrad.addColorStop(0.55, '#FEF9C3');
            eGrad.addColorStop(1, '#FDE047');
            ctx.beginPath();
            ctx.ellipse(0, 0, 18.5, 23.5, 0, 0, Math.PI * 2);
            ctx.fillStyle = eGrad;
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = danger ? '#EF4444' : '#CA8A04';
            ctx.stroke();

            ctx.fillStyle = '#4ADE80';
            ctx.beginPath(); ctx.arc(-7, -9, 4, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(8, -7, 4.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#38BDF8';
            ctx.beginPath(); ctx.arc(-8, 8, 3.2, 0, Math.PI * 2); ctx.fill();

            api.draw.cuteFace(ctx, 0, 3, 13.5, danger ? 'surprised' : 'happy');
            // 微斜或危險時冒出緊張小冷汗滴
            if (danger || mildTilt) {
              ctx.fillStyle = '#38BDF8';
              ctx.beginPath();
              ctx.ellipse(12, -5 + Math.sin(elapsed * 12) * 2, 2.5, 4.2, 0.15, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        }
        ctx.restore(); // 結束車身 suspY

        // 立體輪框車輪（緊貼地面）
        [-30, 30].forEach(wx => {
          ctx.save();
          ctx.translate(wx, 15);
          ctx.rotate(wheelRot);
          api.draw.glossyBall(ctx, 0, 0, 17.5, '#1E293B', '#FFFFFF');
          api.draw.glossyBall(ctx, 0, 0, 8, '#FACC15', '#FFFFFF');
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-12, 0); ctx.lineTo(12, 0);
          ctx.moveTo(0, -12); ctx.lineTo(0, 12);
          ctx.stroke();
          ctx.restore();
        });
        ctx.restore();

        // 衝擊波光環與衝線彩帶層
        rings.forEach(r => {
          const rx = r.world ? (r.x - camX) : r.x;
          drawShockwaveRing(ctx, rx, r.y, r.t / r.dur, r.maxR, r.color, 5);
        });
        updateAndDrawConfetti(ctx, confetti, 0, elapsed);

        // 若恐龍蛋掉落，繪製掉落與破殼荷包蛋動畫
        if (eggDropped) {
          const ex = dropEgg.x - camX;
          const ey = dropEgg.y;
          if (dropEgg.cracked) {
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.ellipse(ex, ey + 8, 24, 9, 0, 0, Math.PI * 2);
            ctx.fill();
            api.draw.glossyBall(ctx, ex, ey + 6, 9, '#FACC15');
          } else {
            api.draw.emoji(ctx, '🥚', ex, ey, 42, dropEgg.rot);
          }
        }

        // 上方賽道進度條與軟墊狀態徽章
        const prog = Math.max(0, Math.min(1, (carX - 120) / (finishX - 120)));
        api.draw.roundRect(ctx, 210, 14, 380, 26, 13, 'rgba(255,255,255,0.92)', '#38BDF8', 3);
        api.draw.roundRect(ctx, 214, 18, Math.max(18, 372 * prog), 18, 9, '#22C55E');
        api.draw.emoji(ctx, '🥚', 214 + 368 * prog, 27, 22);
        api.draw.emoji(ctx, '🏁', 582, 26, 22);

        if (eggShield > 0) {
          api.draw.roundRect(ctx, 20, 14, 168, 30, 15, 'rgba(255,255,255,0.92)', '#38BDF8', 2.5);
          api.draw.text(ctx, '☁️ 軟墊護盾就緒', 104, 29, 14, '#0369A1');
        }

        if (Math.abs(eggOffset) > 25 && !eggDropped && !hatching) {
          api.draw.text(ctx, '⚠️ 恐龍蛋快滑掉囉！減速平衡！', 400, 62, 21, '#DC2626', 'center', '#FFFFFF', 5);
        }

        // 畫面左下煞車鈕與右下油門鈕
        const pedals = getPedalInput();
        api.draw.pillButton(ctx, 20, 424, 168, 58, '🛑 煞車／倒退', '#F97316', '#FFFFFF', pedals.left);
        api.draw.pillButton(ctx, api.W - 188, 424, 168, 58, '🚀 油門前進', '#22C55E', '#FFFFFF', pedals.right);
      });
    }
  });

  // ===========================================================================
  // 032 搖搖大腳越野車 (Poki 冠軍 Drive Mad)
  // ===========================================================================
  registerGame({
    id: 'g032',
    num: 32,
    title: '搖搖大腳越野車',
    category: 'poki',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'Poki 冠軍 Drive Mad',
    icon: '🚙',
    bgmTrack: 6,
    controlsHint: '方向鍵左右或畫面按鈕控制加速減速，飛在空中也能調車身平衡！',
    rulesText: '駕駛大輪胎積木越野車跨越斜坡、彈跳墊與搖晃木橋，保持平衡衝過黑白方格終點線！',
    setup(api) {
      const lv = api.level;
      api.enableDPad('lr');
      safeCleanupIntensity(api);
      safeSetIntensity(0.32);

      // 依關卡動態組裝特技障礙賽道區段
      const segments = [];
      let cursorX = 0;
      segments.push({ x1: 0, x2: 320, y1: 370, y2: 370, type: 'ground', color: '#475569' });
      cursorX = 320;

      const obstacleCount = 3 + lv;
      for (let i = 0; i < obstacleCount; i++) {
        const pattern = (i + lv) % 4;
        if (pattern === 0) {
          segments.push({ x1: cursorX, x2: cursorX + 130, y1: 370, y2: 315, type: 'ramp', color: '#F59E0B' });
          cursorX += 130 + (75 + Math.min(45, lv * 4));
          segments.push({ x1: cursorX, x2: cursorX + 180, y1: 355, y2: 370, type: 'ground', color: '#475569' });
          cursorX += 180;
        } else if (pattern === 1) {
          segments.push({ x1: cursorX, x2: cursorX + 90, y1: 370, y2: 370, type: 'ground', color: '#475569' });
          segments.push({ x1: cursorX + 90, x2: cursorX + 155, y1: 364, y2: 364, type: 'bounce', color: '#EC4899' });
          cursorX += 155 + 65;
          segments.push({ x1: cursorX, x2: cursorX + 190, y1: 315, y2: 370, type: 'ramp', color: '#10B981' });
          cursorX += 190;
        } else if (pattern === 2) {
          segments.push({ x1: cursorX, x2: cursorX + 240, y1: 370, y2: 370, type: 'bridge', color: '#B45309' });
          cursorX += 240;
          segments.push({ x1: cursorX, x2: cursorX + 130, y1: 370, y2: 370, type: 'ground', color: '#475569' });
          cursorX += 130;
        } else {
          segments.push({ x1: cursorX, x2: cursorX + 110, y1: 370, y2: 325, type: 'ramp', color: '#3B82F6' });
          segments.push({ x1: cursorX + 110, x2: cursorX + 220, y1: 325, y2: 370, type: 'ramp', color: '#3B82F6' });
          segments.push({ x1: cursorX + 220, x2: cursorX + 320, y1: 370, y2: 370, type: 'ground', color: '#475569' });
          cursorX += 320;
        }
      }

      const finishX = cursorX + 80;
      segments.push({ x1: cursorX, x2: finishX + 280, y1: 370, y2: 370, type: 'finish', color: '#334155' });

      // 賽道星星
      const stars = [];
      for (let sx = 280; sx < finishX - 60; sx += 170) {
        stars.push({ x: sx, taken: false });
      }

      function sampleTrack(wx, elapsed, loadWeight) {
        for (let i = 0; i < segments.length; i++) {
          const s = segments[i];
          if (wx >= s.x1 && wx <= s.x2) {
            const t = (wx - s.x1) / Math.max(1, s.x2 - s.x1);
            let y = s.y1 + (s.y2 - s.y1) * t;
            if (s.type === 'bridge') {
              const sag = Math.sin(t * Math.PI) * (12 + (loadWeight || 0) * 10 + Math.sin(elapsed * 5) * 3);
              y += sag;
            }
            return { y, type: s.type };
          }
        }
        return { y: 540, type: 'water' };
      }

      // 大腳越野車狀態（含 2 次彈簧翻車救援護盾＋避震壓縮＋特技連擊）
      let cx = 130;
      let cy = 325;
      let vx = 0;
      let vy = 0;
      let angle = 0;
      let angVel = 0;
      let wheelSpin = 0;
      let flipTimer = 0;
      let bounceCooldown = 0;
      let rescueLeft = 2;
      let lastSafeX = 130;
      let score = 0;

      // 3A 動態物理手感變數
      let wasOnGround = true;
      let suspCompress = 0;
      let suspVel = 0;
      let airTime = 0;
      let airSpinAccum = 0;
      let stuntCombo = 0;
      let dirtTimer = 0;
      let exhaustTimer = 0;

      const mudSparks = [];
      const exhaustRings = [];
      const airTrail = [];
      const rings = [];
      const confetti = [];

      api.setScore(0, '衝過終點線');
      api.setPrompt('駕駛大輪胎越野車衝過斜坡、彈跳墊與木橋，飛在空中也能按左右鍵保持平衡喔！', true);

      function getDriveInput() {
        let left = !!(api.keys.ArrowLeft || api.keys.KeyA || api.keys.a);
        let right = !!(api.keys.ArrowRight || api.keys.KeyD || api.keys.d);
        if (api.pointer.down) {
          if (api.pointer.x < api.W * 0.5) left = true;
          else right = true;
        }
        return { left, right };
      }

      api.onUpdate((dt, elapsed) => {
        const { left, right } = getDriveInput();
        if (bounceCooldown > 0) bounceCooldown -= dt;

        // 更新局部 3A 粒子與光環
        for (let i = mudSparks.length - 1; i >= 0; i--) {
          const m = mudSparks[i];
          m.vy += 460 * dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.life -= dt;
          if (m.life <= 0) mudSparks.splice(i, 1);
        }
        for (let i = exhaustRings.length - 1; i >= 0; i--) {
          const e = exhaustRings[i];
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.r += 16 * dt;
          e.life -= dt;
          if (e.life <= 0) exhaustRings.splice(i, 1);
        }
        for (let i = airTrail.length - 1; i >= 0; i--) {
          airTrail[i].life -= dt;
          if (airTrail[i].life <= 0) airTrail.splice(i, 1);
        }
        for (let i = rings.length - 1; i >= 0; i--) {
          rings[i].t += dt;
          if (rings[i].t >= rings[i].dur) rings.splice(i, 1);
        }
        updateAndDrawConfetti(null, confetti, dt, elapsed);

        const wheelBase = 30;
        const wheelR = 21;
        const backWX = cx - Math.cos(angle) * wheelBase;
        const frontWX = cx + Math.cos(angle) * wheelBase;

        const surfB = sampleTrack(backWX, elapsed, 1);
        const surfF = sampleTrack(frontWX, elapsed, 1);

        const groundCenterY = (surfB.y + surfF.y) * 0.5 - wheelR - 14;
        const onGround = cy >= groundCenterY - 6 && (surfB.type !== 'water' || surfF.type !== 'water');

        if (onGround) {
          // 剛從空中落地：避震壓縮＋泥土爆裂＋特技連擊判定！
          if (!wasOnGround && Math.abs(angle) <= Math.PI * 0.6) {
            const impact = Math.max(0, vy);
            if (impact > 90) {
              suspVel += Math.min(180, impact * 0.45);
              safeShake(api, Math.min(4.8, impact * 0.011));
              rings.push({ x: cx, y: groundCenterY + 32, t: 0, dur: 0.4, maxR: 58, color: '#FACC15', world: true });
              for (let k = 0; k < 10; k++) {
                mudSparks.push({
                  x: cx + (Math.random() - 0.5) * 62,
                  y: groundCenterY + 30,
                  vx: (Math.random() - 0.5) * 190,
                  vy: -70 - Math.random() * 130,
                  r: 3 + Math.random() * 3.5,
                  color: k % 3 === 0 ? '#FACC15' : '#92400E',
                  spark: k % 3 === 0,
                  life: 0.4 + Math.random() * 0.25,
                  maxLife: 0.65
                });
              }
            }
            // 翻滾特技或大飛躍平安落地獎勵！
            if (airTime >= 0.62 || Math.abs(airSpinAccum) >= 1.5) {
              stuntCombo++;
              const isFlip = Math.abs(airSpinAccum) >= 1.8;
              const bonus = (isFlip ? 50 : 30) * Math.min(4, stuntCombo);
              score += bonus;
              api.sfx('magic');
              playPentaNote(api, 3 + Math.min(6, stuntCombo), 0.14, 'triangle');
              safeHitstop(api, 0.032);
              safeFlash(api, '#FEF08A', 0.2);
              rings.push({ x: cx, y: cy, t: 0, dur: 0.55, maxR: 88, color: '#F59E0B', world: true });
              api.particles(230, cy - 12, ['#FACC15', '#FB923C', '#38BDF8'], 20);
              const tag = isFlip ? `🔥 翻滾特技 x${stuntCombo} +${bonus}！` : `🚀 完美飛躍 x${stuntCombo} +${bonus}！`;
              api.popupText(230, cy - 42, tag, '#EA580C');
              api.setScore(score, '衝過終點線');
            }
            airTime = 0;
            airSpinAccum = 0;
          }

          if (surfB.type !== 'water' && surfF.type !== 'water') {
            lastSafeX = cx;
          }
          const targetAngle = Math.atan2(surfF.y - surfB.y, wheelBase * 2);
          if (Math.abs(angle) > Math.PI * 0.6) {
            flipTimer += dt;
            vx *= 0.85;
            stuntCombo = 0;
            if (flipTimer > 0.35) {
              if (rescueLeft > 0) {
                rescueLeft--;
                flipTimer = 0;
                cy = groundCenterY - 38;
                vy = -235;
                angle = 0;
                angVel = 0;
                api.sfx('bounce');
                safeShake(api, 3.8);
                safeFlash(api, '#FEF08A', 0.2);
                rings.push({ x: cx, y: cy + 20, t: 0, dur: 0.48, maxR: 70, color: '#FACC15', world: true });
                api.particles(230, cy + 20, '#FACC15', 20);
                api.popupText(230, cy - 34, `🔧 彈簧自動翻正！(剩${rescueLeft}次)`, '#2563EB');
              } else {
                api.sfx('boom');
                safeShake(api, 5.5);
                api.loseLevel('哎呀！越野車翻車四腳朝天啦！飛在空中時按左右方向鍵可以穩住車身喔！');
                return;
              }
            }
          } else {
            flipTimer = 0;
            cy = Math.min(cy, groundCenterY);
            if (vy > 0) vy = 0;
            const angleDiff = targetAngle - angle;
            angle += angleDiff * Math.min(1, dt * 11);
            angVel *= 0.5;

            if (right) vx += 415 * dt;
            if (left) vx -= 360 * dt;
            vx -= Math.sin(targetAngle) * 260 * dt;
            vx *= Math.pow(0.45, dt);

            // 大腳輪胎旋轉噴出泥土與火星
            dirtTimer -= dt;
            if ((right || Math.abs(vx) > 75) && dirtTimer <= 0) {
              dirtTimer = right ? 0.04 : 0.08;
              const isSpark = right && Math.abs(vx) > 180 && Math.random() < 0.38;
              mudSparks.push({
                x: backWX - 6 + (Math.random() - 0.5) * 10,
                y: surfB.y - 3,
                vx: -vx * 0.45 - 45 - Math.random() * 55,
                vy: -55 - Math.random() * 95,
                r: isSpark ? 3.2 : 4 + Math.random() * 3,
                color: isSpark ? '#FACC15' : (surfB.type === 'bridge' ? '#D97706' : '#78350F'),
                spark: isSpark,
                life: 0.36 + Math.random() * 0.2,
                maxLife: 0.56
              });
            }

            // 踩到超級彈跳墊
            if ((surfB.type === 'bounce' || surfF.type === 'bounce') && bounceCooldown <= 0) {
              vy = -395;
              vx = Math.max(vx, 240);
              bounceCooldown = 0.35;
              suspVel = -165;
              api.sfx('bounce');
              playPentaNote(api, 5, 0.14);
              safeShake(api, 4.2);
              safeFlash(api, '#FBCFE8', 0.22);
              rings.push({ x: cx, y: cy + 28, t: 0, dur: 0.5, maxR: 86, color: '#EC4899', world: true });
              api.particles(230, cy + 28, ['#EC4899', '#FACC15', '#FFFFFF'], 22);
              api.popupText(230, cy - 25, '💥 超級彈跳！', '#EC4899');
            }
          }
        } else {
          // 空中物理、滯空光軌與翻轉累積偵測
          airTime += dt;
          vy += 690 * dt;
          if (right) angVel -= 4.2 * dt;
          if (left) angVel += 4.2 * dt;
          angVel *= Math.pow(0.4, dt);
          const prevA = angle;
          angle += angVel * dt;
          angle = Math.max(-Math.PI * 0.85, Math.min(Math.PI * 0.85, angle));
          airSpinAccum += Math.abs(angle - prevA);

          airTrail.push({ x: cx, y: cy, life: 0.36, maxLife: 0.36 });
        }
        wasOnGround = onGround;

        // 避震壓縮彈簧回彈運算
        suspVel += (-suspCompress * 170 - suspVel * 11.5) * dt;
        suspCompress = Math.max(-10, Math.min(14, suspCompress + suspVel * dt));

        // 排氣管加速煙圈
        exhaustTimer -= dt;
        if ((right || Math.abs(vx) > 55) && exhaustTimer <= 0) {
          exhaustTimer = right ? 0.08 : 0.2;
          const cosA = Math.cos(angle);
          const sinA = Math.sin(angle);
          exhaustRings.push({
            x: cx - 50 * cosA + 2 * sinA,
            y: cy - 50 * sinA - 2 * cosA,
            vx: -vx * 0.22 - 42,
            vy: -32 - Math.random() * 20,
            r: right ? 5.5 : 4,
            hot: right && vx > 150,
            life: 0.55,
            maxLife: 0.55
          });
        }

        vx = Math.max(-180, Math.min(345, vx));
        cx = Math.max(60, cx + vx * dt);
        cy += vy * dt;
        wheelSpin += (vx * dt) / wheelR;

        // 動態調整背景配樂能量
        safeSetIntensity(0.3 + Math.min(0.45, Math.abs(vx) / 340 * 0.45) + (onGround ? 0 : 0.2));

        // 掉進水池判定（若有救援氣墊，自動彈回安全岸上助跑飛躍！）
        if (cy > 460) {
          stuntCombo = 0;
          if (rescueLeft > 0) {
            rescueLeft--;
            cx = Math.max(100, lastSafeX - 20);
            cy = 275;
            vx = 250;
            vy = -210;
            angle = 0;
            angVel = 0;
            airTime = 0;
            airSpinAccum = 0;
            api.sfx('bounce');
            safeShake(api, 3.5);
            safeFlash(api, '#BAE6FD', 0.2);
            rings.push({ x: cx, y: 420, t: 0, dur: 0.5, maxR: 80, color: '#38BDF8', world: true });
            api.particles(230, 420, '#38BDF8', 22);
            api.popupText(230, 260, `☁️ 救生氣墊彈起！(剩${rescueLeft}次)`, '#0284C7');
          } else {
            api.sfx('splash');
            safeShake(api, 4);
            api.particles(230, 445, '#38BDF8', 24);
            api.loseLevel('噗通！越野車掉進水池裡囉！衝斜坡前先加速助跑就能飛過去！');
            return;
          }
        }

        // 吃沿途閃電星星
        stars.forEach(st => {
          if (st.taken) return;
          const sy = sampleTrack(st.x, elapsed, 0).y - 68;
          if (sy < 430 && Math.hypot(cx - st.x, cy - sy) < 54) {
            st.taken = true;
            score += 25;
            api.sfx('star');
            playPentaNote(api, (score / 25) % 8, 0.12, 'triangle');
            rings.push({ x: st.x, y: sy, t: 0, dur: 0.4, maxR: 46, color: '#FACC15', world: true });
            api.particles(st.x - (cx - 230), sy, ['#FACC15', '#FFFFFF'], 16);
            api.popupText(st.x - (cx - 230), sy - 16, '+25', '#F59E0B');
            api.setScore(score, '衝過終點線');
          }
        });

        // 抵達黑白方格終點線
        if (cx >= finishX) {
          safeHitstop(api, 0.04);
          safeFlash(api, '#FEF08A', 0.28);
          safeShake(api, 4);
          playPentaNote(api, 5, 0.12);
          playPentaNote(api, 7, 0.16);
          playPentaNote(api, 9, 0.22);
          spawnConfettiBurst(confetti, 230, cy - 30, 42);
          api.winLevel(3, score + 150 + lv * 25, '帥呆了！大腳越野車完美衝過終點線！');
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'sunny', elapsed);
        const camX = cx - 230;

        // 遠景視差山脊線
        ctx.save();
        ctx.fillStyle = 'rgba(147, 197, 253, 0.45)';
        ctx.beginPath();
        ctx.moveTo(-60, 425);
        for (let sx = -60; sx <= api.W + 60; sx += 28) {
          const wx = sx + camX * 0.25;
          ctx.lineTo(sx, 330 - Math.sin(wx * 0.005) * 42 - Math.cos(wx * 0.012) * 18);
        }
        ctx.lineTo(api.W + 60, 425);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 底部碧藍水面與波光閃爍
        const waterGrad = ctx.createLinearGradient(0, 420, 0, api.H);
        waterGrad.addColorStop(0, '#0EA5E9');
        waterGrad.addColorStop(1, '#0369A1');
        ctx.fillStyle = waterGrad;
        ctx.fillRect(-60, 425, api.W + 120, 75);
        ctx.fillStyle = '#38BDF8';
        for (let wx = -40; wx < api.W + 60; wx += 48) {
          const waveY = 425 + Math.sin(elapsed * 3.2 + (wx + camX * 0.3) * 0.05) * 4;
          ctx.beginPath();
          ctx.arc(wx, waveY, 20, Math.PI, 0);
          ctx.fill();
        }
        // 水面陽光波光高光線
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 6; i++) {
          const lx = (((i * 155 - camX * 0.4 + elapsed * 25) % 920) + 920) % 920 - 50;
          const ly = 444 + (i % 3) * 14;
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(lx + 36, ly);
          ctx.stroke();
        }

        // 繪製賽道積木區段
        segments.forEach(s => {
          const sx1 = s.x1 - camX;
          const sx2 = s.x2 - camX;
          if (sx2 < -40 || sx1 > api.W + 40) return;

          if (s.type === 'bridge') {
            // 兩端木橋支柱與吊索
            ctx.strokeStyle = '#78350F';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(sx1 + 4, s.y1); ctx.lineTo(sx1 + 4, 445);
            ctx.moveTo(sx2 - 4, s.y2); ctx.lineTo(sx2 - 4, 445);
            ctx.stroke();

            const planks = 10;
            const pw = (s.x2 - s.x1) / planks;
            for (let p = 0; p < planks; p++) {
              const wx = s.x1 + (p + 0.5) * pw;
              const py = sampleTrack(wx, elapsed, Math.abs(cx - wx) < 70 ? 1 : 0).y;
              api.draw.roundRect(ctx, wx - camX - pw * 0.46, py, pw * 0.92, 16, 5, '#D97706', '#78350F', 2);
              api.draw.roundRect(ctx, wx - camX - pw * 0.38, py + 3, Math.max(4, pw * 0.76), 4, 2, 'rgba(255,255,255,0.28)');
            }
          } else {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(sx1, s.y1);
            ctx.lineTo(sx2, s.y2);
            ctx.lineTo(sx2, 500);
            ctx.lineTo(sx1, 500);
            ctx.closePath();
            ctx.fillStyle = s.color;
            ctx.fill();
            ctx.lineWidth = 4;
            ctx.strokeStyle = '#FFFFFF';
            ctx.stroke();

            // 積木斜坡表面高光飾條
            ctx.strokeStyle = 'rgba(255,255,255,0.38)';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(sx1 + 6, s.y1 + 6);
            ctx.lineTo(sx2 - 6, s.y2 + 6);
            ctx.stroke();

            if (s.type === 'bounce') {
              const pulse = Math.sin(elapsed * 10) * 2;
              drawRadialGlow(ctx, (sx1 + sx2) / 2, s.y1 - 4, 34, 'rgba(236,72,153,0.42)', 'rgba(236,72,153,0)');
              api.draw.roundRect(ctx, sx1 + 4, s.y1 - 8 + pulse, sx2 - sx1 - 8, 12, 6, '#F472B6', '#FFFFFF', 2);
              api.draw.text(ctx, '▲彈跳▲', (sx1 + sx2) / 2, s.y1 + 22, 15, '#FFFFFF');
            }
            ctx.restore();
          }
        });

        // 繪製發光星星
        stars.forEach(st => {
          if (st.taken) return;
          const sx = st.x - camX;
          if (sx < -30 || sx > api.W + 30) return;
          const sy = sampleTrack(st.x, elapsed, 0).y - 68;
          if (sy < 430) {
            const by = sy + Math.sin(elapsed * 4 + st.x) * 5;
            drawRadialGlow(ctx, sx, by, 26, 'rgba(250,204,21,0.45)', 'rgba(250,204,21,0)');
            api.draw.star(ctx, sx, by, 17, 8, 5, '#FACC15', '#FFFFFF');
          }
        });

        // 繪製黑白方格終點拱門與飄揚彩旗
        const finSX = finishX - camX;
        if (finSX > -80 && finSX < api.W + 100) {
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(finSX - 6, 235, 10, 135);
          ctx.fillRect(finSX + 64, 235, 10, 135);
          for (let r = 0; r < 2; r++) {
            for (let c = 0; c < 6; c++) {
              ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFFFF' : '#0F172A';
              ctx.fillRect(finSX - 4 + c * 13, 235 + r * 13, 13, 13);
            }
          }
          api.draw.text(ctx, 'FINISH', finSX + 34, 220, 18, '#FACC15', 'center', '#0F172A', 4);
        }

        // 飛躍滯空青金光軌
        if (airTrail.length > 1) {
          ctx.save();
          ctx.lineCap = 'round';
          for (let i = 1; i < airTrail.length; i++) {
            const a = airTrail[i - 1];
            const b = airTrail[i];
            const ratio = Math.max(0, b.life / b.maxLife);
            ctx.strokeStyle = ratio > 0.5 ? '#38BDF8' : '#FACC15';
            ctx.globalAlpha = ratio * 0.58;
            ctx.lineWidth = Math.max(2, ratio * 18);
            ctx.beginPath();
            ctx.moveTo(a.x - camX, a.y);
            ctx.lineTo(b.x - camX, b.y);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 排氣管煙圈
        exhaustRings.forEach(e => {
          const sx = e.x - camX;
          const alpha = Math.max(0, e.life / e.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha * 0.65;
          ctx.fillStyle = e.hot ? 'rgba(251,146,60,0.65)' : 'rgba(226,232,240,0.65)';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(sx, e.y, Math.max(0.5, e.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });

        // 輪胎飛濺泥土與火星
        mudSparks.forEach(m => {
          const sx = m.x - camX;
          const alpha = Math.max(0, m.life / m.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = m.color;
          ctx.beginPath();
          ctx.arc(sx, m.y, Math.max(0.5, m.r * (m.spark ? 0.9 : 1)), 0, Math.PI * 2);
          ctx.fill();
          if (m.spark) {
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(sx, m.y);
            ctx.lineTo(sx - m.vx * 0.03, m.y - m.vy * 0.03);
            ctx.stroke();
          }
          ctx.restore();
        });

        // 繪製精緻立體積木風大腳越野車（帶真實壓縮避震彈簧與噴火排氣管）
        const inp = getDriveInput();
        ctx.save();
        ctx.translate(230, cy);
        ctx.rotate(angle);

        // 螺旋避震彈簧支架（隨 suspCompress 伸縮）
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-18, 2 + suspCompress); ctx.lineTo(-30, 18);
        ctx.moveTo(18, 2 + suspCompress); ctx.lineTo(30, 18);
        ctx.stroke();

        // 車體主結構套用避震壓縮位移
        ctx.save();
        ctx.translate(0, suspCompress);

        // 銀色雙排氣管＋猛踩油門小噴焰
        api.draw.roundRect(ctx, -55, -8, 13, 9, 4, '#64748B', '#E2E8F0', 1.8);
        if (inp.right && vx > 110) {
          const flameLen = 12 + Math.sin(elapsed * 45) * 6;
          ctx.fillStyle = '#F97316';
          ctx.beginPath();
          ctx.moveTo(-55, -7);
          ctx.lineTo(-55 - flameLen, -3.5);
          ctx.lineTo(-55, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.moveTo(-55, -5.5);
          ctx.lineTo(-55 - flameLen * 0.6, -3.5);
          ctx.lineTo(-55, -1.5);
          ctx.closePath();
          ctx.fill();
        }

        // 積木雙色高光車體與車頂探照燈
        api.draw.roundRect(ctx, -45, -22, 90, 28, 8, '#2563EB', '#FFFFFF', 3);
        api.draw.roundRect(ctx, -38, -18, 76, 7, 3.5, 'rgba(255,255,255,0.38)');
        api.draw.roundRect(ctx, -25, -43, 50, 24, 8, '#38BDF8', '#FFFFFF', 3);
        api.draw.roundRect(ctx, -6, -49, 14, 7, 3.5, '#FACC15', '#FFFFFF', 2);

        // 車窗內手繪微笑小狗駕駛員
        api.draw.glossyBall(ctx, 2, -30, 10, '#FDBA74', '#FFFFFF');
        api.draw.cuteFace(ctx, 3, -29, 7.8, !wasOnGround ? 'excited' : 'happy');

        // 車頭明亮大燈與保險桿
        api.draw.roundRect(ctx, 39, -16, 9, 12, 4, '#FEF08A', '#FFFFFF', 1.5);
        api.draw.roundRect(ctx, -50, -4, 9, 10, 4, '#94A3B8', '#FFFFFF', 1.5);
        ctx.restore(); // 結束避震壓縮

        // 超大立體齒紋越野輪胎
        [-30, 30].forEach(wx => {
          ctx.save();
          ctx.translate(wx, 18);
          ctx.rotate(wheelSpin);
          api.draw.glossyBall(ctx, 0, 0, 21.5, '#0F172A', '#64748B');
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4;
            ctx.fillStyle = '#334155';
            ctx.beginPath();
            ctx.arc(Math.cos(a) * 19.5, Math.sin(a) * 19.5, 3.8, 0, Math.PI * 2);
            ctx.fill();
          }
          api.draw.glossyBall(ctx, 0, 0, 9.5, '#F97316', '#FFFFFF');
          ctx.restore();
        });
        ctx.restore();

        // 高速飛躍風速線、衝擊波光環與衝線彩帶
        if (Math.abs(vx) > 250 || !wasOnGround) {
          drawSpeedLines(ctx, api.W, api.H, Math.min(1, (Math.abs(vx) - 180) / 180), elapsed, '#FFFFFF');
        }
        rings.forEach(r => {
          const rx = r.world ? (r.x - camX) : r.x;
          drawShockwaveRing(ctx, rx, r.y, r.t / r.dur, r.maxR, r.color, 5.5);
        });
        updateAndDrawConfetti(ctx, confetti, 0, elapsed);

        // 賽道進度條與救援次數、特技連擊提示
        const prog = Math.max(0, Math.min(1, (cx - 130) / (finishX - 130)));
        api.draw.roundRect(ctx, 210, 14, 380, 26, 13, 'rgba(255,255,255,0.92)', '#2563EB', 3);
        api.draw.roundRect(ctx, 214, 18, Math.max(18, 372 * prog), 18, 9, '#3B82F6');
        api.draw.emoji(ctx, '🚙', 214 + 368 * prog, 27, 22);
        api.draw.emoji(ctx, '🏁', 582, 26, 22);

        api.draw.roundRect(ctx, 20, 14, 168, 32, 16, 'rgba(255,255,255,0.92)', '#F59E0B', 2.5);
        api.draw.text(ctx, `🔧 彈簧救援：${rescueLeft} 次`, 104, 30, 15, '#92400E');

        if (stuntCombo >= 1) {
          api.draw.roundRect(ctx, 610, 14, 170, 32, 16, 'rgba(254,240,138,0.94)', '#EA580C', 2.5);
          api.draw.text(ctx, `🔥 特技連擊 x${stuntCombo}`, 695, 30, 15, '#C2410C');
        }

        api.draw.pillButton(ctx, 20, 424, 168, 58, '◀ 減速／壓車尾', '#F59E0B', '#FFFFFF', inp.left);
        api.draw.pillButton(ctx, api.W - 188, 424, 168, 58, '加速／抬車頭 ▶', '#2563EB', '#FFFFFF', inp.right);
      });
    }
  });

  // ===========================================================================
  // 033 快樂深海釣魚王 (Poki 爆款 Tiny Fishing) — 王牌代表作 3A 升級
  // ===========================================================================
  registerGame({
    id: 'g033',
    num: 33,
    title: '快樂深海釣魚王',
    category: 'poki',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: 'Poki 爆款 Tiny Fishing',
    icon: '🎣',
    bgmTrack: 5,
    controlsHint: '點擊畫面拋竿下潛，收線時左右移動滑鼠勾起深海大魚與寶箱！',
    rulesText: '點擊拋竿放下魚鉤下潛，收線時左右移動魚鉤勾起小丑魚、河豚、章魚、黃金鯊魚與海底寶箱，釣滿目標金幣過關！',
    setup(api) {
      const lv = api.level;
      const goalCoins = 120 + lv * 70;
      let totalEarned = 0;
      let wallet = 40; // 可免費升級魚鉤容量與深度的零用金（不扣過關累計金幣！）

      let capLevel = 0;
      let depthLevel = 0;
      const getMaxCatch = () => 4 + Math.floor(lv / 2) + capLevel * 2;
      const getBaseDepth = () => 560 + lv * 75 + depthLevel * 130;

      api.enableDPad('lr');
      safeCleanupIntensity(api);
      safeSetIntensity(0.25);

      const WATER_Y = 118;
      let state = 'IDLE'; // 'IDLE' | 'SINKING' | 'REELING' | 'TALLY'
      let gaugePhase = 0;
      let castTargetDepth = getBaseDepth();
      let hookX = 400;
      let hookY = WATER_Y + 25;
      let camY = 0;
      let caughtList = [];
      let tallyTimer = 0;
      let tallyIndex = 0;
      let bearMood = 'happy'; // 'happy' | 'focus' | 'excited'
      let rodBend = 0;
      let tensionSparkTimer = 0;

      // 次世代海洋互動特效系統
      const waterRipples = []; // 水面擴散波紋
      const splashDrops = [];  // 水花水滴與大魚水柱水珠
      const fishBubbles = [];  // 魚群吐出的互動彩蛋泡泡
      const tensionSparks = []; // 拉線張力火花
      const shockRings = [];   // 稀有大魚與入水光環
      const confetti = [];

      const FISH_TYPES = [
        { name: '小丑魚', emoji: '🐠', coins: 15, minRatio: 0.05, maxRatio: 0.55, spd: 65, size: 34, tint: '#FB923C' },
        { name: '圓河豚', emoji: '🐡', coins: 25, minRatio: 0.20, maxRatio: 0.72, spd: 52, size: 38, tint: '#FDE047' },
        { name: '大章魚', emoji: '🐙', coins: 40, minRatio: 0.38, maxRatio: 0.88, spd: 78, size: 42, tint: '#F472B6' },
        { name: '黃金鯊魚', emoji: '🦈', coins: 95, minRatio: 0.55, maxRatio: 0.98, spd: 125, size: 52, golden: true, tint: '#FACC15' },
        { name: '海底寶箱', emoji: '💎', coins: 120, minRatio: 0.72, maxRatio: 1.00, spd: 28, size: 42, treasure: true, tint: '#38BDF8' }
      ];

      const fishes = [];
      function populateOcean() {
        fishes.length = 0;
        const maxD = getBaseDepth() + 180;
        const totalFish = 34 + lv * 4;
        for (let i = 0; i < totalFish; i++) {
          const depthRatio = (i + Math.random()) / totalFish;
          const candidates = FISH_TYPES.filter(t => depthRatio >= t.minRatio && depthRatio <= t.maxRatio);
          const spec = candidates[Math.floor(Math.random() * candidates.length)] || FISH_TYPES[0];
          fishes.push({
            spec,
            x: 70 + Math.random() * (api.W - 140),
            y: WATER_Y + 90 + depthRatio * (maxD - 120),
            dir: Math.random() < 0.5 ? 1 : -1,
            spd: spec.spd * (0.8 + Math.random() * 0.45),
            bob: Math.random() * Math.PI * 2,
            bubbleCd: 1.2 + Math.random() * 3.8,
            caught: false
          });
        }
      }
      populateOcean();

      function spawnWaterSplash(x, y, power, golden) {
        const count = Math.round(12 + power * 14);
        waterRipples.push({ x, y, r: 10, maxR: 52 + power * 42, t: 0, dur: 0.65, color: golden ? '#FEF08A' : '#FFFFFF' });
        waterRipples.push({ x, y, r: 4, maxR: 34 + power * 28, t: 0, dur: 0.48, color: '#BAE6FD' });
        for (let i = 0; i < count; i++) {
          const ang = -Math.PI * 0.88 + Math.random() * Math.PI * 0.76;
          const spd = (95 + Math.random() * 195) * (0.65 + power * 0.55);
          splashDrops.push({
            x: x + (Math.random() - 0.5) * 24,
            y,
            vx: Math.cos(ang) * spd * 0.65,
            vy: Math.sin(ang) * spd - power * 60,
            r: 3.2 + Math.random() * 4.5,
            color: golden && i % 3 === 0 ? '#FEF08A' : (i % 2 === 0 ? '#E0F2FE' : '#FFFFFF'),
            life: 0.55 + Math.random() * 0.45,
            maxLife: 1.0
          });
        }
      }

      function syncUpgradeHotspots() {
        api.clearHotspots();
        if (state !== 'IDLE') return;
        const capCost = 40 + capLevel * 35;
        const depCost = 40 + depthLevel * 35;
        api.addHotspot('up_cap', 18, 16, 186, 60, `升級魚鉤容量，目前可釣 ${getMaxCatch()} 隻`, () => {
          if (wallet >= capCost) {
            wallet -= capCost;
            capLevel++;
            api.sfx('magic');
            playPentaNote(api, 5, 0.14);
            safeFlash(api, '#BBF7D0', 0.16);
            api.popupText(110, 88, `容量升至 ${getMaxCatch()} 隻！`, '#16A34A');
            api.speak(`魚鉤變大囉！一次可以釣 ${getMaxCatch()} 隻！`);
            syncUpgradeHotspots();
          } else {
            api.sfx('bounce');
            api.speak('再多釣幾條魚就能升級魚鉤囉！');
          }
        }, false);

        api.addHotspot('up_dep', 214, 16, 186, 60, '升級魚線深度，潛入更深海底找寶箱', () => {
          if (wallet >= depCost) {
            wallet -= depCost;
            depthLevel++;
            populateOcean();
            api.sfx('magic');
            playPentaNote(api, 6, 0.14);
            safeFlash(api, '#BAE6FD', 0.16);
            api.popupText(306, 88, '魚線加深成功！', '#0284C7');
            api.speak('魚線變長囉！可以潛到更深的海底找黃金鯊魚和寶箱！');
            syncUpgradeHotspots();
          } else {
            api.sfx('bounce');
            api.speak('再多釣幾條魚就能加深魚線囉！');
          }
        }, false);
      }

      api.setScore(`${totalEarned} 金幣`, `目標 ${goalCoins} 金幣`);
      api.setPrompt('點一下海面拋竿下潛，收線時左右移動滑鼠或手指勾住海底大魚與寶箱！', true);
      syncUpgradeHotspots();

      api.onPointerDown((px, py) => {
        if (state !== 'IDLE') return;
        // 避開左上角升級鈕區域
        if (py < 84 && px < 408) return;
        const power = 0.72 + 0.28 * (1 - Math.abs(Math.sin(gaugePhase)));
        castTargetDepth = WATER_Y + getBaseDepth() * power;
        state = 'SINKING';
        bearMood = 'focus';
        caughtList = [];
        tallyIndex = 0;
        hookX = px;
        hookY = WATER_Y + 20;
        api.clearHotspots();
        api.sfx('splash');
        playPentaNote(api, 2, 0.1);
        safeShake(api, 2.2);
        spawnWaterSplash(px, WATER_Y, 0.9, false);
        api.particles(px, WATER_Y, ['#BAE6FD', '#FFFFFF', '#38BDF8'], 18);
      });

      api.onUpdate((dt, elapsed) => {
        gaugePhase += dt * 3.1;

        // 更新海面波紋、水花水滴、吐泡泡彩蛋、張力火花與衝擊波
        for (let i = waterRipples.length - 1; i >= 0; i--) {
          waterRipples[i].t += dt;
          if (waterRipples[i].t >= waterRipples[i].dur) waterRipples.splice(i, 1);
        }
        for (let i = splashDrops.length - 1; i >= 0; i--) {
          const d = splashDrops[i];
          d.vy += 520 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.life -= dt;
          if (d.life <= 0) splashDrops.splice(i, 1);
        }
        for (let i = fishBubbles.length - 1; i >= 0; i--) {
          const b = fishBubbles[i];
          b.y -= b.vy * dt;
          b.x += Math.sin(elapsed * 4.5 + b.phase) * 14 * dt;
          b.life -= dt;
          // 魚鉤經過吐出的彩蛋泡泡時，啵一聲戳破給 +2 彩蛋驚喜！
          if ((state === 'SINKING' || state === 'REELING') && Math.hypot(b.x - hookX, b.y - hookY) < b.r + 16) {
            totalEarned += 2;
            wallet += 2;
            api.note(79 + (i % 4) * 2, 0.08, 'sine');
            shockRings.push({ x: b.x, y: b.y, t: 0, dur: 0.28, maxR: 22, color: '#E0F2FE', world: true });
            api.popupText(b.x, b.y - camY - 12, '泡泡 +2', '#BAE6FD');
            api.setScore(`${totalEarned} 金幣`, `目標 ${goalCoins} 金幣`);
            fishBubbles.splice(i, 1);
            continue;
          }
          if (b.life <= 0 || b.y < WATER_Y + 4) fishBubbles.splice(i, 1);
        }
        for (let i = tensionSparks.length - 1; i >= 0; i--) {
          const s = tensionSparks[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= dt;
          if (s.life <= 0) tensionSparks.splice(i, 1);
        }
        for (let i = shockRings.length - 1; i >= 0; i--) {
          shockRings[i].t += dt;
          if (shockRings[i].t >= shockRings[i].dur) shockRings.splice(i, 1);
        }
        updateAndDrawConfetti(null, confetti, dt, elapsed);

        // 魚群游動與不定期吐泡泡彩蛋
        fishes.forEach(f => {
          if (f.caught) return;
          f.x += f.dir * f.spd * dt;
          if (f.x < 55) { f.x = 55; f.dir = 1; }
          if (f.x > api.W - 55) { f.x = api.W - 55; f.dir = -1; }
          if (!f.spec.treasure) {
            f.bubbleCd -= dt;
            if (f.bubbleCd <= 0) {
              f.bubbleCd = 2.6 + Math.random() * 4.2;
              if (fishBubbles.length < 24 && Math.abs(f.y - (camY + 250)) < 340) {
                fishBubbles.push({
                  x: f.x + f.dir * (f.spec.size * 0.42),
                  y: f.y - 4,
                  r: 4.5 + Math.random() * 3.8,
                  vy: 38 + Math.random() * 24,
                  phase: Math.random() * Math.PI * 2,
                  life: 3.4
                });
              }
            }
          }
        });

        // 釣竿受力平滑彎曲動畫
        const targetBend = state === 'REELING' ? (0.35 + Math.min(1, caughtList.length * 0.25)) : (state === 'SINKING' ? 0.15 : 0);
        rodBend += (targetBend - rodBend) * Math.min(1, dt * 8);

        if (state === 'IDLE') {
          bearMood = 'happy';
          safeSetIntensity(0.24);
          camY += (0 - camY) * Math.min(1, dt * 8);
          hookX = 425;
          hookY = WATER_Y + 24 + Math.sin(elapsed * 3) * 4;
        } else if (state === 'SINKING' || state === 'REELING') {
          if (api.keys.ArrowLeft || api.keys.KeyA) api.pointer.x = Math.max(45, api.pointer.x - 360 * dt);
          if (api.keys.ArrowRight || api.keys.KeyD) api.pointer.x = Math.min(api.W - 45, api.pointer.x + 360 * dt);
          const targetX = Math.max(48, Math.min(api.W - 48, api.pointer.x));
          hookX += (targetX - hookX) * Math.min(1, dt * 12);

          const hasRare = caughtList.some(item => item.spec.golden || item.spec.treasure);
          safeSetIntensity(0.35 + (state === 'REELING' ? 0.2 : 0) + caughtList.length * 0.08 + (hasRare ? 0.25 : 0));

          if (state === 'SINKING') {
            hookY += 320 * dt;
            if (hookY >= castTargetDepth) {
              state = 'REELING';
              api.sfx('pop');
              shockRings.push({ x: hookX, y: hookY, t: 0, dur: 0.4, maxR: 48, color: '#38BDF8', world: true });
            }
          } else {
            hookY -= 255 * dt;
            // 收線勾著魚時，捲線器與魚鉤迸發拉線張力火花
            if (caughtList.length > 0) {
              tensionSparkTimer -= dt;
              if (tensionSparkTimer <= 0) {
                tensionSparkTimer = hasRare ? 0.05 : 0.1;
                const ang = Math.random() * Math.PI * 2;
                const spd = 55 + Math.random() * 85;
                tensionSparks.push({
                  x: hookX + (Math.random() - 0.5) * 10,
                  y: hookY - 12,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd + 30,
                  r: hasRare ? 3.5 : 2.5,
                  color: hasRare ? '#FACC15' : '#7DD3FC',
                  life: 0.28,
                  maxLife: 0.28
                });
              }
            }
            if (hookY <= WATER_Y + 22) {
              hookY = WATER_Y + 22;
              state = 'TALLY';
              tallyTimer = 0.06;
              tallyIndex = 0;
              bearMood = caughtList.length > 0 ? 'excited' : 'happy';
              // 魚鉤衝出水面瞬間：大魚水柱爆裂＋閃光＋鏡頭震動！
              if (caughtList.length > 0) {
                const bigCatch = hasRare || caughtList.length >= 4;
                spawnWaterSplash(hookX, WATER_Y, bigCatch ? 1.85 : 1.15, hasRare);
                api.sfx('splash');
                if (bigCatch) {
                  safeHitstop(api, 0.042);
                  safeFlash(api, hasRare ? '#FEF08A' : '#E0F2FE', 0.28);
                  safeShake(api, hasRare ? 4.6 : 3.2);
                  shockRings.push({ x: hookX, y: WATER_Y, t: 0, dur: 0.65, maxR: 115, color: hasRare ? '#FACC15' : '#38BDF8', world: true });
                }
              }
            }
          }

          // 碰撞勾魚判定
          if (caughtList.length < getMaxCatch()) {
            for (let i = 0; i < fishes.length; i++) {
              const f = fishes[i];
              if (f.caught) continue;
              if (Math.hypot(f.x - hookX, f.y - hookY) < f.spec.size * 0.68 + 14) {
                f.caught = true;
                caughtList.push(f);
                const isRare = !!(f.spec.golden || f.spec.treasure);
                api.sfx(isRare ? 'star' : 'pop');
                playPentaNote(api, Math.min(9, caughtList.length + (isRare ? 3 : 0)), 0.14, 'triangle');
                shockRings.push({ x: f.x, y: f.y, t: 0, dur: 0.45, maxR: isRare ? 76 : 42, color: isRare ? '#FACC15' : '#7DD3FC', world: true });
                if (isRare) {
                  bearMood = 'excited';
                  safeHitstop(api, 0.036);
                  safeFlash(api, '#FEF08A', 0.24);
                  safeShake(api, 3.8);
                } else {
                  safeShake(api, 1.5);
                }
                api.particles(f.x, f.y - camY, isRare ? ['#FACC15', '#FEF08A', '#FFFFFF'] : ['#38BDF8', '#E0F2FE'], isRare ? 22 : 12);
                api.popupText(hookX, hookY - camY - 22, `${f.spec.emoji} +${f.spec.coins}`, isRare ? '#FACC15' : '#FEF08A');
                if (caughtList.length >= getMaxCatch() && state === 'SINKING') {
                  state = 'REELING';
                }
                break;
              }
            }
          }

          const desiredCam = Math.max(0, hookY - 260);
          camY += (desiredCam - camY) * Math.min(1, dt * 10);
        } else if (state === 'TALLY') {
          camY += (0 - camY) * Math.min(1, dt * 10);
          tallyTimer -= dt;
          if (tallyTimer <= 0) {
            if (caughtList.length > 0) {
              const item = caughtList.shift();
              tallyIndex++;
              totalEarned += item.spec.coins;
              wallet += item.spec.coins;
              const isRare = !!(item.spec.golden || item.spec.treasure);
              api.sfx(isRare ? 'magic' : 'coin');
              playPentaNote(api, Math.min(10, tallyIndex + (isRare ? 2 : 0)), isRare ? 0.2 : 0.12, 'triangle');
              const popX = 330 + Math.random() * 160;
              api.particles(popX, 95, isRare ? ['#FACC15', '#FB7185', '#38BDF8', '#FFFFFF'] : ['#FACC15', '#FEF08A'], isRare ? 28 : 16);
              api.popupText(popX, 82, `${item.spec.emoji} +${item.spec.coins} 金幣！`, isRare ? '#EA580C' : '#F59E0B');
              if (isRare) {
                safeFlash(api, '#FEF08A', 0.24);
                safeShake(api, 3.5);
                spawnConfettiBurst(confetti, popX, 95, 22);
                api.speak(`哇！釣到${item.spec.name}，加 ${item.spec.coins} 金幣！`);
              }
              api.setScore(`${totalEarned} 金幣`, `目標 ${goalCoins} 金幣`);
              tallyTimer = isRare ? 0.3 : 0.22;
            } else {
              if (totalEarned >= goalCoins) {
                spawnConfettiBurst(confetti, 400, 120, 42);
                safeFlash(api, '#FEF08A', 0.28);
                api.winLevel(3, totalEarned, `太厲害了！總共釣到 ${totalEarned} 枚金幣，成為深海釣魚王！`);
                return;
              }
              if (fishes.filter(f => !f.caught).length < 18) populateOcean();
              state = 'IDLE';
              syncUpgradeHotspots();
            }
          }
        }
      });

      function drawSilverHook(ctx, hx, hy, scale) {
        ctx.save();
        ctx.translate(hx, hy);
        ctx.scale(scale || 1, scale || 1);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(0, 5);
        ctx.arc(-7.5, 5, 7.5, 0, Math.PI, false);
        ctx.lineTo(-15, 1);
        ctx.stroke();

        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(0, 5);
        ctx.arc(-7.5, 5, 7.5, 0, Math.PI, false);
        ctx.lineTo(-15, 1);
        ctx.lineTo(-11.5, 3.5);
        ctx.stroke();

        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -15, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        // 天空、暖陽與深海漸層背景
        const skyH = Math.max(0, WATER_Y - camY);
        if (skyH > 0) {
          const skyGrad = ctx.createLinearGradient(0, 0, 0, Math.max(10, skyH));
          skyGrad.addColorStop(0, '#60A5FA');
          skyGrad.addColorStop(1, '#E0F2FE');
          ctx.fillStyle = skyGrad;
          ctx.fillRect(-60, 0, api.W + 120, skyH);
          drawRadialGlow(ctx, 720, 48 - camY * 0.2, 68, 'rgba(254,240,138,0.65)', 'rgba(254,240,138,0)');
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(720, 48 - camY * 0.2, 22, 0, Math.PI * 2);
          ctx.fill();
          api.draw.cloud(ctx, ((elapsed * 16) % 920) - 80, 42 - camY * 0.3, 0.8);
          api.draw.cloud(ctx, ((elapsed * 10 + 420) % 920) - 80, 62 - camY * 0.25, 0.58);
        }

        const seaGrad = ctx.createLinearGradient(0, WATER_Y - camY, 0, WATER_Y - camY + 1300);
        seaGrad.addColorStop(0, '#38BDF8');
        seaGrad.addColorStop(0.38, '#0284C7');
        seaGrad.addColorStop(0.76, '#0C4A6E');
        seaGrad.addColorStop(1, '#0F172A');
        ctx.fillStyle = seaGrad;
        ctx.fillRect(-60, skyH, api.W + 120, api.H - skyH);

        // 水下動態體積陽光束（隨深度自然柔和淡出）
        const rayAlpha = Math.max(0, 0.14 * (1 - camY / 680));
        if (rayAlpha > 0.01) {
          ctx.save();
          ctx.fillStyle = `rgba(224,242,254,${rayAlpha.toFixed(3)})`;
          for (let i = 0; i < 5; i++) {
            const rx = 50 + i * 180 + Math.sin(elapsed * 0.85 + i * 1.4) * 26;
            const topY = Math.max(0, WATER_Y - camY);
            ctx.beginPath();
            ctx.moveTo(rx, topY);
            ctx.lineTo(rx + 48, topY);
            ctx.lineTo(rx + 128, api.H);
            ctx.lineTo(rx - 22, api.H);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // 深海閃爍浮游微光粒子
        for (let i = 0; i < 16; i++) {
          const mx = ((i * 137 + Math.sin(elapsed * 0.9 + i) * 32) % 860) - 30;
          const my = ((i * 193 - camY * 0.7 + elapsed * 12) % api.H + api.H) % api.H;
          if (my > skyH + 14) {
            const ma = 0.2 + 0.45 * Math.abs(Math.sin(elapsed * 2.2 + i));
            ctx.fillStyle = camY > 360 ? `rgba(125,211,252,${ma.toFixed(2)})` : `rgba(255,255,255,${(ma * 0.65).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(mx, my, 1.8 + (i % 3) * 0.7, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 海面動態雙層波浪與陽光閃爍波光
        const surfY = WATER_Y - camY;
        if (surfY > -30 && surfY < api.H + 30) {
          ctx.save();
          ctx.fillStyle = 'rgba(186, 230, 253, 0.32)';
          ctx.beginPath();
          ctx.moveTo(-60, surfY + 18);
          for (let wx = -60; wx <= api.W + 60; wx += 20) {
            ctx.lineTo(wx, surfY + Math.sin(elapsed * 2.6 + wx * 0.032) * 4.5);
          }
          ctx.lineTo(api.W + 60, surfY + 18);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          for (let wx = -60; wx <= api.W + 60; wx += 18) {
            const wy = surfY + Math.sin(elapsed * 3.1 + wx * 0.04) * 3.5;
            if (wx === -60) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
          ctx.stroke();

          // 閃爍海面陽光高光點
          for (let i = 0; i < 8; i++) {
            const gx = ((i * 115 + elapsed * 24) % 860) - 30;
            const gy = surfY + 8 + (i % 3) * 7;
            const ga = 0.25 + 0.6 * Math.abs(Math.sin(elapsed * 4.5 + i * 1.9));
            ctx.fillStyle = `rgba(255,255,255,${ga.toFixed(2)})`;
            ctx.fillRect(gx, gy, 18 + (i % 3) * 8, 2.5);
          }
          ctx.restore();
        }

        // 右側深度尺標
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        for (let d = 100; d <= 1600; d += 100) {
          const sy = WATER_Y + d - camY;
          if (sy > skyH + 10 && sy < api.H - 10) {
            ctx.fillRect(api.W - 44, sy, 14, 2);
            api.draw.text(ctx, `${Math.round(d / 10)}m`, api.W - 22, sy, 13, 'rgba(255,255,255,0.75)');
          }
        }

        // 海面精緻原木小船（隨波搖晃＋釣竿受力弧度＋草帽釣魚小熊動態神態）
        const boatY = WATER_Y - 10 - camY + Math.sin(elapsed * 2.5) * 3.5;
        const boatTilt = Math.cos(elapsed * 2.5) * 0.055 + (state === 'REELING' ? Math.sin(elapsed * 18) * 0.015 * Math.min(1, caughtList.length * 0.3) : 0);
        let rodTipX = 452;
        let rodTipY = WATER_Y - 58 - camY;
        if (camY < 190) {
          ctx.save();
          ctx.translate(402, boatY);
          ctx.rotate(boatTilt);

          // 手繪圓耳棕色釣魚小熊
          api.draw.glossyBall(ctx, -11, -35, 6.5, '#92400E', '#FFFFFF');
          api.draw.glossyBall(ctx, 11, -35, 6.5, '#92400E', '#FFFFFF');
          api.draw.glossyBall(ctx, 0, -23, 17, '#B45309', '#FFFFFF');
          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath();
          ctx.ellipse(0, -19, 7.5, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();
          api.draw.cuteFace(ctx, 0, -23, 13, bearMood === 'excited' ? 'excited' : 'happy');
          // 黃色紅帶小草帽
          api.draw.roundRect(ctx, -18, -40, 36, 6, 3, '#FACC15', '#CA8A04', 1.8);
          api.draw.roundRect(ctx, -11, -48, 22, 10, 5, '#FDE047', '#CA8A04', 1.8);
          api.draw.roundRect(ctx, -11, -42, 22, 3, 1.5, '#EF4444');

          // 立體木船船身與救生圈
          ctx.beginPath();
          ctx.moveTo(-58, -8);
          ctx.lineTo(58, -8);
          ctx.lineTo(44, 16);
          ctx.lineTo(-44, 16);
          ctx.closePath();
          ctx.fillStyle = '#D97706';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
          api.draw.roundRect(ctx, -56, -8, 112, 7, 3.5, '#F59E0B');

          api.draw.glossyBall(ctx, -22, 5, 8.5, '#EF4444', '#FFFFFF');
          api.draw.glossyBall(ctx, -22, 5, 3.5, '#38BDF8');

          // 船底白色海浪漣漪
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-54, 16);
          ctx.quadraticCurveTo(-26, 20 + Math.sin(elapsed * 5) * 2, 0, 16);
          ctx.quadraticCurveTo(26, 12 - Math.sin(elapsed * 5) * 2, 54, 16);
          ctx.stroke();

          // 彈性受力弧形釣竿與發光捲線器
          const tipLocalX = 50 + rodBend * 8;
          const tipLocalY = -48 + rodBend * 22;
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 4.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(14, -16);
          ctx.quadraticCurveTo(34 + rodBend * 6, -42 + rodBend * 4, tipLocalX, tipLocalY);
          ctx.stroke();
          api.draw.glossyBall(ctx, 22, -22, 4.8, '#FACC15', '#FFFFFF');
          ctx.restore();

          const cosB = Math.cos(boatTilt);
          const sinB = Math.sin(boatTilt);
          rodTipX = 402 + tipLocalX * cosB - tipLocalY * sinB;
          rodTipY = boatY + tipLocalX * sinB + tipLocalY * cosB;
        }

        // 水面擴散波紋
        waterRipples.forEach(rp => {
          const p = Math.min(1, rp.t / rp.dur);
          const rx = Math.max(2, rp.r + (rp.maxR - rp.r) * p);
          const ry = Math.max(1, rx * 0.24);
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p) * 0.85;
          ctx.strokeStyle = rp.color;
          ctx.lineWidth = Math.max(1, 3.5 * (1 - p));
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y - camY, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 魚群吐出的互動晶瑩氣泡
        fishBubbles.forEach(b => {
          const sy = b.y - camY;
          if (sy < -20 || sy > api.H + 20) return;
          const br = Math.max(1, b.r);
          ctx.save();
          ctx.strokeStyle = 'rgba(224,242,254,0.88)';
          ctx.fillStyle = 'rgba(186,230,253,0.28)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(b.x, sy, br, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath();
          ctx.arc(b.x - br * 0.3, sy - br * 0.3, Math.max(0.6, br * 0.28), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 繪製生動擺尾海底魚群、黃金鯊魚發光光環與深海寶箱光束
        fishes.forEach(f => {
          if (f.caught) return;
          const sy = f.y - camY + Math.sin(elapsed * 3.2 + f.bob) * 4.5;
          if (sy < -55 || sy > api.H + 55) return;
          ctx.save();
          ctx.translate(f.x, sy);

          if (f.spec.golden || f.spec.treasure) {
            const pulse = 1 + Math.sin(elapsed * 5 + f.bob) * 0.14;
            const haloCol = f.spec.golden ? 'rgba(250,204,21,0.48)' : 'rgba(56,189,248,0.48)';
            drawRadialGlow(ctx, 0, 0, 38 * pulse, haloCol, 'rgba(250,204,21,0)');
            // 旋轉神聖金色虛線光環與閃耀小星芒
            ctx.save();
            ctx.rotate(elapsed * (f.spec.golden ? 1.8 : -1.4));
            ctx.strokeStyle = f.spec.golden ? 'rgba(254,240,138,0.85)' : 'rgba(186,230,253,0.85)';
            ctx.lineWidth = 2.4;
            ctx.setLineDash([7, 6]);
            ctx.beginPath();
            ctx.arc(0, 0, 29, 0, Math.PI * 2);
            ctx.stroke();
            api.draw.star(ctx, 29, 0, 6.5, 2.8, 4, '#FFFFFF', '#FACC15');
            api.draw.star(ctx, -29, 0, 5.5, 2.4, 4, '#FEF08A');
            ctx.restore();
          }

          // 生動游動擺尾動畫（動態水波尾跡＋伸縮擺尾）
          if (!f.spec.treasure) {
            const swimFreq = 5 + f.spd * 0.045;
            const tailWag = Math.sin(elapsed * swimFreq + f.bob);
            // 游動尾波
            ctx.strokeStyle = f.spec.golden ? 'rgba(254,240,138,0.45)' : 'rgba(186,230,253,0.32)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-f.dir * (f.spec.size * 0.45), tailWag * 3);
            ctx.quadraticCurveTo(-f.dir * (f.spec.size * 0.78), -tailWag * 5, -f.dir * (f.spec.size * 1.05), tailWag * 2);
            ctx.stroke();
            ctx.rotate(tailWag * 0.09);
            ctx.scale(f.dir > 0 ? -(1 + tailWag * 0.06) : (1 + tailWag * 0.06), 1 - tailWag * 0.05);
          } else {
            ctx.rotate(Math.sin(elapsed * 2.5 + f.bob) * 0.08);
          }

          api.draw.emoji(ctx, f.spec.emoji, 0, 0, f.spec.size);
          ctx.restore();
        });

        // 繪製緊繃震動魚線與手繪銀色金屬魚鉤
        const hookSY = hookY - camY;
        const hasCatch = caughtList.length > 0 && state === 'REELING';
        const lineJiggle = hasCatch ? Math.sin(elapsed * 42) * Math.min(3.5, caughtList.length * 0.9) : 0;

        ctx.save();
        if (hasCatch) {
          ctx.strokeStyle = 'rgba(250,204,21,0.45)';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(rodTipX, Math.max(-20, rodTipY));
          ctx.quadraticCurveTo((rodTipX + hookX) * 0.5 + lineJiggle, (Math.max(-20, rodTipY) + hookSY) * 0.5, hookX, hookSY - 14);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(rodTipX, Math.max(-20, rodTipY));
        ctx.quadraticCurveTo((rodTipX + hookX) * 0.5 + lineJiggle, (Math.max(-20, rodTipY) + hookSY) * 0.5, hookX, hookSY - 14);
        ctx.stroke();
        ctx.restore();

        drawSilverHook(ctx, hookX, hookSY, 1.08);

        // 拉線張力火花
        tensionSparks.forEach(s => {
          const alpha = Math.max(0, s.life / s.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y - camY, Math.max(0.5, s.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 掛在魚鉤上的漁獲串（魚兒活潑微擺）
        caughtList.forEach((f, idx) => {
          const wiggle = Math.sin(elapsed * 14 + idx * 1.3) * 0.22;
          api.draw.emoji(ctx, f.spec.emoji, hookX + ((idx % 2) * 14 - 7), hookSY + 22 + idx * 14, 30, wiggle);
        });

        // 飛濺水花水滴與大魚水柱
        splashDrops.forEach(d => {
          const alpha = Math.max(0, d.life / d.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha * 0.9;
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(d.x, d.y - camY, Math.max(0.5, d.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 衝擊波光環與慶祝彩帶
        shockRings.forEach(r => {
          drawShockwaveRing(ctx, r.x, r.world ? (r.y - camY) : r.y, r.t / r.dur, r.maxR, r.color, 5);
        });
        updateAndDrawConfetti(ctx, confetti, 0, elapsed);

        if (state !== 'IDLE') {
          api.draw.roundRect(ctx, hookX - 44, hookSY - 42, 88, 22, 11, 'rgba(15,23,42,0.78)');
          api.draw.text(ctx, `已勾 ${caughtList.length}/${getMaxCatch()}`, hookX, hookSY - 31, 14, '#FACC15');
        }

        // 待命介面：手繪銀鉤升級鈕（零缺字！）與拋竿力量條
        if (state === 'IDLE') {
          const capCost = 40 + capLevel * 35;
          const depCost = 40 + depthLevel * 35;
          api.draw.roundRect(ctx, 18, 16, 186, 60, 18, wallet >= capCost ? '#22C55E' : '#94A3B8', '#FFFFFF', 3);
          drawSilverHook(ctx, 42, 43, 0.78);
          api.draw.text(ctx, `魚鉤上限 ${getMaxCatch()} 隻`, 122, 35, 16, '#FFFFFF');
          api.draw.text(ctx, `升級 (${capCost}幣)`, 122, 57, 14, '#FEF08A');

          api.draw.roundRect(ctx, 214, 16, 186, 60, 18, wallet >= depCost ? '#0284C7' : '#94A3B8', '#FFFFFF', 3);
          api.draw.text(ctx, `⚓ 深度 ${Math.round(getBaseDepth() / 10)}m`, 307, 35, 16, '#FFFFFF');
          api.draw.text(ctx, `升級 (${depCost}幣)`, 307, 57, 14, '#FEF08A');

          api.draw.roundRect(ctx, 260, 415, 280, 32, 16, '#FFFFFF', '#0284C7', 4);
          const grad = ctx.createLinearGradient(266, 0, 534, 0);
          grad.addColorStop(0, '#FACC15');
          grad.addColorStop(0.5, '#22C55E');
          grad.addColorStop(1, '#FACC15');
          api.draw.roundRect(ctx, 266, 421, 268, 20, 10, grad);
          const needleX = 400 + Math.sin(gaugePhase) * 124;
          api.draw.roundRect(ctx, needleX - 5, 410, 10, 42, 5, '#EF4444', '#FFFFFF', 2);
          api.draw.text(ctx, '👆 點擊海面拋竿下潛！', 400, 388, 24, '#FFFFFF', 'center', '#0369A1', 5);
        }
      });
    }
  });

  // ===========================================================================
  // 034 蜘蛛人擺盪飛躍 (Poki 爆款 Stickman Hook)
  // ===========================================================================
  registerGame({
    id: 'g034',
    num: 34,
    title: '蜘蛛人擺盪飛躍',
    category: 'poki',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'Poki 爆款 Stickman Hook',
    icon: '🕸️',
    bgmTrack: 3,
    controlsHint: '按住滑鼠左鍵或空白鍵自動吐絲勾住掛鉤擺盪，放開飛出衝過終點線！',
    rulesText: '按住滑鼠或空白鍵勾住最近的空中圓形掛鉤物理擺盪，放開飛出拋物線並踩彈簧球一路盪過紅白終點線！',
    setup(api) {
      const lv = api.level;
      const finishX = 1550 + lv * 260;
      safeCleanupIntensity(api);
      safeSetIntensity(0.32);

      // 空中圓形掛鉤與下方彈簧球配置
      const anchors = [];
      const bumpers = [
        { x: 130, y: 415, r: 34, pulse: 0 } // 起點安全彈簧墊
      ];
      const stars = [];

      let ax = 280;
      let idx = 0;
      while (ax < finishX - 90) {
        const ay = 105 + ((idx * 53 + lv * 29) % 105);
        anchors.push({ x: ax, y: ay });
        if (idx % 2 === 1) {
          bumpers.push({ x: ax + 90, y: 395 - (idx % 3) * 28, r: 28, pulse: 0 });
        }
        stars.push({ x: ax + 85, y: ay + 95, taken: false });
        ax += 190 + Math.min(45, lv * 4);
        idx++;
      }

      // 預生成高空都市天際線摩天大樓資料（雙層視差）
      const farBuildings = [];
      const nearBuildings = [];
      for (let bx = -120; bx < 1400; bx += 78) {
        farBuildings.push({
          x: bx,
          w: 58 + (Math.abs(bx * 13) % 28),
          h: 120 + (Math.abs(bx * 37) % 145),
          seed: Math.abs(bx)
        });
      }
      for (let bx = -120; bx < 1600; bx += 108) {
        nearBuildings.push({
          x: bx,
          w: 76 + (Math.abs(bx * 17) % 34),
          h: 95 + (Math.abs(bx * 43) % 135),
          beacon: (Math.abs(bx) % 3) === 0,
          seed: Math.abs(bx) + 9
        });
      }

      let px = 130;
      let py = 270;
      let vx = 0;
      let vy = 0;
      let rot = 0;
      let activeAnchor = null;
      let ropeLen = 150;
      let grappleAge = 0; // 用於發射瞬間彈性張力波
      let holding = false;
      let score = 0;
      let starStreak = 0;
      const trail = [];
      const rings = [];
      const webSparks = [];
      const confetti = [];

      api.setScore(0, '飛躍終點線');
      api.setPrompt('按住滑鼠左鍵或空白鍵吐出蜘蛛絲擺盪，盪到高處放開就能飛超遠喔！', true);

      function findBestAnchor() {
        let best = null;
        let bestScore = Infinity;
        anchors.forEach(a => {
          const d = Math.hypot(a.x - px, a.y - py);
          if (d < 360 && a.x >= px - 95) {
            const weight = d - (a.x > px ? 35 : 0);
            if (weight < bestScore) {
              bestScore = weight;
              best = a;
            }
          }
        });
        return best;
      }

      function attachToAnchor(target) {
        activeAnchor = target;
        ropeLen = Math.max(75, Math.min(225, Math.hypot(px - target.x, py - target.y)));
        grappleAge = 0;
        api.sfx('pop');
        playPentaNote(api, 3, 0.08, 'sine');
        rings.push({ x: target.x, y: target.y, t: 0, dur: 0.36, maxR: 52, color: '#38BDF8', world: true });
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          webSparks.push({
            x: target.x, y: target.y,
            vx: Math.cos(a) * 95, vy: Math.sin(a) * 95,
            r: 3, color: k % 2 === 0 ? '#FEF08A' : '#38BDF8',
            life: 0.28, maxLife: 0.28
          });
        }
      }

      function startGrapple() {
        if (holding) return;
        holding = true;
        const target = findBestAnchor();
        if (target) attachToAnchor(target);
      }

      function releaseGrapple() {
        holding = false;
        if (activeAnchor) {
          const speed = Math.hypot(vx, vy);
          if (vx > 80 && vy < 40) {
            vx *= 1.08;
            vy -= 35;
            // 高速帥氣飛躍時觸發星爆光環與頓幀！
            if (speed > 320) {
              safeHitstop(api, 0.028);
              safeFlash(api, '#BAE6FD', 0.16);
              safeShake(api, 2.6);
              rings.push({ x: px, y: py, t: 0, dur: 0.42, maxR: 72, color: '#FACC15', world: true });
              api.particles(220, py, ['#38BDF8', '#FACC15', '#FFFFFF'], 14);
              api.popupText(220, py - 28, '⚡ 超級飛躍！', '#38BDF8');
            }
          }
          activeAnchor = null;
          api.sfx('jump');
        }
      }

      api.onPointerDown(() => startGrapple());
      api.onPointerUp(() => releaseGrapple());
      api.onKeyDown((k) => {
        if (k === ' ' || k === 'Space' || k === 'ArrowUp') startGrapple();
      });
      api.onKeyUp((k) => {
        if (k === ' ' || k === 'Space' || k === 'ArrowUp') releaseGrapple();
      });

      api.onUpdate((dt, elapsed) => {
        if (holding && !activeAnchor) {
          const t = findBestAnchor();
          if (t) attachToAnchor(t);
        }

        vy += 690 * dt;

        if (activeAnchor) {
          grappleAge += dt;
          ropeLen = Math.max(78, ropeLen - 28 * dt);
          px += vx * dt;
          py += vy * dt;

          const dx = px - activeAnchor.x;
          const dy = py - activeAnchor.y;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist > ropeLen) {
            const nx = dx / dist;
            const ny = dy / dist;
            px = activeAnchor.x + nx * ropeLen;
            py = activeAnchor.y + ny * ropeLen;

            const radialVel = vx * nx + vy * ny;
            if (radialVel > 0) {
              vx -= radialVel * nx;
              vy -= radialVel * ny;
            }
            const tx = ny;
            const ty = -nx;
            if (py > activeAnchor.y - 20) {
              const sign = (vx * tx + vy * ty) >= -35 ? 1 : -1;
              vx += tx * sign * 240 * dt;
              vy += ty * sign * 240 * dt;
            }
          }
          rot = Math.atan2(py - activeAnchor.y, px - activeAnchor.x) - Math.PI / 2;
        } else {
          px += vx * dt;
          py += vy * dt;
          rot += 7.5 * dt;
        }

        const curSpeed = Math.hypot(vx, vy);
        safeSetIntensity(0.28 + Math.min(0.68, curSpeed / 540 * 0.68));

        // 碰撞彈簧球
        bumpers.forEach(b => {
          if (b.pulse > 0) b.pulse = Math.max(0, b.pulse - dt * 4);
          const dx = px - b.x;
          const dy = py - b.y;
          const d = Math.hypot(dx, dy);
          if (d < b.r + 20 && d > 0.01) {
            const nx = dx / d;
            const ny = dy / d;
            px = b.x + nx * (b.r + 21);
            py = b.y + ny * (b.r + 21);
            vx = nx * 240 + (b.x < 160 ? 55 : 130);
            vy = Math.min(-380, ny * 420);
            b.pulse = 1;
            api.sfx('bounce');
            playPentaNote(api, 4, 0.12);
            safeShake(api, 3.2);
            rings.push({ x: b.x, y: b.y, t: 0, dur: 0.42, maxR: 72, color: '#EC4899', world: true });
            api.particles(b.x - (px - 220), b.y, ['#EC4899', '#FEF08A', '#FFFFFF'], 16);
          }
        });

        // 吃空中星星（星爆光環＋升調五聲音階）
        stars.forEach(st => {
          if (st.taken) return;
          if (Math.hypot(px - st.x, py - st.y) < 42) {
            st.taken = true;
            starStreak++;
            const pts = 20 + (starStreak >= 2 ? 10 : 0);
            score += pts;
            api.sfx('star');
            playPentaNote(api, Math.min(10, 2 + starStreak), 0.13, 'triangle');
            safeHitstop(api, 0.025);
            safeFlash(api, '#FEF08A', 0.16);
            rings.push({ x: st.x, y: st.y, t: 0, dur: 0.45, maxR: 62, color: '#FACC15', world: true });
            api.particles(st.x - (px - 220), st.y, ['#FACC15', '#FFFFFF', '#38BDF8'], 16);
            api.popupText(st.x - (px - 220), st.y - 18, `⭐ +${pts}`, '#FACC15');
            api.setScore(score, '飛躍終點線');
          }
        });

        trail.push({ x: px, y: py, life: 0.36, maxLife: 0.36, fast: curSpeed > 330 });
        for (let i = trail.length - 1; i >= 0; i--) {
          trail[i].life -= dt;
          if (trail[i].life <= 0) trail.splice(i, 1);
        }
        for (let i = rings.length - 1; i >= 0; i--) {
          rings[i].t += dt;
          if (rings[i].t >= rings[i].dur) rings.splice(i, 1);
        }
        for (let i = webSparks.length - 1; i >= 0; i--) {
          const s = webSparks[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= dt;
          if (s.life <= 0) webSparks.splice(i, 1);
        }
        updateAndDrawConfetti(null, confetti, dt, elapsed);

        if (py > api.H + 85) {
          api.loseLevel('哎呀掉下高空囉！按住吐絲盪到右上方高處再放開，就能飛超遠！');
          return;
        }

        if (px >= finishX) {
          safeHitstop(api, 0.045);
          safeFlash(api, '#FEF08A', 0.3);
          safeShake(api, 4.2);
          playPentaNote(api, 5, 0.12);
          playPentaNote(api, 7, 0.16);
          playPentaNote(api, 10, 0.24);
          spawnConfettiBurst(confetti, 220, py, 40);
          api.winLevel(3, score + 160 + lv * 25, '太帥了！小蜘蛛英雄完美擺盪飛躍終點線！');
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'space', elapsed);
        const camX = px - 220;
        const nextCandidate = !activeAnchor ? findBestAnchor() : null;

        // 高空飄雲與遠中近都市天際線燈火
        for (let c = 0; c < 4; c++) {
          const cx = (((c * 310 - camX * 0.08 + elapsed * 7) % 1080) + 1080) % 1080 - 110;
          ctx.save();
          ctx.globalAlpha = 0.18;
          api.draw.cloud(ctx, cx, 68 + (c % 2) * 44, 0.78);
          ctx.restore();
        }

        // 遠景摩天大樓剪影
        const farWrap = 1400;
        farBuildings.forEach(b => {
          const sx = (((b.x - camX * 0.15) % farWrap) + farWrap) % farWrap - 140;
          if (sx < -100 || sx > api.W + 100) return;
          const topY = api.H - b.h;
          ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
          ctx.fillRect(sx, topY, b.w, b.h);
          ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
          for (let wy = topY + 12; wy < api.H - 16; wy += 18) {
            for (let wx = sx + 8; wx < sx + b.w - 10; wx += 14) {
              if (((b.seed + wx + wy) % 5) !== 0) {
                ctx.fillRect(wx, wy, 6, 8);
              }
            }
          }
        });

        // 近景霓虹高樓與屋頂航空紅燈
        const nearWrap = 1600;
        nearBuildings.forEach(b => {
          const sx = (((b.x - camX * 0.32) % nearWrap) + nearWrap) % nearWrap - 140;
          if (sx < -120 || sx > api.W + 120) return;
          const topY = api.H - b.h;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fillRect(sx, topY, b.w, b.h);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
          ctx.fillRect(sx, topY, b.w, 3);
          for (let wy = topY + 14; wy < api.H - 12; wy += 18) {
            for (let wx = sx + 10; wx < sx + b.w - 12; wx += 16) {
              const lit = ((b.seed * 3 + wx * 7 + wy) % 4) !== 0;
              if (lit) {
                ctx.fillStyle = ((wx + wy) % 3 === 0) ? 'rgba(56,189,248,0.45)' : 'rgba(250,204,21,0.48)';
                ctx.fillRect(wx, wy, 7, 9);
              }
            }
          }
          if (b.beacon) {
            const blink = 0.35 + 0.65 * Math.abs(Math.sin(elapsed * 3.5 + b.seed));
            ctx.fillStyle = `rgba(239,68,68,${blink.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(sx + b.w * 0.5, topY - 4, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
        });

        // 繪製發光彈簧球
        bumpers.forEach(b => {
          const sx = b.x - camX;
          if (sx < -60 || sx > api.W + 60) return;
          const r = Math.max(4, b.r + b.pulse * 8);
          drawRadialGlow(ctx, sx, b.y, r + 16, 'rgba(236,72,153,0.36)', 'rgba(236,72,153,0)');
          api.draw.glossyBall(ctx, sx, b.y, r, '#EC4899', '#FFFFFF');
          api.draw.star(ctx, sx, b.y, r * 0.52, r * 0.25, 5, '#FEF08A');
        });

        // 繪製閃亮高分星星
        stars.forEach(st => {
          if (st.taken) return;
          const sx = st.x - camX;
          if (sx < -40 || sx > api.W + 40) return;
          const bobY = st.y + Math.sin(elapsed * 4.5 + st.x * 0.02) * 5;
          drawRadialGlow(ctx, sx, bobY, 26, 'rgba(250,204,21,0.48)', 'rgba(250,204,21,0)');
          api.draw.star(ctx, sx, bobY, 15.5, 7.2, 5, '#FACC15', '#FFFFFF');
        });

        // 繪製空中掛鉤環
        anchors.forEach(a => {
          const sx = a.x - camX;
          if (sx < -60 || sx > api.W + 60) return;
          const isHooked = activeAnchor === a;
          const isAimed = nextCandidate === a;
          if (isAimed || isHooked) {
            drawRadialGlow(ctx, sx, a.y, isHooked ? 40 : 32, isHooked ? 'rgba(56,189,248,0.45)' : 'rgba(250,204,21,0.35)', 'rgba(56,189,248,0)');
            ctx.save();
            ctx.strokeStyle = isHooked ? '#38BDF8' : 'rgba(250,204,21,0.82)';
            ctx.lineWidth = 3;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.arc(sx, a.y, Math.max(8, 28 + Math.sin(elapsed * 8) * 3), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          api.draw.glossyBall(ctx, sx, a.y, 16, isHooked ? '#38BDF8' : '#F8FAFC', '#0F172A');
          api.draw.glossyBall(ctx, sx, a.y, 7, isHooked ? '#FACC15' : '#64748B');
        });

        // 繪製紅白格紋終點線與光芒
        const finSX = finishX - camX;
        if (finSX > -40 && finSX < api.W + 60) {
          for (let y = 0; y < api.H; y += 25) {
            ctx.fillStyle = (Math.floor(y / 25) % 2 === 0) ? '#EF4444' : '#FFFFFF';
            ctx.fillRect(finSX, y, 22, 25);
          }
          api.draw.text(ctx, '🏁 終點線', finSX - 48, 65, 22, '#FACC15', 'center', '#0F172A', 4);
        }

        // 繪製發射瞬間彈性張力發光蛛絲與流光脈衝
        if (activeAnchor) {
          const axScreen = activeAnchor.x - camX;
          const ayScreen = activeAnchor.y;
          const speedRatio = Math.min(1, Math.hypot(vx, vy) / 480);
          const whipAmp = grappleAge < 0.25 ? (1 - grappleAge / 0.25) * 14 : 0;

          ctx.save();
          // 外層青金發光張力線
          ctx.strokeStyle = speedRatio > 0.65 ? 'rgba(250,204,21,0.62)' : 'rgba(56,189,248,0.58)';
          ctx.lineWidth = 8 + speedRatio * 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          const steps = 12;
          const dx = axScreen - 220;
          const dy = ayScreen - py;
          const len = Math.hypot(dx, dy) || 1;
          const perpX = -dy / len;
          const perpY = dx / len;
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const wave = Math.sin(t * Math.PI * 3 - grappleAge * 45) * Math.sin(t * Math.PI) * whipAmp;
            const wx = 220 + dx * t + perpX * wave;
            const wy = py + dy * t + perpY * wave;
            if (i === 0) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
          ctx.stroke();

          // 內層純白高能蛛絲芯
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3.2;
          ctx.stroke();

          // 沿著蛛絲流向掛鉤的能量流光球
          const pulseT = (elapsed * 4.2) % 1;
          const ptx = 220 + dx * pulseT;
          const pty = py + dy * pulseT;
          drawRadialGlow(ctx, ptx, pty, 12, 'rgba(254,240,138,0.9)', 'rgba(56,189,248,0)');
          api.draw.star(ctx, axScreen, ayScreen, 12, 5.5, 5, '#FEF08A', '#0284C7');
          ctx.restore();
        }

        // 掛鉤張力火花
        webSparks.forEach(s => {
          const alpha = Math.max(0, s.life / s.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x - camX, s.y, Math.max(0.5, s.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 擺盪高速流光殘影帶
        if (trail.length > 1) {
          ctx.save();
          ctx.lineCap = 'round';
          for (let i = 1; i < trail.length; i++) {
            const a = trail[i - 1];
            const b = trail[i];
            const ratio = Math.max(0, b.life / b.maxLife);
            ctx.strokeStyle = b.fast ? '#FACC15' : '#38BDF8';
            ctx.globalAlpha = ratio * 0.55;
            ctx.lineWidth = Math.max(2, ratio * 24);
            ctx.beginPath();
            ctx.moveTo(a.x - camX, a.y);
            ctx.lineTo(b.x - camX, b.y);
            ctx.stroke();
          }
          ctx.restore();
        }
        trail.forEach(t => {
          ctx.save();
          ctx.globalAlpha = Math.max(0, t.life * 0.72);
          ctx.fillStyle = t.fast ? '#FB7185' : '#38BDF8';
          ctx.beginPath();
          ctx.arc(t.x - camX, t.y, Math.max(0.5, 16 * t.life * 2.1), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 繪製精緻披風擺盪小超人主角
        ctx.save();
        ctx.translate(220, py);
        ctx.rotate(rot);

        const capeWave = Math.sin(elapsed * 16) * 5;
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.moveTo(-12, 4);
        ctx.quadraticCurveTo(-36, 16 + capeWave, -32, 28 + capeWave);
        ctx.lineTo(-10, 22);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.moveTo(-10, 2);
        ctx.quadraticCurveTo(-31, 13 + capeWave, -28, 25 + capeWave);
        ctx.lineTo(-8, 19);
        ctx.closePath();
        ctx.fill();

        api.draw.roundRect(ctx, -12, 8, 24, 16, 8, '#2563EB', '#FFFFFF', 2);
        api.draw.star(ctx, 0, 16, 5.5, 2.5, 5, '#FACC15');

        api.draw.glossyBall(ctx, 0, -2, 20, '#EF4444', '#FFFFFF');
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(-7, -4, 6.2, 8.8, -0.25, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(7, -4, 6.2, 8.8, 0.25, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 5, 4.5, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        ctx.restore();

        // 高速飛行風速線、星爆衝擊光環與彩帶
        const speedMag = Math.hypot(vx, vy);
        if (speedMag > 330) {
          drawSpeedLines(ctx, api.W, api.H, Math.min(1, (speedMag - 300) / 260), elapsed, '#7DD3FC');
        }
        rings.forEach(r => {
          drawShockwaveRing(ctx, r.world ? (r.x - camX) : r.x, r.y, r.t / r.dur, r.maxR, r.color, 5.5);
        });
        updateAndDrawConfetti(ctx, confetti, 0, elapsed);

        // 賽道進度條
        const prog = Math.max(0, Math.min(1, (px - 130) / (finishX - 130)));
        api.draw.roundRect(ctx, 210, 14, 380, 24, 12, 'rgba(255,255,255,0.22)', '#38BDF8', 2);
        api.draw.roundRect(ctx, 214, 18, Math.max(16, 372 * prog), 16, 8, '#EF4444');
        api.draw.text(ctx, holding ? '🕸️ 擺盪中（放開飛躍！）' : '👆 按住畫面或空白鍵吐絲！', 400, 466, 21, '#FFFFFF', 'center', '#0F172A', 4);
      });
    }
  });

  // ===========================================================================
  // 035 彩色圈地小畫家 (Paper.io 爆款)
  // ===========================================================================
  registerGame({
    id: 'g035',
    num: 35,
    title: '彩色圈地小畫家',
    category: 'poki',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'Paper.io 爆款',
    icon: '🖌️',
    bgmTrack: 9,
    controlsHint: '方向鍵或畫面按鈕控制小畫筆走出領地繞一圈，回到領地就能把包圍區塗滿顏色！',
    rulesText: '在網格畫布控制畫筆角色走出彩色領地，繞一圈回到領地就把路徑與包圍區填滿顏色（小心別讓巡邏小螃蟹碰到未完成的尾巴），占領達指定百分比過關！',
    setup(api) {
      const lv = api.level;
      api.enableDPad('udlr');
      safeCleanupIntensity(api);
      safeSetIntensity(0.28);

      const COLS = 36;
      const ROWS = 21;
      const CELL = 17;
      const OX = Math.floor((api.W - COLS * CELL) / 2);
      const OY = 68;
      const totalCells = COLS * ROWS;
      const goalPct = Math.min(75, 48 + lv * 3);

      const PALETTE = [
        { main: '#3B82F6', dark: '#1D4ED8', glow: '#93C5FD' },
        { main: '#EC4899', dark: '#BE185D', glow: '#F9A8D4' },
        { main: '#10B981', dark: '#047857', glow: '#6EE7B7' },
        { main: '#8B5CF6', dark: '#6D28D9', glow: '#C4B5FD' },
        { main: '#F97316', dark: '#C2410C', glow: '#FDBA74' }
      ];
      const theme = PALETTE[(lv - 1) % PALETTE.length];
      const mainColor = theme.main;

      // 0 = 空白, 1 = 已占領領地, 2 = 畫筆尾巴
      const grid = Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
      // 每個新填滿格子的波浪動畫延遲與進度 (0=無動畫, >0 正在進行顏料波浪填滿)
      const cellWave = Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
      const cellDelay = Array.from({ length: ROWS }, () => new Array(COLS).fill(0));

      function resetBaseTerritory() {
        for (let r = 8; r <= 12; r++) {
          for (let c = 4; c <= 8; c++) {
            grid[r][c] = 1;
          }
        }
      }
      resetBaseTerritory();

      let pr = 10;
      let pc = 6;
      let prevR = 10;
      let prevC = 6;
      let dir = { dr: 0, dc: 1 };
      let nextDir = { dr: 0, dc: 1 };
      let stepTimer = 0;
      const stepInterval = Math.max(0.072, 0.105 - lv * 0.0025);
      let lives = 3;
      let respawnInvuln = 0;
      let bonusScore = 0;
      let captureCombo = 0;
      let happyTimer = 0;

      // 霓虹畫筆彩光粒子、封閉光環、大面積圈地煙火
      const brushSparks = [];
      const rings = [];
      const fireworks = [];
      const confetti = [];

      // 巡邏小螃蟹
      const crabCount = Math.min(5, 1 + Math.floor((lv + 1) / 2));
      const crabs = [];
      for (let i = 0; i < crabCount; i++) {
        crabs.push({
          x: OX + (16 + (i * 5) % 16) * CELL + CELL / 2,
          y: OY + (4 + (i * 6) % 13) * CELL + CELL / 2,
          vx: (i % 2 === 0 ? 1 : -1) * (68 + lv * 8),
          vy: (i < 2 ? 1 : -1) * (62 + lv * 7)
        });
      }

      function spawnFireworkBurst(fx, fy, col) {
        const colors = [col, '#FACC15', '#38BDF8', '#FB7185', '#FFFFFF'];
        for (let i = 0; i < 18; i++) {
          const ang = (i / 18) * Math.PI * 2 + Math.random() * 0.2;
          const spd = 75 + Math.random() * 145;
          fireworks.push({
            x: fx, y: fy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 35,
            r: 2.8 + Math.random() * 2.5,
            color: colors[i % colors.length],
            life: 0.65 + Math.random() * 0.35,
            maxLife: 1.0
          });
        }
        rings.push({ x: fx, y: fy, t: 0, dur: 0.55, maxR: 78, color: col });
      }

      function countPct() {
        let owned = 0;
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (grid[r][c] === 1) owned++;
          }
        }
        return Math.floor((owned / totalCells) * 100);
      }

      // 連通區塊包圍填色演算法（升級顏料波浪填滿與大面積煙火連擊）
      function captureTerritory() {
        const newlyCaptured = [];
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (grid[r][c] === 2) {
              grid[r][c] = 1;
              newlyCaptured.push([r, c]);
            }
          }
        }
        if (newlyCaptured.length === 0) return;

        const visited = Array.from({ length: ROWS }, () => new Array(COLS).fill(false));
        const components = [];

        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (grid[r][c] === 0 && !visited[r][c]) {
              const comp = [];
              const q = [[r, c]];
              visited[r][c] = true;
              while (q.length > 0) {
                const [cr, cc] = q.pop();
                comp.push([cr, cc]);
                const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
                for (let k = 0; k < 4; k++) {
                  const nr = cr + dirs[k][0];
                  const nc = cc + dirs[k][1];
                  if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && grid[nr][nc] === 0 && !visited[nr][nc]) {
                    visited[nr][nc] = true;
                    q.push([nr, nc]);
                  }
                }
              }
              components.push(comp);
            }
          }
        }

        let trappedCrab = false;
        if (components.length > 1) {
          components.sort((a, b) => b.length - a.length);
          const mainEmpty = components[0];
          for (let i = 1; i < components.length; i++) {
            components[i].forEach(([r, c]) => {
              grid[r][c] = 1;
              newlyCaptured.push([r, c]);
            });
          }
          crabs.forEach(crab => {
            const cc = Math.floor((crab.x - OX) / CELL);
            const cr = Math.floor((crab.y - OY) / CELL);
            if (cr >= 0 && cr < ROWS && cc >= 0 && cc < COLS && grid[cr][cc] === 1 && mainEmpty.length > 0) {
              trappedCrab = true;
              bonusScore += 50;
              spawnFireworkBurst(crab.x, crab.y, '#FACC15');
              api.popupText(crab.x, crab.y - 16, '🦀 圈住螃蟹 +50！', '#F59E0B');
              const [nr, nc] = mainEmpty[Math.floor(Math.random() * mainEmpty.length)];
              crab.x = OX + nc * CELL + CELL / 2;
              crab.y = OY + nr * CELL + CELL / 2;
            }
          });
        }

        // 以玩家為圓心觸發「顏料波浪擴散填滿」動畫
        let sumX = 0, sumY = 0;
        newlyCaptured.forEach(([r, c]) => {
          const dist = Math.hypot(r - pr, c - pc);
          cellDelay[r][c] = Math.min(0.28, dist * 0.018);
          cellWave[r][c] = 1.0;
          sumX += OX + (c + 0.5) * CELL;
          sumY += OY + (r + 0.5) * CELL;
        });
        const centerX = sumX / newlyCaptured.length;
        const centerY = sumY / newlyCaptured.length;

        const gained = newlyCaptured.length;
        captureCombo++;
        happyTimer = 0.85;

        const pct = countPct();
        const isBigCapture = gained >= 26 || trappedCrab;
        api.sfx('magic');
        playPentaNote(api, Math.min(10, 2 + captureCombo + (isBigCapture ? 2 : 0)), isBigCapture ? 0.18 : 0.12, 'triangle');
        rings.push({ x: OX + (pc + 0.5) * CELL, y: OY + (pr + 0.5) * CELL, t: 0, dur: 0.5, maxR: isBigCapture ? 118 : 66, color: mainColor });

        if (isBigCapture) {
          safeHitstop(api, 0.036);
          safeFlash(api, '#FFFFFF', 0.22);
          safeShake(api, 3.8);
          spawnFireworkBurst(centerX, centerY, mainColor);
          spawnFireworkBurst(OX + (pc + 0.5) * CELL, OY + (pr + 0.5) * CELL, '#FACC15');
          api.particles(centerX, centerY, [mainColor, '#FACC15', '#FFFFFF', '#FB7185'], 28);
          api.popupText(centerX, centerY - 22, `🎆 超大圈地 +${gained}格 (${pct}%)！`, mainColor);
        } else {
          safeShake(api, 1.8);
          api.particles(OX + pc * CELL, OY + pr * CELL, [mainColor, theme.glow, '#FFFFFF'], 18);
          api.popupText(OX + pc * CELL, OY + pr * CELL - 20, `✨ 占領 ${pct}%！`, mainColor);
        }
        api.setScore(`${pct}%`, `目標 ${goalPct}%`);
        safeSetIntensity(0.32 + Math.min(0.65, (pct / goalPct) * 0.65));

        if (pct >= goalPct) {
          safeHitstop(api, 0.045);
          safeFlash(api, '#FEF08A', 0.28);
          spawnConfettiBurst(confetti, 400, 200, 44);
          api.winLevel(3, pct * 10 + bonusScore, `太強了！成功塗滿 ${pct}% 的彩色畫布！`);
        }
      }

      function clearTrailAndRespawn(msg) {
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (grid[r][c] === 2) grid[r][c] = 0;
          }
        }
        captureCombo = 0;
        lives--;
        api.sfx('wrong');
        safeShake(api, 4.2);
        api.particles(OX + pc * CELL, OY + pr * CELL, '#EF4444', 18);
        if (lives <= 0) {
          api.loseLevel(msg || '小螃蟹碰到未完成的尾巴囉！每次繞小圈一點趕快回到領地最安全！');
          return;
        }
        api.popupText(400, 220, `小心尾巴！剩 ${lives} 顆❤️`, '#EF4444');
        api.speak(msg || '哎呀尾巴被碰到囉，回領地再出發！');
        pr = 10; pc = 6; prevR = 10; prevC = 6;
        respawnInvuln = 1.2;
        dir = { dr: 0, dc: 0 };
        nextDir = { dr: 0, dc: 1 };
      }

      function setDirection(dr, dc) {
        if (grid[pr][pc] !== 1 && dr === -dir.dr && dc === -dir.dc) return;
        nextDir = { dr, dc };
      }

      api.onKeyDown((k) => {
        if (k === 'ArrowUp' || k === 'w' || k === 'W') setDirection(-1, 0);
        else if (k === 'ArrowDown' || k === 's' || k === 'S') setDirection(1, 0);
        else if (k === 'ArrowLeft' || k === 'a' || k === 'A') setDirection(0, -1);
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') setDirection(0, 1);
      });

      let paintSwipe = null;
      api.onPointerDown((px, py) => {
        paintSwipe = { x: px, y: py, swiped: false };
      });
      api.onPointerMove((px, py) => {
        if (!paintSwipe || paintSwipe.swiped) return;
        const dx = px - paintSwipe.x;
        const dy = py - paintSwipe.y;
        if (Math.hypot(dx, dy) >= 14) {
          paintSwipe.swiped = true;
          if (Math.abs(dx) > Math.abs(dy)) setDirection(0, dx > 0 ? 1 : -1);
          else setDirection(dy > 0 ? 1 : -1, 0);
        }
      });
      api.onPointerUp((px, py) => {
        if (paintSwipe && !paintSwipe.swiped) {
          const curX = OX + pc * CELL + CELL / 2;
          const curY = OY + pr * CELL + CELL / 2;
          const dx = px - curX;
          const dy = py - curY;
          if (Math.hypot(dx, dy) > 12) {
            if (Math.abs(dx) > Math.abs(dy)) setDirection(0, dx > 0 ? 1 : -1);
            else setDirection(dy > 0 ? 1 : -1, 0);
          }
        }
        paintSwipe = null;
      });

      api.setScore(`${countPct()}%`, `目標 ${goalPct}%`);
      api.setPrompt(`用方向鍵帶小畫筆走出領地繞圈，回到領地就能塗滿顏色！目標占領 ${goalPct}%！`, true);

      api.onUpdate((dt, elapsed) => {
        if (respawnInvuln > 0) respawnInvuln = Math.max(0, respawnInvuln - dt);
        if (happyTimer > 0) happyTimer = Math.max(0, happyTimer - dt);

        // 更新顏料波浪填滿計時
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (cellWave[r][c] > 0) {
              if (cellDelay[r][c] > 0) {
                cellDelay[r][c] = Math.max(0, cellDelay[r][c] - dt);
              } else {
                cellWave[r][c] = Math.max(0, cellWave[r][c] - dt * 3.8);
              }
            }
          }
        }
        for (let i = brushSparks.length - 1; i >= 0; i--) {
          const sp = brushSparks[i];
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.life -= dt;
          if (sp.life <= 0) brushSparks.splice(i, 1);
        }
        for (let i = rings.length - 1; i >= 0; i--) {
          rings[i].t += dt;
          if (rings[i].t >= rings[i].dur) rings.splice(i, 1);
        }
        for (let i = fireworks.length - 1; i >= 0; i--) {
          const fw = fireworks[i];
          fw.vy += 260 * dt;
          fw.x += fw.vx * dt;
          fw.y += fw.vy * dt;
          fw.life -= dt;
          if (fw.life <= 0) fireworks.splice(i, 1);
        }
        updateAndDrawConfetti(null, confetti, dt, elapsed);

        stepTimer += dt;
        while (stepTimer >= stepInterval) {
          stepTimer -= stepInterval;
          prevR = pr;
          prevC = pc;
          dir = { dr: nextDir.dr, dc: nextDir.dc };

          const nr = pr + dir.dr;
          const nc = pc + dir.dc;
          if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
            pr = nr;
            pc = nc;
            if (grid[pr][pc] === 0) {
              grid[pr][pc] = 2;
              // 畫筆彩光尾跡星點
              brushSparks.push({
                x: OX + (pc + 0.5) * CELL + (Math.random() - 0.5) * 8,
                y: OY + (pr + 0.5) * CELL + (Math.random() - 0.5) * 8,
                vx: (Math.random() - 0.5) * 44,
                vy: -22 - Math.random() * 28,
                r: 2.5 + Math.random() * 2.5,
                color: Math.random() < 0.45 ? '#FFFFFF' : theme.glow,
                life: 0.45,
                maxLife: 0.45
              });
            } else if (grid[pr][pc] === 2 && (dir.dr !== 0 || dir.dc !== 0)) {
              clearTrailAndRespawn('小心別撞到自己還沒連回領地的尾巴喔！');
              return;
            } else if (grid[pr][pc] === 1) {
              captureTerritory();
            }
          } else {
            prevR = pr;
            prevC = pc;
          }
        }

        // 巡邏小螃蟹移動與碰撞檢查
        crabs.forEach(crab => {
          const nx = crab.x + crab.vx * dt;
          const ny = crab.y + crab.vy * dt;
          const ccX = Math.floor((nx - OX) / CELL);
          const crX = Math.floor((crab.y - OY) / CELL);
          if (ccX < 0 || ccX >= COLS || (crX >= 0 && crX < ROWS && grid[crX][ccX] === 1)) {
            crab.vx = -crab.vx;
          } else {
            crab.x = nx;
          }

          const ccY = Math.floor((crab.x - OX) / CELL);
          const crY = Math.floor((ny - OY) / CELL);
          if (crY < 0 || crY >= ROWS || (ccY >= 0 && ccY < COLS && grid[crY][ccY] === 1)) {
            crab.vy = -crab.vy;
          } else {
            crab.y = ny;
          }

          const tc = Math.floor((crab.x - OX) / CELL);
          const tr = Math.floor((crab.y - OY) / CELL);
          if (respawnInvuln <= 0 && tr >= 0 && tr < ROWS && tc >= 0 && tc < COLS && grid[tr][tc] === 2) {
            clearTrailAndRespawn('哎呀！巡邏小螃蟹碰到你的彩色尾巴囉！');
          }
        });
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'candy', elapsed);

        const pct = countPct();
        // 上方進度列與愛心
        api.draw.roundRect(ctx, OX, 16, 420, 38, 19, '#FFFFFF', mainColor, 3);
        const barW = Math.min(410, Math.max(20, (pct / goalPct) * 410));
        api.draw.roundRect(ctx, OX + 5, 21, barW, 28, 14, mainColor);
        api.draw.roundRect(ctx, OX + 8, 23, Math.max(8, barW - 6), 8, 4, 'rgba(255,255,255,0.38)');
        api.draw.text(ctx, `占領進度：${pct}% ／ 目標 ${goalPct}%`, OX + 210, 36, 18, '#1E293B', 'center', '#FFFFFF', 4);
        api.draw.text(ctx, '❤️'.repeat(Math.max(0, lives)), OX + COLS * CELL - 55, 35, 24, '#EF4444');

        // 畫布立體外框投影
        api.draw.roundRect(ctx, OX - 6, OY - 2, COLS * CELL + 12, ROWS * CELL + 16, 12, 'rgba(15,23,42,0.16)');
        api.draw.roundRect(ctx, OX - 6, OY - 6, COLS * CELL + 12, ROWS * CELL + 12, 12, '#FFFFFF', '#94A3B8', 4);

        const trailPulse = 0.56 + 0.24 * Math.sin(elapsed * 9);
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const x = OX + c * CELL;
            const y = OY + r * CELL;
            const val = grid[r][c];
            if (val === 1) {
              const wv = cellWave[r][c];
              if (wv > 0 && cellDelay[r][c] <= 0) {
                const pop = 1 + Math.sin(wv * Math.PI) * 0.28;
                const sz = CELL * pop;
                const off = (CELL - sz) * 0.5;
                ctx.fillStyle = mainColor;
                ctx.fillRect(x + off, y + off, sz + 0.5, sz + 0.5);
                ctx.fillStyle = `rgba(255,255,255,${(wv * 0.65).toFixed(2)})`;
                ctx.fillRect(x + off, y + off, sz, sz);
              } else {
                // 立體厚塗顏料領地（下方若非領地加立體陰影底邊）
                ctx.fillStyle = mainColor;
                ctx.fillRect(x, y, CELL + 0.5, CELL + 0.5);
                if (r === ROWS - 1 || grid[r + 1][c] !== 1) {
                  ctx.fillStyle = theme.dark;
                  ctx.fillRect(x, y + CELL - 3, CELL + 0.5, 3);
                }
                if (r === 0 || grid[r - 1][c] !== 1) {
                  ctx.fillStyle = 'rgba(255,255,255,0.34)';
                  ctx.fillRect(x, y, CELL + 0.5, 2.5);
                }
              }
            } else if (val === 2) {
              ctx.fillStyle = (r + c) % 2 === 0 ? '#F8FAFC' : '#F1F5F9';
              ctx.fillRect(x, y, CELL, CELL);
              // 霓虹呼吸光暈尾巴格
              ctx.save();
              ctx.globalAlpha = trailPulse;
              ctx.fillStyle = mainColor;
              ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
              ctx.globalAlpha = 0.88;
              ctx.strokeStyle = theme.glow;
              ctx.lineWidth = 1.6;
              ctx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3);
              ctx.restore();
            } else {
              ctx.fillStyle = (r + c) % 2 === 0 ? '#F8FAFC' : '#F1F5F9';
              ctx.fillRect(x, y, CELL, CELL);
            }
          }
        }

        // 畫筆霓虹彩光星點
        brushSparks.forEach(sp => {
          const alpha = Math.max(0, sp.life / sp.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = sp.color;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, Math.max(0.5, sp.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 繪製巡邏小螃蟹與柔和泡泡圈
        let crabDanger = false;
        const t = Math.min(1, stepTimer / stepInterval);
        const drawX = OX + (prevC + (pc - prevC) * t + 0.5) * CELL;
        const drawY = OY + (prevR + (pr - prevR) * t + 0.5) * CELL;

        crabs.forEach((crab, i) => {
          if (Math.hypot(crab.x - drawX, crab.y - drawY) < 72 && grid[pr][pc] === 2) crabDanger = true;
          ctx.save();
          ctx.fillStyle = 'rgba(239,68,68,0.16)';
          ctx.beginPath();
          ctx.arc(crab.x, crab.y, 15 + Math.sin(elapsed * 7 + i) * 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          api.draw.emoji(ctx, '🦀', crab.x, crab.y, 26, Math.sin(elapsed * 8 + i) * 0.16);
        });

        // 繪製呼吸搖擺、帶柔和陰影與發光彩筆的小畫家主角
        const isMoving = (dir.dr !== 0 || dir.dc !== 0);
        const breath = 1 + Math.sin(elapsed * (isMoving ? 14 : 5)) * (isMoving ? 0.08 : 0.04);
        const swayAng = isMoving ? Math.sin(elapsed * 14) * 0.12 : Math.sin(elapsed * 3) * 0.04;
        const facingAng = Math.atan2(dir.dr || 0, dir.dc || 1);

        ctx.save();
        ctx.translate(drawX, drawY);
        // 角色地面柔和投影
        ctx.fillStyle = 'rgba(15,23,42,0.22)';
        ctx.beginPath();
        ctx.ellipse(0, 12, 13, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // 若在領地外畫線，角色周圍散發柔和霓虹光暈
        if (grid[pr][pc] === 2) {
          drawRadialGlow(ctx, 0, 0, 26, theme.glow, 'rgba(255,255,255,0)');
        }

        ctx.rotate(swayAng);
        ctx.scale(breath, 2 - breath);

        // 手持指向前進方向的迷你發光畫筆
        ctx.save();
        ctx.rotate(facingAng);
        ctx.fillStyle = '#B45309';
        ctx.fillRect(7, -2.5, 11, 5);
        ctx.fillStyle = mainColor;
        ctx.beginPath();
        ctx.moveTo(18, -3.5);
        ctx.lineTo(24, 0);
        ctx.lineTo(18, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        api.draw.glossyBall(ctx, 0, 0, 13.5, '#FACC15', '#FFFFFF');
        api.draw.cuteFace(ctx, 0, 1, 9.5, happyTimer > 0 ? 'excited' : (crabDanger ? 'surprised' : 'happy'));
        // 小巧畫家貝雷帽與頂端小絨球
        ctx.fillStyle = mainColor;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(-1, -11.5, 10.5, 4.8, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-1, -16, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 封閉光環、大面積煙火與通關彩帶
        rings.forEach(r => drawShockwaveRing(ctx, r.x, r.y, r.t / r.dur, r.maxR, r.color, 5));
        fireworks.forEach(fw => {
          const alpha = Math.max(0, fw.life / fw.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = fw.color;
          ctx.beginPath();
          ctx.arc(fw.x, fw.y, Math.max(0.5, fw.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
        updateAndDrawConfetti(ctx, confetti, 0, elapsed);
      });
    }
  });

  // ===========================================================================
  // 036 搬磚造橋衝刺賽 (Bridge Race 爆款)
  // ===========================================================================
  registerGame({
    id: 'g036',
    num: 36,
    title: '搬磚造橋衝刺賽',
    category: 'poki',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 5–12歲',
    sourceTag: 'Bridge Race 爆款',
    icon: '🏃',
    bgmTrack: 6,
    controlsHint: '方向鍵或按住滑鼠引導藍色小超人撿藍色積木，走到水邊鋪滿橋衝向對岸頒獎台！',
    rulesText: '控制藍色小超人與電腦對手比賽：在岸上撿自己顏色的積木背在身後越疊越高，走到水邊自動消耗積木鋪滿水上橋梁，比對手先衝到對岸頒獎台過關！',
    setup(api) {
      const lv = api.level;
      api.enableDPad('udlr');
      safeCleanupIntensity(api);
      safeSetIntensity(0.32);

      const twoStage = lv >= 4;
      const steps1 = twoStage ? (6 + Math.floor(lv / 2)) : (8 + lv);
      const steps2 = twoStage ? (6 + Math.floor(lv / 2)) : 0;

      // 陸地與水域座標定義（左往右衝刺）
      const stages = twoStage
        ? [
            { landX1: 24, landX2: 195, waterX1: 195, waterX2: 365, steps: steps1 },
            { landX1: 365, landX2: 520, waterX1: 520, waterX2: 685, steps: steps2 }
          ]
        : [
            { landX1: 24, landX2: 270, waterX1: 270, waterX2: 635, steps: steps1 }
          ];
      const podiumX = twoStage ? 735 : 715;

      const TEAM_DEFS = [
        { id: 'blue', name: '藍色小超人', hex: '#2563EB', light: '#60A5FA', laneY: 145, isPlayer: true },
        { id: 'red', name: '紅隊對手', hex: '#EF4444', light: '#FCA5A5', laneY: 265, isPlayer: false },
        { id: 'green', name: '綠隊對手', hex: '#16A34A', light: '#86EFAC', laneY: 385, isPlayer: false }
      ];

      const bridges = TEAM_DEFS.map(t => ({
        teamId: t.id,
        y: t.laneY,
        built: stages.map(() => 0),
        plankPops: stages.map(st => new Array(st.steps).fill(0))
      }));

      const runners = TEAM_DEFS.map((t, idx) => ({
        ...t,
        laneIdx: idx,
        x: 90,
        y: t.laneY,
        vx: 0,
        vy: 0,
        runPhase: idx * 1.4,
        dustCd: 0,
        pickPulse: 0,
        stack: 0,
        stageIdx: 0,
        aiTarget: null,
        spd: t.isPlayer ? 185 : (112 + lv * 6.2 + idx * 4)
      }));

      const player = runners[0];

      // 局部 3A 特效（奔跑塵土、鋪橋火花與水花、光環、終點彩紙）
      const stepDust = [];
      const bridgeSparks = [];
      const rings = [];
      const confetti = [];
      let bridgeBurstTimer = 0;

      // 島嶼上的彩色積木池
      const bricks = [];
      function spawnBricksForStage(stIdx) {
        const st = stages[stIdx];
        TEAM_DEFS.forEach(t => {
          const count = bricks.filter(b => b.stageIdx === stIdx && b.teamId === t.id && b.active).length;
          for (let i = count; i < 9; i++) {
            bricks.push({
              stageIdx: stIdx,
              teamId: t.id,
              hex: t.hex,
              x: st.landX1 + 22 + Math.random() * (st.landX2 - st.landX1 - 44),
              y: 88 + Math.random() * 345,
              active: true,
              respawn: 0
            });
          }
        });
      }
      stages.forEach((_, idx) => spawnBricksForStage(idx));

      api.setScore('背負 0 塊積木', '搶先衝上頒獎台');
      api.setPrompt('快在岸上多撿幾塊「藍色積木」，再跑進上方藍色橋道鋪橋衝向對岸頒獎台！', true);

      function moveRunner(r, vx, vy, dt) {
        r.vx = vx;
        r.vy = vy;
        const moving = Math.hypot(vx, vy) > 12;
        if (moving) {
          r.runPhase += dt * 15;
          r.dustCd -= dt;
          if (r.dustCd <= 0) {
            r.dustCd = r.isPlayer ? 0.08 : 0.14;
            stepDust.push({
              x: r.x - (vx > 0 ? 8 : -8),
              y: r.y + 13,
              vx: -vx * 0.18 + (Math.random() - 0.5) * 20,
              vy: -14 - Math.random() * 18,
              r: 3.5 + Math.random() * 2.5,
              color: 'rgba(255,255,255,0.75)',
              life: 0.32,
              maxLife: 0.32
            });
          }
        }
        if (r.pickPulse > 0) r.pickPulse = Math.max(0, r.pickPulse - dt * 5);

        let nx = r.x + vx * dt;
        let ny = Math.max(78, Math.min(438, r.y + vy * dt));
        const br = bridges[r.laneIdx];

        for (let sIdx = 0; sIdx < stages.length; sIdx++) {
          const st = stages[sIdx];
          if (nx > st.waterX1 - 6 && r.x < st.waterX2 + 6) {
            if (Math.abs(ny - br.y) > 28 && r.x <= st.waterX1) {
              nx = st.waterX1 - 6;
            } else {
              ny += (br.y - ny) * Math.min(1, dt * 14);
              const plankW = (st.waterX2 - st.waterX1) / st.steps;
              const maxAllowedX = st.waterX1 + br.built[sIdx] * plankW;
              if (nx > maxAllowedX) {
                if (r.stack > 0 && br.built[sIdx] < st.steps) {
                  const newIdx = br.built[sIdx];
                  r.stack--;
                  br.built[sIdx]++;
                  br.plankPops[sIdx][newIdx] = 1.0;

                  // 鋪橋瞬間磚塊彈落火花與水花
                  const pxCenter = st.waterX1 + (newIdx + 0.5) * plankW;
                  for (let k = 0; k < (r.isPlayer ? 8 : 4); k++) {
                    const ang = Math.random() * Math.PI * 2;
                    const spd = 65 + Math.random() * 115;
                    bridgeSparks.push({
                      x: pxCenter,
                      y: br.y,
                      vx: Math.cos(ang) * spd,
                      vy: Math.sin(ang) * spd - 30,
                      r: k % 2 === 0 ? 3.5 : 2.5,
                      color: k % 3 === 0 ? '#FEF08A' : (k % 2 === 0 ? r.light : '#E0F2FE'),
                      life: 0.35,
                      maxLife: 0.35
                    });
                  }
                  if (r.isPlayer) {
                    bridgeBurstTimer = 0.42;
                    api.sfx('pop');
                    playPentaNote(api, Math.min(10, br.built[sIdx]), 0.09, 'triangle');
                    safeShake(api, 1.8);
                    rings.push({ x: pxCenter, y: br.y, t: 0, dur: 0.36, maxR: 42, color: '#93C5FD' });
                    api.setScore(`背負 ${r.stack} 塊積木`, '搶先衝上頒獎台');
                  }
                } else if (br.built[sIdx] < st.steps) {
                  nx = maxAllowedX;
                  if (r.isPlayer && vx > 0 && Math.random() < 0.06) {
                    api.popupText(r.x, r.y - 34, '積木不夠！回岸上撿藍色積木！', '#2563EB');
                  }
                }
              }
            }
          }
          if (r.x >= st.waterX2 && nx < st.waterX2 && Math.abs(ny - br.y) > 26) {
            nx = st.waterX2;
          }
        }

        r.x = Math.max(36, Math.min(api.W - 30, nx));
        r.y = ny;
      }

      api.onUpdate((dt, elapsed) => {
        if (bridgeBurstTimer > 0) bridgeBurstTimer = Math.max(0, bridgeBurstTimer - dt);

        // 更新橋板彈落回彈與特效粒子
        bridges.forEach(br => {
          br.plankPops.forEach(arr => {
            for (let k = 0; k < arr.length; k++) {
              if (arr[k] > 0) arr[k] = Math.max(0, arr[k] - dt * 4.5);
            }
          });
        });
        for (let i = stepDust.length - 1; i >= 0; i--) {
          const d = stepDust[i];
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.r += 5 * dt;
          d.life -= dt;
          if (d.life <= 0) stepDust.splice(i, 1);
        }
        for (let i = bridgeSparks.length - 1; i >= 0; i--) {
          const s = bridgeSparks[i];
          s.vy += 280 * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= dt;
          if (s.life <= 0) bridgeSparks.splice(i, 1);
        }
        for (let i = rings.length - 1; i >= 0; i--) {
          rings[i].t += dt;
          if (rings[i].t >= rings[i].dur) rings.splice(i, 1);
        }
        updateAndDrawConfetti(null, confetti, dt, elapsed);

        bricks.forEach(b => {
          if (!b.active) {
            b.respawn -= dt;
            if (b.respawn <= 0) {
              const st = stages[b.stageIdx];
              b.x = st.landX1 + 22 + Math.random() * (st.landX2 - st.landX1 - 44);
              b.y = 88 + Math.random() * 345;
              b.active = true;
            }
          }
        });

        let pvx = 0;
        let pvy = 0;
        if (api.keys.ArrowLeft || api.keys.KeyA || api.keys.a) pvx -= 1;
        if (api.keys.ArrowRight || api.keys.KeyD || api.keys.d) pvx += 1;
        if (api.keys.ArrowUp || api.keys.KeyW || api.keys.w) pvy -= 1;
        if (api.keys.ArrowDown || api.keys.KeyS || api.keys.s) pvy += 1;

        if (pvx === 0 && pvy === 0 && api.pointer.down) {
          const dx = api.pointer.x - player.x;
          const dy = api.pointer.y - player.y;
          const d = Math.hypot(dx, dy);
          if (d > 10) {
            pvx = dx / d;
            pvy = dy / d;
          }
        } else if (pvx !== 0 || pvy !== 0) {
          const len = Math.hypot(pvx, pvy);
          pvx /= len;
          pvy /= len;
        }
        moveRunner(player, pvx * player.spd, pvy * player.spd, dt);

        // 依領先與衝刺狀態調整配樂張力
        const progNorm = Math.max(0, Math.min(1, (player.x - 90) / (podiumX - 90)));
        safeSetIntensity(0.32 + progNorm * 0.45 + (bridgeBurstTimer > 0 ? 0.2 : 0));

        // 電腦 AI 邏輯
        for (let i = 1; i < runners.length; i++) {
          const ai = runners[i];
          const br = bridges[ai.laneIdx];
          let curStage = 0;
          if (twoStage && ai.x >= stages[0].waterX2 - 4) curStage = 1;

          let tx = podiumX;
          let ty = 265;

          if (curStage < stages.length && br.built[curStage] < stages[curStage].steps) {
            const needed = stages[curStage].steps - br.built[curStage];
            if (ai.stack >= Math.min(needed, 5)) {
              tx = stages[curStage].waterX2 + 18;
              ty = br.y;
            } else {
              if (!ai.aiTarget || !ai.aiTarget.active || ai.aiTarget.stageIdx !== curStage) {
                const avail = bricks.filter(b => b.active && b.teamId === ai.id && b.stageIdx === curStage);
                ai.aiTarget = avail[Math.floor(Math.random() * avail.length)] || null;
              }
              if (ai.aiTarget) {
                tx = ai.aiTarget.x;
                ty = ai.aiTarget.y;
              }
            }
          }

          const dx = tx - ai.x;
          const dy = ty - ai.y;
          const d = Math.hypot(dx, dy) || 1;
          moveRunner(ai, (dx / d) * ai.spd, (dy / d) * ai.spd, dt);
        }

        // 撿同色積木判定
        runners.forEach(r => {
          bricks.forEach(b => {
            if (!b.active || b.teamId !== r.id) return;
            if (Math.hypot(r.x - b.x, r.y - b.y) < 26 && r.stack < 18) {
              b.active = false;
              b.respawn = 1.6;
              r.stack++;
              r.pickPulse = 1;
              if (r.isPlayer) {
                api.note(62 + Math.min(18, r.stack), 0.1, 'triangle');
                rings.push({ x: b.x, y: b.y, t: 0, dur: 0.28, maxR: 28, color: '#60A5FA' });
                api.setScore(`背負 ${r.stack} 塊積木`, '搶先衝上頒獎台');
              }
            }
          });
        });

        // 檢查誰先抵達對岸頒獎台
        const finishEdge = stages[stages.length - 1].waterX2 + 42;
        for (let i = 0; i < runners.length; i++) {
          const r = runners[i];
          if (r.x >= finishEdge) {
            if (r.isPlayer) {
              safeHitstop(api, 0.042);
              safeFlash(api, '#FEF08A', 0.28);
              safeShake(api, 4);
              playPentaNote(api, 5, 0.12);
              playPentaNote(api, 7, 0.16);
              playPentaNote(api, 9, 0.24);
              spawnConfettiBurst(confetti, r.x, r.y - 20, 44);
              spawnConfettiBurst(confetti, podiumX, 200, 30);
              api.winLevel(3, 220 + lv * 30 + r.stack * 10, '太神速了！你比電腦對手更快造好橋衝上第一名頒獎台！');
            } else {
              api.loseLevel(`${r.name}先跑到頒獎台囉！一次在岸上撿滿藍色積木再一口氣衝過橋會更快喔！`);
            }
            return;
          }
        }
      });

      api.onRender((ctx, elapsed) => {
        // 漸層澄澈海洋底色＋水面動態波紋高光
        const oceanGrad = ctx.createLinearGradient(0, 0, 0, api.H);
        oceanGrad.addColorStop(0, '#0EA5E9');
        oceanGrad.addColorStop(0.5, '#0284C7');
        oceanGrad.addColorStop(1, '#0369A1');
        ctx.fillStyle = oceanGrad;
        ctx.fillRect(-60, 0, api.W + 120, api.H);

        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 2;
        for (let wy = 32; wy < api.H; wy += 44) {
          ctx.beginPath();
          for (let wx = -60; wx <= api.W + 60; wx += 40) {
            const yy = wy + Math.sin(elapsed * 2.4 + wx * 0.02 + wy * 0.05) * 4;
            if (wx === -60) ctx.moveTo(wx, yy);
            else ctx.lineTo(wx, yy);
          }
          ctx.stroke();
        }
        // 水面閃光波點
        for (let i = 0; i < 12; i++) {
          const sx = ((i * 113 + elapsed * 18) % 860) - 30;
          const sy = 36 + (i * 41) % (api.H - 60);
          const sa = 0.2 + 0.45 * Math.abs(Math.sin(elapsed * 3.8 + i));
          ctx.fillStyle = `rgba(224,242,254,${sa.toFixed(2)})`;
          ctx.fillRect(sx, sy, 22, 2.4);
        }

        // 沙洲與終點島的柔和白色浪花與水面倒影
        const islandWave = Math.sin(elapsed * 3) * 3;
        stages.forEach(st => {
          api.draw.roundRect(ctx, st.landX1 - 14 - islandWave, 54, st.landX2 - st.landX1 + 28 + islandWave * 2, 412, 26, 'rgba(224,242,254,0.34)');
          api.draw.roundRect(ctx, st.landX1 - 8, 66, st.landX2 - st.landX1 + 16, 405, 22, 'rgba(3,105,161,0.38)');
          api.draw.roundRect(ctx, st.landX1 - 8, 56, st.landX2 - st.landX1 + 16, 405, 22, '#FDE68A', '#F59E0B', 4);
          api.draw.roundRect(ctx, st.landX1, 64, st.landX2 - st.landX1, 389, 18, '#86EFAC');
        });
        const finalLandX = stages[stages.length - 1].waterX2;
        api.draw.roundRect(ctx, finalLandX - 12 - islandWave, 54, api.W - finalLandX + 4 + islandWave * 2, 412, 26, 'rgba(224,242,254,0.34)');
        api.draw.roundRect(ctx, finalLandX - 6, 56, api.W - finalLandX - 10, 405, 22, '#FDE68A', '#F59E0B', 4);
        api.draw.roundRect(ctx, finalLandX + 2, 64, api.W - finalLandX - 24, 389, 18, '#4ADE80');

        // 終點金色冠軍頒獎台與旋轉榮耀光暈
        const podCX = finalLandX + 79;
        drawRadialGlow(ctx, podCX, 248, 72 + Math.sin(elapsed * 4) * 6, 'rgba(250,204,21,0.45)', 'rgba(250,204,21,0)');
        api.draw.roundRect(ctx, finalLandX + 36, 175, 86, 170, 18, '#FACC15', '#FFFFFF', 4);
        api.draw.roundRect(ctx, finalLandX + 42, 181, 74, 20, 8, 'rgba(255,255,255,0.4)');
        api.draw.emoji(ctx, '🏆', podCX, 238 + Math.sin(elapsed * 4.5) * 3, 52);
        api.draw.text(ctx, '冠軍台', podCX, 298, 20, '#78350F');

        // 繪製 3 條橋道水面倒影、基座與彈落回彈彩色積木橋板
        bridges.forEach((br, idx) => {
          const team = TEAM_DEFS[idx];
          stages.forEach((st, sIdx) => {
            const totalW = st.waterX2 - st.waterX1;
            const pw = totalW / st.steps;
            // 橋道水面倒影
            api.draw.roundRect(ctx, st.waterX1, br.y + 18, totalW, 18, 6, 'rgba(15,23,42,0.22)');
            api.draw.roundRect(ctx, st.waterX1, br.y - 24, totalW, 48, 8, 'rgba(15,23,42,0.38)', 'rgba(255,255,255,0.45)', 2);
            for (let k = 0; k < st.steps; k++) {
              const bx = st.waterX1 + k * pw;
              if (k < br.built[sIdx]) {
                const pop = br.plankPops[sIdx][k] || 0;
                const scalePop = 1 + Math.sin(pop * Math.PI) * 0.24;
                const dropY = -pop * 10;
                ctx.save();
                ctx.translate(bx + pw * 0.5, br.y + dropY);
                ctx.scale(scalePop, scalePop);
                // 橋板水面倒影條
                ctx.fillStyle = 'rgba(255,255,255,0.16)';
                ctx.fillRect(-pw * 0.45, 22, pw * 0.9, 6);
                api.draw.roundRect(ctx, -pw * 0.5 + 1, -21, pw - 2, 42, 5, team.hex, '#FFFFFF', 2);
                api.draw.roundRect(ctx, -pw * 0.5 + 3, -18, Math.max(4, pw - 6), 8, 3, 'rgba(255,255,255,0.42)');
                ctx.restore();
              } else {
                ctx.strokeStyle = 'rgba(255,255,255,0.22)';
                ctx.strokeRect(bx + 2, br.y - 19, pw - 4, 38);
              }
            }
            if (idx === 0) {
              api.draw.text(ctx, `藍隊橋 (${br.built[sIdx]}/${st.steps})`, st.waterX1 + totalW / 2, br.y - 34, 15, '#FFFFFF', 'center', '#1E3A8A', 4);
            }
          });
        });

        // 繪製地面上的彩色高光積木
        bricks.forEach(b => {
          if (!b.active) return;
          const shimmer = b.teamId === 'blue' ? Math.sin(elapsed * 5 + b.x * 0.05) * 1.2 : 0;
          api.draw.roundRect(ctx, b.x - 11, b.y - 5, 22, 14, 4, 'rgba(0,0,0,0.16)');
          api.draw.roundRect(ctx, b.x - 11, b.y - 7 + shimmer, 22, 14, 4, b.hex, '#FFFFFF', 2);
          api.draw.roundRect(ctx, b.x - 8, b.y - 5 + shimmer, 16, 4, 2, 'rgba(255,255,255,0.48)');
        });

        // 奔跑塵土與鋪橋火花
        stepDust.forEach(d => {
          const alpha = Math.max(0, d.life / d.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha * 0.72;
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(d.x, d.y, Math.max(0.5, d.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
        bridgeSparks.forEach(s => {
          const alpha = Math.max(0, s.life / s.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, Math.max(0.5, s.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 繪製 3 位帶奔跑壓扁回彈與慣性微晃積木塔的披風小超人
        runners.slice().sort((a, b) => a.y - b.y).forEach(r => {
          const speedMag = Math.hypot(r.vx, r.vy);
          const running = speedMag > 12;
          const bounceY = running ? Math.abs(Math.sin(r.runPhase)) * 5 : 0;
          const squashX = running ? (1 + Math.sin(r.runPhase * 2) * 0.09) : 1;
          const squashY = running ? (1 - Math.sin(r.runPhase * 2) * 0.09) : 1;
          const leanTilt = Math.max(-0.18, Math.min(0.18, r.vx * 0.0008));

          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.beginPath();
          ctx.ellipse(r.x, r.y + 15, Math.max(8, 16 - bounceY * 0.5), 7, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.translate(r.x, r.y - bounceY);
          ctx.rotate(leanTilt);
          ctx.scale(squashX, squashY);

          // 飄揚小披風
          ctx.fillStyle = r.light;
          ctx.beginPath();
          ctx.moveTo(-6, 0);
          ctx.lineTo(-24, 10 + Math.sin(elapsed * 14 + r.laneIdx) * 4);
          ctx.lineTo(-18, -6);
          ctx.closePath();
          ctx.fill();

          api.draw.glossyBall(ctx, 0, 0, 17, r.hex, '#FFFFFF');
          api.draw.cuteFace(ctx, 2, 1, 12, r.isPlayer ? 'excited' : 'happy');
          ctx.restore();

          // 背在身後隨奔跑慣性微晃的高光積木塔
          const lagDir = -Math.sign(r.vx || 1);
          for (let s = 0; s < r.stack; s++) {
            const inertiaSway = lagDir * Math.min(7, s * 0.45 * (speedMag / 180));
            const waveSway = Math.sin(elapsed * 9 + s * 0.45 + r.laneIdx) * Math.min(4.5, s * 0.35);
            const topPop = (s === r.stack - 1 && r.pickPulse > 0) ? (r.pickPulse * 4) : 0;
            api.draw.roundRect(ctx, r.x - 20 + inertiaSway + waveSway, r.y - 19 - s * 7 - bounceY * 0.7 - topPop, 21, 8, 3, r.hex, '#FFFFFF', 1.5);
            api.draw.roundRect(ctx, r.x - 17 + inertiaSway + waveSway, r.y - 17.5 - s * 7 - bounceY * 0.7 - topPop, 15, 2.5, 1, 'rgba(255,255,255,0.42)');
          }

          if (r.isPlayer) {
            api.draw.text(ctx, `👑 藍隊 (${r.stack})`, r.x, r.y - 28 - r.stack * 7 - bounceY * 0.5, 15, '#FEF08A', 'center', '#1E3A8A', 4);
          }
        });

        // 連鋪橋速度線、衝擊波光環與終點彩紙
        if (bridgeBurstTimer > 0) {
          drawSpeedLines(ctx, api.W, api.H, bridgeBurstTimer * 1.4, elapsed, '#BAE6FD');
        }
        rings.forEach(r => drawShockwaveRing(ctx, r.x, r.y, r.t / r.dur, r.maxR, r.color, 4.5));
        updateAndDrawConfetti(ctx, confetti, 0, elapsed);
      });
    }
  });

  // ===========================================================================
  // 037 方塊消消爆 8x8 (Block Blast 冠軍) — 王牌代表作 3A 升級
  // ===========================================================================
  registerGame({
    id: 'g037',
    num: 37,
    title: '方塊消消爆 8x8',
    category: 'poki',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'Block Blast 冠軍',
    icon: '🟧',
    bgmTrack: 7,
    controlsHint: '用滑鼠拖曳下方的彩色方塊組合擺進 8×8 棋盤，湊滿整橫列或整直行立即消除爆星星！',
    rulesText: '8×8 棋盤加上下方每次發 3 個彩色方塊組合，拖曳擺進棋盤空格，湊滿任意整橫列或整直行立即消除爆星星，累積達關卡目標分數過關！',
    setup(api) {
      const lv = api.level;
      const goalScore = 180 + lv * 85;
      let score = 0;
      let combo = 0;
      let magicBombs = 2;

      safeCleanupIntensity(api);
      safeSetIntensity(0.28);

      const N = 8;
      const CELL = 37;
      const BX = Math.floor((api.W - N * CELL) / 2);
      const BY = 46;

      const board = Array.from({ length: N }, () => new Array(N).fill(null));
      // 放置瞬間果凍壓扁回彈動畫陣列 (1 -> 0)
      const cellBounce = Array.from({ length: N }, () => new Array(N).fill(0));

      // 次世代消除視覺特效（橫縱雷射掃光、立體糖果玻璃碎片、星爆光環、彩帶）
      const laserBeams = [];
      const candyShards = [];
      const shockRings = [];
      const confetti = [];

      const SHAPES = [
        { cells: [[0, 0]], color: '#FACC15' },
        { cells: [[0, 0], [0, 1]], color: '#38BDF8' },
        { cells: [[0, 0], [1, 0]], color: '#38BDF8' },
        { cells: [[0, 0], [0, 1], [0, 2]], color: '#F97316' },
        { cells: [[0, 0], [1, 0], [2, 0]], color: '#F97316' },
        { cells: [[0, 0], [0, 1], [1, 0], [1, 1]], color: '#22C55E' },
        { cells: [[0, 0], [1, 0], [1, 1]], color: '#EC4899' },
        { cells: [[0, 1], [1, 0], [1, 1]], color: '#EC4899' },
        { cells: [[0, 0], [0, 1], [0, 2], [1, 1]], color: '#A855F7' },
        { cells: [[0, 0], [1, 0], [2, 0], [2, 1]], color: '#EF4444' },
        { cells: [[0, 0], [0, 1], [0, 2], [0, 3]], color: '#06B6D4' },
        { cells: [[0, 0], [1, 0], [2, 0], [3, 0]], color: '#06B6D4' }
      ];

      // 高關卡開局預擺幾顆彩色方塊增添變化
      if (lv >= 3) {
        const preCount = Math.min(10, lv);
        for (let i = 0; i < preCount; i++) {
          const r = Math.floor(Math.random() * N);
          const c = Math.floor(Math.random() * N);
          board[r][c] = SHAPES[i % SHAPES.length].color;
        }
      }

      function canPlaceAt(shape, r0, c0) {
        for (let i = 0; i < shape.cells.length; i++) {
          const r = r0 + shape.cells[i][0];
          const c = c0 + shape.cells[i][1];
          if (r < 0 || r >= N || c < 0 || c >= N || board[r][c] !== null) return false;
        }
        return true;
      }

      function canPlaceAnywhere(shape) {
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            if (canPlaceAt(shape, r, c)) return true;
          }
        }
        return false;
      }

      // 拖曳預覽即時計算：若在此落子，哪些整行整列會被消除（高光預警！）
      function getPreviewClearLines(shape, r0, c0) {
        const placedSet = new Set();
        for (let i = 0; i < shape.cells.length; i++) {
          placedSet.add(`${r0 + shape.cells[i][0]},${c0 + shape.cells[i][1]}`);
        }
        const rows = [];
        const cols = [];
        for (let r = 0; r < N; r++) {
          let full = true;
          for (let c = 0; c < N; c++) {
            if (board[r][c] === null && !placedSet.has(`${r},${c}`)) { full = false; break; }
          }
          if (full) rows.push(r);
        }
        for (let c = 0; c < N; c++) {
          let full = true;
          for (let r = 0; r < N; r++) {
            if (board[r][c] === null && !placedSet.has(`${r},${c}`)) { full = false; break; }
          }
          if (full) cols.push(c);
        }
        return { rows, cols };
      }

      function spawnCandyShards(cx, cy, color) {
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2 + Math.random() * 0.8;
          const spd = 95 + Math.random() * 175;
          candyShards.push({
            x: cx + (Math.random() - 0.5) * 14,
            y: cy + (Math.random() - 0.5) * 14,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 75,
            size: 5.5 + Math.random() * 5.5,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 14,
            color: k === 0 ? '#FFFFFF' : (color || '#FACC15'),
            life: 0.58 + Math.random() * 0.3,
            maxLife: 0.88
          });
        }
      }

      let tray = [];
      let dragging = null;
      const DRAG_LIFT = 34;

      function dealTray() {
        tray = [];
        const maxIdx = lv <= 2 ? 8 : SHAPES.length;
        const slotX = [235, 400, 565];
        for (let i = 0; i < 3; i++) {
          let chosen = SHAPES[Math.floor(Math.random() * maxIdx)];
          if (i < 2 && !canPlaceAnywhere(chosen)) {
            const fitList = SHAPES.filter(s => canPlaceAnywhere(s));
            chosen = fitList.length > 0 ? fitList[Math.floor(Math.random() * fitList.length)] : SHAPES[0];
          }
          const maxR = Math.max(...chosen.cells.map(p => p[0])) + 1;
          const maxC = Math.max(...chosen.cells.map(p => p[1])) + 1;
          tray.push({
            shape: chosen,
            rows: maxR,
            cols: maxC,
            homeX: slotX[i],
            homeY: 428,
            x: slotX[i],
            y: 428,
            popIn: 1.0,
            used: false
          });
        }
      }
      dealTray();

      function triggerMagicBomb(isAuto) {
        if (magicBombs <= 0) return false;
        magicBombs--;
        for (let r = 2; r <= 5; r++) {
          for (let c = 2; c <= 5; c++) {
            if (board[r][c]) {
              const cx = BX + c * CELL + CELL / 2;
              const cy = BY + r * CELL + CELL / 2;
              spawnCandyShards(cx, cy, board[r][c]);
              api.particles(cx, cy, board[r][c], 5);
              board[r][c] = null;
            }
          }
        }
        api.sfx('boom');
        safeHitstop(api, 0.04);
        safeFlash(api, '#FBCFE8', 0.28);
        safeShake(api, 5);
        shockRings.push({ x: BX + N * CELL * 0.5, y: BY + N * CELL * 0.5, t: 0, dur: 0.55, maxR: 155, color: '#EC4899' });
        api.popupText(400, 195, isAuto ? '💥 魔法錘自動救援清場！' : '💥 中央 4×4 清空！', '#EC4899');
        api.speak('魔法錘幫你清出棋盤空間囉！');
        syncBombHotspot();
        return true;
      }

      function syncBombHotspot() {
        api.clearHotspots();
        if (magicBombs > 0) {
          api.addHotspot('magic_bomb', 584, 175, 184, 62, `魔法清場錘，剩餘 ${magicBombs} 次`, () => {
            triggerMagicBomb(false);
          }, false);
        }
      }
      syncBombHotspot();

      api.setScore(score, `目標 ${goalScore} 分`);
      api.setPrompt('把下面的彩色方塊拖進 8×8 棋盤，湊滿整橫排或整直行就能消除爆星星！', true);

      function getSnapCoord(piece) {
        const topLeftX = piece.x - (piece.cols * CELL) / 2;
        const topLeftY = piece.y - DRAG_LIFT - (piece.rows * CELL) / 2;
        const exactC = (topLeftX - BX) / CELL;
        const exactR = (topLeftY - BY) / CELL;
        const baseC = Math.round(exactC);
        const baseR = Math.round(exactR);
        if (canPlaceAt(piece.shape, baseR, baseC)) return { r0: baseR, c0: baseC };

        let best = null;
        let bestDist = 0.62;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = baseR + dr;
            const nc = baseC + dc;
            const d = Math.hypot(nr - exactR, nc - exactC);
            if (d < bestDist && canPlaceAt(piece.shape, nr, nc)) {
              bestDist = d;
              best = { r0: nr, c0: nc };
            }
          }
        }
        return best;
      }

      function checkLinesAndScore(placedPiece) {
        score += placedPiece.shape.cells.length * 5;

        const fullRows = [];
        const fullCols = [];
        for (let r = 0; r < N; r++) {
          if (board[r].every(cell => cell !== null)) fullRows.push(r);
        }
        for (let c = 0; c < N; c++) {
          let full = true;
          for (let r = 0; r < N; r++) {
            if (board[r][c] === null) { full = false; break; }
          }
          if (full) fullCols.push(c);
        }

        const lineCount = fullRows.length + fullCols.length;
        if (lineCount > 0) {
          combo++;
          // 產生橫向與縱向高能雷射光掃＋糖果玻璃碎片四散！
          fullRows.forEach(r => {
            laserBeams.push({ dir: 'row', idx: r, color: placedPiece.shape.color, t: 0, dur: 0.42 });
            for (let c = 0; c < N; c++) {
              const cx = BX + c * CELL + CELL * 0.5;
              const cy = BY + r * CELL + CELL * 0.5;
              spawnCandyShards(cx, cy, board[r][c] || '#FACC15');
              api.particles(cx, cy, board[r][c] || '#FACC15', 7);
              board[r][c] = null;
            }
          });
          fullCols.forEach(c => {
            laserBeams.push({ dir: 'col', idx: c, color: placedPiece.shape.color, t: 0, dur: 0.42 });
            for (let r = 0; r < N; r++) {
              if (board[r][c] !== null) {
                const cx = BX + c * CELL + CELL * 0.5;
                const cy = BY + r * CELL + CELL * 0.5;
                spawnCandyShards(cx, cy, board[r][c]);
                api.particles(cx, cy, board[r][c], 7);
                board[r][c] = null;
              }
            }
          });

          const pts = lineCount * 45 + (lineCount > 1 ? lineCount * 25 : 0) + (combo > 1 ? combo * 20 : 0);
          score += pts;
          api.sfx('magic');

          // 五聲升調連消音階＋多重連消電影頓幀閃光！
          const baseNote = Math.min(7, combo + lineCount - 1);
          playPentaNote(api, baseNote, 0.14, 'triangle');
          if (lineCount >= 2 || combo >= 2) {
            playPentaNote(api, baseNote + 2, 0.16, 'triangle');
            if (lineCount >= 3 || combo >= 3) playPentaNote(api, baseNote + 4, 0.2, 'sine');
            safeHitstop(api, 0.048);
            safeFlash(api, '#FEF08A', Math.min(0.32, 0.18 + lineCount * 0.05));
            safeShake(api, Math.min(6, 2.8 + lineCount * 1.4));
            shockRings.push({ x: BX + N * CELL * 0.5, y: BY + N * CELL * 0.5, t: 0, dur: 0.56, maxR: 165, color: '#FACC15' });
          } else {
            safeFlash(api, '#E0F2FE', 0.14);
            safeShake(api, 2.4);
            shockRings.push({ x: BX + N * CELL * 0.5, y: BY + N * CELL * 0.5, t: 0, dur: 0.44, maxR: 110, color: placedPiece.shape.color });
          }

          const msg = lineCount >= 2 ? `🌟 ${lineCount} 排超級連消 +${pts}！` : `✨ 雷射消除 +${pts}！`;
          api.popupText(400, 195, msg, '#F59E0B');
          if (lineCount >= 2 || combo >= 2) {
            api.speak(lineCount >= 2 ? '太強了！一次消除好幾排！' : `連續消除 ${combo} 次！好棒！`);
          }
        } else {
          combo = 0;
          api.sfx('pop');
          playPentaNote(api, 1, 0.08, 'sine');
        }

        safeSetIntensity(0.28 + Math.min(0.68, combo * 0.18 + (score / goalScore) * 0.35));
        api.setScore(score, `目標 ${goalScore} 分`);
        if (score >= goalScore) {
          safeHitstop(api, 0.05);
          safeFlash(api, '#FEF08A', 0.3);
          spawnConfettiBurst(confetti, 400, 195, 48);
          api.winLevel(3, score, `太聰明了！拿到 ${score} 分完美通過方塊消消爆！`);
          return;
        }

        if (tray.every(t => t.used)) {
          dealTray();
        }

        const remaining = tray.filter(t => !t.used);
        if (remaining.length > 0 && remaining.every(t => !canPlaceAnywhere(t.shape))) {
          if (magicBombs > 0) {
            triggerMagicBomb(true);
            if (remaining.every(t => !canPlaceAnywhere(t.shape))) {
              dealTray();
            }
          } else {
            api.loseLevel('棋盤塞滿放不下新方塊囉！盡量湊滿整橫排或整直行消除騰出空間吧！');
          }
        }
      }

      api.onPointerDown((px, py) => {
        for (let i = 0; i < tray.length; i++) {
          const t = tray[i];
          if (t.used) continue;
          if (Math.hypot(px - t.homeX, py - t.homeY) < 68) {
            dragging = t;
            dragging.x = px;
            dragging.y = py;
            api.sfx('click');
            break;
          }
        }
      });

      api.onPointerMove((px, py) => {
        if (dragging) {
          dragging.x = px;
          dragging.y = py;
        }
      });

      api.onPointerUp(() => {
        if (!dragging) return;
        const snap = getSnapCoord(dragging);
        if (snap) {
          // 放置方塊並觸發每格果凍壓扁回彈動畫！
          dragging.shape.cells.forEach(([dr, dc]) => {
            const rr = snap.r0 + dr;
            const cc = snap.c0 + dc;
            board[rr][cc] = dragging.shape.color;
            cellBounce[rr][cc] = 1.0;
          });
          dragging.used = true;
          const placed = dragging;
          dragging = null;
          checkLinesAndScore(placed);
        } else {
          api.sfx('bounce');
          dragging = null;
        }
      });

      api.onUpdate((dt, elapsed) => {
        tray.forEach(t => {
          if (t.popIn > 0) t.popIn = Math.max(0, t.popIn - dt * 4.5);
          if (t.used || t === dragging) return;
          t.x += (t.homeX - t.x) * Math.min(1, dt * 15);
          t.y += (t.homeY - t.y) * Math.min(1, dt * 15);
        });
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            if (cellBounce[r][c] > 0) {
              cellBounce[r][c] = Math.max(0, cellBounce[r][c] - dt * 4.2);
            }
          }
        }
        for (let i = laserBeams.length - 1; i >= 0; i--) {
          laserBeams[i].t += dt;
          if (laserBeams[i].t >= laserBeams[i].dur) laserBeams.splice(i, 1);
        }
        for (let i = candyShards.length - 1; i >= 0; i--) {
          const sh = candyShards[i];
          sh.vy += 520 * dt;
          sh.x += sh.vx * dt;
          sh.y += sh.vy * dt;
          sh.rot += sh.vrot * dt;
          sh.life -= dt;
          if (sh.life <= 0) candyShards.splice(i, 1);
        }
        for (let i = shockRings.length - 1; i >= 0; i--) {
          shockRings[i].t += dt;
          if (shockRings[i].t >= shockRings[i].dur) shockRings.splice(i, 1);
        }
        updateAndDrawConfetti(null, confetti, dt, elapsed);
      });

      function drawBlockCell(ctx, x, y, size, color, alpha, highlightPulse) {
        ctx.save();
        if (alpha !== undefined && alpha !== 1) ctx.globalAlpha = alpha;
        api.draw.roundRect(ctx, x + 2, y + 3, size - 4, size - 4, 7, 'rgba(0,0,0,0.24)');
        api.draw.roundRect(ctx, x + 1.5, y + 1.5, size - 3, size - 3, 7, color, highlightPulse ? '#FEF08A' : '#FFFFFF', highlightPulse ? 2.8 : 2);
        // 糖果寶石頂部柔光高光與底部微暗立體斜角
        api.draw.roundRect(ctx, x + 5, y + 4, Math.max(6, size - 10), Math.max(4, (size - 8) * 0.34), 3.5, 'rgba(255,255,255,0.52)');
        api.draw.roundRect(ctx, x + 5, y + size - 7.5, Math.max(6, size - 10), 3.5, 2, 'rgba(0,0,0,0.16)');
        if (highlightPulse) {
          ctx.globalAlpha = (alpha || 1) * (0.28 + 0.25 * highlightPulse);
          api.draw.roundRect(ctx, x + 2, y + 2, size - 4, size - 4, 6, '#FEF08A');
        }
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'space', elapsed);

        // 預先計算拖曳中的落點與「即將消除整行整列預警」
        let activeSnap = null;
        let previewClear = { rows: [], cols: [] };
        if (dragging) {
          activeSnap = getSnapCoord(dragging);
          if (activeSnap) {
            previewClear = getPreviewClearLines(dragging.shape, activeSnap.r0, activeSnap.c0);
          }
        }
        const willClearCount = previewClear.rows.length + previewClear.cols.length;
        const warnPulse = 0.5 + 0.5 * Math.sin(elapsed * 14);

        // 左側計分看板（附進度條與動態連擊火焰）
        api.draw.roundRect(ctx, 26, 65, 196, 250, 22, 'rgba(255,255,255,0.94)', '#38BDF8', 4);
        api.draw.text(ctx, '🎯 關卡目標', 124, 98, 20, '#0284C7');
        api.draw.text(ctx, `${goalScore} 分`, 124, 132, 30, '#D97706');
        api.draw.text(ctx, '目前得分', 124, 174, 18, '#475569');
        api.draw.text(ctx, `${score}`, 124, 210, 34, '#16A34A');
        // 目標迷你進度條
        const sProg = Math.max(0, Math.min(1, score / goalScore));
        api.draw.roundRect(ctx, 44, 236, 160, 14, 7, '#E2E8F0');
        api.draw.roundRect(ctx, 44, 236, Math.max(12, 160 * sProg), 14, 7, '#22C55E');
        if (combo >= 2) {
          api.draw.text(ctx, `🔥 連擊 x${combo}`, 124, 280, 22, '#EF4444');
        } else if (willClearCount > 0) {
          api.draw.text(ctx, `✨ 預告消除 ${willClearCount} 排`, 124, 280, 17, '#D97706');
        }

        // 右側道具看板
        api.draw.roundRect(ctx, 576, 65, 200, 250, 22, 'rgba(255,255,255,0.94)', '#A855F7', 4);
        api.draw.text(ctx, '✨ 救命法寶', 676, 102, 20, '#7E22CE');
        api.draw.text(ctx, '塞滿時可點下方清場', 676, 138, 16, '#475569');
        api.draw.pillButton(ctx, 584, 175, 184, 62, `💣 清場錘 (${magicBombs})`, magicBombs > 0 ? '#EC4899' : '#94A3B8', '#FFFFFF', false);

        // 中央 8x8 寶石棋盤（外框發光＋即消預警呼吸光框）
        if (willClearCount > 0) {
          drawRadialGlow(ctx, BX + N * CELL * 0.5, BY + N * CELL * 0.5, N * CELL * 0.65, 'rgba(250,204,21,0.22)', 'rgba(250,204,21,0)');
        }
        api.draw.roundRect(ctx, BX - 10, BY - 10, N * CELL + 20, N * CELL + 20, 18, '#0F172A', willClearCount > 0 ? '#FACC15' : '#38BDF8', 4);

        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            const cx = BX + c * CELL;
            const cy = BY + r * CELL;
            const inWarn = previewClear.rows.includes(r) || previewClear.cols.includes(c);
            api.draw.roundRect(ctx, cx + 2, cy + 2, CELL - 4, CELL - 4, 6, inWarn ? '#475569' : '#1E293B', inWarn ? '#FEF08A' : '#334155', inWarn ? 1.8 : 1);
            if (board[r][c]) {
              const bVal = cellBounce[r][c];
              if (bVal > 0) {
                // 果凍壓扁回彈曲線
                const wave = Math.sin(bVal * Math.PI * 2.2) * bVal;
                const sx = 1 + wave * 0.22;
                const sy = 1 - wave * 0.22;
                ctx.save();
                ctx.translate(cx + CELL * 0.5, cy + CELL * 0.5);
                ctx.scale(sx, sy);
                drawBlockCell(ctx, -CELL * 0.5, -CELL * 0.5, CELL, board[r][c], 1, inWarn ? warnPulse : 0);
                ctx.restore();
              } else {
                drawBlockCell(ctx, cx, cy, CELL, board[r][c], 1, inWarn ? warnPulse : 0);
              }
            }
          }
        }

        // 即時整行整列消除高光預警光帶！
        if (willClearCount > 0) {
          ctx.save();
          previewClear.rows.forEach(r => {
            const ry = BY + r * CELL;
            ctx.fillStyle = `rgba(250, 204, 21, ${(0.18 + warnPulse * 0.2).toFixed(2)})`;
            ctx.fillRect(BX, ry + 1, N * CELL, CELL - 2);
            ctx.strokeStyle = `rgba(254, 240, 138, ${(0.7 + warnPulse * 0.3).toFixed(2)})`;
            ctx.lineWidth = 3;
            ctx.strokeRect(BX + 1, ry + 1, N * CELL - 2, CELL - 2);
          });
          previewClear.cols.forEach(c => {
            const cx = BX + c * CELL;
            ctx.fillStyle = `rgba(250, 204, 21, ${(0.18 + warnPulse * 0.2).toFixed(2)})`;
            ctx.fillRect(cx + 1, BY, CELL - 2, N * CELL);
            ctx.strokeStyle = `rgba(254, 240, 138, ${(0.7 + warnPulse * 0.3).toFixed(2)})`;
            ctx.lineWidth = 3;
            ctx.strokeRect(cx + 1, BY + 1, CELL - 2, N * CELL - 2);
          });
          ctx.restore();
        }

        // 拖曳預覽方塊柔和發光
        if (dragging && activeSnap) {
          const glowAlpha = 0.48 + 0.16 * Math.sin(elapsed * 10);
          dragging.shape.cells.forEach(([dr, dc]) => {
            const gx = BX + (activeSnap.c0 + dc) * CELL;
            const gy = BY + (activeSnap.r0 + dr) * CELL;
            drawRadialGlow(ctx, gx + CELL * 0.5, gy + CELL * 0.5, CELL * 0.72, willClearCount > 0 ? 'rgba(254,240,138,0.5)' : 'rgba(255,255,255,0.34)', 'rgba(255,255,255,0)');
            drawBlockCell(ctx, gx, gy, CELL, dragging.shape.color, glowAlpha, willClearCount > 0 ? warnPulse : 0);
          });
        }

        // 整行整列消除橫縱雷射光掃！
        laserBeams.forEach(lb => {
          const p = Math.min(1, lb.t / lb.dur);
          const alpha = Math.max(0, 1 - p);
          const thickness = Math.max(2, CELL * (1.05 - p * 0.72));
          ctx.save();
          if (lb.dir === 'row') {
            const cy = BY + (lb.idx + 0.5) * CELL;
            ctx.globalAlpha = alpha * 0.55;
            ctx.fillStyle = lb.color;
            ctx.fillRect(BX - 12, cy - thickness * 0.75, N * CELL + 24, thickness * 1.5);
            ctx.globalAlpha = alpha * 0.95;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(BX - 6, cy - thickness * 0.28, N * CELL + 12, thickness * 0.56);
            // 掃光移動光斑
            const scanX = BX + p * N * CELL;
            drawRadialGlow(ctx, scanX, cy, 34, 'rgba(255,255,255,0.9)', 'rgba(250,204,21,0)');
          } else {
            const cx = BX + (lb.idx + 0.5) * CELL;
            ctx.globalAlpha = alpha * 0.55;
            ctx.fillStyle = lb.color;
            ctx.fillRect(cx - thickness * 0.75, BY - 12, thickness * 1.5, N * CELL + 24);
            ctx.globalAlpha = alpha * 0.95;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(cx - thickness * 0.28, BY - 6, thickness * 0.56, N * CELL + 12);
            const scanY = BY + p * N * CELL;
            drawRadialGlow(ctx, cx, scanY, 34, 'rgba(255,255,255,0.9)', 'rgba(250,204,21,0)');
          }
          ctx.restore();
        });

        // 糖果碎片四散層與星爆光環
        candyShards.forEach(sh => {
          const alpha = Math.max(0, sh.life / sh.maxLife);
          ctx.save();
          ctx.translate(sh.x, sh.y);
          ctx.rotate(sh.rot);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = sh.color;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.4;
          const hs = sh.size * 0.5;
          ctx.fillRect(-hs, -hs, sh.size, sh.size);
          ctx.strokeRect(-hs, -hs, sh.size, sh.size);
          ctx.restore();
        });
        shockRings.forEach(r => drawShockwaveRing(ctx, r.x, r.y, r.t / r.dur, r.maxR, r.color, 6));

        // 下方 3 格待選方塊托盤（新發牌彈出動畫）
        api.draw.roundRect(ctx, 135, 362, 530, 124, 22, 'rgba(255,255,255,0.94)', '#FACC15', 4);
        tray.forEach(t => {
          if (t.used || t === dragging) return;
          const mini = 23;
          const scaleIn = t.popIn > 0 ? Math.max(0.2, 1 - t.popIn * 0.55 + Math.sin(t.popIn * Math.PI) * 0.2) : 1;
          ctx.save();
          ctx.translate(t.x, t.y);
          ctx.scale(scaleIn, scaleIn);
          const sx = -(t.cols * mini) / 2;
          const sy = -(t.rows * mini) / 2;
          t.shape.cells.forEach(([dr, dc]) => {
            drawBlockCell(ctx, sx + dc * mini, sy + dr * mini, mini, t.shape.color, 1, 0);
          });
          ctx.restore();
        });

        // 正在拖曳中的方塊組（帶立體懸空投影與高光）
        if (dragging) {
          const sx = dragging.x - (dragging.cols * CELL) / 2;
          const sy = dragging.y - DRAG_LIFT - (dragging.rows * CELL) / 2;
          // 柔和懸空投影
          ctx.save();
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          dragging.shape.cells.forEach(([dr, dc]) => {
            api.draw.roundRect(ctx, sx + dc * CELL + 6, sy + dr * CELL + 12, CELL - 6, CELL - 6, 7, 'rgba(0,0,0,0.22)');
          });
          ctx.restore();
          dragging.shape.cells.forEach(([dr, dc]) => {
            drawBlockCell(ctx, sx + dc * CELL, sy + dr * CELL, CELL, dragging.shape.color, 0.96, willClearCount > 0 ? warnPulse * 0.6 : 0);
          });
        }

        updateAndDrawConfetti(ctx, confetti, 0, elapsed);
      });
    }
  });

  // ===========================================================================
  // 038 小動物過馬路 (Crossy Road 經典) — 王牌代表作 3A 升級
  // ===========================================================================
  registerGame({
    id: 'g038',
    num: 38,
    title: '小動物過馬路',
    category: 'poki',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 5–12歲',
    sourceTag: 'Crossy Road 經典',
    icon: '🐔',
    bgmTrack: 0,
    controlsHint: '方向鍵、下方按鈕或點擊畫面往前跳，閃過彩色小車並跳上河面漂流木抵達安全屋！',
    rulesText: '一步步帶可愛小雞往前跳，閃過馬路上的彩色小車並跳上河面漂流木，平安抵達頂端綠草安全屋過關！',
    setup(api) {
      const lv = api.level;
      api.enableDPad('udlr');
      safeCleanupIntensity(api);
      safeSetIntensity(0.26);

      const ROW_H = 48;
      const COLS = 13;
      const CELL_W = 50;
      const LEFT_X = (api.W - COLS * CELL_W) / 2;
      const totalRows = 11 + lv * 2;

      const CAR_STYLES = [
        { body: '#EF4444', roof: '#FCA5A5', w: 58, kind: 'sedan' },
        { body: '#FACC15', roof: '#FEF08A', w: 60, kind: 'taxi' },
        { body: '#3B82F6', roof: '#93C5FD', w: 64, kind: 'suv' },
        { body: '#F97316', roof: '#FDE68A', w: 76, kind: 'bus' }
      ];

      // 建立從第 0 排（起點）到第 totalRows 排（頂端星門安全屋）的地形資料
      const lanes = [];
      for (let r = 0; r <= totalRows; r++) {
        if (r <= 1) {
          lanes.push({ r, type: 'grass', trees: r === 0 ? [0, 12] : [], cars: [], logs: [], pads: [], coinCol: -1 });
        } else if (r >= totalRows - 1) {
          lanes.push({ r, type: 'goal', trees: [], cars: [], logs: [], pads: [], coinCol: -1 });
        } else if (r % 4 === 0) {
          const trees = [];
          for (let c = 0; c < COLS; c++) {
            if (c !== 6 && c !== 5 && c !== 7 && Math.random() < 0.25) trees.push(c);
          }
          lanes.push({ r, type: 'grass', trees, cars: [], logs: [], pads: [], coinCol: 6 });
        } else if (r % 4 === 3) {
          const dir = r % 2 === 0 ? 1 : -1;
          const spd = (56 + lv * 6) * dir;
          const logs = [];
          const logW = 148;
          for (let k = 0; k < 3; k++) {
            logs.push({ x: LEFT_X + k * 255, w: logW, vx: spd });
          }
          // 河面裝飾漂浮小浮萍與迷你荷花（視覺生態細節）
          const pads = [
            { x: 42 + (r * 73) % 180, hasLotus: r % 2 === 1 },
            { x: 560 + (r * 47) % 180, hasLotus: r % 2 === 0 }
          ];
          lanes.push({ r, type: 'river', trees: [], cars: [], logs, pads, coinCol: -1 });
        } else {
          const dir = r % 2 === 0 ? 1 : -1;
          const spd = (82 + lv * 9 + (r % 3) * 14) * dir;
          const cars = [];
          const count = 2 + (lv >= 6 && r % 2 === 0 ? 1 : 0);
          const spacing = 760 / count;
          for (let k = 0; k < count; k++) {
            const st = CAR_STYLES[(r + k) % CAR_STYLES.length];
            cars.push({
              x: LEFT_X + k * spacing + (r * 37) % 90,
              w: st.w,
              vx: spd,
              style: st
            });
          }
          lanes.push({ r, type: 'road', trees: [], cars, logs: [], pads: [], coinCol: Math.floor(Math.random() * 9) + 2 });
        }
      }

      let curRow = 1;
      let px = LEFT_X + 6 * CELL_W + CELL_W / 2;
      let fromRow = 1;
      let fromX = px;
      let hopAnim = 0;
      let landSquash = 0;
      let hopStreak = 0;
      let hopChainTimer = 0;
      let lives = 3;
      let invuln = 0;
      let score = 0;
      let camRow = 1;

      // 小腳印塵埃、水珠、衝擊光環與終點彩帶
      const footprints = [];
      const shockRings = [];
      const confetti = [];

      function rowScreenY(r) {
        return 415 - (r - camRow) * ROW_H;
      }

      function spawnFootDust(x, row, isWater) {
        footprints.push({ x, row, isWater, t: 0, dur: 0.55 });
        for (let k = 0; k < 4; k++) {
          const ang = Math.random() * Math.PI * 2;
          footprints.push({
            x: x + Math.cos(ang) * 7,
            row,
            isDust: true,
            vx: Math.cos(ang) * 32,
            vy: Math.sin(ang) * 14 - 16,
            r: 3 + Math.random() * 2.5,
            color: isWater ? '#E0F2FE' : 'rgba(255,255,255,0.78)',
            t: 0,
            dur: 0.34
          });
        }
      }

      function respawnSafe(reason) {
        if (invuln > 0) return;
        lives--;
        hopStreak = 0;
        api.sfx('wrong');
        safeShake(api, 4.5);
        safeFlash(api, '#FCA5A5', 0.2);
        api.particles(px, rowScreenY(curRow), '#EF4444', 18);
        if (lives <= 0) {
          api.loseLevel(reason);
          return;
        }
        invuln = 1.2;
        while (curRow > 1 && lanes[curRow].type !== 'grass') curRow--;
        px = LEFT_X + 6 * CELL_W + CELL_W / 2;
        fromRow = curRow;
        fromX = px;
        hopAnim = 0;
        api.popupText(px, rowScreenY(curRow) - 24, `小心！剩 ${lives} 顆❤️`, '#EF4444');
        api.speak(reason);
      }

      function tryHop(dr, dc) {
        const nr = Math.max(0, Math.min(totalRows, curRow + dr));
        let nx = px + dc * CELL_W;
        nx = Math.max(LEFT_X + 22, Math.min(LEFT_X + COLS * CELL_W - 22, nx));

        const targetLane = lanes[nr];
        if (targetLane.type === 'grass') {
          const targetCol = Math.floor((nx - LEFT_X) / CELL_W);
          if (targetLane.trees.includes(targetCol)) {
            api.sfx('bounce');
            safeShake(api, 1.5);
            return;
          }
          nx = LEFT_X + targetCol * CELL_W + CELL_W / 2;
        }

        spawnFootDust(px, curRow, lanes[curRow].type === 'river');
        fromRow = curRow;
        fromX = px;
        curRow = nr;
        px = nx;
        hopAnim = 1;

        // 連跳節奏加速五聲音階！
        if (dr > 0) {
          if (hopChainTimer > 0) hopStreak = Math.min(10, hopStreak + 1);
          else hopStreak = 1;
          hopChainTimer = 0.72;
          playPentaNote(api, Math.min(10, hopStreak), 0.09, 'triangle');
          if (hopStreak >= 4 && hopStreak % 2 === 0) {
            api.popupText(px, rowScreenY(curRow) - 26, `⚡ 連跳 x${hopStreak}！`, '#FACC15');
          }
        } else {
          hopStreak = 0;
        }
        api.sfx('jump');

        // 吃玉米金幣
        if (targetLane.coinCol >= 0) {
          const cx = LEFT_X + targetLane.coinCol * CELL_W + CELL_W / 2;
          if (Math.abs(px - cx) < 34) {
            targetLane.coinCol = -1;
            score += 20;
            api.sfx('coin');
            playPentaNote(api, 6, 0.12, 'triangle');
            shockRings.push({ x: cx, row: curRow, t: 0, dur: 0.38, maxR: 38, color: '#FACC15' });
            api.particles(cx, rowScreenY(curRow), '#FACC15', 14);
          }
        }

        const progRatio = Math.min(1, curRow / Math.max(1, totalRows - 1));
        safeSetIntensity(0.26 + progRatio * 0.45 + Math.min(0.28, hopStreak * 0.05));
        api.setScore(`進度 ${Math.min(100, Math.round(progRatio * 100))}%`, '抵達頂端星門安全屋');

        if (targetLane.type === 'goal') {
          safeHitstop(api, 0.045);
          safeFlash(api, '#FEF08A', 0.3);
          safeShake(api, 3.8);
          playPentaNote(api, 5, 0.12);
          playPentaNote(api, 7, 0.16);
          playPentaNote(api, 10, 0.24);
          shockRings.push({ x: px, row: curRow, t: 0, dur: 0.65, maxR: 110, color: '#FACC15' });
          spawnConfettiBurst(confetti, px, rowScreenY(curRow) - 10, 44);
          api.winLevel(3, score + 150 + lv * 20, '咯咯咯！小雞平安過馬路衝進綠草星門安全屋囉！');
        }
      }

      api.onKeyDown((k) => {
        if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') tryHop(1, 0);
        else if (k === 'ArrowDown' || k === 's' || k === 'S') tryHop(-1, 0);
        else if (k === 'ArrowLeft' || k === 'a' || k === 'A') tryHop(0, -1);
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') tryHop(0, 1);
      });

      let hopTouch = null;
      api.onPointerDown((x, y) => {
        hopTouch = { x, y, swiped: false };
      });
      api.onPointerMove((x, y) => {
        if (!hopTouch || hopTouch.swiped) return;
        const dx = x - hopTouch.x;
        const dy = y - hopTouch.y;
        if (Math.hypot(dx, dy) >= 22) {
          hopTouch.swiped = true;
          if (Math.abs(dx) > Math.abs(dy)) tryHop(0, dx > 0 ? 1 : -1);
          else tryHop(dy < 0 ? 1 : -1, 0);
        }
      });
      api.onPointerUp((x, y) => {
        if (hopTouch && !hopTouch.swiped) {
          const sy = rowScreenY(curRow);
          const dx = x - px;
          const dy = y - sy;
          if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 48) {
            tryHop(0, dx > 0 ? 1 : -1);
          } else if (dy > 58) {
            tryHop(-1, 0);
          } else {
            tryHop(1, 0);
          }
        }
        hopTouch = null;
      });

      api.setScore('進度 0%', '抵達頂端星門安全屋');
      api.setPrompt('按方向鍵或點擊畫面帶小雞一步步往前跳，閃開汽車並踩著漂流木過河！', true);

      api.onUpdate((dt, elapsed) => {
        if (hopChainTimer > 0) {
          hopChainTimer = Math.max(0, hopChainTimer - dt);
          if (hopChainTimer <= 0) hopStreak = 0;
        }
        if (hopAnim > 0) {
          hopAnim = Math.max(0, hopAnim - dt * 7.4);
          if (hopAnim === 0) {
            landSquash = 1.0;
            spawnFootDust(px, curRow, lanes[curRow].type === 'river');
          }
        }
        if (landSquash > 0) landSquash = Math.max(0, landSquash - dt * 6.5);
        if (invuln > 0) invuln = Math.max(0, invuln - dt);

        for (let i = footprints.length - 1; i >= 0; i--) {
          const f = footprints[i];
          f.t += dt;
          if (f.isDust) {
            f.x += f.vx * dt;
            f.row -= (f.vy * dt) / ROW_H;
          }
          if (f.t >= f.dur) footprints.splice(i, 1);
        }
        for (let i = shockRings.length - 1; i >= 0; i--) {
          shockRings[i].t += dt;
          if (shockRings[i].t >= shockRings[i].dur) shockRings.splice(i, 1);
        }
        updateAndDrawConfetti(null, confetti, dt, elapsed);

        const targetCam = Math.max(1, Math.min(totalRows - 6, curRow - 1.5));
        camRow += (targetCam - camRow) * Math.min(1, dt * 7);

        lanes.forEach(ln => {
          ln.cars.forEach(c => {
            c.x += c.vx * dt;
            if (c.vx > 0 && c.x > api.W + 70) c.x = -70;
            if (c.vx < 0 && c.x < -70) c.x = api.W + 70;
          });
          ln.logs.forEach(lg => {
            lg.x += lg.vx * dt;
            if (lg.vx > 0 && lg.x > api.W + 40) lg.x = -lg.w - 40;
            if (lg.vx < 0 && lg.x + lg.w < -40) lg.x = api.W + 40;
          });
        });

        const curLane = lanes[curRow];
        if (curLane.type === 'road') {
          for (let i = 0; i < curLane.cars.length; i++) {
            const c = curLane.cars[i];
            if (Math.abs(px - c.x) < c.w * 0.5 + 8) {
              respawnSafe('叭叭！小心馬路上的小車車喔！');
              break;
            }
          }
        } else if (curLane.type === 'river') {
          let onLog = null;
          for (let i = 0; i < curLane.logs.length; i++) {
            const lg = curLane.logs[i];
            if (px >= lg.x - 10 && px <= lg.x + lg.w + 10) {
              onLog = lg;
              break;
            }
          }
          if (onLog) {
            px += onLog.vx * dt;
            fromX += onLog.vx * dt;
            if (px < LEFT_X - 10 || px > LEFT_X + COLS * CELL_W + 10) {
              api.sfx('splash');
              respawnSafe('哎呀！跟著漂流木漂太遠落水囉！');
            }
          } else if (hopAnim < 0.35) {
            api.sfx('splash');
            respawnSafe('噗通掉進河裡囉！過河時要對準棕色漂流木再跳喔！');
          }
        }
      });

      // 手繪 3A 精緻 2.5D 立體車輛（含柔和車頭光束燈、尾燈與高速移動風線）
      function draw3DCar(ctx, c, sy, elapsed) {
        const dir = c.vx >= 0 ? 1 : -1;
        const st = c.style;
        const hw = st.w * 0.5;
        ctx.save();
        ctx.translate(c.x, sy);
        if (dir < 0) ctx.scale(-1, 1);

        // 車尾後方高速移動風線
        const windShift = (elapsed * 90) % 16;
        ctx.strokeStyle = 'rgba(255,255,255,0.34)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-hw - 6, -8); ctx.lineTo(-hw - 18 - windShift * 0.4, -8);
        ctx.moveTo(-hw - 4, 4); ctx.lineTo(-hw - 14 - (16 - windShift) * 0.4, 4);
        ctx.stroke();

        // 車頭柔光扇形車燈光束
        const beamGrad = ctx.createLinearGradient(hw, 0, hw + 56, 0);
        beamGrad.addColorStop(0, 'rgba(254,240,138,0.44)');
        beamGrad.addColorStop(1, 'rgba(254,240,138,0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(hw - 2, -10);
        ctx.lineTo(hw + 56, -21);
        ctx.lineTo(hw + 56, 17);
        ctx.lineTo(hw - 2, 7);
        ctx.closePath();
        ctx.fill();

        // 車底立體地面投影
        ctx.fillStyle = 'rgba(15,23,42,0.38)';
        api.draw.roundRect(ctx, -hw + 2, -11, st.w, 29, 9, 'rgba(15,23,42,0.36)');

        // 車輪
        ctx.fillStyle = '#0F172A';
        api.draw.roundRect(ctx, -hw + 7, 10, 13, 6, 3, '#0F172A');
        api.draw.roundRect(ctx, hw - 20, 10, 13, 6, 3, '#0F172A');

        // 立體烤漆主車身與車頂高光
        api.draw.roundRect(ctx, -hw, -16, st.w, 28, 9, st.body, '#FFFFFF', 2);
        api.draw.roundRect(ctx, -hw + 4, -14, st.w - 8, 6, 3, 'rgba(255,255,255,0.32)');
        // 車頂棚與反光前擋風玻璃
        const cabinX = st.kind === 'bus' ? -hw + 6 : -hw + 12;
        const cabinW = st.kind === 'bus' ? st.w - 14 : st.w - 26;
        api.draw.roundRect(ctx, cabinX, -13, cabinW, 20, 6, st.roof, 'rgba(255,255,255,0.75)', 1.5);
        api.draw.roundRect(ctx, cabinX + cabinW - 11, -11, 9, 16, 3, '#BAE6FD');
        if (st.kind === 'taxi') {
          api.draw.roundRect(ctx, -7, -6, 14, 7, 2.5, '#0F172A', '#FEF08A', 1.2);
        }

        // 頭燈與紅色煞車尾燈
        api.draw.roundRect(ctx, hw - 4, -12, 4.5, 7, 2, '#FEF08A');
        api.draw.roundRect(ctx, hw - 4, 1, 4.5, 7, 2, '#FEF08A');
        api.draw.roundRect(ctx, -hw, -11, 3.5, 6, 1.5, '#FB7185');
        api.draw.roundRect(ctx, -hw, 1, 3.5, 6, 1.5, '#FB7185');
        ctx.restore();
      }

      // 手繪立體繪本圓樹
      function drawCuteTree(ctx, tx, ty) {
        ctx.save();
        ctx.translate(tx, ty);
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.beginPath();
        ctx.ellipse(0, 14, 17, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        api.draw.roundRect(ctx, -5, 1, 10, 14, 3, '#92400E', '#78350F', 1.5);
        api.draw.glossyBall(ctx, -8, -4, 12, '#16A34A', '#14532D');
        api.draw.glossyBall(ctx, 8, -4, 12, '#16A34A', '#14532D');
        api.draw.glossyBall(ctx, 0, -12, 14, '#22C55E', '#14532D');
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        ctx.fillStyle = '#4ADE80';
        ctx.fillRect(-60, 0, api.W + 120, api.H);

        lanes.forEach(ln => {
          const sy = rowScreenY(ln.r);
          if (sy < -60 || sy > api.H + 60) return;

          if (ln.type === 'grass') {
            ctx.fillStyle = ln.r % 2 === 0 ? '#86EFAC' : '#4ADE80';
            ctx.fillRect(-60, sy - ROW_H / 2, api.W + 120, ROW_H + 1);
            // 草地微小花朵點綴
            for (let f = 0; f < 4; f++) {
              const fx = LEFT_X + ((ln.r * 97 + f * 173) % (COLS * CELL_W));
              ctx.fillStyle = f % 2 === 0 ? '#FEF08A' : '#FFFFFF';
              ctx.beginPath();
              ctx.arc(fx, sy + ((f % 2) * 14 - 7), 3, 0, Math.PI * 2);
              ctx.fill();
            }
            ln.trees.forEach(tc => {
              drawCuteTree(ctx, LEFT_X + tc * CELL_W + CELL_W / 2, sy - 2);
            });
          } else if (ln.type === 'goal') {
            ctx.fillStyle = '#22C55E';
            ctx.fillRect(-60, sy - ROW_H / 2, api.W + 120, ROW_H + 1);
            if (ln.r === totalRows - 1) {
              // 終點閃耀彩虹星門與安全屋！
              drawRadialGlow(ctx, 400, sy - 6, 115 + Math.sin(elapsed * 4) * 10, 'rgba(250,204,21,0.42)', 'rgba(250,204,21,0)');
              ctx.save();
              ctx.strokeStyle = '#FEF08A';
              ctx.lineWidth = 4;
              ctx.setLineDash([8, 6]);
              ctx.beginPath();
              ctx.ellipse(400, sy, 182, 26, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
              api.draw.roundRect(ctx, LEFT_X + 148, sy - 22, 354, 42, 16, '#FEF08A', '#FFFFFF', 3);
              api.draw.star(ctx, LEFT_X + 168, sy - 1, 11, 5, 5, '#F59E0B', '#FFFFFF');
              api.draw.star(ctx, LEFT_X + 482, sy - 1, 11, 5, 5, '#F59E0B', '#FFFFFF');
              api.draw.text(ctx, '🏡 星門安全屋終點 🏁', 400, sy, 21, '#15803D');
            }
          } else if (ln.type === 'road') {
            ctx.fillStyle = '#334155';
            ctx.fillRect(-60, sy - ROW_H / 2, api.W + 120, ROW_H + 1);
            ctx.fillStyle = '#1E293B';
            ctx.fillRect(-60, sy - ROW_H / 2, api.W + 120, 3);
            ctx.fillStyle = 'rgba(255,255,255,0.48)';
            for (let x = -40; x < api.W + 40; x += 55) ctx.fillRect(x, sy - 2, 26, 4);
            ln.cars.forEach(c => draw3DCar(ctx, c, sy - 2, elapsed));
          } else if (ln.type === 'river') {
            const rivGrad = ctx.createLinearGradient(0, sy - ROW_H / 2, 0, sy + ROW_H / 2);
            rivGrad.addColorStop(0, '#0EA5E9');
            rivGrad.addColorStop(0.5, '#38BDF8');
            rivGrad.addColorStop(1, '#0284C7');
            ctx.fillStyle = rivGrad;
            ctx.fillRect(-60, sy - ROW_H / 2, api.W + 120, ROW_H + 1);

            // 河面流動水波高光線
            const flowDir = ln.logs.length > 0 && ln.logs[0].vx < 0 ? -1 : 1;
            ctx.strokeStyle = 'rgba(224,242,254,0.42)';
            ctx.lineWidth = 2;
            for (let w = 0; w < 6; w++) {
              const wx = (((w * 155 + elapsed * 38 * flowDir) % 920) + 920) % 920 - 60;
              const wy = sy - 10 + (w % 3) * 10;
              ctx.beginPath();
              ctx.moveTo(wx, wy);
              ctx.lineTo(wx + 28, wy);
              ctx.stroke();
            }

            // 河面翠綠小浮萍與粉紅荷花
            ln.pads.forEach((pd, pi) => {
              const pxPad = pd.x + Math.sin(elapsed * 2 + pi + ln.r) * 5;
              ctx.fillStyle = '#16A34A';
              ctx.beginPath();
              ctx.arc(pxPad, sy + 4, 11, 0.25, Math.PI * 1.9);
              ctx.lineTo(pxPad, sy + 4);
              ctx.closePath();
              ctx.fill();
              if (pd.hasLotus) {
                ctx.fillStyle = '#F472B6';
                ctx.beginPath();
                ctx.arc(pxPad, sy + 2, 4.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#FEF08A';
                ctx.beginPath();
                ctx.arc(pxPad, sy + 2, 2, 0, Math.PI * 2);
                ctx.fill();
              }
            });

            // 立體漂流木與 V 型水波紋尾流
            ln.logs.forEach(lg => {
              const wakeX = lg.vx >= 0 ? lg.x : (lg.x + lg.w);
              const wakeDir = lg.vx >= 0 ? -1 : 1;
              ctx.strokeStyle = 'rgba(255,255,255,0.68)';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.moveTo(wakeX, sy - 14); ctx.lineTo(wakeX + wakeDir * 16, sy - 18);
              ctx.moveTo(wakeX, sy + 14); ctx.lineTo(wakeX + wakeDir * 16, sy + 18);
              ctx.stroke();

              api.draw.roundRect(ctx, lg.x, sy - 13, lg.w, 32, 14, 'rgba(3,105,161,0.34)');
              api.draw.roundRect(ctx, lg.x, sy - 16, lg.w, 32, 14, '#92400E', '#FDE68A', 2.5);
              api.draw.roundRect(ctx, lg.x + 8, sy - 12, lg.w - 16, 6, 3, 'rgba(255,255,255,0.24)');
              // 木頭兩端年輪斷面
              ctx.fillStyle = '#FDE68A';
              ctx.beginPath();
              ctx.ellipse(lg.x + 8, sy, 5, 11, 0, 0, Math.PI * 2);
              ctx.ellipse(lg.x + lg.w - 8, sy, 5, 11, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#78350F';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(lg.x + 18, sy - 2); ctx.lineTo(lg.x + lg.w - 18, sy - 2);
              ctx.moveTo(lg.x + 28, sy + 7); ctx.lineTo(lg.x + lg.w - 28, sy + 7);
              ctx.stroke();
            });
          }

          if (ln.coinCol >= 0) {
            const cx = LEFT_X + ln.coinCol * CELL_W + CELL_W / 2;
            const cy = sy - 2 + Math.sin(elapsed * 4 + ln.r) * 3;
            drawRadialGlow(ctx, cx, cy, 22, 'rgba(250,204,21,0.42)', 'rgba(250,204,21,0)');
            api.draw.emoji(ctx, '🌽', cx, cy, 28);
          }
        });

        // 小腳印與塵埃水珠層
        footprints.forEach(f => {
          const p = Math.min(1, f.t / f.dur);
          const alpha = Math.max(0, 1 - p);
          const fy = rowScreenY(f.row);
          ctx.save();
          ctx.globalAlpha = alpha * 0.72;
          if (f.isDust) {
            ctx.fillStyle = f.color;
            ctx.beginPath();
            ctx.arc(f.x, fy, Math.max(0.5, f.r * (1 - p * 0.4)), 0, Math.PI * 2);
            ctx.fill();
          } else if (f.isWater) {
            ctx.strokeStyle = '#E0F2FE';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(f.x, fy + 8, Math.max(2, 8 + p * 18), Math.max(1, 3 + p * 6), 0, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            ctx.fillStyle = 'rgba(21,128,61,0.32)';
            ctx.beginPath();
            ctx.ellipse(f.x - 5, fy + 10, 3.5, 2.2, 0, 0, Math.PI * 2);
            ctx.ellipse(f.x + 5, fy + 10, 3.5, 2.2, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });

        // 繪製絲滑弧線跳躍＋落地壓扁回彈的手繪圓滾滾雪白小萌雞
        const interp = 1 - hopAnim;
        const drawRow = fromRow + (curRow - fromRow) * interp;
        const drawX = fromX + (px - fromX) * interp;
        const groundY = rowScreenY(drawRow);
        const hopHeight = Math.sin(hopAnim * Math.PI) * 24;
        const py = groundY - hopHeight;

        const squashX = landSquash > 0 ? (1 + Math.sin(landSquash * Math.PI) * 0.24) : (hopAnim > 0 ? 0.9 : 1 + Math.sin(elapsed * 5) * 0.03);
        const squashY = landSquash > 0 ? (1 - Math.sin(landSquash * Math.PI) * 0.22) : (hopAnim > 0 ? 1.14 : 1 - Math.sin(elapsed * 5) * 0.03);
        const wingFlap = hopAnim > 0 ? -0.45 * Math.sin(hopAnim * Math.PI) : Math.sin(elapsed * 7) * 0.1;

        if (invuln <= 0 || Math.floor(invuln * 12) % 2 === 0) {
          // 隨跳躍高度縮小的地面投影
          const shScale = Math.max(0.55, 1 - hopHeight * 0.015);
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.beginPath();
          ctx.ellipse(drawX, groundY + 13, 16 * shScale, 7 * shScale, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.translate(drawX, py - 2);
          ctx.scale(squashX, squashY);

          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.arc(-5, -18, 4.5, 0, Math.PI * 2);
          ctx.arc(0, -20, 5.2, 0, Math.PI * 2);
          ctx.arc(5, -18, 4.5, 0, Math.PI * 2);
          ctx.fill();

          api.draw.glossyBall(ctx, 0, 0, 18.5, '#FFFBEB', '#FACC15');
          // 拍動小黃翅膀
          ctx.save();
          ctx.rotate(wingFlap);
          api.draw.roundRect(ctx, -22, -2, 7.5, 10.5, 3.5, '#FEF08A', '#CA8A04', 1.5);
          ctx.restore();
          ctx.save();
          ctx.rotate(-wingFlap);
          api.draw.roundRect(ctx, 14.5, -2, 7.5, 10.5, 3.5, '#FEF08A', '#CA8A04', 1.5);
          ctx.restore();

          api.draw.cuteFace(ctx, 0, 0, 13, hopStreak >= 3 ? 'excited' : 'happy');
          ctx.fillStyle = '#F97316';
          ctx.beginPath();
          ctx.ellipse(0, 4, 4.5, 3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 光環與彩帶層
        shockRings.forEach(r => drawShockwaveRing(ctx, r.x, rowScreenY(r.row), r.t / r.dur, r.maxR, r.color, 5));
        updateAndDrawConfetti(ctx, confetti, 0, elapsed);

        // 右上角愛心顯示與連跳徽章
        api.draw.roundRect(ctx, api.W - 145, 14, 125, 38, 19, 'rgba(255,255,255,0.92)', '#EF4444', 3);
        api.draw.text(ctx, '❤️'.repeat(Math.max(0, lives)), api.W - 82, 34, 22, '#EF4444');
        if (hopStreak >= 2) {
          api.draw.roundRect(ctx, 20, 14, 146, 34, 17, 'rgba(254,240,138,0.94)', '#EA580C', 2.5);
          api.draw.text(ctx, `⚡ 連跳 x${hopStreak}`, 93, 31, 16, '#C2410C');
        }
      });
    }
  });

  // ===========================================================================
  // 039 一筆畫線救柴犬 (Save the Doge 爆款) — 王牌代表作 3A 升級
  // ===========================================================================
  registerGame({
    id: 'g039',
    num: 39,
    title: '一筆畫線救柴犬',
    category: 'poki',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: 'Save the Doge 爆款',
    icon: '🐕',
    bgmTrack: 8,
    controlsHint: '按住滑鼠左鍵一筆畫出堅固護罩保護柴犬，放開後撐過 5 秒不被小蜜蜂叮到就過關！',
    rulesText: '滑鼠一筆畫出堅固線條護罩，畫完後蜂窩飛出小蜜蜂衝撞護罩，只要成功保護可愛柴犬撐過 5 秒不被叮到就過關！',
    setup(api) {
      const lv = api.level;
      safeCleanupIntensity(api);
      safeSetIntensity(0.26);

      // 依關卡切換不同平台與蜂窩配置
      const LAYOUTS = [
        {
          platforms: [{ x: 220, y: 365, w: 360, h: 36 }],
          dog: { x: 400, y: 332 },
          hives: [{ x: 400, y: 95 }]
        },
        {
          platforms: [{ x: 200, y: 375, w: 400, h: 36 }],
          dog: { x: 400, y: 342 },
          hives: [{ x: 235, y: 110 }, { x: 565, y: 110 }]
        },
        {
          platforms: [{ x: 140, y: 320, w: 220, h: 32 }, { x: 440, y: 380, w: 220, h: 32 }],
          dog: { x: 250, y: 287 },
          hives: [{ x: 540, y: 115 }, { x: 250, y: 95 }]
        },
        {
          platforms: [{ x: 280, y: 360, w: 240, h: 36 }],
          dog: { x: 400, y: 327 },
          hives: [{ x: 185, y: 155 }, { x: 400, y: 88 }, { x: 615, y: 155 }]
        },
        {
          platforms: [{ x: 240, y: 295, w: 320, h: 30 }, { x: 160, y: 415, w: 480, h: 34 }],
          dog: { x: 400, y: 262 },
          hives: [{ x: 190, y: 115 }, { x: 610, y: 115 }]
        }
      ];

      const cfg = LAYOUTS[(lv - 1) % LAYOUTS.length];
      const dog = { x: cfg.dog.x, y: cfg.dog.y, r: 30, mood: 'happy' };
      const maxInk = 580;
      let inkUsed = 0;

      let phase = 'READY'; // 'READY' | 'DRAWING' | 'SIMULATING' | 'STUNG'
      const rawPts = [];
      let shieldOffset = { x: 0, y: 0, vx: 0, vy: 0 };
      let timer = 5.0;
      let lastWholeSec = 5;
      let bounceSfxCd = 0;
      let heartCd = 0;
      let penTip = { x: dog.x, y: dog.y - 60, active: false };
      const bees = [];

      // 次世代視覺粒子層（星光筆跡粒子、蜜蜂撞牆彈飛火星、受擊閃環、開心愛心、勝利煙火與彩帶）
      const inkSparkles = [];
      const hitSparks = [];
      const impactRings = [];
      const hearts = [];
      const fireworks = [];
      const confetti = [];

      api.setScore('準備畫線', '保護柴犬 5 秒');
      api.setPrompt('按住滑鼠左鍵「一筆畫個保護罩」把柴犬包起來，放開後撐過 5 秒就過關！', true);

      function canAddPoint(px, py) {
        if (Math.hypot(px - dog.x, py - dog.y) < dog.r - 4) return false;
        for (let i = 0; i < cfg.hives.length; i++) {
          if (Math.hypot(px - cfg.hives[i].x, py - cfg.hives[i].y) < 30) return false;
        }
        if (px < 248 && py < 50) return false;
        return py > 22 && py < api.H - 18 && px > 18 && px < api.W - 18;
      }

      function spawnVictoryFirework(fx, fy) {
        const cols = ['#FACC15', '#FB7185', '#38BDF8', '#4ADE80', '#A855F7', '#FFFFFF'];
        for (let i = 0; i < 20; i++) {
          const ang = (i / 20) * Math.PI * 2 + Math.random() * 0.15;
          const spd = 85 + Math.random() * 145;
          fireworks.push({
            x: fx, y: fy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 30,
            r: 3 + Math.random() * 2.5,
            color: cols[i % cols.length],
            life: 0.75 + Math.random() * 0.35,
            maxLife: 1.1
          });
        }
        impactRings.push({ x: fx, y: fy, t: 0, dur: 0.55, maxR: 88, color: '#FACC15' });
      }

      function releaseBees() {
        phase = 'SIMULATING';
        penTip.active = false;
        dog.mood = 'happy';
        timer = 5.0;
        lastWholeSec = 5;
        safeSetIntensity(0.55);
        const beeTotal = 5 + lv;
        for (let i = 0; i < beeTotal; i++) {
          const hv = cfg.hives[i % cfg.hives.length];
          const ang = (i / beeTotal) * Math.PI * 2;
          bees.push({
            x: hv.x + Math.cos(ang) * 14,
            y: hv.y + Math.sin(ang) * 14,
            vx: Math.cos(ang) * 120,
            vy: 80 + Math.sin(ang) * 80,
            r: 13,
            seed: Math.random() * 10,
            trail: []
          });
        }
        api.sfx('pop');
        playPentaNote(api, 3, 0.12);
        api.speak('小蜜蜂飛出來囉！撐住五秒鐘！');
      }

      api.onPointerDown((px, py) => {
        if (phase !== 'READY') return;
        if (!canAddPoint(px, py)) return;
        phase = 'DRAWING';
        rawPts.length = 0;
        rawPts.push({ x: px, y: py });
        penTip = { x: px, y: py, active: true };
        inkUsed = 0;
        api.sfx('click');
      });

      api.onPointerMove((px, py) => {
        if (phase !== 'DRAWING') return;
        const last = rawPts[rawPts.length - 1];
        const d = Math.hypot(px - last.x, py - last.y);
        if (d >= 8 && inkUsed + d <= maxInk && canAddPoint(px, py)) {
          rawPts.push({ x: px, y: py });
          inkUsed += d;
          penTip = { x: px, y: py, active: true };
          // 星光魔法筆尖沿路灑落能量光塵
          inkSparkles.push({
            x: px + (Math.random() - 0.5) * 10,
            y: py + (Math.random() - 0.5) * 10,
            vx: (Math.random() - 0.5) * 42,
            vy: -24 - Math.random() * 34,
            r: 2.5 + Math.random() * 2.5,
            color: Math.random() < 0.5 ? '#FEF08A' : '#38BDF8',
            life: 0.45,
            maxLife: 0.45
          });
          if (rawPts.length % 4 === 0) api.sfx('hover');
        }
        if (inkUsed >= maxInk - 8 && rawPts.length >= 3) {
          releaseBees();
        }
      });

      api.onPointerUp(() => {
        if (phase !== 'DRAWING') return;
        penTip.active = false;
        if (rawPts.length < 3) {
          rawPts.length = 0;
          inkUsed = 0;
          phase = 'READY';
          return;
        }
        releaseBees();
      });

      api.onUpdate((dt, elapsed) => {
        if (bounceSfxCd > 0) bounceSfxCd = Math.max(0, bounceSfxCd - dt);

        // 更新所有局部粒子層（不論 READY / DRAWING / SIMULATING / STUNG 皆順滑播放）
        for (let i = inkSparkles.length - 1; i >= 0; i--) {
          const s = inkSparkles[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= dt;
          if (s.life <= 0) inkSparkles.splice(i, 1);
        }
        for (let i = hitSparks.length - 1; i >= 0; i--) {
          const s = hitSparks[i];
          s.vy += 320 * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= dt;
          if (s.life <= 0) hitSparks.splice(i, 1);
        }
        for (let i = impactRings.length - 1; i >= 0; i--) {
          impactRings[i].t += dt;
          if (impactRings[i].t >= impactRings[i].dur) impactRings.splice(i, 1);
        }
        for (let i = hearts.length - 1; i >= 0; i--) {
          const h = hearts[i];
          h.y -= 34 * dt;
          h.x += Math.sin(elapsed * 5 + h.phase) * 14 * dt;
          h.life -= dt;
          if (h.life <= 0) hearts.splice(i, 1);
        }
        for (let i = fireworks.length - 1; i >= 0; i--) {
          const fw = fireworks[i];
          fw.vy += 240 * dt;
          fw.x += fw.vx * dt;
          fw.y += fw.vy * dt;
          fw.life -= dt;
          if (fw.life <= 0) fireworks.splice(i, 1);
        }
        updateAndDrawConfetti(null, confetti, dt, elapsed);

        if (phase !== 'SIMULATING') return;

        // 記錄蜜蜂飛行高速殘影座標
        for (let b = 0; b < bees.length; b++) {
          const bee = bees[b];
          bee.trail.push({ x: bee.x, y: bee.y });
          if (bee.trail.length > 5) bee.trail.shift();
        }

        // 使用 3 次物理子步進確保高速小蜜蜂絕不穿模穿透線條！
        const subSteps = 3;
        const sdt = dt / subSteps;
        let minBeeDist = Infinity;

        for (let step = 0; step < subSteps; step++) {
          shieldOffset.vy += 380 * sdt;
          shieldOffset.vx *= Math.pow(0.15, sdt);
          shieldOffset.x += shieldOffset.vx * sdt;
          shieldOffset.y += shieldOffset.vy * sdt;

          for (let i = 0; i < rawPts.length; i++) {
            const wx = rawPts[i].x + shieldOffset.x;
            const wy = rawPts[i].y + shieldOffset.y;
            for (let p = 0; p < cfg.platforms.length; p++) {
              const pl = cfg.platforms[p];
              if (wx >= pl.x - 5 && wx <= pl.x + pl.w + 5 && wy >= pl.y - 6 && wy <= pl.y + 18) {
                shieldOffset.y -= (wy - (pl.y - 6));
                if (shieldOffset.vy > 0) shieldOffset.vy = 0;
              }
            }
            if (wy > api.H - 22) {
              shieldOffset.y -= (wy - (api.H - 22));
              if (shieldOffset.vy > 0) shieldOffset.vy = 0;
            }
            if (wx < 16) { shieldOffset.x += (16 - wx); shieldOffset.vx = Math.max(0, shieldOffset.vx); }
            if (wx > api.W - 16) { shieldOffset.x -= (wx - (api.W - 16)); shieldOffset.vx = Math.min(0, shieldOffset.vx); }

            const dDog = Math.hypot(wx - dog.x, wy - dog.y);
            if (dDog < dog.r + 7 && dDog > 0.01) {
              const overlap = dog.r + 7 - dDog;
              shieldOffset.x += ((wx - dog.x) / dDog) * overlap * 0.5;
              shieldOffset.y += ((wy - dog.y) / dDog) * overlap * 0.5;
              if (shieldOffset.vy > 0) shieldOffset.vy *= 0.2;
            }
          }

          for (let b = 0; b < bees.length; b++) {
            const bee = bees[b];
            const toDogX = dog.x - bee.x;
            const toDogY = dog.y - bee.y;
            const distDog = Math.hypot(toDogX, toDogY) || 1;
            if (distDog < minBeeDist) minBeeDist = distDog;

            const swirl = Math.sin(elapsed * 7 + bee.seed) * 140;
            const ax = (toDogX / distDog) * 440 + (-toDogY / distDog) * swirl;
            const ay = (toDogY / distDog) * 440 + (toDogX / distDog) * swirl;
            bee.vx = (bee.vx + ax * sdt) * Math.pow(0.55, sdt);
            bee.vy = (bee.vy + ay * sdt) * Math.pow(0.55, sdt);
            const spd = Math.hypot(bee.vx, bee.vy);
            if (spd > 235) {
              bee.vx = (bee.vx / spd) * 235;
              bee.vy = (bee.vy / spd) * 235;
            }

            bee.x += bee.vx * sdt;
            bee.y += bee.vy * sdt;

            if (bee.x < 20) { bee.x = 20; bee.vx = Math.abs(bee.vx); }
            if (bee.x > api.W - 20) { bee.x = api.W - 20; bee.vx = -Math.abs(bee.vx); }
            if (bee.y < 25) { bee.y = 25; bee.vy = Math.abs(bee.vy); }
            if (bee.y > api.H - 20) { bee.y = api.H - 20; bee.vy = -Math.abs(bee.vy); }

            cfg.platforms.forEach(pl => {
              if (bee.x > pl.x - 8 && bee.x < pl.x + pl.w + 8 && bee.y > pl.y - 10 && bee.y < pl.y + pl.h + 8) {
                if (bee.y < pl.y + pl.h / 2) { bee.y = pl.y - 10; bee.vy = -Math.abs(bee.vy) * 0.7; }
                else { bee.y = pl.y + pl.h + 8; bee.vy = Math.abs(bee.vy) * 0.7; }
              }
            });

            // 蜜蜂撞上能量護罩線段反彈＋彈飛火星與受擊能量環！
            const minDist = bee.r + 7;
            for (let i = 0; i < rawPts.length - 1; i++) {
              const x1 = rawPts[i].x + shieldOffset.x;
              const y1 = rawPts[i].y + shieldOffset.y;
              const x2 = rawPts[i + 1].x + shieldOffset.x;
              const y2 = rawPts[i + 1].y + shieldOffset.y;
              const cp = closestPointOnSegment(bee.x, bee.y, x1, y1, x2, y2);
              const dx = bee.x - cp.x;
              const dy = bee.y - cp.y;
              const d = Math.hypot(dx, dy);
              if (d < minDist) {
                const nx = d > 0.001 ? dx / d : 0;
                const ny = d > 0.001 ? dy / d : -1;
                bee.x = cp.x + nx * (minDist + 1);
                bee.y = cp.y + ny * (minDist + 1);
                const dot = bee.vx * nx + bee.vy * ny;
                if (dot < 0) {
                  bee.vx -= 1.75 * dot * nx;
                  bee.vy -= 1.75 * dot * ny;
                  shieldOffset.vx -= nx * 8;
                  shieldOffset.vy -= ny * 6;
                  // 撞擊點迸發火星與局部能量閃環
                  if (hitSparks.length < 48 && Math.abs(dot) > 45) {
                    for (let k = 0; k < 4; k++) {
                      hitSparks.push({
                        x: cp.x, y: cp.y,
                        vx: nx * (65 + Math.random() * 90) + (Math.random() - 0.5) * 90,
                        vy: ny * (65 + Math.random() * 90) - 35 + (Math.random() - 0.5) * 70,
                        r: 2.2 + Math.random() * 2,
                        color: k % 2 === 0 ? '#FEF08A' : '#38BDF8',
                        life: 0.28 + Math.random() * 0.14,
                        maxLife: 0.42
                      });
                    }
                    if (impactRings.length < 8) {
                      impactRings.push({ x: cp.x, y: cp.y, t: 0, dur: 0.26, maxR: 28, color: '#38BDF8' });
                    }
                    if (bounceSfxCd <= 0) {
                      bounceSfxCd = 0.09;
                      api.sfx('bounce');
                      safeShake(api, 1.5);
                    }
                  }
                }
              }
            }

            // 檢查是否叮到柴犬
            if (Math.hypot(bee.x - dog.x, bee.y - dog.y) < dog.r + bee.r - 4) {
              phase = 'STUNG';
              dog.mood = 'cry';
              api.sfx('wrong');
              safeShake(api, 5);
              safeFlash(api, '#FCA5A5', 0.25);
              api.particles(dog.x, dog.y, '#EF4444', 22);
              api.setTimeout(() => {
                api.loseLevel('哎呀！小蜜蜂從縫隙鑽進去叮到柴犬啦！試著畫個大圓圈或倒 U 型護罩把柴犬密密包起來吧！');
              }, 650);
              return;
            }
          }
        }

        // 柴犬情緒即時反應：安全受保護時開心飄出粉紅愛心，蜜蜂靠近時緊張流冷汗！
        if (minBeeDist < 74) {
          dog.mood = 'nervous';
        } else {
          dog.mood = 'happy';
          heartCd -= dt;
          if (heartCd <= 0) {
            heartCd = 0.55;
            hearts.push({
              x: dog.x + (Math.random() - 0.5) * 28,
              y: dog.y - 30,
              phase: Math.random() * Math.PI * 2,
              life: 0.95,
              maxLife: 0.95
            });
          }
        }

        timer = Math.max(0, timer - dt);
        const curWhole = Math.ceil(timer);
        if (curWhole < lastWholeSec && curWhole > 0) {
          lastWholeSec = curWhole;
          playPentaNote(api, 7 - curWhole, 0.09, 'sine');
        }
        safeSetIntensity(0.45 + (1 - timer / 5) * 0.45);
        api.setScore(`撐住 ${timer.toFixed(1)} 秒`, '不被叮到即過關');
        if (timer <= 0) {
          dog.mood = 'cool';
          safeHitstop(api, 0.045);
          safeFlash(api, '#FEF08A', 0.28);
          safeShake(api, 3.6);
          playPentaNote(api, 5, 0.12);
          playPentaNote(api, 7, 0.16);
          playPentaNote(api, 10, 0.24);
          spawnVictoryFirework(dog.x - 120, 145);
          spawnVictoryFirework(dog.x + 120, 135);
          spawnVictoryFirework(dog.x, 110);
          spawnConfettiBurst(confetti, dog.x, dog.y - 30, 44);
          const inkBonus = Math.round((maxInk - inkUsed) * 0.2);
          api.winLevel(3, 160 + lv * 20 + inkBonus, '汪汪！護罩超堅固，成功保護可愛柴犬撐過 5 秒囉！');
        }
      });

      // 純手繪生動立體黃金蜂窩
      function drawGoldenHive(ctx, hx, hy, shake) {
        ctx.save();
        ctx.translate(hx, hy);

        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-34, -36);
        ctx.quadraticCurveTo(0, -31, 30, -38);
        ctx.stroke();

        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, -33);
        ctx.lineTo(shake, -24);
        ctx.stroke();

        ctx.fillStyle = '#22C55E';
        ctx.strokeStyle = '#15803D';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(-16, -39, 9, 4.5, -0.4, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(16, -40, 8.5, 4.2, 0.45, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();

        ctx.translate(shake, 0);

        const layers = [
          { y: -17, rx: 17, ry: 8, col: '#FBBF24' },
          { y: -7, rx: 25, ry: 10, col: '#F59E0B' },
          { y: 5, rx: 23, ry: 10, col: '#FBBF24' },
          { y: 16, rx: 15, ry: 8, col: '#D97706' }
        ];
        layers.forEach(ly => {
          ctx.fillStyle = ly.col;
          ctx.strokeStyle = '#92400E';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(0, ly.y, ly.rx, ly.ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.38)';
          ctx.beginPath();
          ctx.ellipse(-ly.rx * 0.3, ly.y - 2.5, ly.rx * 0.35, 2.5, -0.1, 0, Math.PI * 2);
          ctx.fill();
        });

        ctx.fillStyle = '#451A03';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 3, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(6, 26, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 純手繪超萌立體柴犬（含搖擺捲捲尾巴、週期性自然眨眼、雙耳微動、紅項圈金鈴鐺與四種情緒）
      function drawCuteShiba(ctx, dx, dy, r, mood, elapsed) {
        const bounce = mood === 'cool' ? -Math.abs(Math.sin(elapsed * 10)) * 9 : Math.sin(elapsed * 4) * 2;
        const tailWag = Math.sin(elapsed * (mood === 'nervous' ? 18 : 9)) * (mood === 'cry' ? 0.08 : 0.38);
        const earTwitch = mood === 'nervous' ? Math.sin(elapsed * 24) * 2.2 : Math.sin(elapsed * 3) * 0.8;
        const isBlink = (mood === 'happy') && ((elapsed % 3.4) > 3.24);

        ctx.save();
        ctx.translate(dx, dy + bounce);

        // 地面柔和投影
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath();
        ctx.ellipse(0, r + 2 - bounce * 0.5, r * 0.85, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // 背後開心搖擺的捲捲柴犬小尾巴！
        ctx.save();
        ctx.translate(r * 0.85, 10);
        ctx.rotate(tailWag);
        ctx.strokeStyle = '#9A3412';
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(4, -6, 10, 0.3, Math.PI * 1.45, true);
        ctx.stroke();
        ctx.strokeStyle = '#FB923C';
        ctx.lineWidth = 5.5;
        ctx.stroke();
        ctx.restore();

        // 尖尖立體雙耳（帶緊張抖動）
        [[-1, -0.28], [1, 0.28]].forEach(([sideSign]) => {
          ctx.fillStyle = '#EA580C';
          ctx.strokeStyle = '#9A3412';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(sideSign * 8, -18);
          ctx.lineTo(sideSign * (26 + earTwitch), -34 + earTwitch);
          ctx.lineTo(sideSign * 27, -10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath();
          ctx.moveTo(sideSign * 12, -17);
          ctx.lineTo(sideSign * (23 + earTwitch * 0.8), -29 + earTwitch * 0.8);
          ctx.lineTo(sideSign * 23, -13);
          ctx.closePath();
          ctx.fill();
        });

        // 圓滾滾橘黃柴犬大臉
        const fGrad = ctx.createRadialGradient(-6, -8, 4, 0, 0, r);
        fGrad.addColorStop(0, '#FDBA74');
        fGrad.addColorStop(0.55, '#FB923C');
        fGrad.addColorStop(1, '#EA580C');
        ctx.fillStyle = fGrad;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 經典柴犬雪白雙頰與下巴毛色
        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        ctx.ellipse(-11, 9, 13, 12, -0.2, 0, Math.PI * 2);
        ctx.ellipse(11, 9, 13, 12, 0.2, 0, Math.PI * 2);
        ctx.ellipse(0, 12, 14, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        // 招牌奶油白圓點豆豆眉
        ctx.beginPath();
        ctx.ellipse(-9, -12, 4, 2.5, -0.2, 0, Math.PI * 2);
        ctx.ellipse(9, -12, 4, 2.5, 0.2, 0, Math.PI * 2);
        ctx.fill();

        // 紅色項圈與金色小鈴鐺
        api.draw.roundRect(ctx, -18, r - 6, 36, 8, 4, '#EF4444', '#FFFFFF', 1.8);
        api.draw.glossyBall(ctx, 0, r - 1, 5.5, '#FACC15', '#B45309');

        // 粉紅腮紅
        ctx.fillStyle = 'rgba(251,113,133,0.52)';
        ctx.beginPath();
        ctx.ellipse(-16, 4, 5, 3, 0, 0, Math.PI * 2);
        ctx.ellipse(16, 4, 5, 3, 0, 0, Math.PI * 2);
        ctx.fill();

        // 依狀態繪製生動眼睛與嘴巴（含自然眨眼動畫）
        if (mood === 'cool') {
          api.draw.roundRect(ctx, -21, -9, 18, 11, 4, '#0F172A', '#FFFFFF', 1.8);
          api.draw.roundRect(ctx, 3, -9, 18, 11, 4, '#0F172A', '#FFFFFF', 1.8);
          // 墨鏡斜角亮反光
          ctx.strokeStyle = 'rgba(255,255,255,0.65)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-17, -6); ctx.lineTo(-11, -1);
          ctx.moveTo(7, -6); ctx.lineTo(13, -1);
          ctx.stroke();
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(-3, -4); ctx.lineTo(3, -4); ctx.stroke();
        } else if (mood === 'cry') {
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(-10, -3, 4.5, Math.PI * 0.1, Math.PI * 0.9);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(10, -3, 4.5, Math.PI * 0.1, Math.PI * 0.9);
          ctx.stroke();
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.ellipse(-13, 4, 3, 5, 0.2, 0, Math.PI * 2);
          ctx.ellipse(13, 4, 3, 5, -0.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (isBlink) {
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(-10, -4, 4.2, Math.PI * 1.1, Math.PI * 1.9);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(10, -4, 4.2, Math.PI * 1.1, Math.PI * 1.9);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(-10, -4, 4.3, 0, Math.PI * 2);
          ctx.arc(10, -4, 4.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(-11.3, -5.5, 1.7, 0, Math.PI * 2);
          ctx.arc(8.7, -5.5, 1.7, 0, Math.PI * 2);
          ctx.fill();

          if (mood === 'nervous') {
            ctx.fillStyle = '#38BDF8';
            ctx.beginPath();
            ctx.ellipse(21, -10 + Math.sin(elapsed * 14) * 2, 3.2, 5.5, 0.15, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.ellipse(0, 3, 4.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        if (mood === 'happy' || mood === 'cool') {
          if (mood === 'happy') {
            ctx.fillStyle = '#FB7185';
            ctx.beginPath();
            ctx.arc(0, 10, 4.5, 0, Math.PI);
            ctx.fill();
          }
          ctx.beginPath();
          ctx.arc(-4.2, 7.5, 4.2, 0.1 * Math.PI, 0.95 * Math.PI);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(4.2, 7.5, 4.2, 0.05 * Math.PI, 0.9 * Math.PI);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(0, 12, 4.5, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        }
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'meadow', elapsed);

        // 前兩關給新手半透明虛線畫法參考
        if (lv <= 2 && phase === 'READY') {
          ctx.save();
          ctx.strokeStyle = 'rgba(37,99,235,0.38)';
          ctx.lineWidth = 6;
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.arc(dog.x, dog.y + 18, 72, Math.PI * 1.05, Math.PI * -0.05, false);
          ctx.stroke();
          api.draw.text(ctx, '✏️ 沿著虛線一筆畫個圓弧罩住柴犬！', dog.x, dog.y - 74, 18, '#1D4ED8', 'center', '#FFFFFF', 4);
          ctx.restore();
        }

        // 繪製平台木塊
        cfg.platforms.forEach(pl => {
          api.draw.roundRect(ctx, pl.x, pl.y + 4, pl.w, pl.h, 12, 'rgba(0,0,0,0.15)');
          api.draw.roundRect(ctx, pl.x, pl.y, pl.w, pl.h, 12, '#D97706', '#78350F', 4);
          api.draw.roundRect(ctx, pl.x + 4, pl.y + 3, pl.w - 8, 10, 5, '#4ADE80');
        });

        // 繪製手繪黃金蜂窩與橫向樹枝
        cfg.hives.forEach((hv, i) => {
          const shake = phase === 'READY' || phase === 'DRAWING' ? Math.sin(elapsed * 14 + i) * 3 : 0;
          drawGoldenHive(ctx, hv.x, hv.y, shake);
        });

        // 模擬倒數中：柴犬周圍渲染 360° 能量倒數防護罩光環！
        if (phase === 'SIMULATING') {
          const frac = Math.max(0, Math.min(1, timer / 5.0));
          const finalStretch = timer <= 1.5;
          drawRadialGlow(ctx, dog.x, dog.y, 56, finalStretch ? 'rgba(250,204,21,0.28)' : 'rgba(56,189,248,0.22)', 'rgba(56,189,248,0)');
          ctx.save();
          ctx.strokeStyle = 'rgba(255,255,255,0.3)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(dog.x, dog.y, 44, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = finalStretch ? '#FACC15' : '#38BDF8';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(dog.x, dog.y, 44, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
          ctx.stroke();
          ctx.restore();
        }

        // 繪製手繪超萌柴犬與動態表情
        drawCuteShiba(ctx, dog.x, dog.y, dog.r, dog.mood, elapsed);

        // 安全被保護時柴犬頭上飄升的開心小愛心
        hearts.forEach(h => {
          const alpha = Math.max(0, h.life / h.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha;
          api.draw.text(ctx, '❤️', h.x, h.y, 16, '#FB7185');
          ctx.restore();
        });

        // 繪製玩家一筆畫出的「三層發光能量筆觸護罩」＋沿線流光星點
        if (rawPts.length > 1) {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          const buildPath = () => {
            ctx.beginPath();
            rawPts.forEach((p, idx) => {
              const wx = p.x + shieldOffset.x;
              const wy = p.y + shieldOffset.y;
              if (idx === 0) ctx.moveTo(wx, wy);
              else ctx.lineTo(wx, wy);
            });
          };

          // 外層青藍能量光暈
          ctx.lineWidth = 21;
          ctx.strokeStyle = 'rgba(56,189,248,0.32)';
          buildPath();
          ctx.stroke();

          // 中層厚實深邃星甲邊框
          ctx.lineWidth = 14;
          ctx.strokeStyle = '#1E3A8A';
          buildPath();
          ctx.stroke();

          // 內層發光亮藍能量體與純白高光芯線
          ctx.lineWidth = 8;
          ctx.strokeStyle = '#38BDF8';
          buildPath();
          ctx.stroke();

          ctx.lineWidth = 2.6;
          ctx.strokeStyle = '#E0F2FE';
          buildPath();
          ctx.stroke();

          // 沿護罩流動的能量光珠
          const flowIdx = Math.floor((elapsed * 28) % rawPts.length);
          const fp = rawPts[flowIdx];
          if (fp) {
            drawRadialGlow(ctx, fp.x + shieldOffset.x, fp.y + shieldOffset.y, 14, 'rgba(254,240,138,0.9)', 'rgba(56,189,248,0)');
          }
          ctx.restore();
        }

        // 繪製中旋轉星光筆尖與灑落星塵
        inkSparkles.forEach(s => {
          const alpha = Math.max(0, s.life / s.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, Math.max(0.5, s.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
        if (phase === 'DRAWING' && penTip.active) {
          drawRadialGlow(ctx, penTip.x, penTip.y, 24, 'rgba(254,240,138,0.75)', 'rgba(56,189,248,0)');
          ctx.save();
          ctx.translate(penTip.x, penTip.y);
          ctx.rotate(elapsed * 8);
          api.draw.star(ctx, 0, 0, 12, 5, 5, '#FEF08A', '#0284C7');
          ctx.restore();
        }

        // 繪製帶高速殘影與振翅光暈的小蜜蜂群
        bees.forEach((b, bi) => {
          // 高速飛行殘影尾流
          for (let ti = 0; ti < b.trail.length; ti++) {
            const pt = b.trail[ti];
            const ratio = (ti + 1) / (b.trail.length + 1);
            ctx.save();
            ctx.globalAlpha = ratio * 0.28;
            ctx.fillStyle = '#FACC15';
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, Math.max(1, 9 * ratio), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          ctx.save();
          ctx.translate(b.x, b.y);
          const wingFlap = Math.sin(elapsed * 34 + bi) * 3.5;
          ctx.fillStyle = 'rgba(255,255,255,0.88)';
          ctx.beginPath();
          ctx.ellipse(-5, -10 + wingFlap, 7, 4.2, -0.45, 0, Math.PI * 2);
          ctx.ellipse(5, -10 - wingFlap, 7, 4.2, 0.45, 0, Math.PI * 2);
          ctx.fill();
          api.draw.emoji(ctx, '🐝', 0, 0, 27, Math.atan2(b.vy, b.vx) * 0.18);
          ctx.restore();
        });

        // 蜜蜂撞牆彈飛火星、受擊能量環與勝利煙火彩帶
        hitSparks.forEach(s => {
          const alpha = Math.max(0, s.life / s.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, Math.max(0.5, s.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
        impactRings.forEach(r => drawShockwaveRing(ctx, r.x, r.y, r.t / r.dur, r.maxR, r.color, 4));
        fireworks.forEach(fw => {
          const alpha = Math.max(0, fw.life / fw.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = fw.color;
          ctx.beginPath();
          ctx.arc(fw.x, fw.y, Math.max(0.5, fw.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
        updateAndDrawConfetti(ctx, confetti, 0, elapsed);

        // 左上方墨水進度條與 5 秒倒數大鐘（徹底避開所有蜂窩樹枝！）
        if (phase === 'READY' || phase === 'DRAWING') {
          const inkPct = Math.max(0, 1 - inkUsed / maxInk);
          api.draw.roundRect(ctx, 24, 14, 236, 32, 16, 'rgba(255,255,255,0.96)', '#1E293B', 3);
          api.draw.roundRect(ctx, 28, 18, Math.max(14, 228 * inkPct), 24, 12, '#3B82F6');
          api.draw.text(ctx, `防護墨水 ${Math.round(inkPct * 100)}%`, 142, 30, 15, '#FFFFFF', 'center', '#1E3A8A', 3.5);
        } else {
          api.draw.roundRect(ctx, 24, 14, 178, 44, 22, '#FEF08A', '#EF4444', 4);
          api.draw.text(ctx, `⏱️ ${timer.toFixed(1)} 秒`, 113, 36, 25, '#DC2626');
        }
      });
    }
  });

  // ===========================================================================
  // 040 火焰彈跳灌籃王 (Poki 籃球爆款 Flappy Dunk)
  // ===========================================================================
  registerGame({
    id: 'g040',
    num: 40,
    title: '火焰彈跳灌籃王',
    category: 'poki',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 5–12歲',
    sourceTag: 'Poki 籃球爆款',
    icon: '⛹️',
    bgmTrack: 3,
    controlsHint: '點擊畫面或按空白鍵讓翅膀籃球拍動飛起，從上方精準穿入左右交替籃框得分！',
    rulesText: '點擊畫面讓帶翅膀的籃球拍動飛起，從上方精準穿入左右交替出現的籃框得分，連續空心入網還會點燃黃金火焰喔！',
    setup(api) {
      const lv = api.level;
      const goalDunks = 5 + lv;
      let dunks = 0;
      let score = 0;
      let streak = 0;
      let lives = 3;
      let started = false;

      safeCleanupIntensity(api);
      safeSetIntensity(0.32);

      let bx = 220;
      let by = 240;
      let prevBy = 240;
      let vx = 205 + lv * 8;
      let vy = 0;
      let ballRot = 0;
      let wingAnim = 0;
      let side = 1; // 1 = 籃框在右側, -1 = 籃框在左側

      // 局部 3A 特效（火焰光尾粒子、拍翼天使羽毛、火焰衝擊波環、慶祝彩帶）
      const flameTrail = [];
      const feathers = [];
      const shockRings = [];
      const confetti = [];
      let trailTimer = 0;

      const hoop = {
        x: 615,
        y: 250,
        baseY: 250,
        rimRadius: Math.max(39, 49 - Math.floor(lv / 2)),
        touchedRim: false,
        netShake: 0,
        swishGlow: 0
      };

      function placeNextHoop() {
        side = -side;
        hoop.x = side > 0 ? 610 : 190;
        hoop.baseY = 165 + Math.random() * 165;
        hoop.y = hoop.baseY;
        hoop.touchedRim = false;
        hoop.netShake = 0;
        vx = side * (205 + lv * 8);
      }
      side = 1;
      hoop.x = 610;
      hoop.baseY = 245;
      hoop.y = 245;

      function flap() {
        started = true;
        vy = -335;
        wingAnim = 1;
        api.sfx('jump');
        // 拍動天使翅膀灑落潔白小羽毛粒子與氣流光圈
        for (let k = 0; k < 3; k++) {
          feathers.push({
            x: bx + (k - 1) * 18,
            y: by + 6,
            vx: (Math.random() - 0.5) * 65 - vx * 0.15,
            vy: 35 + Math.random() * 45,
            rot: Math.random() * Math.PI,
            vrot: (Math.random() - 0.5) * 8,
            life: 0.52 + Math.random() * 0.25,
            maxLife: 0.77
          });
        }
        shockRings.push({ x: bx, y: by + 10, t: 0, dur: 0.28, maxR: 34, color: streak >= 1 ? '#FACC15' : '#E0F2FE' });
      }

      api.onPointerDown(() => flap());
      api.onKeyDown((k) => {
        if (k === ' ' || k === 'Space' || k === 'ArrowUp') flap();
      });

      api.setScore(`進球 0 / ${goalDunks}`, '精準穿入籃框');
      api.setPrompt('點擊畫面或按空白鍵讓翅膀籃球飛起來，從籃框「正上方」落入網中灌籃得分！', true);

      api.onUpdate((dt, elapsed) => {
        if (wingAnim > 0) wingAnim = Math.max(0, wingAnim - dt * 5);
        if (hoop.netShake > 0) hoop.netShake = Math.max(0, hoop.netShake - dt * 3.4);
        if (hoop.swishGlow > 0) hoop.swishGlow = Math.max(0, hoop.swishGlow - dt * 2.5);

        // 更新火焰光尾、羽毛、衝擊波環與彩帶
        for (let i = flameTrail.length - 1; i >= 0; i--) {
          const p = flameTrail[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.r = Math.max(0.5, p.r - dt * 22);
          p.life -= dt;
          if (p.life <= 0) flameTrail.splice(i, 1);
        }
        for (let i = feathers.length - 1; i >= 0; i--) {
          const f = feathers[i];
          f.vy += 85 * dt;
          f.x += f.vx * dt + Math.sin(elapsed * 8 + i) * 18 * dt;
          f.y += f.vy * dt;
          f.rot += f.vrot * dt;
          f.life -= dt;
          if (f.life <= 0) feathers.splice(i, 1);
        }
        for (let i = shockRings.length - 1; i >= 0; i--) {
          shockRings[i].t += dt;
          if (shockRings[i].t >= shockRings[i].dur) shockRings.splice(i, 1);
        }
        updateAndDrawConfetti(null, confetti, dt, elapsed);

        if (lv >= 4) {
          hoop.y = hoop.baseY + Math.sin(elapsed * (1.3 + lv * 0.1)) * Math.min(48, lv * 5);
        }

        if (!started) {
          by = 240 + Math.sin(elapsed * 4) * 10;
          prevBy = by;
          ballRot += dt * 1.6;
          return;
        }

        prevBy = by;
        vy += 760 * dt;
        bx += vx * dt;
        by += vy * dt;
        ballRot += (vx * 0.018) * dt;

        // 產生旋轉籃球火焰光尾（連擊越旺越狂暴！）
        trailTimer -= dt;
        if (trailTimer <= 0) {
          trailTimer = streak >= 1 ? 0.022 : 0.045;
          const burning = streak >= 1;
          flameTrail.push({
            x: bx - Math.sign(vx || 1) * 10 + (Math.random() - 0.5) * (burning ? 12 : 6),
            y: by + (Math.random() - 0.5) * (burning ? 12 : 6),
            vx: -vx * 0.15 + (Math.random() - 0.5) * 35,
            vy: burning ? (-35 - Math.random() * 55) : ((Math.random() - 0.5) * 20),
            r: burning ? (11 + Math.min(8, streak * 2.2)) : 7.5,
            color: burning ? (Math.random() < 0.45 ? '#FACC15' : (Math.random() < 0.7 ? '#F97316' : '#EF4444')) : '#FDBA74',
            life: burning ? 0.38 : 0.25,
            maxLife: burning ? 0.38 : 0.25
          });
        }

        if (bx > api.W + 24) bx = -24;
        if (bx < -24) bx = api.W + 24;

        if (by < 28) {
          by = 28;
          vy = Math.abs(vy) * 0.45;
        }

        if (by > api.H - 26) {
          streak = 0;
          lives--;
          api.sfx('wrong');
          safeShake(api, 4.2);
          safeFlash(api, '#FCA5A5', 0.2);
          safeSetIntensity(0.32);
          api.particles(bx, api.H - 30, '#EF4444', 18);
          if (lives <= 0) {
            api.loseLevel('籃球掉到場外三次囉！連點畫面拍動小翅膀就能穩穩控制高度！');
            return;
          }
          by = 220;
          prevBy = 220;
          vy = -260;
          api.popupText(400, 220, `小心別落地！剩 ${lives} 顆❤️`, '#EF4444');
          return;
        }

        // 左右籃框圓點真實碰撞反彈
        const rimPoints = [
          { x: hoop.x - hoop.rimRadius, y: hoop.y },
          { x: hoop.x + hoop.rimRadius, y: hoop.y }
        ];
        const ballR = 20;
        rimPoints.forEach(rp => {
          const dx = bx - rp.x;
          const dy = by - rp.y;
          const d = Math.hypot(dx, dy);
          if (d < ballR + 6 && d > 0.01) {
            const nx = dx / d;
            const ny = dy / d;
            bx = rp.x + nx * (ballR + 7);
            by = rp.y + ny * (ballR + 7);
            const dot = vx * nx + vy * ny;
            if (dot < 0) {
              vx -= 1.65 * dot * nx;
              vy -= 1.65 * dot * ny;
              if (Math.abs(vx) < 95) vx = side * 125;
            }
            hoop.touchedRim = true;
            api.sfx('bounce');
            safeShake(api, 1.8);
          }
        });

        if (prevBy >= hoop.y && by < hoop.y && Math.abs(bx - hoop.x) < hoop.rimRadius - 4) {
          by = hoop.y + 8;
          vy = Math.abs(vy) * 0.5 + 80;
          api.sfx('bounce');
        }

        // 由上往下精準穿入籃框得分判定（Swish 空心火焰衝擊波＋頓幀閃光＋歡呼升調音階）
        if (prevBy <= hoop.y && by > hoop.y && Math.abs(bx - hoop.x) < hoop.rimRadius - 3) {
          dunks++;
          const isSwish = !hoop.touchedRim;
          const dunkX = hoop.x;
          const dunkY = hoop.y;

          if (isSwish) {
            streak++;
            const pts = 30 * Math.min(4, streak);
            score += pts;
            api.sfx('magic');
            // 連擊五聲歡呼升調音階
            const baseIdx = Math.min(7, 2 + streak);
            playPentaNote(api, baseIdx, 0.14, 'triangle');
            if (streak >= 2) playPentaNote(api, baseIdx + 2, 0.16, 'triangle');
            if (streak >= 3) playPentaNote(api, baseIdx + 3, 0.22, 'sine');

            safeHitstop(api, 0.044);
            safeFlash(api, streak >= 2 ? '#FEF08A' : '#FED7AA', Math.min(0.32, 0.22 + streak * 0.04));
            safeShake(api, Math.min(5.8, 3.6 + streak * 0.7));
            shockRings.push({ x: dunkX, y: dunkY + 12, t: 0, dur: 0.55, maxR: 120 + streak * 15, color: '#F97316' });
            shockRings.push({ x: dunkX, y: dunkY + 12, t: 0, dur: 0.42, maxR: 82, color: '#FEF08A' });
            api.particles(dunkX, dunkY + 15, ['#F97316', '#FACC15', '#EF4444', '#FFFFFF'], 32);
            const label = streak >= 2 ? `🔥🔥 超級火焰連貫 x${streak} +${pts}！` : `🔥 空心火焰灌籃 +${pts}！`;
            api.popupText(dunkX, dunkY - 40, label, '#EA580C');
            api.speak(streak >= 2 ? `連續 ${streak} 球空心火焰灌籃！帥呆了！` : '漂亮！空心入網！');
          } else {
            streak = 0;
            score += 15;
            api.sfx('coin');
            playPentaNote(api, 4, 0.12, 'triangle');
            safeShake(api, 2.2);
            shockRings.push({ x: dunkX, y: dunkY + 12, t: 0, dur: 0.4, maxR: 72, color: '#38BDF8' });
            api.particles(dunkX, dunkY + 15, ['#FACC15', '#38BDF8'], 18);
            api.popupText(dunkX, dunkY - 38, '🏀 擦框進球 +15！', '#0284C7');
          }

          hoop.netShake = 1.25;
          hoop.swishGlow = 1.0;
          safeSetIntensity(0.36 + Math.min(0.62, streak * 0.22 + (dunks / goalDunks) * 0.25));
          api.setScore(`進球 ${dunks} / ${goalDunks}`, `得分 ${score}`);

          if (dunks >= goalDunks) {
            spawnConfettiBurst(confetti, dunkX, dunkY, 48);
            api.winLevel(3, score + dunks * 20, `太神準了！成功投進 ${dunks} 球成為火焰彈跳灌籃王！`);
            return;
          }
          placeNextHoop();
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'night', elapsed);

        // 球場雙道動態體育館聚光燈束（連進燃燒模式轉熾熱金橘燈光！）
        ctx.save();
        const beamCol = streak >= 2 ? 'rgba(251, 146, 60, 0.14)' : 'rgba(56, 189, 248, 0.11)';
        ctx.fillStyle = beamCol;
        for (let i = 0; i < 2; i++) {
          const baseX = i === 0 ? 150 : 650;
          const sway = Math.sin(elapsed * 1.1 + i * 2.2) * 85;
          ctx.beginPath();
          ctx.moveTo(baseX - 24, 0);
          ctx.lineTo(baseX + 24, 0);
          ctx.lineTo(baseX + sway + 115, api.H);
          ctx.lineTo(baseX + sway - 115, api.H);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // 球場木地板與高光反射（涵蓋 16:9 全幅）
        api.draw.roundRect(ctx, -60, api.H - 34, api.W + 120, 40, 0, '#D97706', '#FEF08A', 4);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(-60, api.H - 30, api.W + 120, 6);
        api.draw.roundRect(ctx, api.W - 145, 14, 125, 38, 19, 'rgba(255,255,255,0.92)', '#EF4444', 3);
        api.draw.text(ctx, '❤️'.repeat(Math.max(0, lives)), api.W - 82, 34, 22, '#EF4444');

        // 即時動態瞄準弧線發光點（預測未來飛行軌跡，若瞄準入網亮金綠光！）
        ctx.save();
        const simVx = started ? vx : (side * (205 + lv * 8));
        const simVy0 = started ? vy : -335;
        let aimsIn = false;
        const arcPts = [];
        for (let step = 1; step <= 7; step++) {
          const dtSim = step * 0.062;
          let sx = bx + simVx * dtSim;
          if (sx > api.W + 24) sx -= (api.W + 48);
          if (sx < -24) sx += (api.W + 48);
          const sy = by + simVy0 * dtSim + 0.5 * 760 * dtSim * dtSim;
          if (sy > 26 && sy < api.H - 34) {
            arcPts.push({ x: sx, y: sy, step });
            if (Math.abs(sx - hoop.x) < hoop.rimRadius && Math.abs(sy - hoop.y) < 26) {
              aimsIn = true;
            }
          }
        }
        arcPts.forEach(pt => {
          const alpha = Math.max(0.12, (1 - pt.step / 8) * (started ? 0.62 : 0.78));
          const pr = Math.max(2, 5.8 - pt.step * 0.45);
          ctx.globalAlpha = alpha;
          drawRadialGlow(ctx, pt.x, pt.y, pr * 2.4, aimsIn ? 'rgba(74,222,128,0.65)' : 'rgba(254,240,138,0.58)', 'rgba(254,240,138,0)');
          ctx.fillStyle = aimsIn ? '#86EFAC' : '#FEF08A';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pr, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();

        // 繪製立體高光籃板、支架與 Swish 彈性波浪籃網
        const boardX = side > 0 ? hoop.x + hoop.rimRadius + 8 : hoop.x - hoop.rimRadius - 22;
        if (hoop.swishGlow > 0) {
          drawRadialGlow(ctx, hoop.x, hoop.y + 18, 65, 'rgba(250,204,21,0.55)', 'rgba(249,115,22,0)');
        }
        ctx.fillStyle = '#64748B';
        ctx.fillRect(side > 0 ? hoop.x + hoop.rimRadius : hoop.x - hoop.rimRadius - 10, hoop.y - 4, 10, 8);
        api.draw.roundRect(ctx, boardX, hoop.y - 72, 14, 96, 6, '#F8FAFC', '#EF4444', 3);
        api.draw.roundRect(ctx, boardX + 3, hoop.y - 26, 8, 26, 2, null, '#EF4444', 2);

        // 白色菱形交織立體籃網（空心入網瞬間外張甩動）
        ctx.save();
        ctx.strokeStyle = hoop.swishGlow > 0.2 ? '#FEF08A' : 'rgba(255,255,255,0.92)';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        const rL = hoop.x - hoop.rimRadius;
        const rR = hoop.x + hoop.rimRadius;
        const sway = Math.sin(elapsed * 24) * hoop.netShake * 13;
        const flare = hoop.netShake * 7;
        const netH = 50 + hoop.netShake * 5;
        const cols = 6;
        for (let i = 0; i <= cols; i++) {
          const t1 = i / cols;
          const topX = rL + (rR - rL) * t1;
          const botR = rL + (rR - rL) * 0.2 + (rR - rL) * 0.6 * Math.min(1, t1 + 0.16) + sway + (t1 - 0.5) * flare;
          const botL = rL + (rR - rL) * 0.2 + (rR - rL) * 0.6 * Math.max(0, t1 - 0.16) + sway + (t1 - 0.5) * flare;
          ctx.beginPath();
          ctx.moveTo(topX, hoop.y);
          ctx.lineTo(botR, hoop.y + netH);
          ctx.moveTo(topX, hoop.y);
          ctx.lineTo(botL, hoop.y + netH);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(hoop.x - hoop.rimRadius * 0.6 + sway - flare * 0.4, hoop.y + netH);
        ctx.lineTo(hoop.x + hoop.rimRadius * 0.6 + sway + flare * 0.4, hoop.y + netH);
        ctx.stroke();
        ctx.restore();

        // 籃框方向提示箭頭
        api.draw.text(ctx, '⬇ 從上方穿入', hoop.x, hoop.y - 38 + Math.sin(elapsed * 5) * 4, 16, '#FACC15');

        // 飄落天使小羽毛粒子
        feathers.forEach(f => {
          const alpha = Math.max(0, f.life / f.maxLife);
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.globalAlpha = alpha * 0.85;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.ellipse(0, 0, 7, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 旋轉籃球動態火焰光尾粒子層
        flameTrail.forEach(p => {
          const alpha = Math.max(0, p.life / p.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha * 0.72;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(0.5, p.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 連進燃燒模式：多層黃金烈焰尾跡與包覆火環
        if (streak >= 1) {
          drawRadialGlow(ctx, bx, by, 38 + Math.sin(elapsed * 20) * 5, 'rgba(249,115,22,0.52)', 'rgba(249,115,22,0)');
          for (let f = 0; f < 5; f++) {
            ctx.save();
            ctx.globalAlpha = Math.max(0.05, 0.5 - f * 0.09);
            ctx.fillStyle = f % 2 === 0 ? '#F97316' : '#FACC15';
            ctx.beginPath();
            ctx.arc(bx - side * f * 11, by + Math.sin(elapsed * 18 + f) * 4, Math.max(1, 24 - f * 2.8), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // 繪製帶三層豐滿潔白天使翅膀、真實旋轉球紋與可愛表情的立體籃球
        ctx.save();
        ctx.translate(bx, by);
        const flapAng = (wingAnim > 0 ? -0.58 * wingAnim : Math.sin(elapsed * 8) * 0.18);

        [-1, 1].forEach(wSide => {
          ctx.save();
          ctx.scale(wSide, 1);
          ctx.rotate(flapAng);
          ctx.fillStyle = '#E0F2FE';
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(24, 5, 13, 5.5, 0.25, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.ellipse(27, -2, 16, 6.2, 0.05, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(12, -5);
          ctx.quadraticCurveTo(38, -26, 42, -6);
          ctx.quadraticCurveTo(31, 6, 13, 3);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.restore();
        });

        // 橘紅立體高光籃球本體＋真實旋轉弧形球紋
        api.draw.glossyBall(ctx, 0, 0, 20.5, streak >= 1 ? '#EA580C' : '#F97316', '#7C2D12');
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, 19.5, 0, Math.PI * 2);
        ctx.clip();
        ctx.rotate(ballRot);
        ctx.strokeStyle = 'rgba(67,20,7,0.52)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-20, 0); ctx.lineTo(20, 0);
        ctx.moveTo(0, -20); ctx.lineTo(0, 20);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-16, 0, 18, -0.75, 0.75);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(16, 0, 18, Math.PI - 0.75, Math.PI + 0.75);
        ctx.stroke();
        ctx.restore();
        api.draw.cuteFace(ctx, 0, 2, 14, streak >= 1 ? 'excited' : 'happy');
        ctx.restore();

        // 籃框前緣橘紅立體金屬圓環（蓋在球前面呈現穿網立體感）
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rL, hoop.y);
        ctx.lineTo(rR, hoop.y);
        ctx.stroke();
        ctx.strokeStyle = '#FCA5A5';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(rL + 4, hoop.y - 1.5);
        ctx.lineTo(rR - 4, hoop.y - 1.5);
        ctx.stroke();

        // 火焰衝擊波與慶祝彩帶
        shockRings.forEach(r => drawShockwaveRing(ctx, r.x, r.y, r.t / r.dur, r.maxR, r.color, 5.5));
        updateAndDrawConfetti(ctx, confetti, 0, elapsed);

        if (!started) {
          api.draw.roundRect(ctx, 235, 385, 330, 52, 26, 'rgba(255,255,255,0.94)', '#F97316', 4);
          api.draw.text(ctx, '👆 點擊畫面或按空白鍵起飛！', 400, 411, 22, '#EA580C');
        } else if (streak >= 1) {
          const badge = streak >= 2 ? `🔥🔥 超級燃燒模式 x${streak}` : `🔥 火焰空心連擊 x${streak}`;
          api.draw.text(ctx, badge, 400, 36, 24, '#FACC15', 'center', '#7C2D12', 5);
        }
      });
    }
  });
})();
