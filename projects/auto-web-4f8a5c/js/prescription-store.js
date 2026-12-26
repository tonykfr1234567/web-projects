/**
 * 身高體重強度處方與標準組數控制儲存庫
 * - 提供 4 級明確訓練強度規範（INTENSITY_LEVELS）
 * - 依據身高、體重、目標與器材精算標準組數、建議負重與逐週增肌減脂體重軌跡（computePrescription）
 * - 封裝瀏覽器端 IndexedDB（照片與打卡紀錄）與 localStorage（個人處方與選填雲端模型設定）（AppStore）
 */

export const INTENSITY_LEVELS = [
  {
    id: 'light',
    label: '輕度入門',
    rpeRange: '5–6',
    oneRmPct: 60,
    restSeconds: 45,
    defaultSets: 3,
    defaultReps: 12,
    tempo: '2-0-2-0',
    kcalPerSetFactor: 0.11,
    weeklyFatDeltaKg: -0.22,
    weeklyMuscleDeltaKg: 0.08,
    description:
      '適合初學或恢復期：自覺運動強度（Rating of Perceived Exertion，RPE，運動時自己感覺有多費力的 1 至 10 分量表）落在 5–6 分，負重約為一次反覆最大肌力（One-Repetition Maximum，1RM，標準姿勢只能舉起 1 次的最大重量）的 60%，重在養成正確發力軌跡。'
  },
  {
    id: 'standard',
    label: '標準增肌塑形',
    rpeRange: '7–8',
    oneRmPct: 72,
    restSeconds: 60,
    defaultSets: 4,
    defaultReps: 10,
    tempo: '3-1-1-0',
    kcalPerSetFactor: 0.145,
    weeklyFatDeltaKg: -0.32,
    weeklyMuscleDeltaKg: 0.14,
    description:
      '適合規律訓練者：每組做完約保留 2 至 3 下餘力（RPE 7–8），兼顧肌肉張力累積與代謝消耗，穩定雕塑全身線條。'
  },
  {
    id: 'high',
    label: '高強度肌肥大燃脂',
    rpeRange: '8–9',
    oneRmPct: 80,
    restSeconds: 75,
    defaultSets: 4,
    defaultReps: 10,
    tempo: '3-1-1-1',
    kcalPerSetFactor: 0.18,
    weeklyFatDeltaKg: -0.45,
    weeklyMuscleDeltaKg: 0.18,
    description:
      '高效率增肌減脂主力處方：每組推至接近力竭前 1 至 2 下（RPE 8–9），以 80% 1RM 高張力刺激肌肥大並拉高運動後熱量消耗。'
  },
  {
    id: 'extreme',
    label: '極限力量突破',
    rpeRange: '9–9.5',
    oneRmPct: 88,
    restSeconds: 120,
    defaultSets: 5,
    defaultReps: 6,
    tempo: '3-1-1-1',
    kcalPerSetFactor: 0.21,
    weeklyFatDeltaKg: -0.36,
    weeklyMuscleDeltaKg: 0.22,
    description:
      '適合進階訓練者突破瓶頸：採用 88% 1RM 大重量低次數配置（RPE 9–9.5），搭配 120 秒組間休息確保每組高爆發神經徵召品質。'
  }
];

const EQUIPMENT_LOAD_FACTORS = {
  dumbbell: {
    baseRatio: 0.15,
    stepKg: 0.5,
    compoundKcalFactor: 0.96,
    exercises: {
      dumbbell_curl: 0.14,
      dumbbell_press: 0.18
    }
  },
  barbell_rack: {
    baseRatio: 0.74,
    stepKg: 2.5,
    compoundKcalFactor: 1.28,
    exercises: {
      barbell_squat: 0.78,
      romanian_deadlift: 0.72
    }
  },
  bench_press: {
    baseRatio: 0.62,
    stepKg: 2.5,
    compoundKcalFactor: 1.15,
    exercises: {
      flat_bench_press: 0.62
    }
  },
  lat_pulldown: {
    baseRatio: 0.56,
    stepKg: 2.5,
    compoundKcalFactor: 1.12,
    exercises: {
      wide_lat_pulldown: 0.56
    }
  },
  seated_row: {
    baseRatio: 0.54,
    stepKg: 2.5,
    compoundKcalFactor: 1.12,
    exercises: {
      seated_cable_row: 0.54
    }
  },
  bodyweight: {
    baseRatio: 0,
    stepKg: 0,
    compoundKcalFactor: 1.08,
    exercises: {
      air_squat: 0,
      push_up: 0
    }
  }
};

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function roundToStep(value, step) {
  if (!step || step <= 0) return 0;
  return Number((Math.round(value / step) * step).toFixed(1));
}

function classifyBmi(bmi) {
  if (bmi < 18.5) return '體重過輕';
  if (bmi < 24.0) return '標準體位';
  if (bmi < 27.0) return '體重過重';
  return '肥胖體位';
}

/**
 * 依據身高、體重、訓練目標、強度與器材動作計算完整訓練處方與逐週體態預測
 */
export function computePrescription(profile = {}) {
  const heightCm = clampNum(profile.heightCm, 120, 230, 172);
  const weightKg = Number(clampNum(profile.weightKg, 30, 250, 70).toFixed(1));
  const goalType = ['recomp', 'fat_loss', 'muscle_gain'].includes(profile.goalType)
    ? profile.goalType
    : 'recomp';

  const intensity =
    INTENSITY_LEVELS.find((lvl) => lvl.id === profile.intensityId) ||
    INTENSITY_LEVELS[1];

  const weeklyDays = Math.round(clampNum(profile.weeklyDays, 1, 7, 3));
  const targetWeeks = Math.round(clampNum(profile.targetWeeks, 1, 52, 8));
  const equipmentId = profile.equipmentId || 'dumbbell';
  const exerciseId = profile.exerciseId || 'dumbbell_curl';

  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
  const bmiCategory = classifyBmi(bmi);

  // 依據訓練目標與強度推導系統建議標準組數與次數
  let recommendedSets = intensity.defaultSets;
  let recommendedReps = intensity.defaultReps;

  if (goalType === 'fat_loss') {
    recommendedReps = Math.min(15, intensity.defaultReps + 2);
  } else if (goalType === 'muscle_gain') {
    recommendedSets = Math.max(4, intensity.defaultSets);
    recommendedReps = Math.max(6, Math.min(12, intensity.defaultReps));
  }

  if (equipmentId === 'bodyweight') {
    recommendedReps = Math.max(12, recommendedReps + 4);
  }

  const parsedCustomSets = Number(profile.sets);
  const parsedCustomReps = Number(profile.reps);

  const activeSets =
    Number.isFinite(parsedCustomSets) && parsedCustomSets >= 1
      ? Math.round(Math.min(12, parsedCustomSets))
      : recommendedSets;

  const activeReps =
    Number.isFinite(parsedCustomReps) && parsedCustomReps >= 1
      ? Math.round(Math.min(50, parsedCustomReps))
      : recommendedReps;

  const restSeconds = intensity.restSeconds;
  const tempo = intensity.tempo;

  // 計算器材建議訓練負重（kg）
  const equipSpec = EQUIPMENT_LOAD_FACTORS[equipmentId] || EQUIPMENT_LOAD_FACTORS.dumbbell;
  const exerciseRatio =
    equipSpec.exercises && exerciseId in equipSpec.exercises
      ? equipSpec.exercises[exerciseId]
      : equipSpec.baseRatio;

  let suggestedLoadKg = 0;
  if (exerciseRatio > 0) {
    const intensityScale = intensity.oneRmPct / 75;
    const rawLoad = weightKg * exerciseRatio * intensityScale;
    suggestedLoadKg = Math.max(equipSpec.stepKg, roundToStep(rawLoad, equipSpec.stepKg));
  }

  // 估算單次訓練總熱量消耗（包含主訓練組與動態熱身／後燃效應）
  const compoundFactor = equipSpec.compoundKcalFactor || 1.0;
  const workKcal =
    weightKg *
    intensity.kcalPerSetFactor *
    activeSets *
    (activeReps / 10) *
    compoundFactor *
    3.1;
  const warmupBaseKcal = weightKg * 0.65;
  const estSessionKcal = Math.max(65, Math.round(workKcal + warmupBaseKcal));

  // 計算每週與期末增肌、減脂與預期體重軌跡
  const freqFactor = 0.52 + 0.48 * Math.min(1.45, weeklyDays / 3.5);
  const standardVolume = Math.max(1, recommendedSets * recommendedReps);
  const activeVolume = activeSets * activeReps;
  const volumeFactor = clampNum(activeVolume / standardVolume, 0.68, 1.35, 1.0);

  let fatGoalScale = 1.0;
  let muscleGoalScale = 1.0;
  if (goalType === 'fat_loss') {
    fatGoalScale = 1.35;
    muscleGoalScale = 0.45;
  } else if (goalType === 'muscle_gain') {
    fatGoalScale = 0.18;
    muscleGoalScale = 1.45;
  }

  // 依體位微調生理潛力邊界，避免過瘦者過度減重
  const bmiFatModifier = bmi >= 24 ? 1.12 : bmi < 19 && goalType !== 'fat_loss' ? 0.45 : 1.0;

  const weeklyFatRate =
    intensity.weeklyFatDeltaKg * freqFactor * volumeFactor * fatGoalScale * bmiFatModifier;
  const weeklyMuscleRate =
    intensity.weeklyMuscleDeltaKg * freqFactor * volumeFactor * muscleGoalScale;

  const weeklyProjection = [];
  for (let week = 1; week <= targetWeeks; week += 1) {
    // 生理適應微漸進曲線：前中段穩定推進，後段平滑收斂
    const progressCurve = Math.pow(week / targetWeeks, 0.94) * targetWeeks;
    const expectedFatDeltaKg = Number((weeklyFatRate * progressCurve).toFixed(2));
    const expectedMuscleDeltaKg = Number((weeklyMuscleRate * progressCurve).toFixed(2));
    const expectedWeightKg = Number(
      Math.max(35, weightKg + expectedFatDeltaKg + expectedMuscleDeltaKg).toFixed(1)
    );
    weeklyProjection.push({
      week,
      expectedWeightKg,
      expectedFatDeltaKg,
      expectedMuscleDeltaKg
    });
  }

  const finalPoint = weeklyProjection[weeklyProjection.length - 1] || {
    expectedWeightKg: weightKg,
    expectedFatDeltaKg: 0,
    expectedMuscleDeltaKg: 0
  };

  return {
    bmi,
    bmiCategory,
    recommendedSets,
    recommendedReps,
    activeSets,
    activeReps,
    restSeconds,
    tempo,
    suggestedLoadKg,
    estSessionKcal,
    targetWeeks,
    weeklyDays,
    projectedEndWeightKg: finalPoint.expectedWeightKg,
    projectedFatDeltaKg: finalPoint.expectedFatDeltaKg,
    projectedMuscleDeltaKg: finalPoint.expectedMuscleDeltaKg,
    weeklyProjection
  };
}

/* ==========================================================================
 * 本機儲存層 AppStore（IndexedDB: 'ai_fitness_coach_db' + localStorage）
 * - 絕不預填任何個資或 API Key，所有照片與設定僅存於使用者瀏覽器端
 * - 在無 DOM / IndexedDB 的自動化測試環境自動降級為記憶體儲存
 * ========================================================================== */

const DB_NAME = 'ai_fitness_coach_db';
const DB_VERSION = 1;
const STORE_BASELINE = 'baseline';
const STORE_CHECKINS = 'checkins';

const LS_PROFILE_KEY = 'ai_fitness_coach_profile_v1';
const LS_GEMINI_KEY = 'ai_fitness_coach_gemini_cfg_v1';

const DEFAULT_PROFILE = Object.freeze({
  heightCm: 172,
  weightKg: 70.0,
  goalType: 'recomp',
  intensityId: 'standard',
  sets: 4,
  reps: 10,
  weeklyDays: 3,
  targetWeeks: 8,
  equipmentId: 'dumbbell',
  exerciseId: 'dumbbell_curl'
});

const DEFAULT_GEMINI_CONFIG = Object.freeze({
  apiKey: '',
  model: 'gemini-2.5-flash-image'
});

const memoryFallback = {
  local: new Map(),
  baseline: null,
  checkins: []
};

let dbPromise = null;

function hasLocalStorage() {
  try {
    return typeof globalThis !== 'undefined' && Boolean(globalThis.localStorage);
  } catch {
    return false;
  }
}

function hasIndexedDB() {
  try {
    return typeof globalThis !== 'undefined' && Boolean(globalThis.indexedDB);
  } catch {
    return false;
  }
}

function readLocalJson(key, fallbackVal) {
  try {
    const raw = hasLocalStorage()
      ? globalThis.localStorage.getItem(key)
      : memoryFallback.local.get(key) || null;
    if (!raw) return { ...fallbackVal };
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? { ...fallbackVal, ...parsed } : { ...fallbackVal };
  } catch {
    return { ...fallbackVal };
  }
}

function writeLocalJson(key, value) {
  const serialized = JSON.stringify(value);
  if (hasLocalStorage()) {
    globalThis.localStorage.setItem(key, serialized);
  } else {
    memoryFallback.local.set(key, serialized);
  }
}

function removeLocalKey(key) {
  if (hasLocalStorage()) {
    globalThis.localStorage.removeItem(key);
  } else {
    memoryFallback.local.delete(key);
  }
}

function openDatabase() {
  if (!hasIndexedDB()) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const req = globalThis.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BASELINE)) {
        db.createObjectStore(STORE_BASELINE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_CHECKINS)) {
        const store = db.createObjectStore(STORE_CHECKINS, { keyPath: 'id' });
        store.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('無法開啟本機 IndexedDB 資料庫'));
  });

  return dbPromise;
}

function runTx(db, storeName, mode, executor) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let reqResult;
    try {
      reqResult = executor(store);
    } catch (err) {
      reject(err);
      return;
    }
    tx.oncomplete = () => {
      resolve(reqResult && 'result' in reqResult ? reqResult.result : reqResult);
    };
    tx.onerror = () => reject(tx.error || new Error('IndexedDB 交易失敗'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB 交易中止'));
  });
}

export const AppStore = {
  async init() {
    await openDatabase();
    return true;
  },

  async getProfile() {
    return readLocalJson(LS_PROFILE_KEY, DEFAULT_PROFILE);
  },

  async saveProfile(profile = {}) {
    const current = readLocalJson(LS_PROFILE_KEY, DEFAULT_PROFILE);
    const next = {
      ...current,
      ...profile,
      heightCm: clampNum(profile.heightCm ?? current.heightCm, 120, 230, DEFAULT_PROFILE.heightCm),
      weightKg: Number(
        clampNum(profile.weightKg ?? current.weightKg, 30, 250, DEFAULT_PROFILE.weightKg).toFixed(1)
      ),
      weeklyDays: Math.round(
        clampNum(profile.weeklyDays ?? current.weeklyDays, 1, 7, DEFAULT_PROFILE.weeklyDays)
      ),
      targetWeeks: Math.round(
        clampNum(profile.targetWeeks ?? current.targetWeeks, 1, 52, DEFAULT_PROFILE.targetWeeks)
      )
    };
    writeLocalJson(LS_PROFILE_KEY, next);
    return next;
  },

  getGeminiConfig() {
    const cfg = readLocalJson(LS_GEMINI_KEY, DEFAULT_GEMINI_CONFIG);
    return {
      apiKey: typeof cfg.apiKey === 'string' ? cfg.apiKey.trim() : '',
      model: typeof cfg.model === 'string' && cfg.model.trim()
        ? cfg.model.trim()
        : DEFAULT_GEMINI_CONFIG.model
    };
  },

  saveGeminiConfig({ apiKey = '', model = DEFAULT_GEMINI_CONFIG.model } = {}) {
    const next = {
      apiKey: typeof apiKey === 'string' ? apiKey.trim() : '',
      model: typeof model === 'string' && model.trim()
        ? model.trim()
        : DEFAULT_GEMINI_CONFIG.model
    };
    writeLocalJson(LS_GEMINI_KEY, next);
    return next;
  },

  async getBaseline() {
    const db = await openDatabase();
    if (!db) {
      return memoryFallback.baseline ? { ...memoryFallback.baseline } : null;
    }
    const row = await runTx(db, STORE_BASELINE, 'readonly', (store) => store.get('primary'));
    if (!row) return null;
    const { key: _ignored, ...record } = row;
    return record;
  },

  async saveBaseline(record = {}) {
    const payload = {
      ...record,
      updatedAt: record.updatedAt || Date.now()
    };
    const db = await openDatabase();
    if (!db) {
      memoryFallback.baseline = { ...payload };
      return { ...payload };
    }
    await runTx(db, STORE_BASELINE, 'readwrite', (store) =>
      store.put({ key: 'primary', ...payload })
    );
    return payload;
  },

  async addCheckin(record = {}) {
    const now = Date.now();
    const entry = {
      ...record,
      id: record.id || `chk_${now}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Number(record.timestamp) || now
    };
    const db = await openDatabase();
    if (!db) {
      const idx = memoryFallback.checkins.findIndex((item) => item.id === entry.id);
      if (idx >= 0) {
        memoryFallback.checkins[idx] = entry;
      } else {
        memoryFallback.checkins.push(entry);
      }
      return { ...entry };
    }
    await runTx(db, STORE_CHECKINS, 'readwrite', (store) => store.put(entry));
    return entry;
  },

  async getCheckins() {
    const db = await openDatabase();
    let list;
    if (!db) {
      list = [...memoryFallback.checkins];
    } else {
      list = (await runTx(db, STORE_CHECKINS, 'readonly', (store) => store.getAll())) || [];
    }
    return list.sort((a, b) => (Number(a.timestamp) || 0) - (Number(b.timestamp) || 0));
  },

  async clearAll() {
    removeLocalKey(LS_PROFILE_KEY);
    removeLocalKey(LS_GEMINI_KEY);
    memoryFallback.baseline = null;
    memoryFallback.checkins = [];

    const db = await openDatabase();
    if (db) {
      await runTx(db, STORE_BASELINE, 'readwrite', (store) => store.clear());
      await runTx(db, STORE_CHECKINS, 'readwrite', (store) => store.clear());
    }
    return true;
  }
};
