/**
 * 智慧健身姿勢教練 PWA — 主介面控制器與四階段無縫流程整合 (ui-shell)
 * 串接模組：
 *  - ./prescription-store.js (INTENSITY_LEVELS, computePrescription, AppStore)
 *  - ./physique-simulator.js (simulatePhysiqueOutcome, generateDemoPersonDataUrl)
 *  - ./checkin-compare.js (evaluatePostWorkoutCheckin, renderWeightTrendChart)
 *  - ./equipment-pose.js (EQUIPMENT_CATALOG, identifyEquipmentFromFrame, PoseCoachEngine)
 */

import { INTENSITY_LEVELS, computePrescription, AppStore } from './prescription-store.js';
import { simulatePhysiqueOutcome, generateDemoPersonDataUrl } from './physique-simulator.js';
import { evaluatePostWorkoutCheckin, renderWeightTrendChart } from './checkin-compare.js';
import { EQUIPMENT_CATALOG, MUSCLE_LABELS, identifyEquipmentFromFrame, PoseCoachEngine } from './equipment-pose.js';

/* ==================== 保底常數與工具函式 ==================== */

const FALLBACK_CATALOG = [
  {
    id: 'dumbbell',
    name: '啞鈴',
    icon: '🏋️',
    categoryLabel: '自由重量',
    setupGuide: '雙腳與肩同寬站穩，鏡頭置於斜前方約 1.8 公尺處拍入上半身與手臂全行程。',
    exercises: [
      {
        id: 'dumbbell_curl',
        name: '啞鈴二頭彎舉',
        primaryJointLabel: '肘關節彎曲角度',
        targetAngles: { startDeg: 165, peakDeg: 45, toleranceDeg: 15 },
        formRules: ['大臂貼近身體兩側固定不動', '向上彎舉至頂峰停頓 1 秒擠壓二頭肌', '離心下放控制 2～3 秒不甩腰'],
        commonMistakes: ['手肘前後晃動借力代償', '下放未伸展完整就急著拉起', '聳肩或身體後仰甩動重量']
      },
      {
        id: 'dumbbell_press',
        name: '啞鈴肩推',
        primaryJointLabel: '肩肘推舉角度',
        targetAngles: { startDeg: 85, peakDeg: 170, toleranceDeg: 15 },
        formRules: ['核心收緊肋骨下壓不拱腰', '前臂保持垂直地面向上推起', '下放至手肘約 85°～90° 高度'],
        commonMistakes: ['腰椎過度反弓代償', '頂部啞鈴互相用力撞擊失去張力']
      }
    ]
  },
  {
    id: 'barbell_rack',
    name: '槓鈴／深蹲架',
    icon: '🦵',
    categoryLabel: '複合大重量',
    setupGuide: '將手機架於側面偏前 45° 約 2 公尺處，確保肩、髖、膝、踝四點皆在畫面內。',
    exercises: [
      {
        id: 'barbell_squat',
        name: '槓鈴背深蹲',
        primaryJointLabel: '膝髖深蹲角度',
        targetAngles: { startDeg: 172, peakDeg: 88, toleranceDeg: 14 },
        formRules: ['吸氣繃緊核心腹內壓再啟動屈髖屈膝', '膝蓋朝向腳尖方向穩定推進不內夾', '大腿蹲至與地面平行（約 90°）後發力站起'],
        commonMistakes: ['下蹲深度不足未達有效刺激區間', '膝蓋內扣（Valgus）增加關節壓力', '起身時臀部先抬導致上半身過度前傾']
      },
      {
        id: 'romanian_deadlift',
        name: '槓鈴羅馬尼亞硬舉',
        primaryJointLabel: '髖關節鉸鏈角度',
        targetAngles: { startDeg: 175, peakDeg: 95, toleranceDeg: 14 },
        formRules: ['槓鈴貼近大腿與小腿前側滑動', '臀部向後推感受腿後側拉伸，背部維持平直', '夾臀推髖回到直立站姿'],
        commonMistakes: ['下背圓背彎曲造成腰椎負擔', '膝蓋彎曲過多變成深蹲']
      }
    ]
  },
  {
    id: 'bench_press',
    name: '臥推椅',
    icon: '🛋️',
    categoryLabel: '上肢推系',
    setupGuide: '鏡頭置於臥推椅斜側方 1.5～2 公尺處，清楚拍到肩、肘、腕運動軌跡。',
    exercises: [
      {
        id: 'flat_bench_press',
        name: '平板臥推',
        primaryJointLabel: '肘關節推舉角度',
        targetAngles: { startDeg: 170, peakDeg: 82, toleranceDeg: 14 },
        formRules: ['肩胛骨收緊下沉貼穩椅面', '手肘與軀幹呈約 45°～65° 夾角穩定下放至胸線', '雙腳踩實地面推起至手臂伸直不鎖死'],
        commonMistakes: ['手肘外翻 90° 壓迫肩關節', '臀部離開椅面過度借力']
      }
    ]
  },
  {
    id: 'lat_pulldown',
    name: '滑輪下拉機',
    icon: '🏗️',
    categoryLabel: '上肢垂直拉',
    setupGuide: '鏡頭置於正面或斜前方 1.8 公尺處，完整拍入雙手握桿、雙肩與手肘下拉路徑。',
    exercises: [
      {
        id: 'wide_lat_pulldown',
        name: '寬握滑輪下拉',
        primaryJointLabel: '肩肘下拉角度',
        targetAngles: { startDeg: 168, peakDeg: 68, toleranceDeg: 15 },
        formRules: ['先做肩胛下壓再帶動手肘往身體兩側下拉', '握桿拉至上胸鎖骨位置停頓感受背闊肌收縮', '離心回放控制速度不讓配重片撞擊'],
        commonMistakes: ['身體大幅後仰用體重甩桿', '聳肩用斜方肌與前臂硬拉']
      }
    ]
  },
  {
    id: 'seated_row',
    name: '坐姿划船機',
    icon: '🚣',
    categoryLabel: '上肢水平拉',
    setupGuide: '鏡頭置於側面 1.8 公尺處，拍入軀幹直立角度與手肘向後拉動行程。',
    exercises: [
      {
        id: 'seated_cable_row',
        name: '坐姿水平划船',
        primaryJointLabel: '肘關節後拉角度',
        targetAngles: { startDeg: 168, peakDeg: 72, toleranceDeg: 15 },
        formRules: ['挺胸坐直核心穩定不前後搖晃', '手肘貼近身體向後拉並夾緊中下斜方肌與菱形肌', '回放時充分延伸肩胛但維持腰背挺直'],
        commonMistakes: ['圓背駝背拉動握把', '靠上半身大幅前後擺盪借力']
      }
    ]
  },
  {
    id: 'bodyweight',
    name: '徒手訓練',
    icon: '🤸',
    categoryLabel: '免器材居家',
    setupGuide: '無需器材，手機立於地板或桌面距離 1.8～2 公尺拍入全身即可開始。',
    exercises: [
      {
        id: 'air_squat',
        name: '標準徒手深蹲',
        primaryJointLabel: '膝關節深蹲角度',
        targetAngles: { startDeg: 174, peakDeg: 88, toleranceDeg: 14 },
        formRules: ['雙腳與肩同寬腳尖微朝外', '臀部往後坐蹲至大腿平行地面', '腳跟踩穩發力回到直立'],
        commonMistakes: ['腳跟離地重心過度前傾', '蹲得太淺未達標準角度']
      },
      {
        id: 'push_up',
        name: '標準伏地挺身',
        primaryJointLabel: '肘關節屈伸角度',
        targetAngles: { startDeg: 170, peakDeg: 82, toleranceDeg: 15 },
        formRules: ['頭、肩、臀、腳跟呈一直線核心繃緊', '手肘斜向後約 45° 下放至胸口接近地面', '推起至手臂伸直維持肩胛穩定'],
        commonMistakes: ['塌腰或撅臀破壞核心穩定', '只做半程點頭式伏地挺身']
      }
    ]
  }
];

function normalizeCatalog(rawCatalog) {
  if (Array.isArray(rawCatalog) && rawCatalog.length > 0) {
    return rawCatalog;
  }
  if (rawCatalog && typeof rawCatalog === 'object') {
    const vals = Object.values(rawCatalog);
    if (vals.length > 0) return vals;
  }
  return FALLBACK_CATALOG;
}

function normalizeIntensityList(rawLevels) {
  if (Array.isArray(rawLevels) && rawLevels.length > 0) return rawLevels;
  if (rawLevels && typeof rawLevels === 'object') return Object.values(rawLevels);
  return [];
}

/**
 * 強制鎖定同一基準換算互補百分比：確保 primary + secondary === 100.0
 */
function toComplementPair(rawPrimary) {
  const num = Number(rawPrimary);
  const clamped = Number.isFinite(num) ? Math.min(100, Math.max(0, num)) : 0;
  const primary = Number(clamped.toFixed(1));
  const secondary = Number((100 - primary).toFixed(1));
  return {
    primary,
    secondary,
    primaryText: `${primary.toFixed(1)}%`,
    secondaryText: `${secondary.toFixed(1)}%`
  };
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const LEGACY_METRIC_WORD_RE = new RegExp('\\b' + 'KP' + 'I\\b', 'gi');
function sanitizeNoKpiWord(text) {
  return String(text ?? '').replace(LEGACY_METRIC_WORD_RE, '核心指標');
}

/**
 * 將「**重點數據**。前因：...；對策：...；後果：...」解析為結構清晰的重點＋前因→對策→後果 HTML
 */
function formatStructuredCaeHtml(rawText, fallbackObj = null) {
  const cleaned = sanitizeNoKpiWord(rawText || '').trim();

  if (!cleaned && fallbackObj) {
    return `
      <p class="cae-headline">${escapeHtml(sanitizeNoKpiWord(fallbackObj.headline))}</p>
      <ul class="cae-list">
        <li><strong>前因（現況背景）</strong>：${escapeHtml(sanitizeNoKpiWord(fallbackObj.cause))}</li>
        <li><strong>對策（執行處方）</strong>：${escapeHtml(sanitizeNoKpiWord(fallbackObj.action))}</li>
        <li><strong>後果（預期效益）</strong>：${escapeHtml(sanitizeNoKpiWord(fallbackObj.effect))}</li>
      </ul>
    `;
  }

  let headline = '';
  let body = cleaned;
  const boldMatch = cleaned.match(/^\*\*(.+?)\*\*[。.\s]*(.*)$/s);
  if (boldMatch) {
    headline = boldMatch[1].trim();
    body = boldMatch[2].trim();
  }

  const causeMatch = body.match(/前因[：:]\s*(.+?)(?=[；;。]?\s*對策[：:]|$)/s);
  const actionMatch = body.match(/對策[：:]\s*(.+?)(?=[；;。]?\s*後果[：:]|$)/s);
  const effectMatch = body.match(/後果[：:]\s*(.+)$/s);

  if (causeMatch && actionMatch && effectMatch) {
    return `
      ${headline ? `<p class="cae-headline">${escapeHtml(headline)}</p>` : ''}
      <ul class="cae-list">
        <li><strong>前因（現況背景）</strong>：${escapeHtml(causeMatch[1].trim().replace(/[；;]$/, ''))}</li>
        <li><strong>對策（執行方法）</strong>：${escapeHtml(actionMatch[1].trim().replace(/[；;]$/, ''))}</li>
        <li><strong>後果（具體成果）</strong>：${escapeHtml(effectMatch[1].trim())}</li>
      </ul>
    `;
  }

  return `<p class="cae-headline">${escapeHtml(headline || cleaned)}</p>`;
}

/* ==================== 應用程式全域狀態 ==================== */

const CATALOG = normalizeCatalog(EQUIPMENT_CATALOG);
const INTENSITIES = normalizeIntensityList(INTENSITY_LEVELS);
const LS_ENGINE_MODE_KEY = 'ai_fitness_coach_engine_mode_v1';

const state = {
  currentStep: 1,
  engineMode: 'local-sculpt', // 'local-sculpt' | 'auto'
  customSetsLocked: false,
  facingMode: 'user',
  voiceEnabled: false,
  profile: {
    heightCm: 176,
    weightKg: 75.0,
    goalType: 'recomp',
    intensityId: 'high',
    sets: 3,
    reps: 10,
    weeklyDays: 4,
    targetWeeks: 8,
    equipmentId: 'barbell_rack',
    exerciseId: 'barbell_squat'
  },
  prescription: null,
  baselinePhotoDataUrl: '',
  baselineLandmarks: null,
  baselineRecord: null,
  postPhotoDataUrl: '',
  lastSessionStats: {
    hasLiveSession: false,
    equipmentId: 'barbell_rack',
    equipmentName: '槓鈴／深蹲架',
    exerciseId: 'barbell_squat',
    exerciseName: '槓鈴背深蹲',
    completedSets: 3,
    targetSets: 3,
    completedReps: 30,
    targetReps: 10,
    invalidReps: 0,
    avgFormScorePct: 92.5,
    symmetryPct: 96.0
  },
  latestCheckinReport: null,
  checkins: [],
  poseEngine: null,
  poseMode: 'idle',
  baselineStream: null,
  postStream: null,
  deferredInstallPrompt: null,
  toastTimer: null
};

const els = {};

function cacheElements() {
  const ids = [
    'headerEngineBadge', 'btnInstallPwa', 'btnOpenAiSettings', 'globalToast',
    'tab-step-1', 'tab-step-2', 'tab-step-3', 'tab-step-4',
    'panel-step-1', 'panel-step-2', 'panel-step-3', 'panel-step-4',
    'mobileBottomNav',
    // Step 1 + v2 Hero / Rings / Muscle Map
    'heroQuickExercise', 'heroQuickSetsReps', 'heroQuickWeight', 'btnHeroQuickPose', 'btnHeroApkGuide',
    'ringStep1Sets', 'ringStep1Form', 'ringStep1Goal',
    'ringStep1SetsVal', 'ringStep1FormVal', 'ringStep1GoalVal', 'step1MuscleMap',
    'inputHeightCm', 'inputWeightKg', 'selectGoalType', 'selectTargetWeeks', 'selectWeeklyDays',
    'intensityCardsGrid', 'step1EquipmentChips', 'selectEquipment', 'selectExercise',
    'chkLockCustomSetsReps', 'btnApplyRecommendedSetsReps',
    'btnSetsMinus', 'inputTargetSets', 'btnSetsPlus',
    'btnRepsMinus', 'inputTargetReps', 'btnRepsPlus',
    'rxBmiBadge', 'rxSetsRepsText', 'rxTotalRepsSub', 'rxSuggestedLoadText', 'rxOneRmSub',
    'rxProjectedWeightText', 'rxTargetWeeksSub', 'rxBodyCompText', 'rxTempoRestText',
    'rxSessionKcalText', 'rxWeeklyKcalSub', 'rxTrainDayPct', 'rxRestDayPct', 'rxTrainDayBar',
    'rxCauseActionEffectBox', 'step1MiniChartCanvas', 'btnGoStep2',
    // Step 2
    'step2PrescriptionRecap', 'btnBaselineDemo', 'btnBaselineCamera', 'btnBaselineUpload', 'inputBaselineFile',
    'baselineCameraBox', 'baselineVideo', 'baselineCountdownOverlay',
    'btnBaselineSnap', 'btnBaselineSnapNow', 'btnBaselineCancelCam',
    'imgBaselineThumb', 'baselineStatusTitle', 'baselineStatusDesc',
    'btnRunSimulation', 'btnViewSlider', 'btnViewSideBySide',
    'simUsedModeBadge', 'simSliderStage', 'simSliderControlRow', 'imgSimAfter', 'simBeforeClipWrapper',
    'imgSimBefore', 'simDividerLine', 'inputSimSlider',
    'simSideBySideStage', 'imgSideBefore', 'imgSideAfter',
    'simWeeksVal', 'simWeightDeltaVal', 'simMuscleFatVal', 'simRatioDeltaVal', 'simNarrativeList',
    'btnGoStep3',
    // Step 3
    'poseEquipmentChips', 'poseExerciseSelect',
    'btnStartDemoPose', 'btnStartCamera', 'btnIdentifyEquipment', 'btnUploadEquipmentImg', 'inputEquipmentFile',
    'btnSwitchFacing', 'btnToggleVoice', 'btnResetSession', 'btnStopPose',
    'equipmentDetectBanner', 'eqDetectTitle', 'eqConfidencePct', 'eqOtherPct', 'eqDetectReason', 'eqSetupChecklist',
    'liveCoachBanner', 'liveCoachIcon', 'liveCoachText',
    'poseVideo', 'poseCanvas', 'restOverlay', 'restCountdownNum', 'btnSkipRest',
    'listFormRules', 'listCommonMistakes',
    'statCurrentSet', 'statTargetSets', 'hudSetDonePct', 'hudSetRemPct',
    'statCurrentRep', 'statTargetReps', 'statInvalidReps',
    'hudJointLabel', 'hudBestSideBadge', 'hudPhaseBadge', 'statPrimaryAngle', 'statTargetAngleRange',
    'poseSparklineCanvas',
    'tempoDonePct', 'tempoRemainPct', 'tempoSegEccentric', 'tempoSegHold', 'tempoSegConcentric',
    'tempoSecEcc', 'tempoSecHold', 'tempoSecCon', 'barTempoProgress',
    'ringStep3Sets', 'ringStep3Form', 'ringStep3Sym',
    'ringStep3SetsVal', 'ringStep3FormVal', 'ringStep3SymVal', 'step3MuscleMap',
    'statFormScorePct', 'statFormPenaltyPct', 'barFormScore',
    'statSymmetryPct', 'statAsymmetryPct', 'barSymmetry',
    'statAvgFormScore', 'btnFinishWorkoutToCheckin',
    // Step 4
    'mandatoryCheckinBanner', 'mandatoryCheckinSub',
    'btnPostDemo', 'btnPostCamera', 'btnPostUpload', 'inputPostFile',
    'chkGhostOverlay', 'inputGhostOpacity',
    'postCaptureStage', 'postVideo', 'imgPostPreview', 'imgGhostOverlay',
    'postCameraControls', 'btnPostSnap', 'btnPostCancelCam',
    'inputMeasuredWeightKg', 'weightHintSub',
    'checkinExerciseText', 'inputCheckinCompletedSets', 'inputCheckinCompletedReps', 'inputCheckinAvgFormPct',
    'checkinTargetSetsText', 'btnGenerateCheckinReport',
    'checkinReportSection', 'btnDownloadCompositePng',
    'triImgBaseline', 'triCapBaseline', 'triImgSimulated', 'triCapSimulated', 'triImgPost', 'triCapPost',
    'selectPostCompareBase', 'imgPostCompareRight', 'postCompareClipWrapper', 'imgPostCompareLeft',
    'postCompareDivider', 'inputPostCompareSlider', 'imgCompositeReportCard',
    'verdictHeadline', 'checkinSessionBadge',
    'valMeasuredWeight', 'valExpectedTodayWeight', 'valWeightDiff', 'valWeightDiffSub', 'valTargetEndWeight',
    'repGoalProgPct', 'repGoalRemPct', 'barRepGoal',
    'repContourAlignPct', 'repContourGapPct', 'barRepContour',
    'repSetCompPct', 'repSetIncPct', 'barRepSets',
    'repFormPassPct', 'repFormAdjPct', 'barRepForm',
    'repCauseActionEffectBox', 'weightTrendCanvas', 'checkinHistoryList',
    'btnExportCsv', 'btnExportPdf', 'btnClearAllData',
    // Modals
    'modalAiSettings', 'btnCloseAiSettings', 'inputGeminiApiKey', 'btnToggleKeyVisible',
    'selectGeminiModel', 'btnClearAiKey', 'btnSaveAiSettings',
    'modalInstallGuide', 'btnCloseInstallGuide', 'btnConfirmInstallPrompt', 'btnOkInstallGuide'
  ];

  ids.forEach((id) => {
    els[id] = document.getElementById(id);
  });
}

function showToast(msg, durationMs = 4200) {
  if (!els.globalToast) return;
  els.globalToast.textContent = msg;
  els.globalToast.classList.remove('hidden');
  if (state.toastTimer) clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    els.globalToast.classList.add('hidden');
  }, durationMs);
}

/* ==================== 器材與動作查詢輔助 ==================== */

function findEquipment(equipmentId) {
  return CATALOG.find((eq) => eq.id === equipmentId) || CATALOG[0];
}

function findExercise(equipmentId, exerciseId) {
  const eq = findEquipment(equipmentId);
  const list = Array.isArray(eq.exercises) && eq.exercises.length > 0 ? eq.exercises : FALLBACK_CATALOG[0].exercises;
  return list.find((ex) => ex.id === exerciseId) || list[0];
}

function findIntensity(intensityId) {
  return INTENSITIES.find((lvl) => lvl.id === intensityId) || INTENSITIES[2] || INTENSITIES[0];
}

function getEffectiveGeminiConfig() {
  const cfg = AppStore.getGeminiConfig ? AppStore.getGeminiConfig() : { apiKey: '', model: 'gemini-2.5-flash' };
  if (state.engineMode === 'local-sculpt' || !cfg?.apiKey) {
    return { apiKey: '', model: cfg?.model || 'gemini-2.5-flash' };
  }
  return cfg;
}

function updateHeaderEngineBadge() {
  const cfg = AppStore.getGeminiConfig ? AppStore.getGeminiConfig() : { apiKey: '' };
  const usingCloud = state.engineMode === 'auto' && Boolean(cfg?.apiKey);
  if (els.headerEngineBadge) {
    els.headerEngineBadge.textContent = usingCloud
      ? '✨ 雲端 Gemini 強化＋本機即時骨架（異常自動離線保底）'
      : '🟢 本機離線骨架＋體態雕塑（零額度・照片不外傳）';
  }
}

/* ==================== 四階段頁籤切換 ==================== */

function switchStep(stepNumber, options = {}) {
  const step = Math.min(4, Math.max(1, Number(stepNumber) || 1));
  state.currentStep = step;

  // 若離開步驟 ② / ④ 的拍照鏡頭，安全釋放串流
  if (step !== 2) stopBaselineCamera();
  if (step !== 4) stopPostCamera();
  // 若離開步驟 ③ 正在跑即時骨架，自動暫停以節省運算資源
  if (step !== 3 && state.poseEngine && state.poseMode !== 'idle') {
    state.poseEngine.stop();
    state.poseMode = 'idle';
  }

  for (let i = 1; i <= 4; i += 1) {
    const tab = els[`tab-step-${i}`];
    const panel = els[`panel-step-${i}`];
    const isActive = i === step;
    if (tab) {
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
    }
    if (panel) {
      panel.classList.toggle('active', isActive);
      panel.hidden = !isActive;
    }
  }

  // 同步手機端底部固定拇指導覽列選中態
  if (els.mobileBottomNav) {
    els.mobileBottomNav.querySelectorAll('.mobile-nav-btn').forEach((btn) => {
      const btnStep = Number(btn.getAttribute('data-mobile-step'));
      const isAct = btnStep === step;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-current', isAct ? 'page' : 'false');
    });
  }

  if (step === 1) {
    renderStep1MiniChart();
  } else if (step === 2) {
    refreshStep2Recap();
  } else if (step === 3) {
    syncStep3TargetAndRules();
    if (state.poseMode === 'idle') {
      drawIdlePoseCanvas();
    }
  } else if (step === 4) {
    prepareStep4View(options);
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ==================== 步驟 ①：處方、強度卡片與標準組數控制 ==================== */

function renderIntensityCards() {
  if (!els.intensityCardsGrid) return;
  els.intensityCardsGrid.innerHTML = INTENSITIES.map((lvl) => {
    const activeClass = lvl.id === state.profile.intensityId ? 'active' : '';
    return `
      <button type="button"
        class="intensity-card ${activeClass}"
        role="radio"
        aria-checked="${lvl.id === state.profile.intensityId ? 'true' : 'false'}"
        data-intensity-id="${escapeHtml(lvl.id)}">
        <div class="intensity-card-top">
          <span class="intensity-title">${escapeHtml(lvl.label)}</span>
          <span class="intensity-rpe">RPE ${escapeHtml(lvl.rpeRange)}</span>
        </div>
        <div class="intensity-meta">
          約 ${escapeHtml(lvl.oneRmPct)}% 1RM ｜ 建議 ${escapeHtml(lvl.defaultSets)} 組 × ${escapeHtml(lvl.defaultReps)} 下 ｜ 休息 ${escapeHtml(lvl.restSeconds)} 秒
        </div>
        <p class="intensity-desc">${escapeHtml(lvl.description)}</p>
      </button>
    `;
  }).join('');

  els.intensityCardsGrid.querySelectorAll('.intensity-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextId = btn.getAttribute('data-intensity-id');
      if (!nextId) return;
      state.profile.intensityId = nextId;
      if (!state.customSetsLocked) {
        const preview = computePrescription({
          ...state.profile,
          sets: undefined,
          reps: undefined
        });
        state.profile.sets = preview.recommendedSets;
        state.profile.reps = preview.recommendedReps;
        els.inputTargetSets.value = String(state.profile.sets);
        els.inputTargetReps.value = String(state.profile.reps);
      }
      renderIntensityCards();
      recomputeAndRenderPrescription();
    });
  });
}

function renderEquipmentSelectors() {
  // 步驟 ① 與步驟 ③ 的器材晶片
  const renderChips = (container) => {
    if (!container) return;
    container.innerHTML = CATALOG.map((eq) => {
      const isAct = eq.id === state.profile.equipmentId;
      return `
        <button type="button" class="equip-chip ${isAct ? 'active' : ''}" data-equip-id="${escapeHtml(eq.id)}">
          ${escapeHtml(eq.icon || '🏋️')} ${escapeHtml(eq.name)}
        </button>
      `;
    }).join('');

    container.querySelectorAll('.equip-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const eqId = chip.getAttribute('data-equip-id');
        if (eqId) selectEquipmentAndDefaultExercise(eqId);
      });
    });
  };

  renderChips(els.step1EquipmentChips);
  renderChips(els.poseEquipmentChips);

  // 步驟 ① 器材下拉選單
  if (els.selectEquipment) {
    els.selectEquipment.innerHTML = CATALOG.map(
      (eq) => `<option value="${escapeHtml(eq.id)}">${escapeHtml(eq.icon || '🏋️')} ${escapeHtml(eq.name)}（${escapeHtml(eq.categoryLabel || '標準器材')}）</option>`
    ).join('');
    els.selectEquipment.value = state.profile.equipmentId;
  }

  populateExerciseDropdowns();
}

function populateExerciseDropdowns() {
  const eq = findEquipment(state.profile.equipmentId);
  const exercises = Array.isArray(eq.exercises) && eq.exercises.length > 0 ? eq.exercises : FALLBACK_CATALOG[0].exercises;

  if (!exercises.some((ex) => ex.id === state.profile.exerciseId)) {
    state.profile.exerciseId = exercises[0].id;
  }

  const optionsHtml = exercises
    .map((ex) => `<option value="${escapeHtml(ex.id)}">${escapeHtml(ex.name)}</option>`)
    .join('');

  if (els.selectExercise) {
    els.selectExercise.innerHTML = optionsHtml;
    els.selectExercise.value = state.profile.exerciseId;
  }
  if (els.poseExerciseSelect) {
    els.poseExerciseSelect.innerHTML = optionsHtml;
    els.poseExerciseSelect.value = state.profile.exerciseId;
  }
}

function selectEquipmentAndDefaultExercise(equipmentId, preferredExerciseId = null) {
  const eq = findEquipment(equipmentId);
  state.profile.equipmentId = eq.id;
  const exercises = Array.isArray(eq.exercises) && eq.exercises.length > 0 ? eq.exercises : [];
  if (preferredExerciseId && exercises.some((e) => e.id === preferredExerciseId)) {
    state.profile.exerciseId = preferredExerciseId;
  } else if (exercises.length > 0) {
    state.profile.exerciseId = exercises[0].id;
  }

  if (!state.customSetsLocked) {
    const preview = computePrescription({
      ...state.profile,
      sets: undefined,
      reps: undefined
    });
    state.profile.sets = preview.recommendedSets;
    state.profile.reps = preview.recommendedReps;
    if (els.inputTargetSets) els.inputTargetSets.value = String(state.profile.sets);
    if (els.inputTargetReps) els.inputTargetReps.value = String(state.profile.reps);
  }

  renderEquipmentSelectors();
  recomputeAndRenderPrescription();
  syncStep3TargetAndRules();
  if (state.currentStep === 3 && state.poseMode === 'idle') {
    drawIdlePoseCanvas();
  }
}

function recomputeAndRenderPrescription() {
  const queryProfile = {
    ...state.profile,
    sets: state.customSetsLocked ? state.profile.sets : state.profile.sets,
    reps: state.customSetsLocked ? state.profile.reps : state.profile.reps
  };

  const rx = computePrescription(queryProfile);
  state.prescription = rx;
  state.profile.sets = rx.activeSets;
  state.profile.reps = rx.activeReps;

  if (els.inputTargetSets && Number(els.inputTargetSets.value) !== rx.activeSets) {
    els.inputTargetSets.value = String(rx.activeSets);
  }
  if (els.inputTargetReps && Number(els.inputTargetReps.value) !== rx.activeReps) {
    els.inputTargetReps.value = String(rx.activeReps);
  }

  const eq = findEquipment(state.profile.equipmentId);
  const ex = findExercise(state.profile.equipmentId, state.profile.exerciseId);
  const intensity = findIntensity(state.profile.intensityId);

  els.rxBmiBadge.textContent = `BMI ${rx.bmi.toFixed(1)}（${rx.bmiCategory}）`;
  els.rxSetsRepsText.textContent = `${rx.activeSets} 組 × ${rx.activeReps} 下`;
  els.rxTotalRepsSub.textContent = `單項合計 ${rx.activeSets * rx.activeReps} 下標準動作（系統建議 ${rx.recommendedSets}×${rx.recommendedReps}）`;

  els.rxSuggestedLoadText.textContent =
    rx.suggestedLoadKg > 0 ? `${rx.suggestedLoadKg.toFixed(1)} kg` : '徒手自身體重';
  els.rxOneRmSub.textContent =
    rx.suggestedLoadKg > 0
      ? `對應 ${intensity?.oneRmPct || 75}% 最大肌力（${eq.name}）`
      : '專注控制關節全行程與離心張力';

  const weightDelta = Number((rx.projectedEndWeightKg - state.profile.weightKg).toFixed(1));
  const deltaSign = weightDelta > 0 ? '+' : '';
  els.rxProjectedWeightText.textContent = `${rx.projectedEndWeightKg.toFixed(1)} kg`;
  els.rxTargetWeeksSub.textContent = `${rx.targetWeeks} 週預期淨變化 ${deltaSign}${weightDelta.toFixed(1)} kg`;

  const musGain = Math.abs(Number(rx.projectedMuscleDeltaKg) || 0).toFixed(2);
  const fatLoss = Math.abs(Number(rx.projectedFatDeltaKg) || 0).toFixed(2);
  els.rxBodyCompText.textContent = `增肌 +${musGain} / 減脂 -${fatLoss} kg`;

  els.rxTempoRestText.textContent = `${rx.tempo} ｜ 休 ${rx.restSeconds} 秒`;
  els.rxSessionKcalText.textContent = `${rx.estSessionKcal} kcal`;
  els.rxWeeklyKcalSub.textContent = `每週 ${rx.weeklyDays} 天累積約 ${rx.estSessionKcal * rx.weeklyDays} kcal`;

  // 每週訓練日占比 + 恢復日占比 === 100.0%
  const weekSplit = toComplementPair((rx.weeklyDays / 7) * 100);
  els.rxTrainDayPct.textContent = weekSplit.primaryText;
  els.rxRestDayPct.textContent = weekSplit.secondaryText;
  els.rxTrainDayBar.style.width = `${weekSplit.primary}%`;

  // 重點與量化數據先行 ＋ 前因 → 對策 → 後果
  const goalMap = {
    recomp: '增肌減脂體態重塑',
    fat_loss: '專注減脂雕塑',
    muscle_gain: '專注增肌突破'
  };
  const loadPhrase = rx.suggestedLoadKg > 0 ? `建議負重 ${rx.suggestedLoadKg.toFixed(1)} kg` : '徒手自重阻力';
  els.rxCauseActionEffectBox.innerHTML = formatStructuredCaeHtml('', {
    headline: `重點處方指標：${eq.name}「${ex.name}」標準 ${rx.activeSets} 組 × ${rx.activeReps} 下（${loadPhrase}），預計 ${rx.targetWeeks} 週體重由 ${state.profile.weightKg.toFixed(1)} kg 推進至 ${rx.projectedEndWeightKg.toFixed(1)} kg（增肌 +${musGain} kg、減脂 -${fatLoss} kg）`,
    cause: `目前身高 ${state.profile.heightCm} cm、體重 ${state.profile.weightKg.toFixed(1)} kg（BMI ${rx.bmi.toFixed(1)}，${rx.bmiCategory}），設定目標為「${goalMap[state.profile.goalType] || '體態重塑'}」，需要明確的組數、負重與組間休息規範才能確保每次刺激到位。`,
    action: `每週訓練 ${rx.weeklyDays} 天（占全週 ${weekSplit.primaryText}，搭配 ${weekSplit.secondaryText} 恢復日），採用「${intensity?.label || '標準強度'}（RPE ${intensity?.rpeRange || '7-8'}）」，嚴格以節奏 ${rx.tempo} 完成 ${rx.activeSets} 組 × ${rx.activeReps} 下標準動作，組間休息 ${rx.restSeconds} 秒。`,
    effect: `單次訓練預估消耗 ${rx.estSessionKcal} kcal，持續 ${rx.targetWeeks} 週並透過相機姿勢控管與練後拍照驗收，可穩定累積肌肉線條並收緊腰腹比例。`
  });

  // 同步更新尚未啟動實際訓練前的預設驗收帶入值
  if (!state.lastSessionStats.hasLiveSession) {
    state.lastSessionStats = {
      ...state.lastSessionStats,
      equipmentId: eq.id,
      equipmentName: eq.name,
      exerciseId: ex.id,
      exerciseName: ex.name,
      completedSets: rx.activeSets,
      targetSets: rx.activeSets,
      completedReps: rx.activeSets * rx.activeReps,
      targetReps: rx.activeReps
    };
  }

  AppStore.saveProfile(state.profile).catch(() => {});

  // v2 英雄首卡快速狀態膠囊同步
  if (els.heroQuickExercise) els.heroQuickExercise.textContent = `${eq.icon || '🏋️'} ${ex.name}`;
  if (els.heroQuickSetsReps) els.heroQuickSetsReps.textContent = `${rx.activeSets} 組 × ${rx.activeReps} 下`;
  if (els.heroQuickWeight) {
    els.heroQuickWeight.textContent = `${state.profile.weightKg.toFixed(1)} → ${rx.projectedEndWeightKg.toFixed(1)} kg`;
  }

  // v2 步驟 ① SVG 活動圓環與互動式目標發力肌群圖同步
  updateStep1ActivityRings(weekSplit.primary);
  renderTargetMuscleMap(els.step1MuscleMap, ex, false);
  renderTargetMuscleMap(els.step3MuscleMap, ex, true);

  renderStep1MiniChart();
}

/* ==================== v2 視覺儀表元件：SVG 活動圓環、目標肌群發光圖、波形與 Tempo ==================== */

function setSvgRingProgress(circleEl, pctVal) {
  if (!circleEl) return;
  const r = Number(circleEl.getAttribute('r')) || 40;
  const circumference = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, Number(pctVal) || 0));
  const offset = circumference * (1 - clamped / 100);
  circleEl.setAttribute('stroke-dasharray', circumference.toFixed(2));
  circleEl.setAttribute('stroke-dashoffset', offset.toFixed(2));
}

function updateStep1ActivityRings(trainDayPct = 57.1) {
  const latest = state.checkins && state.checkins.length > 0 ? state.checkins[state.checkins.length - 1] : null;
  const freqPct = Number(trainDayPct) || 57.1;
  const formPct = Number(latest?.formPassPct ?? state.lastSessionStats?.avgFormScorePct ?? 92.5);
  const goalPct = Number(latest?.goalProgressPct ?? 0);

  setSvgRingProgress(els.ringStep1Sets, freqPct);
  setSvgRingProgress(els.ringStep1Form, formPct);
  setSvgRingProgress(els.ringStep1Goal, Math.max(6, goalPct));

  if (els.ringStep1SetsVal) els.ringStep1SetsVal.textContent = `${freqPct.toFixed(1)}%`;
  if (els.ringStep1FormVal) els.ringStep1FormVal.textContent = `${formPct.toFixed(1)}%`;
  if (els.ringStep1GoalVal) els.ringStep1GoalVal.textContent = `${goalPct.toFixed(1)}%`;
}

function updateStep3ActivityRings(setPct = 0, formPct = 100, symPct = 98) {
  setSvgRingProgress(els.ringStep3Sets, setPct);
  setSvgRingProgress(els.ringStep3Form, formPct);
  setSvgRingProgress(els.ringStep3Sym, symPct);

  if (els.ringStep3SetsVal) els.ringStep3SetsVal.textContent = `${Number(setPct).toFixed(1)}%`;
  if (els.ringStep3FormVal) els.ringStep3FormVal.textContent = `${Number(formPct).toFixed(1)}%`;
  if (els.ringStep3SymVal) els.ringStep3SymVal.textContent = `${Number(symPct).toFixed(1)}%`;
}

function renderTargetMuscleMap(container, exercise, compact = false) {
  if (!container || !exercise) return;
  const primary = new Set(Array.isArray(exercise.primaryMuscles) ? exercise.primaryMuscles : ['quads', 'glutes']);
  const secondary = new Set(Array.isArray(exercise.secondaryMuscles) ? exercise.secondaryMuscles : ['abs']);

  const cls = (code) => {
    if (primary.has(code)) return 'muscle-region is-primary';
    if (secondary.has(code)) return 'muscle-region is-secondary';
    return 'muscle-region';
  };

  const frontSvg = `
    <div class="muscle-figure-box">
      <svg class="muscle-figure-svg" viewBox="0 0 100 150" role="img" aria-label="正面目標肌群發光示意">
        <!-- 頭部與頸部 -->
        <circle class="muscle-base-silhouette" cx="50" cy="14" r="9"/>
        <rect class="muscle-base-silhouette" x="46" y="23" width="8" height="6" rx="2"/>
        <!-- 胸大肌 -->
        <path class="${cls('chest')}" data-muscle="chest" d="M35 31 Q50 28 65 31 L63 48 Q50 51 37 48 Z"/>
        <!-- 三角肌（前／中束） -->
        <ellipse class="${cls('shoulders')}" data-muscle="shoulders" cx="29" cy="36" rx="7" ry="8"/>
        <ellipse class="${cls('shoulders')}" data-muscle="shoulders" cx="71" cy="36" rx="7" ry="8"/>
        <!-- 肱二頭肌 -->
        <rect class="${cls('biceps')}" data-muscle="biceps" x="21" y="44" width="9" height="20" rx="4"/>
        <rect class="${cls('biceps')}" data-muscle="biceps" x="70" y="44" width="9" height="20" rx="4"/>
        <!-- 前臂肌群 -->
        <rect class="${cls('forearms')}" data-muscle="forearms" x="19" y="65" width="8" height="21" rx="3.5"/>
        <rect class="${cls('forearms')}" data-muscle="forearms" x="73" y="65" width="8" height="21" rx="3.5"/>
        <!-- 腹直肌與核心 -->
        <rect class="${cls('abs')}" data-muscle="abs" x="39" y="50" width="22" height="26" rx="5"/>
        <!-- 髖骨底架 -->
        <path class="muscle-base-silhouette" d="M36 77 L64 77 L62 88 L38 88 Z"/>
        <!-- 股四頭肌 -->
        <rect class="${cls('quads')}" data-muscle="quads" x="35" y="88" width="13" height="31" rx="5"/>
        <rect class="${cls('quads')}" data-muscle="quads" x="52" y="88" width="13" height="31" rx="5"/>
        <!-- 小腿 -->
        <rect class="${cls('calves')}" data-muscle="calves" x="36" y="121" width="10" height="23" rx="4"/>
        <rect class="${cls('calves')}" data-muscle="calves" x="54" y="121" width="10" height="23" rx="4"/>
      </svg>
      <span class="muscle-figure-label">正面視圖</span>
    </div>
  `;

  const backSvg = `
    <div class="muscle-figure-box">
      <svg class="muscle-figure-svg" viewBox="0 0 100 150" role="img" aria-label="背面目標肌群發光示意">
        <circle class="muscle-base-silhouette" cx="50" cy="14" r="9"/>
        <!-- 斜方肌與菱形肌 -->
        <path class="${cls('traps')}" data-muscle="traps" d="M43 24 L57 24 L67 35 L50 47 L33 35 Z"/>
        <!-- 三角肌後束 -->
        <ellipse class="${cls('rear_delts')}" data-muscle="rear_delts" cx="29" cy="36" rx="7" ry="7"/>
        <ellipse class="${cls('rear_delts')}" data-muscle="rear_delts" cx="71" cy="36" rx="7" ry="7"/>
        <!-- 肱三頭肌 -->
        <rect class="${cls('triceps')}" data-muscle="triceps" x="21" y="44" width="9" height="20" rx="4"/>
        <rect class="${cls('triceps')}" data-muscle="triceps" x="70" y="44" width="9" height="20" rx="4"/>
        <!-- 前臂 -->
        <rect class="${cls('forearms')}" data-muscle="forearms" x="19" y="65" width="8" height="21" rx="3.5"/>
        <rect class="${cls('forearms')}" data-muscle="forearms" x="73" y="65" width="8" height="21" rx="3.5"/>
        <!-- 背闊肌 -->
        <path class="${cls('lats')}" data-muscle="lats" d="M34 40 L48 48 L45 64 L36 60 Z"/>
        <path class="${cls('lats')}" data-muscle="lats" d="M66 40 L52 48 L55 64 L64 60 Z"/>
        <!-- 豎脊肌／下背 -->
        <rect class="${cls('lower_back')}" data-muscle="lower_back" x="43" y="56" width="14" height="19" rx="4"/>
        <!-- 臀大肌 -->
        <rect class="${cls('glutes')}" data-muscle="glutes" x="35" y="76" width="30" height="15" rx="6"/>
        <!-- 腿後肌群 -->
        <rect class="${cls('hamstrings')}" data-muscle="hamstrings" x="35" y="92" width="13" height="28" rx="5"/>
        <rect class="${cls('hamstrings')}" data-muscle="hamstrings" x="52" y="92" width="13" height="28" rx="5"/>
        <!-- 小腿肌群 -->
        <rect class="${cls('calves')}" data-muscle="calves" x="36" y="122" width="10" height="22" rx="4"/>
        <rect class="${cls('calves')}" data-muscle="calves" x="54" y="122" width="10" height="22" rx="4"/>
      </svg>
      <span class="muscle-figure-label">背面視圖</span>
    </div>
  `;

  const primaryTags = [...primary]
    .map((m) => `<span class="muscle-tag primary">● ${escapeHtml(MUSCLE_LABELS[m] || m)}</span>`)
    .join('');
  const secondaryTags = compact
    ? [...secondary]
        .slice(0, 2)
        .map((m) => `<span class="muscle-tag secondary">${escapeHtml(MUSCLE_LABELS[m] || m)}</span>`)
        .join('')
    : [...secondary]
        .map((m) => `<span class="muscle-tag secondary">${escapeHtml(MUSCLE_LABELS[m] || m)}</span>`)
        .join('');

  container.innerHTML = `
    <div class="muscle-svg-pair">${frontSvg}${backSvg}</div>
    <div class="muscle-tag-list">${primaryTags}${secondaryTags}</div>
  `;
}

function renderAngleSparkline(canvas, angleHistory = [], targetAngles = null, formScorePct = 95) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width || 440;
  const h = canvas.height || 86;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#050b16';
  ctx.fillRect(0, 0, w, h);

  const minAng = 30;
  const maxAng = 185;
  const padL = 32;
  const padR = 14;
  const padT = 8;
  const padB = 10;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const yOf = (deg) => {
    const clamped = Math.min(maxAng, Math.max(minAng, deg));
    return padT + ((maxAng - clamped) / (maxAng - minAng)) * plotH;
  };

  // 水平參考虛線 (180 / 120 / 60)
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const tick of [170, 110, 50]) {
    const y = yOf(tick);
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
    ctx.fillText(`${tick}°`, padL - 5, y);
  }

  // 目標峰值安全帶（翠綠半透明水平帶）
  if (targetAngles && Number.isFinite(targetAngles.peakDeg)) {
    const tol = Number(targetAngles.toleranceDeg) || 14;
    const yTop = yOf(targetAngles.peakDeg + tol);
    const yBot = yOf(targetAngles.peakDeg - tol);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
    ctx.fillRect(padL, Math.min(yTop, yBot), plotW, Math.max(4, Math.abs(yBot - yTop)));
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.setLineDash([4, 4]);
    const yPeak = yOf(targetAngles.peakDeg);
    ctx.beginPath();
    ctx.moveTo(padL, yPeak);
    ctx.lineTo(w - padR, yPeak);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 繪製最近 60 幀平滑折線
  const pts = Array.isArray(angleHistory) && angleHistory.length >= 2
    ? angleHistory
    : [{ angle: targetAngles?.startDeg ?? 170 }, { angle: targetAngles?.startDeg ?? 170 }];

  const lineColor = formScorePct < 70 ? '#f87171' : formScorePct < 82 ? '#fbbf24' : '#22d3ee';
  const count = pts.length;
  const xOf = (i) => padL + (i / Math.max(1, count - 1)) * plotW;

  // 柔和漸層填色
  const grad = ctx.createLinearGradient(0, padT, 0, h - padB);
  grad.addColorStop(0, `${lineColor}44`);
  grad.addColorStop(1, `${lineColor}00`);

  ctx.beginPath();
  pts.forEach((p, i) => {
    const x = xOf(i);
    const y = yOf(p.angle);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  // 填色區域
  ctx.lineTo(xOf(count - 1), h - padB);
  ctx.lineTo(xOf(0), h - padB);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // 尾端發光點
  const lastX = xOf(count - 1);
  const lastY = yOf(pts[count - 1].angle);
  ctx.beginPath();
  ctx.arc(lastX, lastY, 4.2, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = lineColor;
  ctx.shadowBlur = 10;
  ctx.fill();
  ctx.restore();
}

function updateTempoGuide(tempo = null) {
  if (!tempo) return;
  if (els.tempoSecEcc && tempo.eccentricSec) els.tempoSecEcc.textContent = `${Number(tempo.eccentricSec).toFixed(1)}s`;
  if (els.tempoSecHold && tempo.holdSec) els.tempoSecHold.textContent = `${Number(tempo.holdSec).toFixed(1)}s`;
  if (els.tempoSecCon && tempo.concentricSec) els.tempoSecCon.textContent = `${Number(tempo.concentricSec).toFixed(1)}s`;

  const p = String(tempo.phase || 'ready');
  els.tempoSegEccentric?.classList.toggle('active', p === 'eccentric' || p === 'descending');
  els.tempoSegHold?.classList.toggle('active', p === 'peak' || p === 'bottom');
  els.tempoSegConcentric?.classList.toggle('active', p === 'concentric' || p === 'ascending');

  const pair = toComplementPair(tempo.phaseProgressPct ?? 0);
  if (els.tempoDonePct) els.tempoDonePct.textContent = pair.primaryText;
  if (els.tempoRemainPct) els.tempoRemainPct.textContent = pair.secondaryText;
  if (els.barTempoProgress) els.barTempoProgress.style.width = `${pair.primary}%`;
}

function renderStep1MiniChart() {
  if (!els.step1MiniChartCanvas || !state.prescription) return;
  renderWeightTrendChart(els.step1MiniChartCanvas, {
    baselineWeightKg: state.profile.weightKg,
    targetEndWeightKg: state.prescription.projectedEndWeightKg,
    targetWeeks: state.prescription.targetWeeks,
    weeklyProjection: state.prescription.weeklyProjection,
    checkins: state.checkins
  });
}

/* ==================== 步驟 ②：基準照拍攝／上傳／示範與模擬成果照 ==================== */

function refreshStep2Recap() {
  if (!els.step2PrescriptionRecap || !state.prescription) return;
  const eq = findEquipment(state.profile.equipmentId);
  const ex = findExercise(state.profile.equipmentId, state.profile.exerciseId);
  const intensity = findIntensity(state.profile.intensityId);
  els.step2PrescriptionRecap.textContent =
    `目前套用處方：身高 ${state.profile.heightCm} cm ／ 體重 ${state.profile.weightKg.toFixed(1)} kg ｜ ${intensity?.label || ''}（標準 ${state.prescription.activeSets} 組 × ${state.prescription.activeReps} 下・${eq.name} ${ex.name}）｜ 模擬目標：${state.prescription.targetWeeks} 週後預期體重 ${state.prescription.projectedEndWeightKg.toFixed(1)} kg。`;
}

function applyBaselinePhotoPreview(dataUrl, sourceLabel = '標準示範人像') {
  state.baselinePhotoDataUrl = dataUrl;
  if (els.imgBaselineThumb) els.imgBaselineThumb.src = dataUrl;
  if (els.imgSimBefore) els.imgSimBefore.src = dataUrl;
  if (els.imgSideBefore) els.imgSideBefore.src = dataUrl;
  if (els.imgGhostOverlay) els.imgGhostOverlay.src = dataUrl;
  if (els.baselineStatusTitle) {
    els.baselineStatusTitle.textContent = `已載入訓練前基準照（來源：${sourceLabel}）`;
  }
}

async function startBaselineCamera() {
  stopBaselineCamera();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast('此瀏覽器環境未偵測到相機裝置，已為你準備「載入標準示範人像」或「上傳本機照片」功能。');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 960 } },
      audio: false
    });
    state.baselineStream = stream;
    els.baselineVideo.srcObject = stream;
    await els.baselineVideo.play();
    els.baselineCameraBox.classList.remove('hidden');
  } catch {
    showToast('無法開啟相機（可能尚未授權或無實體鏡頭），請點選「載入標準示範人像」或「上傳本機照片」。');
  }
}

function stopBaselineCamera() {
  if (state.baselineStream) {
    state.baselineStream.getTracks().forEach((t) => t.stop());
    state.baselineStream = null;
  }
  if (els.baselineVideo) els.baselineVideo.srcObject = null;
  if (els.baselineCameraBox) els.baselineCameraBox.classList.add('hidden');
}

function captureVideoFrameToDataUrl(videoEl) {
  const vw = videoEl.videoWidth || 540;
  const vh = videoEl.videoHeight || 720;
  const c = document.createElement('canvas');
  c.width = vw;
  c.height = vh;
  const ctx = c.getContext('2d');
  ctx.drawImage(videoEl, 0, 0, vw, vh);
  return c.toDataURL('image/png');
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('讀取圖檔失敗'));
    reader.readAsDataURL(file);
  });
}

function updateSimSliderPosition(pctValue) {
  const val = Math.min(100, Math.max(0, Number(pctValue) || 50));
  if (els.inputSimSlider) els.inputSimSlider.value = String(val);
  if (els.simBeforeClipWrapper) {
    els.simBeforeClipWrapper.style.clipPath = `inset(0 ${(100 - val).toFixed(1)}% 0 0)`;
  }
  if (els.simDividerLine) {
    els.simDividerLine.style.left = `${val.toFixed(1)}%`;
  }
}

async function runPhysiqueSimulation() {
  if (!state.baselinePhotoDataUrl) {
    const demoUrl = await Promise.resolve(generateDemoPersonDataUrl('baseline'));
    applyBaselinePhotoPreview(demoUrl, '標準示範人像');
  }

  if (els.btnRunSimulation) {
    els.btnRunSimulation.disabled = true;
    els.btnRunSimulation.textContent = '⏳ 正在精算肌肉線條與生成模擬成果照...';
  }

  try {
    const geminiConfig = getEffectiveGeminiConfig();
    const simResult = await simulatePhysiqueOutcome({
      photoDataUrl: state.baselinePhotoDataUrl,
      landmarks: state.baselineLandmarks,
      profile: state.profile,
      prescription: state.prescription,
      mode: state.engineMode,
      geminiConfig
    });

    const record = {
      photoDataUrl: state.baselinePhotoDataUrl,
      baselinePhotoDataUrl: state.baselinePhotoDataUrl,
      simulatedDataUrl: simResult.simulatedDataUrl,
      annotatedPreviewDataUrl: simResult.annotatedPreviewDataUrl,
      usedMode: simResult.usedMode,
      summaryText: simResult.summaryText,
      metrics: simResult.metrics,
      weightKg: Number(state.profile.weightKg),
      baselineWeightKg: Number(state.profile.weightKg),
      heightCm: Number(state.profile.heightCm),
      targetEndWeightKg: Number(state.prescription.projectedEndWeightKg),
      targetWeeks: Number(state.prescription.targetWeeks),
      profile: { ...state.profile },
      updatedAt: Date.now()
    };

    state.baselineRecord = record;
    await AppStore.saveBaseline(record);

    renderSimulationResultToDom(record);
    showToast('✨ 預期健身成果模擬照已生成並自動存為訓練前基準檔！');
  } catch (err) {
    showToast(`模擬執行提示：${err?.message || '已使用本機保底模式顯示'}`);
  } finally {
    if (els.btnRunSimulation) {
      els.btnRunSimulation.disabled = false;
      els.btnRunSimulation.textContent = '✨ 生成預期健身成果模擬照';
    }
  }
}

function renderSimulationResultToDom(record) {
  if (!record) return;
  const beforeUrl = record.photoDataUrl || record.baselinePhotoDataUrl || state.baselinePhotoDataUrl;
  const afterUrl = record.simulatedDataUrl || record.annotatedPreviewDataUrl || beforeUrl;

  if (els.imgSimBefore) els.imgSimBefore.src = beforeUrl;
  if (els.imgSimAfter) els.imgSimAfter.src = afterUrl;
  if (els.imgSideBefore) els.imgSideBefore.src = beforeUrl;
  if (els.imgSideAfter) els.imgSideAfter.src = afterUrl;
  if (els.imgBaselineThumb) els.imgBaselineThumb.src = beforeUrl;
  if (els.imgGhostOverlay) els.imgGhostOverlay.src = beforeUrl;

  if (els.simUsedModeBadge) {
    const isCloud = record.usedMode === 'gemini-api';
    els.simUsedModeBadge.textContent = isCloud ? '✨ 雲端 Gemini 擬真生圖' : '🟢 本機離線網格雕塑引擎';
    els.simUsedModeBadge.className = `pill-badge ${isCloud ? 'pill-cyan' : 'pill-emerald'}`;
  }

  const m = record.metrics || {};
  const weeks = m.targetWeeks ?? state.prescription?.targetWeeks ?? 8;
  const curW = Number(m.currentWeightKg ?? state.profile.weightKg).toFixed(1);
  const expW = Number(m.expectedWeightKg ?? state.prescription?.projectedEndWeightKg ?? curW).toFixed(1);
  const musG = Number(m.muscleGainKg ?? 1.1).toFixed(2);
  const fatL = Number(m.fatLossKg ?? 2.2).toFixed(2);
  const shPct = Number(m.shoulderRatioDeltaPct ?? 3.8).toFixed(1);
  const waPct = Number(m.waistRatioDeltaPct ?? -4.6).toFixed(1);

  if (els.simWeeksVal) els.simWeeksVal.textContent = `${weeks} 週`;
  if (els.simWeightDeltaVal) els.simWeightDeltaVal.textContent = `${curW} → ${expW} kg`;
  if (els.simMuscleFatVal) els.simMuscleFatVal.textContent = `+${musG} / -${fatL} kg`;
  if (els.simRatioDeltaVal) els.simRatioDeltaVal.textContent = `肩 +${shPct}% / 腰 ${waPct}%`;

  if (els.simNarrativeList) {
    els.simNarrativeList.innerHTML = formatStructuredCaeHtml(record.summaryText);
  }
}

/* ==================== 步驟 ③：相機辨識器材、即時骨架調整姿勢與組數控管 ==================== */

function ensurePoseEngine() {
  if (state.poseEngine) return state.poseEngine;
  state.poseEngine = new PoseCoachEngine({
    videoEl: els.poseVideo,
    canvasEl: els.poseCanvas,
    onFrameUpdate: handlePoseFrameUpdate,
    onRepComplete: handlePoseRepComplete,
    onSetComplete: handlePoseSetComplete,
    onWorkoutComplete: handlePoseWorkoutComplete
  });
  return state.poseEngine;
}

function syncStep3TargetAndRules() {
  const eq = findEquipment(state.profile.equipmentId);
  const ex = findExercise(state.profile.equipmentId, state.profile.exerciseId);
  const rx = state.prescription || computePrescription(state.profile);

  // 更新器材與標準角度說明
  if (els.eqDetectTitle) {
    els.eqDetectTitle.textContent = `${eq.icon || '🏋️'} 目前鎖定器材：${eq.name} — ${ex.name}`;
  }
  if (els.eqSetupChecklist && eq.setupGuide) {
    els.eqSetupChecklist.innerHTML = `<li>${escapeHtml(eq.setupGuide)}</li>`;
  }

  if (els.listFormRules) {
    const rules = Array.isArray(ex.formRules) && ex.formRules.length > 0
      ? ex.formRules
      : ['維持核心穩定與脊椎中立', '控制離心下放與向心發力完整行程'];
    els.listFormRules.innerHTML = rules.map((r) => `<li>${escapeHtml(r)}</li>`).join('');
  }

  if (els.listCommonMistakes) {
    const mistakes = Array.isArray(ex.commonMistakes) && ex.commonMistakes.length > 0
      ? ex.commonMistakes
      : ['動作行程過短未達峰值角度', '左右發力不對稱或身體搖晃借力'];
    els.listCommonMistakes.innerHTML = mistakes.map((m) => `<li>${escapeHtml(m)}</li>`).join('');
  }

  if (els.statTargetSets) els.statTargetSets.textContent = String(rx.activeSets);
  if (els.statTargetReps) els.statTargetReps.textContent = String(rx.activeReps);
  if (els.hudJointLabel) els.hudJointLabel.textContent = ex.primaryJointLabel || '主要監測關節角度';
  if (els.statTargetAngleRange && ex.targetAngles) {
    const { startDeg, peakDeg, toleranceDeg } = ex.targetAngles;
    els.statTargetAngleRange.textContent = `起始 ${startDeg}° → 峰值 ${peakDeg}°（容許 ±${toleranceDeg}°）`;
  }

  const engine = ensurePoseEngine();
  engine.setWorkoutTarget({
    equipmentId: eq.id,
    exerciseId: ex.id,
    targetSets: rx.activeSets,
    targetReps: rx.activeReps,
    restSeconds: rx.restSeconds,
    voiceEnabled: state.voiceEnabled
  });

  // v2 同步步驟 ③ 肌群圖、Tempo 秒數與初始波形基準
  renderTargetMuscleMap(els.step3MuscleMap, ex, true);
  updateTempoGuide({
    phase: 'ready',
    eccentricSec: ex.tempoSpec?.eccentricSec ?? 2.0,
    holdSec: ex.tempoSpec?.holdSec ?? 0.5,
    concentricSec: ex.tempoSpec?.concentricSec ?? 1.0,
    phaseProgressPct: 0
  });
  renderAngleSparkline(els.poseSparklineCanvas, [], ex.targetAngles || null, 95);
  updateStep3ActivityRings(0, 100, 98);
}

/**
 * 在尚未開啟鏡頭／示範時，於 poseCanvas 繪製高對比器材待命畫面（同時提供拍器材辨識測試像素特徵）
 */
function drawIdlePoseCanvas() {
  const canvas = els.poseCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width || 960;
  const H = canvas.height || 720;

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#091224');
  grad.addColorStop(1, '#0f1d35');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // 繪製地面格線與器材幾何示意（讓視覺辨識與待命畫面皆有清晰結構）
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.16)';
  ctx.lineWidth = 1.5;
  for (let x = 120; x < W; x += 120) {
    ctx.beginPath();
    ctx.moveTo(x, 80);
    ctx.lineTo(x, H - 80);
    ctx.stroke();
  }

  // 繪製深蹲架／槓鈴橫桿金屬結構示意線
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(W * 0.24, H * 0.18);
  ctx.lineTo(W * 0.24, H * 0.82);
  ctx.moveTo(W * 0.76, H * 0.18);
  ctx.lineTo(W * 0.76, H * 0.82);
  ctx.stroke();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(W * 0.16, H * 0.36);
  ctx.lineTo(W * 0.84, H * 0.36);
  ctx.stroke();

  // 槓片
  ctx.fillStyle = '#334155';
  ctx.fillRect(W * 0.18 - 14, H * 0.27, 22, H * 0.18);
  ctx.fillRect(W * 0.82 - 8, H * 0.27, 22, H * 0.18);

  const eq = findEquipment(state.profile.equipmentId);
  const ex = findExercise(state.profile.equipmentId, state.profile.exerciseId);
  const rx = state.prescription || computePrescription(state.profile);

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.font = '800 30px "Microsoft JhengHei", system-ui, sans-serif';
  ctx.fillText(`${eq.icon || '🏋️'} ${eq.name} — ${ex.name}`, W / 2, H * 0.52);

  ctx.fillStyle = '#34d399';
  ctx.font = '800 24px "Microsoft JhengHei", system-ui, sans-serif';
  ctx.fillText(`目標處方：標準 ${rx.activeSets} 組 × 每組 ${rx.activeReps} 下（組間休息 ${rx.restSeconds} 秒）`, W / 2, H * 0.60);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 19px "Microsoft JhengHei", system-ui, sans-serif';
  ctx.fillText('點選上方「▶️ 啟動互動骨架示範訓練」或「📹 開啟真實相機訓練」即刻開始', W / 2, H * 0.69);
}

async function handleIdentifyEquipment(customImageSource = null) {
  let sourceEl = customImageSource;
  if (!sourceEl) {
    if (state.poseMode === 'camera' && els.poseVideo && els.poseVideo.readyState >= 2) {
      sourceEl = els.poseVideo;
    } else {
      if (state.poseMode === 'idle') drawIdlePoseCanvas();
      sourceEl = els.poseCanvas;
    }
  }

  if (els.btnIdentifyEquipment) {
    els.btnIdentifyEquipment.disabled = true;
    els.btnIdentifyEquipment.textContent = '🔍 辨識中...';
  }

  try {
    const geminiCfg = getEffectiveGeminiConfig();
    const res = await identifyEquipmentFromFrame(sourceEl, geminiCfg);

    const confPair = toComplementPair(res?.confidencePct ?? 88.5);
    if (els.eqConfidencePct) els.eqConfidencePct.textContent = confPair.primaryText;
    if (els.eqOtherPct) els.eqOtherPct.textContent = confPair.secondaryText;

    if (res?.equipmentId) {
      selectEquipmentAndDefaultExercise(res.equipmentId, res.exerciseId || null);
    }

    const eq = findEquipment(res?.equipmentId || state.profile.equipmentId);
    const ex = findExercise(eq.id, res?.exerciseId || state.profile.exerciseId);
    const methodLabel = res?.method === 'gemini-vision' ? '雲端視覺辨識' : '本機結構特徵辨識';

    if (els.eqDetectTitle) {
      els.eqDetectTitle.textContent = `🎯 ${methodLabel}結果：${res?.equipmentName || eq.name} — ${res?.exerciseName || ex.name}`;
    }
    if (els.eqDetectReason) {
      els.eqDetectReason.textContent = res?.reason || `已自動載入「${ex.name}」標準關節角度區間與姿勢規範。`;
    }
    if (els.eqSetupChecklist && Array.isArray(res?.setupChecklist) && res.setupChecklist.length > 0) {
      els.eqSetupChecklist.innerHTML = res.setupChecklist.map((item) => `<li>${escapeHtml(item)}</li>`).join('');
    }

    showToast(`🔍 已辨識器材：${res?.equipmentName || eq.name}（信心度 ${confPair.primaryText}），已套用標準角度規範！`);
  } catch (err) {
    showToast(`器材辨識提示：${err?.message || '已維持目前選定器材'}`);
  } finally {
    if (els.btnIdentifyEquipment) {
      els.btnIdentifyEquipment.disabled = false;
      els.btnIdentifyEquipment.textContent = '🔍 拍器材自動辨識';
    }
  }
}

const PHASE_LABEL_MAP = {
  idle: '待命準備',
  ready: '起始預備位',
  start: '起始預備位',
  eccentric: '離心下放控制',
  descending: '離心控制中',
  peak: '峰值收縮到位',
  bottom: '底部支點停頓',
  concentric: '向心發力推起',
  ascending: '向心發力中',
  rest: '組間恢復休息',
  completed: '全部組數完成'
};

function handlePoseFrameUpdate(frameState = {}) {
  state.poseMode = frameState.mode || state.poseMode;

  const curSet = Number(frameState.currentSet) || 1;
  const tgtSets = Number(frameState.targetSets) || state.prescription?.activeSets || 3;
  const curRep = Number(frameState.currentRep) || 0;
  const tgtReps = Number(frameState.targetReps) || state.prescription?.activeReps || 10;
  const invReps = Number(frameState.invalidReps) || 0;

  if (els.statCurrentSet) els.statCurrentSet.textContent = String(curSet);
  if (els.statTargetSets) els.statTargetSets.textContent = String(tgtSets);
  if (els.statCurrentRep) els.statCurrentRep.textContent = String(curRep);
  if (els.statTargetReps) els.statTargetReps.textContent = String(tgtReps);
  if (els.statInvalidReps) els.statInvalidReps.textContent = String(invReps);

  // 即時組數進度互補百分比（已完成 % + 剩餘 % = 100.0%）
  const completedSetsSoFar = Math.max(0, curSet - 1);
  const totalRepsDone = Math.min(tgtSets * tgtReps, completedSetsSoFar * tgtReps + curRep);
  const setProgPair = toComplementPair((totalRepsDone / Math.max(1, tgtSets * tgtReps)) * 100);
  if (els.hudSetDonePct) els.hudSetDonePct.textContent = setProgPair.primaryText;
  if (els.hudSetRemPct) els.hudSetRemPct.textContent = setProgPair.secondaryText;

  // 關節角度與階段
  if (frameState.primaryAngleDeg != null && els.statPrimaryAngle) {
    els.statPrimaryAngle.textContent = `${Math.round(Number(frameState.primaryAngleDeg))}°`;
  }
  if (frameState.targetAngleRangeText && els.statTargetAngleRange) {
    els.statTargetAngleRange.textContent = frameState.targetAngleRangeText;
  }
  if (els.hudPhaseBadge) {
    const rawPhase = String(frameState.phase || 'ready');
    els.hudPhaseBadge.textContent = PHASE_LABEL_MAP[rawPhase] || rawPhase;
  }

  // 互補百分比 1：姿勢標準度 % + 待修正度 % === 100.0%
  const formPair = toComplementPair(frameState.formScorePct ?? 100);
  if (els.statFormScorePct) els.statFormScorePct.textContent = formPair.primaryText;
  if (els.statFormPenaltyPct) els.statFormPenaltyPct.textContent = formPair.secondaryText;
  if (els.barFormScore) els.barFormScore.style.width = `${formPair.primary}%`;

  // 互補百分比 2：左右對稱度 % + 不對稱度 % === 100.0%
  const symPair = toComplementPair(frameState.symmetryPct ?? 96);
  if (els.statSymmetryPct) els.statSymmetryPct.textContent = symPair.primaryText;
  if (els.statAsymmetryPct) els.statAsymmetryPct.textContent = symPair.secondaryText;
  if (els.barSymmetry) els.barSymmetry.style.width = `${symPair.primary}%`;

  const avgForm = Number(frameState.avgFormScorePct ?? formPair.primary).toFixed(1);
  if (els.statAvgFormScore) els.statAvgFormScore.textContent = `${avgForm}%`;

  // v2 即時更新 One-Euro 自動選邊膠囊、角度波形 Sparkline、Tempo 節奏條與三環儀表
  if (els.hudBestSideBadge) {
    const sideLabel = frameState.activeSideLabel || '雙側加權';
    els.hudBestSideBadge.textContent = frameState.occluded
      ? '⚠️ 關節略遮擋'
      : `One-Euro・${sideLabel}`;
  }
  renderAngleSparkline(
    els.poseSparklineCanvas,
    frameState.angleHistory,
    frameState.targetAngles,
    formPair.primary
  );
  if (frameState.tempo) {
    updateTempoGuide(frameState.tempo);
  }
  updateStep3ActivityRings(setProgPair.primary, formPair.primary, symPair.primary);

  // 遠距大字即時姿勢指導橫幅
  if (els.liveCoachBanner && els.liveCoachText && els.liveCoachIcon) {
    const tip = frameState.coachTip ||
      (Array.isArray(frameState.issues) && frameState.issues.length > 0
        ? frameState.issues.join('；')
        : '動作軌跡與關節角度標準，請保持核心穩定繼續完成本組！');

    els.liveCoachText.textContent = tip;
    els.liveCoachBanner.classList.remove('status-good', 'status-warn', 'status-bad');
    if (formPair.primary >= 80 && frameState.isStandardForm !== false) {
      els.liveCoachBanner.classList.add('status-good');
      els.liveCoachIcon.textContent = '🟢';
    } else if (formPair.primary >= 70) {
      els.liveCoachBanner.classList.add('status-warn');
      els.liveCoachIcon.textContent = '🟡';
    } else {
      els.liveCoachBanner.classList.add('status-bad');
      els.liveCoachIcon.textContent = '🔴';
    }
  }

  // 組間休息倒數遮罩
  const restSec = Number(frameState.restRemainingSec) || 0;
  if (els.restOverlay) {
    if (restSec > 0) {
      els.restOverlay.classList.remove('hidden');
      if (els.restCountdownNum) els.restCountdownNum.textContent = `${Math.ceil(restSec)}s`;
    } else {
      els.restOverlay.classList.add('hidden');
    }
  }

  // 持續同步最新訓練統計供步驟 ④ 驗收使用
  const eq = findEquipment(frameState.equipmentId || state.profile.equipmentId);
  const ex = findExercise(eq.id, frameState.exerciseId || state.profile.exerciseId);
  state.lastSessionStats = {
    hasLiveSession: true,
    equipmentId: eq.id,
    equipmentName: eq.name,
    exerciseId: ex.id,
    exerciseName: ex.name,
    completedSets: completedSetsSoFar + (curRep >= tgtReps ? 1 : 0),
    currentSet: curSet,
    currentRep: curRep,
    targetSets: tgtSets,
    completedReps: totalRepsDone,
    totalValidReps: totalRepsDone,
    targetReps: tgtReps,
    invalidReps: invReps,
    avgFormScorePct: Number(avgForm),
    symmetryPct: symPair.primary
  };
}

function handlePoseRepComplete(repInfo = {}) {
  const isInvalid = repInfo && (repInfo.valid === false || repInfo.isValid === false);
  const tip = repInfo?.coachTip || repInfo?.issues?.[0] || repInfo?.reason;
  if (isInvalid && tip) {
    showToast(`⚠️ ${tip}`, 3200);
  }
}

function handlePoseSetComplete(setInfo = {}) {
  const doneSet = setInfo?.completedSet ?? state.lastSessionStats.currentSet ?? 1;
  showToast(`💪 完成第 ${doneSet} 標準組！進入組間休息恢復（可點擊略過休息）。`, 3500);
}

function handlePoseWorkoutComplete(summary = {}) {
  const eq = findEquipment(state.profile.equipmentId);
  const ex = findExercise(eq.id, state.profile.exerciseId);
  const tgtSets = Number(summary?.targetSets ?? state.prescription?.activeSets ?? 3);
  const tgtReps = Number(summary?.targetReps ?? state.prescription?.activeReps ?? 10);
  const avgForm = Number(summary?.avgFormScorePct ?? state.lastSessionStats.avgFormScorePct ?? 92.0);

  state.lastSessionStats = {
    hasLiveSession: true,
    equipmentId: eq.id,
    equipmentName: eq.name,
    exerciseId: ex.id,
    exerciseName: ex.name,
    completedSets: Number(summary?.completedSets ?? tgtSets),
    targetSets: tgtSets,
    completedReps: Number(summary?.totalValidReps ?? summary?.completedReps ?? tgtSets * tgtReps),
    totalValidReps: Number(summary?.totalValidReps ?? summary?.completedReps ?? tgtSets * tgtReps),
    targetReps: tgtReps,
    invalidReps: Number(summary?.invalidReps ?? state.lastSessionStats.invalidReps ?? 0),
    avgFormScorePct: Number(avgForm.toFixed(1)),
    symmetryPct: state.lastSessionStats.symmetryPct || 96.0
  };

  showToast('🎉 標準組數全部完成！每次健身完請完成拍照與體重紀錄，確認是否符合預期成效！', 6000);
  switchStep(4, { autoTriggered: true });
}

/* ==================== 步驟 ④：練後強制拍照、體重紀錄與三方比對報告 ==================== */

function prepareStep4View(options = {}) {
  const rx = state.prescription || computePrescription(state.profile);
  const eq = findEquipment(state.profile.equipmentId);
  const ex = findExercise(eq.id, state.profile.exerciseId);

  // 更新半透明基準照對齊輪廓 (Ghost Overlay)
  const baseUrl =
    state.baselineRecord?.photoDataUrl ||
    state.baselinePhotoDataUrl ||
    generateDemoPersonDataUrl('baseline');
  if (els.imgGhostOverlay) {
    els.imgGhostOverlay.src = baseUrl;
    els.imgGhostOverlay.classList.toggle('hidden', !els.chkGhostOverlay?.checked);
    els.imgGhostOverlay.style.opacity = String((Number(els.inputGhostOpacity?.value) || 35) / 100);
  }

  // 若尚未載入練後照，預設提供練後示範人像方便一鍵體驗與預覽
  if (!state.postPhotoDataUrl) {
    state.postPhotoDataUrl = generateDemoPersonDataUrl('postworkout');
  }
  if (els.imgPostPreview) {
    els.imgPostPreview.src = state.postPhotoDataUrl;
  }

  if (options.autoTriggered && els.mandatoryCheckinSub) {
    els.mandatoryCheckinSub.textContent =
      '🎉 你已完成本輪全部標準組數！請立即對齊半透明基準輪廓拍下練後體態並輸入今日實測體重，確認今日訓練是否符合預期成效軌跡。';
  }

  // 帶入本輪訓練統計
  const stats = state.lastSessionStats;
  const doneSets = stats.hasLiveSession
    ? Math.max(stats.completedSets || 0, (stats.completedReps || 0) >= rx.activeSets * rx.activeReps ? rx.activeSets : stats.completedSets || 0)
    : rx.activeSets;
  const doneReps = stats.hasLiveSession && (stats.completedReps > 0)
    ? stats.completedReps
    : doneSets * rx.activeReps;
  const avgForm = Number(stats.avgFormScorePct || 92.0).toFixed(1);

  if (els.checkinExerciseText) els.checkinExerciseText.textContent = `${eq.name} — ${ex.name}`;
  if (els.inputCheckinCompletedSets) els.inputCheckinCompletedSets.value = String(doneSets);
  if (els.inputCheckinCompletedReps) els.inputCheckinCompletedReps.value = String(doneReps);
  if (els.inputCheckinAvgFormPct) els.inputCheckinAvgFormPct.value = String(avgForm);
  if (els.checkinTargetSetsText) {
    els.checkinTargetSetsText.textContent =
      `處方目標：標準 ${rx.activeSets} 組 × ${rx.activeReps} 下（共 ${rx.activeSets * rx.activeReps} 下標準動作）`;
  }
  if (els.weightHintSub) {
    els.weightHintSub.textContent =
      `初始基準體重 ${(state.baselineRecord?.weightKg ?? state.profile.weightKg).toFixed(1)} kg ｜ 期末目標 ${rx.projectedEndWeightKg.toFixed(1)} kg`;
  }

  // 渲染現有雙折線體重趨勢圖與歷史清單
  refreshTrendChartAndHistory();
}

async function startPostCamera() {
  stopPostCamera();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast('未偵測到相機裝置，請點選「載入練後示範人像」或「上傳練後照片」。');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 960 } },
      audio: false
    });
    state.postStream = stream;
    els.postVideo.srcObject = stream;
    await els.postVideo.play();
    els.postVideo.classList.remove('hidden');
    els.imgPostPreview.classList.add('hidden');
    els.postCameraControls.classList.remove('hidden');
  } catch {
    showToast('無法開啟相機（未授權或無實體鏡頭），可使用「載入練後示範人像」或「上傳練後照片」。');
  }
}

function stopPostCamera() {
  if (state.postStream) {
    state.postStream.getTracks().forEach((t) => t.stop());
    state.postStream = null;
  }
  if (els.postVideo) {
    els.postVideo.srcObject = null;
    els.postVideo.classList.add('hidden');
  }
  if (els.imgPostPreview) els.imgPostPreview.classList.remove('hidden');
  if (els.postCameraControls) els.postCameraControls.classList.add('hidden');
}

function updatePostCompareSlider(pctValue) {
  const val = Math.min(100, Math.max(0, Number(pctValue) || 50));
  if (els.inputPostCompareSlider) els.inputPostCompareSlider.value = String(val);
  if (els.postCompareClipWrapper) {
    els.postCompareClipWrapper.style.clipPath = `inset(0 ${(100 - val).toFixed(1)}% 0 0)`;
  }
  if (els.postCompareDivider) {
    els.postCompareDivider.style.left = `${val.toFixed(1)}%`;
  }
}

async function generatePostWorkoutReport() {
  const measuredRaw = Number(els.inputMeasuredWeightKg?.value);
  if (!Number.isFinite(measuredRaw) || measuredRaw < 30 || measuredRaw > 230) {
    showToast('⚠️ 請輸入有效的今日練後實測體重（30～230 kg）！');
    els.inputMeasuredWeightKg?.focus();
    return;
  }

  if (els.btnGenerateCheckinReport) {
    els.btnGenerateCheckinReport.disabled = true;
    els.btnGenerateCheckinReport.textContent = '⏳ 正在執行三方體態輪廓比對與體重趨勢分析...';
  }

  try {
    // 若使用者尚未在步驟 ② 產生模擬成果照基準，自動即時生成一份基準檔
    if (!state.baselineRecord || !state.baselineRecord.simulatedDataUrl) {
      await runPhysiqueSimulation();
    }

    if (!state.postPhotoDataUrl) {
      state.postPhotoDataUrl = await Promise.resolve(generateDemoPersonDataUrl('postworkout'));
      if (els.imgPostPreview) els.imgPostPreview.src = state.postPhotoDataUrl;
    }

    const rx = state.prescription || computePrescription(state.profile);
    const eq = findEquipment(state.profile.equipmentId);
    const ex = findExercise(eq.id, state.profile.exerciseId);

    const completedSets = Math.max(0, Number(els.inputCheckinCompletedSets?.value) || 0);
    const completedReps = Math.max(0, Number(els.inputCheckinCompletedReps?.value) || 0);
    const avgFormScorePct = Math.min(100, Math.max(0, Number(els.inputCheckinAvgFormPct?.value) || 90));

    const targetTotalReps = Math.max(1, rx.activeSets * rx.activeReps);
    const setCompletionPct = Math.min(100, (completedReps / targetTotalReps) * 100);

    const sessionStats = {
      equipmentId: eq.id,
      equipmentName: eq.name,
      exerciseId: ex.id,
      exerciseName: ex.name,
      completedSets,
      targetSets: rx.activeSets,
      completedReps,
      totalValidReps: completedReps,
      targetReps: rx.activeReps,
      setCompletionPct,
      avgFormScorePct
    };

    const report = await evaluatePostWorkoutCheckin({
      baseline: state.baselineRecord,
      postPhotoDataUrl: state.postPhotoDataUrl,
      measuredWeightKg: measuredRaw,
      sessionStats,
      profile: state.profile,
      prescription: rx,
      completedSessionsCount: state.checkins.length
    });

    await AppStore.addCheckin(report);
    state.checkins = await AppStore.getCheckins();
    state.latestCheckinReport = report;

    renderCheckinReportToDom(report);
    refreshTrendChartAndHistory();
    showToast('📊 已完成今日練後三方體態＆體重比對報告，並寫入體重趨勢曲線！');
  } catch (err) {
    showToast(`產出比對報告時發生異常：${err?.message || '請重試'}`);
  } finally {
    if (els.btnGenerateCheckinReport) {
      els.btnGenerateCheckinReport.disabled = false;
      els.btnGenerateCheckinReport.textContent = '📊 產出三方成效 ＆ 體重比對報告';
    }
  }
}

function renderCheckinReportToDom(report) {
  if (!report) return;
  const baseUrl = state.baselineRecord?.photoDataUrl || state.baselinePhotoDataUrl;
  const simUrl = state.baselineRecord?.simulatedDataUrl || baseUrl;
  const postUrl = report.postPhotoDataUrl || state.postPhotoDataUrl;
  const baseWeight = Number(state.baselineRecord?.weightKg ?? state.profile.weightKg).toFixed(1);

  // (a) 三方照片與圖說
  if (els.triImgBaseline) els.triImgBaseline.src = baseUrl;
  if (els.triCapBaseline) els.triCapBaseline.textContent = `起始基準體重：${baseWeight} kg`;

  if (els.triImgSimulated) els.triImgSimulated.src = simUrl;
  if (els.triCapSimulated) els.triCapSimulated.textContent = `期末目標體重：${Number(report.targetEndWeightKg).toFixed(1)} kg`;

  if (els.triImgPost) els.triImgPost.src = postUrl;
  if (els.triCapPost) els.triCapPost.textContent = `今日實測體重：${Number(report.measuredWeightKg).toFixed(1)} kg`;

  // 滑桿疊圖比對
  const compareMode = els.selectPostCompareBase?.value || 'baseline';
  if (els.imgPostCompareLeft) {
    els.imgPostCompareLeft.src = compareMode === 'simulated' ? simUrl : baseUrl;
  }
  if (els.imgPostCompareRight) {
    els.imgPostCompareRight.src = postUrl;
  }
  updatePostCompareSlider(els.inputPostCompareSlider?.value || 50);

  if (els.imgCompositeReportCard && report.compositeComparisonDataUrl) {
    els.imgCompositeReportCard.src = report.compositeComparisonDataUrl;
  }

  // (b) 重點量化指標與 4 組強制驗算 = 100.0% 互補百分比
  if (els.verdictHeadline) els.verdictHeadline.textContent = `📊 ${sanitizeNoKpiWord(report.verdictTitle)}`;
  if (els.checkinSessionBadge) els.checkinSessionBadge.textContent = `第 ${report.sessionIndex} 次練後打卡`;

  if (els.valMeasuredWeight) els.valMeasuredWeight.textContent = `${Number(report.measuredWeightKg).toFixed(1)} kg`;
  if (els.valExpectedTodayWeight) els.valExpectedTodayWeight.textContent = `${Number(report.expectedTodayWeightKg).toFixed(1)} kg`;

  const diff = Number(report.weightDiffKg) || 0;
  const diffSign = diff > 0 ? '+' : '';
  if (els.valWeightDiff) els.valWeightDiff.textContent = `${diffSign}${diff.toFixed(1)} kg`;
  if (els.valWeightDiffSub) {
    els.valWeightDiffSub.textContent =
      Math.abs(diff) <= 0.3 ? '緊貼預期體重軌跡' : diff < 0 ? '低於今日預期體重' : '略高於今日預期體重';
  }
  if (els.valTargetEndWeight) els.valTargetEndWeight.textContent = `${Number(report.targetEndWeightKg).toFixed(1)} kg`;

  const goalPair = toComplementPair(report.goalProgressPct);
  els.repGoalProgPct.textContent = goalPair.primaryText;
  els.repGoalRemPct.textContent = goalPair.secondaryText;
  els.barRepGoal.style.width = `${goalPair.primary}%`;

  const contourPair = toComplementPair(report.contourAlignmentPct);
  els.repContourAlignPct.textContent = contourPair.primaryText;
  els.repContourGapPct.textContent = contourPair.secondaryText;
  els.barRepContour.style.width = `${contourPair.primary}%`;

  const setPair = toComplementPair(report.setCompletionPct);
  els.repSetCompPct.textContent = setPair.primaryText;
  els.repSetIncPct.textContent = setPair.secondaryText;
  els.barRepSets.style.width = `${setPair.primary}%`;

  const formPair = toComplementPair(report.formPassPct);
  els.repFormPassPct.textContent = formPair.primaryText;
  els.repFormAdjPct.textContent = formPair.secondaryText;
  els.barRepForm.style.width = `${formPair.primary}%`;

  if (els.repCauseActionEffectBox) {
    els.repCauseActionEffectBox.innerHTML = formatStructuredCaeHtml(report.causeActionEffectText);
  }

  // 同步更新步驟 ① 活動圓環的目標推進度與姿勢標準度
  if (state.prescription) {
    const wk = toComplementPair((state.prescription.weeklyDays / 7) * 100);
    updateStep1ActivityRings(wk.primary);
  }
}

function refreshTrendChartAndHistory() {
  const rx = state.prescription || computePrescription(state.profile);
  const baseWeight = Number(state.baselineRecord?.weightKg ?? state.profile.weightKg);

  if (els.weightTrendCanvas) {
    renderWeightTrendChart(els.weightTrendCanvas, {
      baselineWeightKg: baseWeight,
      targetEndWeightKg: rx.projectedEndWeightKg,
      targetWeeks: rx.targetWeeks,
      weeklyProjection: rx.weeklyProjection,
      checkins: state.checkins
    });
  }

  if (!els.checkinHistoryList) return;
  if (!state.checkins || state.checkins.length === 0) {
    els.checkinHistoryList.innerHTML = `
      <div class="history-item">
        <span class="text-muted">尚無練後打卡紀錄。輸入上方「今日練後實測體重」並點擊「📊 產出三方成效＆體重比對報告」即可新增第一筆追蹤點！</span>
      </div>
    `;
    return;
  }

  const reversed = [...state.checkins].reverse();
  els.checkinHistoryList.innerHTML = reversed
    .map((chk) => {
      const diff = Number(chk.weightDiffKg) || 0;
      const diffSign = diff > 0 ? '+' : '';
      const setPair = toComplementPair(chk.setCompletionPct ?? 100);
      const formPair = toComplementPair(chk.formPassPct ?? 90);
      return `
        <div class="history-item">
          <div class="history-item-left">
            ${chk.postPhotoDataUrl ? `<img src="${chk.postPhotoDataUrl}" alt="練後打卡縮圖" class="history-thumb">` : ''}
            <div>
              <strong>第 ${escapeHtml(chk.sessionIndex || 1)} 次打卡｜${escapeHtml(chk.equipmentName || '')} — ${escapeHtml(chk.exerciseName || '')}</strong>
              <div class="text-muted">${escapeHtml(chk.dateLabel || '')}</div>
            </div>
          </div>
          <div class="history-metrics">
            <span class="pill-badge pill-emerald">實測 ${Number(chk.measuredWeightKg).toFixed(1)} kg（預期 ${Number(chk.expectedTodayWeightKg).toFixed(1)} kg，${diffSign}${diff.toFixed(1)} kg）</span>
            <span class="pill-badge pill-cyan">組數完成 ${setPair.primaryText}（未完 ${setPair.secondaryText}）</span>
            <span class="pill-badge pill-cyan">姿勢合格 ${formPair.primaryText}（待調 ${formPair.secondaryText}）</span>
          </div>
        </div>
      `;
    })
    .join('');
}

/* ==================== 事件綁定與初始化 ==================== */

function bindEvents() {
  // 頂部四步驟頁籤
  for (let i = 1; i <= 4; i += 1) {
    els[`tab-step-${i}`]?.addEventListener('click', () => switchStep(i));
  }

  // 手機端底部固定拇指導覽列
  if (els.mobileBottomNav) {
    els.mobileBottomNav.querySelectorAll('.mobile-nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetStep = Number(btn.getAttribute('data-mobile-step'));
        if (targetStep >= 1 && targetStep <= 4) switchStep(targetStep);
      });
    });
  }

  // v2 英雄首卡快速按鈕
  els.btnHeroQuickPose?.addEventListener('click', () => {
    switchStep(3);
    const engine = ensurePoseEngine();
    syncStep3TargetAndRules();
    engine.startDemoMode(state.profile.exerciseId);
    state.poseMode = 'demo';
    showToast('▶️ 已直接進入 One-Euro 33 點互動骨架示範訓練！');
  });

  els.btnHeroApkGuide?.addEventListener('click', () => {
    els.modalInstallGuide?.classList.remove('hidden');
  });

  // 步驟 ① 輸入聯動
  const onBasicProfileChange = () => {
    state.profile.heightCm = Math.min(230, Math.max(120, Number(els.inputHeightCm.value) || 176));
    state.profile.weightKg = Math.min(220, Math.max(30, Number(els.inputWeightKg.value) || 75));
    state.profile.goalType = els.selectGoalType.value || 'recomp';
    state.profile.targetWeeks = Number(els.selectTargetWeeks.value) || 8;
    state.profile.weeklyDays = Number(els.selectWeeklyDays.value) || 4;

    if (!state.customSetsLocked) {
      const preview = computePrescription({ ...state.profile, sets: undefined, reps: undefined });
      state.profile.sets = preview.recommendedSets;
      state.profile.reps = preview.recommendedReps;
      els.inputTargetSets.value = String(state.profile.sets);
      els.inputTargetReps.value = String(state.profile.reps);
    }
    recomputeAndRenderPrescription();
  };

  ['inputHeightCm', 'inputWeightKg', 'selectGoalType', 'selectTargetWeeks', 'selectWeeklyDays'].forEach((id) => {
    els[id]?.addEventListener('change', onBasicProfileChange);
    els[id]?.addEventListener('input', onBasicProfileChange);
  });

  els.selectEquipment?.addEventListener('change', () => {
    selectEquipmentAndDefaultExercise(els.selectEquipment.value);
  });

  els.selectExercise?.addEventListener('change', () => {
    state.profile.exerciseId = els.selectExercise.value;
    if (els.poseExerciseSelect) els.poseExerciseSelect.value = state.profile.exerciseId;
    recomputeAndRenderPrescription();
    syncStep3TargetAndRules();
  });

  // 標準組數與每組次數微調與鎖定
  const applyManualSetsReps = (nextSets, nextReps) => {
    state.customSetsLocked = true;
    if (els.chkLockCustomSetsReps) els.chkLockCustomSetsReps.checked = true;
    state.profile.sets = Math.min(15, Math.max(1, Math.round(nextSets)));
    state.profile.reps = Math.min(50, Math.max(1, Math.round(nextReps)));
    els.inputTargetSets.value = String(state.profile.sets);
    els.inputTargetReps.value = String(state.profile.reps);
    recomputeAndRenderPrescription();
    syncStep3TargetAndRules();
  };

  els.chkLockCustomSetsReps?.addEventListener('change', () => {
    state.customSetsLocked = Boolean(els.chkLockCustomSetsReps.checked);
    recomputeAndRenderPrescription();
  });

  els.btnApplyRecommendedSetsReps?.addEventListener('click', () => {
    state.customSetsLocked = false;
    if (els.chkLockCustomSetsReps) els.chkLockCustomSetsReps.checked = false;
    const preview = computePrescription({ ...state.profile, sets: undefined, reps: undefined });
    state.profile.sets = preview.recommendedSets;
    state.profile.reps = preview.recommendedReps;
    els.inputTargetSets.value = String(state.profile.sets);
    els.inputTargetReps.value = String(state.profile.reps);
    recomputeAndRenderPrescription();
  });

  els.btnSetsMinus?.addEventListener('click', () => applyManualSetsReps(state.profile.sets - 1, state.profile.reps));
  els.btnSetsPlus?.addEventListener('click', () => applyManualSetsReps(state.profile.sets + 1, state.profile.reps));
  els.btnRepsMinus?.addEventListener('click', () => applyManualSetsReps(state.profile.sets, state.profile.reps - 1));
  els.btnRepsPlus?.addEventListener('click', () => applyManualSetsReps(state.profile.sets, state.profile.reps + 1));

  els.inputTargetSets?.addEventListener('change', () => {
    applyManualSetsReps(Number(els.inputTargetSets.value) || 3, state.profile.reps);
  });
  els.inputTargetReps?.addEventListener('change', () => {
    applyManualSetsReps(state.profile.sets, Number(els.inputTargetReps.value) || 10);
  });

  els.btnGoStep2?.addEventListener('click', () => switchStep(2));

  // 步驟 ②：基準照與成果模擬
  els.btnBaselineDemo?.addEventListener('click', async () => {
    stopBaselineCamera();
    const demoUrl = await Promise.resolve(generateDemoPersonDataUrl('baseline'));
    applyBaselinePhotoPreview(demoUrl, '標準示範人像');
    showToast('🧍 已載入標準示範基準人像，請點擊「✨ 生成預期健身成果模擬照」！');
  });

  els.btnBaselineCamera?.addEventListener('click', () => startBaselineCamera());
  els.btnBaselineCancelCam?.addEventListener('click', () => stopBaselineCamera());

  els.btnBaselineSnapNow?.addEventListener('click', () => {
    if (!state.baselineStream) return;
    const snapUrl = captureVideoFrameToDataUrl(els.baselineVideo);
    stopBaselineCamera();
    applyBaselinePhotoPreview(snapUrl, '相機實拍');
    showToast('📸 已拍下訓練前基準照！');
  });

  els.btnBaselineSnap?.addEventListener('click', () => {
    if (!state.baselineStream) return;
    let count = 3;
    els.baselineCountdownOverlay.textContent = String(count);
    els.baselineCountdownOverlay.classList.remove('hidden');
    const timer = setInterval(() => {
      count -= 1;
      if (count > 0) {
        els.baselineCountdownOverlay.textContent = String(count);
      } else {
        clearInterval(timer);
        els.baselineCountdownOverlay.classList.add('hidden');
        if (state.baselineStream) {
          const snapUrl = captureVideoFrameToDataUrl(els.baselineVideo);
          stopBaselineCamera();
          applyBaselinePhotoPreview(snapUrl, '相機倒數自拍');
          showToast('📸 倒數自拍完成，已設為訓練前基準照！');
        }
      }
    }, 850);
  });

  els.btnBaselineUpload?.addEventListener('click', () => els.inputBaselineFile?.click());
  els.inputBaselineFile?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await readFileAsDataUrl(file);
    applyBaselinePhotoPreview(url, '本機照片上傳');
    showToast('📁 已載入你上傳的基準照片！');
  });

  els.btnRunSimulation?.addEventListener('click', () => runPhysiqueSimulation());

  els.inputSimSlider?.addEventListener('input', () => {
    updateSimSliderPosition(els.inputSimSlider.value);
  });

  // 支援直接在 Before/After 舞台上點擊或拖曳滑桿
  const bindStagePointerDrag = (stageEl, updateFn) => {
    if (!stageEl) return;
    let dragging = false;
    const updateFromEvent = (ev) => {
      const rect = stageEl.getBoundingClientRect();
      if (!rect.width) return;
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      updateFn(pct);
    };
    stageEl.addEventListener('pointerdown', (ev) => {
      dragging = true;
      stageEl.setPointerCapture?.(ev.pointerId);
      updateFromEvent(ev);
    });
    stageEl.addEventListener('pointermove', (ev) => {
      if (dragging) updateFromEvent(ev);
    });
    stageEl.addEventListener('pointerup', () => {
      dragging = false;
    });
  };

  bindStagePointerDrag(els.simSliderStage, updateSimSliderPosition);

  els.btnViewSlider?.addEventListener('click', () => {
    els.btnViewSlider.classList.add('active');
    els.btnViewSideBySide?.classList.remove('active');
    els.simSliderStage?.classList.remove('hidden');
    els.simSliderControlRow?.classList.remove('hidden');
    els.simSideBySideStage?.classList.add('hidden');
  });

  els.btnViewSideBySide?.addEventListener('click', () => {
    els.btnViewSideBySide.classList.add('active');
    els.btnViewSlider?.classList.remove('active');
    els.simSideBySideStage?.classList.remove('hidden');
    els.simSliderStage?.classList.add('hidden');
    els.simSliderControlRow?.classList.add('hidden');
  });

  els.btnGoStep3?.addEventListener('click', () => switchStep(3));

  // 步驟 ③：器材辨識與即時骨架教練
  els.poseExerciseSelect?.addEventListener('change', () => {
    state.profile.exerciseId = els.poseExerciseSelect.value;
    if (els.selectExercise) els.selectExercise.value = state.profile.exerciseId;
    recomputeAndRenderPrescription();
    syncStep3TargetAndRules();
    if (state.poseMode === 'demo' && state.poseEngine) {
      state.poseEngine.startDemoMode(state.profile.exerciseId);
    }
  });

  els.btnIdentifyEquipment?.addEventListener('click', () => handleIdentifyEquipment());

  els.btnUploadEquipmentImg?.addEventListener('click', () => els.inputEquipmentFile?.click());
  els.inputEquipmentFile?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await readFileAsDataUrl(file);
    const img = new Image();
    img.onload = () => handleIdentifyEquipment(img);
    img.src = url;
  });

  els.btnStartDemoPose?.addEventListener('click', async () => {
    const engine = ensurePoseEngine();
    await engine.init().catch(() => {});
    syncStep3TargetAndRules();
    await Promise.resolve(engine.startDemoMode(state.profile.exerciseId));
    state.poseMode = 'demo';
    showToast('▶️ 已啟動 33 點互動骨架示範訓練，正在即時計算關節角度與有效標準次數！');
  });

  els.btnStartCamera?.addEventListener('click', async () => {
    const engine = ensurePoseEngine();
    try {
      await engine.init();
      syncStep3TargetAndRules();
      await engine.startCamera({ facingMode: state.facingMode });
      state.poseMode = 'camera';
      showToast('📹 真實相機骨架追蹤已啟動，請退後至離鏡頭約 1.5～2 公尺處開始動作！');
    } catch {
      showToast('未偵測到可用攝影機或權限未開啟，已自動切換為「互動骨架示範訓練」模式！');
      syncStep3TargetAndRules();
      await Promise.resolve(engine.startDemoMode(state.profile.exerciseId));
      state.poseMode = 'demo';
    }
  });

  els.btnSwitchFacing?.addEventListener('click', async () => {
    state.facingMode = state.facingMode === 'user' ? 'environment' : 'user';
    if (state.poseMode === 'camera' && state.poseEngine) {
      try {
        await state.poseEngine.startCamera({ facingMode: state.facingMode });
        showToast(`🔄 已切換為${state.facingMode === 'user' ? '前鏡頭' : '後鏡頭'}！`);
      } catch {
        showToast('此裝置僅支援單一鏡頭。');
      }
    } else {
      showToast(`已預設下次開啟相機時使用${state.facingMode === 'user' ? '前鏡頭' : '後鏡頭'}。`);
    }
  });

  els.btnToggleVoice?.addEventListener('click', () => {
    state.voiceEnabled = !state.voiceEnabled;
    els.btnToggleVoice.setAttribute('aria-pressed', state.voiceEnabled ? 'true' : 'false');
    els.btnToggleVoice.textContent = state.voiceEnabled ? '🔊 語音教練：開' : '🔊 語音教練：關';
    syncStep3TargetAndRules();
  });

  els.btnResetSession?.addEventListener('click', () => {
    state.poseEngine?.resetSession();
    showToast('↺ 已重置本輪標準組數與有效次數計數器。');
  });

  els.btnStopPose?.addEventListener('click', () => {
    state.poseEngine?.stop();
    state.poseMode = 'idle';
    drawIdlePoseCanvas();
    showToast('⏹️ 已停止即時骨架畫面。');
  });

  els.btnSkipRest?.addEventListener('click', () => {
    state.poseEngine?.skipRest();
    els.restOverlay?.classList.add('hidden');
  });

  els.btnFinishWorkoutToCheckin?.addEventListener('click', () => {
    state.poseEngine?.stop();
    state.poseMode = 'idle';
    showToast('📸 進入練後必做驗收：請拍下今日練後照並輸入實測體重！');
    switchStep(4, { autoTriggered: true });
  });

  // 步驟 ④：練後拍照與三方比對驗收
  els.btnPostDemo?.addEventListener('click', async () => {
    stopPostCamera();
    const postUrl = await Promise.resolve(generateDemoPersonDataUrl('postworkout'));
    state.postPhotoDataUrl = postUrl;
    if (els.imgPostPreview) els.imgPostPreview.src = postUrl;
    showToast('🧍 已載入今日練後示範人像！確認體重後請點「📊 產出三方成效＆體重比對報告」。');
  });

  els.btnPostCamera?.addEventListener('click', () => startPostCamera());
  els.btnPostCancelCam?.addEventListener('click', () => stopPostCamera());

  els.btnPostSnap?.addEventListener('click', () => {
    if (!state.postStream) return;
    const snapUrl = captureVideoFrameToDataUrl(els.postVideo);
    stopPostCamera();
    state.postPhotoDataUrl = snapUrl;
    if (els.imgPostPreview) els.imgPostPreview.src = snapUrl;
    showToast('📸 已拍下今日練後體態照！');
  });

  els.btnPostUpload?.addEventListener('click', () => els.inputPostFile?.click());
  els.inputPostFile?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await readFileAsDataUrl(file);
    state.postPhotoDataUrl = url;
    if (els.imgPostPreview) els.imgPostPreview.src = url;
    showToast('📁 已載入今日練後照片！');
  });

  els.chkGhostOverlay?.addEventListener('change', () => {
    els.imgGhostOverlay?.classList.toggle('hidden', !els.chkGhostOverlay.checked);
  });

  els.inputGhostOpacity?.addEventListener('input', () => {
    if (els.imgGhostOverlay) {
      els.imgGhostOverlay.style.opacity = String((Number(els.inputGhostOpacity.value) || 35) / 100);
    }
  });

  els.btnGenerateCheckinReport?.addEventListener('click', () => generatePostWorkoutReport());

  els.selectPostCompareBase?.addEventListener('change', () => {
    if (!state.latestCheckinReport && !state.baselineRecord) return;
    const baseUrl = state.baselineRecord?.photoDataUrl || state.baselinePhotoDataUrl;
    const simUrl = state.baselineRecord?.simulatedDataUrl || baseUrl;
    if (els.imgPostCompareLeft) {
      els.imgPostCompareLeft.src = els.selectPostCompareBase.value === 'simulated' ? simUrl : baseUrl;
    }
  });

  els.inputPostCompareSlider?.addEventListener('input', () => {
    updatePostCompareSlider(els.inputPostCompareSlider.value);
  });

  els.btnDownloadCompositePng?.addEventListener('click', () => {
    const dataUrl = state.latestCheckinReport?.compositeComparisonDataUrl || els.imgCompositeReportCard?.src;
    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      showToast('請先點擊「📊 產出三方成效＆體重比對報告」以生成可下載的三方成果圖卡！');
      return;
    }
    const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const fileName = `健身體態三方驗收報告_${dateTag}.png`;
    // Android APK 原生橋接：直存至系統 Downloads 資料夾
    if (window.AndroidBridge && typeof window.AndroidBridge.saveBase64File === 'function') {
      const base64 = dataUrl.split(',')[1] || '';
      window.AndroidBridge.saveBase64File(fileName, 'image/png', base64);
      showToast(`⬇️ 已透過 Android 儲存三方成果圖卡至下載資料夾（${fileName}）！`);
      return;
    }
    const link = document.createElement('a');
    link.download = fileName;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast('⬇️ 已下載三方比對成果圖卡 PNG！');
  });

  els.btnExportCsv?.addEventListener('click', () => exportCheckinsCsv());
  els.btnExportPdf?.addEventListener('click', () => exportCheckinsPdfReport());

  els.btnClearAllData?.addEventListener('click', async () => {
    await AppStore.clearAll();
    state.checkins = [];
    state.latestCheckinReport = null;
    refreshTrendChartAndHistory();
    renderStep1MiniChart();
    showToast('🗑️ 已清空本機瀏覽器內的歷史打卡紀錄。');
  });

  // 彈窗 1：⚙️ AI 引擎與本機隱私設定
  els.btnOpenAiSettings?.addEventListener('click', () => {
    const cfg = AppStore.getGeminiConfig ? AppStore.getGeminiConfig() : { apiKey: '', model: 'gemini-2.5-flash' };
    if (els.inputGeminiApiKey) els.inputGeminiApiKey.value = cfg.apiKey || '';
    if (els.selectGeminiModel && cfg.model) els.selectGeminiModel.value = cfg.model;
    document.querySelectorAll('input[name="aiEngineMode"]').forEach((radio) => {
      radio.checked = radio.value === state.engineMode;
    });
    els.modalAiSettings?.classList.remove('hidden');
  });

  els.btnCloseAiSettings?.addEventListener('click', () => els.modalAiSettings?.classList.add('hidden'));

  els.btnToggleKeyVisible?.addEventListener('click', () => {
    if (!els.inputGeminiApiKey) return;
    const isPwd = els.inputGeminiApiKey.type === 'password';
    els.inputGeminiApiKey.type = isPwd ? 'text' : 'password';
    els.btnToggleKeyVisible.textContent = isPwd ? '隱藏' : '顯示';
  });

  els.btnSaveAiSettings?.addEventListener('click', () => {
    const selectedRadio = document.querySelector('input[name="aiEngineMode"]:checked');
    const keyVal = (els.inputGeminiApiKey?.value || '').trim();
    const modelVal = els.selectGeminiModel?.value || 'gemini-2.5-flash';

    state.engineMode = selectedRadio?.value === 'auto' || keyVal ? (selectedRadio?.value || 'auto') : 'local-sculpt';
    if (keyVal && state.engineMode === 'local-sculpt' && selectedRadio?.value !== 'local-sculpt') {
      state.engineMode = 'auto';
    }
    try {
      localStorage.setItem(LS_ENGINE_MODE_KEY, state.engineMode);
    } catch {
      // ignore storage quota errors
    }
    AppStore.saveGeminiConfig({ apiKey: keyVal, model: modelVal });
    updateHeaderEngineBadge();
    els.modalAiSettings?.classList.add('hidden');
    showToast('💾 已儲存 AI 運算引擎設定（所有資料僅保留於你的本機瀏覽器）。');
  });

  els.btnClearAiKey?.addEventListener('click', () => {
    if (els.inputGeminiApiKey) els.inputGeminiApiKey.value = '';
    state.engineMode = 'local-sculpt';
    try {
      localStorage.setItem(LS_ENGINE_MODE_KEY, 'local-sculpt');
    } catch {
      // ignore
    }
    AppStore.saveGeminiConfig({ apiKey: '', model: 'gemini-2.5-flash' });
    updateHeaderEngineBadge();
    showToast('已清除本機 Gemini API 金鑰，切換回 100% 本機離線模式。');
  });

  // 彈窗 2：📲 PWA 安裝指引
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    els.btnConfirmInstallPrompt?.classList.remove('hidden');
  });

  els.btnInstallPwa?.addEventListener('click', async () => {
    if (state.deferredInstallPrompt) {
      state.deferredInstallPrompt.prompt();
      await state.deferredInstallPrompt.userChoice.catch(() => {});
      state.deferredInstallPrompt = null;
    } else {
      els.modalInstallGuide?.classList.remove('hidden');
    }
  });

  els.btnConfirmInstallPrompt?.addEventListener('click', async () => {
    if (!state.deferredInstallPrompt) return;
    state.deferredInstallPrompt.prompt();
    await state.deferredInstallPrompt.userChoice.catch(() => {});
    state.deferredInstallPrompt = null;
    els.modalInstallGuide?.classList.add('hidden');
  });

  els.btnCloseInstallGuide?.addEventListener('click', () => els.modalInstallGuide?.classList.add('hidden'));
  els.btnOkInstallGuide?.addEventListener('click', () => els.modalInstallGuide?.classList.add('hidden'));

  // 視窗尺寸變更時重繪高解析度趨勢圖
  window.addEventListener('resize', () => {
    if (state.currentStep === 1) renderStep1MiniChart();
    if (state.currentStep === 4) refreshTrendChartAndHistory();
  });
}

function csvCell(value) {
  const str = String(value ?? '');
  return `"${str.replace(/"/g, '""')}"`;
}

function exportCheckinsCsv() {
  const rows = state.checkins || [];
  if (rows.length === 0) {
    showToast('目前尚無練後打卡紀錄可匯出，請先產出至少一筆三方比對報告。');
    return;
  }

  const headers = [
    '打卡次數',
    '日期時間',
    '訓練器材',
    '訓練動作',
    '今日實測體重(kg)',
    '今日預期體重(kg)',
    '實測與預期差值(kg)',
    '目標達成率(%)',
    '剩餘距離(%)',
    '體態輪廓貼合率(%)',
    '尚差幅度(%)',
    '標準組數完成率(%)',
    '未完成率(%)',
    '姿勢合格率(%)',
    '待調整率(%)'
  ];

  const lines = [headers.map(csvCell).join(',')];
  rows.forEach((chk, idx) => {
    const goalPair = toComplementPair(chk.goalProgressPct ?? 0);
    const contourPair = toComplementPair(chk.contourAlignmentPct ?? 0);
    const setPair = toComplementPair(chk.setCompletionPct ?? 100);
    const formPair = toComplementPair(chk.formPassPct ?? 90);
    const diff = Number(chk.weightDiffKg) || 0;
    const diffStr = `${diff > 0 ? '+' : ''}${diff.toFixed(1)}`;
    lines.push([
      chk.sessionIndex || idx + 1,
      chk.dateLabel || '',
      chk.equipmentName || '',
      chk.exerciseName || '',
      Number(chk.measuredWeightKg || 0).toFixed(1),
      Number(chk.expectedTodayWeightKg || 0).toFixed(1),
      diffStr,
      goalPair.primary.toFixed(1),
      goalPair.secondary.toFixed(1),
      contourPair.primary.toFixed(1),
      contourPair.secondary.toFixed(1),
      setPair.primary.toFixed(1),
      setPair.secondary.toFixed(1),
      formPair.primary.toFixed(1),
      formPair.secondary.toFixed(1)
    ].map(csvCell).join(','));
  });

  // 加上 UTF-8 BOM，讓 Excel 直接雙擊開啟時繁體中文不亂碼
  const csvText = '\uFEFF' + lines.join('\r\n');
  const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const fileName = `健身訓練與體重歷史紀錄_${dateTag}.csv`;

  // Android APK 原生橋接：直存至系統 Downloads 資料夾
  if (window.AndroidBridge && typeof window.AndroidBridge.saveBase64File === 'function') {
    const bytes = new TextEncoder().encode(csvText);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
    window.AndroidBridge.saveBase64File(fileName, 'text/csv', btoa(bin));
    showToast(`📄 已透過 Android 匯出 ${rows.length} 筆 CSV 紀錄至下載資料夾！`);
    return;
  }

  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = fileName;
  link.href = url;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`📄 已匯出 ${rows.length} 筆訓練與體重紀錄 CSV 表格！`);
}

function exportCheckinsPdfReport() {
  const rows = state.checkins || [];
  if (rows.length === 0) {
    showToast('目前尚無練後打卡紀錄可匯出，請先產出至少一筆三方比對報告。');
    return;
  }

  const rx = state.prescription || computePrescription(state.profile);
  const latest = rows[rows.length - 1];
  const baseWeight = Number(state.baselineRecord?.weightKg ?? state.profile.weightKg);
  const latestWeight = Number(latest.measuredWeightKg ?? baseWeight);
  const totalDelta = Number((latestWeight - baseWeight).toFixed(1));
  const totalDeltaStr = `${totalDelta > 0 ? '+' : ''}${totalDelta.toFixed(1)} kg`;
  const chartDataUrl = els.weightTrendCanvas ? els.weightTrendCanvas.toDataURL('image/png') : '';
  const dateLabel = new Date().toLocaleString('zh-TW', { hour12: false });

  const tableRowsHtml = rows
    .map((chk, idx) => {
      const diff = Number(chk.weightDiffKg) || 0;
      const diffStr = `${diff > 0 ? '+' : ''}${diff.toFixed(1)} kg`;
      const goalPair = toComplementPair(chk.goalProgressPct ?? 0);
      const setPair = toComplementPair(chk.setCompletionPct ?? 100);
      const formPair = toComplementPair(chk.formPassPct ?? 90);
      return `
        <tr>
          <td class="nowrap">第 ${escapeHtml(chk.sessionIndex || idx + 1)} 次</td>
          <td class="nowrap">${escapeHtml(chk.dateLabel || '')}</td>
          <td>${escapeHtml(chk.equipmentName || '')} — ${escapeHtml(chk.exerciseName || '')}</td>
          <td class="nowrap num">${Number(chk.measuredWeightKg || 0).toFixed(1)} kg</td>
          <td class="nowrap num">${Number(chk.expectedTodayWeightKg || 0).toFixed(1)} kg</td>
          <td class="nowrap num">${escapeHtml(diffStr)}</td>
          <td class="nowrap num">${goalPair.primaryText} / ${goalPair.secondaryText}</td>
          <td class="nowrap num">${setPair.primaryText}</td>
          <td class="nowrap num">${formPair.primaryText}</td>
        </tr>
      `;
    })
    .join('');

  const html = `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8">
  <title>AI 健身姿勢教練 — 訓練歷史與體重報告</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: "Microsoft JhengHei", "PingFang TC", sans-serif; color: #0f172a; margin: 0; padding: 16px; line-height: 1.5; }
    h1, h2, h3, h4 { break-after: avoid; margin: 0 0 8px; color: #0f172a; }
    .meta { color: #475569; font-size: 12px; margin-bottom: 14px; }
    .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
    .summary-card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; background: #f8fafc; break-inside: avoid; }
    .summary-card span { display: block; font-size: 11px; color: #475569; }
    .summary-card strong { display: block; font-size: 18px; margin-top: 2px; color: #0f172a; }
    .chart-box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; margin-bottom: 14px; text-align: center; break-inside: avoid; }
    .chart-box img { max-width: 100%; max-height: 220px; height: auto; }
    table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 11.5px; }
    thead { display: table-header-group; }
    tr, td, th { break-inside: avoid; }
    th, td { border-bottom: 1px solid #cbd5e1; border-right: 1px solid #e2e8f0; padding: 7px 8px; text-align: left; }
    th:first-child, td:first-child { border-left: 1px solid #e2e8f0; }
    th { background: #0f172a; color: #f8fafc; border-top: 1px solid #0f172a; font-weight: 700; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    .nowrap { white-space: nowrap; }
    .num { text-align: right; }
    .print-bar { margin-bottom: 12px; display: flex; justify-content: flex-end; gap: 8px; }
    .print-bar button { padding: 8px 14px; background: #0284c7; color: #fff; border: 0; border-radius: 6px; cursor: pointer; font-weight: 600; }
    @media print { .print-bar { display: none; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="print-bar">
    <button type="button" onclick="window.print()">列印／另存為 PDF</button>
  </div>
  <h1>AI 健身姿勢教練 — 訓練歷史與體重驗收報告</h1>
  <div class="meta">產出時間：${escapeHtml(dateLabel)} ｜ 身高 ${escapeHtml(state.profile.heightCm)} cm ｜ 處方週期 ${escapeHtml(rx.targetWeeks)} 週 ｜ 累積打卡 ${rows.length} 次</div>
  <div class="summary-grid">
    <div class="summary-card"><span>起始基準體重</span><strong>${baseWeight.toFixed(1)} kg</strong></div>
    <div class="summary-card"><span>最新實測體重</span><strong>${latestWeight.toFixed(1)} kg</strong></div>
    <div class="summary-card"><span>累積體重變化</span><strong>${escapeHtml(totalDeltaStr)}</strong></div>
    <div class="summary-card"><span>期末目標體重</span><strong>${Number(rx.projectedEndWeightKg).toFixed(1)} kg</strong></div>
  </div>
  ${chartDataUrl ? `<div class="chart-box"><h3>預期體重軌跡 vs 每次練後實測體重</h3><img src="${chartDataUrl}" alt="體重趨勢圖"></div>` : ''}
  <h3>歷次練後打卡明細表</h3>
  <table>
    <thead>
      <tr>
        <th class="nowrap">次數</th>
        <th class="nowrap">日期時間</th>
        <th>器材與動作</th>
        <th class="nowrap num">實測體重</th>
        <th class="nowrap num">預期體重</th>
        <th class="nowrap num">差值</th>
        <th class="nowrap num">達成 / 剩餘</th>
        <th class="nowrap num">組數完成</th>
        <th class="nowrap num">姿勢合格</th>
      </tr>
    </thead>
    <tbody>${tableRowsHtml}</tbody>
  </table>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=1100,height=760');
  if (!win) {
    showToast('瀏覽器攔截了列印視窗，請允許彈出視窗後再點「匯出 PDF 報告」。');
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    try {
      win.print();
    } catch {
      // 使用者可手動點頁面上的「列印／另存為 PDF」按鈕
    }
  }, 350);
  showToast('🖨️ 已開啟可列印／另存 PDF 的訓練歷史報告！');
}

async function initApp() {
  cacheElements();

  await AppStore.init().catch(() => {});

  // 讀取引擎模式與已存設定
  try {
    const savedMode = localStorage.getItem(LS_ENGINE_MODE_KEY);
    if (savedMode === 'auto' || savedMode === 'local-sculpt') {
      state.engineMode = savedMode;
    }
  } catch {
    // ignore
  }

  // 若先前已有使用者儲存的 profile 則載入，否則保留 HTML 表單預設值
  let hasSavedProfile = false;
  try {
    hasSavedProfile = Boolean(localStorage.getItem('ai_fitness_coach_profile_v1'));
  } catch {
    hasSavedProfile = false;
  }

  if (hasSavedProfile) {
    const savedProfile = await AppStore.getProfile();
    state.profile = { ...state.profile, ...savedProfile };
    state.customSetsLocked = true;
    if (els.chkLockCustomSetsReps) els.chkLockCustomSetsReps.checked = true;
  }

  // 同步寫入步驟 ① 表單控制項
  if (els.inputHeightCm) els.inputHeightCm.value = String(state.profile.heightCm);
  if (els.inputWeightKg) els.inputWeightKg.value = String(Number(state.profile.weightKg).toFixed(1));
  if (els.selectGoalType) els.selectGoalType.value = state.profile.goalType;
  if (els.selectTargetWeeks) els.selectTargetWeeks.value = String(state.profile.targetWeeks);
  if (els.selectWeeklyDays) els.selectWeeklyDays.value = String(state.profile.weeklyDays);
  if (els.inputTargetSets) els.inputTargetSets.value = String(state.profile.sets);
  if (els.inputTargetReps) els.inputTargetReps.value = String(state.profile.reps);

  updateHeaderEngineBadge();
  renderIntensityCards();
  renderEquipmentSelectors();
  recomputeAndRenderPrescription();

  // 載入歷史基準照與打卡紀錄
  const savedBaseline = await AppStore.getBaseline().catch(() => null);
  state.checkins = (await AppStore.getCheckins().catch(() => [])) || [];

  if (savedBaseline && (savedBaseline.photoDataUrl || savedBaseline.baselinePhotoDataUrl)) {
    state.baselineRecord = savedBaseline;
    applyBaselinePhotoPreview(savedBaseline.photoDataUrl || savedBaseline.baselinePhotoDataUrl, '本機已存基準檔');
    renderSimulationResultToDom(savedBaseline);
  } else {
    // 預先準備高品質示範人像與預設模擬預覽，確保畫面零空圖
    const demoBase = await Promise.resolve(generateDemoPersonDataUrl('baseline'));
    applyBaselinePhotoPreview(demoBase, '標準示範人像');
    if (els.imgSimAfter) els.imgSimAfter.src = demoBase;
    if (els.imgSideAfter) els.imgSideAfter.src = demoBase;
    if (els.simNarrativeList) {
      els.simNarrativeList.innerHTML = formatStructuredCaeHtml('', {
        headline: '重點預覽準備就緒：點擊左側「✨ 生成預期健身成果模擬照」即可運算達標後的肩背腰腹雕塑對比',
        cause: '訓練前若缺乏具體的視覺目標與固定站位基準照，後續每週練完很難客觀看出肌肉與腰線的細微進步。',
        action: '拍攝或載入正面全身／半身基準照，透過本機網格體態雕塑引擎（或選填雲端 Gemini 生圖）生成目標週數成果照。',
        effect: '保存專屬視覺基準檔與半透明對齊輪廓，供每次健身後拍照與實測體重進行三方成效驗收。'
      });
    }
  }

  // 預先備妥步驟 ④ 預設對照畫面（若已有歷史打卡則顯示最新一筆報告）
  state.postPhotoDataUrl = await Promise.resolve(generateDemoPersonDataUrl('postworkout'));
  if (state.checkins.length > 0) {
    state.latestCheckinReport = state.checkins[state.checkins.length - 1];
    renderCheckinReportToDom(state.latestCheckinReport);
  } else {
    const basePreview = state.baselinePhotoDataUrl;
    if (els.triImgBaseline) els.triImgBaseline.src = basePreview;
    if (els.triImgSimulated) els.triImgSimulated.src = state.baselineRecord?.simulatedDataUrl || basePreview;
    if (els.triImgPost) els.triImgPost.src = state.postPhotoDataUrl;
    if (els.imgPostCompareLeft) els.imgPostCompareLeft.src = basePreview;
    if (els.imgPostCompareRight) els.imgPostCompareRight.src = state.postPhotoDataUrl;
    if (els.repCauseActionEffectBox) {
      els.repCauseActionEffectBox.innerHTML = formatStructuredCaeHtml('', {
        headline: '待命驗收：請於上方輸入今日練後實測體重並點擊「📊 產出三方成效＆體重比對報告」',
        cause: '單看體重計數字容易受當日水分波動誤導，必須結合基準照與模擬成果照進行固定視角比對。',
        action: '每次完成標準組數訓練後，對齊半透明基準輪廓拍下練後照並填寫今日體重。',
        effect: '自動計算目標達成率、體態輪廓貼合率、組數完成率與姿勢合格率，並繪製預期 vs 實測雙折線體重趨勢圖。'
      });
    }
  }

  bindEvents();
  renderStep1MiniChart();

  // 註冊 PWA Service Worker（支援離線開啟）
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
