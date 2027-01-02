// v6.0 端側即時 33 點人體骨架抓捕與動作對錯自動提醒修正引擎（MediaPipe Pose Landmarker 零額度本地運行）

const MEDIAPIPE_BUNDLE_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs';
const MEDIAPIPE_WASM_ROOT = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

// 人體主要骨骼連線（MediaPipe 33 點標準索引）
export const POSE_BONES = [
  [11, 12], // 雙肩
  [11, 13], [13, 15], // 左臂
  [12, 14], [14, 16], // 右臂
  [11, 23], [12, 24], // 軀幹兩側
  [23, 24], // 骨盆
  [23, 25], [25, 27], // 左腿
  [24, 26], [26, 28], // 右腿
  [0, 11], [0, 12] // 頸部至頭部中心參考
];

export class RealtimePoseCoachEngine {
  constructor() {
    this.landmarker = null;
    this.status = 'idle'; // 'idle' | 'loading' | 'ready' | 'fallback'
    this.lastRunMs = 0;
    this.lastResult = null;
    this.busy = false;
  }

  async init() {
    if (this.status === 'loading' || this.status === 'ready') return;
    this.status = 'loading';
    try {
      const vision = await import(/* @vite-ignore */ MEDIAPIPE_BUNDLE_URL);
      const { FilesetResolver, PoseLandmarker } = vision;
      const wasmFileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_ROOT);
      this.landmarker = await PoseLandmarker.createFromOptions(wasmFileset, {
        baseOptions: {
          modelAssetPath: POSE_MODEL_URL,
          delegate: 'GPU'
        },
        runningMode: 'IMAGE',
        numPoses: 1,
        minPoseDetectionConfidence: 0.42,
        minPosePresenceConfidence: 0.42,
        minTrackingConfidence: 0.42
      });
      this.status = 'ready';
    } catch (_err) {
      // 若 GPU delegate 不支援，退回 CPU WASM 再試一次
      try {
        const vision = await import(/* @vite-ignore */ MEDIAPIPE_BUNDLE_URL);
        const { FilesetResolver, PoseLandmarker } = vision;
        const wasmFileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_ROOT);
        this.landmarker = await PoseLandmarker.createFromOptions(wasmFileset, {
          baseOptions: {
            modelAssetPath: POSE_MODEL_URL,
            delegate: 'CPU'
          },
          runningMode: 'IMAGE',
          numPoses: 1,
          minPoseDetectionConfidence: 0.42,
          minPosePresenceConfidence: 0.42,
          minTrackingConfidence: 0.42
        });
        this.status = 'ready';
      } catch (_err2) {
        this.status = 'fallback';
      }
    }
  }

  /**
   * 對當前取景畫面執行 33 點人體關節偵測並分析動作對錯與具體修正口令
   */
  evaluateFrame(sourceCanvas, scheme, poseTemplateId, nowMs) {
    if (this.status !== 'ready' || !this.landmarker) {
      return this.lastResult;
    }
    // 節流每 120ms 推論一次（約 8~10 FPS 即時動作追蹤，兼顧手機省電與流暢度）
    if (nowMs - this.lastRunMs < 120 || this.busy) {
      return this.lastResult;
    }
    this.lastRunMs = nowMs;
    this.busy = true;
    try {
      const det = this.landmarker.detect(sourceCanvas);
      if (det && det.landmarks && det.landmarks.length > 0) {
        const lm = det.landmarks[0];
        this.lastResult = this.analyzePoseCorrectness(lm, scheme, poseTemplateId);
      } else {
        this.lastResult = {
          detected: false,
          poseScore: 0,
          isCorrect: false,
          statusLabel: '未偵測到完整人物',
          primaryCorrection: '請讓人物上半身或全身進入取景框，AI 將自動抓出 33 點骨架指導動作',
          issues: [],
          goodChecks: [],
          landmarks: null,
          issueJoints: new Set(),
          fixArrows: []
        };
      }
    } catch (_e) {
      // 忽略單幀推論錯誤
    } finally {
      this.busy = false;
    }
    return this.lastResult;
  }

  /**
   * 依真實人體 33 點關節向量計算：肩膀歪斜/僵硬角度、雙手肘自然曲線、頭部姿態、站位黃金點與顯瘦比例
   */
  analyzePoseCorrectness(lm, scheme, poseTemplateId) {
    const nose = lm[0];
    const lEar = lm[7];
    const rEar = lm[8];
    const lSh = lm[11];
    const rSh = lm[12];
    const lEl = lm[13];
    const rEl = lm[14];
    const lWr = lm[15];
    const rWr = lm[16];
    const lHip = lm[23];
    const rHip = lm[24];
    const lAnk = lm[27];
    const rAnk = lm[28];

    const issues = [];
    const goodChecks = [];
    const issueJoints = new Set();
    const fixArrows = [];

    const shWidth = Math.hypot(lSh.x - rSh.x, lSh.y - rSh.y);
    const shMidX = (lSh.x + rSh.x) * 0.5;
    const shMidY = (lSh.y + rSh.y) * 0.5;
    const hipMidX = (lHip.x + rHip.x) * 0.5;
    const hipMidY = (lHip.y + rHip.y) * 0.5;
    const torsoH = Math.max(0.08, Math.hypot(shMidX - hipMidX, shMidY - hipMidY));
    const shAspect = shWidth / torsoH; // 正面僵硬站姿通常 > 0.72；側身 30° 顯瘦站姿約 0.42 ~ 0.68
    const shTiltDeg = Math.abs(Math.atan2(lSh.y - rSh.y, lSh.x - rSh.x) * 180 / Math.PI);
    const normalizedTilt = Math.min(shTiltDeg, Math.abs(180 - shTiltDeg));

    // 1. 檢查手部與手肘動作（避免「雙手垂直貼大腿」的僵硬證件照站姿）
    const lElbowAngle = angleDeg(lSh, lEl, lWr);
    const rElbowAngle = angleDeg(rSh, rEl, rWr);
    const wristDist = Math.hypot(lWr.x - rWr.x, lWr.y - rWr.y);
    const lWrNearBodySide = Math.abs(lWr.x - lHip.x) < shWidth * 0.42 && lWr.y > hipMidY - torsoH * 0.08;
    const rWrNearBodySide = Math.abs(rWr.x - rHip.x) < shWidth * 0.42 && rWr.y > hipMidY - torsoH * 0.08;
    const bothArmsStiffStraight = lElbowAngle > 152 && rElbowAngle > 152 && wristDist > shWidth * 0.68;

    if (bothArmsStiffStraight || (lWrNearBodySide && rWrNearBodySide && wristDist > shWidth * 0.62)) {
      issues.push({
        part: '雙手動作',
        msg: '雙手垂直貼腿顯得僵硬！請雙手自然交疊於腰前，或單手輕扶欄杆／撥髮',
        severity: 'high'
      });
      issueJoints.add(13);
      issueJoints.add(14);
      issueJoints.add(15);
      issueJoints.add(16);
      // 畫修正箭頭：指引雙手腕往腰前中心收攏
      fixArrows.push({ from: lWr, to: { x: hipMidX + 0.01, y: hipMidY - 0.02 }, label: '手收腰前' });
      fixArrows.push({ from: rWr, to: { x: hipMidX - 0.01, y: hipMidY - 0.02 }, label: '自然交疊' });
    } else if (poseTemplateId === 'closeup_hand' && Math.min(lWr.y, rWr.y) > shMidY + torsoH * 0.1) {
      issues.push({
        part: '抬手特寫',
        msg: '目前手部偏低，請抬起單手輕撥耳後髮絲或輕托下巴，營造柔美三角線條',
        severity: 'medium'
      });
      issueJoints.add(13);
      issueJoints.add(15);
      fixArrows.push({ from: lWr, to: { x: lEar.x, y: lEar.y + 0.03 }, label: '輕撥耳後' });
    } else {
      goodChecks.push('手部曲線自然放鬆（無僵硬貼腿）');
    }

    // 2. 檢查肩膀與身體側轉角度（氛圍人像最忌諱雙肩死板正對鏡頭）
    const wantsAngledBody = ['lean_rail', 'cross_legs', 'seated_diag', 'street_walk'].includes(poseTemplateId);
    if (wantsAngledBody && shAspect > 0.72 && normalizedTilt < 3.5) {
      issues.push({
        part: '肩膀角度',
        msg: '雙肩死板正對鏡頭顯寬！請身體微側 30°、一肩略低放鬆，立刻拍出顯瘦立體感',
        severity: 'high'
      });
      issueJoints.add(11);
      issueJoints.add(12);
      fixArrows.push({ from: lSh, to: { x: lSh.x - 0.04, y: lSh.y + 0.02 }, label: '側身 30°' });
    } else if (normalizedTilt > 16) {
      issues.push({
        part: '肩膀高低',
        msg: `雙肩傾斜達 ${normalizedTilt.toFixed(0)}° 過於聳肩，請把高側肩膀自然放鬆下沉`,
        severity: 'medium'
      });
      issueJoints.add(11);
      issueJoints.add(12);
    } else {
      goodChecks.push('身體微側 30° 顯瘦線條極佳');
    }

    // 3. 檢查臉部站位與構圖黃金錨點偏差
    const anchorDx = scheme.anchor.x - nose.x;
    const anchorDy = (scheme.anchor.y - 0.08) - nose.y;
    const headDist = Math.hypot(anchorDx, anchorDy);
    if (headDist > 0.19) {
      const dirH = anchorDx > 0.06 ? '請人物往畫面右側移動半步' : (anchorDx < -0.06 ? '請人物往畫面左側移動半步' : '');
      const dirV = anchorDy > 0.07 ? '鏡頭稍微往上帶多留腳部' : (anchorDy < -0.07 ? '鏡頭稍微往下壓避開頭頂空太大' : '');
      const moveMsg = [dirH, dirV].filter(Boolean).join('，');
      issues.push({
        part: '人物站位',
        msg: `${moveMsg}，讓臉部對準黃金分割點`,
        severity: 'medium'
      });
      issueJoints.add(0);
      fixArrows.push({ from: nose, to: { x: scheme.anchor.x, y: scheme.anchor.y - 0.07 }, label: '移至黃金點' });
    } else {
      goodChecks.push('臉部精準落於三分線黃金焦點');
    }

    // 4. 檢查腿部延伸（若全身入鏡且為交叉顯腿長模式）
    const legsVisible = (lAnk.visibility ?? 0) > 0.45 && (rAnk.visibility ?? 0) > 0.45;
    if (legsVisible && poseTemplateId === 'cross_legs') {
      const ankleSpan = Math.abs(lAnk.x - rAnk.x);
      const ankleYDiff = Math.abs(lAnk.y - rAnk.y);
      if (ankleSpan < shWidth * 0.35 && ankleYDiff < 0.03) {
        issues.push({
          part: '腿部延伸',
          msg: '雙腳併攏站太直！請將前腳往斜前方伸出半步點地，瞬間拉長腿部視覺比例',
          severity: 'medium'
        });
        issueJoints.add(25);
        issueJoints.add(27);
        fixArrows.push({ from: lAnk, to: { x: lAnk.x + 0.07, y: Math.min(0.92, lAnk.y + 0.05) }, label: '前腳斜伸' });
      } else {
        goodChecks.push('腿部前後錯落延伸比例修長');
      }
    }

    // 5. 計算動作正確度總分（0~100）
    let deduction = 0;
    for (const it of issues) {
      deduction += it.severity === 'high' ? 18 : 11;
    }
    const poseScore = Math.max(46, Math.min(99, Math.round(98 - deduction)));
    const isCorrect = issues.length === 0;
    const statusLabel = isCorrect
      ? `✅ 姿勢正確（${poseScore} 分）`
      : `⚠️ 待修正 ${issues.length} 處（${poseScore} 分）`;
    const primaryCorrection = isCorrect
      ? `動作完美！${goodChecks.slice(0, 2).join(' · ')}，穩住按快門！`
      : `【動作修正】${issues[0].msg}`;

    return {
      detected: true,
      poseScore,
      isCorrect,
      statusLabel,
      primaryCorrection,
      issues,
      goodChecks,
      landmarks: lm,
      issueJoints,
      fixArrows,
      bodyAnchor: { x: nose.x, y: (nose.y + shMidY) * 0.5 }
    };
  }
}

function angleDeg(a, b, c) {
  const abx = a.x - b.x;
  const aby = a.y - b.y;
  const cbx = c.x - b.x;
  const cby = c.y - b.y;
  const dot = abx * cbx + aby * cby;
  const mag = Math.max(1e-5, Math.hypot(abx, aby) * Math.hypot(cbx, cby));
  const cos = Math.max(-1, Math.min(1, dot / mag));
  return (Math.acos(cos) * 180) / Math.PI;
}

/**
 * 將真實偵測到的 33 點人體關節骨骼、紅/綠對錯點與動作修正方向箭頭繪製於 AR 取景畫布
 */
export function drawDetectedPoseOverlay(ctx, w, h, poseResult, timeMs) {
  if (!poseResult || !poseResult.detected || !poseResult.landmarks) return;
  const lm = poseResult.landmarks;
  const issueJoints = poseResult.issueJoints || new Set();
  const pulse = 1 + Math.sin(timeMs / 210) * 0.14;

  ctx.save();

  // 1. 畫出即時追蹤到的真人骨骼連線（有問題的骨骼段亮橘紅色，正確骨骼段亮翡翠綠）
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  for (const [aIdx, bIdx] of POSE_BONES) {
    const a = lm[aIdx];
    const b = lm[bIdx];
    if (!a || !b) continue;
    if ((a.visibility ?? 1) < 0.35 || (b.visibility ?? 1) < 0.35) continue;
    const hasIssue = issueJoints.has(aIdx) || issueJoints.has(bIdx);
    ctx.strokeStyle = hasIssue ? 'rgba(248, 113, 113, 0.92)' : 'rgba(52, 211, 153, 0.92)';
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
    ctx.stroke();
  }

  // 2. 畫出 13 個關鍵關節圓點（頭、雙肩、雙肘、雙腕、雙髖、雙膝、雙踝）
  const keyIndices = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  for (const idx of keyIndices) {
    const pt = lm[idx];
    if (!pt || (pt.visibility ?? 1) < 0.35) continue;
    const x = pt.x * w;
    const y = pt.y * h;
    const hasIssue = issueJoints.has(idx);

    if (hasIssue) {
      // 呼吸橘紅警示外環
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.9)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(x, y, 11 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = hasIssue ? '#ef4444' : '#10b981';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, hasIssue ? 6.2 : 5.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 3. 畫出動作修正方向箭頭與直白標籤（告訴被攝者手/肩要移去哪裡）
  if (Array.isArray(poseResult.fixArrows)) {
    for (const arr of poseResult.fixArrows) {
      const fx = arr.from.x * w;
      const fy = arr.from.y * h;
      const tx = arr.to.x * w;
      const ty = arr.to.y * h;
      if (Math.hypot(tx - fx, ty - fy) < 14) continue;

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      const ang = Math.atan2(ty - fy, tx - fx);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - 13 * Math.cos(ang - 0.45), ty - 13 * Math.sin(ang - 0.45));
      ctx.lineTo(tx - 13 * Math.cos(ang + 0.45), ty - 13 * Math.sin(ang + 0.45));
      ctx.closePath();
      ctx.fill();

      if (arr.label) {
        const mx = (fx + tx) * 0.5;
        const my = (fy + ty) * 0.5 - 12;
        ctx.font = `700 ${Math.max(12, Math.round(w * 0.028))}px "Microsoft JhengHei", sans-serif`;
        const tw = ctx.measureText(arr.label).width;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.beginPath();
        ctx.roundRect(mx - tw * 0.5 - 7, my - 14, tw + 14, 22, 7);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.textAlign = 'center';
        ctx.fillText(arr.label, mx, my + 2);
      }
    }
  }

  ctx.restore();
}
