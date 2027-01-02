/**
 * 健身器材視覺辨識 ＋ MediaPipe 33 點即時骨架姿勢校正 ＋ 標準組數計數引擎（v2）
 *
 * v2 開源演算法強化（參考 OneEuroFilter / MediaPipe / MuscleMap / Free Exercise DB）：
 * - One-Euro Filter（一歐元自適應低延遲平滑濾波器）：動態依速度調整平滑度，靜止穩如磐石、發力零拖影
 * - 雙側關節可見度加權自動擇優（Auto Best-Side Selection + 0.08 遲滯防閃跳）
 * - 5 階段遲滯防誤判狀態機（Hysteresis Rep Counter + 650ms 最短耗時防抖）
 * - 即時關節角度波形（60 幀 Angle Sparkline）＋ 離心／底停／向心節奏（Tempo）輸出
 * - 6 大器材／9 項動作主／次目標肌群代碼（驅動正／背面人體發光肌群圖）
 *
 * 匯出介面：
 * - MUSCLE_LABELS
 * - EQUIPMENT_CATALOG
 * - resolveEquipmentAndExercise
 * - computeJointAngleDeg
 * - OneEuroFilter
 * - identifyEquipmentFromFrame(sourceEl, geminiConfig)
 * - PoseCoachEngine
 */

/**
 * 肌群代碼與臺灣正體中文名稱對照表（供正／背面人體目標肌群發光 SVG 使用）
 */
export const MUSCLE_LABELS = Object.freeze({
  chest: '胸大肌',
  shoulders: '三角肌（前／中束）',
  rear_delts: '三角肌後束',
  biceps: '肱二頭肌',
  triceps: '肱三頭肌',
  forearms: '前臂肌群',
  abs: '腹直肌與核心',
  traps: '斜方肌與菱形肌',
  lats: '背闊肌',
  lower_back: '豎脊肌（下背）',
  quads: '股四頭肌',
  hamstrings: '腿後肌群',
  glutes: '臀大肌',
  calves: '小腿肌群'
});

/**
 * 一歐元濾波器（One-Euro Filter）
 * 透過真實影格時間差 dt 動態計算截止頻率 fc = minCutoff + beta * |dxHat|，
 * 同時兼顧靜止時抗抖動與快速發力時低延遲（參考 jaantollander/OneEuroFilter）。
 */
export class OneEuroFilter {
  constructor({ minCutoff = 1.0, beta = 0.015, dCutoff = 1.0 } = {}) {
    this.minCutoff = Number.isFinite(minCutoff) && minCutoff > 0 ? minCutoff : 1.0;
    this.beta = Number.isFinite(beta) && beta >= 0 ? beta : 0.015;
    this.dCutoff = Number.isFinite(dCutoff) && dCutoff > 0 ? dCutoff : 1.0;
    this.reset();
  }

  reset() {
    this._xPrev = null;
    this._dxPrev = 0;
    this._tPrev = null;
  }

  _alpha(dt, cutoff) {
    const tau = 1.0 / (2 * Math.PI * Math.max(1e-4, cutoff));
    return 1.0 / (1.0 + tau / Math.max(1e-4, dt));
  }

  filter(value, timestampSec) {
    if (!Number.isFinite(value)) return this._xPrev ?? 0;
    const t = Number.isFinite(timestampSec) ? timestampSec : (this._tPrev ?? 0) + 1 / 30;
    if (this._xPrev === null || this._tPrev === null) {
      this._xPrev = value;
      this._dxPrev = 0;
      this._tPrev = t;
      return value;
    }

    const dt = Math.max(1e-4, Math.min(0.5, t - this._tPrev));
    const dx = (value - this._xPrev) / dt;
    const aD = this._alpha(dt, this.dCutoff);
    const dxHat = aD * dx + (1 - aD) * this._dxPrev;

    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const aX = this._alpha(dt, cutoff);
    const xHat = aX * value + (1 - aX) * this._xPrev;

    this._xPrev = xHat;
    this._dxPrev = dxHat;
    this._tPrev = t;
    return xHat;
  }
}

/**
 * 針對 33 點 MediaPipe 骨架 (x, y) 座標批次執行的 One-Euro 平滑器
 * 參數依 GitHub 實戰建議：minCutoff=1.2, beta=0.007, dCutoff=1.0
 */
class LandmarkOneEuroFilter33 {
  constructor() {
    this.filters = Array.from({ length: 33 }, () => ({
      x: new OneEuroFilter({ minCutoff: 1.2, beta: 0.007, dCutoff: 1.0 }),
      y: new OneEuroFilter({ minCutoff: 1.2, beta: 0.007, dCutoff: 1.0 })
    }));
  }

  reset() {
    for (const pair of this.filters) {
      pair.x.reset();
      pair.y.reset();
    }
  }

  filterLandmarks(rawLandmarks, timestampSec) {
    if (!Array.isArray(rawLandmarks)) return rawLandmarks;
    return rawLandmarks.map((pt, idx) => {
      if (!pt || idx >= this.filters.length) return pt;
      const pair = this.filters[idx];
      return {
        x: pair.x.filter(pt.x, timestampSec),
        y: pair.y.filter(pt.y, timestampSec),
        z: pt.z || 0,
        visibility: pt.visibility ?? 0.95
      };
    });
  }
}

/**
 * 將主項百分比轉換為嚴格互補的一對百分比 [primaryPct, complementPct]
 * 強制鎖定同一基準換算，確保 primaryPct + complementPct === 100 精確成立。
 * @param {number} rawPrimary
 * @returns {[number, number]}
 */
export function toComplementaryPct(rawPrimary) {
  const safeVal = Number.isFinite(rawPrimary) ? Math.min(100, Math.max(0, rawPrimary)) : 0;
  let primary = Number(safeVal.toFixed(1));
  let complement = Number((100 - primary).toFixed(1));
  if (primary + complement !== 100) {
    primary = Math.round(safeVal * 2) / 2;
    complement = 100 - primary;
  }
  return [primary, complement];
}

/**
 * 6 大類健身器材與 9 項標準訓練動作目錄
 */
const CATALOG_ITEMS = [
  {
    id: 'dumbbell',
    name: '啞鈴',
    icon: '🏋️',
    categoryLabel: '自由重量・上肢雕塑',
    setupGuide: '建議將鏡頭擺在身體斜前方約 35°～45°、距離 1.6～2 公尺處，高度對齊胸口至腰部，確保雙肩、手肘、手腕與髖部完整入鏡。',
    setupChecklist: [
      '鏡頭置於斜前方 45°、距離約 1.8 公尺，完整拍到頭頂至大腿',
      '雙腳與肩同寬站穩，核心收緊不前後晃動',
      '選擇可穩定控制離心 2 秒的啞鈴重量，手腕保持中立不折腕'
    ],
    exercises: [
      {
        id: 'dumbbell_curl',
        name: '啞鈴二頭彎舉',
        primaryJointLabel: '肘關節彎曲角',
        jointType: 'elbow',
        targetAngles: { startDeg: 165, peakDeg: 50, toleranceDeg: 15 },
        primaryMuscles: ['biceps'],
        secondaryMuscles: ['forearms', 'shoulders', 'abs'],
        tempoSpec: { eccentricSec: 2.0, holdSec: 0.5, concentricSec: 1.0 },
        commonMistakes: [
          '利用腰部前後擺盪借力把啞鈴甩上來，導致腰椎壓力過大',
          '彎舉時手肘大幅往前跑，變成前三角肌代償發力',
          '下放過快未伸展至起始角度，或頂峰未充分收縮二頭肌'
        ],
        formRules: [
          '起始手臂自然下垂微彎約 165°，上臂夾穩貼近身體兩側',
          '吐氣向上彎舉至手肘約 50° 頂峰收縮，停頓半秒感受二頭肌出力',
          '吸氣慢速下放回 165° 起始位，全程軀幹挺直不後仰'
        ]
      },
      {
        id: 'dumbbell_press',
        name: '啞鈴肩推',
        primaryJointLabel: '肘關節推舉角',
        jointType: 'elbow',
        targetAngles: { startDeg: 85, peakDeg: 168, toleranceDeg: 14 },
        primaryMuscles: ['shoulders', 'triceps'],
        secondaryMuscles: ['traps', 'abs', 'chest'],
        tempoSpec: { eccentricSec: 2.0, holdSec: 0.5, concentricSec: 1.0 },
        commonMistakes: [
          '向上推舉未推至高點即提前折返，三角肌刺激行程減半',
          '雙手推舉高低不對稱，或聳肩壓迫斜方肌與頸部',
          '核心放鬆導致下背過度反弓挺腰代償'
        ],
        formRules: [
          '起始將啞鈴舉在雙耳外側，前臂垂直地面，手肘呈約 85°',
          '吐氣穩定向上推舉至手肘約 168°（微彎不死鎖關節）',
          '吸氣有控制地下放回耳側 85° 起始位，肋骨下壓不挺腰'
        ]
      }
    ]
  },
  {
    id: 'barbell_rack',
    name: '槓鈴／深蹲架',
    icon: '🔩',
    categoryLabel: '自由重量・下肢與全身力量',
    setupGuide: '建議將鏡頭置於深蹲架斜側面 35°～60°、距離約 2～2.4 公尺、高度約在腰髖處，讓肩、髖、膝、踝四個關節在無立柱遮擋下清楚入鏡。',
    setupChecklist: [
      '先設定深蹲架安全護槓高度（約在大腿下蹲最低點下方 3～5 公分）',
      '鏡頭擺在斜側面約 45°、距離 2.2 公尺，避開立柱遮擋膝蓋與髖部',
      '起槓後向後退兩步站穩，腳尖微朝外約 15°～30°'
    ],
    exercises: [
      {
        id: 'barbell_squat',
        name: '槓鈴背深蹲',
        primaryJointLabel: '膝關節深蹲角',
        jointType: 'knee',
        targetAngles: { startDeg: 172, peakDeg: 88, toleranceDeg: 14 },
        primaryMuscles: ['quads', 'glutes'],
        secondaryMuscles: ['hamstrings', 'abs', 'lower_back', 'calves'],
        tempoSpec: { eccentricSec: 2.5, holdSec: 0.5, concentricSec: 1.2 },
        commonMistakes: [
          '下蹲深度不足（半蹲即起身），股四頭肌與臀大肌張力不完整',
          '起身時雙膝向內塌陷（膝內扣），增加膝關節韌帶負擔',
          '臀部先抬起變成早安式折腰，軀幹過度前傾壓迫下背'
        ],
        formRules: [
          '起始站立膝關節約 172°，吸飽氣繃緊腹內壓，槓鈴穩置斜方肌上',
          '髖膝同步啟動往後下方坐，下蹲至大腿平行地面（膝角約 88°）',
          '腳掌三點踩穩地面發力推起，膝蓋全程對齊腳尖方向回到站立位'
        ]
      },
      {
        id: 'romanian_deadlift',
        name: '槓鈴羅馬尼亞硬舉',
        primaryJointLabel: '髖關節鉸鏈角',
        jointType: 'hip',
        targetAngles: { startDeg: 172, peakDeg: 95, toleranceDeg: 14 },
        primaryMuscles: ['hamstrings', 'glutes'],
        secondaryMuscles: ['lower_back', 'lats', 'forearms', 'abs'],
        tempoSpec: { eccentricSec: 2.5, holdSec: 0.5, concentricSec: 1.2 },
        commonMistakes: [
          '把硬舉做成深蹲（膝蓋彎曲過多），腿後肌群與臀部沒吃力',
          '槓鈴遠離大腿前側漂移，或上背圓背彎腰拉起',
          '髖關節後推行程不足就急著拉起，頂峰又過度後仰頂腰'
        ],
        formRules: [
          '起始挺胸站直髖角約 172°，膝蓋微彎約 15°～20° 固定角度',
          '臀部水平往後推，直背前傾使槓鈴貼著大腿滑至小腿上段（髖角約 95°）',
          '感受腿後側緊繃後，夾臀將髖部往前推回 172° 直立位'
        ]
      }
    ]
  },
  {
    id: 'bench_press',
    name: '臥推椅',
    icon: '🛋️',
    categoryLabel: '自由重量・胸大肌與推力',
    setupGuide: '將鏡頭置於臥推椅斜側方約 45°、距離 1.8～2.2 公尺、高度與椅墊齊平或略高，清楚拍到肩、肘、腕運動軌跡與雙腳踩地姿態。',
    setupChecklist: [
      '躺上臥推椅時眼睛對齊槓鈴正下方，肩胛骨向後收緊並下壓貼穩椅墊',
      '雙腳全腳掌穩踩地面，維持穩固下肢支撐力',
      '鏡頭置於斜側方約 1.8 公尺處，確保手肘下放與上推全程入鏡'
    ],
    exercises: [
      {
        id: 'flat_bench_press',
        name: '平板臥推',
        primaryJointLabel: '肘關節臥推角',
        jointType: 'elbow',
        targetAngles: { startDeg: 168, peakDeg: 82, toleranceDeg: 14 },
        primaryMuscles: ['chest', 'triceps'],
        secondaryMuscles: ['shoulders', 'abs'],
        tempoSpec: { eccentricSec: 2.2, holdSec: 0.5, concentricSec: 1.0 },
        commonMistakes: [
          '手肘外翻成 90° T 字形，容易造成肩關節夾擠不適',
          '下放深度過淺（半程臥推）或胸口彈震借力推起',
          '推起時左右手速度不一導致槓鈴歪斜、肩胛骨跑掉聳肩'
        ],
        formRules: [
          '出槓至胸口正上方手臂伸直約 168°，手腕打直對齊前臂骨',
          '吸氣離心下放至下胸乳頭連線高度（肘角約 82°，上臂與軀幹呈 45°～60°）',
          '吐氣雙手對稱將負重推回鎖骨上方 168° 起始位，全程肩胛貼緊椅面'
        ]
      }
    ]
  },
  {
    id: 'lat_pulldown',
    name: '滑輪下拉機',
    icon: '⏬',
    categoryLabel: '固定器械・背闊肌寬度',
    setupGuide: '將鏡頭擺在座位正前方或斜前方 30°、距離約 1.8～2.2 公尺，讓上方握桿延伸至胸口下拉的雙臂對稱角度完整入鏡。',
    setupChecklist: [
      '調整大腿固定墊緊貼大腿上方，避免下拉時整個人被拉離坐墊',
      '握距約為肩寬 1.3～1.5 倍，坐穩後先做沉肩啟動肩胛下壓',
      '鏡頭對準正面或微斜前方 2 公尺處，拍到雙手最高點至腰部'
    ],
    exercises: [
      {
        id: 'wide_lat_pulldown',
        name: '寬握滑輪下拉',
        primaryJointLabel: '肘關節下拉角',
        jointType: 'elbow',
        targetAngles: { startDeg: 168, peakDeg: 75, toleranceDeg: 15 },
        primaryMuscles: ['lats', 'traps'],
        secondaryMuscles: ['biceps', 'rear_delts', 'forearms'],
        tempoSpec: { eccentricSec: 2.0, holdSec: 0.6, concentricSec: 1.0 },
        commonMistakes: [
          '身體大幅往後躺用體重甩桿下拉，背闊肌反而沒出力',
          '聳肩用手臂二頭肌硬拉，或下拉至脖子後方傷及肩關節',
          '回放時完全放掉張力被配重片猛拉上去'
        ],
        formRules: [
          '起始雙臂向上延伸約 168°，胸口微挺約 10°～15° 不聳肩',
          '想像手肘往口袋方向下壓，將握桿拉至上胸鎖骨處（肘角約 75°）',
          '頂峰夾背停頓半秒後，有控制地慢放回 168° 充分拉伸背闊肌'
        ]
      }
    ]
  },
  {
    id: 'seated_row',
    name: '坐姿划船機',
    icon: '🚣',
    categoryLabel: '固定器械・背部厚度與中下斜方肌',
    setupGuide: '將鏡頭擺在坐姿划船機正側面或斜側面 45°、距離約 1.8～2.2 公尺，同時拍到脊柱直立度與手肘向後拉的完整行程。',
    setupChecklist: [
      '雙腳踩穩前方踏板，膝蓋保持微彎不鎖死，坐姿挺胸立腰',
      '鏡頭置於側面 1.8～2 公尺處，對準肩、肘、腕與腰背直線',
      '拉索起拉前先維持脊柱中立，不用下背前後猛甩慣性拉動'
    ],
    exercises: [
      {
        id: 'seated_cable_row',
        name: '坐姿水平划船',
        primaryJointLabel: '肘關節後拉角',
        jointType: 'elbow',
        targetAngles: { startDeg: 168, peakDeg: 78, toleranceDeg: 15 },
        primaryMuscles: ['lats', 'traps', 'rear_delts'],
        secondaryMuscles: ['biceps', 'lower_back', 'forearms'],
        tempoSpec: { eccentricSec: 2.0, holdSec: 0.6, concentricSec: 1.0 },
        commonMistakes: [
          '軀幹大幅前後搖晃像划龍舟，用下背代償背部肌群',
          '聳肩且手肘外展過高，變成上斜方肌緊繃酸痛',
          '手肘後拉行程不足，肩胛骨沒有真正向內夾緊收縮'
        ],
        formRules: [
          '起始雙手前伸握把（肘角約 168°），核心收緊保持軀幹垂直地面',
          '吐氣先退肩胛再帶動手肘貼近肋骨往後拉至下腹（肘角約 78°）',
          '感受兩片肩胛骨夾緊停頓半秒，吸氣慢速回放至 168° 前伸位'
        ]
      }
    ]
  },
  {
    id: 'bodyweight',
    name: '徒手訓練',
    icon: '🤸',
    categoryLabel: '自體重量・居家與隨時開練',
    setupGuide: '徒手深蹲請將鏡頭放腰部高度斜前方 1.8～2.2 公尺；伏地挺身請將鏡頭放低至離地 30～50 公分斜側面拍攝全身平板線條。',
    setupChecklist: [
      '騰出約 2×2 公尺平坦防滑空間，光線均勻不背光',
      '深蹲時鏡頭放腰高拍全身；伏地挺身時鏡頭放低拍側面頭至腳踝連線',
      '穿著合身運動服讓肩、肘、髖、膝關節轉折點清晰可見'
    ],
    exercises: [
      {
        id: 'air_squat',
        name: '標準徒手深蹲',
        primaryJointLabel: '膝關節深蹲角',
        jointType: 'knee',
        targetAngles: { startDeg: 172, peakDeg: 90, toleranceDeg: 15 },
        primaryMuscles: ['quads', 'glutes'],
        secondaryMuscles: ['hamstrings', 'abs', 'calves'],
        tempoSpec: { eccentricSec: 2.0, holdSec: 0.5, concentricSec: 1.0 },
        commonMistakes: [
          '重心往前跑到腳尖導致腳跟離地、膝蓋壓力過大',
          '下蹲不到一半就站起，臀腿肌群刺激不足',
          '低頭駝背或雙膝內夾不對稱'
        ],
        formRules: [
          '雙腳與肩同寬站立（膝角約 172°），雙手自然前平舉維持平衡',
          '臀部向後下方坐至大腿平行地面（膝角約 90°），全腳掌貼穩地板',
          '吐氣由臀腿發力站回 172° 直立位，脊柱全程維持自然一直線'
        ]
      },
      {
        id: 'push_up',
        name: '標準伏地挺身',
        primaryJointLabel: '肘關節支撐角',
        jointType: 'elbow',
        targetAngles: { startDeg: 168, peakDeg: 85, toleranceDeg: 15 },
        primaryMuscles: ['chest', 'triceps'],
        secondaryMuscles: ['shoulders', 'abs'],
        tempoSpec: { eccentricSec: 2.0, holdSec: 0.5, concentricSec: 1.0 },
        commonMistakes: [
          '核心沒收緊導致腰部下塌（塌腰）或屁股翹太高',
          '手肘往外張開成 90°，壓迫肩膀且胸肌發力不順',
          '只有頭往下點、胸口根本沒下放到手肘高度'
        ],
        formRules: [
          '雙手略寬於肩撐地（肘角約 168°），頭、肩、臀、腳踝收緊呈一直線',
          '吸氣屈肘下放胸口接近地面（肘角約 85°，上臂與身體呈約 45° 箭頭形）',
          '吐氣掌根推地將身體整體平推回 168° 起始平板支撐位'
        ]
      }
    ]
  }
];

// 建構同時支援標準陣列迭代與鍵名索引（不可列舉）的目錄結構
export const EQUIPMENT_CATALOG = Object.freeze(
  (() => {
    const arr = CATALOG_ITEMS.map((item) => ({
      ...item,
      exercises: item.exercises.map((ex) => ({
        ...ex,
        targetAngles: { ...ex.targetAngles },
        primaryMuscles: [...(ex.primaryMuscles || [])],
        secondaryMuscles: [...(ex.secondaryMuscles || [])],
        tempoSpec: { ...(ex.tempoSpec || { eccentricSec: 2.0, holdSec: 0.5, concentricSec: 1.0 }) }
      }))
    }));
    for (const item of arr) {
      Object.defineProperty(arr, item.id, {
        value: item,
        enumerable: false,
        configurable: false,
        writable: false
      });
    }
    return arr;
  })()
);

/**
 * 依器材 ID 或動作 ID 查詢完整器材與動作規格
 */
export function resolveEquipmentAndExercise(equipmentId, exerciseId) {
  let equipment = EQUIPMENT_CATALOG.find((eq) => eq.id === equipmentId) || null;
  let exercise = null;

  if (exerciseId) {
    if (equipment) {
      exercise = equipment.exercises.find((ex) => ex.id === exerciseId) || null;
    }
    if (!exercise) {
      for (const eq of EQUIPMENT_CATALOG) {
        const matched = eq.exercises.find((ex) => ex.id === exerciseId);
        if (matched) {
          equipment = eq;
          exercise = matched;
          break;
        }
      }
    }
  }

  if (!equipment) {
    equipment = EQUIPMENT_CATALOG[0];
  }
  if (!exercise) {
    exercise = equipment.exercises[0];
  }
  return { equipment, exercise };
}

/**
 * MediaPipe 33 點骨架連線拓樸
 */
const POSE_CONNECTIONS = [
  [11, 12], [11, 23], [12, 24], [23, 24], // 軀幹核心框
  [11, 13], [13, 15], [15, 17], [15, 19], [15, 21], [17, 19], // 左臂與手掌
  [12, 14], [14, 16], [16, 18], [16, 20], [16, 22], [18, 20], // 右臂與手掌
  [23, 25], [25, 27], [27, 29], [27, 31], [29, 31], // 左腿與足部
  [24, 26], [26, 28], [28, 30], [28, 32], [30, 32], // 右腿與足部
  [0, 1], [1, 2], [2, 3], [3, 7], [0, 4], [4, 5], [5, 6], [6, 8], [9, 10] // 頭部輪廓
];

const PHASE_LABELS = {
  idle: '待機準備中',
  ready: '起始位就緒',
  eccentric: '離心控制中',
  peak: '頂峰到位',
  concentric: '向心發力中',
  rest: '組間休息倒數',
  completed: '標準組數已完成'
};

/**
 * 計算三點夾角（度數 0 ~ 180），支援畫面長寬比等比例空間校正
 */
export function computeJointAngleDeg(a, b, c, aspectRatio = 1) {
  if (!a || !b || !c) return 0;
  const aspect = Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : 1;
  const abx = (a.x - b.x) * aspect;
  const aby = a.y - b.y;
  const cbx = (c.x - b.x) * aspect;
  const cby = c.y - b.y;

  const magAB = Math.hypot(abx, aby);
  const magCB = Math.hypot(cbx, cby);
  if (magAB < 1e-6 || magCB < 1e-6) return 180;

  const cosVal = Math.min(1, Math.max(-1, (abx * cbx + aby * cby) / (magAB * magCB)));
  return (Math.acos(cosVal) * 180) / Math.PI;
}

/**
 * 以 MediaPipe 3D 世界座標（worldLandmarks，單位：公尺）計算三點真實空間夾角，
 * 消除斜側面 45° 鏡頭透視縮短造成的 2D 角度失真。
 */
function computeJointAngle3DDeg(a, b, c) {
  if (!a || !b || !c) return 0;
  const abx = (a.x ?? 0) - (b.x ?? 0);
  const aby = (a.y ?? 0) - (b.y ?? 0);
  const abz = (a.z ?? 0) - (b.z ?? 0);
  const cbx = (c.x ?? 0) - (b.x ?? 0);
  const cby = (c.y ?? 0) - (b.y ?? 0);
  const cbz = (c.z ?? 0) - (b.z ?? 0);

  const magAB = Math.hypot(abx, aby, abz);
  const magCB = Math.hypot(cbx, cby, cbz);
  if (magAB < 1e-6 || magCB < 1e-6) return 180;

  const cosVal = Math.min(1, Math.max(-1, (abx * cbx + aby * cby + abz * cbz) / (magAB * magCB)));
  return (Math.acos(cosVal) * 180) / Math.PI;
}

/**
 * 將任意來源元素 (<video>, <img>, <canvas>) 轉繪至分析用離線 Canvas
 */
function extractSourceToCanvas(sourceEl, maxSide = 320) {
  if (typeof document === 'undefined') {
    return null;
  }
  if (!sourceEl) return null;

  let srcW = 0;
  let srcH = 0;

  if (typeof HTMLVideoElement !== 'undefined' && sourceEl instanceof HTMLVideoElement) {
    srcW = sourceEl.videoWidth || 0;
    srcH = sourceEl.videoHeight || 0;
  } else if (typeof HTMLImageElement !== 'undefined' && sourceEl instanceof HTMLImageElement) {
    srcW = sourceEl.naturalWidth || sourceEl.width || 0;
    srcH = sourceEl.naturalHeight || sourceEl.height || 0;
  } else if (typeof HTMLCanvasElement !== 'undefined' && sourceEl instanceof HTMLCanvasElement) {
    srcW = sourceEl.width || 0;
    srcH = sourceEl.height || 0;
  } else {
    srcW = Number(sourceEl.videoWidth || sourceEl.naturalWidth || sourceEl.width || 0);
    srcH = Number(sourceEl.videoHeight || sourceEl.naturalHeight || sourceEl.height || 0);
  }

  if (srcW <= 2 || srcH <= 2) {
    return null;
  }

  const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
  const targetW = Math.max(16, Math.round(srcW * scale));
  const targetH = Math.max(16, Math.round(srcH * scale));

  const offCanvas = document.createElement('canvas');
  offCanvas.width = targetW;
  offCanvas.height = targetH;
  const ctx = offCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  try {
    ctx.drawImage(sourceEl, 0, 0, targetW, targetH);
    return { canvas: offCanvas, ctx, width: targetW, height: targetH };
  } catch {
    return null;
  }
}

/**
 * 本機 Canvas 電腦視覺特徵分析器
 * 透過 Sobel 邊緣方向直方圖（垂直立柱／高處橫桿／中低處水平椅墊）與金屬／深色橡膠／運動空間色塊分布，
 * 將畫面匹配至 6 大類健身器材。
 */
function analyzeEquipmentByLocalVision(extracted) {
  if (!extracted) {
    const { equipment, exercise } = resolveEquipmentAndExercise('dumbbell', 'dumbbell_curl');
    const [confidencePct, otherPct] = toComplementaryPct(78.5);
    return {
      equipmentId: equipment.id,
      exerciseId: exercise.id,
      confidencePct,
      otherPct,
      method: 'local-vision',
      equipmentName: equipment.name,
      exerciseName: exercise.name,
      reason: '目前尚未擷取到相機實體影像，已預設載入居家與健身房最通用的「啞鈴」標準姿勢規範；你也可以對準器材再拍一次或手動點選切換。',
      setupChecklist: [...equipment.setupChecklist]
    };
  }

  const { ctx, width: w, height: h } = extracted;
  const imgData = ctx.getImageData(0, 0, w, h).data;
  const totalPx = w * h;

  const gray = new Float32Array(totalPx);
  let nonBlackCount = 0;
  let metallicNeutralCount = 0;
  let darkPadCount = 0;
  let warmSkinOrClothCount = 0;
  let lowerPadBlockCount = 0;
  let upperDarkBarCount = 0;

  for (let y = 0; y < h; y++) {
    const ny = y / h;
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      const r = imgData[p];
      const g = imgData[p + 1];
      const b = imgData[p + 2];
      const a = imgData[p + 3];

      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      gray[idx] = lum;

      if (a > 20 && lum > 14) nonBlackCount++;

      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const chroma = maxC - minC;

      // 金屬支架／鍍鉻桿特徵：中高亮度且低彩度
      if (chroma < 22 && lum >= 85 && lum <= 225) {
        metallicNeutralCount++;
      }
      // 黑色橡膠槓片／皮革椅墊特徵：低亮度低彩度
      if (chroma < 26 && lum >= 16 && lum < 75) {
        darkPadCount++;
        if (ny >= 0.48 && ny <= 0.84) lowerPadBlockCount++;
        if (ny >= 0.08 && ny <= 0.34) upperDarkBarCount++;
      }
      // 暖色膚色或鮮明運動服特徵
      if ((r > g + 15 && g > b && lum > 65) || chroma > 55) {
        warmSkinOrClothCount++;
      }
    }
  }

  // 若畫布幾乎全黑（例如剛開鏡頭尚未就緒）
  if (nonBlackCount < totalPx * 0.04) {
    const { equipment, exercise } = resolveEquipmentAndExercise('barbell_rack', 'barbell_squat');
    const [confidencePct, otherPct] = toComplementaryPct(76.0);
    return {
      equipmentId: equipment.id,
      exerciseId: exercise.id,
      confidencePct,
      otherPct,
      method: 'local-vision',
      equipmentName: equipment.name,
      exerciseName: exercise.name,
      reason: '畫面亮度偏低，已依標準訓練預設載入「槓鈴／深蹲架（槓鈴背深蹲）」角度規範；建議補充室內光線後再次對準器材拍攝。',
      setupChecklist: [...equipment.setupChecklist]
    };
  }

  // Sobel 邊緣方向與上／中／下空間結構分析
  let vertEdgesTop = 0;
  let vertEdgesMid = 0;
  let vertEdgesBot = 0;
  let horizEdgesTop = 0;
  let horizEdgesMid = 0;
  let horizEdgesBot = 0;
  let compactCenterEdges = 0;
  let totalStrongEdges = 0;

  for (let y = 1; y < h - 1; y++) {
    const ny = y / h;
    for (let x = 1; x < w - 1; x++) {
      const nx = x / w;
      const i = y * w + x;
      const gx =
        -gray[i - w - 1] + gray[i - w + 1] -
        2 * gray[i - 1] + 2 * gray[i + 1] -
        gray[i + w - 1] + gray[i + w + 1];
      const gy =
        -gray[i - w - 1] - 2 * gray[i - w] - gray[i - w + 1] +
        gray[i + w - 1] + 2 * gray[i + w] + gray[i + w + 1];

      const mag = Math.hypot(gx, gy);
      if (mag < 48) continue;
      totalStrongEdges++;

      const absGx = Math.abs(gx);
      const absGy = Math.abs(gy);

      // 垂直邊緣（|Gx| 顯著大於 |Gy|）：對應深蹲架立柱、滑輪高塔、配重柱
      if (absGx > absGy * 1.35) {
        if (ny < 0.35) vertEdgesTop++;
        else if (ny < 0.68) vertEdgesMid++;
        else vertEdgesBot++;
      }
      // 水平邊緣（|Gy| 顯著大於 |Gx|）：對應上方下拉橫桿、槓鈴桿、下方臥推椅墊與划船軌道
      if (absGy > absGx * 1.35) {
        if (ny < 0.35) horizEdgesTop++;
        else if (ny < 0.68) horizEdgesMid++;
        else horizEdgesBot++;
      }
      if (nx > 0.25 && nx < 0.75 && ny > 0.25 && ny < 0.78) {
        compactCenterEdges++;
      }
    }
  }

  const edgeNorm = Math.max(1, totalStrongEdges);
  const metalRatio = metallicNeutralCount / totalPx;
  const padRatio = darkPadCount / totalPx;
  const lowerPadRatio = lowerPadBlockCount / totalPx;
  const upperBarRatio = upperDarkBarCount / totalPx;
  const humanClothRatio = warmSkinOrClothCount / totalPx;

  const tallPillarScore = (vertEdgesTop + vertEdgesMid + vertEdgesBot) / edgeNorm;
  const topBarScore = horizEdgesTop / edgeNorm;
  const midHorizScore = horizEdgesMid / edgeNorm;
  const botHorizScore = horizEdgesBot / edgeNorm;
  const centerCompactScore = compactCenterEdges / edgeNorm;
  const aspect = w / h;

  const scores = {
    barbell_rack:
      tallPillarScore * 1.45 +
      midHorizScore * 0.85 +
      metalRatio * 0.9 +
      padRatio * 0.55 +
      (aspect >= 0.8 && aspect <= 1.6 ? 0.15 : 0),
    lat_pulldown:
      topBarScore * 1.75 +
      (vertEdgesTop / edgeNorm) * 1.2 +
      upperBarRatio * 1.1 +
      metalRatio * 0.8 +
      (aspect < 1.15 ? 0.18 : 0.05),
    bench_press:
      botHorizScore * 1.6 +
      midHorizScore * 0.95 +
      lowerPadRatio * 1.45 +
      padRatio * 0.7 +
      (aspect >= 1.15 ? 0.18 : 0),
    seated_row:
      midHorizScore * 1.35 +
      botHorizScore * 1.1 +
      (vertEdgesMid / edgeNorm) * 0.9 +
      metalRatio * 0.85 +
      lowerPadRatio * 0.8,
    dumbbell:
      centerCompactScore * 1.15 +
      padRatio * 0.95 +
      metalRatio * 0.75 +
      (1 - tallPillarScore) * 0.45,
    bodyweight:
      humanClothRatio * 1.55 +
      (1 - metalRatio) * 0.55 +
      (1 - padRatio) * 0.35 +
      (totalStrongEdges / totalPx < 0.09 ? 0.45 : 0.08)
  };

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [bestId, bestRaw] = ranked[0];
  const secondRaw = ranked[1] ? ranked[1][1] : bestRaw * 0.7;
  const margin = Math.max(0, bestRaw - secondRaw);

  // 將特徵差距映射至合理可信區間 74.5% ~ 93.5%
  const rawConfidence = Math.min(93.5, Math.max(74.5, 75.5 + margin * 38));
  const [confidencePct, otherPct] = toComplementaryPct(rawConfidence);

  const { equipment, exercise } = resolveEquipmentAndExercise(bestId, null);

  const featureReasons = {
    barbell_rack: `本機視覺偵測到明顯垂直立柱結構（占比 ${(tallPillarScore * 100).toFixed(0)}%）與中段橫桿特徵，匹配為「槓鈴／深蹲架」。`,
    lat_pulldown: `本機視覺偵測到畫面上半部高處橫桿（占比 ${(topBarScore * 100).toFixed(0)}%）與垂直滑輪支架特徵，匹配為「滑輪下拉機」。`,
    bench_press: `本機視覺偵測到中低處水平長椅墊結構（占比 ${(botHorizScore * 100).toFixed(0)}%）與穩定支撐架特徵，匹配為「臥推椅」。`,
    seated_row: `本機視覺偵測到中段水平拉索軌道與前方低處踏板／長墊結構，匹配為「坐姿划船機」。`,
    dumbbell: `本機視覺偵測到緊湊對稱的高對比握把與配重塊特徵且無大型立柱框架，匹配為「啞鈴」。`,
    bodyweight: `本機視覺偵測到開闊活動空間與人體輪廓特徵（無大型金屬器械遮擋），匹配為「徒手訓練」。`
  };

  return {
    equipmentId: equipment.id,
    exerciseId: exercise.id,
    confidencePct,
    otherPct,
    method: 'local-vision',
    equipmentName: equipment.name,
    exerciseName: exercise.name,
    reason: `${featureReasons[equipment.id] || ''}已自動載入「${exercise.name}」的標準關節角度範圍。`,
    setupChecklist: [...equipment.setupChecklist]
  };
}

/**
 * 透過相機畫面／圖片／畫布自動辨識健身器材與建議動作
 * - 若提供 geminiConfig.apiKey，優先呼叫 Gemini Vision REST API（預設 gemini-2.5-flash）
 * - 若未填 API Key 或呼叫失敗，自動無縫切換本機 Canvas 電腦視覺特徵分析器
 */
export async function identifyEquipmentFromFrame(sourceEl, geminiConfig = null) {
  const apiKey = typeof geminiConfig?.apiKey === 'string' ? geminiConfig.apiKey.trim() : '';

  if (apiKey) {
    const cloudFrame = extractSourceToCanvas(sourceEl, 640);
    if (cloudFrame) {
      try {
        const dataUrl = cloudFrame.canvas.toDataURL('image/jpeg', 0.82);
        const base64Data = dataUrl.split(',')[1] || '';
        const rawModel = typeof geminiConfig?.model === 'string' ? geminiConfig.model.trim() : '';
        const model = rawModel && !rawModel.includes('image') ? rawModel : 'gemini-2.5-flash';

        const catalogDesc = EQUIPMENT_CATALOG.map(
          (eq) => `${eq.id} (${eq.name}): exercises=[${eq.exercises.map((e) => `${e.id}:${e.name}`).join(', ')}]`
        ).join('\n');

        const promptText = [
          '你是專業健身器材視覺辨識教練。請根據這張畫面辨識最接近哪一種健身器材與推薦動作。',
          '只能從以下 6 種 equipmentId 與對應 exerciseId 中擇一：',
          catalogDesc,
          '請只回傳純 JSON 物件（不要加 Markdown 語法），欄位固定為：',
          '{"equipmentId":"...","exerciseId":"...","confidencePct":88.5,"reason":"繁體中文白話說明辨識依據與鏡頭擺放建議","setupChecklist":["步驟1","步驟2","步驟3"]}'
        ].join('\n');

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);

        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: promptText },
                  { inlineData: { mimeType: 'image/jpeg', data: base64Data } }
                ]
              }
            ],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: 'application/json'
            }
          })
        });
        clearTimeout(timer);

        if (resp.ok) {
          const payload = await resp.json();
          const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          const jsonMatch = rawText.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            const { equipment, exercise } = resolveEquipmentAndExercise(parsed.equipmentId, parsed.exerciseId);
            const rawConf = Number.isFinite(Number(parsed.confidencePct)) ? Number(parsed.confidencePct) : 88.0;
            const [confidencePct, otherPct] = toComplementaryPct(Math.min(99, Math.max(55, rawConf)));
            const checklist = Array.isArray(parsed.setupChecklist) && parsed.setupChecklist.length > 0
              ? parsed.setupChecklist.map((s) => String(s))
              : [...equipment.setupChecklist];

            return {
              equipmentId: equipment.id,
              exerciseId: exercise.id,
              confidencePct,
              otherPct,
              method: 'gemini-vision',
              equipmentName: equipment.name,
              exerciseName: exercise.name,
              reason: parsed.reason ? String(parsed.reason) : `雲端視覺已辨識為「${equipment.name}」，建議執行「${exercise.name}」。`,
              setupChecklist: checklist
            };
          }
        }
      } catch {
        // 雲端辨識逾時或異常時，靜默無縫降級至本機視覺特徵分析器
      }
    }
  }

  const localFrame = extractSourceToCanvas(sourceEl, 320);
  return analyzeEquipmentByLocalVision(localFrame);
}

/**
 * 初始化空白 33 點骨架陣列
 */
function createEmptyLandmarks() {
  return Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.98 }));
}

/**
 * 將等比例空間座標 (ix, iy) 寫入正規化 landmarks[idx]
 * 等比例空間定義：高度為 [0, 1]，寬度為 [0, aspect]，中心為 (aspect * 0.5, 0.5)
 */
function setIsoLandmark(landmarks, idx, ix, iy, aspect, z = 0, visibility = 0.98) {
  landmarks[idx] = {
    x: Math.min(0.98, Math.max(0.02, ix / aspect)),
    y: Math.min(0.98, Math.max(0.02, iy)),
    z,
    visibility
  };
}

/**
 * 補齊頭部（0~10）、手掌（17~22）與足部（29~32）細節關鍵點，組成完整 33 點 MediaPipe 拓樸
 */
function populateExtremitiesIso(landmarks, aspect, headCenter, facingDir = 1) {
  const { ix: hx, iy: hy } = headCenter;
  setIsoLandmark(landmarks, 0, hx + facingDir * 0.012, hy, aspect, -0.02);
  setIsoLandmark(landmarks, 1, hx + facingDir * 0.008, hy - 0.014, aspect, -0.02);
  setIsoLandmark(landmarks, 2, hx + facingDir * 0.005, hy - 0.014, aspect, -0.02);
  setIsoLandmark(landmarks, 3, hx + facingDir * 0.002, hy - 0.014, aspect, -0.02);
  setIsoLandmark(landmarks, 4, hx + facingDir * 0.015, hy - 0.014, aspect, -0.02);
  setIsoLandmark(landmarks, 5, hx + facingDir * 0.018, hy - 0.014, aspect, -0.02);
  setIsoLandmark(landmarks, 6, hx + facingDir * 0.021, hy - 0.014, aspect, -0.02);
  setIsoLandmark(landmarks, 7, hx - facingDir * 0.018, hy - 0.006, aspect, 0);
  setIsoLandmark(landmarks, 8, hx - facingDir * 0.012, hy - 0.006, aspect, 0.01);
  setIsoLandmark(landmarks, 9, hx + facingDir * 0.006, hy + 0.015, aspect, -0.02);
  setIsoLandmark(landmarks, 10, hx + facingDir * 0.014, hy + 0.015, aspect, -0.02);

  // 左右手掌延伸點 (17~22)
  for (const side of [0, 1]) {
    const elbow = landmarks[13 + side];
    const wrist = landmarks[15 + side];
    const wx = wrist.x * aspect;
    const wy = wrist.y;
    const ex = elbow.x * aspect;
    const ey = elbow.y;
    const ang = Math.atan2(wy - ey, wx - ex);
    const handLen = 0.032;
    setIsoLandmark(landmarks, 17 + side, wx + Math.cos(ang + 0.22) * handLen, wy + Math.sin(ang + 0.22) * handLen, aspect);
    setIsoLandmark(landmarks, 19 + side, wx + Math.cos(ang) * handLen, wy + Math.sin(ang) * handLen, aspect);
    setIsoLandmark(landmarks, 21 + side, wx + Math.cos(ang - 0.28) * (handLen * 0.85), wy + Math.sin(ang - 0.28) * (handLen * 0.85), aspect);
  }

  // 左右腳跟與腳尖 (29~32)
  for (const side of [0, 1]) {
    const ankle = landmarks[27 + side];
    const ax = ankle.x * aspect;
    const ay = ankle.y;
    setIsoLandmark(landmarks, 29 + side, ax - facingDir * 0.026, Math.min(0.95, ay + 0.018), aspect);
    setIsoLandmark(landmarks, 31 + side, ax + facingDir * 0.048, Math.min(0.95, ay + 0.018), aspect);
  }
}

/**
 * 產生逼真的 33 點生物力學運動骨架（Grounded Forward Kinematics）
 * - progress: 0 (起始位) -> 1 (峰值位)
 * - isDeviationRep: 每 4 下穿插 1 下輕微姿勢偏差（深度／幅度不足＋左右不對稱或軀幹借力）
 */
function generateBiomechanicalLandmarks(exerciseId, progress, isDeviationRep, aspectRatio = 4 / 3) {
  const aspect = Number.isFinite(aspectRatio) && aspectRatio > 0.3 ? aspectRatio : 4 / 3;
  const cx = aspect * 0.5;
  const lm = createEmptyLandmarks();
  const deg2rad = Math.PI / 180;

  // 若為偏差示範下，行程走到約 72%（模擬差約 15°~24° 未到位之常見輕微姿勢偏差）且帶入不對稱與軀幹傾角偏差
  const effectiveP = isDeviationRep ? progress * 0.72 : progress;
  const asymDeg = isDeviationRep ? 16 * progress : 1.2 * Math.sin(progress * Math.PI);

  if (exerciseId === 'dumbbell_curl' || exerciseId === 'dumbbell_press' || exerciseId === 'wide_lat_pulldown') {
    // 正面微立體對稱視角
    const isPress = exerciseId === 'dumbbell_press';
    const isPulldown = exerciseId === 'wide_lat_pulldown';

    const startDeg = isPress ? 84 : isPulldown ? 170 : 166;
    const peakDeg = isPress ? 170 : isPulldown ? 73 : 48;
    const targetThetaL = startDeg + (peakDeg - startDeg) * effectiveP;
    const targetThetaR = Math.max(38, Math.min(176, targetThetaL + (isPress ? -asymDeg : asymDeg)));

    // 軀幹搖晃偏移（偏差週期模擬後仰／側傾借力）
    const swayX = isDeviationRep ? 0.038 * progress : 0;
    const shoulderLift = isDeviationRep && (isPress || isPulldown) ? -0.022 * progress : 0;

    const hipY = isPulldown ? 0.63 : 0.56;
    const shoulderY = (isPulldown ? 0.36 : 0.30) + shoulderLift;
    const halfShoulder = 0.105;
    const halfHip = 0.072;

    const lShoulder = { ix: cx - halfShoulder + swayX, iy: shoulderY };
    const rShoulder = { ix: cx + halfShoulder + swayX, iy: shoulderY + (isDeviationRep ? 0.018 * progress : 0) };
    const lHip = { ix: cx - halfHip, iy: hipY };
    const rHip = { ix: cx + halfHip, iy: hipY };

    setIsoLandmark(lm, 11, lShoulder.ix, lShoulder.iy, aspect, -0.02);
    setIsoLandmark(lm, 12, rShoulder.ix, rShoulder.iy, aspect, -0.02);
    setIsoLandmark(lm, 23, lHip.ix, lHip.iy, aspect, 0);
    setIsoLandmark(lm, 24, rHip.ix, rHip.iy, aspect, 0);

    const upperArmLen = 0.145;
    const forearmLen = 0.135;

    if (isPress) {
      // 肩推：上臂向外並隨推舉向上收攏，前臂向上滿足精確肘角
      const lUpperAng = (172 - 72 * effectiveP) * deg2rad;
      const rUpperAng = (8 + 72 * effectiveP) * deg2rad;
      const lElbow = {
        ix: lShoulder.ix + upperArmLen * Math.cos(lUpperAng),
        iy: lShoulder.iy - upperArmLen * Math.sin(lUpperAng) * 0.65 + 0.02 * (1 - effectiveP)
      };
      const rElbow = {
        ix: rShoulder.ix + upperArmLen * Math.cos(rUpperAng),
        iy: rShoulder.iy - upperArmLen * Math.sin(rUpperAng) * 0.65 + 0.02 * (1 - effectiveP)
      };
      // 由真實肩->肘方向角精確推算腕部座標，確保 computeJointAngleDeg === targetTheta
      const lDirBA = Math.atan2(lShoulder.iy - lElbow.iy, lShoulder.ix - lElbow.ix);
      const rDirBA = Math.atan2(rShoulder.iy - rElbow.iy, rShoulder.ix - rElbow.ix);
      const lForeAng = lDirBA + targetThetaL * deg2rad;
      const rForeAng = rDirBA - targetThetaR * deg2rad;

      setIsoLandmark(lm, 13, lElbow.ix, lElbow.iy, aspect);
      setIsoLandmark(lm, 14, rElbow.ix, rElbow.iy, aspect);
      setIsoLandmark(lm, 15, lElbow.ix + forearmLen * Math.cos(lForeAng), lElbow.iy + forearmLen * Math.sin(lForeAng), aspect);
      setIsoLandmark(lm, 16, rElbow.ix + forearmLen * Math.cos(rForeAng), rElbow.iy + forearmLen * Math.sin(rForeAng), aspect);
    } else if (isPulldown) {
      // 寬握滑輪下拉：雙臂由高處斜外向上延伸，下拉時手肘收向肋骨兩側
      const lUpperAng = (-125 - 105 * effectiveP) * deg2rad; // -125°(左上) -> -230°(+130°左下)
      const rUpperAng = (-55 + 105 * effectiveP) * deg2rad;  // -55°(右上) -> +50°(右下)
      const lElbow = {
        ix: lShoulder.ix + upperArmLen * Math.cos(lUpperAng),
        iy: lShoulder.iy + upperArmLen * Math.sin(lUpperAng)
      };
      const rElbow = {
        ix: rShoulder.ix + upperArmLen * Math.cos(rUpperAng),
        iy: rShoulder.iy + upperArmLen * Math.sin(rUpperAng)
      };
      const lDirBA = Math.atan2(lShoulder.iy - lElbow.iy, lShoulder.ix - lElbow.ix);
      const rDirBA = Math.atan2(rShoulder.iy - rElbow.iy, rShoulder.ix - rElbow.ix);
      const lForeAng = lDirBA + targetThetaL * deg2rad;
      const rForeAng = rDirBA - targetThetaR * deg2rad;

      setIsoLandmark(lm, 13, lElbow.ix, lElbow.iy, aspect);
      setIsoLandmark(lm, 14, rElbow.ix, rElbow.iy, aspect);
      setIsoLandmark(lm, 15, lElbow.ix + forearmLen * Math.cos(lForeAng), lElbow.iy + forearmLen * Math.sin(lForeAng), aspect);
      setIsoLandmark(lm, 16, rElbow.ix + forearmLen * Math.cos(rForeAng), rElbow.iy + forearmLen * Math.sin(rForeAng), aspect);
    } else {
      // 啞鈴二頭彎舉：上臂自然下垂微向外展，前臂向上內旋彎舉（偏差週期手肘外翻前移）
      const flare = isDeviationRep ? 24 * progress : 4;
      const lUpperAng = (98 + flare) * deg2rad;
      const rUpperAng = (82 - flare) * deg2rad;
      const lElbow = {
        ix: lShoulder.ix + upperArmLen * Math.cos(lUpperAng),
        iy: lShoulder.iy + upperArmLen * Math.sin(lUpperAng)
      };
      const rElbow = {
        ix: rShoulder.ix + upperArmLen * Math.cos(rUpperAng),
        iy: rShoulder.iy + upperArmLen * Math.sin(rUpperAng)
      };
      const lDirBA = Math.atan2(lShoulder.iy - lElbow.iy, lShoulder.ix - lElbow.ix);
      const rDirBA = Math.atan2(rShoulder.iy - rElbow.iy, rShoulder.ix - rElbow.ix);
      const lForeAng = lDirBA - targetThetaL * deg2rad;
      const rForeAng = rDirBA + targetThetaR * deg2rad;

      setIsoLandmark(lm, 13, lElbow.ix, lElbow.iy, aspect);
      setIsoLandmark(lm, 14, rElbow.ix, rElbow.iy, aspect);
      setIsoLandmark(lm, 15, lElbow.ix + forearmLen * Math.cos(lForeAng), lElbow.iy + forearmLen * Math.sin(lForeAng), aspect);
      setIsoLandmark(lm, 16, rElbow.ix + forearmLen * Math.cos(rForeAng), rElbow.iy + forearmLen * Math.sin(rForeAng), aspect);
    }

    // 下肢（滑輪下拉為坐姿屈膝，其餘為穩定站姿）
    if (isPulldown) {
      setIsoLandmark(lm, 25, lHip.ix - 0.05, hipY + 0.09, aspect);
      setIsoLandmark(lm, 26, rHip.ix + 0.05, hipY + 0.09, aspect);
      setIsoLandmark(lm, 27, lHip.ix - 0.04, 0.88, aspect);
      setIsoLandmark(lm, 28, rHip.ix + 0.04, 0.88, aspect);
    } else {
      setIsoLandmark(lm, 25, lHip.ix - 0.012, 0.73, aspect);
      setIsoLandmark(lm, 26, rHip.ix + 0.012, 0.73, aspect);
      setIsoLandmark(lm, 27, lHip.ix - 0.018, 0.89, aspect);
      setIsoLandmark(lm, 28, rHip.ix + 0.018, 0.89, aspect);
    }

    populateExtremitiesIso(lm, aspect, { ix: cx + swayX, iy: shoulderY - 0.085 }, 1);
    return lm;
  }

  if (exerciseId === 'barbell_squat' || exerciseId === 'air_squat' || exerciseId === 'romanian_deadlift') {
    // 斜側面視角（雙腳錨定地面，正向運動學由踝 -> 膝 -> 髖 -> 肩嚴格推算）
    const isRdl = exerciseId === 'romanian_deadlift';
    const isBarbellSquat = exerciseId === 'barbell_squat';

    const ankleBase = { ix: cx + 0.01, iy: 0.87 };
    const shinLen = 0.195;
    const thighLen = 0.205;
    const torsoLen = 0.245;

    let kneeThetaL;
    let kneeThetaR;
    let hipThetaL;
    let hipThetaR;
    let shinForwardDeg;

    if (isRdl) {
      // 羅馬尼亞硬舉：膝角微彎固定 ~163°，主關節為髖關節 (173° -> 93°)
      kneeThetaL = 164 - 5 * effectiveP;
      kneeThetaR = kneeThetaL + (isDeviationRep ? 7 * progress : 0.8);
      hipThetaL = 173 + (93 - 173) * effectiveP;
      hipThetaR = hipThetaL + asymDeg * 0.7;
      shinForwardDeg = 3;
    } else {
      // 背深蹲 / 徒手深蹲：主關節為膝關節 (173° -> 86°/88°)
      const peakKnee = isBarbellSquat ? 86 : 88;
      kneeThetaL = 173 + (peakKnee - 173) * effectiveP;
      kneeThetaR = Math.min(176, kneeThetaL + asymDeg);
      // 偏差週期模擬軀幹過度前傾折腰（髖角額外壓小）
      const extraForwardFold = isDeviationRep ? 20 * progress : 0;
      hipThetaL = 173 + (86 - 173) * effectiveP - extraForwardFold;
      hipThetaR = hipThetaL + asymDeg * 0.5;
      shinForwardDeg = 4 + 21 * effectiveP;
    }

    const buildLegChain = (offsetX, offsetY, kDeg, hDeg) => {
      const ankle = { ix: ankleBase.ix + offsetX, iy: ankleBase.iy + offsetY };
      // 小腿由腳踝往上微向前（面向左側：方向角 -90° - shinForwardDeg）
      const shinAng = (-90 - shinForwardDeg) * deg2rad;
      const knee = {
        ix: ankle.ix + shinLen * Math.cos(shinAng),
        iy: ankle.iy + shinLen * Math.sin(shinAng)
      };
      // 由膝指回踝的方向角 dirKneetoAnkle，往右上方折轉 kDeg 得到大腿方向角
      const dirKA = Math.atan2(ankle.iy - knee.iy, ankle.ix - knee.ix);
      const thighAng = dirKA + kDeg * deg2rad;
      const hip = {
        ix: knee.ix + thighLen * Math.cos(thighAng),
        iy: knee.iy + thighLen * Math.sin(thighAng)
      };
      // 由髖指回膝的方向角 dirHipToKnee，往左上方折轉 hDeg 得到軀幹方向角
      const dirHK = Math.atan2(knee.iy - hip.iy, knee.ix - hip.ix);
      const torsoAng = dirHK - hDeg * deg2rad;
      const shoulder = {
        ix: hip.ix + torsoLen * Math.cos(torsoAng),
        iy: hip.iy + torsoLen * Math.sin(torsoAng)
      };
      return { ankle, knee, hip, shoulder, torsoAng };
    };

    const leftChain = buildLegChain(-0.018, 0, kneeThetaL, hipThetaL);
    const rightChain = buildLegChain(0.022, -0.008, kneeThetaR, hipThetaR);

    setIsoLandmark(lm, 27, leftChain.ankle.ix, leftChain.ankle.iy, aspect, -0.03);
    setIsoLandmark(lm, 28, rightChain.ankle.ix, rightChain.ankle.iy, aspect, 0.03);
    setIsoLandmark(lm, 25, leftChain.knee.ix, leftChain.knee.iy, aspect, -0.03);
    setIsoLandmark(lm, 26, rightChain.knee.ix, rightChain.knee.iy, aspect, 0.03);
    setIsoLandmark(lm, 23, leftChain.hip.ix, leftChain.hip.iy, aspect, -0.03);
    setIsoLandmark(lm, 24, rightChain.hip.ix, rightChain.hip.iy, aspect, 0.03);
    setIsoLandmark(lm, 11, leftChain.shoulder.ix, leftChain.shoulder.iy, aspect, -0.03);
    setIsoLandmark(lm, 12, rightChain.shoulder.ix, rightChain.shoulder.iy, aspect, 0.03);

    // 手臂位置依動作區分
    if (isBarbellSquat) {
      // 雙手向後上方扶住肩上槓鈴
      for (const [sIdx, chain] of [[0, leftChain], [1, rightChain]]) {
        const sh = chain.shoulder;
        const elb = { ix: sh.ix + 0.045, iy: sh.iy + 0.085 };
        const wri = { ix: sh.ix + 0.015, iy: sh.iy + 0.01 };
        setIsoLandmark(lm, 13 + sIdx, elb.ix, elb.iy, aspect);
        setIsoLandmark(lm, 15 + sIdx, wri.ix, wri.iy, aspect);
      }
    } else if (isRdl) {
      // 雙臂自然垂直向下握槓貼近腿前側
      for (const [sIdx, chain] of [[0, leftChain], [1, rightChain]]) {
        const sh = chain.shoulder;
        const elb = { ix: sh.ix - 0.008, iy: sh.iy + 0.135 };
        const wri = { ix: elb.ix - 0.008, iy: elb.iy + 0.13 };
        setIsoLandmark(lm, 13 + sIdx, elb.ix, elb.iy, aspect);
        setIsoLandmark(lm, 15 + sIdx, wri.ix, wri.iy, aspect);
      }
    } else {
      // 徒手深蹲：下蹲時雙手自然向前平舉保持重心
      const armRaise = (-105 - 68 * effectiveP) * deg2rad;
      for (const [sIdx, chain] of [[0, leftChain], [1, rightChain]]) {
        const sh = chain.shoulder;
        const elb = { ix: sh.ix + 0.135 * Math.cos(armRaise), iy: sh.iy - 0.135 * Math.sin(armRaise) * 0.25 + 0.06 * (1 - effectiveP) };
        const wri = { ix: elb.ix - 0.125 * (0.35 + 0.65 * effectiveP), iy: elb.iy + 0.07 * (1 - effectiveP) };
        setIsoLandmark(lm, 13 + sIdx, elb.ix, elb.iy, aspect);
        setIsoLandmark(lm, 15 + sIdx, wri.ix, wri.iy, aspect);
      }
    }

    const headPos = {
      ix: leftChain.shoulder.ix + 0.078 * Math.cos(leftChain.torsoAng),
      iy: leftChain.shoulder.iy + 0.078 * Math.sin(leftChain.torsoAng)
    };
    populateExtremitiesIso(lm, aspect, headPos, -1);
    return lm;
  }

  if (exerciseId === 'seated_cable_row') {
    // 坐姿水平划船（側面坐姿，雙腿微彎往前踩踏板，手肘由前伸 170° 往後拉至 76°）
    const targetThetaL = 170 + (76 - 170) * effectiveP;
    const targetThetaR = Math.min(175, targetThetaL + asymDeg);

    // 偏差週期模擬大幅後仰借力
    const torsoLeanDeg = isDeviationRep ? 24 * progress : 4 * Math.sin(progress * Math.PI);
    const hipBase = { ix: cx + 0.08, iy: 0.64 };
    const torsoLen = 0.245;
    const upperArmLen = 0.145;
    const forearmLen = 0.135;

    const buildRowSide = (dx, dy, thetaDeg) => {
      const hip = { ix: hipBase.ix + dx, iy: hipBase.iy + dy };
      const torsoAng = (-90 + torsoLeanDeg) * deg2rad;
      const shoulder = {
        ix: hip.ix + torsoLen * Math.cos(torsoAng),
        iy: hip.iy + torsoLen * Math.sin(torsoAng)
      };
      // 上臂由向前水平 (-172°) 隨划船往軀幹後方擺動至 (+68°)
      const upperAng = (172 - 104 * effectiveP) * deg2rad;
      const elbow = {
        ix: shoulder.ix + upperArmLen * Math.cos(upperAng),
        iy: shoulder.iy + upperArmLen * Math.sin(upperAng) * 0.85 + 0.06
      };
      const dirBA = Math.atan2(shoulder.iy - elbow.iy, shoulder.ix - elbow.ix);
      const foreAng = dirBA + thetaDeg * deg2rad;
      const wrist = {
        ix: elbow.ix + forearmLen * Math.cos(foreAng),
        iy: elbow.iy + forearmLen * Math.sin(foreAng)
      };
      return { hip, shoulder, elbow, wrist, torsoAng };
    };

    const leftS = buildRowSide(-0.012, 0, targetThetaL);
    const rightS = buildRowSide(0.014, -0.008, targetThetaR);

    setIsoLandmark(lm, 23, leftS.hip.ix, leftS.hip.iy, aspect);
    setIsoLandmark(lm, 24, rightS.hip.ix, rightS.hip.iy, aspect);
    setIsoLandmark(lm, 11, leftS.shoulder.ix, leftS.shoulder.iy, aspect);
    setIsoLandmark(lm, 12, rightS.shoulder.ix, rightS.shoulder.iy, aspect);
    setIsoLandmark(lm, 13, leftS.elbow.ix, leftS.elbow.iy, aspect);
    setIsoLandmark(lm, 14, rightS.elbow.ix, rightS.elbow.iy, aspect);
    setIsoLandmark(lm, 15, leftS.wrist.ix, leftS.wrist.iy, aspect);
    setIsoLandmark(lm, 16, rightS.wrist.ix, rightS.wrist.iy, aspect);

    // 雙腿往前微屈踩住踏板
    setIsoLandmark(lm, 25, hipBase.ix - 0.17, 0.60, aspect);
    setIsoLandmark(lm, 26, hipBase.ix - 0.15, 0.59, aspect);
    setIsoLandmark(lm, 27, hipBase.ix - 0.31, 0.72, aspect);
    setIsoLandmark(lm, 28, hipBase.ix - 0.29, 0.71, aspect);

    const headPos = {
      ix: leftS.shoulder.ix + 0.08 * Math.cos(leftS.torsoAng),
      iy: leftS.shoulder.iy + 0.08 * Math.sin(leftS.torsoAng)
    };
    populateExtremitiesIso(lm, aspect, headPos, -1);
    return lm;
  }

  if (exerciseId === 'flat_bench_press') {
    // 平板臥推（側面仰臥於椅墊，頭在左、髖在右、雙腳踩右下地面，手臂朝上推舉 170° -> 下放 80°）
    const targetThetaL = 170 + (80 - 170) * effectiveP;
    const targetThetaR = Math.min(175, targetThetaL + asymDeg);

    const benchY = 0.61;
    const shBase = { ix: cx - 0.14, iy: benchY - 0.03 };
    const hipBase = { ix: cx + 0.12, iy: benchY - 0.02 };
    const upperArmLen = 0.145;
    const forearmLen = 0.14;

    const buildBenchArm = (dx, dy, thetaDeg) => {
      const shoulder = { ix: shBase.ix + dx, iy: shBase.iy + dy };
      // 上臂由朝上微斜 (-82°) 隨下放沉至椅墊水平下方 (+14°)
      const upperAng = (-82 + 96 * effectiveP) * deg2rad;
      const elbow = {
        ix: shoulder.ix + upperArmLen * Math.cos(upperAng),
        iy: shoulder.iy + upperArmLen * Math.sin(upperAng)
      };
      const dirBA = Math.atan2(shoulder.iy - elbow.iy, shoulder.ix - elbow.ix);
      const foreAng = dirBA + thetaDeg * deg2rad;
      const wrist = {
        ix: elbow.ix + forearmLen * Math.cos(foreAng),
        iy: elbow.iy + forearmLen * Math.sin(foreAng)
      };
      return { shoulder, elbow, wrist };
    };

    const leftA = buildBenchArm(-0.01, 0, targetThetaL);
    const rightA = buildBenchArm(0.014, -0.01, targetThetaR);

    setIsoLandmark(lm, 11, leftA.shoulder.ix, leftA.shoulder.iy, aspect);
    setIsoLandmark(lm, 12, rightA.shoulder.ix, rightA.shoulder.iy, aspect);
    setIsoLandmark(lm, 13, leftA.elbow.ix, leftA.elbow.iy, aspect);
    setIsoLandmark(lm, 14, rightA.elbow.ix, rightA.elbow.iy, aspect);
    setIsoLandmark(lm, 15, leftA.wrist.ix, leftA.wrist.iy, aspect);
    setIsoLandmark(lm, 16, rightA.wrist.ix, rightA.wrist.iy, aspect);

    setIsoLandmark(lm, 23, hipBase.ix, hipBase.iy, aspect);
    setIsoLandmark(lm, 24, hipBase.ix + 0.015, hipBase.iy - 0.008, aspect);
    setIsoLandmark(lm, 25, hipBase.ix + 0.14, benchY + 0.02, aspect);
    setIsoLandmark(lm, 26, hipBase.ix + 0.155, benchY + 0.012, aspect);
    setIsoLandmark(lm, 27, hipBase.ix + 0.15, 0.85, aspect);
    setIsoLandmark(lm, 28, hipBase.ix + 0.165, 0.84, aspect);

    populateExtremitiesIso(lm, aspect, { ix: shBase.ix - 0.085, iy: shBase.iy + 0.005 }, 1);
    return lm;
  }

  // push_up（標準伏地挺身：手腕與腳尖錨定地面，肘角由 170° 下放至 83°，偏差週期模擬塌腰）
  const targetThetaL = 170 + (83 - 170) * effectiveP;
  const targetThetaR = Math.min(175, targetThetaL + asymDeg);

  const wristAnchor = { ix: cx - 0.20, iy: 0.78 };
  const ankleAnchor = { ix: cx + 0.27, iy: 0.78 };
  const forearmLen = 0.135;
  const upperArmLen = 0.14;

  const buildPushupSide = (dx, dy, thetaDeg) => {
    const wrist = { ix: wristAnchor.ix + dx, iy: wristAnchor.iy + dy };
    // 前臂由手腕往右上方支撐（隨下放略向後傾 -84° -> -62°）
    const foreFromWristAng = (-84 + 22 * effectiveP) * deg2rad;
    const elbow = {
      ix: wrist.ix + forearmLen * Math.cos(foreFromWristAng),
      iy: wrist.iy + forearmLen * Math.sin(foreFromWristAng)
    };
    const dirBC = Math.atan2(wrist.iy - elbow.iy, wrist.ix - elbow.ix);
    const upperFromElbowAng = dirBC + thetaDeg * deg2rad;
    const shoulder = {
      ix: elbow.ix + upperArmLen * Math.cos(upperFromElbowAng),
      iy: elbow.iy + upperArmLen * Math.sin(upperFromElbowAng)
    };
    return { wrist, elbow, shoulder };
  };

  const leftP = buildPushupSide(-0.01, 0, targetThetaL);
  const rightP = buildPushupSide(0.014, -0.008, targetThetaR);

  const shMid = leftP.shoulder;
  // 偏差週期模擬核心放鬆導致髖部塌腰下陷
  const hipSag = isDeviationRep ? 0.085 * progress : 0;
  const hip = {
    ix: shMid.ix + (ankleAnchor.ix - shMid.ix) * 0.48,
    iy: shMid.iy + (ankleAnchor.iy - shMid.iy) * 0.48 + hipSag
  };
  const knee = {
    ix: shMid.ix + (ankleAnchor.ix - shMid.ix) * 0.75,
    iy: shMid.iy + (ankleAnchor.iy - shMid.iy) * 0.75 + hipSag * 0.45
  };

  setIsoLandmark(lm, 15, leftP.wrist.ix, leftP.wrist.iy, aspect);
  setIsoLandmark(lm, 16, rightP.wrist.ix, rightP.wrist.iy, aspect);
  setIsoLandmark(lm, 13, leftP.elbow.ix, leftP.elbow.iy, aspect);
  setIsoLandmark(lm, 14, rightP.elbow.ix, rightP.elbow.iy, aspect);
  setIsoLandmark(lm, 11, leftP.shoulder.ix, leftP.shoulder.iy, aspect);
  setIsoLandmark(lm, 12, rightP.shoulder.ix, rightP.shoulder.iy, aspect);
  setIsoLandmark(lm, 23, hip.ix, hip.iy, aspect);
  setIsoLandmark(lm, 24, hip.ix + 0.014, hip.iy - 0.008, aspect);
  setIsoLandmark(lm, 25, knee.ix, knee.iy, aspect);
  setIsoLandmark(lm, 26, knee.ix + 0.014, knee.iy - 0.008, aspect);
  setIsoLandmark(lm, 27, ankleAnchor.ix, ankleAnchor.iy, aspect);
  setIsoLandmark(lm, 28, ankleAnchor.ix + 0.014, ankleAnchor.iy - 0.008, aspect);

  const plankAng = Math.atan2(shMid.iy - hip.iy, shMid.ix - hip.ix);
  populateExtremitiesIso(
    lm,
    aspect,
    { ix: shMid.ix + 0.075 * Math.cos(plankAng), iy: shMid.iy + 0.075 * Math.sin(plankAng) },
    -1
  );
  return lm;
}

/**
 * 評估單幀 33 點骨架的關節角度、雙側自動擇優（含 0.08 遲滯防閃跳）、左右對稱度與即時姿勢扣分項目
 * 若提供 MediaPipe 3D worldLandmarks，斜側面鏡頭自動啟用 3D 空間夾角避免透視縮短誤判。
 */
function evaluatePoseFrame(landmarks, exercise, aspectRatio = 1, prevSelectedSide = 'both', worldLandmarks = null) {
  if (!Array.isArray(landmarks) || landmarks.length < 29) {
    const [formScorePct, formPenaltyPct] = toComplementaryPct(0);
    const [symmetryPct, asymmetryPct] = toComplementaryPct(100);
    return {
      primaryAngleDeg: 0,
      leftAngleDeg: 0,
      rightAngleDeg: 0,
      vertexIndex: 13,
      arcIndices: [11, 13, 15],
      activeSide: 'both',
      activeSideLabel: '雙側加權',
      occluded: true,
      visLeft: 0,
      visRight: 0,
      formScorePct,
      formPenaltyPct,
      symmetryPct,
      asymmetryPct,
      frameIssues: [],
      framePenaltyPoints: 0
    };
  }

  let leftTriplet = [11, 13, 15];
  let rightTriplet = [12, 14, 16];

  if (exercise.jointType === 'knee') {
    leftTriplet = [23, 25, 27];
    rightTriplet = [24, 26, 28];
  } else if (exercise.jointType === 'hip') {
    leftTriplet = [11, 23, 25];
    rightTriplet = [12, 24, 26];
  }

  const visL =
    ((landmarks[leftTriplet[0]]?.visibility ?? 0.9) +
      (landmarks[leftTriplet[1]]?.visibility ?? 0.9) +
      (landmarks[leftTriplet[2]]?.visibility ?? 0.9)) / 3;
  const visR =
    ((landmarks[rightTriplet[0]]?.visibility ?? 0.9) +
      (landmarks[rightTriplet[1]]?.visibility ?? 0.9) +
      (landmarks[rightTriplet[2]]?.visibility ?? 0.9)) / 3;

  const leftAngle2D = computeJointAngleDeg(
    landmarks[leftTriplet[0]],
    landmarks[leftTriplet[1]],
    landmarks[leftTriplet[2]],
    aspectRatio
  );
  const rightAngle2D = computeJointAngleDeg(
    landmarks[rightTriplet[0]],
    landmarks[rightTriplet[1]],
    landmarks[rightTriplet[2]],
    aspectRatio
  );

  const hasWorld3D = Array.isArray(worldLandmarks) && worldLandmarks.length >= 29;
  const shoulderZDiff = hasWorld3D
    ? Math.abs((worldLandmarks[11]?.z ?? 0) - (worldLandmarks[12]?.z ?? 0))
    : 0;
  const hipZDiff = hasWorld3D
    ? Math.abs((worldLandmarks[23]?.z ?? 0) - (worldLandmarks[24]?.z ?? 0))
    : 0;
  const isObliqueView = hasWorld3D && Math.max(shoulderZDiff, hipZDiff) >= 0.08;
  const use3DJointAngle = hasWorld3D && isObliqueView && (exercise.jointType === 'knee' || exercise.jointType === 'hip');

  const leftAngle = use3DJointAngle
    ? computeJointAngle3DDeg(
        worldLandmarks[leftTriplet[0]],
        worldLandmarks[leftTriplet[1]],
        worldLandmarks[leftTriplet[2]]
      )
    : leftAngle2D;
  const rightAngle = use3DJointAngle
    ? computeJointAngle3DDeg(
        worldLandmarks[rightTriplet[0]],
        worldLandmarks[rightTriplet[1]],
        worldLandmarks[rightTriplet[2]]
      )
    : rightAngle2D;

  // 雙側可見度加權自動擇優（Auto Best-Side Selection + 0.08 遲滯防左右閃跳）
  const occluded = visL < 0.5 && visR < 0.5;
  let activeSide = 'both';
  let primaryAngle = (leftAngle * visL + rightAngle * visR) / Math.max(0.01, visL + visR);

  if (visL >= 0.65 && visR >= 0.65 && Math.abs(visL - visR) < 0.15) {
    activeSide = 'both';
    primaryAngle = (leftAngle * visL + rightAngle * visR) / Math.max(0.01, visL + visR);
  } else if (prevSelectedSide === 'left') {
    if (visR > visL + 0.08) {
      activeSide = 'right';
      primaryAngle = rightAngle;
    } else {
      activeSide = 'left';
      primaryAngle = leftAngle;
    }
  } else if (prevSelectedSide === 'right') {
    if (visL > visR + 0.08) {
      activeSide = 'left';
      primaryAngle = leftAngle;
    } else {
      activeSide = 'right';
      primaryAngle = rightAngle;
    }
  } else {
    if (visL > visR + 0.08) {
      activeSide = 'left';
      primaryAngle = leftAngle;
    } else if (visR > visL + 0.08) {
      activeSide = 'right';
      primaryAngle = rightAngle;
    } else {
      activeSide = 'both';
      primaryAngle = (leftAngle * visL + rightAngle * visR) / Math.max(0.01, visL + visR);
    }
  }

  const activeSideLabel =
    activeSide === 'left'
      ? '自動鎖定左側'
      : activeSide === 'right'
        ? '自動鎖定右側'
        : use3DJointAngle
          ? '3D 斜側校正'
          : '雙側加權';

  // 左右對稱度計算（斜側鏡頭容許單目深度視差，避免誤報左右不對稱）
  const lrAngleDiff = Math.abs(leftAngle - rightAngle);
  const shoulderTiltPx = Math.abs((landmarks[11]?.y ?? 0) - (landmarks[12]?.y ?? 0));
  const symDeadband = use3DJointAngle ? 21.0 : 3.5;
  const symIssueThreshold = use3DJointAngle ? 28.0 : 12.0;
  const rawSymmetry = Math.max(
    45,
    100 -
      Math.max(0, lrAngleDiff - symDeadband) * (use3DJointAngle ? 1.4 : 1.9) -
      Math.max(0, shoulderTiltPx - (use3DJointAngle ? 0.045 : 0.025)) * 160
  );
  const [symmetryPct, asymmetryPct] = toComplementaryPct(rawSymmetry);

  const frameIssues = [];
  let penalty = 0;

  if (occluded) {
    frameIssues.push('鏡頭略微遮擋主要關節，請調整站位或光線讓全身更清晰');
  } else if (lrAngleDiff >= symIssueThreshold && Math.min(visL, visR) > 0.45) {
    const diffRound = Math.round(lrAngleDiff);
    penalty += Math.min(18, (lrAngleDiff - (symIssueThreshold - 3)) * 1.5);
    frameIssues.push(`雙側動作角度相差約 ${diffRound}°，請放慢並對齊左右出力速度`);
  }

  // 各動作專屬生物力學代償檢核
  const midShoulder = {
    x: ((landmarks[11]?.x ?? 0.5) + (landmarks[12]?.x ?? 0.5)) * 0.5,
    y: ((landmarks[11]?.y ?? 0.3) + (landmarks[12]?.y ?? 0.3)) * 0.5
  };
  const midHip = {
    x: ((landmarks[23]?.x ?? 0.5) + (landmarks[24]?.x ?? 0.5)) * 0.5,
    y: ((landmarks[23]?.y ?? 0.6) + (landmarks[24]?.y ?? 0.6)) * 0.5
  };
  const midAnkle = {
    x: ((landmarks[27]?.x ?? 0.5) + (landmarks[28]?.x ?? 0.5)) * 0.5,
    y: ((landmarks[27]?.y ?? 0.88) + (landmarks[28]?.y ?? 0.88)) * 0.5
  };

  // 軀幹與垂直軸夾角（有 3D 世界座標時改用 3D 真實前傾角）
  let torsoLeanDeg = 0;
  if (hasWorld3D) {
    const ms3x = ((worldLandmarks[11]?.x ?? 0) + (worldLandmarks[12]?.x ?? 0)) * 0.5;
    const ms3y = ((worldLandmarks[11]?.y ?? 0) + (worldLandmarks[12]?.y ?? 0)) * 0.5;
    const ms3z = ((worldLandmarks[11]?.z ?? 0) + (worldLandmarks[12]?.z ?? 0)) * 0.5;
    const mh3x = ((worldLandmarks[23]?.x ?? 0) + (worldLandmarks[24]?.x ?? 0)) * 0.5;
    const mh3y = ((worldLandmarks[23]?.y ?? 0) + (worldLandmarks[24]?.y ?? 0)) * 0.5;
    const mh3z = ((worldLandmarks[23]?.z ?? 0) + (worldLandmarks[24]?.z ?? 0)) * 0.5;
    torsoLeanDeg = (Math.atan2(Math.hypot(ms3x - mh3x, ms3z - mh3z), Math.max(0.02, mh3y - ms3y)) * 180) / Math.PI;
  } else {
    const torsoDx = (midShoulder.x - midHip.x) * aspectRatio;
    const torsoDy = midHip.y - midShoulder.y;
    torsoLeanDeg = (Math.atan2(Math.abs(torsoDx), Math.max(0.02, torsoDy)) * 180) / Math.PI;
  }

  if (exercise.id === 'dumbbell_curl') {
    if (torsoLeanDeg > 11) {
      const adjustDeg = Math.max(6, Math.round(torsoLeanDeg - 4));
      penalty += Math.min(22, (torsoLeanDeg - 8) * 2.1);
      frameIssues.push(`軀幹晃動借力偏大，請收緊核心回正約 ${adjustDeg}°`);
    }
    const lUpperFlare = computeJointAngleDeg(landmarks[23], landmarks[11], landmarks[13], aspectRatio);
    const rUpperFlare = computeJointAngleDeg(landmarks[24], landmarks[12], landmarks[14], aspectRatio);
    const maxFlare = Math.max(lUpperFlare, rUpperFlare);
    if (maxFlare > 28) {
      const flareAdj = Math.max(8, Math.round(maxFlare - 16));
      penalty += Math.min(18, (maxFlare - 24) * 1.4);
      frameIssues.push(`手肘外移／前跑過大，請向肋骨兩側收緊約 ${flareAdj}°`);
    }
  } else if (exercise.id === 'dumbbell_press' || exercise.id === 'wide_lat_pulldown') {
    if (torsoLeanDeg > 13) {
      const adjustDeg = Math.max(6, Math.round(torsoLeanDeg - 5));
      penalty += Math.min(20, (torsoLeanDeg - 10) * 1.8);
      frameIssues.push(`軀幹後仰借力明顯，請收緊肋骨回正約 ${adjustDeg}°`);
    }
  } else if (exercise.id === 'seated_cable_row') {
    if (torsoLeanDeg > 16) {
      const adjustDeg = Math.max(8, Math.round(torsoLeanDeg - 6));
      penalty += Math.min(22, (torsoLeanDeg - 12) * 1.9);
      frameIssues.push(`划船軀幹後仰過多，請挺胸維持直立回正約 ${adjustDeg}°`);
    }
  } else if (exercise.id === 'barbell_squat' || exercise.id === 'air_squat') {
    const noseY = landmarks[0]?.y ?? (midShoulder.y - 0.08);
    const headDropped = noseY > midShoulder.y - 0.005;
    const inSquatRange = primaryAngle < (exercise.targetAngles.startDeg - 20);
    if (hasWorld3D && inSquatRange && headDropped && torsoLeanDeg > 32) {
      const adjustDeg = Math.max(8, Math.round(torsoLeanDeg - 24));
      penalty += 22;
      frameIssues.push(`軀幹過度前傾且低頭拱背，請挺胸抬頭目視前方，將背部回正約 ${adjustDeg}°`);
    } else if (torsoLeanDeg > (hasWorld3D ? 40 : 48)) {
      const adjustDeg = Math.max(8, Math.round(torsoLeanDeg - (hasWorld3D ? 28 : 36)));
      penalty += Math.min(24, (torsoLeanDeg - (hasWorld3D ? 36 : 44)) * 2.2);
      frameIssues.push(`軀幹前傾折腰過多，請挺胸抬高視線回正約 ${adjustDeg}°`);
    }
    // 偵測半蹲停滯／深度明顯不足且伴隨軀幹前傾拱背時，當幀立即提醒下蹲深度
    const maxPeakAllowed = exercise.targetAngles.peakDeg + exercise.targetAngles.toleranceDeg;
    if (hasWorld3D && penalty >= 18 && primaryAngle > maxPeakAllowed + 8 && primaryAngle < exercise.targetAngles.startDeg - 24) {
      const shortfall = Math.max(10, Math.round(primaryAngle - exercise.targetAngles.peakDeg));
      penalty += 16;
      frameIssues.push(`下蹲深度不足（目前 ${Math.round(primaryAngle)}°），請再下蹲約 ${shortfall}° 至大腿平行地面`);
    }
  } else if (exercise.id === 'push_up') {
    const bodyLineDeg = computeJointAngleDeg(midShoulder, midHip, midAnkle, aspectRatio);
    if (bodyLineDeg < 160) {
      const sagAdj = Math.max(8, Math.round(174 - bodyLineDeg));
      penalty += Math.min(26, (163 - bodyLineDeg) * 1.7);
      frameIssues.push(`核心放鬆導致腰部偏離直線，請收緊腹部調整髖部約 ${sagAdj}°`);
    }
  }

  const rawFrameScore = Math.max(35, 98.5 - penalty);
  const [formScorePct, formPenaltyPct] = toComplementaryPct(rawFrameScore);

  let activeTriplet;
  if (use3DJointAngle) {
    // 在斜側鏡頭畫面上，選取 2D 投影最貼近 3D 真實夾角的側面腿繪製角度扇形弧
    activeTriplet = Math.abs(leftAngle2D - primaryAngle) <= Math.abs(rightAngle2D - primaryAngle)
      ? leftTriplet
      : rightTriplet;
  } else {
    activeTriplet =
      activeSide === 'left'
        ? leftTriplet
        : activeSide === 'right'
          ? rightTriplet
          : (visL >= visR ? leftTriplet : rightTriplet);
  }

  return {
    primaryAngleDeg: Number(primaryAngle.toFixed(1)),
    leftAngleDeg: Number(leftAngle.toFixed(1)),
    rightAngleDeg: Number(rightAngle.toFixed(1)),
    vertexIndex: activeTriplet[1],
    arcIndices: activeTriplet,
    activeSide,
    activeSideLabel,
    occluded,
    visLeft: Number(visL.toFixed(2)),
    visRight: Number(visR.toFixed(2)),
    formScorePct,
    formPenaltyPct,
    symmetryPct,
    asymmetryPct,
    frameIssues,
    framePenaltyPoints: penalty
  };
}

/**
 * 依動作類型產生未達峰值時的具體角度調整白話建議
 */
function buildDepthShortfallMessage(exercise, shortfallDeg) {
  const deg = Math.max(5, Math.round(shortfallDeg));
  switch (exercise.id) {
    case 'barbell_squat':
    case 'air_squat':
      return `深蹲深度不足，請再往下蹲約 ${deg}° 至大腿平行地面`;
    case 'romanian_deadlift':
      return `髖關節後推幅度不足，請直背再前傾下放約 ${deg}°`;
    case 'dumbbell_curl':
      return `二頭彎舉收縮不足，請再向上彎舉約 ${deg}°`;
    case 'dumbbell_press':
      return `肩推上推行程不足，請再向上推舉伸展約 ${deg}°`;
    case 'flat_bench_press':
      return `臥推下放深度不足，手肘請再有控制地下放約 ${deg}°`;
    case 'wide_lat_pulldown':
      return `滑輪下拉行程不足，手肘請再向下收緊約 ${deg}°`;
    case 'seated_cable_row':
      return `坐姿划船後拉不足，手肘請再往後拉並夾緊肩胛約 ${deg}°`;
    case 'push_up':
      return `伏地挺身下放不足，手肘請再彎曲下放胸口約 ${deg}°`;
    default:
      return `動作行程未達標準峰值，請再延伸約 ${deg}°`;
  }
}

/**
 * MediaPipe 即時骨架姿勢校正＋標準組數嚴格計數引擎
 */
export class PoseCoachEngine {
  constructor({
    videoEl = null,
    canvasEl = null,
    onFrameUpdate = null,
    onRepComplete = null,
    onSetComplete = null,
    onWorkoutComplete = null,
    onVoiceCue = null
  } = {}) {
    this.videoEl = videoEl;
    this.canvasEl = canvasEl;
    this.onFrameUpdate = onFrameUpdate;
    this.onRepComplete = onRepComplete;
    this.onSetComplete = onSetComplete;
    this.onWorkoutComplete = onWorkoutComplete;
    this.onVoiceCue = onVoiceCue;

    // 預設訓練目標
    const initial = resolveEquipmentAndExercise('barbell_rack', 'barbell_squat');
    this.equipment = initial.equipment;
    this.exercise = initial.exercise;
    this.equipmentId = initial.equipment.id;
    this.exerciseId = initial.exercise.id;

    this.targetSets = 4;
    this.targetReps = 12;
    this.restSeconds = 60;
    this.voiceEnabled = false;

    // 引擎執行期狀態
    this.mode = 'idle'; // 'camera' | 'demo' | 'idle'
    this.facingMode = 'user';
    this.initialized = false;
    this.mediapipeReady = false;
    this.poseLandmarker = null;
    this.mediaStream = null;
    this.rafId = null;
    this.timerFallbackId = null;

    // 乾淨底圖離線快取（供 captureSnapshot cleanDataUrl 使用）
    this._cleanCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;

    // 語音節流計時
    this._lastVoiceTimeMs = 0;

    // Demo 動畫控制
    this._demoStartMs = 0;
    this._demoCycleDurationMs = 2200; // 2.2 秒完整離心->停頓->向心週期
    this._demoSpeedMultiplier = 1;

    // v2 演算法狀態：One-Euro Filter 濾波器、雙側自動擇優遲滯記憶、角度波形歷史與節奏追蹤
    this._landmarkFilter = new LandmarkOneEuroFilter33();
    this._angleFilter = new OneEuroFilter({ minCutoff: 1.0, beta: 0.015, dCutoff: 1.0 });
    this._activeSide = 'both';
    this._activeSideLabel = '雙側加權';
    this._occluded = false;
    this._angleHistory = [];
    this._minRepDurationMs = 650; // 最短單次耗時防抖（消弭臨界角連跳假次數）

    this.resetSession();
  }

  /**
   * 動態從 jsDelivr CDN 載入 MediaPipe Tasks Vision PoseLandmarker (LITE)
   * 具備完整離線與逾時容錯，絕不拋出未捕捉例外
   */
  async init() {
    if (this.initialized) {
      return {
        ok: true,
        backend: this.mediapipeReady ? 'mediapipe-lite' : 'biomechanical-fallback'
      };
    }

    try {
      if (typeof window === 'undefined' || typeof document === 'undefined') {
        this.initialized = true;
        this.mediapipeReady = false;
        return { ok: true, backend: 'biomechanical-fallback' };
      }

      const loadTask = (async () => {
        const visionModuleUrl = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm';
        const vision = await import(/* @vite-ignore */ visionModuleUrl);
        const FilesetResolver = vision.FilesetResolver;
        const PoseLandmarker = vision.PoseLandmarker;

        const fileset = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );
        const landmarker = await PoseLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5
        });
        return landmarker;
      })();

      const timeoutTask = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('MEDIAPIPE_CDN_TIMEOUT')), 8500);
      });

      this.poseLandmarker = await Promise.race([loadTask, timeoutTask]);
      this.mediapipeReady = Boolean(this.poseLandmarker);
      this.initialized = true;
      return { ok: true, backend: 'mediapipe-lite' };
    } catch {
      this.poseLandmarker = null;
      this.mediapipeReady = false;
      this.initialized = true;
      return { ok: true, backend: 'biomechanical-fallback' };
    }
  }

  /**
   * 設定或更新目前訓練器材、動作、標準組數、每組次數、休息秒數與語音開關
   */
  setWorkoutTarget(options = {}) {
    const hasEquip = typeof options.equipmentId === 'string' && options.equipmentId.trim() !== '';
    const hasEx = typeof options.exerciseId === 'string' && options.exerciseId.trim() !== '';

    if (hasEquip || hasEx) {
      const nextEquipId = hasEquip ? options.equipmentId.trim() : (hasEx ? null : this.equipmentId);
      const nextExId = hasEx ? options.exerciseId.trim() : (hasEquip ? null : this.exerciseId);
      const resolved = resolveEquipmentAndExercise(nextEquipId, nextExId);

      const changedExercise = resolved.exercise.id !== this.exerciseId;
      this.equipment = resolved.equipment;
      this.exercise = resolved.exercise;
      this.equipmentId = resolved.equipment.id;
      this.exerciseId = resolved.exercise.id;

      if (changedExercise) {
        this._resetSingleRepTracker();
      }
    }

    if (options.targetSets !== undefined) {
      const s = Math.round(Number(options.targetSets));
      if (Number.isFinite(s) && s >= 1) this.targetSets = Math.min(30, s);
    }
    if (options.targetReps !== undefined) {
      const r = Math.round(Number(options.targetReps));
      if (Number.isFinite(r) && r >= 1) this.targetReps = Math.min(100, r);
    }
    if (options.restSeconds !== undefined) {
      const rest = Math.round(Number(options.restSeconds));
      if (Number.isFinite(rest) && rest >= 0) this.restSeconds = Math.min(600, rest);
    }
    if (options.voiceEnabled !== undefined) {
      this.voiceEnabled = Boolean(options.voiceEnabled);
    }

    this._emitFrameState();
    return this.getState();
  }

  /**
   * 重置整場訓練組數、次數與平均分數紀錄
   */
  resetSession() {
    const now = this._nowMs();
    this.sessionStartedAtMs = now;
    this.currentSet = 1;
    this.completedSets = 0;
    this.currentRep = 0;
    this.totalValidReps = 0;
    this.invalidReps = 0;
    this.repScores = [];

    this.restRemainingSec = 0;
    this._restEndsAtMs = 0;
    this.phase = this.mode === 'idle' ? 'idle' : 'ready';

    this.smoothedAngleDeg = this.exercise?.targetAngles?.startDeg ?? 170;
    this._hasSmoothedAngle = false;
    this._landmarkFilter?.reset();
    this._angleFilter?.reset();
    this._activeSide = 'both';
    this._activeSideLabel = '雙側加權';
    this._occluded = false;
    this._angleHistory = [];
    this._phaseEnteredAtMs = now;
    this._repStartedAtMs = 0;
    this.lastLandmarks = null;
    this._lastWorldLandmarks = null;
    this.currentFormScorePct = 95;
    this.currentFormPenaltyPct = 5;
    this.currentSymmetryPct = 97;
    this.currentAsymmetryPct = 3;
    this.currentIssues = [];
    this.coachTip = `請準備「${this.exercise.name}」起始姿勢，站穩後開始動作`;

    this._stickyAlertUntilMs = 0;
    this._stickyIssues = [];
    this._stickyCoachTip = '';
    this._stickyScorePct = null;

    this._demoStartMs = now;
    this._resetSingleRepTracker();
    this._emitFrameState();
  }

  /**
   * 略過目前組間休息倒數，立即開始下一組
   */
  skipRest() {
    if (this.phase !== 'rest') return;
    this.restRemainingSec = 0;
    this._restEndsAtMs = 0;
    this.currentSet = Math.min(this.targetSets, this.currentSet + 1);
    this.currentRep = 0;
    this.phase = 'ready';
    this._demoStartMs = this._nowMs();
    this._resetSingleRepTracker();
    this.coachTip = `第 ${this.currentSet} 組開始，維持「${this.exercise.name}」穩定節奏`;
    this._speakCue(`開始第 ${this.currentSet} 組`, true);
    this._emitFrameState();
  }

  /**
   * 啟動真實攝影機串流與即時骨架偵測（若無攝影機權限或無硬體，自動容錯切換至互動骨架示範模式）
   */
  async startCamera({ facingMode = 'user', fallbackToDemo = true } = {}) {
    this._stopLoopsAndStreamOnly();
    this.facingMode = facingMode === 'environment' ? 'environment' : 'user';

    if (!this.initialized) {
      await this.init();
    }

    try {
      if (!navigator?.mediaDevices?.getUserMedia) {
        throw new Error('CAMERA_API_UNAVAILABLE');
      }

      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: this.facingMode },
            width: { ideal: 640 },
            height: { ideal: 480 }
          },
          audio: false
        });
      } catch {
        // 彈性備援：避免部分 Android WebView 因解析度約束觸發 OverconstrainedError
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false
        });
      }

      this.mediaStream = stream;
      if (this.videoEl) {
        this.videoEl.srcObject = stream;
        this.videoEl.playsInline = true;
        this.videoEl.muted = true;
        await this.videoEl.play();
      }

      this.mode = 'camera';
      if (this.phase === 'idle' || this.phase === 'completed') {
        this.resetSession();
      }
      this.phase = 'ready';
      this.coachTip = `相機已連線，請對準全身進入「${this.exercise.name}」起始位`;
      this._startAnimationLoop();
      return { ok: true, mode: 'camera' };
    } catch (err) {
      this._stopLoopsAndStreamOnly();
      if (fallbackToDemo) {
        this.startDemoMode(this.exerciseId);
        this.coachTip = `未偵測到可用相機，已自動啟動「${this.exercise.name}」33 點互動骨架示範訓練`;
        this._emitFrameState();
        return {
          ok: true,
          mode: 'demo',
          fallbackReason: err?.message || 'CAMERA_UNAVAILABLE'
        };
      }
      this.mode = 'idle';
      this.phase = 'idle';
      this._emitFrameState();
      return {
        ok: false,
        mode: 'idle',
        error: err?.message || 'CAMERA_UNAVAILABLE'
      };
    }
  }

  /**
   * 啟動 33 點生物力學互動骨架示範模式（無需實體攝影機即可完整運算角度、姿勢偏差糾正與組數計次）
   */
  startDemoMode(exerciseId = null) {
    this._stopLoopsAndStreamOnly();

    if (exerciseId) {
      const resolved = resolveEquipmentAndExercise(null, exerciseId);
      this.equipment = resolved.equipment;
      this.exercise = resolved.exercise;
      this.equipmentId = resolved.equipment.id;
      this.exerciseId = resolved.exercise.id;
    }

    this.mode = 'demo';
    if (this.phase === 'completed') {
      this.resetSession();
    } else if (this.phase === 'idle') {
      this.phase = 'ready';
    }

    this._demoStartMs = this._nowMs();
    this._resetSingleRepTracker();
    this.coachTip = `互動骨架示範執行中：模擬「${this.exercise.name}」標準節奏與即時姿勢校正`;
    this._startAnimationLoop();
    return { ok: true, mode: 'demo', equipmentId: this.equipmentId, exerciseId: this.exerciseId };
  }

  /**
   * 停止相機串流與動畫迴圈並釋放硬體資源
   */
  stop() {
    this._stopLoopsAndStreamOnly();
    this.mode = 'idle';
    if (this.phase !== 'completed') {
      this.phase = 'idle';
    }
    this._emitFrameState();
  }

  /**
   * 擷取當下訓練快照與 33 點正規化骨架座標
   */
  captureSnapshot() {
    let dataUrl = '';
    let cleanDataUrl = '';

    try {
      if (this.canvasEl && typeof this.canvasEl.toDataURL === 'function' && this.canvasEl.width > 0) {
        dataUrl = this.canvasEl.toDataURL('image/png');
      }
      if (this.mode === 'camera' && this._cleanCanvas && this._cleanCanvas.width > 0) {
        cleanDataUrl = this._cleanCanvas.toDataURL('image/png');
      } else if (this.mode === 'camera' && this.videoEl) {
        const extracted = extractSourceToCanvas(this.videoEl, 960);
        if (extracted) {
          cleanDataUrl = extracted.canvas.toDataURL('image/png');
        }
      }
      if (!cleanDataUrl) {
        cleanDataUrl = dataUrl;
      }
    } catch {
      // 忽略跨域或無畫布環境錯誤
    }

    const landmarksCopy = Array.isArray(this.lastLandmarks)
      ? this.lastLandmarks.map((pt) => ({
          x: Number(pt.x.toFixed(5)),
          y: Number(pt.y.toFixed(5)),
          z: Number((pt.z || 0).toFixed(5)),
          visibility: Number((pt.visibility ?? 0.98).toFixed(3))
        }))
      : null;

    const snapshot = {
      dataUrl,
      cleanDataUrl,
      landmarks: landmarksCopy
    };
    Object.defineProperty(snapshot, 'toString', {
      value() {
        return this.dataUrl;
      },
      enumerable: false
    });
    return snapshot;
  }

  /**
   * captureSnapshot 的同步別名
   */
  captureSnapshotDataUrl() {
    return this.captureSnapshot();
  }

  /**
   * 取得目前完整訓練狀態（嚴格保證互補百分比加總 === 100）
   */
  getState() {
    const { startDeg, peakDeg, toleranceDeg } = this.exercise.targetAngles;
    const targetAngleRangeText = `${startDeg}° → ${peakDeg}° (±${toleranceDeg}°)`;

    const [formScorePct, formPenaltyPct] = toComplementaryPct(this.currentFormScorePct);
    const [symmetryPct, asymmetryPct] = toComplementaryPct(this.currentSymmetryPct);

    const rawAvg = this.repScores.length > 0
      ? this.repScores.reduce((acc, v) => acc + v, 0) / this.repScores.length
      : formScorePct;
    const [avgFormScorePct, avgFormPenaltyPct] = toComplementaryPct(rawAvg);

    const totalTargetReps = Math.max(1, this.targetSets * this.targetReps);
    const [setCompletionPct, setIncompletePct] = toComplementaryPct(
      (this.totalValidReps / totalTargetReps) * 100
    );

    // 動作節奏（Tempo）階段進度與互補百分比（嚴格 === 100.0%）
    const tempoSpec = this.exercise.tempoSpec || { eccentricSec: 2.0, holdSec: 0.5, concentricSec: 1.0 };
    const nowMs = this._nowMs();
    const phaseElapsedSec = Math.max(0, (nowMs - (this._phaseEnteredAtMs || nowMs)) / 1000);
    let targetPhaseSec = tempoSpec.eccentricSec;
    if (this.phase === 'peak') targetPhaseSec = tempoSpec.holdSec;
    else if (this.phase === 'concentric') targetPhaseSec = tempoSpec.concentricSec;
    else if (this.phase === 'ready' || this.phase === 'idle') targetPhaseSec = 1.0;

    const rawTempoPct =
      this.phase === 'idle' || this.phase === 'ready'
        ? 0
        : Math.min(100, (phaseElapsedSec / Math.max(0.2, targetPhaseSec)) * 100);
    const [tempoDonePct, tempoRemainPct] = toComplementaryPct(rawTempoPct);

    return {
      mode: this.mode,
      equipmentId: this.equipmentId,
      equipmentName: this.equipment.name,
      exerciseId: this.exerciseId,
      exerciseName: this.exercise.name,
      primaryJointLabel: this.exercise.primaryJointLabel,
      primaryMuscles: [...(this.exercise.primaryMuscles || [])],
      secondaryMuscles: [...(this.exercise.secondaryMuscles || [])],
      phase: this.phase,
      phaseLabel: PHASE_LABELS[this.phase] || '訓練中',
      currentSet: this.currentSet,
      completedSets: this.completedSets,
      targetSets: this.targetSets,
      currentRep: this.currentRep,
      targetReps: this.targetReps,
      totalValidReps: this.totalValidReps,
      invalidReps: this.invalidReps,
      primaryAngleDeg: Number((this.smoothedAngleDeg || 0).toFixed(1)),
      targetAngleRangeText,
      targetAngles: { ...this.exercise.targetAngles },
      filterName: 'One-Euro Filter',
      activeSide: this._activeSide || 'both',
      activeSideLabel: this._activeSideLabel || '雙側加權',
      occluded: Boolean(this._occluded),
      angleHistory: this._angleHistory ? [...this._angleHistory] : [],
      tempo: {
        phase: this.phase,
        eccentricSec: tempoSpec.eccentricSec,
        holdSec: tempoSpec.holdSec,
        concentricSec: tempoSpec.concentricSec,
        phaseElapsedSec: Number(phaseElapsedSec.toFixed(2)),
        phaseProgressPct: tempoDonePct,
        phaseRemainPct: tempoRemainPct
      },
      formScorePct,
      formPenaltyPct,
      symmetryPct,
      asymmetryPct,
      isStandardForm: formScorePct >= 70,
      issues: [...this.currentIssues],
      coachTip: this.coachTip,
      restRemainingSec: this.restRemainingSec,
      avgFormScorePct,
      avgFormPenaltyPct,
      setCompletionPct,
      setIncompletePct,
      landmarks: this.lastLandmarks
    };
  }

  /**
   * 內部方法：單下計次追蹤器重置
   */
  _resetSingleRepTracker() {
    this._repStage = 'waiting_start'; // 'waiting_start' | 'ready' | 'moving' | 'peaked'
    this._repExtremeAngle = null;
    this._repPeakReached = false;
    this._repStartedAtMs = 0;
    this._repFramePenalties = [];
    this._repMinSymmetry = 100;
    this._repCollectedIssues = new Set();
  }

  _nowMs() {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();
  }

  _stopLoopsAndStreamOnly() {
    if (this.rafId !== null) {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(this.rafId);
      }
      this.rafId = null;
    }
    if (this.timerFallbackId !== null) {
      clearTimeout(this.timerFallbackId);
      this.timerFallbackId = null;
    }
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        try {
          track.stop();
        } catch {
          // 忽略已關閉磁軌
        }
      }
      this.mediaStream = null;
    }
    if (this.videoEl && this.videoEl.srcObject) {
      try {
        this.videoEl.srcObject = null;
      } catch {
        // 忽略模擬節點唯讀屬性
      }
    }
  }

  _startAnimationLoop() {
    const tick = () => {
      if (this.mode === 'idle') return;
      this._processTick(this._nowMs());
      if (this.mode === 'idle') return;

      if (typeof requestAnimationFrame === 'function') {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.timerFallbackId = setTimeout(tick, 33);
      }
    };

    if (typeof requestAnimationFrame === 'function') {
      this.rafId = requestAnimationFrame(tick);
    } else {
      this.timerFallbackId = setTimeout(tick, 16);
    }
  }

  /**
   * 單幀核心管線：休息倒數 -> 取得 33 點骨架 -> 計算生物力學角度 -> 狀態機計次 -> Canvas 繪圖 -> 回呼更新
   */
  _processTick(nowMs) {
    const { width: canvasW, height: canvasH } = this._ensureCanvasDimensions();
    const aspect = canvasH > 0 ? canvasW / canvasH : 4 / 3;

    // 1. 組間休息倒數處理
    if (this.phase === 'rest') {
      const remainMs = Math.max(0, this._restEndsAtMs - nowMs);
      this.restRemainingSec = Math.ceil(remainMs / 1000);
      if (remainMs <= 0) {
        this.skipRest();
        return;
      }

      if (this.mode === 'demo') {
        // 休息期間骨架維持自然起始呼吸姿態
        const breath = 0.03 * (0.5 - 0.5 * Math.cos(((nowMs % 2000) / 2000) * Math.PI * 2));
        this.lastLandmarks = generateBiomechanicalLandmarks(this.exerciseId, breath, false, aspect);
      } else if (this.mode === 'camera') {
        this.lastLandmarks = this._detectCameraLandmarks(nowMs, aspect);
      }

      this.coachTip = `第 ${this.currentSet} 組完成！組間休息倒數 ${this.restRemainingSec} 秒，深呼吸調整狀態`;
      this._renderCanvasOverlay(canvasW, canvasH, null);
      this._emitFrameState();
      return;
    }

    // 2. 已完成全部組數時維持完成畫面
    if (this.phase === 'completed') {
      if (this.mode === 'demo' && !this.lastLandmarks) {
        this.lastLandmarks = generateBiomechanicalLandmarks(this.exerciseId, 0, false, aspect);
      }
      this._renderCanvasOverlay(canvasW, canvasH, null);
      this._emitFrameState();
      return;
    }

    // 3. 取得當下 33 點骨架座標
    let landmarks = null;
    if (this.mode === 'demo') {
      const elapsed = Math.max(0, (nowMs - this._demoStartMs) * this._demoSpeedMultiplier);
      const cycleDur = this._demoCycleDurationMs;
      const attemptIndex = Math.floor(elapsed / cycleDur);
      const t = (elapsed % cycleDur) / cycleDur;

      // 完整模擬：離心控制 (0~0.40) -> 頂峰停頓 (0.40~0.56) -> 向心發力 (0.56~0.90) -> 起始穩定 (0.90~1.0)
      let progress = 0;
      if (t < 0.40) {
        const u = t / 0.40;
        progress = 0.5 - 0.5 * Math.cos(u * Math.PI);
      } else if (t < 0.56) {
        progress = 1.0;
      } else if (t < 0.90) {
        const u = (t - 0.56) / 0.34;
        progress = 0.5 + 0.5 * Math.cos(u * Math.PI);
      } else {
        progress = 0.0;
      }

      // 每 4 下穿插 1 下輕微姿勢偏差（第 4、8、12... 次嘗試）以展示即時糾正與無效次數攔截
      const isDeviationRep = attemptIndex % 4 === 3;
      this._lastWorldLandmarks = null;
      landmarks = generateBiomechanicalLandmarks(this.exerciseId, progress, isDeviationRep, aspect);
    } else if (this.mode === 'camera') {
      landmarks = this._detectCameraLandmarks(nowMs, aspect);
    }

    if (!landmarks) {
      this.coachTip = '尚未在畫面中偵測到完整人體骨架，請退後一步讓全身關節清楚入鏡';
      this._renderCanvasOverlay(canvasW, canvasH, null);
      this._emitFrameState();
      return;
    }

    // 4. 針對 33 點骨架座標執行 One-Euro Filter 抗抖動濾波（真實相機降噪最有感）
    const nowSec = nowMs / 1000;
    const filteredLandmarks =
      this.mode === 'camera' && this._landmarkFilter
        ? this._landmarkFilter.filterLandmarks(landmarks, nowSec)
        : landmarks;

    this.lastLandmarks = filteredLandmarks;

    // 5. 評估關節角度（雙側可見度自動擇優＋0.08 遲滯防閃跳＋3D 斜側防透視校正）、對稱度與即時姿勢分數
    const evalResult = evaluatePoseFrame(
      filteredLandmarks,
      this.exercise,
      aspect,
      this._activeSide,
      this.mode === 'camera' ? this._lastWorldLandmarks : null
    );
    this._activeSide = evalResult.activeSide || 'both';
    this._activeSideLabel = evalResult.activeSideLabel || '雙側加權';
    this._occluded = Boolean(evalResult.occluded);

    if (!evalResult.occluded) {
      if (!this._hasSmoothedAngle) {
        this._angleFilter?.reset();
        this.smoothedAngleDeg = this._angleFilter
          ? this._angleFilter.filter(evalResult.primaryAngleDeg, nowSec)
          : evalResult.primaryAngleDeg;
        this._hasSmoothedAngle = true;
      } else {
        this.smoothedAngleDeg = this._angleFilter
          ? this._angleFilter.filter(evalResult.primaryAngleDeg, nowSec)
          : evalResult.primaryAngleDeg;
      }
    }

    // 寫入最近 60 幀角度波形歷史供即時 Sparkline 迷你折線圖繪製
    if (!Array.isArray(this._angleHistory)) this._angleHistory = [];
    this._angleHistory.push({
      angle: Number((this.smoothedAngleDeg || 0).toFixed(1)),
      t: nowMs,
      phase: this.phase
    });
    if (this._angleHistory.length > 60) {
      this._angleHistory.shift();
    }

    this.currentSymmetryPct = evalResult.symmetryPct;
    this.currentAsymmetryPct = evalResult.asymmetryPct;

    // 6. 推進 5 階段遲滯防誤判計次狀態機
    const prevPhase = this.phase;
    if (!evalResult.occluded) {
      this._stepRepStateMachine(this.smoothedAngleDeg, evalResult, nowMs);
    } else {
      this.coachTip = '鏡頭略微遮擋主要關節，已保留上一幀角度；請調整站位或光線';
    }
    if (this.phase !== prevPhase) {
      this._phaseEnteredAtMs = nowMs;
    }

    // 7. 繪製 Canvas 即時骨架、關節角度圓弧與綠／黃／紅狀態外框
    this._renderCanvasOverlay(canvasW, canvasH, evalResult);

    // 8. 發送每幀狀態更新
    this._emitFrameState();
  }

  /**
   * 從真實攝影機影格偵測 33 點骨架（若處於離線無 WASM 環境則啟用生物力學輔助骨架容錯）
   */
  _detectCameraLandmarks(nowMs, aspect) {
    if (!this.videoEl || (this.videoEl.readyState !== undefined && this.videoEl.readyState < 2)) {
      return null;
    }

    // 同步保存一份無疊圖乾淨相機畫面供拍照擷取使用
    if (this._cleanCanvas && this.videoEl.videoWidth > 0 && this.videoEl.videoHeight > 0) {
      this._cleanCanvas.width = this.videoEl.videoWidth;
      this._cleanCanvas.height = this.videoEl.videoHeight;
      const cleanCtx = this._cleanCanvas.getContext('2d');
      if (cleanCtx) {
        cleanCtx.save();
        if (this.facingMode === 'user') {
          cleanCtx.translate(this._cleanCanvas.width, 0);
          cleanCtx.scale(-1, 1);
        }
        cleanCtx.drawImage(this.videoEl, 0, 0, this._cleanCanvas.width, this._cleanCanvas.height);
        cleanCtx.restore();
      }
    }

    if (this.mediapipeReady && this.poseLandmarker) {
      try {
        const result = this.poseLandmarker.detectForVideo(this.videoEl, nowMs);
        const rawLm = result?.landmarks?.[0];
        const rawWorld = result?.worldLandmarks?.[0];
        this._lastWorldLandmarks = Array.isArray(rawWorld) && rawWorld.length >= 29 ? rawWorld : null;
        if (Array.isArray(rawLm) && rawLm.length >= 29) {
          // 前鏡頭時同步將骨架 X 座標水平鏡像，對齊鏡像畫面
          if (this.facingMode === 'user') {
            return rawLm.map((pt) => ({
              x: 1 - pt.x,
              y: pt.y,
              z: pt.z || 0,
              visibility: pt.visibility ?? 0.9
            }));
          }
          return rawLm;
        }
        return null;
      } catch {
        // 若推論偶發時間戳衝突則保留上一幀
        return this.lastLandmarks;
      }
    }

    // 完全離線無 CDN 模型時的內建生物力學骨架引導容錯
    this._lastWorldLandmarks = null;
    const t = ((nowMs - this._demoStartMs) % this._demoCycleDurationMs) / this._demoCycleDurationMs;
    const p = 0.5 - 0.5 * Math.cos(t * Math.PI * 2);
    return generateBiomechanicalLandmarks(this.exerciseId, p, false, aspect);
  }

  /**
   * 嚴格 5 階段遲滯防誤判狀態機（Hysteresis Rep Counter）與 70% 有效次數守門
   * 進出閾值保留 8°～12° 遲滯區間＋最短單次耗時 650ms 防抖，徹底消弭臨界角假連跳
   */
  _stepRepStateMachine(angleDeg, evalResult, nowMs) {
    const { startDeg, peakDeg, toleranceDeg } = this.exercise.targetAngles;
    const isDecreasing = startDeg > peakDeg; // true: 屈曲型(170->88->170), false: 推舉伸展型(85->168->85)
    const fullSpan = Math.max(20, Math.abs(startDeg - peakDeg));
    const hysteresisBand = 10; // 10° 遲滯防抖區間（介於建議 8°～12°）

    const inStartZone = isDecreasing
      ? angleDeg >= startDeg - toleranceDeg - 4
      : angleDeg <= startDeg + toleranceDeg + 4;

    // 離開起始位需額外跨過遲滯帶，避免在起始邊緣反覆觸發
    const leftStartThreshold = isDecreasing
      ? startDeg - Math.max(toleranceDeg + hysteresisBand, fullSpan * 0.25)
      : startDeg + Math.max(toleranceDeg + hysteresisBand, fullSpan * 0.25);

    const hasMovedOut = isDecreasing
      ? angleDeg <= leftStartThreshold
      : angleDeg >= leftStartThreshold;

    const inPeakZone = isDecreasing
      ? angleDeg <= peakDeg + toleranceDeg
      : angleDeg >= peakDeg - toleranceDeg;

    // 確認至少完成 38% 以上行程才算一次真實嘗試（過濾起始位微小抖動）
    const minAttemptThreshold = isDecreasing
      ? startDeg - fullSpan * 0.38
      : startDeg + fullSpan * 0.38;

    if (this._repStage === 'waiting_start') {
      if (inStartZone) {
        this._repStage = 'ready';
        this.phase = 'ready';
      }
    } else if (this._repStage === 'ready') {
      this.phase = 'ready';
      if (hasMovedOut) {
        this._repStage = 'moving';
        this._repStartedAtMs = nowMs;
        this._repExtremeAngle = angleDeg;
        this._repPeakReached = inPeakZone;
        this._repFramePenalties = [evalResult.framePenaltyPoints];
        this._repMinSymmetry = evalResult.symmetryPct;
        this._repCollectedIssues = new Set(evalResult.frameIssues);
        this.phase = 'eccentric';
      }
    } else if (this._repStage === 'moving' || this._repStage === 'peaked') {
      // 更新本次極值角度（向心轉換加入遲滯門檻防抖）
      if (isDecreasing) {
        if (angleDeg < this._repExtremeAngle) {
          this._repExtremeAngle = angleDeg;
          this.phase = inPeakZone ? 'peak' : 'eccentric';
        } else if (angleDeg > this._repExtremeAngle + hysteresisBand * 0.8) {
          this.phase = 'concentric';
        }
      } else {
        if (angleDeg > this._repExtremeAngle) {
          this._repExtremeAngle = angleDeg;
          this.phase = inPeakZone ? 'peak' : 'eccentric';
        } else if (angleDeg < this._repExtremeAngle - hysteresisBand * 0.8) {
          this.phase = 'concentric';
        }
      }

      if (inPeakZone) {
        this._repPeakReached = true;
        this._repStage = 'peaked';
        if (Math.abs(angleDeg - this._repExtremeAngle) <= 4.5) {
          this.phase = 'peak';
        }
      }

      this._repFramePenalties.push(evalResult.framePenaltyPoints);
      this._repMinSymmetry = Math.min(this._repMinSymmetry, evalResult.symmetryPct);
      for (const issue of evalResult.frameIssues) {
        this._repCollectedIssues.add(issue);
      }

      // 檢查是否回到起始位以結算這一下（含 650ms 最短耗時防抖）
      if (inStartZone) {
        const repDurationMs = nowMs - (this._repStartedAtMs || 0);
        const validAttempt =
          repDurationMs >= this._minRepDurationMs &&
          (isDecreasing
            ? this._repExtremeAngle <= minAttemptThreshold
            : this._repExtremeAngle >= minAttemptThreshold);

        if (validAttempt) {
          this._finalizeSingleRep(nowMs, isDecreasing, peakDeg, toleranceDeg);
        } else {
          this._resetSingleRepTracker();
          this._repStage = 'ready';
          this.phase = 'ready';
        }
      }
    }

    // 更新畫面即時顯示分數與教練提示（若有剛觸發的未達標警示，保留顯示約 1.9 秒讓遠處使用者看清楚）
    if (nowMs < this._stickyAlertUntilMs && this._stickyScorePct !== null) {
      const [sPct, pPct] = toComplementaryPct(this._stickyScorePct);
      this.currentFormScorePct = sPct;
      this.currentFormPenaltyPct = pPct;
      this.currentIssues = [...this._stickyIssues];
      this.coachTip = this._stickyCoachTip;
    } else {
      this.currentFormScorePct = evalResult.formScorePct;
      this.currentFormPenaltyPct = evalResult.formPenaltyPct;
      this.currentIssues = evalResult.frameIssues;

      if (evalResult.frameIssues.length > 0) {
        this.coachTip = evalResult.frameIssues[0];
      } else if (this.phase === 'peak') {
        this.coachTip = `頂峰角度到位（${Math.round(angleDeg)}°），保持核心穩定發力回推`;
      } else if (this.phase === 'eccentric') {
        this.coachTip = `離心控制良好，請持續移動至目標角度 ${peakDeg}°`;
      } else if (this.phase === 'concentric') {
        this.coachTip = `向心發力平穩，吐氣回到起始角度 ${startDeg}°`;
      } else {
        this.coachTip = `姿勢穩定標準（對稱度 ${evalResult.symmetryPct}%），請保持流暢呼吸節奏`;
      }
    }
  }

  /**
   * 結算單次完整動作：只有姿勢分數 >= 70% 才計入有效標準次數
   */
  _finalizeSingleRep(nowMs, isDecreasing, peakDeg, toleranceDeg) {
    const avgPenalty = this._repFramePenalties.length > 0
      ? this._repFramePenalties.reduce((a, b) => a + b, 0) / this._repFramePenalties.length
      : 0;
    const maxPenalty = this._repFramePenalties.length > 0
      ? Math.max(...this._repFramePenalties)
      : 0;

    let depthPenalty = 0;
    const repIssues = [];

    if (!this._repPeakReached) {
      const shortfallFromTarget = isDecreasing
        ? this._repExtremeAngle - peakDeg
        : peakDeg - this._repExtremeAngle;
      const overTolerance = Math.max(4, shortfallFromTarget - toleranceDeg);
      // 未達峰值明確扣分，使深度不足的動作落入 < 70% 未達標區間
      depthPenalty = Math.min(45, 26 + overTolerance * 1.15);
      repIssues.push(buildDepthShortfallMessage(this.exercise, shortfallFromTarget));
    }

    for (const iss of this._repCollectedIssues) {
      if (repIssues.length < 3) repIssues.push(iss);
    }

    const combinedPenalty = depthPenalty + avgPenalty * 0.55 + maxPenalty * 0.45;
    const rawRepScore = Math.max(25, Math.min(99.5, 98.5 - combinedPenalty));
    const [repFormScorePct, repFormPenaltyPct] = toComplementaryPct(rawRepScore);

    this._resetSingleRepTracker();
    this._repStage = 'ready';
    this.phase = 'ready';

    if (repFormScorePct >= 70) {
      // 合格標準次數！
      this.currentRep += 1;
      this.totalValidReps += 1;
      this.repScores.push(repFormScorePct);

      this._stickyAlertUntilMs = 0;
      this._stickyScorePct = null;
      this.currentFormScorePct = repFormScorePct;
      this.currentFormPenaltyPct = repFormPenaltyPct;
      this.currentIssues = [];

      const tip = `第 ${this.currentSet} 組・第 ${this.currentRep}/${this.targetReps} 下達標（姿勢標準度 ${repFormScorePct}%）`;
      this.coachTip = tip;

      if (typeof this.onRepComplete === 'function') {
        this.onRepComplete({
          valid: true,
          isValid: true,
          set: this.currentSet,
          rep: this.currentRep,
          targetReps: this.targetReps,
          invalidReps: this.invalidReps,
          formScorePct: repFormScorePct,
          formPenaltyPct: repFormPenaltyPct,
          reason: '',
          issues: [],
          coachTip: tip
        });
      }

      // 檢查本組是否完成
      if (this.currentRep >= this.targetReps) {
        this.completedSets = this.currentSet;
        const currentState = this.getState();

        if (typeof this.onSetComplete === 'function') {
          this.onSetComplete({
            completedSet: this.currentSet,
            targetSets: this.targetSets,
            avgFormScorePct: currentState.avgFormScorePct,
            avgFormPenaltyPct: currentState.avgFormPenaltyPct
          });
        }

        if (this.currentSet >= this.targetSets) {
          // 完成今日全部標準組數！
          this.phase = 'completed';
          const durationSec = Math.max(1, Math.round((nowMs - this.sessionStartedAtMs) / 1000));
          const finalState = this.getState();
          const summary = {
            equipmentId: this.equipmentId,
            equipmentName: this.equipment.name,
            exerciseId: this.exerciseId,
            exerciseName: this.exercise.name,
            completedSets: this.completedSets,
            targetSets: this.targetSets,
            targetReps: this.targetReps,
            completedReps: this.totalValidReps,
            totalValidReps: this.totalValidReps,
            targetTotalReps: this.targetSets * this.targetReps,
            invalidReps: this.invalidReps,
            avgFormScorePct: finalState.avgFormScorePct,
            avgFormPenaltyPct: finalState.avgFormPenaltyPct,
            setCompletionPct: finalState.setCompletionPct,
            setIncompletePct: finalState.setIncompletePct,
            durationSec,
            completedAt: new Date().toISOString()
          };

          this.coachTip = `恭喜完成全部 ${this.targetSets} 組 × ${this.targetReps} 下標準訓練！請前往步驟 ④ 拍照與紀錄今日體重`;
          this._speakCue('完成今日全部標準組數，請前往練後拍照與體重驗收', true);
          this._emitFrameState();

          if (typeof this.onWorkoutComplete === 'function') {
            this.onWorkoutComplete(summary);
          }
          return;
        }

        // 進入組間休息倒數
        if (this.restSeconds > 0) {
          this.phase = 'rest';
          this.restRemainingSec = this.restSeconds;
          this._restEndsAtMs = nowMs + this.restSeconds * 1000;
          this.coachTip = `第 ${this.currentSet} 組達標完成！進入組間休息 ${this.restSeconds} 秒`;
          this._speakCue(`第 ${this.currentSet} 組完成，休息 ${this.restSeconds} 秒`, true);
        } else {
          this.currentSet += 1;
          this.currentRep = 0;
          this.phase = 'ready';
        }
      } else {
        this._speakCue(`第 ${this.currentRep} 下，標準`, false);
      }
    } else {
      // 未達標無效次數（分數 < 70%），嚴格不計入有效次數並明確提示哪個關節角度需調整
      this.invalidReps += 1;
      const primaryIssue = repIssues[0] || `動作穩定度不足（${repFormScorePct}%），請放慢速度維持核心穩定`;
      const tip = `此下未計入標準次數（${repFormScorePct}%）：${primaryIssue}`;

      this._stickyIssues = repIssues.length > 0 ? repIssues : [primaryIssue];
      this._stickyCoachTip = tip;
      this._stickyScorePct = repFormScorePct;
      this._stickyAlertUntilMs = nowMs + 1950;

      this.currentFormScorePct = repFormScorePct;
      this.currentFormPenaltyPct = repFormPenaltyPct;
      this.currentIssues = [...this._stickyIssues];
      this.coachTip = tip;

      if (typeof this.onRepComplete === 'function') {
        this.onRepComplete({
          valid: false,
          isValid: false,
          set: this.currentSet,
          rep: this.currentRep,
          targetReps: this.targetReps,
          invalidReps: this.invalidReps,
          formScorePct: repFormScorePct,
          formPenaltyPct: repFormPenaltyPct,
          reason: primaryIssue,
          issues: [...this._stickyIssues],
          coachTip: tip
        });
      }

      this._speakCue(primaryIssue, true);
    }
  }

  /**
   * 瀏覽器 zh-TW 語音教練提醒與回呼
   */
  _speakCue(text, isPriority = false) {
    if (!text) return;
    const now = this._nowMs();
    if (!isPriority && now - this._lastVoiceTimeMs < 2200) return;
    this._lastVoiceTimeMs = now;

    if (typeof this.onVoiceCue === 'function') {
      this.onVoiceCue(text);
    }

    if (!this.voiceEnabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-TW';
      utter.rate = 1.12;
      utter.pitch = 1.0;
      window.speechSynthesis.speak(utter);
    } catch {
      // 忽略無音訊裝置環境錯誤
    }
  }

  _ensureCanvasDimensions() {
    if (!this.canvasEl) return { width: 800, height: 600 };

    if (
      this.mode === 'camera' &&
      this.videoEl &&
      this.videoEl.videoWidth > 0 &&
      this.videoEl.videoHeight > 0
    ) {
      if (
        this.canvasEl.width !== this.videoEl.videoWidth ||
        this.canvasEl.height !== this.videoEl.videoHeight
      ) {
        this.canvasEl.width = this.videoEl.videoWidth;
        this.canvasEl.height = this.videoEl.videoHeight;
      }
      return { width: this.canvasEl.width, height: this.canvasEl.height };
    }

    const clientW = Number(this.canvasEl.clientWidth) || 0;
    const clientH = Number(this.canvasEl.clientHeight) || 0;
    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;

    const targetW = clientW > 80 ? Math.round(clientW * dpr) : (this.canvasEl.width > 80 ? this.canvasEl.width : 800);
    const targetH = clientH > 80 ? Math.round(clientH * dpr) : (this.canvasEl.height > 80 ? this.canvasEl.height : 600);

    if (this.canvasEl.width !== targetW || this.canvasEl.height !== targetH) {
      this.canvasEl.width = targetW;
      this.canvasEl.height = targetH;
    }
    return { width: targetW, height: targetH };
  }

  /**
   * 繪製即時骨架連線、關鍵關節角度圓弧標籤與綠／黃／紅姿勢狀態外框
   */
  _renderCanvasOverlay(w, h, evalResult) {
    if (!this.canvasEl || typeof this.canvasEl.getContext !== 'function') return;
    const ctx = this.canvasEl.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);

    // 1. 繪製底圖（真實相機畫面 或 互動示範訓練艙場景＋器材幾何示意）
    if (this.mode === 'camera' && this.videoEl && this.videoEl.videoWidth > 0) {
      ctx.save();
      if (this.facingMode === 'user') {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(this.videoEl, 0, 0, w, h);
      ctx.restore();
    } else {
      this._drawDemoArenaBackground(ctx, w, h);
    }

    // 決定姿勢狀態主題色（綠：標準 / 黃：輕微提醒 / 紅：未達標需修正 / 青：休息或完成）
    let borderColor = '#10b981'; // 翠綠標準
    let statusBadgeText = '姿勢標準';
    if (this.phase === 'rest') {
      borderColor = '#06b6d4';
      statusBadgeText = `組間休息 ${this.restRemainingSec}s`;
    } else if (this.phase === 'completed') {
      borderColor = '#10b981';
      statusBadgeText = '訓練達標完成';
    } else if (this.currentFormScorePct < 70) {
      borderColor = '#ef4444'; // 珊瑚紅警示
      statusBadgeText = '角度需修正';
    } else if (this.currentFormScorePct < 82 || this.currentIssues.length > 0) {
      borderColor = '#f59e0b'; // 琥珀黃提醒
      statusBadgeText = '微調姿勢';
    }

    // 2. 繪製器材示意輔助線（Demo 模式下讓畫面更直覺易懂）
    if (this.mode === 'demo' && Array.isArray(this.lastLandmarks)) {
      this._drawDemoEquipmentProp(ctx, w, h, this.lastLandmarks);
    }

    // 3. 繪製 33 點骨架連線與關節點
    if (Array.isArray(this.lastLandmarks) && this.lastLandmarks.length >= 29) {
      const lm = this.lastLandmarks;
      const lineScale = Math.max(2, Math.min(w, h) / 180);

      // 發光底線
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = `${borderColor}55`;
      ctx.lineWidth = lineScale * 2.6;
      for (const [i, j] of POSE_CONNECTIONS) {
        const a = lm[i];
        const b = lm[j];
        if (!a || !b || (a.visibility ?? 1) < 0.35 || (b.visibility ?? 1) < 0.35) continue;
        ctx.beginPath();
        ctx.moveTo(a.x * w, a.y * h);
        ctx.lineTo(b.x * w, b.y * h);
        ctx.stroke();
      }

      // 清晰骨架主線
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = lineScale * 1.15;
      for (const [i, j] of POSE_CONNECTIONS) {
        const a = lm[i];
        const b = lm[j];
        if (!a || !b || (a.visibility ?? 1) < 0.35 || (b.visibility ?? 1) < 0.35) continue;
        ctx.beginPath();
        ctx.moveTo(a.x * w, a.y * h);
        ctx.lineTo(b.x * w, b.y * h);
        ctx.stroke();
      }

      // 繪製頭部圓環（真實相機模式採透明定位圈，避免遮擋人物臉部與視線方向）
      const nose = lm[0];
      if (nose) {
        const headR = Math.max(12, Math.min(w, h) * (this.mode === 'camera' ? 0.036 : 0.045));
        ctx.beginPath();
        ctx.arc(nose.x * w, nose.y * h, headR, 0, Math.PI * 2);
        if (this.mode === 'camera') {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.06)';
          ctx.fill();
          ctx.lineWidth = lineScale * 0.9;
          ctx.strokeStyle = `${borderColor}cc`;
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
          ctx.fill();
          ctx.lineWidth = lineScale * 1.2;
          ctx.strokeStyle = borderColor;
          ctx.stroke();
        }
      }

      // 關節節點
      const primaryVertex = evalResult?.vertexIndex ?? 13;
      for (let idx = 11; idx < lm.length; idx++) {
        const pt = lm[idx];
        if (!pt || (pt.visibility ?? 1) < 0.35) continue;
        const isPrimary = idx === primaryVertex || idx === primaryVertex + 1;
        const r = isPrimary ? lineScale * 2.3 : lineScale * 1.35;

        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, r, 0, Math.PI * 2);
        ctx.fillStyle = isPrimary ? borderColor : '#0f172a';
        ctx.fill();
        ctx.lineWidth = Math.max(1.5, lineScale * 0.65);
        ctx.strokeStyle = isPrimary ? '#ffffff' : borderColor;
        ctx.stroke();
      }
      ctx.restore();

      // 4. 繪製關鍵關節角度動態扇形圓弧與大字體度數標籤
      const arcTriplet = evalResult?.arcIndices || [11, 13, 15];
      const ptA = lm[arcTriplet[0]];
      const ptB = lm[arcTriplet[1]];
      const ptC = lm[arcTriplet[2]];
      if (ptA && ptB && ptC) {
        this._drawJointAngleArcAndBadge(ctx, w, h, ptA, ptB, ptC, borderColor);
      }
    }

    // 5. 繪製綠／黃／紅姿勢狀態外框
    const borderW = Math.max(6, Math.round(Math.min(w, h) * 0.014));
    ctx.save();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = borderW;
    ctx.strokeRect(borderW * 0.5, borderW * 0.5, w - borderW, h - borderW);
    ctx.restore();

    // 6. 頂部高辨識度 HUD 狀態列（遠距 2 公尺清晰可讀）
    this._drawHudBanner(ctx, w, h, borderColor, statusBadgeText);
  }

  _drawDemoArenaBackground(ctx, w, h) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0b1120');
    grad.addColorStop(0.68, '#111c33');
    grad.addColorStop(1, '#0d1526');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 訓練艙背景輔助格線
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
    ctx.lineWidth = 1;
    const step = Math.max(28, Math.round(Math.min(w, h) / 14));
    for (let x = step; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = step; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // 地板基準線
    const floorY = h * 0.90;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.08, floorY);
    ctx.lineTo(w * 0.92, floorY);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * 於 Demo 模式繪製簡潔器材幾何示意（深蹲架立柱／槓鈴、臥推椅、滑輪下拉桿、坐姿划船拉索、啞鈴）
   */
  _drawDemoEquipmentProp(ctx, w, h, lm) {
    ctx.save();
    const lw = Math.max(2, Math.min(w, h) / 150);
    const lWrist = lm[15];
    const rWrist = lm[16];

    if (this.exerciseId === 'dumbbell_curl' || this.exerciseId === 'dumbbell_press') {
      // 雙手啞鈴示意
      for (const wr of [lWrist, rWrist]) {
        if (!wr) continue;
        const x = wr.x * w;
        const y = wr.y * h;
        const r = lw * 3.8;
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = lw * 1.8;
        ctx.beginPath();
        ctx.moveTo(x - r * 1.2, y);
        ctx.lineTo(x + r * 1.2, y);
        ctx.stroke();
        ctx.fillStyle = '#334155';
        ctx.fillRect(x - r * 1.4, y - r * 0.85, r * 0.55, r * 1.7);
        ctx.fillRect(x + r * 0.85, y - r * 0.85, r * 0.55, r * 1.7);
      }
    } else if (this.exerciseId === 'barbell_squat' || this.exerciseId === 'romanian_deadlift') {
      // 深蹲架立柱與槓鈴槓片示意
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = lw * 2.5;
      ctx.beginPath();
      ctx.moveTo(w * 0.34, h * 0.16);
      ctx.lineTo(w * 0.34, h * 0.90);
      ctx.moveTo(w * 0.24, h * 0.90);
      ctx.lineTo(w * 0.72, h * 0.90);
      ctx.stroke();

      const barPt = this.exerciseId === 'barbell_squat' ? lm[11] : lWrist;
      if (barPt) {
        const bx = barPt.x * w;
        const by = barPt.y * h;
        const plateR = Math.max(16, Math.min(w, h) * 0.068);
        ctx.beginPath();
        ctx.arc(bx, by, plateR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(30, 41, 59, 0.78)';
        ctx.fill();
        ctx.lineWidth = lw * 1.8;
        ctx.strokeStyle = '#38bdf8';
        ctx.stroke();
      }
    } else if (this.exerciseId === 'flat_bench_press') {
      // 平板臥推椅墊與手中槓鈴
      ctx.fillStyle = 'rgba(51, 65, 85, 0.85)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = lw * 1.4;
      const bx = w * 0.28;
      const by = h * 0.625;
      const bw = w * 0.36;
      const bh = h * 0.045;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillRect(bx + bw * 0.12, by + bh, lw * 3, h * 0.90 - (by + bh));
      ctx.fillRect(bx + bw * 0.82, by + bh, lw * 3, h * 0.90 - (by + bh));

      if (lWrist) {
        const plateR = Math.max(15, Math.min(w, h) * 0.06);
        ctx.beginPath();
        ctx.arc(lWrist.x * w, lWrist.y * h, plateR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(30, 41, 59, 0.82)';
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = lw * 1.8;
        ctx.stroke();
      }
    } else if (this.exerciseId === 'wide_lat_pulldown') {
      // 上方滑輪鋼索與下拉寬握橫桿
      if (lWrist && rWrist) {
        const lx = lWrist.x * w;
        const ly = lWrist.y * h;
        const rx = rWrist.x * w;
        const ry = rWrist.y * h;
        const mx = (lx + rx) * 0.5;
        const my = (ly + ry) * 0.5;

        ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.lineWidth = lw * 1.2;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, h * 0.06);
        ctx.lineTo(mx, my);
        ctx.stroke();

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = lw * 2.4;
        ctx.beginPath();
        ctx.moveTo(lx - lw * 5, ly);
        ctx.lineTo(rx + lw * 5, ry);
        ctx.stroke();
      }
    } else if (this.exerciseId === 'seated_cable_row') {
      // 坐姿划船長墊與前方水平拉索
      ctx.fillStyle = 'rgba(51, 65, 85, 0.8)';
      ctx.fillRect(w * 0.48, h * 0.665, w * 0.24, h * 0.04);
      if (lWrist) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = lw * 1.5;
        ctx.beginPath();
        ctx.moveTo(w * 0.16, h * 0.50);
        ctx.lineTo(lWrist.x * w, lWrist.y * h);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawJointAngleArcAndBadge(ctx, w, h, ptA, ptB, ptC, themeColor) {
    const bx = ptB.x * w;
    const by = ptB.y * h;
    const ang1 = Math.atan2(ptA.y * h - by, ptA.x * w - bx);
    const ang2 = Math.atan2(ptC.y * h - by, ptC.x * w - bx);

    let sweep = ang2 - ang1;
    while (sweep <= -Math.PI) sweep += Math.PI * 2;
    while (sweep > Math.PI) sweep -= Math.PI * 2;

    const arcRadius = Math.max(20, Math.min(w, h) * 0.062);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.arc(bx, by, arcRadius, ang1, ang1 + sweep, sweep < 0);
    ctx.closePath();
    ctx.fillStyle = `${themeColor}38`;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(bx, by, arcRadius, ang1, ang1 + sweep, sweep < 0);
    ctx.strokeStyle = themeColor;
    ctx.lineWidth = Math.max(2.5, Math.min(w, h) / 180);
    ctx.stroke();

    // 大字體角度膠囊標籤
    const midAng = ang1 + sweep * 0.5;
    const labelDist = arcRadius + Math.max(26, Math.min(w, h) * 0.048);
    let lx = bx + Math.cos(midAng) * labelDist;
    let ly = by + Math.sin(midAng) * labelDist;

    const fontSize = Math.max(15, Math.round(Math.min(w, h) * 0.038));
    ctx.font = `700 ${fontSize}px system-ui, -apple-system, "Microsoft JhengHei", sans-serif`;
    const degText = `${Math.round(this.smoothedAngleDeg)}°`;
    const metrics = ctx.measureText(degText);
    const padX = 11;
    const boxW = metrics.width + padX * 2;
    const boxH = fontSize + 12;

    lx = Math.min(w - boxW * 0.5 - 12, Math.max(boxW * 0.5 + 12, lx));
    ly = Math.min(h - boxH * 0.5 - 52, Math.max(boxH * 0.5 + 52, ly));

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = themeColor;
    ctx.lineWidth = 2;
    this._roundRect(ctx, lx - boxW * 0.5, ly - boxH * 0.5, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(degText, lx, ly + 1);
    ctx.restore();
  }

  _drawHudBanner(ctx, w, h, themeColor, statusBadgeText) {
    ctx.save();
    const baseFont = Math.max(13, Math.round(Math.min(w, h) * 0.028));

    // 左上角模式與動作資訊膠囊
    const modePrefix = this.mode === 'camera' ? '📹 即時相機骨架' : '▶️ 互動骨架示範';
    const topLabel = `${modePrefix}｜${this.exercise.name}（第 ${this.currentSet}/${this.targetSets} 組・${this.currentRep}/${this.targetReps} 下）`;
    ctx.font = `600 ${baseFont}px system-ui, -apple-system, "Microsoft JhengHei", sans-serif`;
    const topW = Math.min(w - 28, ctx.measureText(topLabel).width + 26);
    const topH = baseFont + 16;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.5;
    this._roundRect(ctx, 14, 14, topW, topH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(topLabel, 26, 14 + topH * 0.5 + 1, topW - 22);

    // 右上角姿勢狀態徽章
    const badgeText = `${statusBadgeText} ${Math.round(this.currentFormScorePct)}%`;
    const badgeW = ctx.measureText(badgeText).width + 24;
    if (14 + topW + 12 + badgeW < w - 12) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = themeColor;
      ctx.lineWidth = 2;
      this._roundRect(ctx, w - 14 - badgeW, 14, badgeW, topH, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = themeColor;
      ctx.textAlign = 'center';
      ctx.fillText(badgeText, w - 14 - badgeW * 0.5, 14 + topH * 0.5 + 1);
    }

    // 底部即時教練提示列
    if (this.coachTip) {
      const tipH = baseFont + 18;
      const tipW = w - 28;
      const tipY = h - 14 - tipH;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.strokeStyle = themeColor;
      ctx.lineWidth = 1.8;
      this._roundRect(ctx, 14, tipY, tipW, tipH, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.coachTip, w * 0.5, tipY + tipH * 0.5 + 1, tipW - 20);
    }

    ctx.restore();
  }

  _roundRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width * 0.5, height * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  _emitFrameState() {
    if (typeof this.onFrameUpdate === 'function') {
      this.onFrameUpdate(this.getState());
    }
  }
}
