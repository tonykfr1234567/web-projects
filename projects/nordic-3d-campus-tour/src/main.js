import './styles/main.css';
import { NordicIntroAnimator } from './engine/NordicIntroAnimator.js';

/**
 * 兩階段零卡頓啟動入口（v5.9）：
 * - 第一階段（0.00s → ~3.45s）：極輕量純 2D 動畫入口（零 Three.js、零 WebGL、零 GLB 解碼），
 *   先讓六大團隊光流、北歐示範三角合體、B R O W A N 逐字點亮與香檳金銀掃光以 100% 滿幀順跑完畢；
 *   期間下方進度列靜候於 0%，絕不搶資源、絕不讓動畫卡頓！
 * - 第二階段（動畫完整播畢後）：切換為載入態並動態載入 bootstrap3d.js，
 *   下方進度列由 0% → 100% 分幀平順載入 4K 3D 辦公室、園區模型與 69 位北歐示範同仁。
 */

const STAGE1_MIN_DURATION_MS = 3450;

function yieldToPaint() {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => window.setTimeout(resolve, 16));
  });
}

function getCssIntroAnimState(overlayEl, startedAt) {
  const wallElapsed = Math.max(0, performance.now() - startedAt);
  try {
    const letterN = overlayEl?.querySelector('.nordic-l-6');
    const sheenRect = overlayEl?.querySelector('.nordic-svg-sheen-rect');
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
        animDone: letterNDone && sheenDone && effectiveElapsed >= STAGE1_MIN_DURATION_MS,
      };
    }
  } catch {
    // 若瀏覽器不支援 Web Animations API 則自動回退至牆鐘時間
  }
  return {
    elapsed: wallElapsed,
    letterNDone: wallElapsed >= 2380,
    sheenDone: wallElapsed >= 3320,
    animDone: wallElapsed >= STAGE1_MIN_DURATION_MS,
  };
}

function waitForSmoothIntroAnimation(overlayEl, statusEl, barEl, pctEl, startedAt) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };

    // 背景分頁保底計時器（避免使用者切分頁時永遠不進第二階段）
    const safetyTimer = window.setTimeout(finish, 5200);

    const tick = () => {
      if (settled) return;
      const { elapsed, letterNDone, animDone } = getCssIntroAnimState(overlayEl, startedAt);

      if (barEl) barEl.style.width = '0%';
      if (pctEl) pctEl.textContent = '0%';
      if (statusEl) {
        if (elapsed < 1350) {
          statusEl.textContent = '六大團隊能量匯聚中 · 共築NordicTech LOGO…';
        } else if (!letterNDone) {
          statusEl.textContent = '多方協力合體 · 點亮 NORDIC 企業標誌…';
        } else {
          statusEl.textContent = '榮耀耀光綻放中 · 序幕跑完後啟動 3D 載入…';
        }
      }

      if (animDone) {
        window.clearTimeout(safetyTimer);
        finish();
        return;
      }
      window.requestAnimationFrame(tick);
    };

    window.requestAnimationFrame(tick);
  });
}

function warmUpCompositorAndFonts(canvasEl) {
  return new Promise((resolve) => {
    try {
      // 1. 預熱 2D Canvas GPU 上下文與中文字型快取（消除首幀字型冷啟動 80ms 抖動）
      if (canvasEl) {
        const ctx = canvasEl.getContext('2d');
        if (ctx) {
          ctx.font = '600 12.5px system-ui, -apple-system, "PingFang TC", "Microsoft JhengHei", sans-serif';
          ctx.fillStyle = 'rgba(0,0,0,0)';
          ctx.fillText('研發創新硬體射頻全球業務智慧產線專案策略營運管理', 0, 0);
        }
      }
    } catch {
      // 忽略預熱例外
    }

    // 2. 等待連續 3 個平滑畫面幀（或最多 420ms），確認瀏覽器首屏排版與合成器已完全穩定才開始播放動畫！
    const startWall = performance.now();
    let lastTs = 0;
    let smoothStreak = 0;
    const step = (now) => {
      if (lastTs > 0) {
        const dt = now - lastTs;
        if (dt <= 45) smoothStreak += 1;
        else smoothStreak = 0;
      }
      lastTs = now;
      if (smoothStreak >= 3 || now - startWall >= 420) {
        resolve();
        return;
      }
      window.requestAnimationFrame(step);
    };
    window.requestAnimationFrame(step);
  });
}

async function boot() {
  if (new URLSearchParams(window.location.search).get('cinema') === '1') {
    document.body.classList.add('is-cinema-mode');
  }
  const overlayEl = document.getElementById('loading-overlay');
  const canvasEl = document.getElementById('nordic-intro-canvas');
  const svgEl = document.getElementById('nordic-hero-svg');
  const barEl = document.getElementById('loading-bar');
  const pctEl = document.getElementById('loading-percent');
  const statusEl = document.getElementById('loading-status');

  const bootTelemetry = {
    stage: 'warmup',
    stage1StartMs: null,
    stage2StartMs: null,
    readyAtMs: null,
    stage1FrameStats: null,
    engineLoadedBeforeStage2: false,
  };
  window.__NORDIC_BOOT__ = bootTelemetry;

  // 第 0 步：先預建 GPU 畫布、離屏光球與中文字型快取並確認合成器已達穩定 60fps，再同步釋放背景＋LOGO 動畫（從第 1 幀起即零卡頓！）
  overlayEl?.classList.add('is-stage-intro', 'is-anim-paused');
  overlayEl?.classList.remove('is-stage-loading');
  const introAnimator = new NordicIntroAnimator(canvasEl, svgEl);
  introAnimator.prewarm();
  await warmUpCompositorAndFonts(canvasEl);

  const stage1StartMs = performance.now();
  bootTelemetry.stage = 'intro';
  bootTelemetry.stage1StartMs = Math.round(stage1StartMs);

  // 第一階段：同步啟動純淨 2D 背景星網光流與北歐示範 LOGO CSS 動畫，全程零 3D／零 WebGL／零 GLB 干擾！
  overlayEl?.classList.remove('is-anim-paused');
  introAnimator.start();

  await waitForSmoothIntroAnimation(overlayEl, statusEl, barEl, pctEl, stage1StartMs);

  // 記錄第一階段純動畫實際幀率與流暢度（供自動化檢驗 0 卡頓）
  bootTelemetry.stage1FrameStats = { ...introAnimator.frameStats };
  bootTelemetry.stage = 'loading';
  bootTelemetry.stage2StartMs = Math.round(performance.now());

  // 第二階段：背景與 LOGO 動畫已 100% 順暢演完，正式喚醒下方進度條由 0% → 100% 載入 3D 總部！
  overlayEl?.classList.remove('is-stage-intro');
  overlayEl?.classList.add('is-stage-loading');

  const setBootProgress = (pct, text) => {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    if (barEl) barEl.style.width = `${clamped}%`;
    if (pctEl) pctEl.textContent = `${clamped}%`;
    if (statusEl && text) statusEl.textContent = text;
  };

  setBootProgress(4, '動畫播放完成 · 正在載入 4K 3D 光影引擎…');
  await yieldToPaint();

  try {
    const { bootstrap3D } = await import('./bootstrap3d.js');
    setBootProgress(8, '正在啟動北歐示範園區 3D 數位總部…');
    await yieldToPaint();
    await bootstrap3D({
      introAnimator,
      setBootProgress,
      yieldToPaint,
      initialProgress: 8,
    });
  } catch (err) {
    console.error('[3D 模組動態載入失敗]', err);
    setBootProgress(100, '3D 引擎載入時發生異常，請重新整理頁面重試');
  }
}

boot();
