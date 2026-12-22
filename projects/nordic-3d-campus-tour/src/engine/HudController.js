import {
  CHARACTER_STYLES,
  CHARACTER_STYLE_META,
  DEFAULT_GALLERY_4K,
  DEFAULT_ZONE_COLORS,
  OFFICE_ACTIVITY_META,
  OFFICE_ACTIVITY_MODES,
  QUALITY_PRESETS,
  VIEW_MODES,
  detectTouchDevice,
} from './constants.js';
import { STREET_NODES_1F, getDistanceFromBuildingB } from './StreetViewSystem.js';
import { NordicIntroAnimator } from './NordicIntroAnimator.js';

const PEOPLE_FILTER_CHIPS = [
  { id: 'all', label: '全部 69 人', color: '#55725B' },
  { id: 'male', label: '♂ 男生 (41)', color: '#2563EB' },
  { id: 'female', label: '♀ 女生 (28)', color: '#EC4899' },
  { id: 'engineer', label: '🩴 工程師群 (21)', color: '#3B6E8C' },
  { id: 'leaders', label: '👔 處／部主管 (18)', color: '#26354A' },
  { id: 'sales', label: '💼 業務與 WiFi', color: '#B38556' },
  { id: 'pm_mat', label: '📋 PM・資材・運籌', color: '#7E93A6' },
  { id: 'admin_fin', label: '🏛️ 管理・財務・客服', color: '#8FA693' },
];

function formatHourClock(h) {
  const hrs = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/**
 * v3 雙端 HUD 控制器：
 * - Google Maps 街景地址牌、指北針、焦距 +-、5F/1F 樓層切換與地面方向提示膠囊
 * - 全公司 69 位實名同仁搜尋抽屜（按工號／中英文名／部門／拖鞋穿搭秒搜並面對面互動）
 * - 52 處 5F 空間 ＋ 1F 北歐示範園區方圓 100 公尺實景地標傳送
 * - 一鍵 4K 電影級自動導覽 ＋ 一鍵即時光影追蹤（Ray Tracing）＋ 日照時間滑桿
 */
export class HudController {
  constructor(callbacks, options = {}) {
    this.cb = callbacks;
    this.isTouch = detectTouchDevice();
    this.manifest = null;
    this.employees = [];

    this.activeDrawerTab = 'people';
    this.activePeopleFilter = 'all';
    this.peopleSearchKeyword = '';
    this.activeZoneFilter = 'all';
    this.searchKeyword = '';
    this.currentMode = VIEW_MODES.WALK;
    this.characterStyle = CHARACTER_STYLES.HEART_ISLAND;
    this.officeActivityMode = OFFICE_ACTIVITY_MODES.FREE_ROAM;
    this.isNightMode = false;
    this.labelsEnabled = true;
    this.peopleEnabled = true;
    this.rayTracingEnabled = false;
    this.isFollowingTour = false;
    this.isAutoTourActive = false;
    this.currentRoomId = null;

    this.activePersonInfo = null;
    this.galleryItems = DEFAULT_GALLERY_4K;
    this.galleryIndex = 0;
    this.galleryZoomed = false;

    this.el = {
      brandFloorLabel: document.getElementById('brand-floor-label'),
      rtStatusChip: document.getElementById('rt-status-chip'),
      uhdStatusChip: document.getElementById('uhd-status-chip'),
      dollhouseModeLabel: document.getElementById('dollhouse-mode-label'),
      minimapTitleLabel: document.getElementById('minimap-title-label'),
      minimapLegendText: document.getElementById('minimap-legend-text'),
      enterLobbyLabel: document.getElementById('enter-lobby-label'),
      loadingSubtitle: document.getElementById('loading-subtitle'),
      locationSubtitle: document.getElementById('location-subtitle'),
      previewBadge: document.getElementById('preview-badge'),
      recoveryBanner: document.getElementById('webgl-recovery-banner'),
      modeButtons: Array.from(document.querySelectorAll('.mode-btn')),
      charStyleBar: document.getElementById('char-style-bar'),
      charStyleButtons: Array.from(document.querySelectorAll('[data-char-style]')),
      charStyleBadge: document.getElementById('char-style-badge'),
      charStyleHint: document.getElementById('char-style-hint'),
      officeActivityBar: document.getElementById('office-activity-bar'),
      officeActivityButtons: Array.from(document.querySelectorAll('[data-office-activity]')),
      officeActivityBadge: document.getElementById('office-activity-badge'),
      officeActivityHint: document.getElementById('office-activity-hint'),
      quickPillsRow: document.getElementById('quick-pills-row'),
      dayNightBar: document.getElementById('day-night-bar'),
      dayNightButtons: Array.from(document.querySelectorAll('#day-night-bar .day-night-btn')),
      btnAutoOrbit: document.getElementById('btn-auto-orbit'),
      btnCollapseQuick: document.getElementById('btn-collapse-quick'),
      btnCleanRecord: document.getElementById('btn-clean-record'),
      btnRestoreUi: document.getElementById('btn-restore-ui'),
      activityToast: document.getElementById('activity-toast'),
      btnOpenPeople: document.getElementById('btn-open-people'),
      btnAutoTour4K: document.getElementById('btn-auto-tour-4k'),
      btnToggleRt: document.getElementById('btn-toggle-rt'),
      btnGuidedTour: document.getElementById('btn-guided-tour'),
      btnOpenGallery: document.getElementById('btn-open-gallery'),
      btnToggleMusic: document.getElementById('btn-toggle-music'),
      musicBtnIcon: document.getElementById('music-btn-icon'),
      btnToggleSettings: document.getElementById('btn-toggle-settings'),
      btnToggleHelp: document.getElementById('btn-toggle-help'),
      campusPresetsBar: document.getElementById('campus-presets-bar'),
      campusPresetsList: document.getElementById('campus-presets-list'),
      autoTourBanner: document.getElementById('auto-tour-banner'),
      autoTourTitle: document.getElementById('auto-tour-title'),
      autoTourProgress: document.getElementById('auto-tour-progress'),
      autoTourSub: document.getElementById('auto-tour-sub'),
      btnTourNext: document.getElementById('btn-tour-next'),
      btnTourStop: document.getElementById('btn-tour-stop'),
      followTourBanner: document.getElementById('follow-tour-banner'),
      followTourText: document.getElementById('follow-tour-text'),
      btnStopFollow: document.getElementById('btn-stop-follow'),
      gsvChevronTip: document.getElementById('gsv-chevron-tip'),
      portalPromptBanner: document.getElementById('portal-prompt-banner'),
      portalPromptText: document.getElementById('portal-prompt-text'),
      gsvControls: document.getElementById('gsv-controls'),
      btnCompass: document.getElementById('btn-compass'),
      compassNeedle: document.getElementById('compass-needle'),
      btnZoomIn: document.getElementById('btn-zoom-in'),
      btnZoomOut: document.getElementById('btn-zoom-out'),
      btnLevel5F: document.getElementById('btn-level-5f'),
      btnLevel1F: document.getElementById('btn-level-1f'),
      walkReticle: document.getElementById('walk-reticle'),
      pointerLockBanner: document.getElementById('pointer-lock-banner'),
      settingsPopover: document.getElementById('settings-popover'),
      chkRaytracing: document.getElementById('chk-raytracing'),
      rtModeHint: document.getElementById('rt-mode-hint'),
      sunTimeSlider: document.getElementById('sun-time-slider'),
      sunTimeReadout: document.getElementById('sun-time-readout'),
      lightingButtons: Array.from(document.querySelectorAll('#lighting-switcher .seg-btn')),
      qualityButtons: Array.from(document.querySelectorAll('#quality-switcher .seg-btn')),
      qualityHint: document.getElementById('quality-hint'),
      fpsIndicator: document.getElementById('fps-indicator'),
      mouseSensSlider: document.getElementById('mouse-sens-slider'),
      mouseSensReadout: document.getElementById('mouse-sens-readout'),
      chkTogglePeople: document.getElementById('chk-toggle-people'),
      chkToggleLabels: document.getElementById('chk-toggle-labels'),
      chkToggleLandmarks: document.getElementById('chk-toggle-landmarks'),
      chkShowStats: document.getElementById('chk-show-stats'),
      chkAutoPointerLock: document.getElementById('chk-auto-pointerlock'),
      landmarkCard: document.getElementById('landmark-card'),
      landmarkCardIcon: document.getElementById('landmark-card-icon'),
      landmarkCardBadge: document.getElementById('landmark-card-badge'),
      landmarkCardName: document.getElementById('landmark-card-name'),
      landmarkCardSummary: document.getElementById('landmark-card-summary'),
      btnCloseLandmark: document.getElementById('btn-close-landmark'),
      btnLandmarkFly: document.getElementById('btn-landmark-fly'),
      perfStatsPanel: document.getElementById('perf-stats-panel'),
      btnCloseStats: document.getElementById('btn-close-stats'),
      statFps: document.getElementById('stat-fps'),
      statMs: document.getElementById('stat-ms'),
      statTris: document.getElementById('stat-tris'),
      statCalls: document.getElementById('stat-calls'),
      statEntities: document.getElementById('stat-entities'),
      statWeather: document.getElementById('stat-weather'),
      personDialog: document.getElementById('person-dialog'),
      personAvatar: document.getElementById('person-dialog-avatar'),
      personName: document.getElementById('person-dialog-name'),
      personEn: document.getElementById('person-dialog-en'),
      personEmpId: document.getElementById('person-dialog-empid'),
      personRole: document.getElementById('person-dialog-role'),
      personOutfit: document.getElementById('person-dialog-outfit'),
      personText: document.getElementById('person-dialog-text'),
      btnClosePersonDialog: document.getElementById('btn-close-person-dialog'),
      btnPersonPeer: document.getElementById('btn-person-peer'),
      btnPersonFollow: document.getElementById('btn-person-follow'),
      btnPersonVisit: document.getElementById('btn-person-visit'),
      spacesDrawer: document.getElementById('spaces-drawer'),
      spacesSummary: document.getElementById('spaces-summary'),
      drawerTabs: Array.from(document.querySelectorAll('[data-drawer-tab]')),
      drawerPanePeople: document.getElementById('drawer-pane-people'),
      drawerPaneRooms: document.getElementById('drawer-pane-rooms'),
      peopleSearchInput: document.getElementById('people-search-input'),
      peopleFilterChips: document.getElementById('people-filter-chips'),
      peopleList: document.getElementById('people-list'),
      roomSearchInput: document.getElementById('room-search-input'),
      btnCloseDrawer: document.getElementById('btn-close-drawer'),
      btnOpenSpaces: document.getElementById('btn-open-spaces'),
      currentRoomPill: document.getElementById('current-room-pill'),
      zoneFilterChips: document.getElementById('zone-filter-chips'),
      roomList: document.getElementById('room-list'),
      minimapCard: document.getElementById('minimap-card'),
      btnToggleMinimapSize: document.getElementById('btn-toggle-minimap-size'),
      btnMobileMinimap: document.getElementById('btn-mobile-minimap'),
      btnExitOutdoor: document.getElementById('btn-exit-outdoor'),
      exitOutdoorLabel: document.getElementById('exit-outdoor-label'),
      btnWalkEnterLobby: document.getElementById('btn-walk-enter-lobby'),
      touchLookHint: document.getElementById('touch-look-hint'),
      galleryModal: document.getElementById('gallery-modal'),
      galleryCounter: document.getElementById('gallery-counter'),
      galleryMainImg: document.getElementById('gallery-main-img'),
      galleryViewport: document.getElementById('gallery-img-viewport'),
      galleryEmptyState: document.getElementById('gallery-empty-state'),
      galleryEmptyTitle: document.getElementById('gallery-empty-title'),
      galleryItemTitle: document.getElementById('gallery-item-title'),
      galleryItemSub: document.getElementById('gallery-item-sub'),
      galleryThumbs: document.getElementById('gallery-thumbs'),
      btnGalleryPrev: document.getElementById('btn-gallery-prev'),
      btnGalleryNext: document.getElementById('btn-gallery-next'),
      btnGalleryZoom: document.getElementById('btn-gallery-zoom'),
      btnGalleryJump: document.getElementById('btn-gallery-jump'),
      helpModal: document.getElementById('help-modal'),
      deviceModeLabel: document.getElementById('device-mode-label'),
      helpDesktop: document.getElementById('help-content-desktop'),
      helpTouch: document.getElementById('help-content-touch'),
      loadingOverlay: document.getElementById('loading-overlay'),
      loadingBar: document.getElementById('loading-bar'),
      loadingStatus: document.getElementById('loading-status'),
      loadingPercent: document.getElementById('loading-percent'),
      nordicIntroCanvas: document.getElementById('nordic-intro-canvas'),
      nordicHeroSvg: document.getElementById('nordic-hero-svg'),
      btnSkipIntro: document.getElementById('btn-skip-intro'),
      btnReplayIntro: document.getElementById('btn-replay-intro'),
    };

    this._initDeviceDefaults();
    this._introAnimator =
      options.existingIntroAnimator || new NordicIntroAnimator(this.el.nordicIntroCanvas, this.el.nordicHeroSvg);
    this._introAnimDurationMs = 3450; // 三方合體(1.48s) → NORDIC 全亮(2.38s) → 副標(2.62s) → 金銀曜光掃完(3.32s) + 餘韻
    this._introPost100HoldMs = 420;   // 載入跑滿 100% 後短暫定格展現完整氣勢，再優雅進入 3D
    this._introStageComplete = Boolean(options.introAlreadyCompleted);
    this._introStartedAt = performance.now();
    this._introHideTimer = null;
    this._introForceClosing = false;
    this._introIsReplay = false;
    this._assetProgress = Number.isFinite(options.initialProgress) ? options.initialProgress : 0;
    this._assetStatusText = '正在啟動 4K 3D 數位總部…';
    this._assetsReady = false;
    this._displayProgress = this._assetProgress;
    this._introCompleted = false;
    this._progressRafId = null;
    if (!options.existingIntroAnimator) {
      this._introAnimator.start();
    }
    if (!this._introStageComplete) {
      this._startProgressSyncLoop();
    }

    this.el.btnSkipIntro?.addEventListener('click', () => this._dismissLoadingNow());
    this.el.btnReplayIntro?.addEventListener('click', () => this.replayIntro());

    this._bindEvents();
  }

  _isCompactViewport() {
    return this.isTouch || (typeof window !== 'undefined' && window.innerWidth <= 820);
  }

  _initDeviceDefaults() {
    if (this.isTouch) {
      this.el.deviceModeLabel.textContent = '已偵測為行動觸控裝置（iPhone 16 Pro Max Google 街景手勢模式）';
      this.el.helpDesktop.classList.add('hidden');
      this.el.helpTouch.classList.remove('hidden');
    } else {
      this.el.deviceModeLabel.textContent = '已偵測為電腦瀏覽器（Google Maps 街景操作 × 4K 光影追蹤）';
      this.el.helpDesktop.classList.remove('hidden');
      this.el.helpTouch.classList.add('hidden');
    }
    if (this._isCompactViewport()) {
      this.el.minimapCard.classList.add('is-mobile-hidden');
    }
    this._updateQualityHint('balanced');
    this._emitOverlayState();
  }

  syncResponsiveLayout() {
    const compact = this._isCompactViewport();
    const floorShort = this.manifest?.meta?.floorShort || '5F';
    if (this.el.enterLobbyLabel) {
      this.el.enterLobbyLabel.textContent = compact ? `回 ${floorShort}` : `回 ${floorShort} 辦公室`;
    }
    if (this.el.exitOutdoorLabel) {
      this.el.exitOutdoorLabel.textContent = compact ? '走出戶外' : '走出戶外 100m';
    }
    this._emitOverlayState();
  }

  configureFromManifest(manifest, usedFallback, employeesList = []) {
    this.manifest = manifest;
    this.employees = Array.isArray(employeesList) ? employeesList : [];

    const { floorLabel, floorShort, building } = manifest.meta;
    document.title = `NordicTech｜${building} ${floorLabel} × 100m 實景 4K 光追導覽`;
    if (this.el.brandFloorLabel) this.el.brandFloorLabel.textContent = `B 棟 ${floorLabel}`;
    if (this.el.dollhouseModeLabel) this.el.dollhouseModeLabel.textContent = `${floorShort} 掀頂`;
    if (this.el.enterLobbyLabel) {
      this.el.enterLobbyLabel.textContent = this._isCompactViewport() ? `回 ${floorShort}` : `回 ${floorShort} 辦公室`;
    }
    if (this.el.exitOutdoorLabel) {
      this.el.exitOutdoorLabel.textContent = this._isCompactViewport() ? '走出戶外' : '走出戶外 100m';
    }
    if (this.el.loadingSubtitle) {
      this.el.loadingSubtitle.textContent = this._isCompactViewport()
        ? 'B 棟 5F（2A～2H）× 100m 實景 4K 光追導覽'
        : `B 棟 ${floorLabel} × 北歐示範園區方圓 100m 實景 4K 光追導覽`;
    }

    this.el.previewBadge.classList.toggle('hidden', !usedFallback);

    const totalSeats = manifest.rooms.reduce((sum, r) => sum + (r.seats || 0), 0);
    this.el.spacesSummary.textContent = `全公司 ${this.employees.length} 位實名同仁 · ${manifest.rooms.length} 處空間（${totalSeats} 席）· 1F 100m 實景`;

    if (Array.isArray(manifest.gallery4k) && manifest.gallery4k.length > 0) {
      this.galleryItems = manifest.gallery4k.map((g, idx) => ({
        id: g.id || `g_${idx}`,
        title: g.title || `4K 實景模擬圖 ${idx + 1}`,
        subtitle: g.subtitle || '3840×2160 Cycles OptiX 光追模擬圖',
        url: g.url?.startsWith('./') ? `/${g.url.slice(2)}` : g.url,
        targetMode: g.targetMode || VIEW_MODES.WALK,
        targetRoomId: g.targetRoomId || null,
        targetPresetId: g.targetPresetId || null,
      }));
    } else {
      this.galleryItems = DEFAULT_GALLERY_4K;
    }

    this._renderPeopleFilterChips();
    this._renderPeopleList();
    this._renderZoneChips();
    this._renderRoomList();
    this._renderCampusPresets();
    this._renderGalleryThumbs();
  }

  _stopProgressSyncLoop() {
    if (this._progressRafId !== null) {
      window.cancelAnimationFrame(this._progressRafId);
      this._progressRafId = null;
    }
  }

  _startProgressSyncLoop() {
    this._stopProgressSyncLoop();
    const tick = () => {
      if (this._introForceClosing || this.el.loadingOverlay.classList.contains('hidden')) {
        this._progressRafId = null;
        return;
      }
      this._syncIntroProgressUI();
      if (!this._introCompleted) {
        this._progressRafId = window.requestAnimationFrame(tick);
      } else {
        this._progressRafId = null;
      }
    };
    this._progressRafId = window.requestAnimationFrame(tick);
  }

  _getIntroCssAnimState() {
    const wallElapsed = Math.max(0, performance.now() - this._introStartedAt);
    const dur = this._introAnimDurationMs;
    try {
      const letterN = this.el.loadingOverlay?.querySelector('.nordic-l-6');
      const sheenRect = this.el.loadingOverlay?.querySelector('.nordic-svg-sheen-rect');
      const nAnim = letterN?.getAnimations ? letterN.getAnimations()[0] || null : null;
      const sAnim = sheenRect?.getAnimations ? sheenRect.getAnimations()[0] || null : null;
      if (nAnim || sAnim) {
        const nTime = nAnim && Number.isFinite(Number(nAnim.currentTime)) ? Number(nAnim.currentTime) : wallElapsed;
        const sTime = sAnim && Number.isFinite(Number(sAnim.currentTime)) ? Number(sAnim.currentTime) : wallElapsed;
        const letterNDone = !nAnim || nAnim.playState === 'finished' || nTime >= 2380;
        const sheenDone = !sAnim || sAnim.playState === 'finished' || sTime >= 3320;
        const effectiveElapsed = sheenDone ? Math.max(3320, wallElapsed) : Math.min(wallElapsed, sTime);
        return {
          elapsed: effectiveElapsed,
          letterNDone,
          sheenDone,
          animDone: letterNDone && sheenDone && effectiveElapsed >= dur,
        };
      }
    } catch {
      // 瀏覽器若不支援 Web Animations API 則自動回退至牆鐘時間軸
    }
    return {
      elapsed: wallElapsed,
      letterNDone: wallElapsed >= 2380,
      sheenDone: wallElapsed >= 3320,
      animDone: wallElapsed >= dur,
    };
  }

  _syncIntroProgressUI() {
    // 若處於第二階段（首次開啟時背景＋LOGO 動畫已 100% 順暢播畢，現正執行純 3D 資產載入）：
    // 下方進度條直接忠實呈現真實 0% → 100% 載入進度，跑滿後優雅定格退場！
    if (this._introStageComplete && !this._introIsReplay) {
      const targetPct = this._assetsReady ? 100 : Math.min(99, this._assetProgress);
      this._displayProgress = Math.max(this._displayProgress, targetPct);
      this.el.loadingBar.style.width = `${this._displayProgress}%`;
      this.el.loadingPercent.textContent = `${this._displayProgress}%`;
      if (this._displayProgress >= 100) {
        this.el.loadingStatus.textContent = '匯聚完成 · 歡迎蒞臨NordicTech北歐示範園區新總部';
      } else if (this._assetStatusText) {
        this.el.loadingStatus.textContent = this._assetStatusText;
      }
      if (this._assetsReady && !this._introCompleted) {
        this._introCompleted = true;
        if (this.el.btnSkipIntro) {
          this.el.btnSkipIntro.classList.remove('hidden');
        }
        window.clearTimeout(this._introHideTimer);
        this._introHideTimer = window.setTimeout(() => {
          this._dismissLoadingNow();
        }, this._introPost100HoldMs);
      }
      return;
    }

    // 重播模式或單段降級模式：第一階段動畫跑完前下方進度列靜候 0%，播畢後瞬間亮滿 100%！
    const { elapsed, letterNDone, animDone } = this._getIntroCssAnimState();
    const ov = this.el.loadingOverlay;

    if (!animDone) {
      ov?.classList.add('is-stage-intro');
      ov?.classList.remove('is-stage-loading');
      this._displayProgress = 0;
      this.el.loadingBar.style.width = '0%';
      this.el.loadingPercent.textContent = '0%';
      if (elapsed < 1350) {
        this.el.loadingStatus.textContent = '六大團隊能量匯聚中 · 共築NordicTech LOGO…';
      } else if (!letterNDone) {
        this.el.loadingStatus.textContent = '多方協力合體 · 點亮 NORDIC 企業標誌…';
      } else {
        this.el.loadingStatus.textContent = '榮耀耀光綻放中 · 序幕完成後即刻進入總部…';
      }
      return;
    }

    ov?.classList.remove('is-stage-intro');
    ov?.classList.add('is-stage-loading');
    this._displayProgress = this._assetsReady ? 100 : Math.max(this._displayProgress, Math.min(99, this._assetProgress));
    this.el.loadingBar.style.width = `${this._displayProgress}%`;
    this.el.loadingPercent.textContent = `${this._displayProgress}%`;
    if (this._displayProgress >= 100) {
      this.el.loadingStatus.textContent = '匯聚完成 · 歡迎蒞臨NordicTech北歐示範園區新總部';
    } else if (this._assetStatusText) {
      this.el.loadingStatus.textContent = this._assetStatusText;
    }

    if (animDone && this._assetsReady && !this._introCompleted) {
      this._introCompleted = true;
      if (this.el.btnSkipIntro) {
        this.el.btnSkipIntro.classList.remove('hidden');
      }
      if (this._replayAutoDismissDelayMs !== 0) {
        const holdMs = this._introIsReplay
          ? Math.max(420, this._replayAutoDismissDelayMs || 1100)
          : this._introPost100HoldMs;
        window.clearTimeout(this._introHideTimer);
        this._introHideTimer = window.setTimeout(() => {
          this._dismissLoadingNow();
        }, holdMs);
      }
    }
  }

  setLoadingProgress(percent, statusText) {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    this._assetProgress = Math.max(this._assetProgress, clamped);
    if (statusText) {
      this._assetStatusText = statusText;
    }
    this._syncIntroProgressUI();
  }

  _dismissLoadingNow() {
    if (this._introForceClosing) return;
    this._introForceClosing = true;
    this._stopProgressSyncLoop();
    window.clearTimeout(this._introHideTimer);
    this.el.loadingOverlay.classList.add('is-done');
    window.setTimeout(() => {
      this._introAnimator?.stop();
      this.el.loadingOverlay.classList.add('hidden');
      this._introForceClosing = false;
      if (this.isTouch && (this.currentMode === VIEW_MODES.WALK || this.currentMode === VIEW_MODES.STREET_1F)) {
        this._flashTouchHint();
      }
    }, 620);
  }

  hideLoading() {
    // 標記 3D 資產已就緒，進度條將由 _syncIntroProgressUI 嚴格等待動畫 100% 跑完後才推進至 100% 並收合！
    this._assetsReady = true;
    this._assetProgress = 100;
    this._syncIntroProgressUI();
    if (!this._introCompleted && this._progressRafId === null) {
      this._startProgressSyncLoop();
    }
  }

  /**
   * 隨時點擊左上角NordicTech LOGO 重播格局磅礴的品牌合作開場動畫（簡報／展示專用）
   * @param {number} postCompleteHoldMs 動畫跑完 100% 後自動收合的停留毫秒數；傳 0 表示不自動收合
   */
  replayIntro(postCompleteHoldMs = 1100) {
    const ov = this.el.loadingOverlay;
    if (!ov) return;
    window.clearTimeout(this._introHideTimer);
    this._stopProgressSyncLoop();
    this._introForceClosing = false;
    this._introIsReplay = true;
    this._assetsReady = true;
    this._assetProgress = 100;
    this._displayProgress = 0;
    this._introCompleted = false;
    this._replayAutoDismissDelayMs = postCompleteHoldMs;
    ov.classList.remove('hidden', 'is-done');
    // 重播模式立即顯示按鈕供簡報者隨時手動返回，進度條則從 4% 隨動畫一路同步推進至 100%
    if (this.el.btnSkipIntro) {
      this.el.btnSkipIntro.classList.remove('hidden');
    }
    // 重置 CSS 動畫時間軸讓三方構件與六字母重新飛入合體
    const stage = ov.querySelector('.nordic-stage');
    if (stage) {
      stage.style.display = 'none';
      // 強制瀏覽器重新計算樣式以重啟所有關鍵幀動畫
      void stage.offsetHeight;
      stage.style.display = '';
    }
    this._introStartedAt = performance.now();
    this._introAnimator?.start();
    this._syncIntroProgressUI();
    this._startProgressSyncLoop();
  }

  setContextLostUI(isLost) {
    this.el.recoveryBanner?.classList.toggle('hidden', !isLost);
  }

  _flashTouchHint() {
    this.el.touchLookHint.classList.remove('hidden');
    window.clearTimeout(this._touchHintTimer);
    this._touchHintTimer = window.setTimeout(() => {
      this.el.touchLookHint.classList.add('hidden');
    }, 4800);
  }

  updateCompass(bearingDeg) {
    if (!this.el.compassNeedle) return;
    this.el.compassNeedle.style.transform = `rotate(${Math.round(-bearingDeg)}deg)`;
  }

  setChevronTooltip(label) {
    if (!this.el.gsvChevronTip) return;
    if (!label) {
      this.el.gsvChevronTip.classList.add('hidden');
      return;
    }
    this.el.gsvChevronTip.textContent = label.startsWith('🌳') || label.startsWith('🛗') || label.startsWith('🏢')
      ? `點擊傳送：${label}`
      : `↑ 點擊前進：${label}`;
    this.el.gsvChevronTip.classList.remove('hidden');
  }

  setPortalPrompt(portal) {
    if (!this.el.portalPromptBanner) return;
    const mobileOverlayBusy =
      (this.isTouch || window.innerWidth <= 820) &&
      (!this.el.minimapCard.classList.contains('is-mobile-hidden') ||
        !this.el.spacesDrawer.classList.contains('is-collapsed') ||
        !this.el.personDialog.classList.contains('hidden'));
    if (!portal || mobileOverlayBusy) {
      this.el.portalPromptBanner.classList.add('hidden');
      this._activeNearbyPortal = portal || null;
      return;
    }
    this._activeNearbyPortal = portal;
    const keyHint = this.isTouch ? '點擊立即前往' : '點擊或按 F 鍵';
    if (this.el.portalPromptText) {
      this.el.portalPromptText.textContent = `${portal.label}（${keyHint}）`;
    }
    this.el.portalPromptBanner.classList.toggle('is-indoor', portal.toMode === VIEW_MODES.WALK);
    this.el.portalPromptBanner.classList.remove('hidden');
  }

  updateRayTracingUI(status) {
    this.rayTracingEnabled = Boolean(status.enabled);
    this.el.btnToggleRt?.classList.toggle('is-active', this.rayTracingEnabled);
    this.el.rtStatusChip?.classList.toggle('hidden', !this.rayTracingEnabled);
    if (this.el.chkRaytracing) this.el.chkRaytracing.checked = this.rayTracingEnabled;
    if (this.el.rtModeHint && status.modeLabel) {
      this.el.rtModeHint.textContent = `目前狀態：${status.modeLabel}`;
    }
    if (Number.isFinite(status.sunTimeHour) && this.el.sunTimeSlider && this.el.sunTimeReadout) {
      this.el.sunTimeSlider.value = String(status.sunTimeHour);
      this.el.sunTimeReadout.textContent = formatHourClock(status.sunTimeHour);
    }
  }

  updateQualityUI(mode, renderRes = null) {
    this.el.qualityButtons.forEach((b) => b.classList.toggle('is-active', b.dataset.quality === mode));
    this.el.uhdStatusChip?.classList.toggle('hidden', mode !== '4k_ultra');
    this._updateQualityHint(mode, renderRes);
  }

  updateCharacterStyleUI(style, refreshedEmployees = null, refreshedActiveOutfit = null) {
    const valid = style === CHARACTER_STYLES.ACNH ? CHARACTER_STYLES.ACNH : CHARACTER_STYLES.HEART_ISLAND;
    this.characterStyle = valid;
    const meta = CHARACTER_STYLE_META[valid];

    this.el.charStyleButtons.forEach((btn) => {
      const act = btn.dataset.charStyle === valid;
      btn.classList.toggle('is-active', act);
      if (btn.hasAttribute('aria-pressed')) {
        btn.setAttribute('aria-pressed', String(act));
      }
    });

    if (this.el.charStyleBar) {
      this.el.charStyleBar.dataset.activeStyle = valid;
    }
    if (this.el.charStyleBadge && meta) {
      this.el.charStyleBadge.textContent = valid === CHARACTER_STYLES.HEART_ISLAND ? '政策島預設' : '動物森友會';
    }
    if (this.el.charStyleHint && meta) {
      this.el.charStyleHint.textContent = meta.hint;
    }
    if (Array.isArray(refreshedEmployees) && refreshedEmployees.length > 0) {
      this.employees = refreshedEmployees;
      this._renderPeopleList();
    }
    if (refreshedActiveOutfit && this.activePersonInfo && this.el.personOutfit) {
      this.activePersonInfo.outfitLabel = refreshedActiveOutfit;
      this.el.personOutfit.textContent = refreshedActiveOutfit;
    }
  }

  updateOfficeActivityUI(summary, refreshedEmployees = null, showToast = false) {
    const valid =
      summary?.mode === OFFICE_ACTIVITY_MODES.FREE_ROAM
        ? OFFICE_ACTIVITY_MODES.FREE_ROAM
        : OFFICE_ACTIVITY_MODES.WORK_SEATED;
    this.officeActivityMode = valid;
    const meta = OFFICE_ACTIVITY_META[valid];

    this.el.officeActivityButtons.forEach((btn) => {
      const act = btn.dataset.officeActivity === valid;
      btn.classList.toggle('is-active', act);
      if (btn.hasAttribute('aria-pressed')) {
        btn.setAttribute('aria-pressed', String(act));
      }
    });

    if (this.el.officeActivityBar) {
      this.el.officeActivityBar.dataset.activeActivity = valid;
    }
    if (this.el.officeActivityBadge) {
      const total = summary?.total || 69;
      if (valid === OFFICE_ACTIVITY_MODES.WORK_SEATED) {
        this.el.officeActivityBadge.textContent = `${total}/${total} 就座辦公`;
      } else {
        const walkers = summary?.walkingCount ?? 16;
        this.el.officeActivityBadge.textContent = `自由走動（${walkers} 人走動）`;
      }
    }
    if (this.el.officeActivityHint && meta) {
      this.el.officeActivityHint.textContent = meta.hint;
    }
    if (Array.isArray(refreshedEmployees) && refreshedEmployees.length > 0) {
      this.employees = refreshedEmployees;
      this._renderPeopleList();
    }
    if (showToast && meta?.toast) {
      this.showActivityToast(meta.toast, valid);
    }
  }

  showActivityToast(message, variant = OFFICE_ACTIVITY_MODES.WORK_SEATED) {
    if (!this.el.activityToast) return;
    this.el.activityToast.textContent = message;
    this.el.activityToast.classList.toggle('is-free-roam', variant === OFFICE_ACTIVITY_MODES.FREE_ROAM);
    this.el.activityToast.classList.toggle('is-night', variant === 'night');
    this.el.activityToast.classList.toggle('is-day', variant === 'day');
    this.el.activityToast.classList.toggle('is-music', variant === 'music');
    this.el.activityToast.classList.remove('hidden');
    window.clearTimeout(this._activityToastTimer);
    this._activityToastTimer = window.setTimeout(() => {
      this.el.activityToast?.classList.add('hidden');
    }, 3400);
  }

  updateMusicUI(state, showToast = false) {
    if (!state) return;
    const playing = Boolean(state.isPlaying);
    const muted = Boolean(state.isMuted) && !playing;
    const waiting = Boolean(state.isWaitingGesture) && !playing;
    if (this.el.musicBtnIcon) {
      this.el.musicBtnIcon.textContent = muted ? '🔇' : '🎵';
    }
    if (this.el.btnToggleMusic) {
      this.el.btnToggleMusic.classList.toggle('is-playing', playing);
      this.el.btnToggleMusic.classList.toggle('is-waiting', waiting);
      this.el.btnToggleMusic.classList.toggle('is-dimmed', muted);
      this.el.btnToggleMusic.setAttribute('aria-pressed', String(playing));
      this.el.btnToggleMusic.title = playing
        ? '正在播放 Google Flow Music（Lyria 3.5）原創北歐配樂・點擊暫停'
        : waiting
          ? '點擊畫面任意處或此按鈕啟動 Google Flow Music 原創配樂'
          : '點擊開啟 Google Flow Music（Lyria 3.5）原創北歐配樂';
    }
    if (showToast) {
      this.showActivityToast(
        playing
          ? '🎵 背景配樂已開啟：Google Flow Music（Lyria 3.5）北歐示範原創北歐配樂'
          : '🔇 背景配樂已靜音（隨時點右上 🎵 配樂重開）',
        'music'
      );
    }
  }

  updateDayNightUI(isNight, lightingMode = null, sunTimeHour = null, showToast = false) {
    this.isNightMode = Boolean(isNight);
    const activeLighting = lightingMode || (this.isNightMode ? 'nordic_night' : 'nordic_day');
    this.el.dayNightButtons.forEach((btn) => {
      const btnLight = btn.dataset.lighting || (btn.dataset.dayNight === 'night' ? 'nordic_night' : 'nordic_day');
      const act =
        btnLight === activeLighting ||
        (activeLighting === 'morning_soft' && btnLight === 'nordic_day');
      btn.classList.toggle('is-active', act);
      if (btn.hasAttribute('aria-pressed')) {
        btn.setAttribute('aria-pressed', String(act));
      }
    });
    if (lightingMode) {
      this.el.lightingButtons.forEach((b) => b.classList.toggle('is-active', b.dataset.lighting === lightingMode));
    }
    if (Number.isFinite(sunTimeHour) && this.el.sunTimeSlider && this.el.sunTimeReadout) {
      this.el.sunTimeSlider.value = String(sunTimeHour);
      this.el.sunTimeReadout.textContent = formatHourClock(sunTimeHour);
    }
    if (showToast) {
      const toastMap = {
        nordic_day: '☀️ 北歐晴晝模式：示範園區晴朗採光、漂浮雲朵、高鐵與創新大道車流順行中！',
        morning_soft: '🌅 清晨朝陽模式：晨曦柔光灑落北歐示範園區與生態水池！',
        warm_evening: '🌇 黃金夕陽模式：暮色橘金長影與初亮建築窗燈！',
        nordic_night: '🌃 霓虹夜景燈光秀：大樓辦公室點燈、園區路燈與中庭／噴泉協調變色燈光秀已啟動！',
        tropical_storm: '⛈️ 午後雷陣雨模式：3D 傾斜雨絲、水面濺花與天際閃電已啟動（站 5F 中庭欄杆看雨超有臨場感）！',
      };
      this.showActivityToast(
        toastMap[activeLighting] || toastMap.nordic_day,
        this.isNightMode || activeLighting === 'tropical_storm' ? 'night' : 'day'
      );
    }
  }

  updateAutoRotateUI(enabled) {
    const active = Boolean(enabled);
    if (this.el.btnAutoOrbit) {
      this.el.btnAutoOrbit.classList.toggle('is-active', active);
      this.el.btnAutoOrbit.setAttribute('aria-pressed', String(active));
    }
  }

  setCleanRecordUI(hidden) {
    this.isUiHidden = Boolean(hidden);
    document.body?.classList.toggle('is-ui-hidden', this.isUiHidden);
    this.el.btnCleanRecord?.classList.toggle('is-active', this.isUiHidden);
    this.el.btnCleanRecord?.setAttribute('aria-pressed', String(this.isUiHidden));
    this.el.btnRestoreUi?.classList.toggle('hidden', !this.isUiHidden);
  }

  setPerfStatsVisible(visible) {
    this.perfStatsVisible = Boolean(visible);
    this.el.perfStatsPanel?.classList.toggle('hidden', !this.perfStatsVisible);
    if (this.el.chkShowStats) {
      this.el.chkShowStats.checked = this.perfStatsVisible;
    }
  }

  updatePerfStats(stats) {
    if (!this.perfStatsVisible || !stats) return;
    if (this.el.statFps) this.el.statFps.textContent = `${stats.fps} FPS`;
    if (this.el.statMs) this.el.statMs.textContent = `${stats.frameTimeMs} ms`;
    if (this.el.statTris) this.el.statTris.textContent = Number(stats.triangles || 0).toLocaleString('zh-TW');
    if (this.el.statCalls) this.el.statCalls.textContent = `${stats.calls}`;
    if (this.el.statEntities) this.el.statEntities.textContent = `${stats.animatedEntities} 項`;
    if (this.el.statWeather) this.el.statWeather.textContent = stats.weatherLabel || '北歐晴晝';
  }

  showLandmarkCard(lm) {
    if (!lm || !this.el.landmarkCard) return;
    this.activeLandmark = lm;
    this.hidePersonDialog();
    if (this.el.landmarkCardIcon) this.el.landmarkCardIcon.textContent = lm.icon || '📍';
    if (this.el.landmarkCardBadge) {
      this.el.landmarkCardBadge.textContent = lm.badge || '園區地標';
      this.el.landmarkCardBadge.style.background = lm.color || '#0062B8';
    }
    if (this.el.landmarkCardName) this.el.landmarkCardName.textContent = lm.name;
    if (this.el.landmarkCardSummary) this.el.landmarkCardSummary.textContent = lm.summary || '';
    if (this.el.btnLandmarkFly) this.el.btnLandmarkFly.textContent = `🚀 ${lm.actionLabel || '飛往此地標'}`;
    this.el.landmarkCard.classList.remove('hidden');
  }

  hideLandmarkCard() {
    this.activeLandmark = null;
    this.el.landmarkCard?.classList.add('hidden');
  }

  updateAutoTourUI(state) {
    this.isAutoTourActive = Boolean(state.active);
    this.el.btnAutoTour4K?.classList.toggle('is-active', this.isAutoTourActive);
    this.el.autoTourBanner?.classList.toggle('hidden', !this.isAutoTourActive);
    if (this.isAutoTourActive && state.stop) {
      this.el.autoTourTitle.textContent = state.stop.title;
      this.el.autoTourSub.textContent = state.stop.subtitle;
      this.el.autoTourProgress.textContent = `${state.index + 1} / ${state.total}`;
    }
  }

  updateModeUI(mode) {
    this.currentMode = mode;
    const isStreet = mode === VIEW_MODES.WALK || mode === VIEW_MODES.STREET_1F;

    this.el.modeButtons.forEach((btn) => {
      const active = btn.dataset.mode === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    this.el.btnLevel5F?.classList.toggle('is-active', mode === VIEW_MODES.WALK || mode === VIEW_MODES.DOLLHOUSE);
    this.el.btnLevel1F?.classList.toggle('is-active', mode === VIEW_MODES.STREET_1F || mode === VIEW_MODES.CAMPUS);
    this.el.gsvControls?.classList.toggle('hidden', !isStreet);

    this.el.campusPresetsBar.classList.toggle('hidden', mode !== VIEW_MODES.CAMPUS);
    this.el.btnExitOutdoor?.classList.toggle('hidden', mode !== VIEW_MODES.WALK);
    this.el.btnWalkEnterLobby.classList.toggle('hidden', mode === VIEW_MODES.WALK);

    const floorShort = this.manifest?.meta?.floorShort || '5F';
    if (mode === VIEW_MODES.STREET_1F) {
      this.el.brandFloorLabel.textContent = '1F 示範園區方圓 100m 實景';
      this.el.locationSubtitle.textContent = '示範科技園區創新大道 100 號 · 點擊地面或白色箭頭漫遊';
      this.el.minimapTitleLabel.textContent = '1F 示範園區 100m 實景地圖';
      if (this.el.minimapLegendText) this.el.minimapLegendText.textContent = '小黃人位置 · 創新大道 / 7-11 / 北歐咖啡館 / 生態池';
      this.el.currentRoomPill.textContent = this.isTouch ? '找同事/地標' : '1F 示範園區 · 找同事/地標';
      this.hidePersonDialog();
    } else if (mode === VIEW_MODES.DOLLHOUSE) {
      this.el.brandFloorLabel.textContent = `B 棟 ${this.manifest?.meta?.floorLabel || '5F（2A～2H）'}`;
      this.el.locationSubtitle.textContent = `目前視角：${floorShort} 全層掀頂鳥瞰（點標籤飛入實景）`;
      this.el.minimapTitleLabel.textContent = `${floorShort} 實景小地圖`;
      this.el.currentRoomPill.textContent = this.isTouch ? `${floorShort} 掀頂` : `${floorShort} 掀頂鳥瞰 · 空間傳送`;
      this.hidePersonDialog();
    } else if (mode === VIEW_MODES.CAMPUS) {
      this.el.brandFloorLabel.textContent = '北歐智慧科技園區';
      this.el.locationSubtitle.textContent = '目前視角：北歐示範園區全景 3D 鳥瞰（含方圓 100m 實景）';
      this.el.minimapTitleLabel.textContent = '1F 示範園區 100m 實景地圖';
      this.el.currentRoomPill.textContent = this.isTouch ? '園區鳥瞰' : '園區全景鳥瞰 · 找同事/地標';
      this.hidePersonDialog();
    } else {
      this.el.brandFloorLabel.textContent = `B 棟 ${this.manifest?.meta?.floorLabel || '5F（2A～2H）'}`;
      this.el.minimapTitleLabel.textContent = `${floorShort} 實景小地圖`;
      if (this.el.minimapLegendText) this.el.minimapLegendText.textContent = '小黃人位置 · 69 位同仁即時點位 · 點擊秒飛';
      this.currentRoomId = null;
    }

    if (!isStreet) {
      this.setPointerLockUI(false);
      this.setChevronTooltip('');
      this.el.touchLookHint?.classList.add('hidden');
    }
  }

  setPointerLockUI(locked, reason = '') {
    const isLocked = Boolean(locked);
    this.el.walkReticle.classList.toggle('hidden', !isLocked);
    this.el.pointerLockBanner.classList.toggle('hidden', !isLocked);
    if (this.el.chkAutoPointerLock) {
      this.el.chkAutoPointerLock.checked = isLocked;
    }
    if (!isLocked && (reason === 'keyboard' || reason === 'escape')) {
      this.showActivityToast(
        '🖱️ 已解除視角鎖定：現在可點地板移動、點右下 2D 小地圖秒飛（按 WASD 再次置中鎖定視角）',
        'day'
      );
    }
  }

  updateMouseSensitivityUI(mult, showToast = false) {
    const val = Number.isFinite(mult) ? mult : 1.0;
    const formatted = `${val.toFixed(1)}×`;
    if (this.el.mouseSensReadout) {
      this.el.mouseSensReadout.textContent = formatted;
    }
    if (this.el.mouseSensSlider) {
      this.el.mouseSensSlider.value = val.toFixed(1);
    }
    if (showToast) {
      this.showActivityToast(`🎯 WASD 準星滑鼠靈敏度：${formatted}（按 [ / ] 可即時微調）`, 'day');
    }
  }

  setFollowTourUI(active, guideName = '') {
    this.isFollowingTour = Boolean(active);
    this.el.btnGuidedTour?.classList.toggle('is-active', this.isFollowingTour);
    this.el.followTourBanner?.classList.toggle('hidden', !this.isFollowingTour);
    if (this.isFollowingTour && this.el.followTourText) {
      this.el.followTourText.textContent = `正在跟隨 ${guideName || '導覽員'} 逛北歐示範 5F · 拖曳或點擊地面隨時自由接管`;
    }
  }

  showPersonDialog(info) {
    if (!info) return;
    this.activePersonInfo = info;
    this.el.personAvatar.textContent = info.name.slice(0, 1);
    this.el.personAvatar.classList.toggle('is-female', info.gender === 'f');
    this.el.personAvatar.classList.toggle('is-male', info.gender !== 'f');
    this.el.personName.textContent = info.name;
    this.el.personEn.textContent = info.englishName || '';
    this.el.personEmpId.textContent = `#${info.empId || ''} · ${info.genderLabel || ''}`;
    this.el.personEmpId.classList.toggle('is-female', info.gender === 'f');
    this.el.personEmpId.classList.toggle('is-male', info.gender !== 'f');
    this.el.personRole.textContent = `${info.role}（${info.zoneLabel}）`;
    this.el.personOutfit.textContent = info.outfitLabel || '';
    this.el.personText.textContent = info.greeting;

    this.el.btnPersonPeer.classList.toggle('hidden', !info.nearbyPeerName);
    if (info.nearbyPeerName) {
      const peerShort = info.nearbyPeerName.split('（')[0];
      const isIntercom = info.nearbyPeerMode === 'intercom';
      this.el.btnPersonPeer.textContent = isIntercom
        ? `📞 與 ${peerShort} 內線互動`
        : `🤝 與 ${peerShort} 互動`;
    }
    this.el.btnPersonFollow.classList.toggle('hidden', !info.canFollow);
    this.el.btnPersonVisit.classList.toggle('hidden', !info.recommendRoomId);
    this.el.personDialog.classList.remove('hidden');

    if (this.isTouch) {
      this.setDrawerOpen(false);
      this.setMobileMinimapOpen(false);
    }
    this._emitOverlayState();
  }

  hidePersonDialog() {
    const wasOpen = !this.el.personDialog.classList.contains('hidden');
    this.activePersonInfo = null;
    this.el.personDialog.classList.add('hidden');
    if (wasOpen) {
      this._emitOverlayState();
    }
  }

  updateFps(fps, renderRes = null) {
    if (this.el.fpsIndicator) {
      const resTxt = renderRes ? `${renderRes.width}×${renderRes.height} · ` : '';
      this.el.fpsIndicator.textContent = `${resTxt}${fps} FPS`;
    }
  }

  updateCurrentLocation(x, z, nearest1FLabel = '') {
    if (this.currentMode === VIEW_MODES.STREET_1F) {
      const distInfo = getDistanceFromBuildingB(x, z);
      const distM = Math.round(distInfo.fromDoor);
      const prefix = `距 B 棟正門 ${distM}m（100m 探索區）`;
      this.el.locationSubtitle.textContent = nearest1FLabel
        ? `${prefix} · ${nearest1FLabel}`
        : `北歐示範園區 1F 戶外實景 · ${prefix}`;
      return;
    }

    if (this.currentMode !== VIEW_MODES.WALK) return;
    if (!this.manifest || !this.manifest.rooms.length) return;

    let matched = this.manifest.rooms.find(
      (r) =>
        x >= r.bounds2d.minX &&
        x <= r.bounds2d.maxX &&
        z >= r.bounds2d.minZ &&
        z <= r.bounds2d.maxZ
    );

    if (!matched) {
      let bestDist = Infinity;
      for (const r of this.manifest.rooms) {
        const d = Math.hypot(x - r.center[0], z - r.center[2]);
        if (d < bestDist) {
          bestDist = d;
          matched = r;
        }
      }
    }

    if (matched && matched.id !== this.currentRoomId) {
      this.currentRoomId = matched.id;
      const prefix = matched.code ? `${matched.code} · ` : '';
      this.el.currentRoomPill.textContent = `${prefix}${matched.name}`;
      this.el.locationSubtitle.textContent = `5F 室內實景：${prefix}${matched.name}`;

      const cards = this.el.roomList.querySelectorAll('.room-card');
      cards.forEach((card) => {
        card.classList.toggle('is-current', card.dataset.roomId === matched.id);
      });
    }
  }

  _emitOverlayState() {
    const drawerOpen = !this.el.spacesDrawer.classList.contains('is-collapsed');
    const minimapOpen = !this.el.minimapCard.classList.contains('is-mobile-hidden');
    const dialogOpen = !this.el.personDialog.classList.contains('hidden');
    this.el.gsvControls?.classList.toggle('is-shifted', (this.isTouch || window.innerWidth <= 820) && minimapOpen);
    this.cb.onOverlayChange?.({ drawerOpen, minimapOpen, dialogOpen });
  }

  setMobileMinimapOpen(open) {
    this.el.minimapCard.classList.toggle('is-mobile-hidden', !open);
    this.el.btnMobileMinimap.classList.toggle('is-active', open);
    if (open) {
      this.setDrawerOpen(false);
      this.hidePersonDialog();
      this.cb.onMinimapShown?.();
    }
    this._emitOverlayState();
  }

  setDrawerTab(tabId) {
    this.activeDrawerTab = tabId;
    this.el.drawerTabs.forEach((btn) => {
      const act = btn.dataset.drawerTab === tabId;
      btn.classList.toggle('is-active', act);
      btn.setAttribute('aria-selected', String(act));
    });
    this.el.drawerPanePeople.classList.toggle('hidden', tabId !== 'people');
    this.el.drawerPaneRooms.classList.toggle('hidden', tabId !== 'rooms');
  }

  setDrawerOpen(open, targetTab = null) {
    if (targetTab) this.setDrawerTab(targetTab);
    this.el.spacesDrawer.classList.toggle('is-collapsed', !open);
    this.el.btnOpenSpaces.classList.toggle('is-active', open);
    this.el.btnOpenPeople?.classList.toggle('is-active', open && this.activeDrawerTab === 'people');
    if (open) {
      this.el.settingsPopover.classList.add('hidden');
      this.el.btnToggleSettings.classList.remove('is-active');
      this.hidePersonDialog();
      if (this.isTouch) {
        this.el.minimapCard.classList.add('is-mobile-hidden');
        this.el.btnMobileMinimap.classList.remove('is-active');
      }
    }
    this._emitOverlayState();
  }

  openGallery(startIndex = 0) {
    this.galleryIndex = Math.max(0, Math.min(this.galleryItems.length - 1, startIndex));
    this.galleryZoomed = false;
    this._updateGalleryView();
    this.el.galleryModal.classList.remove('hidden');
    this.el.settingsPopover.classList.add('hidden');
    this.el.btnToggleSettings.classList.remove('is-active');
  }

  closeGallery() {
    this.el.galleryModal.classList.add('hidden');
    this.galleryZoomed = false;
    this.el.galleryViewport.classList.remove('is-zoomed');
  }

  _renderPeopleFilterChips() {
    this.el.peopleFilterChips.innerHTML = '';
    for (const chip of PEOPLE_FILTER_CHIPS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `zone-chip${chip.id === this.activePeopleFilter ? ' is-active' : ''}`;
      btn.innerHTML = `<span class="chip-dot" style="background:${chip.color}"></span><span>${this._esc(chip.label)}</span>`;
      btn.addEventListener('click', () => {
        this.activePeopleFilter = chip.id;
        this._renderPeopleFilterChips();
        this._renderPeopleList();
      });
      this.el.peopleFilterChips.appendChild(btn);
    }
  }

  _renderPeopleList() {
    this.el.peopleList.innerHTML = '';
    const kw = this.peopleSearchKeyword.trim().toLowerCase();

    const filtered = this.employees.filter((e) => {
      if (this.activePeopleFilter === 'male' && e.gender !== 'm') return false;
      if (this.activePeopleFilter === 'female' && e.gender !== 'f') return false;
      if (this.activePeopleFilter === 'engineer' && e.rank !== 'engineer') return false;
      if (this.activePeopleFilter === 'leaders' && e.rank !== 'exec' && e.rank !== 'manager') return false;
      if (this.activePeopleFilter === 'sales' && !['2000', '2001', '2100', '7000'].includes(e.deptCode)) return false;
      if (this.activePeopleFilter === 'pm_mat' && !['8000', '8100', '6400', '2200', '3000'].includes(e.deptCode)) return false;
      if (this.activePeopleFilter === 'admin_fin' && !['1000', '6000', '6100', '6200', '2300'].includes(e.deptCode)) return false;

      if (!kw) return true;
      return (
        e.name.toLowerCase().includes(kw) ||
        e.englishName.toLowerCase().includes(kw) ||
        e.empId.toLowerCase().includes(kw) ||
        e.deptName.toLowerCase().includes(kw) ||
        e.deptCode.toLowerCase().includes(kw) ||
        e.outfitLabel.toLowerCase().includes(kw) ||
        e.title.toLowerCase().includes(kw) ||
        e.genderLabel.toLowerCase().includes(kw)
      );
    });

    if (filtered.length === 0) {
      this.el.peopleList.innerHTML = '<div class="room-empty">找不到符合的同仁，請輸入姓名、英文名、工號或部門關鍵字。</div>';
      return;
    }

    for (const emp of filtered) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'emp-card';
      btn.dataset.empId = emp.empId;
      const gCls = emp.gender === 'f' ? 'is-female' : 'is-male';
      const gSym = emp.gender === 'f' ? '♀ 女' : '♂ 男';
      btn.innerHTML = `
        <div class="emp-card-top">
          <div class="emp-name-line">
            <strong>${this._esc(emp.name)}</strong>
            <span class="emp-en">${this._esc(emp.englishName)}</span>
          </div>
          <span class="emp-id-pill ${gCls}">#${this._esc(emp.empId)} · ${gSym}</span>
        </div>
        <div class="emp-sub">${this._esc(emp.deptCode)} ${this._esc(emp.deptName)} · ${this._esc(emp.zoneLabel)}</div>
        <div class="emp-outfit">${this._esc(emp.outfitLabel)}</div>
      `;
      btn.addEventListener('click', () => {
        this.cb.onFocusEmployee?.(emp.id);
        if (window.innerWidth <= 960 || this.isTouch) {
          this.setDrawerOpen(false);
        }
      });
      this.el.peopleList.appendChild(btn);
    }
  }

  _renderGalleryThumbs() {
    this.el.galleryThumbs.innerHTML = '';
    this.galleryItems.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `gallery-thumb${idx === this.galleryIndex ? ' is-active' : ''}`;
      btn.innerHTML = `<span class="thumb-idx">0${idx + 1}</span><span class="thumb-label">${this._esc(item.title.split('・')[0])}</span>`;
      btn.addEventListener('click', () => {
        this.galleryIndex = idx;
        this.galleryZoomed = false;
        this._updateGalleryView();
      });
      this.el.galleryThumbs.appendChild(btn);
    });
  }

  _updateGalleryView() {
    const item = this.galleryItems[this.galleryIndex];
    if (!item) return;

    this.el.galleryCounter.textContent = `${this.galleryIndex + 1} / ${this.galleryItems.length} · RTX 3070 Cycles OptiX 3840×2160`;
    this.el.galleryItemTitle.textContent = item.title;
    this.el.galleryItemSub.textContent = item.subtitle;

    this.el.galleryViewport.classList.toggle('is-zoomed', this.galleryZoomed);
    this.el.btnGalleryZoom.textContent = this.galleryZoomed ? '🔍 還原符合視窗' : '🔍 1:1 放大檢視';

    const img = this.el.galleryMainImg;
    this.el.galleryEmptyState.classList.add('hidden');
    img.classList.remove('hidden');
    img.alt = item.title;
    img.onerror = () => {
      img.classList.add('hidden');
      this.el.galleryEmptyTitle.textContent = `4K 模擬圖準備中：${item.title}`;
      this.el.galleryEmptyState.classList.remove('hidden');
    };
    img.onload = () => {
      img.classList.remove('hidden');
      this.el.galleryEmptyState.classList.add('hidden');
    };
    img.src = item.url;

    const thumbs = this.el.galleryThumbs.querySelectorAll('.gallery-thumb');
    thumbs.forEach((t, idx) => t.classList.toggle('is-active', idx === this.galleryIndex));
  }

  _renderZoneChips() {
    if (!this.manifest) return;
    this.el.zoneFilterChips.innerHTML = '';

    const chips = [
      { id: 'all', label: '全部空間', color: '#55725B' },
      { id: '1F_STREET', label: '🗺️ 1F 100m 實景地標', color: '#1A73E8' },
      ...this.manifest.zones,
    ];
    for (const zone of chips) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `zone-chip${zone.id === this.activeZoneFilter ? ' is-active' : ''}`;
      btn.dataset.zoneId = zone.id;
      btn.innerHTML = `<span class="chip-dot" style="background:${zone.color}"></span><span>${this._esc(zone.label)}</span>`;
      btn.addEventListener('click', () => {
        this.activeZoneFilter = zone.id;
        this._renderZoneChips();
        this._renderRoomList();
      });
      this.el.zoneFilterChips.appendChild(btn);
    }
  }

  _renderRoomList() {
    if (!this.manifest) return;
    this.el.roomList.innerHTML = '';

    const kw = this.searchKeyword.trim().toLowerCase();

    // 若選中全部或 1F 實景地標，先顯示北歐示範園區方圓 100m 實景地標卡片
    if (this.activeZoneFilter === 'all' || this.activeZoneFilter === '1F_STREET') {
      const is1FKeyword = kw === '1f' || kw === '100m' || kw === '示範園區' || kw === '戶外' || kw === '街景';
      const streetFiltered = STREET_NODES_1F.filter((n) => {
        if (!kw) return true;
        if (is1FKeyword) return true;
        const lbl = n.label.toLowerCase();
        return lbl.includes(kw) || (kw === '7-11' && lbl.includes('7-eleven'));
      });
      for (const node of streetFiltered) {
        if (this.activeZoneFilter === 'all' && !kw && !['1f_b_entrance', '1f_boardwalk_s', '1f_clubhouse_711', '1f_shuttle', '1f_parking_bc'].includes(node.id)) {
          continue;
        }
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'room-card';
        btn.innerHTML = `
          <div class="room-card-top">
            <span class="room-tag" style="background:#1A73E822;color:#1558B0;border-color:#1A73E855">1F 街景</span>
            <span class="room-meta">方圓 100m 實景</span>
          </div>
          <div class="room-card-name">${this._esc(node.label)}</div>
        `;
        btn.addEventListener('click', () => {
          this.cb.onSelectStreetNode1F?.(node);
          if (window.innerWidth <= 900 || this.isTouch) this.setDrawerOpen(false);
        });
        this.el.roomList.appendChild(btn);
      }
    }

    if (this.activeZoneFilter === '1F_STREET') return;

    const zoneColorMap = new Map(
      this.manifest.zones.map((z) => [z.id, z.color || DEFAULT_ZONE_COLORS[z.id] || '#8FA693'])
    );

    const filtered = this.manifest.rooms.filter((r) => {
      if (this.activeZoneFilter !== 'all' && r.zone !== this.activeZoneFilter) return false;
      if (!kw) return true;
      return (
        r.name.toLowerCase().includes(kw) ||
        r.code.toLowerCase().includes(kw) ||
        r.zone.toLowerCase().includes(kw) ||
        r.description.toLowerCase().includes(kw)
      );
    });

    if (filtered.length === 0 && this.el.roomList.children.length === 0) {
      this.el.roomList.innerHTML = '<div class="room-empty">找不到相符的空間或地標，請嘗試其他關鍵字。</div>';
      return;
    }

    for (const room of filtered) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `room-card${room.id === this.currentRoomId ? ' is-current' : ''}`;
      btn.dataset.roomId = room.id;

      const meta = [];
      if (room.ping !== null && room.ping > 0) meta.push(`${room.ping} 坪`);
      if (room.seats !== null && room.seats > 0) meta.push(`${room.seats} 席`);
      if (meta.length === 0) meta.push('彈性預留');

      const color = zoneColorMap.get(room.zone) || '#8FA693';

      btn.innerHTML = `
        <div class="room-card-top">
          <span class="room-tag" style="background:${color}24;color:#2C3034;border-color:${color}66">${this._esc(room.code || room.zone)}</span>
          <span class="room-meta">${this._esc(meta.join(' · '))}</span>
        </div>
        <div class="room-card-name">${this._esc(room.name)}</div>
        ${room.description ? `<div class="room-card-desc">${this._esc(room.description)}</div>` : ''}
      `;

      btn.addEventListener('click', () => {
        this.cb.onSelectRoom?.(room);
        if (window.innerWidth <= 900 || this.isTouch) {
          this.setDrawerOpen(false);
        }
      });

      this.el.roomList.appendChild(btn);
    }
  }

  _renderCampusPresets() {
    if (!this.manifest) return;
    this.el.campusPresetsList.innerHTML = '';

    for (const preset of this.manifest.aerialPresets) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-pill';
      btn.textContent = preset.name;
      btn.addEventListener('click', () => {
        this.el.campusPresetsList.querySelectorAll('.preset-pill').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        this.cb.onSelectAerialPreset?.(preset);
      });
      this.el.campusPresetsList.appendChild(btn);
    }

    const streetBtn = document.createElement('button');
    streetBtn.type = 'button';
    streetBtn.className = 'preset-pill';
    streetBtn.textContent = '🗺️ 降落 1F 創新大道街景';
    streetBtn.addEventListener('click', () => {
      this.cb.onModeSelect?.(VIEW_MODES.STREET_1F);
    });
    this.el.campusPresetsList.appendChild(streetBtn);

    const lobbyBtn = document.createElement('button');
    lobbyBtn.type = 'button';
    lobbyBtn.className = 'preset-pill is-accent';
    lobbyBtn.textContent = `飛進北歐示範 ${this.manifest.meta.floorShort} 大廳 →`;
    lobbyBtn.addEventListener('click', () => {
      this.cb.onFlyToLobby?.();
    });
    this.el.campusPresetsList.appendChild(lobbyBtn);

    const firstPresetBtn = this.el.campusPresetsList.querySelector('.preset-pill');
    if (firstPresetBtn) firstPresetBtn.classList.add('is-active');
  }

  _updateQualityHint(mode, renderRes = null) {
    const preset = QUALITY_PRESETS[mode] || QUALITY_PRESETS.balanced;
    const base = this.isTouch ? preset.hintTouch : preset.hintDesktop;
    const resStr = renderRes ? `（目前畫布 ${renderRes.width}×${renderRes.height}，DPR ${renderRes.dpr}x）` : '';
    this.el.qualityHint.textContent = `${base}${resStr}`;
  }

  _bindEvents() {
    this.el.modeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onModeSelect?.(btn.dataset.mode);
      });
    });

    this.el.charStyleButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onCharacterStyleChange?.(btn.dataset.charStyle);
      });
    });

    this.el.officeActivityButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onOfficeActivityChange?.(btn.dataset.officeActivity);
      });
    });

    this.el.dayNightButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.lighting) {
          this.cb.onLightingChange?.(btn.dataset.lighting, true);
        } else if (btn.dataset.dayNight) {
          this.cb.onDayNightChange?.(btn.dataset.dayNight);
        }
      });
    });

    this.el.btnAutoOrbit?.addEventListener('click', () => {
      this.cb.onToggleAutoRotate?.();
    });

    this.el.btnCollapseQuick?.addEventListener('click', () => {
      const collapsed = this.el.quickPillsRow?.classList.toggle('is-collapsed');
      if (this.el.btnCollapseQuick) {
        this.el.btnCollapseQuick.textContent = collapsed ? '▼' : '▲';
        this.el.btnCollapseQuick.setAttribute('aria-expanded', String(!collapsed));
      }
    });

    this.el.btnCleanRecord?.addEventListener('click', () => {
      this.cb.onToggleCleanRecord?.();
    });

    this.el.btnRestoreUi?.addEventListener('click', () => {
      this.cb.onToggleCleanRecord?.(false);
    });

    this.el.btnCloseLandmark?.addEventListener('click', () => {
      this.hideLandmarkCard();
    });

    this.el.btnLandmarkFly?.addEventListener('click', () => {
      if (this.activeLandmark) {
        const lm = this.activeLandmark;
        this.hideLandmarkCard();
        this.cb.onFlyToLandmark?.(lm);
      }
    });

    this.el.btnCloseStats?.addEventListener('click', () => {
      this.setPerfStatsVisible(false);
    });

    this.el.btnOpenPeople?.addEventListener('click', () => {
      const isClosed = this.el.spacesDrawer.classList.contains('is-collapsed');
      const alreadyPeople = !isClosed && this.activeDrawerTab === 'people';
      this.setDrawerOpen(!alreadyPeople, 'people');
    });

    this.el.btnAutoTour4K?.addEventListener('click', () => {
      this.cb.onToggleAutoTour4K?.();
    });

    this.el.btnTourNext?.addEventListener('click', () => {
      this.cb.onAutoTourNext?.();
    });

    this.el.btnTourStop?.addEventListener('click', () => {
      this.cb.onAutoTourStop?.();
    });

    this.el.btnToggleRt?.addEventListener('click', () => {
      this.cb.onToggleRayTracing?.(!this.rayTracingEnabled);
    });

    this.el.chkRaytracing?.addEventListener('change', () => {
      this.cb.onToggleRayTracing?.(this.el.chkRaytracing.checked);
    });

    this.el.sunTimeSlider?.addEventListener('input', () => {
      const val = Number(this.el.sunTimeSlider.value);
      this.el.sunTimeReadout.textContent = formatHourClock(val);
      this.cb.onSunTimeChange?.(val);
    });

    this.el.btnGuidedTour?.addEventListener('click', () => {
      this.cb.onToggleGuidedTour?.();
    });

    this.el.btnStopFollow?.addEventListener('click', () => {
      this.cb.onStopFollowTour?.();
    });

    this.el.btnOpenGallery?.addEventListener('click', () => {
      this.openGallery(0);
    });

    this.el.btnToggleMusic?.addEventListener('click', () => {
      this.cb.onToggleMusic?.();
    });

    this.el.btnToggleSettings.addEventListener('click', () => {
      const opening = this.el.settingsPopover.classList.contains('hidden');
      this.el.settingsPopover.classList.toggle('hidden', !opening);
      this.el.btnToggleSettings.classList.toggle('is-active', opening);
      if (opening) this.setDrawerOpen(false);
    });

    this.el.btnToggleHelp.addEventListener('click', () => {
      this.el.helpModal.classList.remove('hidden');
    });

    // 右側 Google Maps 街景控制組
    this.el.btnCompass?.addEventListener('click', () => this.cb.onAlignNorth?.());
    this.el.btnZoomIn?.addEventListener('click', () => this.cb.onZoomIn?.());
    this.el.btnZoomOut?.addEventListener('click', () => this.cb.onZoomOut?.());
    this.el.btnLevel5F?.addEventListener('click', () => this.cb.onModeSelect?.(VIEW_MODES.WALK));
    this.el.btnLevel1F?.addEventListener('click', () => this.cb.onModeSelect?.(VIEW_MODES.STREET_1F));

    // 同仁對話氣泡動作
    this.el.btnClosePersonDialog?.addEventListener('click', () => {
      this.hidePersonDialog();
      this.cb.onClosePersonDialog?.();
    });

    this.el.btnPersonPeer?.addEventListener('click', () => {
      if (this.activePersonInfo) {
        const id = this.activePersonInfo.id;
        this.hidePersonDialog();
        this.cb.onClosePersonDialog?.();
        this.cb.onTriggerPeerChat?.(id);
      }
    });

    this.el.btnPersonFollow?.addEventListener('click', () => {
      if (this.activePersonInfo) {
        const id = this.activePersonInfo.id;
        this.hidePersonDialog();
        this.cb.onFollowPerson?.(id);
      }
    });

    this.el.btnPersonVisit?.addEventListener('click', () => {
      if (this.activePersonInfo?.recommendRoomId) {
        const roomId = this.activePersonInfo.recommendRoomId;
        this.hidePersonDialog();
        this.cb.onClosePersonDialog?.();
        this.cb.onJumpToRoomId?.(roomId);
      }
    });

    // 抽屜分頁切換與搜尋
    this.el.drawerTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setDrawerTab(btn.dataset.drawerTab);
      });
    });

    this.el.peopleSearchInput?.addEventListener('input', () => {
      this.peopleSearchKeyword = this.el.peopleSearchInput.value;
      this._renderPeopleList();
    });

    this.el.roomSearchInput?.addEventListener('input', () => {
      this.searchKeyword = this.el.roomSearchInput.value;
      this._renderRoomList();
    });

    // 4K 圖庫控制
    this.el.btnGalleryPrev?.addEventListener('click', () => {
      this.galleryIndex = (this.galleryIndex - 1 + this.galleryItems.length) % this.galleryItems.length;
      this.galleryZoomed = false;
      this._updateGalleryView();
    });

    this.el.btnGalleryNext?.addEventListener('click', () => {
      this.galleryIndex = (this.galleryIndex + 1) % this.galleryItems.length;
      this.galleryZoomed = false;
      this._updateGalleryView();
    });

    const toggleZoom = () => {
      if (this.el.galleryMainImg.classList.contains('hidden')) return;
      this.galleryZoomed = !this.galleryZoomed;
      this._updateGalleryView();
    };
    this.el.btnGalleryZoom?.addEventListener('click', toggleZoom);
    this.el.galleryMainImg?.addEventListener('click', toggleZoom);

    this.el.btnGalleryJump?.addEventListener('click', () => {
      const item = this.galleryItems[this.galleryIndex];
      this.closeGallery();
      if (item) this.cb.onJumpFromGallery?.(item);
    });

    this.el.galleryModal?.addEventListener('click', (e) => {
      if (e.target === this.el.galleryModal) this.closeGallery();
    });

    window.addEventListener('keydown', (e) => {
      if (this.el.galleryModal.classList.contains('hidden')) return;
      if (e.key === 'Escape') this.closeGallery();
      else if (e.key === 'ArrowLeft') this.el.btnGalleryPrev.click();
      else if (e.key === 'ArrowRight') this.el.btnGalleryNext.click();
    });

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-close');
        if (targetId === 'gallery-modal') {
          this.closeGallery();
          return;
        }
        const target = document.getElementById(targetId);
        target?.classList.add('hidden');
        if (targetId === 'settings-popover') {
          this.el.btnToggleSettings.classList.remove('is-active');
        }
      });
    });

    this.el.helpModal.addEventListener('click', (e) => {
      if (e.target === this.el.helpModal) {
        this.el.helpModal.classList.add('hidden');
      }
    });

    this.el.btnOpenSpaces.addEventListener('click', () => {
      const isCollapsed = this.el.spacesDrawer.classList.contains('is-collapsed');
      this.setDrawerOpen(isCollapsed);
    });
    this.el.btnCloseDrawer.addEventListener('click', () => this.setDrawerOpen(false));

    this.el.btnToggleMinimapSize.addEventListener('click', () => {
      if (this.isTouch || window.innerWidth <= 768) {
        this.setMobileMinimapOpen(false);
      } else {
        const minimized = this.el.minimapCard.classList.toggle('is-minimized');
        this.el.btnToggleMinimapSize.textContent = minimized ? '+' : '－';
      }
    });

    this.el.btnMobileMinimap.addEventListener('click', () => {
      const willOpen = this.el.minimapCard.classList.contains('is-mobile-hidden');
      this.setMobileMinimapOpen(willOpen);
    });

    this.el.btnExitOutdoor?.addEventListener('click', () => {
      this.cb.onExitToOutdoor?.();
    });

    this.el.portalPromptBanner?.addEventListener('click', () => {
      if (this._activeNearbyPortal) {
        this.cb.onActivatePortal?.(this._activeNearbyPortal);
      }
    });

    this.el.btnWalkEnterLobby.addEventListener('click', () => {
      this.cb.onFlyToLobby?.();
    });

    this.el.lightingButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.el.lightingButtons.forEach((b) => b.classList.toggle('is-active', b === btn));
        this.cb.onLightingChange?.(btn.dataset.lighting);
      });
    });

    this.el.qualityButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const quality = btn.dataset.quality;
        this.el.qualityButtons.forEach((b) => b.classList.toggle('is-active', b === btn));
        this.cb.onQualityChange?.(quality);
      });
    });

    this.el.chkTogglePeople?.addEventListener('change', () => {
      this.peopleEnabled = this.el.chkTogglePeople.checked;
      this.cb.onTogglePeople?.(this.peopleEnabled);
    });

    this.el.chkToggleLabels?.addEventListener('change', () => {
      this.labelsEnabled = this.el.chkToggleLabels.checked;
      this.cb.onToggleLabels?.(this.labelsEnabled);
    });

    this.el.chkToggleLandmarks?.addEventListener('change', () => {
      this.cb.onToggleLandmarks?.(this.el.chkToggleLandmarks.checked);
    });

    this.el.chkShowStats?.addEventListener('change', () => {
      this.setPerfStatsVisible(this.el.chkShowStats.checked);
      this.cb.onTogglePerfStats?.(this.el.chkShowStats.checked);
    });

    this.el.mouseSensSlider?.addEventListener('input', () => {
      const nextVal = Number.parseFloat(this.el.mouseSensSlider.value);
      if (Number.isFinite(nextVal)) {
        this.updateMouseSensitivityUI(nextVal, false);
        this.cb.onMouseSensitivityChange?.(nextVal);
      }
    });

    this.el.chkAutoPointerLock.addEventListener('change', () => {
      this.cb.onAutoPointerLockChange?.(this.el.chkAutoPointerLock.checked);
    });
  }

  _esc(str) {
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }
}
