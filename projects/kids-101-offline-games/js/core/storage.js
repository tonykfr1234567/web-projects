/**
 * 兒童百款離線遊戲樂園 — 多玩家自動記憶關卡、遊玩時間點與每週時數紀錄系統 (storage.js)
 * 1. 免登入免密碼，預設自動使用玩家「小樂」遊玩並記錄，亦可隨時自由新增或切換玩家名稱
 * 2. 完整記錄每位玩家：每天遊玩的時間點（起訖幾點幾分）、每日小時數、一週（近7天）總小時數
 * 3. 每款遊戲自動記錄目前關卡、已過關數、剩餘關卡、完成百分比，並支援單款隨時「重置」重玩
 * 4. localStorage + IndexedDB 雙重離線防丟儲存，並自動相容遷移舊版 v1 存檔至「小樂」
 */
(function () {
  const STORAGE_KEY = 'kids_100_games_save_v1';
  const DB_NAME = 'Kids100GamesOfflineDB';
  const STORE_NAME = 'save_store';
  const DEFAULT_PLAYER_ID = 'player_default_a';
  const DEFAULT_PLAYER_NAME = '小樂';
  const DEFAULT_PLAYER_A_AVATAR = 'assets/avatar_player_a.svg';

  // 內建固定玩家（永遠存在、不可刪除；可換大頭貼並還原成內建照片）
  const BUILTIN_PLAYERS = [
    { id: DEFAULT_PLAYER_ID, name: DEFAULT_PLAYER_NAME, avatar: DEFAULT_PLAYER_A_AVATAR, order: 0 },
    { id: 'player_builtin_b', name: '小晴', avatar: 'assets/avatar_player_b.svg', order: 1 }
  ];
  const BUILTIN_BY_ID = BUILTIN_PLAYERS.reduce((m, b) => { m[b.id] = b; return m; }, {});

  function ensureBuiltinPlayers(st) {
    if (!st || !st.players) return;
    BUILTIN_PLAYERS.forEach(b => {
      if (st.players[b.id]) return;
      // 若之前已手動建立同名玩家，就把那位當成內建玩家，不重複建立
      const sameName = Object.values(st.players).find(p => p && p.name === b.name);
      if (sameName) {
        const oldId = sameName.id;
        delete st.players[oldId];
        sameName.id = b.id;
        st.players[b.id] = sameName;
        if (st.currentPlayerId === oldId) st.currentPlayerId = b.id;
        return;
      }
      st.players[b.id] = createEmptyPlayer(b.id, b.name);
    });
  }

  const DEFAULT_SETTINGS = {
    musicOn: true,
    sfxOn: true,
    ttsOn: true,
    hoverSpeak: true,
    volume: 0.75,
    bgmMode: 'auto',
    freeUnlock: false
  };

  function createEmptyPlayer(id, name, avatar) {
    return {
      id,
      name: String(name || DEFAULT_PLAYER_NAME).trim() || DEFAULT_PLAYER_NAME,
      avatar: typeof avatar === 'string' ? avatar : '',
      createdAt: Date.now(),
      games: {},       // { [gameId]: { unlockedLevel, currentLevel, maxScore, stars, plays, lastPlayed, totalSeconds, fav } }
      recentIds: [],   // 依最新遊玩順序排列的已玩遊戲清單（不截斷，全數置頂）
      dailyLogs: {}    // { 'YYYY-MM-DD': { totalSeconds: number, sessions: [{ start, end, gameId, gameTitle, seconds }] } }
    };
  }

  function resolvePlayerAvatar(p) {
    if (!p) return DEFAULT_PLAYER_A_AVATAR;
    if (p.avatar && typeof p.avatar === 'string' && p.avatar.trim()) return p.avatar.trim();
    if (BUILTIN_BY_ID[p.id]) return BUILTIN_BY_ID[p.id].avatar;
    return '';
  }

  function createDefaultState() {
    const st = {
      version: 2,
      settings: Object.assign({}, DEFAULT_SETTINGS),
      currentPlayerId: DEFAULT_PLAYER_ID,
      players: {
        [DEFAULT_PLAYER_ID]: createEmptyPlayer(DEFAULT_PLAYER_ID, DEFAULT_PLAYER_NAME)
      }
    };
    ensureBuiltinPlayers(st);
    return st;
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function formatDateKey(ts) {
    const d = ts instanceof Date ? ts : new Date(ts || Date.now());
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatHM(ts) {
    const d = new Date(ts);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function normalizePlayer(rawPlayer, fallbackId, fallbackName) {
    const base = createEmptyPlayer(fallbackId, fallbackName);
    if (!rawPlayer || typeof rawPlayer !== 'object') return base;
    base.id = rawPlayer.id || fallbackId;
    base.name = String(rawPlayer.name || fallbackName).trim() || fallbackName;
    base.avatar = typeof rawPlayer.avatar === 'string' ? rawPlayer.avatar : '';
    base.createdAt = Number(rawPlayer.createdAt) || base.createdAt;
    if (rawPlayer.games && typeof rawPlayer.games === 'object') {
      base.games = rawPlayer.games;
    }
    if (Array.isArray(rawPlayer.recentIds)) {
      base.recentIds = rawPlayer.recentIds.filter(Boolean);
    }
    if (rawPlayer.dailyLogs && typeof rawPlayer.dailyLogs === 'object') {
      base.dailyLogs = rawPlayer.dailyLogs;
    }
    return base;
  }

  function mergeWithDefaults(raw) {
    const merged = createDefaultState();
    if (!raw || typeof raw !== 'object') return merged;

    if (raw.settings && typeof raw.settings === 'object') {
      Object.assign(merged.settings, raw.settings);
    }

    // 相容遷移：若是舊版 v1（沒有 players 欄位），自動遷移給預設玩家「小樂」
    if (!raw.players || typeof raw.players !== 'object') {
      const defP = merged.players[DEFAULT_PLAYER_ID];
      if (raw.games && typeof raw.games === 'object') {
        defP.games = deepClone(raw.games);
      }
      if (Array.isArray(raw.recentIds)) {
        defP.recentIds = raw.recentIds.slice();
      }
      return merged;
    }

    // 載入 v2 所有玩家
    const playersObj = {};
    for (const pid of Object.keys(raw.players)) {
      const rp = raw.players[pid];
      playersObj[pid] = normalizePlayer(rp, pid, pid === DEFAULT_PLAYER_ID ? DEFAULT_PLAYER_NAME : '玩家');
    }
    if (!playersObj[DEFAULT_PLAYER_ID]) {
      playersObj[DEFAULT_PLAYER_ID] = createEmptyPlayer(DEFAULT_PLAYER_ID, DEFAULT_PLAYER_NAME);
    }
    merged.players = playersObj;
    merged.currentPlayerId = playersObj[raw.currentPlayerId] ? raw.currentPlayerId : DEFAULT_PLAYER_ID;
    ensureBuiltinPlayers(merged);
    return merged;
  }

  function loadFromLocalStorage() {
    try {
      const text = window.localStorage.getItem(STORAGE_KEY);
      if (text) {
        return mergeWithDefaults(JSON.parse(text));
      }
    } catch (err) {
      console.warn('讀取 localStorage 失敗，使用預設存檔：', err);
    }
    return createDefaultState();
  }

  let state = loadFromLocalStorage();
  let dbInstance = null;

  // 目前正在進行中的遊玩時段追蹤狀態
  let activePlaySession = null;

  function activePlayer() {
    if (!state.players[state.currentPlayerId]) {
      if (!state.players[DEFAULT_PLAYER_ID]) {
        state.players[DEFAULT_PLAYER_ID] = createEmptyPlayer(DEFAULT_PLAYER_ID, DEFAULT_PLAYER_NAME);
      }
      state.currentPlayerId = DEFAULT_PLAYER_ID;
    }
    return state.players[state.currentPlayerId];
  }

  function hasAnyData(st) {
    if (!st || !st.players) return false;
    return Object.values(st.players).some(p =>
      (p.games && Object.keys(p.games).length > 0) ||
      (p.dailyLogs && Object.keys(p.dailyLogs).length > 0)
    );
  }

  function initIndexedDB() {
    if (!window.indexedDB) return;
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function (e) {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = function (e) {
        dbInstance = e.target.result;
        if (!hasAnyData(state)) {
          try {
            const tx = dbInstance.transaction(STORE_NAME, 'readonly');
            const store = tx.objectStore(STORE_NAME);
            const getReq = store.get('main');
            getReq.onsuccess = function () {
              if (getReq.result) {
                const candidate = mergeWithDefaults(getReq.result);
                if (hasAnyData(candidate)) {
                  state = candidate;
                  saveToLocalStorageOnly();
                  window.dispatchEvent(new CustomEvent('kids-storage-restored'));
                }
              }
            };
          } catch (_) {}
        } else {
          saveToIndexedDB();
        }
      };
    } catch (_) {}
  }

  function saveToLocalStorageOnly() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('寫入 localStorage 失敗：', err);
    }
  }

  function saveToIndexedDB() {
    if (!dbInstance) return;
    try {
      const tx = dbInstance.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(deepClone(state), 'main');
    } catch (_) {}
  }

  function persist() {
    saveToLocalStorageOnly();
    saveToIndexedDB();
    window.dispatchEvent(new CustomEvent('kids-storage-updated'));
  }

  function ensureGameEntry(gameId) {
    const p = activePlayer();
    if (!p.games[gameId]) {
      p.games[gameId] = {
        unlockedLevel: 1,
        currentLevel: 1,
        maxScore: 0,
        stars: {},
        plays: 0,
        lastPlayed: 0,
        totalSeconds: 0,
        fav: false
      };
    }
    return p.games[gameId];
  }

  function ensureDailyBucket(player, dateKey) {
    if (!player.dailyLogs) player.dailyLogs = {};
    if (!player.dailyLogs[dateKey]) {
      player.dailyLogs[dateKey] = { totalSeconds: 0, sessions: [] };
    }
    if (!Array.isArray(player.dailyLogs[dateKey].sessions)) {
      player.dailyLogs[dateKey].sessions = [];
    }
    return player.dailyLogs[dateKey];
  }

  function addSecondsToActiveSession(nowTs) {
    if (!activePlaySession) return;
    const player = state.players[activePlaySession.playerId];
    if (!player) return;

    const now = nowTs || Date.now();
    const deltaSec = Math.max(0, Math.min(30, (now - activePlaySession.lastTickTs) / 1000));
    activePlaySession.lastTickTs = now;

    const dateKey = formatDateKey(now);
    const bucket = ensureDailyBucket(player, dateKey);
    bucket.totalSeconds = Math.round((bucket.totalSeconds + deltaSec) * 10) / 10;

    // 若跨午夜換日，自動開一段新日期的 session 紀錄
    if (activePlaySession.dateKey !== dateKey) {
      activePlaySession.dateKey = dateKey;
      const newSess = {
        start: now,
        end: now,
        gameId: activePlaySession.gameId,
        gameTitle: activePlaySession.gameTitle,
        seconds: Math.round(deltaSec)
      };
      bucket.sessions.push(newSess);
      if (bucket.sessions.length > 60) bucket.sessions.shift();
      activePlaySession.sessionRef = newSess;
    } else if (activePlaySession.sessionRef) {
      activePlaySession.sessionRef.end = now;
      activePlaySession.sessionRef.seconds = Math.max(
        1,
        Math.round((activePlaySession.sessionRef.seconds || 0) + deltaSec)
      );
    }

    const g = player.games[activePlaySession.gameId];
    if (g) {
      g.totalSeconds = Math.round(((g.totalSeconds || 0) + deltaSec) * 10) / 10;
    }
  }

  initIndexedDB();

  window.KidsStorage = {
    DEFAULT_PLAYER_ID,
    DEFAULT_PLAYER_NAME,
    DEFAULT_PLAYER_A_AVATAR,

    // ======================== 多玩家與大頭貼管理 ========================
    getCurrentPlayer() {
      const p = activePlayer();
      return {
        id: p.id,
        name: p.name,
        isDefault: p.id === DEFAULT_PLAYER_ID,
        isBuiltin: Boolean(BUILTIN_BY_ID[p.id]),
        avatar: resolvePlayerAvatar(p),
        hasCustomAvatar: Boolean(p.avatar && p.avatar.trim())
      };
    },

    getAllPlayers() {
      return Object.values(state.players)
        .map(p => ({
          id: p.id,
          name: p.name,
          isDefault: p.id === DEFAULT_PLAYER_ID,
          isBuiltin: Boolean(BUILTIN_BY_ID[p.id]),
          isCurrent: p.id === state.currentPlayerId,
          avatar: resolvePlayerAvatar(p),
          hasCustomAvatar: Boolean(p.avatar && p.avatar.trim()),
          playedCount: Object.values(p.games || {}).filter(g => (g.plays || 0) > 0 || Object.keys(g.stars || {}).length > 0).length
        }))
        .sort((a, b) => {
          const oa = BUILTIN_BY_ID[a.id] ? BUILTIN_BY_ID[a.id].order : 99;
          const ob = BUILTIN_BY_ID[b.id] ? BUILTIN_BY_ID[b.id].order : 99;
          if (oa !== ob) return oa - ob;
          return a.name.localeCompare(b.name, 'zh-Hant-TW');
        });
    },

    createPlayer(name, avatarDataUrl) {
      const clean = String(name || '').trim().slice(0, 20);
      if (!clean) return this.getCurrentPlayer();
      // 若曾於本機移除過同名同步玩家，手動重建時解除封鎖
      try {
        const del = JSON.parse(localStorage.getItem('kids_deleted_shared_v1') || '[]');
        const nextDel = del.filter(n => n !== clean);
        if (nextDel.length !== del.length) localStorage.setItem('kids_deleted_shared_v1', JSON.stringify(nextDel));
      } catch (_) {}
      // 若已有同名玩家直接切過去，避免重複建立
      const existing = Object.values(state.players).find(p => p.name === clean);
      if (existing) {
        if (avatarDataUrl && typeof avatarDataUrl === 'string') {
          existing.avatar = avatarDataUrl;
          persist();
        }
        const cur = this.switchPlayer(existing.id);
        window.dispatchEvent(new CustomEvent('kids-player-created', { detail: { id: existing.id, name: existing.name, avatar: existing.avatar || '' } }));
        return cur;
      }
      this.endPlaySession();
      const newId = 'player_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
      state.players[newId] = createEmptyPlayer(newId, clean, avatarDataUrl || '');
      state.currentPlayerId = newId;
      persist();
      window.dispatchEvent(new CustomEvent('kids-player-changed'));
      window.dispatchEvent(new CustomEvent('kids-player-created', { detail: { id: newId, name: clean, avatar: avatarDataUrl || '' } }));
      return this.getCurrentPlayer();
    },

    // 合併其他裝置新增的共享玩家名單：只補名字（與選填縮圖），絕對不動任何既有玩家的本機進度！
    mergeSharedPlayers(sharedList) {
      if (!Array.isArray(sharedList) || !sharedList.length) return false;
      let deleted = [];
      try { deleted = JSON.parse(localStorage.getItem('kids_deleted_shared_v1') || '[]'); } catch (_) {}
      const delSet = new Set(Array.isArray(deleted) ? deleted : []);
      let changed = false;
      sharedList.forEach((item, idx) => {
        if (!item || typeof item.name !== 'string') return;
        const clean = item.name.trim().slice(0, 20);
        if (!clean || delSet.has(clean)) return;
        const existing = Object.values(state.players).find(p => p && p.name === clean);
        if (existing) {
          if (!existing.avatar && !BUILTIN_BY_ID[existing.id] && typeof item.avatar === 'string' && item.avatar.startsWith('data:image/')) {
            existing.avatar = item.avatar;
            changed = true;
          }
          return;
        }
        const newId = 'player_shared_' + (Number(item.createdAt) || Date.now()) + '_' + idx;
        const p = createEmptyPlayer(newId, clean, typeof item.avatar === 'string' ? item.avatar : '');
        if (item.createdAt) p.createdAt = Number(item.createdAt) || p.createdAt;
        state.players[newId] = p;
        changed = true;
      });
      if (changed) {
        saveToLocalStorageOnly();
        saveToIndexedDB();
        window.dispatchEvent(new CustomEvent('kids-shared-players-merged'));
      }
      return changed;
    },

    setPlayerAvatar(playerId, avatarDataUrl) {
      const targetId = playerId || state.currentPlayerId;
      const p = state.players[targetId];
      if (!p) return false;
      p.avatar = typeof avatarDataUrl === 'string' ? avatarDataUrl : '';
      persist();
      window.dispatchEvent(new CustomEvent('kids-player-changed'));
      return true;
    },

    resetPlayerAvatar(playerId) {
      return this.setPlayerAvatar(playerId || state.currentPlayerId, '');
    },

    switchPlayer(playerId) {
      if (!state.players[playerId]) return this.getCurrentPlayer();
      if (state.currentPlayerId === playerId) return this.getCurrentPlayer();
      this.endPlaySession();
      state.currentPlayerId = playerId;
      persist();
      window.dispatchEvent(new CustomEvent('kids-player-changed'));
      return this.getCurrentPlayer();
    },

    deletePlayer(playerId) {
      if (!playerId || BUILTIN_BY_ID[playerId] || !state.players[playerId]) return false;
      this.endPlaySession();
      const delName = state.players[playerId].name;
      if (delName) {
        try {
          const del = JSON.parse(localStorage.getItem('kids_deleted_shared_v1') || '[]');
          if (Array.isArray(del) && !del.includes(delName)) {
            del.push(delName);
            localStorage.setItem('kids_deleted_shared_v1', JSON.stringify(del.slice(-40)));
          }
        } catch (_) {}
      }
      delete state.players[playerId];
      if (state.currentPlayerId === playerId) {
        state.currentPlayerId = DEFAULT_PLAYER_ID;
      }
      persist();
      window.dispatchEvent(new CustomEvent('kids-player-changed'));
      return true;
    },

    // ======================== 遊玩時間點與時數追蹤 ========================
    startPlaySession(gameId, gameTitle) {
      this.endPlaySession();
      const p = activePlayer();
      const now = Date.now();
      const dateKey = formatDateKey(now);
      const bucket = ensureDailyBucket(p, dateKey);

      // 若 2 分鐘內剛玩同一款，合併延續時間段；否則新增一筆清楚的時間點紀錄
      const lastSess = bucket.sessions[bucket.sessions.length - 1];
      let sessRef = null;
      if (lastSess && lastSess.gameId === gameId && (now - lastSess.end) < 120000) {
        lastSess.end = now;
        sessRef = lastSess;
      } else {
        sessRef = {
          start: now,
          end: now,
          gameId,
          gameTitle: gameTitle || gameId,
          seconds: 1
        };
        bucket.sessions.push(sessRef);
        if (bucket.sessions.length > 60) bucket.sessions.shift();
        bucket.totalSeconds = Math.round((bucket.totalSeconds + 1) * 10) / 10;
      }

      activePlaySession = {
        playerId: p.id,
        gameId,
        gameTitle: gameTitle || gameId,
        dateKey,
        lastTickTs: now,
        sessionRef: sessRef
      };
      persist();
    },

    heartbeatPlaySession() {
      if (!activePlaySession) return;
      if (typeof document !== 'undefined' && document.hidden) {
        activePlaySession.lastTickTs = Date.now();
        return;
      }
      addSecondsToActiveSession(Date.now());
      persist();
    },

    endPlaySession() {
      if (!activePlaySession) return;
      addSecondsToActiveSession(Date.now());
      activePlaySession = null;
      persist();
    },

    getDailyAndWeeklyStats() {
      const p = activePlayer();
      const now = new Date();
      const todayKey = formatDateKey(now);
      const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
      const last7Days = [];
      let weekSeconds = 0;

      for (let offset = 6; offset >= 0; offset--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
        const key = formatDateKey(d);
        const bucket = (p.dailyLogs && p.dailyLogs[key]) || { totalSeconds: 0, sessions: [] };
        const secs = Math.max(0, Number(bucket.totalSeconds) || 0);
        weekSeconds += secs;
        const sessions = Array.isArray(bucket.sessions) ? bucket.sessions.map(s => ({
          start: s.start,
          end: s.end,
          startHM: formatHM(s.start),
          endHM: formatHM(s.end),
          gameId: s.gameId,
          gameTitle: s.gameTitle || s.gameId,
          seconds: Number(s.seconds) || 0
        })) : [];

        last7Days.push({
          dateKey: key,
          label: `${d.getMonth() + 1}/${d.getDate()}`,
          weekday: weekDays[d.getDay()],
          isToday: key === todayKey,
          seconds: secs,
          minutes: Math.round(secs / 60),
          hours: Number((secs / 3600).toFixed(2)),
          sessions
        });
      }

      const todayInfo = last7Days[last7Days.length - 1];
      return {
        playerName: p.name,
        todayDateKey: todayKey,
        todaySeconds: todayInfo.seconds,
        todayMinutes: todayInfo.minutes,
        todayHours: todayInfo.hours,
        todaySessions: todayInfo.sessions,
        weekSeconds,
        weekMinutes: Math.round(weekSeconds / 60),
        weekHours: Number((weekSeconds / 3600).toFixed(2)),
        last7Days
      };
    },

    // ======================== 遊戲關卡進度與單款重置 ========================
    // 給「數據觀測」用的本機全玩家摘要（只讀、不含大頭貼照片；不會影響任何進度）
    getDeviceSnapshot() {
      const reg = window.KidsGamesRegistry;
      const now = new Date();
      const todayKey = formatDateKey(now);
      const weekKeys = [];
      for (let i = 0; i < 7; i++) weekKeys.push(formatDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)));
      const players = Object.values(state.players).map(p => {
        let totalStars = 0;
        let completedLevels = 0;
        let totalSeconds = 0;
        let lastPlayed = 0;
        const games = [];
        Object.keys(p.games || {}).forEach(gid => {
          const g = p.games[gid] || {};
          const def = reg && reg.getById ? reg.getById(gid) : null;
          const total = (def && def.totalLevels) || 10;
          const starVals = Object.values(g.stars || {}).map(Number).filter(v => v > 0);
          const completed = Math.min(total, starVals.length);
          const stars = starVals.reduce((s, v) => s + v, 0);
          const played = (g.plays || 0) > 0 || completed > 0;
          if (!played) return;
          totalStars += stars;
          completedLevels += completed;
          totalSeconds += Number(g.totalSeconds) || 0;
          lastPlayed = Math.max(lastPlayed, Number(g.lastPlayed) || 0);
          games.push({
            id: gid,
            num: def ? def.num : 0,
            title: def ? def.title : gid,
            currentLevel: Math.max(1, Math.min(total, g.currentLevel || 1)),
            completed,
            total,
            percent: Math.round((completed / total) * 100),
            stars,
            plays: g.plays || 0,
            seconds: Math.round(Number(g.totalSeconds) || 0),
            lastPlayed: Number(g.lastPlayed) || 0
          });
        });
        games.sort((a, b) => b.lastPlayed - a.lastPlayed);
        const logs = p.dailyLogs || {};
        const daySecs = k => Math.max(0, Number(logs[k] && logs[k].totalSeconds) || 0);
        const allSecs = Object.keys(logs).reduce((s, k) => s + daySecs(k), 0);
        const todaySessions = ((logs[todayKey] && logs[todayKey].sessions) || []).slice(-20).map(s => ({
          startHM: formatHM(s.start), endHM: formatHM(s.end), gameTitle: s.gameTitle || s.gameId, seconds: Math.round(Number(s.seconds) || 0)
        }));
        return {
          id: p.id,
          name: p.name,
          isBuiltin: Boolean(BUILTIN_BY_ID[p.id]),
          isCurrent: p.id === state.currentPlayerId,
          createdAt: p.createdAt || 0,
          playedCount: games.length,
          totalStars,
          completedLevels,
          todaySeconds: Math.round(daySecs(todayKey)),
          weekSeconds: Math.round(weekKeys.reduce((s, k) => s + daySecs(k), 0)),
          totalSeconds: Math.round(Math.max(allSecs, totalSeconds)),
          lastPlayed,
          todaySessions,
          games
        };
      });
      const cur = state.players[state.currentPlayerId];
      return {
        generatedAt: Date.now(),
        localDate: todayKey,
        currentPlayer: cur ? cur.name : '',
        players
      };
    },

    getSettings() {
      return Object.assign({}, state.settings);
    },

    updateSettings(patch) {
      Object.assign(state.settings, patch);
      persist();
      return this.getSettings();
    },

    getGame(gameId) {
      const g = ensureGameEntry(gameId);
      return deepClone(g);
    },

    isGamePlayed(gameId) {
      const p = activePlayer();
      const g = p.games[gameId];
      if (!g) return false;
      return (g.plays || 0) > 0 || Object.keys(g.stars || {}).length > 0;
    },

    getGameProgressSummary(gameId, totalLevels) {
      const total = totalLevels || 10;
      const p = activePlayer();
      const g = p.games[gameId];
      if (!g) {
        return {
          played: false,
          currentLevel: 1,
          unlockedLevel: 1,
          completedLevels: 0,
          remainingLevels: total,
          totalLevels: total,
          percent: 0,
          stars: 0,
          maxStars: total * 3,
          lastPlayed: 0,
          totalSeconds: 0,
          fav: false
        };
      }
      const starEntries = Object.values(g.stars || {}).filter(v => Number(v) > 0);
      const completedLevels = Math.min(total, starEntries.length);
      const remainingLevels = Math.max(0, total - completedLevels);
      const percent = Math.round((completedLevels / total) * 100);
      const stars = starEntries.reduce((sum, v) => sum + (Number(v) || 0), 0);
      const played = (g.plays || 0) > 0 || completedLevels > 0;

      return {
        played,
        currentLevel: Math.max(1, Math.min(total, g.currentLevel || 1)),
        unlockedLevel: Math.max(1, Math.min(total, g.unlockedLevel || 1)),
        completedLevels,
        remainingLevels,
        totalLevels: total,
        percent,
        stars,
        maxStars: total * 3,
        lastPlayed: Number(g.lastPlayed) || 0,
        totalSeconds: Number(g.totalSeconds) || 0,
        fav: Boolean(g.fav)
      };
    },

    recordGameOpen(gameId, level) {
      const p = activePlayer();
      const g = ensureGameEntry(gameId);
      g.plays = (g.plays || 0) + 1;
      g.lastPlayed = Date.now();
      if (typeof level === 'number' && level >= 1) {
        g.currentLevel = level;
      }
      p.recentIds = [gameId].concat((p.recentIds || []).filter(id => id !== gameId));
      persist();
    },

    setCurrentLevel(gameId, level) {
      const p = activePlayer();
      const g = ensureGameEntry(gameId);
      g.currentLevel = Math.max(1, Math.floor(level));
      g.lastPlayed = Date.now();
      p.recentIds = [gameId].concat((p.recentIds || []).filter(id => id !== gameId));
      persist();
    },

    saveLevelWin(gameId, level, starsEarned, score, totalLevels) {
      const maxLv = totalLevels || 10;
      const p = activePlayer();
      const g = ensureGameEntry(gameId);
      const lvKey = String(level);
      const cleanStars = Math.max(1, Math.min(3, Math.round(starsEarned || 3)));
      g.stars[lvKey] = Math.max(g.stars[lvKey] || 0, cleanStars);
      if (typeof score === 'number' && score > (g.maxScore || 0)) {
        g.maxScore = Math.round(score);
      }
      if (level >= g.unlockedLevel && level < maxLv) {
        g.unlockedLevel = level + 1;
      }
      // 自動記憶下一關（若已是最後一關則留在最後一關）
      g.currentLevel = Math.min(maxLv, level + 1);
      g.lastPlayed = Date.now();
      if ((g.plays || 0) < 1) g.plays = 1;
      p.recentIds = [gameId].concat((p.recentIds || []).filter(id => id !== gameId));
      persist();
      return deepClone(g);
    },

    resetGameProgress(gameId) {
      const p = activePlayer();
      const wasFav = p.games[gameId] ? Boolean(p.games[gameId].fav) : false;
      p.games[gameId] = {
        unlockedLevel: 1,
        currentLevel: 1,
        maxScore: 0,
        stars: {},
        plays: 0,
        lastPlayed: 0,
        totalSeconds: 0,
        fav: wasFav
      };
      p.recentIds = (p.recentIds || []).filter(id => id !== gameId);
      persist();
      return deepClone(p.games[gameId]);
    },

    saveHighScore(gameId, score) {
      const g = ensureGameEntry(gameId);
      if (typeof score === 'number' && score > (g.maxScore || 0)) {
        g.maxScore = Math.round(score);
        persist();
      }
    },

    toggleFavorite(gameId) {
      const g = ensureGameEntry(gameId);
      g.fav = !g.fav;
      persist();
      return g.fav;
    },

    getGameStars(gameId) {
      const p = activePlayer();
      const g = p.games[gameId];
      if (!g || !g.stars) return 0;
      return Object.values(g.stars).reduce((sum, s) => sum + (Number(s) || 0), 0);
    },

    getTotalStars() {
      const p = activePlayer();
      let total = 0;
      for (const id of Object.keys(p.games || {})) {
        total += this.getGameStars(id);
      }
      return total;
    },

    getPlayedGamesCount() {
      const p = activePlayer();
      return Object.values(p.games || {}).filter(g => (g.plays || 0) > 0 || Object.keys(g.stars || {}).length > 0).length;
    },

    getRecentIds() {
      const p = activePlayer();
      // 確保依最新遊玩時間排序且包含所有已玩遊戲
      const playedIds = Object.keys(p.games || {}).filter(id => {
        const g = p.games[id];
        return g && ((g.plays || 0) > 0 || Object.keys(g.stars || {}).length > 0);
      });
      playedIds.sort((a, b) => {
        const la = (p.games[a] && p.games[a].lastPlayed) || 0;
        const lb = (p.games[b] && p.games[b].lastPlayed) || 0;
        if (lb !== la) return lb - la;
        const ia = (p.recentIds || []).indexOf(a);
        const ib = (p.recentIds || []).indexOf(b);
        return (ia === -1 ? 9999 : ia) - (ib === -1 ? 9999 : ib);
      });
      return playedIds;
    },

    getFavoriteIds() {
      const p = activePlayer();
      return Object.keys(p.games || {}).filter(id => p.games[id] && p.games[id].fav);
    },

    exportJSON() {
      return JSON.stringify(state, null, 2);
    },

    importJSON(jsonStr) {
      const parsed = JSON.parse(jsonStr);
      state = mergeWithDefaults(parsed);
      persist();
      window.dispatchEvent(new CustomEvent('kids-player-changed'));
      return true;
    },

    resetCurrentPlayerProgress() {
      this.endPlaySession();
      const p = activePlayer();
      p.games = {};
      p.recentIds = [];
      p.dailyLogs = {};
      persist();
    },

    resetAllProgress() {
      this.endPlaySession();
      const keepSettings = deepClone(state.settings);
      state = createDefaultState();
      state.settings = keepSettings;
      persist();
      window.dispatchEvent(new CustomEvent('kids-player-changed'));
    }
  };
})();
