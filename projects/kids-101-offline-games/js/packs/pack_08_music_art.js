/**
 * 第 8 包：🎵 音樂節奏與創意美感樂園 (Games 071 - 080)
 * 收錄鋼琴落鍵音遊、分區向量塗色、森林交響樂團、像素拼豆、蛋糕甜點店、
 * 夜空煙火節奏、百變派對換裝、螢光萬花筒對稱畫、彩虹八音木琴與 SEL 情緒表情拼貼！
 */
(function () {
  // 經典世界童謠真實 MIDI 曲庫（C4=60, D4=62, E4=64, F4=65, G4=67, A4=69, B4=71, C5=72）
  const NURSERY_SONGS = [
    {
      name: '小星星',
      notes: [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60]
    },
    {
      name: '兩隻老虎',
      notes: [60, 62, 64, 60, 60, 62, 64, 60, 64, 65, 67, 64, 65, 67, 67, 69, 67, 65, 64, 60, 60, 67, 60]
    },
    {
      name: '嗡嗡小蜜蜂',
      notes: [67, 64, 64, 65, 62, 62, 60, 62, 64, 65, 67, 67, 67, 67, 64, 64, 65, 62, 62, 60, 64, 67, 67, 60]
    },
    {
      name: '倫敦鐵橋垮下來',
      notes: [67, 69, 67, 65, 64, 65, 67, 62, 64, 65, 64, 65, 67, 67, 69, 67, 65, 64, 65, 67, 62, 67, 64, 60]
    },
    {
      name: '瑪莉有隻小綿羊',
      notes: [64, 62, 60, 62, 64, 64, 64, 62, 62, 62, 64, 67, 67, 64, 62, 60, 62, 64, 64, 64, 62, 62, 64, 62, 60]
    },
    {
      name: '快樂歡樂頌',
      notes: [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62, 64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 62, 60, 60]
    },
    {
      name: '聖誕鈴聲叮噹響',
      notes: [64, 64, 64, 64, 64, 64, 64, 67, 60, 62, 64, 65, 65, 65, 65, 65, 64, 64, 64, 62, 62, 64, 62, 67]
    },
    {
      name: '快樂划小船',
      notes: [60, 60, 60, 62, 64, 64, 62, 64, 65, 67, 72, 72, 72, 67, 67, 67, 64, 64, 64, 60, 60, 60, 67, 65, 64, 62, 60]
    },
    {
      name: '森林布穀鳥',
      notes: [67, 64, 67, 64, 62, 60, 62, 60, 62, 62, 64, 65, 64, 62, 64, 67, 64, 67, 64, 69, 67, 65, 64, 62, 60]
    },
    {
      name: '王老先生有塊地',
      notes: [67, 67, 67, 62, 64, 64, 62, 71, 71, 69, 69, 67, 62, 67, 67, 67, 62, 64, 64, 62, 71, 71, 69, 69, 67]
    }
  ];

  const SOLFEGE_MAP = {
    60: 'Do',
    62: 'Re',
    64: 'Mi',
    65: 'Fa',
    67: 'Sol',
    69: 'La',
    71: 'Si',
    72: 'Do′'
  };

  // 多邊形內點判定（供向量塗色本精準命中檢測，不受螢幕縮放比影響）
  function pointInPoly(px, py, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i][0], yi = pts[i][1];
      const xj = pts[j][0], yj = pts[j][1];
      const intersect = ((yi > py) !== (yj > py)) &&
        (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 0.0001) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  // ===========================================================================
  // 071 魔法鋼琴塊兒歌版
  // ===========================================================================
  registerGame({
    id: 'g071',
    num: 71,
    title: '魔法鋼琴塊兒歌版',
    category: 'music_art',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: 'iOS 億級爆款',
    icon: '🎹',
    bgmTrack: 2,
    rulesText: '點擊落下的彩色音符琴塊（或按鍵盤 D、F、J、K），彈出動聽的世界童謠吧！',
    setup(api) {
      const lv = api.level;
      const song = NURSERY_SONGS[(lv - 1) % NURSERY_SONGS.length];
      const totalNotes = song.notes.length;
      const LANE_COLORS = ['#FB7185', '#38BDF8', '#34D399', '#A78BFA'];
      const LANE_KEYS = ['D', 'F', 'J', 'K'];
      const boardX = 200;
      const laneW = 112;
      const boardW = laneW * 4;
      const tileH = 92;
      const speed = 135 + lv * 14;
      const spawnInterval = Math.max(0.46, 0.86 - lv * 0.035);

      let spawnIdx = 0;
      let spawnTimer = 0.25;
      let resolvedCount = 0;
      let hitCount = 0;
      let combo = 0;
      let score = 0;
      let finishing = false;
      const tiles = [];
      const laneFlash = [0, 0, 0, 0];
      const hitRings = [];
      const floatNotes = [];
      const eqLevels = new Array(12).fill(0.15);
      let beatPulse = 0;

      api.setScore(`0 分（0/${totalNotes}）`);
      api.setPrompt(`本關曲目：《${song.name}》！點下落下的彩色琴塊彈奏兒歌吧！`, true);

      api.onCleanup(() => {
        if (window.KidsAudio && typeof window.KidsAudio.setIntensity === 'function') {
          window.KidsAudio.setIntensity(0);
        }
      });

      function midiToLane(midi, prevLane) {
        let lane = 0;
        if (midi <= 62) lane = 0;
        else if (midi <= 65) lane = 1;
        else if (midi <= 68) lane = 2;
        else lane = 3;
        if (lane === prevLane) lane = (lane + 1) % 4;
        return lane;
      }

      let lastLane = -1;
      function spawnNextTile() {
        if (spawnIdx >= totalNotes) return;
        const midi = song.notes[spawnIdx];
        const lane = midiToLane(midi, lastLane);
        lastLane = lane;
        tiles.push({
          idx: spawnIdx,
          lane,
          midi,
          label: SOLFEGE_MAP[midi] || '♪',
          x: boardX + lane * laneW + 7,
          y: -tileH - 10,
          w: laneW - 14,
          h: tileH,
          color: LANE_COLORS[lane],
          hit: false,
          fade: 1
        });
        spawnIdx++;
      }

      function checkFinish() {
        if (finishing || resolvedCount < totalNotes) return;
        finishing = true;
        // 彈奏歡慶大三和弦結尾
        [72, 76, 79, 84].forEach((m, i) => {
          api.setTimeout(() => api.note(m, 0.35, 'triangle'), i * 90);
        });
        const stars = hitCount >= totalNotes * 0.75 ? 3 : 2;
        api.setTimeout(() => {
          api.winLevel(stars, Math.max(30, score), `太厲害了！《${song.name}》演奏完成，命中 ${hitCount}/${totalNotes} 顆音符！`);
        }, 550);
      }

      function hitTileObj(t) {
        if (t.hit || finishing) return;
        t.hit = true;
        hitCount++;
        resolvedCount++;
        combo++;
        laneFlash[t.lane] = 0.34;
        beatPulse = 1.0;
        const pts = 10 + Math.min(20, combo * 2);
        score += pts;
        // 升八度讓童謠琴音清脆悅耳
        api.note(t.midi + 12, 0.42, 'triangle');
        const cx = t.x + t.w / 2;
        const cy = Math.min(api.H - 60, Math.max(60, t.y + t.h / 2));
        hitRings.push({ x: cx, y: Math.min(408, cy), r: 14, maxR: 78, color: t.color, life: 0.42, maxLife: 0.42 });
        for (let n = 0; n < 3; n++) {
          floatNotes.push({
            x: cx + (Math.random() - 0.5) * 34,
            y: cy - 10,
            vx: (Math.random() - 0.5) * 58,
            vy: -75 - Math.random() * 55,
            sym: n % 2 === 0 ? '♪' : '♫',
            color: n === 0 ? '#FEF08A' : t.color,
            life: 0.85,
            maxLife: 0.85,
            size: 20 + Math.random() * 8
          });
        }
        for (let b = 0; b < eqLevels.length; b++) {
          const distLane = Math.abs(b / 3 - t.lane);
          eqLevels[b] = Math.min(1, eqLevels[b] + Math.max(0.25, 0.85 - distLane * 0.22));
        }
        if (combo >= 5 && typeof api.flash === 'function') {
          api.flash(t.color, 0.12);
        }
        if (window.KidsAudio && typeof window.KidsAudio.setIntensity === 'function') {
          window.KidsAudio.setIntensity(Math.min(1, combo / 10));
        }
        api.particles(cx, cy, t.color, 18);
        api.popupText(cx, cy - 16, `${t.label} +${pts}`, t.color);
        api.setScore(`${score} 分（${resolvedCount}/${totalNotes}）`);
        checkFinish();
      }

      function triggerLane(lane) {
        if (finishing) return;
        laneFlash[lane] = 0.22;
        // 找該軌道最下方尚未點擊且已進入畫面的琴塊
        let target = null;
        for (let i = 0; i < tiles.length; i++) {
          const t = tiles[i];
          if (!t.hit && t.lane === lane && t.y + t.h >= 20) {
            if (!target || t.y > target.y) target = t;
          }
        }
        if (target) {
          hitTileObj(target);
        } else {
          // 空拍輕敲伴奏音，不扣分
          api.note(60 + lane * 4, 0.12, 'sine');
        }
      }

      api.onPointerDown((px, py) => {
        if (finishing) return;
        // 優先判定是否直接點在某塊音符琴塊上（含寬鬆邊距）
        for (let i = 0; i < tiles.length; i++) {
          const t = tiles[i];
          if (t.hit) continue;
          if (px >= t.x - 10 && px <= t.x + t.w + 10 && py >= t.y - 18 && py <= t.y + t.h + 24) {
            hitTileObj(t);
            return;
          }
        }
        // 若點在軌道範圍內，觸發該軌道最下方琴塊
        if (px >= boardX && px <= boardX + boardW) {
          const lane = Math.min(3, Math.max(0, Math.floor((px - boardX) / laneW)));
          triggerLane(lane);
        }
      });

      api.onKeyDown((key) => {
        const k = String(key).toUpperCase();
        const map = { D: 0, '1': 0, ARROWLEFT: 0, F: 1, '2': 1, ARROWDOWN: 1, J: 2, '3': 2, ARROWUP: 2, K: 3, '4': 3, ARROWRIGHT: 3 };
        if (map[k] !== undefined) {
          triggerLane(map[k]);
        }
      });

      api.onUpdate((dt) => {
        if (spawnIdx < totalNotes) {
          spawnTimer -= dt;
          if (spawnTimer <= 0) {
            spawnNextTile();
            spawnTimer = spawnInterval;
          }
        }

        for (let l = 0; l < 4; l++) {
          if (laneFlash[l] > 0) laneFlash[l] = Math.max(0, laneFlash[l] - dt);
        }
        if (beatPulse > 0) beatPulse = Math.max(0, beatPulse - dt * 2.8);
        for (let b = 0; b < eqLevels.length; b++) {
          eqLevels[b] = Math.max(0.12, eqLevels[b] - dt * 1.9);
        }
        for (let i = hitRings.length - 1; i >= 0; i--) {
          const hr = hitRings[i];
          hr.life -= dt;
          if (hr.life <= 0) hitRings.splice(i, 1);
        }
        for (let i = floatNotes.length - 1; i >= 0; i--) {
          const fn = floatNotes[i];
          fn.x += fn.vx * dt;
          fn.y += fn.vy * dt;
          fn.vy += 35 * dt;
          fn.life -= dt;
          if (fn.life <= 0) floatNotes.splice(i, 1);
        }

        for (let i = tiles.length - 1; i >= 0; i--) {
          const t = tiles[i];
          if (t.hit) {
            t.fade -= dt * 4.5;
            t.y += speed * 0.3 * dt;
            if (t.fade <= 0) tiles.splice(i, 1);
            continue;
          }
          t.y += speed * dt;
          if (t.y > api.H + 12) {
            // 漏掉琴塊：溫和扣 2 分、不斷命，繼續完成歌曲！
            tiles.splice(i, 1);
            resolvedCount++;
            combo = 0;
            if (window.KidsAudio && typeof window.KidsAudio.setIntensity === 'function') {
              window.KidsAudio.setIntensity(0);
            }
            score = Math.max(0, score - 2);
            api.popupText(t.x + t.w / 2, api.H - 55, '漏掉囉 -2', '#94A3B8');
            api.setScore(`${score} 分（${resolvedCount}/${totalNotes}）`);
            checkFinish();
          }
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'space', elapsed);

        // 演唱會舞台掃射聚光燈（三道電影級立體光束隨節奏柔順擺動）
        ctx.save();
        const spotConfigs = [
          { ox: 80, sway: Math.sin(elapsed * 0.9) * 140, tx: 290, col: 'rgba(244, 114, 182, 0.16)' },
          { ox: 424, sway: Math.sin(elapsed * 1.15 + 1.4) * 130, tx: 424, col: 'rgba(56, 189, 248, 0.15)' },
          { ox: 740, sway: Math.cos(elapsed * 0.85) * 140, tx: 540, col: 'rgba(167, 139, 250, 0.16)' }
        ];
        spotConfigs.forEach(sp => {
          const endX = sp.tx + sp.sway;
          const sg = ctx.createLinearGradient(sp.ox, 0, endX, api.H);
          sg.addColorStop(0, sp.col);
          sg.addColorStop(0.75, 'rgba(255, 255, 255, 0.04)');
          sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.moveTo(sp.ox - 16, 0);
          ctx.lineTo(sp.ox + 16, 0);
          ctx.lineTo(endX + 105, api.H);
          ctx.lineTo(endX - 105, api.H);
          ctx.closePath();
          ctx.fill();
        });

        // 頂部舞台燈架微光與聲波節奏律動光暈
        const stagePulseR = Math.max(10, 125 + beatPulse * 48 + Math.sin(elapsed * 3.5) * 10);
        const stageAura = ctx.createRadialGradient(424, 412, 12, 424, 412, stagePulseR * 1.6);
        stageAura.addColorStop(0, `rgba(250, 204, 21, ${(0.18 + beatPulse * 0.22).toFixed(2)})`);
        stageAura.addColorStop(0.55, `rgba(168, 85, 247, ${(0.1 + beatPulse * 0.12).toFixed(2)})`);
        stageAura.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = stageAura;
        ctx.fillRect(120, 180, 608, 320);
        ctx.restore();

        // 左側曲目資訊看板
        api.draw.roundRect(ctx, 18, 22, 166, 250, 22, 'rgba(255,255,255,0.92)', '#A78BFA', 4);
        api.draw.emoji(ctx, '🎹', 101, 68, 46);
        api.draw.text(ctx, song.name, 101, 118, 20, '#1E293B');
        api.draw.text(ctx, `進度 ${resolvedCount}/${totalNotes}`, 101, 152, 17, '#475569');
        // 進度條
        api.draw.roundRect(ctx, 36, 172, 130, 16, 8, '#E2E8F0');
        const progW = Math.max(0, Math.min(130, (resolvedCount / totalNotes) * 130));
        if (progW > 2) api.draw.roundRect(ctx, 36, 172, progW, 16, 8, '#EC4899');
        if (combo >= 2) {
          api.draw.text(ctx, `🔥 ${combo} 連擊！`, 101, 214, 20, '#EA580C');
        } else {
          api.draw.text(ctx, '點彩色琴塊彈奏', 101, 214, 16, '#64748B');
        }
        api.draw.text(ctx, '鍵盤 D F J K 可彈', 101, 246, 14, '#64748B');

        // 左下小型音樂聲波頻譜視覺條（跟著彈奏即時躍動）
        api.draw.roundRect(ctx, 18, 286, 166, 92, 18, 'rgba(15, 23, 42, 0.72)', 'rgba(167, 139, 250, 0.55)', 2);
        for (let b = 0; b < 12; b++) {
          const amp = Math.max(0.12, eqLevels[b] + Math.sin(elapsed * 6 + b * 0.7) * 0.08);
          const bh = Math.max(6, Math.min(58, amp * 58));
          const bx = 30 + b * 12;
          const by = 364 - bh;
          api.draw.roundRect(ctx, bx, by, 8, bh, 4, LANE_COLORS[b % 4]);
        }
        api.draw.text(ctx, '🎵 聲波律動', 101, 302, 13, '#E2E8F0');

        // 右側音符小精靈應援區（加入聲波跳動視覺光環！）
        api.draw.roundRect(ctx, 666, 120, 116, 210, 22, 'rgba(255,255,255,0.16)', 'rgba(255,255,255,0.35)', 2);
        const fx = 724;
        const fy = 186 + Math.sin(elapsed * 4) * 9;
        ctx.save();
        const fairyRingR = Math.max(12, 34 + beatPulse * 18 + Math.sin(elapsed * 5) * 3);
        ctx.strokeStyle = `rgba(253, 224, 71, ${(0.28 + beatPulse * 0.45).toFixed(2)})`;
        ctx.lineWidth = 2.5 + beatPulse * 2;
        ctx.beginPath();
        ctx.arc(fx, fy, fairyRingR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(56, 189, 248, ${(0.22 + beatPulse * 0.35).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(fx, fy, fairyRingR + 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.translate(fx, fy);
        const wingFlap = 0.88 + Math.sin(elapsed * 10) * 0.12;
        ctx.save();
        ctx.scale(wingFlap, 1);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(-20, -4, 18, 12, -0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(20, -4, 18, 12, 0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(244, 114, 182, 0.65)';
        ctx.beginPath(); ctx.ellipse(-16, 10, 13, 9, 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(16, 10, 13, 9, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        // 小精靈裙擺與圓臉
        ctx.fillStyle = '#EC4899';
        ctx.beginPath(); ctx.moveTo(-14, 26); ctx.lineTo(14, 26); ctx.lineTo(6, 6); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
        api.draw.glossyBall(ctx, 0, -6, 16, '#FEF3C7', '#F59E0B');
        api.draw.cuteFace(ctx, 0, -5, 14, 'happy');
        api.draw.star(ctx, 0, -24, 8, 3.8, 5, '#FDE047', '#FFFFFF');
        ctx.restore();
        api.draw.emoji(ctx, '🎵', 704, 258 + Math.cos(elapsed * 5) * 6, 30);
        api.draw.emoji(ctx, '🎶', 748, 284 + Math.sin(elapsed * 5) * 6, 28);

        // 中央四軌道琴台（霓虹發光外框與漸層鍵道光束）
        api.draw.roundRect(ctx, boardX - 8, 0, boardW + 16, api.H, 0, 'rgba(15, 23, 42, 0.84)', 'rgba(167, 139, 250, 0.55)', 3);
        for (let l = 0; l < 4; l++) {
          const lx = boardX + l * laneW;
          if (laneFlash[l] > 0) {
            ctx.save();
            const fAlpha = Math.min(0.75, laneFlash[l] * 2.1);
            const beamG = ctx.createLinearGradient(lx, 420, lx, 0);
            beamG.addColorStop(0, LANE_COLORS[l]);
            beamG.addColorStop(0.55, LANE_COLORS[l]);
            beamG.addColorStop(1, 'rgba(15, 23, 42, 0)');
            ctx.globalAlpha = fAlpha;
            ctx.fillStyle = beamG;
            ctx.fillRect(lx + 1, 0, laneW - 2, 420);
            ctx.restore();
          }
          ctx.strokeStyle = 'rgba(255,255,255,0.18)';
          ctx.lineWidth = 2;
          ctx.strokeRect(lx, 0, laneW, api.H);
        }

        // 發光雙層判定線與軌道節奏鑽石光點
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.32)';
        ctx.lineWidth = 10 + beatPulse * 4;
        ctx.beginPath();
        ctx.moveTo(boardX, 408);
        ctx.lineTo(boardX + boardW, 408);
        ctx.stroke();

        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(boardX, 408);
        ctx.lineTo(boardX + boardW, 408);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let l = 0; l < 4; l++) {
          const dcx = boardX + (l + 0.5) * laneW;
          const dr = 5 + (laneFlash[l] > 0 ? 4 : 0);
          api.draw.star(ctx, dcx, 408, dr, dr * 0.45, 4, LANE_COLORS[l], '#FFFFFF');
        }
        ctx.restore();

        // 命中擴散聲波光環
        hitRings.forEach(hr => {
          const p = 1 - hr.life / (hr.maxLife || 0.42);
          const curR = Math.max(1, hr.r + (hr.maxR - hr.r) * p);
          const alpha = Math.max(0, 1 - p);
          ctx.save();
          ctx.globalAlpha = alpha * 0.85;
          ctx.strokeStyle = hr.color;
          ctx.lineWidth = Math.max(1.5, 6 * alpha);
          ctx.beginPath();
          ctx.arc(hr.x, hr.y, curR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(1, 2.5 * alpha);
          ctx.beginPath();
          ctx.arc(hr.x, hr.y, Math.max(1, curR * 0.72), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 落下中的彩色音符琴塊（升級閃亮音符浮水印與四角星芒圖騰！）
        tiles.forEach(t => {
          ctx.save();
          ctx.globalAlpha = Math.max(0, t.fade);
          api.draw.roundRect(ctx, t.x, t.y + 5, t.w, t.h, 18, 'rgba(0,0,0,0.28)');
          api.draw.roundRect(ctx, t.x, t.y, t.w, t.h, 18, t.color, '#FFFFFF', 3);

          // 底部立體琴鍵厚邊與果凍高光
          ctx.save();
          ctx.globalAlpha = Math.max(0, t.fade * 0.22);
          api.draw.roundRect(ctx, t.x + 6, t.y + t.h - 18, t.w - 12, 12, 6, '#0F172A');
          ctx.globalAlpha = Math.max(0, t.fade * 0.36);
          api.draw.roundRect(ctx, t.x + 8, t.y + 6, t.w - 16, 24, 10, '#FFFFFF');

          // 半透明雙八分音符背景圖騰
          ctx.globalAlpha = Math.max(0, t.fade * 0.24);
          ctx.strokeStyle = '#FFFFFF';
          ctx.fillStyle = '#FFFFFF';
          ctx.lineWidth = 3;
          const ncx = t.x + t.w - 22;
          const ncy = t.y + 26;
          ctx.beginPath();
          ctx.arc(ncx - 7, ncy + 8, 4.5, 0, Math.PI * 2);
          ctx.arc(ncx + 6, ncy + 6, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(ncx - 3, ncy + 8); ctx.lineTo(ncx - 3, ncy - 6);
          ctx.lineTo(ncx + 10, ncy - 8); ctx.lineTo(ncx + 10, ncy + 6);
          ctx.stroke();
          ctx.restore();

          // 閃亮四角星芒圖騰點綴
          api.draw.star(ctx, t.x + 17, t.y + 18, 7, 2.8, 4, '#FEF9C3');
          api.draw.star(ctx, t.x + t.w - 16, t.y + t.h - 17, 6, 2.4, 4, '#FFFFFF');

          // 中央立體音符徽章與唱名
          api.draw.text(ctx, `♪ ${t.label}`, t.x + t.w / 2, t.y + t.h / 2 + 3, 24, '#FFFFFF', 'center', 'rgba(0,0,0,0.38)', 4);
          ctx.restore();
        });

        // 擊中飛散的發光立體音符
        floatNotes.forEach(fn => {
          const alpha = Math.max(0, fn.life / (fn.maxLife || 0.85));
          ctx.save();
          ctx.globalAlpha = alpha;
          api.draw.text(ctx, fn.sym, fn.x, fn.y, fn.size, fn.color, 'center', '#FFFFFF', 3);
          ctx.restore();
        });

        // 底部鋼琴琴鍵座（含黑鍵裝飾細節與按下霓虹光暈）
        for (let l = 0; l < 4; l++) {
          const lx = boardX + l * laneW + 5;
          const pressed = laneFlash[l] > 0;
          if (pressed) {
            ctx.save();
            ctx.shadowColor = LANE_COLORS[l];
            ctx.shadowBlur = 16;
            api.draw.roundRect(ctx, lx, 424, laneW - 10, 68, 14, LANE_COLORS[l], '#FFFFFF', 3.5);
            ctx.restore();
          } else {
            api.draw.roundRect(
              ctx,
              lx,
              420,
              laneW - 10,
              68,
              14,
              'rgba(255,255,255,0.95)',
              LANE_COLORS[l],
              3
            );
          }
          if (l < 3) {
            api.draw.roundRect(ctx, boardX + (l + 1) * laneW - 10, 418, 20, 34, 6, '#1E293B', '#475569', 1.5);
          }
          api.draw.text(ctx, LANE_KEYS[l], lx + (laneW - 10) / 2, 462, 21, pressed ? '#FFFFFF' : '#334155');
        }
      });
    }
  });

  // ===========================================================================
  // 072 彩虹魔法塗色本
  // ===========================================================================
  registerGame({
    id: 'g072',
    num: 72,
    title: '彩虹魔法塗色本',
    category: 'music_art',
    ages: ['3-6', '7-8', '9-10'],
    ageLabel: '幼稚園～中年級',
    sourceTag: 'Disney Coloring 風',
    icon: '🖍️',
    bgmTrack: 0,
    rulesText: '先點下方彩色蠟筆，再點圖畫裡的白色區塊上色，全部塗滿後按下「✨ 完成作品」！',
    setup(api) {
      const CRAYONS = [
        { name: '鮮紅色', hex: '#EF4444', midi: 60 },
        { name: '活力橘', hex: '#F97316', midi: 62 },
        { name: '太陽黃', hex: '#FACC15', midi: 64 },
        { name: '草地綠', hex: '#22C55E', midi: 65 },
        { name: '天空藍', hex: '#38BDF8', midi: 67 },
        { name: '夢幻紫', hex: '#A855F7', midi: 69 },
        { name: '甜心粉', hex: '#EC4899', midi: 71 },
        { name: '可可棕', hex: '#92400E', midi: 72 }
      ];

      // 10 幅精緻分區向量畫（每幅由 8 個獨立可點擊著色區塊組成）
      const PAGES = [
        {
          title: '溫馨小房子',
          parts: [
            { name: '微笑太陽', type: 'circle', cx: 112, cy: 82, r: 34 },
            { name: '小樹幹', type: 'rect', x: 468, y: 248, w: 28, h: 98, r: 6 },
            { name: '茂密樹冠', type: 'circle', cx: 482, cy: 205, r: 52 },
            { name: '小煙囪', type: 'rect', x: 356, y: 78, w: 36, h: 72, r: 6 },
            { name: '房子外牆', type: 'rect', x: 175, y: 185, w: 240, h: 162, r: 10 },
            { name: '斜斜屋頂', type: 'poly', pts: [[150, 190], [295, 72], [440, 190]] },
            { name: '迎賓大門', type: 'rect', x: 270, y: 252, w: 50, h: 95, r: 12 },
            { name: '明亮窗戶', type: 'rect', x: 202, y: 215, w: 48, h: 48, r: 8 }
          ]
        },
        {
          title: '乘風大帆船',
          parts: [
            { name: '海上太陽', type: 'circle', cx: 492, cy: 80, r: 32 },
            { name: '左邊海浪', type: 'ellipse', cx: 195, cy: 346, rx: 110, ry: 24 },
            { name: '右邊海浪', type: 'ellipse', cx: 415, cy: 346, rx: 110, ry: 24 },
            { name: '堅固船身', type: 'poly', pts: [[145, 265], [465, 265], [415, 338], [195, 338]] },
            { name: '大大主帆', type: 'poly', pts: [[298, 84], [298, 252], [172, 252]] },
            { name: '迎風前帆', type: 'poly', pts: [[312, 114], [435, 252], [312, 252]] },
            { name: '船頂小旗', type: 'poly', pts: [[298, 50], [356, 67], [298, 84]] },
            { name: '船艙圓窗', type: 'circle', cx: 305, cy: 300, r: 20 }
          ]
        },
        {
          title: '星際小火箭',
          parts: [
            { name: '遠方星球', type: 'circle', cx: 126, cy: 105, r: 34 },
            { name: '閃亮大星', type: 'poly', pts: [[485, 58], [495, 82], [520, 84], [500, 100], [506, 125], [485, 111], [464, 125], [470, 100], [450, 84], [475, 82]] },
            { name: '左推進翼', type: 'poly', pts: [[242, 240], [180, 322], [244, 308]] },
            { name: '右推進翼', type: 'poly', pts: [[368, 240], [430, 322], [366, 308]] },
            { name: '噴射尾焰', type: 'poly', pts: [[266, 312], [305, 376], [344, 312]] },
            { name: '火箭機身', type: 'rect', x: 240, y: 136, w: 130, h: 178, r: 22 },
            { name: '尖尖鼻錐', type: 'poly', pts: [[240, 142], [305, 48], [370, 142]] },
            { name: '太空舷窗', type: 'circle', cx: 305, cy: 212, r: 32 }
          ]
        },
        {
          title: '花園彩蝴蝶',
          parts: [
            { name: '左上大翅', type: 'ellipse', cx: 215, cy: 154, rx: 86, ry: 66 },
            { name: '右上大翅', type: 'ellipse', cx: 395, cy: 154, rx: 86, ry: 66 },
            { name: '左下小翅', type: 'ellipse', cx: 230, cy: 268, rx: 68, ry: 52 },
            { name: '右下小翅', type: 'ellipse', cx: 380, cy: 268, rx: 68, ry: 52 },
            { name: '左翅圓斑', type: 'circle', cx: 205, cy: 150, r: 28 },
            { name: '右翅圓斑', type: 'circle', cx: 405, cy: 150, r: 28 },
            { name: '蝴蝶身體', type: 'rect', x: 287, y: 112, w: 36, h: 192, r: 18 },
            { name: '蝴蝶圓頭', type: 'circle', cx: 305, cy: 92, r: 24 }
          ]
        },
        {
          title: '冬日小雪人',
          parts: [
            { name: '雪人大肚子', type: 'circle', cx: 305, cy: 286, r: 76 },
            { name: '雪人圓圓頭', type: 'circle', cx: 305, cy: 166, r: 54 },
            { name: '保暖圍巾', type: 'rect', x: 245, y: 204, w: 120, h: 28, r: 12 },
            { name: '高禮帽頂', type: 'rect', x: 265, y: 60, w: 80, h: 54, r: 8 },
            { name: '禮帽帽簷', type: 'rect', x: 238, y: 106, w: 134, h: 18, r: 8 },
            { name: '紅蘿蔔鼻', type: 'poly', pts: [[305, 158], [362, 170], [305, 180]] },
            { name: '上方鈕扣', type: 'circle', cx: 305, cy: 260, r: 15 },
            { name: '下方鈕扣', type: 'circle', cx: 305, cy: 308, r: 15 }
          ]
        },
        {
          title: '甜蜜冰淇淋車',
          parts: [
            { name: '招牌甜筒餅', type: 'poly', pts: [[250, 78], [286, 136], [322, 78]] },
            { name: '招牌冰淇淋', type: 'circle', cx: 286, cy: 64, r: 28 },
            { name: '車身下半部', type: 'rect', x: 135, y: 235, w: 340, h: 92, r: 16 },
            { name: '車身上半部', type: 'rect', x: 155, y: 140, w: 300, h: 102, r: 16 },
            { name: '遮陽雨棚', type: 'rect', x: 150, y: 132, w: 195, h: 34, r: 12 },
            { name: '駕駛車窗', type: 'rect', x: 365, y: 158, w: 76, h: 62, r: 10 },
            { name: '前大車輪', type: 'circle', cx: 395, cy: 332, r: 34 },
            { name: '後大車輪', type: 'circle', cx: 215, cy: 332, r: 34 }
          ]
        },
        {
          title: '童話大城堡',
          parts: [
            { name: '左邊衛塔', type: 'rect', x: 135, y: 166, w: 78, h: 182, r: 6 },
            { name: '右邊衛塔', type: 'rect', x: 397, y: 166, w: 78, h: 182, r: 6 },
            { name: '中央主城牆', type: 'rect', x: 205, y: 200, w: 200, h: 148, r: 6 },
            { name: '皇家高塔樓', type: 'rect', x: 262, y: 116, w: 86, h: 92, r: 6 },
            { name: '左尖塔頂', type: 'poly', pts: [[125, 168], [174, 92], [223, 168]] },
            { name: '右尖塔頂', type: 'poly', pts: [[387, 168], [436, 92], [485, 168]] },
            { name: '中央大尖頂', type: 'poly', pts: [[250, 118], [305, 48], [360, 118]] },
            { name: '拱形大城門', type: 'rect', x: 272, y: 260, w: 66, h: 88, r: 28 }
          ]
        },
        {
          title: '酷炫機器人',
          parts: [
            { name: '天線圓球', type: 'circle', cx: 305, cy: 56, r: 20 },
            { name: '左機械手', type: 'rect', x: 150, y: 188, w: 52, h: 110, r: 18 },
            { name: '右機械手', type: 'rect', x: 408, y: 188, w: 52, h: 110, r: 18 },
            { name: '機器人頭盔', type: 'rect', x: 230, y: 88, w: 150, h: 86, r: 20 },
            { name: '電子護目鏡', type: 'rect', x: 252, y: 108, w: 106, h: 38, r: 14 },
            { name: '機器人胸甲', type: 'rect', x: 208, y: 180, w: 194, h: 132, r: 20 },
            { name: '核心能量球', type: 'circle', cx: 305, cy: 245, r: 32 },
            { name: '推進底座', type: 'rect', x: 225, y: 316, w: 160, h: 50, r: 22 }
          ]
        },
        {
          title: '嘟嘟小汽車',
          parts: [
            { name: '溫暖太陽', type: 'circle', cx: 120, cy: 82, r: 32 },
            { name: '蓬鬆白雲', type: 'ellipse', cx: 465, cy: 85, rx: 58, ry: 28 },
            { name: '流線車頂', type: 'poly', pts: [[205, 162], [385, 162], [430, 235], [165, 235]] },
            { name: '帥氣車身', type: 'rect', x: 120, y: 230, w: 370, h: 95, r: 28 },
            { name: '後座車窗', type: 'poly', pts: [[215, 174], [292, 174], [292, 228], [182, 228]] },
            { name: '前座車窗', type: 'poly', pts: [[306, 174], [376, 174], [412, 228], [306, 228]] },
            { name: '後輪胎框', type: 'circle', cx: 210, cy: 328, r: 38 },
            { name: '前輪胎框', type: 'circle', cx: 400, cy: 328, r: 38 }
          ]
        },
        {
          title: '夢幻熱氣球',
          parts: [
            { name: '左邊雲朵', type: 'ellipse', cx: 128, cy: 120, rx: 50, ry: 25 },
            { name: '右邊雲朵', type: 'ellipse', cx: 485, cy: 155, rx: 50, ry: 25 },
            { name: '氣球外側瓣', type: 'circle', cx: 305, cy: 164, r: 110 },
            { name: '氣球中層瓣', type: 'ellipse', cx: 305, cy: 164, rx: 68, ry: 110 },
            { name: '氣球中心瓣', type: 'ellipse', cx: 305, cy: 164, rx: 28, ry: 110 },
            { name: '彩色裝飾帶', type: 'rect', x: 196, y: 150, w: 218, h: 28, r: 12 },
            { name: '藤編吊籃', type: 'rect', x: 265, y: 312, w: 80, h: 60, r: 12 },
            { name: '配重小沙包', type: 'circle', cx: 348, cy: 342, r: 18 }
          ]
        }
      ];

      const page = PAGES[(api.level - 1) % PAGES.length];
      const fills = new Array(page.parts.length).fill(null);
      let activeCrayon = CRAYONS[0];
      let finished = false;
      let uncoloredFlash = 0; // 未塗完點擊完成時的閃爍提示計時器
      const paintSplashes = []; // 上色水彩暈染波紋與星塵光效

      function countColored() {
        return fills.filter(Boolean).length;
      }

      function hitPart(p, px, py) {
        if (p.type === 'circle') {
          return Math.hypot(px - p.cx, py - p.cy) <= p.r + 4;
        }
        if (p.type === 'ellipse') {
          const nx = (px - p.cx) / (p.rx + 4);
          const ny = (py - p.cy) / (p.ry + 4);
          return nx * nx + ny * ny <= 1;
        }
        if (p.type === 'rect') {
          return px >= p.x - 3 && px <= p.x + p.w + 3 && py >= p.y - 3 && py <= p.y + p.h + 3;
        }
        if (p.type === 'poly') {
          return pointInPoly(px, py, p.pts);
        }
        return false;
      }

      function partCenter(p) {
        if (p.type === 'circle' || p.type === 'ellipse') return { x: p.cx, y: p.cy };
        if (p.type === 'rect') return { x: p.x + p.w / 2, y: p.y + p.h / 2 };
        const sx = p.pts.reduce((s, v) => s + v[0], 0) / p.pts.length;
        const sy = p.pts.reduce((s, v) => s + v[1], 0) / p.pts.length;
        return { x: sx, y: sy };
      }

      function drawPartShape(ctx, p, fillHex, flashHighlight, elapsed) {
        const isFlashing = flashHighlight && !fillHex;
        const pulse = isFlashing ? 0.5 + 0.5 * Math.sin(elapsed * 15) : 0;
        const fill = fillHex || (isFlashing ? `rgba(254, 240, 138, ${(0.35 + pulse * 0.5).toFixed(2)})` : '#FFFDF7');
        const strokeCol = isFlashing ? (pulse > 0.5 ? '#EA580C' : '#F59E0B') : '#1E293B';
        const lineW = isFlashing ? 5 : 3.5;

        if (p.type === 'rect') {
          api.draw.roundRect(ctx, p.x, p.y, p.w, p.h, p.r || 10, fill, strokeCol, lineW);
          return;
        }
        ctx.save();
        ctx.beginPath();
        if (p.type === 'circle') {
          ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
        } else if (p.type === 'ellipse') {
          ctx.ellipse(p.cx, p.cy, p.rx, p.ry, 0, 0, Math.PI * 2);
        } else if (p.type === 'poly') {
          p.pts.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt[0], pt[1]);
            else ctx.lineTo(pt[0], pt[1]);
          });
          ctx.closePath();
        }
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = lineW;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = strokeCol;
        ctx.stroke();
        ctx.restore();
      }

      // 繪製小愛心輔助（供童書煙囪炊煙、觸角與排氣泡泡使用）
      function drawMiniHeart(ctx, hx, hy, r, fillCol, strokeCol) {
        ctx.save();
        ctx.translate(hx, hy);
        ctx.beginPath();
        ctx.moveTo(0, r * 0.65);
        ctx.bezierCurveTo(-r * 1.1, -r * 0.1, -r * 0.55, -r * 0.95, 0, -r * 0.3);
        ctx.bezierCurveTo(r * 0.55, -r * 0.95, r * 1.1, -r * 0.1, 0, r * 0.65);
        if (fillCol) { ctx.fillStyle = fillCol; ctx.fill(); }
        if (strokeCol) { ctx.strokeStyle = strokeCol; ctx.lineWidth = 2; ctx.stroke(); }
        ctx.restore();
      }

      // 童書插畫底層裝飾線稿（畫在可上色區塊下方）
      function drawStorybookUnder(ctx, title) {
        ctx.save();
        ctx.strokeStyle = '#1E293B';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 3.2;

        if (title === '溫馨小房子') {
          // 太陽溫暖放射光芒
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            ctx.beginPath();
            ctx.moveTo(112 + Math.cos(a) * 40, 82 + Math.sin(a) * 40);
            ctx.lineTo(112 + Math.cos(a) * 50, 82 + Math.sin(a) * 50);
            ctx.stroke();
          }
          // 煙囪上方飄出的兩朵溫馨愛心炊煙
          drawMiniHeart(ctx, 378, 56, 11, '#FFE4E6', '#1E293B');
          drawMiniHeart(ctx, 398, 36, 8, '#FCE7F3', '#1E293B');
          // 庭院柔和草地弧線與小花朵
          ctx.beginPath(); ctx.moveTo(64, 347); ctx.lineTo(542, 347); ctx.stroke();
          [[98, 340], [136, 342], [522, 340]].forEach(([fx, fy]) => {
            ctx.fillStyle = '#FACC15';
            ctx.beginPath(); ctx.arc(fx, fy - 6, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          });
        } else if (title === '乘風大帆船') {
          // 太陽放射光芒與遠處飛翔海鷗
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            ctx.beginPath();
            ctx.moveTo(492 + Math.cos(a) * 38, 80 + Math.sin(a) * 38);
            ctx.lineTo(492 + Math.cos(a) * 47, 80 + Math.sin(a) * 47);
            ctx.stroke();
          }
          [[108, 84, 12], [142, 68, 9]].forEach(([gx, gy, gr]) => {
            ctx.beginPath();
            ctx.arc(gx - gr, gy, gr, Math.PI * 1.15, Math.PI * 1.9);
            ctx.arc(gx + gr, gy, gr, Math.PI * 1.1, Math.PI * 1.85);
            ctx.stroke();
          });
          // 船桅杆
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(305, 48); ctx.lineTo(305, 266); ctx.stroke();
        } else if (title === '星際小火箭') {
          // 遠方星球星環後段與太空閃爍十字星
          ctx.beginPath();
          ctx.ellipse(126, 105, 52, 15, -0.35, 0, Math.PI * 2);
          ctx.stroke();
          [[195, 62, 7], [102, 225, 8], [492, 215, 7]].forEach(([sx, sy, sr]) => {
            api.draw.star(ctx, sx, sy, sr, sr * 0.4, 4, '#FEF08A', '#1E293B');
          });
        } else if (title === '花園彩蝴蝶') {
          // 彎曲捲捲雙觸角與愛心尖端
          ctx.beginPath();
          ctx.moveTo(295, 72); ctx.quadraticCurveTo(272, 38, 254, 48);
          ctx.moveTo(315, 72); ctx.quadraticCurveTo(338, 38, 356, 48);
          ctx.stroke();
          drawMiniHeart(ctx, 252, 48, 7, '#FBCFE8', '#1E293B');
          drawMiniHeart(ctx, 358, 48, 7, '#FBCFE8', '#1E293B');
        } else if (title === '冬日小雪人') {
          // 開心揮舞的樹枝小手與空中雪花結晶
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(234, 268); ctx.lineTo(176, 228);
          ctx.moveTo(192, 239); ctx.lineTo(182, 216);
          ctx.moveTo(376, 268); ctx.lineTo(434, 228);
          ctx.moveTo(418, 239); ctx.lineTo(428, 216);
          ctx.stroke();
          ctx.lineWidth = 2.2;
          [[115, 96], [478, 92], [128, 312], [486, 306]].forEach(([sx, sy]) => {
            for (let k = 0; k < 3; k++) {
              const a = (k * Math.PI) / 3;
              ctx.beginPath();
              ctx.moveTo(sx - Math.cos(a) * 9, sy - Math.sin(a) * 9);
              ctx.lineTo(sx + Math.cos(a) * 9, sy + Math.sin(a) * 9);
              ctx.stroke();
            }
          });
        } else if (title === '甜蜜冰淇淋車') {
          // 冰淇淋頂端小櫻桃梗與地面道路線
          ctx.beginPath(); ctx.moveTo(68, 366); ctx.lineTo(540, 366); ctx.stroke();
        } else if (title === '童話大城堡') {
          // 三座尖塔頂端迎風飄揚的皇家小旗幟！
          [[174, 92, '#FB7185'], [305, 48, '#FACC15'], [436, 92, '#38BDF8']].forEach(([tx, ty, col]) => {
            ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx, ty - 26); ctx.stroke();
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(tx, ty - 26);
            ctx.lineTo(tx + 24, ty - 18);
            ctx.lineTo(tx, ty - 10);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          });
        } else if (title === '酷炫機器人') {
          // 天線桿與電波弧線
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(305, 74); ctx.lineTo(305, 92); ctx.stroke();
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(305, 56, 30, -Math.PI * 0.85, -Math.PI * 0.15); ctx.stroke();
          // 推進底座下方可愛雲朵氣流
          ctx.fillStyle = '#F1F5F9';
          [265, 305, 345].forEach((bx, i) => {
            ctx.beginPath(); ctx.arc(bx, 372 + (i % 2) * 3, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          });
        } else if (title === '嘟嘟小汽車') {
          // 太陽放射光芒與車尾愛心排氣泡泡
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            ctx.beginPath();
            ctx.moveTo(120 + Math.cos(a) * 38, 82 + Math.sin(a) * 38);
            ctx.lineTo(120 + Math.cos(a) * 46, 82 + Math.sin(a) * 46);
            ctx.stroke();
          }
          drawMiniHeart(ctx, 92, 294, 9, '#FFE4E6', '#1E293B');
          drawMiniHeart(ctx, 72, 278, 6.5, '#FCE7F3', '#1E293B');
          ctx.beginPath(); ctx.moveTo(64, 366); ctx.lineTo(544, 366); ctx.stroke();
        } else if (title === '夢幻熱氣球') {
          // 熱氣球交叉纜繩與頂端皇冠小圓珠
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(258, 256); ctx.lineTo(276, 314);
          ctx.moveTo(352, 256); ctx.lineTo(334, 314);
          ctx.moveTo(305, 274); ctx.lineTo(305, 314);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 童書插畫上層精緻五官與紋理細節（疊加在色塊上方，讓塗完顏色依然保有可愛表情與繪本線條！）
      function drawStorybookOver(ctx, title) {
        ctx.save();
        ctx.strokeStyle = '#1E293B';
        ctx.fillStyle = '#1E293B';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 2.6;

        if (title === '溫馨小房子') {
          // 太陽微笑五官、十字窗格、大門圓門把
          api.draw.cuteFace(ctx, 112, 84, 22, 'happy');
          ctx.beginPath();
          ctx.moveTo(226, 215); ctx.lineTo(226, 263);
          ctx.moveTo(202, 239); ctx.lineTo(250, 239);
          ctx.stroke();
          ctx.fillStyle = '#FACC15';
          ctx.beginPath(); ctx.arc(308, 302, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          // 屋頂魚鱗瓦片小弧線
          [-32, 0, 32].forEach(ox => {
            ctx.beginPath(); ctx.arc(295 + ox, 146, 12, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
          });
        } else if (title === '乘風大帆船') {
          // 海上太陽微笑臉龐、海浪捲浪花紋、圓窗內圈
          api.draw.cuteFace(ctx, 492, 82, 21, 'happy');
          ctx.beginPath(); ctx.arc(305, 300, 12, 0, Math.PI * 2); ctx.stroke();
          [155, 195, 235, 375, 415, 455].forEach(wx => {
            ctx.beginPath(); ctx.arc(wx, 344, 10, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
          });
        } else if (title === '星際小火箭') {
          // 太空舷窗裡微笑的小太空人臉龐、星球前環弧線
          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath(); ctx.arc(305, 214, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          api.draw.cuteFace(ctx, 305, 215, 14, 'happy');
          ctx.beginPath(); ctx.ellipse(126, 105, 52, 15, -0.35, 0, Math.PI); ctx.stroke();
        } else if (title === '花園彩蝴蝶') {
          // 蝴蝶微笑臉龐與身體圓潤紋理
          api.draw.cuteFace(ctx, 305, 93, 17, 'happy');
          [155, 195, 235, 275].forEach(by => {
            ctx.beginPath(); ctx.moveTo(291, by); ctx.lineTo(319, by); ctx.stroke();
          });
        } else if (title === '冬日小雪人') {
          // 雪人閃亮大眼、粉紅腮紅與微笑弧線、圍巾流蘇
          ctx.fillStyle = '#1E293B';
          ctx.beginPath();
          ctx.arc(288, 148, 5, 0, Math.PI * 2);
          ctx.arc(320, 148, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(286, 146, 1.8, 0, Math.PI * 2);
          ctx.arc(318, 146, 1.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
          ctx.beginPath();
          ctx.ellipse(274, 166, 8, 5, 0, 0, Math.PI * 2);
          ctx.ellipse(336, 166, 8, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(303, 174, 14, 0.2 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        } else if (title === '甜蜜冰淇淋車') {
          // 招牌甜筒斜格紋、頂端紅櫻桃、輪胎內圈與微笑車頭燈
          ctx.fillStyle = '#EF4444';
          ctx.beginPath(); ctx.arc(286, 36, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(265, 92); ctx.lineTo(298, 118);
          ctx.moveTo(307, 92); ctx.lineTo(274, 118);
          ctx.stroke();
          ctx.beginPath(); ctx.arc(215, 332, 15, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(395, 332, 15, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath(); ctx.arc(466, 272, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else if (title === '童話大城堡') {
          // 高塔愛心窗、大城門雙開門縫與金色圓門環
          drawMiniHeart(ctx, 305, 158, 12, '#FEF08A', '#1E293B');
          ctx.beginPath(); ctx.moveTo(305, 262); ctx.lineTo(305, 348); ctx.stroke();
          ctx.fillStyle = '#FACC15';
          ctx.beginPath(); ctx.arc(295, 308, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.arc(315, 308, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else if (title === '酷炫機器人') {
          // 電子護目鏡開心彎彎笑眼與核心閃電星紋
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(282, 130, 10, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(328, 130, 10, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
          drawMiniHeart(ctx, 305, 245, 11, 'rgba(255,255,255,0.65)', '#1E293B');
        } else if (title === '嘟嘟小汽車') {
          // 太陽微笑、車輪輪轂內圈、車門把手與圓圓車頭燈
          api.draw.cuteFace(ctx, 120, 84, 21, 'happy');
          ctx.beginPath(); ctx.arc(210, 328, 17, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(400, 328, 17, 0, Math.PI * 2); ctx.stroke();
          api.draw.roundRect(ctx, 308, 250, 22, 7, 3.5, '#F8FAFC', '#1E293B', 2);
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath(); ctx.arc(482, 266, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else if (title === '夢幻熱氣球') {
          // 吊籃裡微笑探頭的小熊乘客與藤編交叉紋
          ctx.fillStyle = '#FDE68A';
          ctx.beginPath(); ctx.arc(293, 294, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.arc(317, 294, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.arc(305, 303, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          api.draw.cuteFace(ctx, 305, 304, 11, 'happy');
          ctx.beginPath();
          ctx.moveTo(266, 332); ctx.lineTo(344, 332);
          ctx.moveTo(266, 352); ctx.lineTo(344, 352);
          ctx.stroke();
        }
        ctx.restore();
      }

      function syncUI(speakPrompt) {
        const done = countColored();
        api.setScore(`${done} / ${page.parts.length} 區塊`);
        if (speakPrompt) {
          api.setPrompt(`本關畫作：《${page.title}》！選一支蠟筆，把全部 ${page.parts.length} 個區塊塗上漂亮色彩！`, true);
        }
      }

      function setupHotspots() {
        api.clearHotspots();
        // 下方 8 支蠟筆熱區（完整涵蓋 y=394..494，絕不切邊！）
        CRAYONS.forEach((c, idx) => {
          const cx = 42 + idx * 91;
          api.addHotspot('crayon_' + idx, cx, 394, 78, 98, `${c.name}蠟筆`, () => {
            activeCrayon = c;
            api.note(c.midi, 0.25, 'triangle');
          }, true);
        });
        // 右側「✨ 完成作品」按鈕
        api.addHotspot('btn_done', 595, 252, 182, 64, '完成作品', () => {
          if (finished) return;
          const done = countColored();
          if (done < page.parts.length) {
            const left = page.parts.length - done;
            uncoloredFlash = 2.4;
            api.sfx('bounce');
            api.speak('還有幾個白色區塊沒塗上顏色喔！');
            api.popupText(305, 195, `還有 ${left} 塊沒塗色喔！`, '#EA580C');
          } else {
            finished = true;
            api.sfx('magic');
            if (typeof api.flash === 'function') api.flash('#FEF08A', 0.25);
            for (let i = 0; i < 5; i++) {
              api.particles(150 + i * 95, 190, CRAYONS[i % CRAYONS.length].hex, 24);
            }
            api.winLevel(3, page.parts.length * 25, `哇！你的《${page.title}》色彩超繽紛，真是小小大畫家！`);
          }
        }, false);

        // 右側「🔄 清空重塗」按鈕
        api.addHotspot('btn_clear', 595, 328, 182, 48, '清空畫紙重新塗色', () => {
          if (finished) return;
          for (let i = 0; i < fills.length; i++) fills[i] = null;
          uncoloredFlash = 0;
          api.sfx('splash');
          syncUI(false);
        }, true);
      }

      setupHotspots();
      syncUI(true);

      api.onUpdate((dt) => {
        if (uncoloredFlash > 0) {
          uncoloredFlash = Math.max(0, uncoloredFlash - dt);
        }
        for (let i = paintSplashes.length - 1; i >= 0; i--) {
          paintSplashes[i].life -= dt;
          if (paintSplashes[i].life <= 0) paintSplashes.splice(i, 1);
        }
      });

      api.onPointerDown((px, py) => {
        if (finished) return;
        // 檢查是否點在畫紙框內，從最上層區塊往下找
        if (px >= 32 && px <= 578 && py >= 12 && py <= 388) {
          for (let i = page.parts.length - 1; i >= 0; i--) {
            const p = page.parts[i];
            if (hitPart(p, px, py)) {
              fills[i] = activeCrayon.hex;
              api.note(activeCrayon.midi + 12, 0.28, 'triangle');
              const c = partCenter(p);
              paintSplashes.push({ x: px, y: py, color: activeCrayon.hex, life: 0.45, maxLife: 0.45 });
              api.particles(px, py, activeCrayon.hex, 16);
              api.popupText(c.x, c.y - 10, activeCrayon.name, activeCrayon.hex);
              api.speak(`${p.name}塗上${activeCrayon.name}！`, { rate: 1.1 });
              syncUI(false);
              if (countColored() === page.parts.length) {
                uncoloredFlash = 0;
                if (typeof api.flash === 'function') api.flash('#FEF08A', 0.16);
                api.setPrompt('太美了！全部塗滿囉！快按下右邊的「✨ 完成作品」放煙火吧！', false);
              }
              break;
            }
          }
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'wood', elapsed);

        // 畫室上方溫暖舞台吊燈光暈（柔化木紋畫室氛圍）
        ctx.save();
        const lampG = ctx.createRadialGradient(304, 14, 15, 304, 160, 360);
        lampG.addColorStop(0, 'rgba(255, 251, 235, 0.36)');
        lampG.addColorStop(1, 'rgba(255, 251, 235, 0)');
        ctx.fillStyle = lampG;
        ctx.fillRect(-40, 0, 880, 420);
        ctx.restore();

        // 左側白色畫紙與溫潤木頭畫框（y=12..388，為下方蠟筆盒預留完整空間）
        api.draw.roundRect(ctx, 28, 10, 552, 380, 22, 'rgba(0,0,0,0.14)');
        api.draw.roundRect(ctx, 30, 12, 548, 376, 20, '#FFFDF9', '#F59E0B', 6);
        // 畫紙四角和紙膠帶點綴
        ctx.save();
        ctx.fillStyle = 'rgba(251, 191, 36, 0.38)';
        ctx.translate(42, 22); ctx.rotate(-0.65); ctx.fillRect(-16, -6, 32, 12);
        ctx.restore();
        ctx.save();
        ctx.fillStyle = 'rgba(244, 114, 182, 0.38)';
        ctx.translate(566, 22); ctx.rotate(0.65); ctx.fillRect(-16, -6, 32, 12);
        ctx.restore();

        // 1. 底層童書插畫背景細節
        drawStorybookUnder(ctx, page.title);

        // 2. 繪製所有可著色分區（未塗色區塊在提示時會金橘色呼吸閃爍！）
        page.parts.forEach((p, idx) => {
          drawPartShape(ctx, p, fills[idx], uncoloredFlash > 0, elapsed);
          if (!fills[idx]) {
            const c = partCenter(p);
            ctx.save();
            if (uncoloredFlash > 0) {
              const s = 9 + Math.sin(elapsed * 16) * 3;
              api.draw.star(ctx, c.x, c.y, s, s * 0.45, 5, '#F97316', '#FFFFFF');
            } else {
              ctx.fillStyle = 'rgba(148, 163, 184, 0.48)';
              ctx.beginPath();
              ctx.arc(c.x, c.y, 5, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        });

        // 3. 上層童書插畫微笑表情與精緻線稿細節
        drawStorybookOver(ctx, page.title);

        // 4. 著色水彩暈染擴散波紋與星塵
        paintSplashes.forEach(sp => {
          const p = 1 - sp.life / (sp.maxLife || 0.45);
          const alpha = Math.max(0, 1 - p);
          const r = Math.max(1, 12 + p * 54);
          ctx.save();
          ctx.globalAlpha = alpha * 0.65;
          ctx.strokeStyle = sp.color;
          ctx.lineWidth = Math.max(1.5, 5 * alpha);
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
          ctx.stroke();
          api.draw.star(ctx, sp.x + Math.cos(p * 6) * r * 0.55, sp.y - p * 18, Math.max(2, 7 * alpha), Math.max(1, 3 * alpha), 4, '#FEF08A', '#FFFFFF');
          ctx.restore();
        });

        // 全部塗滿時，畫框周圍閃耀彩虹星芒祝賀光環
        const done = countColored();
        const allReady = done === page.parts.length;
        if (allReady) {
          ctx.save();
          for (let k = 0; k < 6; k++) {
            const t = elapsed * 2.2 + k * 1.05;
            const sx = 54 + ((k * 102 + Math.sin(t) * 16) % 500);
            const sy = 36 + (k % 2) * 320 + Math.cos(t * 1.3) * 10;
            const sr = Math.max(3, 6 + Math.sin(elapsed * 7 + k) * 2.5);
            api.draw.star(ctx, sx, sy, sr, sr * 0.45, 4, CRAYONS[k % CRAYONS.length].hex, '#FFFFFF');
          }
          ctx.restore();
        }

        // 右側畫作控制面板
        api.draw.roundRect(ctx, 592, 12, 188, 224, 20, 'rgba(255,255,255,0.94)', '#F472B6', 4);
        api.draw.text(ctx, `🎨 ${page.title}`, 686, 46, 21, '#1E293B');
        api.draw.text(ctx, `目前已上色`, 686, 88, 17, '#64748B');
        api.draw.text(ctx, `${done} / ${page.parts.length}`, 686, 122, 30, allReady ? '#16A34A' : '#EA580C');
        api.draw.glossyBall(ctx, 642, 174, 18, activeCrayon.hex, '#1E293B');
        api.draw.text(ctx, activeCrayon.name, 706, 174, 19, '#1E293B');

        const pulse = allReady ? Math.sin(elapsed * 6) * 3 : 0;
        api.draw.pillButton(
          ctx,
          595,
          252 + pulse,
          182,
          64,
          '✨ 完成作品',
          allReady ? '#22C55E' : '#94A3B8',
          '#FFFFFF',
          allReady
        );
        api.draw.pillButton(ctx, 595, 328, 182, 48, '🔄 清空重塗', '#64748B', '#FFFFFF', false);

        // 下方木紋蠟筆收納盒底座（y=402..495，完整置於 500px 畫布安全範圍內！）
        api.draw.roundRect(ctx, 26, 404, 748, 90, 20, 'rgba(255,255,255,0.82)', '#D97706', 3.5);

        // 下方 8 支完整精緻蠟筆（未選中 y=414..488、選中彈起至 y=396..470 並綻放璀璨光芒！）
        CRAYONS.forEach((c, idx) => {
          const isSel = activeCrayon.name === c.name;
          const cx = 42 + idx * 91;
          const floatOffset = isSel ? Math.sin(elapsed * 6) * 2.5 : 0;
          const cy = (isSel ? 396 : 414) + floatOffset;
          const totalH = 74; // 筆尖 18 + 筆桿與圓角筆尾 56 = 74，最低點 414+74 = 488 < 500，100% 完整露出圓角筆尾！

          ctx.save();
          if (isSel) {
            ctx.shadowColor = c.hex;
            ctx.shadowBlur = 18;
          }

          // 1. 圓角筆尾底座（完整呈現不裁切）
          api.draw.roundRect(ctx, cx + 12, cy + totalH - 12, 50, 12, 6, c.hex, isSel ? '#FFFFFF' : '#1E293B', isSel ? 3.5 : 2.5);

          // 2. 蠟筆主筆桿
          api.draw.roundRect(ctx, cx + 10, cy + 18, 54, totalH - 24, 7, c.hex, isSel ? '#FFFFFF' : '#1E293B', isSel ? 3.5 : 2.5);

          // 3. 蠟筆經典黑色上下色帶與白色橢圓筆身紙標
          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
          ctx.fillRect(cx + 11.5, cy + 23, 51, 4);
          ctx.fillRect(cx + 11.5, cy + totalH - 17, 51, 4);

          // 左側立體亮面反光條
          ctx.fillStyle = 'rgba(255,255,255,0.34)';
          api.draw.roundRect(ctx, cx + 14, cy + 20, 9, totalH - 28, 4, 'rgba(255,255,255,0.34)');

          // 中央白色橢圓紙標與色名
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.beginPath();
          ctx.ellipse(cx + 37, cy + 43, 20, 11, 0, 0, Math.PI * 2);
          ctx.fill();
          api.draw.text(ctx, c.name.slice(0, 2), cx + 37, cy + 44, 13, '#1E293B');

          // 4. 圓潤錐形蠟筆尖頭
          ctx.beginPath();
          ctx.moveTo(cx + 13, cy + 19);
          ctx.lineTo(cx + 34, cy + 1);
          ctx.quadraticCurveTo(cx + 37, cy - 1, cx + 40, cy + 1);
          ctx.lineTo(cx + 61, cy + 19);
          ctx.closePath();
          ctx.fillStyle = c.hex;
          ctx.fill();
          ctx.lineWidth = isSel ? 3.5 : 2.5;
          ctx.strokeStyle = isSel ? '#FFFFFF' : '#1E293B';
          ctx.stroke();

          // 筆尖亮面高光與選中頂端閃星
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath();
          ctx.moveTo(cx + 21, cy + 16);
          ctx.lineTo(cx + 35, cy + 4);
          ctx.lineTo(cx + 37, cy + 16);
          ctx.closePath();
          ctx.fill();

          if (isSel) {
            api.draw.star(ctx, cx + 62, cy + 2, 8, 3.5, 4, '#FDE047', '#FFFFFF');
          }
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 073 森林動物交響樂團
  // ===========================================================================
  registerGame({
    id: 'g073',
    num: 73,
    title: '森林動物交響樂團',
    category: 'music_art',
    ages: ['3-6', '7-8', '9-10'],
    ageLabel: '幼稚園～中年級',
    sourceTag: 'Toca 音樂互動風',
    icon: '🎺',
    bgmTrack: 1,
    rulesText: '看上方指揮家與樂譜提示，依序點擊舞台上的 5 位動物樂手完成熱鬧合奏！',
    setup(api) {
      const BAND = [
        { id: 0, name: '小狗爵士鼓', animal: '🐶', instType: 'drum', color: '#EF4444', midi: 48, wave: 'triangle' },
        { id: 1, name: '小貓木琴手', animal: '🐱', instType: 'xylo', color: '#F97316', midi: 72, wave: 'sine' },
        { id: 2, name: '青蛙低音號', animal: '🐸', instType: 'tuba', color: '#22C55E', midi: 55, wave: 'sawtooth' },
        { id: 3, name: '小鳥長笛手', animal: '🐦', instType: 'flute', color: '#38BDF8', midi: 79, wave: 'sine' },
        { id: 4, name: '小兔鈴鼓手', animal: '🐰', instType: 'tambourine', color: '#A855F7', midi: 84, wave: 'triangle' }
      ];

      // 手繪精緻卡通交響樂器（特別包含閃亮金色長笛與彩色銅鈸鈴鼓，100% 零破圖！）
      function drawBandInstrument(ctx, instType, cx, cy, size) {
        const r = size * 0.5;
        ctx.save();
        ctx.translate(cx, cy);
        if (instType === 'drum') {
          // 皇家紅金小軍鼓與雙木鼓棒
          api.draw.roundRect(ctx, -r * 0.85, -r * 0.35, r * 1.7, r * 0.95, 6, '#DC2626', '#FACC15', 2.5);
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-r * 0.65, -r * 0.3); ctx.lineTo(-r * 0.35, r * 0.55); ctx.lineTo(0, -r * 0.3);
          ctx.lineTo(r * 0.35, r * 0.55); ctx.lineTo(r * 0.65, -r * 0.3);
          ctx.stroke();
          ctx.fillStyle = '#FFFBEB';
          ctx.strokeStyle = '#B45309';
          ctx.beginPath(); ctx.ellipse(0, -r * 0.35, r * 0.85, r * 0.25, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          // 交叉鼓棒
          ctx.strokeStyle = '#92400E';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-r * 0.75, -r * 0.85); ctx.lineTo(r * 0.25, -r * 0.32);
          ctx.moveTo(r * 0.75, -r * 0.85); ctx.lineTo(-r * 0.25, -r * 0.32);
          ctx.stroke();
        } else if (instType === 'xylo') {
          // 精緻彩虹小木琴
          api.draw.roundRect(ctx, -r * 0.95, -r * 0.35, r * 1.9, r * 0.85, 7, '#78350F', '#FDE68A', 2);
          const cols = ['#EF4444', '#F97316', '#FACC15', '#22C55E', '#38BDF8'];
          cols.forEach((c, i) => {
            api.draw.roundRect(ctx, -r * 0.8 + i * r * 0.34, -r * 0.26, r * 0.26, r * 0.68 - i * 2, 3, c, '#FFFFFF', 1);
          });
        } else if (instType === 'tuba') {
          // 閃亮黃銅螺旋低音大號
          ctx.strokeStyle = '#EAB308';
          ctx.lineWidth = r * 0.36;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, r * 0.15, r * 0.56, -0.3, Math.PI * 1.45);
          ctx.stroke();
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#B45309';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(r * 0.12, -r * 0.2);
          ctx.lineTo(r * 0.92, -r * 0.78);
          ctx.lineTo(r * 0.95, -r * 0.12);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FEF9C3';
          ctx.beginPath(); ctx.ellipse(r * 0.93, -r * 0.45, r * 0.16, r * 0.35, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else if (instType === 'flute') {
          // 手繪精緻金色長笛（金屬漸層笛管、吹口唇墊與銀白音鍵圓蓋）
          ctx.save();
          ctx.rotate(-0.42);
          const fg = ctx.createLinearGradient(-r, -r * 0.18, r, r * 0.18);
          fg.addColorStop(0, '#FEF08A');
          fg.addColorStop(0.5, '#FACC15');
          fg.addColorStop(1, '#CA8A04');
          api.draw.roundRect(ctx, -r * 1.08, -r * 0.17, r * 2.16, r * 0.34, r * 0.16, fg, '#92400E', 2.2);
          // 金屬接合銀環與吹口孔
          ctx.fillStyle = '#FFFBEB';
          ctx.fillRect(-r * 0.48, -r * 0.16, r * 0.08, r * 0.32);
          ctx.fillRect(r * 0.65, -r * 0.16, r * 0.08, r * 0.32);
          ctx.fillStyle = '#451A03';
          ctx.beginPath(); ctx.ellipse(-r * 0.74, -r * 0.02, r * 0.11, r * 0.07, 0, 0, Math.PI * 2); ctx.fill();
          // 5 顆立體銀白音鍵圓蓋
          [-0.25, -0.02, 0.21, 0.44].forEach(kx => {
            ctx.fillStyle = '#F8FAFC';
            ctx.strokeStyle = '#B45309';
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(r * kx, -r * 0.02, r * 0.085, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          });
          api.draw.star(ctx, r * 1.05, -r * 0.26, r * 0.26, r * 0.11, 4, '#FFFFFF');
          ctx.restore();
        } else {
          // 手繪精緻彩色鈴鼓（彩虹木框、奶油鼓面、5 對閃亮金銀小銅鈸與飄帶）
          // 飄揚雙色小緞帶
          ctx.strokeStyle = '#F472B6';
          ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.moveTo(r * 0.45, r * 0.55); ctx.quadraticCurveTo(r * 0.85, r * 0.85, r * 0.65, r * 1.08); ctx.stroke();
          ctx.strokeStyle = '#38BDF8';
          ctx.beginPath(); ctx.moveTo(r * 0.32, r * 0.62); ctx.quadraticCurveTo(r * 0.55, r * 0.98, r * 0.28, r * 1.12); ctx.stroke();

          // 奶油色鼓面與彩色漸層外框
          ctx.fillStyle = '#FEF9C3';
          ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2); ctx.fill();
          const rg = ctx.createLinearGradient(-r, -r, r, r);
          rg.addColorStop(0, '#EC4899');
          rg.addColorStop(0.5, '#A855F7');
          rg.addColorStop(1, '#3B82F6');
          ctx.lineWidth = r * 0.26;
          ctx.strokeStyle = rg;
          ctx.stroke();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#FFFFFF';
          ctx.beginPath(); ctx.arc(0, 0, r * 0.87, 0, Math.PI * 2); ctx.stroke();

          // 周圍 5 組閃亮金色小銅鈸片
          for (let j = 0; j < 5; j++) {
            const ang = -Math.PI * 0.85 + (j * Math.PI * 1.35) / 4;
            const jx = Math.cos(ang) * r * 0.82;
            const jy = Math.sin(ang) * r * 0.82;
            ctx.fillStyle = '#FDE047';
            ctx.strokeStyle = '#B45309';
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(jx, jy, r * 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
          // 鼓面可愛音符印記
          api.draw.star(ctx, 0, 0, r * 0.28, r * 0.13, 5, '#F472B6');
        }
        ctx.restore();
      }

      const lv = api.level;
      const totalRounds = lv <= 3 ? 2 : 3;
      const baseLen = Math.min(6, 3 + Math.floor((lv - 1) / 2));
      let curRound = 0;
      let sequence = [];
      let playerIdx = 0;
      let mode = 'demo'; // 'demo' | 'play' | 'finale'
      let activeSpot = -1;
      const bounceAnim = [0, 0, 0, 0, 0];
      const soundRings = [];
      const floatingNotes = [];
      const stageEq = new Array(15).fill(0.14);

      function playMusician(idx) {
        const m = BAND[idx];
        activeSpot = idx;
        bounceAnim[idx] = 0.46;
        if (idx === 0) api.sfx('pop');
        api.note(m.midi, 0.36, m.wave);
        const mx = 96 + idx * 152;
        soundRings.push({ x: mx, y: 315, r: 22, maxR: 112, color: m.color, life: 0.55, maxLife: 0.55 });
        soundRings.push({ x: mx, y: 315, r: 10, maxR: 80, color: '#FEF08A', life: 0.42, maxLife: 0.42 });
        for (let n = 0; n < 3; n++) {
          floatingNotes.push({
            x: mx + (Math.random() - 0.5) * 44,
            y: 268 + (Math.random() - 0.5) * 20,
            vx: (Math.random() - 0.5) * 48,
            vy: -65 - Math.random() * 45,
            sym: n % 2 === 0 ? '♪' : '♫',
            color: n === 0 ? '#FEF08A' : m.color,
            life: 0.9,
            maxLife: 0.9
          });
        }
        for (let b = 0; b < stageEq.length; b++) {
          const d = Math.abs(b - idx * 3 - 1);
          stageEq[b] = Math.min(1, stageEq[b] + Math.max(0.25, 0.92 - d * 0.16));
        }
        api.particles(mx, 280, m.color, 16);
      }

      function runDemo() {
        mode = 'demo';
        activeSpot = -1;
        api.setPrompt(`第 ${curRound + 1} 小節：看指揮家點亮誰，跟著順序點動物樂手演奏喔！`, curRound === 0);
        sequence.forEach((mIdx, step) => {
          api.setTimeout(() => {
            playMusician(mIdx);
          }, 500 + step * 560);
        });
        api.setTimeout(() => {
          activeSpot = -1;
          mode = 'play';
          api.setPrompt('換你當小指揮囉！請依序點擊舞台上的動物樂手！', false);
        }, 550 + sequence.length * 560);
      }

      function startRound() {
        const seqLen = baseLen + (curRound === totalRounds - 1 && lv >= 5 ? 1 : 0);
        sequence = [];
        for (let i = 0; i < seqLen; i++) {
          sequence.push(Math.floor(Math.random() * BAND.length));
        }
        playerIdx = 0;
        api.setScore(`合奏 ${curRound} / ${totalRounds} 段`);
        runDemo();
      }

      function startGrandFinale() {
        mode = 'finale';
        if (typeof api.flash === 'function') api.flash('#FEF08A', 0.22);
        if (window.KidsAudio && typeof window.KidsAudio.setIntensity === 'function') {
          window.KidsAudio.setIntensity(1);
        }
        api.setPrompt('🎉 太棒了！森林動物交響樂團全體大合奏開始！', true);
        const chordNotes = [60, 64, 67, 72, 76, 79, 84];
        for (let step = 0; step < 6; step++) {
          api.setTimeout(() => {
            BAND.forEach((m, idx) => {
              const mx = 96 + idx * 152;
              bounceAnim[idx] = 0.45;
              soundRings.push({ x: mx, y: 310, r: 16, maxR: 96, color: m.color, life: 0.45, maxLife: 0.45 });
              floatingNotes.push({
                x: mx + (Math.random() - 0.5) * 32,
                y: 260,
                vx: (Math.random() - 0.5) * 42,
                vy: -78,
                sym: idx % 2 === 0 ? '♫' : '♪',
                color: m.color,
                life: 0.8,
                maxLife: 0.8
              });
              api.particles(mx, 250, m.color, 10);
            });
            for (let b = 0; b < stageEq.length; b++) stageEq[b] = 0.75 + Math.random() * 0.25;
            api.note(chordNotes[step % chordNotes.length], 0.3, 'triangle');
            api.note(chordNotes[(step + 2) % chordNotes.length], 0.3, 'sine');
          }, step * 240);
        }
        api.setTimeout(() => {
          api.winLevel(3, totalRounds * 40, '太精采了！森林動物交響樂團為你熱烈鼓掌！');
        }, 1600);
      }

      function pickMusician(idx) {
        if (mode !== 'play') return;
        playMusician(idx);
        const expected = sequence[playerIdx];
        if (idx === expected) {
          playerIdx++;
          api.popupText(96 + idx * 152, 200, `♪ 第 ${playerIdx} 拍`, BAND[idx].color);
          if (playerIdx >= sequence.length) {
            curRound++;
            api.setScore(`合奏 ${curRound} / ${totalRounds} 段`);
            mode = 'demo';
            api.sfx('correct');
            api.setTimeout(() => {
              if (curRound >= totalRounds) {
                startGrandFinale();
              } else {
                startRound();
              }
            }, 750);
          }
        } else {
          api.sfx('wrong');
          const rightAnimal = BAND[expected];
          api.popupText(96 + idx * 152, 200, `要找${rightAnimal.name}喔`, '#E11D48');
          api.speak(`這一拍輪到${rightAnimal.name}喔，繼續點${rightAnimal.name}！`);
        }
      }

      api.clearHotspots();
      BAND.forEach((m, idx) => {
        const mx = 96 + idx * 152;
        api.addHotspot('band_' + idx, mx - 64, 210, 128, 235, m.name, () => pickMusician(idx), false);
      });
      api.addHotspot('replay_demo', 658, 28, 118, 52, '再聽一次指揮示範', () => {
        if (mode === 'play') {
          playerIdx = 0;
          runDemo();
        }
      }, false);

      startRound();

      api.onCleanup(() => {
        if (window.KidsAudio && typeof window.KidsAudio.setIntensity === 'function') {
          window.KidsAudio.setIntensity(0);
        }
      });

      api.onUpdate((dt) => {
        for (let i = 0; i < 5; i++) {
          if (bounceAnim[i] > 0) bounceAnim[i] = Math.max(0, bounceAnim[i] - dt);
        }
        for (let b = 0; b < stageEq.length; b++) {
          stageEq[b] = Math.max(0.14, stageEq[b] - dt * 1.8);
        }
        for (let i = soundRings.length - 1; i >= 0; i--) {
          soundRings[i].life -= dt;
          if (soundRings[i].life <= 0) soundRings.splice(i, 1);
        }
        for (let i = floatingNotes.length - 1; i >= 0; i--) {
          const fn = floatingNotes[i];
          fn.x += fn.vx * dt;
          fn.y += fn.vy * dt;
          fn.life -= dt;
          if (fn.life <= 0) floatingNotes.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'night', elapsed);

        // 森林劇場頂部交響演唱會掃射聚光燈（雙道交叉柔光掃射全場）
        ctx.save();
        const sweepBeams = [
          { ox: 130, tx: 310 + Math.sin(elapsed * 0.95) * 180, col: 'rgba(250, 204, 21, 0.14)' },
          { ox: 670, tx: 490 + Math.cos(elapsed * 0.85) * 180, col: 'rgba(56, 189, 248, 0.14)' }
        ];
        sweepBeams.forEach(sb => {
          const bg = ctx.createLinearGradient(sb.ox, 95, sb.tx, 415);
          bg.addColorStop(0, sb.col);
          bg.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.moveTo(sb.ox - 16, 95);
          ctx.lineTo(sb.ox + 16, 95);
          ctx.lineTo(sb.tx + 95, 415);
          ctx.lineTo(sb.tx - 95, 415);
          ctx.closePath();
          ctx.fill();
        });
        ctx.restore();

        // 森林劇場木質舞台地板、前緣立體舞台燈與紅色絲絨布幕
        const stageFloorG = ctx.createLinearGradient(0, 386, 0, 500);
        stageFloorG.addColorStop(0, '#92400E');
        stageFloorG.addColorStop(0.4, '#78350F');
        stageFloorG.addColorStop(1, '#451A03');
        ctx.fillStyle = stageFloorG;
        ctx.fillRect(-50, 390, api.W + 100, 110);
        api.draw.roundRect(ctx, -50, 386, api.W + 100, 18, 0, '#B45309');

        // 舞台前緣節奏 LED 聲波律動條與腳燈光點
        for (let b = 0; b < stageEq.length; b++) {
          const ex = 44 + b * 48;
          const level = Math.max(0.14, stageEq[b] + Math.sin(elapsed * 5 + b) * 0.06);
          const barW = 28;
          const barH = Math.max(4, level * 14);
          api.draw.roundRect(ctx, ex, 400 - barH, barW, barH, 4, BAND[b % 5].color);
          ctx.save();
          ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
          ctx.beginPath();
          ctx.arc(ex + barW / 2, 395, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 左右奢華絲絨舞台布幕與金色流蘇束帶
        api.draw.roundRect(ctx, -10, -10, 62, 248, 24, '#BE123C', '#FDA4AF', 3);
        api.draw.roundRect(ctx, api.W - 52, -10, 62, 248, 24, '#BE123C', '#FDA4AF', 3);
        api.draw.roundRect(ctx, -4, 152, 54, 14, 7, '#FACC15', '#B45309', 2);
        api.draw.roundRect(ctx, api.W - 50, 152, 54, 14, 7, '#FACC15', '#B45309', 2);

        // 上方指揮家與樂譜提示列
        api.draw.roundRect(ctx, 56, 14, 728, 86, 22, 'rgba(255,255,255,0.94)', '#FACC15', 4);
        api.draw.emoji(ctx, '🦉', 102, 56 + Math.sin(elapsed * 5) * 4, 48);
        api.draw.text(ctx, '樂譜：', 162, 57, 20, '#1E293B');

        sequence.forEach((mIdx, sIdx) => {
          const m = BAND[mIdx];
          const bx = 225 + sIdx * 64;
          const by = 56;
          const done = sIdx < playerIdx;
          const isCurrent = mode === 'play' && sIdx === playerIdx;
          api.draw.roundRect(
            ctx,
            bx - 26,
            by - 28,
            52,
            56,
            14,
            done ? '#DCFCE7' : (isCurrent ? '#FEF08A' : '#F1F5F9'),
            done ? '#22C55E' : (isCurrent ? m.color : '#CBD5E1'),
            isCurrent ? 4 : 2.5
          );
          api.draw.emoji(ctx, m.animal, bx, by - 2, 28);
          if (done) api.draw.text(ctx, '✓', bx + 16, by + 18, 16, '#16A34A');
        });

        api.draw.pillButton(ctx, 658, 28, 114, 52, '🔊 重聽', '#3B82F6', '#FFFFFF', false);

        // 5 位舞台動物樂手與多層次彩色聚光燈
        BAND.forEach((m, idx) => {
          const mx = 96 + idx * 152;
          const lit = activeSpot === idx || bounceAnim[idx] > 0 || mode === 'finale';
          if (lit) {
            ctx.save();
            const grad = ctx.createLinearGradient(mx, 102, mx, 430);
            grad.addColorStop(0, 'rgba(254, 240, 138, 0.52)');
            grad.addColorStop(0.55, 'rgba(254, 240, 138, 0.18)');
            grad.addColorStop(1, 'rgba(254, 240, 138, 0.02)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(mx - 22, 102);
            ctx.lineTo(mx + 22, 102);
            ctx.lineTo(mx + 78, 425);
            ctx.lineTo(mx - 78, 425);
            ctx.closePath();
            ctx.fill();

            // 樂手專屬彩光環暈
            const auraR = Math.max(12, 66 + Math.sin(elapsed * 9 + idx) * 6);
            const auraG = ctx.createRadialGradient(mx, 315, 10, mx, 315, auraR);
            auraG.addColorStop(0, m.color);
            auraG.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.globalAlpha = 0.28;
            ctx.fillStyle = auraG;
            ctx.beginPath();
            ctx.arc(mx, 315, auraR, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 圓形發光舞台木座
          ctx.save();
          if (lit) {
            ctx.shadowColor = m.color;
            ctx.shadowBlur = 16;
          }
          ctx.beginPath();
          ctx.ellipse(mx, 415, 60, 20, 0, 0, Math.PI * 2);
          ctx.fillStyle = lit ? m.color : '#D97706';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
          ctx.restore();

          const jump = bounceAnim[idx] > 0
            ? Math.sin((bounceAnim[idx] / 0.46) * Math.PI) * 34
            : (mode === 'finale' ? Math.abs(Math.sin(elapsed * 10 + idx)) * 24 : Math.sin(elapsed * 2.5 + idx) * 4);

          api.draw.emoji(ctx, m.animal, mx, 315 - jump, 74);
          drawBandInstrument(ctx, m.instType, mx + 28, 352 - jump * 0.6, 46);
          api.draw.roundRect(ctx, mx - 58, 438, 116, 34, 12, 'rgba(255,255,255,0.92)', m.color, 3);
          api.draw.text(ctx, m.name, mx, 455, 16, '#1E293B');
        });

        // 演奏擴散聲波光環
        soundRings.forEach(sr => {
          const p = 1 - sr.life / (sr.maxLife || 0.5);
          const alpha = Math.max(0, 1 - p);
          const r = Math.max(1, sr.r + (sr.maxR - sr.r) * p);
          ctx.save();
          ctx.globalAlpha = alpha * 0.8;
          ctx.strokeStyle = sr.color;
          ctx.lineWidth = Math.max(1.5, 5 * alpha);
          ctx.beginPath();
          ctx.arc(sr.x, sr.y, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 演奏飛散音符
        floatingNotes.forEach(fn => {
          const alpha = Math.max(0, fn.life / (fn.maxLife || 0.85));
          ctx.save();
          ctx.globalAlpha = alpha;
          api.draw.text(ctx, fn.sym, fn.x, fn.y, 24, fn.color, 'center', '#FFFFFF', 3);
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 074 像素拼豆藝術家
  // ===========================================================================
  registerGame({
    id: 'g074',
    num: 74,
    title: '像素拼豆藝術家',
    category: 'music_art',
    ages: ['7-8', '9-10', '11-12'],
    ageLabel: '國小 1–6年級',
    sourceTag: '手作拼豆爆款',
    icon: '👾',
    bgmTrack: 3,
    rulesText: '看左邊的像素範本，選好右側拼豆顏色，在洞洞板上點擊或按住拖曳拼出一樣的作品！',
    setup(api) {
      const BEAD_PALETTE = {
        R: { code: 'R', name: '蘋果紅豆', hex: '#EF4444' },
        O: { code: 'O', name: '活力橘豆', hex: '#F97316' },
        Y: { code: 'Y', name: '檸檬黃豆', hex: '#FACC15' },
        G: { code: 'G', name: '草地綠豆', hex: '#22C55E' },
        B: { code: 'B', name: '天空藍豆', hex: '#38BDF8' },
        P: { code: 'P', name: '櫻花粉豆', hex: '#F472B6' },
        W: { code: 'W', name: '牛奶白豆', hex: '#F8FAFC' },
        K: { code: 'K', name: '曜石黑豆', hex: '#1E293B' },
        M: { code: 'M', name: '木頭棕豆', hex: '#92400E' }
      };

      const TEMPLATES = [
        {
          name: '紅愛心',
          rows: [
            '.RR.RR.',
            'RRRRRRR',
            'RRRRRRR',
            '.RRRRR.',
            '..RRR..',
            '...R...',
            '.......'
          ]
        },
        {
          name: '小黃鴨',
          rows: [
            '..YYY..',
            '.YKYYY.',
            'OOYYY..',
            '..YYYYY',
            '.YYYYYY',
            '..YYYY.',
            '.......'
          ]
        },
        {
          name: '綠仙人掌',
          rows: [
            '...G...',
            '.G.G.G.',
            '.G.G.G.',
            '.GGGGG.',
            '...G...',
            '..MMM..',
            '..MMM..'
          ]
        },
        {
          name: '陽光笑臉',
          rows: [
            '.YYYYY.',
            'YYYYYYY',
            'YYK.KYY',
            'YYYYYYY',
            'YR...RY',
            '.YRRRY.',
            '..YYY..'
          ]
        },
        {
          name: '可愛小蘑菇',
          rows: [
            '..RRR..',
            '.RWRWR.',
            'RRRRRRR',
            'RRRRRRR',
            '..WWW..',
            '..WWW..',
            '.......'
          ]
        },
        {
          name: '勇者寶劍',
          rows: [
            '......BB',
            '.....BBB',
            '....BBB.',
            '.Y.BBB..',
            '..YYY...',
            '.MYY....',
            'MM..Y...',
            '........'
          ]
        },
        {
          name: '黃金皇冠',
          rows: [
            '........',
            'Y..YY..Y',
            'YY.YY.YY',
            'YYYYYYYY',
            'YRYYYYRY',
            'YYYYYYYY',
            '........',
            '........'
          ]
        },
        {
          name: '清涼西瓜片',
          rows: [
            '........',
            '...RR...',
            '..RRRR..',
            '.RKRKRR.',
            'RRRRRRRR',
            '.WWWWWW.',
            '..GGGG..',
            '........'
          ]
        },
        {
          name: '紅紅小螃蟹',
          rows: [
            '.R....R.',
            'R.R..R.R',
            '..RRRR..',
            '.RWRWRR.',
            'RRRRRRRR',
            'R.RRRR.R',
            '.R....R.',
            '........'
          ]
        },
        {
          name: '星際太空船',
          rows: [
            '...RR...',
            '..RRRR..',
            '..WBWW..',
            '..WWWW..',
            '.RWWWWR.',
            'RRWWWWRR',
            '..O..O..',
            '........'
          ]
        }
      ];

      const tpl = TEMPLATES[(api.level - 1) % TEMPLATES.length];
      const N = tpl.rows.length;
      const grid = Array.from({ length: N }, () => new Array(N).fill('.'));

      // 整理本關用到的顏色清單
      const usedSet = new Set();
      let totalTargetBeads = 0;
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const ch = tpl.rows[r][c];
          if (ch !== '.') {
            usedSet.add(ch);
            totalTargetBeads++;
          }
        }
      }
      const tools = Array.from(usedSet).map(code => BEAD_PALETTE[code]);
      tools.push({ code: '.', name: '拔豆夾（橡皮擦）', hex: '#CBD5E1', isEraser: true });

      let activeTool = tools[0];
      let ironing = false;
      let ironProgress = 0;
      let drawingBead = false;
      const beadPops = []; // 放置拼豆時的立體彈跳與光環特效

      const boardBox = { x: 258, y: 26, size: 364 };
      const cellSize = boardBox.size / N;

      function countMatched() {
        let matched = 0;
        let wrongExtra = 0;
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            const want = tpl.rows[r][c];
            const cur = grid[r][c];
            if (want !== '.' && cur === want) matched++;
            else if (cur !== '.' && cur !== want) wrongExtra++;
          }
        }
        return { matched, wrongExtra, complete: matched === totalTargetBeads && wrongExtra === 0 };
      }

      function setupHotspots() {
        api.clearHotspots();
        tools.forEach((t, idx) => {
          const ty = 42 + idx * 68;
          api.addHotspot('tool_' + idx, 642, ty, 138, 56, t.name, () => {
            activeTool = t;
            api.sfx('click');
          }, true);
        });
        api.addHotspot('fix_wrong_beads', 44, 412, 170, 44, '一鍵拔除放錯格子的拼豆', () => {
          if (ironing) return;
          let cleared = 0;
          for (let r = 0; r < N; r++) {
            for (let c = 0; c < N; c++) {
              if (grid[r][c] !== '.' && grid[r][c] !== tpl.rows[r][c]) {
                grid[r][c] = '.';
                cleared++;
              }
            }
          }
          if (cleared > 0) {
            api.sfx('pop');
            const st = countMatched();
            api.setScore(`${st.matched} / ${totalTargetBeads} 顆`);
            if (st.complete) {
              ironing = true;
              api.sfx('magic');
              api.setTimeout(() => {
                api.winLevel(3, totalTargetBeads * 10, `超強手藝！你的拼豆作品《${tpl.name}》閃閃發亮完成囉！`);
              }, 1150);
            }
          }
        }, false);
      }
      setupHotspots();

      api.setScore(`0 / ${totalTargetBeads} 顆`);
      api.setPrompt(`本關作品：《${tpl.name}》！點選或按住拖曳把彩色拼豆放上洞洞板！`, true);

      function applyAtPointer(px, py) {
        if (ironing) return;
        if (px < boardBox.x || px >= boardBox.x + boardBox.size || py < boardBox.y || py >= boardBox.y + boardBox.size) {
          return;
        }
        const c = Math.floor((px - boardBox.x) / cellSize);
        const r = Math.floor((py - boardBox.y) / cellSize);
        if (r < 0 || r >= N || c < 0 || c >= N) return;

        if (grid[r][c] === activeTool.code) return;
        grid[r][c] = activeTool.code;

        const cx = boardBox.x + (c + 0.5) * cellSize;
        const cy = boardBox.y + (r + 0.5) * cellSize;
        if (activeTool.code === '.') {
          api.sfx('pop');
        } else {
          api.note(64 + ((r + c) % 5) * 2, 0.14, 'sine');
          beadPops.push({ x: cx, y: cy, color: activeTool.hex, life: 0.34, maxLife: 0.34 });
          api.particles(cx, cy, activeTool.hex, 7);
        }

        const st = countMatched();
        api.setScore(`${st.matched} / ${totalTargetBeads} 顆`);
        if (st.complete) {
          ironing = true;
          api.sfx('magic');
          if (typeof api.flash === 'function') api.flash('#FEF08A', 0.24);
          api.setPrompt(`✨ 拼豆排列 100% 正確！正在熨燙定型發光《${tpl.name}》！`, true);
          api.setTimeout(() => {
            api.winLevel(3, totalTargetBeads * 10, `超強手藝！你的拼豆作品《${tpl.name}》閃閃發亮完成囉！`);
          }, 1150);
        }
      }

      api.onPointerDown((px, py) => {
        drawingBead = true;
        applyAtPointer(px, py);
      });
      api.onPointerMove((px, py) => {
        if (drawingBead || api.pointer.down) applyAtPointer(px, py);
      });
      api.onPointerUp(() => {
        drawingBead = false;
      });

      api.onUpdate((dt) => {
        if (ironing) {
          ironProgress = Math.min(1, ironProgress + dt * 1.4);
        }
        for (let i = beadPops.length - 1; i >= 0; i--) {
          beadPops[i].life -= dt;
          if (beadPops[i].life <= 0) beadPops.splice(i, 1);
        }
      });

      function drawBead(ctx, cx, cy, radius, hex, fused) {
        const r = Math.max(1, radius);
        ctx.save();
        if (fused) {
          api.draw.roundRect(ctx, cx - r, cy - r, r * 2, r * 2, 6, hex, '#FFFFFF', 1.5);
          // 熨燙融合後的表面高光薄膜
          ctx.fillStyle = 'rgba(255,255,255,0.34)';
          api.draw.roundRect(ctx, cx - r * 0.75, cy - r * 0.78, r * 1.5, r * 0.42, 3, 'rgba(255,255,255,0.34)');
        } else {
          // 柔和投影與立體塑膠晶亮拼豆
          ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
          ctx.beginPath();
          ctx.arc(cx + 1.5, cy + 2.5, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fillStyle = hex;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = 'rgba(15,23,42,0.32)';
          ctx.stroke();
          // 左上月牙晶亮高光
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath();
          ctx.ellipse(cx - r * 0.34, cy - r * 0.34, Math.max(1, r * 0.28), Math.max(1, r * 0.14), -0.7, 0, Math.PI * 2);
          ctx.fill();
          // 拼豆中間特有的立體圓孔
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(1, r * 0.34), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.72)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(15,23,42,0.18)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.restore();
      }

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'candy', elapsed);

        // 左側範本參考卡
        api.draw.roundRect(ctx, 20, 26, 218, 364, 22, '#FFFFFF', '#A78BFA', 4);
        api.draw.text(ctx, `📋 範本：${tpl.name}`, 129, 56, 20, '#1E293B');
        const miniSize = 172;
        const miniX = 43;
        const miniY = 82;
        const mCell = miniSize / N;
        api.draw.roundRect(ctx, miniX - 4, miniY - 4, miniSize + 8, miniSize + 8, 12, '#F1F5F9', '#CBD5E1', 2);

        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            const ch = tpl.rows[r][c];
            const mx = miniX + c * mCell;
            const my = miniY + r * mCell;
            ctx.strokeStyle = 'rgba(148,163,184,0.35)';
            ctx.lineWidth = 1;
            ctx.strokeRect(mx, my, mCell, mCell);
            if (ch !== '.') {
              drawBead(ctx, mx + mCell / 2, my + mCell / 2, mCell * 0.42, BEAD_PALETTE[ch].hex, true);
            }
          }
        }

        const st = countMatched();
        api.draw.text(ctx, `完成度：${st.matched}/${totalTargetBeads}`, 129, 288, 19, '#16A34A');
        if (st.wrongExtra > 0) {
          api.draw.text(ctx, `有 ${st.wrongExtra} 顆放錯格囉`, 129, 318, 16, '#E11D48');
          api.draw.pillButton(ctx, 44, 412, 170, 44, '✨ 清空錯豆', '#FB7185', '#FFFFFF', false);
        } else {
          api.draw.text(ctx, '可按住連續滑動鋪豆', 129, 318, 15, '#64748B');
        }
        api.draw.text(ctx, '洞洞板上有淡色導引', 129, 348, 15, '#94A3B8');

        // 中央白色塑膠拼豆洞洞板
        api.draw.roundRect(ctx, boardBox.x - 8, boardBox.y - 8, boardBox.size + 16, boardBox.size + 16, 20, '#F8FAFC', '#94A3B8', 4);
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            const gx = boardBox.x + c * cellSize;
            const gy = boardBox.y + r * cellSize;
            const cx = gx + cellSize / 2;
            const cy = gy + cellSize / 2;

            ctx.strokeStyle = 'rgba(203,213,225,0.65)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(gx, gy, cellSize, cellSize);

            const want = tpl.rows[r][c];
            const cur = grid[r][c];

            if (cur === '.') {
              // 洞洞板小立柱＋微光參考提示點（協助小朋友快速數格子對齊）
              if (want !== '.') {
                ctx.save();
                ctx.globalAlpha = api.level <= 5 ? 0.28 : 0.18;
                ctx.fillStyle = BEAD_PALETTE[want].hex;
                ctx.beginPath();
                ctx.arc(cx, cy, cellSize * 0.3, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
              ctx.fillStyle = '#CBD5E1';
              ctx.beginPath();
              ctx.arc(cx, cy, 4, 0, Math.PI * 2);
              ctx.fill();
            } else {
              drawBead(ctx, cx, cy, cellSize * 0.43, BEAD_PALETTE[cur].hex, ironing);
              if (!ironing && cur !== want) {
                api.draw.text(ctx, '×', cx, cy, 18, '#E11D48', 'center', '#FFFFFF', 3);
              }
            }
          }
        }

        // 滑鼠／觸控懸停格子微光定位框（提升鋪豆精準手感）
        if (!ironing && api.pointer.x >= boardBox.x && api.pointer.x < boardBox.x + boardBox.size &&
            api.pointer.y >= boardBox.y && api.pointer.y < boardBox.y + boardBox.size) {
          const hc = Math.floor((api.pointer.x - boardBox.x) / cellSize);
          const hr = Math.floor((api.pointer.y - boardBox.y) / cellSize);
          if (hr >= 0 && hr < N && hc >= 0 && hc < N) {
            ctx.save();
            ctx.strokeStyle = activeTool.isEraser ? '#FB7185' : activeTool.hex;
            ctx.lineWidth = 3;
            ctx.strokeRect(boardBox.x + hc * cellSize + 2, boardBox.y + hr * cellSize + 2, cellSize - 4, cellSize - 4);
            ctx.restore();
          }
        }

        // 放豆瞬發光圈特效
        beadPops.forEach(bp => {
          const p = 1 - bp.life / (bp.maxLife || 0.34);
          const alpha = Math.max(0, 1 - p);
          const r = Math.max(1, 8 + p * cellSize * 0.68);
          ctx.save();
          ctx.globalAlpha = alpha * 0.78;
          ctx.strokeStyle = bp.color;
          ctx.lineWidth = Math.max(1.5, 4 * alpha);
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 熨燙發光熱浪掃描線與閃亮星光動畫
        if (ironing) {
          const scanY = boardBox.y + ironProgress * boardBox.size;
          ctx.save();
          const heatG = ctx.createLinearGradient(0, Math.max(boardBox.y, scanY - 46), 0, Math.min(boardBox.y + boardBox.size, scanY + 14));
          heatG.addColorStop(0, 'rgba(254, 240, 138, 0)');
          heatG.addColorStop(0.65, 'rgba(254, 240, 138, 0.65)');
          heatG.addColorStop(1, 'rgba(255, 255, 255, 0.85)');
          ctx.fillStyle = heatG;
          ctx.fillRect(boardBox.x, Math.max(boardBox.y, scanY - 46), boardBox.size, 56);
          api.draw.star(ctx, boardBox.x + boardBox.size * 0.25, scanY - 6, 10, 4.5, 4, '#FFFFFF', '#FACC15');
          api.draw.star(ctx, boardBox.x + boardBox.size * 0.75, scanY - 6, 10, 4.5, 4, '#FFFFFF', '#FACC15');
          api.draw.emoji(ctx, '✨', boardBox.x + boardBox.size / 2, scanY, 44);
          ctx.restore();
        }

        // 右側拼豆顏色碗與拔豆夾
        tools.forEach((t, idx) => {
          const ty = 42 + idx * 68;
          const isSel = activeTool.code === t.code;
          api.draw.roundRect(
            ctx,
            642,
            ty,
            138,
            56,
            16,
            isSel ? '#FEF9C3' : '#FFFFFF',
            isSel ? '#EA580C' : '#CBD5E1',
            isSel ? 4 : 2.5
          );
          if (t.isEraser) {
            // 手繪粉白雙色可愛橡皮擦圖示
            ctx.save();
            ctx.translate(668, ty + 28);
            ctx.rotate(-0.35);
            api.draw.roundRect(ctx, -13, -8, 26, 16, 4, '#FB7185', '#9F1239', 1.8);
            api.draw.roundRect(ctx, -2, -8, 15, 16, 3, '#F8FAFC', '#64748B', 1.8);
            ctx.restore();
            api.draw.text(ctx, '橡皮擦', 724, ty + 28, 17, '#334155');
          } else {
            drawBead(ctx, 668, ty + 28, 15, t.hex, false);
            api.draw.text(ctx, t.name.slice(0, 3), 724, ty + 28, 18, '#1E293B');
          }
        });
      });
    }
  });

  // ===========================================================================
  // 075 夢幻生日蛋糕甜點店
  // ===========================================================================
  registerGame({
    id: 'g075',
    num: 75,
    title: '夢幻生日蛋糕甜點店',
    category: 'music_art',
    ages: ['3-6', '7-8', '9-10'],
    ageLabel: '幼稚園～中年級',
    sourceTag: 'YouTube 女孩最愛',
    icon: '🎂',
    bgmTrack: 8,
    rulesText: '看左邊客人小熊的點單，從下方吧台依序挑選蛋糕體、淋醬、水果與生日蠟燭！',
    setup(api) {
      const SPONGES = [
        { id: 'vanilla', name: '香草黃蛋糕', hex: '#FDE047', border: '#CA8A04' },
        { id: 'berry', name: '草莓粉蛋糕', hex: '#F9A8D4', border: '#DB2777' },
        { id: 'choco', name: '可可棕蛋糕', hex: '#A16207', border: '#713F12' },
        { id: 'sky', name: '藍莓藍蛋糕', hex: '#7DD3FC', border: '#0284C7' }
      ];
      const ICINGS = [
        { id: 'cream', name: '鮮奶白淋醬', hex: '#FFFBEB' },
        { id: 'pink', name: '草莓紅淋醬', hex: '#FB7185' },
        { id: 'dark', name: '濃黑巧淋醬', hex: '#451A03' },
        { id: 'mango', name: '芒果橘淋醬', hex: '#FB923C' }
      ];
      const FRUITS = [
        { id: 'straw', name: '紅草莓', isFruit: true },
        { id: 'cherry', name: '甜櫻桃', isFruit: true },
        { id: 'kiwi', name: '奇異果', isFruit: true },
        { id: 'blue', name: '藍莓果', isFruit: true }
      ];

      // 手繪精緻甜點鮮果裝飾（紅草莓、甜櫻桃、綠奇異果片、晶瑩藍莓果串，徹底消除藍莓符號缺字風險！）
      function drawCakeFruit(ctx, fruitId, cx, cy, size) {
        const r = size * 0.48;
        ctx.save();
        ctx.translate(cx, cy);
        if (fruitId === 'straw') {
          ctx.beginPath();
          ctx.moveTo(0, r * 0.9);
          ctx.bezierCurveTo(-r * 0.92, r * 0.3, -r * 0.82, -r * 0.62, 0, -r * 0.5);
          ctx.bezierCurveTo(r * 0.82, -r * 0.62, r * 0.92, r * 0.3, 0, r * 0.9);
          ctx.fillStyle = '#EF4444';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#991B1B';
          ctx.stroke();
          ctx.fillStyle = '#FEF08A';
          [[-0.28, 0], [0.28, 0], [0, 0.28], [-0.2, 0.48], [0.2, 0.48]].forEach(([sx, sy]) => {
            ctx.beginPath(); ctx.arc(r * sx, r * sy, 1.8, 0, Math.PI * 2); ctx.fill();
          });
          ctx.fillStyle = '#22C55E';
          [-0.38, 0, 0.38].forEach(lx => {
            ctx.beginPath(); ctx.ellipse(r * lx, -r * 0.54, r * 0.28, r * 0.14, 0, 0, Math.PI * 2); ctx.fill();
          });
        } else if (fruitId === 'cherry') {
          ctx.strokeStyle = '#15803D';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-r * 0.35, r * 0.2); ctx.quadraticCurveTo(-r * 0.1, -r * 0.7, r * 0.15, -r * 0.75);
          ctx.moveTo(r * 0.38, r * 0.25); ctx.quadraticCurveTo(r * 0.25, -r * 0.45, r * 0.15, -r * 0.75);
          ctx.stroke();
          ctx.fillStyle = '#4ADE80';
          ctx.beginPath(); ctx.ellipse(r * 0.38, -r * 0.68, r * 0.28, r * 0.12, 0.3, 0, Math.PI * 2); ctx.fill();
          [[-0.36, 0.32], [0.36, 0.36]].forEach(([bx, by]) => {
            api.draw.glossyBall(ctx, r * bx, r * by, r * 0.44, '#E11D48', '#881337');
          });
        } else if (fruitId === 'kiwi') {
          ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
          ctx.fillStyle = '#84CC16'; ctx.fill();
          ctx.lineWidth = 2.5; ctx.strokeStyle = '#78350F'; ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
          ctx.fillStyle = '#ECFCCB'; ctx.fill();
          ctx.fillStyle = '#1E293B';
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.54, Math.sin(a) * r * 0.54, 1.6, 0, Math.PI * 2); ctx.fill();
          }
        } else {
          // 晶瑩藍莓果串
          ctx.fillStyle = '#22C55E';
          ctx.beginPath(); ctx.ellipse(-r * 0.32, -r * 0.54, r * 0.32, r * 0.15, -0.4, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(r * 0.32, -r * 0.54, r * 0.32, r * 0.15, 0.4, 0, Math.PI * 2); ctx.fill();
          [[-0.34, 0.24, 0.46], [0.34, 0.24, 0.46], [0, -0.15, 0.5]].forEach(([bx, by, br]) => {
            const g = ctx.createRadialGradient(r * (bx - 0.12), r * (by - 0.12), 1, r * bx, r * by, r * br);
            g.addColorStop(0, '#93C5FD');
            g.addColorStop(0.5, '#2563EB');
            g.addColorStop(1, '#1E3A8A');
            ctx.beginPath(); ctx.arc(r * bx, r * by, r * br, 0, Math.PI * 2);
            ctx.fillStyle = g; ctx.fill();
            ctx.lineWidth = 1.5; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
          });
        }
        ctx.restore();
      }
      const CANDLES = [
        { id: 'red', name: '愛心紅蠟燭', hex: '#EF4444', top: '❤️' },
        { id: 'gold', name: '星星金蠟燭', hex: '#FACC15', top: '⭐' },
        { id: 'purple', name: '夢幻紫蠟燭', hex: '#A855F7', top: '👑' },
        { id: 'mint', name: '薄荷綠蠟燭', hex: '#10B981', top: '🍀' }
      ];

      const STEPS = [
        { key: 'sponge', label: '1. 蛋糕體', list: SPONGES },
        { key: 'icing', label: '2. 淋醬口味', list: ICINGS },
        { key: 'fruit', label: '3. 水果裝飾', list: FRUITS },
        { key: 'candle', label: '4. 生日蠟燭', list: CANDLES }
      ];

      const totalOrders = api.level <= 3 ? 1 : 2;
      let doneOrders = 0;
      let curStep = 0;
      let order = {};
      let cake = { sponge: null, icing: null, fruit: null, candle: null };
      let serving = false;
      let cakeBounce = 0;
      const sugarRings = [];

      function randomPick(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
      }

      function refreshBarHotspots() {
        api.clearHotspots();
        const stepObj = STEPS[curStep];
        stepObj.list.forEach((item, idx) => {
          const bx = 36 + idx * 186;
          api.addHotspot('item_' + idx, bx, 380, 170, 102, item.name, () => chooseIngredient(item), false);
        });
        STEPS.forEach((st, idx) => {
          api.addHotspot('tab_' + idx, 608, 36 + idx * 72, 168, 60, st.label, () => {
            if (!serving) {
              curStep = idx;
              api.sfx('click');
              refreshBarHotspots();
            }
          }, true);
        });
      }

      function newOrder() {
        serving = false;
        curStep = 0;
        order = {
          sponge: randomPick(SPONGES),
          icing: randomPick(ICINGS),
          fruit: randomPick(FRUITS),
          candle: randomPick(CANDLES)
        };
        cake = { sponge: null, icing: null, fruit: null, candle: null };
        api.setScore(`完成 ${doneOrders} / ${totalOrders} 個蛋糕`);
        api.setPrompt(`小熊點單：想要「${order.sponge.name}＋${order.icing.name}＋${order.fruit.name}＋${order.candle.name}」！`, true);
        refreshBarHotspots();
      }

      function chooseIngredient(item) {
        if (serving) return;
        const stepKey = STEPS[curStep].key;
        const wanted = order[stepKey];
        cake[stepKey] = item;

        if (item.id === wanted.id) {
          cakeBounce = 0.35;
          sugarRings.push({ x: 430, y: 225, color: item.hex || '#F472B6', life: 0.48, maxLife: 0.48 });
          api.sfx('correct');
          api.particles(430, 220, item.hex || '#F472B6', 18);
          api.popupText(430, 120, `${item.name} 放好囉！`, '#16A34A');
          api.speak(`好香喔！是${item.name}！`);

          // 檢查四項是否皆與訂單一致
          const allMatch = STEPS.every(s => cake[s.key] && cake[s.key].id === order[s.key].id);
          if (allMatch) {
            serving = true;
            doneOrders++;
            api.setScore(`完成 ${doneOrders} / ${totalOrders} 個蛋糕`);
            api.sfx('magic');
            if (typeof api.flash === 'function') api.flash('#FEF08A', 0.24);
            api.setTimeout(() => {
              if (doneOrders >= totalOrders) {
                api.winLevel(3, doneOrders * 50, '生日快樂！小熊吃到最美味的夢幻雙層蛋糕囉！');
              } else {
                newOrder();
              }
            }, 1250);
          } else {
            // 自動跳到下一個尚未正確的步驟
            for (let i = 1; i <= 4; i++) {
              const nextIdx = (curStep + i) % 4;
              const k = STEPS[nextIdx].key;
              if (!cake[k] || cake[k].id !== order[k].id) {
                curStep = nextIdx;
                break;
              }
            }
            refreshBarHotspots();
          }
        } else {
          api.sfx('bounce');
          api.popupText(430, 120, `小熊想要「${wanted.name}」喔`, '#E11D48');
          api.speak(`小熊點的是${wanted.name}喔，再換一個試試看！`);
        }
      }

      newOrder();

      api.onUpdate((dt) => {
        if (cakeBounce > 0) cakeBounce = Math.max(0, cakeBounce - dt);
        for (let i = sugarRings.length - 1; i >= 0; i--) {
          sugarRings[i].life -= dt;
          if (sugarRings[i].life <= 0) sugarRings.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'candy', elapsed);

        // 左側小熊客人與點單卡
        api.draw.roundRect(ctx, 22, 22, 232, 336, 22, '#FFFFFF', '#F472B6', 4);
        api.draw.emoji(ctx, '🐻', 76, 76 + Math.sin(elapsed * 4) * 5, 62);
        api.draw.text(ctx, '小熊的訂單', 165, 68, 21, '#BE185D');
        api.draw.text(ctx, '請幫我做這個蛋糕：', 138, 114, 16, '#64748B');

        const orderRows = [
          { label: order.sponge.name, color: order.sponge.hex, ok: cake.sponge && cake.sponge.id === order.sponge.id },
          { label: order.icing.name, color: order.icing.hex, ok: cake.icing && cake.icing.id === order.icing.id },
          { label: order.fruit.name, fruitId: order.fruit.id, ok: cake.fruit && cake.fruit.id === order.fruit.id },
          { label: order.candle.name, color: order.candle.hex, ok: cake.candle && cake.candle.id === order.candle.id }
        ];
        orderRows.forEach((r, i) => {
          const ry = 142 + i * 50;
          api.draw.roundRect(ctx, 36, ry, 204, 42, 12, r.ok ? '#DCFCE7' : '#FDF2F8', r.ok ? '#22C55E' : '#FBCFE8', 2.5);
          if (r.fruitId) {
            drawCakeFruit(ctx, r.fruitId, 60, ry + 21, 26);
          } else {
            api.draw.glossyBall(ctx, 60, ry + 21, 11, r.color, '#334155');
          }
          api.draw.text(ctx, r.label, 142, ry + 22, 17, '#1E293B');
          if (r.ok) api.draw.text(ctx, '✓', 224, ry + 22, 20, '#16A34A');
        });

        // 中央雙層生日蛋糕展示台（法式甜點櫥窗柔光聚光燈與完成慶祝光芒）
        api.draw.roundRect(ctx, 270, 22, 320, 336, 24, 'rgba(255,255,255,0.88)', '#FDE047', 4);
        ctx.save();
        const spotG = ctx.createLinearGradient(430, 24, 430, 336);
        spotG.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
        spotG.addColorStop(0.65, 'rgba(253, 224, 71, 0.08)');
        spotG.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = spotG;
        ctx.beginPath();
        ctx.moveTo(372, 24);
        ctx.lineTo(488, 24);
        ctx.lineTo(575, 340);
        ctx.lineTo(285, 340);
        ctx.closePath();
        ctx.fill();

        if (serving) {
          // 蛋糕完成旋轉星芒慶祝光束
          ctx.translate(430, 205);
          ctx.rotate(elapsed * 0.9);
          for (let r = 0; r < 10; r++) {
            const ang = (r * Math.PI) / 5;
            ctx.fillStyle = r % 2 === 0 ? 'rgba(253, 224, 71, 0.25)' : 'rgba(244, 114, 182, 0.18)';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, 138, ang, ang + 0.22);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();

        // 蛋糕本體彈性縮放動畫容器
        const bProg = cakeBounce > 0 ? Math.sin((cakeBounce / 0.35) * Math.PI) : 0;
        const cScaleX = 1 + bProg * 0.07;
        const cScaleY = 1 - bProg * 0.05;
        ctx.save();
        ctx.translate(430, 302);
        ctx.scale(cScaleX, cScaleY);
        ctx.translate(-430, -302);

        // 高腳銀色蛋糕托盤與蕾絲盤墊
        api.draw.roundRect(ctx, 405, 302, 50, 34, 8, '#CBD5E1', '#64748B', 3);
        api.draw.roundRect(ctx, 315, 294, 230, 18, 9, '#F1F5F9', '#64748B', 3);

        // 下層與上層海綿蛋糕體（加上香濃奶油夾心橫帶與立體擠花奶油花邊！）
        if (cake.sponge) {
          api.draw.roundRect(ctx, 332, 224, 196, 72, 16, cake.sponge.hex, cake.sponge.border, 4);
          api.draw.roundRect(ctx, 336, 258, 188, 10, 5, 'rgba(255,251,235,0.88)');
          api.draw.roundRect(ctx, 360, 158, 140, 70, 16, cake.sponge.hex, cake.sponge.border, 4);
          api.draw.roundRect(ctx, 364, 190, 132, 9, 4, 'rgba(255,251,235,0.88)');

          // 下層底座一圈立體擠花鮮奶油球花邊（9 朵蓬鬆奶油花＋粉紅糖珠）
          for (let p = 0; p < 9; p++) {
            const px = 342 + p * 22;
            api.draw.glossyBall(ctx, px, 293, 9.5, '#FFFDF9', '#FBCFE8');
            ctx.fillStyle = p % 2 === 0 ? '#F472B6' : '#38BDF8';
            ctx.beginPath(); ctx.arc(px, 292, 2.2, 0, Math.PI * 2); ctx.fill();
          }
          // 上下層交界處一圈立體擠花鮮奶油花邊（7 朵蓬鬆奶油花）
          for (let p = 0; p < 7; p++) {
            const px = 366 + p * 21.3;
            api.draw.glossyBall(ctx, px, 225, 8.5, '#FFFDF9', '#FBCFE8');
          }
        } else {
          api.draw.roundRect(ctx, 332, 224, 196, 72, 16, 'rgba(226,232,240,0.55)', '#94A3B8', 2);
          api.draw.text(ctx, '點下方選蛋糕體', 430, 260, 18, '#64748B');
        }

        // 波浪垂墜淋醬
        if (cake.icing) {
          ctx.save();
          ctx.fillStyle = cake.icing.hex;
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 2.5;
          // 下層淋醬水滴
          api.draw.roundRect(ctx, 332, 222, 196, 22, 10, cake.icing.hex, 'rgba(0,0,0,0.18)', 2);
          for (let d = 0; d < 6; d++) {
            api.draw.roundRect(ctx, 344 + d * 31, 234, 16, 18 + (d % 2) * 8, 8, cake.icing.hex);
          }
          // 上層淋醬水滴
          api.draw.roundRect(ctx, 360, 156, 140, 20, 10, cake.icing.hex, 'rgba(0,0,0,0.18)', 2);
          for (let d = 0; d < 4; d++) {
            api.draw.roundRect(ctx, 372 + d * 33, 168, 15, 16 + (d % 2) * 7, 7, cake.icing.hex);
          }
          ctx.restore();
        }

        // 水果裝飾圈（搭配小朵奶油擠花底座）
        if (cake.fruit) {
          [352, 404, 456, 508].forEach(fx => {
            api.draw.glossyBall(ctx, fx, 224, 7, '#FFFFFF');
            drawCakeFruit(ctx, cake.fruit.id, fx, 218, 25);
          });
          [382, 430, 478].forEach(fx => {
            api.draw.glossyBall(ctx, fx, 158, 7, '#FFFFFF');
            drawCakeFruit(ctx, cake.fruit.id, fx, 152, 25);
          });
        }

        // 發光生日蠟燭與溫暖燭光搖曳光暈
        if (cake.candle) {
          [402, 430, 458].forEach((cx, i) => {
            api.draw.roundRect(ctx, cx - 6, 108, 12, 50, 5, cake.candle.hex, '#FFFFFF', 2);
            const flicker = Math.sin(elapsed * 12 + i * 2) * 3;
            const glowR = Math.max(10, 28 + Math.sin(elapsed * 14 + i) * 4);
            const fg = ctx.createRadialGradient(cx, 96, 2, cx, 96, glowR);
            fg.addColorStop(0, 'rgba(254, 240, 138, 0.75)');
            fg.addColorStop(0.55, 'rgba(251, 146, 60, 0.25)');
            fg.addColorStop(1, 'rgba(251, 146, 60, 0)');
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.arc(cx, 96, glowR, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FACC15';
            ctx.beginPath();
            ctx.ellipse(cx + flicker * 0.4, 96, 7, 12, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#F97316';
            ctx.beginPath();
            ctx.arc(cx, 99, 4, 0, Math.PI * 2);
            ctx.fill();
          });
          api.draw.emoji(ctx, cake.candle.top, 430, 132, 22);
        }
        ctx.restore();

        // 放好食材的糖粉星光擴散波紋
        sugarRings.forEach(sr => {
          const p = 1 - sr.life / (sr.maxLife || 0.48);
          const alpha = Math.max(0, 1 - p);
          const r = Math.max(1, 22 + p * 98);
          ctx.save();
          ctx.globalAlpha = alpha * 0.72;
          ctx.strokeStyle = sr.color;
          ctx.lineWidth = Math.max(1.5, 5 * alpha);
          ctx.beginPath();
          ctx.arc(sr.x, sr.y, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 右側步驟切換標籤
        STEPS.forEach((st, idx) => {
          const ty = 36 + idx * 72;
          const isCur = curStep === idx;
          const isOk = cake[st.key] && cake[st.key].id === order[st.key].id;
          api.draw.roundRect(
            ctx,
            608,
            ty,
            168,
            60,
            16,
            isCur ? '#FCE7F3' : '#FFFFFF',
            isCur ? '#EC4899' : (isOk ? '#22C55E' : '#CBD5E1'),
            isCur ? 4 : 2.5
          );
          api.draw.text(ctx, `${st.label}${isOk ? ' ✓' : ''}`, 692, ty + 30, 18, '#1E293B');
        });

        // 下方材料吧台
        api.draw.roundRect(ctx, 20, 368, 760, 120, 22, 'rgba(255,255,255,0.92)', '#F9A8D4', 4);
        const curList = STEPS[curStep].list;
        curList.forEach((item, idx) => {
          const bx = 36 + idx * 186;
          api.draw.roundRect(ctx, bx, 380, 170, 96, 18, '#FFF1F2', '#FB7185', 3);
          if (item.isFruit) {
            drawCakeFruit(ctx, item.id, bx + 85, 415, 42);
          } else {
            api.draw.glossyBall(ctx, bx + 85, 414, 22, item.hex, '#334155');
            if (item.top) api.draw.emoji(ctx, item.top, bx + 85, 414, 20);
          }
          api.draw.text(ctx, item.name, bx + 85, 456, 17, '#1E293B');
        });
      });
    }
  });

  // ===========================================================================
  // 076 夜空煙火節奏大師
  // ===========================================================================
  registerGame({
    id: 'g076',
    num: 76,
    title: '夜空煙火節奏大師',
    category: 'music_art',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 3–12歲',
    sourceTag: '絢麗粒子爆款',
    icon: '🎆',
    bgmTrack: 4,
    rulesText: '趁升空的彩色煙火彈進入上方發光虛線圓圈時點擊引爆，綻放絢麗大煙火！',
    setup(api) {
      const FW_COLORS = [
        { name: '紅寶石煙火', hex: '#FB7185', sub: '#FDE047', midi: 72 },
        { name: '黃金星煙火', hex: '#FACC15', sub: '#FB923C', midi: 74 },
        { name: '翡翠綠煙火', hex: '#4ADE80', sub: '#38BDF8', midi: 76 },
        { name: '銀河藍煙火', hex: '#38BDF8', sub: '#A78BFA', midi: 79 },
        { name: '紫羅蘭煙火', hex: '#C084FC', sub: '#F472B6', midi: 81 }
      ];

      const lv = api.level;
      const goal = 6 + lv * 2;
      let bloomed = 0;
      let spawnTimer = 0.2;
      const rockets = [];
      const sparks = [];
      const burstRings = [];
      const skyGlows = [];
      const rocketEmbers = [];

      api.setScore(`0 / ${goal} 朵大煙火`);
      api.setPrompt('當煙火彈升進發光虛線圈時點一下，綻放滿天璀璨大煙火！', true);

      function spawnRocket() {
        const c = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
        const x = 110 + Math.random() * (api.W - 220);
        const targetY = 120 + Math.random() * 95;
        rockets.push({
          x,
          y: 445,
          targetY,
          vy: 135 + lv * 11 + Math.random() * 25,
          data: c,
          style: Math.random() < 0.35 ? 'star' : (Math.random() < 0.65 ? 'chrysanthemum' : 'ring'),
          emberAcc: 0
        });
      }

      function explodeFirework(rk, isPerfect) {
        bloomed++;
        api.note(rk.data.midi, 0.45, 'triangle');
        api.note(rk.data.midi + 4, 0.35, 'sine');
        api.sfx('magic');
        if (isPerfect) {
          if (typeof api.hitstop === 'function') api.hitstop(0.02);
          if (typeof api.flash === 'function') api.flash(rk.data.hex, 0.16);
          if (typeof api.shake === 'function') api.shake(3.5);
        } else if (typeof api.shake === 'function') {
          api.shake(1.8);
        }

        // 夜空璀璨光暈與雙層擴散光波環
        skyGlows.push({ x: rk.x, y: rk.y, r: isPerfect ? 185 : 135, color: rk.data.hex, life: 0.55, maxLife: 0.55 });
        burstRings.push({ x: rk.x, y: rk.y, r: 10, maxR: isPerfect ? 128 : 92, color: rk.data.hex, life: 0.48, maxLife: 0.48 });
        if (isPerfect) {
          burstRings.push({ x: rk.x, y: rk.y, r: 6, maxR: 88, color: '#FEF08A', life: 0.36, maxLife: 0.36 });
        }

        // 第一層：外圈璀璨長拖尾菊花／星芒主煙火
        const outerCount = isPerfect ? 34 : 24;
        for (let i = 0; i < outerCount; i++) {
          const ang = (i / outerCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.06;
          const starMod = rk.style === 'star' ? (0.68 + 0.42 * Math.cos(ang * 5)) : (0.9 + Math.random() * 0.22);
          const spd = (isPerfect ? 198 : 152) * starMod;
          sparks.push({
            x: rk.x,
            y: rk.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            color: i % 2 === 0 ? rk.data.hex : rk.data.sub,
            life: 1.25 + Math.random() * 0.25,
            maxLife: 1.5,
            r: isPerfect ? 4.4 : 3.6,
            drag: 0.955,
            gravity: 56,
            twinkle: true,
            trail: [{ x: rk.x, y: rk.y }]
          });
        }

        // 第二層：內圈對比珠寶色花蕊煙火（多層次核心綻放）
        const innerCount = isPerfect ? 18 : 12;
        for (let i = 0; i < innerCount; i++) {
          const ang = (i / innerCount) * Math.PI * 2 + 0.14;
          const spd = (isPerfect ? 102 : 78) * (0.88 + Math.random() * 0.2);
          sparks.push({
            x: rk.x,
            y: rk.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            color: i % 2 === 0 ? '#FFFFFF' : rk.data.sub,
            life: 0.85 + Math.random() * 0.2,
            maxLife: 1.05,
            r: 3.0,
            drag: 0.94,
            gravity: 34,
            twinkle: false,
            trail: [{ x: rk.x, y: rk.y }]
          });
        }

        // 第三層：完美時機專屬璀璨金粉閃爍星雨
        if (isPerfect) {
          for (let i = 0; i < 16; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 40 + Math.random() * 140;
            sparks.push({
              x: rk.x,
              y: rk.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 20,
              color: '#FEF08A',
              life: 1.35 + Math.random() * 0.35,
              maxLife: 1.7,
              r: 2.6,
              drag: 0.965,
              gravity: 70,
              twinkle: true,
              trail: [{ x: rk.x, y: rk.y }]
            });
          }
        }
        api.popupText(rk.x, rk.y - 24, isPerfect ? '🎆 完美大煙火！' : '✨ 漂亮綻放！', rk.data.hex);
        api.setScore(`${bloomed} / ${goal} 朵大煙火`);

        if (bloomed >= goal) {
          api.setTimeout(() => {
            api.winLevel(3, bloomed * 20, `哇！夜空綻放了 ${bloomed} 朵超美的節奏煙火！`);
          }, 650);
        }
      }

      api.onPointerDown((px, py) => {
        if (bloomed >= goal) return;
        for (let i = rockets.length - 1; i >= 0; i--) {
          const rk = rockets[i];
          const hitRocket = Math.hypot(px - rk.x, py - rk.y) <= 58;
          const hitRing = Math.hypot(px - rk.x, py - rk.targetY) <= 58;
          if (hitRocket || hitRing) {
            const distToTarget = Math.abs(rk.y - rk.targetY);
            if (distToTarget <= 85 || rk.y <= rk.targetY + 45) {
              const isPerfect = distToTarget <= 34;
              rockets.splice(i, 1);
              explodeFirework(rk, isPerfect);
            } else {
              api.sfx('hover');
              api.popupText(rk.x, rk.y - 25, '再等它升進圈圈喔！', '#BAE6FD');
            }
            break;
          }
        }
      });

      api.onUpdate((dt) => {
        spawnTimer -= dt;
        if (spawnTimer <= 0 && rockets.length < 4 && bloomed < goal) {
          spawnRocket();
          spawnTimer = Math.max(0.65, 1.3 - lv * 0.05);
        }

        for (let i = rockets.length - 1; i >= 0; i--) {
          const rk = rockets[i];
          rk.y -= rk.vy * dt;
          rk.emberAcc = (rk.emberAcc || 0) + dt;
          if (rk.emberAcc >= 0.035) {
            rk.emberAcc = 0;
            rocketEmbers.push({
              x: rk.x + (Math.random() - 0.5) * 6,
              y: rk.y + 12,
              vx: (Math.random() - 0.5) * 28,
              vy: 28 + Math.random() * 32,
              color: Math.random() < 0.5 ? '#FEF08A' : rk.data.hex,
              life: 0.4,
              maxLife: 0.4
            });
          }
          if (rk.y < rk.targetY - 75) {
            rockets.splice(i, 1);
            api.popupText(rk.x, rk.targetY, '飛太高熄滅囉', '#94A3B8');
          }
        }

        for (let i = rocketEmbers.length - 1; i >= 0; i--) {
          const e = rocketEmbers[i];
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.life -= dt;
          if (e.life <= 0) rocketEmbers.splice(i, 1);
        }

        for (let i = burstRings.length - 1; i >= 0; i--) {
          burstRings[i].life -= dt;
          if (burstRings[i].life <= 0) burstRings.splice(i, 1);
        }
        for (let i = skyGlows.length - 1; i >= 0; i--) {
          skyGlows[i].life -= dt;
          if (skyGlows[i].life <= 0) skyGlows.splice(i, 1);
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          if (s.trail) {
            s.trail.push({ x: s.x, y: s.y });
            if (s.trail.length > 7) s.trail.shift();
          }
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          const drag = s.drag || 0.96;
          s.vx *= drag;
          s.vy = s.vy * drag + (s.gravity || 48) * dt;
          s.life -= dt;
          if (s.life <= 0) sparks.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'space', elapsed);

        // 節慶跨年城市探照燈掃射光束
        ctx.save();
        [
          { bx: 185, sway: Math.sin(elapsed * 0.7) * 140, col: 'rgba(56, 189, 248, 0.11)' },
          { bx: 610, sway: Math.cos(elapsed * 0.65) * 140, col: 'rgba(244, 114, 182, 0.11)' }
        ].forEach(sl => {
          const sg = ctx.createLinearGradient(sl.bx, 445, sl.bx + sl.sway, 20);
          sg.addColorStop(0, sl.col);
          sg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.moveTo(sl.bx - 12, 445);
          ctx.lineTo(sl.bx + 12, 445);
          ctx.lineTo(sl.bx + sl.sway + 72, 0);
          ctx.lineTo(sl.bx + sl.sway - 72, 0);
          ctx.closePath();
          ctx.fill();
        });

        // 煙火綻放瞬間照亮夜空的柔和彩色光暈
        skyGlows.forEach(gl => {
          const alpha = Math.max(0, gl.life / (gl.maxLife || 0.55));
          const rad = Math.max(10, gl.r * (1.2 - alpha * 0.25));
          const g = ctx.createRadialGradient(gl.x, gl.y, 4, gl.x, gl.y, rad);
          g.addColorStop(0, gl.color);
          g.addColorStop(1, 'rgba(15, 23, 42, 0)');
          ctx.globalAlpha = alpha * 0.32;
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(gl.x, gl.y, rad, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();

        // 城市夜景高樓剪影（涵蓋 16:9 左右延展區）
        ctx.fillStyle = '#0F172A';
        const buildings = [
          [-55, 442, 60, 58], [0, 435, 75, 65], [70, 412, 62, 88], [130, 442, 85, 58],
          [215, 398, 54, 102], [268, 432, 95, 68], [362, 372, 46, 128],
          [408, 425, 88, 75], [495, 405, 66, 95], [560, 438, 92, 62],
          [650, 410, 70, 90], [718, 435, 85, 65], [798, 426, 65, 74]
        ];
        buildings.forEach(b => ctx.fillRect(b[0], b[1], b[2], b[3]));
        // 101 尖塔裝飾、塔頂閃爍紅燈與城市萬家燈火小窗戶
        ctx.fillRect(382, 344, 6, 30);
        ctx.fillStyle = Math.sin(elapsed * 4.5) > 0 ? '#FB7185' : '#FEF08A';
        ctx.beginPath(); ctx.arc(385, 342, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(254, 240, 138, 0.68)';
        buildings.forEach((b, bi) => {
          for (let wy = b[1] + 10; wy < 488; wy += 16) {
            for (let wx = b[0] + 10; wx < b[0] + b[2] - 12; wx += 15) {
              if ((wx + wy + bi) % 3 !== 0) ctx.fillRect(wx, wy, 6, 8);
            }
          }
        });

        // 綻放瞬發衝擊光波環
        burstRings.forEach(br => {
          const p = 1 - br.life / (br.maxLife || 0.48);
          const alpha = Math.max(0, 1 - p);
          const r = Math.max(1, br.r + (br.maxR - br.r) * p);
          ctx.save();
          ctx.globalAlpha = alpha * 0.78;
          ctx.strokeStyle = br.color;
          ctx.lineWidth = Math.max(1.5, 5.5 * alpha);
          ctx.beginPath();
          ctx.arc(br.x, br.y, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 綻放中的多層次璀璨拖尾煙火火花
        ctx.save();
        ctx.lineCap = 'round';
        sparks.forEach(s => {
          const normLife = Math.max(0, Math.min(1, s.life / (s.maxLife || 1.2)));
          const twinkleMul = (s.twinkle && normLife < 0.45) ? (0.45 + 0.55 * Math.abs(Math.sin(elapsed * 28 + s.x))) : 1;
          const alpha = normLife * twinkleMul;
          if (alpha <= 0.02) return;

          // 發光漸淡彗星拖尾
          if (s.trail && s.trail.length >= 2) {
            ctx.globalAlpha = alpha * 0.52;
            ctx.strokeStyle = s.color;
            ctx.lineWidth = Math.max(1.2, s.r * 1.15 * normLife);
            ctx.beginPath();
            ctx.moveTo(s.trail[0].x, s.trail[0].y);
            for (let ti = 1; ti < s.trail.length; ti++) {
              ctx.lineTo(s.trail[ti].x, s.trail[ti].y);
            }
            ctx.lineTo(s.x, s.y);
            ctx.stroke();
          }

          // 外層彩色霓虹光暈＋中心亮白星核
          const curR = Math.max(0.8, s.r * (0.45 + 0.55 * normLife));
          ctx.globalAlpha = alpha * 0.35;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, curR * 2.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = alpha;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, curR, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(s.x, s.y, Math.max(0.6, curR * 0.46), 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();

        // 升空煙火彈飄散火星餘燼
        rocketEmbers.forEach(e => {
          const alpha = Math.max(0, e.life / (e.maxLife || 0.4));
          ctx.save();
          ctx.globalAlpha = alpha * 0.85;
          ctx.fillStyle = e.color;
          ctx.beginPath();
          ctx.arc(e.x, e.y, Math.max(0.8, 2.8 * alpha), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 升空煙火彈與發光節奏目標虛線圓圈
        rockets.forEach(rk => {
          const dist = Math.abs(rk.y - rk.targetY);
          const inZone = dist <= 55;
          const ringR = Math.max(8, inZone ? 44 + Math.sin(elapsed * 14) * 4 : 40);

          // 上方發光目標虛線圓圈與靠近時的脈動外光環
          ctx.save();
          if (inZone) {
            const targetGlow = ctx.createRadialGradient(rk.x, rk.targetY, 4, rk.x, rk.targetY, ringR + 14);
            targetGlow.addColorStop(0, 'rgba(74, 222, 128, 0.32)');
            targetGlow.addColorStop(1, 'rgba(74, 222, 128, 0)');
            ctx.fillStyle = targetGlow;
            ctx.beginPath();
            ctx.arc(rk.x, rk.targetY, ringR + 14, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = inZone ? '#4ADE80' : rk.data.hex;
          ctx.lineWidth = inZone ? 4.5 : 3;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.arc(rk.x, rk.targetY, ringR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          if (inZone) {
            api.draw.text(ctx, '點我！', rk.x, rk.targetY, 17, '#FEF08A', 'center', '#14532D', 3);
          }
          ctx.restore();

          // 煙火彈雙層尾焰與發光彈體
          ctx.save();
          const tailGrad = ctx.createLinearGradient(rk.x, rk.y, rk.x, rk.y + 54);
          tailGrad.addColorStop(0, '#FFFFFF');
          tailGrad.addColorStop(0.28, rk.data.hex);
          tailGrad.addColorStop(1, 'rgba(250,204,21,0)');
          ctx.strokeStyle = tailGrad;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(rk.x, rk.y);
          ctx.lineTo(rk.x, rk.y + 54);
          ctx.stroke();
          api.draw.glossyBall(ctx, rk.x, rk.y, 15, rk.data.hex, '#FFFFFF');
          ctx.restore();
        });
      });
    }
  });

  // ===========================================================================
  // 077 百變派對換裝秀
  // ===========================================================================
  registerGame({
    id: 'g077',
    num: 77,
    title: '百變派對換裝秀',
    category: 'music_art',
    ages: ['3-6', '7-8', '9-10'],
    ageLabel: '幼稚園～中年級',
    sourceTag: '人氣換裝爆款',
    icon: '👗',
    bgmTrack: 9,
    rulesText: '看今天的外出情境任務，幫可愛娃娃挑選最適合的帽子、上衣與隨身配件！',
    setup(api) {
      const THEMES = [
        {
          id: 'snow', title: '去下雪的地方穿暖暖', bg: 'snow',
          hat: { themeId: 'snow', name: '保暖毛線帽', color: '#EF4444' },
          top: { themeId: 'snow', name: '厚暖羽絨衣', color: '#FB7185' },
          acc: { themeId: 'snow', name: '防風暖手套', color: '#F97316' }
        },
        {
          id: 'beach', title: '去陽光海灘玩水囉', bg: 'ocean',
          hat: { themeId: 'beach', name: '遮陽大草帽', color: '#FACC15' },
          top: { themeId: 'beach', name: '清涼花泳裝', color: '#38BDF8' },
          acc: { themeId: 'beach', name: '造型太陽鏡', color: '#0EA5E9' }
        },
        {
          id: 'royal', title: '參加皇家舞會派對', bg: 'candy',
          hat: { themeId: 'royal', name: '閃亮鑽石冠', color: '#FACC15' },
          top: { themeId: 'royal', name: '蓬蓬公主裙', color: '#EC4899' },
          acc: { themeId: 'royal', name: '星光仙女棒', color: '#A855F7' }
        },
        {
          id: 'fire', title: '英勇消防員出任務', bg: 'sunny',
          hat: { themeId: 'fire', name: '消防安全盔', color: '#EF4444' },
          top: { themeId: 'fire', name: '防火反光衣', color: '#EA580C' },
          acc: { themeId: 'fire', name: '紅色滅火器', color: '#DC2626' }
        },
        {
          id: 'space', title: '太空人星際探險', bg: 'space',
          hat: { themeId: 'space', name: '透明太空盔', color: '#93C5FD' },
          top: { themeId: 'space', name: '白色宇航服', color: '#E2E8F0' },
          acc: { themeId: 'space', name: '探索小火箭', color: '#38BDF8' }
        },
        {
          id: 'chef', title: '小小甜點主廚烘烤日', bg: 'wood',
          hat: { themeId: 'chef', name: '主廚高高帽', color: '#F8FAFC' },
          top: { themeId: 'chef', name: '料理白圍裙', color: '#FDBA74' },
          acc: { themeId: 'chef', name: '香甜平底鍋', color: '#F59E0B' }
        },
        {
          id: 'camp', title: '森林露營大探險', bg: 'meadow',
          hat: { themeId: 'camp', name: '森林探險帽', color: '#22C55E' },
          top: { themeId: 'camp', name: '多袋登山服', color: '#16A34A' },
          acc: { themeId: 'camp', name: '森林指南針', color: '#84CC16' }
        },
        {
          id: 'rock', title: '搖滾演唱會大巨星', bg: 'night',
          hat: { themeId: 'rock', name: '炫酷耳機帽', color: '#A855F7' },
          top: { themeId: 'rock', name: '閃亮搖滾衣', color: '#D946EF' },
          acc: { themeId: 'rock', name: '搖滾電吉他', color: '#EC4899' }
        },
        {
          id: 'rain', title: '雨天出門開心踩水坑', bg: 'ocean',
          hat: { themeId: 'rain', name: '小鴨防水帽', color: '#FACC15' },
          top: { themeId: 'rain', name: '亮黃小雨衣', color: '#EAB308' },
          acc: { themeId: 'rain', name: '彩虹大雨傘', color: '#8B5CF6' }
        },
        {
          id: 'magic', title: '魔法學院奇幻開學日', bg: 'space',
          hat: { themeId: 'magic', name: '尖頂巫師帽', color: '#6366F1' },
          top: { themeId: 'magic', name: '星辰魔法袍', color: '#7C3AED' },
          acc: { themeId: 'magic', name: '發光水晶球', color: '#C084FC' }
        }
      ];

      // 全手繪 30 款精緻派對帽飾、禮服上衣與隨身配件插畫（100% 跨平台一致、零方塊字！）
      function drawFashionItem(ctx, partKey, themeId, cx, cy, size) {
        const r = size * 0.5;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        if (partKey === 'hat') {
          if (themeId === 'snow') {
            // 絨毛球紅白保暖毛線帽
            ctx.beginPath(); ctx.arc(0, r * 0.15, r * 0.72, Math.PI, 0); ctx.closePath();
            ctx.fillStyle = '#EF4444'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#991B1B'; ctx.stroke();
            api.draw.roundRect(ctx, -r * 0.8, r * 0.05, r * 1.6, r * 0.34, r * 0.16, '#FFFBEB', '#CBD5E1', 2);
            api.draw.glossyBall(ctx, 0, -r * 0.65, r * 0.28, '#FFFFFF', '#CBD5E1');
          } else if (themeId === 'beach') {
            // 蝴蝶結陽光大草帽
            ctx.fillStyle = '#FDE047'; ctx.strokeStyle = '#B45309'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.ellipse(0, r * 0.22, r * 1.02, r * 0.32, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.arc(0, r * 0.12, r * 0.56, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
            api.draw.roundRect(ctx, -r * 0.56, r * 0.02, r * 1.12, r * 0.18, 4, '#FB7185');
          } else if (themeId === 'royal') {
            // 鑲嵌紅寶石黃金鑽石皇冠
            ctx.fillStyle = '#FACC15'; ctx.strokeStyle = '#B45309'; ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-r * 0.75, r * 0.35);
            ctx.lineTo(-r * 0.82, -r * 0.32);
            ctx.lineTo(-r * 0.38, r * 0.02);
            ctx.lineTo(0, -r * 0.58);
            ctx.lineTo(r * 0.38, r * 0.02);
            ctx.lineTo(r * 0.82, -r * 0.32);
            ctx.lineTo(r * 0.75, r * 0.35);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
            api.draw.glossyBall(ctx, 0, r * 0.08, r * 0.18, '#EC4899', '#FFFFFF');
            api.draw.glossyBall(ctx, -r * 0.46, r * 0.14, r * 0.12, '#38BDF8', '#FFFFFF');
            api.draw.glossyBall(ctx, r * 0.46, r * 0.14, r * 0.12, '#38BDF8', '#FFFFFF');
          } else if (themeId === 'fire') {
            // 金徽章紅色消防安全盔
            ctx.fillStyle = '#EF4444'; ctx.strokeStyle = '#991B1B'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(0, r * 0.18, r * 0.72, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
            api.draw.roundRect(ctx, -r * 0.92, r * 0.12, r * 1.84, r * 0.22, 6, '#DC2626', '#991B1B', 2);
            api.draw.star(ctx, 0, -r * 0.14, r * 0.28, r * 0.14, 5, '#FACC15', '#FFFFFF');
          } else if (themeId === 'space') {
            // 星環天線透明太空頭盔
            ctx.strokeStyle = '#64748B'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(0, -r * 0.72); ctx.lineTo(0, -r * 0.96); ctx.stroke();
            api.draw.glossyBall(ctx, 0, -r * 0.98, r * 0.14, '#38BDF8', '#FFFFFF');
            ctx.fillStyle = '#F8FAFC'; ctx.strokeStyle = '#475569'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            const vg = ctx.createLinearGradient(-r * 0.5, -r * 0.4, r * 0.5, r * 0.4);
            vg.addColorStop(0, '#38BDF8'); vg.addColorStop(1, '#1D4ED8');
            api.draw.roundRect(ctx, -r * 0.54, -r * 0.34, r * 1.08, r * 0.64, r * 0.28, vg, '#FFFFFF', 2);
          } else if (themeId === 'chef') {
            // 雲朵蓬鬆主廚高帽
            ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 2.5;
            [[-0.38, -0.22, 0.38], [0.38, -0.22, 0.38], [0, -0.38, 0.44]].forEach(([bx, by, br]) => {
              ctx.beginPath(); ctx.arc(r * bx, r * by, r * br, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            });
            api.draw.roundRect(ctx, -r * 0.58, r * 0.02, r * 1.16, r * 0.42, 6, '#F8FAFC', '#94A3B8', 2.5);
          } else if (themeId === 'camp') {
            // 森林探險遮陽帽
            ctx.fillStyle = '#22C55E'; ctx.strokeStyle = '#14532D'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(0, r * 0.16, r * 0.68, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
            api.draw.roundRect(ctx, -r * 0.68, r * 0.1, r * 1.56, r * 0.2, 6, '#16A34A', '#14532D', 2);
            api.draw.star(ctx, -r * 0.08, -r * 0.14, r * 0.24, r * 0.11, 5, '#FEF08A');
          } else if (themeId === 'rock') {
            // 炫酷霓虹貓耳耳機
            ctx.strokeStyle = '#7E22CE'; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.arc(0, r * 0.16, r * 0.72, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
            ctx.fillStyle = '#EC4899';
            ctx.beginPath(); ctx.moveTo(-r * 0.52, -r * 0.38); ctx.lineTo(-r * 0.36, -r * 0.78); ctx.lineTo(-r * 0.18, -r * 0.5); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(r * 0.52, -r * 0.38); ctx.lineTo(r * 0.36, -r * 0.78); ctx.lineTo(r * 0.18, -r * 0.5); ctx.closePath(); ctx.fill();
            api.draw.roundRect(ctx, -r * 0.88, -r * 0.06, r * 0.3, r * 0.52, 8, '#A855F7', '#FFFFFF', 2);
            api.draw.roundRect(ctx, r * 0.58, -r * 0.06, r * 0.3, r * 0.52, 8, '#A855F7', '#FFFFFF', 2);
          } else if (themeId === 'rain') {
            // 小黃鴨呆萌防水帽
            ctx.fillStyle = '#FACC15'; ctx.strokeStyle = '#A16207'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(0, r * 0.18, r * 0.72, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
            api.draw.roundRect(ctx, -r * 0.86, r * 0.14, r * 1.72, r * 0.2, 8, '#EAB308', '#A16207', 2);
            ctx.fillStyle = '#F97316';
            ctx.beginPath(); ctx.ellipse(0, -r * 0.02, r * 0.28, r * 0.13, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#1E293B';
            ctx.beginPath(); ctx.arc(-r * 0.28, -r * 0.22, 3.2, 0, Math.PI * 2); ctx.arc(r * 0.28, -r * 0.22, 3.2, 0, Math.PI * 2); ctx.fill();
          } else {
            // 星月尖頂巫師帽
            ctx.fillStyle = '#4F46E5'; ctx.strokeStyle = '#312E81'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.ellipse(0, r * 0.32, r * 0.95, r * 0.24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-r * 0.62, r * 0.28);
            ctx.lineTo(r * 0.12, -r * 0.82);
            ctx.lineTo(r * 0.62, r * 0.28);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
            api.draw.star(ctx, 0, -r * 0.06, r * 0.24, r * 0.11, 5, '#FDE047');
          }
        } else if (partKey === 'top') {
          // 精緻立體禮服／套裝剪裁繪圖
          const isDress = themeId === 'royal' || themeId === 'magic' || themeId === 'chef';
          const mainCol = {
            snow: '#FB7185', beach: '#38BDF8', royal: '#EC4899', fire: '#EA580C', space: '#F1F5F9',
            chef: '#FFFBEB', camp: '#16A34A', rock: '#D946EF', rain: '#FACC15', magic: '#6D28D9'
          }[themeId] || '#EC4899';

          // 袖子
          api.draw.roundRect(ctx, -r * 0.92, -r * 0.56, r * 0.42, r * 0.68, 8, mainCol, '#1E293B', 2.2);
          api.draw.roundRect(ctx, r * 0.5, -r * 0.56, r * 0.42, r * 0.68, 8, mainCol, '#1E293B', 2.2);

          // 衣身／蓬蓬裙主體
          ctx.beginPath();
          ctx.moveTo(-r * 0.54, -r * 0.62);
          ctx.lineTo(r * 0.54, -r * 0.62);
          ctx.lineTo(isDress ? r * 0.88 : r * 0.64, r * 0.72);
          ctx.lineTo(isDress ? -r * 0.88 : -r * 0.64, r * 0.72);
          ctx.closePath();
          ctx.fillStyle = mainCol;
          ctx.fill();
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = '#1E293B';
          ctx.stroke();

          // 各主題專屬服裝細節
          if (themeId === 'snow') {
            api.draw.roundRect(ctx, -r * 0.56, -r * 0.68, r * 1.12, r * 0.24, 8, '#FFFFFF', '#CBD5E1', 2);
            ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(-r * 0.56, -r * 0.12); ctx.lineTo(r * 0.56, -r * 0.12); ctx.moveTo(-r * 0.6, r * 0.28); ctx.lineTo(r * 0.6, r * 0.28); ctx.stroke();
          } else if (themeId === 'beach') {
            api.draw.star(ctx, -r * 0.2, 0, r * 0.22, r * 0.11, 5, '#FEF08A');
            api.draw.star(ctx, r * 0.25, r * 0.3, r * 0.18, r * 0.09, 5, '#F472B6');
          } else if (themeId === 'royal') {
            // 公主裙蕾絲花邊與腰間蝴蝶結
            for (let lx = -0.68; lx <= 0.7; lx += 0.34) {
              api.draw.glossyBall(ctx, r * lx, r * 0.7, r * 0.18, '#FCE7F3', '#EC4899');
            }
            api.draw.roundRect(ctx, -r * 0.52, -r * 0.06, r * 1.04, r * 0.16, 4, '#FDE047');
            api.draw.star(ctx, 0, -r * 0.3, r * 0.24, r * 0.11, 5, '#FFFBEB');
          } else if (themeId === 'fire') {
            // 消防螢光黃反光條
            ctx.fillStyle = '#FDE047';
            ctx.fillRect(-r * 0.56, -r * 0.08, r * 1.12, r * 0.18);
            ctx.fillRect(-r * 0.6, r * 0.32, r * 1.2, r * 0.16);
          } else if (themeId === 'space') {
            api.draw.roundRect(ctx, -r * 0.34, -r * 0.28, r * 0.68, r * 0.44, 6, '#38BDF8', '#1E293B', 2);
            api.draw.glossyBall(ctx, -r * 0.14, -r * 0.06, r * 0.09, '#EF4444');
            api.draw.glossyBall(ctx, r * 0.14, -r * 0.06, r * 0.09, '#22C55E');
          } else if (themeId === 'chef') {
            api.draw.roundRect(ctx, -r * 0.38, r * 0.05, r * 0.76, r * 0.44, 8, '#FED7AA', '#EA580C', 2);
            api.draw.star(ctx, 0, r * 0.27, r * 0.18, r * 0.09, 5, '#EF4444');
          } else if (themeId === 'camp') {
            api.draw.roundRect(ctx, -r * 0.46, r * 0.08, r * 0.38, r * 0.38, 5, '#FEF08A', '#14532D', 1.8);
            api.draw.roundRect(ctx, r * 0.08, r * 0.08, r * 0.38, r * 0.38, 5, '#FEF08A', '#14532D', 1.8);
          } else if (themeId === 'rock') {
            api.draw.star(ctx, 0, r * 0.05, r * 0.42, r * 0.18, 5, '#FACC15', '#FFFFFF');
          } else if (themeId === 'rain') {
            [-0.28, 0.06, 0.4].forEach(by => api.draw.glossyBall(ctx, 0, r * by, r * 0.1, '#EA580C', '#FFFFFF'));
          } else {
            api.draw.star(ctx, -r * 0.24, 0, r * 0.2, r * 0.09, 5, '#FDE047');
            api.draw.star(ctx, r * 0.24, r * 0.32, r * 0.24, r * 0.1, 5, '#FDE047');
          }
        } else {
          // 隨身配件 (acc)
          if (themeId === 'snow') {
            // 保暖連指紅橘手套
            ctx.fillStyle = '#F97316'; ctx.strokeStyle = '#9A3412'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(0, -r * 0.08, r * 0.56, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.arc(r * 0.48, -r * 0.02, r * 0.24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            api.draw.roundRect(ctx, -r * 0.52, r * 0.32, r * 1.04, r * 0.32, 8, '#FFFBEB', '#CBD5E1', 2);
          } else if (themeId === 'beach') {
            // 酷炫星芒太陽眼鏡
            api.draw.roundRect(ctx, -r * 0.88, -r * 0.28, r * 0.78, r * 0.56, 10, '#0284C7', '#FDE047', 3);
            api.draw.roundRect(ctx, r * 0.1, -r * 0.28, r * 0.78, r * 0.56, 10, '#0284C7', '#FDE047', 3);
            ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(-r * 0.1, -r * 0.05); ctx.lineTo(r * 0.1, -r * 0.05); ctx.stroke();
          } else if (themeId === 'royal') {
            // 手繪璀璨天使翅膀星光仙女棒（純向量手繪，零破圖風險）
            ctx.strokeStyle = '#9333EA'; ctx.lineWidth = 5;
            ctx.beginPath(); ctx.moveTo(-r * 0.65, r * 0.72); ctx.lineTo(r * 0.22, -r * 0.15); ctx.stroke();
            ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#EC4899'; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.ellipse(-r * 0.08, -r * 0.28, r * 0.36, r * 0.16, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.ellipse(r * 0.42, r * 0.18, r * 0.36, r * 0.16, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            api.draw.star(ctx, r * 0.28, -r * 0.28, r * 0.52, r * 0.24, 5, '#FDE047', '#FFFFFF');
          } else if (themeId === 'fire') {
            // 紅色消防滅火器
            api.draw.roundRect(ctx, -r * 0.42, -r * 0.32, r * 0.84, r * 1.1, 10, '#DC2626', '#7F1D1D', 2.5);
            api.draw.roundRect(ctx, -r * 0.18, -r * 0.58, r * 0.36, r * 0.28, 4, '#334155');
            ctx.strokeStyle = '#1E293B'; ctx.lineWidth = 3.5;
            ctx.beginPath(); ctx.moveTo(r * 0.15, -r * 0.48); ctx.quadraticCurveTo(r * 0.72, -r * 0.4, r * 0.62, r * 0.25); ctx.stroke();
            api.draw.glossyBall(ctx, 0, -r * 0.05, r * 0.18, '#FEF08A', '#1E293B');
          } else if (themeId === 'space') {
            // 噴火星際探索小火箭
            ctx.fillStyle = '#EF4444';
            ctx.beginPath(); ctx.moveTo(-r * 0.62, r * 0.55); ctx.lineTo(0, -r * 0.1); ctx.lineTo(r * 0.62, r * 0.55); ctx.closePath(); ctx.fill();
            api.draw.roundRect(ctx, -r * 0.36, -r * 0.45, r * 0.72, r * 1.0, 14, '#F8FAFC', '#1E293B', 2.5);
            ctx.fillStyle = '#EF4444';
            ctx.beginPath(); ctx.moveTo(-r * 0.36, -r * 0.35); ctx.lineTo(0, -r * 0.88); ctx.lineTo(r * 0.36, -r * 0.35); ctx.closePath(); ctx.fill();
            api.draw.glossyBall(ctx, 0, 0, r * 0.2, '#38BDF8', '#1E293B');
          } else if (themeId === 'chef') {
            // 太陽蛋平底料理鍋
            ctx.strokeStyle = '#334155'; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.moveTo(r * 0.35, r * 0.35); ctx.lineTo(r * 0.88, r * 0.85); ctx.stroke();
            api.draw.glossyBall(ctx, -r * 0.08, -r * 0.05, r * 0.64, '#1E293B', '#64748B');
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath(); ctx.arc(-r * 0.08, -r * 0.05, r * 0.42, 0, Math.PI * 2); ctx.fill();
            api.draw.glossyBall(ctx, -r * 0.05, -r * 0.05, r * 0.2, '#FACC15');
          } else if (themeId === 'camp') {
            // 黃金森林指南針
            api.draw.glossyBall(ctx, 0, 0, r * 0.74, '#FACC15', '#92400E');
            api.draw.glossyBall(ctx, 0, 0, r * 0.56, '#FFFBEB', '#B45309');
            ctx.fillStyle = '#EF4444';
            ctx.beginPath(); ctx.moveTo(0, -r * 0.45); ctx.lineTo(r * 0.16, 0); ctx.lineTo(-r * 0.16, 0); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#3B82F6';
            ctx.beginPath(); ctx.moveTo(0, r * 0.45); ctx.lineTo(r * 0.16, 0); ctx.lineTo(-r * 0.16, 0); ctx.closePath(); ctx.fill();
          } else if (themeId === 'rock') {
            // 酷炫粉紅搖滾電吉他
            ctx.save(); ctx.rotate(-0.55);
            api.draw.roundRect(ctx, -r * 0.12, -r * 0.92, r * 0.24, r * 1.1, 4, '#78350F', '#1E293B', 2);
            ctx.fillStyle = '#EC4899'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.ellipse(0, r * 0.35, r * 0.56, r * 0.46, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            api.draw.glossyBall(ctx, 0, r * 0.35, r * 0.18, '#FDE047');
            ctx.restore();
          } else if (themeId === 'rain') {
            // 繽紛彩虹大雨傘
            ctx.strokeStyle = '#92400E'; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(0, -r * 0.65); ctx.lineTo(0, r * 0.65); ctx.arc(-r * 0.16, r * 0.65, r * 0.16, 0, Math.PI); ctx.stroke();
            ctx.fillStyle = '#A855F7'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.arc(0, -r * 0.05, r * 0.78, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
          } else {
            // 發光星雲水晶球
            api.draw.roundRect(ctx, -r * 0.52, r * 0.42, r * 1.04, r * 0.32, 8, '#FACC15', '#B45309', 2);
            api.draw.glossyBall(ctx, 0, -r * 0.08, r * 0.66, '#C084FC', '#FFFFFF');
            api.draw.star(ctx, 0, -r * 0.08, r * 0.28, r * 0.12, 5, '#FEF08A');
          }
        }
        ctx.restore();
      }

      const curTheme = THEMES[(api.level - 1) % THEMES.length];
      // 挑選另外 2 個不同主題當趣味干擾選項，每排共 3 張大卡片
      const distractors = THEMES.filter(t => t.id !== curTheme.id).sort(() => Math.random() - 0.5).slice(0, 2);

      function makeRowOptions(partKey) {
        const arr = [
          Object.assign({ correct: true }, curTheme[partKey]),
          Object.assign({ correct: false }, distractors[0][partKey]),
          Object.assign({ correct: false }, distractors[1][partKey])
        ];
        return arr.sort(() => Math.random() - 0.5);
      }

      const rows = [
        { key: 'hat', title: '帽子', opts: makeRowOptions('hat') },
        { key: 'top', title: '上衣', opts: makeRowOptions('top') },
        { key: 'acc', title: '配件', opts: makeRowOptions('acc') }
      ];

      const worn = { hat: null, top: null, acc: null };
      let flashAlpha = 0;
      let completed = false;
      let dressBounce = 0;
      const magicRings = [];

      function countRight() {
        return ['hat', 'top', 'acc'].filter(k => worn[k] && worn[k].correct).length;
      }

      api.setScore('搭配 0 / 3 件');
      api.setPrompt(`今日任務：「${curTheme.title}」！請幫娃娃選對帽子、上衣跟配件！`, true);

      api.clearHotspots();
      rows.forEach((row, rIdx) => {
        const ry = 48 + rIdx * 146;
        row.opts.forEach((opt, cIdx) => {
          const cx = 342 + cIdx * 144;
          api.addHotspot(
            `dress_${rIdx}_${cIdx}`,
            cx, ry, 134, 118,
            opt.name,
            () => {
              if (completed) return;
              worn[row.key] = opt;
              if (opt.correct) {
                dressBounce = 0.36;
                magicRings.push({ x: 170, y: 265, color: opt.color, life: 0.5, maxLife: 0.5 });
                api.sfx('correct');
                api.particles(170, 265, opt.color, 18);
                api.popupText(170, 130, `✨ ${opt.name} 超適合！`, '#16A34A');
                api.speak(`哇！${opt.name}超適合${curTheme.title}！`);
              } else {
                api.sfx('bounce');
                api.popupText(170, 130, `${opt.name}好像不太搭喔`, '#EA580C');
                api.speak(`穿戴${opt.name}好像不太適合${curTheme.title}喔，換別件試試！`);
              }
              const right = countRight();
              api.setScore(`搭配 ${right} / 3 件`);
              if (right === 3) {
                completed = true;
                flashAlpha = 1;
                if (typeof api.flash === 'function') api.flash('#FFFFFF', 0.3);
                api.sfx('magic');
                api.setTimeout(() => {
                  api.winLevel(3, 100, `喀擦！完美搭配「${curTheme.title}」造型，全場最閃亮！`);
                }, 1100);
              }
            },
            false
          );
        });
      });

      api.onUpdate((dt) => {
        if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 1.6);
        if (dressBounce > 0) dressBounce = Math.max(0, dressBounce - dt);
        for (let i = magicRings.length - 1; i >= 0; i--) {
          magicRings[i].life -= dt;
          if (magicRings[i].life <= 0) magicRings.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, curTheme.bg, elapsed);

        // 左側全身鏡換裝舞台（加入明星化妝鏡暖光燈泡與舞台聚光燈！）
        api.draw.roundRect(ctx, 22, 18, 296, 464, 28, 'rgba(255,255,255,0.94)', '#F472B6', 5);
        // 舞台柔和頂光光束
        ctx.save();
        const runG = ctx.createLinearGradient(170, 76, 170, 445);
        runG.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
        runG.addColorStop(0.65, 'rgba(244, 114, 182, 0.09)');
        runG.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = runG;
        ctx.beginPath();
        ctx.moveTo(118, 76);
        ctx.lineTo(222, 76);
        ctx.lineTo(286, 445);
        ctx.lineTo(54, 445);
        ctx.closePath();
        ctx.fill();
        // 化妝鏡兩側柔和暖白燈泡（錯開文字橫幅區）
        for (let b = 0; b < 5; b++) {
          const by = 108 + b * 74;
          const glow = 0.55 + 0.45 * Math.sin(elapsed * 4 + b);
          [34, 306].forEach(bx => {
            ctx.fillStyle = `rgba(254, 240, 138, ${(glow * 0.42).toFixed(2)})`;
            ctx.beginPath(); ctx.arc(bx, by, 10, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#FFFBEB';
            ctx.beginPath(); ctx.arc(bx, by, 4.5, 0, Math.PI * 2); ctx.fill();
          });
        }
        ctx.restore();

        api.draw.roundRect(ctx, 36, 30, 268, 46, 16, '#FDF2F8', '#F9A8D4', 2);
        api.draw.text(ctx, `🎯 ${curTheme.title}`, 170, 53, 18, '#BE185D');

        // 舞台地毯與完成光環
        ctx.fillStyle = '#FBCFE8';
        ctx.beginPath();
        ctx.ellipse(170, 422, 95, 24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = completed ? '#FACC15' : 'rgba(244, 114, 182, 0.45)';
        ctx.lineWidth = completed ? 3.5 : 2;
        ctx.stroke();

        // Q 版大眼娃娃精緻手繪升級（搭配換裝成功彈性歡呼縮放！）
        const bob = Math.sin(elapsed * 3.2) * 3;
        const dx = 170;
        const dy = 238 + bob;
        const dPop = dressBounce > 0 ? Math.sin((dressBounce / 0.36) * Math.PI) * 0.08 : 0;
        ctx.save();
        ctx.translate(dx, dy + 165);
        ctx.scale(1 + dPop, 1 - dPop * 0.5 + dPop);
        ctx.translate(-dx, -(dy + 165));

        // 1. 後層蓬鬆栗棕雙馬尾捲髮與蝴蝶結髮圈
        ctx.save();
        ctx.fillStyle = '#78350F';
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(dx - 54, dy - 18, 22, 38, 0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(dx + 54, dy - 18, 22, 38, -0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(dx, dy - 34, 54, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        api.draw.glossyBall(ctx, dx - 48, dy - 52, 9, '#F472B6', '#FFFFFF');
        api.draw.glossyBall(ctx, dx + 48, dy - 52, 9, '#F472B6', '#FFFFFF');
        ctx.restore();

        // 2. 修長小腿、白襪與蝴蝶結瑪莉珍小皮鞋
        api.draw.roundRect(ctx, dx - 28, dy + 102, 20, 68, 10, '#FDE68A', '#D97706', 2.5);
        api.draw.roundRect(ctx, dx + 8, dy + 102, 20, 68, 10, '#FDE68A', '#D97706', 2.5);
        api.draw.roundRect(ctx, dx - 28, dy + 146, 20, 20, 6, '#FFFFFF');
        api.draw.roundRect(ctx, dx + 8, dy + 146, 20, 20, 6, '#FFFFFF');
        const shoeCol = worn.top ? worn.top.color : '#FB7185';
        api.draw.roundRect(ctx, dx - 34, dy + 160, 30, 18, 9, shoeCol, '#1E293B', 2);
        api.draw.roundRect(ctx, dx + 4, dy + 160, 30, 18, 9, shoeCol, '#1E293B', 2);

        // 3. 雙手與小脖子
        api.draw.roundRect(ctx, dx - 68, dy + 20, 26, 62, 12, '#FDE68A', '#D97706', 2.5);
        api.draw.roundRect(ctx, dx + 42, dy + 20, 26, 62, 12, '#FDE68A', '#D97706', 2.5);
        api.draw.roundRect(ctx, dx - 11, dy + 4, 22, 20, 8, '#FDE68A', '#D97706', 2);

        // 4. 身體服裝（若已挑選上衣則直接渲染合身訂製立體服裝！）
        if (worn.top) {
          drawFashionItem(ctx, 'top', worn.top.themeId, dx, dy + 64, 118);
        } else {
          api.draw.roundRect(ctx, dx - 44, dy + 18, 88, 92, 18, '#F1F5F9', '#94A3B8', 2.5);
          api.draw.text(ctx, '選上衣', dx, dy + 64, 16, '#64748B');
        }

        // 5. 立體雙耳、水汪汪雙眸圓臉與前層空氣感瀏海
        api.draw.glossyBall(ctx, dx - 46, dy - 26, 11, '#FDE68A', '#D97706');
        api.draw.glossyBall(ctx, dx + 46, dy - 26, 11, '#FDE68A', '#D97706');
        api.draw.glossyBall(ctx, dx, dy - 26, 46, '#FEF3C7', '#D97706');

        // 前層蓬鬆捲瀏海與天使光環髮絲高光
        ctx.save();
        ctx.fillStyle = '#78350F';
        ctx.beginPath();
        ctx.arc(dx, dy - 38, 46, Math.PI * 1.08, Math.PI * 1.92);
        ctx.quadraticCurveTo(dx + 18, dy - 42, dx, dy - 48);
        ctx.quadraticCurveTo(dx - 18, dy - 42, dx - 44, dy - 50);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#B45309';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(dx, dy - 56, 26, Math.PI * 1.2, Math.PI * 1.8);
        ctx.stroke();
        ctx.restore();

        // 閃亮雙高光大眼睛＋捲翹睫毛＋紅撲撲臉頰＋甜美微笑
        [-16, 16].forEach(ox => {
          ctx.fillStyle = '#1E293B';
          ctx.beginPath(); ctx.arc(dx + ox, dy - 27, 6.8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath(); ctx.arc(dx + ox - 2.2, dy - 29.5, 2.6, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(dx + ox + 2.2, dy - 25, 1.3, 0, Math.PI * 2); ctx.fill();
        });
        ctx.fillStyle = 'rgba(244,114,182,0.58)';
        ctx.beginPath();
        ctx.ellipse(dx - 27, dy - 15, 9, 6, 0, 0, Math.PI * 2);
        ctx.ellipse(dx + 27, dy - 15, 9, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#B45309';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(dx, dy - 17, 11, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();

        // 6. 頭頂合身帽飾穿戴
        if (worn.hat) {
          drawFashionItem(ctx, 'hat', worn.hat.themeId, dx, dy - 78, 72);
        }

        // 7. 手持精緻配件穿戴
        if (worn.acc) {
          drawFashionItem(ctx, 'acc', worn.acc.themeId, dx + 68, dy + 64, 58);
        }
        ctx.restore();

        // 換裝星光魔法光環
        magicRings.forEach(mr => {
          const p = 1 - mr.life / (mr.maxLife || 0.5);
          const alpha = Math.max(0, 1 - p);
          const r = Math.max(1, 26 + p * 98);
          ctx.save();
          ctx.globalAlpha = alpha * 0.78;
          ctx.strokeStyle = mr.color;
          ctx.lineWidth = Math.max(1.5, 5 * alpha);
          ctx.beginPath();
          ctx.arc(mr.x, mr.y, r, 0, Math.PI * 2);
          ctx.stroke();
          api.draw.star(ctx, mr.x + Math.cos(p * 7) * r, mr.y + Math.sin(p * 7) * r * 0.6, Math.max(2, 8 * alpha), Math.max(1, 3.5 * alpha), 4, '#FEF08A', '#FFFFFF');
          ctx.restore();
        });

        // 右側三排衣櫥卡片
        rows.forEach((row, rIdx) => {
          const ry = 48 + rIdx * 146;
          api.draw.text(ctx, row.title, 368, ry - 15, 18, '#1E293B', 'left', '#FFFFFF', 4);
          row.opts.forEach((opt, cIdx) => {
            const cx = 342 + cIdx * 144;
            const isWorn = worn[row.key] && worn[row.key].name === opt.name;
            api.draw.roundRect(
              ctx,
              cx,
              ry,
              134,
              116,
              20,
              isWorn ? (opt.correct ? '#DCFCE7' : '#FEF2F2') : '#FFFFFF',
              isWorn ? (opt.correct ? '#22C55E' : '#F87171') : '#CBD5E1',
              isWorn ? 4.5 : 3
            );
            drawFashionItem(ctx, row.key, opt.themeId, cx + 67, ry + 45, 56);
            api.draw.text(ctx, opt.name, cx + 67, ry + 95, 16, '#1E293B');
          });
        });

        // 拍照閃光燈特效
        if (flashAlpha > 0) {
          ctx.save();
          ctx.globalAlpha = flashAlpha;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, api.W, api.H);
          ctx.restore();
        }
      });
    }
  });

  // ===========================================================================
  // 078 螢光萬花筒對稱畫
  // ===========================================================================
  registerGame({
    id: 'g078',
    num: 78,
    title: '螢光萬花筒對稱畫',
    category: 'music_art',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡 4–12歲',
    sourceTag: '療癒幾何藝術',
    icon: '🌸',
    bgmTrack: 4,
    rulesText: '在黑色星空圓盤上按住滑鼠一筆畫過發光星點（或點星點連線），自動綻放對稱螢光曼陀羅！',
    setup(api) {
      const NEONS = [
        { name: '霓虹粉光', hex: '#F472B6' },
        { name: '極光青藍', hex: '#22D3EE' },
        { name: '星芒金黃', hex: '#FACC15' },
        { name: '翡翠螢光', hex: '#4ADE80' },
        { name: '星雲幻紫', hex: '#C084FC' },
        { name: '珊瑚橘光', hex: '#FB923C' }
      ];

      const lv = api.level;
      const folds = lv % 2 === 1 ? 6 : 8; // 支援 6 瓣／8 瓣即時鏡像對稱
      const cx = 295;
      const cy = 250;
      const discR = 212;

      let activeNeon = NEONS[(lv - 1) % NEONS.length];
      const strokes = []; // { r1, a1, r2, a2, color } 以極座標儲存，方便鏡像對稱與完成旋轉！
      let lastPolar = null;
      let lastTapPolar = null;
      let drawingMandala = false;
      let celebrating = false;
      let spinAngle = 0;
      const starBursts = []; // 點亮對稱星點時同步在 N 瓣綻放霓虹光波環

      // 在第一扇區建立優美花瓣幾何星點
      const starCount = Math.min(8, 4 + Math.floor((lv + 1) / 2));
      const targets = [];
      for (let i = 0; i < starCount; i++) {
        const ratio = (i + 1) / (starCount + 0.6);
        const rad = 36 + ratio * (discR - 54);
        const ang = (Math.sin(i * 1.35) * 0.38) * (Math.PI / folds);
        targets.push({ r: rad, a: ang, lit: false });
      }

      function countLit() {
        return targets.filter(t => t.lit).length;
      }

      api.setScore(`點亮 0 / ${starCount} 組星點`);
      api.setPrompt(`本關為「${folds} 瓣鏡像萬花筒」！滑鼠畫過發光星點，完成螢光雪花圖騰！`, true);

      api.clearHotspots();
      NEONS.forEach((n, idx) => {
        const bx = 560 + (idx % 2) * 104;
        const by = 148 + Math.floor(idx / 2) * 76;
        api.addHotspot('neon_' + idx, bx, by, 92, 62, n.name, () => {
          activeNeon = n;
          api.sfx('click');
        }, true);
      });
      api.addHotspot('clear_strokes', 560, 392, 196, 52, '清除重畫線條', () => {
        if (celebrating) return;
        strokes.length = 0;
        lastPolar = null;
        lastTapPolar = null;
        api.sfx('splash');
      }, true);

      function toPolar(px, py) {
        const dx = px - cx;
        const dy = py - cy;
        return { r: Math.hypot(dx, dy), a: Math.atan2(dy, dx) };
      }

      // 檢查極座標點是否靠近任一目標星點（考量 N 瓣旋轉與鏡像對稱等價性！）
      function checkStarHits(p) {
        const sector = (Math.PI * 2) / folds;
        targets.forEach((t, idx) => {
          if (t.lit) return;
          if (Math.abs(p.r - t.r) > 28) return;
          // 比對所有對稱瓣角度
          for (let k = 0; k < folds; k++) {
            const baseA = k * sector;
            for (const sign of [1, -1]) {
              const symA = baseA + sign * t.a;
              const sx = cx + Math.cos(symA) * t.r;
              const sy = cy + Math.sin(symA) * t.r;
              const px = cx + Math.cos(p.a) * p.r;
              const py = cy + Math.sin(p.a) * p.r;
              if (Math.hypot(px - sx, py - sy) <= 28) {
                t.lit = true;
                api.note(67 + idx * 2, 0.32, 'sine');
                starBursts.push({ r: t.r, a: t.a, color: activeNeon.hex, life: 0.65, maxLife: 0.65 });
                api.particles(sx, sy, activeNeon.hex, 18);
                const litNow = countLit();
                api.setScore(`點亮 ${litNow} / ${starCount} 組星點`);
                if (litNow >= starCount && !celebrating) {
                  celebrating = true;
                  api.sfx('magic');
                  if (typeof api.flash === 'function') api.flash(activeNeon.hex, 0.22);
                  api.setTimeout(() => {
                    api.winLevel(3, starCount * 25, `太美了！你畫出了獨一無二的 ${folds} 瓣螢光萬花筒圖騰！`);
                  }, 1250);
                }
                return;
              }
            }
          }
        });
      }

      api.onPointerDown((px, py) => {
        if (celebrating) return;
        drawingMandala = true;
        const p = toPolar(px, py);
        if (p.r <= discR + 12) {
          const anchor = lastPolar || lastTapPolar;
          if (anchor) {
            // 支援 iPad 點對點自動連出優美萬花筒幾何光束！
            strokes.push({ r1: anchor.r, a1: anchor.a, r2: Math.min(discR, p.r), a2: p.a, color: activeNeon.hex });
            if (strokes.length > 260) strokes.shift();
          } else {
            strokes.push({ r1: Math.max(8, p.r - 18), a1: p.a, r2: Math.min(discR, p.r), a2: p.a, color: activeNeon.hex });
          }
          lastPolar = p;
          lastTapPolar = p;
          checkStarHits(p);
        }
      });

      api.onPointerMove((px, py) => {
        if (celebrating || (!drawingMandala && !api.pointer.down)) return;
        const p = toPolar(px, py);
        if (p.r <= discR + 12) {
          if (lastPolar && Math.hypot(px - (cx + Math.cos(lastPolar.a) * lastPolar.r), py - (cy + Math.sin(lastPolar.a) * lastPolar.r)) >= 5) {
            strokes.push({ r1: lastPolar.r, a1: lastPolar.a, r2: Math.min(discR, p.r), a2: p.a, color: activeNeon.hex });
            if (strokes.length > 260) strokes.shift();
            lastPolar = p;
            lastTapPolar = p;
          } else if (!lastPolar) {
            lastPolar = p;
          }
          checkStarHits(p);
        }
      });

      api.onPointerUp(() => {
        drawingMandala = false;
        lastPolar = null;
      });

      api.onUpdate((dt) => {
        if (celebrating) spinAngle += dt * 1.1;
        for (let i = starBursts.length - 1; i >= 0; i--) {
          starBursts[i].life -= dt;
          if (starBursts[i].life <= 0) starBursts.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'space', elapsed);

        // 外圍流光霓虹磁場暈環
        ctx.save();
        const outerAuraR = Math.max(10, discR + 30 + Math.sin(elapsed * 3) * 4);
        const outerAura = ctx.createRadialGradient(cx, cy, discR - 8, cx, cy, outerAuraR);
        outerAura.addColorStop(0, activeNeon.hex);
        outerAura.addColorStop(1, 'rgba(2, 6, 23, 0)');
        ctx.globalAlpha = celebrating ? 0.55 : 0.34;
        ctx.fillStyle = outerAura;
        ctx.beginPath();
        ctx.arc(cx, cy, outerAuraR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 黑色深空星空萬花筒圓盤（帶多層霓虹微光與同心幾何導引環）
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, discR + 6, 0, Math.PI * 2);
        const discGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, discR + 6);
        discGrad.addColorStop(0, '#0F172A');
        discGrad.addColorStop(0.65, '#070C1F');
        discGrad.addColorStop(1, '#020617');
        ctx.fillStyle = discGrad;
        ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = activeNeon.hex;
        ctx.stroke();

        // 裁切在萬花筒圓盤內部繪製多層次發光霓虹線條
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, discR + 2, 0, Math.PI * 2);
        ctx.clip();

        // 柔和同心圓星盤刻度與對稱花瓣導引細線
        const sector = (Math.PI * 2) / folds;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1.2;
        [54, 108, 162].forEach(cr => {
          ctx.beginPath();
          ctx.arc(cx, cy, cr, 0, Math.PI * 2);
          ctx.stroke();
        });
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
        ctx.lineWidth = 1.5;
        for (let k = 0; k < folds; k++) {
          const ang = k * sector + spinAngle;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * discR, cy + Math.sin(ang) * discR);
          ctx.stroke();
        }

        // 三層疊加霓虹發光筆畫（外層柔霧光暈 → 飽和霓虹燈管 → 純白高能核心！）
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        const neonPasses = [
          { width: 12, alpha: 0.22, whiteCore: false },
          { width: 6, alpha: 0.68, whiteCore: false },
          { width: 2.1, alpha: 0.94, whiteCore: true }
        ];
        neonPasses.forEach(pass => {
          ctx.lineWidth = pass.width;
          ctx.globalAlpha = pass.alpha;
          strokes.forEach(st => {
            ctx.strokeStyle = pass.whiteCore ? '#FFFFFF' : st.color;
            ctx.beginPath();
            for (let k = 0; k < folds; k++) {
              const base = k * sector + spinAngle;
              // 正向瓣
              ctx.moveTo(cx + Math.cos(base + st.a1) * st.r1, cy + Math.sin(base + st.a1) * st.r1);
              ctx.lineTo(cx + Math.cos(base + st.a2) * st.r2, cy + Math.sin(base + st.a2) * st.r2);
              // 鏡像瓣
              ctx.moveTo(cx + Math.cos(base - st.a1) * st.r1, cy + Math.sin(base - st.a1) * st.r1);
              ctx.lineTo(cx + Math.cos(base - st.a2) * st.r2, cy + Math.sin(base - st.a2) * st.r2);
            }
            ctx.stroke();
          });
        });

        // 對稱點亮星點霓虹衝擊波（全瓣同時綻放發光蓮花波紋！）
        starBursts.forEach(sb => {
          const p = 1 - sb.life / (sb.maxLife || 0.65);
          const alpha = Math.max(0, 1 - p);
          const br = Math.max(1, 8 + p * 38);
          ctx.globalAlpha = alpha * 0.85;
          ctx.strokeStyle = sb.color;
          ctx.lineWidth = Math.max(1.2, 4 * alpha);
          for (let k = 0; k < folds; k++) {
            const ang = k * sector + sb.a + spinAngle;
            const sx = cx + Math.cos(ang) * sb.r;
            const sy = cy + Math.sin(ang) * sb.r;
            ctx.beginPath();
            ctx.arc(sx, sy, br, 0, Math.PI * 2);
            ctx.stroke();
          }
        });

        // 即時對稱畫筆微光預覽光點（懸停圓盤時立刻看見多瓣鏡像落點）
        const curP = toPolar(api.pointer.x, api.pointer.y);
        if (!celebrating && curP.r <= discR) {
          ctx.globalAlpha = 0.65;
          ctx.fillStyle = activeNeon.hex;
          for (let k = 0; k < folds; k++) {
            const base = k * sector + spinAngle;
            [1, -1].forEach(sign => {
              const px2 = cx + Math.cos(base + sign * curP.a) * curP.r;
              const py2 = cy + Math.sin(base + sign * curP.a) * curP.r;
              ctx.beginPath();
              ctx.arc(px2, py2, 4.5, 0, Math.PI * 2);
              ctx.fill();
            });
          }
        }
        ctx.restore();
        ctx.restore();

        // 繪製盤面發光目標星點（主導引星大顆霓虹脈動，對稱瓣小星點同步閃爍）
        targets.forEach(t => {
          for (let k = 0; k < folds; k++) {
            const ang = k * sector + t.a + spinAngle;
            const sx = cx + Math.cos(ang) * t.r;
            const sy = cy + Math.sin(ang) * t.r;
            if (t.lit) {
              api.draw.star(ctx, sx, sy, k === 0 ? 12 : 8, k === 0 ? 5 : 3.5, 5, '#FACC15', '#FFFFFF');
            } else if (k === 0) {
              const pulse = Math.max(6, 11 + Math.sin(elapsed * 6) * 2.5);
              ctx.save();
              ctx.strokeStyle = activeNeon.hex;
              ctx.globalAlpha = 0.45 + 0.35 * Math.sin(elapsed * 6);
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.arc(sx, sy, pulse + 6, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
              api.draw.star(ctx, sx, sy, pulse, pulse * 0.45, 5, '#FFFFFF', activeNeon.hex);
            } else {
              ctx.fillStyle = 'rgba(255,255,255,0.42)';
              ctx.beginPath();
              ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        });
        // 中心璀璨曼陀羅霓虹寶石花蕊
        ctx.save();
        const coreGlow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 28);
        coreGlow.addColorStop(0, '#FFFFFF');
        coreGlow.addColorStop(0.45, activeNeon.hex);
        coreGlow.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = 0.68;
        ctx.fillStyle = coreGlow;
        ctx.beginPath();
        ctx.arc(cx, cy, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        api.draw.glossyBall(ctx, cx, cy, 13, activeNeon.hex, '#FFFFFF');
        api.draw.star(ctx, cx, cy, 8, 3.5, 6, '#FFFFFF');
        ctx.restore();

        // 右側螢光畫筆調色台
        api.draw.roundRect(ctx, 542, 24, 234, 446, 24, 'rgba(15, 23, 42, 0.86)', '#38BDF8', 3);
        api.draw.text(ctx, `🌸 ${folds} 瓣對稱畫筆`, 659, 60, 21, '#FFFFFF');
        api.draw.text(ctx, `已點亮 ${countLit()} / ${starCount} 顆星`, 659, 96, 17, '#BAE6FD');
        api.draw.text(ctx, '滑過或點選白色大星點', 659, 122, 15, '#94A3B8');

        NEONS.forEach((n, idx) => {
          const bx = 560 + (idx % 2) * 104;
          const by = 148 + Math.floor(idx / 2) * 76;
          const isSel = activeNeon.name === n.name;
          api.draw.roundRect(ctx, bx, by, 92, 62, 16, 'rgba(30,41,59,0.9)', isSel ? '#FFFFFF' : n.hex, isSel ? 4 : 2);
          api.draw.glossyBall(ctx, bx + 46, by + 31, 18, n.hex, isSel ? '#FFFFFF' : null);
        });

        api.draw.pillButton(ctx, 560, 392, 196, 52, '🔄 清除畫布重畫', '#475569', '#FFFFFF', false);
      });
    }
  });

  // ===========================================================================
  // 079 八音彩虹木琴王
  // ===========================================================================
  registerGame({
    id: 'g079',
    num: 79,
    title: '八音彩虹木琴王',
    category: 'music_art',
    ages: ['3-6', '7-8', '9-10'],
    ageLabel: '幼稚園～中年級',
    sourceTag: '兒童打擊樂必玩',
    icon: '🎼',
    bgmTrack: 2,
    rulesText: '看上方音符小精靈跳到哪一片木琴鍵，跟著一鍵一鍵敲出好聽的童謠樂句！（也可按數字鍵 1～8）',
    setup(api) {
      const BARS = [
        { num: '1', sol: 'Do', midi: 60, playMidi: 72, color: '#EF4444' },
        { num: '2', sol: 'Re', midi: 62, playMidi: 74, color: '#F97316' },
        { num: '3', sol: 'Mi', midi: 64, playMidi: 76, color: '#FACC15' },
        { num: '4', sol: 'Fa', midi: 65, playMidi: 77, color: '#22C55E' },
        { num: '5', sol: 'Sol', midi: 67, playMidi: 79, color: '#06B6D4' },
        { num: '6', sol: 'La', midi: 69, playMidi: 81, color: '#3B82F6' },
        { num: '7', sol: 'Si', midi: 71, playMidi: 83, color: '#8B5CF6' },
        { num: '8', sol: 'Do′', midi: 72, playMidi: 84, color: '#EC4899' }
      ];

      const song = NURSERY_SONGS[(api.level - 1) % NURSERY_SONGS.length];
      // 根據關卡決定樂句長度（低關卡前 10～14 顆音，高關卡完整曲目）
      const limit = Math.min(song.notes.length, 10 + api.level * 2);
      const melody = song.notes.slice(0, limit).map(m => {
        const idx = BARS.findIndex(b => b.midi === m);
        return idx >= 0 ? idx : 0;
      });

      let step = 0;
      let done = false;
      const hitBounce = new Array(8).fill(0);
      const hitFlash = new Array(8).fill(0);
      const flyingNotes = [];
      const xyloWaves = [];
      let malletPos = { x: 400, y: 240, timer: 0, maxTimer: 0.28 };

      api.setScore(`0 / ${melody.length} 音符`);
      api.setPrompt(`跟著音符精靈敲奏《${song.name}》！第一鍵請敲「${BARS[melody[0]].sol}」！`, true);

      function spawnBarEffects(idx, bx, byCenter, count) {
        const bar = BARS[idx];
        xyloWaves.push({ x: bx, y: byCenter, r: 16, maxR: 86, color: bar.color, life: 0.48, maxLife: 0.48 });
        for (let n = 0; n < (count || 4); n++) {
          flyingNotes.push({
            x: bx + (Math.random() - 0.5) * 32,
            y: byCenter - 26,
            vx: (Math.random() - 0.5) * 95,
            vy: -95 - Math.random() * 68,
            rot: (Math.random() - 0.5) * 0.4,
            vrot: (Math.random() - 0.5) * 2.5,
            sym: n % 2 === 0 ? '♪' : '♫',
            color: n === 0 ? '#FEF08A' : bar.color,
            size: 22 + Math.random() * 8,
            life: 0.92,
            maxLife: 0.92
          });
        }
      }

      function strikeBar(idx) {
        if (done || idx < 0 || idx >= 8) return;
        const bar = BARS[idx];
        const bx = 66 + idx * 86 + 37;
        hitBounce[idx] = 0.42;
        hitFlash[idx] = 0.26;
        malletPos = { x: bx, y: 255, timer: 0.28, maxTimer: 0.28 };
        api.note(bar.playMidi, 0.42, 'sine');
        spawnBarEffects(idx, bx, 310, 4);
        api.particles(bx, 285, bar.color, 16);

        const targetIdx = melody[step];
        if (idx === targetIdx) {
          step++;
          api.popupText(bx, 185, `♪ ${bar.sol}`, bar.color);
          api.setScore(`${step} / ${melody.length} 音符`);

          if (step >= melody.length) {
            done = true;
            if (typeof api.flash === 'function') api.flash('#FEF08A', 0.2);
            // 結尾彩虹滑音慶祝＋滿屏飛散音符
            BARS.forEach((b, i) => {
              api.setTimeout(() => {
                const cbx = 66 + i * 86 + 37;
                hitBounce[i] = 0.42;
                hitFlash[i] = 0.26;
                spawnBarEffects(i, cbx, 310, 3);
                api.note(b.playMidi, 0.22, 'sine');
              }, i * 65);
            });
            api.setTimeout(() => {
              api.winLevel(3, melody.length * 15, `小小打擊樂王！你用彩虹木琴完整敲出《${song.name}》囉！`);
            }, 800);
          }
        } else {
          const rightBar = BARS[targetIdx];
          api.popupText(bx, 185, `要敲 ${rightBar.num} ${rightBar.sol} 喔`, '#64748B');
        }
      }

      api.clearHotspots();
      BARS.forEach((b, idx) => {
        const bx = 66 + idx * 86;
        const bh = 258 - idx * 12;
        const by = 325 - bh / 2;
        api.addHotspot('xylo_' + idx, bx, by, 74, bh, `${b.sol} 琴鍵`, () => strikeBar(idx), false);
      });

      api.onKeyDown((key) => {
        const n = parseInt(key, 10);
        if (n >= 1 && n <= 8) strikeBar(n - 1);
      });

      api.onUpdate((dt) => {
        for (let i = 0; i < 8; i++) {
          if (hitBounce[i] > 0) hitBounce[i] = Math.max(0, hitBounce[i] - dt);
          if (hitFlash[i] > 0) hitFlash[i] = Math.max(0, hitFlash[i] - dt);
        }
        if (malletPos.timer > 0) malletPos.timer = Math.max(0, malletPos.timer - dt);
        for (let i = xyloWaves.length - 1; i >= 0; i--) {
          xyloWaves[i].life -= dt;
          if (xyloWaves[i].life <= 0) xyloWaves.splice(i, 1);
        }
        for (let i = flyingNotes.length - 1; i >= 0; i--) {
          const fn = flyingNotes[i];
          fn.x += fn.vx * dt;
          fn.y += fn.vy * dt;
          fn.vy += 85 * dt;
          fn.rot += fn.vrot * dt;
          fn.life -= dt;
          if (fn.life <= 0) flyingNotes.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'sunny', elapsed);

        // 溫暖舞台斜射陽光光束
        ctx.save();
        [170, 420, 650].forEach((ox, idx) => {
          const sway = Math.sin(elapsed * 0.7 + idx * 1.4) * 45;
          const beamG = ctx.createLinearGradient(ox, 0, ox + sway, 460);
          beamG.addColorStop(0, 'rgba(255, 251, 235, 0.24)');
          beamG.addColorStop(1, 'rgba(255, 251, 235, 0)');
          ctx.fillStyle = beamG;
          ctx.beginPath();
          ctx.moveTo(ox - 24, 0);
          ctx.lineTo(ox + 24, 0);
          ctx.lineTo(ox + sway + 95, 480);
          ctx.lineTo(ox + sway - 95, 480);
          ctx.closePath();
          ctx.fill();
        });
        ctx.restore();

        // 上方樂譜橫幅
        api.draw.roundRect(ctx, 48, 14, 704, 62, 20, 'rgba(255,255,255,0.92)', '#FACC15', 4);
        api.draw.text(ctx, `🎼 曲目：《${song.name}》（進度 ${step}/${melody.length}）`, 400, 45, 22, '#1E293B');

        // 木琴橫向支撐木架（含高光木紋）
        ctx.save();
        ctx.fillStyle = '#92400E';
        ctx.beginPath();
        ctx.moveTo(48, 252); ctx.lineTo(752, 275); ctx.lineTo(752, 294); ctx.lineTo(48, 272);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(48, 378); ctx.lineTo(752, 355); ctx.lineTo(752, 374); ctx.lineTo(48, 398);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(253, 230, 138, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(50, 256); ctx.lineTo(750, 279); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(50, 382); ctx.lineTo(750, 359); ctx.stroke();
        ctx.restore();

        const targetIdx = step < melody.length ? melody[step] : -1;

        // 8 片長短漸變彩虹木琴鍵（含敲擊阻尼回彈動畫、光澤高光與瞬發亮光！）
        BARS.forEach((b, idx) => {
          const bx = 66 + idx * 86;
          const bw = 74;
          const bh = 258 - idx * 12;
          // 阻尼彈性回彈曲線：先下壓再微微反彈震動回位！
          const bNorm = hitBounce[idx] / 0.42;
          const springY = hitBounce[idx] > 0 ? Math.sin(bNorm * Math.PI * 2.5) * 9 * bNorm : 0;
          const springScale = hitBounce[idx] > 0 ? 1 + Math.sin(bNorm * Math.PI * 2) * 0.065 * bNorm : 1;
          const by = 325 - bh / 2 + springY;
          const cxBar = bx + bw / 2;
          const cyBar = by + bh / 2;
          const isTarget = idx === targetIdx && !done;

          ctx.save();
          ctx.translate(cxBar, cyBar);
          ctx.scale(springScale, springScale);
          ctx.translate(-cxBar, -cyBar);

          if (isTarget) {
            // 目標呼吸光暈提示
            const glowAlpha = 0.42 + 0.25 * Math.sin(elapsed * 7);
            api.draw.roundRect(ctx, bx - 7, by - 7, bw + 14, bh + 14, 21, `rgba(250, 204, 21, ${glowAlpha.toFixed(2)})`);
          }

          api.draw.roundRect(ctx, bx, by + 7, bw, bh, 16, 'rgba(0,0,0,0.22)');
          api.draw.roundRect(ctx, bx, by, bw, bh, 16, b.color, isTarget ? '#FFFFFF' : '#1E293B', isTarget ? 4.5 : 3);
          // 琴鍵頂部流光立體高光條
          api.draw.roundRect(ctx, bx + 8, by + 6, bw - 16, 18, 8, 'rgba(255,255,255,0.34)');

          // 敲擊瞬間柔和白金亮光覆蓋
          if (hitFlash[idx] > 0) {
            ctx.save();
            ctx.globalAlpha = Math.min(0.65, (hitFlash[idx] / 0.26) * 0.65);
            api.draw.roundRect(ctx, bx, by, bw, bh, 16, '#FFFFFF');
            ctx.restore();
          }

          // 上下兩顆銀色固定螺絲釘
          api.draw.glossyBall(ctx, bx + bw / 2, by + 24, 7, '#E2E8F0', '#64748B');
          api.draw.glossyBall(ctx, bx + bw / 2, by + bh - 24, 7, '#E2E8F0', '#64748B');

          const txtColor = b.num === '3' ? '#1E293B' : '#FFFFFF';
          api.draw.text(ctx, b.num, bx + bw / 2, by + bh / 2 - 14, 28, txtColor, 'center', 'rgba(0,0,0,0.28)', 4);
          api.draw.text(ctx, b.sol, bx + bw / 2, by + bh / 2 + 20, 21, txtColor, 'center', 'rgba(0,0,0,0.28)', 4);
          ctx.restore();
        });

        // 敲擊擴散聲波光環
        xyloWaves.forEach(w => {
          const p = 1 - w.life / (w.maxLife || 0.48);
          const alpha = Math.max(0, 1 - p);
          const r = Math.max(1, w.r + (w.maxR - w.r) * p);
          ctx.save();
          ctx.globalAlpha = alpha * 0.78;
          ctx.strokeStyle = w.color;
          ctx.lineWidth = Math.max(1.5, 5 * alpha);
          ctx.beginPath();
          ctx.arc(w.x, w.y, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 敲擊飛散的繽紛旋轉音符
        flyingNotes.forEach(fn => {
          const alpha = Math.max(0, fn.life / (fn.maxLife || 0.92));
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(fn.x, fn.y);
          ctx.rotate(fn.rot);
          api.draw.text(ctx, fn.sym, 0, 0, fn.size, fn.color, 'center', '#FFFFFF', 3.5);
          ctx.restore();
        });

        // 上方跳躍導引音符小精靈（純手繪光翼小精靈，跨系統零缺字）
        if (targetIdx >= 0 && !done) {
          const fx = 66 + targetIdx * 86 + 37;
          const fy = 122 + Math.sin(elapsed * 7) * 10;
          api.draw.roundRect(ctx, fx - 38, fy - 34, 76, 46, 16, '#FFFFFF', BARS[targetIdx].color, 3.5);
          api.draw.text(ctx, `敲 ${BARS[targetIdx].sol}`, fx, fy - 11, 18, '#1E293B');
          ctx.save();
          ctx.translate(fx, fy + 34);
          ctx.fillStyle = 'rgba(186,230,253,0.8)';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(-15, -2, 13, 8, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(15, -2, 13, 8, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          api.draw.glossyBall(ctx, 0, 0, 13, '#FEF08A', '#F59E0B');
          api.draw.cuteFace(ctx, 0, 1, 11, 'happy');
          api.draw.star(ctx, 0, -15, 6, 2.8, 5, BARS[targetIdx].color, '#FFFFFF');
          ctx.restore();
        }

        // 木琴敲擊小木槌揮棒下敲與自然回彈動畫
        if (malletPos.timer > 0) {
          const mp = 1 - malletPos.timer / (malletPos.maxTimer || 0.28);
          const swingAng = mp < 0.35
            ? -0.85 + (mp / 0.35) * 0.65
            : -0.2 - ((mp - 0.35) / 0.65) * 0.55;
          ctx.save();
          ctx.translate(malletPos.x + 28, malletPos.y + 72);
          ctx.rotate(swingAng);
          api.draw.roundRect(ctx, -4, -68, 8, 68, 4, '#B45309');
          api.draw.glossyBall(ctx, 0, -68, 16, '#FDE047', '#92400E');
          ctx.restore();
        }
      });
    }
  });

  // ===========================================================================
  // 080 情緒表情拼貼畫
  // ===========================================================================
  registerGame({
    id: 'g080',
    num: 80,
    title: '情緒表情拼貼畫',
    category: 'music_art',
    ages: ['3-6', '7-8'],
    ageLabel: '幼稚園～低年級',
    sourceTag: 'SEL 情緒認知',
    icon: '😄',
    bgmTrack: 0,
    rulesText: '聽語音故事認識心情！從右邊幫大圓臉挑選正確的「眉毛＋眼睛＋嘴巴」拼出表情吧！',
    setup(api) {
      const EMOTIONS = [
        {
          id: 'happy',
          name: '開心大笑',
          story: '收到最喜歡的生日禮物，心裡好開心喔！',
          faceTint: '#FEF08A',
          badge: '✨'
        },
        {
          id: 'sad',
          name: '傷心哭哭',
          story: '心愛的冰淇淋掉到地上了，好難過想哭哭…',
          faceTint: '#DBEAFE',
          badge: '💧'
        },
        {
          id: 'surprised',
          name: '驚訝張大嘴',
          story: '哇！魔術師從帽子變出一隻大白兔，好驚訝！',
          faceTint: '#FEF9C3',
          badge: '❗'
        },
        {
          id: 'angry',
          name: '生氣皺眉',
          story: '辛苦蓋好的積木城堡被弄倒了，氣呼呼皺眉頭！',
          faceTint: '#FEE2E2',
          badge: '💢'
        },
        {
          id: 'sleepy',
          name: '愛睏睡著',
          story: '聽完床邊故事眼皮重重的，打哈欠想睡覺囉…',
          faceTint: '#EDE9FE',
          badge: '💤'
        },
        {
          id: 'shy',
          name: '害羞臉紅',
          story: '上台被大家拍手稱讚，臉頰紅通通好害羞喔！',
          faceTint: '#FCE7F3',
          badge: '💗'
        }
      ];

      // 精繪 6 種情緒的專屬眉毛、眼睛、嘴巴向量圖形
      function drawBrows(ctx, emoId, cx, cy, scale) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        if (emoId === 'happy') {
          ctx.beginPath(); ctx.arc(-38, 8, 20, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
          ctx.beginPath(); ctx.arc(38, 8, 20, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
        } else if (emoId === 'sad') {
          ctx.beginPath(); ctx.moveTo(-54, 6); ctx.lineTo(-20, -8); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(20, -8); ctx.lineTo(54, 6); ctx.stroke();
        } else if (emoId === 'surprised') {
          ctx.beginPath(); ctx.arc(-38, 12, 22, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
          ctx.beginPath(); ctx.arc(38, 12, 22, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
        } else if (emoId === 'angry') {
          ctx.beginPath(); ctx.moveTo(-54, -10); ctx.lineTo(-18, 8); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(54, -10); ctx.lineTo(18, 8); ctx.stroke();
        } else if (emoId === 'sleepy') {
          ctx.beginPath(); ctx.moveTo(-50, 0); ctx.lineTo(-22, 0); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(50, 0); ctx.stroke();
        } else {
          // shy 微彎溫柔眉
          ctx.beginPath(); ctx.moveTo(-50, 2); ctx.quadraticCurveTo(-36, -6, -22, 0); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(22, 0); ctx.quadraticCurveTo(36, -6, 50, 2); ctx.stroke();
        }
        ctx.restore();
      }

      function drawEyes(ctx, emoId, cx, cy, scale, blinking) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);
        ctx.strokeStyle = '#1E293B';
        ctx.fillStyle = '#1E293B';
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';

        if (blinking) {
          ctx.beginPath(); ctx.moveTo(-50, 0); ctx.lineTo(-22, 0); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(50, 0); ctx.stroke();
          ctx.restore();
          return;
        }

        if (emoId === 'happy') {
          // 笑彎彎月牙眼
          ctx.beginPath(); ctx.arc(-36, 8, 16, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
          ctx.beginPath(); ctx.arc(36, 8, 16, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
        } else if (emoId === 'sad') {
          ctx.beginPath(); ctx.arc(-36, -2, 11, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(36, -2, 11, 0, Math.PI * 2); ctx.fill();
          // 藍色大淚珠
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath(); ctx.ellipse(-42, 18, 6, 10, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(42, 18, 6, 10, 0, 0, Math.PI * 2); ctx.fill();
        } else if (emoId === 'surprised') {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath(); ctx.arc(-36, 0, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.arc(36, 0, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#1E293B';
          ctx.beginPath(); ctx.arc(-36, 0, 8, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(36, 0, 8, 0, Math.PI * 2); ctx.fill();
        } else if (emoId === 'angry') {
          ctx.beginPath(); ctx.arc(-36, 2, 11, 0, Math.PI, false); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.arc(36, 2, 11, 0, Math.PI, false); ctx.closePath(); ctx.fill();
        } else if (emoId === 'sleepy') {
          // 閉眼下垂睫毛睡覺眼
          ctx.beginPath(); ctx.arc(-36, -4, 15, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
          ctx.beginPath(); ctx.arc(36, -4, 15, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
        } else {
          // shy 閃亮側看眼＋紅通通害羞腮紅斜線
          ctx.beginPath(); ctx.arc(-34, 0, 11, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(34, 0, 11, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath(); ctx.arc(-30, -4, 4, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(38, -4, 4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(244, 63, 94, 0.45)';
          ctx.beginPath(); ctx.ellipse(-52, 18, 16, 10, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(52, 18, 16, 10, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      function drawMouth(ctx, emoId, cx, cy, scale) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);
        ctx.strokeStyle = '#7F1D1D';
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';

        if (emoId === 'happy') {
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.arc(0, -6, 30, 0, Math.PI, false);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (emoId === 'sad') {
          ctx.beginPath();
          ctx.arc(0, 20, 26, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        } else if (emoId === 'surprised') {
          ctx.fillStyle = '#991B1B';
          ctx.beginPath();
          ctx.ellipse(0, 4, 18, 24, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (emoId === 'angry') {
          ctx.beginPath();
          ctx.moveTo(-28, 6);
          ctx.lineTo(-10, -4);
          ctx.lineTo(10, 6);
          ctx.lineTo(28, -4);
          ctx.stroke();
        } else if (emoId === 'sleepy') {
          ctx.fillStyle = '#FCA5A5';
          ctx.beginPath();
          ctx.arc(0, 4, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          // shy 靦腆小巧波浪嘴
          ctx.beginPath();
          ctx.arc(-9, 0, 9, 0, Math.PI, false);
          ctx.arc(9, 0, 9, 0, Math.PI, false);
          ctx.stroke();
        }
        ctx.restore();
      }

      const totalQuestions = api.level <= 3 ? 2 : 3;
      const optCount = api.level <= 3 ? 3 : 4;
      let solved = 0;
      let targetEmo = null;
      let browOpts = [];
      let eyeOpts = [];
      let mouthOpts = [];
      let picked = { brow: null, eye: null, mouth: null };
      let winBlinkTimer = 0;
      let facePop = 0;
      const snapHalos = [];

      function makeOptions(answer) {
        const others = EMOTIONS.filter(e => e.id !== answer.id).sort(() => Math.random() - 0.5).slice(0, optCount - 1);
        return [answer, ...others].sort(() => Math.random() - 0.5);
      }

      function nextEmotionQuestion() {
        winBlinkTimer = 0;
        targetEmo = EMOTIONS[(api.level + solved * 2 - 1) % EMOTIONS.length];
        if (solved > 0 && Math.random() < 0.5) {
          targetEmo = EMOTIONS[Math.floor(Math.random() * EMOTIONS.length)];
        }
        browOpts = makeOptions(targetEmo);
        eyeOpts = makeOptions(targetEmo);
        mouthOpts = makeOptions(targetEmo);
        picked = { brow: null, eye: null, mouth: null };

        api.setScore(`完成 ${solved} / ${totalQuestions} 個表情`);
        api.setPrompt(`${targetEmo.story} 請幫大圓臉拼出「${targetEmo.name}」的眉毛、眼睛跟嘴巴！`, true);

        api.clearHotspots();
        const cardW = Math.floor(390 / optCount) - 8;
        [browOpts, eyeOpts, mouthOpts].forEach((list, rIdx) => {
          const partKey = ['brow', 'eye', 'mouth'][rIdx];
          const partLabel = ['眉毛', '眼睛', '嘴巴'][rIdx];
          const ry = 106 + rIdx * 126;
          list.forEach((emo, cIdx) => {
            const cx = 372 + cIdx * (cardW + 10);
            api.addHotspot(
              `part_${rIdx}_${cIdx}`,
              cx, ry, cardW, 90,
              `${emo.name}的${partLabel}`,
              () => selectPart(partKey, emo),
              false
            );
          });
        });

        api.addHotspot('speak_again', 668, 16, 108, 52, '再聽一次故事題目', () => {
          api.speak(`${targetEmo.story} 請拼出${targetEmo.name}的表情喔！`);
        }, false);
      }

      function selectPart(partKey, emo) {
        if (winBlinkTimer > 0) return;
        picked[partKey] = emo.id;
        if (emo.id === targetEmo.id) {
          facePop = 0.3;
          const snapY = partKey === 'brow' ? 234 : (partKey === 'eye' ? 278 : 344);
          snapHalos.push({ x: 187, y: snapY, r: 18, maxR: 72, color: '#FACC15', life: 0.42, maxLife: 0.42 });
          api.sfx('pop');
          api.particles(190, 275, '#FACC15', 14);
        } else {
          api.sfx('bounce');
        }

        if (picked.brow === targetEmo.id && picked.eye === targetEmo.id && picked.mouth === targetEmo.id) {
          winBlinkTimer = 1.25;
          solved++;
          api.sfx('correct');
          if (typeof api.flash === 'function') api.flash('#FEF08A', 0.16);
          api.particles(190, 265, '#34D399', 28);
          api.popupText(190, 125, `${targetEmo.badge} ${targetEmo.name}拼對囉！`, '#16A34A');
          api.speak(`太棒了！這就是「${targetEmo.name}」的表情！`);
          api.setScore(`完成 ${solved} / ${totalQuestions} 個表情`);

          api.setTimeout(() => {
            if (solved >= totalQuestions) {
              api.winLevel(3, solved * 35, '你好棒！學會分辨好多不同的情緒表情囉！');
            } else {
              nextEmotionQuestion();
            }
          }, 1300);
        }
      }

      nextEmotionQuestion();

      api.onUpdate((dt) => {
        if (winBlinkTimer > 0) winBlinkTimer = Math.max(0, winBlinkTimer - dt);
        if (facePop > 0) facePop = Math.max(0, facePop - dt);
        for (let i = snapHalos.length - 1; i >= 0; i--) {
          snapHalos[i].life -= dt;
          if (snapHalos[i].life <= 0) snapHalos.splice(i, 1);
        }
      });

      api.onRender((ctx, elapsed) => {
        api.draw.bg(ctx, 'meadow', elapsed);

        // 上方題目橫幅與重聽鈕（維持精準熱區與按鈕座標對齊）
        api.draw.roundRect(ctx, 22, 12, 756, 62, 20, '#FFFFFF', '#F59E0B', 4);
        api.draw.text(ctx, `🎯 目標情緒：【${targetEmo.name}】 ${targetEmo.badge}`, 340, 43, 22, '#B45309');
        api.draw.pillButton(ctx, 668, 17, 102, 50, '🔊 故事', '#3B82F6', '#FFFFFF', false);

        // 左側木頭畫架與大圓臉拼貼畫布（升級情緒暖光背景光暈與貼合彈性回饋！）
        api.draw.roundRect(ctx, 26, 86, 322, 396, 26, '#FFFFFF', '#38BDF8', 4);
        const fx = 187;
        const fy = 286 + (winBlinkTimer > 0 ? Math.sin(elapsed * 16) * 6 : 0);
        ctx.save();
        const auraR = Math.max(20, 146 + (winBlinkTimer > 0 ? Math.sin(elapsed * 8) * 10 : Math.sin(elapsed * 2.5) * 4));
        const emoAura = ctx.createRadialGradient(fx, fy, 40, fx, fy, auraR);
        emoAura.addColorStop(0, targetEmo.faceTint);
        emoAura.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.globalAlpha = winBlinkTimer > 0 ? 0.85 : 0.48;
        ctx.fillStyle = emoAura;
        ctx.beginPath();
        ctx.arc(fx, fy, auraR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const popScale = facePop > 0 ? 1 + Math.sin((facePop / 0.3) * Math.PI) * 0.055 : 1;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(popScale, popScale);
        ctx.translate(-fx, -fy);

        // 1. 立體雙耳與溫暖粉橘內耳窩弧線
        [-118, 118].forEach(ex => {
          const sign = Math.sign(ex);
          api.draw.glossyBall(ctx, fx + ex, fy, 26, '#FDE68A', '#D97706');
          ctx.save();
          ctx.fillStyle = 'rgba(251, 146, 60, 0.45)';
          ctx.beginPath();
          ctx.arc(fx + ex - sign * 3, fy + 1, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(fx + ex - sign * 2, fy + 1, 8, sign < 0 ? -Math.PI * 0.6 : Math.PI * 0.4, sign < 0 ? Math.PI * 0.6 : Math.PI * 1.6);
          ctx.stroke();
          ctx.restore();
        });

        // 2. 溫暖大圓臉主體
        api.draw.glossyBall(ctx, fx, fy, 118, winBlinkTimer > 0 ? targetEmo.faceTint : '#FEF3C7', '#D97706');

        // 3. 紅撲撲蘋果肌雙頰與亮白斜向高光點
        ctx.save();
        const cheekAlpha = picked.eye === 'shy' ? 0.62 : 0.42;
        const cheekLGrad = ctx.createRadialGradient(fx - 74, fy + 20, 4, fx - 74, fy + 20, 28);
        cheekLGrad.addColorStop(0, `rgba(251, 113, 133, ${cheekAlpha})`);
        cheekLGrad.addColorStop(1, 'rgba(251, 113, 133, 0)');
        ctx.fillStyle = cheekLGrad;
        ctx.beginPath(); ctx.arc(fx - 74, fy + 20, 28, 0, Math.PI * 2); ctx.fill();

        const cheekRGrad = ctx.createRadialGradient(fx + 74, fy + 20, 4, fx + 74, fy + 20, 28);
        cheekRGrad.addColorStop(0, `rgba(251, 113, 133, ${cheekAlpha})`);
        cheekRGrad.addColorStop(1, 'rgba(251, 113, 133, 0)');
        ctx.fillStyle = cheekRGrad;
        ctx.beginPath(); ctx.arc(fx + 74, fy + 20, 28, 0, Math.PI * 2); ctx.fill();

        // 臉頰可愛雙白點高光
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.beginPath();
        ctx.ellipse(fx - 80, fy + 16, 4.5, 2.5, -0.35, 0, Math.PI * 2);
        ctx.ellipse(fx + 68, fy + 16, 4.5, 2.5, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 4. 蓬鬆層次栗棕捲髮瀏海、俏皮搖晃呆毛與金色髮絲紋理細節
        ctx.save();
        // 頭頂可愛隨風搖擺小呆毛
        const ahogeSway = Math.sin(elapsed * 3.5) * 5;
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(fx + 4, fy - 126);
        ctx.quadraticCurveTo(fx + 18 + ahogeSway, fy - 154, fx - 4 + ahogeSway, fy - 158);
        ctx.stroke();

        // 蓬鬆立體捲捲前瀏海
        ctx.fillStyle = '#78350F';
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 3;
        [[-66, -98, 24], [-34, -112, 27], [0, -116, 30], [34, -112, 27], [66, -98, 24]].forEach(([ox, oy, hr]) => {
          ctx.beginPath();
          ctx.arc(fx + ox, fy + oy, hr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        // 內部無縫填滿避免接縫黑線壓臉
        ctx.beginPath();
        ctx.ellipse(fx, fy - 110, 72, 20, 0, 0, Math.PI * 2);
        ctx.fill();

        // 柔和淺金棕髮絲高光弧線
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 2.8;
        [[-42, -116], [0, -121], [42, -116]].forEach(([sx, sy]) => {
          ctx.beginPath();
          ctx.arc(fx + sx, fy + sy + 8, 14, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        });
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(fx, fy - 113, 18, Math.PI * 1.25, Math.PI * 1.75);
        ctx.stroke();
        ctx.restore();

        const isBlinking = winBlinkTimer > 0 && Math.floor(elapsed * 8) % 2 === 1;

        // 眉毛區
        if (picked.brow) {
          drawBrows(ctx, picked.brow, fx, fy - 52, 1.05);
        } else {
          api.draw.roundRect(ctx, fx - 72, fy - 68, 144, 30, 10, 'rgba(203,213,225,0.45)', '#94A3B8', 2);
          api.draw.text(ctx, '選眉毛', fx, fy - 53, 15, '#64748B');
        }

        // 眼睛區
        if (picked.eye) {
          drawEyes(ctx, picked.eye, fx, fy - 8, 1.05, isBlinking);
        } else {
          api.draw.roundRect(ctx, fx - 72, fy - 24, 144, 34, 10, 'rgba(203,213,225,0.45)', '#94A3B8', 2);
          api.draw.text(ctx, '選眼睛', fx, fy - 7, 15, '#64748B');
        }

        // 小鼻子
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(fx, fy + 20, 7, 0, Math.PI * 2);
        ctx.fill();

        // 嘴巴區
        if (picked.mouth) {
          drawMouth(ctx, picked.mouth, fx, fy + 58, 1.05);
        } else {
          api.draw.roundRect(ctx, fx - 58, fy + 40, 116, 38, 10, 'rgba(203,213,225,0.45)', '#94A3B8', 2);
          api.draw.text(ctx, '選嘴巴', fx, fy + 59, 15, '#64748B');
        }

        if (winBlinkTimer > 0) {
          api.draw.emoji(ctx, targetEmo.badge, fx + 95, fy - 90, 46);
          for (let s = 0; s < 5; s++) {
            const ang = elapsed * 2.8 + (s * Math.PI * 2) / 5;
            api.draw.star(ctx, fx + Math.cos(ang) * 136, fy + Math.sin(ang) * 136, 9, 4, 4, '#FACC15', '#FFFFFF');
          }
        }
        ctx.restore();

        // 五官貼對瞬發閃光波紋
        snapHalos.forEach(sh => {
          const p = 1 - sh.life / (sh.maxLife || 0.42);
          const alpha = Math.max(0, 1 - p);
          const r = Math.max(1, sh.r + (sh.maxR - sh.r) * p);
          ctx.save();
          ctx.globalAlpha = alpha * 0.72;
          ctx.strokeStyle = sh.color;
          ctx.lineWidth = Math.max(1.5, 4.5 * alpha);
          ctx.beginPath();
          ctx.arc(sh.x, sh.y, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        // 右側三排五官貼紙盤（100% 維持既有按鈕與熱區座標，僅加入懸停柔光邊框提示）
        const cardW = Math.floor(390 / optCount) - 8;
        const rowMeta = [
          { key: 'brow', label: '1. 挑眉毛', list: browOpts, drawFn: (c, id, x, y) => drawBrows(c, id, x, y + 6, 0.62) },
          { key: 'eye', label: '2. 挑眼睛', list: eyeOpts, drawFn: (c, id, x, y) => drawEyes(c, id, x, y + 2, 0.62, false) },
          { key: 'mouth', label: '3. 挑嘴巴', list: mouthOpts, drawFn: (c, id, x, y) => drawMouth(c, id, x, y + 2, 0.72) }
        ];

        rowMeta.forEach((rm, rIdx) => {
          const ry = 106 + rIdx * 126;
          api.draw.text(ctx, rm.label, 374, ry - 12, 16.5, '#1E293B', 'left', '#FFFFFF', 4);
          rm.list.forEach((emo, cIdx) => {
            const cx = 372 + cIdx * (cardW + 10);
            const isSel = picked[rm.key] === emo.id;
            const isRight = isSel && emo.id === targetEmo.id;
            const isHover = !isSel && api.pointer.x >= cx && api.pointer.x <= cx + cardW &&
              api.pointer.y >= ry && api.pointer.y <= ry + 90;
            api.draw.roundRect(
              ctx,
              cx,
              ry,
              cardW,
              90,
              18,
              isSel ? (isRight ? '#DCFCE7' : '#FEF2F2') : (isHover ? '#FEFCE8' : '#FFFFFF'),
              isSel ? (isRight ? '#22C55E' : '#F87171') : (isHover ? '#F59E0B' : '#CBD5E1'),
              isSel ? 4 : (isHover ? 3.5 : 2.5)
            );
            rm.drawFn(ctx, emo.id, cx + cardW / 2, ry + 45);
          });
        });
      });
    }
  });
})();
