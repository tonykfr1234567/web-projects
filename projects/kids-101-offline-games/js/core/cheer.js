/**
 * 兒童百款離線遊戲樂園 — 遊玩中不定時獎勵與讚美系統（KidsCheer） (cheer.js)
 *
 * 參考兒童心理與 Khan Academy Kids／PBS KIDS 的「肯定努力」設計：
 * 1. 不定時驚喜禮物：小朋友持續專心玩（有實際操作）一段時間後，隨機送出可愛貼紙（含閃亮稀有貼紙）。
 * 2. 成功讚美：答對、得分、合成等成功音效累積到里程碑時，給予具體又溫暖的稱讚。
 * 3. 溫柔鼓勵：連續答錯時不責備，改由布丁熊說「沒關係，再試一次」。
 * 4. 過關獎勵：每次過關都在過關視窗加碼送一張貼紙。
 * 5. 手機／平板直立時：自動切換「直立全螢幕沉浸版面」，上方布丁熊讚美區、中間遊戲、
 *    下方大顆方向鍵與貼紙收藏列，背景以即時柔焦延伸遊戲畫面，整個直立畫面不留空白。
 *
 * 全部離線、全臺灣正體中文、不影響任何遊戲邏輯；所有呼叫皆有防呆保護。
 */
(function () {
  const STORE_KEY = 'kids_cheer_stickers_v1';

  const STICKERS = [
    { e: '🐶', n: '小狗' }, { e: '🐱', n: '小貓咪' }, { e: '🐰', n: '小兔子' }, { e: '🐼', n: '貓熊' },
    { e: '🐻', n: '小熊' }, { e: '🐸', n: '小青蛙' }, { e: '🐥', n: '小雞' }, { e: '🦁', n: '小獅子' },
    { e: '🐷', n: '小豬' }, { e: '🐧', n: '企鵝' }, { e: '🐝', n: '小蜜蜂' }, { e: '🦋', n: '蝴蝶' },
    { e: '🐬', n: '海豚' }, { e: '🐢', n: '小烏龜' }, { e: '🦕', n: '恐龍' }, { e: '🌈', n: '彩虹' },
    { e: '⭐', n: '星星' }, { e: '🌻', n: '向日葵' }, { e: '🍓', n: '草莓' }, { e: '🍉', n: '西瓜' },
    { e: '🍎', n: '蘋果' }, { e: '🍒', n: '櫻桃' }, { e: '🍦', n: '冰淇淋' }, { e: '🍩', n: '甜甜圈' },
    { e: '🎂', n: '蛋糕' }, { e: '🚀', n: '火箭' }, { e: '🚗', n: '小汽車' }, { e: '🚂', n: '小火車' },
    { e: '🎈', n: '氣球' }, { e: '🎵', n: '音符' }, { e: '🌙', n: '月亮' }, { e: '🎁', n: '禮物' }
  ];

  const RARE_STICKERS = [
    { e: '🦄', n: '閃亮獨角獸' }, { e: '👑', n: '閃亮皇冠' }, { e: '🏆', n: '閃亮獎盃' }, { e: '💎', n: '閃亮寶石' }
  ];

  const PRAISE_LINES = [
    '你好認真喔！',
    '你沒有放棄，真的好棒！',
    '哇！你越玩越厲害了耶！',
    '好專心喔，布丁熊給你拍拍手！',
    '你的小腦袋好聰明！',
    '這一下做得好漂亮！',
    '繼續加油，你做得很好！',
    '你今天進步好多喔！',
    '超級厲害，給你一個大大的讚！',
    '{name}是小天才！',
    '{name}好棒棒！',
    '{name}的眼睛好亮，看得好仔細！'
  ];

  const ENCOURAGE_LINES = [
    '沒關係，慢慢來，你一定可以的！',
    '錯了也沒關係，再試一次就會了！',
    '深呼吸，布丁熊陪你一起想！',
    '每一次嘗試都在變厲害喔！'
  ];

  const MILESTONES = [3, 7, 12, 18, 25, 35, 50, 70, 100];

  const BEAR_SVG = `
    <svg viewBox="0 0 110 110" width="100%" height="100%" aria-hidden="true">
      <circle cx="24" cy="30" r="15" fill="#D97706" stroke="#4A2C2A" stroke-width="3.2"/>
      <circle cx="86" cy="30" r="15" fill="#D97706" stroke="#4A2C2A" stroke-width="3.2"/>
      <circle cx="24" cy="30" r="8" fill="#FDE68A"/>
      <circle cx="86" cy="30" r="8" fill="#FDE68A"/>
      <polygon points="55,4 58,12 66,12 60,17 62,25 55,20 48,25 50,17 44,12 52,12" fill="#FACC15" stroke="#4A2C2A" stroke-width="2"/>
      <circle cx="55" cy="58" r="36" fill="#F59E0B" stroke="#4A2C2A" stroke-width="3.5"/>
      <ellipse cx="40" cy="38" rx="11" ry="6" fill="rgba(255,255,255,0.34)" transform="rotate(-24,40,38)"/>
      <ellipse cx="55" cy="68" rx="18" ry="14" fill="#FEF3C7"/>
      <ellipse cx="32" cy="63" rx="7" ry="4.5" fill="rgba(251,113,133,0.58)"/>
      <ellipse cx="78" cy="63" rx="7" ry="4.5" fill="rgba(251,113,133,0.58)"/>
      <g class="cheer-bear-eyes">
        <circle cx="40" cy="54" r="5.4" fill="#4A2C2A"/>
        <circle cx="70" cy="54" r="5.4" fill="#4A2C2A"/>
        <circle cx="38" cy="51.8" r="2.1" fill="#FFFFFF"/>
        <circle cx="68" cy="51.8" r="2.1" fill="#FFFFFF"/>
      </g>
      <ellipse cx="55" cy="62" rx="5.2" ry="3.8" fill="#4A2C2A"/>
      <path d="M45,69 Q55,80 65,69" fill="#FB7185" stroke="#4A2C2A" stroke-width="3" stroke-linecap="round"/>
      <polygon points="55,92 43,86 43,98" fill="#FB7185" stroke="#4A2C2A" stroke-width="2"/>
      <polygon points="55,92 67,86 67,98" fill="#FB7185" stroke="#4A2C2A" stroke-width="2"/>
      <circle cx="55" cy="92" r="4" fill="#FACC15" stroke="#4A2C2A" stroke-width="2"/>
    </svg>`;

  // ---------------------------------------------------------------------------
  // 貼紙收藏（每位玩家分開記錄）
  // ---------------------------------------------------------------------------
  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function currentPlayer() {
    try {
      if (window.KidsStorage && typeof KidsStorage.getCurrentPlayer === 'function') {
        const p = KidsStorage.getCurrentPlayer();
        if (p && p.id) return p;
      }
    } catch (_) {}
    return { id: 'player_default_a', name: '小樂' };
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      const obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' ? obj : {};
    } catch (_) {
      return {};
    }
  }

  function saveStore(obj) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(obj)); } catch (_) {}
  }

  function playerRecord(store, pid) {
    if (!store[pid] || typeof store[pid] !== 'object') {
      store[pid] = { total: 0, byDate: {}, recent: [] };
    }
    const rec = store[pid];
    if (!rec.byDate || typeof rec.byDate !== 'object') rec.byDate = {};
    if (!Array.isArray(rec.recent)) rec.recent = [];
    rec.total = Number(rec.total) || 0;
    return rec;
  }

  function awardSticker(forceRare) {
    const rare = forceRare || Math.random() < 0.12;
    const pool = rare ? RARE_STICKERS : STICKERS;
    const st = pool[Math.floor(Math.random() * pool.length)];
    const p = currentPlayer();
    const store = loadStore();
    const rec = playerRecord(store, p.id);
    const tk = todayKey();
    rec.total += 1;
    rec.byDate[tk] = (Number(rec.byDate[tk]) || 0) + 1;
    rec.recent.unshift({ e: st.e, d: tk, r: rare ? 1 : 0 });
    if (rec.recent.length > 40) rec.recent.length = 40;
    // 只保留近 30 天每日紀錄，避免無限長大
    const keys = Object.keys(rec.byDate).sort();
    while (keys.length > 30) delete rec.byDate[keys.shift()];
    saveStore(store);
    return { sticker: st, rare };
  }

  function getStickerStats() {
    const p = currentPlayer();
    const rec = playerRecord(loadStore(), p.id);
    const tk = todayKey();
    return {
      total: rec.total,
      today: Number(rec.byDate[tk]) || 0,
      todayList: rec.recent.filter(x => x.d === tk).slice(0, 16)
    };
  }

  // ---------------------------------------------------------------------------
  // 狀態
  // ---------------------------------------------------------------------------
  const state = {
    active: false,
    gameDef: null,
    api: null,
    mount: null,
    activeTime: 0,
    nextSurpriseAt: 38,
    lastInputTs: 0,
    lastPraiseTs: 0,
    lastStickerTs: 0,
    successScore: 0,
    milestoneIdx: 0,
    wrongTimes: [],
    lastEncourageTs: 0,
    toastTimer: null,
    pendingSpeakTimer: null,
    frameCounter: 0,
    els: {}
  };

  const portraitMQ = (typeof window !== 'undefined' && window.matchMedia)
    ? window.matchMedia('(orientation: portrait)')
    : null;

  function isPortrait() {
    return Boolean(portraitMQ && portraitMQ.matches);
  }

  function nowMs() { return Date.now(); }

  function fillName(line) {
    return String(line).replace(/\{name\}/g, currentPlayer().name || '小朋友');
  }

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  // ---------------------------------------------------------------------------
  // DOM 建立（動態插入，不需修改 index.html 結構）
  // ---------------------------------------------------------------------------
  function ensureDom(mount) {
    const gameView = document.getElementById('gameView');
    if (!gameView) return;
    const els = state.els;

    if (!els.backdropWrap || !document.body.contains(els.backdropWrap)) {
      const wrap = document.createElement('div');
      wrap.id = 'stageBackdropWrap';
      wrap.className = 'stage-backdrop-wrap';
      wrap.setAttribute('aria-hidden', 'true');
      const cv = document.createElement('canvas');
      cv.className = 'stage-backdrop-canvas';
      cv.width = 72;
      cv.height = 128;
      const veil = document.createElement('div');
      veil.className = 'stage-backdrop-veil';
      wrap.appendChild(cv);
      wrap.appendChild(veil);
      gameView.insertBefore(wrap, gameView.firstChild);
      els.backdropWrap = wrap;
      els.backdropCanvas = cv;
      els.backdropCtx = cv.getContext('2d');
    }

    if (!els.panel || !document.body.contains(els.panel)) {
      const panel = document.createElement('div');
      panel.id = 'cheerPanel';
      panel.className = 'cheer-panel';
      panel.innerHTML = `
        <div class="cheer-bear" id="cheerBear">${BEAR_SVG}</div>
        <div class="cheer-main">
          <div class="cheer-bubble" id="cheerBubble" data-speak="布丁熊在這裡幫你加油喔！">布丁熊在這裡幫你加油喔！</div>
          <div class="cheer-meter" data-speak="繼續認真玩，下一個驚喜禮物快來囉！">
            <span class="cheer-meter-label">🎁 下一個驚喜</span>
            <div class="cheer-meter-track"><div class="cheer-meter-fill" id="cheerMeterFill"></div></div>
          </div>
        </div>
      `;
      const host = gameView.querySelector('.stage-canvas-host');
      gameView.insertBefore(panel, host || null);
      els.panel = panel;
      els.bear = panel.querySelector('#cheerBear');
      els.bubble = panel.querySelector('#cheerBubble');
      els.meterFill = panel.querySelector('#cheerMeterFill');
    }

    if (!els.tray || !document.body.contains(els.tray)) {
      const tray = document.createElement('div');
      tray.id = 'cheerTray';
      tray.className = 'cheer-tray';
      tray.innerHTML = `
        <div class="cheer-tray-title" id="cheerTrayTitle">🌟 今天收集的貼紙</div>
        <div class="cheer-tray-row" id="cheerTrayRow"></div>
      `;
      const dpad = document.getElementById('dpadBar');
      if (dpad && dpad.parentElement === gameView) {
        gameView.insertBefore(tray, dpad.nextSibling);
      } else {
        gameView.appendChild(tray);
      }
      els.tray = tray;
      els.trayTitle = tray.querySelector('#cheerTrayTitle');
      els.trayRow = tray.querySelector('#cheerTrayRow');
    }

    const stage = mount && mount.stageWrap ? mount.stageWrap : document.getElementById('stageFrame');
    if (stage && (!els.toast || !stage.contains(els.toast))) {
      const toast = document.createElement('div');
      toast.className = 'cheer-toast';
      toast.setAttribute('aria-live', 'polite');
      toast.innerHTML = `
        <span class="cheer-toast-bear">${BEAR_SVG}</span>
        <span class="cheer-toast-sticker"></span>
        <span class="cheer-toast-text"></span>
      `;
      stage.appendChild(toast);
      els.toast = toast;
      els.toastSticker = toast.querySelector('.cheer-toast-sticker');
      els.toastText = toast.querySelector('.cheer-toast-text');
    }
  }

  function renderTray(flashEmoji) {
    const els = state.els;
    if (!els.trayRow) return;
    const stats = getStickerStats();
    const pageSize = 8;
    const slots = Math.min(16, Math.max(pageSize, Math.ceil(stats.today / pageSize) * pageSize));
    const left = stats.today % pageSize === 0 && stats.today > 0 ? 0 : pageSize - (stats.today % pageSize);
    const goalText = stats.today === 0
      ? '認真玩就會得到驚喜貼紙，把貼紙本貼滿吧！'
      : (left === 0 ? '貼滿一整頁了，你真的好棒！' : `再收集 ${left} 張就貼滿一頁囉！`);
    els.trayTitle.innerHTML = `🌟 今天的貼紙本：<b>${stats.today}</b> 張<span class="cheer-tray-sub">${goalText}</span>`;
    els.trayTitle.setAttribute('data-speak', `今天已經收集 ${stats.today} 張貼紙，全部一共 ${stats.total} 張。${goalText}`);
    let html = '';
    for (let i = 0; i < slots; i++) {
      const s = stats.todayList[i];
      if (s) {
        html += `<span class="cheer-sticker-chip ${s.r ? 'is-rare' : ''} ${i === 0 && flashEmoji ? 'is-new' : ''}">${s.e}</span>`;
      } else {
        html += '<span class="cheer-sticker-chip is-empty" aria-hidden="true"></span>';
      }
    }
    els.trayRow.innerHTML = html;
  }

  function bounceBear() {
    const bear = state.els.bear;
    if (!bear) return;
    bear.classList.remove('is-cheering');
    void bear.offsetWidth;
    bear.classList.add('is-cheering');
  }

  // ---------------------------------------------------------------------------
  // 顯示讚美（視覺一定出現；語音避開遊戲正在講話的時候）
  // ---------------------------------------------------------------------------
  function speakGently(text) {
    if (!window.KidsTTS || !text) return;
    clearTimeout(state.pendingSpeakTimer);
    let tries = 0;
    const attempt = () => {
      if (!state.active) return;
      const synthBusy = window.speechSynthesis && window.speechSynthesis.speaking;
      const recent = KidsTTS.getLastSpeakTime ? (nowMs() - KidsTTS.getLastSpeakTime()) < 1800 : false;
      if ((synthBusy || recent) && tries < 6) {
        tries++;
        state.pendingSpeakTimer = setTimeout(attempt, 700);
        return;
      }
      if (synthBusy) return; // 遊戲一直在講題目就只顯示畫面，不打斷
      try { KidsTTS.speak(text, { pitch: 1.15, rate: 1.02 }); } catch (_) {}
    };
    attempt();
  }

  function showCheer(opts) {
    const o = opts || {};
    const els = state.els;
    const text = o.text || '';
    const sticker = o.sticker || '';

    if (els.bubble) {
      els.bubble.textContent = text;
      els.bubble.setAttribute('data-speak', text);
      els.bubble.classList.remove('is-pop');
      void els.bubble.offsetWidth;
      els.bubble.classList.add('is-pop');
    }
    bounceBear();

    if (els.toast) {
      els.toastText.textContent = text;
      els.toastSticker.textContent = sticker;
      els.toastSticker.style.display = sticker ? '' : 'none';
      els.toast.classList.toggle('is-rare', Boolean(o.rare));
      els.toast.classList.toggle('is-gentle', Boolean(o.gentle));
      els.toast.classList.remove('is-show');
      void els.toast.offsetWidth;
      els.toast.classList.add('is-show');
      clearTimeout(state.toastTimer);
      state.toastTimer = setTimeout(() => {
        if (els.toast) els.toast.classList.remove('is-show');
      }, o.duration || 2900);
    }

    if (o.sfx && window.KidsAudio && typeof KidsAudio.playSFX === 'function') {
      try { KidsAudio.playSFX(o.sfx); } catch (_) {}
    }

    if (o.confetti && state.api && typeof state.api.particles === 'function') {
      try {
        state.api.particles(400, 110, ['#FACC15', '#FB7185', '#38BDF8', '#34D399', '#A78BFA'], o.rare ? 40 : 26);
      } catch (_) {}
    }

    if (o.speak !== false) speakGently(o.speakText || text);
    state.lastPraiseTs = nowMs();
  }

  function givePraise(extra) {
    const line = fillName(pick(PRAISE_LINES));
    showCheer({ text: extra ? `${extra} ${line}` : line, sfx: 'star', confetti: false });
  }

  function giveSurprise(reason) {
    const { sticker, rare } = awardSticker(false);
    const name = currentPlayer().name || '小朋友';
    const lead = reason || `${name}好認真`;
    const text = rare
      ? `🎁 哇！閃亮稀有貼紙！${lead}，送你「${sticker.n}」！`
      : `🎁 驚喜禮物！${lead}，送你一張「${sticker.n}」貼紙！`;
    showCheer({
      text,
      sticker: sticker.e,
      rare,
      sfx: 'magic',
      confetti: true,
      duration: 3600
    });
    state.lastStickerTs = nowMs();
    renderTray(true);
  }

  function scheduleNextSurprise(first) {
    state.nextSurpriseAt = state.activeTime + (first ? (30 + Math.random() * 15) : (45 + Math.random() * 35));
  }

  // ---------------------------------------------------------------------------
  // 背景即時柔焦延伸（直立畫面時讓遊戲場景色彩延伸滿整個螢幕）
  // ---------------------------------------------------------------------------
  function drawCover(ctx, src, cw, ch) {
    const sw = src.width || 0;
    const sh = src.height || 0;
    if (!(sw > 0 && sh > 0)) return;
    const s = Math.max(cw / sw, ch / sh);
    const dw = sw * s;
    const dh = sh * s;
    ctx.drawImage(src, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
  }

  function updateBackdrop(canvas, domLayer) {
    const els = state.els;
    if (!els.backdropCtx || !isPortrait()) return;
    const ctx = els.backdropCtx;
    const cw = els.backdropCanvas.width;
    const ch = els.backdropCanvas.height;
    try {
      drawCover(ctx, canvas, cw, ch);
      if (domLayer) {
        const extra = domLayer.querySelectorAll('canvas');
        for (let i = 0; i < extra.length; i++) drawCover(ctx, extra[i], cw, ch);
      }
    } catch (_) {}
  }

  // ---------------------------------------------------------------------------
  // 輸入偵測（只有真的在玩才累積驚喜時間，閒置不送）
  // ---------------------------------------------------------------------------
  function markInput() {
    if (state.active) state.lastInputTs = nowMs();
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pointerdown', markInput, { capture: true, passive: true });
    window.addEventListener('keydown', markInput, { capture: true, passive: true });
    window.addEventListener('touchstart', markInput, { capture: true, passive: true });
  }

  // ---------------------------------------------------------------------------
  // 對外介面（由 engine.js 安全呼叫）
  // ---------------------------------------------------------------------------
  window.KidsCheer = {
    onSessionStart(ctx) {
      state.active = true;
      state.gameDef = ctx && ctx.gameDef;
      state.api = ctx && ctx.api;
      state.mount = ctx && ctx.mountElements;
      state.successScore = 0;
      state.milestoneIdx = 0;
      state.wrongTimes = [];
      state.lastInputTs = nowMs();
      state.frameCounter = 0;
      if (!state._everStarted) {
        state._everStarted = true;
        state.activeTime = 0;
        scheduleNextSurprise(true);
      } else if (state.nextSurpriseAt - state.activeTime > 80) {
        scheduleNextSurprise(false);
      }
      ensureDom(state.mount);
      renderTray(false);
      if (state.els.bubble) {
        const name = currentPlayer().name || '小朋友';
        const hello = `${name}加油！認真玩就會有驚喜禮物喔！`;
        state.els.bubble.textContent = hello;
        state.els.bubble.setAttribute('data-speak', hello);
      }
      if (state.els.toast) state.els.toast.classList.remove('is-show');
    },

    onSessionEnd() {
      state.active = false;
      state.api = null;
      clearTimeout(state.pendingSpeakTimer);
      clearTimeout(state.toastTimer);
      if (state.els.toast) state.els.toast.classList.remove('is-show');
    },

    onFrame(dt, canvas, domLayer, ended) {
      if (!state.active) return;
      state.frameCounter++;
      if (state.frameCounter % 5 === 0) updateBackdrop(canvas, domLayer);

      if (ended || document.hidden) return;
      const playingNow = nowMs() - state.lastInputTs < 20000;
      if (playingNow) state.activeTime += Math.min(0.1, Math.max(0, dt || 0));

      if (state.els.meterFill && state.frameCounter % 10 === 0) {
        const span = Math.max(1, state.nextSurpriseAt - (state._lastSurpriseBase || 0));
        const prog = Math.max(0, Math.min(1, (state.activeTime - (state._lastSurpriseBase || 0)) / span));
        state.els.meterFill.style.width = `${Math.round(prog * 100)}%`;
      }

      if (state.activeTime >= state.nextSurpriseAt && nowMs() - state.lastPraiseTs > 6000) {
        state._lastSurpriseBase = state.activeTime;
        scheduleNextSurprise(false);
        giveSurprise();
      }
    },

    onSfx(name) {
      if (!state.active) return;
      const t = nowMs();
      if (name === 'wrong' || name === 'lose') {
        state.wrongTimes = state.wrongTimes.filter(x => t - x < 20000);
        state.wrongTimes.push(t);
        if (state.wrongTimes.length >= 2 && t - state.lastEncourageTs > 15000 && t - state.lastPraiseTs > 5000) {
          state.lastEncourageTs = t;
          state.wrongTimes = [];
          showCheer({ text: pick(ENCOURAGE_LINES), gentle: true, sfx: null });
        }
        return;
      }
      let gain = 0;
      if (name === 'correct' || name === 'star' || name === 'coin' || name === 'magic') gain = 1;
      else if (name === 'pop' || name === 'slice') gain = 0.34;
      if (!gain) return;

      state.successScore += gain;
      // 表現越好，驚喜禮物來得越快（每次成功縮短 3 秒等待）
      state.nextSurpriseAt = Math.max(state.activeTime + 4, state.nextSurpriseAt - 3 * gain);

      const nextMs = MILESTONES[state.milestoneIdx];
      if (nextMs !== undefined && state.successScore >= nextMs) {
        state.milestoneIdx++;
        if (t - state.lastPraiseTs > 7000) {
          givePraise(`太棒了！已經成功 ${nextMs} 次囉！`);
        }
        return;
      }
      if (gain >= 1 && t - state.lastPraiseTs > 20000 && Math.random() < 0.22) {
        givePraise('');
      }
    },

    onWin(modalWrap, stars) {
      if (!modalWrap) return;
      const { sticker, rare } = awardSticker(stars >= 3 && Math.random() < 0.25);
      const modal = modalWrap.querySelector('.stage-modal');
      const actions = modalWrap.querySelector('.modal-actions');
      if (modal) {
        const row = document.createElement('div');
        row.className = 'modal-sticker-reward' + (rare ? ' is-rare' : '');
        const txt = rare ? `過關大獎：閃亮稀有「${sticker.n}」貼紙！` : `過關獎勵：送你一張「${sticker.n}」貼紙！`;
        row.setAttribute('data-speak', txt);
        row.innerHTML = `<span class="modal-sticker-emoji">${sticker.e}</span><span class="modal-sticker-text">${txt}</span>`;
        modal.insertBefore(row, actions || null);
      }
      setTimeout(() => {
        if (window.KidsAudio && typeof KidsAudio.playSFX === 'function') {
          try { KidsAudio.playSFX('star'); } catch (_) {}
        }
      }, 650);
      state.lastStickerTs = nowMs();
      if (state.els.bubble) {
        const msg = `${currentPlayer().name || '你'}過關了！布丁熊好替你開心！`;
        state.els.bubble.textContent = msg;
        state.els.bubble.setAttribute('data-speak', msg);
        bounceBear();
      }
      renderTray(true);
    },

    onLose() {
      if (state.els.bubble) {
        const msg = pick(ENCOURAGE_LINES);
        state.els.bubble.textContent = msg;
        state.els.bubble.setAttribute('data-speak', msg);
        bounceBear();
      }
    },

    getStickerStats,

    // 供測試或家長手動觸發
    _debugSurprise() { giveSurprise(); },
    _debugPraise() { givePraise(''); },
    _debugEncourage() { showCheer({ text: pick(ENCOURAGE_LINES), gentle: true }); },
    _debugApi() { return state.api; },
    _debugState() {
      return {
        active: state.active,
        activeTime: Number(state.activeTime.toFixed(2)),
        nextSurpriseAt: Number(state.nextSurpriseAt.toFixed(2)),
        successScore: Number(state.successScore.toFixed(2)),
        portrait: isPortrait()
      };
    }
  };
})();
