/**
 * Google Flow Music（Lyria 3.5）原創企業背景配樂控制器
 * - 嚴格於第二階段 3D 就緒後才延遲掛載（preload="none"），對第一階段 60.0 FPS 開場動畫零干擾
 * - 符合 Chrome / Safari 自動播放政策：若預設啟用但遭瀏覽器擋下，自動掛載一次性互動監聽器，
 *   使用者首次點擊或拖曳畫面即柔和漸入 1.4 秒播放；點擊右上「🎵 配樂」可隨時秒切開關並記憶偏好
 */
const STORAGE_KEY = 'nordic_3d_bgm_muted_v1';

export class AudioController {
  constructor(srcUrl = './audio/nordic_flow_music_bgm.mp3?v=61', { onStateChange = null, cinemaMode = false } = {}) {
    this.srcUrl = srcUrl;
    this.onStateChange = onStateChange;
    this.cinemaMode = cinemaMode;
    this.targetVolume = 0.42;
    this.isPlaying = false;
    this.isWaitingGesture = false;
    this.isMutedByUser = this._loadMutedPref();
    this._fadeRaf = null;
    this._audio = null;
    this._gestureArmed = false;

    this._onFirstGesture = () => {
      this._disarmGesture();
      if (!this.isMutedByUser && !this.isPlaying && !this.cinemaMode) {
        this.play({ fadeMs: 1400, fromUserGesture: true });
      }
    };
  }

  _loadMutedPref() {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  _saveMutedPref(muted) {
    try {
      window.localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    } catch {
      // 忽略私密瀏覽限制
    }
  }

  _ensureAudio() {
    if (this._audio) return this._audio;
    const audio = new Audio();
    audio.src = this.srcUrl;
    audio.loop = true;
    audio.preload = 'none';
    audio.volume = 0;
    audio.setAttribute('playsinline', '');
    audio.addEventListener('play', () => {
      this.isPlaying = true;
      this.isWaitingGesture = false;
      this._emit();
    });
    audio.addEventListener('pause', () => {
      this.isPlaying = false;
      this._emit();
    });
    audio.addEventListener('error', () => {
      this.isPlaying = false;
      this._emit();
    });
    this._audio = audio;
    return audio;
  }

  _armGesture() {
    if (this._gestureArmed || this.cinemaMode) return;
    this._gestureArmed = true;
    this.isWaitingGesture = true;
    window.addEventListener('pointerdown', this._onFirstGesture, { passive: true });
    window.addEventListener('keydown', this._onFirstGesture, { passive: true });
    this._emit();
  }

  _disarmGesture() {
    if (!this._gestureArmed) return;
    this._gestureArmed = false;
    this.isWaitingGesture = false;
    window.removeEventListener('pointerdown', this._onFirstGesture);
    window.removeEventListener('keydown', this._onFirstGesture);
  }

  _cancelFade() {
    if (this._fadeRaf) {
      cancelAnimationFrame(this._fadeRaf);
      this._fadeRaf = null;
    }
  }

  _fadeVolume(toVolume, durationMs = 1000, onDone = null) {
    this._cancelFade();
    const audio = this._audio;
    if (!audio) {
      if (onDone) onDone();
      return;
    }
    const fromVolume = audio.volume;
    if (durationMs <= 16) {
      audio.volume = Math.max(0, Math.min(1, toVolume));
      if (onDone) onDone();
      return;
    }
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / durationMs);
      const eased = k * (2 - k);
      audio.volume = Math.max(0, Math.min(1, fromVolume + (toVolume - fromVolume) * eased));
      if (k < 1) {
        this._fadeRaf = requestAnimationFrame(step);
      } else {
        this._fadeRaf = null;
        if (onDone) onDone();
      }
    };
    this._fadeRaf = requestAnimationFrame(step);
  }

  /**
   * 於第二階段 3D 總部載入完成後啟動：嘗試自動柔和播放，若遭瀏覽器自動播放政策阻擋則靜待首次點擊。
   */
  initAfterReady() {
    if (this.cinemaMode) {
      this._emit();
      return;
    }
    if (this.isMutedByUser) {
      this._emit();
      return;
    }
    this.play({ fadeMs: 1400, fromUserGesture: false });
  }

  async play({ fadeMs = 1200, fromUserGesture = true } = {}) {
    if (this.cinemaMode) return false;
    const audio = this._ensureAudio();
    this.isMutedByUser = false;
    this._saveMutedPref(false);
    try {
      if (audio.paused) {
        audio.volume = 0;
        await audio.play();
      }
      this._disarmGesture();
      this._fadeVolume(this.targetVolume, fadeMs);
      this._emit();
      return true;
    } catch {
      if (!fromUserGesture) {
        this._armGesture();
      }
      return false;
    }
  }

  pause({ fadeMs = 360, rememberMute = true } = {}) {
    this._disarmGesture();
    if (rememberMute) {
      this.isMutedByUser = true;
      this._saveMutedPref(true);
    }
    this.isPlaying = false;
    this._emit();
    if (!this._audio || this._audio.paused) {
      return;
    }
    this._fadeVolume(0, fadeMs, () => {
      if (this.isPlaying) return;
      try {
        this._audio?.pause();
      } catch {
        // ignore
      }
      this._emit();
    });
  }

  async toggle() {
    if (this.isPlaying) {
      this.pause({ fadeMs: 320, rememberMute: true });
      return false;
    }
    return this.play({ fadeMs: 900, fromUserGesture: true });
  }

  getState() {
    return {
      isPlaying: this.isPlaying,
      isMuted: this.isMutedByUser,
      isWaitingGesture: this.isWaitingGesture,
      srcUrl: this.srcUrl,
      model: 'Google Flow Music (Lyria 3.5)',
    };
  }

  _emit() {
    if (typeof this.onStateChange === 'function') {
      this.onStateChange(this.getState());
    }
  }
}
