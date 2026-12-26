/**
 * 100% Web Audio API 即時合成遊戲音效與韓國流行舞曲節拍器（v10.0）
 * - 零外部音檔依賴、零版權疑慮、零載入延遲
 * - 針對小朋友與家庭玩家調校清脆圓潤音色（內建動態壓縮防爆音）
 * - 內建三首動感 K-Pop 合成器鼓機＋貝斯線＋主旋律節拍器：
 *   1. kpop_gangnam（132 BPM 電音騎馬律動）
 *   2. kpop_apt（148 BPM 拍手洗腦龐克流行節拍）
 *   3. kpop_idol（124 BPM 青春迪斯可放克偶像律動）
 */

const SFX_MUTE_STORAGE_KEY = 'nordic_v10_game_sfx_muted';

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 三首 K-Pop 舞曲與歡慶動作的原創合成器編曲表（16 步為一小節，共 32 步循環）
const DANCE_PATTERNS = {
  kpop_gangnam: {
    bpm: 132,
    swing: 0.02,
    // 132 BPM 動感電音騎馬舞：B 小調八度跳躍 Electro Bass + 切分電音 Riff
    kick:  [1, 0, 0, 0,  1, 0, 0, 0,  1, 0, 0, 0,  1, 0, 1, 0,  1, 0, 0, 0,  1, 0, 0, 0,  1, 0, 1, 0,  1, 1, 0, 1],
    clap:  [0, 0, 0, 0,  1, 0, 0, 0,  0, 0, 0, 0,  1, 0, 0, 0,  0, 0, 0, 0,  1, 0, 0, 0,  0, 0, 0, 0,  1, 0, 1, 0],
    hat:   [0, 0, 1, 0,  0, 0, 1, 0,  0, 0, 1, 1,  0, 0, 1, 0,  0, 0, 1, 0,  0, 0, 1, 0,  0, 0, 1, 1,  0, 1, 1, 1],
    bass:  [47, 0, 59, 47, 0, 47, 59, 0,  47, 0, 59, 47, 0, 50, 52, 54,  43, 0, 55, 43, 0, 45, 57, 0,  47, 0, 59, 47, 54, 52, 50, 47],
    lead:  [71, 71, 0, 71, 74, 0, 71, 0,  69, 0, 66, 69, 71, 0, 0, 0,   71, 71, 0, 74, 76, 0, 74, 71,  69, 71, 69, 66, 71, 0, 83, 0],
    leadWave: 'sawtooth',
  },
  kpop_apt: {
    bpm: 148,
    swing: 0.0,
    // 148 BPM 拍手洗腦流行節拍：啦啦隊雙拍重踏 + 俏皮交叉手高音旋律
    kick:  [1, 0, 1, 0,  0, 0, 1, 0,  1, 0, 1, 0,  0, 0, 0, 0,  1, 0, 1, 0,  0, 0, 1, 0,  1, 0, 0, 1,  0, 1, 0, 0],
    clap:  [0, 0, 0, 0,  1, 0, 0, 1,  0, 0, 0, 0,  1, 0, 1, 0,  0, 0, 0, 0,  1, 0, 0, 1,  0, 0, 0, 0,  1, 1, 0, 1],
    hat:   [1, 0, 1, 0,  1, 0, 1, 0,  1, 0, 1, 0,  1, 0, 1, 0,  1, 0, 1, 0,  1, 0, 1, 0,  1, 0, 1, 0,  1, 1, 1, 1],
    bass:  [48, 0, 48, 0, 55, 0, 48, 0,  53, 0, 53, 0, 55, 0, 55, 0,  57, 0, 57, 0, 52, 0, 52, 0,  53, 0, 55, 0, 48, 0, 60, 0],
    lead:  [76, 0, 76, 79, 0, 76, 72, 0,  74, 0, 74, 76, 0, 72, 0, 0,  76, 0, 76, 79, 0, 81, 79, 76, 74, 76, 74, 72, 72, 0, 84, 0],
    leadWave: 'square',
  },
  kpop_idol: {
    bpm: 124,
    swing: 0.03,
    // 124 BPM 青春迪斯可放克偶像風：陽光大調七和弦彈跳律動
    kick:  [1, 0, 0, 0,  1, 0, 0, 0,  1, 0, 0, 0,  1, 0, 0, 1,  1, 0, 0, 0,  1, 0, 0, 0,  1, 0, 0, 1,  1, 0, 1, 0],
    clap:  [0, 0, 0, 0,  1, 0, 0, 0,  0, 0, 0, 1,  1, 0, 0, 0,  0, 0, 0, 0,  1, 0, 0, 0,  0, 0, 0, 1,  1, 0, 0, 1],
    hat:   [1, 1, 1, 0,  1, 0, 1, 1,  1, 0, 1, 0,  1, 0, 1, 1,  1, 1, 1, 0,  1, 0, 1, 1,  1, 0, 1, 0,  1, 1, 1, 1],
    bass:  [50, 0, 50, 62, 0, 50, 57, 0,  47, 0, 47, 59, 0, 47, 54, 0,  43, 0, 43, 55, 0, 43, 50, 0,  45, 0, 45, 57, 52, 54, 57, 59],
    lead:  [74, 0, 78, 81, 0, 78, 74, 0,  76, 78, 76, 74, 71, 0, 74, 0,  79, 0, 78, 74, 0, 71, 74, 78, 81, 0, 78, 81, 86, 0, 0, 0],
    leadWave: 'triangle',
  },
};

export class GameAudioSfx {
  constructor({ initialVolume = 0.48, onMuteChange = null } = {}) {
    this.masterVolume = initialVolume;
    this.onMuteChange = onMuteChange;
    this.muted = this._loadSavedMute();

    this._ctx = null;
    this._masterGain = null;
    this._compressor = null;
    this._noiseBuffer = null;

    this._activeDanceId = null;
    this._danceTimer = null;
    this._danceStep = 0;
    this._nextStepTime = 0;
    this._danceBus = null;
  }

  _loadSavedMute() {
    try {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(SFX_MUTE_STORAGE_KEY) === '1';
      }
    } catch {}
    return false;
  }

  _saveMutePref() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SFX_MUTE_STORAGE_KEY, this.muted ? '1' : '0');
      }
    } catch {}
  }

  _ensureContext() {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this._ctx) {
      try {
        this._ctx = new AudioCtx();
        this._compressor = this._ctx.createDynamicsCompressor();
        this._compressor.threshold.value = -14;
        this._compressor.knee.value = 18;
        this._compressor.ratio.value = 4;
        this._compressor.attack.value = 0.004;
        this._compressor.release.value = 0.14;

        this._masterGain = this._ctx.createGain();
        this._masterGain.gain.value = this.muted ? 0 : this.masterVolume;
        this._compressor.connect(this._masterGain);
        this._masterGain.connect(this._ctx.destination);

        this._noiseBuffer = this._buildNoiseBuffer(this._ctx);
      } catch {
        return null;
      }
    }

    if (this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }
    return this._ctx;
  }

  _buildNoiseBuffer(ctx) {
    const length = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  isMuted() {
    return this.muted;
  }

  setMuted(muted) {
    const next = Boolean(muted);
    this.muted = next;
    this._saveMutePref();
    if (this._masterGain && this._ctx) {
      const now = this._ctx.currentTime;
      this._masterGain.gain.cancelScheduledValues(now);
      this._masterGain.gain.setTargetAtTime(next ? 0 : this.masterVolume, now, 0.025);
    }
    if (next && this._danceTimer) {
      this._clearDanceScheduler();
    } else if (!next && this._activeDanceId && !this._danceTimer) {
      const resumeId = this._activeDanceId;
      this._activeDanceId = null;
      this.startDanceMusic(resumeId);
    }
    this.onMuteChange?.(this.muted);
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  setMasterVolume(vol) {
    if (!Number.isFinite(vol)) return this.masterVolume;
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this._masterGain && this._ctx && !this.muted) {
      this._masterGain.gain.setTargetAtTime(this.masterVolume, this._ctx.currentTime, 0.03);
    }
    return this.masterVolume;
  }

  _playTone({
    type = 'sine',
    freq = 440,
    endFreq = null,
    startTime = null,
    duration = 0.12,
    gain = 0.24,
    attack = 0.006,
    filterFreq = null,
    dest = null,
  }) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const t0 = startTime ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (Number.isFinite(endFreq) && endFreq > 20) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration);
    }

    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    const outNode = dest || this._compressor;
    if (Number.isFinite(filterFreq)) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, t0);
      osc.connect(filter);
      filter.connect(env);
    } else {
      osc.connect(env);
    }
    env.connect(outNode);

    osc.start(t0);
    osc.stop(t0 + duration + 0.015);
  }

  _playNoise({
    startTime = null,
    duration = 0.08,
    gain = 0.16,
    filterType = 'bandpass',
    freqStart = 1800,
    freqEnd = null,
    q = 1.2,
    dest = null,
  }) {
    const ctx = this._ensureContext();
    if (!ctx || !this._noiseBuffer) return;
    const t0 = startTime ?? ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, t0);
    if (Number.isFinite(freqEnd) && freqEnd > 40) {
      filter.frequency.exponentialRampToValueAtTime(freqEnd, t0 + duration);
    }

    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(dest || this._compressor);

    src.start(t0);
    src.stop(t0 + duration + 0.015);
  }

  // ---------- 15 款遊戲互動即時合成音效 ----------
  playJump() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this._playTone({ type: 'triangle', freq: 235, endFreq: 560, startTime: now, duration: 0.13, gain: 0.24 });
    this._playTone({ type: 'sine', freq: 340, endFreq: 740, startTime: now + 0.02, duration: 0.11, gain: 0.14 });
  }

  playCrouch() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this._playTone({ type: 'sine', freq: 210, endFreq: 128, startTime: now, duration: 0.075, gain: 0.16 });
    this._playNoise({ startTime: now, duration: 0.055, gain: 0.07, filterType: 'lowpass', freqStart: 950, freqEnd: 420 });
  }

  playCoin(combo = 0) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const step = Math.min(12, Math.max(0, Math.floor(combo)));
    const baseMidi = 83 + step * 0.5; // B5 往上隨連擊清脆爬升
    const f1 = midiToFreq(baseMidi);
    const f2 = midiToFreq(baseMidi + 5); // 完全四度經典金幣叮噹
    this._playTone({ type: 'sine', freq: f1, startTime: now, duration: 0.08, gain: 0.24 });
    this._playTone({ type: 'triangle', freq: f2, startTime: now + 0.062, duration: 0.22, gain: 0.26 });
  }

  playEmerald() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [84, 88, 91, 96]; // C6 - E6 - G6 - C7 水晶泛音琶音
    notes.forEach((m, idx) => {
      this._playTone({
        type: 'triangle',
        freq: midiToFreq(m),
        startTime: now + idx * 0.052,
        duration: 0.22,
        gain: 0.22,
      });
      this._playTone({
        type: 'sine',
        freq: midiToFreq(m + 12),
        startTime: now + idx * 0.052,
        duration: 0.16,
        gain: 0.08,
      });
    });
  }

  playPowerup(type = 'speed') {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes =
      type === 'apple' || type === 'shield'
        ? [72, 76, 79, 83, 88]
        : [74, 78, 81, 86, 90, 93];
    notes.forEach((m, idx) => {
      this._playTone({
        type: 'square',
        freq: midiToFreq(m),
        startTime: now + idx * 0.045,
        duration: 0.15,
        gain: 0.15,
        filterFreq: 3200,
      });
    });
  }

  playBouncePad() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // 史萊姆果凍彈性滑音
    this._playTone({ type: 'sine', freq: 155, endFreq: 680, startTime: now, duration: 0.18, gain: 0.28 });
    this._playTone({ type: 'triangle', freq: 280, endFreq: 890, startTime: now + 0.07, duration: 0.22, gain: 0.22 });
  }

  playLuckyBlock() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this._playTone({ type: 'triangle', freq: 320, endFreq: 180, startTime: now, duration: 0.08, gain: 0.26 });
    const sparkle = [79, 83, 86, 91, 95];
    sparkle.forEach((m, i) => {
      this._playTone({
        type: 'sine',
        freq: midiToFreq(m),
        startTime: now + 0.04 + i * 0.038,
        duration: 0.18,
        gain: 0.20,
      });
    });
  }

  playSwordSwing() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this._playNoise({
      startTime: now,
      duration: 0.13,
      gain: 0.22,
      filterType: 'bandpass',
      freqStart: 1250,
      freqEnd: 340,
      q: 1.8,
    });
    this._playTone({ type: 'sine', freq: 380, endFreq: 170, startTime: now, duration: 0.10, gain: 0.11 });
  }

  playBonkHit() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // 滑稽可愛泡棉劍「啵咚！」音效
    this._playTone({ type: 'triangle', freq: 360, endFreq: 150, startTime: now, duration: 0.11, gain: 0.28 });
    this._playTone({ type: 'sine', freq: 520, endFreq: 860, startTime: now + 0.045, duration: 0.13, gain: 0.20 });
    this._playTone({ type: 'sine', freq: 1180, startTime: now + 0.09, duration: 0.14, gain: 0.14 });
  }

  playShopBuy() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this._playTone({ type: 'triangle', freq: 587.33, startTime: now, duration: 0.09, gain: 0.22 });
    this._playTone({ type: 'triangle', freq: 880, startTime: now + 0.075, duration: 0.11, gain: 0.24 });
    this._playTone({ type: 'sine', freq: 1174.66, startTime: now + 0.15, duration: 0.28, gain: 0.26 });
  }

  playFirework() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // 升空咻聲 + 璀璨炸開星光
    this._playTone({ type: 'sine', freq: 360, endFreq: 1240, startTime: now, duration: 0.22, gain: 0.16 });
    this._playNoise({
      startTime: now + 0.20,
      duration: 0.34,
      gain: 0.26,
      filterType: 'bandpass',
      freqStart: 2200,
      freqEnd: 520,
      q: 0.9,
    });
    [91, 95, 98, 103].forEach((m, idx) => {
      this._playTone({
        type: 'sine',
        freq: midiToFreq(m),
        startTime: now + 0.22 + idx * 0.04,
        duration: 0.24,
        gain: 0.12,
      });
    });
  }

  playRedLightWarning() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // 123 木頭人轉頭提示雙音「嗶・嗶・叮！」
    this._playTone({ type: 'square', freq: 659.25, startTime: now, duration: 0.09, gain: 0.18, filterFreq: 2400 });
    this._playTone({ type: 'square', freq: 659.25, startTime: now + 0.13, duration: 0.09, gain: 0.18, filterFreq: 2400 });
    this._playTone({ type: 'triangle', freq: 987.77, startTime: now + 0.26, duration: 0.22, gain: 0.26 });
  }

  playGreenLightGo() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [79, 83, 86].forEach((m, i) => {
      this._playTone({
        type: 'triangle',
        freq: midiToFreq(m),
        startTime: now + i * 0.07,
        duration: i === 2 ? 0.24 : 0.08,
        gain: 0.24,
      });
    });
  }

  playStageClear() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // 勝利過關三星皇家歡慶旋律：C5 - E5 - G5 - C6 - G5 - C6
    const fanfare = [
      { m: 72, t: 0.00, d: 0.12 },
      { m: 76, t: 0.11, d: 0.12 },
      { m: 79, t: 0.22, d: 0.12 },
      { m: 84, t: 0.34, d: 0.22 },
      { m: 79, t: 0.56, d: 0.12 },
      { m: 84, t: 0.69, d: 0.46 },
    ];
    for (const n of fanfare) {
      this._playTone({
        type: 'sawtooth',
        freq: midiToFreq(n.m),
        startTime: now + n.t,
        duration: n.d,
        gain: 0.19,
        filterFreq: 2800,
      });
      this._playTone({
        type: 'triangle',
        freq: midiToFreq(n.m + 12),
        startTime: now + n.t,
        duration: n.d,
        gain: 0.09,
      });
    }
  }

  playStageFail() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // 溫和俏皮下滑三音，鼓勵小朋友再挑戰一次
    const notes = [76, 73, 70, 67];
    notes.forEach((m, idx) => {
      this._playTone({
        type: 'triangle',
        freq: midiToFreq(m),
        endFreq: idx === 3 ? midiToFreq(m - 2) : null,
        startTime: now + idx * 0.14,
        duration: idx === 3 ? 0.34 : 0.13,
        gain: 0.20,
      });
    });
  }

  // ---------- K-Pop 合成器鼓機與貝斯旋律節拍器 ----------
  startDanceMusic(emoteId) {
    const patternKey = DANCE_PATTERNS[emoteId] ? emoteId : 'kpop_idol';
    this._activeDanceId = emoteId;
    if (this.muted) return;

    const ctx = this._ensureContext();
    if (!ctx) return;

    this._clearDanceScheduler();

    this._danceBus = ctx.createGain();
    this._danceBus.gain.setValueAtTime(0.001, ctx.currentTime);
    this._danceBus.gain.linearRampToValueAtTime(0.78, ctx.currentTime + 0.08);
    this._danceBus.connect(this._compressor);

    const pattern = DANCE_PATTERNS[patternKey];
    this._danceStep = 0;
    this._nextStepTime = ctx.currentTime + 0.03;

    const stepSec = 60 / pattern.bpm / 4; // 16 分音符步長
    const scheduleAheadSec = 0.14;

    const tick = () => {
      if (!this._ctx || !this._danceBus || this.muted) return;
      while (this._nextStepTime < this._ctx.currentTime + scheduleAheadSec) {
        const stepIdx = this._danceStep % 32;
        const swingOffset = stepIdx % 2 === 1 ? stepSec * (pattern.swing || 0) : 0;
        this._scheduleDanceStep(pattern, stepIdx, this._nextStepTime + swingOffset, stepSec);
        this._nextStepTime += stepSec;
        this._danceStep += 1;
      }
    };

    tick();
    this._danceTimer = setInterval(tick, 40);
  }

  _scheduleDanceStep(pattern, stepIdx, t, stepSec) {
    const bus = this._danceBus;
    if (!bus) return;

    // 1. 電子大鼓 Kick
    if (pattern.kick[stepIdx]) {
      this._playTone({
        type: 'sine',
        freq: 148,
        endFreq: 42,
        startTime: t,
        duration: 0.14,
        gain: 0.38,
        attack: 0.002,
        dest: bus,
      });
    }

    // 2. 拍手小鼓 Clap / Snare
    if (pattern.clap[stepIdx]) {
      this._playNoise({
        startTime: t,
        duration: 0.095,
        gain: 0.22,
        filterType: 'bandpass',
        freqStart: 1650,
        freqEnd: 1100,
        q: 1.1,
        dest: bus,
      });
      this._playTone({
        type: 'triangle',
        freq: 240,
        endFreq: 130,
        startTime: t,
        duration: 0.06,
        gain: 0.14,
        dest: bus,
      });
    }

    // 3. 清脆電子 Hi-Hat
    if (pattern.hat[stepIdx]) {
      this._playNoise({
        startTime: t,
        duration: 0.038,
        gain: 0.09,
        filterType: 'highpass',
        freqStart: 6200,
        q: 0.7,
        dest: bus,
      });
    }

    // 4. 動感合成貝斯線 Bassline
    const bassMidi = pattern.bass[stepIdx];
    if (bassMidi > 0) {
      this._playTone({
        type: 'sawtooth',
        freq: midiToFreq(bassMidi),
        startTime: t,
        duration: stepSec * 1.45,
        gain: 0.20,
        attack: 0.005,
        filterFreq: 680,
        dest: bus,
      });
    }

    // 5. 明亮主音合成器 Riff
    const leadMidi = pattern.lead[stepIdx];
    if (leadMidi > 0) {
      this._playTone({
        type: pattern.leadWave || 'sawtooth',
        freq: midiToFreq(leadMidi),
        startTime: t,
        duration: stepSec * 1.55,
        gain: 0.15,
        attack: 0.006,
        filterFreq: 3100,
        dest: bus,
      });
    }
  }

  _clearDanceScheduler() {
    if (this._danceTimer) {
      clearInterval(this._danceTimer);
      this._danceTimer = null;
    }
    if (this._danceBus && this._ctx) {
      const oldBus = this._danceBus;
      this._danceBus = null;
      const now = this._ctx.currentTime;
      try {
        oldBus.gain.cancelScheduledValues(now);
        oldBus.gain.setTargetAtTime(0.0001, now, 0.03);
        setTimeout(() => {
          try {
            oldBus.disconnect();
          } catch {}
        }, 160);
      } catch {}
    }
  }

  stopDanceMusic() {
    this._activeDanceId = null;
    this._clearDanceScheduler();
  }

  getActiveDanceMusic() {
    return this._activeDanceId;
  }

  dispose() {
    this.stopDanceMusic();
    if (this._ctx) {
      try {
        this._ctx.close();
      } catch {}
      this._ctx = null;
    }
  }
}
