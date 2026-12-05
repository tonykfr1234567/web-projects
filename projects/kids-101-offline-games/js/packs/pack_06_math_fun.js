/**
 * 第 6 包：🔢 趣味數學闖關 (Games 051 - 060)
 * ABCya 風格超好玩視覺化數學遊戲：餵怪獸吃餅乾、切圓形披薩學分數、太空雷射打九九乘法隕石、
 * 臺灣錢幣收銀台湊錢、撥指針認時鐘、熱氣球數序升空、魔法天平代數謎題、湊十閃電寶石、幾何拼圖點點數、萌寵四宮格數獨！
 * 全程臺灣正體繁體中文語音導引，滑鼠指到物件即可聽中文發音！
 */
(function () {
  // 共用小工具：洗牌陣列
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

  // 共用小工具：隨機整數 [min, max]
  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // 共用數值安全防護：杜絕 NaN、Infinity 與負半徑
  function posR(r) {
    const n = Number(r);
    return Number.isFinite(n) ? Math.max(0.1, n) : 0.1;
  }

  function clamp(v, lo, hi) {
    const n = Number(v);
    if (!Number.isFinite(n)) return lo;
    return Math.max(lo, Math.min(hi, n));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // 安全呼叫引擎選用演出 API（相容壓測 mockApi）
  function safeShake(api, power) {
    if (api && typeof api.shake === 'function') api.shake(power);
  }

  function safeHitstop(api, sec) {
    if (api && typeof api.hitstop === 'function') api.hitstop(sec);
  }

  function safeFlash(api, color, dur) {
    if (api && typeof api.flash === 'function') api.flash(color, dur);
  }

  // 安全註冊熱區：自動夾限於 800x500 黃金安全區域且確保寬高皆 > 0
  function addSafeHotspot(api, id, x, y, w, h, speakText, onClick, speakOnClick) {
    const sx = clamp(x, -20, 795);
    const sy = clamp(y, -20, 495);
    const ex = clamp(x + w, sx + 4, 820);
    const ey = clamp(y + h, sy + 4, 520);
    api.addHotspot(id, sx, sy, Math.max(4, ex - sx), Math.max(4, ey - sy), speakText, onClick, speakOnClick);
  }

  // 自然眨眼週期判斷（回傳 0~1，1 表示閉眼）
  function blinkAmount(elapsed, phase, period) {
    const p = period || 3.8;
    const t = ((elapsed + (phase || 0)) % p + p) % p;
    if (t < 0.14) {
      return Math.sin((t / 0.14) * Math.PI);
    }
    return 0;
  }

  // 果凍彈性縮放曲線（prog: 0 -> 1）
  function jellyBounce(prog) {
    const p = clamp(prog, 0, 1);
    return 1 + Math.sin(p * Math.PI * 2.2) * Math.exp(-p * 3.8) * 0.24;
  }

  // 柔和立體光暈（內建 posR 防護）
  function drawSoftGlow(ctx, cx, cy, r, innerCol, outerCol, alpha) {
    const rad = posR(r);
    ctx.save();
    if (alpha !== undefined) ctx.globalAlpha = clamp(alpha, 0, 1);
    const g = ctx.createRadialGradient(cx, cy, posR(rad * 0.08), cx, cy, rad);
    g.addColorStop(0, innerCol);
    g.addColorStop(1, outerCol || 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 環境飄浮光塵／微光氛圍（營造電影繪本景深層次）
  function drawAmbientMotes(ctx, elapsed, count, colors, xMin, xMax, yMin, yMax) {
    const cols = colors && colors.length ? colors : ['#FFFFFF', '#FEF08A'];
    const x0 = xMin !== undefined ? xMin : -40;
    const x1 = xMax !== undefined ? xMax : 840;
    const y0 = yMin !== undefined ? yMin : 15;
    const y1 = yMax !== undefined ? yMax : 485;
    const w = Math.max(10, x1 - x0);
    const h = Math.max(10, y1 - y0);
    ctx.save();
    for (let i = 0; i < count; i++) {
      const seed = i * 1.6180339;
      const px = x0 + (((i * 157 + elapsed * (8 + (i % 4) * 4)) % w) + w) % w;
      const py = y0 + (((i * 97 - elapsed * (6 + (i % 3) * 3) + Math.sin(elapsed * 1.4 + seed) * 14) % h) + h) % h;
      const pulse = 0.22 + 0.45 * (0.5 + 0.5 * Math.sin(elapsed * 2.2 + i * 2.1));
      const rad = posR(1.8 + (i % 3) * 1.35);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 手繪圓潤立體愛心（免高風險新 Emoji）
  function drawHeart(ctx, cx, cy, size, fill, stroke) {
    const s = posR(size);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(-s * 0.85, -s * 0.2, -s * 0.72, -s * 0.92, 0, -s * 0.42);
    ctx.bezierCurveTo(s * 0.72, -s * 0.92, s * 0.85, -s * 0.2, 0, s * 0.35);
    ctx.closePath();
    ctx.fillStyle = fill || '#FB7185';
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = Math.max(1.5, s * 0.1);
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
    // 柔白反光小點
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.28, -s * 0.36, posR(s * 0.14), posR(s * 0.08), -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 手繪四角星芒高光（鑽石／硬幣／星塵閃耀）
  function drawSparkle4(ctx, cx, cy, r, color, rot) {
    const rad = posR(r);
    const inR = posR(rad * 0.24);
    ctx.save();
    ctx.translate(cx, cy);
    if (rot) ctx.rotate(rot);
    ctx.fillStyle = color || '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(0, -rad);
    ctx.quadraticCurveTo(inR, -inR, rad, 0);
    ctx.quadraticCurveTo(inR, inR, 0, rad);
    ctx.quadraticCurveTo(-inR, inR, -rad, 0);
    ctx.quadraticCurveTo(-inR, -inR, 0, -rad);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ===========================================================================
  // 051 貪吃怪獸餅乾加減法
  // ===========================================================================
  registerGame({
    id: 'g051',
    num: 51,
    title: '貪吃怪獸餅乾加減法',
    category: 'math',
    ages: ['3-6', '7-8'],
    ageLabel: '大班～低年級',
    sourceTag: 'ABCya 數學爆款',
    icon: '🍪',
    bgmTrack: 0,
    rulesText: '數一數畫面上的香脆餅乾共有幾片，點選正確的餅乾盤餵小怪獸吃吧！',
    setup(api) {
      const lv = api.level;
      const totalRounds = 4 + Math.min(4, Math.floor(lv / 2));
      let round = 0;
      let prob = null;
      let options = [];
      let locked = false;
      let chewTimer = 0;
      let wrongShake = 0;
      let wrongComfort = 0;
      let happyJump = 0;
      let flyingPlate = null;
      let crumbs = [];
      let hearts = [];
      let plateTrail = [];

      const MONSTER_X = 665;
      const MONSTER_Y = 205;

      function createProblem() {
        let a = 0;
        let b = 0;
        let op = '+';
        let ans = 0;

        if (lv === 1) {
          op = '+';
          a = randInt(1, 5);
          b = randInt(1, 4);
          ans = a + b;
        } else if (lv === 2) {
          op = Math.random() < 0.55 ? '+' : '-';
          if (op === '+') {
            a = randInt(2, 6);
            b = randInt(1, 10 - a);
            ans = a + b;
          } else {
            a = randInt(3, 10);
            b = randInt(1, a - 1);
            ans = a - b;
          }
        } else if (lv === 3) {
          op = Math.random() < 0.5 ? '+' : '-';
          if (op === '+') {
            a = randInt(3, 8);
            b = randInt(2, 6);
            ans = a + b;
          } else {
            a = randInt(5, 12);
            b = randInt(1, a - 2);
            ans = a - b;
          }
        } else if (lv <= 6) {
          // 20 以內加減法
          op = Math.random() < 0.5 ? '+' : '-';
          if (op === '+') {
            a = randInt(5, 13);
            b = randInt(3, 20 - a);
            ans = a + b;
          } else {
            a = randInt(9, 20);
            b = randInt(2, a - 2);
            ans = a - b;
          }
        } else {
          // 20～50 內加減法
          const maxNum = Math.min(50, 26 + lv * 2 + 4);
          op = Math.random() < 0.5 ? '+' : '-';
          if (op === '+') {
            a = randInt(11, maxNum - 9);
            b = randInt(6, maxNum - a);
            ans = a + b;
          } else {
            a = randInt(20, maxNum);
            b = randInt(5, a - 5);
            ans = a - b;
          }
        }

        const set = new Set([ans]);
        const deltas = [-3, -2, -1, 1, 2, 3, 5, -5, 10, -10];
        let guard = 0;
        while (set.size < 4 && guard < 50) {
          guard++;
          const d = deltas[randInt(0, deltas.length - 1)];
          const cand = ans + d;
          if (cand >= 1 && cand <= 55) set.add(cand);
        }
        while (set.size < 4) {
          set.add(randInt(1, Math.max(10, ans + 5)));
        }

        const shuffledVals = shuffle(Array.from(set));
        const plateColors = ['#38BDF8', '#F472B6', '#FACC15', '#4ADE80'];
        options = shuffledVals.map((val, idx) => ({
          val,
          x: 52 + idx * 180,
          y: 358,
          w: 156,
          h: 112,
          color: plateColors[idx % plateColors.length],
          hidden: false
        }));

        prob = { a, b, op, ans };
      }

      function syncHotspots() {
        api.clearHotspots();
        const opWord = prob.op === '+' ? '加' : '減';
        api.addHotspot(
          'monster',
          MONSTER_X - 85, MONSTER_Y - 95, 170, 195,
          `貪吃小怪獸說：我想吃 ${prob.a} ${opWord} ${prob.b} 片餅乾！`,
          null,
          true
        );
        api.addHotspot(
          'board',
          35, 50, 515, 275,
          `算一算：${prob.a} 片餅乾${opWord} ${prob.b} 片餅乾，等於幾片呢？`,
          null,
          true
        );
        options.forEach((opt, idx) => {
          if (opt.hidden) return;
          api.addHotspot(
            'plate_' + idx,
            opt.x, opt.y, opt.w, opt.h,
            `${opt.val} 片餅乾`,
            () => pickOption(opt),
            false
          );
        });
      }

      function nextRound() {
        locked = false;
        flyingPlate = null;
        plateTrail = [];
        createProblem();
        const opWord = prob.op === '+' ? '加' : '減';
        api.setScore(round, `餵飽 ${totalRounds} 次`);
        api.setPrompt(`小怪獸肚子餓囉！請問 ${prob.a} ${opWord} ${prob.b} 等於幾片餅乾呢？`, true);
        syncHotspots();
      }

      function spawnCrumbsAndHearts() {
        for (let i = 0; i < 16; i++) {
          const ang = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
          const spd = 75 + Math.random() * 140;
          crumbs.push({
            x: MONSTER_X + (Math.random() - 0.5) * 44,
            y: MONSTER_Y + 26 + (Math.random() - 0.5) * 14,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 45,
            r: 2.5 + Math.random() * 3.8,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 12,
            col: i % 3 === 0 ? '#451A03' : (i % 2 === 0 ? '#D97706' : '#FBBF24'),
            life: 0.72 + Math.random() * 0.36,
            maxLife: 1.05
          });
        }
        for (let i = 0; i < 5; i++) {
          hearts.push({
            x: MONSTER_X + (i - 2) * 26 + (Math.random() - 0.5) * 12,
            y: MONSTER_Y - 72 - Math.random() * 18,
            vy: -36 - Math.random() * 24,
            drift: (Math.random() - 0.5) * 22,
            size: 11 + Math.random() * 6,
            col: i % 2 === 0 ? '#FB7185' : '#F472B6',
            life: 1.0 + Math.random() * 0.35,
            maxLife: 1.35,
            phase: Math.random() * Math.PI * 2
          });
        }
      }

      function pickOption(opt) {
        if (locked) return;
        if (opt.val === prob.ans) {
          locked = true;
          opt.hidden = true;
          api.sfx('pop');
          api.note(65, 0.14, 'triangle');
          api.sfx('jump');
          flyingPlate = {
            val: opt.val,
            color: opt.color,
            sx: opt.x + opt.w / 2,
            sy: opt.y + opt.h / 2,
            curX: opt.x + opt.w / 2,
            curY: opt.y + opt.h / 2,
            tx: MONSTER_X,
            ty: MONSTER_Y + 24,
            t: 0
          };
        } else {
          wrongShake = 0.48;
          wrongComfort = 1.15;
          api.sfx('wrong');
          api.sfx('bounce');
          const opWord = prob.op === '+' ? '加' : '減';
          api.popupText(opt.x + opt.w / 2, opt.y - 10, `不是 ${opt.val} 片喔！再數數看`, '#E11D48');
          api.speak(`這是 ${opt.val} 片，再數數看 ${prob.a} ${opWord} ${prob.b} 是幾片喔！`);
        }
      }

      // 繪製單片立體烘焙巧克力豆餅乾（手作微酥脆邊緣＋烘焙孔隙＋焦糖漸層＋立體巧克力豆）
      function drawSingleCookie(ctx, cx, cy, r, crossed) {
        const rad = posR(r);
        ctx.save();
        if (crossed) ctx.globalAlpha = 0.46;

        // 厚實烘焙底陰影
        ctx.beginPath();
        ctx.arc(cx + 1.8, cy + 3.2, rad, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(69, 26, 3, 0.22)';
        ctx.fill();

        // 手作微起伏烤脆餅乾外緣（16 段有機圓邊）
        ctx.beginPath();
        const segs = 16;
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const bump = 1 + Math.sin(a * 5 + 0.6) * 0.035 + Math.cos(a * 7) * 0.02;
          const px = cx + Math.cos(a) * rad * bump;
          const py = cy + Math.sin(a) * rad * bump;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();

        const cg = ctx.createRadialGradient(cx - rad * 0.3, cy - rad * 0.3, posR(rad * 0.08), cx, cy, rad * 1.05);
        cg.addColorStop(0, '#FDE68A');
        cg.addColorStop(0.32, '#FBBF24');
        cg.addColorStop(0.76, '#D97706');
        cg.addColorStop(1, '#92400E');
        ctx.fillStyle = cg;
        ctx.fill();
        ctx.lineWidth = Math.max(1.4, rad * 0.12);
        ctx.strokeStyle = '#78350F';
        ctx.stroke();

        // 上緣奶油烘焙反光弧
        ctx.fillStyle = 'rgba(255, 251, 235, 0.38)';
        ctx.beginPath();
        ctx.ellipse(cx - rad * 0.22, cy - rad * 0.36, posR(rad * 0.38), posR(rad * 0.16), -0.42, 0, Math.PI * 2);
        ctx.fill();

        // 細微餅乾烘焙氣孔
        ctx.fillStyle = 'rgba(120, 53, 15, 0.28)';
        [[-0.48, 0.08], [0.46, 0.04], [0.06, -0.52], [-0.24, 0.5]].forEach(([dx, dy]) => {
          ctx.beginPath();
          ctx.arc(cx + dx * rad, cy + dy * rad, posR(rad * 0.06), 0, Math.PI * 2);
          ctx.fill();
        });

        // 立體巧克力豆與微高光
        const chips = [
          [-0.35, -0.26], [0.32, -0.22], [-0.14, 0.32], [0.28, 0.28], [0.02, -0.02]
        ];
        chips.forEach(([dx, dy]) => {
          const chX = cx + dx * rad;
          const chY = cy + dy * rad;
          const cr = posR(Math.max(2.0, rad * 0.18));
          // 豆子底影
          ctx.fillStyle = 'rgba(69, 26, 3, 0.32)';
          ctx.beginPath();
          ctx.arc(chX + 0.8, chY + 1.2, cr, 0, Math.PI * 2);
          ctx.fill();
          // 豆子主體
          ctx.fillStyle = '#451A03';
          ctx.beginPath();
          ctx.arc(chX, chY, cr, 0, Math.PI * 2);
          ctx.fill();
          // 豆子奶油高光
          ctx.fillStyle = 'rgba(255,255,255,0.42)';
          ctx.beginPath();
          ctx.arc(chX - cr * 0.3, chY - cr * 0.3, posR(cr * 0.36), 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();

        if (crossed) {
          ctx.save();
          // 減法吃掉標記：柔和紅叉＋可愛小碎屑點
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = Math.max(2.6, rad * 0.2);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx - rad * 0.72, cy - rad * 0.72);
          ctx.lineTo(cx + rad * 0.72, cy + rad * 0.72);
          ctx.moveTo(cx + rad * 0.72, cy - rad * 0.72);
          ctx.lineTo(cx - rad * 0.72, cy + rad * 0.72);
          ctx.stroke();
          ctx.fillStyle = '#B45309';
          ctx.beginPath();
          ctx.arc(cx + rad * 0.65, cy + rad * 0.5, 2, 0, Math.PI * 2);
          ctx.arc(cx - rad * 0.62, cy + rad * 0.56, 1.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 繪製「10 片裝」精緻烘焙餅乾禮盒（建立十進位數感）
      function drawTenBox(ctx, x, y, w, h) {
        api.draw.roundRect(ctx, x + 2, y + 3, w, h, 9, 'rgba(120,53,15,0.16)');
        const boxGrad = ctx.createLinearGradient(x, y, x, y + h);
        boxGrad.addColorStop(0, '#FFFBEB');
        boxGrad.addColorStop(1, '#FDE68A');
        api.draw.roundRect(ctx, x, y, w, h, 9, boxGrad, '#D97706', 2.5);
        // 透明視窗反光斜條
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 8, y + 18);
        ctx.lineTo(x + 20, y + 6);
        ctx.stroke();
        ctx.restore();
        for (let i = 0; i < 10; i++) {
          const col = i % 5;
          const row = Math.floor(i / 5);
          const cx = x + 9 + col * ((w - 18) / 4);
          const cy = y + 10 + row * 12;
          ctx.beginPath();
          ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
          ctx.fillStyle = '#D97706';
          ctx.fill();
          ctx.fillStyle = '#451A03';
          ctx.beginPath();
          ctx.arc(cx - 1.1, cy - 0.8, 1.0, 0, Math.PI * 2);
          ctx.arc(cx + 1.2, cy + 1.0, 1.0, 0, Math.PI * 2);
          ctx.fill();
        }
        api.draw.roundRect(ctx, x + w / 2 - 16, y + h - 17, 32, 15, 6, '#EA580C', '#FFFFFF', 1.2);
        api.draw.text(ctx, '10', x + w / 2, y + h - 9, 11.5, '#FFFFFF');
      }

      // 在指定方框內畫出任意數量 (1~50) 的餅乾視覺積木
      function drawVisualAmount(ctx, count, boxX, boxY, boxW, boxH) {
        if (count <= 10) {
          const cols = Math.min(5, count);
          const rows = Math.ceil(count / 5);
          const r = count <= 6 ? 15 : 13;
          const gapX = r * 2 + 8;
          const gapY = r * 2 + 8;
          const startX = boxX + (boxW - (cols - 1) * gapX) / 2;
          const startY = boxY + (boxH - (rows - 1) * gapY) / 2;
          for (let i = 0; i < count; i++) {
            const c = i % 5;
            const rr = Math.floor(i / 5);
            drawSingleCookie(ctx, startX + c * gapX, startY + rr * gapY, r, false);
          }
        } else {
          const tens = Math.floor(count / 10);
          const ones = count % 10;
          const bw = 56;
          const bh = 44;
          const topY = ones > 0 ? boxY + 12 : boxY + (boxH - bh) / 2;
          const tCols = Math.min(3, tens);
          const startTX = boxX + (boxW - (tCols * bw + (tCols - 1) * 6)) / 2;
          for (let t = 0; t < tens; t++) {
            const tc = t % 3;
            const tr = Math.floor(t / 3);
            drawTenBox(ctx, startTX + tc * (bw + 6), topY + tr * (bh + 5), bw, bh);
          }
          if (ones > 0) {
            const baseOnesY = tens > 3 ? boxY + 118 : boxY + 76;
            const r = 9.5;
            const oCols = Math.min(5, ones);
            const startOX = boxX + (boxW - (oCols - 1) * 23) / 2;
            for (let o = 0; o < ones; o++) {
              const oc = o % 5;
              const or = Math.floor(o / 5);
              drawSingleCookie(ctx, startOX + oc * 23, baseOnesY + or * 22, r, false);
            }
          }
        }
      }

      function drawMonster(ctx, elapsed) {
        const shakeX = wrongShake > 0 ? Math.sin(elapsed * 38) * 6.5 * (wrongShake / 0.48) : 0;
        const gentleTilt = wrongComfort > 0 ? Math.sin(elapsed * 9) * 0.08 * Math.min(1, wrongComfort) : 0;
        const jumpLift = happyJump > 0 ? Math.abs(Math.sin(happyJump * Math.PI * 2)) * 22 : 0;
        const breathe = Math.sin(elapsed * 2.9);
        const squashX = happyJump > 0
          ? 1 - Math.sin(happyJump * Math.PI * 2) * 0.07
          : 1 + breathe * 0.028;
        const squashY = happyJump > 0
          ? 1 + Math.sin(happyJump * Math.PI * 2) * 0.08
          : 1 - breathe * 0.028;
        const bobY = breathe * 3.8 - jumpLift;
        const mx = MONSTER_X + shakeX;
        const my = MONSTER_Y + bobY;
        const blink = blinkAmount(elapsed, 0.7, 3.6);

        // 地面柔和立體陰影（隨跳躍同步縮放）
        ctx.save();
        const shadowScale = clamp(1 - jumpLift / 90, 0.65, 1.05);
        ctx.fillStyle = 'rgba(76, 29, 149, 0.18)';
        ctx.beginPath();
        ctx.ellipse(MONSTER_X + shakeX * 0.4, MONSTER_Y + 98, posR(74 * shadowScale), posR(16 * shadowScale), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 答對慶祝星光環繞背景
        if (chewTimer > 0) {
          drawSoftGlow(ctx, mx, my - 10, 128, 'rgba(254, 240, 138, 0.5)', 'rgba(254, 240, 138, 0)', Math.min(1, chewTimer * 1.4));
          for (let i = 0; i < 4; i++) {
            const sa = elapsed * 3.2 + (i * Math.PI) / 2;
            const sx = mx + Math.cos(sa) * 104;
            const sy = my - 12 + Math.sin(sa) * 76;
            drawSparkle4(ctx, sx, sy, 8 + Math.sin(elapsed * 9 + i) * 2.5, i % 2 === 0 ? '#FACC15' : '#F472B6', elapsed * 2);
          }
        }

        ctx.save();
        ctx.translate(mx, my + 82);
        ctx.rotate(gentleTilt);
        ctx.scale(squashX, squashY);
        ctx.translate(-mx, -(my + 82));

        // 可愛條紋小獸角與發光觸角
        ctx.fillStyle = '#F472B6';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(mx - 64, my - 56); ctx.quadraticCurveTo(mx - 86, my - 92, mx - 50, my - 78); ctx.closePath();
        ctx.moveTo(mx + 64, my - 56); ctx.quadraticCurveTo(mx + 86, my - 92, mx + 50, my - 78); ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const antWave = Math.sin(elapsed * 4.5) * 4;
        ctx.strokeStyle = '#7C3AED';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(mx - 32, my - 68);
        ctx.quadraticCurveTo(mx - 48, my - 108, mx - 28 + antWave, my - 116);
        ctx.moveTo(mx + 32, my - 68);
        ctx.quadraticCurveTo(mx + 48, my - 108, mx + 28 - antWave, my - 116);
        ctx.stroke();
        // 觸角發光金球光暈
        drawSoftGlow(ctx, mx - 28 + antWave, my - 118, 22 + Math.sin(elapsed * 5) * 3, 'rgba(250, 204, 21, 0.55)', 'rgba(250, 204, 21, 0)');
        drawSoftGlow(ctx, mx + 28 - antWave, my - 118, 22 + Math.cos(elapsed * 5) * 3, 'rgba(250, 204, 21, 0.55)', 'rgba(250, 204, 21, 0)');
        api.draw.glossyBall(ctx, mx - 28 + antWave, my - 118, 12, '#FACC15', '#FFFFFF');
        api.draw.glossyBall(ctx, mx + 28 - antWave, my - 118, 12, '#FACC15', '#FFFFFF');

        // 揮動歡迎的小圓手臂（期待或吃到餅乾時高舉歡呼！）
        const armRaise = (flyingPlate || chewTimer > 0) ? -22 : 0;
        const wave = Math.sin(elapsed * (chewTimer > 0 ? 12 : 5.2)) * (chewTimer > 0 ? 10 : 7);
        api.draw.roundRect(ctx, mx - 104, my - 8 + wave + armRaise, 32, 22, 11, '#7C3AED', '#FFFFFF', 3);
        api.draw.roundRect(ctx, mx + 72, my - 8 - wave + armRaise, 32, 22, 11, '#7C3AED', '#FFFFFF', 3);

        // 小腳丫
        api.draw.roundRect(ctx, mx - 58, my + 74, 42, 24, 12, '#6D28D9', '#FFFFFF', 3);
        api.draw.roundRect(ctx, mx + 16, my + 74, 42, 24, 12, '#6D28D9', '#FFFFFF', 3);

        // 圓滾滾漸層絨毛怪獸身體＋頂部柔光高光
        const bodyGrad = ctx.createRadialGradient(mx - 28, my - 46, 12, mx, my + 12, 118);
        bodyGrad.addColorStop(0, '#C4B5FD');
        bodyGrad.addColorStop(0.42, '#8B5CF6');
        bodyGrad.addColorStop(1, '#5B21B6');
        api.draw.roundRect(ctx, mx - 82, my - 80, 164, 164, 68, bodyGrad, '#FFFFFF', 5);
        // 頭頂絨毛高光弧
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.ellipse(mx - 22, my - 60, 34, 12, -0.25, 0, Math.PI * 2);
        ctx.fill();

        // 肚皮淺色斑紋與粉嫩圓腮紅
        api.draw.roundRect(ctx, mx - 54, my + 12, 108, 60, 30, 'rgba(255,255,255,0.26)');
        const blushAlpha = chewTimer > 0 ? 0.78 : 0.56;
        ctx.fillStyle = `rgba(244, 114, 182, ${blushAlpha})`;
        ctx.beginPath();
        ctx.ellipse(mx - 54, my - 6, 14, 8.5, 0, 0, Math.PI * 2);
        ctx.ellipse(mx + 54, my - 6, 14, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // 靈動大眼睛（待機眨眼＋追蹤游標＋答對幸福笑眼＋答錯眨眼撒嬌）
        const lookTargetX = flyingPlate ? flyingPlate.curX : api.pointer.x;
        const lookTargetY = flyingPlate ? flyingPlate.curY : api.pointer.y;
        [-30, 30].forEach((ox, idx) => {
          const ex = mx + ox;
          const ey = my - 32;

          if (chewTimer > 0) {
            // 吃到餅乾時的彎月幸福笑眼
            ctx.strokeStyle = '#3B0764';
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(ex, ey + 5, 16, Math.PI * 1.12, Math.PI * 1.88);
            ctx.stroke();
            return;
          }

          if (wrongComfort > 0 && idx === 1) {
            // 答錯時右眼軟萌眨眼撒嬌鼓勵
            ctx.strokeStyle = '#3B0764';
            ctx.lineWidth = 4.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(ex, ey + 4, 14, Math.PI * 1.15, Math.PI * 1.85);
            ctx.stroke();
            return;
          }

          const openRatio = Math.max(0.08, 1 - blink);
          ctx.save();
          ctx.translate(ex, ey);
          ctx.scale(1, openRatio);

          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#4C1D95';
          ctx.stroke();

          const ang = Math.atan2(lookTargetY - ey, lookTargetX - ex);
          const dist = flyingPlate ? 7 : 5.5;
          const px = Math.cos(ang) * dist;
          const py = Math.sin(ang) * dist;
          ctx.beginPath();
          ctx.arc(px, py, flyingPlate ? 11.5 : 10, 0, Math.PI * 2);
          ctx.fillStyle = '#1E1B4B';
          ctx.fill();
          // 瞳孔下方微光反射
          ctx.beginPath();
          ctx.arc(px, py + 4, 4, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
          ctx.fill();
          // 亮白雙高光（餅乾飛來時變閃亮星光！）
          if (flyingPlate) {
            drawSparkle4(ctx, px - 3, py - 3, 5.5, '#FFFFFF', elapsed * 4);
          } else {
            ctx.beginPath();
            ctx.arc(px - 3.4, py - 3.4, 3.8, 0, Math.PI * 2);
            ctx.arc(px + 3, py + 2.5, 1.8, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
          }
          ctx.restore();

          // 答錯時加一對溫柔小八字眉安撫神情
          if (wrongComfort > 0) {
            ctx.strokeStyle = '#4C1D95';
            ctx.lineWidth = 3.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(ex - 12, ey - 24 + (idx === 0 ? 4 : -2));
            ctx.lineTo(ex + 12, ey - 24 + (idx === 0 ? -2 : 4));
            ctx.stroke();
          }
        });

        // 嘴巴張合（平時張大嘴等餅乾、飛來時更大張、嚼嚼時快速開合、答錯軟萌吐小舌）
        let mouthH = 36 + Math.sin(elapsed * 2.9) * 3;
        if (flyingPlate) {
          mouthH = 56;
        } else if (chewTimer > 0) {
          mouthH = 12 + Math.abs(Math.sin(elapsed * 26)) * 36;
        } else if (wrongComfort > 0) {
          mouthH = 22;
        }
        const mouthY = my + 24;
        api.draw.roundRect(ctx, mx - 46, mouthY - mouthH / 2, 92, mouthH, Math.min(20, mouthH * 0.48), '#4C0519', '#FFFFFF', 3);

        if (mouthH > 16) {
          // 粉紅舌頭
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(mx, mouthY + mouthH * 0.24, 26, posR(mouthH * 0.23), 0, 0, Math.PI * 2);
          ctx.fillStyle = '#FB7185';
          ctx.fill();
          // 兩顆可愛圓潤小牙齒
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(mx - 24, mouthY - mouthH / 2 + 2);
          ctx.lineTo(mx - 14, mouthY - mouthH / 2 + 12);
          ctx.lineTo(mx - 6, mouthY - mouthH / 2 + 2);
          ctx.moveTo(mx + 6, mouthY - mouthH / 2 + 2);
          ctx.lineTo(mx + 14, mouthY - mouthH / 2 + 12);
          ctx.lineTo(mx + 24, mouthY - mouthH / 2 + 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();

        // 答錯時頭頂浮出軟萌鼓勵小泡泡
        if (wrongComfort > 0) {
          ctx.save();
          ctx.globalAlpha = clamp(wrongComfort * 1.4, 0, 1);
          api.draw.roundRect(ctx, MONSTER_X - 58, MONSTER_Y - 148, 116, 30, 15, '#FFFFFF', '#F472B6', 2.5);
          api.draw.text(ctx, '再數一次唷！', MONSTER_X, MONSTER_Y - 132, 15, '#BE185D');
          ctx.restore();
        }
      }

      api.onUpdate((dt) => {
        if (wrongShake > 0) wrongShake = Math.max(0, wrongShake - dt);
        if (wrongComfort > 0) wrongComfort = Math.max(0, wrongComfort - dt);
        if (chewTimer > 0) chewTimer = Math.max(0, chewTimer - dt);
        if (happyJump > 0) happyJump = Math.max(0, happyJump - dt * 1.15);

        // 更新餅乾碎屑物理粒子
        for (let i = crumbs.length - 1; i >= 0; i--) {
          const c = crumbs[i];
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.vy += 320 * dt;
          c.rot += c.vrot * dt;
          c.life -= dt;
          if (c.life <= 0) crumbs.splice(i, 1);
        }
        // 更新滿足愛心飄升
        for (let i = hearts.length - 1; i >= 0; i--) {
          const h = hearts[i];
          h.y += h.vy * dt;
          h.x += Math.sin(h.life * 6 + h.phase) * 18 * dt + h.drift * dt * 0.25;
          h.life -= dt;
          if (h.life <= 0) hearts.splice(i, 1);
        }
        // 更新飛行餅乾星塵尾跡
        for (let i = plateTrail.length - 1; i >= 0; i--) {
          plateTrail[i].life -= dt;
          if (plateTrail[i].life <= 0) plateTrail.splice(i, 1);
        }

        if (flyingPlate) {
          flyingPlate.t = Math.min(1, flyingPlate.t + dt * 2.4);
          const p = flyingPlate.t;
          flyingPlate.curX = flyingPlate.sx + (flyingPlate.tx - flyingPlate.sx) * p;
          flyingPlate.curY = flyingPlate.sy + (flyingPlate.ty - flyingPlate.sy) * p - Math.sin(p * Math.PI) * 118;
          plateTrail.push({
            x: flyingPlate.curX + (Math.random() - 0.5) * 14,
            y: flyingPlate.curY + (Math.random() - 0.5) * 14,
            r: 5 + Math.random() * 5,
            col: Math.random() < 0.5 ? '#FACC15' : '#FEF08A',
            life: 0.34,
            maxLife: 0.34
          });

          if (p >= 1) {
            flyingPlate = null;
            chewTimer = 1.02;
            happyJump = 1.0;
            round++;
            spawnCrumbsAndHearts();
            safeShake(api, 3.2);
            safeFlash(api, '#FEF3C7', 0.16);
            api.sfx('correct');
            api.setTimeout(() => api.sfx('star'), 150);
            api.particles(MONSTER_X, MONSTER_Y + 25, ['#D97706', '#FACC15', '#FB7185'], 28);
            const opWord = prob.op === '+' ? '加' : '減';
            api.popupText(MONSTER_X, MONSTER_Y - 95, `嚼嚼嚼！好香的 ${prob.ans} 片餅乾！`, '#16A34A');
            api.speak(`太好吃了！${prob.a} ${opWord} ${prob.b} 等於 ${prob.ans} 片餅乾！`);
            api.setScore(round, `餵飽 ${totalRounds} 次`);

            api.setTimeout(() => {
              if (round >= totalRounds) {
                api.winLevel(3, round * 25, '小怪獸吃得飽飽的，你的加減法超厲害！');
              } else {
                nextRound();
              }
            }, 1080);
          }
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'candy', elapsed);
        // 烘焙坊柔和暖光與飄浮香草金粉
        drawSoftGlow(ctx, 290, 175, 290, 'rgba(254, 243, 199, 0.36)', 'rgba(254, 243, 199, 0)');
        drawSoftGlow(ctx, MONSTER_X, MONSTER_Y, 175, 'rgba(244, 114, 182, 0.2)', 'rgba(244, 114, 182, 0)');
        drawAmbientMotes(ctx, elapsed, 14, ['#FFFFFF', '#FEF08A', '#FBCFE8'], -20, 820, 16, 480);

        // 左側立體餅乾算式烘焙白板（厚實陰影＋雙層金邊＋高光帶）
        api.draw.roundRect(ctx, 34, 58, 518, 272, 26, 'rgba(120, 53, 15, 0.16)');
        api.draw.roundRect(ctx, 34, 52, 518, 272, 26, 'rgba(255,255,255,0.96)', '#F59E0B', 5);
        api.draw.roundRect(ctx, 41, 59, 504, 258, 20, null, 'rgba(251, 191, 36, 0.42)', 2);

        if (prob) {
          // 減法且總數 <= 12 時，直接在同一盤把減掉的餅乾打叉叉，幼兒秒懂減法！
          if (prob.op === '-' && prob.a <= 12) {
            api.draw.roundRect(ctx, 56, 70, 474, 158, 18, '#FFFBEB', '#FDE68A', 3);
            const cols = Math.min(6, prob.a);
            const rows = Math.ceil(prob.a / 6);
            const r = 19;
            const gapX = 64;
            const gapY = 58;
            const sx = 56 + (474 - (cols - 1) * gapX) / 2;
            const sy = 70 + (158 - (rows - 1) * gapY) / 2;
            for (let i = 0; i < prob.a; i++) {
              const c = i % 6;
              const rr = Math.floor(i / 6);
              const isEaten = i >= prob.ans;
              drawSingleCookie(ctx, sx + c * gapX, sy + rr * gapY, r, isEaten);
            }
          } else {
            // 左右兩盤視覺化餅乾或十進位餅乾禮盒
            api.draw.roundRect(ctx, 52, 68, 202, 162, 18, '#FFFBEB', '#FDE68A', 3);
            drawVisualAmount(ctx, prob.a, 52, 68, 202, 162);

            const opSymbol = prob.op === '+' ? '＋' : '－';
            const opColor = prob.op === '+' ? '#16A34A' : '#E11D48';
            const opScale = 1 + Math.sin(elapsed * 3.5) * 0.05;
            ctx.save();
            ctx.translate(293, 149);
            ctx.scale(opScale, opScale);
            api.draw.glossyBall(ctx, 0, 0, 24, opColor, '#FFFFFF');
            api.draw.text(ctx, opSymbol, 0, 1, 28, '#FFFFFF');
            ctx.restore();

            api.draw.roundRect(ctx, 334, 68, 202, 162, 18, '#FFFBEB', '#FDE68A', 3);
            drawVisualAmount(ctx, prob.b, 334, 68, 202, 162);
          }

          // 大字算式列（答對時閃金光綠框）
          const sym = prob.op === '+' ? '＋' : '－';
          const ansStr = chewTimer > 0 ? String(prob.ans) : '？';
          const eqBg = chewTimer > 0 ? '#DCFCE7' : '#FEF3C7';
          const eqBorder = chewTimer > 0 ? '#22C55E' : '#F59E0B';
          api.draw.roundRect(ctx, 95, 244, 396, 62, 18, eqBg, eqBorder, 3.5);
          api.draw.text(ctx, `${prob.a}  ${sym}  ${prob.b}  ＝  ${ansStr}`, 293, 276, 34, chewTimer > 0 ? '#15803D' : '#92400E');
        }

        // 右側貪吃小怪獸
        drawMonster(ctx, elapsed);

        // 飛行餅乾星塵尾跡
        plateTrail.forEach(pt => {
          const a = clamp(pt.life / pt.maxLife, 0, 1);
          ctx.save();
          ctx.globalAlpha = a * 0.85;
          drawSparkle4(ctx, pt.x, pt.y, pt.r * a, pt.col, elapsed * 5);
          ctx.restore();
        });

        // 下方四個立體陶瓷餅乾選項盤
        options.forEach((opt, idx) => {
          if (opt.hidden) return;
          const isHover = api.pointer.x >= opt.x && api.pointer.x <= opt.x + opt.w &&
                          api.pointer.y >= opt.y && api.pointer.y <= opt.y + opt.h;
          const dy = isHover ? -6 : Math.sin(elapsed * 2.4 + idx * 1.1) * 1.6;
          if (isHover) {
            drawSoftGlow(ctx, opt.x + opt.w / 2, opt.y + opt.h / 2, 92, opt.color, 'rgba(255,255,255,0)', 0.28);
          }
          api.draw.roundRect(ctx, opt.x, opt.y + 7, opt.w, opt.h, 24, 'rgba(0,0,0,0.18)');
          api.draw.roundRect(ctx, opt.x, opt.y + dy, opt.w, opt.h, 24, '#FFFFFF', opt.color, isHover ? 6 : 5);
          // 頂部陶瓷亮光條
          api.draw.roundRect(ctx, opt.x + 12, opt.y + dy + 6, opt.w - 24, 10, 5, 'rgba(255,255,255,0.65)');

          // 盤子底立體雙環橢圓
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(opt.x + opt.w / 2, opt.y + dy + 78, 58, 19, 0, 0, Math.PI * 2);
          ctx.fillStyle = opt.color;
          ctx.globalAlpha = 0.24;
          ctx.fill();
          ctx.strokeStyle = opt.color;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();

          // 小餅乾裝飾（懸停微彈）與清楚大數字
          const miniCount = Math.min(3, opt.val);
          for (let k = 0; k < miniCount; k++) {
            const cookieBob = isHover ? -Math.abs(Math.sin(elapsed * 9 + k)) * 4 : 0;
            drawSingleCookie(ctx, opt.x + opt.w / 2 + (k - (miniCount - 1) / 2) * 26, opt.y + dy + 76 + cookieBob, 10, false);
          }
          api.draw.text(ctx, `${opt.val} 片`, opt.x + opt.w / 2, opt.y + dy + 36, 32, '#1E293B');
        });

        // 飛行中的餅乾盤動畫
        if (flyingPlate) {
          const fx = flyingPlate.curX || flyingPlate.sx;
          const fy = flyingPlate.curY || flyingPlate.sy;
          const scale = Math.max(0.45, 1 - flyingPlate.t * 0.35);
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(Math.sin(flyingPlate.t * Math.PI) * 0.18);
          ctx.scale(scale, scale);
          api.draw.roundRect(ctx, -55, -35, 110, 70, 20, '#FFFFFF', flyingPlate.color, 4);
          drawSingleCookie(ctx, -22, 4, 14, false);
          api.draw.text(ctx, String(flyingPlate.val), 18, 4, 30, '#1E293B');
          ctx.restore();
        }

        // 繪製怪獸咀嚼餅乾碎屑
        crumbs.forEach(c => {
          ctx.save();
          ctx.globalAlpha = clamp(c.life / c.maxLife, 0, 1);
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.fillStyle = c.col;
          ctx.beginPath();
          ctx.arc(0, 0, posR(c.r), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 繪製答對滿足愛心
        hearts.forEach(h => {
          ctx.save();
          ctx.globalAlpha = clamp(h.life / h.maxLife, 0, 1);
          drawHeart(ctx, h.x, h.y, h.size, h.col, '#FFFFFF');
          ctx.restore();
        });
      });

      nextRound();
    }
  });

  // ===========================================================================
  // 052 披薩主廚學分數
  // ===========================================================================
  registerGame({
    id: 'g052',
    num: 52,
    title: '披薩主廚學分數',
    category: 'math',
    ages: ['9-10', '11-12'],
    ageLabel: '國小 3–6年級',
    sourceTag: '分數視覺化神器',
    icon: '🍕',
    bgmTrack: 2,
    rulesText: '聽客人點餐想要幾分之幾個披薩，點擊披薩切片裝進右邊餐盤，再按下上菜鈕！',
    setup(api) {
      const CUSTOMERS = [
        { name: '棕熊先生', emoji: '🐻' },
        { name: '獅子店長', emoji: '🦁' },
        { name: '狐狸小姐', emoji: '🦊' },
        { name: '熊貓弟弟', emoji: '🐼' },
        { name: '無尾熊妹妹', emoji: '🐨' },
        { name: '兔子主廚', emoji: '🐰' }
      ];

      const lv = api.level;
      const totalOrders = 4 + Math.min(3, Math.floor(lv / 3));
      let orderDone = 0;
      let totalSlices = 4;
      let targetDen = 4;
      let targetNum = 3;
      let customer = CUSTOMERS[0];
      let slices = [];
      let servingLocked = false;
      let plateBounce = 0;
      let boardBounce = 0;
      let celebrateTimer = 0;
      let wrongTimer = 0;
      let sliceTrails = [];
      let plateRipples = [];

      const BOARD_CX = 178;
      const BOARD_CY = 278;
      const PLATE_CX = 458;
      const PLATE_CY = 278;
      const PIZZA_R = 116;

      function generateOrder() {
        servingLocked = false;
        customer = CUSTOMERS[randInt(0, CUSTOMERS.length - 1)];

        if (lv === 1) {
          const pool = [2, 4];
          totalSlices = pool[randInt(0, pool.length - 1)];
          targetDen = totalSlices;
          targetNum = randInt(1, targetDen - 1);
        } else if (lv <= 3) {
          const pool = [2, 3, 4];
          totalSlices = pool[randInt(0, pool.length - 1)];
          targetDen = totalSlices;
          targetNum = randInt(1, targetDen - 1);
        } else if (lv <= 7) {
          const pool = [3, 4, 6, 8];
          totalSlices = pool[randInt(0, pool.length - 1)];
          targetDen = totalSlices;
          targetNum = randInt(1, targetDen - 1);
        } else {
          // 高關卡加入等值分數挑戰（如切成 6 片點 1/2 或 2/3；切成 8 片點 1/4 或 3/4）
          const eqOrders = [
            { slices: 6, den: 2, num: 1 },
            { slices: 6, den: 3, num: 1 },
            { slices: 6, den: 3, num: 2 },
            { slices: 8, den: 2, num: 1 },
            { slices: 8, den: 4, num: 1 },
            { slices: 8, den: 4, num: 3 },
            { slices: 8, den: 8, num: 5 },
            { slices: 6, den: 6, num: 5 }
          ];
          const picked = eqOrders[randInt(0, eqOrders.length - 1)];
          totalSlices = picked.slices;
          targetDen = picked.den;
          targetNum = picked.num;
        }

        slices = [];
        for (let i = 0; i < totalSlices; i++) {
          slices.push({
            idx: i,
            inPlate: false,
            anim: 0 // 0=在左烤盤, 1=在右餐盤
          });
        }

        api.setScore(orderDone, `完成 ${totalOrders} 份餐點`);
        const extraHint = totalSlices !== targetDen ? `（披薩切成 ${totalSlices} 等份喔！）` : '';
        api.setPrompt(
          `${customer.name}說：「請給我 ${targetDen} 分之 ${targetNum} 個披薩！」${extraHint}`,
          true
        );
        syncHotspots();
      }

      function syncHotspots() {
        api.clearHotspots();
        api.addHotspot(
          'pizza_board',
          BOARD_CX - PIZZA_R - 12, BOARD_CY - PIZZA_R - 12,
          (PIZZA_R + 12) * 2, (PIZZA_R + 12) * 2,
          `剛出爐的披薩，切成了 ${totalSlices} 等份，點切片裝進餐盤`,
          null,
          false
        );
        api.addHotspot(
          'serve_plate',
          PLATE_CX - PIZZA_R - 12, PLATE_CY - PIZZA_R - 12,
          (PIZZA_R + 12) * 2, (PIZZA_R + 12) * 2,
          '客人的餐盤，點盤子裡的披薩可以退回烤盤',
          null,
          false
        );
        api.addHotspot(
          'customer_card',
          608, 56, 172, 265,
          `${customer.name}點餐：請給我 ${targetDen} 分之 ${targetNum} 個披薩`,
          null,
          true
        );
        api.addHotspot(
          'serve_btn',
          612, 348, 164, 72,
          '叮咚上菜按鈕',
          () => checkServe(),
          false
        );
      }

      function countInPlate() {
        return slices.filter(s => s.inPlate).length;
      }

      function angleToSliceIndex(cx, cy, px, py) {
        let ang = Math.atan2(py - cy, px - cx) + Math.PI / 2;
        if (ang < 0) ang += Math.PI * 2;
        return Math.floor((ang / (Math.PI * 2)) * totalSlices) % totalSlices;
      }

      api.onPointerDown((px, py) => {
        if (servingLocked) return;

        // 點擊左側烤盤：把披薩片移到餐盤
        if (Math.hypot(px - BOARD_CX, py - BOARD_CY) <= PIZZA_R + 14) {
          const idx = angleToSliceIndex(BOARD_CX, BOARD_CY, px, py);
          let target = !slices[idx].inPlate ? slices[idx] : slices.find(s => !s.inPlate);
          if (target) {
            target.inPlate = true;
            plateBounce = 1.0;
            sliceTrails.push({
              sx: BOARD_CX, sy: BOARD_CY, tx: PLATE_CX, ty: PLATE_CY,
              life: 0.36, maxLife: 0.36, forward: true
            });
            plateRipples.push({ x: PLATE_CX, y: PLATE_CY, r: 22, maxR: PIZZA_R + 18, life: 0.38, maxLife: 0.38, col: '#38BDF8' });
            const cur = countInPlate();
            api.sfx('pop');
            api.note(60 + Math.min(12, cur * 2), 0.16, 'triangle');
            api.speak(`${totalSlices} 分之 ${cur}`, { rate: 1.08 });
          }
          return;
        }

        // 點擊右側餐盤：把披薩片退回烤盤
        if (Math.hypot(px - PLATE_CX, py - PLATE_CY) <= PIZZA_R + 14) {
          const idx = angleToSliceIndex(PLATE_CX, PLATE_CY, px, py);
          let target = slices[idx].inPlate ? slices[idx] : slices.slice().reverse().find(s => s.inPlate);
          if (target) {
            target.inPlate = false;
            boardBounce = 1.0;
            sliceTrails.push({
              sx: PLATE_CX, sy: PLATE_CY, tx: BOARD_CX, ty: BOARD_CY,
              life: 0.32, maxLife: 0.32, forward: false
            });
            plateRipples.push({ x: BOARD_CX, y: BOARD_CY, r: 22, maxR: PIZZA_R + 14, life: 0.34, maxLife: 0.34, col: '#F59E0B' });
            const cur = countInPlate();
            api.sfx('bounce');
            api.note(58 + Math.min(10, cur), 0.12, 'sine');
            api.speak(cur === 0 ? '餐盤清空囉' : `剩下 ${totalSlices} 分之 ${cur}`, { rate: 1.08 });
          }
        }
      });

      function checkServe() {
        if (servingLocked) return;
        const picked = countInPlate();
        const expected = Math.round((targetNum / targetDen) * totalSlices);

        if (picked === expected) {
          servingLocked = true;
          celebrateTimer = 1.25;
          plateBounce = 1.0;
          orderDone++;
          safeShake(api, 3.0);
          safeFlash(api, '#FEF9C3', 0.18);
          api.sfx('correct');
          api.setTimeout(() => api.sfx('star'), 160);
          api.particles(PLATE_CX, PLATE_CY, ['#FACC15', '#EF4444', '#22C55E', '#FFFFFF'], 30);
          api.particles(694, 145, ['#F472B6', '#FACC15', '#38BDF8'], 20);
          api.popupText(PLATE_CX, PLATE_CY - 82, `上菜成功！${targetNum}/${targetDen} 個披薩！`, '#16A34A');
          const eqSpeech = totalSlices !== targetDen
            ? `太棒了！${totalSlices} 分之 ${picked} 就等於 ${targetDen} 分之 ${targetNum} 個披薩！`
            : `美味上菜！剛好是 ${targetDen} 分之 ${targetNum} 個披薩！`;
          api.speak(eqSpeech);
          api.setScore(orderDone, `完成 ${totalOrders} 份餐點`);

          api.setTimeout(() => {
            if (orderDone >= totalOrders) {
              api.winLevel(3, orderDone * 30, '太厲害了！你是精通分數的五星級披薩大主廚！');
            } else {
              generateOrder();
            }
          }, 1220);
        } else {
          wrongTimer = 0.9;
          plateBounce = 0.6;
          api.sfx('wrong');
          api.popupText(PLATE_CX, PLATE_CY - 70, `目前是 ${picked}/${totalSlices} 個喔！`, '#E11D48');
          if (picked === 0) {
            api.speak(`餐盤還是空的喔！請點左邊的披薩切片，裝滿 ${targetDen} 分之 ${targetNum} 個披薩！`);
          } else {
            api.speak(`目前盤子裡是 ${totalSlices} 分之 ${picked} 個，客人點的是 ${targetDen} 分之 ${targetNum} 個披薩，再調整看看！`);
          }
        }
      }

      // 繪製標準數學分數（分子／橫線／分母）
      function drawFraction(ctx, num, den, cx, cy, size, color) {
        api.draw.text(ctx, String(num), cx, cy - size * 0.62, size, color);
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(3, size * 0.13);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - size * 0.72, cy);
        ctx.lineTo(cx + size * 0.72, cy);
        ctx.stroke();
        ctx.restore();
        api.draw.text(ctx, String(den), cx, cy + size * 0.68, size, color);
      }

      // 繪製立體白色主廚高帽
      function drawChefHat(ctx, cx, cy, scale) {
        const s = scale || 1;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(s, s);
        // 柔和陰影
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.beginPath();
        ctx.ellipse(0, 12, 22, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        // 蓬鬆帽頂三雲球
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-13, -5, 11, 0, Math.PI * 2);
        ctx.arc(0, -10, 13, 0, Math.PI * 2);
        ctx.arc(13, -5, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 帽簷帶子與紅飾條
        api.draw.roundRect(ctx, -18, 0, 36, 13, 5, '#FFFFFF', '#94A3B8', 2);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-16, 7, 32, 3.5);
        ctx.restore();
      }

      // 繪製單片扇形美味臘腸起司披薩（酥脆芝麻餅皮、牽絲濃起司高光、油花臘腸、蘑菇與羅勒葉）
      function drawPizzaSlice(ctx, cx, cy, r, idx, total, elapsed) {
        const step = (Math.PI * 2) / total;
        const a0 = idx * step - Math.PI / 2 + 0.022;
        const a1 = (idx + 1) * step - Math.PI / 2 - 0.022;
        const mid = (a0 + a1) / 2;

        ctx.save();
        // 切片柔和底部立體陰影
        ctx.save();
        ctx.translate(2, 4);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, posR(r), a0, a1);
        ctx.closePath();
        ctx.fillStyle = 'rgba(120, 53, 15, 0.2)';
        ctx.fill();
        ctx.restore();

        // 金黃烤脆外餅皮漸層
        const crustGrad = ctx.createRadialGradient(cx, cy, posR(r * 0.76), cx, cy, posR(r));
        crustGrad.addColorStop(0, '#FBBF24');
        crustGrad.addColorStop(0.55, '#D97706');
        crustGrad.addColorStop(1, '#92400E');
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, posR(r), a0, a1);
        ctx.closePath();
        ctx.fillStyle = crustGrad;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#78350F';
        ctx.stroke();

        // 紅醬薄底與濃郁牽絲起司內餡
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, posR(r * 0.87), a0, a1);
        ctx.closePath();
        ctx.fillStyle = '#DC2626';
        ctx.fill();

        const cheeseGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, posR(r * 0.83));
        cheeseGrad.addColorStop(0, '#FEF9C3');
        cheeseGrad.addColorStop(0.45, '#FEF08A');
        cheeseGrad.addColorStop(0.8, '#FACC15');
        cheeseGrad.addColorStop(1, '#F59E0B');
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, posR(r * 0.83), a0, a1);
        ctx.closePath();
        ctx.fillStyle = cheeseGrad;
        ctx.fill();

        // 融化起司微高光反光點（隨窯烤暖光微閃）
        const shineA = 0.26 + 0.14 * Math.sin((elapsed || 0) * 3 + idx);
        ctx.fillStyle = `rgba(255, 255, 255, ${shineA.toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(
          cx + Math.cos(mid + step * 0.06) * (r * 0.42),
          cy + Math.sin(mid + step * 0.06) * (r * 0.42),
          posR(r * 0.08), posR(r * 0.04), mid, 0, Math.PI * 2
        );
        ctx.fill();

        // 外餅皮香烤芝麻與焦脆烤斑
        ctx.fillStyle = '#FEF3C7';
        [-0.24, 0, 0.24].forEach(k => {
          const sa = mid + step * k;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(sa) * (r * 0.91), cy + Math.sin(sa) * (r * 0.91), 1.9, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = 'rgba(120, 53, 15, 0.35)';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(mid - step * 0.12) * (r * 0.94), cy + Math.sin(mid - step * 0.12) * (r * 0.94), 2.5, 0, Math.PI * 2);
        ctx.fill();

        // 義式紅臘腸片（含油花小白點＋烤邊高光）
        const pepR = posR(Math.max(7, Math.min(12, (r * 0.4) / (total * 0.35))));
        const px1 = cx + Math.cos(mid - step * 0.08) * (r * 0.54);
        const py1 = cy + Math.sin(mid - step * 0.08) * (r * 0.54);
        ctx.beginPath();
        ctx.arc(px1 + 1, py1 + 1.6, pepR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(127, 29, 29, 0.28)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px1, py1, pepR, 0, Math.PI * 2);
        ctx.fillStyle = '#B91C1C';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#7F1D1D';
        ctx.stroke();
        ctx.fillStyle = '#FECACA';
        ctx.beginPath();
        ctx.arc(px1 - pepR * 0.3, py1 - pepR * 0.22, 2, 0, Math.PI * 2);
        ctx.arc(px1 + pepR * 0.28, py1 + pepR * 0.24, 1.6, 0, Math.PI * 2);
        ctx.fill();
        // 臘腸表面油亮微光
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.beginPath();
        ctx.ellipse(px1 - pepR * 0.26, py1 - pepR * 0.36, posR(pepR * 0.3), posR(pepR * 0.14), -0.5, 0, Math.PI * 2);
        ctx.fill();

        if (total <= 6) {
          // 翠綠羅勒葉（含葉脈）＋黑橄欖圈＋嫩白蘑菇點綴
          const px2 = cx + Math.cos(mid + step * 0.16) * (r * 0.34);
          const py2 = cy + Math.sin(mid + step * 0.16) * (r * 0.34);
          ctx.save();
          ctx.translate(px2, py2);
          ctx.rotate(mid);
          ctx.fillStyle = '#16A34A';
          ctx.beginPath();
          ctx.ellipse(0, 0, 8, 4.5, 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#86EFAC';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-5, 0);
          ctx.lineTo(5, 0);
          ctx.stroke();
          ctx.restore();

          const ox = cx + Math.cos(mid + step * 0.14) * (r * 0.66);
          const oy = cy + Math.sin(mid + step * 0.14) * (r * 0.66);
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(ox, oy, 4.6, 0, Math.PI * 2);
          ctx.stroke();

          // 嫩白小蘑菇片
          const mx = cx + Math.cos(mid - step * 0.15) * (r * 0.28);
          const my = cy + Math.sin(mid - step * 0.15) * (r * 0.28);
          ctx.fillStyle = '#FEF3C7';
          ctx.strokeStyle = '#B45309';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(mx, my, 4.5, Math.PI, 0);
          ctx.lineTo(mx + 2, my + 4);
          ctx.lineTo(mx - 2, my + 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      function drawCircleGrid(ctx, cx, cy, r, total, strokeColor) {
        ctx.save();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        for (let i = 0; i < total; i++) {
          const ang = (i * Math.PI * 2) / total - Math.PI / 2;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
          ctx.stroke();
        }
        ctx.restore();
      }

      api.onUpdate((dt) => {
        if (plateBounce > 0) plateBounce = Math.max(0, plateBounce - dt * 2.6);
        if (boardBounce > 0) boardBounce = Math.max(0, boardBounce - dt * 2.6);
        if (celebrateTimer > 0) celebrateTimer = Math.max(0, celebrateTimer - dt);
        if (wrongTimer > 0) wrongTimer = Math.max(0, wrongTimer - dt);

        slices.forEach(s => {
          const target = s.inPlate ? 1 : 0;
          s.anim += (target - s.anim) * Math.min(1, dt * 11);
        });
        for (let i = sliceTrails.length - 1; i >= 0; i--) {
          sliceTrails[i].life -= dt;
          if (sliceTrails[i].life <= 0) sliceTrails.splice(i, 1);
        }
        for (let i = plateRipples.length - 1; i >= 0; i--) {
          plateRipples[i].life -= dt;
          if (plateRipples[i].life <= 0) plateRipples.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'wood', elapsed);

        // 窯烤爐暖橘氛圍頂光與飄浮香料微光
        drawSoftGlow(ctx, 190, 120, 260, 'rgba(251, 146, 60, 0.24)', 'rgba(251, 146, 60, 0)');
        drawSoftGlow(ctx, 458, 270, 200, 'rgba(254, 240, 138, 0.2)', 'rgba(254, 240, 138, 0)');
        drawAmbientMotes(ctx, elapsed, 12, ['#FEF08A', '#FFFFFF', '#FDBA74'], -20, 820, 22, 480);

        // 餐廳紅白格紋桌巾雨棚頂飾＋柔和垂影（涵蓋 16:9 左右延伸區）
        ctx.fillStyle = 'rgba(120, 53, 15, 0.14)';
        ctx.fillRect(-60, 14, 920, 6);
        for (let i = -2; i < 18; i++) {
          ctx.fillStyle = Math.abs(i) % 2 === 0 ? '#EF4444' : '#FFFFFF';
          ctx.fillRect(i * 50, 0, 50, 15);
        }

        // 左側木製披薩烤盤底座（含彈性回彈與年輪木紋質感）
        const bScale = boardBounce > 0 ? jellyBounce(1 - boardBounce) : 1;
        ctx.save();
        ctx.translate(BOARD_CX, BOARD_CY);
        ctx.scale(bScale, bScale);
        // 烤盤把柄
        api.draw.roundRect(ctx, -20, PIZZA_R + 4, 40, 32, 10, '#92400E', '#78350F', 3);
        ctx.beginPath();
        ctx.arc(0, 7, posR(PIZZA_R + 18), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(69,26,3,0.22)';
        ctx.fill();
        const woodGrad = ctx.createRadialGradient(-30, -30, 14, 0, 0, posR(PIZZA_R + 18));
        woodGrad.addColorStop(0, '#D97706');
        woodGrad.addColorStop(0.7, '#B45309');
        woodGrad.addColorStop(1, '#78350F');
        ctx.beginPath();
        ctx.arc(0, 0, posR(PIZZA_R + 18), 0, Math.PI * 2);
        ctx.fillStyle = woodGrad;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#78350F';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, posR(PIZZA_R), 0, Math.PI * 2);
        ctx.fillStyle = '#FEF3C7';
        ctx.fill();
        ctx.restore();
        drawCircleGrid(ctx, BOARD_CX, BOARD_CY, PIZZA_R, totalSlices, 'rgba(180,83,9,0.35)');
        api.draw.text(ctx, `🍕 烤盤（共切 ${totalSlices} 等份）`, BOARD_CX, 444, 19, '#78350F');

        // 右側客人潔白陶瓷餐盤（含彈性回彈與釉面高光）
        const pScale = plateBounce > 0 ? jellyBounce(1 - plateBounce) : 1;
        ctx.save();
        ctx.translate(PLATE_CX, PLATE_CY);
        ctx.scale(pScale, pScale);
        ctx.beginPath();
        ctx.arc(0, 7, posR(PIZZA_R + 18), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, posR(PIZZA_R + 18), 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = wrongTimer > 0 ? '#FB7185' : (servingLocked ? '#22C55E' : '#38BDF8');
        ctx.stroke();
        const innerGrad = ctx.createRadialGradient(-28, -28, 10, 0, 0, posR(PIZZA_R));
        innerGrad.addColorStop(0, '#FFFFFF');
        innerGrad.addColorStop(1, '#E0F2FE');
        ctx.beginPath();
        ctx.arc(0, 0, posR(PIZZA_R), 0, Math.PI * 2);
        ctx.fillStyle = innerGrad;
        ctx.fill();
        ctx.restore();
        drawCircleGrid(ctx, PLATE_CX, PLATE_CY, PIZZA_R, totalSlices, 'rgba(56,189,248,0.45)');

        // 餐盤彈性波紋光環
        plateRipples.forEach(rp => {
          const prog = 1 - rp.life / rp.maxLife;
          const rad = posR(lerp(rp.r, rp.maxR, prog));
          ctx.save();
          ctx.globalAlpha = clamp((1 - prog) * 0.65, 0, 1);
          ctx.strokeStyle = rp.col;
          ctx.lineWidth = Math.max(1.5, 5 * (1 - prog));
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 餐盤已裝進度看板＋迷你分數條
        const curPicked = countInPlate();
        api.draw.roundRect(ctx, PLATE_CX - 116, 56, 232, 64, 18, '#FFFFFF', '#0284C7', 3);
        api.draw.text(ctx, `餐盤已裝：${curPicked} / ${totalSlices} 個`, PLATE_CX, 79, 20, '#0369A1');
        // 視覺化等分格進度條
        const barW = 192;
        const barX = PLATE_CX - barW / 2;
        const segW = barW / totalSlices;
        for (let i = 0; i < totalSlices; i++) {
          api.draw.roundRect(ctx, barX + i * segW + 1.5, 98, Math.max(4, segW - 3), 12, 4, i < curPicked ? '#F59E0B' : '#E0F2FE', '#0284C7', 1.2);
        }
        api.draw.text(ctx, '🍽️ 點切片可裝盤或退回', PLATE_CX, 444, 18.5, '#0369A1');

        // 切刀／披薩鏟滑過銀白流光殘影
        sliceTrails.forEach(tr => {
          const a = clamp(tr.life / tr.maxLife, 0, 1);
          ctx.save();
          ctx.globalAlpha = a * 0.65;
          ctx.strokeStyle = tr.forward ? '#FEF08A' : '#BAE6FD';
          ctx.lineWidth = 10 * a;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tr.sx, tr.sy);
          ctx.quadraticCurveTo((tr.sx + tr.tx) / 2, tr.sy - 66, tr.tx, tr.ty);
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3.5 * a;
          ctx.stroke();
          ctx.restore();
        });

        // 繪製每一片披薩（含拉絲起司絲與平滑拋弧飛行過渡）
        slices.forEach(s => {
          const cx = BOARD_CX + (PLATE_CX - BOARD_CX) * s.anim;
          const cy = BOARD_CY + (PLATE_CY - BOARD_CY) * s.anim - Math.sin(s.anim * Math.PI) * 42;

          // 切片拉出途中繪製濃郁牽絲金黃起司弧線！
          if (s.anim > 0.04 && s.anim < 0.88) {
            const stretchAlpha = clamp(Math.sin(s.anim * Math.PI) * 0.9, 0, 1);
            ctx.save();
            ctx.globalAlpha = stretchAlpha;
            for (let k = -1; k <= 1; k++) {
              ctx.strokeStyle = k === 0 ? '#FEF08A' : '#FACC15';
              ctx.lineWidth = Math.max(1.5, (4.2 - Math.abs(k)) * (1 - s.anim * 0.55));
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(BOARD_CX + k * 8, BOARD_CY + k * 6);
              ctx.quadraticCurveTo((BOARD_CX + cx) / 2, (BOARD_CY + cy) / 2 + 18 + k * 7, cx, cy);
              ctx.stroke();
            }
            ctx.restore();
          }

          drawPizzaSlice(ctx, cx, cy, PIZZA_R, s.idx, totalSlices, elapsed);
        });

        // 剛出爐披薩裊裊上升的熱騰騰暖白香氣蒸氣絲帶
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const sx = BOARD_CX - 36 + i * 36;
          const phase = elapsed * 1.8 + i * 1.9;
          const rise = ((phase * 18) % 44);
          ctx.globalAlpha = Math.sin((rise / 44) * Math.PI) * 0.42;
          ctx.beginPath();
          ctx.moveTo(sx, BOARD_CY - 82 - rise);
          ctx.quadraticCurveTo(sx + Math.sin(phase * 2) * 10, BOARD_CY - 98 - rise, sx - Math.sin(phase * 2) * 8, BOARD_CY - 114 - rise);
          ctx.stroke();
        }
        ctx.restore();

        // 最右側動物客人點餐單卡片（含廚師帽、呼吸縮放、舉帽慶祝與溫柔搖頭鼓勵）
        const cardShake = wrongTimer > 0 ? Math.sin(elapsed * 32) * 4 * (wrongTimer / 0.9) : 0;
        const cardX = 608 + cardShake;
        api.draw.roundRect(ctx, cardX, 62, 172, 268, 24, 'rgba(120,53,15,0.16)');
        api.draw.roundRect(ctx, cardX, 56, 172, 268, 24, '#FFFFFF', servingLocked ? '#22C55E' : '#F97316', 5);

        const breathe = Math.sin(elapsed * 2.8);
        const bounce = servingLocked ? -Math.abs(Math.sin(elapsed * 11)) * 12 : breathe * 2.8;
        const custScaleX = servingLocked ? 1 - Math.sin(elapsed * 11) * 0.05 : 1 + breathe * 0.025;
        const custScaleY = servingLocked ? 1 + Math.sin(elapsed * 11) * 0.05 : 1 - breathe * 0.025;
        ctx.save();
        ctx.translate(cardX + 86, 114 + bounce);
        ctx.scale(custScaleX, custScaleY);
        api.draw.emoji(ctx, customer.emoji, 0, 0, 56);
        ctx.restore();

        // 可愛白色主廚高帽（答對上菜成功時開心高舉跳動慶祝！）
        const hatLift = servingLocked ? -16 - Math.abs(Math.sin(elapsed * 12)) * 14 : bounce * 0.6;
        const hatTilt = servingLocked ? Math.sin(elapsed * 12) * 0.22 : Math.sin(elapsed * 2.2) * 0.05;
        ctx.save();
        ctx.translate(cardX + 86, 74 + hatLift);
        ctx.rotate(hatTilt);
        drawChefHat(ctx, 0, 0, 0.88);
        ctx.restore();

        if (servingLocked) {
          drawSparkle4(ctx, cardX + 32, 92, 9, '#FACC15', elapsed * 4);
          drawSparkle4(ctx, cardX + 142, 96, 8, '#FB7185', -elapsed * 4);
          drawHeart(ctx, cardX + 144, 72 - Math.abs(Math.sin(elapsed * 6)) * 8, 9, '#FB7185', '#FFFFFF');
        }

        api.draw.text(ctx, customer.name, cardX + 86, 154, 18.5, '#475569');

        api.draw.roundRect(ctx, cardX + 18, 170, 136, 136, 18, '#FFF7ED', '#FDBA74', 3);
        api.draw.text(ctx, '我要點：', cardX + 86, 190, 16, '#9A3412');
        drawFraction(ctx, targetNum, targetDen, cardX + 68, 248, 30, '#EA580C');
        api.draw.text(ctx, '個', cardX + 122, 250, 22, '#9A3412');

        // 上菜大按鈕（懸停光暈強化）
        const btnHover = api.pointer.x >= 612 && api.pointer.x <= 776 && api.pointer.y >= 348 && api.pointer.y <= 420;
        if (btnHover) {
          drawSoftGlow(ctx, 694, 384, 88, 'rgba(34, 197, 94, 0.35)', 'rgba(34, 197, 94, 0)');
        }
        api.draw.pillButton(ctx, 612, 348, 164, 72, '🛎️ 上菜！', '#22C55E', '#FFFFFF', btnHover);
      });

      generateOrder();
    }
  });

  // ===========================================================================
  // 053 九九乘法太空防衛戰
  // ===========================================================================
  registerGame({
    id: 'g053',
    num: 53,
    title: '九九乘法太空防衛戰',
    category: 'math',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 2–6年級',
    sourceTag: '乘法表遊戲化',
    icon: '🛸',
    bgmTrack: 4,
    rulesText: '看下方太空炮台的九九乘法題目，瞄準上方正確答案的能量隕石發射雷射轟爆它！',
    setup(api) {
      const lv = api.level;
      const goalWaves = 5 + Math.floor(lv / 2);
      let waveCleared = 0;
      let shields = 3;
      let factorA = 2;
      let factorB = 3;
      let answer = 6;
      let meteors = [];
      let laser = null;
      let waveLocked = false;
      let recoil = 0;
      let shieldHitTimer = 0;
      let pilotCheerTimer = 0;
      let debris = [];
      let shockwaves = [];

      const TURRET_X = 400;
      const TURRET_Y = 438;
      const METEOR_COLORS = ['#38BDF8', '#F472B6', '#FACC15', '#4ADE80', '#A78BFA', '#FB923C'];

      function getAllowedTables(level) {
        if (level === 1) return [2, 5];
        if (level === 2) return [2, 3, 5];
        if (level === 3) return [2, 3, 4, 5];
        if (level === 4) return [2, 3, 4, 5, 6];
        if (level === 5) return [3, 4, 5, 6, 7];
        if (level === 6) return [4, 5, 6, 7, 8];
        if (level === 7) return [6, 7, 8, 9];
        return [2, 3, 4, 5, 6, 7, 8, 9];
      }

      function spawnWave(newQuestion) {
        waveLocked = false;
        if (newQuestion !== false) {
          const tables = getAllowedTables(lv);
          factorA = tables[randInt(0, tables.length - 1)];
          factorB = lv === 1 ? randInt(1, 9) : randInt(2, 9);
          if (Math.random() < 0.4) {
            const tmp = factorA;
            factorA = factorB;
            factorB = tmp;
          }
          answer = factorA * factorB;
          api.setPrompt(`太空雷達警報！請問 ${factorA} 乘以 ${factorB} 等於多少？點正確隕石發射雷射！`, true);
        }

        api.setScore(`${waveCleared} / ${goalWaves} 波`, `護盾 ${'❤️'.repeat(shields)}`);

        const nums = new Set([answer]);
        const nearPool = [
          factorA * Math.max(1, factorB - 1),
          factorA * Math.min(9, factorB + 1),
          Math.max(2, factorA - 1) * factorB,
          Math.min(9, factorA + 1) * factorB,
          answer + 2,
          Math.max(2, answer - 2),
          answer + 4
        ];
        shuffle(nearPool).forEach(v => {
          if (nums.size < 4 && v > 0 && v <= 90) nums.add(v);
        });
        while (nums.size < 4) {
          nums.add(randInt(4, 81));
        }

        const lanes = [130, 310, 490, 670];
        const fallSpeed = 23 + lv * 2.8;
        // 開場第一幀即在畫面可見區上方（y = 68 / 92）緩緩進入，畫面豐富不空窗！
        meteors = shuffle(Array.from(nums)).map((val, idx) => ({
          id: `meteor_${waveCleared}_${idx}`,
          val,
          baseX: lanes[idx],
          x: lanes[idx],
          y: 68 + (idx % 2) * 24,
          r: 43,
          vy: fallSpeed + (idx % 2) * 2.5,
          phase: Math.random() * Math.PI * 2,
          color: METEOR_COLORS[(waveCleared + idx) % METEOR_COLORS.length],
          hitWrong: 0
        }));
      }

      function spawnMeteorDebris(x, y, col, count) {
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
          const spd = 90 + Math.random() * 210;
          debris.push({
            x, y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: 4 + Math.random() * 7,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 14,
            col: i % 3 === 0 ? '#FEF08A' : (i % 2 === 0 ? col : '#FFFFFF'),
            life: 0.58 + Math.random() * 0.32,
            maxLife: 0.9
          });
        }
      }

      function fireAtMeteor(m) {
        if (waveLocked) return;
        recoil = 1.0;
        const isHit = m.val === answer;
        laser = {
          tx: m.x,
          ty: m.y,
          color: isHit ? '#38BDF8' : '#FB7185',
          life: 0.34,
          maxLife: 0.34,
          isHit
        };

        if (isHit) {
          waveLocked = true;
          waveCleared++;
          pilotCheerTimer = 1.1;
          safeHitstop(api, 0.045);
          safeShake(api, 4.5);
          safeFlash(api, '#BAE6FD', 0.18);
          api.sfx('boom');
          api.note(72, 0.18, 'triangle');
          api.setTimeout(() => api.sfx('correct'), 110);
          api.setTimeout(() => api.sfx('star'), 230);
          shockwaves.push({ x: m.x, y: m.y, r: 16, maxR: 135, col: '#38BDF8', life: 0.48, maxLife: 0.48 });
          shockwaves.push({ x: m.x, y: m.y, r: 8, maxR: 88, col: '#FEF08A', life: 0.36, maxLife: 0.36 });
          meteors.forEach(other => {
            spawnMeteorDebris(other.x, other.y, other.color, other === m ? 22 : 9);
            api.particles(other.x, other.y, [other.color, '#FEF08A', '#FFFFFF'], other === m ? 34 : 14);
          });
          api.popupText(m.x, m.y, `轟！${factorA} × ${factorB} ＝ ${answer}！`, '#38BDF8');
          api.speak(`命中目標！${factorA} 乘以 ${factorB} 等於 ${answer}！`);
          meteors = [];
          api.clearHotspots();
          api.setScore(`${waveCleared} / ${goalWaves} 波`, `護盾 ${'❤️'.repeat(shields)}`);

          api.setTimeout(() => {
            if (waveCleared >= goalWaves) {
              api.winLevel(shields >= 3 ? 3 : 2, waveCleared * 30, '成功守護太空基地，九九乘法神射手就是你！');
            } else {
              spawnWave(true);
            }
          }, 980);
        } else {
          m.hitWrong = 0.48;
          shockwaves.push({ x: m.x, y: m.y, r: 10, maxR: 62, col: '#FB7185', life: 0.32, maxLife: 0.32 });
          api.sfx('bounce');
          api.sfx('wrong');
          api.popupText(m.x, m.y - 28, `${m.val} 不對喔！`, '#FB7185');
          api.speak(`這顆是 ${m.val}，再算算看 ${factorA} 乘以 ${factorB} 是多少喔！`);
        }
      }

      api.onPointerDown((px, py) => {
        if (waveLocked) return;
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          if (Math.hypot(px - m.x, py - m.y) <= m.r + 14) {
            fireAtMeteor(m);
            break;
          }
        }
      });

      api.onUpdate((dt, elapsed) => {
        if (recoil > 0) recoil = Math.max(0, recoil - dt * 5.2);
        if (shieldHitTimer > 0) shieldHitTimer = Math.max(0, shieldHitTimer - dt);
        if (pilotCheerTimer > 0) pilotCheerTimer = Math.max(0, pilotCheerTimer - dt);

        if (laser) {
          laser.life -= dt;
          if (laser.life <= 0) laser = null;
        }

        for (let i = debris.length - 1; i >= 0; i--) {
          const d = debris[i];
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.vx *= Math.pow(0.28, dt);
          d.vy *= Math.pow(0.28, dt);
          d.rot += d.vrot * dt;
          d.life -= dt;
          if (d.life <= 0) debris.splice(i, 1);
        }

        for (let i = shockwaves.length - 1; i >= 0; i--) {
          shockwaves[i].life -= dt;
          if (shockwaves[i].life <= 0) shockwaves.splice(i, 1);
        }

        if (waveLocked) return;

        api.clearHotspots();
        addSafeHotspot(
          api,
          'turret_q',
          TURRET_X - 130, TURRET_Y - 52, 260, 82,
          `題目：${factorA} 乘以 ${factorB} 等於多少？`,
          null,
          true
        );

        let breached = false;
        meteors.forEach(m => {
          m.y += m.vy * dt;
          m.x = m.baseX + Math.sin(elapsed * 1.8 + m.phase) * 14;
          if (m.hitWrong > 0) m.hitWrong = Math.max(0, m.hitWrong - dt);

          addSafeHotspot(
            api,
            m.id,
            m.x - m.r, m.y - m.r, m.r * 2, m.r * 2,
            `數字 ${m.val}`,
            null,
            false
          );

          if (m.y + m.r >= 378 && m.val === answer) {
            breached = true;
          }
        });

        if (breached) {
          shields--;
          shieldHitTimer = 0.85;
          safeShake(api, 5.2);
          safeFlash(api, '#FB7185', 0.2);
          api.sfx('wrong');
          api.particles(TURRET_X, 385, ['#EF4444', '#38BDF8', '#FEF08A'], 28);
          shockwaves.push({ x: TURRET_X, y: 382, r: 24, maxR: 260, col: '#38BDF8', life: 0.6, maxLife: 0.6 });
          if (shields <= 0) {
            api.loseLevel(`能量護盾用完囉！${factorA} 乘以 ${factorB} 的答案是 ${answer}，我們再挑戰一次！`);
            return;
          }
          api.popupText(TURRET_X, 335, '隕石撞到護盾了！重新鎖定！', '#FACC15');
          api.speak(`小心！快找出 ${factorA} 乘以 ${factorB} 的答案！`);
          spawnWave(false);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'space', elapsed);

        // 深空雙層動態視差星雲流光
        const nebShift1 = Math.sin(elapsed * 0.35) * 32;
        const nebShift2 = Math.cos(elapsed * 0.28) * 26;
        drawSoftGlow(ctx, 210 + nebShift1, 130, 220, 'rgba(168, 85, 247, 0.22)', 'rgba(168, 85, 247, 0)');
        drawSoftGlow(ctx, 610 + nebShift2, 210, 240, 'rgba(56, 189, 248, 0.18)', 'rgba(56, 189, 248, 0)');
        drawSoftGlow(ctx, 400, 390, 210, 'rgba(244, 114, 182, 0.14)', 'rgba(244, 114, 182, 0)');

        // 視差流動深空星塵（兩層不同捲動速度）
        ctx.save();
        for (let i = 0; i < 22; i++) {
          const speed = i % 2 === 0 ? 18 : 34;
          const sx = -40 + ((i * 149 + i * i * 17) % 880);
          const sy = ((i * 83 + elapsed * speed) % 480);
          const rad = posR(i % 2 === 0 ? 1.4 : 2.1);
          ctx.fillStyle = i % 4 === 0 ? 'rgba(125, 211, 252, 0.55)' : 'rgba(255, 255, 255, 0.45)';
          ctx.beginPath();
          ctx.arc(sx, sy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // 遠方立體裝飾土星（緩緩脈動）
        ctx.save();
        ctx.globalAlpha = 0.42;
        api.draw.glossyBall(ctx, 92, 95, 36, '#A855F7');
        ctx.strokeStyle = '#E9D5FF';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(92, 95, 58, 14, -0.3 + Math.sin(elapsed * 0.6) * 0.05, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // 能量護盾弧形科技力場與波紋
        const anyDanger = meteors.some(m => m.y + m.r > 305);
        ctx.save();
        const shieldCol = shieldHitTimer > 0 ? '#FB7185' : (anyDanger ? '#FACC15' : '#38BDF8');
        const shieldGlow = ctx.createLinearGradient(0, 364, 0, 396);
        shieldGlow.addColorStop(0, 'rgba(56, 189, 248, 0)');
        shieldGlow.addColorStop(0.5, shieldHitTimer > 0 ? 'rgba(251, 113, 133, 0.34)' : 'rgba(56, 189, 248, 0.2)');
        shieldGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = shieldGlow;
        ctx.fillRect(-40, 366, 880, 30);

        ctx.strokeStyle = shieldCol;
        ctx.lineWidth = shieldHitTimer > 0 ? 5 : 3;
        ctx.globalAlpha = 0.55 + Math.sin(elapsed * 6) * 0.18;
        ctx.beginPath();
        for (let sx = -30; sx <= api.W + 30; sx += 16) {
          const waveY = 382 + Math.sin(sx * 0.045 - elapsed * (shieldHitTimer > 0 ? 18 : 4.5)) * (shieldHitTimer > 0 ? 5.5 : 2.2);
          if (sx === -30) ctx.moveTo(sx, waveY);
          else ctx.lineTo(sx, waveY);
        }
        ctx.stroke();
        ctx.restore();

        // 檢查滑鼠目前瞄準的隕石（顯示科幻瞄準導引虛線）
        let hoveredMeteor = null;
        for (let i = meteors.length - 1; i >= 0; i--) {
          if (Math.hypot(api.pointer.x - meteors[i].x, api.pointer.y - meteors[i].y) <= meteors[i].r + 16) {
            hoveredMeteor = meteors[i];
            break;
          }
        }
        if (hoveredMeteor && !waveLocked) {
          ctx.save();
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([7, 7]);
          ctx.beginPath();
          ctx.moveTo(TURRET_X, TURRET_Y - 40);
          ctx.lineTo(hoveredMeteor.x, hoveredMeteor.y);
          ctx.stroke();
          ctx.restore();
        }

        // 繪製多層發光雷射能量光束＋蓄能光環
        if (laser) {
          const la = clamp(laser.life / (laser.maxLife || 0.34), 0, 1);
          const ox = TURRET_X;
          const oy = TURRET_Y - 42;
          ctx.save();
          ctx.lineCap = 'round';
          // 最外層寬幅色散能量光暈
          ctx.strokeStyle = laser.color;
          ctx.lineWidth = 26 * la;
          ctx.globalAlpha = 0.28 * la;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(laser.tx, laser.ty);
          ctx.stroke();
          // 中層高能電漿光束
          ctx.strokeStyle = laser.color;
          ctx.lineWidth = 13 * la;
          ctx.globalAlpha = 0.72 * la;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(laser.tx, laser.ty);
          ctx.stroke();
          // 內層純白高亮核心
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 5 * la;
          ctx.globalAlpha = 0.98 * la;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(laser.tx, laser.ty);
          ctx.stroke();
          // 炮口星爆蓄能光環
          drawSoftGlow(ctx, ox, oy, 38 * la + 12, '#FFFFFF', laser.color, 0.85 * la);
          drawSparkle4(ctx, ox, oy, 20 * la + 6, '#FEF08A', elapsed * 10);
          ctx.restore();
        }

        // 繪製緩緩降落的閃亮彩色能量寶石隕石
        meteors.forEach(m => {
          const shake = m.hitWrong > 0 ? Math.sin(elapsed * 50) * 6 : 0;
          const mx = m.x + shake;
          const my = m.y;
          const isHovered = hoveredMeteor === m;

          // 寶石星球彗尾星塵光暈
          ctx.save();
          const tailGrad = ctx.createLinearGradient(mx, my - m.r - 52, mx, my);
          tailGrad.addColorStop(0, 'rgba(255,255,255,0)');
          tailGrad.addColorStop(1, m.color);
          ctx.globalAlpha = 0.45;
          ctx.fillStyle = tailGrad;
          ctx.beginPath();
          ctx.moveTo(mx - m.r * 0.65, my);
          ctx.lineTo(mx, my - m.r - 48);
          ctx.lineTo(mx + m.r * 0.65, my);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // 外圍柔和發光能量光環
          drawSoftGlow(ctx, mx, my, m.r + (isHovered ? 24 : 15), m.color, 'rgba(255,255,255,0)', isHovered ? 0.52 : 0.36);

          // 鎖定瞄準旋轉科幻準星（懸停時觸發）
          if (isHovered) {
            ctx.save();
            ctx.translate(mx, my);
            ctx.rotate(elapsed * 3.5);
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 3;
            ctx.setLineDash([12, 10]);
            ctx.beginPath();
            ctx.arc(0, 0, posR(m.r + 12), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // 後層傾斜星環
          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(-0.28 + Math.sin(elapsed * 1.4 + m.phase) * 0.08);
          ctx.strokeStyle = 'rgba(254, 249, 195, 0.78)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.ellipse(0, 0, posR(m.r + 14), 13, 0, Math.PI, Math.PI * 2);
          ctx.stroke();

          // 多切面彩色能量寶石星球主體
          ctx.save();
          ctx.rotate(elapsed * 0.45 + m.phase);
          ctx.fillStyle = m.color;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3;
          ctx.beginPath();
          for (let k = 0; k < 10; k++) {
            const rad = k % 2 === 0 ? m.r : m.r - 5;
            const a = (k * Math.PI) / 5;
            if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // 晶瑩寶石球心
          api.draw.glossyBall(ctx, 0, 0, posR(m.r - 7), m.color, '#FEF08A');

          // 前層傾斜星環與十字閃亮星芒
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, posR(m.r + 14), 13, 0, 0, Math.PI);
          ctx.stroke();

          drawSparkle4(ctx, -m.r * 0.48, -m.r * 0.45, 9, '#FFFFFF', elapsed * 2);
          ctx.restore();

          api.draw.text(ctx, String(m.val), mx, my + 2, 30, '#0F172A', 'center', '#FFFFFF', 5.5);
        });

        // 繪製擴散衝擊波光環與小行星碎裂火花
        shockwaves.forEach(sw => {
          const prog = 1 - sw.life / sw.maxLife;
          const rad = posR(lerp(sw.r, sw.maxR, prog));
          ctx.save();
          ctx.globalAlpha = clamp((1 - prog) * 0.85, 0, 1);
          ctx.strokeStyle = sw.col;
          ctx.lineWidth = Math.max(1.5, 8 * (1 - prog));
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        debris.forEach(d => {
          const a = clamp(d.life / d.maxLife, 0, 1);
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(d.x, d.y);
          ctx.rotate(d.rot);
          ctx.fillStyle = d.col;
          const s = posR(d.size * a);
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.85, 0);
          ctx.lineTo(0, s);
          ctx.lineTo(-s * 0.85, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        });

        // 下方星際防衛太空戰機（含雙引擎藍金推進尾焰、流線機翼、蓄能光環與微笑小領航員）
        const shipBob = Math.sin(elapsed * 3.4) * 2.5 + recoil * 6;
        const aimX = hoveredMeteor ? hoveredMeteor.x : api.pointer.x;
        const aimY = hoveredMeteor ? hoveredMeteor.y : api.pointer.y;
        const aimAng = clamp(Math.atan2(aimY - TURRET_Y, aimX - TURRET_X), -Math.PI * 0.85, -Math.PI * 0.15);

        // 雙引擎動態推進尾焰（左右各一噴口）
        [-96, 96].forEach((ox, idx) => {
          const fx = TURRET_X + ox;
          const fy = TURRET_Y + 24 + shipBob;
          const flameLen = 22 + Math.sin(elapsed * 28 + idx * 1.5) * 7 + recoil * 10;
          drawSoftGlow(ctx, fx, fy + 10, 26, 'rgba(56, 189, 248, 0.55)', 'rgba(56, 189, 248, 0)');
          ctx.save();
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.moveTo(fx - 10, fy);
          ctx.lineTo(fx, fy + flameLen);
          ctx.lineTo(fx + 10, fy);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.moveTo(fx - 5, fy);
          ctx.lineTo(fx, fy + flameLen * 0.65);
          ctx.lineTo(fx + 5, fy);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        });

        // 太空戰機雙側流線金屬機翼
        ctx.save();
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(TURRET_X - 135, TURRET_Y + 6 + shipBob);
        ctx.lineTo(TURRET_X - 188, TURRET_Y + 26 + shipBob);
        ctx.lineTo(TURRET_X - 150, TURRET_Y + 32 + shipBob);
        ctx.lineTo(TURRET_X - 125, TURRET_Y + 22 + shipBob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(TURRET_X + 135, TURRET_Y + 6 + shipBob);
        ctx.lineTo(TURRET_X + 188, TURRET_Y + 26 + shipBob);
        ctx.lineTo(TURRET_X + 150, TURRET_Y + 32 + shipBob);
        ctx.lineTo(TURRET_X + 125, TURRET_Y + 22 + shipBob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // 旋轉雷射主炮管與蓄能脈衝光環
        ctx.save();
        ctx.translate(TURRET_X, TURRET_Y - 22 + shipBob);
        ctx.rotate(aimAng + Math.PI / 2);
        const kick = recoil * 8;
        api.draw.roundRect(ctx, -16, -58 + kick, 32, 50, 10, '#38BDF8', '#FFFFFF', 3);
        api.draw.roundRect(ctx, -10, -68 + kick, 20, 16, 6, '#FACC15', '#FFFFFF', 2);
        // 炮口蓄能呼吸光點
        const chargeR = posR(6 + Math.sin(elapsed * 8) * 2 + (hoveredMeteor ? 3 : 0));
        drawSoftGlow(ctx, 0, -68 + kick, chargeR * 2.2, '#FEF08A', 'rgba(56, 189, 248, 0)', 0.75);
        ctx.restore();

        // 透明太空圓頂駕駛艙＋眨眼呼吸小領航員
        ctx.save();
        const domeGrad = ctx.createRadialGradient(TURRET_X - 8, TURRET_Y - 46 + shipBob, 4, TURRET_X, TURRET_Y - 34 + shipBob, 28);
        domeGrad.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
        domeGrad.addColorStop(1, 'rgba(56, 189, 248, 0.75)');
        ctx.fillStyle = domeGrad;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(TURRET_X, TURRET_Y - 34 + shipBob, 25, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
        const pilotMood = pilotCheerTimer > 0 ? 'excited' : (shieldHitTimer > 0 ? 'surprised' : (blinkAmount(elapsed, 0.4, 3.8) > 0.55 ? 'wink' : 'happy'));
        api.draw.cuteFace(ctx, TURRET_X, TURRET_Y - 40 + shipBob, 16, pilotMood);
        ctx.restore();

        // 炮台主控螢幕顯示九九乘法算式（發光科技邊框）
        api.draw.roundRect(ctx, TURRET_X - 142, TURRET_Y - 32 + shipBob * 0.4, 284, 70, 24, '#0F172A', pilotCheerTimer > 0 ? '#4ADE80' : '#38BDF8', 4);
        api.draw.text(ctx, `${factorA}  ×  ${factorB}  ＝  ？`, TURRET_X, TURRET_Y + 4 + shipBob * 0.4, 34, '#FACC15');

        // 左下角護盾狀態面板
        api.draw.roundRect(ctx, 22, 434, 168, 48, 16, 'rgba(15,23,42,0.86)', shieldHitTimer > 0 ? '#FB7185' : '#38BDF8', 2.5);
        api.draw.text(ctx, `護盾 ${'❤️'.repeat(shields)}`, 106, 459, 20, '#FFFFFF');
      });

      spawnWave(true);
    }
  });

  // ===========================================================================
  // 054 小小收銀員湊錢樂
  // ===========================================================================
  registerGame({
    id: 'g054',
    num: 54,
    title: '小小收銀員湊錢樂',
    category: 'math',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: '臺灣錢幣實戰',
    icon: '💰',
    bgmTrack: 9,
    rulesText: '看玩具標價多少元，點擊或拖曳下方的臺灣硬幣與百元鈔票放到收銀盤，剛好湊滿金額就過關！',
    setup(api) {
      const TOYS = [
        { name: '絨毛泰迪熊', emoji: '🧸' },
        { name: '嘟嘟小火車', emoji: '🚂' },
        { name: '酷炫機器人', emoji: '🤖' },
        { name: '霸王龍模型', emoji: '🦖' },
        { name: '彩虹畫筆組', emoji: '🎨' },
        { name: '閃電小賽車', emoji: '🏎️' },
        { name: '太空火箭號', emoji: '🚀' },
        { name: '搖滾小吉他', emoji: '🎸' }
      ];

      // 臺灣真實面額：1元、5元、10元、50元硬幣與 100元紅鈔
      const DENOMS = [
        { val: 1, type: 'coin', label: '1', sub: '壹圓', speak: '1 元硬幣', r: 26, fill: '#D97706', rim: '#78350F', textCol: '#FFFFFF', cx: 95, cy: 422 },
        { val: 5, type: 'coin', label: '5', sub: '伍圓', speak: '5 元硬幣', r: 29, fill: '#CBD5E1', rim: '#475569', textCol: '#1E293B', cx: 215, cy: 422 },
        { val: 10, type: 'coin', label: '10', sub: '拾圓', speak: '10 元硬幣', r: 33, fill: '#E2E8F0', rim: '#334155', textCol: '#0F172A', cx: 345, cy: 422 },
        { val: 50, type: 'coin', label: '50', sub: '伍拾', speak: '50 元硬幣', r: 37, fill: '#FACC15', rim: '#A16207', textCol: '#713F12', cx: 488, cy: 422 },
        { val: 100, type: 'bill', label: '100', sub: 'NT$ 壹佰圓', speak: '100 元鈔票', w: 132, h: 68, fill: '#FB7185', rim: '#BE123C', textCol: '#FFFFFF', cx: 668, cy: 422 }
      ];

      const lv = api.level;
      const totalCustomers = 3 + Math.min(3, Math.floor(lv / 3));
      let paidCount = 0;
      let curToy = TOYS[0];
      let targetPrice = 16;
      let trayCoins = [];
      let dragItem = null;
      let checkoutLocked = false;
      let drawerOpen = 0;
      let overPulse = 0;
      let displayRatio = 0;
      let coinRipples = [];

      const TRAY_RECT = { x: 292, y: 132, w: 478, h: 208 };

      function pickTargetPrice() {
        if (lv === 1) return randInt(6, 19);
        if (lv === 2) return randInt(16, 46);
        if (lv <= 4) return randInt(52, 98);
        if (lv <= 7) return randInt(106, 196);
        return randInt(158, 389);
      }

      function currentTotal() {
        return trayCoins.reduce((sum, item) => sum + item.denom.val, 0);
      }

      function layoutTrayCoins() {
        // 依大面額到小面額整齊排在綠色收銀絨布盤上
        trayCoins.sort((a, b) => b.denom.val - a.denom.val);
        const cols = 6;
        trayCoins.forEach((c, idx) => {
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          c.tx = TRAY_RECT.x + 52 + col * 72;
          c.ty = TRAY_RECT.y + 44 + row * 54;
          c.x = c.tx;
          c.y = c.ty;
        });
      }

      function syncHotspots() {
        api.clearHotspots();
        addSafeHotspot(
          api,
          'toy_tag',
          30, 56, 240, 284,
          `${curToy.name}，售價 ${targetPrice} 元`,
          null,
          true
        );
        addSafeHotspot(
          api,
          'clear_tray_btn',
          652, 56, 118, 52,
          '全部退回重湊',
          () => {
            if (checkoutLocked || trayCoins.length === 0) return;
            trayCoins = [];
            overPulse = 0;
            api.sfx('bounce');
            api.speak('收銀盤已清空，重新湊錢吧！');
            syncHotspots();
          },
          false
        );

        DENOMS.forEach((d, idx) => {
          const hw = d.type === 'bill' ? d.w : d.r * 2 + 12;
          const hh = d.type === 'bill' ? d.h : d.r * 2 + 12;
          addSafeHotspot(api, 'denom_' + idx, d.cx - hw / 2, d.cy - hh / 2, hw, hh, d.speak, null, false);
        });

        trayCoins.forEach((c, idx) => {
          addSafeHotspot(
            api,
            'tray_c_' + idx,
            c.x - 32, c.y - 26, 64, 52,
            `盤上的 ${c.denom.speak}，點一下拿回來`,
            () => removeTrayCoin(idx),
            false
          );
        });
      }

      function nextToyOrder() {
        checkoutLocked = false;
        drawerOpen = 0;
        overPulse = 0;
        displayRatio = 0;
        trayCoins = [];
        curToy = TOYS[randInt(0, TOYS.length - 1)];
        targetPrice = pickTargetPrice();
        api.setScore(paidCount, `結帳 ${totalCustomers} 件玩具`);
        api.setPrompt(`買一個「${curToy.name}」要 ${targetPrice} 元，請點選錢幣放到收銀盤湊滿 ${targetPrice} 元！`, true);
        syncHotspots();
      }

      function addDenomToTray(denom) {
        if (checkoutLocked) return;
        if (trayCoins.length >= 18) {
          api.sfx('wrong');
          api.popupText(530, 180, '盤子放太滿囉！試著換大面額錢幣吧！', '#E11D48');
          api.speak('收銀盤放太滿囉，點盤子上的小硬幣退回，換大一點的面額試試看！');
          return;
        }
        const coinObj = { denom, x: denom.cx, y: denom.cy, tx: denom.cx, ty: denom.cy, dropT: 0 };
        trayCoins.push(coinObj);
        layoutTrayCoins();
        syncHotspots();

        // 在落盤位置綻放銀光／金光漣漪！
        coinRipples.push({
          x: coinObj.tx,
          y: coinObj.ty,
          r: 8,
          maxR: denom.type === 'bill' ? 54 : 44,
          col: denom.val >= 50 ? '#FEF08A' : '#E2E8F0',
          life: 0.42,
          maxLife: 0.42
        });

        const sum = currentTotal();
        const pitchMap = { 1: 60, 5: 64, 10: 67, 50: 71, 100: 74 };
        api.sfx('coin');
        api.note(pitchMap[denom.val] || 67, 0.14, 'triangle');

        if (sum === targetPrice) {
          checkoutLocked = true;
          overPulse = 0;
          paidCount++;
          safeShake(api, 3.0);
          safeFlash(api, '#DCFCE7', 0.18);
          api.setTimeout(() => api.sfx('correct'), 110);
          api.setTimeout(() => api.sfx('star'), 240);
          api.particles(530, 225, ['#FACC15', '#4ADE80', '#FB7185', '#FFFFFF'], 34);
          api.popupText(530, 162, `叮咚！剛好 ${targetPrice} 元，結帳成功！`, '#16A34A');
          api.speak(`叮咚！剛好 ${targetPrice} 元，結帳成功，謝謝光臨！`);
          api.setScore(paidCount, `結帳 ${totalCustomers} 件玩具`);

          api.setTimeout(() => {
            if (paidCount >= totalCustomers) {
              api.winLevel(3, paidCount * 35, '太棒了！你是最會算錢的超級小小店長！');
            } else {
              nextToyOrder();
            }
          }, 1280);
        } else if (sum > targetPrice) {
          overPulse = 1.0;
          api.sfx('wrong');
          api.popupText(530, 152, `目前 ${sum} 元，超過 ${targetPrice} 元囉！`, '#EA580C');
          api.speak(`現在是 ${sum} 元，超過 ${targetPrice} 元囉，點盤子上的錢幣可以拿回來！`);
        } else {
          overPulse = 0;
          api.speak(`${denom.val} 元，目前共 ${sum} 元`, { rate: 1.1 });
        }
      }

      function removeTrayCoin(idx) {
        if (checkoutLocked || !trayCoins[idx]) return;
        const removed = trayCoins.splice(idx, 1)[0];
        coinRipples.push({
          x: removed.x, y: removed.y, r: 6, maxR: 36,
          col: '#BAE6FD', life: 0.3, maxLife: 0.3
        });
        layoutTrayCoins();
        syncHotspots();
        const sum = currentTotal();
        overPulse = sum > targetPrice ? 0.6 : 0;
        api.sfx('pop');
        api.speak(`拿回 ${removed.denom.val} 元，剩 ${sum} 元`, { rate: 1.08 });
      }

      function drawMoneyItem(ctx, d, cx, cy, scale, elapsed, squashX, squashY) {
        const s = scale || 1;
        const sx = s * (squashX || 1);
        const sy = s * (squashY || 1);
        const t = elapsed || 0;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sx, sy);
        if (d.type === 'bill') {
          api.draw.roundRect(ctx, -d.w / 2 + 2, -d.h / 2 + 5, d.w, d.h, 10, 'rgba(0,0,0,0.2)');
          const bg = ctx.createLinearGradient(-d.w / 2, -d.h / 2, d.w / 2, d.h / 2);
          bg.addColorStop(0, '#FECDD3');
          bg.addColorStop(0.28, '#FB7185');
          bg.addColorStop(0.75, '#E11D48');
          bg.addColorStop(1, '#BE123C');
          api.draw.roundRect(ctx, -d.w / 2, -d.h / 2, d.w, d.h, 10, bg, d.rim, 3);
          api.draw.roundRect(ctx, -d.w / 2 + 7, -d.h / 2 + 7, d.w - 14, d.h - 14, 6, 'rgba(255,255,255,0.18)', '#FFE4E6', 1.5);
          // 鈔票銀色雷射防偽安全條
          const stripAlpha = 0.25 + 0.2 * Math.sin(t * 3.2);
          ctx.fillStyle = `rgba(254, 240, 138, ${stripAlpha.toFixed(2)})`;
          ctx.fillRect(d.w * 0.17, -d.h / 2 + 4, 6, d.h - 8);
          // 喜氣梅花徽章裝飾
          api.draw.star(ctx, -d.w * 0.32, 0, 10, 5, 5, '#FEF08A');
          api.draw.star(ctx, d.w * 0.32, 0, 10, 5, 5, '#FEF08A');
          api.draw.text(ctx, '100', 0, -9, 24, '#FFFFFF', 'center', d.rim, 4);
          api.draw.text(ctx, d.sub, 0, 16, 14, '#FFF1F2');
        } else {
          const r = posR(d.r);
          // 立體硬幣側面厚度與柔和投影
          ctx.beginPath();
          ctx.arc(2, 5.5, r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(0, 2.8, r, 0, Math.PI * 2);
          ctx.fillStyle = d.rim;
          ctx.fill();

          // 金屬徑向漸層本體
          const cg = ctx.createRadialGradient(-r * 0.32, -r * 0.34, posR(r * 0.08), 0, 0, r);
          cg.addColorStop(0, '#FFFFFF');
          cg.addColorStop(0.28, d.fill);
          cg.addColorStop(0.84, d.fill);
          cg.addColorStop(1, d.rim);
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fillStyle = cg;
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = d.rim;
          ctx.stroke();

          // 動態金屬拉絲角度斜向反光掃過（clip 在幣面內！）
          ctx.save();
          ctx.beginPath();
          ctx.arc(0, 0, posR(r - 2), 0, Math.PI * 2);
          ctx.clip();
          const sweepPos = (((t * 0.55 + d.val * 0.13) % 2.4) - 1.2) * r * 1.9;
          ctx.rotate(-0.55);
          const sheen = ctx.createLinearGradient(sweepPos - 12, 0, sweepPos + 12, 0);
          sheen.addColorStop(0, 'rgba(255,255,255,0)');
          sheen.addColorStop(0.5, 'rgba(255,255,255,0.52)');
          sheen.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = sheen;
          ctx.fillRect(sweepPos - 12, -r * 1.5, 24, r * 3);
          ctx.restore();

          // 硬幣內圈齒紋壓邊
          ctx.beginPath();
          ctx.arc(0, 0, posR(r - 5), 0, Math.PI * 2);
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = d.val === 50 ? '#FEF08A' : 'rgba(255,255,255,0.82)';
          ctx.setLineDash(d.val === 50 ? [4, 3] : [6, 2]);
          ctx.stroke();
          ctx.setLineDash([]);

          api.draw.text(ctx, d.label, 0, 1, Math.max(18, r * 0.74), d.textCol);
          api.draw.text(ctx, d.sub, 0, r + 13, 14, '#334155', 'center', '#FFFFFF', 3);
        }
        ctx.restore();
      }

      // 同時支援點擊放入與按住拖曳放入收銀盤
      api.onPointerDown((px, py) => {
        if (checkoutLocked) return;
        for (let i = 0; i < DENOMS.length; i++) {
          const d = DENOMS[i];
          const hit = d.type === 'bill'
            ? (Math.abs(px - d.cx) <= d.w / 2 + 6 && Math.abs(py - d.cy) <= d.h / 2 + 6)
            : (Math.hypot(px - d.cx, py - d.cy) <= d.r + 8);
          if (hit) {
            dragItem = { denom: d, startX: px, startY: py, x: px, y: py, moved: false };
            break;
          }
        }
      });

      api.onPointerMove((px, py) => {
        if (!dragItem) return;
        dragItem.x = px;
        dragItem.y = py;
        if (Math.hypot(px - dragItem.startX, py - dragItem.startY) > 12) {
          dragItem.moved = true;
        }
      });

      api.onPointerUp((px, py) => {
        if (!dragItem) return;
        const item = dragItem;
        dragItem = null;
        if (!item.moved) {
          // 單純點擊錢幣：直接飛入收銀盤！
          addDenomToTray(item.denom);
        } else {
          // 拖曳放開：落在收銀盤範圍內即放入
          if (px >= TRAY_RECT.x - 20 && px <= TRAY_RECT.x + TRAY_RECT.w + 20 &&
              py >= TRAY_RECT.y - 20 && py <= TRAY_RECT.y + TRAY_RECT.h + 20) {
            addDenomToTray(item.denom);
          } else {
            api.sfx('bounce');
          }
        }
      });

      api.onUpdate((dt) => {
        if (overPulse > 0) overPulse = Math.max(0, overPulse - dt * 1.1);
        const targetDrawer = checkoutLocked ? 1 : 0;
        drawerOpen += (targetDrawer - drawerOpen) * Math.min(1, dt * 8);

        const rawRatio = targetPrice > 0 ? clamp(currentTotal() / targetPrice, 0, 1.15) : 0;
        displayRatio += (rawRatio - displayRatio) * Math.min(1, dt * 9);

        trayCoins.forEach(c => {
          if (c.dropT < 1) {
            c.dropT = Math.min(1, c.dropT + dt * 3.6);
          }
        });

        for (let i = coinRipples.length - 1; i >= 0; i--) {
          coinRipples[i].life -= dt;
          if (coinRipples[i].life <= 0) coinRipples.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'sunny', elapsed);
        // 玩具店暖陽微光與頂部彩旗飾條
        drawSoftGlow(ctx, 149, 150, 180, 'rgba(254, 243, 199, 0.32)', 'rgba(254, 243, 199, 0)');
        drawAmbientMotes(ctx, elapsed, 10, ['#FFFFFF', '#FEF08A'], -20, 820, 20, 480);

        const flagCols = ['#F472B6', '#FACC15', '#38BDF8', '#4ADE80', '#FB923C'];
        for (let i = -1; i < 16; i++) {
          const fx = i * 56;
          ctx.fillStyle = flagCols[Math.abs(i) % flagCols.length];
          ctx.beginPath();
          ctx.moveTo(fx, 0);
          ctx.lineTo(fx + 56, 0);
          ctx.lineTo(fx + 28, 16 + Math.sin(elapsed * 2.5 + i) * 1.5);
          ctx.closePath();
          ctx.fill();
        }

        // 左側立體玩具商品展示櫥窗與黃色標價牌
        api.draw.roundRect(ctx, 28, 62, 242, 284, 24, 'rgba(120,53,15,0.16)');
        api.draw.roundRect(ctx, 28, 56, 242, 284, 24, '#FFFFFF', '#F59E0B', 5);
        api.draw.roundRect(ctx, 46, 74, 206, 138, 18, '#FEF3C7', '#FDE68A', 2);
        // 櫥窗玻璃斜反光帶
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.beginPath();
        ctx.moveTo(64, 74); ctx.lineTo(104, 74); ctx.lineTo(54, 156); ctx.lineTo(46, 132);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        // 玩具木頭展示底座與呼吸彈跳商品
        ctx.fillStyle = 'rgba(180, 83, 9, 0.22)';
        ctx.beginPath();
        ctx.ellipse(149, 190, 56, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        const toyBounce = checkoutLocked ? -Math.abs(Math.sin(elapsed * 10)) * 12 : Math.sin(elapsed * 3) * 4;
        const toySquash = 1 + Math.sin(elapsed * 3) * 0.03;
        ctx.save();
        ctx.translate(149, 140 + toyBounce);
        ctx.scale(toySquash, 2 - toySquash);
        api.draw.emoji(ctx, curToy.emoji, 0, 0, 80);
        ctx.restore();

        // 櫥窗右上可愛小小店長眨眼徽章
        const clerkMood = checkoutLocked ? 'excited' : (overPulse > 0 ? 'surprised' : (blinkAmount(elapsed, 0.5, 3.6) > 0.55 ? 'wink' : 'happy'));
        api.draw.glossyBall(ctx, 242, 82, 22, '#FDE047', '#F59E0B');
        api.draw.cuteFace(ctx, 242, 84, 16, clerkMood);

        api.draw.text(ctx, curToy.name, 149, 234, 22, '#1E293B');

        // 醒目標價吊牌
        api.draw.roundRect(ctx, 48, 258, 202, 64, 18, '#EF4444', '#FFFFFF', 3);
        api.draw.text(ctx, `售價 $${targetPrice} 元`, 149, 291, 28, '#FFFFFF');

        // 右上方立體收銀機液晶金額顯示器＋發光金額進度條
        const sum = currentTotal();
        const isOver = sum > targetPrice;
        const isExact = sum === targetPrice;
        const screenBorder = isExact ? '#22C55E' : (isOver ? '#EF4444' : '#0284C7');
        api.draw.roundRect(ctx, 292, 52, 348, 70, 16, '#0F172A', screenBorder, 4);
        const statusColor = isExact ? '#4ADE80' : (isOver ? '#FB7185' : '#38BDF8');
        api.draw.text(ctx, `收銀盤：$${sum} 元  ／  目標：$${targetPrice} 元`, 466, 75, 19.5, statusColor);

        // 發光金額進度條
        const pbX = 310;
        const pbY = 96;
        const pbW = 312;
        const pbH = 14;
        api.draw.roundRect(ctx, pbX, pbY, pbW, pbH, 7, '#1E293B', '#334155', 1.5);
        const fillW = Math.max(0, Math.min(pbW, pbW * Math.min(1, displayRatio)));
        if (fillW > 2) {
          const barCol = isExact ? '#4ADE80' : (isOver ? '#FB7185' : '#38BDF8');
          api.draw.roundRect(ctx, pbX, pbY, fillW, pbH, 7, barCol);
          // 進度條光澤高光帶
          ctx.fillStyle = 'rgba(255,255,255,0.38)';
          ctx.fillRect(pbX + 4, pbY + 2, Math.max(0, fillW - 8), 4);
        }

        // 清空重湊按鈕
        const clrHover = api.pointer.x >= 652 && api.pointer.x <= 770 && api.pointer.y >= 56 && api.pointer.y <= 108;
        api.draw.pillButton(ctx, 652, 56, 118, 52, '🧹 清空', '#64748B', '#FFFFFF', clrHover);

        // 綠色絨布立體收銀托盤（含斜角木框與壓線縫邊）
        api.draw.roundRect(ctx, TRAY_RECT.x, TRAY_RECT.y + 6, TRAY_RECT.w, TRAY_RECT.h, 24, 'rgba(6, 78, 59, 0.25)');
        api.draw.roundRect(ctx, TRAY_RECT.x, TRAY_RECT.y, TRAY_RECT.w, TRAY_RECT.h, 24, '#065F46', isExact ? '#4ADE80' : '#F59E0B', 6);
        api.draw.roundRect(ctx, TRAY_RECT.x + 10, TRAY_RECT.y + 10, TRAY_RECT.w - 20, TRAY_RECT.h - 20, 18, '#047857');
        // 絨布細膩壓邊縫線
        ctx.save();
        ctx.strokeStyle = 'rgba(254, 243, 199, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 5]);
        api.draw.roundRect(ctx, TRAY_RECT.x + 16, TRAY_RECT.y + 16, TRAY_RECT.w - 32, TRAY_RECT.h - 32, 13, null, 'rgba(254,243,199,0.28)', 1.5);
        ctx.restore();

        // 銀光／金光落盤漣漪層
        coinRipples.forEach(rp => {
          const prog = 1 - rp.life / rp.maxLife;
          const rad = posR(lerp(rp.r, rp.maxR, prog));
          ctx.save();
          ctx.globalAlpha = clamp((1 - prog) * 0.85, 0, 1);
          ctx.strokeStyle = rp.col;
          ctx.lineWidth = Math.max(1.2, 4.5 * (1 - prog));
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        if (trayCoins.length === 0) {
          api.draw.text(ctx, '👇 點擊或拖曳下方錢幣放到這裡結帳！', TRAY_RECT.x + TRAY_RECT.w / 2, TRAY_RECT.y + TRAY_RECT.h / 2, 20.5, 'rgba(255,255,255,0.78)');
        } else {
          trayCoins.forEach(c => {
            // 清脆落盤彈跳物理曲線（前 55% 落下拋弧，後 45% 落地果凍壓扁回彈！）
            const dtP = clamp(c.dropT, 0, 1);
            let dropY = 0;
            let sqX = 1;
            let sqY = 1;
            if (dtP < 0.55) {
              const fallP = dtP / 0.55;
              dropY = -(1 - fallP * fallP) * 34;
            } else {
              const bP = (dtP - 0.55) / 0.45;
              const damp = Math.sin(bP * Math.PI * 2) * Math.exp(-bP * 3.5);
              sqX = 1 + damp * 0.16;
              sqY = 1 - damp * 0.14;
              dropY = -Math.abs(Math.sin(bP * Math.PI)) * 6 * (1 - bP);
            }
            drawMoneyItem(ctx, c.denom, c.x, c.y + dropY, c.denom.type === 'bill' ? 0.62 : 0.78, elapsed, sqX, sqY);
          });
          api.draw.text(ctx, '（點盤子上的錢幣可以退回喔）', TRAY_RECT.x + TRAY_RECT.w / 2, TRAY_RECT.y + TRAY_RECT.h - 16, 14.5, 'rgba(255,255,255,0.78)');
        }

        // 結帳成功時：立體金色收銀抽屜彈出慶祝！
        if (drawerOpen > 0.03) {
          const slide = drawerOpen * 34;
          ctx.save();
          api.draw.roundRect(ctx, TRAY_RECT.x + 86, TRAY_RECT.y + TRAY_RECT.h - 14 + slide * 0.45, 306, 46, 12, '#B45309', '#FEF08A', 3.5);
          api.draw.roundRect(ctx, TRAY_RECT.x + 102, TRAY_RECT.y + TRAY_RECT.h - 8 + slide * 0.45, 274, 34, 8, '#FACC15', '#78350F', 2);
          api.draw.text(ctx, '✨ 叮咚！收銀抽屜開啟 ✨', TRAY_RECT.x + 239, TRAY_RECT.y + TRAY_RECT.h + 10 + slide * 0.45, 17, '#78350F');
          drawSparkle4(ctx, TRAY_RECT.x + 114, TRAY_RECT.y + TRAY_RECT.h + 6 + slide * 0.45, 8, '#FFFFFF', elapsed * 5);
          drawSparkle4(ctx, TRAY_RECT.x + 364, TRAY_RECT.y + TRAY_RECT.h + 6 + slide * 0.45, 8, '#FFFFFF', -elapsed * 5);
          ctx.restore();
        }

        // 下方臺灣錢幣立體收銀盒
        api.draw.roundRect(ctx, 28, 362, 744, 124, 22, 'rgba(15,23,42,0.12)');
        api.draw.roundRect(ctx, 28, 356, 744, 124, 22, 'rgba(255,255,255,0.94)', '#94A3B8', 4);
        DENOMS.forEach(d => {
          const isHov = d.type === 'bill'
            ? (Math.abs(api.pointer.x - d.cx) <= d.w / 2 + 4 && Math.abs(api.pointer.y - d.cy) <= d.h / 2 + 4)
            : (Math.hypot(api.pointer.x - d.cx, api.pointer.y - d.cy) <= d.r + 6);
          if (isHov) {
            drawSoftGlow(ctx, d.cx, d.cy, (d.r || 48) + 18, d.fill, 'rgba(255,255,255,0)', 0.35);
          }
          drawMoneyItem(ctx, d, d.cx, d.cy + (isHov ? -5 : 0), isHov ? 1.06 : 1, elapsed);
        });

        // 拖曳中的錢幣跟隨滑鼠並附柔和光暈
        if (dragItem && dragItem.moved) {
          drawSoftGlow(ctx, dragItem.x, dragItem.y, 48, 'rgba(250, 204, 21, 0.4)', 'rgba(250, 204, 21, 0)');
          drawMoneyItem(ctx, dragItem.denom, dragItem.x, dragItem.y, 1.1, elapsed);
        }
      });

      nextToyOrder();
    }
  });

  // ===========================================================================
  // 055 滴答時鐘小偵探
  // ===========================================================================
  registerGame({
    id: 'g055',
    num: 55,
    title: '滴答時鐘小偵探',
    category: 'math',
    ages: ['3-6', '7-8', '9-10'],
    ageLabel: '大班～中年級',
    sourceTag: '認時間必玩',
    icon: '⏰',
    bgmTrack: 7,
    rulesText: '看圓形指針時鐘選出正確時間，或親手撥動分針與按鈕調出指定的時間！',
    setup(api) {
      const lv = api.level;
      const totalQuestions = 4 + Math.min(4, Math.floor(lv / 2));
      let solved = 0;
      let mode = 'choose'; // 'choose': 看指針選電子鐘 | 'set': 看電子鐘撥指針
      let targetH = 3;
      let targetM = 0;
      let userH = 12;
      let userM = 0;
      let choices = [];
      let draggingHand = false;
      let lastDragM = 0;
      let locked = false;
      let bellRingTimer = 0;
      let wrongClockTimer = 0;
      let handTickBounce = 0;
      let clockRipples = [];

      const CLOCK_CX = 225;
      const CLOCK_CY = 268;
      const CLOCK_R = 144;

      function formatTime(h, m) {
        const hh = String(h).padStart(2, '0');
        const mm = String(m).padStart(2, '0');
        return `${hh} : ${mm}`;
      }

      function speakTimeStr(h, m) {
        if (m === 0) return `${h} 點整`;
        if (m === 30) return `${h} 點 30 分，也就是 ${h} 點半`;
        return `${h} 點 ${m < 10 ? '0' + m : m} 分`;
      }

      function allowedMinutesForLevel() {
        if (lv === 1) return [0];
        if (lv <= 3) return [0, 30];
        if (lv <= 5) return [0, 15, 30, 45];
        return [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
      }

      function nextClockQuestion() {
        locked = false;
        draggingHand = false;
        const minsPool = allowedMinutesForLevel();
        targetH = randInt(1, 12);
        targetM = minsPool[randInt(0, minsPool.length - 1)];

        // 交替兩種玩法：奇數題看指針選電子鐘，偶數題看電子鐘親手調指針！
        mode = solved % 2 === 0 ? 'choose' : 'set';

        api.setScore(solved, `答對 ${totalQuestions} 題`);

        if (mode === 'choose') {
          const used = new Set([`${targetH}:${targetM}`]);
          const list = [{ hour: targetH, minute: targetM }];

          // 加入具教學意義的誘答（如看錯時針格、整點半點混淆）
          const cands = [
            { hour: (targetH % 12) + 1, minute: targetM },
            { hour: targetH === 1 ? 12 : targetH - 1, minute: targetM },
            { hour: targetH, minute: (targetM + 30) % 60 },
            { hour: targetM === 0 ? 12 : Math.max(1, Math.round(targetM / 5)), minute: (targetH % 12) * 5 }
          ];
          cands.forEach(cand => {
            if (!minsPool.includes(cand.minute)) cand.minute = minsPool[randInt(0, minsPool.length - 1)];
            const key = `${cand.hour}:${cand.minute}`;
            if (list.length < 4 && !used.has(key)) {
              used.add(key);
              list.push(cand);
            }
          });
          while (list.length < 4) {
            const rh = randInt(1, 12);
            const rm = minsPool[randInt(0, minsPool.length - 1)];
            const key = `${rh}:${rm}`;
            if (!used.has(key)) {
              used.add(key);
              list.push({ hour: rh, minute: rm });
            }
          }

          choices = shuffle(list).map((item, idx) => ({
            hour: item.hour,
            minute: item.minute,
            bx: 455,
            by: 96 + idx * 86,
            bw: 295,
            bh: 68
          }));

          api.setPrompt('滴答滴答！請看左邊的大時鐘，現在是幾點幾分呢？', true);
        } else {
          userH = targetH === 12 ? 3 : 12;
          userM = 0;
          if (userH === targetH && userM === targetM) userH = 6;
          api.setPrompt(`請撥動分針或按右邊按鈕，把時鐘調到「${speakTimeStr(targetH, targetM)}」！`, true);
        }

        syncHotspots();
      }

      function syncHotspots() {
        api.clearHotspots();
        if (mode === 'choose') {
          api.addHotspot(
            'clock_face',
            CLOCK_CX - CLOCK_R, CLOCK_CY - CLOCK_R, CLOCK_R * 2, CLOCK_R * 2,
            '仔細看粗短的紅色時針，跟細長的藍色分針指在哪裡喔！',
            null,
            true
          );
          choices.forEach((ch, idx) => {
            api.addHotspot(
              'digi_' + idx,
              ch.bx, ch.by, ch.bw, ch.bh,
              speakTimeStr(ch.hour, ch.minute),
              () => pickDigitalChoice(ch),
              false
            );
          });
        } else {
          const stepM = lv <= 3 ? 30 : 5;
          api.addHotspot(
            'clock_drag',
            CLOCK_CX - CLOCK_R, CLOCK_CY - CLOCK_R, CLOCK_R * 2, CLOCK_R * 2,
            '可以用滑鼠或手指轉動分針調時間喔',
            null,
            false
          );
          api.addHotspot('h_minus', 455, 195, 138, 56, '減少 1 小時', () => stepTime(-60), false);
          api.addHotspot('h_plus', 612, 195, 138, 56, '增加 1 小時', () => stepTime(60), false);
          api.addHotspot('m_minus', 455, 268, 138, 56, `減少 ${stepM} 分鐘`, () => stepTime(-stepM), false);
          api.addHotspot('m_plus', 612, 268, 138, 56, `增加 ${stepM} 分鐘`, () => stepTime(stepM), false);
          api.addHotspot('confirm_time', 455, 355, 295, 72, '確認時間調好了', () => checkSetTime(), false);
        }
      }

      function stepTime(deltaMinutes) {
        if (locked) return;
        let total = (userH % 12) * 60 + userM + deltaMinutes;
        while (total < 0) total += 720;
        total %= 720;
        const nh = Math.floor(total / 60);
        userH = nh === 0 ? 12 : nh;
        userM = total % 60;
        handTickBounce = deltaMinutes >= 0 ? 1 : -1;
        clockRipples.push({ r: 16, maxR: CLOCK_R + 12, life: 0.32, maxLife: 0.32, col: '#38BDF8' });
        api.sfx('click');
        api.note(60 + (userH % 12), 0.12, 'triangle');
        api.speak(speakTimeStr(userH, userM), { rate: 1.1 });
      }

      function pickDigitalChoice(ch) {
        if (locked) return;
        if (ch.hour === targetH && ch.minute === targetM) {
          onCorrectClock(ch.bx + ch.bw / 2, ch.by + ch.bh / 2);
        } else {
          wrongClockTimer = 0.78;
          api.sfx('wrong');
          api.popupText(ch.bx + ch.bw / 2, ch.by, `這顆是 ${formatTime(ch.hour, ch.minute)} 喔`, '#E11D48');
          api.speak(`這是 ${speakTimeStr(ch.hour, ch.minute)}，再仔細看看紅色短針和藍色長針的位置喔！`);
        }
      }

      function checkSetTime() {
        if (locked) return;
        if (userH === targetH && userM === targetM) {
          onCorrectClock(CLOCK_CX, CLOCK_CY);
        } else {
          wrongClockTimer = 0.78;
          api.sfx('wrong');
          api.popupText(CLOCK_CX, CLOCK_CY - 90, `目前指針是 ${formatTime(userH, userM)} 喔！`, '#E11D48');
          api.speak(`目前時鐘指在 ${speakTimeStr(userH, userM)}，我們要調成 ${speakTimeStr(targetH, targetM)} 喔！`);
        }
      }

      function onCorrectClock(px, py) {
        locked = true;
        bellRingTimer = 1.15;
        solved++;
        safeShake(api, 2.8);
        safeFlash(api, '#FEF9C3', 0.16);
        clockRipples.push({ r: 22, maxR: CLOCK_R + 36, life: 0.52, maxLife: 0.52, col: '#FACC15' });
        api.sfx('correct');
        api.setTimeout(() => api.sfx('star'), 150);
        api.particles(px, py, ['#FACC15', '#38BDF8', '#4ADE80', '#FFFFFF'], 30);
        api.particles(CLOCK_CX, CLOCK_CY - CLOCK_R, ['#FACC15', '#FB923C'], 16);
        api.popupText(CLOCK_CX, CLOCK_CY - 110, `答對了！${formatTime(targetH, targetM)}！`, '#16A34A');
        api.speak(`完全正確！現在時間是 ${speakTimeStr(targetH, targetM)}！`);
        api.setScore(solved, `答對 ${totalQuestions} 題`);

        api.setTimeout(() => {
          if (solved >= totalQuestions) {
            api.winLevel(3, solved * 30, '滴答滴答！你已經完全學會看時鐘與調時間囉！');
          } else {
            nextClockQuestion();
          }
        }, 1180);
      }

      // 支援直接用滑鼠拖曳撥動時鐘分針
      api.onPointerDown((px, py) => {
        if (locked || mode !== 'set') return;
        if (Math.hypot(px - CLOCK_CX, py - CLOCK_CY) <= CLOCK_R + 16) {
          draggingHand = true;
          lastDragM = userM;
          updateHandFromPointer(px, py);
        }
      });

      api.onPointerMove((px, py) => {
        if (draggingHand && mode === 'set' && !locked) {
          updateHandFromPointer(px, py);
        }
      });

      api.onPointerUp(() => {
        if (draggingHand) {
          draggingHand = false;
          api.speak(speakTimeStr(userH, userM), { rate: 1.08 });
        }
      });

      function updateHandFromPointer(px, py) {
        let ang = Math.atan2(py - CLOCK_CY, px - CLOCK_CX) + Math.PI / 2;
        if (ang < 0) ang += Math.PI * 2;
        const step = lv <= 3 ? 30 : 5;
        const snapped = (Math.round(((ang / (Math.PI * 2)) * 60) / step) * step) % 60;
        if (snapped !== userM) {
          // 跨過 12 點時自動進退位小時
          if (lastDragM >= 45 && snapped <= 15) {
            userH = (userH % 12) + 1;
          } else if (lastDragM <= 15 && snapped >= 45) {
            userH = userH === 1 ? 12 : userH - 1;
          }
          handTickBounce = snapped > userM ? 1 : -1;
          userM = snapped;
          lastDragM = snapped;
          api.sfx('click');
          api.note(62 + Math.floor(snapped / 5), 0.08, 'sine');
        }
      }

      api.onUpdate((dt) => {
        if (bellRingTimer > 0) bellRingTimer = Math.max(0, bellRingTimer - dt);
        if (wrongClockTimer > 0) wrongClockTimer = Math.max(0, wrongClockTimer - dt);
        if (Math.abs(handTickBounce) > 0.01) {
          handTickBounce *= Math.pow(0.015, dt);
        } else {
          handTickBounce = 0;
        }
        for (let i = clockRipples.length - 1; i >= 0; i--) {
          clockRipples[i].life -= dt;
          if (clockRipples[i].life <= 0) clockRipples.splice(i, 1);
        }
      });

      function drawAnalogClock(ctx, h, m, elapsed) {
        const showMinHints = lv >= 4 && lv <= 7;
        const ringVib = bellRingTimer > 0 ? Math.sin(elapsed * 52) * 0.08 : 0;
        const wrongTilt = wrongClockTimer > 0 ? Math.sin(elapsed * 22) * 0.07 * (wrongClockTimer / 0.78) : 0;
        const jumpLift = bellRingTimer > 0 ? Math.abs(Math.sin(elapsed * 11)) * 12 : 0;
        const breathe = Math.sin(elapsed * 2.6) * 0.015;

        // 地面柔和橢圓陰影
        ctx.save();
        ctx.fillStyle = 'rgba(3, 105, 161, 0.18)';
        ctx.beginPath();
        ctx.ellipse(CLOCK_CX, CLOCK_CY + CLOCK_R + 18, posR(116 - jumpLift * 1.4), posR(14 - jumpLift * 0.2), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 答對慶祝金色光環
        if (bellRingTimer > 0) {
          drawSoftGlow(ctx, CLOCK_CX, CLOCK_CY, CLOCK_R + 48, 'rgba(250, 204, 21, 0.42)', 'rgba(250, 204, 21, 0)', Math.min(1, bellRingTimer * 1.3));
        }

        ctx.save();
        ctx.translate(CLOCK_CX, CLOCK_CY - jumpLift);
        ctx.rotate(ringVib + wrongTilt);
        ctx.scale(1 + breathe, 1 - breathe);
        ctx.translate(-CLOCK_CX, -CLOCK_CY);

        // 鬧鐘底部兩隻可愛圓腳座與頂端敲鈴小槌（答對時叮噹敲響！）
        api.draw.roundRect(ctx, CLOCK_CX - 100, CLOCK_CY + 122, 36, 22, 10, '#0369A1', '#FFFFFF', 2.5);
        api.draw.roundRect(ctx, CLOCK_CX + 64, CLOCK_CY + 122, 36, 22, 10, '#0369A1', '#FFFFFF', 2.5);

        ctx.save();
        ctx.translate(CLOCK_CX, CLOCK_CY - CLOCK_R - 10);
        if (bellRingTimer > 0) ctx.rotate(Math.sin(elapsed * 46) * 0.32);
        api.draw.roundRect(ctx, -6, -30, 12, 26, 5, '#F59E0B', '#FFFFFF', 2);
        api.draw.roundRect(ctx, -20, -38, 40, 11, 5, '#FACC15', '#FFFFFF', 2);
        ctx.restore();

        // 時鐘雙金屬大鈴鐺裝飾（答對時閃耀震動＋金色音浪弧）
        const bellOff = bellRingTimer > 0 ? Math.sin(elapsed * 58) * 3.5 : 0;
        api.draw.glossyBall(ctx, CLOCK_CX - 100 - bellOff, CLOCK_CY - 122, 26, '#F59E0B', '#FFFFFF');
        api.draw.glossyBall(ctx, CLOCK_CX + 100 + bellOff, CLOCK_CY - 122, 26, '#F59E0B', '#FFFFFF');
        if (bellRingTimer > 0) {
          ctx.save();
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(CLOCK_CX - 118, CLOCK_CY - 138, 16, Math.PI * 0.9, Math.PI * 1.45);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(CLOCK_CX + 118, CLOCK_CY - 138, 16, -Math.PI * 0.45, Math.PI * 0.1);
          ctx.stroke();
          drawSparkle4(ctx, CLOCK_CX - 134, CLOCK_CY - 150, 8, '#FEF08A', elapsed * 5);
          drawSparkle4(ctx, CLOCK_CX + 134, CLOCK_CY - 150, 8, '#FEF08A', -elapsed * 5);
          ctx.restore();
        }

        // 陰影與立體烤漆外框
        ctx.beginPath();
        ctx.arc(CLOCK_CX + 4, CLOCK_CY + 8, posR(CLOCK_R + 14), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fill();

        const rimGrad = ctx.createLinearGradient(CLOCK_CX - CLOCK_R, CLOCK_CY - CLOCK_R, CLOCK_CX + CLOCK_R, CLOCK_CY + CLOCK_R);
        rimGrad.addColorStop(0, '#38BDF8');
        rimGrad.addColorStop(0.5, '#0284C7');
        rimGrad.addColorStop(1, '#0369A1');
        ctx.beginPath();
        ctx.arc(CLOCK_CX, CLOCK_CY, posR(CLOCK_R + 14), 0, Math.PI * 2);
        ctx.fillStyle = rimGrad;
        ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        // 純白鐘面與立體內圈柔影
        const faceGrad = ctx.createRadialGradient(CLOCK_CX - 25, CLOCK_CY - 25, 16, CLOCK_CX, CLOCK_CY, posR(CLOCK_R));
        faceGrad.addColorStop(0, '#FFFFFF');
        faceGrad.addColorStop(0.88, '#F8FAFC');
        faceGrad.addColorStop(1, '#E2E8F0');
        ctx.beginPath();
        ctx.arc(CLOCK_CX, CLOCK_CY, posR(CLOCK_R), 0, Math.PI * 2);
        ctx.fillStyle = faceGrad;
        ctx.fill();

        // 鐘面小精靈可愛表情（支援眨眼、拖動專注、答對歡呼、答錯安撫！）
        ctx.save();
        ctx.globalAlpha = 0.34;
        const faceMood = bellRingTimer > 0
          ? 'excited'
          : (draggingHand ? 'surprised' : (wrongClockTimer > 0 ? 'wink' : (blinkAmount(elapsed, 0.3, 3.7) > 0.55 ? 'wink' : 'happy')));
        api.draw.cuteFace(ctx, CLOCK_CX, CLOCK_CY + 34, 42, faceMood);
        ctx.restore();

        // 60 格刻度
        for (let i = 0; i < 60; i++) {
          const a = (i * Math.PI) / 30 - Math.PI / 2;
          const isHourTick = i % 5 === 0;
          const rOuter = CLOCK_R - 8;
          const rInner = isHourTick ? CLOCK_R - 21 : CLOCK_R - 13;
          ctx.beginPath();
          ctx.moveTo(CLOCK_CX + Math.cos(a) * rInner, CLOCK_CY + Math.sin(a) * rInner);
          ctx.lineTo(CLOCK_CX + Math.cos(a) * rOuter, CLOCK_CY + Math.sin(a) * rOuter);
          ctx.strokeStyle = isHourTick ? '#1E293B' : '#CBD5E1';
          ctx.lineWidth = isHourTick ? 4 : 2;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        // 1～12 整點數字與輔助分鐘小字
        for (let num = 1; num <= 12; num++) {
          const a = (num * Math.PI) / 6 - Math.PI / 2;
          const nx = CLOCK_CX + Math.cos(a) * (CLOCK_R * 0.74);
          const ny = CLOCK_CY + Math.sin(a) * (CLOCK_R * 0.74);
          api.draw.text(ctx, String(num), nx, ny + 1, 24, '#0F172A');

          if (showMinHints) {
            const mins = (num * 5) % 60;
            const mx = CLOCK_CX + Math.cos(a) * (CLOCK_R + 26);
            const my = CLOCK_CY + Math.sin(a) * (CLOCK_R + 26);
            api.draw.text(ctx, String(mins).padStart(2, '0'), mx, my, 13.5, '#0369A1', 'center', '#FFFFFF', 3);
          }
        }

        // 指針滴答微幅機械彈性偏移
        const tickWobble = handTickBounce * Math.sin(elapsed * 38) * 0.065;

        // 粗短紅色時針（含鐘面立體落影）
        const hourAng = (((h % 12) + m / 60) * Math.PI) / 6 - Math.PI / 2 + tickWobble * 0.3;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(CLOCK_CX - Math.cos(hourAng) * 14 + 2, CLOCK_CY - Math.sin(hourAng) * 14 + 4);
        ctx.lineTo(CLOCK_CX + Math.cos(hourAng) * (CLOCK_R * 0.48) + 2, CLOCK_CY + Math.sin(hourAng) * (CLOCK_R * 0.48) + 4);
        ctx.stroke();

        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(CLOCK_CX - Math.cos(hourAng) * 14, CLOCK_CY - Math.sin(hourAng) * 14);
        ctx.lineTo(CLOCK_CX + Math.cos(hourAng) * (CLOCK_R * 0.48), CLOCK_CY + Math.sin(hourAng) * (CLOCK_R * 0.48));
        ctx.stroke();
        ctx.restore();

        // 細長藍色分針（含立體落影與撥動光環）
        const minAng = (m * Math.PI) / 30 - Math.PI / 2 + tickWobble;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.15)';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(CLOCK_CX - Math.cos(minAng) * 18 + 2, CLOCK_CY - Math.sin(minAng) * 18 + 4);
        ctx.lineTo(CLOCK_CX + Math.cos(minAng) * (CLOCK_R * 0.72) + 2, CLOCK_CY + Math.sin(minAng) * (CLOCK_R * 0.72) + 4);
        ctx.stroke();

        ctx.strokeStyle = '#2563EB';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(CLOCK_CX - Math.cos(minAng) * 18, CLOCK_CY - Math.sin(minAng) * 18);
        ctx.lineTo(CLOCK_CX + Math.cos(minAng) * (CLOCK_R * 0.72), CLOCK_CY + Math.sin(minAng) * (CLOCK_R * 0.72));
        ctx.stroke();
        if (mode === 'set') {
          const tipX = CLOCK_CX + Math.cos(minAng) * (CLOCK_R * 0.72);
          const tipY = CLOCK_CY + Math.sin(minAng) * (CLOCK_R * 0.72);
          const pulseR = posR(14 + Math.sin(elapsed * 6) * 2.5);
          drawSoftGlow(ctx, tipX, tipY, pulseR * 1.6, 'rgba(56, 189, 248, 0.55)', 'rgba(56, 189, 248, 0)');
          api.draw.glossyBall(ctx, tipX, tipY, 10.5, '#38BDF8', '#FFFFFF');
        }
        ctx.restore();

        // 中心金屬圓軸
        api.draw.glossyBall(ctx, CLOCK_CX, CLOCK_CY, 11.5, '#FACC15', '#78350F');

        // 鐘面立體拱頂玻璃高光反光層
        ctx.save();
        ctx.beginPath();
        ctx.arc(CLOCK_CX, CLOCK_CY, posR(CLOCK_R - 2), 0, Math.PI * 2);
        ctx.clip();
        const glassGrad = ctx.createLinearGradient(CLOCK_CX - CLOCK_R, CLOCK_CY - CLOCK_R, CLOCK_CX + CLOCK_R * 0.3, CLOCK_CY + CLOCK_R * 0.2);
        glassGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
        glassGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.08)');
        glassGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = glassGrad;
        ctx.beginPath();
        ctx.ellipse(CLOCK_CX - CLOCK_R * 0.2, CLOCK_CY - CLOCK_R * 0.42, posR(CLOCK_R * 0.92), posR(CLOCK_R * 0.55), -0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.restore();

        // 擴散滴答波紋
        clockRipples.forEach(rp => {
          const prog = 1 - rp.life / rp.maxLife;
          const rad = posR(lerp(rp.r, rp.maxR, prog));
          ctx.save();
          ctx.globalAlpha = clamp((1 - prog) * 0.65, 0, 1);
          ctx.strokeStyle = rp.col;
          ctx.lineWidth = Math.max(1.5, 4.5 * (1 - prog));
          ctx.beginPath();
          ctx.arc(CLOCK_CX, CLOCK_CY, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 指針顏色圖例
        api.draw.text(ctx, '🔴 短針＝時針    🔵 長針＝分針', CLOCK_CX, 458, 17, '#334155');
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'meadow', elapsed);
        drawAmbientMotes(ctx, elapsed, 10, ['#FFFFFF', '#FEF08A'], -20, 820, 20, 460);

        const dispH = mode === 'choose' ? targetH : userH;
        const dispM = mode === 'choose' ? targetM : userM;
        drawAnalogClock(ctx, dispH, dispM, elapsed);

        if (mode === 'choose') {
          choices.forEach(ch => {
            const hover = api.pointer.x >= ch.bx && api.pointer.x <= ch.bx + ch.bw &&
                          api.pointer.y >= ch.by && api.pointer.y <= ch.by + ch.bh;
            if (hover) {
              drawSoftGlow(ctx, ch.bx + ch.bw / 2, ch.by + ch.bh / 2, 110, 'rgba(250, 204, 21, 0.28)', 'rgba(250, 204, 21, 0)');
            }
            api.draw.roundRect(ctx, ch.bx, ch.by + 6, ch.bw, ch.bh, 20, 'rgba(0,0,0,0.2)');
            api.draw.roundRect(ctx, ch.bx, ch.by + (hover ? -3 : 0), ch.bw, ch.bh, 20, '#0F172A', hover ? '#FACC15' : '#38BDF8', 4);
            // 螢幕左上玻璃反光
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.fillRect(ch.bx + 10, ch.by + (hover ? -3 : 0) + 6, ch.bw - 20, 14);
            api.draw.text(ctx, formatTime(ch.hour, ch.minute), ch.bx + ch.bw / 2, ch.by + (hover ? -3 : 0) + ch.bh / 2 + 2, 34, '#4ADE80');
          });
        } else {
          // 目標電子鐘任務卡
          api.draw.roundRect(ctx, 455, 82, 295, 98, 22, 'rgba(15,23,42,0.2)');
          api.draw.roundRect(ctx, 455, 76, 295, 98, 22, '#0F172A', '#FACC15', 5);
          api.draw.text(ctx, '請把左邊時鐘調成：', 602, 102, 18, '#BAE6FD');
          api.draw.text(ctx, formatTime(targetH, targetM), 602, 142, 40, '#FACC15');

          const stepM = lv <= 3 ? 30 : 5;
          const hoverRect = (x, y, w, h) => api.pointer.x >= x && api.pointer.x <= x + w && api.pointer.y >= y && api.pointer.y <= y + h;
          api.draw.pillButton(ctx, 455, 195, 138, 56, '🔴 -1 小時', '#EF4444', '#FFFFFF', hoverRect(455, 195, 138, 56));
          api.draw.pillButton(ctx, 612, 195, 138, 56, '🔴 +1 小時', '#EF4444', '#FFFFFF', hoverRect(612, 195, 138, 56));
          api.draw.pillButton(ctx, 455, 268, 138, 56, `🔵 -${stepM} 分`, '#2563EB', '#FFFFFF', hoverRect(455, 268, 138, 56));
          api.draw.pillButton(ctx, 612, 268, 138, 56, `🔵 +${stepM} 分`, '#2563EB', '#FFFFFF', hoverRect(612, 268, 138, 56));
          api.draw.pillButton(ctx, 455, 355, 295, 72, '✅ 調好了！確認時間', '#16A34A', '#FFFFFF', hoverRect(455, 355, 295, 72));
        }
      });

      nextClockQuestion();
    }
  });

  // ===========================================================================
  // 056 數字熱氣球排排隊
  // ===========================================================================
  registerGame({
    id: 'g056',
    num: 56,
    title: '數字熱氣球排排隊',
    category: 'math',
    ages: ['3-6', '7-8', '9-10'],
    ageLabel: '幼稚園～中年級',
    sourceTag: '數序與倍數',
    icon: '🎈',
    bgmTrack: 0,
    rulesText: '看清楚題目是「由小到大」還是「由大到小」，依序點選正確的數字熱氣球讓它噴火升空！',
    setup(api) {
      const lv = api.level;
      const totalRounds = 3;
      let round = 0;
      let ascending = true; // 奇數關由小到大，偶數關由大到小
      let balloons = [];
      let sortedTargets = [];
      let nextIdx = 0;
      let locked = false;
      let puffs = [];
      let slotPop = [];

      const PALETTE = [
        { main: '#EF4444', stripe: '#FCA5A5' },
        { main: '#F97316', stripe: '#FDBA74' },
        { main: '#EAB308', stripe: '#FEF08A' },
        { main: '#22C55E', stripe: '#86EFAC' },
        { main: '#06B6D4', stripe: '#A5F3FC' },
        { main: '#3B82F6', stripe: '#93C5FD' },
        { main: '#A855F7', stripe: '#D8B4FE' }
      ];

      function generateNumbers(count) {
        const set = new Set();
        if (lv <= 2) {
          while (set.size < count) set.add(randInt(1, 15));
        } else if (lv <= 4) {
          // 融合倍數數感（2、5 倍數）或 1~35 數序
          if (Math.random() < 0.5) {
            const step = Math.random() < 0.5 ? 2 : 5;
            const base = randInt(1, 4);
            for (let i = 0; i < count + 3; i++) set.add((base + i) * step);
            return shuffle(Array.from(set)).slice(0, count);
          }
          while (set.size < count) set.add(randInt(1, 35));
        } else if (lv <= 7) {
          if (Math.random() < 0.5) {
            const steps = [3, 4, 6, 8];
            const step = steps[randInt(0, steps.length - 1)];
            const base = randInt(1, 5);
            for (let i = 0; i < count + 3; i++) set.add((base + i) * step);
            return shuffle(Array.from(set)).slice(0, count);
          }
          while (set.size < count) set.add(randInt(10, 85));
        } else {
          // 三位數與大倍數數序挑戰
          while (set.size < count) set.add(randInt(95, 499));
        }
        return shuffle(Array.from(set));
      }

      function startBalloonRound() {
        locked = false;
        nextIdx = 0;
        puffs = [];
        ascending = lv % 2 === 1;
        const count = Math.min(7, 4 + Math.floor((lv - 1) / 2));
        const nums = generateNumbers(count);
        sortedTargets = nums.slice().sort((a, b) => (ascending ? a - b : b - a));
        slotPop = sortedTargets.map(() => 0);

        const marginX = 76;
        const usableW = api.W - marginX * 2;
        const stepX = count > 1 ? usableW / (count - 1) : 0;

        balloons = nums.map((val, idx) => ({
          id: `hab_${round}_${idx}`,
          val,
          baseX: marginX + idx * stepX,
          x: marginX + idx * stepX,
          baseY: 205 + (idx % 2 === 0 ? -24 : 26),
          y: 205 + (idx % 2 === 0 ? -24 : 26),
          r: count >= 7 ? 42 : 47,
          phase: Math.random() * Math.PI * 2,
          palette: PALETTE[idx % PALETTE.length],
          launched: false,
          wrongShake: 0,
          puffTick: 0
        }));

        api.setScore(`${round} / ${totalRounds} 組`, ascending ? '由小到大 🔼' : '由大到小 🔽');
        const orderDesc = ascending ? '由小到大（從最小的數字開始）' : '由大到小（從最大的數字開始）';
        api.setPrompt(`請照「${orderDesc}」依序點擊熱氣球升空！`, true);
      }

      function clickBalloon(b) {
        if (locked || b.launched) return;
        const expected = sortedTargets[nextIdx];
        if (b.val === expected) {
          b.launched = true;
          slotPop[nextIdx] = 1.0;
          // 依序播放上行音階 Do Re Mi Fa Sol La Si
          const scaleMidi = [60, 62, 64, 65, 67, 69, 71, 72];
          api.note(scaleMidi[nextIdx % scaleMidi.length], 0.28, 'triangle');
          api.sfx('jump');
          api.particles(b.x, b.y + b.r, ['#FACC15', '#FB923C', '#38BDF8', '#FFFFFF'], 22);
          for (let k = 0; k < 3; k++) {
            puffs.push({
              x: b.x + (k - 1) * 10,
              y: b.y + b.r + 16 + k * 6,
              r: 8 + k * 3,
              life: 0.65,
              maxLife: 0.65
            });
          }
          api.popupText(b.x, b.y - b.r, `${b.val} 升空！`, '#16A34A');
          api.speak(String(b.val), { rate: 1.12 });
          nextIdx++;

          if (nextIdx >= sortedTargets.length) {
            locked = true;
            round++;
            safeShake(api, 2.8);
            safeFlash(api, '#FEF9C3', 0.16);
            api.setScore(`${round} / ${totalRounds} 組`, ascending ? '由小到大 🔼' : '由大到小 🔽');
            api.setTimeout(() => {
              api.sfx('correct');
              api.setTimeout(() => api.sfx('star'), 150);
              if (round >= totalRounds) {
                api.winLevel(3, round * 35, '熱氣球全數整齊升空，你的數字排序超厲害！');
              } else {
                startBalloonRound();
              }
            }, 950);
          }
        } else {
          b.wrongShake = 0.52;
          api.sfx('wrong');
          const hintWord = ascending ? '更小' : '更大';
          api.popupText(b.x, b.y - b.r, `先找${hintWord}的喔！`, '#E11D48');
          api.speak(`空中還有比 ${b.val} ${hintWord}的數字喔，再找找看！`);
        }
      }

      api.onPointerDown((px, py) => {
        if (locked) return;
        for (let i = balloons.length - 1; i >= 0; i--) {
          const b = balloons[i];
          if (b.launched) continue;
          if (Math.hypot(px - b.x, py - b.y) <= b.r + 16) {
            clickBalloon(b);
            break;
          }
        }
      });

      api.onUpdate((dt, elapsed) => {
        api.clearHotspots();
        for (let i = 0; i < slotPop.length; i++) {
          if (slotPop[i] > 0) slotPop[i] = Math.max(0, slotPop[i] - dt * 2.5);
        }
        for (let i = puffs.length - 1; i >= 0; i--) {
          const pf = puffs[i];
          pf.y += 22 * dt;
          pf.r += 24 * dt;
          pf.life -= dt;
          if (pf.life <= 0) puffs.splice(i, 1);
        }

        balloons.forEach(b => {
          if (b.wrongShake > 0) b.wrongShake = Math.max(0, b.wrongShake - dt);
          if (b.launched) {
            b.y -= 350 * dt;
            b.puffTick += dt;
            if (b.puffTick > 0.08 && b.y > -80) {
              b.puffTick = 0;
              puffs.push({ x: b.x + (Math.random() - 0.5) * 8, y: b.y + b.r + 22, r: 7, life: 0.48, maxLife: 0.48 });
            }
          } else {
            b.y = b.baseY + Math.sin(elapsed * 2.1 + b.phase) * 9;
            b.x = b.baseX + Math.cos(elapsed * 1.5 + b.phase) * 5;
            addSafeHotspot(
              api,
              b.id,
              b.x - b.r, b.y - b.r, b.r * 2, b.r * 2.4,
              `數字 ${b.val} 的熱氣球`,
              null,
              false
            );
          }
        });
      });

      function drawHotAirBalloon(ctx, b, elapsed) {
        if (b.y < -140) return;
        const shakeX = b.wrongShake > 0 ? Math.sin(elapsed * 46) * 7 * (b.wrongShake / 0.52) : 0;
        const tilt = b.wrongShake > 0 ? Math.sin(elapsed * 32) * 0.09 : Math.sin(elapsed * 1.6 + b.phase) * 0.035;
        const bx = b.x + shakeX;
        const by = b.y;
        const r = b.r;
        const isHover = !b.launched && Math.hypot(api.pointer.x - b.x, api.pointer.y - b.y) <= b.r + 14;
        const hoverScale = isHover ? 1.07 : 1;

        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(tilt);
        ctx.scale(hoverScale, hoverScale);

        if (isHover) {
          drawSoftGlow(ctx, 0, 0, r + 24, b.palette.stripe, 'rgba(255,255,255,0)', 0.48);
        }

        // 吊繩
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-r * 0.36, r * 0.72);
        ctx.lineTo(-13, r + 28);
        ctx.moveTo(r * 0.36, r * 0.72);
        ctx.lineTo(13, r + 28);
        ctx.stroke();

        // 噴火器三層火焰脈動＋暖光照射光暈
        const flamePulse = Math.sin(elapsed * (b.launched ? 34 : 12) + b.phase);
        const flameH = b.launched ? 28 + flamePulse * 7 : 12 + flamePulse * 3.5;
        drawSoftGlow(ctx, 0, r + 10, b.launched ? 32 : 18, 'rgba(251, 146, 60, 0.55)', 'rgba(251, 146, 60, 0)');
        ctx.beginPath();
        ctx.ellipse(0, r + 14, posR(b.launched ? 12 : 7.5), posR(flameH * 0.62), 0, 0, Math.PI * 2);
        ctx.fillStyle = '#F97316';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, r + 15, posR(b.launched ? 7 : 4.5), posR(flameH * 0.4), 0, 0, Math.PI * 2);
        ctx.fillStyle = '#FEF08A';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, r + 18, posR(b.launched ? 3.5 : 2.2), posR(flameH * 0.18), 0, 0, Math.PI * 2);
        ctx.fillStyle = '#38BDF8';
        ctx.fill();

        // 吊籃內探頭揮手的超萌眨眼小乘客
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.arc(0, r + 21, 9.5, 0, Math.PI * 2);
        ctx.fill();
        const paxMood = b.launched ? 'excited' : (b.wrongShake > 0 ? 'surprised' : (blinkAmount(elapsed, b.phase, 3.6) > 0.55 ? 'wink' : 'happy'));
        api.draw.cuteFace(ctx, 0, r + 21, 8.5, paxMood);

        // 升空時小乘客舉起雙手歡呼！
        if (b.launched) {
          ctx.strokeStyle = '#FDE68A';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-8, r + 24); ctx.lineTo(-14, r + 15);
          ctx.moveTo(8, r + 24); ctx.lineTo(14, r + 15);
          ctx.stroke();
        }

        // 藤編小吊籃與編織橫紋
        api.draw.roundRect(ctx, -17, r + 25, 34, 22, 6, '#B45309', '#78350F', 2.5);
        api.draw.roundRect(ctx, -19, r + 24, 38, 6, 3, '#D97706', '#78350F', 1.5);
        ctx.strokeStyle = 'rgba(120, 53, 15, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-14, r + 35); ctx.lineTo(14, r + 35);
        ctx.moveTo(-14, r + 41); ctx.lineTo(14, r + 41);
        ctx.stroke();

        // 熱氣球圓潤立體球囊（漸層立體球感）
        const bGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, posR(r * 0.12), 0, 0, posR(r * 1.12));
        bGrad.addColorStop(0, b.palette.stripe);
        bGrad.addColorStop(0.55, b.palette.main);
        bGrad.addColorStop(1, b.palette.main);
        ctx.beginPath();
        ctx.arc(0, -4, posR(r), Math.PI * 0.82, Math.PI * 0.18, false);
        ctx.quadraticCurveTo(r * 0.52, r * 0.85, r * 0.38, r * 0.88);
        ctx.lineTo(-r * 0.38, r * 0.88);
        ctx.quadraticCurveTo(-r * 0.52, r * 0.85, Math.cos(Math.PI * 0.82) * r, -4 + Math.sin(Math.PI * 0.82) * r);
        ctx.closePath();
        ctx.fillStyle = bGrad;
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        // 中央立體彩繪瓣紋與左上高光弧
        ctx.beginPath();
        ctx.ellipse(0, 0, posR(r * 0.52), posR(r * 0.9), 0, 0, Math.PI * 2);
        ctx.fillStyle = b.palette.stripe;
        ctx.globalAlpha = 0.62;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(255,255,255,0.46)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.5, -r * 0.38, posR(r * 0.2), posR(r * 0.1), -0.65, 0, Math.PI * 2);
        ctx.fill();

        // 球囊下緣繽紛三角小彩旗腰帶
        for (let fi = -2; fi <= 2; fi++) {
          const fx = fi * (r * 0.24);
          const fy = r * 0.68;
          ctx.fillStyle = fi % 2 === 0 ? '#FEF08A' : '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(fx - 4, fy);
          ctx.lineTo(fx + 4, fy);
          ctx.lineTo(fx + Math.sin(elapsed * 5 + fi) * 1.5, fy + 7);
          ctx.closePath();
          ctx.fill();
        }

        // 純白圓形數字徽章
        ctx.beginPath();
        ctx.arc(0, -4, posR(r * 0.62), 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = b.palette.main;
        ctx.stroke();
        api.draw.text(ctx, String(b.val), 0, -2, b.val >= 100 ? 22 : 28, '#0F172A');
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'sunny', elapsed);

        // 雲海多層次漂浮＋輕柔高空風紋與微光塵
        ctx.save();
        ctx.globalAlpha = 0.55;
        for (let i = 0; i < 4; i++) {
          const cx = (((i * 250 + elapsed * (9 + i * 2)) % 980) - 90);
          const cy = 330 + (i % 2) * 34;
          api.draw.cloud(ctx, cx, cy, 1.15 - (i % 2) * 0.22);
        }
        ctx.restore();
        drawAmbientMotes(ctx, elapsed, 12, ['#FFFFFF', '#FEF08A', '#BAE6FD'], -30, 830, 40, 410);

        // 頂部醒目排序方向橫幅
        const bannerColor = ascending ? '#0284C7' : '#9333EA';
        const bannerLabel = ascending ? '🔼 任務：由小到大排排隊（小 ➔ 大）' : '🔽 任務：由大到小排排隊（大 ➔ 小）';
        api.draw.roundRect(ctx, 185, 20, 430, 46, 23, 'rgba(0,0,0,0.12)');
        api.draw.roundRect(ctx, 185, 16, 430, 46, 23, 'rgba(255,255,255,0.96)', bannerColor, 4);
        api.draw.text(ctx, bannerLabel, 400, 40, 21, bannerColor);

        // 升空白色暖氣蒸氣環
        puffs.forEach(pf => {
          const a = clamp(pf.life / pf.maxLife, 0, 1);
          ctx.save();
          ctx.globalAlpha = a * 0.6;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(1.5, 4 * a);
          ctx.beginPath();
          ctx.arc(pf.x, pf.y, posR(pf.r), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 繪製所有熱氣球
        balloons.forEach(b => drawHotAirBalloon(ctx, b, elapsed));

        // 底部已升空數列軌道顯示區（含填入果凍回彈與星光）
        const count = sortedTargets.length;
        const slotW = 74;
        const gap = 14;
        const totalW = count * slotW + (count - 1) * gap;
        const startX = (api.W - totalW) / 2;
        api.draw.roundRect(ctx, startX - 20, 426, totalW + 40, 64, 20, 'rgba(0,0,0,0.12)');
        api.draw.roundRect(ctx, startX - 20, 422, totalW + 40, 64, 20, 'rgba(255,255,255,0.92)', '#BAE6FD', 3);

        sortedTargets.forEach((val, idx) => {
          const sx = startX + idx * (slotW + gap);
          const done = idx < nextIdx;
          const isCur = idx === nextIdx && !locked;
          const popS = slotPop[idx] > 0 ? jellyBounce(1 - slotPop[idx]) : 1;
          ctx.save();
          ctx.translate(sx + slotW / 2, 454);
          ctx.scale(popS, popS);
          api.draw.roundRect(
            ctx, -slotW / 2, -23, slotW, 46, 12,
            done ? '#22C55E' : (isCur ? '#FEF3C7' : '#E2E8F0'),
            done ? '#15803D' : (isCur ? '#F59E0B' : '#94A3B8'),
            isCur ? 3 : 2.5
          );
          api.draw.text(ctx, done ? String(val) : '？', 0, 1, 22, done ? '#FFFFFF' : (isCur ? '#B45309' : '#64748B'));
          if (slotPop[idx] > 0.25) {
            drawSparkle4(ctx, slotW * 0.4, -18, 7, '#FEF08A', elapsed * 6);
          }
          ctx.restore();
        });
      });

      startBalloonRound();
    }
  });

  // ===========================================================================
  // 057 魔法天平平衡謎題
  // ===========================================================================
  registerGame({
    id: 'g057',
    num: 57,
    title: '魔法天平平衡謎題',
    category: 'math',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: '代數啟蒙爆款',
    icon: '⚖️',
    bgmTrack: 7,
    rulesText: '算算看左盤寶箱有多重，從下方點選正確重量的砝碼放上右盤，讓魔法天平完美水平發金光！',
    setup(api) {
      const lv = api.level;
      const totalPuzzles = 4 + Math.min(3, Math.floor(lv / 3));
      let solved = 0;

      let leftLabel = '7 ＋ 5';
      let leftTotal = 12;
      let rightFixed = 4;
      let answerWeight = 8;
      let placedWeight = null;
      let weightOptions = [];

      // 真實彈簧阻尼物理天平角度
      let beamAngle = -0.22;
      let beamVel = 0;
      let panSwing = 0;
      let weightDropAnim = 0;
      let goldGlow = 0;
      let wrongScaleTimer = 0;
      let scaleRipples = [];
      let locked = false;

      const PIVOT_X = 400;
      const PIVOT_Y = 152;
      const ARM_LEN = 195;

      function createScalePuzzle() {
        locked = false;
        placedWeight = null;
        goldGlow = 0;

        if (lv === 1) {
          const a = randInt(3, 6);
          const b = randInt(2, 5);
          leftTotal = a + b;
          leftLabel = `${a} ＋ ${b}`;
          rightFixed = randInt(1, leftTotal - 2);
        } else if (lv <= 3) {
          const a = randInt(5, 11);
          const b = randInt(4, 9);
          leftTotal = a + b;
          leftLabel = `${a} ＋ ${b}`;
          rightFixed = randInt(2, leftTotal - 3);
        } else if (lv <= 6) {
          if (Math.random() < 0.6) {
            const a = randInt(9, 18);
            const b = randInt(6, 15);
            leftTotal = a + b;
            leftLabel = `${a} ＋ ${b}`;
          } else {
            const a = randInt(18, 32);
            const b = randInt(4, 11);
            leftTotal = a - b;
            leftLabel = `${a} － ${b}`;
          }
          rightFixed = randInt(4, leftTotal - 4);
        } else {
          // 高年級融合乘法與加減代數平衡
          if (Math.random() < 0.6) {
            const a = randInt(3, 8);
            const b = randInt(4, 9);
            leftTotal = a * b;
            leftLabel = `${a} × ${b}`;
          } else {
            const a = randInt(18, 34);
            const b = randInt(12, 22);
            leftTotal = a + b;
            leftLabel = `${a} ＋ ${b}`;
          }
          rightFixed = randInt(6, leftTotal - 5);
        }

        answerWeight = leftTotal - rightFixed;

        const set = new Set([answerWeight]);
        const offsets = [-4, -2, -1, 1, 2, 3, 5, -3];
        shuffle(offsets).forEach(off => {
          if (set.size < 5 && answerWeight + off >= 1) {
            set.add(answerWeight + off);
          }
        });
        while (set.size < 5) {
          set.add(randInt(1, Math.max(12, answerWeight + 6)));
        }

        const wColors = ['#3B82F6', '#EC4899', '#8B5CF6', '#10B981', '#F97316'];
        weightOptions = shuffle(Array.from(set)).map((val, idx) => ({
          val,
          x: 82 + idx * 134,
          y: 392,
          w: 106,
          h: 82,
          color: wColors[idx % wColors.length]
        }));

        api.setScore(solved, `平衡 ${totalPuzzles} 座天平`);
        api.setPrompt(
          `左盤寶箱是「${leftLabel}」，右盤已經有 ${rightFixed} 號砝碼，還要放幾號砝碼才會平衡呢？`,
          true
        );
        syncHotspots();
      }

      function syncHotspots() {
        api.clearHotspots();
        api.addHotspot(
          'left_chest',
          PIVOT_X - ARM_LEN - 70, PIVOT_Y + 40, 140, 110,
          `左盤魔法寶箱：${leftLabel}`,
          null,
          true
        );
        api.addHotspot(
          'right_pan',
          PIVOT_X + ARM_LEN - 70, PIVOT_Y + 40, 140, 110,
          placedWeight !== null
            ? `右盤目前是 ${rightFixed} 加 ${placedWeight}，點一下拿掉自選砝碼`
            : `右盤已有 ${rightFixed} 號砝碼，還差多少才會等於左邊呢？`,
          () => {
            if (!locked && placedWeight !== null) {
              placedWeight = null;
              api.sfx('pop');
              syncHotspots();
            }
          },
          false
        );

        weightOptions.forEach((opt, idx) => {
          api.addHotspot(
            'wt_' + idx,
            opt.x, opt.y, opt.w, opt.h,
            `${opt.val} 號砝碼`,
            () => placeWeight(opt),
            false
          );
        });
      }

      function placeWeight(opt) {
        if (locked) return;
        placedWeight = opt.val;
        weightDropAnim = 1.0;
        beamVel += 0.42; // 放上砝碼給予真實物理微震動回饋
        panSwing += 0.24;
        scaleRipples.push({ x: PIVOT_X + ARM_LEN, y: PIVOT_Y + 96, r: 12, maxR: 72, col: '#FEF08A', life: 0.42, maxLife: 0.42 });
        api.sfx('click');
        api.note(58 + Math.min(14, opt.val % 15), 0.14, 'triangle');
        syncHotspots();

        const rightSum = rightFixed + placedWeight;
        if (rightSum === leftTotal) {
          locked = true;
          goldGlow = 1;
          wrongScaleTimer = 0;
          solved++;
          api.setTimeout(() => {
            safeShake(api, 3.0);
            safeFlash(api, '#FEF08A', 0.2);
            api.sfx('magic');
            api.setTimeout(() => api.sfx('star'), 210);
            scaleRipples.push({ x: PIVOT_X, y: PIVOT_Y, r: 20, maxR: 220, col: '#FACC15', life: 0.68, maxLife: 0.68 });
            api.particles(PIVOT_X, PIVOT_Y, ['#FACC15', '#FEF08A', '#4ADE80', '#FFFFFF'], 36);
            api.popupText(PIVOT_X, PIVOT_Y - 65, `完美平衡！${leftTotal} ＝ ${rightFixed} ＋ ${placedWeight}！`, '#CA8A04');
            api.speak(`完美平衡發金光！左邊是 ${leftTotal}，右邊 ${rightFixed} 加 ${placedWeight} 也等於 ${leftTotal}！`);
            api.setScore(solved, `平衡 ${totalPuzzles} 座天平`);
          }, 300);

          api.setTimeout(() => {
            if (solved >= totalPuzzles) {
              api.winLevel(3, solved * 35, '太強了！你是解開等量天平謎題的魔法鍊金大師！');
            } else {
              createScalePuzzle();
            }
          }, 1580);
        } else if (rightSum < leftTotal) {
          wrongScaleTimer = 0.85;
          api.sfx('bounce');
          api.popupText(PIVOT_X + ARM_LEN, PIVOT_Y + 25, `${rightFixed}＋${placedWeight}＝${rightSum}（太輕囉）`, '#0284C7');
          api.speak(`右邊 ${rightFixed} 加 ${placedWeight} 等於 ${rightSum}，還是比左邊輕喔，換一顆更重的砝碼試試！`);
        } else {
          wrongScaleTimer = 0.85;
          api.sfx('wrong');
          api.popupText(PIVOT_X + ARM_LEN, PIVOT_Y + 25, `${rightFixed}＋${placedWeight}＝${rightSum}（太重囉）`, '#E11D48');
          api.speak(`哇，右邊變成 ${rightSum} 太重沉下去囉！換一顆輕一點的砝碼吧！`);
        }
      }

      // 繪製立體梯形金屬砝碼（含斜向拉絲光澤與頂環高光）
      function drawWeightBlock(ctx, cx, cy, w, h, val, color, labelPrefix, scale) {
        const s = scale || 1;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(s, s);

        // 柔和底陰影
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(0, h / 2 + 3, posR(w * 0.48), posR(5), 0, 0, Math.PI * 2);
        ctx.fill();

        // 頂部圓環提把
        ctx.beginPath();
        ctx.arc(0, -h / 2 - 4, 9, 0, Math.PI * 2);
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#FACC15';
        ctx.stroke();

        // 梯形砝碼本體與立體漸層
        ctx.beginPath();
        ctx.moveTo(-w * 0.38, -h / 2);
        ctx.lineTo(w * 0.38, -h / 2);
        ctx.lineTo(w * 0.5, h / 2);
        ctx.lineTo(-w * 0.5, h / 2);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();

        // 左側金屬高光反射帶
        ctx.save();
        ctx.clip();
        ctx.fillStyle = 'rgba(255,255,255,0.24)';
        ctx.beginPath();
        ctx.moveTo(-w * 0.36, -h / 2);
        ctx.lineTo(-w * 0.14, -h / 2);
        ctx.lineTo(-w * 0.24, h / 2);
        ctx.lineTo(-w * 0.48, h / 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.lineWidth = 3;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        api.draw.text(ctx, `${labelPrefix || ''}${val}`, 0, 3, 24, '#FFFFFF', 'center', 'rgba(0,0,0,0.38)', 4);
        ctx.restore();
      }

      api.onUpdate((dt) => {
        if (weightDropAnim > 0) weightDropAnim = Math.max(0, weightDropAnim - dt * 3.0);
        if (wrongScaleTimer > 0) wrongScaleTimer = Math.max(0, wrongScaleTimer - dt);

        const rightSum = rightFixed + (placedWeight || 0);
        const diff = rightSum - leftTotal;
        const targetAng = clamp(diff * 0.042, -0.26, 0.26);
        beamVel += (targetAng - beamAngle) * 32 * dt;
        beamVel *= Math.pow(0.04, dt);
        beamAngle += beamVel * dt;

        // 秤盤物理微擺（隨橫樑角速度連動並阻尼回正）
        panSwing += (-beamVel * 0.18 - panSwing * 6) * dt;
        panSwing = clamp(panSwing, -0.18, 0.18);

        for (let i = scaleRipples.length - 1; i >= 0; i--) {
          scaleRipples[i].life -= dt;
          if (scaleRipples[i].life <= 0) scaleRipples.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'night', elapsed);

        // 鍊金工坊旋轉魔法陣底紋與飄浮金色魔法星塵
        ctx.save();
        ctx.translate(PIVOT_X, PIVOT_Y + 55);
        ctx.rotate(elapsed * (goldGlow > 0 ? 0.55 : 0.15));
        ctx.strokeStyle = goldGlow > 0 ? 'rgba(250, 204, 21, 0.34)' : 'rgba(167, 139, 250, 0.18)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 152, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, 128, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          drawSparkle4(ctx, Math.cos(a) * 140, Math.sin(a) * 140, 6, goldGlow > 0 ? '#FEF08A' : '#C4B5FD', elapsed * 2);
        }
        ctx.restore();

        drawAmbientMotes(ctx, elapsed, 18, ['#FEF08A', '#C4B5FD', '#7DD3FC'], -20, 820, 20, 400);

        // 平衡成功時的璀璨金色魔法光環
        if (goldGlow > 0) {
          drawSoftGlow(ctx, PIVOT_X, PIVOT_Y + 35, 290, 'rgba(250, 204, 21, 0.48)', 'rgba(250, 204, 21, 0)');
        }

        // 天平多層黃金雕花底座與中央立柱
        api.draw.roundRect(ctx, PIVOT_X - 108, 350, 216, 18, 9, '#B45309', '#FEF08A', 2.5);
        api.draw.roundRect(ctx, PIVOT_X - 84, 336, 168, 20, 10, '#D97706', '#FEF08A', 3);
        const pillarGrad = ctx.createLinearGradient(PIVOT_X - 16, PIVOT_Y, PIVOT_X + 16, PIVOT_Y);
        pillarGrad.addColorStop(0, '#D97706');
        pillarGrad.addColorStop(0.5, '#FDE047');
        pillarGrad.addColorStop(1, '#B45309');
        api.draw.roundRect(ctx, PIVOT_X - 15, PIVOT_Y, 30, 194, 12, pillarGrad, '#FEF08A', 3);

        // 左右懸掛點座標（秤盤帶柔和微擺慣性）
        const lx = PIVOT_X - Math.cos(beamAngle) * ARM_LEN;
        const ly = PIVOT_Y - Math.sin(beamAngle) * ARM_LEN;
        const rx = PIVOT_X + Math.cos(beamAngle) * ARM_LEN;
        const ry = PIVOT_Y + Math.sin(beamAngle) * ARM_LEN;

        // 繪製黃金雕飾橫樑
        ctx.save();
        ctx.translate(PIVOT_X, PIVOT_Y);
        ctx.rotate(beamAngle);
        const beamCol = goldGlow > 0 ? '#FEF08A' : '#F59E0B';
        api.draw.roundRect(ctx, -ARM_LEN - 14, -10, (ARM_LEN + 14) * 2, 20, 10, beamCol, '#FFFFFF', 3);
        api.draw.glossyBall(ctx, -ARM_LEN, 0, 11, '#FACC15', '#FFFFFF');
        api.draw.glossyBall(ctx, ARM_LEN, 0, 11, '#FACC15', '#FFFFFF');
        // 中央垂直指針與星芒頂飾
        api.draw.roundRect(ctx, -5, -46, 10, 40, 5, goldGlow > 0 ? '#4ADE80' : '#EF4444', '#FFFFFF', 2);
        api.draw.star(ctx, 0, -52, 12, 5.5, 5, '#FEF08A', '#F59E0B');
        ctx.restore();

        // 中央樞紐微笑黃金精靈徽章（含自然眨眼與情緒反應！）
        const elfMood = goldGlow > 0
          ? 'excited'
          : (wrongScaleTimer > 0 ? 'surprised' : (blinkAmount(elapsed, 0.2, 3.8) > 0.55 ? 'wink' : 'happy'));
        if (goldGlow > 0) {
          drawSoftGlow(ctx, PIVOT_X, PIVOT_Y, 44, 'rgba(254, 240, 138, 0.75)', 'rgba(254, 240, 138, 0)');
        }
        api.draw.glossyBall(ctx, PIVOT_X, PIVOT_Y, 24, '#FACC15', '#FFFFFF');
        api.draw.cuteFace(ctx, PIVOT_X, PIVOT_Y + 2, 18, elfMood);

        // 左秤盤與紅寶石魔法寶箱
        const panDrop = 98;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(panSwing * 0.65);
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(-58, panDrop);
        ctx.moveTo(0, 0); ctx.lineTo(58, panDrop);
        ctx.stroke();
        ctx.setLineDash([]);
        api.draw.roundRect(ctx, -74, panDrop, 148, 18, 9, '#F59E0B', '#FFFFFF', 2.5);

        // 精緻魔法寶箱盒（拱蓋＋呼吸閃光金扣紅寶石）
        api.draw.roundRect(ctx, -64, panDrop - 68, 128, 68, 14, '#92400E', '#FACC15', 4);
        api.draw.roundRect(ctx, -64, panDrop - 68, 128, 22, 12, '#B45309', '#FDE047', 2.5);
        drawSoftGlow(ctx, 0, panDrop - 46, 18 + Math.sin(elapsed * 5) * 3, 'rgba(239, 68, 68, 0.55)', 'rgba(239, 68, 68, 0)');
        api.draw.glossyBall(ctx, 0, panDrop - 46, 8, '#EF4444', '#FEF08A');
        api.draw.text(ctx, leftLabel, 0, panDrop - 22, 26, '#FEF08A', 'center', '#451A03', 4);
        ctx.restore();

        // 右秤盤與砝碼組
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(-panSwing * 0.85);
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(-58, panDrop);
        ctx.moveTo(0, 0); ctx.lineTo(58, panDrop);
        ctx.stroke();
        ctx.setLineDash([]);
        api.draw.roundRect(ctx, -74, panDrop, 148, 18, 9, '#F59E0B', '#FFFFFF', 2.5);

        // 固定砝碼在左半邊，待填問號或自選砝碼（含落盤果凍回彈）在右半邊
        drawWeightBlock(ctx, -32, panDrop - 28, 54, 54, rightFixed, '#475569');
        if (placedWeight !== null) {
          const dropS = weightDropAnim > 0 ? jellyBounce(1 - weightDropAnim) : 1;
          const dropLift = weightDropAnim > 0.6 ? (weightDropAnim - 0.6) * 45 : 0;
          drawWeightBlock(ctx, 32, panDrop - 28 - dropLift, 54, 54, placedWeight, goldGlow > 0 ? '#16A34A' : '#0284C7', '', dropS);
        } else {
          ctx.save();
          ctx.setLineDash([5, 5]);
          api.draw.roundRect(ctx, 6, panDrop - 55, 52, 54, 10, 'rgba(255,255,255,0.16)', '#FACC15', 2.5);
          ctx.restore();
          const qScale = 1 + Math.sin(elapsed * 4.5) * 0.08;
          ctx.save();
          ctx.translate(32, panDrop - 27);
          ctx.scale(qScale, qScale);
          api.draw.text(ctx, '？', 0, 0, 26, '#FACC15');
          ctx.restore();
        }
        ctx.restore();

        // 魔法漣漪光環
        scaleRipples.forEach(rp => {
          const prog = 1 - rp.life / rp.maxLife;
          const rad = posR(lerp(rp.r, rp.maxR, prog));
          ctx.save();
          ctx.globalAlpha = clamp((1 - prog) * 0.78, 0, 1);
          ctx.strokeStyle = rp.col;
          ctx.lineWidth = Math.max(1.5, 5 * (1 - prog));
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 底部候選彩色砝碼台
        api.draw.roundRect(ctx, 42, 378, 716, 108, 22, 'rgba(15,23,42,0.82)', '#64748B', 3);
        weightOptions.forEach(opt => {
          const isPicked = placedWeight === opt.val;
          const hover = api.pointer.x >= opt.x && api.pointer.x <= opt.x + opt.w &&
                        api.pointer.y >= opt.y && api.pointer.y <= opt.y + opt.h;
          const dy = hover ? -6 : 0;
          if (hover && !isPicked) {
            drawSoftGlow(ctx, opt.x + opt.w / 2, opt.y + opt.h / 2, 56, opt.color, 'rgba(255,255,255,0)', 0.42);
          }
          ctx.save();
          if (isPicked) ctx.globalAlpha = 0.42;
          drawWeightBlock(ctx, opt.x + opt.w / 2, opt.y + opt.h / 2 + 6 + dy, 76, 62, opt.val, opt.color, '', hover ? 1.05 : 1);
          ctx.restore();
        });
      });

      createScalePuzzle();
    }
  });

  // ===========================================================================
  // 058 湊十好朋友寶石消消
  // ===========================================================================
  registerGame({
    id: 'g058',
    num: 58,
    title: '湊十好朋友寶石消消',
    category: 'math',
    ages: ['3-6', '7-8', '9-10'],
    ageLabel: '大班～中年級',
    sourceTag: '心算神速訓練',
    icon: '💎',
    bgmTrack: 5,
    rulesText: '找出兩顆數字相加剛好等於目標數的好朋友寶石，點選它們閃電連線消除，清空全場就過關！',
    setup(api) {
      const lv = api.level;
      // 第 1～5 關湊 10，第 6～8 關湊 20，第 9～10 關湊 100
      const targetSum = lv <= 5 ? 10 : (lv <= 8 ? 20 : 100);
      const pairCount = Math.min(8, 3 + Math.floor(lv / 2));

      const GEM_STYLES = [
        { fill: '#EC4899', light: '#FBCFE8', border: '#9D174D' },
        { fill: '#3B82F6', light: '#BFDBFE', border: '#1E40AF' },
        { fill: '#10B981', light: '#A7F3D0', border: '#065F46' },
        { fill: '#A855F7', light: '#E9D5FF', border: '#6B21A8' },
        { fill: '#F59E0B', light: '#FDE68A', border: '#92400E' },
        { fill: '#06B6D4', light: '#CFFAFE', border: '#155E75' }
      ];

      let gems = [];
      let selectedGem = null;
      let lightning = null;
      let clearedPairs = 0;
      let locked = false;
      let matchCheerTimer = 0;
      let gemRipples = [];

      function buildBoard() {
        const rawVals = [];
        for (let i = 0; i < pairCount; i++) {
          let a = 5;
          if (targetSum === 10) {
            a = randInt(1, 9);
          } else if (targetSum === 20) {
            a = randInt(2, 18);
          } else {
            // 湊 100：前半用整十或 5 結尾好算數，第 10 關加入任意二位數補數
            a = lv === 9 ? randInt(1, 19) * 5 : randInt(11, 89);
          }
          rawVals.push(a, targetSum - a);
        }

        const vals = shuffle(rawVals);
        const total = vals.length;
        const cols = total <= 6 ? 3 : 4;
        const rows = Math.ceil(total / cols);
        const cellW = 136;
        const cellH = rows <= 2 ? 128 : (rows === 3 ? 106 : 90);
        const startX = (api.W - cols * cellW) / 2 + cellW / 2;
        const startY = 92 + (380 - rows * cellH) / 2 + cellH / 2;

        gems = vals.map((val, idx) => {
          const c = idx % cols;
          const r = Math.floor(idx / cols);
          return {
            id: 'gem_' + idx,
            val,
            x: startX + c * cellW,
            y: startY + r * cellH,
            radius: rows >= 4 ? 36 : 42,
            style: GEM_STYLES[idx % GEM_STYLES.length],
            removed: false,
            wrongTimer: 0
          };
        });

        api.setScore(`消除 0 / ${pairCount} 對`, `目標湊成 ${targetSum}`);
        api.setPrompt(`請點選兩顆相加剛好等於「${targetSum}」的好朋友寶石連線消除！`, true);
        syncHotspots();
      }

      function syncHotspots() {
        api.clearHotspots();
        gems.forEach(g => {
          if (g.removed) return;
          api.addHotspot(
            g.id,
            g.x - g.radius - 8, g.y - g.radius - 8,
            (g.radius + 8) * 2, (g.radius + 8) * 2,
            `寶石 ${g.val}`,
            () => onClickGem(g),
            false
          );
        });
      }

      function onClickGem(g) {
        if (locked || g.removed) return;

        if (!selectedGem) {
          selectedGem = g;
          gemRipples.push({ x: g.x, y: g.y, r: 14, maxR: g.radius + 26, col: '#FACC15', life: 0.34, maxLife: 0.34 });
          api.sfx('pop');
          api.note(62, 0.12, 'triangle');
          api.speak(String(g.val), { rate: 1.12 });
          return;
        }

        if (selectedGem.id === g.id) {
          selectedGem = null;
          api.sfx('click');
          return;
        }

        const first = selectedGem;
        const sum = first.val + g.val;

        if (sum === targetSum) {
          locked = true;
          selectedGem = null;
          matchCheerTimer = 0.85;
          // 產生雙層鋸齒閃電能量連線座標點
          const pts = [{ x: first.x, y: first.y }];
          const pts2 = [{ x: first.x, y: first.y }];
          const segs = 7;
          for (let s = 1; s < segs; s++) {
            const t = s / segs;
            const bx = first.x + (g.x - first.x) * t;
            const by = first.y + (g.y - first.y) * t;
            pts.push({
              x: bx + (Math.random() - 0.5) * 28,
              y: by + (Math.random() - 0.5) * 28
            });
            pts2.push({
              x: bx + (Math.random() - 0.5) * 22,
              y: by + (Math.random() - 0.5) * 22
            });
          }
          pts.push({ x: g.x, y: g.y });
          pts2.push({ x: g.x, y: g.y });
          lightning = { pts, pts2, life: 0.46, maxLife: 0.46 };

          gemRipples.push({ x: first.x, y: first.y, r: 12, maxR: first.radius + 48, col: first.style.fill, life: 0.46, maxLife: 0.46 });
          gemRipples.push({ x: g.x, y: g.y, r: 12, maxR: g.radius + 48, col: g.style.fill, life: 0.46, maxLife: 0.46 });

          safeHitstop(api, 0.04);
          safeShake(api, 3.5);
          safeFlash(api, '#FEF9C3', 0.16);
          api.sfx('magic');
          api.note(64 + Math.min(14, clearedPairs * 2), 0.22, 'triangle');
          api.setTimeout(() => api.sfx('star'), 140);
          api.particles(first.x, first.y, [first.style.fill, '#FACC15', '#FFFFFF'], 24);
          api.particles(g.x, g.y, [g.style.fill, '#FACC15', '#FFFFFF'], 24);
          const midX = (first.x + g.x) / 2;
          const midY = (first.y + g.y) / 2;
          api.popupText(midX, midY, `${first.val} ＋ ${g.val} ＝ ${targetSum}！`, '#FACC15');
          api.speak(`好棒！${first.val} 加 ${g.val} 等於 ${targetSum}！`, { rate: 1.08 });

          api.setTimeout(() => {
            first.removed = true;
            g.removed = true;
            clearedPairs++;
            locked = false;
            syncHotspots();
            api.setScore(`消除 ${clearedPairs} / ${pairCount} 對`, `目標湊成 ${targetSum}`);

            if (clearedPairs >= pairCount) {
              api.winLevel(3, pairCount * 25, `閃電清空全場！湊 ${targetSum} 心算神速過關！`);
            }
          }, 360);
        } else {
          first.wrongTimer = 0.48;
          g.wrongTimer = 0.48;
          selectedGem = null;
          api.sfx('wrong');
          api.popupText(g.x, g.y - 38, `${first.val}＋${g.val}＝${sum}（要湊 ${targetSum} 喔）`, '#FB7185');
          api.speak(`${first.val} 加 ${g.val} 是 ${sum}，我們要湊成 ${targetSum} 喔！`);
        }
      }

      function drawCrystalGem(ctx, g, elapsed, idx) {
        if (g.removed) return;
        const isSel = selectedGem && selectedGem.id === g.id;
        const isHover = Math.hypot(api.pointer.x - g.x, api.pointer.y - g.y) <= g.radius + 10;
        const shake = g.wrongTimer > 0 ? Math.sin(elapsed * 55) * 6 : 0;
        const floatY = Math.sin(elapsed * 2.4 + idx * 0.9) * 2.5;
        const scale = isSel ? 1.14 + Math.sin(elapsed * 8) * 0.04 : (isHover ? 1.06 : 1);
        const r = posR(g.radius);

        ctx.save();
        ctx.translate(g.x + shake, g.y + floatY + (isSel ? -5 : (isHover ? -2 : 0)));
        ctx.scale(scale, scale);

        // 寶石底部柔光光暈
        drawSoftGlow(ctx, 0, 0, r + (isSel ? 22 : 12), g.style.fill, 'rgba(255,255,255,0)', isSel ? 0.48 : 0.24);

        if (isSel) {
          // 選中旋轉魔法能量光環＋3 顆繞行能量星珠
          ctx.save();
          ctx.rotate(elapsed * 2.4);
          ctx.beginPath();
          ctx.arc(0, 0, posR(r + 11), 0, Math.PI * 2);
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 4;
          ctx.setLineDash([9, 7]);
          ctx.stroke();
          ctx.setLineDash([]);
          for (let k = 0; k < 3; k++) {
            const oa = (k * Math.PI * 2) / 3;
            api.draw.glossyBall(ctx, Math.cos(oa) * (r + 11), Math.sin(oa) * (r + 11), 4.5, '#FEF08A', '#FFFFFF');
          }
          ctx.restore();
        }

        // 八角切面寶石外圈
        const outerPts = [];
        const innerPts = [];
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4 + Math.PI / 8;
          outerPts.push({ x: Math.cos(ang) * r, y: Math.sin(ang) * r });
          innerPts.push({ x: Math.cos(ang) * (r * 0.66), y: Math.sin(ang) * (r * 0.66) });
        }

        ctx.beginPath();
        outerPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        const gemGrad = ctx.createLinearGradient(-r, -r, r, r);
        gemGrad.addColorStop(0, g.style.light);
        gemGrad.addColorStop(0.45, g.style.fill);
        gemGrad.addColorStop(1, g.style.border);
        ctx.fillStyle = gemGrad;
        ctx.fill();

        // 繪製 8 個真實多切面明暗折射面
        for (let i = 0; i < 8; i++) {
          const n = (i + 1) % 8;
          ctx.beginPath();
          ctx.moveTo(outerPts[i].x, outerPts[i].y);
          ctx.lineTo(outerPts[n].x, outerPts[n].y);
          ctx.lineTo(innerPts[n].x, innerPts[n].y);
          ctx.lineTo(innerPts[i].x, innerPts[i].y);
          ctx.closePath();
          ctx.fillStyle = i < 3 ? 'rgba(255,255,255,0.22)' : (i >= 5 ? 'rgba(15,23,42,0.22)' : 'rgba(255,255,255,0.06)');
          ctx.fill();
        }

        // 外邊白光描邊
        ctx.beginPath();
        outerPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = isSel ? '#FEF08A' : '#FFFFFF';
        ctx.stroke();

        // 內層鏡面台面＋動態斜向流光掃過（shimmer sweep）
        ctx.save();
        ctx.beginPath();
        innerPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.fillStyle = g.style.fill;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.clip();

        const sweep = (((elapsed * 0.65 + idx * 0.37) % 2.6) - 1.3) * r * 1.6;
        ctx.rotate(-0.6);
        const sGrad = ctx.createLinearGradient(sweep - 12, 0, sweep + 12, 0);
        sGrad.addColorStop(0, 'rgba(255,255,255,0)');
        sGrad.addColorStop(0.5, 'rgba(255,255,255,0.52)');
        sGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sGrad;
        ctx.fillRect(sweep - 12, -r, 24, r * 2);
        ctx.restore();

        // 水晶左上閃亮十字星芒高光
        const sparkR = 7.5 + Math.sin(elapsed * 4.5 + idx) * 2;
        drawSparkle4(ctx, -r * 0.44, -r * 0.44, sparkR, '#FFFFFF', elapsed * 1.4);

        api.draw.text(ctx, String(g.val), 0, 2, r * 0.72, '#FFFFFF', 'center', g.style.border, 5);
        ctx.restore();
      }

      api.onUpdate((dt) => {
        if (matchCheerTimer > 0) matchCheerTimer = Math.max(0, matchCheerTimer - dt);
        if (lightning) {
          lightning.life -= dt;
          if (lightning.life <= 0) lightning = null;
        }
        gems.forEach(g => {
          if (g.wrongTimer > 0) g.wrongTimer = Math.max(0, g.wrongTimer - dt);
        });
        for (let i = gemRipples.length - 1; i >= 0; i--) {
          gemRipples[i].life -= dt;
          if (gemRipples[i].life <= 0) gemRipples.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'space', elapsed);
        drawAmbientMotes(ctx, elapsed, 18, ['#FEF08A', '#7DD3FC', '#F472B6', '#FFFFFF'], -20, 820, 20, 480);

        // 上方目標湊數閃電徽章＋兩側眨眼呼吸小寶石精靈
        api.draw.roundRect(ctx, 235, 16, 330, 52, 26, '#0F172A', matchCheerTimer > 0 ? '#4ADE80' : '#FACC15', 4);
        api.draw.text(ctx, `⚡ 湊成「 ${targetSum} 」好朋友消消樂`, 400, 43, 23, '#FACC15');

        const mascotBounce = matchCheerTimer > 0 ? -Math.abs(Math.sin(elapsed * 14)) * 8 : Math.sin(elapsed * 3) * 2;
        const mascotMood = matchCheerTimer > 0 ? 'excited' : (blinkAmount(elapsed, 0.4, 3.8) > 0.55 ? 'wink' : 'happy');
        api.draw.glossyBall(ctx, 206, 42 + mascotBounce, 18, '#38BDF8', '#FFFFFF');
        api.draw.cuteFace(ctx, 206, 44 + mascotBounce, 13, mascotMood);
        api.draw.glossyBall(ctx, 594, 42 - mascotBounce * 0.6, 18, '#F472B6', '#FFFFFF');
        api.draw.cuteFace(ctx, 594, 44 - mascotBounce * 0.6, 13, mascotMood);

        // 寶石能量漣漪
        gemRipples.forEach(rp => {
          const prog = 1 - rp.life / rp.maxLife;
          const rad = posR(lerp(rp.r, rp.maxR, prog));
          ctx.save();
          ctx.globalAlpha = clamp((1 - prog) * 0.78, 0, 1);
          ctx.strokeStyle = rp.col;
          ctx.lineWidth = Math.max(1.5, 5.5 * (1 - prog));
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        gems.forEach((g, idx) => drawCrystalGem(ctx, g, elapsed, idx));

        // 繪製雙層連線閃電能量束＋中段星芒
        if (lightning && lightning.pts.length > 1) {
          const la = clamp(lightning.life / (lightning.maxLife || 0.46), 0, 1);
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          // 外層青藍高能電暈
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 16 * la;
          ctx.globalAlpha = 0.42 * la;
          ctx.beginPath();
          lightning.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();

          // 副電弧紫金分支
          if (lightning.pts2 && lightning.pts2.length > 1) {
            ctx.strokeStyle = '#F472B6';
            ctx.lineWidth = 5 * la;
            ctx.globalAlpha = 0.75 * la;
            ctx.beginPath();
            lightning.pts2.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
            ctx.stroke();
          }

          // 內層亮金主閃電
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 6 * la;
          ctx.globalAlpha = la;
          ctx.beginPath();
          lightning.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();

          // 純白核心電流
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.4 * la;
          ctx.stroke();

          const midP = lightning.pts[Math.floor(lightning.pts.length / 2)];
          if (midP) drawSparkle4(ctx, midP.x, midP.y, 16 * la + 4, '#FFFFFF', elapsed * 9);
          ctx.restore();
        }
      });

      buildBoard();
    }
  });

  // ===========================================================================
  // 059 機器人幾何圖形點點數
  // ===========================================================================
  registerGame({
    id: 'g059',
    num: 59,
    title: '機器人幾何圖形點點數',
    category: 'math',
    ages: ['3-6', '7-8'],
    ageLabel: '幼稚園～低年級',
    sourceTag: '幾何觀察力',
    icon: '🤖',
    bgmTrack: 8,
    rulesText: '仔細觀察可愛的積木拼圖，點一點目標形狀幫忙做記號，再選出總共有幾個！',
    setup(api) {
      const SHAPE_NAMES = {
        circle: '圓形',
        square: '正方形',
        rect: '長方形',
        triangle: '三角形'
      };

      // 精心排版、長方形與正方形比例界線分明且不重疊遮擋的童趣幾何拼圖
      function createSceneParts(sceneIndex, lv) {
        const scenes = [
          {
            title: '微笑機器人',
            parts: [
              { type: 'triangle', cx: 255, cy: 88, w: 54, h: 44, color: '#EF4444' },   // 天線尖帽
              { type: 'square', cx: 255, cy: 154, w: 84, h: 84, color: '#38BDF8' },    // 正方形頭
              { type: 'circle', cx: 235, cy: 142, r: 10, color: '#FEF08A' },           // 左圓眼
              { type: 'circle', cx: 275, cy: 142, r: 10, color: '#FEF08A' },           // 右圓眼
              { type: 'rect', cx: 255, cy: 176, w: 46, h: 14, color: '#F97316' },      // 長方形嘴
              { type: 'square', cx: 255, cy: 266, w: 114, h: 114, color: '#60A5FA' },  // 正方形身體
              { type: 'triangle', cx: 255, cy: 266, w: 46, h: 42, color: '#FACC15' },  // 胸口能量三角
              { type: 'rect', cx: 156, cy: 256, w: 66, h: 26, color: '#A78BFA' },      // 左長手臂
              { type: 'rect', cx: 354, cy: 256, w: 66, h: 26, color: '#A78BFA' },      // 右長手臂
              { type: 'rect', cx: 222, cy: 368, w: 30, h: 68, color: '#34D399' },      // 左長腿
              { type: 'rect', cx: 288, cy: 368, w: 30, h: 68, color: '#34D399' },      // 右長腿
              { type: 'circle', cx: 222, cy: 424, r: 18, color: '#F472B6' },           // 左腳輪
              { type: 'circle', cx: 288, cy: 424, r: 18, color: '#F472B6' }            // 右腳輪
            ]
          },
          {
            title: '嘟嘟蒸汽火車',
            parts: [
              { type: 'circle', cx: 152, cy: 108, r: 16, color: '#E0F2FE' },           // 煙圈1
              { type: 'circle', cx: 196, cy: 92, r: 21, color: '#BAE6FD' },            // 煙圈2
              { type: 'triangle', cx: 148, cy: 162, w: 44, h: 34, color: '#EF4444' },  // 煙囪尖帽
              { type: 'rect', cx: 148, cy: 205, w: 28, h: 52, color: '#64748B' },      // 長煙囪管
              { type: 'rect', cx: 185, cy: 285, w: 126, h: 92, color: '#EF4444' },     // 車頭長鍋爐
              { type: 'triangle', cx: 96, cy: 312, w: 46, h: 52, color: '#FACC15' },   // 車頭排障三角
              { type: 'rect', cx: 356, cy: 265, w: 156, h: 132, color: '#3B82F6' },    // 後車廂長方形
              { type: 'square', cx: 318, cy: 245, w: 46, h: 46, color: '#FEF08A' },    // 左方窗
              { type: 'square', cx: 392, cy: 245, w: 46, h: 46, color: '#FEF08A' },    // 右方窗
              { type: 'triangle', cx: 356, cy: 172, w: 68, h: 46, color: '#22C55E' },  // 車頂三角頂飾
              { type: 'circle', cx: 155, cy: 368, r: 28, color: '#475569' },           // 車輪1
              { type: 'circle', cx: 228, cy: 368, r: 28, color: '#475569' },           // 車輪2
              { type: 'circle', cx: 322, cy: 368, r: 28, color: '#475569' },           // 車輪3
              { type: 'circle', cx: 400, cy: 368, r: 28, color: '#475569' }            // 車輪4
            ]
          },
          {
            title: '童話積木城堡',
            parts: [
              { type: 'circle', cx: 105, cy: 108, r: 26, color: '#FACC15' },           // 圓太陽
              { type: 'rect', cx: 135, cy: 305, w: 64, h: 156, color: '#A78BFA' },     // 左長高塔
              { type: 'rect', cx: 375, cy: 305, w: 64, h: 156, color: '#A78BFA' },     // 右長高塔
              { type: 'square', cx: 255, cy: 325, w: 118, h: 118, color: '#F472B6' },  // 中央正方形主樓
              { type: 'triangle', cx: 135, cy: 192, w: 78, h: 62, color: '#EF4444' },  // 左尖屋頂
              { type: 'triangle', cx: 255, cy: 222, w: 126, h: 78, color: '#FB923C' }, // 中大尖屋頂
              { type: 'triangle', cx: 375, cy: 192, w: 78, h: 62, color: '#EF4444' },  // 右尖屋頂
              { type: 'triangle', cx: 255, cy: 145, w: 38, h: 34, color: '#22C55E' },  // 頂端三角旗
              { type: 'circle', cx: 255, cy: 300, r: 20, color: '#FEF08A' },           // 城樓圓鐘
              { type: 'square', cx: 135, cy: 278, w: 32, h: 32, color: '#BAE6FD' },    // 左塔方窗
              { type: 'square', cx: 375, cy: 278, w: 32, h: 32, color: '#BAE6FD' },    // 右塔方窗
              { type: 'rect', cx: 255, cy: 356, w: 36, h: 56, color: '#78350F' }       // 城門長方形
            ]
          },
          {
            title: '星際大火箭',
            parts: [
              { type: 'triangle', cx: 255, cy: 112, w: 94, h: 78, color: '#EF4444' },  // 火箭鼻錐
              { type: 'rect', cx: 255, cy: 256, w: 94, h: 196, color: '#38BDF8' },     // 火箭長艙身
              { type: 'triangle', cx: 176, cy: 318, w: 56, h: 68, color: '#F97316' },  // 左三角翼
              { type: 'triangle', cx: 334, cy: 318, w: 56, h: 68, color: '#F97316' },  // 右三角翼
              { type: 'circle', cx: 255, cy: 198, r: 22, color: '#FEF08A' },           // 上圓窗
              { type: 'circle', cx: 255, cy: 256, r: 22, color: '#BAE6FD' },           // 中圓窗
              { type: 'square', cx: 255, cy: 316, w: 40, h: 40, color: '#A78BFA' },    // 下方儀表窗
              { type: 'rect', cx: 255, cy: 374, w: 66, h: 24, color: '#475569' },      // 噴嘴長條
              { type: 'triangle', cx: 255, cy: 422, w: 52, h: 56, color: '#FACC15' },  // 噴射火焰三角
              { type: 'circle', cx: 115, cy: 145, r: 24, color: '#34D399' },           // 左星球
              { type: 'square', cx: 392, cy: 152, w: 42, h: 42, color: '#F472B6' }     // 右衛星方塊
            ]
          }
        ];

        const picked = scenes[sceneIndex % scenes.length];
        const parts = picked.parts.map(p => ({ ...p, marked: false, markNo: 0, popAnim: 0, wrongAnim: 0 }));

        // 高關卡隨機額外增加 1～2 個不重疊角落小幾何裝飾，每次數都有新驚喜！
        if (lv >= 4) {
          const bonusSpots = [
            { cx: 92, cy: 418 },
            { cx: 418, cy: 418 },
            { cx: 405, cy: 96 }
          ];
          const extraCount = lv >= 7 ? 2 : 1;
          const types = ['circle', 'square', 'triangle', 'rect'];
          for (let i = 0; i < extraCount; i++) {
            const sp = bonusSpots[i];
            const tp = types[randInt(0, types.length - 1)];
            if (tp === 'circle') {
              parts.push({ type: 'circle', cx: sp.cx, cy: sp.cy, r: 18, color: '#4ADE80', marked: false, markNo: 0, popAnim: 0, wrongAnim: 0 });
            } else if (tp === 'square') {
              parts.push({ type: 'square', cx: sp.cx, cy: sp.cy, w: 34, h: 34, color: '#FB7185', marked: false, markNo: 0, popAnim: 0, wrongAnim: 0 });
            } else if (tp === 'rect') {
              parts.push({ type: 'rect', cx: sp.cx, cy: sp.cy, w: 52, h: 24, color: '#38BDF8', marked: false, markNo: 0, popAnim: 0, wrongAnim: 0 });
            } else {
              parts.push({ type: 'triangle', cx: sp.cx, cy: sp.cy, w: 40, h: 36, color: '#FACC15', marked: false, markNo: 0, popAnim: 0, wrongAnim: 0 });
            }
          }
        }

        return { title: picked.title, parts };
      }

      const lv = api.level;
      const totalRounds = 3;
      let round = 0;
      let sceneOrder = shuffle([0, 1, 2, 3]);
      let curScene = null;
      let targetType = 'triangle';
      let targetCount = 0;
      let markedTotal = 0;
      let choiceBtns = [];
      let locked = false;
      let botCheerTimer = 0;
      let botWrongTimer = 0;
      let partRipples = [];

      function setupRound() {
        locked = false;
        markedTotal = 0;
        curScene = createSceneParts(sceneOrder[round % sceneOrder.length], lv);

        const shapeTypes = shuffle(['triangle', 'circle', 'square', 'rect']);
        targetType = shapeTypes.find(t => curScene.parts.some(p => p.type === t)) || 'triangle';
        targetCount = curScene.parts.filter(p => p.type === targetType).length;

        const opts = new Set([targetCount]);
        [targetCount - 2, targetCount - 1, targetCount + 1, targetCount + 2, targetCount + 3].forEach(v => {
          if (opts.size < 4 && v >= 1) opts.add(v);
        });
        while (opts.size < 4) opts.add(randInt(1, 8));

        choiceBtns = shuffle(Array.from(opts)).map((val, idx) => ({
          val,
          x: 515 + (idx % 2) * 132,
          y: 282 + Math.floor(idx / 2) * 94,
          w: 116,
          h: 78
        }));

        const sName = SHAPE_NAMES[targetType];
        api.setScore(`${round} / ${totalRounds} 幅`, `找${sName}`);
        api.setPrompt(
          `請問「${curScene.title}」裡面總共有幾個「${sName}」呢？點圖形可以幫忙蓋印章數數喔！`,
          true
        );
        syncHotspots();
      }

      function partBounds(p) {
        if (p.type === 'circle') {
          return { x: p.cx - p.r, y: p.cy - p.r, w: p.r * 2, h: p.r * 2 };
        }
        return { x: p.cx - p.w / 2, y: p.cy - p.h / 2, w: p.w, h: p.h };
      }

      function syncHotspots() {
        api.clearHotspots();
        curScene.parts.forEach((p, idx) => {
          const b = partBounds(p);
          api.addHotspot(
            'part_' + idx,
            b.x, b.y, b.w, b.h,
            SHAPE_NAMES[p.type],
            () => clickPart(p),
            false
          );
        });

        choiceBtns.forEach((btn, idx) => {
          api.addHotspot(
            'ans_' + idx,
            btn.x, btn.y, btn.w, btn.h,
            `${btn.val} 個`,
            () => pickCount(btn),
            false
          );
        });
      }

      function clickPart(p) {
        if (locked) return;
        const sName = SHAPE_NAMES[targetType];
        if (p.type === targetType) {
          if (!p.marked) {
            markedTotal++;
            p.marked = true;
            p.markNo = markedTotal;
            p.popAnim = 1.0;
            partRipples.push({ x: p.cx, y: p.cy, r: 10, maxR: 56, col: '#FACC15', life: 0.42, maxLife: 0.42 });
            api.sfx('pop');
            api.note(60 + Math.min(14, markedTotal * 2), 0.14, 'triangle');
            api.particles(p.cx, p.cy, ['#FACC15', '#4ADE80', '#FFFFFF'], 14);
            api.speak(`第 ${markedTotal} 個${sName}！`, { rate: 1.1 });
          } else {
            p.popAnim = 0.7;
            partRipples.push({ x: p.cx, y: p.cy, r: 8, maxR: 42, col: '#38BDF8', life: 0.3, maxLife: 0.3 });
            api.sfx('click');
            api.speak(`這個已經數過囉，是第 ${p.markNo} 個${sName}`);
          }
        } else {
          p.wrongAnim = 0.42;
          partRipples.push({ x: p.cx, y: p.cy, r: 8, maxR: 38, col: '#94A3B8', life: 0.28, maxLife: 0.28 });
          api.sfx('bounce');
          api.popupText(p.cx, p.cy - 20, `這是${SHAPE_NAMES[p.type]}喔`, '#64748B');
          api.speak(`這是${SHAPE_NAMES[p.type]}，我們現在要數的是${sName}喔！`);
        }
      }

      function pickCount(btn) {
        if (locked) return;
        const sName = SHAPE_NAMES[targetType];
        if (btn.val === targetCount) {
          locked = true;
          botCheerTimer = 1.2;
          // 自動幫還沒點到的目標形狀全部亮起編號並彈跳波紋，讓孩子清楚核對！
          curScene.parts.forEach(p => {
            if (p.type === targetType) {
              if (!p.marked) {
                markedTotal++;
                p.marked = true;
                p.markNo = markedTotal;
              }
              p.popAnim = 1.0;
              partRipples.push({ x: p.cx, y: p.cy, r: 10, maxR: 52, col: '#4ADE80', life: 0.48, maxLife: 0.48 });
            }
          });
          round++;
          safeShake(api, 2.8);
          safeFlash(api, '#FEF9C3', 0.16);
          api.sfx('correct');
          api.setTimeout(() => api.sfx('star'), 150);
          api.particles(btn.x + btn.w / 2, btn.y + btn.h / 2, ['#22C55E', '#FACC15', '#FFFFFF'], 28);
          api.popupText(255, 85, `答對了！總共有 ${targetCount} 個${sName}！`, '#16A34A');
          api.speak(`好眼力！總共有 ${targetCount} 個${sName}！`);
          api.setScore(`${round} / ${totalRounds} 幅`, `找${sName}`);

          api.setTimeout(() => {
            if (round >= totalRounds) {
              api.winLevel(3, round * 30, '太棒了！你的幾何圖形觀察力滿分！');
            } else {
              setupRound();
            }
          }, 1220);
        } else {
          botWrongTimer = 0.85;
          api.sfx('wrong');
          api.popupText(btn.x + btn.w / 2, btn.y - 8, `不是 ${btn.val} 個喔！`, '#E11D48');
          api.speak(`不是 ${btn.val} 個喔，試著在左邊圖畫裡把每個${sName}都點一下做記號數數看！`);
        }
      }

      api.onUpdate((dt) => {
        if (botCheerTimer > 0) botCheerTimer = Math.max(0, botCheerTimer - dt);
        if (botWrongTimer > 0) botWrongTimer = Math.max(0, botWrongTimer - dt);
        if (curScene && curScene.parts) {
          curScene.parts.forEach(p => {
            if (p.popAnim > 0) p.popAnim = Math.max(0, p.popAnim - dt * 2.8);
            if (p.wrongAnim > 0) p.wrongAnim = Math.max(0, p.wrongAnim - dt);
          });
        }
        for (let i = partRipples.length - 1; i >= 0; i--) {
          partRipples[i].life -= dt;
          if (partRipples[i].life <= 0) partRipples.splice(i, 1);
        }
      });

      function drawGeoPart(ctx, p, elapsed) {
        const b = partBounds(p);
        const isHover = api.pointer.x >= b.x && api.pointer.x <= b.x + b.w &&
                        api.pointer.y >= b.y && api.pointer.y <= b.y + b.h;
        const popS = p.popAnim > 0 ? jellyBounce(1 - p.popAnim) : (isHover ? 1.04 : 1);
        const shakeX = p.wrongAnim > 0 ? Math.sin((elapsed || 0) * 52) * 5 * (p.wrongAnim / 0.42) : 0;

        ctx.save();
        ctx.translate(p.cx + shakeX, p.cy);
        ctx.scale(popS, popS);
        ctx.translate(-p.cx, -p.cy);

        const strokeCol = p.marked ? '#FACC15' : (isHover ? '#0284C7' : '#1E293B');
        const lineW = p.marked ? 5 : (isHover ? 3.8 : 2.8);

        // 柔和底陰影讓積木更立體
        ctx.save();
        ctx.translate(2.5, 3.5);
        ctx.beginPath();
        if (p.type === 'circle') {
          ctx.arc(p.cx, p.cy, posR(p.r), 0, Math.PI * 2);
        } else if (p.type === 'square' || p.type === 'rect') {
          ctx.rect(p.cx - p.w / 2, p.cy - p.h / 2, p.w, p.h);
        } else if (p.type === 'triangle') {
          ctx.moveTo(p.cx, p.cy - p.h / 2);
          ctx.lineTo(p.cx + p.w / 2, p.cy + p.h / 2);
          ctx.lineTo(p.cx - p.w / 2, p.cy + p.h / 2);
          ctx.closePath();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fill();
        ctx.restore();

        // 已標記積木柔光外暈
        if (p.marked) {
          const glowR = p.type === 'circle' ? p.r + 14 : Math.max(p.w, p.h) * 0.65;
          drawSoftGlow(ctx, p.cx, p.cy, glowR, 'rgba(250, 204, 21, 0.36)', 'rgba(250, 204, 21, 0)');
        }

        ctx.beginPath();
        if (p.type === 'circle') {
          ctx.arc(p.cx, p.cy, posR(p.r), 0, Math.PI * 2);
        } else if (p.type === 'square' || p.type === 'rect') {
          ctx.rect(p.cx - p.w / 2, p.cy - p.h / 2, p.w, p.h);
        } else if (p.type === 'triangle') {
          ctx.moveTo(p.cx, p.cy - p.h / 2);
          ctx.lineTo(p.cx + p.w / 2, p.cy + p.h / 2);
          ctx.lineTo(p.cx - p.w / 2, p.cy + p.h / 2);
          ctx.closePath();
        }
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.lineWidth = lineW;
        ctx.strokeStyle = strokeCol;
        ctx.stroke();

        // 積木玩具表面亮漆高光點
        ctx.fillStyle = 'rgba(255,255,255,0.36)';
        if (p.type === 'circle') {
          ctx.beginPath();
          ctx.ellipse(p.cx - p.r * 0.28, p.cy - p.r * 0.28, posR(Math.max(2, p.r * 0.28)), posR(Math.max(1.5, p.r * 0.16)), -0.6, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === 'square' || p.type === 'rect') {
          ctx.fillRect(p.cx - p.w / 2 + 4, p.cy - p.h / 2 + 4, Math.max(4, p.w - 8), Math.min(8, p.h * 0.22));
        } else if (p.type === 'triangle') {
          ctx.beginPath();
          ctx.moveTo(p.cx, p.cy - p.h * 0.36);
          ctx.lineTo(p.cx + p.w * 0.12, p.cy - p.h * 0.04);
          ctx.lineTo(p.cx - p.w * 0.12, p.cy - p.h * 0.04);
          ctx.closePath();
          ctx.fill();
        }

        if (p.marked) {
          api.draw.glossyBall(ctx, p.cx, p.cy, 13, '#16A34A', '#FFFFFF');
          api.draw.text(ctx, String(p.markNo), p.cx, p.cy + 1, 15, '#FFFFFF');
        }
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'wood', elapsed);
        drawAmbientMotes(ctx, elapsed, 10, ['#FFFFFF', '#FEF08A'], -20, 820, 20, 480);

        // 左側立體繪本畫布相框（四角可愛裝訂圓角飾釘）
        api.draw.roundRect(ctx, 32, 32, 446, 450, 24, 'rgba(120,53,15,0.16)');
        api.draw.roundRect(ctx, 32, 26, 446, 450, 24, '#FFFFFF', '#38BDF8', 5);
        api.draw.text(ctx, `🖼️ ${curScene.title}（點圖形蓋章幫忙數）`, 255, 48, 17.5, '#0369A1');

        // 依不同主題加入專屬生動微光動畫（純光效不增加任何干擾計數的幾何圖形！）
        if (curScene.title === '童話積木城堡') {
          ctx.save();
          ctx.translate(105, 108);
          ctx.rotate(elapsed * 0.4);
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 32, Math.sin(a) * 32);
            ctx.lineTo(Math.cos(a) * 40, Math.sin(a) * 40);
            ctx.stroke();
          }
          ctx.restore();
        } else if (curScene.title === '星際大火箭') {
          drawSoftGlow(ctx, 255, 434, 46 + Math.sin(elapsed * 14) * 8, 'rgba(251, 146, 60, 0.45)', 'rgba(251, 146, 60, 0)');
        }

        curScene.parts.forEach(p => drawGeoPart(ctx, p, elapsed));

        // 微笑機器人場景專屬動態細節：天線閃爍星芒燈泡＋眨眼瞳孔＋胸口呼吸微光（不新增圓形物件！）
        if (curScene.title === '微笑機器人') {
          const bulbPulse = 0.45 + 0.55 * Math.abs(Math.sin(elapsed * 4.2));
          drawSoftGlow(ctx, 255, 62, 20 + bulbPulse * 10, 'rgba(250, 204, 21, 0.72)', 'rgba(250, 204, 21, 0)', bulbPulse);
          drawSparkle4(ctx, 255, 62, 7 + bulbPulse * 4, '#FEF08A', elapsed * 3);
          drawSoftGlow(ctx, 255, 268, 32, 'rgba(250, 204, 21, 0.3)', 'rgba(250, 204, 21, 0)', 0.5 + 0.3 * Math.sin(elapsed * 3.5));

          const blink = blinkAmount(elapsed, 0.6, 3.6);
          if (blink > 0.65) {
            ctx.strokeStyle = '#1E293B';
            ctx.lineWidth = 2.6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(229, 142); ctx.lineTo(241, 142);
            ctx.moveTo(269, 142); ctx.lineTo(281, 142);
            ctx.stroke();
          } else {
            ctx.fillStyle = '#1E293B';
            ctx.beginPath();
            ctx.arc(235, 142, 4, 0, Math.PI * 2);
            ctx.arc(275, 142, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(233.6, 140.5, 1.4, 0, Math.PI * 2);
            ctx.arc(273.6, 140.5, 1.4, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
          ctx.beginPath();
          ctx.ellipse(223, 160, 7, 4, 0, 0, Math.PI * 2);
          ctx.ellipse(287, 160, 7, 4, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (curScene.title === '嘟嘟蒸汽火車') {
          // 煙囪柔和飄散蒸汽波紋
          ctx.save();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          const drift = (elapsed * 22) % 30;
          ctx.globalAlpha = Math.sin((drift / 30) * Math.PI) * 0.5;
          ctx.beginPath();
          ctx.moveTo(148, 140 - drift);
          ctx.quadraticCurveTo(160, 128 - drift, 174, 122 - drift);
          ctx.stroke();
          ctx.restore();
        }

        // 幾何色塊點擊波紋高亮層
        partRipples.forEach(rp => {
          const prog = 1 - rp.life / rp.maxLife;
          const rad = posR(lerp(rp.r, rp.maxR, prog));
          ctx.save();
          ctx.globalAlpha = clamp((1 - prog) * 0.85, 0, 1);
          ctx.strokeStyle = rp.col;
          ctx.lineWidth = Math.max(1.5, 5 * (1 - prog));
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 右側目標形狀範例卡（附帶閃爍燈泡與呼吸眨眼小機器人助教）
        const sName = SHAPE_NAMES[targetType];
        api.draw.roundRect(ctx, 505, 58, 268, 206, 24, 'rgba(120,53,15,0.14)');
        api.draw.roundRect(ctx, 505, 52, 268, 206, 24, '#FFFFFF', '#F59E0B', 5);

        // 右上角迷你微笑機器人助教（待機呼吸＋天線燈泡閃爍＋答對歡呼／答錯歪頭）
        ctx.save();
        const botBob = botCheerTimer > 0 ? -Math.abs(Math.sin(elapsed * 12)) * 9 : Math.sin(elapsed * 3.1) * 2.2;
        const botTilt = botWrongTimer > 0 ? Math.sin(elapsed * 24) * 0.14 * (botWrongTimer / 0.85) : 0;
        ctx.translate(740, 78 + botBob);
        ctx.rotate(botTilt);
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, -24); ctx.stroke();
        const ledOn = Math.sin(elapsed * 6.5) > -0.2;
        if (ledOn) {
          drawSoftGlow(ctx, 0, -26, 13, 'rgba(239, 68, 68, 0.72)', 'rgba(239, 68, 68, 0)');
        }
        api.draw.glossyBall(ctx, 0, -26, 5.2, ledOn ? '#EF4444' : '#991B1B', '#FFFFFF');
        api.draw.roundRect(ctx, -18, -16, 36, 30, 9, '#BAE6FD', '#0284C7', 2.5);
        const botMood = botCheerTimer > 0
          ? 'excited'
          : (botWrongTimer > 0 ? 'surprised' : (blinkAmount(elapsed, 0.2, 3.5) > 0.55 ? 'wink' : 'happy'));
        api.draw.cuteFace(ctx, 0, -1, 13, botMood);
        if (botCheerTimer > 0) {
          drawSparkle4(ctx, -22, -18, 7, '#FACC15', elapsed * 5);
          drawSparkle4(ctx, 22, -16, 7, '#F472B6', -elapsed * 5);
        }
        ctx.restore();

        api.draw.text(ctx, '🔍 請找出這種形狀：', 612, 82, 19.5, '#475569');

        const samplePart = targetType === 'circle'
          ? { type: 'circle', cx: 639, cy: 148, r: 34, color: '#F97316', marked: false, popAnim: 0, wrongAnim: 0 }
          : (targetType === 'square'
            ? { type: 'square', cx: 639, cy: 148, w: 66, h: 66, color: '#3B82F6', marked: false, popAnim: 0, wrongAnim: 0 }
            : (targetType === 'rect'
              ? { type: 'rect', cx: 639, cy: 148, w: 108, h: 50, color: '#10B981', marked: false, popAnim: 0, wrongAnim: 0 }
              : { type: 'triangle', cx: 639, cy: 148, w: 78, h: 68, color: '#EF4444', marked: false, popAnim: 0, wrongAnim: 0 }));

        // 範例形狀帶柔和呼吸縮放與眨眼可愛臉
        const sampleScale = 1 + Math.sin(elapsed * 2.8) * 0.03;
        ctx.save();
        ctx.translate(639, 148);
        ctx.scale(sampleScale, sampleScale);
        ctx.translate(-639, -148);
        drawGeoPart(ctx, samplePart, elapsed);
        const sampleMood = botCheerTimer > 0 ? 'excited' : (blinkAmount(elapsed, 1.1, 3.9) > 0.55 ? 'wink' : 'happy');
        api.draw.cuteFace(ctx, 639, 152, 22, sampleMood);
        ctx.restore();
        api.draw.text(ctx, `${sName}（已標記 ${markedTotal} 個）`, 639, 226, 21.5, '#B45309');

        // 右下四顆數字按鈕
        choiceBtns.forEach(btn => {
          const hover = api.pointer.x >= btn.x && api.pointer.x <= btn.x + btn.w &&
                        api.pointer.y >= btn.y && api.pointer.y <= btn.y + btn.h;
          api.draw.pillButton(ctx, btn.x, btn.y, btn.w, btn.h, `${btn.val} 個`, '#0284C7', '#FFFFFF', hover);
        });
      });

      setupRound();
    }
  });

  // ===========================================================================
  // 060 萌寵四宮格數獨
  // ===========================================================================
  registerGame({
    id: 'g060',
    num: 60,
    title: '萌寵四宮格數獨',
    category: 'math',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 5–12歲',
    sourceTag: '兒童數獨經典',
    icon: '🐼',
    bgmTrack: 1,
    rulesText: '每一橫列、每一直行、每個 2×2 彩色方塊裡，都必須有 🐶1、🐱2、🐰3、🐼4 各一隻不重複喔！',
    setup(api) {
      const PETS = [
        null,
        { val: 1, emoji: '🐶', name: '1 號小狗', badge: '#F97316' },
        { val: 2, emoji: '🐱', name: '2 號小貓', badge: '#EC4899' },
        { val: 3, emoji: '🐰', name: '3 號小兔', badge: '#3B82F6' },
        { val: 4, emoji: '🐼', name: '4 號熊貓', badge: '#16A34A' }
      ];

      // 四個 2x2 宮格柔和粉彩底色
      const BOX_BG = ['#E0F2FE', '#FEF9C3', '#DCFCE7', '#F3E8FF'];

      const lv = api.level;
      // 隨關卡提高，挖空數從 3 格平滑增加到 8 格
      const BLANK_TABLE = [3, 4, 4, 5, 5, 6, 6, 7, 8, 8];
      const blanksTarget = BLANK_TABLE[Math.max(0, Math.min(9, lv - 1))];

      const GRID_X = 56;
      const GRID_Y = 58;
      const CELL_SIZE = 96;

      let solution = [];
      let fixed = [];
      let board = [];
      let cellAnim = [];
      let selR = -1;
      let selC = -1;
      let conflictCells = [];
      let conflictFrom = null;
      let conflictTimer = 0;
      let lineWaves = [];
      let cellRipples = [];
      let winWaveTimer = 0;
      let won = false;

      // 驗證 4x4 數獨在 (r, c) 放入 v 是否合法
      function isValidMove(grid, r, c, v) {
        for (let i = 0; i < 4; i++) {
          if (i !== c && grid[r][i] === v) return false;
          if (i !== r && grid[i][c] === v) return false;
        }
        const br = Math.floor(r / 2) * 2;
        const bc = Math.floor(c / 2) * 2;
        for (let dr = 0; dr < 2; dr++) {
          for (let dc = 0; dc < 2; dc++) {
            const nr = br + dr;
            const nc = bc + dc;
            if ((nr !== r || nc !== c) && grid[nr][nc] === v) return false;
          }
        }
        return true;
      }

      // 計算解的數量（確保挖空後唯一解，小朋友絕不卡死）
      function countSudokuSolutions(grid, limit) {
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            if (grid[r][c] === 0) {
              let total = 0;
              for (let v = 1; v <= 4; v++) {
                if (isValidMove(grid, r, c, v)) {
                  grid[r][c] = v;
                  total += countSudokuSolutions(grid, limit);
                  grid[r][c] = 0;
                  if (total >= limit) return total;
                }
              }
              return total;
            }
          }
        }
        return 1;
      }

      function generateSudoku() {
        const perm = shuffle([1, 2, 3, 4]);
        let g = [
          [perm[0], perm[1], perm[2], perm[3]],
          [perm[2], perm[3], perm[0], perm[1]],
          [perm[1], perm[0], perm[3], perm[2]],
          [perm[3], perm[2], perm[1], perm[0]]
        ];

        // 合法宮內列交換與宮間交換
        if (Math.random() < 0.5) [g[0], g[1]] = [g[1], g[0]];
        if (Math.random() < 0.5) [g[2], g[3]] = [g[3], g[2]];
        if (Math.random() < 0.5) {
          [g[0], g[2]] = [g[2], g[0]];
          [g[1], g[3]] = [g[3], g[1]];
        }
        // 轉置以達成行交換變化
        if (Math.random() < 0.5) {
          g = [0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => g[c][r]));
        }

        solution = g.map(row => row.slice());
        board = g.map(row => row.slice());
        fixed = [0, 1, 2, 3].map(() => [true, true, true, true]);
        cellAnim = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);
        lineWaves = [];
        cellRipples = [];
        conflictFrom = null;
        winWaveTimer = 0;

        const coords = shuffle([
          [0, 0], [0, 1], [0, 2], [0, 3],
          [1, 0], [1, 1], [1, 2], [1, 3],
          [2, 0], [2, 1], [2, 2], [2, 3],
          [3, 0], [3, 1], [3, 2], [3, 3]
        ]);

        let dug = 0;
        for (let i = 0; i < coords.length && dug < blanksTarget; i++) {
          const [r, c] = coords[i];
          const backup = board[r][c];
          board[r][c] = 0;
          const copy = board.map(row => row.slice());
          if (countSudokuSolutions(copy, 2) === 1) {
            fixed[r][c] = false;
            dug++;
          } else {
            board[r][c] = backup;
          }
        }

        selectNextBlank();
        updateProgressScore();
        api.setPrompt('點選棋盤空格，再點右邊可愛動物填入，每排與每個 2×2 色塊都不能重複喔！', true);
        syncHotspots();
      }

      function selectNextBlank() {
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            if (!fixed[r][c] && board[r][c] === 0) {
              selR = r;
              selC = c;
              return;
            }
          }
        }
        // 若都填了但有錯，選第一個非固定格
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            if (!fixed[r][c]) {
              selR = r;
              selC = c;
              return;
            }
          }
        }
      }

      function updateProgressScore() {
        let remain = 0;
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            if (board[r][c] === 0) remain++;
          }
        }
        api.setScore(remain === 0 ? '檢查完成' : `還剩 ${remain} 格`, `挖空 ${blanksTarget} 格`);
      }

      function syncHotspots() {
        api.clearHotspots();
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const cx = GRID_X + c * CELL_SIZE;
            const cy = GRID_Y + r * CELL_SIZE;
            const v = board[r][c];
            const desc = fixed[r][c]
              ? `題目固定格：${PETS[v].name}`
              : (v > 0 ? `第 ${r + 1} 列第 ${c + 1} 行：已填 ${PETS[v].name}` : `第 ${r + 1} 列第 ${c + 1} 行：空格`);
            api.addHotspot(
              `cell_${r}_${c}`,
              cx, cy, CELL_SIZE, CELL_SIZE,
              desc,
              () => {
                if (won) return;
                if (!fixed[r][c]) {
                  selR = r;
                  selC = c;
                  api.sfx('click');
                } else {
                  api.speak(`這格是題目固定的 ${PETS[v].name} 喔`);
                }
              },
              false
            );
          }
        }

        // 右側 4 顆萌寵按鈕 + 橡皮擦按鈕
        for (let v = 1; v <= 4; v++) {
          const bx = 482 + ((v - 1) % 2) * 144;
          const by = 152 + Math.floor((v - 1) / 2) * 116;
          api.addHotspot(
            'pet_btn_' + v,
            bx, by, 130, 100,
            `填入 ${PETS[v].name}`,
            () => placePet(v),
            false
          );
        }

        api.addHotspot(
          'erase_btn',
          482, 392, 274, 54,
          '橡皮擦，擦掉選中格子的動物',
          () => eraseCell(),
          false
        );
      }

      function findConflictsFor(r, c, v) {
        const list = [];
        for (let i = 0; i < 4; i++) {
          if (i !== c && board[r][i] === v) list.push({ r, c: i, reason: '同一橫列' });
          if (i !== r && board[i][c] === v) list.push({ r: i, c, reason: '同一直行' });
        }
        const br = Math.floor(r / 2) * 2;
        const bc = Math.floor(c / 2) * 2;
        for (let dr = 0; dr < 2; dr++) {
          for (let dc = 0; dc < 2; dc++) {
            const nr = br + dr;
            const nc = bc + dc;
            if ((nr !== r || nc !== c) && board[nr][nc] === v) {
              list.push({ r: nr, c: nc, reason: '同一個四宮格色塊' });
            }
          }
        }
        return list;
      }

      function checkGroupComplete(r, c) {
        let triggered = false;
        // 檢查橫列集齊 1~4
        const rowSet = new Set(board[r].filter(v => v > 0));
        if (rowSet.size === 4) {
          lineWaves.push({ kind: 'row', idx: r, t: 0 });
          triggered = true;
        }
        // 檢查直行集齊 1~4
        const colSet = new Set([0, 1, 2, 3].map(rr => board[rr][c]).filter(v => v > 0));
        if (colSet.size === 4) {
          lineWaves.push({ kind: 'col', idx: c, t: 0 });
          triggered = true;
        }
        // 檢查 2x2 宮格集齊 1~4
        const br = Math.floor(r / 2) * 2;
        const bc = Math.floor(c / 2) * 2;
        const boxSet = new Set();
        for (let dr = 0; dr < 2; dr++) {
          for (let dc = 0; dc < 2; dc++) {
            const val = board[br + dr][bc + dc];
            if (val > 0) boxSet.add(val);
          }
        }
        if (boxSet.size === 4) {
          lineWaves.push({ kind: 'box', br, bc, t: 0 });
          triggered = true;
        }
        return triggered;
      }

      function placePet(v) {
        if (won || selR < 0 || selC < 0 || fixed[selR][selC]) return;

        const conflicts = findConflictsFor(selR, selC, v);
        if (conflicts.length > 0) {
          conflictCells = conflicts.concat([{ r: selR, c: selC }]);
          conflictFrom = { r: selR, c: selC };
          conflictTimer = 0.92;
          api.sfx('wrong');
          const cx = GRID_X + selC * CELL_SIZE + CELL_SIZE / 2;
          const cy = GRID_Y + selR * CELL_SIZE + CELL_SIZE / 2;
          api.popupText(cx, cy - 25, `${conflicts[0].reason}已經有${PETS[v].emoji}囉！`, '#E11D48');
          api.speak(`哎呀！${conflicts[0].reason}已經有 ${PETS[v].name} 囉，不能重複喔！`);
          return;
        }

        const pr = selR;
        const pc = selC;
        board[pr][pc] = v;
        cellAnim[pr][pc] = 1.0;
        conflictCells = [];
        conflictFrom = null;
        const px = GRID_X + pc * CELL_SIZE + CELL_SIZE / 2;
        const py = GRID_Y + pr * CELL_SIZE + CELL_SIZE / 2;
        cellRipples.push({ x: px, y: py, r: 12, maxR: 58, col: PETS[v].badge, life: 0.42, maxLife: 0.42 });
        api.sfx('pop');
        api.note(60 + v * 3, 0.16, 'triangle');
        api.particles(px, py, [PETS[v].badge, '#FEF08A', '#FFFFFF'], 16);
        api.speak(PETS[v].name, { rate: 1.1 });

        const groupDone = checkGroupComplete(pr, pc);
        if (groupDone) {
          api.setTimeout(() => api.sfx('star'), 120);
        }

        updateProgressScore();
        syncHotspots();

        // 檢查是否全部填滿且完全合法
        let allFilled = true;
        let allValid = true;
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            if (board[r][c] === 0) allFilled = false;
            else if (!isValidMove(board, r, c, board[r][c])) allValid = false;
          }
        }

        if (allFilled && allValid) {
          won = true;
          winWaveTimer = 0.01;
          safeShake(api, 3.2);
          safeFlash(api, '#FEF9C3', 0.22);
          api.sfx('magic');
          api.setTimeout(() => api.sfx('star'), 180);
          api.particles(GRID_X + CELL_SIZE * 2, GRID_Y + CELL_SIZE * 2, ['#F472B6', '#FACC15', '#38BDF8', '#4ADE80'], 42);
          api.setTimeout(() => {
            api.winLevel(3, blanksTarget * 25, '太聰明了！萌寵四宮格數獨完美破關！');
          }, 920);
        } else {
          selectNextBlank();
        }
      }

      function eraseCell() {
        if (won || selR < 0 || selC < 0 || fixed[selR][selC]) return;
        if (board[selR][selC] !== 0) {
          board[selR][selC] = 0;
          api.sfx('bounce');
          api.speak('擦掉囉');
          updateProgressScore();
          syncHotspots();
        }
      }

      api.onKeyDown((key) => {
        if (['1', '2', '3', '4'].includes(key)) {
          placePet(Number(key));
        } else if (key === 'Backspace' || key === 'Delete') {
          eraseCell();
        }
      });

      api.onUpdate((dt) => {
        if (conflictTimer > 0) {
          conflictTimer = Math.max(0, conflictTimer - dt);
          if (conflictTimer <= 0) {
            conflictCells = [];
            conflictFrom = null;
          }
        }
        if (won && winWaveTimer > 0) {
          winWaveTimer += dt;
        }
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            if (cellAnim[r] && cellAnim[r][c] > 0) {
              cellAnim[r][c] = Math.max(0, cellAnim[r][c] - dt * 2.8);
            }
          }
        }
        for (let i = lineWaves.length - 1; i >= 0; i--) {
          lineWaves[i].t += dt * 1.65;
          if (lineWaves[i].t >= 1) lineWaves.splice(i, 1);
        }
        for (let i = cellRipples.length - 1; i >= 0; i--) {
          cellRipples[i].life -= dt;
          if (cellRipples[i].life <= 0) cellRipples.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'meadow', elapsed);
        drawAmbientMotes(ctx, elapsed, 14, ['#FFFFFF', '#FEF08A', '#FBCFE8'], -20, 820, 18, 480);

        // 質感溫潤橡木紋繪本數獨棋盤外框（厚實立體投影＋木紋漸層＋四角銅釘）
        const frameX = GRID_X - 12;
        const frameY = GRID_Y - 12;
        const frameSize = CELL_SIZE * 4 + 24;
        api.draw.roundRect(ctx, frameX, frameY + 8, frameSize, frameSize, 24, 'rgba(69, 26, 3, 0.24)');
        const woodFrame = ctx.createLinearGradient(frameX, frameY, frameX + frameSize, frameY + frameSize);
        woodFrame.addColorStop(0, '#B45309');
        woodFrame.addColorStop(0.5, '#92400E');
        woodFrame.addColorStop(1, '#78350F');
        api.draw.roundRect(ctx, frameX, frameY, frameSize, frameSize, 24, woodFrame, '#FEF3C7', 4);

        // 木框細緻年輪光紋與四顆金銅圓釘
        ctx.save();
        ctx.strokeStyle = 'rgba(254, 243, 199, 0.22)';
        ctx.lineWidth = 2;
        api.draw.roundRect(ctx, frameX + 4, frameY + 4, frameSize - 8, frameSize - 8, 20, null, 'rgba(254, 243, 199, 0.24)', 1.5);
        [[frameX + 8, frameY + 8], [frameX + frameSize - 8, frameY + 8],
         [frameX + 8, frameY + frameSize - 8], [frameX + frameSize - 8, frameY + frameSize - 8]].forEach(([nx, ny]) => {
          api.draw.glossyBall(ctx, nx, ny, 4.2, '#FACC15', '#78350F');
        });
        ctx.restore();

        // 偵測目前懸停哪一隻右側萌寵按鈕，協助溫柔高亮同款萌寵
        let hoveredPetVal = 0;
        for (let v = 1; v <= 4; v++) {
          const bx = 482 + ((v - 1) % 2) * 144;
          const by = 152 + Math.floor((v - 1) / 2) * 116;
          if (api.pointer.x >= bx && api.pointer.x <= bx + 130 && api.pointer.y >= by && api.pointer.y <= by + 100) {
            hoveredPetVal = v;
            break;
          }
        }
        const activeMatchVal = hoveredPetVal || (selR >= 0 && selC >= 0 ? board[selR][selC] : 0);
        const selBox = (selR >= 0 && selC >= 0) ? (Math.floor(selR / 2) * 2 + Math.floor(selC / 2)) : -1;
        const rainbowCols = ['#FB7185', '#FB923C', '#FACC15', '#4ADE80', '#38BDF8', '#A78BFA'];

        // 繪製 16 格與毛絨繪本粉彩宮格
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const x = GRID_X + c * CELL_SIZE;
            const y = GRID_Y + r * CELL_SIZE;
            const boxIdx = Math.floor(r / 2) * 2 + Math.floor(c / 2);

            ctx.fillStyle = BOX_BG[boxIdx];
            ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);

            // 柔和繪本毛絨圓點底紋
            ctx.fillStyle = 'rgba(255,255,255,0.42)';
            ctx.beginPath();
            ctx.arc(x + 18, y + 18, 3.2, 0, Math.PI * 2);
            ctx.arc(x + CELL_SIZE - 18, y + 18, 2.5, 0, Math.PI * 2);
            ctx.arc(x + 18, y + CELL_SIZE - 18, 2.5, 0, Math.PI * 2);
            ctx.fill();

            // 同行／同列／同 2x2 宮格溫柔奶油光導引帶（讓兒童一眼看懂數獨規則）
            if (!won && selR >= 0 && selC >= 0 && (r === selR || c === selC || boxIdx === selBox) && !(r === selR && c === selC)) {
              ctx.fillStyle = 'rgba(254, 249, 195, 0.42)';
              ctx.fillRect(x + 2, y + 2, CELL_SIZE - 4, CELL_SIZE - 4);
            }

            // 非固定待填格畫出柔白立體毛絨墊框
            if (!fixed[r][c]) {
              api.draw.roundRect(ctx, x + 7, y + 7, CELL_SIZE - 14, CELL_SIZE - 14, 15, 'rgba(255,255,255,0.9)', '#CBD5E1', 2);
            }

            // 選中格呼吸金色高亮彈跳光環
            if (!won && r === selR && c === selC) {
              const pulse = 3.5 + Math.sin(elapsed * 7) * 1.4;
              drawSoftGlow(ctx, x + CELL_SIZE / 2, y + CELL_SIZE / 2, 54, 'rgba(250, 204, 21, 0.36)', 'rgba(250, 204, 21, 0)');
              api.draw.roundRect(ctx, x + 5, y + 5, CELL_SIZE - 10, CELL_SIZE - 10, 15, 'rgba(250,204,21,0.24)', '#F59E0B', pulse);
            }

            // 衝突溫柔閃紅光框
            const isConflict = conflictTimer > 0 && conflictCells.some(k => k.r === r && k.c === c);
            if (isConflict) {
              api.draw.roundRect(ctx, x + 4, y + 4, CELL_SIZE - 8, CELL_SIZE - 8, 15, 'rgba(239,68,68,0.24)', '#EF4444', 4.5);
            }

            // 全盤破關彩虹連鎖光波背景高亮
            let winWaveLift = 0;
            if (won && winWaveTimer > 0) {
              const diagDelay = (r + c) * 0.085;
              const localW = winWaveTimer - diagDelay;
              if (localW > 0) {
                const waveCol = rainbowCols[(r + c) % rainbowCols.length];
                const waveAlpha = clamp(Math.sin(Math.min(1, localW * 2.2) * Math.PI) * 0.48 + 0.16, 0, 0.65);
                ctx.save();
                ctx.globalAlpha = waveAlpha;
                api.draw.roundRect(ctx, x + 4, y + 4, CELL_SIZE - 8, CELL_SIZE - 8, 14, waveCol);
                ctx.restore();
                winWaveLift = Math.abs(Math.sin(localW * 9)) * 11 * Math.exp(-localW * 0.9);
              }
            }

            const v = board[r][c];
            if (v > 0) {
              const pet = PETS[v];
              const phase = r * 1.3 + c * 0.9;
              const breathe = Math.sin(elapsed * 2.9 + phase);
              const popS = cellAnim[r][c] > 0 ? jellyBounce(1 - cellAnim[r][c]) : 1;
              const isSamePet = activeMatchVal === v && !won;
              const sameLift = isSamePet ? -Math.abs(Math.sin(elapsed * 6)) * 5 : 0;
              const conflictShake = isConflict ? Math.sin(elapsed * 42) * 4.5 : 0;

              if (isSamePet) {
                drawSoftGlow(ctx, x + CELL_SIZE / 2, y + CELL_SIZE / 2, 42, pet.badge, 'rgba(255,255,255,0)', 0.28);
              }

              const cx = x + CELL_SIZE / 2 + conflictShake;
              const cy = y + CELL_SIZE / 2 - 4 + sameLift - winWaveLift + breathe * 1.4;
              ctx.save();
              ctx.translate(cx, cy);
              ctx.scale(popS * (1 + breathe * 0.025), popS * (1 - breathe * 0.025));
              api.draw.emoji(ctx, pet.emoji, 0, 0, fixed[r][c] ? 52 : 56);
              ctx.restore();

              // 萌寵微眨眼閃光小亮點（點綴生命力）
              if (blinkAmount(elapsed, phase, 4.2) < 0.2 && (isSamePet || won)) {
                drawSparkle4(ctx, x + 22, y + 22, 6, '#FEF08A', elapsed * 3 + phase);
              }

              api.draw.glossyBall(ctx, x + CELL_SIZE - 20, y + CELL_SIZE - 20, 12, pet.badge, '#FFFFFF');
              api.draw.text(ctx, String(v), x + CELL_SIZE - 20, y + CELL_SIZE - 19, 14, '#FFFFFF');
            } else if (r === selR && c === selC) {
              const qBob = Math.sin(elapsed * 5) * 3;
              api.draw.text(ctx, '？', x + CELL_SIZE / 2, y + CELL_SIZE / 2 + qBob, 34, '#F59E0B');
            }
          }
        }

        // 繪製行列或 2x2 宮格完成時的彩虹流光掃波！
        lineWaves.forEach(w => {
          const a = clamp(Math.sin(w.t * Math.PI) * 0.62, 0, 0.7);
          const col = rainbowCols[Math.floor(w.t * rainbowCols.length) % rainbowCols.length];
          ctx.save();
          ctx.globalAlpha = a;
          if (w.kind === 'row') {
            const ry = GRID_Y + w.idx * CELL_SIZE;
            api.draw.roundRect(ctx, GRID_X + 3, ry + 3, CELL_SIZE * 4 - 6, CELL_SIZE - 6, 12, col);
          } else if (w.kind === 'col') {
            const cx = GRID_X + w.idx * CELL_SIZE;
            api.draw.roundRect(ctx, cx + 3, GRID_Y + 3, CELL_SIZE - 6, CELL_SIZE * 4 - 6, 12, col);
          } else if (w.kind === 'box') {
            api.draw.roundRect(ctx, GRID_X + w.bc * CELL_SIZE + 3, GRID_Y + w.br * CELL_SIZE + 3, CELL_SIZE * 2 - 6, CELL_SIZE * 2 - 6, 14, col);
          }
          ctx.restore();
        });

        // 繪製格線（中間十字 2x2 宮格分界加粗暖木色線）
        ctx.save();
        for (let i = 1; i < 4; i++) {
          const isMajor = i === 2;
          ctx.strokeStyle = isMajor ? '#78350F' : 'rgba(120, 53, 15, 0.25)';
          ctx.lineWidth = isMajor ? 5.5 : 2;
          ctx.beginPath();
          ctx.moveTo(GRID_X + i * CELL_SIZE, GRID_Y);
          ctx.lineTo(GRID_X + i * CELL_SIZE, GRID_Y + CELL_SIZE * 4);
          ctx.moveTo(GRID_X, GRID_Y + i * CELL_SIZE);
          ctx.lineTo(GRID_X + CELL_SIZE * 4, GRID_Y + i * CELL_SIZE);
          ctx.stroke();
        }
        ctx.restore();

        // 衝突時溫柔粉紅虛線連線（明確指出是跟哪一格重複！）
        if (conflictTimer > 0 && conflictFrom && conflictCells.length > 1) {
          const fx = GRID_X + conflictFrom.c * CELL_SIZE + CELL_SIZE / 2;
          const fy = GRID_Y + conflictFrom.r * CELL_SIZE + CELL_SIZE / 2;
          ctx.save();
          ctx.globalAlpha = clamp(conflictTimer * 1.4, 0, 0.9);
          ctx.strokeStyle = '#E11D48';
          ctx.lineWidth = 4;
          ctx.setLineDash([8, 6]);
          conflictCells.forEach(cc => {
            if (cc.r === conflictFrom.r && cc.c === conflictFrom.c) return;
            const tx = GRID_X + cc.c * CELL_SIZE + CELL_SIZE / 2;
            const ty = GRID_Y + cc.r * CELL_SIZE + CELL_SIZE / 2;
            ctx.beginPath();
            ctx.moveTo(fx, fy);
            ctx.lineTo(tx, ty);
            ctx.stroke();
          });
          ctx.restore();
        }

        // 落子彩光漣漪
        cellRipples.forEach(rp => {
          const prog = 1 - rp.life / rp.maxLife;
          const rad = posR(lerp(rp.r, rp.maxR, prog));
          ctx.save();
          ctx.globalAlpha = clamp((1 - prog) * 0.78, 0, 1);
          ctx.strokeStyle = rp.col;
          ctx.lineWidth = Math.max(1.5, 4.5 * (1 - prog));
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 右側萌寵選擇面板
        api.draw.roundRect(ctx, 470, 58, 298, 84, 20, 'rgba(15,23,42,0.12)');
        api.draw.roundRect(ctx, 470, 54, 298, 84, 20, 'rgba(255,255,255,0.95)', '#38BDF8', 4);
        api.draw.text(ctx, '🐾 點動物填入選中空格', 619, 82, 20, '#0369A1');
        api.draw.text(ctx, '橫列・直行・同色塊不重複', 619, 112, 16, '#475569');

        for (let v = 1; v <= 4; v++) {
          const pet = PETS[v];
          const bx = 482 + ((v - 1) % 2) * 144;
          const by = 152 + Math.floor((v - 1) / 2) * 116;
          const hover = hoveredPetVal === v;
          const breathe = Math.sin(elapsed * 3.1 + v * 1.4);
          const dy = hover ? -5 : breathe * 1.2;
          if (hover) {
            drawSoftGlow(ctx, bx + 65, by + 50, 74, pet.badge, 'rgba(255,255,255,0)', 0.34);
          }
          api.draw.roundRect(ctx, bx, by + 6, 130, 100, 22, 'rgba(0,0,0,0.16)');
          api.draw.roundRect(ctx, bx, by + dy, 130, 100, 22, '#FFFFFF', pet.badge, hover ? 5 : 4);
          ctx.save();
          ctx.translate(bx + 46, by + dy + 46);
          const petS = hover ? 1.1 : 1;
          ctx.scale(petS * (1 + breathe * 0.03), petS * (1 - breathe * 0.03));
          api.draw.emoji(ctx, pet.emoji, 0, 0, 50);
          ctx.restore();
          api.draw.glossyBall(ctx, bx + 98, by + dy + 42, 18, pet.badge, '#FFFFFF');
          api.draw.text(ctx, String(v), bx + 98, by + dy + 43, 21, '#FFFFFF');
          api.draw.text(ctx, pet.name, bx + 65, by + dy + 84, 16, '#1E293B');
        }

        // 橡皮擦按鈕（支援懸停回饋）
        const eraseHover = api.pointer.x >= 482 && api.pointer.x <= 756 && api.pointer.y >= 392 && api.pointer.y <= 446;
        api.draw.pillButton(ctx, 482, 392, 274, 54, '🧽 擦掉這格重填', '#64748B', '#FFFFFF', eraseHover);
      });

      generateSudoku();
    }
  });
})();
