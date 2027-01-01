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

    this.isPureGamepad = false;
    this.isGameModeActive = false;
    this.isBattleStage = false;
    this.isCrouchActive = false;
    this.isSfxMuted = false;
    this.isEmoteWheelOpen = false;
    this.activeEmoteId = null;
    this.viewPersonMode = '1p';
    this.selectedGoogleStyle = CHARACTER_STYLES.MINECRAFT || 'minecraft';
    this.googleSearchKeyword = '';
    this.playerProfile = {
      email: '',
      name: '訪客勇者',
      empId: '',
      style: CHARACTER_STYLES.HEART_ISLAND,
      isGuest: true,
    };
    this._cachedStages = null;
    this._cachedShopItems = null;
    this._cachedWallet = { coins: 120, ownedIds: ['wooden_foam_sword'], equipped: {} };
    this._lastBuffHtml = '';
    this._wasCompactViewport = null;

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
      personGameButtons: Array.from(document.querySelectorAll('#person-dialog [data-pgame]')),
      nearbyPlayPill: document.getElementById('nearby-play-pill'),
      btnNearbyOpenGames: document.getElementById('btn-nearby-open-games'),
      nearbyPlayLabel: document.getElementById('nearby-play-label'),
      btnNearbyQuickSpar: document.getElementById('btn-nearby-quick-spar'),
      minigameActionBar: document.getElementById('minigame-action-bar'),
      mgBarTitle: document.getElementById('mg-bar-title'),
      mgBarScore: document.getElementById('mg-bar-score'),
      btnMgAbort: document.getElementById('btn-mg-abort'),
      mgRpsControls: document.getElementById('mg-rps-controls'),
      mgRpsButtons: Array.from(document.querySelectorAll('#mg-rps-controls [data-rps]')),
      mgDanceControls: document.getElementById('mg-dance-controls'),
      btnMgBeatTap: document.getElementById('btn-mg-beat-tap'),
      mgBarHint: document.getElementById('mg-bar-hint'),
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
      btnGoogleProfile: document.getElementById('btn-google-profile'),
      topProfileIcon: document.getElementById('top-profile-icon'),
      topProfileLabel: document.getElementById('top-profile-label'),
      btnToggleGame: document.getElementById('btn-toggle-game'),
      btnPureGamepad: document.getElementById('btn-pure-gamepad'),
      btnExitPureGamepad: document.getElementById('btn-exit-pure-gamepad'),
      mobileQuickTiles: Array.from(document.querySelectorAll('[data-quick-trigger]')),
      gameHudStrip: document.getElementById('game-hud-strip'),
      gamePlayerChip: document.getElementById('game-player-chip'),
      gamePlayerAvatar: document.getElementById('game-player-avatar'),
      gamePlayerName: document.getElementById('game-player-name'),
      gameCoinsVal: document.getElementById('game-coins-val'),
      gameHeartsVal: document.getElementById('game-hearts-val'),
      gameBuffPills: document.getElementById('game-buff-pills'),
      gameStageBanner: document.getElementById('game-stage-banner'),
      gameStageTitle: document.getElementById('game-stage-title'),
      gameStageProgress: document.getElementById('game-stage-progress'),
      gameStageTimer: document.getElementById('game-stage-timer'),
      btnAbortStage: document.getElementById('btn-abort-stage'),
      btnToggleSfx: document.getElementById('btn-toggle-sfx'),
      btnOpenStages: document.getElementById('btn-open-stages'),
      btnStripShop: document.getElementById('btn-strip-shop'),
      emoteWheelBar: document.getElementById('emote-wheel-bar'),
      emoteButtons: Array.from(document.querySelectorAll('#emote-wheel-bar [data-emote]')),
      btnCloseEmoteWheel: document.getElementById('btn-close-emote-wheel'),
      actionPad: document.getElementById('action-pad'),
      btnToggleViewPerson: document.getElementById('btn-toggle-view-person'),
      viewPersonIcon: document.getElementById('view-person-icon'),
      viewPersonLabel: document.getElementById('view-person-label'),
      btnOpenShop: document.getElementById('btn-open-shop'),
      btnActDance: document.getElementById('btn-act-dance'),
      btnActAttack: document.getElementById('btn-act-attack'),
      btnActCrouch: document.getElementById('btn-act-crouch'),
      btnActJump: document.getElementById('btn-act-jump'),
      googleProfileModal: document.getElementById('google-profile-modal'),
      googleCurrentAvatar: document.getElementById('google-current-avatar'),
      googleCurrentName: document.getElementById('google-current-name'),
      googleCurrentSub: document.getElementById('google-current-sub'),
      btnGoogleLogout: document.getElementById('btn-google-logout'),
      gisButtonMount: document.getElementById('gis-button-mount'),
      googleBindForm: document.getElementById('google-bind-form'),
      googleEmailInput: document.getElementById('google-email-input'),
      googleNameInput: document.getElementById('google-name-input'),
      googleStyleButtons: Array.from(document.querySelectorAll('#google-style-picker [data-profile-style]')),
      btnGoogleBindSubmit: document.getElementById('btn-google-bind-submit'),
      googleProfileSearch: document.getElementById('google-profile-search'),
      googleQuickProfiles: document.getElementById('google-quick-profiles'),
      gameStageModal: document.getElementById('game-stage-modal'),
      stageModalStats: document.getElementById('stage-modal-stats'),
      gameStageList: document.getElementById('game-stage-list'),
      gameShopModal: document.getElementById('game-shop-modal'),
      shopWalletCoins: document.getElementById('shop-wallet-coins'),
      gameShopList: document.getElementById('game-shop-list'),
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
    return (
      this.isTouch ||
      (typeof window !== 'undefined' && (window.innerWidth <= 960 || window.innerHeight <= 540))
    );
  }

  _syncQuickCollapseLabel() {
    if (!this.el.btnCollapseQuick || !this.el.quickPillsRow) return;
    const collapsed = this.el.quickPillsRow.classList.contains('is-collapsed');
    const compact = this._isCompactViewport();
    if (compact) {
      this.el.btnCollapseQuick.textContent = collapsed ? '🎛️ 快捷 ▾' : '🎛️ 收合 ▴';
    } else {
      this.el.btnCollapseQuick.textContent = collapsed ? '🎛️ 快捷 ▾' : '▲';
    }
    this.el.btnCollapseQuick.setAttribute('aria-expanded', String(!collapsed));
  }

  _initDeviceDefaults() {
    if (this.isTouch) {
      this.el.deviceModeLabel.textContent = '已偵測為行動觸控裝置（360° 雙指分工搖桿 × Google 街景手勢模式）';
      this.el.helpDesktop.classList.add('hidden');
      this.el.helpTouch.classList.remove('hidden');
    } else {
      this.el.deviceModeLabel.textContent = '已偵測為電腦瀏覽器（Google Maps 街景操作 × 4K 光影追蹤）';
      this.el.helpDesktop.classList.remove('hidden');
      this.el.helpTouch.classList.add('hidden');
    }
    const compact = this._isCompactViewport();
    this._wasCompactViewport = compact;
    document.body?.classList.toggle('is-compact-hud', compact);
    if (compact) {
      this.el.minimapCard?.classList.add('is-mobile-hidden');
      this.el.quickPillsRow?.classList.add('is-collapsed');
    }
    this._syncQuickCollapseLabel();
    this._updateQualityHint('balanced');
    this._emitOverlayState();
  }

  syncResponsiveLayout() {
    const compact = this._isCompactViewport();
    document.body?.classList.toggle('is-compact-hud', compact);
    if (compact && this._wasCompactViewport !== true) {
      this.el.minimapCard?.classList.add('is-mobile-hidden');
      this.el.btnMobileMinimap?.classList.remove('is-active');
      this.el.quickPillsRow?.classList.add('is-collapsed');
    } else if (!compact && this._wasCompactViewport === true) {
      this.el.minimapCard?.classList.remove('is-mobile-hidden');
      this.el.quickPillsRow?.classList.remove('is-collapsed');
    }
    this._wasCompactViewport = compact;
    this._syncQuickCollapseLabel();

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
    this._renderGoogleQuickProfiles();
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
      this._isCompactViewport() &&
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
    const mcStyle = CHARACTER_STYLES.MINECRAFT || 'minecraft';
    const valid =
      style === mcStyle
        ? mcStyle
        : style === CHARACTER_STYLES.ACNH
          ? CHARACTER_STYLES.ACNH
          : CHARACTER_STYLES.HEART_ISLAND;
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
    if (this.el.charStyleBadge) {
      if (valid === mcStyle) {
        this.el.charStyleBadge.textContent = '麥塊方塊風';
      } else if (valid === CHARACTER_STYLES.HEART_ISLAND) {
        this.el.charStyleBadge.textContent = '政策島預設';
      } else {
        this.el.charStyleBadge.textContent = '動物森友會';
      }
    }
    if (this.el.charStyleHint) {
      this.el.charStyleHint.textContent =
        meta?.hint ||
        (valid === mcStyle
          ? '麥塊立體像素方塊人風格：支援泡棉劍揮擊、潛行蹲下防跌落與 K-Pop 韓國熱舞動作。'
          : '');
    }
    if (Array.isArray(refreshedEmployees) && refreshedEmployees.length > 0) {
      this.employees = refreshedEmployees;
      this._renderPeopleList();
      this._renderGoogleQuickProfiles();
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
    const compact = this._isCompactViewport();
    if (mode === VIEW_MODES.STREET_1F) {
      this.el.brandFloorLabel.textContent = compact ? '1F 園區' : '1F 示範園區方圓 100m 實景';
      this.el.locationSubtitle.textContent = '示範科技園區創新大道 100 號 · 點擊地面或白色箭頭漫遊';
      this.el.minimapTitleLabel.textContent = '1F 示範園區 100m 實景地圖';
      if (this.el.minimapLegendText) this.el.minimapLegendText.textContent = '小黃人位置 · 創新大道 / 7-11 / 北歐咖啡館 / 生態池';
      this.el.currentRoomPill.textContent = compact ? '找同事/地標' : '1F 示範園區 · 找同事/地標';
      this.hidePersonDialog();
    } else if (mode === VIEW_MODES.DOLLHOUSE) {
      this.el.brandFloorLabel.textContent = compact ? `B 棟 ${floorShort}` : `B 棟 ${this.manifest?.meta?.floorLabel || '5F（2A～2H）'}`;
      this.el.locationSubtitle.textContent = `目前視角：${floorShort} 全層掀頂鳥瞰（點標籤飛入實景）`;
      this.el.minimapTitleLabel.textContent = `${floorShort} 實景小地圖`;
      this.el.currentRoomPill.textContent = compact ? `${floorShort} 掀頂` : `${floorShort} 掀頂鳥瞰 · 空間傳送`;
      this.hidePersonDialog();
    } else if (mode === VIEW_MODES.CAMPUS) {
      this.el.brandFloorLabel.textContent = compact ? '示範園區' : '北歐智慧科技園區';
      this.el.locationSubtitle.textContent = '目前視角：北歐示範園區全景 3D 鳥瞰（含方圓 100m 實景）';
      this.el.minimapTitleLabel.textContent = '1F 示範園區 100m 實景地圖';
      this.el.currentRoomPill.textContent = compact ? '園區鳥瞰' : '園區全景鳥瞰 · 找同事/地標';
      this.hidePersonDialog();
    } else {
      this.el.brandFloorLabel.textContent = compact ? `B 棟 ${floorShort}` : `B 棟 ${this.manifest?.meta?.floorLabel || '5F（2A～2H）'}`;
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

  showPersonDialog(info, options = {}) {
    if (!info) return;
    // v11.1 只有玩家親自點擊該人的人頭／身體才允許彈出名片，其餘自動或靠近事件一律忽略
    if (!options.fromClick) return;
    this.activePersonInfo = info;
    this.el.personAvatar.textContent = info.name.slice(0, 1);
    this.el.personAvatar.classList.toggle('is-female', info.gender === 'f');
    this.el.personAvatar.classList.toggle('is-male', info.gender !== 'f');
    this.el.personName.textContent = info.name;
    this.el.personEn.textContent = info.englishName || '';
    const empLabel = info.empId ? `#${info.empId}${info.genderLabel ? ` · ${info.genderLabel}` : ''}` : (info.isBuddy ? '園區小夥伴' : '1F 園區好友');
    this.el.personEmpId.textContent = empLabel;
    this.el.personEmpId.classList.toggle('is-female', info.gender === 'f');
    this.el.personEmpId.classList.toggle('is-male', info.gender !== 'f');
    this.el.personRole.textContent = info.zoneLabel ? `${info.role || '園區夥伴'}（${info.zoneLabel}）` : (info.role || '園區互動夥伴');
    this.el.personOutfit.textContent = info.outfitLabel || '';
    const ultInfo = window.__NORDIC_3D__?.getPersonUltimate?.(info.empId || info.id || info.name, info.name);
    const baseGreeting = info.greeting || '嗨！來跟我一起玩遊戲吧！';
    this.el.personText.textContent = ultInfo ? `${baseGreeting}\n🔥 專屬大絕：${ultInfo.name}` : baseGreeting;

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
    document.body?.classList.add('is-minigame-open');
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
    document.body?.classList.remove('is-minigame-open');
    this.el.personDialog.classList.add('hidden');
    if (wasOpen) {
      this._emitOverlayState();
    }
  }

  setNearbyPersonPrompt(personInfo) {
    this._nearbyPersonInfo = personInfo || null;
    if (!this.el.nearbyPlayPill) return;
    const shouldHide =
      !personInfo ||
      !this.el.personDialog.classList.contains('hidden') ||
      (this.el.minigameActionBar && !this.el.minigameActionBar.classList.contains('hidden'));
    this.el.nearbyPlayPill.classList.toggle('hidden', shouldHide);
    if (!shouldHide && this.el.nearbyPlayLabel) {
      this.el.nearbyPlayLabel.textContent = `跟 ${personInfo.name} 玩遊戲`;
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
    const googleModalOpen = Boolean(this.el.googleProfileModal && !this.el.googleProfileModal.classList.contains('hidden'));
    const stageModalOpen = Boolean(this.el.gameStageModal && !this.el.gameStageModal.classList.contains('hidden'));
    const shopModalOpen = Boolean(this.el.gameShopModal && !this.el.gameShopModal.classList.contains('hidden'));
    const dialogOpen =
      !this.el.personDialog.classList.contains('hidden') ||
      googleModalOpen ||
      stageModalOpen ||
      shopModalOpen;
    this.el.gsvControls?.classList.toggle('is-shifted', this._isCompactViewport() && minimapOpen);
    this._syncMobileQuickTileStates();
    this.cb.onOverlayChange?.({
      drawerOpen,
      minimapOpen,
      dialogOpen,
      pureGamepad: this.isPureGamepad,
    });
  }

  _syncMobileQuickTileStates() {
    if (!this.el.mobileQuickTiles?.length) return;
    for (const tile of this.el.mobileQuickTiles) {
      const targetId = tile.dataset.quickTrigger;
      const targetBtn = targetId ? document.getElementById(targetId) : null;
      if (!targetBtn) continue;
      const active =
        targetBtn.classList.contains('is-active') ||
        targetBtn.classList.contains('is-playing');
      tile.classList.toggle('is-active', active);
    }
  }

  _clearMenuAutoHide() {
    if (this._menuAutoHideTimer) {
      clearTimeout(this._menuAutoHideTimer);
      this._menuAutoHideTimer = null;
    }
  }

  _scheduleMenuAutoHide() {
    this._clearMenuAutoHide();
    if (this.isPureGamepad) return;
    // v11.5 展開選單後，最多 10 秒沒動作自動隱藏回傳說對決純搖桿介面
    this._menuAutoHideTimer = setTimeout(() => {
      this._menuAutoHideTimer = null;
      if (!this.isPureGamepad) {
        this.setPureGamepadMode(true);
      }
    }, 10000);
  }

  _ensureMenuAutoHideListeners() {
    if (this._menuAutoHideBound || typeof window === 'undefined') return;
    this._menuAutoHideBound = true;
    const resetIfOpen = () => {
      if (!this.isPureGamepad) {
        this._scheduleMenuAutoHide();
      }
    };
    window.addEventListener('pointerdown', resetIfOpen, { passive: true });
    window.addEventListener('keydown', resetIfOpen, { passive: true });
  }

  setPureGamepadMode(enabled) {
    const next = Boolean(enabled);
    this.isPureGamepad = next;
    document.body?.classList.toggle('is-pure-gamepad', next);
    if (this.el.btnPureGamepad) {
      this.el.btnPureGamepad.classList.toggle('is-active', next);
      this.el.btnPureGamepad.setAttribute('aria-pressed', String(next));
    }
    if (this.el.btnExitPureGamepad) {
      this.el.btnExitPureGamepad.classList.remove('hidden');
      this.el.btnExitPureGamepad.textContent = next ? '☰ 顯示選單' : '✕ 隱藏選單';
      this.el.btnExitPureGamepad.title = next ? '點擊顯示完整選單' : '點擊立即隱藏選單（或 10 秒無動作自動隱藏）';
    }

    if (next) {
      this._clearMenuAutoHide();
      this.el.settingsPopover?.classList.add('hidden');
      this.el.btnToggleSettings?.classList.remove('is-active');
      this.setEmoteWheelOpen(false);
      this.setDrawerOpen(false);
      this.hidePersonDialog();
      this.hideLandmarkCard();
      if (this._isCompactViewport()) {
        this.el.minimapCard?.classList.add('is-mobile-hidden');
        this.el.btnMobileMinimap?.classList.remove('is-active');
      }
    } else {
      this._ensureMenuAutoHideListeners();
      this._scheduleMenuAutoHide();
    }

    this.cb.onPureGamepadChange?.(next);
    this._emitOverlayState();
  }

  setCrouchButtonActive(active) {
    this.isCrouchActive = Boolean(active);
    if (this.el.btnActCrouch) {
      this.el.btnActCrouch.classList.toggle('is-active', this.isCrouchActive);
      this.el.btnActCrouch.setAttribute('aria-pressed', String(this.isCrouchActive));
    }
  }

  updateViewPersonUI(mode) {
    const valid = mode === '3p' || mode === 'selfie' ? mode : '1p';
    this.viewPersonMode = valid;
    if (this.el.viewPersonIcon && this.el.viewPersonLabel) {
      if (valid === '3p') {
        this.el.viewPersonIcon.textContent = '👁️';
        this.el.viewPersonIcon.classList.remove('hidden');
        this.el.viewPersonLabel.textContent = '3P全身';
      } else if (valid === 'selfie') {
        this.el.viewPersonIcon.textContent = '';
        this.el.viewPersonIcon.classList.add('hidden');
        this.el.viewPersonLabel.textContent = '🤳正面';
      } else {
        this.el.viewPersonIcon.textContent = '👁️';
        this.el.viewPersonIcon.classList.remove('hidden');
        this.el.viewPersonLabel.textContent = '1P';
      }
    }
    this.el.btnToggleViewPerson?.classList.toggle('is-active', valid !== '1p');
  }

  updateSfxUI(muted) {
    this.isSfxMuted = Boolean(muted);
    if (this.el.btnToggleSfx) {
      this.el.btnToggleSfx.textContent = this.isSfxMuted ? '🔇' : '🔊';
      this.el.btnToggleSfx.classList.toggle('is-muted', this.isSfxMuted);
      this.el.btnToggleSfx.setAttribute('aria-pressed', String(this.isSfxMuted));
    }
  }

  setEmoteWheelOpen(open) {
    this.isEmoteWheelOpen = Boolean(open);
    this.el.emoteWheelBar?.classList.toggle('hidden', !this.isEmoteWheelOpen);
    if (this.el.btnActDance) {
      this.el.btnActDance.classList.toggle('is-active', this.isEmoteWheelOpen);
      this.el.btnActDance.setAttribute('aria-expanded', String(this.isEmoteWheelOpen));
    }
  }

  updatePlayerProfileUI(profile) {
    if (!profile) return;
    const isGuest = Boolean(profile.isGuest && !profile.email && !profile.empId);
    const displayName = (profile.name || profile.displayName || '訪客勇者').trim() || '訪客勇者';
    const style = profile.style || this.selectedGoogleStyle || this.characterStyle;
    this.playerProfile = {
      ...this.playerProfile,
      ...profile,
      name: displayName,
      style,
      isGuest,
    };
    this.selectedGoogleStyle = style;

    const badgeGlyph = profile.icon || (isGuest ? '🧱' : displayName.slice(0, 1).toUpperCase());

    const applyAvatarEl = (container, fallbackGlyph) => {
      if (!container) return;
      container.innerHTML = '';
      if (profile.pictureUrl) {
        const img = document.createElement('img');
        img.src = profile.pictureUrl;
        img.alt = displayName;
        img.referrerPolicy = 'no-referrer';
        img.onerror = () => {
          container.textContent = fallbackGlyph;
        };
        container.appendChild(img);
      } else {
        container.textContent = fallbackGlyph;
      }
    };

    applyAvatarEl(this.el.gamePlayerAvatar, badgeGlyph);
    applyAvatarEl(this.el.googleCurrentAvatar, badgeGlyph);

    if (this.el.gamePlayerName) {
      this.el.gamePlayerName.textContent = displayName;
    }
    if (this.el.topProfileLabel) {
      this.el.topProfileLabel.textContent = isGuest ? '角色' : displayName.slice(0, 5);
    }
    if (this.el.topProfileIcon) {
      this.el.topProfileIcon.textContent = isGuest ? '👤' : '🟢';
    }
    this.el.btnGoogleProfile?.classList.toggle('is-active', !isGuest);

    if (this.el.googleCurrentName) {
      this.el.googleCurrentName.textContent = displayName;
    }
    if (this.el.googleCurrentSub) {
      const details = [];
      if (profile.empId) details.push(`工號 #${profile.empId}`);
      if (profile.role || profile.deptName) details.push(profile.role || profile.deptName);
      if (profile.email) details.push(`已綁定 ${profile.email}`);
      const styleLabel =
        style === 'minecraft' ? '🧱 麥塊方塊人' : style === 'acnh' ? '🌿 動森 Q 版' : '🏝️ 政策島公仔';
      details.push(styleLabel);
      this.el.googleCurrentSub.textContent = isGuest
        ? `訪客漫遊中 · ${styleLabel} · 隨時可綁定 Google 信箱或取用名冊角色`
        : details.join(' · ');
    }
    if (this.el.btnGoogleLogout) {
      this.el.btnGoogleLogout.classList.toggle('hidden', isGuest);
    }
    this.el.googleStyleButtons?.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.profileStyle === style);
    });
  }

  updateGameHud(state) {
    if (!state) return;

    if (state.wallet) this._cachedWallet = state.wallet;
    if (Array.isArray(state.stages)) this._cachedStages = state.stages;
    if (Array.isArray(state.shopItems)) this._cachedShopItems = state.shopItems;

    if ('enabled' in state || 'gameMode' in state) {
      this.isGameModeActive = Boolean(state.enabled ?? state.gameMode);
      this.el.btnToggleGame?.classList.toggle('is-active', this.isGameModeActive);
      this.el.btnToggleGame?.setAttribute('aria-pressed', String(this.isGameModeActive));
      document.body?.classList.toggle('is-game-mode', this.isGameModeActive);
    }
    if ('visible' in state && this.el.gameHudStrip) {
      this.el.gameHudStrip.classList.toggle('hidden', !state.visible);
    }

    const coins = state.coins ?? state.wallet?.coins;
    if (Number.isFinite(coins) && this.el.gameCoinsVal) {
      const coinText = String(Math.max(0, Math.floor(coins)));
      this.el.gameCoinsVal.textContent = coinText;
      if (this._cachedWallet) this._cachedWallet.coins = Math.max(0, Math.floor(coins));
    }

    if (this.el.gameHeartsVal && state.hearts !== undefined) {
      if (typeof state.hearts === 'string') {
        this.el.gameHeartsVal.textContent = state.hearts;
      } else if (Number.isFinite(state.hearts)) {
        const maxH = Math.max(1, Math.min(10, Math.round(state.maxHearts || 5)));
        const curH = Math.max(0, Math.min(maxH, Math.round(state.hearts)));
        this.el.gameHeartsVal.textContent = `${'❤️'.repeat(curH)}${'🤍'.repeat(maxH - curH)}`;
      }
    }

    if (this.el.gameBuffPills) {
      const pills = [];
      if (Array.isArray(state.buffs)) {
        for (const b of state.buffs) {
          if (!b) continue;
          if (typeof b === 'string') {
            pills.push(`<span class="game-buff-chip">${this._esc(b)}</span>`);
          } else {
            const sec = Number.isFinite(b.remainingSec ?? b.timer)
              ? ` ${Math.ceil(b.remainingSec ?? b.timer)}s`
              : '';
            pills.push(
              `<span class="game-buff-chip">${this._esc(b.icon || '✨')} ${this._esc(b.label || b.name || '')}${sec}</span>`
            );
          }
        }
      } else {
        const speedSec = state.speedBuffSec ?? state.turboRemaining ?? state.speedTimer ?? 0;
        const jumpSec = state.jumpBuffSec ?? state.bounceRemaining ?? state.jumpTimer ?? 0;
        const shieldSec = state.shieldSec ?? state.shieldRemaining ?? state.shieldTimer ?? 0;
        const combo = state.combo ?? 0;
        if (speedSec > 0.1) {
          pills.push(`<span class="game-buff-chip is-turbo">⚡ 衝刺 ${Math.ceil(speedSec)}s</span>`);
        }
        if (jumpSec > 0.1) {
          pills.push(`<span class="game-buff-chip is-jump">🟢 彈跳 ${Math.ceil(jumpSec)}s</span>`);
        }
        if (shieldSec > 0.1) {
          pills.push(`<span class="game-buff-chip is-shield">🛡️ 護盾 ${Math.ceil(shieldSec)}s</span>`);
        }
        if (combo >= 2) {
          pills.push(`<span class="game-buff-chip is-combo">🔥 連擊 ×${combo}</span>`);
        }
      }
      const nextHtml = pills.join('');
      if (nextHtml !== this._lastBuffHtml) {
        this._lastBuffHtml = nextHtml;
        this.el.gameBuffPills.innerHTML = nextHtml;
      }
    }

    const mg = state.activeMiniGame || null;
    const stg = state.activeStage || state.currentStage || state.stage || (mg ? {
      id: mg.gameType,
      active: true,
      title: `${mg.title} · ${mg.opponentName}`,
      progressText: mg.progressText,
      timeLeft: mg.remainingSec,
      isBattle: mg.gameType === 'spar',
    } : null);
    if (this.el.gameStageBanner) {
      if (stg && stg.active !== false) {
        this.el.gameStageBanner.classList.remove('hidden');
        const lightState = stg.lightState || state.lightState || '';
        this.el.gameStageBanner.classList.toggle('is-redlight', lightState === 'red');
        this.el.gameStageBanner.classList.toggle('is-greenlight', lightState === 'green');

        if (this.el.gameStageTitle) {
          const prefix =
            lightState === 'red' ? '🔴 紅燈請蹲下定格！' : lightState === 'green' ? '🟢 綠燈快衝！' : '';
          this.el.gameStageTitle.textContent = prefix || stg.statusText || stg.title || stg.name || '闖關進行中';
        }
        if (this.el.gameStageProgress) {
          const progTxt =
            stg.progressText ??
            (Number.isFinite(stg.target) ? `${stg.current ?? stg.progress ?? 0} / ${stg.target}` : stg.objective || '');
          this.el.gameStageProgress.textContent = progTxt;
          this.el.gameStageProgress.classList.toggle('hidden', !progTxt);
        }
        if (this.el.gameStageTimer) {
          const sec = stg.timeLeft ?? stg.remainingSec ?? stg.elapsedSec;
          const timerTxt = stg.timerText || (Number.isFinite(sec) ? `⏱️ ${Math.max(0, Math.ceil(sec))}s` : '');
          this.el.gameStageTimer.textContent = timerTxt;
          this.el.gameStageTimer.classList.toggle('hidden', !timerTxt);
        }

        const stgId = String(stg.id || stg.stageId || '');
        const isBattle = Boolean(state.isBattleStage || stg.isBattle || stgId.includes('battle') || stgId === 'spar');
        if (this.isBattleStage !== isBattle) {
          this.isBattleStage = isBattle;
          document.body?.classList.toggle('is-battle-stage', isBattle);
          this.el.actionPad?.classList.toggle('is-battle-stage', isBattle);
        }
      } else {
        this.el.gameStageBanner.classList.add('hidden');
        this.el.gameStageBanner.classList.remove('is-redlight', 'is-greenlight');
        if (this.isBattleStage) {
          this.isBattleStage = false;
          document.body?.classList.remove('is-battle-stage');
          this.el.actionPad?.classList.remove('is-battle-stage');
        }
      }
    }

    if (this.el.minigameActionBar) {
      const showMgBar = Boolean(mg && mg.active && mg.showActionBar);
      this.el.minigameActionBar.classList.toggle('hidden', !showMgBar);
      if (showMgBar) {
        if (this.el.mgBarTitle) this.el.mgBarTitle.textContent = `${mg.title} · ${mg.opponentName}`;
        if (this.el.mgBarScore) {
          this.el.mgBarScore.textContent =
            mg.gameType === 'rps' ? `你 ${mg.playerScore} : ${mg.oppScore} ${mg.opponentName}` : mg.progressText;
        }
        if (this.el.mgBarHint) this.el.mgBarHint.textContent = mg.hint || '';
        this.el.mgRpsControls?.classList.toggle('hidden', mg.gameType !== 'rps');
        this.el.mgDanceControls?.classList.toggle('hidden', mg.gameType !== 'dance_pk');
        if (mg.gameType === 'dance_pk' && this.el.btnMgBeatTap) {
          this.el.btnMgBeatTap.textContent = `🎵 跟上節拍點擊！(${mg.perfect} / ${mg.perfectNeed} ✨)`;
          this.el.btnMgBeatTap.classList.toggle('is-on-beat', Boolean(mg.dance?.onBeat));
        }
      }
    }

    if (typeof state.sfxMuted === 'boolean') {
      this.updateSfxUI(state.sfxMuted);
    }
    if (state.viewPersonMode) {
      this.updateViewPersonUI(state.viewPersonMode);
    }
    if (typeof state.isCrouching === 'boolean') {
      this.setCrouchButtonActive(state.isCrouching);
    }
    if (state.profile) {
      this.updatePlayerProfileUI(state.profile);
    }
  }

  _renderGoogleQuickProfiles() {
    if (!this.el.googleQuickProfiles) return;
    this.el.googleQuickProfiles.innerHTML = '';
    const kw = this.googleSearchKeyword.trim().toLowerCase();

    const heroPresets = [
      {
        id: 'hero_voxel_explorer',
        icon: '🧱',
        name: '麥塊方塊探險家',
        sub: '經典青藍方塊勇者 · 適合園區跑酷與尋寶',
        style: 'minecraft',
      },
      {
        id: 'hero_turbo_captain',
        icon: '⚡',
        name: '閃電衝刺小隊長',
        sub: '活力亮金運動風 · 創新大道競速人氣角色',
        style: 'minecraft',
      },
      {
        id: 'hero_kpop_star',
        icon: '💃',
        name: 'K-Pop 舞台之星',
        sub: '潮流舞台穿搭 · 跳江南騎馬舞與 APT. 最吸睛',
        style: 'minecraft',
      },
      {
        id: 'hero_crown_guardian',
        icon: '👑',
        name: '黃金方塊守護者',
        sub: '皇家披風造型 · 歡樂泡棉劍擂台人氣王',
        style: 'minecraft',
      },
    ];

    for (const hero of heroPresets) {
      if (kw && !hero.name.toLowerCase().includes(kw) && !hero.sub.toLowerCase().includes(kw)) {
        continue;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-profile-card is-hero';
      btn.innerHTML = `
        <span class="qp-avatar is-hero" aria-hidden="true">${hero.icon}</span>
        <span class="qp-copy">
          <strong>${this._esc(hero.name)}</strong>
          <small>${this._esc(hero.sub)}</small>
        </span>
        <span class="qp-action-tag">選用</span>
      `;
      btn.addEventListener('click', () => {
        const chosenStyle = this.selectedGoogleStyle || hero.style || 'minecraft';
        const nextProfile = {
          email: '',
          name: hero.name,
          empId: '',
          heroId: hero.id,
          icon: hero.icon,
          style: chosenStyle,
          isGuest: false,
          source: 'hero',
        };
        this.updatePlayerProfileUI(nextProfile);
        this.cb.onGoogleProfileChange?.(nextProfile);
        this.closeGoogleModal();
      });
      this.el.googleQuickProfiles.appendChild(btn);
    }

    const matchedEmployees = this.employees.filter((emp) => {
      if (!kw) return true;
      return (
        emp.name.toLowerCase().includes(kw) ||
        (emp.englishName || '').toLowerCase().includes(kw) ||
        (emp.empId || '').toLowerCase().includes(kw) ||
        (emp.deptName || '').toLowerCase().includes(kw) ||
        (emp.outfitLabel || '').toLowerCase().includes(kw)
      );
    });

    for (const emp of matchedEmployees) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `quick-profile-card${this.playerProfile?.empId === emp.empId ? ' is-selected' : ''}`;
      btn.innerHTML = `
        <span class="qp-avatar ${emp.gender === 'f' ? 'is-female' : 'is-male'}" aria-hidden="true">${this._esc(emp.name.slice(0, 1))}</span>
        <span class="qp-copy">
          <strong>${this._esc(emp.name)} <em class="qp-en">${this._esc(emp.englishName || '')}</em></strong>
          <small>#${this._esc(emp.empId)} · ${this._esc(emp.deptName || '')} · ${this._esc(emp.outfitLabel || '')}</small>
        </span>
        <span class="qp-action-tag">化身</span>
      `;
      btn.addEventListener('click', () => {
        const chosenStyle = this.selectedGoogleStyle || this.characterStyle || 'minecraft';
        const nextProfile = {
          email: '',
          name: emp.name,
          englishName: emp.englishName || '',
          empId: emp.empId,
          deptName: emp.deptName || '',
          style: chosenStyle,
          isGuest: false,
          source: 'roster',
        };
        this.updatePlayerProfileUI(nextProfile);
        this.cb.onGoogleProfileChange?.(nextProfile);
        this.closeGoogleModal();
      });
      this.el.googleQuickProfiles.appendChild(btn);
    }

    if (this.el.googleQuickProfiles.children.length === 0) {
      this.el.googleQuickProfiles.innerHTML =
        '<div class="room-empty">找不到相符的角色名稱或工號，請換個關鍵字試試。</div>';
    }
  }

  openGoogleModal(profile = null) {
    if (profile) {
      this.updatePlayerProfileUI(profile);
    }
    if (this.el.googleEmailInput && this.playerProfile?.email) {
      this.el.googleEmailInput.value = this.playerProfile.email;
    }
    if (this.el.googleNameInput && !this.playerProfile?.isGuest) {
      this.el.googleNameInput.value = this.playerProfile.name || '';
    }
    this._renderGoogleQuickProfiles();
    this.el.settingsPopover?.classList.add('hidden');
    this.el.btnToggleSettings?.classList.remove('is-active');
    this.setDrawerOpen(false);
    this.el.googleProfileModal?.classList.remove('hidden');
    this._emitOverlayState();
  }

  closeGoogleModal() {
    this.el.googleProfileModal?.classList.add('hidden');
    this._emitOverlayState();
  }

  _getFallbackStages() {
    return [
      {
        id: 'stage_1f_pond_parkour',
        icon: '🌳',
        title: '關卡 1｜水岸麥塊草方塊跑酷尋寶',
        mode: 'street_1f',
        description: '沿 1F 生態水池木棧道跳上漂浮麥塊草方塊階梯與史萊姆彈跳墊，收集 12 枚跑酷金幣抵達終點黃金信標！',
        reward: 120,
        stars: 0,
      },
      {
        id: 'stage_1f_turbo_rush',
        icon: '⚡',
        title: '關卡 2｜創新大道閃電衝刺金幣賽',
        mode: 'street_1f',
        description: '沿大馬路與南側森林公園穿越 8 道發光方塊拱門，吃閃電加速方塊限時 75 秒完賽！',
        reward: 150,
        stars: 0,
      },
      {
        id: 'stage_5f_crouch_maze',
        icon: '🏢',
        title: '關卡 3｜5F 總部蹲跳特工能量搜查',
        mode: 'walk',
        description: '按「⬇️ 蹲下」潛行鑽過低矮紅石光束門、按「⬆️ 跳躍」跨過泡棉矮欄，收集 10 顆 Wi-Fi 7 能量方塊！',
        reward: 160,
        stars: 0,
      },
      {
        id: 'stage_1f_battle_arena',
        icon: '⚔️',
        title: '關卡 4｜廣場歡樂泡棉劍方塊擂台',
        mode: 'street_1f',
        description: '在 1F 正門廣場與 4 位可愛方塊小勇士拿泡棉劍歡樂比武，累積擊退彈飛 6 次放勝利煙火！',
        reward: 180,
        stars: 0,
      },
      {
        id: 'stage_1f_redlight',
        icon: '🚦',
        title: '關卡 5｜123 木頭人多人搶寶箱派對',
        mode: 'street_1f',
        description: '綠燈全力衝向南側公園黃金大寶箱，娃娃轉頭亮紅燈時按住「⬇️ 蹲下」就 100% 安全定格過關！',
        reward: 200,
        stars: 0,
      },
    ];
  }

  openStageModal(stages = null, wallet = null) {
    if (Array.isArray(stages) && stages.length > 0) {
      this._cachedStages = stages;
    }
    if (wallet) {
      this._cachedWallet = wallet;
    }
    const list = this._cachedStages?.length ? this._cachedStages : this._getFallbackStages();
    const coins = wallet?.coins ?? wallet?.totalCoins ?? this._cachedWallet?.coins ?? 120;
    const totalStars =
      wallet?.totalStars ??
      list.reduce((sum, s) => sum + Math.max(0, Number(s.stars ?? s.bestStars ?? 0)), 0);
    const maxStars = list.length * 3;

    if (this.el.stageModalStats) {
      this.el.stageModalStats.textContent = `🪙 ${Math.floor(coins)} 金幣 · ⭐ ${totalStars} / ${maxStars} 星`;
    }

    if (this.el.gameStageList) {
      this.el.gameStageList.innerHTML = '';
      for (const stg of list) {
        const stgId = stg.id || stg.stageId;
        const stars = Math.max(0, Math.min(3, Number(stg.stars ?? stg.bestStars ?? 0)));
        const starStr = `${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
        const reward = stg.reward ?? stg.bounty ?? stg.rewardCoins ?? 120;
        const floorTag = stg.mode === 'walk' ? '🏢 5F 室內總部' : '🌳 1F 戶外園區';
        const desc = stg.description || stg.desc || stg.subtitle || '';
        const isCurrent = Boolean(stg.active || stg.isCurrent);

        const card = document.createElement('div');
        card.className = `stage-card${isCurrent ? ' is-current' : ''}`;
        card.innerHTML = `
          <div class="stage-card-head">
            <span class="stage-floor-tag">${this._esc(floorTag)}</span>
            <span class="stage-stars" aria-label="過關星級">${starStr}</span>
            <span class="stage-bounty">🪙 +${this._esc(reward)}</span>
          </div>
          <h3 class="stage-card-title">${stg.icon ? `${this._esc(stg.icon)} ` : ''}${this._esc(stg.title || stg.name)}</h3>
          <p class="stage-card-desc">${this._esc(desc)}</p>
          <div class="stage-card-foot">
            <button type="button" class="primary-btn stage-start-btn" data-stage-id="${this._esc(stgId)}">
              ${isCurrent ? '🔄 重新挑戰此關' : '🚀 開始闖關'}
            </button>
          </div>
        `;
        const startBtn = card.querySelector('.stage-start-btn');
        startBtn?.addEventListener('click', () => {
          this.closeStageModal();
          this.cb.onStartStage?.(stgId);
        });
        this.el.gameStageList.appendChild(card);
      }
    }

    this.el.settingsPopover?.classList.add('hidden');
    this.el.btnToggleSettings?.classList.remove('is-active');
    this.setDrawerOpen(false);
    this.el.gameStageModal?.classList.remove('hidden');
    this._emitOverlayState();
  }

  closeStageModal() {
    this.el.gameStageModal?.classList.add('hidden');
    this._emitOverlayState();
  }

  _getFallbackShopItems() {
    return [
      {
        id: 'wooden_foam_sword',
        icon: '🗡️',
        name: '木質泡棉方塊劍',
        description: '新手免費配備！可敲開半空問號幸運方塊，也能跟方塊小夥伴歡樂比武擊退。',
        price: 0,
        owned: true,
        equipped: true,
      },
      {
        id: 'foam_diamond_sword',
        icon: '💎',
        name: '鑽石泡棉神劍',
        description: '揮擊範圍擴大、擊退彈飛力 1.6 倍，每次揮砍爆出絢麗彩虹方塊星星！',
        price: 80,
      },
      {
        id: 'turbo_boots',
        icon: '👟',
        name: '渦輪閃電加速靴',
        description: '腳踝閃耀金色飛翼，常駐移動速度提升 +35%，跑遍 100m 園區超輕快！',
        price: 100,
      },
      {
        id: 'slime_boots',
        icon: '🚀',
        name: '史萊姆彈簧靴',
        description: '翠綠彈性方塊鞋底，常駐跳躍高度提升 +40%，輕鬆跳上高階草方塊平台！',
        price: 100,
      },
      {
        id: 'firework_wand',
        icon: '🎆',
        name: '繽紛煙火魔杖',
        description: '裝備或點擊立即施放，在 3D 園區天空炸開璀璨彩色體素煙火秀！',
        price: 120,
        usable: true,
      },
      {
        id: 'kpop_spotlight',
        icon: '🪩',
        name: 'K-Pop 巨星霓虹舞台',
        description: '跳韓國熱舞時，腳下自動展開七彩霓虹方塊燈盤與漫天彩紙粒子！',
        price: 150,
      },
      {
        id: 'golden_crown',
        icon: '👑',
        name: '麥塊黃金國王皇冠',
        description: '戴在頭頂閃耀奪目，並將自動吸附金幣磁鐵範圍擴大 2.5 倍！',
        price: 200,
      },
    ];
  }

  _renderShopItems(items, wallet) {
    if (!this.el.gameShopList) return;
    const coins = Number(wallet?.coins ?? wallet?.balance ?? this._cachedWallet?.coins ?? 120);
    if (this.el.shopWalletCoins) {
      this.el.shopWalletCoins.textContent = `🪙 ${Math.max(0, Math.floor(coins))} 金幣`;
    }

    const ownedSet = new Set(
      Array.isArray(wallet?.ownedIds)
        ? wallet.ownedIds
        : Array.isArray(wallet?.ownedItems)
          ? wallet.ownedItems
          : Array.isArray(wallet?.inventory)
            ? wallet.inventory
            : []
    );
    const equippedValues = new Set();
    if (Array.isArray(wallet?.equippedIds)) {
      wallet.equippedIds.forEach((id) => equippedValues.add(id));
    } else if (wallet?.equipped && typeof wallet.equipped === 'object') {
      Object.entries(wallet.equipped).forEach(([k, v]) => {
        if (typeof v === 'string') equippedValues.add(v);
        else if (v === true) equippedValues.add(k);
      });
    }

    this.el.gameShopList.innerHTML = '';
    for (const item of items) {
      const itemId = item.id || item.itemId;
      const price = Number(item.price ?? item.cost ?? 0);
      const isOwned = Boolean(item.owned ?? item.isOwned ?? (price === 0 || ownedSet.has(itemId)));
      const isEquipped = Boolean(item.equipped ?? item.isEquipped ?? equippedValues.has(itemId));
      const isUsable = Boolean(item.usable ?? item.canUse ?? itemId === 'firework_wand');
      const canAfford = coins >= price;

      const card = document.createElement('div');
      card.className = `shop-item-card${isOwned ? ' is-owned' : ''}${isEquipped ? ' is-equipped' : ''}`;

      let actionsHtml = '';
      if (!isOwned) {
        actionsHtml = `
          <button type="button" class="primary-btn shop-act-btn${canAfford ? '' : ' is-disabled'}" data-shop-action="buy">
            ${canAfford ? `🪙 購買 (${price})` : `🔒 金幣不足 (${price})`}
          </button>
        `;
      } else {
        actionsHtml = `
          <button type="button" class="secondary-btn shop-act-btn${isEquipped ? ' is-equipped-btn' : ''}" data-shop-action="equip">
            ${isEquipped ? '✅ 已裝備' : '🛡️ 裝備'}
          </button>
          ${
            isUsable
              ? '<button type="button" class="primary-btn shop-act-btn is-use-btn" data-shop-action="use">🎆 使用</button>'
              : ''
          }
        `;
      }

      card.innerHTML = `
        <div class="shop-card-top">
          <span class="shop-item-icon" aria-hidden="true">${this._esc(item.icon || item.emoji || '🎁')}</span>
          <div class="shop-item-title-wrap">
            <strong>${this._esc(item.name || item.title)}</strong>
            <span class="shop-price-tag">${price === 0 ? '免費贈送' : `🪙 ${price} 金幣`}</span>
          </div>
        </div>
        <p class="shop-item-desc">${this._esc(item.description || item.desc || item.effect || '')}</p>
        <div class="shop-card-actions">${actionsHtml}</div>
      `;

      card.querySelectorAll('[data-shop-action]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const action = btn.getAttribute('data-shop-action');
          const res = this.cb.onShopAction?.(itemId, action);
          if (res && typeof res === 'object') {
            const nextItems = Array.isArray(res.items)
              ? res.items
              : Array.isArray(res.catalog)
                ? res.catalog
                : this._cachedShopItems || items;
            const nextWallet = res.wallet || wallet;
            this._cachedShopItems = nextItems;
            if (nextWallet) this._cachedWallet = nextWallet;
            this._renderShopItems(nextItems, this._cachedWallet);
          }
          if (action === 'use') {
            this.closeShopModal();
          }
        });
      });

      this.el.gameShopList.appendChild(card);
    }
  }

  openShopModal(items = null, wallet = null) {
    if (Array.isArray(items) && items.length > 0) {
      this._cachedShopItems = items;
    }
    if (wallet) {
      this._cachedWallet = wallet;
    }
    const list = this._cachedShopItems?.length ? this._cachedShopItems : this._getFallbackShopItems();
    this._renderShopItems(list, this._cachedWallet);

    this.el.settingsPopover?.classList.add('hidden');
    this.el.btnToggleSettings?.classList.remove('is-active');
    this.setDrawerOpen(false);
    this.el.gameShopModal?.classList.remove('hidden');
    this._emitOverlayState();
  }

  closeShopModal() {
    this.el.gameShopModal?.classList.add('hidden');
    this._emitOverlayState();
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
      this.el.quickPillsRow?.classList.toggle('is-collapsed');
      this._syncQuickCollapseLabel();
    });

    // 行動快捷功能格轉發點擊（收納於選單面板頂部）
    this.el.mobileQuickTiles?.forEach((tile) => {
      tile.addEventListener('click', () => {
        const targetId = tile.dataset.quickTrigger;
        const targetBtn = targetId ? document.getElementById(targetId) : null;
        if (!targetBtn) return;
        const closePopoverIds = new Set([
          'btn-open-people',
          'btn-auto-tour-4k',
          'btn-open-gallery',
          'btn-mobile-minimap',
          'btn-clean-record',
          'btn-toggle-help',
        ]);
        if (closePopoverIds.has(targetId)) {
          this.el.settingsPopover?.classList.add('hidden');
          this.el.btnToggleSettings?.classList.remove('is-active');
        }
        targetBtn.click();
        this._syncMobileQuickTileStates();
      });
    });

    // 頂部核心 4 鈕與遊戲狀態條互動
    this.el.btnGoogleProfile?.addEventListener('click', () => {
      if (this.cb.onOpenGoogleProfile) {
        this.cb.onOpenGoogleProfile();
      } else {
        this.openGoogleModal();
      }
    });

    this.el.gamePlayerChip?.addEventListener('click', () => {
      if (this.cb.onOpenGoogleProfile) {
        this.cb.onOpenGoogleProfile();
      } else {
        this.openGoogleModal();
      }
    });

    this.el.btnToggleGame?.addEventListener('click', () => {
      if (this.cb.onToggleGameMode) {
        this.cb.onToggleGameMode(!this.isGameModeActive);
      } else {
        this.openStageModal();
      }
    });

    this.el.btnPureGamepad?.addEventListener('click', () => {
      this.setPureGamepadMode(!this.isPureGamepad);
    });

    this.el.btnExitPureGamepad?.addEventListener('click', () => {
      this.setPureGamepadMode(!this.isPureGamepad);
    });

    this.el.btnAbortStage?.addEventListener('click', () => {
      this.cb.onAbortStage?.();
    });

    this.el.btnToggleSfx?.addEventListener('click', () => {
      this.cb.onToggleSfx?.();
    });

    this.el.btnOpenStages?.addEventListener('click', () => {
      if (this.cb.onOpenStages) {
        this.cb.onOpenStages();
      } else {
        this.openStageModal();
      }
    });

    const handleOpenShop = () => {
      if (this.cb.onOpenShop) {
        this.cb.onOpenShop();
      } else {
        this.openShopModal();
      }
    };
    this.el.btnStripShop?.addEventListener('click', handleOpenShop);
    this.el.btnOpenShop?.addEventListener('click', handleOpenShop);

    // 右下角動作控制區：蹲下（支援長按潛行＋短按切換）、跳躍、揮劍、舞步、視角
    if (this.el.btnActCrouch) {
      let crouchPointerId = null;
      let crouchDownAt = 0;
      let wasCrouchingBeforeDown = false;
      let suppressNextCrouchClick = false;

      this.el.btnActCrouch.addEventListener('pointerdown', (e) => {
        if (crouchPointerId !== null) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        crouchPointerId = e.pointerId;
        crouchDownAt = performance.now();
        wasCrouchingBeforeDown = this.isCrouchActive;
        suppressNextCrouchClick = true;
        try {
          this.el.btnActCrouch.setPointerCapture?.(e.pointerId);
        } catch {
          // 安全略過
        }
        if (!wasCrouchingBeforeDown) {
          this.setCrouchButtonActive(true);
          this.cb.onPlayerCrouch?.(true, 'hold');
        }
      });

      const finishCrouchPointer = (e) => {
        if (e.pointerId !== crouchPointerId) return;
        const heldMs = performance.now() - crouchDownAt;
        crouchPointerId = null;
        if (heldMs >= 260) {
          this.setCrouchButtonActive(false);
          this.cb.onPlayerCrouch?.(false, 'hold');
        } else if (wasCrouchingBeforeDown) {
          this.setCrouchButtonActive(false);
          this.cb.onPlayerCrouch?.(false, 'toggle');
        } else {
          this.setCrouchButtonActive(true);
          this.cb.onPlayerCrouch?.(true, 'toggle');
        }
        window.setTimeout(() => {
          suppressNextCrouchClick = false;
        }, 80);
      };

      this.el.btnActCrouch.addEventListener('pointerup', finishCrouchPointer);
      this.el.btnActCrouch.addEventListener('pointercancel', finishCrouchPointer);
      this.el.btnActCrouch.addEventListener('click', () => {
        if (suppressNextCrouchClick) {
          suppressNextCrouchClick = false;
          return;
        }
        const nextState = !this.isCrouchActive;
        this.setCrouchButtonActive(nextState);
        this.cb.onPlayerCrouch?.(nextState, 'toggle');
      });
    }

    if (this.el.btnActJump) {
      let suppressNextJumpClick = false;
      this.el.btnActJump.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        suppressNextJumpClick = true;
        this.cb.onPlayerJump?.();
        window.setTimeout(() => {
          suppressNextJumpClick = false;
        }, 120);
      });
      this.el.btnActJump.addEventListener('click', () => {
        if (suppressNextJumpClick) {
          suppressNextJumpClick = false;
          return;
        }
        this.cb.onPlayerJump?.();
      });
    }

    if (this.el.btnActAttack) {
      let suppressNextAttackClick = false;
      this.el.btnActAttack.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        suppressNextAttackClick = true;
        this.cb.onPlayerAttack?.();
        window.setTimeout(() => {
          suppressNextAttackClick = false;
        }, 120);
      });
      this.el.btnActAttack.addEventListener('click', () => {
        if (suppressNextAttackClick) {
          suppressNextAttackClick = false;
          return;
        }
        this.cb.onPlayerAttack?.();
      });
    }

    this.el.btnActDance?.addEventListener('click', () => {
      this.setEmoteWheelOpen(!this.isEmoteWheelOpen);
    });

    this.el.btnCloseEmoteWheel?.addEventListener('click', () => {
      this.setEmoteWheelOpen(false);
    });

    this.el.emoteButtons?.forEach((btn) => {
      btn.addEventListener('click', () => {
        const emoteId = btn.dataset.emote;
        if (!emoteId) return;
        this.activeEmoteId = emoteId;
        this.el.emoteButtons.forEach((b) => b.classList.toggle('is-active', b === btn));
        this.cb.onPlayerEmote?.(emoteId);
      });
    });

    this.el.btnToggleViewPerson?.addEventListener('click', () => {
      this.cb.onCycleViewPerson?.();
    });

    // Google 帳號綁定與角色快速取用表單
    this.el.googleStyleButtons?.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedGoogleStyle = btn.dataset.profileStyle || 'minecraft';
        this.el.googleStyleButtons.forEach((b) => b.classList.toggle('is-active', b === btn));
      });
    });

    this.el.googleProfileSearch?.addEventListener('input', () => {
      this.googleSearchKeyword = this.el.googleProfileSearch.value;
      this._renderGoogleQuickProfiles();
    });

    this.el.googleBindForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const rawEmail = (this.el.googleEmailInput?.value || '').trim();
      const rawName = (this.el.googleNameInput?.value || '').trim();
      if (!rawEmail && !rawName) {
        this.el.googleEmailInput?.focus();
        return;
      }
      const prefix = rawEmail.includes('@') ? rawEmail.split('@')[0].trim().toLowerCase() : rawEmail.toLowerCase();
      const matchedEmp = prefix
        ? this.employees.find((emp) => {
            const en = (emp.englishName || '').toLowerCase().replace(/\s+/g, '.');
            const enRaw = (emp.englishName || '').toLowerCase();
            return (
              en === prefix ||
              enRaw === prefix ||
              emp.name.toLowerCase() === prefix ||
              (emp.empId || '').toLowerCase() === prefix
            );
          })
        : null;

      const finalName =
        rawName ||
        matchedEmp?.name ||
        (rawEmail.includes('@') ? rawEmail.split('@')[0] : rawEmail) ||
        '方塊探險家';
      const nextProfile = {
        email: rawEmail,
        name: finalName,
        empId: matchedEmp?.empId || '',
        englishName: matchedEmp?.englishName || '',
        deptName: matchedEmp?.deptName || '',
        style: this.selectedGoogleStyle || 'minecraft',
        isGuest: false,
        source: 'google_email',
      };
      this.updatePlayerProfileUI(nextProfile);
      this.cb.onGoogleProfileChange?.(nextProfile);
      this.closeGoogleModal();
    });

    this.el.btnGoogleLogout?.addEventListener('click', () => {
      const guestProfile = {
        email: '',
        name: '訪客勇者',
        empId: '',
        style: this.characterStyle || CHARACTER_STYLES.HEART_ISLAND,
        isGuest: true,
        source: 'guest',
      };
      if (this.el.googleEmailInput) this.el.googleEmailInput.value = '';
      if (this.el.googleNameInput) this.el.googleNameInput.value = '';
      this.updatePlayerProfileUI(guestProfile);
      this.cb.onGoogleProfileChange?.(guestProfile);
      this.closeGoogleModal();
    });

    this.el.googleProfileModal?.addEventListener('click', (e) => {
      if (e.target === this.el.googleProfileModal) this.closeGoogleModal();
    });
    this.el.gameStageModal?.addEventListener('click', (e) => {
      if (e.target === this.el.gameStageModal) this.closeStageModal();
    });
    this.el.gameShopModal?.addEventListener('click', (e) => {
      if (e.target === this.el.gameShopModal) this.closeShopModal();
    });

    window.addEventListener('resize', () => {
      this.syncResponsiveLayout();
    });

    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (e.key === 'Escape') {
          document.activeElement.blur();
        }
        return;
      }
      if (e.key === 'Escape') {
        if (this.el.googleProfileModal && !this.el.googleProfileModal.classList.contains('hidden')) {
          this.closeGoogleModal();
          return;
        }
        if (this.el.gameStageModal && !this.el.gameStageModal.classList.contains('hidden')) {
          this.closeStageModal();
          return;
        }
        if (this.el.gameShopModal && !this.el.gameShopModal.classList.contains('hidden')) {
          this.closeShopModal();
          return;
        }
        if (this.isEmoteWheelOpen) {
          this.setEmoteWheelOpen(false);
        }
      } else if ((e.code === 'KeyG' || e.key === 'g' || e.key === 'G') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const anyModalOpen =
          !this.el.galleryModal.classList.contains('hidden') ||
          !this.el.helpModal.classList.contains('hidden') ||
          Boolean(this.el.googleProfileModal && !this.el.googleProfileModal.classList.contains('hidden')) ||
          Boolean(this.el.gameStageModal && !this.el.gameStageModal.classList.contains('hidden')) ||
          Boolean(this.el.gameShopModal && !this.el.gameShopModal.classList.contains('hidden'));
        if (!anyModalOpen) {
          e.preventDefault();
          this.setPureGamepadMode(!this.isPureGamepad);
        }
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
        if (targetId === 'google-profile-modal') {
          this.closeGoogleModal();
          return;
        }
        if (targetId === 'game-stage-modal') {
          this.closeStageModal();
          return;
        }
        if (targetId === 'game-shop-modal') {
          this.closeShopModal();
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
      if (this._isCompactViewport()) {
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

    // v10.1：名片四宮格遊戲、靠近邀玩膠囊與猜拳／合跳互動條事件綁定
    this.el.personGameButtons?.forEach((btn) => {
      btn.addEventListener('click', () => {
        const gameType = btn.dataset.pgame;
        const info = this.activePersonInfo;
        if (!info || !gameType) return;
        this.hidePersonDialog();
        this.cb.onStartPersonMiniGame?.(info, gameType);
      });
    });

    this.el.btnNearbyOpenGames?.addEventListener('click', () => {
      if (this._nearbyPersonInfo) {
        this.cb.onOpenNearbyPerson?.(this._nearbyPersonInfo);
      }
    });

    this.el.btnNearbyQuickSpar?.addEventListener('click', () => {
      if (this._nearbyPersonInfo) {
        this.cb.onStartPersonMiniGame?.(this._nearbyPersonInfo, 'spar');
      }
    });

    this.el.mgRpsButtons?.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onRpsChoice?.(btn.dataset.rps);
      });
    });

    this.el.btnMgBeatTap?.addEventListener('click', () => {
      this.cb.onDanceBeatTap?.();
    });

    this.el.btnMgAbort?.addEventListener('click', () => {
      this.cb.onAbortMiniGame?.();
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
