/**
 * 歡樂百款兒童離線遊戲島 — 臺灣繁體中文電影級語音導讀引擎 (tts.js)
 * 專為看不懂字的幼稚園與國小小朋友設計：
 * 1. 自動挑選本機最佳臺灣正體中文語音 (zh-TW)
 * 2. 滑鼠指到或手指點到任何按鈕、遊戲卡片、或含有國字的元件時，100% 自動溫柔唸出繁體中文
 * 3. 與 audio.js 電影級音訊閃避（Audio Ducking）精準連動：依 utterance 實際起訖事件（onstart / onend / onerror）
 *    動態平滑退讓與回升背景音樂，連點按鈕絕不忽大忽小抽搐，並內建逾時防呆與網頁隱藏自動靜音保護！
 */
(function () {
  const synth = window.speechSynthesis || null;
  let preferredVoice = null;
  let hoverTimer = null;
  let lastSpokenText = '';
  let lastSpokenTime = 0;
  let importantLockUntil = 0;

  // 電影級音訊閃避令牌追蹤（確保連點切句時不抽搐、說完精準回升）
  let speechTokenSeq = 0;
  let activeSpeechToken = null;
  let duckSafetyTimer = null;

  // 注音符號對照可發音國字（確保所有作業系統 TTS 都能準確唸出注音讀音！）
  const BOPOMOFO_PRONOUNCE = {
    'ㄅ': '波', 'ㄆ': '坡', 'ㄇ': '摸', 'ㄈ': '佛',
    'ㄉ': '得', 'ㄊ': '特', 'ㄋ': '呢', 'ㄌ': '勒',
    'ㄍ': '哥', 'ㄎ': '科', 'ㄏ': '喝',
    'ㄐ': '基', 'ㄑ': '欺', 'ㄒ': '希',
    'ㄓ': '知', 'ㄔ': '吃', 'ㄕ': '詩', 'ㄖ': '日',
    'ㄗ': '資', 'ㄘ': '雌', 'ㄙ': '思',
    'ㄧ': '衣', 'ㄨ': '屋', 'ㄩ': '迂',
    'ㄚ': '阿', 'ㄛ': '喔', 'ㄜ': '鵝', 'ㄝ': '耶',
    'ㄞ': '哀', 'ㄟ': '欸', 'ㄠ': '熬', 'ㄡ': '歐',
    'ㄢ': '安', 'ㄣ': '恩', 'ㄤ': '昂', 'ㄥ': '鞥',
    'ㄦ': '兒'
  };

  function pickBestTwVoice() {
    if (!synth) return null;
    const voices = synth.getVoices() || [];
    if (!voices.length) return null;

    const priorities = [
      v => /zh[-_]?TW/i.test(v.lang) && /(HsiaoChen|HsiaoYu|Meijia|Google|Natural|Online)/i.test(v.name),
      v => /zh[-_]?TW/i.test(v.lang) && /(Hanhan|Yating|Taiwan|臺灣|台灣)/i.test(v.name),
      v => /zh[-_]?TW/i.test(v.lang),
      v => /zh[-_]?Hant/i.test(v.lang),
      v => /zh[-_]?HK/i.test(v.lang),
      v => /^zh/i.test(v.lang)
    ];

    for (const check of priorities) {
      const found = voices.find(check);
      if (found) return found;
    }
    return null;
  }

  function refreshVoices() {
    preferredVoice = pickBestTwVoice();
  }

  if (synth) {
    refreshVoices();
    if (typeof synth.onvoiceschanged !== 'undefined') {
      synth.onvoiceschanged = refreshVoices;
    }
  }

  function cleanTextForSpeech(raw) {
    if (!raw) return '';
    let str = String(raw).trim();

    str = str.replace(/[ㄅ-ㄩ]/g, ch => BOPOMOFO_PRONOUNCE[ch] || ch);
    str = str
      .replace(/×/g, '乘以')
      .replace(/÷/g, '除以')
      .replace(/−|－/g, '減')
      .replace(/\+/g, '加')
      .replace(/＝|=/g, '等於')
      .replace(/↔/g, '對');

    str = str.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}⭐🌟✨🎉🎈🎵🔊🗣️🏠🔄▶◀▲▼★☆♥♡✖✓✔🔇🎮🏆]/gu, ' ');
    str = str.replace(/\s+/g, ' ').trim();
    return str;
  }

  // ==================== 與 audio.js 電影級音訊閃避精準銜接 ====================
  function notifyDuckStart(token, estMs, isHover) {
    clearTimeout(duckSafetyTimer);
    const holdMs = Math.min(9500, Math.max(1200, estMs + 1400));
    const duckDepth = isHover ? 0.36 : 0.28;

    if (window.KidsAudio) {
      if (typeof window.KidsAudio.beginDuck === 'function') {
        window.KidsAudio.beginDuck(token, duckDepth, holdMs);
      } else if (typeof window.KidsAudio.duckBGM === 'function') {
        window.KidsAudio.duckBGM(estMs + 300);
      }
    }

    // 保底逾時保護：若瀏覽器系統語音引擎偶發漏掉 onend，仍確保背景音樂自然回升
    duckSafetyTimer = setTimeout(() => {
      if (activeSpeechToken === token) {
        notifyDuckEnd(token, 120);
      }
    }, holdMs);
  }

  function notifyDuckEnd(token, releaseDelayMs) {
    if (token && activeSpeechToken && token !== activeSpeechToken) {
      // 已被新一句語音接管，只清掉舊 token，絕不中斷新一句的閃避保護
      if (window.KidsAudio && typeof window.KidsAudio.endDuck === 'function') {
        window.KidsAudio.endDuck(token, releaseDelayMs);
      }
      return;
    }

    clearTimeout(duckSafetyTimer);
    const targetToken = token || activeSpeechToken;
    activeSpeechToken = null;
    if (window.KidsAudio && typeof window.KidsAudio.endDuck === 'function') {
      window.KidsAudio.endDuck(targetToken, typeof releaseDelayMs === 'number' ? releaseDelayMs : 130);
    }
  }

  function speakInternal(text, options) {
    const opts = options || {};
    const settings = window.KidsStorage ? window.KidsStorage.getSettings() : { ttsOn: true, volume: 0.75 };
    if (!settings.ttsOn && !opts.ignoreSetting) return false;
    if (!synth) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;

    const cleaned = cleanTextForSpeech(text);
    if (!cleaned) return false;

    const now = Date.now();
    if (opts.isHover && now < importantLockUntil) {
      return false;
    }
    if (!opts.force && cleaned === lastSpokenText && now - lastSpokenTime < 450) {
      return false;
    }

    lastSpokenText = cleaned;
    lastSpokenTime = now;

    const rate = typeof opts.rate === 'number' ? opts.rate : 0.98;
    const estMs = Math.min(6800, Math.max(900, Math.round((cleaned.length * 195) / Math.max(0.75, rate))));
    if (opts.priority === 'high') {
      importantLockUntil = now + Math.min(3600, estMs);
    }

    // 先建立新閃避令牌再釋放前一個，確保連點按鈕時背景音樂平順維持退讓而不抽搐
    const prevToken = activeSpeechToken;
    const myToken = 'tts_' + (++speechTokenSeq);
    activeSpeechToken = myToken;
    notifyDuckStart(myToken, estMs, Boolean(opts.isHover));
    if (prevToken && window.KidsAudio && typeof window.KidsAudio.endDuck === 'function') {
      window.KidsAudio.endDuck(prevToken, 0);
    }

    try {
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(cleaned);
      if (!preferredVoice) refreshVoices();
      if (preferredVoice) {
        utter.voice = preferredVoice;
        utter.lang = preferredVoice.lang || 'zh-TW';
      } else {
        utter.lang = 'zh-TW';
      }
      utter.rate = rate;
      utter.pitch = typeof opts.pitch === 'number' ? opts.pitch : 1.08;
      utter.volume = Math.min(1, Math.max(0.25, typeof settings.volume === 'number' ? settings.volume : 0.88));

      // 依真實語音播放生命週期精準銜接背景音樂閃避與回升
      utter.onstart = function () {
        if (activeSpeechToken === myToken) {
          notifyDuckStart(myToken, estMs, Boolean(opts.isHover));
        }
      };
      utter.onend = function () {
        notifyDuckEnd(myToken, 130);
      };
      utter.onerror = function () {
        notifyDuckEnd(myToken, 90);
      };

      synth.speak(utter);
      return true;
    } catch (err) {
      notifyDuckEnd(myToken, 60);
      console.warn('語音播放失敗：', err);
      return false;
    }
  }

  function scheduleHoverSpeak(text) {
    const settings = window.KidsStorage ? window.KidsStorage.getSettings() : { ttsOn: true, hoverSpeak: true };
    if (!settings.ttsOn || settings.hoverSpeak === false) return;
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => {
      speakInternal(text, { isHover: true, rate: 1.02, pitch: 1.08 });
    }, 160);
  }

  function extractReadableDomText(el) {
    if (!el || el.tagName === 'CANVAS' || el.tagName === 'INPUT') return '';
    const explicit = el.getAttribute && el.getAttribute('data-speak');
    if (explicit) return explicit;
    // 若點到任何按鈕、標籤、標題或含有國字的元件，自動提取它的繁體中文文字來唸！
    const btnOrLabel = el.closest ? el.closest('button, label, .toy-btn, .filter-pill, .lv-tile, .dpad-btn, .game-card, .recent-chip, .stat-pill, h1, h2, h3, p, span') : null;
    if (!btnOrLabel) return '';
    const nestedSpeak = btnOrLabel.getAttribute && btnOrLabel.getAttribute('data-speak');
    if (nestedSpeak) return nestedSpeak;
    const txt = (btnOrLabel.textContent || '').trim();
    if (txt && txt.length <= 80 && /[\u4e00-\u9fffㄅ-ㄩ0-9A-Za-z]/.test(txt)) {
      return txt;
    }
    return '';
  }

  let lastHoveredEl = null;
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('mouseover', function (e) {
      const target = e.target && e.target.closest ? e.target.closest('[data-speak]') : null;
      if (!target || target === lastHoveredEl) return;
      lastHoveredEl = target;
      const text = target.getAttribute('data-speak');
      if (text) scheduleHoverSpeak(text);
    }, { passive: true });

    document.addEventListener('mouseout', function (e) {
      if (lastHoveredEl && (!e.relatedTarget || !lastHoveredEl.contains(e.relatedTarget))) {
        lastHoveredEl = null;
        clearTimeout(hoverTimer);
      }
    }, { passive: true });

    // 全站點擊自動唸出：點到任何按鈕、標題、或帶有國字的元素都會立刻用繁體中文唸出來＋清脆按鈕音效！
    document.addEventListener('pointerdown', function (e) {
      const rawTarget = e.target;
      if (!rawTarget || rawTarget.tagName === 'CANVAS') return;
      const speakTarget = rawTarget.closest ? rawTarget.closest('[data-speak]') : null;
      if (speakTarget && speakTarget.getAttribute('data-speak-click') === 'false') return;

      const text = speakTarget ? speakTarget.getAttribute('data-speak') : extractReadableDomText(rawTarget);
      if (text) {
        clearTimeout(hoverTimer);
        speakInternal(text, { force: true, rate: 1.0, pitch: 1.08 });
        if (window.KidsAudio && rawTarget.closest && rawTarget.closest('button, .toy-btn, .filter-pill, .lv-tile, .dpad-btn')) {
          window.KidsAudio.playSFX('click');
        }
      }
    }, { passive: true });
  }

  // 網頁隱藏／關閉時同步靜音切斷語音並釋放音樂閃避，避免背景繼續朗讀
  function stopSpeechForBackground() {
    clearTimeout(hoverTimer);
    clearTimeout(duckSafetyTimer);
    if (synth) {
      try { synth.cancel(); } catch (_) {}
    }
    notifyDuckEnd(activeSpeechToken, 0);
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopSpeechForBackground();
    });
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pagehide', stopSpeechForBackground);
    window.addEventListener('beforeunload', stopSpeechForBackground);
  }

  const PRAISE_PHRASES = [
    '哇！你好棒喔！順利過關囉！',
    '太厲害了！給你三顆大星星！',
    '答對囉！你真是聰明的小天才！',
    '耶！挑戰成功！我們往下一關出發吧！',
    '表現超棒！拍拍手！'
  ];

  const ENCOURAGE_PHRASES = [
    '沒關係，再試一次一定可以的！',
    '差一點點喔，加油加油！',
    '別灰心，我們再挑戰一次吧！'
  ];

  window.KidsTTS = {
    speak(text, opts) {
      clearTimeout(hoverTimer);
      return speakInternal(text, Object.assign({ priority: 'high' }, opts));
    },
    hoverSpeak(text) {
      scheduleHoverSpeak(text);
    },
    getLastSpeakTime() {
      return lastSpokenTime;
    },
    praise() {
      const msg = PRAISE_PHRASES[Math.floor(Math.random() * PRAISE_PHRASES.length)];
      this.speak(msg, { priority: 'high', pitch: 1.14, rate: 1.0 });
      return msg;
    },
    encourage() {
      const msg = ENCOURAGE_PHRASES[Math.floor(Math.random() * ENCOURAGE_PHRASES.length)];
      this.speak(msg, { priority: 'high', pitch: 1.05, rate: 0.96 });
      return msg;
    },
    stop() {
      clearTimeout(hoverTimer);
      if (synth) {
        try { synth.cancel(); } catch (_) {}
      }
      notifyDuckEnd(activeSpeechToken, 60);
    }
  };
})();
