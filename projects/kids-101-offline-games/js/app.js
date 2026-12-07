/**
 * 兒童百款離線遊戲樂園 — 大廳互動、多玩家(預設小樂)、每日遊玩時間點與每週時數紀錄、
 * 玩過遊戲自動置頂、單款隨時重置、1920x1080 & iPad 劇院模式主控程式 (app.js)
 */
(function () {
  const CATEGORIES = [
    { id: 'all', label: '🌈 全部 102 款', speak: '顯示全部一百零二款遊戲' },
    { id: 'preschool', label: '🎈 幼兒啟蒙', speak: '幼兒啟蒙遊戲，適合三到六歲' },
    { id: 'mobile', label: '🍉 手機爆款', speak: '蘋果與安卓手機爆款遊戲' },
    { id: 'github', label: '🕹️ 開源經典', speak: '經典開源人氣遊戲' },
    { id: 'poki', label: '🌐 網頁爆款', speak: '各大網站熱門爆款遊戲' },
    { id: 'language', label: '🔤 注音語文', speak: '繁體注音、國字與英文啟蒙遊戲' },
    { id: 'math', label: '🔢 趣味數學', speak: '趣味數學闖關遊戲' },
    { id: 'logic', label: '🧠 記憶邏輯', speak: '記憶力與動腦邏輯遊戲' },
    { id: 'music_art', label: '🎵 音樂塗鴉', speak: '音樂節奏、畫畫與創意裝扮遊戲' },
    { id: 'arcade', label: '⚡ 歡樂街機', speak: '反應運動與夜市遊樂場遊戲' },
    { id: 'board_sci', label: '♟️ 棋盤科普', speak: '棋盤對戰與自然科學探索遊戲' }
  ];

  const AGE_FILTERS = [
    { id: 'all', label: '👶🧒 全部年齡', speak: '全部年齡都可以玩' },
    { id: '3-6', label: '🐣 幼稚園 (3–6歲)', speak: '適合幼稚園三到六歲的小朋友' },
    { id: '7-8', label: '🌱 低年級 (1–2年級)', speak: '適合國小一二年級' },
    { id: '9-10', label: '🚀 中年級 (3–4年級)', speak: '適合國小三四年級' },
    { id: '11-12', label: '🏆 高年級 (5–6年級)', speak: '適合國小五六年級' },
    { id: 'fav', label: '❤️ 我的最愛', speak: '我收藏的最愛遊戲' }
  ];

  const BANNER_GRADIENTS = [
    'linear-gradient(135deg, #FF9A9E 0%, #FECFEF 100%)',
    'linear-gradient(135deg, #a1c4fd 0%, #c2e9fb 100%)',
    'linear-gradient(135deg, #f6d365 0%, #fda085 100%)',
    'linear-gradient(135deg, #84fab0 0%, #8fd3f4 100%)',
    'linear-gradient(135deg, #fccb90 0%, #d57eeb 100%)',
    'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)',
    'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)',
    'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
    'linear-gradient(135deg, #fdcbf1 0%, #e6dee9 100%)',
    'linear-gradient(135deg, #96fbc4 0%, #f9f586 100%)'
  ];

  // 參考全球 App Store / Switch / Poki / CrazyGames 最高分人氣榜精選 Top 8
  const POPULAR_TOP_LIST = [
    { id: 'g102', rank: '🥇 TOP 1', badge: '爆紅新作' },
    { id: 'g101', rank: '🥈 TOP 2', badge: '3D 電影旗艦' },
    { id: 'g011', rank: '🥉 TOP 3', badge: 'Switch 冠軍' },
    { id: 'g012', rank: '⭐ TOP 4', badge: '體感切果王' },
    { id: 'g013', rank: '🔥 TOP 5', badge: 'Apple 年度獎' },
    { id: 'g037', rank: '🔥 TOP 6', badge: '雙榜霸榜' },
    { id: 'g038', rank: '🔥 TOP 7', badge: '億次人氣王' },
    { id: 'g041', rank: '🇹🇼 TOP 8', badge: '臺灣必玩' }
  ];

  const MASCOT_CHEERS = [
    '哇！全新 #102 拍拍魔法烤雞王登場囉，快來拍打烤雞聽 Flow 專屬音樂吧！',
    '點一下卡片就能直接玩，關卡和星星布丁熊都會幫你乖乖記住喔！',
    '連擊越高、音樂會越熱鬧喔！點右上角電台還能切換十三台交響與 Flow 律動頻道呢！',
    '別忘了點網頁上的任何國字或按鈕，布丁熊都會用標準國語唸給你聽喔！',
    '每玩一款新遊戲就會幫你蓋一個任務徽章，我們一起把印章集滿吧！'
  ];

  // GTA Vice City 靈感 × 兒童繪本 13 台交響＆霓虹＆Google Flow 律動電台視覺設定
  const RADIO_STYLE_GENRE_MAP = {
    marimba: '木琴交響',
    ukulele: '森林撥弦',
    celesta: '水晶八音盒',
    chiptune: '電玩派對',
    brass: '歡樂銅管',
    synthwave: '霓虹合成波',
    vicecity: '80s 霓虹合成波',
    rhodes: '溫暖電鋼琴',
    harp: '海底豎琴',
    space: '太空電音',
    festival: '夜市歡樂鼓樂',
    nightmarket: '夜市歡樂鼓樂',
    flow_kitchen: 'Flow 動態律動',
    symphony: '皮克斯交響',
    piano: '瑪利歐鋼琴'
  };

  const RADIO_VISUALS = [
    { icon: '🎪', freq: '88.1 FM', genre: '木琴交響', color: '#f59e0b' },
    { icon: '🌲', freq: '89.7 FM', genre: '森林撥弦', color: '#10b981' },
    { icon: '🍬', freq: '91.3 FM', genre: '水晶八音盒', color: '#ec4899' },
    { icon: '🎮', freq: '93.5 FM', genre: '電玩派對', color: '#6366f1' },
    { icon: '🚀', freq: '95.1 FM', genre: '太空電音', color: '#3b82f6' },
    { icon: '🌊', freq: '96.9 FM', genre: '海底豎琴', color: '#06b6d4' },
    { icon: '🏁', freq: '98.5 FM', genre: '極速銅管', color: '#ef4444' },
    { icon: '🔍', freq: '100.3 FM', genre: '俏皮撥弦', color: '#8b5cf6' },
    { icon: '🎠', freq: '102.1 FM', genre: '童話華爾滋', color: '#f472b6' },
    { icon: '🎺', freq: '103.9 FM', genre: '瑪利歐慶典', color: '#f97316' },
    { icon: '🌴', freq: '105.7 FM', genre: '80s 霓虹合成波', color: '#a855f7' },
    { icon: '🏮', freq: '107.5 FM', genre: '夜市歡樂鼓樂', color: '#e11d48' },
    { icon: '🍗', freq: '108.9 FM', genre: 'Flow 動態律動', color: '#f59e0b' }
  ];

  function extractShortStationName(fullName) {
    const raw = String(fullName || '陽光遊樂園').trim();
    const cut = raw.split(/[（(]/)[0].trim();
    return cut || raw;
  }

  function resolveStationGenre(track, idx) {
    if (track && typeof track.genre === 'string' && track.genre.trim()) {
      return track.genre.trim();
    }
    if (track && typeof track.style === 'string' && RADIO_STYLE_GENRE_MAP[track.style]) {
      return RADIO_STYLE_GENRE_MAP[track.style];
    }
    const vis = RADIO_VISUALS[idx % RADIO_VISUALS.length];
    return vis ? vis.genre : '兒童交響';
  }

  function getRadioStationState() {
    const audio = window.KidsAudio;
    const tracks = audio && Array.isArray(audio.TRACKS) ? audio.TRACKS : [];
    const settings = window.KidsStorage ? window.KidsStorage.getSettings() : { musicOn: true, bgmMode: 'auto' };

    let info = null;
    if (audio && typeof audio.getStationInfo === 'function') {
      try {
        info = audio.getStationInfo();
      } catch (_) {
        info = null;
      }
    }

    let index = 0;
    let total = tracks.length || 1;
    let name = '陽光遊樂園（木琴歡樂曲）';
    let genre = '';
    let bpm = 126;
    let intensity = 0.35;

    if (info && typeof info === 'object') {
      total = Number.isFinite(info.total) && info.total > 0 ? Math.floor(info.total) : total;
      index = Number.isFinite(info.index) ? ((Math.floor(info.index) % total) + total) % total : 0;
      const tr = tracks[index] || null;
      name = info.name || (tr && tr.name) || (audio && typeof audio.getCurrentTrackName === 'function' ? audio.getCurrentTrackName() : name);
      genre = info.genre || resolveStationGenre(tr, index);
      bpm = Number.isFinite(info.bpm) && info.bpm > 0 ? Math.round(info.bpm) : ((tr && (tr.bpm || tr.tempo)) || 126);
      intensity = typeof info.intensity === 'number' && Number.isFinite(info.intensity)
        ? Math.max(0, Math.min(1, info.intensity))
        : 0.35;
    } else {
      const curName = audio && typeof audio.getCurrentTrackName === 'function'
        ? audio.getCurrentTrackName()
        : ((tracks[0] && tracks[0].name) || name);
      const foundIdx = tracks.findIndex(t => t && t.name === curName);
      index = foundIdx >= 0 ? foundIdx : 0;
      const tr = tracks[index] || null;
      name = curName || (tr && tr.name) || name;
      genre = resolveStationGenre(tr, index);
      bpm = (tr && (tr.bpm || tr.tempo)) || 126;
      intensity = settings.musicOn ? 0.42 : 0;
    }

    const vis = RADIO_VISUALS[index % RADIO_VISUALS.length];
    const curTrack = tracks[index] || null;
    const freq = (info && info.freq) || (curTrack && curTrack.freq) || vis.freq;
    const icon = (info && info.icon) || (curTrack && curTrack.icon) || vis.icon;
    const color = (curTrack && curTrack.color) || vis.color;
    return {
      index,
      total,
      numStr: String(index + 1).padStart(2, '0'),
      totalStr: String(total).padStart(2, '0'),
      name,
      shortName: extractShortStationName(name),
      genre,
      bpm,
      intensity,
      icon,
      freq,
      color,
      musicOn: settings.musicOn !== false,
      bgmMode: settings.bgmMode || 'auto'
    };
  }

  function getAllRadioStations() {
    const audio = window.KidsAudio;
    const tracks = audio && Array.isArray(audio.TRACKS) ? audio.TRACKS : [];
    return tracks.map((tr, idx) => {
      const vis = RADIO_VISUALS[idx % RADIO_VISUALS.length];
      const name = (tr && tr.name) || `歡樂電台 #${idx + 1}`;
      return {
        index: idx,
        numStr: String(idx + 1).padStart(2, '0'),
        name,
        shortName: extractShortStationName(name),
        genre: resolveStationGenre(tr, idx),
        bpm: Math.round((tr && (tr.bpm || tr.tempo)) || 124),
        icon: (tr && tr.icon) || vis.icon,
        freq: (tr && tr.freq) || vis.freq,
        color: (tr && tr.color) || vis.color
      };
    });
  }

  let mascotCheerIdx = 0;

  let selectedCat = 'all';
  let selectedAge = 'all';
  let searchQuery = '';
  let dashboardTab = 'progress'; // 'progress' | 'timeline'
  let dashboardExpanded = true;
  let currentGameDef = null;
  let currentController = null;
  let playTimerInterval = null;

  function safeDisplayIcon(icon) {
    if (window.KidsSprites && window.KidsSprites.isBrokenGlyph(icon)) return '🌟';
    if (icon === '\u2B22') return '🔷';
    return icon || '🎮';
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatLastPlayed(ts) {
    if (!ts) return '尚未遊玩';
    const d = new Date(ts);
    const now = new Date();
    const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    if (sameDay) return `今天 ${hm}`;
    return `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
  }

  function initApp() {
    const lobbyView = document.getElementById('lobbyView');
    const gameView = document.getElementById('gameView');
    const ageTabsEl = document.getElementById('ageTabs');
    const catTabsEl = document.getElementById('catTabs');
    const gamesGridEl = document.getElementById('gamesGrid');
    const searchInput = document.getElementById('searchInput');
    const randomBtn = document.getElementById('randomGameBtn');
    const recentSection = document.getElementById('recentSection');
    const recentStrip = document.getElementById('recentStrip');
    const featured3dSection = document.getElementById('featured3dSection');
    const playerDashboardSection = document.getElementById('playerDashboardSection');
    const mascotQuestSection = document.getElementById('mascotQuestSection');
    const popularTopSection = document.getElementById('popularTopSection');

    const playerSwitchBtn = document.getElementById('playerSwitchBtn');
    const totalStarsEl = document.getElementById('totalStarsBadge');
    const playedCountEl = document.getElementById('playedCountBadge');
    const ttsToggleBtn = document.getElementById('ttsToggleBtn');
    const bgmToggleBtn = document.getElementById('bgmToggleBtn');
    const stageTtsBtn = document.getElementById('stageTtsBtn');
    const stageBgmBtn = document.getElementById('stageBgmBtn');
    const fullscreenBtn = document.getElementById('fullscreenBtn');
    const radioHudBtn = document.getElementById('radioHudBtn');
    const radioHudIcon = document.getElementById('radioHudIcon');
    const radioHudName = document.getElementById('radioHudName');
    const radioHudSub = document.getElementById('radioHudSub');
    const radioHudEq = document.getElementById('radioHudEq');
    const nextTrackBtn = document.getElementById('nextTrackBtn');
    const backupBtn = document.getElementById('backupBtn');

    const mountElements = {
      stageWrap: document.getElementById('stageFrame'),
      canvas: document.getElementById('gameCanvas'),
      domLayer: document.getElementById('domOverlay'),
      promptTextEl: document.getElementById('promptText'),
      scorePillEl: document.getElementById('stageScorePill'),
      levelBadgeEl: document.getElementById('stageLevelBtn'),
      dpadWrap: document.getElementById('dpadBar'),
      modalWrap: document.getElementById('stageModalWrap'),
      onBackLobby: backToLobby
    };

    function refreshAllLobbyUI() {
      syncTopSettingsUI();
      renderPlayerDashboard();
      renderMascotAndQuests();
      renderFeatured3DBanner();
      renderPopularTopStrip();
      renderRecentStrip();
      renderGamesGrid();
    }

    // ==================== 離線大頭貼自動居中裁切壓縮與上傳 ====================
    let avatarInputEl = document.getElementById('globalAvatarInput');
    if (!avatarInputEl) {
      avatarInputEl = document.createElement('input');
      avatarInputEl.type = 'file';
      avatarInputEl.id = 'globalAvatarInput';
      avatarInputEl.accept = 'image/*';
      avatarInputEl.style.display = 'none';
      document.body.appendChild(avatarInputEl);
    }

    let pendingAvatarHandler = null;

    function processAvatarFile(file, onDone) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          try {
            const size = 256;
            const cv = document.createElement('canvas');
            cv.width = size;
            cv.height = size;
            const ctx = cv.getContext('2d');
            // 智慧置中正方形裁切（人像略偏上方構圖，保留頭部不裁臉！）
            const side = Math.min(img.width, img.height);
            const sx = Math.max(0, (img.width - side) / 2);
            const sy = img.height > img.width
              ? Math.max(0, (img.height - side) * 0.25)
              : Math.max(0, (img.height - side) / 2);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, size, size);
            ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
            const dataUrl = cv.toDataURL('image/jpeg', 0.86);
            onDone(dataUrl);
          } catch (_) {
            onDone(String(reader.result || ''));
          }
        };
        img.onerror = () => {
          KidsTTS.speak('這張圖片格式沒辦法讀取，請換一張照片試試看喔！', { force: true });
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    }

    avatarInputEl.onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      avatarInputEl.value = '';
      if (!file || typeof pendingAvatarHandler !== 'function') return;
      const cb = pendingAvatarHandler;
      pendingAvatarHandler = null;
      processAvatarFile(file, cb);
    };

    function pickAvatarForPlayer(playerId, reopenDialog) {
      const target = KidsStorage.getAllPlayers().find(x => x.id === playerId) || KidsStorage.getCurrentPlayer();
      pendingAvatarHandler = (dataUrl) => {
        if (!dataUrl) return;
        KidsStorage.setPlayerAvatar(target.id, dataUrl);
        KidsAudio.playSFX('win');
        refreshAllLobbyUI();
        if (reopenDialog) openPlayerDialog();
        KidsTTS.speak(`哇！${target.name}的新大頭貼換好囉，超可愛的！`, { force: true });
      };
      avatarInputEl.click();
    }

    function renderAvatarInner(playerObj, imgClass) {
      if (playerObj && playerObj.avatar) {
        return `<img class="${imgClass || 'pd-avatar-img'}" src="${escapeHtml(playerObj.avatar)}" alt="${escapeHtml(playerObj.name)}的大頭貼" />`;
      }
      return playerObj && playerObj.isDefault ? '👧' : '🧒';
    }

    function syncTopSettingsUI() {
      const s = KidsStorage.getSettings();
      const player = KidsStorage.getCurrentPlayer();
      const allCount = KidsGamesRegistry.count();

      if (playerSwitchBtn) {
        const miniAvatar = player.avatar
          ? `<img class="nav-avatar-img" src="${escapeHtml(player.avatar)}" alt="${escapeHtml(player.name)}" />`
          : (player.isDefault ? '👧 ' : '🧒 ');
        playerSwitchBtn.innerHTML = `${miniAvatar}<span>玩家：${escapeHtml(player.name)} ▾</span>`;
        playerSwitchBtn.setAttribute('data-speak', `目前玩家是${player.name}，點這裡可以切換玩家名稱或更換大頭貼`);
      }

      totalStarsEl.textContent = `🌟 ${KidsStorage.getTotalStars()} 顆星`;
      totalStarsEl.setAttribute('data-speak', `${player.name} 目前收集了 ${KidsStorage.getTotalStars()} 顆星星`);
      playedCountEl.textContent = `🎮 已玩 ${KidsStorage.getPlayedGamesCount()} / ${allCount} 款`;
      playedCountEl.setAttribute('data-speak', `總共有 ${allCount} 款遊戲，${player.name} 已經玩過 ${KidsStorage.getPlayedGamesCount()} 款`);

      ttsToggleBtn.textContent = s.ttsOn ? '🗣️ 語音：開' : '🔇 語音：關';
      ttsToggleBtn.className = s.ttsOn ? 'toy-btn btn-pink' : 'toy-btn btn-off';
      ttsToggleBtn.setAttribute('data-speak', s.ttsOn ? '繁體中文語音導讀目前已開啟，點一下可以關閉' : '語音導讀已關閉，點一下開啟');

      bgmToggleBtn.textContent = s.musicOn ? '🎵 音樂：開' : '🔇 音樂：關';
      bgmToggleBtn.className = s.musicOn ? 'toy-btn btn-green' : 'toy-btn btn-off';
      bgmToggleBtn.setAttribute('data-speak', s.musicOn ? '背景音樂目前已開啟' : '背景音樂目前已關閉');

      if (stageTtsBtn) {
        stageTtsBtn.textContent = s.ttsOn ? '🗣️ 語音' : '🔇 靜音';
        stageTtsBtn.className = s.ttsOn ? 'toy-btn btn-pink' : 'toy-btn btn-off';
      }
      if (stageBgmBtn) {
        stageBgmBtn.textContent = s.musicOn ? '🎵 音樂' : '🔇 關樂';
        stageBgmBtn.className = s.musicOn ? 'toy-btn btn-green' : 'toy-btn btn-off';
      }
      syncRadioHudUI();
    }

    function syncRadioHudUI() {
      const st = getRadioStationState();
      if (radioHudIcon) radioHudIcon.textContent = st.musicOn ? st.icon : '📻';
      if (radioHudName) radioHudName.textContent = st.shortName;
      if (radioHudSub) {
        radioHudSub.textContent = st.musicOn
          ? `FM ${st.numStr}/${st.totalStr}・${st.genre}`
          : `已暫停・共 ${st.total} 台電台`;
      }
      if (radioHudEq) {
        radioHudEq.classList.toggle('is-paused', !st.musicOn);
      }
      if (radioHudBtn) {
        radioHudBtn.classList.toggle('is-off', !st.musicOn);
        radioHudBtn.title = `${st.name}（${st.genre}・${st.bpm} BPM）— 點擊展開 ${st.total} 台電台轉盤`;
        radioHudBtn.setAttribute(
          'data-speak',
          st.musicOn
            ? `目前播放第 ${st.index + 1} 台電台：${st.shortName}，曲風是${st.genre}，點這裡打開 ${st.total} 台電台轉盤`
            : `兒童交響與霓虹電台目前已靜音，點這裡可以打開 ${st.total} 台電台轉盤選歌`
        );
      }
      const mascotRadioBtn = document.getElementById('mascotRadioOpenBtn');
      if (mascotRadioBtn) {
        mascotRadioBtn.textContent = st.musicOn
          ? `📻 電台：${st.shortName}（${st.genre}）`
          : `📻 打開 ${st.total} 台音樂電台`;
      }
    }

    function openRadioWheelDialog() {
      const dialogWrap = document.getElementById('globalDialogWrap');
      if (!dialogWrap) return;
      const st = getRadioStationState();
      const stations = getAllRadioStations();
      const total = Math.max(1, stations.length);
      const needleDeg = (st.index / total) * 360;
      const intensityPct = Math.round((st.musicOn ? Math.max(0.22, st.intensity) : 0) * 100);

      // 建立 13 台圓形互動電台轉盤 SVG 節點
      const cx = 108;
      const cy = 108;
      const ringR = 82;
      const nodesSvg = stations.map((item, i) => {
        const rad = ((i / total) * Math.PI * 2) - (Math.PI / 2);
        const nx = (cx + Math.cos(rad) * ringR).toFixed(1);
        const ny = (cy + Math.sin(rad) * ringR).toFixed(1);
        const active = i === st.index;
        const r = active ? 15.2 : 12.8;
        const fill = active ? '#facc15' : 'rgba(255,255,255,0.22)';
        const stroke = active ? '#ffffff' : item.color;
        return `
          <g class="radio-wheel-node" data-ridx="${i}" role="button" tabindex="0" aria-label="切換至第 ${i + 1} 台 ${escapeHtml(item.shortName)}">
            <circle cx="${nx}" cy="${ny}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${active ? 3 : 2}" />
            <text x="${nx}" y="${(Number(ny) + 5).toFixed(1)}" text-anchor="middle" font-size="${active ? 15 : 14}" font-weight="900" fill="${active ? '#1e1b4b' : '#ffffff'}">${item.numStr}</text>
          </g>
        `;
      }).join('');

      const flowInfo = (window.KidsAudio && typeof window.KidsAudio.getCustomFlowInfo === 'function')
        ? window.KidsAudio.getCustomFlowInfo()
        : { hasCustom: false, active: false, name: '', mood: 'sunny' };
      const flowMoodList = [
        { id: 'sunny', label: '☀️ 陽光廚房' },
        { id: 'lofi',  label: '🧈 奶油 Lo-Fi' },
        { id: 'party', label: '🔥 爆擊派對' },
        { id: 'dream', label: '✨ 夢幻星光' }
      ];
      const flowMoodBtnsHtml = flowMoodList.map(m => `
        <button type="button" class="radio-flow-mood-btn ${flowInfo.mood === m.id ? 'is-active' : ''}" data-fmood="${m.id}"
          data-speak="切換 Flow 音樂氛圍：${m.label}">${m.label}</button>
      `).join('');
      const flowPanelHtml = `
        <div class="radio-flow-panel">
          <div class="radio-flow-head">
            <span class="radio-flow-title">🍗 FM 108.9・Flow 魔法廚房（Google Flow 風格 16 小節動態 DJ）</span>
            <span class="radio-flow-status">${flowInfo.hasCustom ? `🎶 已載入原聲：${escapeHtml(flowInfo.name)}` : '🎹 內建 16 小節離線律動'}</span>
          </div>
          <div class="radio-flow-controls">
            <div class="radio-flow-moods">${flowMoodBtnsHtml}</div>
            <div class="radio-flow-actions">
              <button type="button" class="toy-btn btn-purple" id="radioFlowImportBtn" data-speak="從電腦或平板匯入 Google Flow Music 的 MP3 音樂檔案">📂 匯入 Google Flow 音樂 (.mp3)</button>
              ${flowInfo.hasCustom ? '<button type="button" class="toy-btn btn-secondary" id="radioFlowResetBtn" data-speak="清除自訂音檔，改回內建十六小節律動">↩️ 改回內建律動</button>' : ''}
            </div>
          </div>
        </div>
      `;

      const cardsHtml = stations.map((item, i) => {
        const active = i === st.index;
        const eqMini = active
          ? `<span class="radio-eq ${st.musicOn ? '' : 'is-paused'}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>`
          : `<span class="radio-st-bpm">${item.bpm} BPM</span>`;
        return `
          <button type="button" class="radio-station-card ${active ? 'is-active' : ''}" data-ridx="${i}"
            data-speak="第 ${i + 1} 台，${escapeHtml(item.name)}，曲風${escapeHtml(item.genre)}，點一下立刻收聽">
            <div class="radio-st-top">
              <span class="radio-st-freq">${item.numStr}・${item.freq}</span>
              <span style="font-size:18px; line-height:1;">${item.icon}</span>
            </div>
            <div class="radio-st-name">${escapeHtml(item.name)}</div>
            <div class="radio-st-foot">
              <span class="radio-st-genre">${escapeHtml(item.genre)}</span>
              ${eqMini}
            </div>
          </button>
        `;
      }).join('');

      dialogWrap.classList.remove('hidden');
      dialogWrap.innerHTML = `
        <div class="global-dialog radio-modal-dialog" id="radioWheelModal">
          <div class="radio-modal-head">
            <h2 class="radio-modal-title" data-speak="兒童交響與霓虹電台轉盤，共有 ${total} 台好聽音樂可以隨選"><span aria-hidden="true">📻</span><span class="radio-modal-title-text">兒童交響＆霓虹電台（${total} 台頻道轉盤）</span></h2>
            <button type="button" class="toy-btn btn-pink" id="closeRadioDlgBtn" data-speak="關閉電台選單">✖ 關閉</button>
          </div>

          <div class="radio-wheel-hero">
            <div class="radio-wheel-dial">
              <svg class="radio-wheel-svg" viewBox="0 0 216 216" aria-label="電台圓形轉盤">
                <defs>
                  <linearGradient id="radioRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#38bdf8" />
                    <stop offset="50%" stop-color="#f472b6" />
                    <stop offset="100%" stop-color="#facc15" />
                  </linearGradient>
                </defs>
                <circle cx="108" cy="108" r="98" fill="rgba(15,23,42,0.45)" stroke="url(#radioRingGrad)" stroke-width="3" />
                <circle cx="108" cy="108" r="82" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" stroke-dasharray="4 5" />
                <g class="radio-wheel-needle" style="transform: rotate(${needleDeg}deg);">
                  <line x1="108" y1="108" x2="108" y2="30" stroke="#fde047" stroke-width="4.5" stroke-linecap="round" />
                  <circle cx="108" cy="28" r="6" fill="#67e8f9" stroke="#ffffff" stroke-width="1.5" />
                </g>
                ${nodesSvg}
              </svg>
              <div class="radio-wheel-center">
                <div class="radio-wheel-center-icon">${st.icon}</div>
                <div class="radio-wheel-center-freq">${st.freq}</div>
              </div>
            </div>

            <div class="radio-now-deck">
              <div class="radio-now-badges">
                <span class="radio-live-pill">${st.musicOn ? '● ON AIR 播送中' : '⏸ 音樂已暫停'}</span>
                <span class="radio-genre-pill">🎼 ${escapeHtml(st.genre)}</span>
                <span class="radio-bpm-pill">⚡ ${st.bpm} BPM</span>
                <span class="radio-genre-pill">CH ${st.numStr} / ${st.totalStr}</span>
              </div>

              <div class="radio-now-title-row">
                <h3 class="radio-now-name">${escapeHtml(st.name)}</h3>
                <span class="radio-eq radio-eq-lg ${st.musicOn ? '' : 'is-paused'}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>
              </div>

              <div class="radio-intensity-row">
                <span>🎚️ 動態分軌能量</span>
                <div class="radio-intensity-track"><div class="radio-intensity-fill" style="width:${intensityPct}%;"></div></div>
                <span>${intensityPct}%</span>
              </div>

              <div class="radio-transport-row">
                <button type="button" class="toy-btn btn-secondary" id="radioPrevBtn" data-speak="切換上一台電台">⏮ 上一台</button>
                <button type="button" class="toy-btn ${st.musicOn ? 'btn-green' : 'btn-off'}" id="radioPlayPauseBtn" data-speak="${st.musicOn ? '暫停背景音樂' : '開啟背景音樂'}">${st.musicOn ? '🔊 音樂：開' : '🔇 音樂：關'}</button>
                <button type="button" class="toy-btn btn-secondary" id="radioNextBtn" data-speak="切換下一台電台">⏭ 下一台</button>
                <button type="button" class="toy-btn btn-purple" id="radioShuffleBtn" data-speak="隨機挑選一台好聽電台">🔀 隨機挑台</button>
                <button type="button" class="toy-btn ${st.bgmMode === 'auto' ? 'btn-gold' : 'btn-off'}" id="radioAutoModeBtn" data-speak="依照每款遊戲主題自動挑選配樂">${st.bgmMode === 'auto' ? '✨ 依遊戲自動中' : '🔄 依遊戲自動'}</button>
              </div>
            </div>
          </div>

          ${flowPanelHtml}

          <div class="radio-stations-grid">${cardsHtml}</div>
        </div>
      `;

      const selectStation = (targetIdx) => {
        const cleanIdx = ((Number(targetIdx) || 0) % total + total) % total;
        KidsStorage.updateSettings({ musicOn: true, bgmMode: String(cleanIdx) });
        const switchedName = (window.KidsAudio && typeof window.KidsAudio.switchTrack === 'function')
          ? window.KidsAudio.switchTrack(cleanIdx)
          : (stations[cleanIdx] ? stations[cleanIdx].name : '');
        syncTopSettingsUI();
        openRadioWheelDialog();
        if (switchedName) {
          KidsTTS.speak(`已切換電台：${extractShortStationName(switchedName)}`, { force: true });
        }
      };

      const closeBtn = dialogWrap.querySelector('#closeRadioDlgBtn');
      if (closeBtn) {
        closeBtn.onclick = () => {
          KidsAudio.playSFX('click');
          dialogWrap.classList.add('hidden');
        };
      }

      const prevBtn = dialogWrap.querySelector('#radioPrevBtn');
      if (prevBtn) prevBtn.onclick = () => selectStation(st.index - 1);

      const nextBtn = dialogWrap.querySelector('#radioNextBtn');
      if (nextBtn) nextBtn.onclick = () => selectStation(st.index + 1);

      const playPauseBtn = dialogWrap.querySelector('#radioPlayPauseBtn');
      if (playPauseBtn) {
        playPauseBtn.onclick = () => {
          toggleBGM();
          openRadioWheelDialog();
        };
      }

      const shuffleBtn = dialogWrap.querySelector('#radioShuffleBtn');
      if (shuffleBtn) {
        shuffleBtn.onclick = () => {
          let rnd = Math.floor(Math.random() * total);
          if (total > 1 && rnd === st.index) rnd = (rnd + 1) % total;
          selectStation(rnd);
        };
      }

      const autoBtn = dialogWrap.querySelector('#radioAutoModeBtn');
      if (autoBtn) {
        autoBtn.onclick = () => {
          KidsStorage.updateSettings({ bgmMode: 'auto', musicOn: true });
          if (window.KidsAudio && typeof window.KidsAudio.startBGM === 'function') {
            window.KidsAudio.startBGM();
          }
          KidsAudio.playSFX('magic');
          syncTopSettingsUI();
          openRadioWheelDialog();
          KidsTTS.speak('已設定成依照每款遊戲自動挑選最搭的音樂喔！', { force: true });
        };
      }

      dialogWrap.querySelectorAll('[data-ridx]').forEach(el => {
        el.onclick = () => selectStation(Number(el.getAttribute('data-ridx')));
      });

      dialogWrap.querySelectorAll('[data-fmood]').forEach(btn => {
        btn.onclick = () => {
          const moodId = btn.getAttribute('data-fmood');
          KidsStorage.updateSettings({ musicOn: true, bgmMode: '12' });
          if (window.KidsAudio) {
            if (typeof window.KidsAudio.setFlowMood === 'function') window.KidsAudio.setFlowMood(moodId);
            if (typeof window.KidsAudio.switchTrack === 'function') window.KidsAudio.switchTrack(12);
          }
          KidsAudio.playSFX('click');
          syncTopSettingsUI();
          openRadioWheelDialog();
        };
      });

      const flowImpBtn = dialogWrap.querySelector('#radioFlowImportBtn');
      if (flowImpBtn) {
        flowImpBtn.onclick = () => {
          KidsAudio.playSFX('click');
          let inp = document.getElementById('globalFlowAudioInput');
          if (!inp) {
            inp = document.createElement('input');
            inp.type = 'file';
            inp.id = 'globalFlowAudioInput';
            inp.accept = 'audio/*,.mp3,.wav,.ogg,.m4a';
            inp.style.display = 'none';
            document.body.appendChild(inp);
          }
          inp.onchange = (ev) => {
            const f = ev.target && ev.target.files && ev.target.files[0];
            inp.value = '';
            if (!f || !window.KidsAudio || !window.KidsAudio.importFlowAudioFile) return;
            window.KidsAudio.importFlowAudioFile(f).then((res) => {
              KidsStorage.updateSettings({ musicOn: true, bgmMode: '12' });
              KidsAudio.playSFX('upgrade');
              syncTopSettingsUI();
              openRadioWheelDialog();
              KidsTTS.speak(`已載入 Flow 音樂：${res.name}`, { force: true });
            }).catch((err) => {
              KidsAudio.playSFX('wrong');
              alert((err && err.message) || '無法讀取這個音樂檔案');
            });
          };
          inp.click();
        };
      }

      const flowRstBtn = dialogWrap.querySelector('#radioFlowResetBtn');
      if (flowRstBtn) {
        flowRstBtn.onclick = () => {
          if (window.KidsAudio && window.KidsAudio.clearCustomFlowAudio) {
            window.KidsAudio.clearCustomFlowAudio().then(() => {
              KidsAudio.playSFX('click');
              syncTopSettingsUI();
              openRadioWheelDialog();
              KidsTTS.speak('已切回內建十六小節 Flow 魔法廚房律動！', { force: true });
            });
          }
        };
      }
    }

    function toggleTTS() {
      const s = KidsStorage.getSettings();
      const next = !s.ttsOn;
      KidsStorage.updateSettings({ ttsOn: next });
      KidsAudio.playSFX('click');
      syncTopSettingsUI();
      if (next) KidsTTS.speak('繁體中文語音打開囉！', { ignoreSetting: true });
      else KidsTTS.stop();
    }

    function toggleBGM() {
      const s = KidsStorage.getSettings();
      const next = !s.musicOn;
      KidsStorage.updateSettings({ musicOn: next });
      KidsAudio.playSFX('click');
      if (next) KidsAudio.startBGM();
      else KidsAudio.stopBGM();
      syncTopSettingsUI();
    }

    ttsToggleBtn.onclick = toggleTTS;
    bgmToggleBtn.onclick = toggleBGM;
    if (stageTtsBtn) stageTtsBtn.onclick = toggleTTS;
    if (stageBgmBtn) stageBgmBtn.onclick = toggleBGM;
    if (playerSwitchBtn) {
      playerSwitchBtn.onclick = () => {
        KidsAudio.playSFX('click');
        openPlayerDialog();
      };
    }

    if (fullscreenBtn) {
      fullscreenBtn.onclick = () => {
        KidsAudio.playSFX('click');
        const doc = document;
        const el = doc.documentElement;
        if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
          if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
          else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        } else {
          if (doc.exitFullscreen) doc.exitFullscreen().catch(() => {});
          else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
        }
      };
    }

    if (radioHudBtn) {
      radioHudBtn.onclick = () => {
        KidsAudio.playSFX('click');
        openRadioWheelDialog();
      };
    }

    nextTrackBtn.onclick = () => {
      const st = getRadioStationState();
      const total = Math.max(1, st.total || (KidsAudio.TRACKS ? KidsAudio.TRACKS.length : 1));
      const nextIdx = (st.index + 1) % total;
      KidsStorage.updateSettings({ musicOn: true, bgmMode: String(nextIdx) });
      const name = KidsAudio.switchTrack(nextIdx);
      syncTopSettingsUI();
      KidsTTS.speak(`切換電台音樂：${extractShortStationName(name)}`);
    };

    backupBtn.onclick = () => {
      KidsAudio.playSFX('click');
      openBackupDialog();
    };

    // ==================== 玩家個人遊玩紀錄與每日／本週時數儀表板 ====================
    function renderPlayerDashboard() {
      if (!playerDashboardSection) return;
      const player = KidsStorage.getCurrentPlayer();
      const stats = KidsStorage.getDailyAndWeeklyStats();
      const allGames = KidsGamesRegistry.getAll();
      const recentIds = KidsStorage.getRecentIds();
      const playedGames = recentIds.map(id => KidsGamesRegistry.getById(id)).filter(Boolean);

      // 統計已玩過遊戲的累計已完成關卡、剩餘關卡與總進度百分比
      let sumCompleted = 0;
      let sumTotal = 0;
      const playedSummaries = playedGames.map((g, idx) => {
        const sum = KidsStorage.getGameProgressSummary(g.id, g.totalLevels || 10);
        sumCompleted += sum.completedLevels;
        sumTotal += sum.totalLevels;
        return { game: g, sum, isLatest: idx === 0 };
      });
      const sumRemaining = Math.max(0, sumTotal - sumCompleted);
      const overallPct = sumTotal > 0 ? Math.round((sumCompleted / sumTotal) * 100) : 0;

      // 最新遊玩時間點摘要
      const todayTimeText = stats.todaySessions.length
        ? stats.todaySessions.slice(-3).map(s => (s.startHM === s.endHM ? s.startHM : `${s.startHM}–${s.endHM}`)).join('、')
        : '今日尚未開始玩';

      let bodyHtml = '';
      if (dashboardExpanded) {
        if (dashboardTab === 'progress') {
          if (!playedSummaries.length) {
            bodyHtml = `
              <div class="pd-session-day-item" style="text-align:center; padding:16px;" data-speak="${escapeHtml(player.name)}目前還沒有遊玩紀錄，點下方任何一款遊戲就會自動開始記錄並置頂喔！">
                🌱 <strong>${escapeHtml(player.name)}</strong> 還沒開始玩遊戲喔！點下方任何一款遊戲卡片馬上開玩，系統會自動置頂並記錄關卡與時間點！
              </div>
            `;
          } else {
            const rowsHtml = playedSummaries.map(({ game, sum, isLatest }) => {
              const numStr = String(game.num).padStart(3, '0');
              const remainTxt = sum.remainingLevels === 0 ? '🏆 全部通關！' : `剩餘 ${sum.remainingLevels} 關`;
              const speakRow = `${game.title}，目前進行到第 ${sum.currentLevel} 關，已完成 ${sum.completedLevels} 關，剩餘 ${sum.remainingLevels} 關，完成度百分之 ${sum.percent}`;
              return `
                <div class="pd-game-row ${isLatest ? 'is-latest' : ''}" data-speak="${escapeHtml(speakRow)}">
                  <div class="pd-row-title-box">
                    <span class="${isLatest ? 'pd-tag-latest' : 'pd-tag-played'}">${isLatest ? '🔥 最新遊玩' : '📌 已玩置頂'}</span>
                    <span style="font-size:20px;">${safeDisplayIcon(game.icon)}</span>
                    <span class="pd-row-name">#${numStr} ${escapeHtml(game.title)}</span>
                  </div>
                  <div class="pd-bar-wrap">
                    <div class="pd-bar-text">
                      <span>進行：第 ${sum.currentLevel}/${sum.totalLevels} 關（已破 ${sum.completedLevels} 關）</span>
                      <span style="color:#0284c7;">${remainTxt}・${sum.percent}%</span>
                    </div>
                    <div class="pd-bar-track"><div class="pd-bar-fill" style="width:${sum.percent}%;"></div></div>
                  </div>
                  <div class="pd-row-time">🕒 ${formatLastPlayed(sum.lastPlayed)}<br>⭐ ${sum.stars}/${sum.maxStars}</div>
                  <div class="pd-row-actions">
                    <button type="button" class="mini-action-btn btn-go pd-continue-btn" data-gid="${escapeHtml(game.id)}" data-lv="${sum.currentLevel}"
                      data-speak="繼續玩${escapeHtml(game.title)}第 ${sum.currentLevel} 關">▶ 繼續第 ${sum.currentLevel} 關</button>
                    <button type="button" class="mini-action-btn btn-reset pd-reset-btn" data-gid="${escapeHtml(game.id)}"
                      data-speak="重置${escapeHtml(game.title)}的進度重新玩過">🧹 重置</button>
                  </div>
                </div>
              `;
            }).join('');
            bodyHtml = `<div class="pd-progress-list">${rowsHtml}</div>`;
          }
        } else {
          // 每日遊玩時間點 & 近 7 天柱狀圖明細
          const maxSecs = Math.max(600, ...stats.last7Days.map(d => d.seconds));
          const barsHtml = stats.last7Days.map(d => {
            const hPx = d.seconds > 0 ? Math.max(10, Math.round((d.seconds / maxSecs) * 60)) : 4;
            const speakDay = `${d.label}星期${d.weekday}，遊玩 ${d.hours} 小時，共 ${d.minutes} 分鐘`;
            return `
              <div class="pd-day-col ${d.isToday ? 'is-today' : ''}" data-speak="${escapeHtml(speakDay)}">
                <div class="pd-day-hrs">${d.hours.toFixed(2)} 時</div>
                <div class="pd-day-bar-box"><div class="pd-day-bar-stick" style="height:${hPx}px;"></div></div>
                <div class="pd-day-lbl">${d.isToday ? '今天' : d.label} (${d.weekday})</div>
              </div>
            `;
          }).join('');

          const daysWithSessions = stats.last7Days.slice().reverse().filter(d => d.sessions.length > 0 || d.isToday);
          const sessHtml = daysWithSessions.map(d => {
            const chips = d.sessions.length
              ? d.sessions.slice().reverse().map(s => {
                  const tRange = s.startHM === s.endHM ? s.startHM : `${s.startHM}–${s.endHM}`;
                  const minStr = s.seconds >= 60 ? `${Math.round(s.seconds / 60)}分` : `${Math.max(1, Math.round(s.seconds))}秒`;
                  return `<span class="pd-time-chip">🕒 ${tRange}・${escapeHtml(s.gameTitle)} (${minStr})</span>`;
                }).join('')
              : '<span style="color:#94a3b8;">今天尚未開始遊玩</span>';
            return `
              <div class="pd-session-day-item">
                <strong>📅 ${d.dateKey}（週${d.weekday}${d.isToday ? '・今天' : ''}）</strong>：共 <strong>${d.hours.toFixed(2)} 小時</strong>（約 ${d.minutes} 分鐘）<br>
                ${chips}
              </div>
            `;
          }).join('');

          bodyHtml = `
            <div class="pd-week-bars">${barsHtml}</div>
            <div class="pd-sessions-list">${sessHtml}</div>
          `;
        }
      }

      playerDashboardSection.innerHTML = `
        <div class="pd-header">
          <div class="pd-identity">
            <button type="button" class="pd-avatar" id="pdAvatarChangeBtn" title="點我更換大頭貼照片"
              data-speak="這是${escapeHtml(player.name)}的大頭貼，點一下可以從相簿更換大頭貼圖片">
              ${renderAvatarInner(player, 'pd-avatar-img')}
              <span class="pd-avatar-cam" aria-hidden="true">📷</span>
            </button>
            <div>
              <h2 class="pd-name-title" data-speak="目前玩家是${escapeHtml(player.name)}的遊玩紀錄">
                ${escapeHtml(player.name)} 的遊玩紀錄與關卡總覽
                ${player.isDefault ? '<span class="pd-tag-played" style="margin-left:6px; vertical-align:middle;">預設玩家</span>' : (player.isBuiltin ? '<span class="pd-tag-played" style="margin-left:6px; vertical-align:middle;">固定玩家</span>' : '')}
              </h2>
              <p class="pd-name-sub" data-speak="今日遊玩時間點：${escapeHtml(todayTimeText)}">
                🕒 今日遊玩時間點：<strong>${escapeHtml(todayTimeText)}</strong>（點頭像可隨時換照片・未選預設皆以「小樂」紀錄）
              </p>
            </div>
          </div>
          <div class="pd-header-actions">
            <div class="pd-who-plays" data-speak="誰要玩？點自己的照片就能切換">
              <span class="pd-who-label">誰在玩？</span>
              ${KidsStorage.getAllPlayers().slice(0, 8).map(x => `
                <button type="button" class="pd-who-btn ${x.isCurrent ? 'is-current' : ''}" data-pid="${escapeHtml(x.id)}"
                  data-speak="${x.isCurrent ? `現在是${escapeHtml(x.name)}在玩` : `換${escapeHtml(x.name)}來玩`}">
                  ${x.avatar ? `<img src="${escapeHtml(x.avatar)}" alt="${escapeHtml(x.name)}" />` : '🧒'}
                  <span>${escapeHtml(x.name)}</span>
                </button>`).join('')}
            </div>
            <button type="button" class="toy-btn btn-pink" id="pdChangeAvatarBtn" data-speak="為${escapeHtml(player.name)}更換大頭貼圖片">📷 換大頭貼</button>
            <button type="button" class="toy-btn btn-player" id="pdSwitchPlayerBtn" data-speak="切換或建立新的玩家名稱">👤 切換／新增玩家</button>
            <button type="button" class="toy-btn btn-secondary" id="pdToggleExpandBtn" data-speak="${dashboardExpanded ? '收合詳細紀錄面板' : '展開詳細紀錄面板'}">${dashboardExpanded ? '▲ 收合明細' : '▼ 展開明細'}</button>
          </div>
        </div>

        <div class="pd-kpi-grid">
          <div class="pd-kpi-card kpi-today" data-speak="${escapeHtml(player.name)}今天玩了 ${stats.todayHours} 小時，大約 ${stats.todayMinutes} 分鐘">
            <div class="pd-kpi-label">⏰ 今日遊玩時間</div>
            <div class="pd-kpi-val">${stats.todayHours.toFixed(2)} 小時</div>
            <div class="pd-kpi-sub">約 ${stats.todayMinutes} 分鐘・今日 ${stats.todaySessions.length} 筆時段</div>
          </div>
          <div class="pd-kpi-card kpi-week" data-speak="${escapeHtml(player.name)}這一週總共玩了 ${stats.weekHours} 小時，大約 ${stats.weekMinutes} 分鐘">
            <div class="pd-kpi-label">📅 本週總遊玩（近7天）</div>
            <div class="pd-kpi-val">${stats.weekHours.toFixed(2)} 小時</div>
            <div class="pd-kpi-sub">近 7 天累計約 ${stats.weekMinutes} 分鐘</div>
          </div>
          <div class="pd-kpi-card kpi-games" data-speak="已經玩過 ${playedSummaries.length} 款遊戲，收集 ${KidsStorage.getTotalStars()} 顆星星">
            <div class="pd-kpi-label">🎮 已玩過遊戲（已置頂）</div>
            <div class="pd-kpi-val">${playedSummaries.length} / ${allGames.length} 款</div>
            <div class="pd-kpi-sub">累積獲得 ⭐ ${KidsStorage.getTotalStars()} 顆星</div>
          </div>
          <div class="pd-kpi-card kpi-progress" data-speak="已玩過的遊戲總完成度為百分之 ${overallPct}，已完成 ${sumCompleted} 關，剩餘 ${sumRemaining} 關">
            <div class="pd-kpi-label">📈 已玩遊戲完成進度</div>
            <div class="pd-kpi-val">${overallPct}%</div>
            <div class="pd-kpi-sub">已破 ${sumCompleted} 關・剩餘 ${sumRemaining} 關</div>
          </div>
        </div>

        ${dashboardExpanded ? `
          <div class="pd-tabs">
            <button type="button" class="pd-tab-btn ${dashboardTab === 'progress' ? 'active' : ''}" id="pdTabProgressBtn"
              data-speak="查看已玩遊戲的關卡、剩餘關卡與完成百分比清單">🎮 已玩遊戲關卡與百分比清單 (${playedSummaries.length})</button>
            <button type="button" class="pd-tab-btn ${dashboardTab === 'timeline' ? 'active' : ''}" id="pdTabTimelineBtn"
              data-speak="查看每天遊玩的時間點與一週每天小時數">🕒 每日遊玩時間點 ＆ 一週時數明細</button>
          </div>
          ${bodyHtml}
        ` : ''}
      `;

      const avBtn = document.getElementById('pdAvatarChangeBtn');
      if (avBtn) avBtn.onclick = () => { KidsAudio.playSFX('click'); pickAvatarForPlayer(player.id, false); };

      const chAvBtn = document.getElementById('pdChangeAvatarBtn');
      if (chAvBtn) chAvBtn.onclick = () => { KidsAudio.playSFX('click'); pickAvatarForPlayer(player.id, false); };

      playerDashboardSection.querySelectorAll('.pd-who-btn').forEach(btn => {
        btn.onclick = () => {
          const pid = btn.getAttribute('data-pid');
          const cur = KidsStorage.getCurrentPlayer();
          if (cur.id === pid) {
            KidsAudio.playSFX('click');
            KidsTTS.speak(`現在是${cur.name}在玩喔！`, { force: true });
            return;
          }
          const next = KidsStorage.switchPlayer(pid);
          KidsAudio.playSFX('magic');
          refreshAllLobbyUI();
          KidsTTS.speak(`換${next.name}來玩囉！歡迎${next.name}！`, { force: true });
        };
      });

      const swBtn = document.getElementById('pdSwitchPlayerBtn');
      if (swBtn) swBtn.onclick = () => { KidsAudio.playSFX('click'); openPlayerDialog(); };

      const expBtn = document.getElementById('pdToggleExpandBtn');
      if (expBtn) expBtn.onclick = () => {
        KidsAudio.playSFX('click');
        dashboardExpanded = !dashboardExpanded;
        renderPlayerDashboard();
      };

      const tabP = document.getElementById('pdTabProgressBtn');
      if (tabP) tabP.onclick = () => {
        KidsAudio.playSFX('click');
        dashboardTab = 'progress';
        renderPlayerDashboard();
      };

      const tabT = document.getElementById('pdTabTimelineBtn');
      if (tabT) tabT.onclick = () => {
        KidsAudio.playSFX('click');
        dashboardTab = 'timeline';
        renderPlayerDashboard();
      };

      playerDashboardSection.querySelectorAll('.pd-continue-btn').forEach(btn => {
        btn.onclick = () => {
          const gid = btn.getAttribute('data-gid');
          const lv = Number(btn.getAttribute('data-lv')) || 1;
          openGame(gid, lv);
        };
      });

      playerDashboardSection.querySelectorAll('.pd-reset-btn').forEach(btn => {
        btn.onclick = () => {
          const gid = btn.getAttribute('data-gid');
          const g = KidsGamesRegistry.getById(gid);
          if (g) confirmGameReset(g, false);
        };
      });
    }

    function renderFilterTabs() {
      ageTabsEl.innerHTML = '';
      AGE_FILTERS.forEach(af => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'filter-pill' + (selectedAge === af.id ? ' active' : '');
        b.textContent = af.label;
        b.setAttribute('data-speak', af.speak);
        b.onclick = () => {
          KidsAudio.playSFX('click');
          selectedAge = af.id;
          renderFilterTabs();
          renderGamesGrid();
        };
        ageTabsEl.appendChild(b);
      });

      catTabsEl.innerHTML = '';
      const totalGameCount = KidsGamesRegistry.count();
      CATEGORIES.forEach(cat => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'filter-pill' + (selectedCat === cat.id ? ' active' : '');
        b.textContent = cat.id === 'all' ? `🌈 全部 ${totalGameCount} 款` : cat.label;
        b.setAttribute('data-speak', cat.id === 'all' ? `顯示全部 ${totalGameCount} 款遊戲` : cat.speak);
        b.onclick = () => {
          KidsAudio.playSFX('click');
          selectedCat = cat.id;
          renderFilterTabs();
          renderGamesGrid();
        };
        catTabsEl.appendChild(b);
      });
    }

    // ==================== Khan Academy Kids 風格：互動萌寵小嚮導「布丁熊」＆每日任務集章 ====================
    function renderMascotAndQuests() {
      if (!mascotQuestSection) return;
      const player = KidsStorage.getCurrentPlayer();
      const playedCount = KidsStorage.getPlayedGamesCount();
      const totalStars = KidsStorage.getTotalStars();
      const questPlayGoal = 3;
      const questStarGoal = 5;
      const playDone = Math.min(questPlayGoal, playedCount);
      const starDone = Math.min(questStarGoal, totalStars);
      const allQuestsDone = playDone >= questPlayGoal && starDone >= questStarGoal;

      const greetingText = allQuestsDone
        ? `太厲害了 ${player.name}！今日探索任務與星星印章全部集滿，你是超級遊戲王！`
        : (playedCount === 0
          ? `哈囉 ${player.name}！我是你的遊戲嚮導布丁熊，今天一起從人氣榜挑一款遊戲出發吧！`
          : `${player.name} 玩得超棒！已經收集 ${totalStars} 顆星星囉，點我一下聽驚喜鼓勵或幫你挑遊戲！`);

      const stampSlots = [0, 1, 2].map(i => {
        const earned = i < playDone;
        return `<span class="quest-stamp ${earned ? 'earned' : ''}" aria-hidden="true">${earned ? '🏅' : '○'}</span>`;
      }).join('');

      const starPct = Math.round((starDone / questStarGoal) * 100);

      mascotQuestSection.innerHTML = `
        <div class="mascot-quest-card">
          <button type="button" class="mascot-bear-btn" id="mascotBearBtn"
            title="點我和布丁熊互動！" data-speak="點一下可愛的布丁熊，會給你加油打氣喔！">
            <svg class="mascot-bear-svg" viewBox="0 0 110 110" width="84" height="84" aria-hidden="true">
              <!-- 軟 Q 黏土繪本風布丁熊 -->
              <ellipse cx="55" cy="99" rx="34" ry="8" fill="rgba(180,83,9,0.14)"/>
              <circle cx="24" cy="30" r="15" fill="#D97706" stroke="#4A2C2A" stroke-width="3.2"/>
              <circle cx="86" cy="30" r="15" fill="#D97706" stroke="#4A2C2A" stroke-width="3.2"/>
              <circle cx="24" cy="30" r="8" fill="#FDE68A"/>
              <circle cx="86" cy="30" r="8" fill="#FDE68A"/>
              <!-- 星星髮箍裝飾 -->
              <path d="M34,24 Q55,10 76,24" fill="none" stroke="#FB7185" stroke-width="5" stroke-linecap="round"/>
              <polygon points="55,4 58,12 66,12 60,17 62,25 55,20 48,25 50,17 44,12 52,12" fill="#FACC15" stroke="#4A2C2A" stroke-width="2"/>
              <!-- 圓滾滾臉蛋與高光 -->
              <circle cx="55" cy="58" r="36" fill="#F59E0B" stroke="#4A2C2A" stroke-width="3.5"/>
              <ellipse cx="40" cy="38" rx="11" ry="6" fill="rgba(255,255,255,0.34)" transform="rotate(-24,40,38)"/>
              <ellipse cx="55" cy="68" rx="18" ry="14" fill="#FEF3C7"/>
              <!-- 粉嫩腮紅 -->
              <ellipse cx="32" cy="63" rx="7" ry="4.5" fill="rgba(251,113,133,0.58)"/>
              <ellipse cx="78" cy="63" rx="7" ry="4.5" fill="rgba(251,113,133,0.58)"/>
              <!-- 星之卡比水汪汪雙光點眼睛 -->
              <g class="mascot-eyes">
                <circle cx="40" cy="54" r="5.4" fill="#4A2C2A"/>
                <circle cx="70" cy="54" r="5.4" fill="#4A2C2A"/>
                <circle cx="38" cy="51.8" r="2.1" fill="#FFFFFF"/>
                <circle cx="68" cy="51.8" r="2.1" fill="#FFFFFF"/>
                <circle cx="41.5" cy="56.2" r="1.1" fill="#BAE6FD"/>
                <circle cx="71.5" cy="56.2" r="1.1" fill="#BAE6FD"/>
              </g>
              <!-- 鼻頭與暖心微笑 -->
              <ellipse cx="55" cy="62" rx="5.2" ry="3.8" fill="#4A2C2A"/>
              <path d="M47,69 Q55,77 63,69" fill="none" stroke="#4A2C2A" stroke-width="3" stroke-linecap="round"/>
              <!-- 小紅領結 -->
              <polygon points="55,92 43,86 43,98" fill="#FB7185" stroke="#4A2C2A" stroke-width="2"/>
              <polygon points="55,92 67,86 67,98" fill="#FB7185" stroke="#4A2C2A" stroke-width="2"/>
              <circle cx="55" cy="92" r="4" fill="#FACC15" stroke="#4A2C2A" stroke-width="2"/>
            </svg>
          </button>

          <div class="mascot-speech-wrap">
            <div class="mascot-name-row">
              <span class="mascot-name-badge">🐻 布丁熊小嚮導</span>
              <span class="mascot-tip-chip">✨ 點布丁熊會互動說話喔</span>
              <button type="button" class="mascot-radio-pill" id="mascotRadioOpenBtn"
                data-speak="點這裡展開十三台兒童交響與 Flow 律動電台轉盤">📻 電台切換器</button>
            </div>
            <p class="mascot-bubble" id="mascotSpeechBubble" data-speak="${escapeHtml(greetingText)}">${escapeHtml(greetingText)}</p>
          </div>

          <div class="mascot-quests-box">
            <div class="quest-item" data-speak="今日探索任務：玩過三款遊戲，目前完成 ${playDone} 款">
              <div class="quest-head">
                <span>🎯 探索印章（${playDone}/${questPlayGoal} 款）</span>
                <div class="quest-stamps-row">${stampSlots}</div>
              </div>
            </div>
            <div class="quest-item" data-speak="星星收集任務：累積五顆星星，目前有 ${starDone} 顆">
              <div class="quest-head">
                <span>⭐ 星星集氣（${starDone}/${questStarGoal} 顆）</span>
                <span style="color:#d97706; font-weight:900;">${starPct}%</span>
              </div>
              <div class="quest-bar-track"><div class="quest-bar-fill" style="width:${starPct}%;"></div></div>
            </div>
            ${(() => {
              const cs = (window.KidsCheer && typeof KidsCheer.getStickerStats === 'function') ? KidsCheer.getStickerStats() : null;
              if (!cs) return '';
              const icons = cs.todayList.slice(0, 6).map(s => s.e).join('') || '🎁';
              return `<div class="quest-item" data-speak="驚喜貼紙收藏：今天得到 ${cs.today} 張，全部一共 ${cs.total} 張">
                <div class="quest-head">
                  <span>🎁 驚喜貼紙（今天 ${cs.today} 張・全部 ${cs.total} 張）</span>
                  <span class="quest-sticker-icons">${icons}</span>
                </div>
              </div>`;
            })()}
            <button type="button" class="toy-btn btn-gold mascot-pick-btn" id="mascotPickPopularBtn"
              data-speak="讓布丁熊從全球高分人氣榜挑一款最好玩的遊戲">🎯 布丁熊幫我挑人氣王！</button>
          </div>
        </div>
      `;

      const bearBtn = document.getElementById('mascotBearBtn');
      const speechEl = document.getElementById('mascotSpeechBubble');
      if (bearBtn) {
        bearBtn.onclick = () => {
          bearBtn.classList.remove('is-jumping');
          void bearBtn.offsetWidth;
          bearBtn.classList.add('is-jumping');
          KidsAudio.playSFX('star');
          const line = MASCOT_CHEERS[mascotCheerIdx % MASCOT_CHEERS.length];
          mascotCheerIdx++;
          if (speechEl) {
            speechEl.textContent = line;
            speechEl.setAttribute('data-speak', line);
          }
          KidsTTS.speak(line, { force: true, pitch: 1.12 });
        };
      }

      const pickBtn = document.getElementById('mascotPickPopularBtn');
      if (pickBtn) {
        pickBtn.onclick = () => {
          const pool = POPULAR_TOP_LIST.map(x => KidsGamesRegistry.getById(x.id)).filter(Boolean);
          if (!pool.length) return;
          const pick = pool[Math.floor(Math.random() * pool.length)];
          KidsAudio.playSFX('magic');
          KidsTTS.speak(`布丁熊推薦你玩超人氣的${pick.title}，出發囉！`, { force: true });
          const st = KidsStorage.getGame(pick.id);
          openGame(pick.id, st.currentLevel || 1);
        };
      }

      const mascotRadioBtn = document.getElementById('mascotRadioOpenBtn');
      if (mascotRadioBtn) {
        mascotRadioBtn.onclick = () => {
          KidsAudio.playSFX('click');
          openRadioWheelDialog();
        };
      }
      syncRadioHudUI();
    }

    // ==================== 全球高分人氣榜 Top 8（Poki / Switch / App Store 精選） ====================
    function renderPopularTopStrip() {
      if (!popularTopSection) return;
      const items = POPULAR_TOP_LIST
        .map(entry => ({ entry, game: KidsGamesRegistry.getById(entry.id) }))
        .filter(x => x.game);

      if (!items.length) {
        popularTopSection.innerHTML = '';
        return;
      }

      const cardsHtml = items.map(({ entry, game }, idx) => {
        const sum = KidsStorage.getGameProgressSummary(game.id, game.totalLevels || 10);
        const bgGrad = game.bannerGrad || BANNER_GRADIENTS[(Number(game.num || idx) - 1) % BANNER_GRADIENTS.length];
        const art = window.KidsCardArt ? window.KidsCardArt.buildBannerSVG(game) : `<div style="font-size:40px;">${safeDisplayIcon(game.icon)}</div>`;
        const lvTxt = sum.played ? `▶ 續玩第 ${sum.currentLevel} 關` : '▶ 馬上開玩';
        const speakTxt = `全球人氣第 ${idx + 1} 名，${game.title}，${entry.badge}，點一下直接玩`;
        return `
          <div class="popular-top-card" data-gid="${escapeHtml(game.id)}" data-lv="${sum.currentLevel || 1}" data-speak="${escapeHtml(speakTxt)}">
            <div class="pop-card-art" style="background:${bgGrad};">
              <span class="pop-rank-pill pop-rank-${idx + 1}">${entry.rank}</span>
              ${art}
            </div>
            <div class="pop-card-info">
              <div class="pop-card-title">${escapeHtml(game.title)}</div>
              <div class="pop-card-meta">
                <span class="pop-badge-tag">${escapeHtml(entry.badge)}</span>
                <span class="pop-go-txt">${lvTxt}</span>
              </div>
            </div>
          </div>
        `;
      }).join('');

      popularTopSection.innerHTML = `
        <div class="popular-top-wrap">
          <div class="section-heading" style="color:#be123c;">
            <span data-speak="全球高分人氣榜前八名，最多小朋友愛玩的王牌遊戲">🏆 全球高分人氣榜 Top 8（得分率最高・最多人愛玩）</span>
            <span class="pop-hint-sub">一覽八大王牌・點一下馬上開玩</span>
          </div>
          <div class="popular-top-strip">${cardsHtml}</div>
        </div>
      `;

      popularTopSection.querySelectorAll('.popular-top-card').forEach(el => {
        el.onclick = () => {
          const gid = el.getAttribute('data-gid');
          const lv = Number(el.getAttribute('data-lv')) || 1;
          openGame(gid, lv);
        };
      });
    }

    function renderFeatured3DBanner() {
      if (!featured3dSection) return;
      const g102 = KidsGamesRegistry.getById('g102');
      const g101 = KidsGamesRegistry.getById('g101');
      if (!g101 && !g102) {
        featured3dSection.innerHTML = '';
        return;
      }

      let html = '<div class="featured-dual-grid">';
      if (g102) {
        const sum2 = KidsStorage.getGameProgressSummary(g102.id, g102.totalLevels || 10);
        const lvLabel2 = sum2.played
          ? `▶ 繼續第 ${sum2.currentLevel} 關（${sum2.percent}%）`
          : '▶ 馬上拍打烤雞！';
        html += `
          <div class="featured-3d-banner featured-chicken-banner" id="featuredG102BannerBtn" data-speak="三點四最新爆紅新作！第一百零二號，拍拍魔法烤雞王！皮克斯高畫質陽光廚房、拍打升溫變彩虹火雞、六款神具與專屬 Flow 動態音樂，點一下馬上玩！">
            <div class="featured-3d-left">
              <div class="featured-chicken-thumb" aria-hidden="true">🍗</div>
              <div>
                <span class="featured-3d-badge featured-chicken-badge">✨ v3.4 全新爆紅新作・#102・Flow 音樂</span>
                <h2 class="featured-3d-title">${escapeHtml(g102.title)}（SLAP COOK 3D）</h2>
                <p class="featured-3d-desc">皮克斯 3D 陽光廚房・彈跳烤雞梅納反應 6 階進化・6 款拍打神具・FM 108.9 Flow DJ 音樂＆6 種料理音效</p>
              </div>
            </div>
            <button type="button" class="toy-btn btn-gold btn-big" id="featuredG102PlayBtn" data-speak="立刻開始玩拍拍魔法烤雞王">${lvLabel2}</button>
          </div>
        `;
      }
      if (g101) {
        const sum = KidsStorage.getGameProgressSummary(g101.id, g101.totalLevels || 10);
        const lvLabel = sum.played
          ? `▶ 繼續第 ${sum.currentLevel} 關（${sum.percent}%）`
          : '▶ 立即體驗 3D 跑酷！';
        html += `
          <div class="featured-3d-banner" id="featured3dBannerBtn" data-speak="三點零旗艦 3D 遊戲！第一百零一號，霓虹城市 3D 跑酷王！高空俯衝、霓虹滑軌、飛簷走壁、加速光環與自動駕駛模式，點一下馬上玩！">
            <div class="featured-3d-left">
              <div style="font-size:44px; line-height:1;">⚡</div>
              <div>
                <span class="featured-3d-badge">🔥 旗艦 3D 經典・#101</span>
                <h2 class="featured-3d-title">${escapeHtml(g101.title)}（NEON SCRAMBLE 3D）</h2>
                <p class="featured-3d-desc">電影級霓虹雨夜 3D 都市・高空跳傘・霓虹滑軌 2x・飛簷走壁・自動駕駛＆拍照模式</p>
              </div>
            </div>
            <button type="button" class="toy-btn btn-gold btn-big" id="featured3dPlayBtn" data-speak="立刻開始玩霓虹城市 3D 跑酷王">${lvLabel}</button>
          </div>
        `;
      }
      html += '</div>';
      featured3dSection.innerHTML = html;

      if (g102) {
        const sum2 = KidsStorage.getGameProgressSummary(g102.id, g102.totalLevels || 10);
        const launch102 = () => openGame(g102.id, sum2.currentLevel || 1);
        const b2 = document.getElementById('featuredG102BannerBtn');
        const p2 = document.getElementById('featuredG102PlayBtn');
        if (b2) b2.onclick = launch102;
        if (p2) p2.onclick = (ev) => { ev.stopPropagation(); launch102(); };
      }
      if (g101) {
        const sum = KidsStorage.getGameProgressSummary(g101.id, g101.totalLevels || 10);
        const launch3D = () => openGame(g101.id, sum.currentLevel || 1);
        const bannerEl = document.getElementById('featured3dBannerBtn');
        const playEl = document.getElementById('featured3dPlayBtn');
        if (bannerEl) bannerEl.onclick = launch3D;
        if (playEl) {
          playEl.onclick = (ev) => {
            ev.stopPropagation();
            launch3D();
          };
        }
      }
    }

    function renderRecentStrip() {
      const recentIds = KidsStorage.getRecentIds();
      const validGames = recentIds.map(id => KidsGamesRegistry.getById(id)).filter(Boolean);
      if (!validGames.length) {
        recentSection.classList.add('hidden');
        return;
      }
      recentSection.classList.remove('hidden');
      recentStrip.innerHTML = '';
      validGames.forEach((g, idx) => {
        const sum = KidsStorage.getGameProgressSummary(g.id, g.totalLevels || 10);
        const chip = document.createElement('div');
        chip.className = 'recent-chip';
        chip.setAttribute('data-speak', `${idx === 0 ? '最新遊玩，' : ''}繼續玩${g.title}，目前在第 ${sum.currentLevel} 關，剩餘 ${sum.remainingLevels} 關，完成度百分之 ${sum.percent}`);
        chip.innerHTML = `
          <span class="recent-chip-icon">${safeDisplayIcon(g.icon)}</span>
          <div>
            <div class="recent-chip-title">${idx === 0 ? '🔥 ' : ''}${escapeHtml(g.title)}</div>
            <div class="recent-chip-lv">▶ 續玩第 ${sum.currentLevel}/${sum.totalLevels} 關・剩 ${sum.remainingLevels} 關 (${sum.percent}%)</div>
          </div>
        `;
        chip.onclick = () => openGame(g.id, sum.currentLevel);
        recentStrip.appendChild(chip);
      });
    }

    function matchesAgeFilter(game, ageId) {
      if (ageId === 'all') return true;
      if (ageId === 'fav') return KidsStorage.getGame(game.id).fav;
      const tags = Array.isArray(game.ages) ? game.ages : [game.ageGroup || '3-12'];
      if (tags.includes('all') || tags.includes('3-12')) return true;
      return tags.includes(ageId);
    }

    function renderGamesGrid() {
      const allGames = KidsGamesRegistry.getAll();
      const q = searchQuery.trim().toLowerCase();

      const filtered = allGames.filter(g => {
        if (selectedCat !== 'all' && g.category !== selectedCat) return false;
        if (!matchesAgeFilter(g, selectedAge)) return false;
        if (q) {
          const hay = `${g.num} ${g.title} ${g.subtitle || ''} ${g.rulesText || ''} ${g.sourceTag || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      // 自動將「玩過的遊戲」與「最新玩的遊戲」全部置頂排序！
      const recentOrder = KidsStorage.getRecentIds();
      const latestId = recentOrder[0] || null;
      filtered.sort((a, b) => {
        const sa = KidsStorage.getGameProgressSummary(a.id, a.totalLevels || 10);
        const sb = KidsStorage.getGameProgressSummary(b.id, b.totalLevels || 10);
        if (sa.played !== sb.played) return sa.played ? -1 : 1;
        if (sa.played && sb.played) {
          if (sb.lastPlayed !== sa.lastPlayed) return sb.lastPlayed - sa.lastPlayed;
          const ia = recentOrder.indexOf(a.id);
          const ib = recentOrder.indexOf(b.id);
          if (ia !== ib) return (ia === -1 ? 9999 : ia) - (ib === -1 ? 9999 : ib);
        }
        return Number(a.num || 0) - Number(b.num || 0);
      });

      gamesGridEl.innerHTML = '';
      if (!filtered.length) {
        gamesGridEl.innerHTML = `
          <div style="grid-column: 1 / -1; text-align:center; padding: 40px; background:#fff; border-radius:24px;">
            <div style="font-size:52px;">🔍</div>
            <h3 data-speak="找不到符合條件的遊戲，試試看點選全部遊戲喔！">找不到符合條件的遊戲，點上方「全部 ${allGames.length} 款」看看吧！</h3>
          </div>
        `;
        return;
      }

      filtered.forEach((g, idx) => {
        const sum = KidsStorage.getGameProgressSummary(g.id, g.totalLevels || 10);
        const isLatest = sum.played && g.id === latestId;
        const numStr = String(g.num || idx + 1).padStart(3, '0');
        const bgGrad = g.bannerGrad || BANNER_GRADIENTS[(Number(g.num || idx) - 1) % BANNER_GRADIENTS.length];
        const lvText = sum.played ? `▶ 繼續第 ${sum.currentLevel} 關` : '✨ 點擊開始玩';
        const speakCard = sum.played
          ? `${isLatest ? '最新遊玩，' : '已玩置頂，'}第 ${Number(g.num || idx + 1)} 號，${g.title}。目前玩到第 ${sum.currentLevel} 關，剩餘 ${sum.remainingLevels} 關，完成度百分之 ${sum.percent}，點一下繼續玩`
          : `第 ${Number(g.num || idx + 1)} 號，${g.title}。${g.rulesText || ''}。點一下馬上玩`;

        const bannerArt = window.KidsCardArt ? window.KidsCardArt.buildBannerSVG(g) : `<div style="font-size:56px;">${safeDisplayIcon(g.icon)}</div>`;
        const pinBadgeHtml = sum.played
          ? `<span class="card-pin-badge ${isLatest ? '' : 'pin-played'}">${isLatest ? '🔥 最新遊玩' : '📌 已玩置頂'}</span>`
          : '';
        const progressBarHtml = sum.played
          ? `
            <div class="card-progress-mini">
              <div class="card-progress-meta">
                <span>第 ${sum.currentLevel}/${sum.totalLevels} 關・剩 ${sum.remainingLevels} 關</span>
                <span>${sum.percent}%</span>
              </div>
              <div class="card-progress-bar"><div class="card-progress-fill" style="width:${sum.percent}%;"></div></div>
            </div>
          `
          : '';

        const card = document.createElement('div');
        card.className = 'game-card' + (isLatest ? ' is-latest-pinned' : (sum.played ? ' is-played-pinned' : ''));
        card.setAttribute('data-speak', speakCard);
        card.innerHTML = `
          <div class="card-banner" style="background: ${bgGrad};">
            <span class="card-num-badge">#${numStr}</span>
            ${pinBadgeHtml}
            <button type="button" class="card-fav-btn" title="加入最愛" data-speak="${sum.fav ? '取消最愛收藏' : '加入我的最愛收藏'}">${sum.fav ? '❤️' : '🤍'}</button>
            ${bannerArt}
          </div>
          <div class="card-body">
            <h3 class="card-title">${escapeHtml(g.title)}</h3>
            <div class="card-tags">
              <span class="mini-tag age-tag">${escapeHtml(g.ageLabel || '全齡適玩')}</span>
              <span class="mini-tag src-tag">${escapeHtml(g.sourceTag || '人氣精選')}</span>
            </div>
            ${progressBarHtml}
            <p class="card-desc">${escapeHtml(g.rulesText || '')}</p>
            <div class="card-footer">
              <span class="card-lv-pill ${sum.played ? 'has-progress' : ''}">${lvText}</span>
              <div style="display:flex; align-items:center; gap:6px;">
                ${sum.played ? `<button type="button" class="card-reset-btn" data-speak="重置${escapeHtml(g.title)}進度，從第一關重新玩過">🧹 重置</button>` : ''}
                <span class="card-stars">⭐ ${sum.stars}/${sum.maxStars}</span>
              </div>
            </div>
          </div>
        `;

        const favBtn = card.querySelector('.card-fav-btn');
        favBtn.onclick = (ev) => {
          ev.stopPropagation();
          const nowFav = KidsStorage.toggleFavorite(g.id);
          KidsAudio.playSFX(nowFav ? 'star' : 'click');
          renderGamesGrid();
        };

        const resetBtn = card.querySelector('.card-reset-btn');
        if (resetBtn) {
          resetBtn.onclick = (ev) => {
            ev.stopPropagation();
            KidsAudio.playSFX('click');
            confirmGameReset(g, false);
          };
        }

        card.onclick = () => {
          openGame(g.id, sum.currentLevel || 1);
        };

        gamesGridEl.appendChild(card);
      });
    }

    function openGame(gameId, targetLevel) {
      const def = KidsGamesRegistry.getById(gameId);
      if (!def) return;
      currentGameDef = def;
      KidsAudio.playSFX('click');

      document.body.classList.add('in-game-mode');
      lobbyView.classList.add('hidden');
      gameView.classList.remove('hidden');
      window.scrollTo(0, 0);

      document.getElementById('stageGameTitle').textContent = `${safeDisplayIcon(def.icon)} ${def.title}`;
      const st = KidsStorage.getGame(gameId);
      const lv = targetLevel || st.currentLevel || 1;

      // 啟動遊玩時間點與時數自動心跳紀錄
      KidsStorage.startPlaySession(def.id, def.title);
      clearInterval(playTimerInterval);
      playTimerInterval = setInterval(() => {
        KidsStorage.heartbeatPlaySession();
      }, 5000);

      currentController = KidsEngine.launch(def, lv, mountElements);
      syncTopSettingsUI();
      window.location.hash = `game=${encodeURIComponent(gameId)}`;
    }

    function backToLobby() {
      clearInterval(playTimerInterval);
      playTimerInterval = null;
      KidsStorage.endPlaySession();

      KidsEngine.stop();
      currentGameDef = null;
      currentController = null;
      document.body.classList.remove('in-game-mode');
      gameView.classList.add('hidden');
      lobbyView.classList.remove('hidden');
      if (window.location.hash) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      refreshAllLobbyUI();
      KidsTTS.speak('回到遊戲大廳囉，剛剛玩的遊戲已經幫你置頂存好關卡了！');
    }

    // 關閉分頁或切到背景時立刻結算遊玩時間
    window.addEventListener('beforeunload', () => KidsStorage.endPlaySession());
    window.addEventListener('pagehide', () => KidsStorage.endPlaySession());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) KidsStorage.heartbeatPlaySession();
    });

    document.getElementById('backLobbyBtn').onclick = () => {
      KidsAudio.playSFX('click');
      backToLobby();
    };
    document.getElementById('stageReplayBtn').onclick = () => {
      KidsAudio.playSFX('click');
      if (currentController) currentController.replay();
    };
    const stageResetBtn = document.getElementById('stageResetGameBtn');
    if (stageResetBtn) {
      stageResetBtn.onclick = () => {
        if (!currentGameDef) return;
        KidsAudio.playSFX('click');
        confirmGameReset(currentGameDef, true);
      };
    }
    document.getElementById('promptBanner').onclick = () => {
      KidsAudio.playSFX('pop');
      if (currentController) {
        KidsTTS.speak(currentController.getCurrentPrompt(), { force: true, priority: 'high' });
      }
    };
    document.getElementById('stageLevelBtn').onclick = () => {
      if (!currentGameDef) return;
      KidsAudio.playSFX('click');
      openLevelSelector(currentGameDef);
    };
    document.getElementById('brandHomeBox').onclick = () => {
      if (!lobbyView.classList.contains('hidden')) {
        const p = KidsStorage.getCurrentPlayer();
        KidsTTS.speak(`歡迎${p.name}來到歡樂百款兒童遊戲島！點選任何國字、按鈕或遊戲都會唸給你聽喔！`);
      } else {
        backToLobby();
      }
    };

    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value || '';
      renderGamesGrid();
    });

    randomBtn.onclick = () => {
      const all = KidsGamesRegistry.getAll();
      if (!all.length) return;
      const pick = all[Math.floor(Math.random() * all.length)];
      KidsAudio.playSFX('magic');
      const st = KidsStorage.getGame(pick.id);
      openGame(pick.id, st.currentLevel || 1);
    };

    // ==================== 單款遊戲「隨時重置重玩」確認彈窗 ====================
    function confirmGameReset(gameDef, isInsideStage) {
      const dialogWrap = document.getElementById('globalDialogWrap');
      const player = KidsStorage.getCurrentPlayer();
      const sum = KidsStorage.getGameProgressSummary(gameDef.id, gameDef.totalLevels || 10);

      dialogWrap.classList.remove('hidden');
      dialogWrap.innerHTML = `
        <div class="global-dialog" style="max-width:480px; text-align:center;">
          <h2 style="margin:0 0 8px;" data-speak="確定要重置${escapeHtml(gameDef.title)}嗎？">🧹 重置「${escapeHtml(gameDef.title)}」</h2>
          <p style="font-weight:800; color:#475569; line-height:1.6;">
            玩家 <strong>${escapeHtml(player.name)}</strong> 目前玩到 <strong>第 ${sum.currentLevel} 關</strong>（已破 ${sum.completedLevels} 關・⭐ ${sum.stars} 顆星）。<br>
            按下確定後，這款遊戲會<strong>重置回到第 1 關重新玩過</strong>（不會影響其他遊戲和每日遊玩時數紀錄）！
          </p>
          <div style="display:flex; justify-content:center; flex-wrap:wrap; gap:10px; margin-top:18px;">
            <button type="button" class="toy-btn btn-secondary" id="cancelResetOneBtn" data-speak="先不要重置，取消返回">✖ 取消</button>
            <button type="button" class="toy-btn btn-reset-sm btn-big" id="confirmResetOneBtn" data-speak="確定重置這款遊戲，回到第一關重新開始">🧹 確定重置並從第 1 關開始</button>
          </div>
        </div>
      `;
      KidsTTS.speak(`確定要重置${gameDef.title}，回到第一關重新玩過嗎？`, { force: true });

      dialogWrap.querySelector('#cancelResetOneBtn').onclick = () => {
        KidsAudio.playSFX('click');
        dialogWrap.classList.add('hidden');
      };
      dialogWrap.querySelector('#confirmResetOneBtn').onclick = () => {
        KidsStorage.resetGameProgress(gameDef.id);
        KidsAudio.playSFX('magic');
        dialogWrap.classList.add('hidden');
        KidsTTS.speak(`${gameDef.title}已經重置回第一關囉，重新挑戰加油！`, { force: true });
        if (isInsideStage && currentController) {
          currentController.switchLevel(1);
        } else {
          refreshAllLobbyUI();
        }
      };
    }

    // ==================== 多玩家切換、更換大頭貼與自由建立玩家名稱視窗 ====================
    let pendingNewPlayerAvatar = '';

    function openPlayerDialog() {
      const dialogWrap = document.getElementById('globalDialogWrap');
      const players = KidsStorage.getAllPlayers();

      const listHtml = players.map(p => `
        <div class="player-option-row ${p.isCurrent ? 'active' : ''}" data-speak="玩家${escapeHtml(p.name)}，已玩過 ${p.playedCount} 款遊戲">
          <div class="player-row-left">
            <div class="player-row-avatar chg-avatar-btn" data-pid="${escapeHtml(p.id)}" title="點我更換大頭貼" data-speak="幫${escapeHtml(p.name)}更換大頭貼圖片">
              ${p.avatar ? `<img src="${escapeHtml(p.avatar)}" alt="${escapeHtml(p.name)}" />` : (p.isDefault ? '👧' : '🧒')}
            </div>
            <div>
              <strong style="font-size:17px;">${escapeHtml(p.name)}</strong>
              ${p.isDefault ? '<span class="pd-tag-played" style="margin-left:6px;">預設玩家</span>' : (p.isBuiltin ? '<span class="pd-tag-played" style="margin-left:6px;">固定玩家</span>' : '')}
              <div style="font-size:14px; font-weight:700; color:#64748b;">已玩 ${p.playedCount} 款遊戲</div>
            </div>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; justify-content:flex-end;">
            <button type="button" class="mini-action-btn chg-avatar-btn" style="background:#fce7f3; color:#be185d; border-color:#fbcfe8;"
              data-pid="${escapeHtml(p.id)}" data-speak="幫${escapeHtml(p.name)}從相簿更換大頭貼圖片">📷 換照片</button>
            ${p.hasCustomAvatar
              ? `<button type="button" class="mini-action-btn rst-avatar-btn" style="background:#f1f5f9; color:#475569; border-color:#cbd5e1;"
                  data-pid="${escapeHtml(p.id)}" data-pname="${escapeHtml(p.name)}" data-speak="還原${escapeHtml(p.name)}的預設大頭貼">↩️ 還原</button>`
              : ''
            }
            ${p.isCurrent
              ? '<span class="toy-btn btn-green" style="pointer-events:none; min-height:34px; padding:4px 12px;">✅ 使用中</span>'
              : `<button type="button" class="toy-btn btn-secondary sw-player-btn" data-pid="${escapeHtml(p.id)}" data-speak="切換為玩家${escapeHtml(p.name)}">切換</button>`
            }
            ${!p.isDefault && !p.isBuiltin
              ? `<button type="button" class="mini-action-btn btn-reset del-player-btn" data-pid="${escapeHtml(p.id)}" data-pname="${escapeHtml(p.name)}" data-speak="刪除玩家${escapeHtml(p.name)}">🗑️</button>`
              : ''
            }
          </div>
        </div>
      `).join('');

      dialogWrap.classList.remove('hidden');
      dialogWrap.innerHTML = `
        <div class="global-dialog" style="max-width:600px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h2 style="margin:0;" data-speak="切換玩家與更換大頭貼圖片">👤 玩家切換 ＆ 更換大頭貼</h2>
            <button type="button" class="toy-btn btn-pink" id="closePlayerDlgBtn" data-speak="關閉視窗">✖ 關閉</button>
          </div>
          <p style="font-weight:700; color:#475569; margin:8px 0 4px;">
            沒特別選擇時，預設自動以 <strong>「小樂」</strong> 與專屬大頭貼遊玩與紀錄！點 <strong>「📷 換照片」</strong> 可從電腦或 iPad 相簿自由更換每位玩家的大頭貼。
          </p>
          <div class="player-list">${listHtml}</div>
          <div style="margin-top:14px; padding-top:12px; border-top:2px dashed #e2e8f0;">
            <label for="newPlayerNameInput" style="font-weight:900; color:#334155;">➕ 自己創造新玩家（可順便挑大頭貼）：</label>
            <div class="player-create-row" style="align-items:center;">
              <button type="button" class="new-player-avatar-preview" id="pickNewPlayerAvatarBtn" title="選擇新玩家大頭貼"
                data-speak="幫新玩家挑選一張大頭貼圖片">
                ${pendingNewPlayerAvatar ? `<img src="${escapeHtml(pendingNewPlayerAvatar)}" alt="預覽" />` : '📷'}
              </button>
              <input type="text" id="newPlayerNameInput" class="player-name-input" maxlength="20" placeholder="請輸入玩家名稱（例如：弟弟、爸爸…）" data-speak="在這裡輸入新的玩家名字" />
              <button type="button" class="toy-btn btn-player" id="createPlayerBtn" data-speak="建立並切換成這位新玩家">✨ 建立並遊玩</button>
            </div>
          </div>
        </div>
      `;

      dialogWrap.querySelector('#closePlayerDlgBtn').onclick = () => {
        pendingNewPlayerAvatar = '';
        KidsAudio.playSFX('click');
        dialogWrap.classList.add('hidden');
      };

      dialogWrap.querySelectorAll('.chg-avatar-btn').forEach(btn => {
        btn.onclick = () => {
          const pid = btn.getAttribute('data-pid');
          KidsAudio.playSFX('click');
          pickAvatarForPlayer(pid, true);
        };
      });

      dialogWrap.querySelectorAll('.rst-avatar-btn').forEach(btn => {
        btn.onclick = () => {
          const pid = btn.getAttribute('data-pid');
          const pname = btn.getAttribute('data-pname');
          KidsStorage.resetPlayerAvatar(pid);
          KidsAudio.playSFX('click');
          KidsTTS.speak(`已幫${pname}還原預設大頭貼囉！`, { force: true });
          refreshAllLobbyUI();
          openPlayerDialog();
        };
      });

      dialogWrap.querySelectorAll('.sw-player-btn').forEach(btn => {
        btn.onclick = () => {
          pendingNewPlayerAvatar = '';
          const pid = btn.getAttribute('data-pid');
          const cur = KidsStorage.switchPlayer(pid);
          KidsAudio.playSFX('magic');
          dialogWrap.classList.add('hidden');
          refreshAllLobbyUI();
          KidsTTS.speak(`已切換為玩家${cur.name}，歡迎回來繼續闖關！`, { force: true });
        };
      });

      dialogWrap.querySelectorAll('.del-player-btn').forEach(btn => {
        btn.onclick = () => {
          const pid = btn.getAttribute('data-pid');
          const pname = btn.getAttribute('data-pname');
          KidsStorage.deletePlayer(pid);
          KidsAudio.playSFX('click');
          KidsTTS.speak(`已刪除玩家${pname}`, { force: true });
          openPlayerDialog();
          refreshAllLobbyUI();
        };
      });

      dialogWrap.querySelector('#pickNewPlayerAvatarBtn').onclick = () => {
        KidsAudio.playSFX('click');
        pendingAvatarHandler = (dataUrl) => {
          pendingNewPlayerAvatar = dataUrl || '';
          KidsAudio.playSFX('star');
          const prevEl = dialogWrap.querySelector('#pickNewPlayerAvatarBtn');
          if (prevEl && pendingNewPlayerAvatar) {
            prevEl.innerHTML = `<img src="${escapeHtml(pendingNewPlayerAvatar)}" alt="預覽" />`;
          }
          KidsTTS.speak('新玩家大頭貼選好囉！輸入名字就能開始玩！', { force: true });
        };
        avatarInputEl.click();
      };

      const doCreate = () => {
        const inp = dialogWrap.querySelector('#newPlayerNameInput');
        const val = (inp && inp.value || '').trim();
        if (!val) {
          KidsTTS.speak('請先輸入玩家名字喔！', { force: true });
          if (inp) inp.focus();
          return;
        }
        const cur = KidsStorage.createPlayer(val, pendingNewPlayerAvatar);
        pendingNewPlayerAvatar = '';
        KidsAudio.playSFX('win');
        dialogWrap.classList.add('hidden');
        refreshAllLobbyUI();
        KidsTTS.speak(`歡迎新玩家${cur.name}！系統已經幫你建立專屬紀錄囉！`, { force: true });
      };

      dialogWrap.querySelector('#createPlayerBtn').onclick = doCreate;
      dialogWrap.querySelector('#newPlayerNameInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') doCreate();
      });
    }

    function openLevelSelector(gameDef) {
      const dialogWrap = document.getElementById('globalDialogWrap');
      const st = KidsStorage.getGame(gameDef.id);
      const sum = KidsStorage.getGameProgressSummary(gameDef.id, gameDef.totalLevels || 10);
      const settings = KidsStorage.getSettings();
      const total = gameDef.totalLevels || 10;

      let tilesHtml = '';
      for (let i = 1; i <= total; i++) {
        const unlocked = settings.freeUnlock || i <= (st.unlockedLevel || 1);
        const stars = st.stars[String(i)] || 0;
        const starStr = stars > 0 ? '⭐'.repeat(stars) : (unlocked ? '☆ ☆ ☆' : '🔒');
        const isCur = i === st.currentLevel;
        tilesHtml += `
          <button type="button" class="lv-tile ${isCur ? 'current' : ''}" data-lv="${i}" ${unlocked ? '' : 'disabled'}
            data-speak="${unlocked ? `第 ${i} 關，獲得 ${stars} 顆星` : `第 ${i} 關還沒解鎖喔`}">
            <div class="lv-num">第 ${i} 關</div>
            <div class="lv-stars">${starStr}</div>
          </button>
        `;
      }

      dialogWrap.classList.remove('hidden');
      dialogWrap.innerHTML = `
        <div class="global-dialog">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <h2 style="margin:0;" data-speak="選擇關卡">${safeDisplayIcon(gameDef.icon)} ${escapeHtml(gameDef.title)} — 選擇關卡</h2>
            <button type="button" class="toy-btn btn-pink" id="closeLvDialogBtn" data-speak="關閉選單">✖ 關閉</button>
          </div>
          <p style="margin:8px 0 4px; color:#475569; font-weight:700;">
            目前進度：<strong>第 ${sum.currentLevel}/${total} 關</strong>・已破 ${sum.completedLevels} 關・剩餘 ${sum.remainingLevels} 關（<strong>${sum.percent}%</strong>）。過關自動記憶，隨時可點下方按鈕重置重玩！
          </p>
          <div class="levels-grid">${tilesHtml}</div>
          <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-top:12px;">
            <button type="button" class="toy-btn ${settings.freeUnlock ? 'btn-gold' : 'btn-purple'}" id="toggleFreeUnlockBtn"
              data-speak="${settings.freeUnlock ? '目前已開啟全部關卡自由選' : '點這裡可以解鎖全部關卡自由挑選'}">
              ${settings.freeUnlock ? '🔓 已開啟全部關卡自由選' : '🔑 點此一鍵開啟全部關卡'}
            </button>
            <button type="button" class="toy-btn btn-reset-sm" id="lvDlgResetGameBtn"
              data-speak="重置這款遊戲的進度，回到第一關重新玩過">🧹 重置這款遊戲（回第 1 關）</button>
          </div>
        </div>
      `;

      dialogWrap.querySelector('#closeLvDialogBtn').onclick = () => {
        dialogWrap.classList.add('hidden');
      };
      dialogWrap.querySelector('#toggleFreeUnlockBtn').onclick = () => {
        KidsStorage.updateSettings({ freeUnlock: !settings.freeUnlock });
        KidsAudio.playSFX('magic');
        openLevelSelector(gameDef);
      };
      dialogWrap.querySelector('#lvDlgResetGameBtn').onclick = () => {
        KidsAudio.playSFX('click');
        confirmGameReset(gameDef, true);
      };
      dialogWrap.querySelectorAll('.lv-tile').forEach(btn => {
        btn.onclick = () => {
          const lv = Number(btn.getAttribute('data-lv'));
          KidsStorage.setCurrentLevel(gameDef.id, lv);
          dialogWrap.classList.add('hidden');
          KidsAudio.playSFX('click');
          if (currentController) currentController.switchLevel(lv);
        };
      });
    }

    function openBackupDialog() {
      const dialogWrap = document.getElementById('globalDialogWrap');
      const player = KidsStorage.getCurrentPlayer();
      dialogWrap.classList.remove('hidden');
      dialogWrap.innerHTML = `
        <div class="global-dialog">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h2 style="margin:0;" data-speak="遊戲關卡記憶與備份中心">💾 遊戲關卡記憶與備份</h2>
            <button type="button" class="toy-btn btn-pink" id="closeBkBtn" data-speak="關閉視窗">✖ 關閉</button>
          </div>
          <p style="font-weight:700; color:#334155; line-height:1.5;">
            本樂園<strong>完全免註冊、免建帳號</strong>！所有玩家（含預設玩家<strong>小樂</strong>）的關卡、星星與每日遊玩時間點都會自動保存在這台電腦／iPad 裡。<br>
            如果要換裝置玩，可以點「下載進度備份檔」帶過去匯入喔！
          </p>
          <div style="display:flex; flex-wrap:wrap; gap:10px; margin:16px 0;">
            <button type="button" class="toy-btn btn-green" id="dlBackupBtn" data-speak="下載所有玩家與關卡進度備份檔案">📥 下載進度備份檔 (.json)</button>
            <label class="toy-btn btn-secondary" style="cursor:pointer;" data-speak="讀取進度備份檔案">
              📤 匯入進度備份檔
              <input type="file" id="ulBackupInput" accept=".json,application/json" style="display:none;">
            </label>
            <button type="button" class="toy-btn btn-off" id="resetPlayerSaveBtn" data-speak="重置目前玩家${escapeHtml(player.name)}的所有紀錄">🧹 清空「${escapeHtml(player.name)}」紀錄</button>
          </div>
          <p id="bkStatusMsg" style="font-weight:900; color:#059669;"></p>
        </div>
      `;

      dialogWrap.querySelector('#closeBkBtn').onclick = () => dialogWrap.classList.add('hidden');
      dialogWrap.querySelector('#dlBackupBtn').onclick = () => {
        const blob = new Blob([KidsStorage.exportJSON()], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `兒童百款遊戲進度備份_${player.name}_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        KidsAudio.playSFX('star');
        dialogWrap.querySelector('#bkStatusMsg').textContent = '✅ 已下載完整進度與每日遊玩時間備份檔！';
      };
      dialogWrap.querySelector('#ulBackupInput').onchange = (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            KidsStorage.importJSON(String(reader.result));
            KidsAudio.playSFX('win');
            refreshAllLobbyUI();
            dialogWrap.querySelector('#bkStatusMsg').textContent = '🎉 進度還原成功！';
          } catch (_) {
            dialogWrap.querySelector('#bkStatusMsg').textContent = '⚠️ 檔案格式不正確喔！';
          }
        };
        reader.readAsText(file);
      };
      dialogWrap.querySelector('#resetPlayerSaveBtn').onclick = () => {
        if (window.confirm(`確定要清空玩家「${player.name}」的全部遊戲關卡與時間紀錄嗎？`)) {
          KidsStorage.resetCurrentPlayerProgress();
          refreshAllLobbyUI();
          dialogWrap.querySelector('#bkStatusMsg').textContent = `已清空玩家「${player.name}」的紀錄。`;
        }
      };
    }

    const globalDialogWrap = document.getElementById('globalDialogWrap');
    if (globalDialogWrap) {
      globalDialogWrap.addEventListener('click', (ev) => {
        if (ev.target === globalDialogWrap) {
          KidsAudio.playSFX('click');
          globalDialogWrap.classList.add('hidden');
        }
      });
    }
    window.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && globalDialogWrap && !globalDialogWrap.classList.contains('hidden')) {
        globalDialogWrap.classList.add('hidden');
      }
    });

    window.addEventListener('kids-storage-updated', () => {
      syncTopSettingsUI();
      if (!lobbyView.classList.contains('hidden')) {
        renderPlayerDashboard();
        renderMascotAndQuests();
      }
    });
    window.addEventListener('kids-storage-restored', refreshAllLobbyUI);
    window.addEventListener('kids-player-changed', refreshAllLobbyUI);
    window.addEventListener('kids-shared-players-merged', refreshAllLobbyUI);

    renderFilterTabs();
    refreshAllLobbyUI();

    const m = (window.location.hash || '').match(/game=([^&]+)/);
    if (m && m[1]) {
      const gid = decodeURIComponent(m[1]);
      if (KidsGamesRegistry.getById(gid)) {
        const st = KidsStorage.getGame(gid);
        openGame(gid, st.currentLevel || 1);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})();
