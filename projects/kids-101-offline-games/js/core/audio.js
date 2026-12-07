/**
 * 歡樂百款兒童離線遊戲島 — GTA 6 電影級混音與 13 台兒童交響＆Flow 律動電台引擎 (audio.js)
 * 100% 純離線 Web Audio API，零外部檔案依賴，全臺灣正體中文：
 * 1. 電影級混音母帶鏈：StereoPannerNode 立體聲定位 ＋ 演算法離線立體聲殘響 Reverb Bus ＋ 暖聲低頻增益 ＋ 柔和高切濾波 ＋ 雙段壓縮限幅保護
 * 2. 網頁隱藏／關閉（visibilitychange / pagehide / beforeunload）毫秒級柔順靜音切斷與自動恢復，絕無爆音
 * 3. GTA 風格 13 台兒童交響＆霓虹電台（Radio Stations）：8～16 小節起承轉合編曲、含專屬 Google Flow 風格動態 DJ 電台與自訂 MP3 匯入槽
 * 4. 動態分軌系統（Adaptive Stems）：KidsAudio.setIntensity(0~1) 與連擊自動平滑喚醒高潮打擊樂／立體聲琶音層
 * 5. 次世代 3A 擬音（Foley）多層互動音效：自然微失諧防呆板 ＋ 2.2 秒連擊五聲音階 ＋ 溫柔護耳設計
 * 6. 電影級語音音訊閃避（Frequency-Aware Audio Ducking）：與 tts.js 精準銜接，語音退讓與回升如配樂般自然
 */
(function () {
  let ctx = null;
  let masterGain = null;
  let pageVisibilityGain = null;
  let warmLowShelf = null;
  let masterFilter = null;
  let compressor = null;
  let peakLimiter = null;

  // BGM 與 SFX 獨立匯流排（BGM 含動態閃避與動態亮度濾波）
  let bgmGain = null;
  let bgmDuckGain = null;
  let bgmToneFilter = null;
  let bgmSwitchGain = null;
  let sfxGain = null;

  // 雙軌獨立 Post-Fader 演算法立體聲殘響匯流排（BGM 與 SFX 完全隔離，共用同一份離線 IR）
  let bgmReverbSendBus = null;
  let bgmReverbConvolver = null;
  let bgmReverbWarmFilter = null;
  let bgmReverbReturnGain = null;
  let sfxReverbSendBus = null;
  let sfxReverbConvolver = null;
  let sfxReverbWarmFilter = null;
  let sfxReverbReturnGain = null;

  // 動態分軌增益節點（Adaptive Stems，殘響於 Post-Fader 端發送，保證零漏音）
  let stemArpGain = null;
  let stemArpReverbSend = null;
  let stemEnergyPercGain = null;
  let stemPercReverbSend = null;

  let noiseBuffer = null;

  // 播放與排程狀態
  let isPlayingBGM = false;
  let wasPlayingBeforeHide = false;
  let isPageHidden = false;
  let currentTrackIndex = 0;
  let stepIndex = 0;
  let schedulerTimer = null;
  let nextNoteTime = 0;

  // 動態強度狀態（Adaptive Stems）
  let manualIntensity = 0.22;
  let comboBoostIntensity = 0;
  let currentIntensity = 0.22;
  let lastComboBoostDecayTs = Date.now();

  // Google Flow 風格專屬電台（index 12）即時 DJ 氛圍與自訂真實音軌狀態
  const FLOW_TRACK_INDEX = 12;
  const FLOW_MOODS = {
    sunny: { id: 'sunny', label: '☀️ 陽光廚房', bpm: 122, leadStyle: 'flow_sunny', cutoff: 6800 },
    lofi:  { id: 'lofi',  label: '🧈 奶油 Lo-Fi', bpm: 102, leadStyle: 'rhodes', cutoff: 2900 },
    party: { id: 'party', label: '🔥 爆擊派對', bpm: 138, leadStyle: 'flow_party', cutoff: 7900 },
    dream: { id: 'dream', label: '✨ 夢幻星光', bpm: 112, leadStyle: 'celesta', cutoff: 5800 }
  };
  let flowMood = 'sunny';
  let customFlowAudioEl = null;
  let customFlowSourceNode = null;
  let customFlowGainNode = null;
  let customFlowUrl = '';
  let customFlowName = '';
  const FLOW_IDB_NAME = 'Kids100FlowMusicDB';
  const FLOW_IDB_STORE = 'tracks';

  function openFlowDB(cb) {
    if (typeof window === 'undefined' || !window.indexedDB) { cb(null); return; }
    try {
      const req = window.indexedDB.open(FLOW_IDB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(FLOW_IDB_STORE)) db.createObjectStore(FLOW_IDB_STORE);
      };
      req.onsuccess = (e) => cb(e.target.result);
      req.onerror = () => cb(null);
    } catch (_) { cb(null); }
  }

  function isUsingCustomFlow() {
    return Boolean(customFlowAudioEl && customFlowUrl && (currentTrackIndex % TRACKS.length) === FLOW_TRACK_INDEX);
  }

  function syncCustomFlowPlayback() {
    if (!customFlowAudioEl) return;
    const settings = window.KidsStorage ? window.KidsStorage.getSettings() : { musicOn: true };
    const shouldPlay = isPlayingBGM && !isPageHidden && settings.musicOn !== false && isUsingCustomFlow();
    if (shouldPlay) {
      if (ctx && !customFlowSourceNode && typeof ctx.createMediaElementSource === 'function') {
        try {
          customFlowSourceNode = ctx.createMediaElementSource(customFlowAudioEl);
          customFlowGainNode = ctx.createGain();
          customFlowGainNode.gain.value = 1.65;
          customFlowSourceNode.connect(customFlowGainNode);
          customFlowGainNode.connect(bgmGain);
        } catch (_) {}
      }
      if (customFlowAudioEl.paused) {
        try { customFlowAudioEl.play().catch(() => {}); } catch (_) {}
      }
    } else if (!customFlowAudioEl.paused) {
      try { customFlowAudioEl.pause(); } catch (_) {}
    }
  }

  function restoreSavedCustomFlow() {
    openFlowDB((db) => {
      if (!db) return;
      try {
        const tx = db.transaction(FLOW_IDB_STORE, 'readonly');
        const req = tx.objectStore(FLOW_IDB_STORE).get('flow_kitchen');
        req.onsuccess = () => {
          const rec = req.result;
          if (rec && rec.blob) {
            if (customFlowUrl) { try { URL.revokeObjectURL(customFlowUrl); } catch (_) {} }
            customFlowUrl = URL.createObjectURL(rec.blob);
            customFlowName = rec.name || 'Google Flow Music 自訂音軌';
            if (!customFlowAudioEl && typeof Audio !== 'undefined') {
              customFlowAudioEl = new Audio();
              customFlowAudioEl.loop = true;
              customFlowAudioEl.preload = 'auto';
            }
            if (customFlowAudioEl) {
              customFlowAudioEl.src = customFlowUrl;
              syncCustomFlowPlayback();
            }
          }
        };
      } catch (_) {}
    });
  }
  if (typeof window !== 'undefined') restoreSavedCustomFlow();

  // 音訊閃避狀態（支援狀態式精準銜接 + 計時式保底相容）
  const activeDuckTokens = new Set();
  let duckTimer = null;
  let duckReleaseTimer = null;
  let isDucked = false;

  // 連擊五聲音階狀態（2.2 秒連擊遞增，多巴胺回饋滿分）
  const PENTA_RATIOS = [1.0, 1.1225, 1.2599, 1.4983, 1.6818, 2.0, 2.2449, 2.5198];
  let comboCount = 0;
  let lastComboTs = 0;
  let lastSfxTime = 0;

  // 基礎音量常數
  const BGM_BASE_GAIN = 0.30;
  const SFX_BASE_GAIN = 0.72;
  const DUCK_TARGET_MULTIPLIER = 0.30; // 說話時背景音樂柔順退讓至 30%（約 -10.5 dB）

  // 和弦音程表（精準半音偏移，徹底杜絕走音）
  const CHORD_INTERVALS = {
    maj: [0, 4, 7],
    min: [0, 3, 7],
    maj7: [0, 4, 7, 11],
    min7: [0, 3, 7, 10],
    dom7: [0, 4, 7, 10],
    sus4: [0, 5, 7],
    add9: [0, 4, 7, 14],
    maj9: [0, 4, 7, 11, 14],
    min9: [0, 3, 7, 10, 14]
  };

  function mtof(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  // 極微小自然隨機音高偏移（避免連點呆板像機器人）
  function organicDetune(maxCents) {
    return (Math.random() * 2 - 1) * (maxCents || 14);
  }

  function organicFreqMul(maxRatio) {
    const r = maxRatio || 0.012;
    return 1 + (Math.random() * 2 - 1) * r;
  }

  // ==================== GTA 風格 13 台兒童交響＆霓虹＆Flow 電台 ====================
  // 嚴格保留 index 0~11 與既有 101 款遊戲 bgmTrack 的完美對應（index 10 專屬 #101 霓虹 3D 跑酷王），
  // 並新增 index 12「Flow 魔法廚房（Google Flow 風格律動）」，128 步（16 小節）主歌／導歌／副歌／橋段完整編曲，專屬 #102 拍拍魔法烤雞王！
  const TRACKS = [
    {
      // 0: 陽光遊樂園（皮克斯木琴交響）— C 大調 128 BPM
      freq: 'FM 88.1',
      name: '陽光皮克斯遊樂園（木琴交響曲）',
      genre: '皮克斯木琴交響',
      tempo: 128,
      bpm: 128,
      style: 'marimba',
      drum: 'pop',
      padStyle: 'warm',
      melody: [
        72, 76, 79, 76, 81, 79, 76, 72,
        74, 77, 81, 77, 79, 76, 74, 0,
        72, 76, 79, 84, 81, 79, 76, 72,
        74, 79, 76, 74, 72, 0, 79, 0,
        84, 83, 81, 79, 76, 79, 81, 0,
        77, 79, 81, 84, 83, 79, 76, 0,
        81, 84, 86, 84, 81, 79, 76, 72,
        74, 77, 79, 83, 84, 0, 79, 0
      ],
      bass: [
        48, 55, 57, 52, 53, 48, 50, 55,
        48, 55, 57, 53, 50, 55, 48, 55,
        48, 52, 57, 52, 53, 48, 55, 50,
        53, 57, 50, 55, 48, 55, 48, 55
      ],
      chords: [
        [48, 'maj'], [55, 'maj'], [57, 'min'], [52, 'min'],
        [53, 'maj'], [48, 'maj'], [50, 'min'], [55, 'maj'],
        [48, 'add9'], [52, 'min'], [57, 'min'], [53, 'maj'],
        [53, 'maj'], [50, 'min'], [55, 'maj'], [48, 'maj']
      ]
    },
    {
      // 1: 森林八音盒小屋（烏克麗麗與音樂盒）— G 大調 118 BPM
      freq: 'FM 90.3',
      name: '森林八音盒小屋（烏克麗麗漫步）',
      genre: '森林民謠八音盒',
      tempo: 118,
      bpm: 118,
      style: 'ukulele',
      drum: 'wood',
      padStyle: 'celesta',
      melody: [
        79, 83, 79, 74, 76, 79, 76, 0,
        74, 76, 79, 81, 83, 81, 79, 0,
        86, 83, 81, 79, 76, 79, 81, 79,
        76, 74, 76, 79, 74, 0, 79, 0,
        83, 86, 83, 81, 79, 76, 74, 0,
        72, 74, 76, 79, 81, 79, 74, 0,
        79, 81, 83, 86, 88, 86, 83, 79,
        81, 79, 76, 74, 79, 0, 83, 0
      ],
      bass: [
        55, 50, 52, 47, 48, 55, 45, 50,
        55, 50, 52, 48, 45, 50, 55, 50,
        52, 47, 48, 55, 48, 45, 50, 50,
        55, 52, 48, 55, 45, 50, 55, 55
      ],
      chords: [
        [55, 'maj'], [50, 'maj'], [52, 'min'], [48, 'maj'],
        [55, 'maj'], [52, 'min'], [45, 'min'], [50, 'maj'],
        [52, 'min'], [47, 'min'], [48, 'maj'], [50, 'maj'],
        [55, 'maj'], [48, 'maj'], [50, 'maj'], [55, 'maj']
      ]
    },
    {
      // 2: 糖果雲朵水晶盒（溫暖 Rhodes 電鋼琴＋水晶鈴）— F 大調 112 BPM
      freq: 'FM 92.5',
      name: '糖果雲朵水晶盒（夢幻電鋼琴）',
      genre: '夢幻電鋼琴水晶鈴',
      tempo: 112,
      bpm: 112,
      style: 'rhodes',
      drum: 'soft',
      padStyle: 'celesta',
      melody: [
        77, 81, 84, 81, 82, 84, 81, 0,
        79, 82, 81, 77, 76, 79, 77, 0,
        81, 84, 86, 84, 82, 81, 79, 77,
        76, 79, 81, 84, 81, 0, 77, 0,
        84, 86, 88, 84, 86, 82, 81, 0,
        79, 81, 82, 84, 81, 79, 77, 0,
        82, 84, 86, 84, 81, 79, 77, 76,
        77, 79, 81, 84, 77, 0, 81, 0
      ],
      bass: [
        53, 50, 46, 48, 45, 50, 55, 48,
        53, 50, 46, 53, 55, 48, 53, 48,
        53, 45, 46, 50, 55, 48, 53, 50,
        46, 53, 55, 48, 53, 48, 53, 53
      ],
      chords: [
        [53, 'maj7'], [50, 'min7'], [46, 'maj7'], [48, 'maj'],
        [45, 'min7'], [50, 'min7'], [55, 'min7'], [48, 'maj'],
        [53, 'maj7'], [46, 'maj7'], [55, 'min7'], [48, 'maj'],
        [46, 'maj7'], [50, 'min7'], [48, 'sus4'], [53, 'maj7']
      ]
    },
    {
      // 3: 星之卡比大冒險（任天堂晶片派對）— C 大調 140 BPM
      freq: 'FM 94.7',
      name: '星之卡比大冒險（電玩派對曲）',
      genre: '任天堂晶片派對',
      tempo: 140,
      bpm: 140,
      style: 'chiptune',
      drum: 'arcade',
      padStyle: 'bright',
      melody: [
        76, 76, 0, 76, 0, 72, 76, 0,
        79, 0, 84, 0, 79, 0, 76, 0,
        72, 0, 76, 79, 81, 79, 76, 72,
        74, 77, 79, 83, 84, 79, 84, 0,
        81, 81, 84, 81, 79, 76, 79, 0,
        77, 79, 81, 83, 84, 81, 79, 0,
        84, 0, 83, 81, 79, 76, 79, 84,
        86, 84, 83, 79, 84, 0, 79, 0
      ],
      bass: [
        48, 55, 57, 52, 53, 48, 50, 55,
        48, 52, 57, 53, 50, 55, 48, 55,
        53, 55, 52, 57, 50, 55, 48, 52,
        53, 48, 50, 55, 48, 55, 48, 55
      ],
      chords: [
        [48, 'maj'], [55, 'maj'], [57, 'min'], [53, 'maj'],
        [48, 'maj'], [53, 'maj'], [50, 'min'], [55, 'maj'],
        [53, 'maj'], [55, 'maj'], [52, 'min'], [57, 'min'],
        [50, 'min'], [55, 'maj'], [48, 'maj'], [48, 'maj']
      ]
    },
    {
      // 4: 太空星際電音台（星塵光年電音）— D 小調／F 大調 124 BPM
      freq: 'FM 96.9',
      name: '太空星際電音台（星塵探險曲）',
      genre: '太空星塵電音',
      tempo: 124,
      bpm: 124,
      style: 'space',
      drum: 'electronic',
      padStyle: 'space',
      melody: [
        74, 81, 79, 74, 77, 81, 86, 0,
        84, 81, 79, 77, 76, 79, 81, 0,
        86, 81, 86, 84, 81, 77, 79, 81,
        76, 77, 79, 81, 74, 0, 81, 0,
        86, 0, 84, 81, 82, 81, 79, 77,
        79, 81, 84, 86, 84, 81, 79, 0,
        77, 81, 84, 86, 88, 86, 84, 81,
        79, 77, 76, 79, 74, 0, 81, 0
      ],
      bass: [
        50, 50, 46, 46, 53, 53, 48, 48,
        50, 50, 55, 55, 46, 46, 45, 48,
        46, 46, 48, 48, 53, 53, 50, 50,
        55, 55, 48, 48, 50, 50, 45, 48
      ],
      chords: [
        [50, 'min'], [46, 'maj'], [53, 'maj'], [48, 'maj'],
        [50, 'min'], [55, 'min'], [46, 'maj'], [48, 'sus4'],
        [46, 'maj7'], [48, 'maj'], [53, 'maj'], [50, 'min7'],
        [55, 'min7'], [48, 'maj'], [50, 'min'], [50, 'min']
      ]
    },
    {
      // 5: 深海豎琴珊瑚礁（海底豎琴交響）— D 大調 110 BPM
      freq: 'FM 98.5',
      name: '深海豎琴珊瑚礁（海底圓舞曲）',
      genre: '海底豎琴交響',
      tempo: 110,
      bpm: 110,
      style: 'harp',
      drum: 'soft',
      padStyle: 'warm',
      melody: [
        74, 78, 81, 86, 83, 81, 78, 74,
        76, 79, 83, 79, 81, 78, 74, 0,
        74, 78, 81, 86, 88, 86, 81, 78,
        76, 81, 79, 76, 74, 0, 81, 0,
        83, 86, 88, 86, 83, 81, 78, 0,
        79, 83, 81, 78, 76, 78, 74, 0,
        78, 81, 83, 86, 88, 86, 83, 81,
        79, 78, 76, 79, 74, 0, 78, 0
      ],
      bass: [
        50, 57, 47, 54, 55, 50, 52, 57,
        50, 54, 55, 57, 52, 57, 50, 50,
        55, 57, 54, 47, 52, 57, 50, 50,
        55, 50, 52, 57, 50, 57, 50, 50
      ],
      chords: [
        [50, 'maj'], [47, 'min'], [55, 'maj'], [45, 'maj'],
        [50, 'maj'], [55, 'maj'], [52, 'min'], [45, 'maj'],
        [55, 'maj7'], [54, 'min'], [52, 'min7'], [45, 'maj'],
        [55, 'maj'], [52, 'min'], [45, 'sus4'], [50, 'maj']
      ]
    },
    {
      // 6: 任天堂極速賽道（瑪利歐鋼琴銅管）— G 大調 148 BPM
      freq: 'FM 100.1',
      name: '任天堂極速賽道（瑪利歐鋼琴銅管）',
      genre: '瑪利歐鋼琴銅管',
      tempo: 148,
      bpm: 148,
      style: 'brass',
      drum: 'arcade',
      padStyle: 'bright',
      melody: [
        79, 79, 81, 79, 86, 83, 79, 76,
        74, 74, 79, 76, 81, 79, 76, 74,
        79, 83, 86, 88, 86, 83, 79, 76,
        74, 79, 81, 83, 86, 81, 79, 0,
        84, 84, 83, 81, 79, 83, 86, 0,
        81, 83, 84, 86, 83, 79, 74, 0,
        79, 83, 86, 88, 91, 88, 86, 83,
        81, 83, 86, 81, 79, 0, 86, 0
      ],
      bass: [
        55, 55, 50, 50, 52, 52, 48, 48,
        55, 50, 48, 50, 55, 50, 55, 50,
        48, 48, 50, 50, 47, 47, 52, 52,
        45, 45, 50, 50, 55, 50, 55, 50
      ],
      chords: [
        [55, 'maj'], [50, 'maj'], [52, 'min'], [48, 'maj'],
        [55, 'maj'], [48, 'maj'], [45, 'min'], [50, 'maj'],
        [48, 'maj'], [50, 'maj'], [47, 'min'], [52, 'min'],
        [45, 'min'], [50, 'maj'], [55, 'maj'], [55, 'maj']
      ]
    },
    {
      // 7: 動腦小偵探俱樂部（俏皮爵士電鋼琴）— C 大調 112 BPM
      freq: 'FM 101.7',
      name: '動腦小偵探俱樂部（俏皮撥弦爵士）',
      genre: '俏皮爵士電鋼琴',
      tempo: 112,
      bpm: 112,
      style: 'rhodes_pluck',
      drum: 'wood',
      padStyle: 'warm',
      melody: [
        72, 0, 76, 0, 79, 76, 72, 0,
        74, 0, 77, 76, 74, 0, 67, 0,
        72, 74, 75, 76, 79, 81, 79, 76,
        74, 77, 76, 74, 72, 0, 76, 0,
        79, 0, 81, 79, 76, 0, 72, 0,
        77, 0, 79, 77, 74, 0, 71, 0,
        72, 76, 79, 81, 84, 81, 79, 76,
        74, 76, 79, 74, 72, 0, 79, 0
      ],
      bass: [
        48, 52, 55, 57, 50, 53, 55, 47,
        48, 52, 53, 57, 50, 55, 48, 55,
        52, 55, 57, 52, 53, 50, 55, 47,
        48, 57, 50, 55, 48, 52, 48, 55
      ],
      chords: [
        [48, 'maj7'], [57, 'min7'], [50, 'min7'], [55, 'dom7'],
        [48, 'maj7'], [53, 'maj7'], [50, 'min7'], [55, 'maj'],
        [52, 'min7'], [57, 'min7'], [53, 'maj7'], [55, 'dom7'],
        [48, 'maj7'], [50, 'min7'], [55, 'dom7'], [48, 'maj7']
      ]
    },
    {
      // 8: 童話森林旋轉木馬（八音盒星空華爾滋）— F 大調 120 BPM
      freq: 'FM 103.3',
      name: '童話森林旋轉木馬（八音盒華爾滋）',
      genre: '童話八音盒',
      tempo: 120,
      bpm: 120,
      style: 'celesta',
      drum: 'waltz',
      padStyle: 'celesta',
      melody: [
        77, 77, 81, 81, 84, 84, 81, 0,
        82, 82, 81, 81, 79, 79, 77, 0,
        84, 84, 82, 82, 81, 81, 79, 0,
        84, 84, 82, 81, 79, 77, 77, 0,
        81, 84, 86, 84, 81, 79, 77, 0,
        79, 82, 84, 82, 81, 79, 76, 0,
        77, 81, 84, 86, 89, 86, 84, 81,
        82, 81, 79, 76, 77, 0, 81, 0
      ],
      bass: [
        53, 48, 50, 45, 46, 53, 55, 48,
        53, 48, 46, 53, 55, 48, 53, 48,
        53, 45, 46, 53, 55, 48, 50, 48,
        53, 46, 55, 48, 53, 48, 53, 53
      ],
      chords: [
        [53, 'maj'], [48, 'maj'], [50, 'min'], [45, 'min'],
        [46, 'maj'], [53, 'maj'], [55, 'min'], [48, 'maj'],
        [53, 'maj'], [46, 'maj'], [55, 'min'], [48, 'maj'],
        [53, 'maj'], [46, 'maj'], [48, 'maj'], [53, 'maj']
      ]
    },
    {
      // 9: 歡樂瑪利歐嘉年華（鋼琴銅管大遊行）— C 大調 136 BPM
      freq: 'FM 105.5',
      name: '歡樂瑪利歐嘉年華（鋼琴銅管慶典）',
      genre: '慶典交響銅管',
      tempo: 136,
      bpm: 136,
      style: 'piano_brass',
      drum: 'pop',
      padStyle: 'bright',
      melody: [
        76, 79, 84, 79, 81, 84, 79, 76,
        74, 77, 83, 79, 76, 79, 74, 0,
        76, 79, 84, 88, 86, 84, 81, 79,
        77, 81, 79, 74, 72, 76, 72, 0,
        84, 84, 86, 84, 81, 79, 76, 79,
        81, 84, 86, 83, 79, 83, 86, 0,
        88, 86, 84, 81, 79, 84, 86, 88,
        84, 81, 79, 83, 84, 0, 84, 0
      ],
      bass: [
        48, 55, 57, 53, 50, 55, 48, 55,
        48, 52, 53, 57, 50, 55, 48, 55,
        53, 48, 57, 52, 50, 55, 48, 55,
        53, 57, 50, 55, 48, 55, 48, 55
      ],
      chords: [
        [48, 'maj'], [57, 'min'], [50, 'min'], [55, 'maj'],
        [48, 'maj'], [53, 'maj'], [50, 'min'], [55, 'maj'],
        [53, 'maj'], [48, 'maj'], [50, 'min'], [55, 'maj'],
        [53, 'maj'], [50, 'min'], [55, 'maj'], [48, 'maj']
      ]
    },
    {
      // 10: 罪惡城霓虹電台（Vice City 80s 霓虹合成波，#101 霓虹城市 3D 跑酷王專屬！）— A 小調 150 BPM
      freq: 'FM 107.9',
      name: '罪惡城霓虹電台（Vice City 80s 合成波）',
      genre: '80s 霓虹合成波',
      tempo: 150,
      bpm: 150,
      style: 'synthwave',
      drum: 'synthwave',
      padStyle: 'synth_brass',
      melody: [
        76, 0, 79, 83, 84, 0, 83, 79,
        76, 79, 81, 79, 74, 0, 79, 0,
        76, 0, 83, 86, 88, 0, 86, 83,
        81, 79, 76, 79, 83, 0, 76, 0,
        88, 88, 86, 84, 83, 0, 79, 83,
        84, 83, 81, 79, 76, 0, 79, 0,
        81, 0, 84, 88, 91, 88, 86, 84,
        83, 81, 79, 83, 81, 0, 76, 0
      ],
      bass: [
        45, 45, 45, 45, 41, 41, 41, 41,
        48, 48, 48, 48, 43, 43, 43, 43,
        45, 45, 45, 45, 41, 41, 41, 41,
        50, 50, 50, 50, 52, 52, 43, 43
      ],
      chords: [
        [45, 'min'], [45, 'min7'], [41, 'maj'], [41, 'maj7'],
        [48, 'maj'], [48, 'add9'], [43, 'maj'], [43, 'sus4'],
        [45, 'min'], [45, 'min7'], [41, 'maj'], [41, 'maj7'],
        [50, 'min'], [50, 'min7'], [52, 'min'], [43, 'maj']
      ]
    },
    {
      // 11: 寶島夜市歡樂鼓樂（熱鬧五聲音階慶典打擊樂）— C 五聲大調 134 BPM
      freq: 'FM 109.9',
      name: '寶島夜市歡樂鼓樂（慶典五聲鼓陣）',
      genre: '夜市歡樂鼓樂',
      tempo: 134,
      bpm: 134,
      style: 'festival',
      drum: 'festival',
      padStyle: 'warm',
      melody: [
        79, 81, 84, 81, 79, 76, 74, 76,
        79, 79, 81, 79, 76, 74, 72, 0,
        76, 79, 81, 84, 86, 84, 81, 79,
        81, 79, 76, 74, 72, 0, 79, 0,
        84, 86, 88, 86, 84, 81, 79, 0,
        81, 84, 81, 79, 76, 74, 79, 0,
        84, 81, 84, 86, 88, 86, 84, 81,
        79, 76, 74, 76, 72, 0, 84, 0
      ],
      bass: [
        48, 55, 48, 55, 50, 55, 48, 55,
        57, 55, 53, 55, 50, 55, 48, 55,
        48, 55, 57, 55, 53, 55, 48, 55,
        50, 55, 57, 55, 48, 55, 48, 48
      ],
      chords: [
        [48, 'maj'], [55, 'sus4'], [50, 'min'], [48, 'maj'],
        [57, 'min'], [53, 'maj'], [55, 'maj'], [48, 'maj'],
        [48, 'add9'], [57, 'min'], [53, 'maj'], [55, 'sus4'],
        [50, 'min'], [55, 'maj'], [48, 'maj'], [48, 'maj']
      ]
    },
    {
      // 12: Flow 魔法廚房（Google Flow 風格 16 小節動態律動）— F 大調 122 BPM（含即時 4 種 DJ 氛圍切換）
      freq: 'FM 108.9',
      name: 'Flow 魔法廚房（Google Flow 風格律動）',
      genre: 'Flow 動態律動',
      tempo: 122,
      bpm: 122,
      style: 'flow_kitchen',
      drum: 'flow_groove',
      padStyle: 'flow_rhodes',
      // 128 步（16 小節）：Verse(0-31) -> Pre-Chorus(32-63) -> Chorus(64-95) -> Bridge(96-127)
      melody: [
        // A 段 Verse：陽光進廚房（Fmaj9 - Dm9 - Bbmaj9 - C9sus4）
        77, 0, 81, 84, 0, 86, 84, 81,
        79, 0, 77, 74, 0, 77, 79, 0,
        82, 0, 81, 79, 77, 0, 79, 81,
        79, 0, 0, 77, 79, 81, 79, 0,
        // B 段 Pre-Chorus：烤雞升溫期待（Am7 - Dm9 - Gm9 - C7）
        81, 0, 84, 86, 88, 0, 86, 84,
        81, 0, 79, 77, 0, 81, 84, 0,
        82, 84, 86, 0, 84, 82, 81, 79,
        84, 0, 86, 0, 88, 0, 84, 0,
        // C 段 Chorus：黃金酥脆高潮（Bbmaj9 - C - Am7 - Dm9 - Gm9 - C7 - Fmaj9）
        89, 0, 86, 84, 0, 86, 89, 86,
        88, 0, 84, 81, 0, 84, 86, 0,
        84, 0, 81, 79, 77, 0, 81, 84,
        86, 0, 88, 86, 84, 0, 81, 0,
        // D 段 Bridge：星光香料轉折（Dm9 - Bbmaj9 - Gm9 - C7 - Am7 - Dm9 - Gm9 - C7）
        81, 84, 86, 0, 84, 0, 81, 77,
        82, 0, 86, 84, 0, 82, 81, 0,
        79, 0, 81, 82, 84, 0, 81, 79,
        77, 0, 79, 81, 84, 0, 79, 0
      ],
      bass: [
        // A (16)
        41, 41, 48, 41, 50, 50, 45, 50,
        46, 46, 53, 46, 48, 48, 43, 48,
        // B (16)
        45, 45, 52, 45, 50, 50, 45, 50,
        43, 43, 50, 43, 48, 50, 52, 48,
        // C (16)
        46, 46, 53, 46, 48, 48, 55, 48,
        45, 45, 50, 50, 43, 48, 41, 48,
        // D (16)
        50, 50, 45, 50, 46, 46, 53, 46,
        43, 43, 50, 43, 48, 48, 43, 48
      ],
      chords: [
        // A (8)
        [41, 'maj9'], [41, 'maj9'], [50, 'min9'], [50, 'min9'],
        [46, 'maj9'], [46, 'maj9'], [48, 'sus4'], [48, 'dom7'],
        // B (8)
        [45, 'min7'], [45, 'min7'], [50, 'min9'], [50, 'min9'],
        [43, 'min9'], [43, 'min9'], [48, 'add9'], [48, 'dom7'],
        // C (8)
        [46, 'maj9'], [46, 'maj9'], [48, 'add9'], [48, 'dom7'],
        [45, 'min7'], [50, 'min9'], [43, 'min9'], [48, 'dom7'],
        // D (8)
        [50, 'min9'], [50, 'min9'], [46, 'maj9'], [46, 'maj9'],
        [43, 'min9'], [45, 'min7'], [43, 'min9'], [48, 'dom7']
      ]
    }
  ];

  // ==================== 離線演算法音訊緩衝產生器 ====================
  function createNoiseBuffer(audioCtx) {
    const sr = audioCtx.sampleRate || 44100;
    const len = Math.floor(sr * 0.45);
    const buf = audioCtx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  // 自製離線演算法立體聲殘響脈衝響應（溫潤木質音樂廳＋柔和早期反射，零金屬雜音）
  function createStereoReverbIR(audioCtx) {
    const sr = audioCtx.sampleRate || 44100;
    const duration = 1.15;
    const len = Math.floor(sr * duration);
    const buf = audioCtx.createBuffer(2, len, sr);
    const left = buf.getChannelData(0);
    const right = buf.getChannelData(1);

    // 早期反射（模擬溫馨演奏廳左右牆面反射，創造自然立體聲寬度）
    const earlyL = [[0.008, 0.45], [0.017, 0.30], [0.029, 0.22], [0.043, 0.16]];
    const earlyR = [[0.011, 0.42], [0.021, 0.28], [0.034, 0.20], [0.049, 0.15]];
    for (let i = 0; i < earlyL.length; i++) {
      const idxL = Math.floor(earlyL[i][0] * sr);
      const idxR = Math.floor(earlyR[i][0] * sr);
      if (idxL < len) left[idxL] += earlyL[i][1];
      if (idxR < len) right[idxR] += earlyR[i][1];
    }

    // 去相關立體聲平滑阻尼尾音（單極低通讓高頻自然衰減更快，聽起來極度溫暖）
    let lpL = 0;
    let lpR = 0;
    const startTail = Math.floor(0.015 * sr);
    for (let i = startTail; i < len; i++) {
      const progress = i / len;
      const env = Math.pow(1 - progress, 2.75) * 0.28;
      // 隨時間漸進收暖的低通係數
      const damp = 0.22 + (1 - progress) * 0.35;
      const wL = Math.random() * 2 - 1;
      const wR = Math.random() * 2 - 1;
      lpL += (wL - lpL) * damp;
      lpR += (wR - lpR) * damp;
      left[i] += lpL * env;
      right[i] += lpR * env;
    }
    return buf;
  }

  // 安全立體聲定位與雙軌 Post-Fader 殘響路由輔助器（相容無 StereoPannerNode 環境）
  function connectWithPan(sourceNode, dryTarget, panValue, reverbSendAmount) {
    if (!ctx || !sourceNode) return;
    const target = dryTarget || bgmGain;
    let outNode = sourceNode;
    if (typeof panValue === 'number' && Math.abs(panValue) > 0.005 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = clamp(panValue, -0.9, 0.9);
      sourceNode.connect(panner);
      outNode = panner;
    }
    outNode.connect(target);

    // 動態分軌（stemArpGain / stemEnergyPercGain）於分軌輸出端（Post-Fader）送入殘響，此處絕不偷送 Pre-Fader 殘響！
    const isStemTarget = (target === stemArpGain || target === stemEnergyPercGain);
    if (!isStemTarget && reverbSendAmount && reverbSendAmount > 0.005) {
      const targetReverbBus = (target === sfxGain) ? sfxReverbSendBus : bgmReverbSendBus;
      if (targetReverbBus) {
        const sendGain = ctx.createGain();
        sendGain.gain.value = clamp(reverbSendAmount, 0, 0.85);
        outNode.connect(sendGain);
        sendGain.connect(targetReverbBus);
      }
    }
  }

  // ==================== 電影級混音母帶鏈初始化 ====================
  function ensureAudio() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();

      // 輸出層：音量控制 ＋ 頁面隱藏防爆音保護
      masterGain = ctx.createGain();
      pageVisibilityGain = ctx.createGain();
      pageVisibilityGain.gain.value = isPageHidden ? 0.0001 : 1.0;

      // 雙段母帶動態處理：柔和黏合壓縮 ＋ 防爆音峰值限幅器
      compressor = ctx.createDynamicsCompressor ? ctx.createDynamicsCompressor() : null;
      if (compressor) {
        compressor.threshold.value = -15;
        compressor.knee.value = 18;
        compressor.ratio.value = 3.5;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.14;
      }

      peakLimiter = ctx.createDynamicsCompressor ? ctx.createDynamicsCompressor() : null;
      if (peakLimiter) {
        peakLimiter.threshold.value = -2.5;
        peakLimiter.knee.value = 3;
        peakLimiter.ratio.value = 18;
        peakLimiter.attack.value = 0.001;
        peakLimiter.release.value = 0.06;
      }

      // 暖聲低頻強化 ＋ 柔和高切（徹底消除刺耳高頻毛邊，守護兒童耳朵）
      warmLowShelf = ctx.createBiquadFilter();
      warmLowShelf.type = 'lowshelf';
      warmLowShelf.frequency.value = 115;
      warmLowShelf.gain.value = 2.2;

      masterFilter = ctx.createBiquadFilter();
      masterFilter.type = 'lowpass';
      masterFilter.frequency.value = 8400;
      masterFilter.Q.value = 0.55;

      // BGM 專屬管線（BGM 音量 -> 換台柔順淡入淡出 -> 語音閃避 -> 動態亮度濾波）
      bgmGain = ctx.createGain();
      bgmGain.gain.value = BGM_BASE_GAIN;

      bgmSwitchGain = ctx.createGain();
      bgmSwitchGain.gain.value = 1.0;

      bgmDuckGain = ctx.createGain();
      bgmDuckGain.gain.value = 1.0;

      bgmToneFilter = ctx.createBiquadFilter();
      bgmToneFilter.type = 'lowpass';
      bgmToneFilter.frequency.value = 6400;
      bgmToneFilter.Q.value = 0.55;

      // 動態分軌（Adaptive Stems）子匯流排（輸出端才連往 bgmGain 與 BGM 殘響，徹底杜絕漏音）
      stemArpGain = ctx.createGain();
      stemArpGain.gain.value = 0.0001;
      stemArpGain.connect(bgmGain);

      stemEnergyPercGain = ctx.createGain();
      stemEnergyPercGain.gain.value = 0.0001;
      stemEnergyPercGain.connect(bgmGain);

      // SFX 獨立清晰匯流排（不受語音閃避壓低，互動手感永遠清脆直接）
      sfxGain = ctx.createGain();
      sfxGain.gain.value = SFX_BASE_GAIN;

      // 雙軌獨立 Post-Fader 演算法立體聲殘響鏈（共用同一份離線 IR Buffer，省記憶體且乾濕比 100% 精準）
      if (typeof ctx.createConvolver === 'function') {
        const sharedReverbIR = createStereoReverbIR(ctx);

        // (1) BGM 專屬殘響鏈：匯回 bgmGain 內，完整同步接受換台淡出、語音閃避與 2400Hz 濾波讓位！
        bgmReverbSendBus = ctx.createGain();
        bgmReverbSendBus.gain.value = 1.0;
        bgmReverbConvolver = ctx.createConvolver();
        bgmReverbConvolver.buffer = sharedReverbIR;
        bgmReverbWarmFilter = ctx.createBiquadFilter();
        bgmReverbWarmFilter.type = 'lowpass';
        bgmReverbWarmFilter.frequency.value = 4000;
        bgmReverbWarmFilter.Q.value = 0.5;
        bgmReverbReturnGain = ctx.createGain();
        bgmReverbReturnGain.gain.value = 0.28;

        bgmReverbSendBus.connect(bgmReverbConvolver);
        bgmReverbConvolver.connect(bgmReverbWarmFilter);
        bgmReverbWarmFilter.connect(bgmReverbReturnGain);
        bgmReverbReturnGain.connect(bgmGain);

        // 動態分軌 Post-Fader 殘響發送（強度歸零時濕聲同步歸零，零漏音！）
        stemArpReverbSend = ctx.createGain();
        stemArpReverbSend.gain.value = 0.36;
        stemArpGain.connect(stemArpReverbSend);
        stemArpReverbSend.connect(bgmReverbSendBus);

        stemPercReverbSend = ctx.createGain();
        stemPercReverbSend.gain.value = 0.18;
        stemEnergyPercGain.connect(stemPercReverbSend);
        stemPercReverbSend.connect(bgmReverbSendBus);

        // (2) SFX 專屬殘響鏈：獨立匯回 sfxGain，完全不受 BGM 閃避壓抑！
        sfxReverbSendBus = ctx.createGain();
        sfxReverbSendBus.gain.value = 1.0;
        sfxReverbConvolver = ctx.createConvolver();
        sfxReverbConvolver.buffer = sharedReverbIR;
        sfxReverbWarmFilter = ctx.createBiquadFilter();
        sfxReverbWarmFilter.type = 'lowpass';
        sfxReverbWarmFilter.frequency.value = 4400;
        sfxReverbWarmFilter.Q.value = 0.5;
        sfxReverbReturnGain = ctx.createGain();
        sfxReverbReturnGain.gain.value = 0.24;

        sfxReverbSendBus.connect(sfxReverbConvolver);
        sfxReverbConvolver.connect(sfxReverbWarmFilter);
        sfxReverbWarmFilter.connect(sfxReverbReturnGain);
        sfxReverbReturnGain.connect(sfxGain);
      }

      // 串接 BGM 與 SFX 至母帶鏈
      bgmGain.connect(bgmSwitchGain);
      bgmSwitchGain.connect(bgmDuckGain);
      bgmDuckGain.connect(bgmToneFilter);
      bgmToneFilter.connect(warmLowShelf);

      sfxGain.connect(warmLowShelf);

      warmLowShelf.connect(masterFilter);
      let chainTail = masterFilter;
      if (compressor) {
        chainTail.connect(compressor);
        chainTail = compressor;
      }
      if (peakLimiter) {
        chainTail.connect(peakLimiter);
        chainTail = peakLimiter;
      }
      chainTail.connect(pageVisibilityGain);
      pageVisibilityGain.connect(masterGain);
      masterGain.connect(ctx.destination);

      noiseBuffer = createNoiseBuffer(ctx);
      syncVolumeFromSettings();
      applyIntensityParams(true);
    }

    if (ctx.state === 'suspended' && !isPageHidden) {
      ctx.resume().catch(() => {});
    }
    return true;
  }

  function syncVolumeFromSettings() {
    if (!masterGain || !ctx) return;
    const s = window.KidsStorage ? window.KidsStorage.getSettings() : { volume: 0.78 };
    const vol = typeof s.volume === 'number' ? clamp(s.volume, 0, 1) : 0.78;
    try {
      masterGain.gain.setTargetAtTime(vol, ctx.currentTime, 0.02);
    } catch (_) {
      masterGain.gain.value = vol;
    }
  }

  // ==================== 電影級動態語音閃避（Audio Ducking） ====================
  function computeEffectiveIntensity() {
    const now = Date.now();
    const elapsedSec = Math.max(0, (now - lastComboBoostDecayTs) / 1000);
    lastComboBoostDecayTs = now;
    if (comboBoostIntensity > 0) {
      comboBoostIntensity = Math.max(0, comboBoostIntensity - elapsedSec * 0.18);
    }
    return clamp(Math.max(manualIntensity, comboBoostIntensity), 0, 1);
  }

  function applyIntensityParams(immediate) {
    currentIntensity = computeEffectiveIntensity();
    if (!ctx) return;
    const now = ctx.currentTime;
    const tc = immediate ? 0.01 : 0.16;

    // 動態高潮琶音層：強度 0.32 起柔順喚醒，1.0 達滿載（由硬體 setTargetAtTime 負責絲滑淡入淡出）
    const arpLevel = currentIntensity > 0.32 ? clamp((currentIntensity - 0.32) / 0.68, 0, 1) * 0.88 : 0.0001;
    // 動態熱血打擊樂加花層：強度 0.18 起柔順喚醒
    const percLevel = currentIntensity > 0.18 ? clamp((currentIntensity - 0.18) / 0.82, 0, 1) * 0.95 : 0.0001;

    try {
      if (stemArpGain) stemArpGain.gain.setTargetAtTime(Math.max(0.0001, arpLevel), now, tc);
      if (stemEnergyPercGain) stemEnergyPercGain.gain.setTargetAtTime(Math.max(0.0001, percLevel), now, tc);
      if (bgmToneFilter && !isDucked) {
        const isFlow = (currentTrackIndex % TRACKS.length) === FLOW_TRACK_INDEX;
        const baseHz = isFlow ? ((FLOW_MOODS[flowMood] && FLOW_MOODS[flowMood].cutoff) || 6800) : 5400;
        const brightHz = clamp(baseHz + currentIntensity * (isFlow ? 1800 : 3400), 1800, 9200);
        bgmToneFilter.frequency.setTargetAtTime(brightHz, now, tc);
      }
    } catch (_) {}
  }

  function applyDuckGain(ducked, targetMult, timeConstant) {
    isDucked = ducked;
    if (!ctx || !bgmDuckGain) return;
    try {
      const now = ctx.currentTime;
      const goal = ducked ? clamp(targetMult || DUCK_TARGET_MULTIPLIER, 0.12, 0.75) : 1.0;
      const tc = typeof timeConstant === 'number' ? timeConstant : (ducked ? 0.045 : 0.18);
      bgmDuckGain.gain.cancelScheduledValues(now);
      bgmDuckGain.gain.setTargetAtTime(goal, now, tc);

      // 人聲頻段禮讓濾波：說話時 BGM 柔和收暖至 2400Hz，讓國字朗讀超清晰！說完平滑回升！
      if (bgmToneFilter) {
        const isFlow = (currentTrackIndex % TRACKS.length) === FLOW_TRACK_INDEX;
        const baseHz = isFlow ? ((FLOW_MOODS[flowMood] && FLOW_MOODS[flowMood].cutoff) || 6800) : 5400;
        const freqGoal = ducked ? 2200 : clamp(baseHz + currentIntensity * (isFlow ? 1800 : 3400), 1800, 9200);
        bgmToneFilter.frequency.cancelScheduledValues(now);
        bgmToneFilter.frequency.setTargetAtTime(freqGoal, now, tc);
      }
    } catch (_) {}
  }

  function beginDuck(token, targetMult, fallbackMs) {
    const key = token || '__default__';
    activeDuckTokens.add(key);
    clearTimeout(duckReleaseTimer);
    applyDuckGain(true, targetMult || DUCK_TARGET_MULTIPLIER, 0.045);

    // 保底逾時保護（防止瀏覽器未觸發 utterance.onend 導致音樂一直壓低）
    clearTimeout(duckTimer);
    const maxHold = Math.max(800, Math.min(12000, fallbackMs || 4800));
    duckTimer = setTimeout(() => {
      activeDuckTokens.clear();
      applyDuckGain(false, 1.0, 0.22);
    }, maxHold);
  }

  function endDuck(token, releaseDelayMs) {
    if (token) activeDuckTokens.delete(token);
    else activeDuckTokens.clear();

    if (activeDuckTokens.size === 0) {
      clearTimeout(duckTimer);
      clearTimeout(duckReleaseTimer);
      const wait = typeof releaseDelayMs === 'number' ? Math.max(0, releaseDelayMs) : 110;
      if (wait === 0) {
        applyDuckGain(false, 1.0, 0.22);
      } else {
        duckReleaseTimer = setTimeout(() => {
          if (activeDuckTokens.size === 0) {
            applyDuckGain(false, 1.0, 0.22);
          }
        }, wait);
      }
    }
  }

  // 完整保留原版 duckBGM(durationMs) API
  function duckBGM(durationMs) {
    if (!ctx || !bgmDuckGain) return;
    const hold = Math.max(600, durationMs || 1500);
    activeDuckTokens.add('__timer__');
    clearTimeout(duckReleaseTimer);
    applyDuckGain(true, DUCK_TARGET_MULTIPLIER, 0.045);
    clearTimeout(duckTimer);
    duckTimer = setTimeout(() => {
      activeDuckTokens.delete('__timer__');
      if (activeDuckTokens.size === 0) {
        applyDuckGain(false, 1.0, 0.20);
      }
    }, hold);
  }

  // ==================== 網頁隱藏／關閉毫秒級柔順靜音切斷 ====================
  let hideSuspendTimer = null;
  function handlePageHide(isClosing) {
    if (isPageHidden && !isClosing) return;
    isPageHidden = true;
    clearTimeout(hideSuspendTimer);

    if (isPlayingBGM) {
      wasPlayingBeforeHide = true;
      clearInterval(schedulerTimer);
      schedulerTimer = null;
    }
    syncCustomFlowPlayback();

    if (ctx && pageVisibilityGain) {
      try {
        const now = ctx.currentTime;
        const curVal = Math.max(0.0001, pageVisibilityGain.gain.value);
        pageVisibilityGain.gain.cancelScheduledValues(now);
        pageVisibilityGain.gain.setValueAtTime(curVal, now);
        pageVisibilityGain.gain.linearRampToValueAtTime(0.0001, now + 0.024); // 24ms 零爆音柔順切斷
      } catch (_) {}

      if (isClosing) {
        try { ctx.suspend().catch(() => {}); } catch (_) {}
      } else {
        hideSuspendTimer = setTimeout(() => {
          if (isPageHidden && ctx && ctx.state === 'running') {
            ctx.suspend().catch(() => {});
          }
        }, 36);
      }
    }
  }

  function handlePageShow() {
    if (!isPageHidden) return;
    isPageHidden = false;
    clearTimeout(hideSuspendTimer);

    if (ctx && pageVisibilityGain) {
      const restore = () => {
        if (!ctx || isPageHidden) return;
        try {
          const now = ctx.currentTime;
          pageVisibilityGain.gain.cancelScheduledValues(now);
          pageVisibilityGain.gain.setValueAtTime(0.0001, now);
          pageVisibilityGain.gain.linearRampToValueAtTime(1.0, now + 0.09);
        } catch (_) {}

        const s = window.KidsStorage ? window.KidsStorage.getSettings() : { musicOn: true };
        if (wasPlayingBeforeHide && s.musicOn) {
          wasPlayingBeforeHide = false;
          isPlayingBGM = true;
          nextNoteTime = ctx.currentTime + 0.06;
          clearInterval(schedulerTimer);
          schedulerTimer = setInterval(scheduleLoop, 75);
          syncCustomFlowPlayback();
        }
      };

      if (ctx.state === 'suspended') {
        ctx.resume().then(restore).catch(() => {});
      } else {
        restore();
      }
    }
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) handlePageHide(false);
      else handlePageShow();
    });
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pagehide', () => handlePageHide(true));
    window.addEventListener('beforeunload', () => handlePageHide(true));
    window.addEventListener('pageshow', () => handlePageShow());
  }

  // ==================== 基礎合成器與多層次真實感樂器庫 ====================
  function playSynthTone(freq, startTime, duration, type, peakGain, targetNode, detuneCents, pan, reverbSend, attackSec) {
    if (!ctx || !freq || !isFinite(freq) || freq <= 0) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);
    if (detuneCents) osc.detune.setValueAtTime(detuneCents, startTime);

    const waveScale = type === 'square' ? 0.30 : (type === 'sawtooth' ? 0.26 : 1.0);
    const vol = Math.max(0.0005, peakGain * waveScale);
    const dur = Math.max(0.04, duration);
    const atk = Math.min(dur * 0.45, typeof attackSec === 'number' ? Math.max(0.003, attackSec) : 0.011);

    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(vol, startTime + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc.connect(g);
    connectWithPan(g, targetNode || bgmGain, pan || 0, reverbSend || 0);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.025);
  }

  // 帶濾波包絡的合成音色（供 Synthwave、烏克麗麗撥弦、銅管、豎琴使用）
  function playFilteredVoice(opts) {
    if (!ctx || !opts.freq || !isFinite(opts.freq)) return;
    const t = opts.startTime;
    const dur = Math.max(0.05, opts.duration || 0.25);
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = opts.type || 'sawtooth';
    osc.frequency.setValueAtTime(opts.freq, t);
    if (opts.detune) osc.detune.setValueAtTime(opts.detune, t);

    filter.type = opts.filterType || 'lowpass';
    filter.Q.value = opts.q || 1.2;
    const fStart = Math.max(120, opts.cutoffStart || 2800);
    const fEnd = Math.max(120, opts.cutoffEnd || 900);
    filter.frequency.setValueAtTime(fStart, t);
    filter.frequency.exponentialRampToValueAtTime(fEnd, t + Math.min(dur, opts.cutoffTime || dur * 0.75));

    const atk = Math.min(dur * 0.45, Math.max(0.003, opts.attack || 0.01));
    const vol = Math.max(0.0005, opts.gain || 0.2);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(filter);
    filter.connect(g);
    connectWithPan(g, opts.target || bgmGain, opts.pan || 0, opts.reverb || 0);
    osc.start(t);
    osc.stop(t + dur + 0.025);
  }

  // 短促質感瞬態噪音（模擬木槌敲擊、撥弦指彈、空氣破風）
  function playNoiseBurst(startTime, duration, filterType, freqStart, freqEnd, q, peakGain, targetNode, pan, reverbSend) {
    if (!ctx || !noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = filterType || 'bandpass';
    flt.Q.value = q || 1.2;
    flt.frequency.setValueAtTime(Math.max(80, freqStart || 1800), startTime);
    if (freqEnd && freqEnd !== freqStart) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), startTime + Math.max(0.02, duration));
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0005, peakGain || 0.1), startTime);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.max(0.02, duration));

    src.connect(flt);
    flt.connect(g);
    connectWithPan(g, targetNode || bgmGain, pan || 0, reverbSend || 0);
    src.start(startTime);
    src.stop(startTime + Math.max(0.03, duration) + 0.02);
  }

  // 多層次真實感樂器主旋律引擎
  function playInstrumentNote(midi, startTime, dur, style, targetNode, velocityScale) {
    const f = mtof(midi);
    const v = velocityScale || 1.0;
    const dest = targetNode || bgmGain;
    // 依音高做極柔和的鋼琴／木琴立體聲自然排位（低音略左、高音略右）
    const naturalPan = clamp(((midi - 76) / 24) * 0.28, -0.32, 0.32);

    switch (style) {
      case 'marimba':
        // 皮克斯紅木馬林巴木琴：溫潤基頻 ＋ 2x 柔暖共鳴 ＋ 4x 木槌瞬態 ＋ 微量木質敲擊聲
        playSynthTone(f, startTime, dur * 0.96, 'sine', 0.36 * v, dest, 0, naturalPan, 0.22, 0.005);
        playSynthTone(f * 2, startTime, dur * 0.34, 'triangle', 0.12 * v, dest, 2, naturalPan, 0.16, 0.004);
        playSynthTone(f * 4, startTime, 0.036, 'sine', 0.065 * v, dest, 0, naturalPan, 0.08, 0.003);
        playNoiseBurst(startTime, 0.014, 'bandpass', Math.min(3400, f * 3.2), f * 1.8, 2.2, 0.038 * v, dest, naturalPan, 0.05);
        break;

      case 'rhodes':
        // 溫暖 Rhodes 電鋼琴：雙微失諧音叉正弦 ＋ 鈴聲金屬泛音（Bell Tine）＋ 夢幻殘響
        playSynthTone(f, startTime, dur * 1.25, 'sine', 0.26 * v, dest, -3.5, naturalPan - 0.12, 0.34, 0.008);
        playSynthTone(f, startTime, dur * 1.22, 'sine', 0.22 * v, dest, 3.5, naturalPan + 0.12, 0.34, 0.010);
        playSynthTone(f * 2, startTime, dur * 0.55, 'sine', 0.08 * v, dest, 0, naturalPan, 0.26, 0.006);
        playSynthTone(f * 5, startTime, 0.048, 'sine', 0.035 * v, dest, 0, naturalPan, 0.22, 0.003);
        break;

      case 'rhodes_pluck':
        // 俏皮爵士電鋼琴＋撥弦
        playSynthTone(f, startTime, dur * 0.80, 'sine', 0.30 * v, dest, -2.5, naturalPan - 0.1, 0.22, 0.006);
        playFilteredVoice({
          freq: f, startTime, duration: dur * 0.55, type: 'triangle',
          cutoffStart: 3200, cutoffEnd: 950, q: 1.5, gain: 0.15 * v,
          target: dest, pan: naturalPan + 0.1, reverb: 0.18, attack: 0.005
        });
        playSynthTone(f * 3, startTime, 0.04, 'sine', 0.04 * v, dest, 0, naturalPan, 0.14, 0.003);
        break;

      case 'ukulele':
        // 烏克麗麗真實撥弦共鳴：低通掃頻尼龍弦 ＋ 琴箱溫潤基頻 ＋ 輕微指彈瞬態
        playSynthTone(f, startTime, dur * 0.85, 'triangle', 0.28 * v, dest, 0, naturalPan + 0.12, 0.24, 0.005);
        playFilteredVoice({
          freq: f, startTime, duration: dur * 0.65, type: 'sawtooth',
          cutoffStart: 3400, cutoffEnd: 880, q: 1.1, gain: 0.095 * v,
          target: dest, pan: naturalPan + 0.12, reverb: 0.22, attack: 0.004
        });
        playSynthTone(f * 2, startTime, dur * 0.24, 'sine', 0.09 * v, dest, 3, naturalPan + 0.12, 0.18, 0.004);
        playNoiseBurst(startTime, 0.012, 'highpass', 2400, 1400, 0.9, 0.026 * v, dest, naturalPan + 0.12, 0.06);
        break;

      case 'harp':
        // 深海豎琴：柔潤撥弦泛音滑落 ＋ 寬廣水下空間殘響
        playSynthTone(f, startTime, dur * 1.45, 'sine', 0.28 * v, dest, -2, naturalPan, 0.45, 0.006);
        playFilteredVoice({
          freq: f, startTime, duration: dur * 1.10, type: 'triangle',
          cutoffStart: 3800, cutoffEnd: 900, q: 0.8, gain: 0.15 * v,
          target: dest, pan: -naturalPan * 0.5, reverb: 0.48, attack: 0.005
        });
        playSynthTone(f * 2, startTime, dur * 0.50, 'sine', 0.08 * v, dest, 4, naturalPan, 0.40, 0.005);
        break;

      case 'celesta':
        // 森林／童話水晶八音盒：星光雙失諧鐘琴＋清透微顫高泛音
        playSynthTone(f, startTime, dur * 1.30, 'sine', 0.28 * v, dest, -3.5, naturalPan - 0.1, 0.42, 0.005);
        playSynthTone(f * 2, startTime, dur * 0.78, 'sine', 0.11 * v, dest, 4.5, naturalPan + 0.1, 0.38, 0.004);
        playSynthTone(f * 3, startTime, 0.095, 'sine', 0.042 * v, dest, 0, naturalPan, 0.32, 0.003);
        break;

      case 'brass':
      case 'piano_brass':
        // 任天堂瑪利歐鋼琴＋溫暖銅管齊奏（濾波吹氣展開，歡樂雄壯不刺耳）
        playFilteredVoice({
          freq: f, startTime, duration: dur * 0.92, type: 'sawtooth',
          cutoffStart: 950, cutoffEnd: 2900, cutoffTime: 0.055, q: 1.4, gain: 0.12 * v,
          target: dest, detune: -5, pan: naturalPan - 0.14, reverb: 0.26, attack: 0.018
        });
        playFilteredVoice({
          freq: f, startTime, duration: dur * 0.92, type: 'triangle',
          cutoffStart: 2800, cutoffEnd: 1600, q: 0.9, gain: 0.26 * v,
          target: dest, detune: 5, pan: naturalPan + 0.14, reverb: 0.24, attack: 0.008
        });
        if (style === 'piano_brass') {
          playSynthTone(f * 2, startTime, dur * 0.35, 'sine', 0.09 * v, dest, 0, naturalPan, 0.20, 0.004);
        }
        break;

      case 'space':
        // 太空星塵合成器：玻璃感星光雙振盪器 ＋ 寬闊宇宙殘響
        playFilteredVoice({
          freq: f, startTime, duration: dur * 1.15, type: 'sawtooth',
          cutoffStart: 3600, cutoffEnd: 1100, q: 2.0, gain: 0.105 * v,
          target: dest, detune: -6, pan: naturalPan - 0.18, reverb: 0.44, attack: 0.012
        });
        playSynthTone(f, startTime, dur * 1.10, 'triangle', 0.22 * v, dest, 6, naturalPan + 0.18, 0.40, 0.010);
        playSynthTone(f * 2, startTime, dur * 0.48, 'sine', 0.08 * v, dest, 0, naturalPan, 0.38, 0.006);
        break;

      case 'synthwave':
        // Vice City 80s 霓虹合成波主音（Juno 雙微失諧鋸齒濾波 ＋ 暖聲八度光芒）
        playFilteredVoice({
          freq: f, startTime, duration: dur * 0.95, type: 'sawtooth',
          cutoffStart: 3600 + currentIntensity * 1400, cutoffEnd: 1150, q: 2.1, gain: 0.125 * v,
          target: dest, detune: -8, pan: naturalPan - 0.20, reverb: 0.38, attack: 0.008
        });
        playFilteredVoice({
          freq: f, startTime, duration: dur * 0.95, type: 'sawtooth',
          cutoffStart: 3200 + currentIntensity * 1200, cutoffEnd: 1050, q: 1.8, gain: 0.115 * v,
          target: dest, detune: 8, pan: naturalPan + 0.20, reverb: 0.38, attack: 0.009
        });
        playSynthTone(f * 0.5, startTime, dur * 0.72, 'sine', 0.10 * v, dest, 0, 0, 0.18, 0.010);
        if (currentIntensity > 0.55) {
          playSynthTone(f * 2, startTime, dur * 0.40, 'sine', 0.065 * v * currentIntensity, dest, 0, -naturalPan, 0.34, 0.006);
        }
        break;

      case 'flow_sunny':
      case 'flow_kitchen':
        // Google Flow 風格陽光廚房：溫暖 Rhodes 電鋼琴音叉 ＋ 清亮紅木木琴 ＋ 立體聲微光泛音
        playSynthTone(f, startTime, dur * 1.18, 'sine', 0.25 * v, dest, -3.5, naturalPan - 0.14, 0.34, 0.006);
        playSynthTone(f, startTime, dur * 0.86, 'triangle', 0.21 * v, dest, 3.5, naturalPan + 0.14, 0.26, 0.005);
        playSynthTone(f * 2, startTime, dur * 0.42, 'sine', 0.10 * v, dest, 2, -naturalPan * 0.5, 0.32, 0.004);
        playSynthTone(f * 4, startTime, 0.036, 'sine', 0.055 * v, dest, 0, naturalPan, 0.16, 0.003);
        playNoiseBurst(startTime, 0.011, 'bandpass', Math.min(3600, f * 3.0), f * 1.6, 2.1, 0.028 * v, dest, naturalPan, 0.08);
        break;

      case 'flow_party':
        // Google Flow 風格爆擊派對：放克明亮電鋼琴 ＋ 陽光銅管濾波展開 ＋ 八度星光
        playFilteredVoice({
          freq: f, startTime, duration: dur * 0.96, type: 'sawtooth',
          cutoffStart: 1400, cutoffEnd: 4200, cutoffTime: 0.048, q: 1.5, gain: 0.125 * v,
          target: dest, detune: -6, pan: naturalPan - 0.18, reverb: 0.34, attack: 0.010
        });
        playSynthTone(f, startTime, dur * 1.04, 'triangle', 0.24 * v, dest, 5, naturalPan + 0.18, 0.28, 0.005);
        playSynthTone(f * 2, startTime, dur * 0.50, 'sine', 0.105 * v, dest, 0, -naturalPan, 0.36, 0.004);
        break;

      case 'festival':
        // 寶島夜市歡樂木琴＋喜慶玩具笛合奏
        playSynthTone(f, startTime, dur * 0.88, 'sine', 0.32 * v, dest, 0, naturalPan - 0.1, 0.22, 0.005);
        playFilteredVoice({
          freq: f, startTime, duration: dur * 0.75, type: 'square',
          cutoffStart: 2500, cutoffEnd: 1400, q: 1.3, gain: 0.08 * v,
          target: dest, detune: 4, pan: naturalPan + 0.12, reverb: 0.20, attack: 0.008
        });
        playSynthTone(f * 4, startTime, 0.032, 'sine', 0.055 * v, dest, 0, naturalPan, 0.08, 0.003);
        break;

      case 'chiptune':
      default:
        // 星之卡比／任天堂清亮圓潤派對雙層
        playFilteredVoice({
          freq: f, startTime, duration: dur * 0.82, type: 'square',
          cutoffStart: 3400, cutoffEnd: 1800, q: 0.9, gain: 0.10 * v,
          target: dest, detune: -3, pan: naturalPan - 0.10, reverb: 0.18, attack: 0.006
        });
        playSynthTone(f, startTime, dur * 0.88, 'triangle', 0.24 * v, dest, 3, naturalPan + 0.10, 0.18, 0.006);
        playSynthTone(f * 2, startTime, dur * 0.30, 'sine', 0.07 * v, dest, 0, naturalPan, 0.16, 0.005);
        break;
    }
  }

  // 飽滿貝斯聲部（Synthwave 滾動低音 / 溫潤木貝斯）
  function playBassNote(midi, startTime, dur, trackStyle) {
    const f = mtof(midi);
    if (trackStyle === 'flow_kitchen') {
      // 放克彈性 Slap Bass（帶濾波撥弦瞬態 ＋ 圓潤子低音，超有律動感！）
      playFilteredVoice({
        freq: f, startTime, duration: dur * 0.82, type: 'sawtooth',
        cutoffStart: 1650 + currentIntensity * 900, cutoffEnd: 290, q: 2.6,
        gain: 0.19, target: bgmGain, detune: -3, pan: 0, reverb: 0.06, attack: 0.004
      });
      playSynthTone(f, startTime, dur * 0.94, 'sine', 0.24, bgmGain, 0, 0, 0.02, 0.005);
      playNoiseBurst(startTime, 0.014, 'bandpass', 1900, 900, 1.8, 0.032, bgmGain, 0, 0.04);
    } else if (trackStyle === 'synthwave' || trackStyle === 'space') {
      // 80s Synthwave 飽滿帶濾波彈跳貝斯
      playFilteredVoice({
        freq: f, startTime, duration: dur * 0.86, type: 'sawtooth',
        cutoffStart: 1350 + currentIntensity * 750, cutoffEnd: 260, q: 2.2,
        gain: 0.22, target: bgmGain, detune: -4, pan: 0, reverb: 0.05, attack: 0.006
      });
      playSynthTone(f, startTime, dur * 0.90, 'sine', 0.20, bgmGain, 0, 0, 0, 0.006);
    } else {
      // 溫潤 Q 彈木質貝斯（穩坐正中央）
      playSynthTone(f, startTime, dur * 1.15, 'triangle', 0.21, bgmGain, 0, 0, 0.04, 0.008);
      playSynthTone(f * 0.5, startTime, dur * 0.95, 'sine', 0.11, bgmGain, 0, 0, 0, 0.010);
    }
  }

  // 寬廣立體聲和弦鋪底（精準大小三／七和弦，絕不走音！）
  function playChordPad(rootMidi, quality, startTime, dur, padStyle) {
    const intervals = CHORD_INTERVALS[quality] || CHORD_INTERVALS.maj;
    const isSynthBrass = padStyle === 'synth_brass';
    const isSpace = padStyle === 'space';

    for (let i = 0; i < intervals.length; i++) {
      const noteMidi = rootMidi + 12 + intervals[i];
      const f = mtof(noteMidi);
      // 將和弦音左右均勻展開（創造電影級立體聲寬度）
      const pan = intervals.length > 1 ? -0.34 + (i / (intervals.length - 1)) * 0.68 : 0;

      if (padStyle === 'flow_rhodes') {
        // Neo-Soul 大九和弦電鋼琴輕柔滾奏（Strummed Rhodes Maj9/Min9）
        const strumDelay = i * 0.015;
        playSynthTone(f, startTime + strumDelay, dur * 1.12, 'sine', 0.056, bgmGain, (i % 2 === 0 ? -3 : 3), pan, 0.38, 0.014);
        playSynthTone(f * 2, startTime + strumDelay, dur * 0.38, 'sine', 0.016, bgmGain, 0, pan, 0.34, 0.008);
      } else if (isSynthBrass) {
        // 80s 溫暖合成銅管鋪底（Vice City 招牌寬廣 Pad）
        playFilteredVoice({
          freq: f, startTime, duration: dur * 1.05, type: 'sawtooth',
          cutoffStart: 1200 + currentIntensity * 800, cutoffEnd: 720, q: 1.0,
          gain: 0.042, target: bgmGain, detune: (i % 2 === 0 ? -5 : 5),
          pan, reverb: 0.38, attack: 0.045
        });
      } else if (isSpace) {
        playSynthTone(f, startTime, dur * 1.12, 'triangle', 0.052, bgmGain, (i % 2 === 0 ? -4 : 4), pan, 0.45, 0.06);
      } else if (padStyle === 'celesta') {
        playSynthTone(f, startTime, dur * 1.05, 'sine', 0.055, bgmGain, 0, pan, 0.36, 0.035);
      } else {
        // 溫暖 Rhodes / 弦樂感柔和正弦和弦
        playSynthTone(f, startTime, dur * 1.05, 'sine', 0.062, bgmGain, (i % 2 === 0 ? -2 : 2), pan, 0.28, 0.032);
      }
    }
  }

  // 動態分軌高潮琶音（Adaptive Arp Stem：隨 setIntensity 與連擊自動平滑喚醒，左右立體聲閃耀！）
  function playAdaptiveArp(rootMidi, quality, step, startTime, secPerBeat, style) {
    if (!stemArpGain || currentIntensity < 0.30) return;
    const intervals = CHORD_INTERVALS[quality] || CHORD_INTERVALS.maj;
    const deg = intervals[step % intervals.length];
    const octaveShift = (step % 8 >= 4) ? 24 : 12;
    const f = mtof(rootMidi + octaveShift + deg);
    const pan = (step % 2 === 0 ? -0.44 : 0.44);

    if (style === 'synthwave' || style === 'space') {
      playFilteredVoice({
        freq: f, startTime, duration: secPerBeat * 0.62, type: 'sawtooth',
        cutoffStart: 3200, cutoffEnd: 900, q: 2.0, gain: 0.085,
        target: stemArpGain, pan, reverb: 0.38, attack: 0.005
      });
    } else {
      playSynthTone(f, startTime, secPerBeat * 0.65, 'triangle', 0.13, stemArpGain, 0, pan, 0.34, 0.005);
      playSynthTone(f * 2, startTime, secPerBeat * 0.30, 'sine', 0.045, stemArpGain, 0, -pan * 0.5, 0.30, 0.004);
    }
  }

  // 立體聲輕快鼓組（底鼓 / 80s 小鼓 / 廟會大鼓 / 木魚 / 沙鈴 / 清亮 Hi-Hat）
  function playToyDrum(kind, startTime, targetNode, vel) {
    if (!ctx) return;
    const dest = targetNode || bgmGain;
    const v = vel || 1.0;

    if (kind === 'kick' || kind === 'synth_kick') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const startHz = kind === 'synth_kick' ? 155 : 132;
      osc.frequency.setValueAtTime(startHz, startTime);
      osc.frequency.exponentialRampToValueAtTime(44, startTime + 0.095);
      g.gain.setValueAtTime(0.32 * v, startTime);
      g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.12);
      osc.connect(g);
      connectWithPan(g, dest, 0, 0.02);
      osc.start(startTime);
      osc.stop(startTime + 0.13);
    } else if (kind === 'taiko') {
      // 夜市慶典溫厚大鼓
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, startTime);
      osc.frequency.exponentialRampToValueAtTime(64, startTime + 0.14);
      g.gain.setValueAtTime(0.34 * v, startTime);
      g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.17);
      osc.connect(g);
      connectWithPan(g, dest, -0.08, 0.18);
      osc.start(startTime);
      osc.stop(startTime + 0.18);
    } else if (kind === 'snare80s') {
      // Vice City 招牌柔和小鼓（帶 80s 殘響感）
      playSynthTone(195, startTime, 0.075, 'triangle', 0.18 * v, dest, 0, 0.06, 0.28, 0.003);
      playNoiseBurst(startTime, 0.11, 'bandpass', 2400, 1200, 0.8, 0.14 * v, dest, 0.06, 0.36);
    } else if (kind === 'wood') {
      playSynthTone(840, startTime, 0.038, 'sine', 0.17 * v, dest, 0, -0.26, 0.12, 0.003);
      playSynthTone(1260, startTime, 0.024, 'triangle', 0.07 * v, dest, 0, -0.26, 0.10, 0.003);
    } else if (kind === 'clap') {
      playNoiseBurst(startTime, 0.055, 'bandpass', 1800, 1400, 1.1, 0.10 * v, dest, 0.24, 0.24);
      playNoiseBurst(startTime + 0.012, 0.065, 'bandpass', 2100, 1500, 1.0, 0.08 * v, dest, -0.22, 0.24);
    } else if (kind === 'hihat') {
      playNoiseBurst(startTime, 0.036, 'highpass', 6200, 5600, 0.7, 0.052 * v, dest, 0.32, 0.08);
    } else if (kind === 'shaker') {
      playNoiseBurst(startTime, 0.048, 'highpass', 5200, 4800, 0.6, 0.055 * v, dest, -0.32, 0.10);
    } else if (kind === 'cymbal_soft') {
      playNoiseBurst(startTime, 0.18, 'highpass', 4800, 3600, 0.6, 0.065 * v, dest, 0.35, 0.32);
    }
  }

  // ==================== 高精準前瞻排程迴圈 ====================
  function scheduleLoop() {
    if (!isPlayingBGM || isPageHidden || !ctx || ctx.state !== 'running') return;
    const settings = window.KidsStorage ? window.KidsStorage.getSettings() : { musicOn: true };
    if (!settings.musicOn) return;

    applyIntensityParams(false);

    // 若使用者匯入了真實 Google Flow Music（.mp3/.wav/.ogg），交由音軌元素播放並保留濾波與語音閃避
    if (isUsingCustomFlow()) {
      syncCustomFlowPlayback();
      nextNoteTime = ctx.currentTime + 0.1;
      return;
    }

    const track = TRACKS[currentTrackIndex % TRACKS.length];
    const isFlowTrack = track.style === 'flow_kitchen';
    const activeFlowMood = isFlowTrack ? (FLOW_MOODS[flowMood] || FLOW_MOODS.sunny) : null;
    const effectiveTempo = activeFlowMood ? activeFlowMood.bpm : track.tempo;
    const effectiveLeadStyle = activeFlowMood ? activeFlowMood.leadStyle : track.style;
    const secPerBeat = 60 / effectiveTempo / 2; // 八分音符時長

    // 防止頁面休眠喚醒後發生音符瞬間擠壓爆音
    if (nextNoteTime < ctx.currentTime - 0.12) {
      nextNoteTime = ctx.currentTime + 0.04;
    }

    while (nextNoteTime < ctx.currentTime + 0.22) {
      // Google Flow 電台加入細膩 Neo-Soul 搖擺律動（奇數八分音符微延遲）
      const swingOffset = (isFlowTrack && stepIndex % 2 === 1) ? secPerBeat * 0.08 : 0;
      const noteTime = nextNoteTime + swingOffset;

      const mNote = track.melody[stepIndex % track.melody.length];
      if (mNote > 0) {
        const isChorus = isFlowTrack && (stepIndex % 128) >= 64 && (stepIndex % 128) < 96;
        playInstrumentNote(mNote, noteTime, secPerBeat * (isFlowTrack ? 1.06 : 0.94), effectiveLeadStyle, bgmGain, isChorus ? 1.08 : 1.0);
        if (isChorus && (stepIndex % 4 === 0)) {
          // 副歌柔和雙音和聲微光
          playSynthTone(mtof(mNote - 5), noteTime, secPerBeat * 0.82, 'sine', 0.085, bgmGain, 3, -0.28, 0.34, 0.008);
        }
      }

      // 精準和弦索引（每 4 個八分音符 = 半小節換一次和弦）
      const chordIdx = Math.floor(stepIndex / 4) % track.chords.length;
      const chordEntry = track.chords[chordIdx];
      const chordRoot = chordEntry[0];
      const chordQual = chordEntry[1];

      // 貝斯聲部（Flow 採放克切分、Synthwave 採滾動 8 分律動、其他每 2 步推進）
      if (isFlowTrack) {
        const bNote = track.bass[Math.floor(stepIndex / 2) % track.bass.length];
        if (bNote > 0) {
          const bStep = stepIndex % 8;
          if (bStep === 0 || bStep === 3 || bStep === 4 || bStep === 6) {
            playBassNote(bNote, noteTime, secPerBeat * (bStep === 3 ? 0.9 : 1.25), 'flow_kitchen');
          } else if (bStep === 7 && currentIntensity > 0.32) {
            playBassNote(bNote + 12, noteTime, secPerBeat * 0.65, 'flow_kitchen');
          }
        }
      } else if (track.style === 'synthwave') {
        const bNote = track.bass[Math.floor(stepIndex / 2) % track.bass.length];
        if (bNote > 0) {
          // 平靜時 4 分推進，熱血時（intensity > 0.35）升級為經典 80s 8分滾動貝斯！
          if (stepIndex % 2 === 0) {
            playBassNote(bNote, nextNoteTime, secPerBeat * 1.15, track.style);
          } else if (currentIntensity > 0.35) {
            playBassNote(bNote + 12, nextNoteTime, secPerBeat * 0.75, track.style);
          }
        }
      } else if (stepIndex % 2 === 0) {
        const bNote = track.bass[Math.floor(stepIndex / 2) % track.bass.length];
        if (bNote > 0) {
          playBassNote(bNote, nextNoteTime, secPerBeat * 1.5, track.style);
        }
      }

      // 寬廣立體聲和弦鋪底
      if (stepIndex % 4 === 0) {
        playChordPad(chordRoot, chordQual, nextNoteTime, secPerBeat * 3.6, track.padStyle);
      }

      // 動態高潮分軌：和聲立體聲琶音層（Adaptive Arp Stem）
      playAdaptiveArp(chordRoot, chordQual, stepIndex, noteTime, secPerBeat, track.style);

      // 基礎立體聲鼓組 ＋ 動態高潮加花打擊樂（Adaptive Percussion Stem：強度 >= 0.16 才排程，省效能且徹底零漏音）
      const beatInBar = stepIndex % 8;
      const energyPercActive = currentIntensity >= 0.16;
      if (track.drum === 'flow_groove') {
        const isLofi = flowMood === 'lofi';
        const isParty = flowMood === 'party';
        if (beatInBar === 0 || beatInBar === 3 || (isParty && beatInBar === 4)) {
          playToyDrum(isParty ? 'synth_kick' : 'kick', noteTime, bgmGain, beatInBar === 3 ? 0.74 : 0.96);
        }
        if (beatInBar === 2 || beatInBar === 6) {
          playToyDrum(isLofi ? 'wood' : 'clap', noteTime, bgmGain, isLofi ? 0.72 : 0.78);
          playToyDrum('wood', noteTime, bgmGain, 0.58);
        }
        if (beatInBar % 2 === 1) {
          playToyDrum(isLofi ? 'shaker' : 'hihat', noteTime, bgmGain, isLofi ? 0.65 : 0.78);
        } else if (isParty) {
          playToyDrum('shaker', noteTime, bgmGain, 0.52);
        }
        if (energyPercActive) {
          if (beatInBar === 2 || beatInBar === 6) playToyDrum('clap', noteTime, stemEnergyPercGain, 0.85);
          if (beatInBar === 5 || beatInBar === 7) playToyDrum('hihat', noteTime, stemEnergyPercGain, 0.82);
          if (stepIndex % 32 === 0) playToyDrum('cymbal_soft', noteTime, stemEnergyPercGain, 0.82);
        }
      } else if (track.drum === 'synthwave') {
        if (beatInBar === 0 || beatInBar === 4) playToyDrum('synth_kick', nextNoteTime, bgmGain, 1.0);
        if (beatInBar === 2 || beatInBar === 6) playToyDrum('snare80s', nextNoteTime, bgmGain, 0.95);
        if (beatInBar % 2 === 1) playToyDrum('hihat', nextNoteTime, bgmGain, 0.85);
        // 高潮動態鼓層：雙十六分切分與亮鈸
        if (energyPercActive) {
          if (beatInBar === 3 || beatInBar === 7) playToyDrum('hihat', nextNoteTime, stemEnergyPercGain, 0.9);
          if (beatInBar === 7) playToyDrum('synth_kick', nextNoteTime, stemEnergyPercGain, 0.72);
          if (stepIndex % 16 === 0) playToyDrum('cymbal_soft', nextNoteTime, stemEnergyPercGain, 0.85);
        }
      } else if (track.drum === 'electronic') {
        if (beatInBar === 0 || beatInBar === 4) playToyDrum('synth_kick', nextNoteTime, bgmGain, 0.92);
        if (beatInBar === 2 || beatInBar === 6) playToyDrum('wood', nextNoteTime, bgmGain, 0.85);
        if (beatInBar % 2 === 1) playToyDrum('shaker', nextNoteTime, bgmGain, 0.85);
        if (energyPercActive) {
          if (beatInBar === 2 || beatInBar === 6) playToyDrum('clap', nextNoteTime, stemEnergyPercGain, 0.8);
          if (beatInBar % 2 === 0) playToyDrum('hihat', nextNoteTime, stemEnergyPercGain, 0.75);
        }
      } else if (track.drum === 'festival') {
        // 寶島夜市歡樂慶典鼓陣
        if (beatInBar === 0 || beatInBar === 4) playToyDrum('taiko', nextNoteTime, bgmGain, 1.0);
        if (beatInBar === 2 || beatInBar === 5 || beatInBar === 6) playToyDrum('wood', nextNoteTime, bgmGain, 0.95);
        if (beatInBar === 3 || beatInBar === 7) playToyDrum('shaker', nextNoteTime, bgmGain, 0.8);
        if (energyPercActive) {
          if (beatInBar === 2 || beatInBar === 6) playToyDrum('clap', nextNoteTime, stemEnergyPercGain, 0.9);
          if (stepIndex % 16 === 0) playToyDrum('cymbal_soft', nextNoteTime, stemEnergyPercGain, 0.9);
        }
      } else if (track.drum === 'arcade' || track.drum === 'pop') {
        if (beatInBar === 0 || beatInBar === 4) playToyDrum('kick', nextNoteTime, bgmGain, 0.95);
        if (beatInBar === 2 || beatInBar === 6) playToyDrum('shaker', nextNoteTime, bgmGain, 0.9);
        if (beatInBar === 6) playToyDrum('wood', nextNoteTime, bgmGain, 0.9);
        if (energyPercActive) {
          if (beatInBar === 2 || beatInBar === 6) playToyDrum('clap', nextNoteTime, stemEnergyPercGain, 0.85);
          if (beatInBar % 2 === 1) playToyDrum('hihat', nextNoteTime, stemEnergyPercGain, 0.85);
        }
      } else if (track.drum === 'wood') {
        if (beatInBar === 0) playToyDrum('kick', nextNoteTime, bgmGain, 0.85);
        if (beatInBar === 2 || beatInBar === 5) playToyDrum('wood', nextNoteTime, bgmGain, 0.9);
        if (energyPercActive && (beatInBar === 3 || beatInBar === 7)) playToyDrum('shaker', nextNoteTime, stemEnergyPercGain, 0.85);
      } else if (track.drum === 'waltz') {
        if (beatInBar === 0 || beatInBar === 4) playToyDrum('kick', nextNoteTime, bgmGain, 0.65);
        if (beatInBar === 2 || beatInBar === 6) playToyDrum('shaker', nextNoteTime, bgmGain, 0.72);
        if (energyPercActive && (beatInBar === 3 || beatInBar === 7)) playToyDrum('wood', nextNoteTime, stemEnergyPercGain, 0.62);
      } else {
        if (beatInBar === 0 || beatInBar === 4) playToyDrum('shaker', nextNoteTime, bgmGain, 0.75);
        if (energyPercActive && (beatInBar === 2 || beatInBar === 6)) playToyDrum('hihat', nextNoteTime, stemEnergyPercGain, 0.65);
      }

      nextNoteTime += secPerBeat;
      stepIndex = (stepIndex + 1) % track.melody.length;
    }
  }

  function startBGM(trackIdx, forceTrack) {
    if (!ensureAudio()) return;
    syncVolumeFromSettings();
    const settings = window.KidsStorage ? window.KidsStorage.getSettings() : { musicOn: true, bgmMode: 'auto' };
    if (forceTrack && typeof trackIdx === 'number') {
      currentTrackIndex = Math.abs(Math.floor(trackIdx)) % TRACKS.length;
    } else if (typeof trackIdx === 'number' && settings.bgmMode === 'auto') {
      currentTrackIndex = Math.abs(Math.floor(trackIdx)) % TRACKS.length;
    } else if (!forceTrack && settings.bgmMode !== 'auto' && !isNaN(Number(settings.bgmMode))) {
      currentTrackIndex = Math.abs(Math.floor(Number(settings.bgmMode))) % TRACKS.length;
    }

    if (!settings.musicOn) {
      stopBGM();
      return;
    }

    if (!isPlayingBGM) {
      isPlayingBGM = true;
      stepIndex = 0;
      nextNoteTime = ctx.currentTime + 0.05;
      clearInterval(schedulerTimer);
      schedulerTimer = setInterval(scheduleLoop, 75);
    }
    applyIntensityParams(false);
    syncCustomFlowPlayback();
  }

  function stopBGM() {
    isPlayingBGM = false;
    wasPlayingBeforeHide = false;
    comboBoostIntensity = 0;
    clearInterval(schedulerTimer);
    schedulerTimer = null;
    syncCustomFlowPlayback();
  }

  function unlockOnFirstGesture() {
    ensureAudio();
    if (ctx && ctx.state === 'suspended' && !isPageHidden) {
      ctx.resume().then(() => {
        if (ctx) nextNoteTime = ctx.currentTime + 0.04;
      }).catch(() => {});
    }
    const settings = window.KidsStorage ? window.KidsStorage.getSettings() : { musicOn: true };
    if (settings.musicOn && !isPlayingBGM && !isPageHidden) {
      startBGM(currentTrackIndex);
    }
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pointerdown', unlockOnFirstGesture, { once: false, passive: true });
    window.addEventListener('touchstart', unlockOnFirstGesture, { once: false, passive: true });
    window.addEventListener('click', unlockOnFirstGesture, { once: false, passive: true });
    window.addEventListener('keydown', unlockOnFirstGesture, { once: false, passive: true });
  }

  // 連擊五聲音階計算（保留 2.2 秒連擊視窗 ＋ 自動平滑拉升音樂動態層次）
  function nextComboPitchRatio() {
    const now = Date.now();
    if (now - lastComboTs < 2200) {
      comboCount = Math.min(PENTA_RATIOS.length - 1, comboCount + 1);
    } else {
      comboCount = 0;
    }
    lastComboTs = now;

    // 連擊自動熱血推進（2 連擊起逐步喚醒高潮分軌）
    if (comboCount >= 1) {
      comboBoostIntensity = Math.max(comboBoostIntensity, clamp(0.28 + comboCount * 0.11, 0, 0.95));
      lastComboBoostDecayTs = now;
      applyIntensityParams(false);
    }
    return PENTA_RATIOS[comboCount];
  }

  // ==================== 對外 API（100% 向下相容 ＋ GTA 電台與動態分軌新介面） ====================
  window.KidsAudio = {
    TRACKS,
    unlock: ensureAudio,
    syncVolume: syncVolumeFromSettings,
    duckBGM,
    beginDuck,
    endDuck,

    getLastSfxTime() { return lastSfxTime; },
    getComboCount() { return Date.now() - lastComboTs < 2200 ? comboCount + 1 : 0; },

    // 新增：GTA 風格動態分軌強度控制（0~1）
    setIntensity(val) {
      if (typeof val !== 'number' || !isFinite(val)) return currentIntensity;
      manualIntensity = clamp(val, 0, 1);
      comboBoostIntensity = 0;
      applyIntensityParams(false);
      return Number(computeEffectiveIntensity().toFixed(2));
    },

    getIntensity() {
      return Number(computeEffectiveIntensity().toFixed(2));
    },

    // 新增：大廳電台 HUD 資訊介面
    getStationInfo() {
      const idx = Math.abs(currentTrackIndex) % TRACKS.length;
      const tr = TRACKS[idx];
      const isFlow = idx === FLOW_TRACK_INDEX;
      const fm = FLOW_MOODS[flowMood] || FLOW_MOODS.sunny;
      return {
        index: idx,
        total: TRACKS.length,
        name: (isFlow && customFlowName) ? `Flow 原聲：${customFlowName}` : tr.name,
        genre: tr.genre,
        bpm: isFlow ? fm.bpm : (tr.bpm || tr.tempo),
        intensity: Number(computeEffectiveIntensity().toFixed(2)),
        isFlow,
        flowMood: fm.id,
        customFlowName: customFlowName || ''
      };
    },

    // 新增：Google Flow Music 專屬 DJ 氛圍切換與真實音軌匯入（IndexedDB 離線持久化）
    FLOW_TRACK_INDEX,
    FLOW_MOODS,

    setFlowMood(moodId) {
      if (moodId && FLOW_MOODS[moodId]) {
        flowMood = moodId;
        if (customFlowAudioEl) {
          const rateMap = { sunny: 1.0, lofi: 0.94, party: 1.06, dream: 0.97 };
          try { customFlowAudioEl.playbackRate = rateMap[moodId] || 1.0; } catch (_) {}
        }
        applyIntensityParams(false);
      }
      return FLOW_MOODS[flowMood] || FLOW_MOODS.sunny;
    },

    getFlowMood() {
      return FLOW_MOODS[flowMood] || FLOW_MOODS.sunny;
    },

    getCustomFlowInfo() {
      return {
        hasCustom: Boolean(customFlowUrl),
        active: isUsingCustomFlow(),
        name: customFlowName || '',
        mood: flowMood
      };
    },

    importFlowAudioFile(file) {
      return new Promise((resolve, reject) => {
        if (!file || typeof file.size !== 'number') {
          reject(new Error('請選擇有效的音樂檔案（MP3、WAV 或 OGG）'));
          return;
        }
        if (file.size > 25 * 1024 * 1024) {
          reject(new Error('音樂檔案太大囉！請選擇 25 MB 以內的音訊檔'));
          return;
        }
        const okType = (file.type && file.type.startsWith('audio/')) || /\.(mp3|wav|ogg|m4a|flac|aac|webm)$/i.test(file.name || '');
        if (!okType) {
          reject(new Error('這個檔案不是音樂格式，請選擇 MP3、WAV、OGG 或 M4A'));
          return;
        }
        const cleanName = String(file.name || 'Google Flow Music').replace(/\.[^.]+$/, '').slice(0, 36);
        if (customFlowUrl) { try { URL.revokeObjectURL(customFlowUrl); } catch (_) {} }
        customFlowUrl = URL.createObjectURL(file);
        customFlowName = cleanName;

        if (!customFlowAudioEl && typeof Audio !== 'undefined') {
          customFlowAudioEl = new Audio();
          customFlowAudioEl.loop = true;
          customFlowAudioEl.preload = 'auto';
        }
        if (customFlowAudioEl) {
          customFlowAudioEl.src = customFlowUrl;
        }

        openFlowDB((db) => {
          if (db) {
            try {
              const tx = db.transaction(FLOW_IDB_STORE, 'readwrite');
              tx.objectStore(FLOW_IDB_STORE).put({ name: cleanName, blob: file, savedAt: Date.now() }, 'flow_kitchen');
            } catch (_) {}
          }
          currentTrackIndex = FLOW_TRACK_INDEX;
          startBGM(FLOW_TRACK_INDEX, true);
          syncCustomFlowPlayback();
          resolve({ name: cleanName, size: file.size });
        });
      });
    },

    clearCustomFlowAudio() {
      return new Promise((resolve) => {
        if (customFlowAudioEl && !customFlowAudioEl.paused) {
          try { customFlowAudioEl.pause(); } catch (_) {}
        }
        if (customFlowUrl) { try { URL.revokeObjectURL(customFlowUrl); } catch (_) {} }
        customFlowUrl = '';
        customFlowName = '';
        if (customFlowAudioEl) {
          try { customFlowAudioEl.removeAttribute('src'); customFlowAudioEl.load(); } catch (_) {}
        }
        openFlowDB((db) => {
          if (db) {
            try {
              const tx = db.transaction(FLOW_IDB_STORE, 'readwrite');
              tx.objectStore(FLOW_IDB_STORE).delete('flow_kitchen');
            } catch (_) {}
          }
          if (isPlayingBGM && ctx) {
            nextNoteTime = ctx.currentTime + 0.05;
          }
          syncCustomFlowPlayback();
          resolve(true);
        });
      });
    },

    startBGM(trackIdx) {
      if (typeof trackIdx === 'number') {
        const s = window.KidsStorage ? window.KidsStorage.getSettings() : { bgmMode: 'auto' };
        if (s.bgmMode === 'auto') currentTrackIndex = Math.abs(Math.floor(trackIdx)) % TRACKS.length;
      }
      startBGM(currentTrackIndex);
    },

    stopBGM,

    switchTrack(idx) {
      currentTrackIndex = Math.abs(Math.floor(idx || 0)) % TRACKS.length;
      stepIndex = 0;
      comboBoostIntensity = 0;
      if (isPlayingBGM && ctx) {
        // 電影級柔和轉台淡入淡出（90ms 平滑銜接不突兀）
        if (bgmSwitchGain) {
          try {
            const now = ctx.currentTime;
            bgmSwitchGain.gain.cancelScheduledValues(now);
            bgmSwitchGain.gain.setTargetAtTime(0.08, now, 0.025);
            bgmSwitchGain.gain.setTargetAtTime(1.0, now + 0.08, 0.055);
          } catch (_) {}
        }
        nextNoteTime = ctx.currentTime + 0.07;
        applyIntensityParams(false);
        syncCustomFlowPlayback();
      } else {
        startBGM(currentTrackIndex, true);
      }
      return TRACKS[currentTrackIndex].name;
    },

    getCurrentTrackName() {
      return TRACKS[currentTrackIndex % TRACKS.length].name;
    },

    // 樂器音符發聲（給彩虹木琴／鋼琴等音樂類遊戲使用，保持 100% 精準音準！）
    playNote(midiOrFreq, durationSec, waveType) {
      const s = window.KidsStorage ? window.KidsStorage.getSettings() : { sfxOn: true };
      if (s.sfxOn === false) return;
      if (!ensureAudio()) return;
      lastSfxTime = Date.now();
      const freq = midiOrFreq < 130 ? mtof(midiOrFreq) : midiOrFreq;
      const dur = durationSec || 0.40;
      const pan = clamp(((freq - 523.25) / 800) * 0.35, -0.4, 0.4);
      const t = ctx.currentTime;
      playSynthTone(freq, t, dur, waveType || 'triangle', 0.46, sfxGain, 0, pan, 0.28, 0.005);
      playSynthTone(freq * 2, t, dur * 0.42, 'sine', 0.14, sfxGain, 0, pan, 0.22, 0.004);
      playSynthTone(freq * 4, t, 0.032, 'sine', 0.05, sfxGain, 0, pan, 0.10, 0.003);
    },

    // ==================== 次世代 3A 擬音（Foley）多層次互動音效系統 ====================
    playSFX(name) {
      const s = window.KidsStorage ? window.KidsStorage.getSettings() : { sfxOn: true };
      if (s.sfxOn === false) return;
      if (!ensureAudio()) return;
      lastSfxTime = Date.now();

      const t = ctx.currentTime;
      const microDetune = organicDetune(16);
      const microMul = organicFreqMul(0.011);

      switch (name) {
        case 'hover':
          // 輕盈氣流木琴微觸感（極柔和不吵鬧）
          playSynthTone(760 * microMul, t, 0.042, 'sine', 0.10, sfxGain, microDetune, (Math.random() - 0.5) * 0.2, 0.14, 0.004);
          playNoiseBurst(t, 0.014, 'highpass', 3800, 2600, 0.9, 0.016, sfxGain, 0, 0.06);
          break;

        case 'click':
          // 任天堂 Switch / Toca Boca 級玩具木塊清脆三層點按
          playSynthTone(240 * microMul, t, 0.028, 'sine', 0.22, sfxGain, 0, 0, 0.04, 0.003);
          playSynthTone(620 * microMul, t, 0.052, 'sine', 0.30, sfxGain, microDetune, -0.06, 0.12, 0.004);
          playSynthTone(930 * microMul, t + 0.022, 0.062, 'triangle', 0.22, sfxGain, microDetune * 0.6, 0.06, 0.16, 0.004);
          playNoiseBurst(t, 0.012, 'bandpass', 2600, 1400, 2.0, 0.055, sfxGain, 0, 0.04);
          break;

        case 'pop': {
          // 連擊升調 Q 彈氣泡多層爆破（彈性上升氣泡 ＋ 氣壓啵瞬態 ＋ 星光微尾韻）
          const mul = nextComboPitchRatio();
          const pan = ((comboCount % 2 === 0 ? -1 : 1) * Math.min(0.32, comboCount * 0.06));
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(320 * mul * microMul, t);
          osc.frequency.exponentialRampToValueAtTime(1020 * mul * microMul, t + 0.082);
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.42, t + 0.006);
          g.gain.exponentialRampToValueAtTime(0.0008, t + 0.105);
          osc.connect(g);
          connectWithPan(g, sfxGain, pan, 0.22);
          osc.start(t);
          osc.stop(t + 0.115);

          // 氣泡瞬間破裂氣壓脆響
          playNoiseBurst(t + 0.012, 0.018, 'bandpass', 2200 * Math.min(1.8, mul), 950, 2.4, 0.095, sfxGain, pan, 0.12);
          playSynthTone(1360 * mul * microMul, t + 0.028, 0.055, 'sine', 0.15, sfxGain, microDetune, -pan * 0.5, 0.28, 0.004);
          break;
        }

        case 'jump': {
          // 星之卡比／任天堂彈性蓄力起跳滑音 ＋ 輕盈離地風聲
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(240 * microMul, t);
          osc.frequency.exponentialRampToValueAtTime(790 * microMul, t + 0.145);
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.38, t + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0008, t + 0.175);
          osc.connect(g);
          connectWithPan(g, sfxGain, 0, 0.16);
          osc.start(t);
          osc.stop(t + 0.185);

          playNoiseBurst(t, 0.055, 'bandpass', 900, 2400, 1.2, 0.075, sfxGain, 0, 0.12);
          playSynthTone(590 * microMul, t + 0.042, 0.085, 'sine', 0.16, sfxGain, microDetune, 0.08, 0.22, 0.005);
          break;
        }

        case 'bounce': {
          // 皮克斯果凍彈簧 Q 彈多段反彈（含低頻軟墊回彈感）
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(235 * microMul, t);
          osc.frequency.exponentialRampToValueAtTime(560 * microMul, t + 0.065);
          osc.frequency.exponentialRampToValueAtTime(350 * microMul, t + 0.12);
          osc.frequency.exponentialRampToValueAtTime(465 * microMul, t + 0.165);
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.42, t + 0.006);
          g.gain.exponentialRampToValueAtTime(0.0008, t + 0.185);
          osc.connect(g);
          connectWithPan(g, sfxGain, 0, 0.16);
          osc.start(t);
          osc.stop(t + 0.195);

          playSynthTone(145 * microMul, t, 0.055, 'sine', 0.24, sfxGain, 0, 0, 0.05, 0.004);
          break;
        }

        case 'slice': {
          // 3A 水果忍者擬音：立體聲揮刀破風 ＋ 水潤果肉切開脆響 ＋ 連切五聲音階刀鳴
          const mul = nextComboPitchRatio();
          const sweepPan = (comboCount % 2 === 0 ? -0.35 : 0.35);

          // 破風揮刀聲
          playNoiseBurst(t, 0.115, 'bandpass', 3000 * microMul, 620, 1.5, 0.24, sfxGain, sweepPan, 0.18);
          // 果肉清脆切開瞬態
          playNoiseBurst(t + 0.018, 0.042, 'highpass', 3600, 1800, 1.0, 0.12, sfxGain, -sweepPan * 0.4, 0.15);
          // 連切遞增音階亮音
          playSynthTone(640 * mul * microMul, t + 0.014, 0.088, 'triangle', 0.28, sfxGain, microDetune, sweepPan * 0.6, 0.24, 0.004);
          playSynthTone(1280 * mul * microMul, t + 0.025, 0.065, 'sine', 0.12, sfxGain, -microDetune, -sweepPan * 0.6, 0.30, 0.004);
          break;
        }

        case 'coin': {
          // 經典任天堂厚實閃亮金幣（連擊遞增五聲音階 ＋ 晶瑩金屬泛音 ＋ 立體聲殘響）
          const mul = nextComboPitchRatio();
          const pan = ((comboCount % 2 === 0 ? -0.18 : 0.18));
          playSynthTone(987.77 * mul * microMul, t, 0.082, 'sine', 0.38, sfxGain, microDetune * 0.4, pan, 0.22, 0.004);
          playSynthTone(1318.51 * mul * microMul, t + 0.068, 0.24, 'sine', 0.42, sfxGain, 0, -pan, 0.34, 0.004);
          playSynthTone(1975.53 * mul * microMul, t + 0.072, 0.15, 'triangle', 0.13, sfxGain, 4, pan * 0.5, 0.36, 0.004);
          break;
        }

        case 'star': {
          // 夢幻星星收集（比 coin 更璀璨的三音連擊星光滑音＋大廳星塵殘響）
          const mul = nextComboPitchRatio();
          const pan = ((comboCount % 2 === 0 ? -0.22 : 0.22));
          playSynthTone(880 * mul * microMul, t, 0.09, 'sine', 0.36, sfxGain, -3, -pan, 0.34, 0.004);
          playSynthTone(1174.66 * mul * microMul, t + 0.05, 0.12, 'sine', 0.34, sfxGain, 3, 0, 0.38, 0.004);
          playSynthTone(1760 * mul * microMul, t + 0.10, 0.26, 'sine', 0.32, sfxGain, 0, pan, 0.46, 0.005);
          playSynthTone(2637.02 * Math.min(1.6, mul), t + 0.12, 0.16, 'sine', 0.09, sfxGain, 5, -pan, 0.48, 0.004);
          break;
        }

        case 'correct': {
          // 歡樂豎琴木琴大九和弦立體聲展開琶音 ＋ 連對自動升調
          const mul = Math.min(1.5, nextComboPitchRatio());
          const notes = [523.25, 659.25, 783.99, 1046.5, 1174.66];
          notes.forEach((f, i) => {
            const pan = -0.35 + (i / (notes.length - 1)) * 0.7;
            playSynthTone(f * mul * microMul, t + i * 0.048, 0.22, 'triangle', 0.32, sfxGain, microDetune * 0.3, pan, 0.32, 0.005);
            playSynthTone(f * 2 * mul, t + i * 0.048, 0.09, 'sine', 0.08, sfxGain, 0, pan, 0.30, 0.004);
          });
          break;
        }

        case 'wrong':
          // 溫柔鼓勵紅木馬林巴雙音（完全不刺耳、絕不驚嚇小朋友！）
          comboCount = 0;
          comboBoostIntensity = Math.max(0, comboBoostIntensity * 0.35);
          playSynthTone(349.23 * microMul, t, 0.14, 'sine', 0.30, sfxGain, 0, -0.08, 0.18, 0.008);
          playSynthTone(698.46 * microMul, t, 0.045, 'triangle', 0.06, sfxGain, 0, -0.08, 0.12, 0.005);
          playSynthTone(293.66 * microMul, t + 0.115, 0.20, 'sine', 0.28, sfxGain, 0, 0.08, 0.22, 0.008);
          break;

        case 'splash': {
          // 擬真清涼水花四濺（立體聲水滴泡泡上揚 ＋ 柔和水霧飛濺）
          const drops = [380, 560, 790, 1080];
          drops.forEach((f, i) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const dt = t + i * 0.036;
            const pan = -0.32 + i * 0.22;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f * microMul, dt);
            osc.frequency.exponentialRampToValueAtTime(f * 1.48 * microMul, dt + 0.065);
            g.gain.setValueAtTime(0.001, dt);
            g.gain.linearRampToValueAtTime(0.24 - i * 0.03, dt + 0.006);
            g.gain.exponentialRampToValueAtTime(0.001, dt + 0.085);
            osc.connect(g);
            connectWithPan(g, sfxGain, pan, 0.34);
            osc.start(dt);
            osc.stop(dt + 0.095);
          });
          playNoiseBurst(t + 0.01, 0.16, 'bandpass', 1800, 900, 1.1, 0.14, sfxGain, 0, 0.38);
          break;
        }

        case 'magic': {
          // 電影級童話魔法棒星塵流光（8 音左右掃描風鈴 ＋ 天鵝絨和弦微光）
          const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1318.51, 1567.98];
          notes.forEach((f, i) => {
            const pan = -0.52 + (i / (notes.length - 1)) * 1.04;
            playSynthTone(f * microMul, t + i * 0.038, 0.24, 'sine', 0.24, sfxGain, (i % 2 ? 4 : -4), pan, 0.50, 0.005);
            playSynthTone(f * 2, t + i * 0.038 + 0.01, 0.11, 'sine', 0.07, sfxGain, 0, -pan * 0.5, 0.52, 0.005);
          });
          break;
        }

        case 'boom': {
          // 次世代卡通電影厚實爆破（飽滿低頻下潛 Sub-Punch ＋ 暖聲衝擊氣浪，對兒童耳朵完全不刺耳）
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(175 * microMul, t);
          osc.frequency.exponentialRampToValueAtTime(38, t + 0.26);
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.50, t + 0.007);
          g.gain.exponentialRampToValueAtTime(0.0008, t + 0.29);
          osc.connect(g);
          connectWithPan(g, sfxGain, 0, 0.18);
          osc.start(t);
          osc.stop(t + 0.30);

          // 中頻木桶衝擊感
          playSynthTone(125 * microMul, t, 0.12, 'triangle', 0.28, sfxGain, 0, 0, 0.14, 0.004);
          // 寬廣暖聲低通爆破氣浪
          playNoiseBurst(t, 0.25, 'lowpass', 950, 180, 0.9, 0.30, sfxGain, -0.14, 0.30);
          playNoiseBurst(t + 0.012, 0.23, 'lowpass', 820, 160, 0.9, 0.26, sfxGain, 0.14, 0.30);
          break;
        }

        case 'win': {
          // 3A 任天堂過關交響號角＋立體聲璀璨星光和弦綻放！
          // 輕快慶典定音鼓引導
          playToyDrum('taiko', t, sfxGain, 0.72);
          playToyDrum('taiko', t + 0.38, sfxGain, 0.88);

          const fanfare = [523.25, 659.25, 783.99, 1046.5];
          fanfare.forEach((f, i) => {
            const dt = t + i * 0.092;
            const pan = -0.24 + i * 0.16;
            playFilteredVoice({
              freq: f, startTime: dt, duration: 0.28, type: 'sawtooth',
              cutoffStart: 1200, cutoffEnd: 3200, cutoffTime: 0.06, q: 1.2,
              gain: 0.13, target: sfxGain, detune: -4, pan, reverb: 0.36, attack: 0.014
            });
            playSynthTone(f, dt, 0.28, 'triangle', 0.36, sfxGain, 4, -pan * 0.5, 0.32, 0.008);
            playSynthTone(f * 1.5, dt + 0.018, 0.16, 'sine', 0.12, sfxGain, 0, pan, 0.30, 0.006);
          });

          // 璀璨寬廣 Cmaj9 大和弦綻放＋星塵雨
          const finaleChord = [
            { f: 523.25, p: -0.42 },
            { f: 659.25, p: -0.18 },
            { f: 783.99, p: 0.18 },
            { f: 1046.5, p: 0.0 },
            { f: 1174.66, p: 0.42 },
            { f: 1318.51, p: -0.30 },
            { f: 1567.98, p: 0.30 }
          ];
          finaleChord.forEach((c, idx) => {
            playSynthTone(c.f, t + 0.39 + idx * 0.015, 0.68, 'sine', 0.21, sfxGain, idx % 2 ? 3 : -3, c.p, 0.48, 0.018);
          });
          break;
        }

        case 'slap': {
          // 拍拍烤雞超有手感 Q 彈三層擬音（軟彈低頻肉感 ＋ 手掌拍擊脆響 ＋ 連擊微升調啵音）
          const mul = Math.min(1.55, nextComboPitchRatio());
          const pan = (Math.random() - 0.5) * 0.24;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(215 * microMul, t);
          osc.frequency.exponentialRampToValueAtTime(78, t + 0.072);
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.46, t + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0008, t + 0.088);
          osc.connect(g);
          connectWithPan(g, sfxGain, pan, 0.08);
          osc.start(t);
          osc.stop(t + 0.095);

          // 手掌清脆拍打瞬態
          playNoiseBurst(t, 0.042, 'bandpass', 1550 * microMul, 620, 1.35, 0.30, sfxGain, pan, 0.14);
          // 可愛果凍回彈音
          playSynthTone(360 * mul * microMul, t + 0.014, 0.062, 'triangle', 0.19, sfxGain, microDetune, -pan * 0.5, 0.16, 0.004);
          break;
        }

        case 'sizzle': {
          // 滋滋烤雞熱油冒泡聲（立體聲柔和帶通油泡 ＋ 細碎高頻熱油聲，護耳不刺耳）
          playNoiseBurst(t, 0.22, 'bandpass', 3600 * microMul, 2400, 1.2, 0.11, sfxGain, -0.22, 0.20);
          playNoiseBurst(t + 0.03, 0.20, 'bandpass', 4100 * microMul, 2700, 1.3, 0.10, sfxGain, 0.22, 0.20);
          for (let i = 0; i < 3; i++) {
            playSynthTone((1200 + i * 320) * microMul, t + 0.02 + i * 0.045, 0.024, 'sine', 0.055, sfxGain, organicDetune(40), (i - 1) * 0.25, 0.14, 0.003);
          }
          break;
        }

        case 'cash': {
          // 收銀機轉換現金「刷鈔＋叮咚」爽快音效！
          playNoiseBurst(t, 0.065, 'bandpass', 2400, 3800, 1.4, 0.13, sfxGain, -0.18, 0.12);
          playSynthTone(987.77 * microMul, t + 0.03, 0.09, 'sine', 0.38, sfxGain, -2, -0.16, 0.28, 0.004);
          playSynthTone(1318.51 * microMul, t + 0.095, 0.22, 'sine', 0.44, sfxGain, 2, 0.16, 0.38, 0.004);
          playSynthTone(1661.22 * microMul, t + 0.145, 0.28, 'sine', 0.32, sfxGain, 0, 0, 0.44, 0.004);
          playSynthTone(2637.02 * microMul, t + 0.10, 0.16, 'triangle', 0.11, sfxGain, 4, 0.22, 0.42, 0.004);
          break;
        }

        case 'upgrade': {
          // 廚具／倍率升級亮晶晶音效（Fmaj9 上行四連音）
          const notes = [349.23, 440, 523.25, 659.25, 783.99];
          notes.forEach((f, i) => {
            const pan = -0.32 + i * 0.16;
            playSynthTone(f * microMul, t + i * 0.042, 0.18, 'triangle', 0.30, sfxGain, i % 2 ? 3 : -3, pan, 0.30, 0.005);
            playSynthTone(f * 2, t + i * 0.042, 0.08, 'sine', 0.09, sfxGain, 0, -pan * 0.4, 0.34, 0.004);
          });
          break;
        }

        case 'crit': {
          // 黃金大爆擊！（厚實重拍 ＋ 亮金鐘聲 ＋ 星芒雙高音）
          nextComboPitchRatio();
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(260 * microMul, t);
          osc.frequency.exponentialRampToValueAtTime(62, t + 0.12);
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.52, t + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0008, t + 0.14);
          osc.connect(g);
          connectWithPan(g, sfxGain, 0, 0.12);
          osc.start(t);
          osc.stop(t + 0.15);

          playNoiseBurst(t, 0.055, 'bandpass', 1900, 750, 1.1, 0.34, sfxGain, 0, 0.18);
          [783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
            playSynthTone(f * microMul, t + 0.015 + i * 0.032, 0.22, 'sine', 0.28, sfxGain, i % 2 ? 4 : -4, -0.3 + i * 0.2, 0.42, 0.004);
          });
          break;
        }

        case 'fever': {
          // 黃金 FEVER 時刻啟動號角！
          playToyDrum('taiko', t, sfxGain, 0.78);
          const climb = [523.25, 587.33, 659.25, 783.99, 1046.5, 1318.51];
          climb.forEach((f, i) => {
            const dt = t + i * 0.05;
            const pan = -0.38 + (i / (climb.length - 1)) * 0.76;
            playFilteredVoice({
              freq: f, startTime: dt, duration: 0.22, type: 'sawtooth',
              cutoffStart: 1300, cutoffEnd: 3800, cutoffTime: 0.05, q: 1.3,
              gain: 0.11, target: sfxGain, detune: i % 2 ? 4 : -4, pan, reverb: 0.38, attack: 0.008
            });
            playSynthTone(f * 2, dt, 0.16, 'sine', 0.08, sfxGain, 0, -pan * 0.5, 0.42, 0.004);
          });
          break;
        }

        case 'lose':
          // 溫柔擁抱加油下行木琴旋律（帶溫暖大調鼓勵尾音）
          comboCount = 0;
          comboBoostIntensity = 0;
          [440, 392, 349.23, 329.63].forEach((f, i) => {
            const pan = -0.15 + i * 0.1;
            playSynthTone(f, t + i * 0.135, 0.25, 'sine', 0.28, sfxGain, 0, pan, 0.28, 0.008);
            playSynthTone(f * 2, t + i * 0.135, 0.06, 'triangle', 0.05, sfxGain, 0, pan, 0.18, 0.005);
          });
          // 溫馨溫暖的 C 和弦鼓勵輕碰
          playSynthTone(261.63, t + 0.56, 0.36, 'sine', 0.18, sfxGain, 0, -0.12, 0.32, 0.015);
          playSynthTone(329.63, t + 0.58, 0.36, 'sine', 0.15, sfxGain, 0, 0.12, 0.32, 0.015);
          break;

        default:
          playSynthTone(620 * microMul, t, 0.085, 'sine', 0.26, sfxGain, microDetune, 0, 0.16, 0.005);
      }
    }
  };
})();
