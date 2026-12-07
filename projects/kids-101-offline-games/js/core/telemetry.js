/**
 * 兒童百款離線遊戲樂園 — 跨裝置人流數、新增玩家即時同步與裝置數據觀測（KidsTelemetry） (telemetry.js)
 *
 * 1. 人流數：每次打開網站（每個分頁一次）算一次造訪，所有裝置看到同一組同步數字（Cloudflare D1，並可同步備份至 Google Drive）。
 * 2. 裝置數據與進度隔離：每台裝置有獨立裝置代碼，只上傳「本機全玩家的進度摘要」供觀測，不會從雲端回寫覆蓋別台裝置的遊玩進度，杜絕互相干擾或冒用。
 * 3. 新增玩家即時同步：任一裝置新增玩家時，立即通知雲端共享名單，其他裝置打開或輪詢時即時出現該玩家，但各裝置遊玩紀錄各自獨立。
 * 4. 數據觀測：輸入家長密碼後，即時顯示各裝置、IP、目前使用的玩家、每款遊戲進度與遊玩小時數（每 10 秒自動更新）。
 * 離線時全部安靜略過，完全不影響離線遊玩。
 */
(function () {
  const PROD_ORIGIN = (typeof window !== 'undefined' && window.KIDS_TELEMETRY_ORIGIN) || '';
  const API_BASE = PROD_ORIGIN ? (PROD_ORIGIN.replace(/\/+$/, '') + '/api') : '/api';
  const DEVICE_KEY = 'kids_device_id_v1';
  const LABEL_KEY = 'kids_device_label_v1';
  const SESSION_KEY = 'kids_visit_counted_v1';
  const PIN_KEY = 'kids_monitor_pin_v1';

  // 防止本機自動化無頭測試（HeadlessChrome）污染正式人流數與玩家名單；專責雲端實測可透過參數開啟
  const IS_HEADLESS = /HeadlessChrome/i.test(navigator.userAgent || '');
  const ALLOW_HEADLESS = /(?:[?&])telemetry_test=1(?:&|$)/.test(location.search || '') || (() => {
    try { return sessionStorage.getItem('kids_allow_headless_telemetry') === '1'; } catch (_) { return false; }
  })();
  const NETWORK_ENABLED = !IS_HEADLESS || ALLOW_HEADLESS;

  let lastStats = null;
  let lastSharedPlayers = [];
  let syncTimer = null;
  let lastSyncAt = 0;
  let monitorTimer = null;
  let pinKeyHandler = null;
  const statsListeners = [];

  function randomId() {
    if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const a = new Uint8Array(16);
    (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.floor(Math.random() * 256); });
    return Array.from(a, b => b.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
  }

  function getDeviceId() {
    let id = '';
    try { id = localStorage.getItem(DEVICE_KEY) || ''; } catch (_) {}
    if (!/^[a-zA-Z0-9-]{8,64}$/.test(id)) {
      id = randomId();
      try { localStorage.setItem(DEVICE_KEY, id); } catch (_) {}
    }
    return id;
  }

  function autoDeviceLabel() {
    const ua = navigator.userAgent || '';
    const touch = (navigator.maxTouchPoints || 0) > 1;
    let dev = '電腦';
    if (/iPhone/.test(ua)) dev = 'iPhone';
    else if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch)) dev = 'iPad';
    else if (/Android/.test(ua)) dev = /Mobile/.test(ua) ? 'Android 手機' : 'Android 平板';
    else if (/Windows/.test(ua)) dev = 'Windows 電腦';
    else if (/Macintosh/.test(ua)) dev = 'Mac 電腦';
    let br = '瀏覽器';
    if (/Edg\//.test(ua)) br = 'Edge';
    else if (/CriOS|Chrome\//.test(ua)) br = 'Chrome';
    else if (/FxiOS|Firefox\//.test(ua)) br = 'Firefox';
    else if (/Safari/.test(ua)) br = 'Safari';
    return `${dev}・${br}`;
  }

  function getDeviceLabel() {
    let label = '';
    try { label = localStorage.getItem(LABEL_KEY) || ''; } catch (_) {}
    return label || autoDeviceLabel();
  }

  function setDeviceLabel(label) {
    const clean = String(label || '').trim().slice(0, 40);
    try {
      if (clean) localStorage.setItem(LABEL_KEY, clean);
      else localStorage.removeItem(LABEL_KEY);
    } catch (_) {}
    syncNow('rename', true);
    return getDeviceLabel();
  }

  function applySharedPlayers(list) {
    if (!Array.isArray(list)) return;
    lastSharedPlayers = list;
    if (window.KidsStorage && typeof KidsStorage.mergeSharedPlayers === 'function') {
      try { KidsStorage.mergeSharedPlayers(list); } catch (_) {}
    }
  }

  function emitStats(stats) {
    if (!stats) return;
    lastStats = stats;
    statsListeners.forEach(fn => { try { fn(stats); } catch (_) {} });
    renderTrafficPill();
  }

  function shrinkAvatarForSync(dataUrl) {
    return new Promise(resolve => {
      if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) { resolve(''); return; }
      if (dataUrl.length <= 36000) { resolve(dataUrl); return; }
      try {
        const img = new Image();
        img.onload = () => {
          try {
            const c = document.createElement('canvas');
            c.width = 144;
            c.height = 144;
            const ctx = c.getContext('2d');
            const s = Math.min(img.width, img.height);
            ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 144, 144);
            const out = c.toDataURL('image/jpeg', 0.72);
            resolve(out.length <= 46000 ? out : '');
          } catch (_) { resolve(''); }
        };
        img.onerror = () => resolve('');
        img.src = dataUrl;
      } catch (_) { resolve(''); }
    });
  }

  async function post(path, body) {
    const resp = await fetch(API_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store'
    });
    return resp.json();
  }

  function buildPayload() {
    const snap = (window.KidsStorage && typeof KidsStorage.getDeviceSnapshot === 'function') ? KidsStorage.getDeviceSnapshot() : { players: [] };
    return {
      deviceId: getDeviceId(),
      deviceLabel: getDeviceLabel(),
      currentPlayer: snap.currentPlayer || '',
      snapshot: Object.assign({
        screen: `${screen.width}x${screen.height}`,
        appVersion: (document.querySelector('.brand-sub') || {}).textContent ? document.querySelector('.brand-sub').textContent.trim().slice(0, 16) : 'v3.3'
      }, snap)
    };
  }

  async function syncNow(reason, force) {
    if (!NETWORK_ENABLED) return;
    clearTimeout(syncTimer);
    const now = Date.now();
    if (!force && now - lastSyncAt < 15000) {
      syncTimer = setTimeout(() => syncNow(reason, true), 15000 - (now - lastSyncAt));
      return;
    }
    lastSyncAt = now;
    try {
      const r = await post('/sync', buildPayload());
      if (r && r.ok) {
        if (r.stats) emitStats(r.stats);
        if (r.sharedPlayers) applySharedPlayers(r.sharedPlayers);
      }
    } catch (_) { /* 離線就略過 */ }
  }

  function scheduleSync(reason, delay) {
    if (!NETWORK_ENABLED) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => syncNow(reason, true), delay == null ? 1200 : delay);
  }

  async function pushNewPlayer(detail) {
    if (!NETWORK_ENABLED || !detail || !detail.name) return;
    try {
      const smallAvatar = await shrinkAvatarForSync(detail.avatar || '');
      const r = await post('/players', {
        deviceId: getDeviceId(),
        name: detail.name,
        avatar: smallAvatar
      });
      if (r && r.ok) {
        if (r.stats) emitStats(r.stats);
        if (r.sharedPlayers) applySharedPlayers(r.sharedPlayers);
      }
    } catch (_) {}
    syncNow('player-created', true);
  }

  async function countVisit() {
    if (!NETWORK_ENABLED) {
      renderTrafficPill(true);
      return;
    }
    let first = false;
    try {
      first = !sessionStorage.getItem(SESSION_KEY);
      if (first) sessionStorage.setItem(SESSION_KEY, '1');
    } catch (_) {}
    try {
      const r = await post('/visit', { deviceId: getDeviceId(), deviceLabel: getDeviceLabel(), newSession: first });
      if (r && r.ok) {
        if (r.stats) emitStats(r.stats);
        if (r.sharedPlayers) applySharedPlayers(r.sharedPlayers);
      }
    } catch (_) {
      renderTrafficPill(true);
    }
  }

  async function refreshStats() {
    if (!NETWORK_ENABLED) return;
    try {
      const resp = await fetch(API_BASE + '/stats', { cache: 'no-store' });
      const r = await resp.json();
      if (r && r.ok) {
        if (r.stats) emitStats(r.stats);
        if (r.sharedPlayers) applySharedPlayers(r.sharedPlayers);
      }
    } catch (_) {}
  }

  async function fetchMonitor(pin) {
    const resp = await fetch(API_BASE + '/monitor', { headers: { 'X-Monitor-Pin': String(pin || '') }, cache: 'no-store' });
    const data = await resp.json().catch(() => ({ ok: false, error: '伺服器沒有回應' }));
    if (data && data.ok) {
      if (data.stats) emitStats(data.stats);
      if (data.sharedPlayers) applySharedPlayers(data.sharedPlayers);
    }
    return data;
  }

  // ---------------------------------------------------------------------------
  // 介面：頂欄人流數＋數據觀測視窗
  // ---------------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function fmtNum(n) { return Number(n || 0).toLocaleString('zh-TW'); }

  function fmtHours(sec) {
    const s = Math.max(0, Number(sec) || 0);
    if (s < 60) return `${Math.round(s)} 秒`;
    const h = s / 3600;
    return h >= 1 ? `${h.toFixed(2)} 小時` : `${Math.round(s / 60)} 分鐘`;
  }

  function fmtAgo(ts) {
    if (!ts) return '—';
    const diff = Math.max(0, Date.now() - ts);
    if (diff < 60000) return '剛剛';
    if (diff < 3600000) return `${Math.floor(diff / 60000)} 分鐘前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小時前`;
    const d = new Date(ts);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function renderTrafficPill(offline) {
    const el = document.getElementById('trafficPill');
    if (!el) return;
    if (!lastStats) {
      el.textContent = offline ? '👀 人流：離線中' : '👀 人流：讀取中';
      el.setAttribute('data-speak', offline ? '目前離線，連上網路後會顯示同步人流數' : '正在讀取同步人流數');
      return;
    }
    const s = lastStats;
    el.innerHTML = `👀 人流 <b>${fmtNum(s.totalVisits)}</b><span class="traffic-sub">今天 ${fmtNum(s.todayVisits)}・線上 ${fmtNum(s.onlineNow)}</span>`;
    el.setAttribute('data-speak', `網站總共有 ${s.totalVisits} 人次造訪，今天 ${s.todayVisits} 人次，目前有 ${s.onlineNow} 台裝置在線上，一共 ${s.devices} 台裝置玩過`);
  }

  function dialogWrap() { return document.getElementById('globalDialogWrap'); }

  function detachPinKeys() {
    if (pinKeyHandler) {
      window.removeEventListener('keydown', pinKeyHandler);
      pinKeyHandler = null;
    }
  }

  function closeMonitor() {
    detachPinKeys();
    clearInterval(monitorTimer);
    monitorTimer = null;
    const w = dialogWrap();
    if (w) w.classList.add('hidden');
  }

  function openMonitor() {
    const w = dialogWrap();
    if (!w) return;
    let saved = '';
    try { saved = sessionStorage.getItem(PIN_KEY) || ''; } catch (_) {}
    if (saved) { loadMonitor(saved, true); return; }
    renderPinPad('');
  }

  function renderPinPad(msg, isErrorShake) {
    detachPinKeys();
    const w = dialogWrap();
    w.classList.remove('hidden');
    w.innerHTML = `
      <div class="global-dialog tm-dialog tm-pin-dialog tm-vault-card ${isErrorShake ? 'is-shake is-error' : ''}" id="tmVaultCard">
        <div class="tm-vault-ambient" aria-hidden="true"></div>
        <div class="tm-head tm-vault-head">
          <h2 class="tm-title tm-vault-title" data-speak="數據觀測，請家長輸入密碼">📊 數據觀測（家長金鑰）</h2>
          <button type="button" class="toy-btn btn-pink" id="tmCloseBtn" data-speak="關閉">✖ 關閉</button>
        </div>
        <p class="tm-note tm-vault-note">查看各裝置 IP、使用玩家與遊玩小時數，請輸入家長密碼。</p>

        <div class="tm-vault-meta-row">
          <span class="tm-vault-kicker">VAULT MASTER KEY・安全驗證</span>
          <span class="tm-vault-counter" id="tmPinCounter">00 / 08 碼</span>
        </div>

        <div class="tm-vault-capsule" id="tmVaultCapsule">
          <span class="tm-vault-lock" id="tmVaultLock" aria-hidden="true">🔒</span>
          <div class="tm-vault-dots" id="tmPinDisplay" aria-label="密碼輸入顯示區">
            <span class="tm-vault-placeholder">請輸入家長密碼…</span>
            <span class="tm-vault-cursor"></span>
          </div>
          <button type="button" class="tm-vault-eye" id="tmPinEyeBtn" title="顯示或隱藏密碼" data-speak="切換顯示或隱藏密碼">👁️</button>
          <span class="tm-vault-status-pill" id="tmPinStatusPill">待輸入</span>
        </div>

        <div class="tm-vault-spectrum" id="tmPinSpectrum" aria-hidden="true">
          <div class="tm-spec-seg"><div class="tm-spec-fill" id="tmSpec0"></div></div>
          <div class="tm-spec-seg"><div class="tm-spec-fill" id="tmSpec1"></div></div>
          <div class="tm-spec-seg"><div class="tm-spec-fill" id="tmSpec2"></div></div>
          <div class="tm-spec-seg"><div class="tm-spec-fill" id="tmSpec3"></div></div>
        </div>

        <div class="tm-vault-foot-row">
          <span class="tm-vault-entropy" id="tmPinEntropy">冷光譜驗證・等待輸入</span>
          <div class="tm-vault-chips">
            <span class="tm-vault-chip" id="tmChipLen">● 4+ 碼</span>
            <span class="tm-vault-chip" id="tmChipNum">● 0–9 數字</span>
          </div>
        </div>

        <p class="tm-pin-msg tm-vault-msg" id="tmPinMsg">${esc(msg || '')}</p>

        <div class="tm-pin-grid tm-vault-grid">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" class="tm-pin-key tm-vault-key" data-k="${n}">${n}</button>`).join('')}
          <button type="button" class="tm-pin-key tm-vault-key tm-pin-clear" data-k="C">清除</button>
          <button type="button" class="tm-pin-key tm-vault-key" data-k="0">0</button>
          <button type="button" class="tm-pin-key tm-vault-key tm-pin-ok" data-k="OK">🔓 解鎖</button>
        </div>
      </div>`;

    let pin = '';
    let showPlain = false;
    let loading = false;
    const card = w.querySelector('#tmVaultCard');
    const disp = w.querySelector('#tmPinDisplay');
    const counterEl = w.querySelector('#tmPinCounter');
    const lockEl = w.querySelector('#tmVaultLock');
    const pillEl = w.querySelector('#tmPinStatusPill');
    const entropyEl = w.querySelector('#tmPinEntropy');
    const chipLen = w.querySelector('#tmChipLen');
    const chipNum = w.querySelector('#tmChipNum');
    const msgEl = w.querySelector('#tmPinMsg');
    const eyeBtn = w.querySelector('#tmPinEyeBtn');
    const segs = [0, 1, 2, 3].map(i => w.querySelector('#tmSpec' + i));

    const draw = (justAdded) => {
      const len = pin.length;
      counterEl.textContent = `${String(len).padStart(2, '0')} / 08 碼`;

      // 渲染冷光譜發光圓點／數字與脈衝游標
      if (len === 0) {
        disp.innerHTML = `<span class="tm-vault-placeholder">請輸入家長密碼…</span><span class="tm-vault-cursor"></span>`;
      } else {
        let html = '';
        for (let i = 0; i < len; i++) {
          const isNew = justAdded && i === len - 1;
          if (showPlain) {
            html += `<span class="tm-vault-char ${isNew ? 'is-pop' : ''}">${esc(pin[i])}</span>`;
          } else {
            html += `<span class="tm-vault-dot ${isNew ? 'is-pop' : ''}"></span>`;
          }
        }
        html += `<span class="tm-vault-cursor"></span>`;
        disp.innerHTML = html;
      }

      // 4 段冷光譜分段能量條動畫
      const segFillPcts = [
        len >= 1 ? Math.min(100, (len / 1) * 100) : 0,
        len >= 2 ? 100 : 0,
        len >= 3 ? (len === 3 ? 65 : 100) : 0,
        len >= 4 ? Math.min(100, ((len - 3) / 3) * 100) : 0
      ];
      segs.forEach((el, idx) => {
        if (!el) return;
        el.style.width = `${segFillPcts[idx]}%`;
        el.classList.toggle('is-lit', segFillPcts[idx] > 0);
      });

      // 狀態膠囊與冷光譜文字
      card.classList.remove('lvl-1', 'lvl-2', 'lvl-3', 'lvl-4');
      if (len === 0) {
        pillEl.textContent = '待輸入';
        entropyEl.textContent = '冷光譜驗證・等待輸入';
        lockEl.textContent = '🔒';
      } else if (len < 4) {
        card.classList.add('lvl-1');
        pillEl.textContent = `輸入中`;
        entropyEl.textContent = `光譜強度・已輸入 ${len} 碼`;
        lockEl.textContent = '🔐';
      } else if (len < 6) {
        card.classList.add('lvl-3');
        pillEl.textContent = '就緒';
        entropyEl.textContent = `光譜強度・${len} 碼就緒`;
        lockEl.textContent = '🔓';
      } else {
        card.classList.add('lvl-4');
        pillEl.textContent = '強健';
        entropyEl.textContent = `光譜強度・${len} 碼強健`;
        lockEl.textContent = '🔓';
      }
      if (chipLen) chipLen.classList.toggle('is-on', len >= 4);
      if (chipNum) chipNum.classList.toggle('is-on', len >= 1);
    };

    const submitPin = () => {
      if (!pin || loading) return;
      loading = true;
      pillEl.textContent = '驗證中…';
      card.classList.add('is-verifying');
      detachPinKeys();
      loadMonitor(pin, false);
    };

    const handleKey = (k) => {
      if (loading) return;
      if (window.KidsAudio) KidsAudio.playSFX('click');
      card.classList.remove('is-error', 'is-shake');
      if (msgEl && msgEl.textContent) msgEl.textContent = '';

      if (k === 'C') {
        pin = '';
        draw(false);
      } else if (k === 'BS') {
        pin = pin.slice(0, -1);
        draw(false);
      } else if (k === 'OK') {
        if (!pin) {
          card.classList.add('is-error', 'is-shake');
          if (msgEl) msgEl.textContent = '請先輸入家長密碼喔！';
          return;
        }
        submitPin();
      } else if (/^\d$/.test(k) && pin.length < 8) {
        pin += k;
        draw(true);
      }
    };

    draw(false);

    if (eyeBtn) {
      eyeBtn.onclick = () => {
        if (window.KidsAudio) KidsAudio.playSFX('click');
        showPlain = !showPlain;
        eyeBtn.textContent = showPlain ? '🙈' : '👁️';
        draw(false);
      };
    }

    w.querySelector('#tmCloseBtn').onclick = closeMonitor;
    w.querySelectorAll('.tm-pin-key').forEach(b => {
      b.onclick = () => handleKey(b.getAttribute('data-k'));
    });
    pinKeyHandler = (ev) => {
      if (!w || w.classList.contains('hidden') || !w.querySelector('.tm-pin-dialog')) { detachPinKeys(); return; }
      if (/^\d$/.test(ev.key)) { ev.preventDefault(); handleKey(ev.key); }
      else if (ev.key === 'Backspace') { ev.preventDefault(); handleKey('BS'); }
      else if (ev.key === 'Enter') { ev.preventDefault(); handleKey('OK'); }
      else if (ev.key === 'Escape') { ev.preventDefault(); closeMonitor(); }
    };
    window.addEventListener('keydown', pinKeyHandler);
  }

  async function loadMonitor(pin, silent) {
    let data;
    try {
      data = await fetchMonitor(pin);
    } catch (_) {
      data = { ok: false, error: '目前連不上網路，無法讀取數據' };
    }
    if (!data || !data.ok) {
      try { sessionStorage.removeItem(PIN_KEY); } catch (_) {}
      clearInterval(monitorTimer);
      monitorTimer = null;
      const extra = data && typeof data.remaining === 'number' ? `（還可以再試 ${data.remaining} 次）` : '';
      renderPinPad((data && data.error ? data.error : '讀取失敗') + extra, !silent);
      return;
    }
    try { sessionStorage.setItem(PIN_KEY, pin); } catch (_) {}
    renderMonitor(data);
    if (!monitorTimer) {
      monitorTimer = setInterval(async () => {
        const w = dialogWrap();
        if (!w || w.classList.contains('hidden') || !w.querySelector('.tm-monitor')) { clearInterval(monitorTimer); monitorTimer = null; return; }
        try {
          const d = await fetchMonitor(pin);
          if (d && d.ok) renderMonitor(d, true);
        } catch (_) {}
      }, 10000);
    }
  }

  const expanded = new Set();

  function renderMonitor(data, isRefresh) {
    const w = dialogWrap();
    if (!w) return;
    const scrollEl = w.querySelector('.tm-dialog');
    const keepScroll = isRefresh && scrollEl ? scrollEl.scrollTop : 0;
    const myId = getDeviceId();
    const s = data.stats || {};
    const devices = (data.devices || []).slice().sort((a, b) => (b.deviceId === myId) - (a.deviceId === myId) || (b.lastSeen - a.lastSeen));
    const sharedList = Array.isArray(data.sharedPlayers) ? data.sharedPlayers : lastSharedPlayers;
    const rosterNames = ['小樂（固定）', '小晴（固定）'].concat(sharedList.map(sp => sp.name + '（新增同步）'));

    const deviceCards = devices.map(d => {
      const snap = d.snapshot || {};
      const players = Array.isArray(snap.players) ? snap.players : [];
      const isMe = d.deviceId === myId;
      const playerRows = players.map(p => {
        const key = d.deviceId + '|' + p.id;
        const open = expanded.has(key);
        const games = (p.games || []).slice(0, open ? 101 : 0);
        return `
          <div class="tm-player ${p.name === d.currentPlayer ? 'is-current' : ''}">
            <div class="tm-player-head">
              <span class="tm-player-name">${p.name === d.currentPlayer ? '🎮 ' : ''}${esc(p.name)}${p.isBuiltin ? '<span class="tm-tag">固定玩家</span>' : ''}</span>
              <span class="tm-chip">今天 ${fmtHours(p.todaySeconds)}</span>
              <span class="tm-chip">本週 ${fmtHours(p.weekSeconds)}</span>
              <span class="tm-chip">累計 ${fmtHours(p.totalSeconds)}</span>
              <span class="tm-chip">已玩 ${p.playedCount} 款</span>
              <span class="tm-chip">⭐ ${p.totalStars}</span>
              <span class="tm-chip">破 ${p.completedLevels} 關</span>
              ${(p.games || []).length ? `<button type="button" class="tm-expand-btn" data-key="${esc(key)}">${open ? '▲ 收起遊戲進度' : '▼ 看遊戲進度'}</button>` : ''}
            </div>
            ${p.todaySessions && p.todaySessions.length ? `<div class="tm-sessions">🕒 今天：${p.todaySessions.slice(-6).map(x => `${esc(x.startHM)}–${esc(x.endHM)} ${esc(x.gameTitle)}`).join('、')}</div>` : ''}
            ${open ? `<div class="tm-games">${games.map(g => `
              <div class="tm-game">
                <span class="tm-game-name">#${String(g.num || 0).padStart(3, '0')} ${esc(g.title)}</span>
                <span>第 ${g.currentLevel}/${g.total} 關</span>
                <span>完成 ${g.percent}%</span>
                <span>⭐ ${g.stars}</span>
                <span>${fmtHours(g.seconds)}</span>
                <span class="tm-game-time">${fmtAgo(g.lastPlayed)}</span>
              </div>`).join('')}</div>` : ''}
          </div>`;
      }).join('');
      return `
        <div class="tm-device ${d.online ? 'is-online' : ''} ${isMe ? 'is-me' : ''}">
          <div class="tm-device-head">
            <span class="tm-dot" aria-hidden="true"></span>
            <span class="tm-device-name">${esc(d.deviceLabel || '未命名裝置')}</span>
            ${isMe ? '<span class="tm-tag tm-tag-me">這台裝置</span>' : ''}
            <span class="tm-device-state">${d.online ? '線上中' : '最後上線 ' + fmtAgo(d.lastSeen)}</span>
          </div>
          <div class="tm-device-meta">
            <span>🌐 IP：${esc(d.ip || '—')}</span>
            <span>📍 ${esc([d.city, d.country].filter(Boolean).join('，') || '未知地區')}</span>
            <span>👀 造訪 ${fmtNum(d.visits)} 次</span>
            <span>🎮 正在使用：${esc(d.currentPlayer || '—')}</span>
            <span>🔄 數據更新 ${fmtAgo(d.snapshotAt)}</span>
          </div>
          <div class="tm-players">${playerRows || '<div class="tm-empty">這台裝置還沒有上傳玩家資料</div>'}</div>
        </div>`;
    }).join('');

    w.classList.remove('hidden');
    w.innerHTML = `
      <div class="global-dialog tm-dialog tm-monitor">
        <div class="tm-head">
          <h2 class="tm-title" data-speak="數據觀測">📊 數據觀測</h2>
          <div class="tm-head-actions">
            <button type="button" class="toy-btn btn-secondary" id="tmRefreshBtn" data-speak="立即重新整理數據">🔄 立即更新</button>
            <button type="button" class="toy-btn btn-off" id="tmLockBtn" data-speak="鎖定並登出數據觀測">🔒 鎖定</button>
            <button type="button" class="toy-btn btn-pink" id="tmCloseBtn" data-speak="關閉">✖ 關閉</button>
          </div>
        </div>
        <p class="tm-note">每 10 秒自動更新。人流數與新增玩家名單跨裝置即時同步，但各裝置遊玩進度各自獨立保存、互不干擾，並同步存檔至 Google Drive <code>telemetry/</code>。</p>
        <div class="tm-kpis">
          <div class="tm-kpi"><div class="tm-kpi-label">總造訪人次</div><div class="tm-kpi-val">${fmtNum(s.totalVisits)}</div></div>
          <div class="tm-kpi"><div class="tm-kpi-label">今天造訪</div><div class="tm-kpi-val">${fmtNum(s.todayVisits)}</div></div>
          <div class="tm-kpi"><div class="tm-kpi-label">裝置數</div><div class="tm-kpi-val">${fmtNum(s.devices)}</div></div>
          <div class="tm-kpi"><div class="tm-kpi-label">現在線上</div><div class="tm-kpi-val">${fmtNum(s.onlineNow)}</div></div>
          <div class="tm-kpi"><div class="tm-kpi-label">同步玩家名單</div><div class="tm-kpi-val">${fmtNum(s.rosterPlayers || rosterNames.length)} 位</div></div>
        </div>
        <div class="tm-roster-bar">
          <span class="tm-roster-label">👥 全站玩家名單：</span>
          ${rosterNames.map(n => `<span class="tm-roster-pill">${esc(n)}</span>`).join('')}
        </div>
        <div class="tm-rename">
          <label for="tmLabelInput">這台裝置的名稱：</label>
          <input id="tmLabelInput" class="tm-input" maxlength="40" value="${esc(getDeviceLabel())}" />
          <button type="button" class="toy-btn btn-green" id="tmLabelSaveBtn">儲存名稱</button>
        </div>
        <div class="tm-devices">${deviceCards || '<div class="tm-empty">還沒有任何裝置資料</div>'}</div>
      </div>`;

    const dlg = w.querySelector('.tm-dialog');
    if (keepScroll && dlg) dlg.scrollTop = keepScroll;
    w.querySelector('#tmCloseBtn').onclick = closeMonitor;
    w.querySelector('#tmLockBtn').onclick = () => {
      try { sessionStorage.removeItem(PIN_KEY); } catch (_) {}
      closeMonitor();
    };
    w.querySelector('#tmRefreshBtn').onclick = async () => {
      if (window.KidsAudio) KidsAudio.playSFX('click');
      await syncNow('manual', true);
      let pin = '';
      try { pin = sessionStorage.getItem(PIN_KEY) || ''; } catch (_) {}
      const d = await fetchMonitor(pin).catch(() => null);
      if (d && d.ok) renderMonitor(d, true);
    };
    w.querySelector('#tmLabelSaveBtn').onclick = async () => {
      const v = w.querySelector('#tmLabelInput').value;
      setDeviceLabel(v);
      if (window.KidsAudio) KidsAudio.playSFX('star');
      await syncNow('rename', true);
      w.querySelector('#tmRefreshBtn').click();
    };
    w.querySelectorAll('.tm-expand-btn').forEach(b => {
      b.onclick = () => {
        const k = b.getAttribute('data-key');
        if (expanded.has(k)) expanded.delete(k); else expanded.add(k);
        renderMonitor(data, true);
      };
    });
  }

  // ---------------------------------------------------------------------------
  // 啟動與事件
  // ---------------------------------------------------------------------------
  function init() {
    const btn = document.getElementById('monitorBtn');
    if (btn) btn.onclick = () => { if (window.KidsAudio) KidsAudio.playSFX('click'); openMonitor(); };
    renderTrafficPill();
    countVisit().then(() => scheduleSync('startup', 800));

    window.addEventListener('kids-player-created', (ev) => pushNewPlayer(ev && ev.detail));
    window.addEventListener('kids-player-changed', () => scheduleSync('player-changed', 300));
    window.addEventListener('kids-storage-restored', () => scheduleSync('restored', 500));
    window.addEventListener('kids-storage-updated', () => scheduleSync('storage-updated', 4000));

    setInterval(() => {
      if (document.hidden) return;
      if (document.body.classList.contains('in-game-mode')) syncNow('playing', true);
      else refreshStats();
    }, 30000);

    const beacon = () => {
      if (!NETWORK_ENABLED) return;
      try {
        const blob = new Blob([JSON.stringify(buildPayload())], { type: 'text/plain' });
        if (navigator.sendBeacon) navigator.sendBeacon(API_BASE + '/sync', blob);
      } catch (_) {}
    };
    window.addEventListener('pagehide', beacon);
    document.addEventListener('visibilitychange', () => { if (document.hidden) beacon(); else refreshStats(); });
  }

  window.KidsTelemetry = {
    API_BASE,
    getDeviceId,
    getDeviceLabel,
    setDeviceLabel,
    syncNow: (reason) => syncNow(reason || 'api', true),
    refreshStats,
    getStats: () => lastStats,
    getSharedPlayers: () => lastSharedPlayers.slice(),
    onStats(fn) { if (typeof fn === 'function') statsListeners.push(fn); },
    fetchMonitor,
    openMonitor
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
