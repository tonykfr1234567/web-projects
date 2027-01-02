// 光影導師 AI Camera Coach v2.0 — 主控制器
// 整合 WebRTC 硬體相機 + 陀螺儀 IMU + 8 組擺姿骨架 AR + 光圈淺景深 + MF 峰值對焦 + 柔光補光 + 對準自動倒數快門

import {
  COMPOSITION_SCHEMES,
  POSE_TEMPLATES,
  APERTURE_STEPS,
  FILM_FILTERS,
  DEMO_SCENES,
  drawSyntheticScene
} from './presets.js';
import { LocalVisionCoachEngine } from './vision_engine.js';
import { runAiMasterDiagnosis } from './gemini_coach.js';
import { RealtimePoseCoachEngine, drawDetectedPoseOverlay } from './pose_engine.js';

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
  poseIndex: 1,
  demoSceneIndex: 0,
  uploadedImg: null,
  demoSubjectOffset: { x: 0, y: 0 },

  // 全套攝影機控制設定
  aperture: 1.8,
  zoom: 1.0,
  ev: 0.0,
  iso: 100,
  shutter: '1/250',
  wb: 5400,
  filterId: 'clean_portrait',
  aspect: '3:4',

  // 專業輔助開關
  poseTrackOn: true,
  peakingOn: false,
  zebraOn: false,
  fillLightOn: false,
  voiceOn: false,
  autoShutterOn: false,
  alignedSinceMs: 0,
  autoShutterCooldownUntil: 0,

  lastSpokenText: '',
  lastSpokenAt: 0,
  spotPoint: null,
  activeDrawerParam: null,

  hasHardwareGyro: false,
  imu: { pitch: 0.0, roll: 0.0 },

  latestTelemetry: null,
  latestPoseResult: null,
  latestAiReport: null,
  lastCapturedRawCanvas: null,
  lastCapturedMeta: null,
  shotHistory: [],
  activeHistoryIdx: -1
};

const visionEngine = new LocalVisionCoachEngine();
const poseEngine = new RealtimePoseCoachEngine();

const el = {
  viewportFrame: document.getElementById('viewportFrame'),
  video: document.getElementById('cameraVideo'),
  renderCanvas: document.getElementById('renderCanvas'),
  overlayCanvas: document.getElementById('overlayCanvas'),
  histogramCanvas: document.getElementById('histogramCanvas'),
  selfieRingLight: document.getElementById('selfieRingLight'),
  autoCountdownBadge: document.getElementById('autoCountdownBadge'),
  focusReticle: document.getElementById('focusReticle'),
  focusLabel: document.getElementById('focusLabel'),
  flashEffect: document.getElementById('flashEffect'),

  personaBtn: document.getElementById('personaBtn'),
  personaLabel: document.getElementById('personaLabel'),
  poseTrackBtn: document.getElementById('poseTrackBtn'),
  voiceBtn: document.getElementById('voiceBtn'),
  peakingBtn: document.getElementById('peakingBtn'),
  zebraBtn: document.getElementById('zebraBtn'),
  fillLightBtn: document.getElementById('fillLightBtn'),
  demoSceneBtn: document.getElementById('demoSceneBtn'),
  settingsBtn: document.getElementById('settingsBtn'),

  lightDirIcon: document.getElementById('lightDirIcon'),
  lightStatusText: document.getElementById('lightStatusText'),
  imuReadout: document.getElementById('imuReadout'),
  poseChipLabel: document.getElementById('poseChipLabel'),
  poseAiBadge: document.getElementById('poseAiBadge'),
  poseAiStatusText: document.getElementById('poseAiStatusText'),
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
  poseCycleBtn: document.getElementById('poseCycleBtn'),
  autoShutterBtn: document.getElementById('autoShutterBtn'),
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
  valAperture: document.getElementById('valAperture'),
  recAperture: document.getElementById('recAperture'),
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
  metricImu: document.getElementById('metricImu'),
  metricComp: document.getElementById('metricComp'),
  metricExp: document.getElementById('metricExp'),
  metricLight: document.getElementById('metricLight'),
  cheatSheetText: document.getElementById('cheatSheetText'),
  copyCheatSheetBtn: document.getElementById('copyCheatSheetBtn'),
  filmstripRow: document.getElementById('filmstripRow'),
  watermarkToggle: document.getElementById('watermarkToggle'),
  autoEnhanceToggle: document.getElementById('autoEnhanceToggle'),
  deleteShotBtn: document.getElementById('deleteShotBtn'),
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
const bokehBufferCanvas = document.createElement('canvas');
const bokehBufferCtx = bokehBufferCanvas.getContext('2d');

function currentScheme() {
  return COMPOSITION_SCHEMES[state.schemeIndex];
}

function currentPose() {
  return POSE_TEMPLATES[state.poseIndex] || POSE_TEMPLATES[0];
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
  el.demoSceneBtn.textContent = `🖼️ ${scene.title.slice(0, 2)}`;
  if (!state.hasHardwareGyro && state.imu.pitch === 0 && state.imu.roll === 0) {
    state.imu.pitch = currentScheme().targetPitch;
    el.simPitchInput.value = String(state.imu.pitch);
  }
}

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
  if (caps.torch && state.facingMode === 'environment') {
    adv.torch = Boolean(state.fillLightOn);
  }

  if (Object.keys(adv).length > 0) {
    try {
      await state.videoTrack.applyConstraints({ advanced: [adv] });
    } catch (_e) {
      // 不支援硬體直寫時由光學渲染管線自動接手
    }
  }
}

async function enableHardwareGyro() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const res = await DeviceOrientationEvent.requestPermission();
      if (res !== 'granted') return;
    }
    window.addEventListener('deviceorientation', (ev) => {
      if (ev.beta === null || ev.gamma === null) return;
      state.hasHardwareGyro = true;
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
    bokehBufferCanvas.width = w;
    bokehBufferCanvas.height = h;
  }
}

function renderProcessedFrame(timeMs) {
  resizeCanvases();
  const w = el.renderCanvas.width;
  const h = el.renderCanvas.height;
  const rCtx = el.renderCanvas.getContext('2d', { willReadFrequently: true });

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

  // 若開啟柔光補光，模擬正面柔光提亮暗部主體
  if (state.fillLightOn) {
    const fx = w * (state.spotPoint ? state.spotPoint.x : currentScheme().anchor.x);
    const fy = h * (state.spotPoint ? state.spotPoint.y : currentScheme().anchor.y);
    const fillGrad = sourceBufferCtx.createRadialGradient(fx, fy, 10, fx, fy, w * 0.52);
    fillGrad.addColorStop(0, 'rgba(255, 240, 218, 0.22)');
    fillGrad.addColorStop(1, 'rgba(255, 240, 218, 0)');
    sourceBufferCtx.fillStyle = fillGrad;
    sourceBufferCtx.fillRect(0, 0, w, h);
  }

  const filter = currentFilter();
  const evGain = Math.pow(2, state.ev * 0.58);
  const brightnessPct = Math.max(45, Math.min(185, Math.round(100 * evGain)));
  const contrastPct = Math.round(100 * filter.contrast);
  const saturatePct = Math.round(100 * filter.saturate);
  const colorFilterCss = `brightness(${brightnessPct}%) contrast(${contrastPct}%) saturate(${saturatePct}%)`;

  rCtx.save();

  // 光圈淺景深奶油散景模擬（當光圈 < f/4.0 時，背景外圍柔化、主體對焦區保持銳利）
  if (state.aperture < 3.6) {
    const blurPx = Math.max(1.5, ((4.0 - state.aperture) / 2.6) * 6.5);
    rCtx.filter = `${colorFilterCss} blur(${blurPx.toFixed(1)}px)`;
    rCtx.drawImage(sourceBufferCanvas, 0, 0, w, h);

    // 在離屏畫布繪製清晰合焦主體並透過放射漸層羽化合成
    bokehBufferCtx.clearRect(0, 0, w, h);
    bokehBufferCtx.filter = colorFilterCss;
    bokehBufferCtx.drawImage(sourceBufferCanvas, 0, 0, w, h);
    bokehBufferCtx.filter = 'none';

    const focusX = w * (state.spotPoint ? state.spotPoint.x : (state.latestTelemetry ? state.latestTelemetry.subjectPos.x : currentScheme().anchor.x));
    const focusY = h * (state.spotPoint ? state.spotPoint.y : (state.latestTelemetry ? state.latestTelemetry.subjectPos.y : currentScheme().anchor.y));
    const sharpRadius = w * (0.24 + state.aperture * 0.05);

    bokehBufferCtx.globalCompositeOperation = 'destination-in';
    const maskGrad = bokehBufferCtx.createRadialGradient(focusX, focusY, sharpRadius * 0.55, focusX, focusY, sharpRadius * 1.45);
    maskGrad.addColorStop(0, 'rgba(0,0,0,1)');
    maskGrad.addColorStop(1, 'rgba(0,0,0,0)');
    bokehBufferCtx.fillStyle = maskGrad;
    bokehBufferCtx.fillRect(0, 0, w, h);
    bokehBufferCtx.globalCompositeOperation = 'source-over';

    rCtx.filter = 'none';
    rCtx.drawImage(bokehBufferCanvas, 0, 0);
  } else {
    rCtx.filter = colorFilterCss;
    rCtx.drawImage(sourceBufferCanvas, 0, 0, w, h);
    rCtx.filter = 'none';
  }

  // 白平衡色溫 Kelvin 暖冷補償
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

  drawAspectMask(rCtx, w, h, state.aspect);

  if (state.zebraOn || state.peakingOn) {
    drawZebraAndFocusPeaking(rCtx, w, h, timeMs, state.zebraOn, state.peakingOn);
  }
  rCtx.restore();
}

function drawCoverWithZoom(ctx, media, mw, mh, cw, ch, zoom, mirror) {
  if (!mw || !mh) return;
  const mediaRatio = mw / mh;
  const canvasRatio = cw / ch;
  let sw = mw;
  let sh = mh;
  if (mediaRatio > canvasRatio) sw = mh * canvasRatio;
  else sh = mw / canvasRatio;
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
  if (aspect === '16:9') {
    const activeH = w * (9 / 16);
    const bar = Math.max(0, (h - activeH) * 0.5);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
    ctx.fillRect(0, 0, w, bar);
    ctx.fillRect(0, h - bar, w, bar);
    return;
  }

  let targetRatio = 3 / 4;
  if (aspect === '4:5') targetRatio = 4 / 5;
  else if (aspect === '1:1') targetRatio = 1;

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

/**
 * 單次掃描同時完成高光過曝斑馬紋 (Zebra) 與 MF 峰值對焦合焦邊緣描線 (Focus Peaking)
 */
function drawZebraAndFocusPeaking(ctx, w, h, timeMs, zebraOn, peakingOn) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const phase = Math.floor(timeMs / 90) % 12;
  const step = 6;

  for (let y = 2; y < h - 2; y += 2) {
    for (let x = 2; x < w - 2; x += 2) {
      const i = (y * w + x) * 4;
      if (zebraOn && d[i] > 247 && d[i + 1] > 247 && d[i + 2] > 245) {
        if (((x + y + phase) % (step * 2)) < step) {
          d[i] = 255;
          d[i + 1] = 64;
          d[i + 2] = 64;
          continue;
        }
      }
      if (peakingOn) {
        const iRight = i + 8;
        const iDown = i + w * 8;
        const gx = Math.abs(d[i + 1] - d[iRight + 1]);
        const gy = Math.abs(d[i + 1] - d[iDown + 1]);
        if (gx + gy > 54) {
          d[i] = 16;
          d[i + 1] = 245;
          d[i + 2] = 158;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * 繪製 AR 構圖網格、8 組模特兒擺姿骨架模版、電子水平儀與主體對位動態導引箭頭
 */
function renderArOverlay(telemetry, timeMs) {
  const canvas = el.overlayCanvas;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const scheme = currentScheme();
  const isAligned = telemetry.aligned;
  const guideColor = isAligned ? 'rgba(52, 211, 153, 0.88)' : 'rgba(255, 255, 255, 0.34)';
  const accentColor = isAligned ? '#34d399' : '#fbbf24';

  ctx.save();
  ctx.strokeStyle = guideColor;
  ctx.lineWidth = 1.4;

  // 1. 幾何構圖輔助線
  if (scheme.id === 'thirds_portrait' || scheme.id === 'backlight_glow' || scheme.id === 'fullbody_legs') {
    for (const frac of [1 / 3, 2 / 3]) {
      ctx.beginPath();
      ctx.moveTo(w * frac, 0);
      ctx.lineTo(w * frac, h);
      ctx.moveTo(0, h * frac);
      ctx.lineTo(w, h * frac);
      ctx.stroke();
    }
    if (scheme.id === 'fullbody_legs') {
      // 全身腳底黃金留白基準線
      ctx.save();
      ctx.setLineDash([8, 5]);
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
      ctx.beginPath();
      ctx.moveTo(w * 0.12, h * 0.91);
      ctx.lineTo(w * 0.88, h * 0.91);
      ctx.stroke();
      ctx.restore();
    }
  } else if (scheme.id === 'street_perspective') {
    const vx = w * scheme.anchor.x;
    const vy = h * scheme.anchor.y;
    for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h], [0, h * 0.5], [w, h * 0.5]]) {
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
    ctx.strokeStyle = isAligned ? 'rgba(52, 211, 153, 0.85)' : 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.12);
    ctx.lineTo(w * 0.5, h * 0.88);
    ctx.moveTo(w * 0.06, h * 0.5);
    ctx.lineTo(w * 0.94, h * 0.5);
    ctx.stroke();
  } else if (scheme.id === 'food_45deg') {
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

  // 2. 繪製模特兒擺姿 AR 骨架模版 (Pose Ghost Overlay) + 真實 33 點人體關節對錯標記
  drawPoseSkeletonOverlay(ctx, w, h, scheme.anchor, currentPose(), isAligned);
  if (state.poseTrackOn && state.latestPoseResult && state.latestPoseResult.detected) {
    drawDetectedPoseOverlay(ctx, w, h, state.latestPoseResult, timeMs);
  }

  // 3. 中央電子陀螺儀水平準星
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

  // 4. 目標黃金甜蜜點呼吸圓環 + 主體移動箭頭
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

function drawPoseSkeletonOverlay(ctx, w, h, anchor, pose, isAligned) {
  if (!pose || pose.id === 'none') return;
  ctx.save();
  const ax = w * anchor.x;
  const ay = h * anchor.y;
  const strokeCol = isAligned ? 'rgba(52, 211, 153, 0.9)' : 'rgba(56, 189, 248, 0.78)';
  ctx.strokeStyle = strokeCol;
  ctx.fillStyle = strokeCol;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([7, 5]);

  if (pose.head) {
    const [hx, hy, hr] = pose.head;
    ctx.beginPath();
    ctx.ellipse(ax + hx * w, ay + hy * h, hr * w, hr * w * 1.22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (pose.head2) {
    const [hx, hy, hr] = pose.head2;
    ctx.beginPath();
    ctx.ellipse(ax + hx * w, ay + hy * h, hr * w, hr * w * 1.22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (Array.isArray(pose.joints)) {
    for (const chain of pose.joints) {
      ctx.beginPath();
      chain.forEach(([dx, dy], idx) => {
        const px = ax + dx * w;
        const py = ay + dy * h;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      ctx.setLineDash([]);
      chain.forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(ax + dx * w, ay + dy * h, 3.6, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.setLineDash([7, 5]);
    }
  }
  ctx.restore();
}

function handleAutoShutterCheck(telemetry, nowMs) {
  if (!state.autoShutterOn || nowMs < state.autoShutterCooldownUntil) {
    state.alignedSinceMs = 0;
    el.autoCountdownBadge.classList.remove('show');
    return;
  }

  if (!telemetry.aligned) {
    state.alignedSinceMs = 0;
    el.autoCountdownBadge.classList.remove('show');
    return;
  }

  if (state.alignedSinceMs === 0) {
    state.alignedSinceMs = nowMs;
  }
  const elapsed = (nowMs - state.alignedSinceMs) / 1000;
  if (elapsed >= 0.4 && elapsed < 3.4) {
    const remain = Math.max(1, 3 - Math.floor(elapsed - 0.4));
    el.autoCountdownBadge.textContent = String(remain);
    el.autoCountdownBadge.classList.add('show');
  } else if (elapsed >= 3.4) {
    el.autoCountdownBadge.classList.remove('show');
    state.alignedSinceMs = 0;
    state.autoShutterCooldownUntil = nowMs + 3500;
    capturePhoto();
  }
}

function syncHudAndDeck(telemetry, nowMs) {
  const scheme = currentScheme();
  const rec = telemetry.recommendations;

  el.lightDirIcon.textContent = telemetry.lightIcon;
  el.lightStatusText.textContent = telemetry.lightDirection;
  el.imuReadout.textContent = `${state.imu.pitch >= 0 ? '+' : ''}${state.imu.pitch.toFixed(1)}° · 水平 ${state.imu.roll.toFixed(1)}°`;
  el.poseChipLabel.textContent = currentPose().name;

  // 整合即時 33 點人體骨架對錯判定（優先提醒修正錯誤動作）
  const pr = state.poseTrackOn ? state.latestPoseResult : null;
  let combinedScore = telemetry.score;
  let finalAligned = telemetry.aligned;
  let finalHeadline = telemetry.headline;
  let finalSubline = telemetry.subline;
  let hasPoseIssue = false;

  if (el.poseAiBadge && el.poseAiStatusText) {
    el.poseAiBadge.classList.remove('pose-ok', 'pose-fix');
    if (!state.poseTrackOn) {
      el.poseAiStatusText.textContent = '已暫停骨架追蹤';
    } else if (poseEngine.status === 'loading' || poseEngine.status === 'idle') {
      el.poseAiStatusText.textContent = '載入 33 點骨架...';
    } else if (poseEngine.status === 'fallback') {
      el.poseAiStatusText.textContent = '離線輪廓重心模式';
    } else if (pr && pr.detected) {
      el.poseAiStatusText.textContent = pr.statusLabel;
      el.poseAiBadge.classList.add(pr.isCorrect ? 'pose-ok' : 'pose-fix');
      combinedScore = Math.round(telemetry.score * 0.45 + pr.poseScore * 0.55);
      if (!pr.isCorrect) {
        hasPoseIssue = true;
        finalAligned = false;
        finalHeadline = pr.primaryCorrection;
        finalSubline = pr.issues.length > 1
          ? `同時建議：${pr.issues[1].msg}`
          : telemetry.subline;
      } else if (telemetry.aligned) {
        finalAligned = true;
        finalHeadline = '✅ 機位與人物動作完美達標！穩住按快門';
        finalSubline = `${pr.goodChecks.slice(0, 2).join(' · ')}`;
      }
    } else {
      el.poseAiStatusText.textContent = '等待人物進入畫面';
    }
  }

  el.scoreNum.textContent = String(combinedScore);

  const dy = Math.max(-10, Math.min(10, (state.imu.pitch - scheme.targetPitch) * 0.8));
  const rot = Math.max(-22, Math.min(22, -state.imu.roll));
  el.levelMovingPhone.style.transform = `translateY(${dy.toFixed(1)}px) rotate(${rot.toFixed(1)}deg)`;

  el.coachCard.classList.toggle('aligned', finalAligned);
  el.coachCard.classList.toggle('pose-warn', hasPoseIssue);
  el.viewportFrame.classList.toggle('perfect-lock', finalAligned);
  el.shutterBtn.classList.toggle('ready-green', finalAligned);
  el.shutterInnerText.textContent = finalAligned ? '最佳快門' : '快門';
  el.coachStateBadge.textContent = finalAligned ? '完美鎖定' : (hasPoseIssue ? '動作修正' : '即時引導');
  el.coachHeadline.textContent = finalHeadline;
  el.coachSubline.textContent = finalSubline;

  handleAutoShutterCheck({ ...telemetry, aligned: finalAligned }, nowMs);

  if (state.voiceOn && 'speechSynthesis' in window) {
    const wallNow = Date.now();
    if (finalHeadline !== state.lastSpokenText && wallNow - state.lastSpokenAt > 4500) {
      state.lastSpokenText = finalHeadline;
      state.lastSpokenAt = wallNow;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(finalHeadline);
      utter.lang = 'zh-TW';
      utter.rate = 1.08;
      window.speechSynthesis.speak(utter);
    }
  }

  // 更新底部 7 格全套攝影機參數面板
  el.valAperture.textContent = `f/${state.aperture.toFixed(1)}`;
  el.recAperture.textContent = `薦 f/${rec.aperture.toFixed(1)}`;

  el.valEv.textContent = `${state.ev >= 0 ? '+' : ''}${state.ev.toFixed(1)}`;
  el.recEv.textContent = `薦 ${rec.ev >= 0 ? '+' : ''}${rec.ev.toFixed(1)}`;

  el.valIso.textContent = String(state.iso);
  el.recIso.textContent = `薦 ${rec.iso}`;

  el.valShutter.textContent = state.shutter;
  el.recShutter.textContent = `薦 ${rec.shutter}`;

  el.valWb.textContent = `${state.wb}K`;
  el.recWb.textContent = `薦 ${rec.wb}K`;

  el.valFilter.textContent = currentFilter().name.slice(0, 4);
  const recFilterObj = FILM_FILTERS.find((f) => f.id === rec.filter);
  el.recFilter.textContent = recFilterObj ? `薦 ${recFilterObj.name.slice(0, 2)}` : '推薦';

  el.valGyro.textContent = `${state.imu.pitch >= 0 ? '+' : ''}${state.imu.pitch.toFixed(0)}°`;
  el.recGyro.textContent = `標 ${scheme.targetPitch >= 0 ? '+' : ''}${scheme.targetPitch.toFixed(0)}°`;

  el.paramStrip.querySelectorAll('.param-cell').forEach((cell) => {
    const p = cell.dataset.param;
    let diff = false;
    if (p === 'aperture') diff = Math.abs(state.aperture - rec.aperture) >= 0.8;
    else if (p === 'ev') diff = Math.abs(state.ev - rec.ev) >= 0.3;
    else if (p === 'iso') diff = Math.abs(state.iso - rec.iso) >= 150;
    else if (p === 'wb') diff = Math.abs(state.wb - rec.wb) >= 450;
    cell.classList.toggle('needs-adjust', diff);
  });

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
  if (state.poseTrackOn) {
    state.latestPoseResult = poseEngine.evaluateFrame(
      sourceBufferCanvas,
      currentScheme(),
      currentPose().id,
      timeMs
    );
  }
  if (frameCount % 2 === 0 || !state.latestTelemetry) {
    state.latestTelemetry = visionEngine.analyzeFrame(
      sourceBufferCanvas,
      currentScheme(),
      state.imu,
      state.spotPoint
    );
    if (state.poseTrackOn && state.latestPoseResult && state.latestPoseResult.detected && state.latestPoseResult.bodyAnchor) {
      state.latestTelemetry.subjectPos = state.latestPoseResult.bodyAnchor;
    }
    visionEngine.drawHistogram(el.histogramCanvas, state.latestTelemetry.histograms);
    syncHudAndDeck(state.latestTelemetry, timeMs);
  }
  renderArOverlay(state.latestTelemetry, timeMs);
  frameCount++;
  requestAnimationFrame(mainLoop);
}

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
    if (param === 'aperture') {
      el.paramRangeInput.min = '0';
      el.paramRangeInput.max = String(APERTURE_STEPS.length - 1);
      el.paramRangeInput.step = '1';
      const idx = APERTURE_STEPS.findIndex((a) => Math.abs(a - state.aperture) < 0.15);
      el.paramRangeInput.value = String(Math.max(0, idx));
    } else if (param === 'ev') {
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
      el.paramRangeInput.value = String(Math.max(0, SHUTTER_STEPS.indexOf(state.shutter)));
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
  if (param === 'aperture') {
    el.drawerTitle.textContent = `光圈景深（Aperture）：目前 f/${state.aperture.toFixed(1)}`;
    el.drawerReason.textContent = rec.reasons.aperture;
  } else if (param === 'ev') {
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
  state.aperture = rec.aperture;
  state.ev = rec.ev;
  state.iso = rec.iso;
  state.shutter = rec.shutter;
  state.wb = rec.wb;
  // 僅於真實鏡頭模式自動切換焦段，避免對已匯入練習的構圖照進行二次裁切
  if (state.mode === 'camera') {
    state.zoom = rec.zoom;
  }
  state.filterId = rec.filter;
  applyHardwareConstraintsIfSupported();

  el.autoApplyBtn.classList.add('on');
  el.autoApplyBtn.textContent = '✓ 已鎖定最佳參數';
  setTimeout(() => {
    el.autoApplyBtn.classList.remove('on');
    el.autoApplyBtn.textContent = '⚡ 一鍵套用';
  }, 1600);

  if (navigator.vibrate) navigator.vibrate(25);
}

function capturePhoto() {
  el.flashEffect.classList.add('fire');
  setTimeout(() => el.flashEffect.classList.remove('fire'), 160);
  if (navigator.vibrate) navigator.vibrate([20, 30, 20]);

  const raw = document.createElement('canvas');
  raw.width = el.renderCanvas.width;
  raw.height = el.renderCanvas.height;
  raw.getContext('2d').drawImage(el.renderCanvas, 0, 0);

  const t = state.latestTelemetry;
  const imuScore = Math.max(55, Math.min(99, Math.round(98 - Math.abs(state.imu.roll) * 3 - Math.abs(state.imu.pitch - currentScheme().targetPitch) * 1.8)));
  const expScore = t ? Math.max(60, Math.min(99, Math.round(97 - t.overPct * 1.4 - (t.underPct > 35 ? 12 : 0)))) : 92;
  const lightScore = t ? (t.backlightRatio > 1.42 ? 88 : 95) : 93;
  const compScore = t ? t.score : 92;

  state.lastCapturedRawCanvas = raw;
  state.lastCapturedMeta = {
    schemeName: currentScheme().name,
    persona: currentScheme().persona,
    score: compScore,
    metrics: { imu: imuScore, comp: compScore, exp: expScore, light: lightScore },
    lightDirection: t ? t.lightDirection : '自然柔光',
    aperture: state.aperture,
    zoom: state.zoom,
    ev: state.ev,
    iso: state.iso,
    shutter: state.shutter,
    wb: state.wb,
    filterName: currentFilter().name
  };

  state.shotHistory.unshift({
    rawCanvas: raw,
    meta: state.lastCapturedMeta,
    thumbUrl: raw.toDataURL('image/jpeg', 0.55)
  });
  if (state.shotHistory.length > 10) state.shotHistory.pop();
  state.activeHistoryIdx = 0;

  refreshCapturedPreview();
  renderFilmstrip();
  el.galleryPlaceholder.style.display = 'none';
  el.galleryThumbImg.style.display = 'block';
  el.galleryThumbImg.src = el.capturedPreviewImg.src;
}

function renderFilmstrip() {
  if (!el.filmstripRow) return;
  el.filmstripRow.innerHTML = '';
  state.shotHistory.forEach((item, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `filmstrip-item ${idx === state.activeHistoryIdx ? 'active' : ''}`;
    btn.innerHTML = `<img src="${item.thumbUrl}" alt="作品 ${idx + 1}" />`;
    btn.addEventListener('click', () => {
      state.activeHistoryIdx = idx;
      state.lastCapturedRawCanvas = item.rawCanvas;
      state.lastCapturedMeta = item.meta;
      refreshCapturedPreview();
      renderFilmstrip();
    });
    el.filmstripRow.appendChild(btn);
  });
}

function refreshCapturedPreview() {
  if (!state.lastCapturedRawCanvas || !state.lastCapturedMeta) return;
  const raw = state.lastCapturedRawCanvas;
  const meta = state.lastCapturedMeta;
  const withFrame = el.watermarkToggle.checked;
  const withEnhance = el.autoEnhanceToggle && el.autoEnhanceToggle.checked;

  // 若啟用「一鍵大師精修調色」，先於暫存畫布套用立體對比、微暖與通透度優化
  const sourceCanvas = document.createElement('canvas');
  sourceCanvas.width = raw.width;
  sourceCanvas.height = raw.height;
  const sCtx = sourceCanvas.getContext('2d');
  if (withEnhance) {
    sCtx.filter = 'contrast(1.10) brightness(1.04) saturate(1.12)';
  }
  sCtx.drawImage(raw, 0, 0);
  if (withEnhance) {
    sCtx.filter = 'none';
    sCtx.globalCompositeOperation = 'soft-light';
    sCtx.fillStyle = 'rgba(255, 224, 186, 0.14)';
    sCtx.fillRect(0, 0, sourceCanvas.width, sourceCanvas.height);
    sCtx.globalCompositeOperation = 'source-over';
  }

  if (meta.metrics) {
    el.metricImu.textContent = String(meta.metrics.imu);
    el.metricComp.textContent = String(meta.metrics.comp);
    el.metricExp.textContent = String(meta.metrics.exp);
    el.metricLight.textContent = String(meta.metrics.light);
  }
  el.cheatSheetText.textContent =
    `原廠相機／單眼照抄：切至 ${meta.zoom}x 焦段、光圈 f/${meta.aperture.toFixed(1)}、快門 ${meta.shutter}s、ISO ${meta.iso}、色溫 ${meta.wb}K，點擊主角臉部將曝光微調至 ${meta.ev >= 0 ? '+' : ''}${meta.ev.toFixed(1)} EV（現場：${meta.lightDirection}）。`;

  if (!withFrame) {
    el.capturedPreviewImg.src = sourceCanvas.toDataURL('image/jpeg', 0.94);
    return;
  }

  const pad = Math.round(sourceCanvas.width * 0.045);
  const footerH = Math.round(sourceCanvas.width * 0.16);
  const out = document.createElement('canvas');
  out.width = sourceCanvas.width + pad * 2;
  out.height = sourceCanvas.height + pad + footerH;

  const ctx = out.getContext('2d');
  ctx.fillStyle = '#fafaf9';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(sourceCanvas, pad, pad);

  const eqMm = Math.round(24 * meta.zoom);
  ctx.fillStyle = '#111827';
  ctx.font = `700 ${Math.round(out.width * 0.030)}px -apple-system, "Segoe UI", "Microsoft JhengHei", sans-serif`;
  ctx.fillText(`AI CAMERA COACH  ·  ${meta.filterName}${withEnhance ? ' · PRO' : ''}`, pad, sourceCanvas.height + pad + footerH * 0.44);

  ctx.fillStyle = '#4b5563';
  ctx.font = `500 ${Math.round(out.width * 0.0235)}px -apple-system, "Segoe UI", "Microsoft JhengHei", sans-serif`;
  const specText = `${eqMm}mm  f/${meta.aperture.toFixed(1)}  ${meta.shutter}s  ISO ${meta.iso}  EV ${meta.ev >= 0 ? '+' : ''}${meta.ev.toFixed(1)}  ${meta.wb}K`;
  ctx.fillText(specText, pad, sourceCanvas.height + pad + footerH * 0.76);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#059669';
  ctx.font = `700 ${Math.round(out.width * 0.028)}px -apple-system, "Segoe UI", "Microsoft JhengHei", sans-serif`;
  ctx.fillText(`構圖光影 ${meta.score} 分`, out.width - pad, sourceCanvas.height + pad + footerH * 0.58);

  el.capturedMetaBadge.textContent = `${meta.schemeName} · ${meta.score} 分`;
  el.capturedPreviewImg.src = out.toDataURL('image/jpeg', 0.94);
}

function selectScheme(index) {
  state.schemeIndex = index;
  const s = currentScheme();
  state.aspect = s.aspect;
  const defaultPoseIdx = POSE_TEMPLATES.findIndex((p) => p.id === s.defaultPoseId);
  if (defaultPoseIdx >= 0) state.poseIndex = defaultPoseIdx;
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
      <p style="color:#6ee7b7; margin-bottom:3px; font-weight:600;">${s.persona} · ${s.recZoom}x · f/${s.recAperture}</p>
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
      <p>焦段 <strong>${r.rec_zoom}x</strong> ｜ 光圈 <strong>f/${currentScheme().recAperture.toFixed(1)}</strong> ｜ 曝光 <strong>${r.rec_ev >= 0 ? '+' : ''}${Number(r.rec_ev).toFixed(1)} EV</strong> ｜ 感光 <strong>ISO ${r.rec_iso}</strong> ｜ 快門 <strong>${escapeHtml(r.rec_shutter)}s</strong> ｜ 色溫 <strong>${r.rec_wb_kelvin}K</strong></p>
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

    if (state.mode === 'demo') draggingDemo = true;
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

  window.addEventListener('pointerup', () => { draggingDemo = false; });

  el.personaBtn.addEventListener('click', () => el.schemeModal.classList.add('open'));
  el.schemeBtn.addEventListener('click', () => el.schemeModal.classList.add('open'));

  el.poseCycleBtn.addEventListener('click', () => {
    state.poseIndex = (state.poseIndex + 1) % POSE_TEMPLATES.length;
    const p = currentPose();
    el.poseChipLabel.textContent = p.name;
    el.coachHeadline.textContent = `擺姿引導：${p.tip}`;
  });

  el.autoShutterBtn.addEventListener('click', () => {
    state.autoShutterOn = !state.autoShutterOn;
    el.autoShutterBtn.classList.toggle('on', state.autoShutterOn);
    el.autoShutterBtn.style.borderColor = state.autoShutterOn ? '#34d399' : '';
    el.autoShutterBtn.style.color = state.autoShutterOn ? '#34d399' : '';
  });

  el.voiceBtn.addEventListener('click', () => {
    state.voiceOn = !state.voiceOn;
    el.voiceBtn.classList.toggle('active', state.voiceOn);
    if (!state.voiceOn && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  });

  el.peakingBtn.addEventListener('click', () => {
    state.peakingOn = !state.peakingOn;
    el.peakingBtn.classList.toggle('active', state.peakingOn);
  });

  el.zebraBtn.addEventListener('click', () => {
    state.zebraOn = !state.zebraOn;
    el.zebraBtn.classList.toggle('active', state.zebraOn);
  });

  el.fillLightBtn.addEventListener('click', () => {
    state.fillLightOn = !state.fillLightOn;
    el.fillLightBtn.classList.toggle('active', state.fillLightOn);
    el.selfieRingLight.classList.toggle('on', state.fillLightOn);
    applyHardwareConstraintsIfSupported();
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

  el.zoomBar.querySelectorAll('.zoom-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.zoom = parseFloat(btn.dataset.zoom);
      applyHardwareConstraintsIfSupported();
    });
  });

  const aspects = ['3:4', '4:5', '1:1', '16:9'];
  el.aspectBtn.addEventListener('click', () => {
    const idx = (aspects.indexOf(state.aspect) + 1) % aspects.length;
    state.aspect = aspects[idx];
    el.aspectBtn.textContent = state.aspect;
  });

  el.autoApplyBtn.addEventListener('click', applyAllRecommendedParams);

  el.paramStrip.querySelectorAll('.param-cell').forEach((cell) => {
    cell.addEventListener('click', () => toggleParamDrawer(cell.dataset.param));
  });

  el.paramRangeInput.addEventListener('input', () => {
    const p = state.activeDrawerParam;
    const v = parseFloat(el.paramRangeInput.value);
    if (p === 'aperture') state.aperture = APERTURE_STEPS[Math.round(v)] || 1.8;
    else if (p === 'ev') state.ev = v;
    else if (p === 'iso') state.iso = Math.round(v);
    else if (p === 'shutter') state.shutter = SHUTTER_STEPS[Math.round(v)] || '1/250';
    else if (p === 'wb') state.wb = Math.round(v);
    applyHardwareConstraintsIfSupported();
  });

  el.snapToRecBtn.addEventListener('click', () => {
    if (!state.latestTelemetry) return;
    const rec = state.latestTelemetry.recommendations;
    const p = state.activeDrawerParam;
    if (p === 'aperture') {
      state.aperture = rec.aperture;
      el.paramRangeInput.value = String(Math.max(0, APERTURE_STEPS.findIndex((a) => Math.abs(a - rec.aperture) < 0.15)));
    } else if (p === 'ev') {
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

  el.simPitchInput.addEventListener('input', () => { state.imu.pitch = parseFloat(el.simPitchInput.value); });
  el.simRollInput.addEventListener('input', () => { state.imu.roll = parseFloat(el.simRollInput.value); });

  el.imuPermissionTrigger.addEventListener('click', () => {
    enableHardwareGyro();
    toggleParamDrawer('gyro');
  });

  el.aiScanBtn.addEventListener('click', handleAiMasterDiagnosis);
  el.applyAiReportBtn.addEventListener('click', () => {
    const r = state.latestAiReport;
    if (r) {
      state.aperture = currentScheme().recAperture;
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

  el.shutterBtn.addEventListener('click', capturePhoto);

  el.galleryBtn.addEventListener('click', () => {
    if (!state.lastCapturedRawCanvas) capturePhoto();
    el.galleryModal.classList.add('open');
  });

  el.watermarkToggle.addEventListener('change', refreshCapturedPreview);
  if (el.autoEnhanceToggle) {
    el.autoEnhanceToggle.addEventListener('change', refreshCapturedPreview);
  }
  if (el.copyCheatSheetBtn) {
    el.copyCheatSheetBtn.addEventListener('click', async () => {
      const txt = el.cheatSheetText.textContent || '';
      try {
        await navigator.clipboard.writeText(txt);
      } catch (_err) {
        const ta = document.createElement('textarea');
        ta.value = txt;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      el.copyCheatSheetBtn.textContent = '✓ 已複製';
      setTimeout(() => { el.copyCheatSheetBtn.textContent = '複製參數'; }, 1500);
    });
  }
  if (el.deleteShotBtn) {
    el.deleteShotBtn.addEventListener('click', () => {
      if (state.shotHistory.length === 0) return;
      state.shotHistory.splice(state.activeHistoryIdx, 1);
      if (state.shotHistory.length === 0) {
        state.activeHistoryIdx = -1;
        state.lastCapturedRawCanvas = null;
        state.lastCapturedMeta = null;
        el.galleryThumbImg.style.display = 'none';
        el.galleryPlaceholder.style.display = 'block';
        el.galleryModal.classList.remove('open');
      } else {
        state.activeHistoryIdx = Math.min(state.activeHistoryIdx, state.shotHistory.length - 1);
        const cur = state.shotHistory[state.activeHistoryIdx];
        state.lastCapturedRawCanvas = cur.rawCanvas;
        state.lastCapturedMeta = cur.meta;
        refreshCapturedPreview();
        el.galleryThumbImg.src = el.capturedPreviewImg.src;
      }
      renderFilmstrip();
    });
  }

  el.downloadPhotoBtn.addEventListener('click', () => {
    if (!el.capturedPreviewImg.src) return;
    const fileName = `AI_Camera_Coach_${Date.now()}.jpg`;
    if (window.AndroidBridge && typeof window.AndroidBridge.saveImageToGallery === 'function') {
      try {
        window.AndroidBridge.saveImageToGallery(el.capturedPreviewImg.src, fileName);
        return;
      } catch (_err) {
        // 若原生橋接失敗，退回瀏覽器下載
      }
    }
    const a = document.createElement('a');
    a.href = el.capturedPreviewImg.src;
    a.download = fileName;
    a.click();
  });

  window.__onCameraPermissionGranted = () => {
    initCamera(state.facingMode);
  };

  el.flipCamBtn.addEventListener('click', () => {
    if (state.mode === 'camera') {
      const next = state.facingMode === 'environment' ? 'user' : 'environment';
      initCamera(next);
    } else {
      initCamera('environment');
    }
  });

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

  if (el.poseTrackBtn) {
    el.poseTrackBtn.addEventListener('click', () => {
      state.poseTrackOn = !state.poseTrackOn;
      el.poseTrackBtn.classList.toggle('active', state.poseTrackOn);
      if (state.poseTrackOn && poseEngine.status === 'idle') poseEngine.init();
    });
  }

  el.requestGyroPermBtn.addEventListener('click', enableHardwareGyro);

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

selectScheme(0);
bindEvents();
enableHardwareGyro();
poseEngine.init();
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
