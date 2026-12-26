// 光影導師 AI Camera Coach — 主控制器（真實相機 WebRTC + 陀螺儀 IMU + 即時光影色彩渲染 + AR 構圖引導 + 成片大師相框）

import { COMPOSITION_SCHEMES, FILM_FILTERS, DEMO_SCENES, drawSyntheticScene } from './presets.js';
import { LocalVisionCoachEngine } from './vision_engine.js';
import { runAiMasterDiagnosis } from './gemini_coach.js';

const STORAGE_KEY_API = 'ai_camera_coach_gemini_key';
const STORAGE_KEY_MODEL = 'ai_camera_coach_gemini_model';
const SHUTTER_STEPS = ['1/4000', '1/2000', '1/1000', '1/800', '1/500', '1/250', '1/125', '1/60', '1/30', '1/15', '1/4'];

const state = {
  mode: 'camera', // 'camera' | 'demo' | 'uploaded'
  facingMode: 'environment',
  stream: null,
  videoTrack: null,
  trackCaps: {},

  schemeIndex: 0,
  demoSceneIndex: 0,
  uploadedImg: null,
  demoSubjectOffset: { x: 0, y: 0 },

  // 相機手動與 AI 設定值
  zoom: 1.0,
  ev: 0.0,
  iso: 100,
  shutter: '1/250',
  wb: 5400,
  filterId: 'clean_portrait',
  aspect: '3:4',

  // 輔助功能開關
  zebraOn: false,
  voiceOn: false,
  lastSpokenText: '',
  lastSpokenAt: 0,
  spotPoint: null, // { x: 0~1, y: 0~1 }
  activeDrawerParam: null,

  // 陀螺儀（真實感測或滑桿模擬）
  hasHardwareGyro: false,
  imu: { pitch: 0.0, roll: 0.0 },

  // 最新測光與 AI 診斷結果
  latestTelemetry: null,
  latestAiReport: null,
  lastCapturedRawCanvas: null,
  lastCapturedMeta: null
};

const visionEngine = new LocalVisionCoachEngine();

// DOM 元件快取
const el = {
  viewportFrame: document.getElementById('viewportFrame'),
  video: document.getElementById('cameraVideo'),
  renderCanvas: document.getElementById('renderCanvas'),
  overlayCanvas: document.getElementById('overlayCanvas'),
  histogramCanvas: document.getElementById('histogramCanvas'),
  focusReticle: document.getElementById('focusReticle'),
  focusLabel: document.getElementById('focusLabel'),
  flashEffect: document.getElementById('flashEffect'),

  personaBtn: document.getElementById('personaBtn'),
  personaLabel: document.getElementById('personaLabel'),
  voiceBtn: document.getElementById('voiceBtn'),
  zebraBtn: document.getElementById('zebraBtn'),
  demoSceneBtn: document.getElementById('demoSceneBtn'),
  settingsBtn: document.getElementById('settingsBtn'),

  lightDirIcon: document.getElementById('lightDirIcon'),
  lightStatusText: document.getElementById('lightStatusText'),
  imuReadout: document.getElementById('imuReadout'),
  scoreNum: document.getElementById('scoreNum'),

  coachCard: document.getElementById('coachCard'),
  levelMovingPhone: document.getElementById('levelMovingPhone'),
  imuPermissionTrigger: document.getElementById('imuPermissionTrigger'),
  coachRoleTag: document.getElementById('coachRoleTag'),
  coachStateBadge: document.getElementById('coachStateBadge'),
  coachHeadline: document.getElementById('coachHeadline'),
  coachSubline: document.getElementById('coachSubline'),
  aiScanBtn: document.getElementById('aiScanBtn'),

  zoomBar: document.getElementById('zoomBar'),
  schemeBtn: document.getElementById('schemeBtn'),
  currentSchemeName: document.getElementById('currentSchemeName'),
  autoApplyBtn: document.getElementById('autoApplyBtn'),
  aspectBtn: document.getElementById('aspectBtn'),

  sliderDrawer: document.getElementById('sliderDrawer'),
  drawerTitle: document.getElementById('drawerTitle'),
  drawerReason: document.getElementById('drawerReason'),
  sliderControlsWrap: document.getElementById('sliderControlsWrap'),
  paramRangeInput: document.getElementById('paramRangeInput'),
  snapToRecBtn: document.getElementById('snapToRecBtn'),
  filterChipsWrap: document.getElementById('filterChipsWrap'),
  simGyroWrap: document.getElementById('simGyroWrap'),
  simPitchInput: document.getElementById('simPitchInput'),
  simRollInput: document.getElementById('simRollInput'),

  paramStrip: document.getElementById('paramStrip'),
  valEv: document.getElementById('valEv'),
  recEv: document.getElementById('recEv'),
  valIso: document.getElementById('valIso'),
  recIso: document.getElementById('recIso'),
  valShutter: document.getElementById('valShutter'),
  recShutter: document.getElementById('recShutter'),
  valWb: document.getElementById('valWb'),
  recWb: document.getElementById('recWb'),
  valFilter: document.getElementById('valFilter'),
  recFilter: document.getElementById('recFilter'),
  valGyro: document.getElementById('valGyro'),
  recGyro: document.getElementById('recGyro'),

  galleryBtn: document.getElementById('galleryBtn'),
  galleryPlaceholder: document.getElementById('galleryPlaceholder'),
  galleryThumbImg: document.getElementById('galleryThumbImg'),
  shutterBtn: document.getElementById('shutterBtn'),
  shutterInnerText: document.getElementById('shutterInnerText'),
  flipCamBtn: document.getElementById('flipCamBtn'),
  photoUploadInput: document.getElementById('photoUploadInput'),

  schemeModal: document.getElementById('schemeModal'),
  schemeGrid: document.getElementById('schemeGrid'),
  aiReportModal: document.getElementById('aiReportModal'),
  aiReportContent: document.getElementById('aiReportContent'),
  applyAiReportBtn: document.getElementById('applyAiReportBtn'),
  galleryModal: document.getElementById('galleryModal'),
  capturedPreviewImg: document.getElementById('capturedPreviewImg'),
  watermarkToggle: document.getElementById('watermarkToggle'),
  capturedMetaBadge: document.getElementById('capturedMetaBadge'),
  downloadPhotoBtn: document.getElementById('downloadPhotoBtn'),
  uploadSampleBtn: document.getElementById('uploadSampleBtn'),
  settingsModal: document.getElementById('settingsModal'),
  requestGyroPermBtn: document.getElementById('requestGyroPermBtn'),
  triggerUploadFromSetBtn: document.getElementById('triggerUploadFromSetBtn'),
  apiKeyInput: document.getElementById('apiKeyInput'),
  modelSelect: document.getElementById('modelSelect')
};

const sourceBufferCanvas = document.createElement('canvas');
const sourceBufferCtx = sourceBufferCanvas.getContext('2d', { willReadFrequently: true });

function currentScheme() {
  return COMPOSITION_SCHEMES[state.schemeIndex];
}

function currentFilter() {
  return FILM_FILTERS.find((f) => f.id === state.filterId) || FILM_FILTERS[0];
}

async function initCamera(facing = state.facingMode) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    switchToDemoMode();
    return;
  }

  try {
    if (state.stream) {
      state.stream.getTracks().forEach((t) => t.stop());
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: facing },
        width: { ideal: 1920 },
        height: { ideal: 1440 }
      }
    });
    state.stream = stream;
    state.facingMode = facing;
    state.videoTrack = stream.getVideoTracks()[0] || null;
    state.trackCaps = (state.videoTrack && state.videoTrack.getCapabilities)
      ? state.videoTrack.getCapabilities()
      : {};
    el.video.srcObject = stream;
    await el.video.play();
    state.mode = 'camera';
    el.demoSceneBtn.classList.remove('active');
    applyHardwareConstraintsIfSupported();
  } catch (_err) {
    // 電腦無鏡頭或尚未走 HTTPS 時，自動無縫進入高擬真光影實景模擬器
    switchToDemoMode();
  }
}

function switchToDemoMode(nextScene = false) {
  if (nextScene && state.mode === 'demo') {
    state.demoSceneIndex = (state.demoSceneIndex + 1) % DEMO_SCENES.length;
  }
  state.mode = 'demo';
  el.demoSceneBtn.classList.add('active');
  const scene = DEMO_SCENES[state.demoSceneIndex];
  el.demoSceneBtn.textContent = `🖼️ ${scene.title.slice(0, 4)}`;
  // 預設將模擬陀螺儀設在稍微需要微調的角度，讓使用者立即體驗動態引導效果
  if (!state.hasHardwareGyro && state.imu.pitch === 0 && state.imu.roll === 0) {
    state.imu.pitch = currentScheme().targetPitch;
    el.simPitchInput.value = String(state.imu.pitch);
  }
}

/**
 * 若手機瀏覽器支援底層 WebRTC ImageCapture 硬體約束（如 Android Chrome），同步寫入真實鏡頭感光參數
 */
async function applyHardwareConstraintsIfSupported() {
  if (!state.videoTrack || !state.videoTrack.applyConstraints) return;
  const caps = state.trackCaps || {};
  const adv = {};

  if (caps.zoom) {
    adv.zoom = Math.max(caps.zoom.min, Math.min(caps.zoom.max, state.zoom));
  }
  if (caps.exposureCompensation) {
    adv.exposureCompensation = Math.max(
      caps.exposureCompensation.min,
      Math.min(caps.exposureCompensation.max, state.ev)
    );
  }
  if (caps.colorTemperature) {
    adv.colorTemperature = Math.max(
      caps.colorTemperature.min,
      Math.min(caps.colorTemperature.max, state.wb)
    );
    if (caps.whiteBalanceMode && caps.whiteBalanceMode.includes('manual')) {
      adv.whiteBalanceMode = 'manual';
    }
  }
  if (caps.iso) {
    adv.iso = Math.max(caps.iso.min, Math.min(caps.iso.max, state.iso));
  }

  if (Object.keys(adv).length > 0) {
    try {
      await state.videoTrack.applyConstraints({ advanced: [adv] });
    } catch (_e) {
      // iOS Safari 等不支援的欄位由軟體光影引擎無縫接管
    }
  }
}

/**
 * 啟用手機陀螺儀（支援 iOS 13+ DeviceOrientationEvent.requestPermission）
 */
async function enableHardwareGyro() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const res = await DeviceOrientationEvent.requestPermission();
      if (res !== 'granted') return;
    }
    window.addEventListener('deviceorientation', (ev) => {
      if (ev.beta === null || ev.gamma === null) return;
      state.hasHardwareGyro = true;
      // 直立握持手機時，beta 約 90 度為平視 0 度；大於 90 為仰拍(+)，小於 90 為俯拍(-)
      const rawPitch = ev.beta - 86;
      const rawRoll = ev.gamma;
      state.imu.pitch = state.imu.pitch * 0.75 + Math.max(-65, Math.min(65, rawPitch)) * 0.25;
      state.imu.roll = state.imu.roll * 0.75 + Math.max(-45, Math.min(45, rawRoll)) * 0.25;
    }, true);
  } catch (_err) {
    // 桌機環境維持滑桿模擬
  }
}

function resizeCanvases() {
  const rect = el.viewportFrame.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(320, Math.round(rect.width * dpr));
  const h = Math.max(400, Math.round(rect.height * dpr));
  if (el.renderCanvas.width !== w || el.renderCanvas.height !== h) {
    el.renderCanvas.width = w;
    el.renderCanvas.height = h;
    el.overlayCanvas.width = w;
    el.overlayCanvas.height = h;
    sourceBufferCanvas.width = w;
    sourceBufferCanvas.height = h;
  }
}

/**
 * 將原始畫面加上焦段倍率裁切、曝光 EV、色溫 WB、大師底片色調與高光過曝斑馬紋渲染到主取景畫布
 */
function renderProcessedFrame(timeMs) {
  resizeCanvases();
  const w = el.renderCanvas.width;
  const h = el.renderCanvas.height;
  const rCtx = el.renderCanvas.getContext('2d', { willReadFrequently: true });

  // 1. 先取得未套用濾鏡的原始環境光影畫面（供測光引擎客觀分析現場光線）
  sourceBufferCtx.clearRect(0, 0, w, h);
  const effectiveZoom = state.mode === 'camera' && state.trackCaps.zoom ? 1.0 : Math.max(1.0, state.zoom);

  if (state.mode === 'camera' && el.video.readyState >= 2) {
    drawCoverWithZoom(sourceBufferCtx, el.video, el.video.videoWidth, el.video.videoHeight, w, h, effectiveZoom, state.facingMode === 'user');
  } else if (state.mode === 'uploaded' && state.uploadedImg) {
    drawCoverWithZoom(sourceBufferCtx, state.uploadedImg, state.uploadedImg.naturalWidth, state.uploadedImg.naturalHeight, w, h, effectiveZoom, false);
  } else {
    const scene = DEMO_SCENES[state.demoSceneIndex];
    sourceBufferCtx.save();
    if (effectiveZoom > 1.01) {
      const cx = w * 0.5;
      const cy = h * 0.45;
      sourceBufferCtx.translate(cx, cy);
      sourceBufferCtx.scale(effectiveZoom, effectiveZoom);
      sourceBufferCtx.translate(-cx, -cy);
    }
    drawSyntheticScene(sourceBufferCtx, w, h, scene.id, timeMs / 1000, state.demoSubjectOffset);
    sourceBufferCtx.restore();
  }

  // 2. 將曝光補償 EV、感光度與快門亮度聯動、色溫 WB 與大師底片濾鏡即時渲染至顯示畫布
  const filter = currentFilter();
  const evGain = Math.pow(2, state.ev * 0.58);
  const brightnessPct = Math.max(45, Math.min(185, Math.round(100 * evGain)));
  const contrastPct = Math.round(100 * filter.contrast);
  const saturatePct = Math.round(100 * filter.saturate);

  rCtx.save();
  rCtx.filter = `brightness(${brightnessPct}%) contrast(${contrastPct}%) saturate(${saturatePct}%)`;
  rCtx.drawImage(sourceBufferCanvas, 0, 0, w, h);
  rCtx.filter = 'none';

  // 白平衡色溫 Kelvin 暖冷光學疊加補償（以 5400K 為基準）
  const wbDelta = (state.wb - 5400) / 1600 + filter.warmShift / 40;
  if (Math.abs(wbDelta) > 0.04) {
    rCtx.globalCompositeOperation = 'soft-light';
    if (wbDelta > 0) {
      rCtx.fillStyle = `rgba(255, 182, 92, ${Math.min(0.32, wbDelta * 0.22)})`;
    } else {
      rCtx.fillStyle = `rgba(110, 185, 255, ${Math.min(0.32, Math.abs(wbDelta) * 0.22)})`;
    }
    rCtx.fillRect(0, 0, w, h);
    rCtx.globalCompositeOperation = 'source-over';
  }

  // 比例遮幅（3:4 / 4:5 / 16:9 / 1:1）
  drawAspectMask(rCtx, w, h, state.aspect);

  // 高光過曝斑馬紋（Zebra Stripes）即時警示
  if (state.zebraOn) {
    drawZebraStripes(rCtx, w, h, timeMs);
  }
  rCtx.restore();
}

function drawCoverWithZoom(ctx, media, mw, mh, cw, ch, zoom, mirror) {
  if (!mw || !mh) return;
  const mediaRatio = mw / mh;
  const canvasRatio = cw / ch;
  let sw = mw;
  let sh = mh;
  if (mediaRatio > canvasRatio) {
    sw = mh * canvasRatio;
  } else {
    sh = mw / canvasRatio;
  }
  sw /= zoom;
  sh /= zoom;
  const sx = (mw - sw) * 0.5;
  const sy = (mh - sh) * 0.5;

  ctx.save();
  if (mirror) {
    ctx.translate(cw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(media, sx, sy, sw, sh, 0, 0, cw, ch);
  ctx.restore();
}

function drawAspectMask(ctx, w, h, aspect) {
  let targetRatio = 3 / 4;
  if (aspect === '4:5') targetRatio = 4 / 5;
  else if (aspect === '1:1') targetRatio = 1;
  else if (aspect === '16:9') targetRatio = 9 / 16; // 直式 9:16 滿版或電影橫幅

  if (aspect === '16:9') {
    // 電影寬銀幕上下遮幅
    const activeH = w * (9 / 16);
    const bar = Math.max(0, (h - activeH) * 0.5);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
    ctx.fillRect(0, 0, w, bar);
    ctx.fillRect(0, h - bar, w, bar);
    return;
  }

  const currentRatio = w / h;
  if (currentRatio < targetRatio) {
    const activeH = w / targetRatio;
    const bar = Math.max(0, (h - activeH) * 0.5);
    if (bar > 4) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.68)';
      ctx.fillRect(0, 0, w, bar);
      ctx.fillRect(0, h - bar, w, bar);
    }
  }
}

function drawZebraStripes(ctx, w, h, timeMs) {
  const step = 6;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const phase = Math.floor(timeMs / 90) % 12;

  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const i = (y * w + x) * 4;
      if (d[i] > 247 && d[i + 1] > 247 && d[i + 2] > 245) {
        if (((x + y + phase) % (step * 2)) < step) {
          d[i] = 255;
          d[i + 1] = 64;
          d[i + 2] = 64;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * 繪製 AR 構圖網格、人像站位輪廓、電子水平儀與主體對位動態導引箭頭
 */
function renderArOverlay(telemetry, timeMs) {
  const canvas = el.overlayCanvas;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const scheme = currentScheme();
  const isAligned = telemetry.aligned;
  const guideColor = isAligned ? 'rgba(52, 211, 153, 0.88)' : 'rgba(255, 255, 255, 0.36)';
  const accentColor = isAligned ? '#34d399' : '#fbbf24';

  ctx.save();

  // 1. 基礎構圖輔助線（依當前構圖方案切換）
  ctx.strokeStyle = guideColor;
  ctx.lineWidth = 1.4;

  if (scheme.id === 'thirds_portrait' || scheme.id === 'backlight_glow') {
    // 三分線
    for (const frac of [1 / 3, 2 / 3]) {
      ctx.beginPath();
      ctx.moveTo(w * frac, 0);
      ctx.lineTo(w * frac, h);
      ctx.moveTo(0, h * frac);
      ctx.lineTo(w, h * frac);
      ctx.stroke();
    }
    // 人像頭部與肩膀優雅站位虛線輪廓
    const ax = w * scheme.anchor.x;
    const ay = h * scheme.anchor.y;
    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = isAligned ? 'rgba(52, 211, 153, 0.92)' : 'rgba(251, 191, 36, 0.72)';
    ctx.lineWidth = 2.2;
    // 頭部圓廓
    ctx.beginPath();
    ctx.ellipse(ax, ay - h * 0.08, w * 0.085, h * 0.062, 0, 0, Math.PI * 2);
    ctx.stroke();
    // 半身肩腰引導弧線
    ctx.beginPath();
    ctx.moveTo(ax - w * 0.17, ay + h * 0.28);
    ctx.quadraticCurveTo(ax - w * 0.16, ay + h * 0.01, ax, ay + h * 0.01);
    ctx.quadraticCurveTo(ax + w * 0.16, ay + h * 0.01, ax + w * 0.17, ay + h * 0.28);
    ctx.stroke();
    ctx.restore();
  } else if (scheme.id === 'street_perspective') {
    // 透視消失點放射線 + 建築垂直矯正線
    const vx = w * scheme.anchor.x;
    const vy = h * scheme.anchor.y;
    const corners = [[0, 0], [w, 0], [0, h], [w, h], [0, h * 0.5], [w, h * 0.5]];
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(vx, vy);
      ctx.stroke();
    }
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.beginPath();
    ctx.moveTo(w * 0.2, h * 0.1);
    ctx.lineTo(w * 0.2, h * 0.9);
    ctx.moveTo(w * 0.8, h * 0.1);
    ctx.lineTo(w * 0.8, h * 0.9);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (scheme.id === 'golden_spiral') {
    // 斐波那契黃金螺旋弧線與焦點框
    const ax = w * scheme.anchor.x;
    const ay = h * scheme.anchor.y;
    ctx.strokeStyle = isAligned ? 'rgba(52, 211, 153, 0.9)' : 'rgba(251, 191, 36, 0.68)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let t = 0; t <= Math.PI * 3.1; t += 0.08) {
      const r = 8 * Math.exp(0.306 * t);
      const x = ax - Math.cos(t) * r;
      const y = ay - Math.sin(t) * r;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else if (scheme.id === 'cinema_symmetry') {
    // 嚴謹中心對稱十字軸
    ctx.strokeStyle = isAligned ? 'rgba(52, 211, 153, 0.85)' : 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.12);
    ctx.lineTo(w * 0.5, h * 0.88);
    ctx.moveTo(w * 0.06, h * 0.5);
    ctx.lineTo(w * 0.94, h * 0.5);
    ctx.stroke();
  } else if (scheme.id === 'food_45deg') {
    // 餐桌主菜＋對角配角雙圓環三角構圖
    const mx = w * scheme.anchor.x;
    const my = h * scheme.anchor.y;
    ctx.setLineDash([8, 5]);
    ctx.strokeStyle = isAligned ? '#34d399' : '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(mx, my + h * 0.04, w * 0.25, h * 0.14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(mx + w * 0.24, my - h * 0.16, w * 0.095, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 2. 中央電子陀螺儀水平準星
  const cx = w * 0.5;
  const cy = h * 0.5;
  const rollRad = (-state.imu.roll * Math.PI) / 180;
  const pitchOffsetPx = (state.imu.pitch - scheme.targetPitch) * 2.4;
  ctx.save();
  ctx.translate(cx, cy + Math.max(-60, Math.min(60, pitchOffsetPx)));
  ctx.rotate(rollRad);
  ctx.strokeStyle = Math.abs(state.imu.roll) < 2.2 ? '#34d399' : '#fbbf24';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-42, 0);
  ctx.lineTo(-14, 0);
  ctx.moveTo(14, 0);
  ctx.lineTo(42, 0);
  ctx.stroke();
  ctx.restore();

  // 3. 目標黃金甜蜜點呼吸圓環 + 目前主體位置動態導引箭頭
  const pulse = 1 + Math.sin(timeMs / 240) * 0.08;
  const tx = w * scheme.anchor.x;
  const ty = h * scheme.anchor.y;
  const sx = w * telemetry.subjectPos.x;
  const sy = h * telemetry.subjectPos.y;

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(tx, ty, 18 * pulse, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(tx, ty, 4.5, 0, Math.PI * 2);
  ctx.fill();

  const distPx = Math.hypot(tx - sx, ty - sy);
  if (distPx > w * 0.09) {
    // 畫出從目前主體中心指向黃金點的導引箭頭
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);

    const ang = Math.atan2(ty - sy, tx - sx);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx - 13 * Math.cos(ang - 0.42), ty - 13 * Math.sin(ang - 0.42));
    ctx.lineTo(tx - 13 * Math.cos(ang + 0.42), ty - 13 * Math.sin(ang + 0.42));
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * 更新所有 UI 儀表數據、Doka 風格機位高度膠囊與相機參數推薦燈號
 */
function syncHudAndDeck(telemetry) {
  const scheme = currentScheme();
  const rec = telemetry.recommendations;

  el.lightDirIcon.textContent = telemetry.lightIcon;
  el.lightStatusText.textContent = telemetry.lightDirection;
  el.imuReadout.textContent = `${state.imu.pitch >= 0 ? '+' : ''}${state.imu.pitch.toFixed(1)}° · 水平 ${state.imu.roll.toFixed(1)}°`;
  el.scoreNum.textContent = String(telemetry.score);

  // 左下機位高度水平儀動態偏移與綠框鎖定動畫
  const dy = Math.max(-10, Math.min(10, (state.imu.pitch - scheme.targetPitch) * 0.8));
  const rot = Math.max(-22, Math.min(22, -state.imu.roll));
  el.levelMovingPhone.style.transform = `translateY(${dy.toFixed(1)}px) rotate(${rot.toFixed(1)}deg)`;

  el.coachCard.classList.toggle('aligned', telemetry.aligned);
  el.viewportFrame.classList.toggle('perfect-lock', telemetry.aligned);
  el.shutterBtn.classList.toggle('ready-green', telemetry.aligned);
  el.shutterInnerText.textContent = telemetry.aligned ? '最佳快門' : '快門';
  el.coachStateBadge.textContent = telemetry.aligned ? '完美鎖定' : '即時引導';
  el.coachHeadline.textContent = telemetry.headline;
  el.coachSubline.textContent = telemetry.subline;

  // 語音導引播報（每 4.5 秒節流，不重複唸同一句）
  if (state.voiceOn && 'speechSynthesis' in window) {
    const now = Date.now();
    if (telemetry.headline !== state.lastSpokenText && now - state.lastSpokenAt > 4500) {
      state.lastSpokenText = telemetry.headline;
      state.lastSpokenAt = now;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(telemetry.headline);
      utter.lang = 'zh-TW';
      utter.rate = 1.08;
      window.speechSynthesis.speak(utter);
    }
  }

  // 更新底部 6 格攝影機設定面板與偏差提示邊框
  el.valEv.textContent = `${state.ev >= 0 ? '+' : ''}${state.ev.toFixed(1)}`;
  el.recEv.textContent = `薦 ${rec.ev >= 0 ? '+' : ''}${rec.ev.toFixed(1)}`;

  el.valIso.textContent = String(state.iso);
  el.recIso.textContent = `薦 ${rec.iso}`;

  el.valShutter.textContent = state.shutter;
  el.recShutter.textContent = `薦 ${rec.shutter}`;

  el.valWb.textContent = `${state.wb}K`;
  el.recWb.textContent = `薦 ${rec.wb}K`;

  el.valFilter.textContent = currentFilter().name;
  const recFilterObj = FILM_FILTERS.find((f) => f.id === rec.filter);
  el.recFilter.textContent = recFilterObj ? `薦 ${recFilterObj.name.slice(0, 4)}` : 'AI 推薦';

  el.valGyro.textContent = `${state.imu.pitch >= 0 ? '+' : ''}${state.imu.pitch.toFixed(0)}°`;
  el.recGyro.textContent = `標 ${scheme.targetPitch >= 0 ? '+' : ''}${scheme.targetPitch.toFixed(0)}°`;

  // 標示尚未對齊推薦值的參數格
  const cells = el.paramStrip.querySelectorAll('.param-cell');
  cells.forEach((cell) => {
    const p = cell.dataset.param;
    let diff = false;
    if (p === 'ev') diff = Math.abs(state.ev - rec.ev) >= 0.3;
    else if (p === 'iso') diff = Math.abs(state.iso - rec.iso) >= 150;
    else if (p === 'wb') diff = Math.abs(state.wb - rec.wb) >= 450;
    cell.classList.toggle('needs-adjust', diff);
  });

  // 標示推薦焦段綠點
  el.zoomBar.querySelectorAll('.zoom-chip').forEach((btn) => {
    const z = parseFloat(btn.dataset.zoom);
    btn.classList.toggle('recommended', Math.abs(z - rec.zoom) < 0.05);
    btn.classList.toggle('active', Math.abs(z - state.zoom) < 0.05);
  });

  if (state.activeDrawerParam) {
    updateDrawerCopy(state.activeDrawerParam);
  }
}

let frameCount = 0;
function mainLoop(timeMs) {
  renderProcessedFrame(timeMs);
  // 每 2 幀運算一次測光直方圖與主體追蹤（維持 60fps 絲滑取景且極省電）
  if (frameCount % 2 === 0 || !state.latestTelemetry) {
    state.latestTelemetry = visionEngine.analyzeFrame(
      sourceBufferCanvas,
      currentScheme(),
      state.imu,
      state.spotPoint
    );
    visionEngine.drawHistogram(el.histogramCanvas, state.latestTelemetry.histograms);
    syncHudAndDeck(state.latestTelemetry);
  }
  renderArOverlay(state.latestTelemetry, timeMs);
  frameCount++;
  requestAnimationFrame(mainLoop);
}

/**
 * 展開單項攝影機參數微調滑桿抽屜
 */
function toggleParamDrawer(param) {
  if (state.activeDrawerParam === param) {
    state.activeDrawerParam = null;
    el.sliderDrawer.classList.remove('open');
    el.paramStrip.querySelectorAll('.param-cell').forEach((c) => c.classList.remove('active'));
    return;
  }

  state.activeDrawerParam = param;
  el.sliderDrawer.classList.add('open');
  el.paramStrip.querySelectorAll('.param-cell').forEach((c) => {
    c.classList.toggle('active', c.dataset.param === param);
  });

  el.sliderControlsWrap.style.display = 'none';
  el.filterChipsWrap.style.display = 'none';
  el.simGyroWrap.style.display = 'none';

  if (param === 'filter') {
    el.filterChipsWrap.style.display = 'flex';
    renderFilterChips();
  } else if (param === 'gyro') {
    el.simGyroWrap.style.display = 'flex';
    el.simPitchInput.value = String(state.imu.pitch);
    el.simRollInput.value = String(state.imu.roll);
  } else {
    el.sliderControlsWrap.style.display = 'flex';
    if (param === 'ev') {
      el.paramRangeInput.min = '-2.0';
      el.paramRangeInput.max = '2.0';
      el.paramRangeInput.step = '0.1';
      el.paramRangeInput.value = String(state.ev);
    } else if (param === 'iso') {
      el.paramRangeInput.min = '50';
      el.paramRangeInput.max = '3200';
      el.paramRangeInput.step = '25';
      el.paramRangeInput.value = String(state.iso);
    } else if (param === 'shutter') {
      el.paramRangeInput.min = '0';
      el.paramRangeInput.max = String(SHUTTER_STEPS.length - 1);
      el.paramRangeInput.step = '1';
      const idx = Math.max(0, SHUTTER_STEPS.indexOf(state.shutter));
      el.paramRangeInput.value = String(idx);
    } else if (param === 'wb') {
      el.paramRangeInput.min = '2800';
      el.paramRangeInput.max = '7500';
      el.paramRangeInput.step = '100';
      el.paramRangeInput.value = String(state.wb);
    }
  }
  updateDrawerCopy(param);
}

function updateDrawerCopy(param) {
  const rec = state.latestTelemetry ? state.latestTelemetry.recommendations : null;
  if (!rec) return;
  if (param === 'ev') {
    el.drawerTitle.textContent = `曝光補償（EV）：目前 ${state.ev >= 0 ? '+' : ''}${state.ev.toFixed(1)}`;
    el.drawerReason.textContent = rec.reasons.ev;
  } else if (param === 'iso') {
    el.drawerTitle.textContent = `感光度（ISO）：目前 ${state.iso}`;
    el.drawerReason.textContent = rec.reasons.iso;
  } else if (param === 'shutter') {
    el.drawerTitle.textContent = `快門速度（Shutter）：目前 ${state.shutter} 秒`;
    el.drawerReason.textContent = rec.reasons.shutter;
  } else if (param === 'wb') {
    el.drawerTitle.textContent = `白平衡色溫（WB）：目前 ${state.wb}K`;
    el.drawerReason.textContent = rec.reasons.wb;
  } else if (param === 'filter') {
    el.drawerTitle.textContent = `大師底片色調：${currentFilter().name}`;
    el.drawerReason.textContent = '依現場光線色溫與構圖題材調校的直出色彩曲線';
  } else if (param === 'gyro') {
    el.drawerTitle.textContent = `機位俯仰與水平校正（目標 +${currentScheme().targetPitch}°）`;
    el.drawerReason.textContent = state.hasHardwareGyro ? '已啟用手機硬體陀螺儀即時感測' : '電腦／未授權模式：可拖曳滑桿模擬手機蹲低仰拍與歪斜';
  }
}

function renderFilterChips() {
  el.filterChipsWrap.innerHTML = '';
  FILM_FILTERS.forEach((f) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `filter-chip ${f.id === state.filterId ? 'active' : ''}`;
    btn.textContent = f.name;
    btn.addEventListener('click', () => {
      state.filterId = f.id;
      renderFilterChips();
    });
    el.filterChipsWrap.appendChild(btn);
  });
}

function applyAllRecommendedParams() {
  if (!state.latestTelemetry) return;
  const rec = state.latestTelemetry.recommendations;
  state.ev = rec.ev;
  state.iso = rec.iso;
  state.shutter = rec.shutter;
  state.wb = rec.wb;
  state.zoom = rec.zoom;
  state.filterId = rec.filter;
  applyHardwareConstraintsIfSupported();

  el.autoApplyBtn.classList.add('on');
  el.autoApplyBtn.textContent = '✓ 已鎖定 AI 最佳參數';
  setTimeout(() => {
    el.autoApplyBtn.classList.remove('on');
    el.autoApplyBtn.textContent = '⚡ 一鍵套用 AI 參數';
  }, 1600);

  if (navigator.vibrate) navigator.vibrate(25);
}

/**
 * 拍照並合成「大師極簡光圈快門參數白邊相框」
 */
function capturePhoto() {
  el.flashEffect.classList.add('fire');
  setTimeout(() => el.flashEffect.classList.remove('fire'), 160);
  if (navigator.vibrate) navigator.vibrate([20, 30, 20]);

  const raw = document.createElement('canvas');
  raw.width = el.renderCanvas.width;
  raw.height = el.renderCanvas.height;
  raw.getContext('2d').drawImage(el.renderCanvas, 0, 0);

  state.lastCapturedRawCanvas = raw;
  state.lastCapturedMeta = {
    schemeName: currentScheme().name,
    persona: currentScheme().persona,
    score: state.latestTelemetry ? state.latestTelemetry.score : 92,
    zoom: state.zoom,
    ev: state.ev,
    iso: state.iso,
    shutter: state.shutter,
    wb: state.wb,
    filterName: currentFilter().name,
    timestamp: new Date().toLocaleString('zh-TW', { hour12: false })
  };

  refreshCapturedPreview();
  el.galleryPlaceholder.style.display = 'none';
  el.galleryThumbImg.style.display = 'block';
  el.galleryThumbImg.src = el.capturedPreviewImg.src;
}

function refreshCapturedPreview() {
  if (!state.lastCapturedRawCanvas || !state.lastCapturedMeta) return;
  const raw = state.lastCapturedRawCanvas;
  const meta = state.lastCapturedMeta;
  const withFrame = el.watermarkToggle.checked;

  if (!withFrame) {
    el.capturedPreviewImg.src = raw.toDataURL('image/jpeg', 0.94);
    return;
  }

  const pad = Math.round(raw.width * 0.045);
  const footerH = Math.round(raw.width * 0.16);
  const out = document.createElement('canvas');
  out.width = raw.width + pad * 2;
  out.height = raw.height + pad + footerH;

  const ctx = out.getContext('2d');
  ctx.fillStyle = '#fafaf9';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(raw, pad, pad);

  const eqMm = Math.round(24 * meta.zoom);
  ctx.fillStyle = '#111827';
  ctx.font = `700 ${Math.round(out.width * 0.030)}px -apple-system, "Segoe UI", "Microsoft JhengHei", sans-serif`;
  ctx.fillText(`AI CAMERA COACH  ·  ${meta.filterName}`, pad, raw.height + pad + footerH * 0.44);

  ctx.fillStyle = '#4b5563';
  ctx.font = `500 ${Math.round(out.width * 0.024)}px -apple-system, "Segoe UI", "Microsoft JhengHei", sans-serif`;
  const specText = `${eqMm}mm  f/1.8  ${meta.shutter}s  ISO ${meta.iso}  EV ${meta.ev >= 0 ? '+' : ''}${meta.ev.toFixed(1)}  ${meta.wb}K`;
  ctx.fillText(specText, pad, raw.height + pad + footerH * 0.76);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#059669';
  ctx.font = `700 ${Math.round(out.width * 0.028)}px -apple-system, "Segoe UI", "Microsoft JhengHei", sans-serif`;
  ctx.fillText(`構圖光影 ${meta.score} 分`, out.width - pad, raw.height + pad + footerH * 0.58);

  el.capturedMetaBadge.textContent = `${meta.schemeName} · ${meta.score} 分`;
  el.capturedPreviewImg.src = out.toDataURL('image/jpeg', 0.94);
}

function selectScheme(index) {
  state.schemeIndex = index;
  const s = currentScheme();
  state.aspect = s.aspect;
  el.aspectBtn.textContent = s.aspect;
  el.personaLabel.textContent = s.persona;
  el.coachRoleTag.textContent = s.roleTag;
  el.currentSchemeName.textContent = s.name;
  renderSchemeModalCards();
}

function renderSchemeModalCards() {
  el.schemeGrid.innerHTML = '';
  COMPOSITION_SCHEMES.forEach((s, idx) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `scheme-card ${idx === state.schemeIndex ? 'active' : ''}`;
    card.innerHTML = `
      <h4>${s.name}</h4>
      <p style="color:#6ee7b7; margin-bottom:3px; font-weight:600;">${s.persona} · 推薦 ${s.recZoom}x</p>
      <p>${s.desc}</p>
    `;
    card.addEventListener('click', () => {
      selectScheme(idx);
      el.schemeModal.classList.remove('open');
    });
    el.schemeGrid.appendChild(card);
  });
}

async function handleAiMasterDiagnosis() {
  if (!state.latestTelemetry) return;
  el.aiScanBtn.classList.add('loading');
  el.aiScanBtn.innerHTML = '<span>⏳ 診斷中</span>';

  try {
    const apiKey = localStorage.getItem(STORAGE_KEY_API) || '';
    const modelName = localStorage.getItem(STORAGE_KEY_MODEL) || 'gemini-helium';
    const report = await runAiMasterDiagnosis({
      canvas: sourceBufferCanvas,
      localTelemetry: state.latestTelemetry,
      currentScheme: currentScheme(),
      apiKey,
      modelName
    });
    state.latestAiReport = report;
    renderAiReportModal(report);
    el.aiReportModal.classList.add('open');
  } finally {
    el.aiScanBtn.classList.remove('loading');
    el.aiScanBtn.innerHTML = '<span>✨ AI 大師</span>';
  }
}

function renderAiReportModal(r) {
  const stepsHtml = (r.pose_steps || []).map((step) => `<li>${escapeHtml(step)}</li>`).join('');
  el.aiReportContent.innerHTML = `
    <div class="report-section">
      <h4>🧠 診斷引擎：${escapeHtml(r.sourceLabel)}</h4>
      <p><strong>${escapeHtml(r.scene_summary)}</strong></p>
    </div>
    <div class="report-section">
      <h4>💡 光線與明暗診斷（前因 → 對策 → 成果）</h4>
      <p>${escapeHtml(r.lighting_cause_effect)}</p>
    </div>
    <div class="report-section">
      <h4>📐 掌鏡者機位高度與角度指令</h4>
      <p>${escapeHtml(r.camera_position_cmd)}</p>
    </div>
    <div class="report-section">
      <h4>🕺 被攝者擺姿與畫面微調 3 步驟</h4>
      <ol>${stepsHtml}</ol>
    </div>
    <div class="report-section">
      <h4>🎛️ 大師建議相機設定一覽</h4>
      <p>焦段 <strong>${r.rec_zoom}x</strong> ｜ 曝光 <strong>${r.rec_ev >= 0 ? '+' : ''}${Number(r.rec_ev).toFixed(1)} EV</strong> ｜ 感光 <strong>ISO ${r.rec_iso}</strong> ｜ 快門 <strong>${escapeHtml(r.rec_shutter)}s</strong> ｜ 色溫 <strong>${r.rec_wb_kelvin}K</strong></p>
    </div>
  `;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function bindEvents() {
  // 點擊取景畫面任意處：設定 AE/AF 點測光與對焦框（在模擬模式下長按拖曳也可移動模擬人物測試構圖箭頭）
  let draggingDemo = false;
  el.overlayCanvas.addEventListener('pointerdown', (ev) => {
    const rect = el.overlayCanvas.getBoundingClientRect();
    const nx = Math.max(0.05, Math.min(0.95, (ev.clientX - rect.left) / rect.width));
    const ny = Math.max(0.05, Math.min(0.95, (ev.clientY - rect.top) / rect.height));
    state.spotPoint = { x: nx, y: ny };

    el.focusReticle.style.left = `${nx * 100}%`;
    el.focusReticle.style.top = `${ny * 100}%`;
    el.focusLabel.textContent = 'AE/AF 點測光已鎖定';
    el.focusReticle.classList.add('visible');
    clearTimeout(el.focusReticle._hideTimer);
    el.focusReticle._hideTimer = setTimeout(() => el.focusReticle.classList.remove('visible'), 2200);

    if (state.mode === 'demo') {
      draggingDemo = true;
    }
  });

  window.addEventListener('pointermove', (ev) => {
    if (!draggingDemo || state.mode !== 'demo') return;
    const rect = el.overlayCanvas.getBoundingClientRect();
    const nx = (ev.clientX - rect.left) / rect.width;
    const ny = (ev.clientY - rect.top) / rect.height;
    const base = DEMO_SCENES[state.demoSceneIndex].defaultSubject;
    state.demoSubjectOffset.x = Math.max(-0.28, Math.min(0.35, nx - base.x));
    state.demoSubjectOffset.y = Math.max(-0.22, Math.min(0.25, ny - base.y));
  });

  window.addEventListener('pointerup', () => {
    draggingDemo = false;
  });

  // 頂部按鈕列
  el.personaBtn.addEventListener('click', () => el.schemeModal.classList.add('open'));
  el.schemeBtn.addEventListener('click', () => el.schemeModal.classList.add('open'));

  el.voiceBtn.addEventListener('click', () => {
    state.voiceOn = !state.voiceOn;
    el.voiceBtn.classList.toggle('active', state.voiceOn);
    if (!state.voiceOn && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  });

  el.zebraBtn.addEventListener('click', () => {
    state.zebraOn = !state.zebraOn;
    el.zebraBtn.classList.toggle('active', state.zebraOn);
  });

  el.demoSceneBtn.addEventListener('click', () => {
    state.demoSubjectOffset = { x: 0, y: 0 };
    switchToDemoMode(true);
  });

  el.settingsBtn.addEventListener('click', () => {
    el.apiKeyInput.value = localStorage.getItem(STORAGE_KEY_API) || '';
    el.modelSelect.value = localStorage.getItem(STORAGE_KEY_MODEL) || 'gemini-helium';
    el.settingsModal.classList.add('open');
  });

  // 焦段切換
  el.zoomBar.querySelectorAll('.zoom-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.zoom = parseFloat(btn.dataset.zoom);
      applyHardwareConstraintsIfSupported();
    });
  });

  // 比例切換
  const aspects = ['3:4', '4:5', '1:1', '16:9'];
  el.aspectBtn.addEventListener('click', () => {
    const idx = (aspects.indexOf(state.aspect) + 1) % aspects.length;
    state.aspect = aspects[idx];
    el.aspectBtn.textContent = state.aspect;
  });

  // 一鍵套用全部 AI 參數
  el.autoApplyBtn.addEventListener('click', applyAllRecommendedParams);

  // 底部 6 大參數格展開抽屜
  el.paramStrip.querySelectorAll('.param-cell').forEach((cell) => {
    cell.addEventListener('click', () => toggleParamDrawer(cell.dataset.param));
  });

  el.paramRangeInput.addEventListener('input', () => {
    const p = state.activeDrawerParam;
    const v = parseFloat(el.paramRangeInput.value);
    if (p === 'ev') state.ev = v;
    else if (p === 'iso') state.iso = Math.round(v);
    else if (p === 'shutter') state.shutter = SHUTTER_STEPS[Math.round(v)] || '1/250';
    else if (p === 'wb') state.wb = Math.round(v);
    applyHardwareConstraintsIfSupported();
  });

  el.snapToRecBtn.addEventListener('click', () => {
    if (!state.latestTelemetry) return;
    const rec = state.latestTelemetry.recommendations;
    const p = state.activeDrawerParam;
    if (p === 'ev') {
      state.ev = rec.ev;
      el.paramRangeInput.value = String(rec.ev);
    } else if (p === 'iso') {
      state.iso = rec.iso;
      el.paramRangeInput.value = String(rec.iso);
    } else if (p === 'shutter') {
      state.shutter = rec.shutter;
      el.paramRangeInput.value = String(Math.max(0, SHUTTER_STEPS.indexOf(rec.shutter)));
    } else if (p === 'wb') {
      state.wb = rec.wb;
      el.paramRangeInput.value = String(rec.wb);
    }
    applyHardwareConstraintsIfSupported();
  });

  el.simPitchInput.addEventListener('input', () => {
    state.imu.pitch = parseFloat(el.simPitchInput.value);
  });
  el.simRollInput.addEventListener('input', () => {
    state.imu.roll = parseFloat(el.simRollInput.value);
  });

  el.imuPermissionTrigger.addEventListener('click', () => {
    enableHardwareGyro();
    toggleParamDrawer('gyro');
  });

  // AI 大師診斷與一鍵套用大師報告
  el.aiScanBtn.addEventListener('click', handleAiMasterDiagnosis);
  el.applyAiReportBtn.addEventListener('click', () => {
    const r = state.latestAiReport;
    if (r) {
      state.zoom = Number(r.rec_zoom) || state.zoom;
      state.ev = Number(r.rec_ev) || 0;
      state.iso = Number(r.rec_iso) || 100;
      state.shutter = r.rec_shutter || '1/250';
      state.wb = Number(r.rec_wb_kelvin) || 5400;
      if (r.rec_filter_id) state.filterId = r.rec_filter_id;
      const s = currentScheme();
      if (typeof r.target_pitch_deg === 'number') s.targetPitch = r.target_pitch_deg;
      if (typeof r.anchor_x === 'number') s.anchor.x = Math.max(0.15, Math.min(0.85, r.anchor_x));
      if (typeof r.anchor_y === 'number') s.anchor.y = Math.max(0.15, Math.min(0.85, r.anchor_y));
      applyHardwareConstraintsIfSupported();
    }
    el.aiReportModal.classList.remove('open');
  });

  // 快門、相簿與前後鏡頭切換
  el.shutterBtn.addEventListener('click', capturePhoto);

  el.galleryBtn.addEventListener('click', () => {
    if (!state.lastCapturedRawCanvas) capturePhoto();
    el.galleryModal.classList.add('open');
  });

  el.watermarkToggle.addEventListener('change', refreshCapturedPreview);

  el.downloadPhotoBtn.addEventListener('click', () => {
    if (!el.capturedPreviewImg.src) return;
    const a = document.createElement('a');
    a.href = el.capturedPreviewImg.src;
    a.download = `AI_Camera_Coach_${Date.now()}.jpg`;
    a.click();
  });

  el.flipCamBtn.addEventListener('click', () => {
    if (state.mode === 'camera') {
      const next = state.facingMode === 'environment' ? 'user' : 'environment';
      initCamera(next);
    } else {
      initCamera('environment');
    }
  });

  // 匯入任意實景照片練習構圖與調光
  const triggerUpload = () => el.photoUploadInput.click();
  el.uploadSampleBtn.addEventListener('click', triggerUpload);
  el.triggerUploadFromSetBtn.addEventListener('click', triggerUpload);

  el.photoUploadInput.addEventListener('change', (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        state.uploadedImg = img;
        state.mode = 'uploaded';
        el.galleryModal.classList.remove('open');
        el.settingsModal.classList.remove('open');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

  el.requestGyroPermBtn.addEventListener('click', enableHardwareGyro);

  // 關閉彈窗並自動儲存金鑰設定於本機
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-close');
      if (targetId === 'settingsModal') {
        localStorage.setItem(STORAGE_KEY_API, el.apiKeyInput.value.trim());
        localStorage.setItem(STORAGE_KEY_MODEL, el.modelSelect.value);
      }
      document.getElementById(targetId).classList.remove('open');
    });
  });
}

// 啟動初始化
selectScheme(0);
bindEvents();
enableHardwareGyro();
initCamera('environment');
requestAnimationFrame(mainLoop);

if ('serviceWorker' in navigator) {
  const host = window.location.hostname;
  const isPublicHttps = window.location.protocol === 'https:' && !/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) && host !== 'localhost';
  const isLocalHttp = host === 'localhost' || (host === '127.0.0.1' && window.location.protocol === 'http:');
  if (isPublicHttps || isLocalHttp) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
}
