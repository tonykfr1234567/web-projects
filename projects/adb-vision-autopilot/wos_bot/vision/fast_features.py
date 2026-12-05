"""v6 圖像辨識加速原語集（fast_features.py）。

提供經本機真實凍結截圖庫實證驗證之微秒～毫秒級視覺加速工具：
1. 四區步長色彩簽章預篩（< 0.25 ms）：快速判別畫面大類（暗幕彈窗／主城野外／藍頂子頁／其他），加速畫面辨識剪枝。
2. 五態 HSV 按鈕色彩分類器（< 0.15 ms）：秒分鮮綠可領、鮮藍可用、橘金課金警戒、灰化冷卻（0 OCR 跳過）、含藍鑽警示。
3. 步長感知雜湊（Fast dHash < 0.08 ms、Fast pHash < 0.14 ms）、Sobel 梯度輪廓比對（~0.35 ms）、局部快速 SSIM（~0.20 ms）與按需 ORB。
4. HUD 數值專用連通元件（CCA）＋ 10x16 字形餘弦矩陣辨識（~0.5 ms，較 PaddleOCR 快 150~200 倍；低信心自動回退完整 OCR，絕不用於鑽石與黑名單）。
"""

from __future__ import annotations

import json
import os
import re
import threading
import time
import zlib
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np

# v6.31 Benchmark X2：實測 12 張真實 720x1280 畫面，cv2.setNumThreads(8) 勝過預設 16（991.84->947.17ms、比對快 1.08x、0 差異）與網路說法 1（1139.58ms）
try:
    cv2.setNumThreads(min(8, max(2, (os.cpu_count() or 8) // 2)))
except Exception:
    pass

from ..config_loader import PROJECT_ROOT


# ==============================================================================
# 1. 四區色彩簽章預篩（< 0.25 ms）
# ==============================================================================

def extract_screen_color_signature(frame_bgr: np.ndarray) -> Dict[str, float]:
    """對 720x1280 影格 4 個固定區域以 1/4 步長取樣，計算微秒級色彩簽章。"""
    if frame_bgr is None or frame_bgr.size == 0:
        return {"corner_luma": 0.0, "top_blue_dom": 0.0, "bot_blue_dom": 0.0, "center_std": 0.0}
    fh, fw = frame_bgr.shape[:2]
    if fh < 200 or fw < 200:
        luma = float(frame_bgr.mean())
        return {"corner_luma": luma, "top_blue_dom": 0.0, "bot_blue_dom": 0.0, "center_std": float(frame_bgr.std())}

    # v6.67 Benchmark BH3a：TLS 連續 (64,16,3) 四角拼接＋單次 cv2.sumElems 取代 4 次跨距 cv2.mean（四角快 1.22x、0.00 誤差）
    # v6.68 Benchmark BI1c：預配置 TLS center_buf 與固定 1D 檢視避免跨距 .reshape(-1,1) 堆積拷貝（整函式 2,203.71->1,172.94ms 快 1.88x、0/8 誤差）
    st = getattr(_PHASH_TLS, "sig_state", None)
    if st is None or st[0] != (fh, fw):
        cbuf = np.empty((64, 16, 3), dtype=np.uint8)
        c_shape = frame_bgr[fh // 4 : (fh * 3) // 4 : 16, fw // 4 : (fw * 3) // 4 : 16].shape
        mbuf = np.empty(c_shape, dtype=np.uint8)
        mbuf_1c = mbuf.reshape(-1, 1)
        st = ((fh, fw), cbuf, mbuf, mbuf_1c)
        _PHASH_TLS.sig_state = st
    _, cbuf, mbuf, mbuf_1c = st
    cbuf[0:16] = frame_bgr[:64:4, :64:4]
    cbuf[16:32] = frame_bgr[:64:4, fw - 64 :: 4]
    cbuf[32:48] = frame_bgr[fh - 64 :: 4, :64:4]
    cbuf[48:64] = frame_bgr[fh - 64 :: 4, fw - 64 :: 4]
    sc = cv2.sumElems(cbuf)
    corner_luma = (sc[0] + sc[1] + sc[2]) / 3072.0

    mt = cv2.mean(frame_bgr[8:58:4, 150 : min(fw, 500) : 4])
    top_blue_dom = mt[0] - mt[2]

    mb = cv2.mean(frame_bgr[max(0, fh - 80) : max(1, fh - 15) : 4, 40 : min(fw, 560) : 4])
    bot_blue_dom = mb[0] - mb[2]

    if mbuf.size > 0:
        mbuf[:] = frame_bgr[fh // 4 : (fh * 3) // 4 : 16, fw // 4 : (fw * 3) // 4 : 16]
        _, sd = cv2.meanStdDev(mbuf_1c)
        center_std = float(sd[0, 0])
    else:
        center_std = 0.0

    return {
        "corner_luma": round(corner_luma, 2),
        "top_blue_dom": round(top_blue_dom, 2),
        "bot_blue_dom": round(bot_blue_dom, 2),
        "center_std": round(center_std, 2),
    }


def classify_screen_category(frame_bgr: np.ndarray) -> Tuple[str, Dict[str, float]]:
    """將影格歸類為 'dark_modal' | 'city_or_world' | 'blue_subpage' | 'other'（耗時 < 0.25 ms）。"""
    sig = extract_screen_color_signature(frame_bgr)
    cl = sig["corner_luma"]
    tb = sig["top_blue_dom"]
    bb = sig["bot_blue_dom"]

    if cl < 74.0 and tb < 62.0:
        return "dark_modal", sig
    if cl >= 112.0 and 38.0 <= tb <= 66.0 and 52.0 <= bb <= 88.0:
        return "city_or_world", sig
    if tb >= 66.0 and cl < 120.0:
        return "blue_subpage", sig
    return "other", sig


# ==============================================================================
# 2. 五態 HSV 按鈕色彩分類器 & Alas color_similarity_2d（< 0.15 ms）
# ==============================================================================

def color_similarity_2d(patch_bgr: np.ndarray, target_bgr: Tuple[int, int, int]) -> np.ndarray:
    """Alas 風格 2D 色彩相似度矩陣（v6.64 Benchmark BE2b：單趟 3 通道 SIMD absdiff＋split＋原地 max/subtract，1,959.30->1,545.67ms 再快 1.27x、0 像素差異）。"""
    if patch_bgr is None or patch_bgr.size == 0:
        return np.empty((0, 0), dtype=np.uint8)
    diff = cv2.absdiff(patch_bgr, (int(target_bgr[0]), int(target_bgr[1]), int(target_bgr[2]), 0))
    b, g, r = cv2.split(diff)
    cv2.max(b, g, dst=b)
    cv2.max(b, r, dst=b)
    cv2.subtract(255, b, dst=b)
    return b


_CBS_GREEN_LO = np.array([38, 85, 110], dtype=np.uint8)
_CBS_GREEN_HI = np.array([84, 255, 255], dtype=np.uint8)
_CBS_BLUE_LO = np.array([95, 80, 115], dtype=np.uint8)
_CBS_BLUE_HI = np.array([128, 255, 255], dtype=np.uint8)
_CBS_ORANGE_LO = np.array([10, 115, 140], dtype=np.uint8)
_CBS_ORANGE_HI = np.array([28, 255, 255], dtype=np.uint8)
_CBS_NONGRAY_LO = np.array([0, 48, 95], dtype=np.uint8)
_CBS_NONGRAY_HI = np.array([180, 255, 255], dtype=np.uint8)
_CBS_DIA_LO = np.array([88, 135, 175], dtype=np.uint8)
_CBS_DIA_HI = np.array([108, 255, 255], dtype=np.uint8)


def classify_button_state(patch_bgr: np.ndarray) -> Tuple[str, Dict[str, float]]:
    """單按鈕／技能格 5 態色彩秒判（v6.21 Benchmark N1a：OpenCV C++ SIMD inRange＋countNonZero＋cv2.mean 補集算灰階，實測提速 2.52x、255/255 零誤差）。

    回傳狀態：
      - 'diamond_icon_risk' : 按鈕內偵測到小顆亮青藍鑽石圖示（零鑽石防護優先攔截）
      - 'orange_paid_risk'  : 橘金／金黃色課金／通行證誘點按鈕（高風險警戒）
      - 'green_claim'       : 鮮綠色「領取／免費／一鍵領取」安全優先通道
      - 'blue_action'       : 鮮藍色「出征／採集／捐獻／幫助／訓練」可用按鈕
      - 'gray_cooldown'     : 灰化／冷卻暗化不可點擊按鈕（0 OCR 跳過）
      - 'neutral'           : 其他中性色按鈕
    """
    if patch_bgr is None or patch_bgr.size == 0:
        return "gray_cooldown", {"green_ratio": 0.0, "blue_ratio": 0.0, "orange_ratio": 0.0, "gray_ratio": 1.0, "diamond_px": 0.0, "mean_v": 0.0, "mean_s": 0.0}

    ph, pw = patch_bgr.shape[:2]
    # 較大按鈕做 1/2 降採樣把耗時壓在 0.12 ms 內
    is_scaled = pw >= 96 and ph >= 40
    small = cv2.resize(patch_bgr, (max(4, pw // 2), max(4, ph // 2)), interpolation=cv2.INTER_NEAREST) if is_scaled else patch_bgr
    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
    sh, sw = hsv.shape[:2]
    n_pix = sh * sw
    inv_total = 1.0 / float(max(1, n_pix))

    # v6.59 Benchmark AZ1b：連續緩衝區＋cv2.sumElems(hsv)＋預乘倒數取代 cv2.mean（1,760.16->1,583.68ms 再快 1.11x、0 誤差）
    s_tot = cv2.sumElems(hsv)
    mean_s = s_tot[1] * inv_total
    mean_v = s_tot[2] * inv_total

    # v6.37 Benchmark AD2a：單一 mask 緩衝區供 5 次 cv2.inRange(..., dst=mask) 復用（959.76->832.91ms 快 1.15x、0/60 差異）
    mask = np.empty((sh, sw), dtype=np.uint8)
    cv2.inRange(hsv, _CBS_GREEN_LO, _CBS_GREEN_HI, dst=mask)
    green_ratio = float(cv2.countNonZero(mask)) * inv_total
    cv2.inRange(hsv, _CBS_BLUE_LO, _CBS_BLUE_HI, dst=mask)
    blue_ratio = float(cv2.countNonZero(mask)) * inv_total
    cv2.inRange(hsv, _CBS_ORANGE_LO, _CBS_ORANGE_HI, dst=mask)
    orange_ratio = float(cv2.countNonZero(mask)) * inv_total
    cv2.inRange(hsv, _CBS_NONGRAY_LO, _CBS_NONGRAY_HI, dst=mask)
    gray_ratio = float(n_pix - cv2.countNonZero(mask)) * inv_total

    # 亮青藍鑽石小圖示高光區 (H: 88..108, S >= 135, V >= 175)
    cv2.inRange(hsv, _CBS_DIA_LO, _CBS_DIA_HI, dst=mask)
    dia_cnt = cv2.countNonZero(mask)
    scale_area = 4.0 if is_scaled else 1.0
    dia_px_est = float(dia_cnt) * scale_area
    dia_ratio = float(dia_cnt) * inv_total

    metrics = {
        "green_ratio": round(green_ratio, 4),
        "blue_ratio": round(blue_ratio, 4),
        "orange_ratio": round(orange_ratio, 4),
        "gray_ratio": round(gray_ratio, 4),
        "diamond_px": round(dia_px_est, 1),
        "mean_v": round(mean_v, 1),
        "mean_s": round(mean_s, 1),
    }

    # 小顆藍鑽圖示落在綠／白／橘／暗按鈕上（排除整顆純藍功能鈕 blue_ratio >= 0.30）
    if blue_ratio < 0.28 and 18.0 <= dia_px_est <= 480.0 and dia_ratio < 0.18:
        return "diamond_icon_risk", metrics
    if gray_ratio >= 0.68 or (mean_s < 42.0 and mean_v < 165.0) or mean_v < 92.0:
        return "gray_cooldown", metrics
    if orange_ratio >= 0.28 and orange_ratio > green_ratio and orange_ratio > blue_ratio:
        return "orange_paid_risk", metrics
    if green_ratio >= 0.24 and green_ratio >= blue_ratio:
        return "green_claim", metrics
    if blue_ratio >= 0.24:
        return "blue_action", metrics
    return "neutral", metrics


# ==============================================================================
# 3. 步長感知雜湊（Fast dHash / Fast pHash）、Sobel 梯度、局部 SSIM、按需 ORB
# ==============================================================================

def _crop_sub(frame_bgr: np.ndarray, roi: Optional[Tuple[int, int, int, int]]) -> np.ndarray:
    if roi is None:
        return frame_bgr
    fh, fw = frame_bgr.shape[:2]
    rx, ry, rw, rh = roi
    x0 = max(0, min(fw - 2, int(rx)))
    y0 = max(0, min(fh - 2, int(ry)))
    x1 = max(x0 + 2, min(fw, int(rx + rw)))
    y1 = max(y0 + 2, min(fh, int(ry + rh)))
    return frame_bgr[y0:y1, x0:x1]


_DHASH_POW2 = np.uint64(1) << np.arange(63, -1, -1, dtype=np.uint64)


def fast_dhash(
    frame_bgr: np.ndarray,
    roi: Optional[Tuple[int, int, int, int]] = (20, 120, 680, 1080),
) -> str:
    """步長預降採樣 64-bit dHash（v6.43 Benchmark AJ1b：連續記憶體＋uint64 權重遮罩求和取代 64 次迴圈，快 1.07x、0-bit 誤差）。"""
    if frame_bgr is None or frame_bgr.size == 0:
        return ""
    sub = _crop_sub(frame_bgr, roi)
    h, w = sub.shape[:2]
    step = 8 if (h >= 128 and w >= 128) else (4 if (h >= 48 and w >= 48) else 1)
    sampled = np.ascontiguousarray(sub[::step, ::step])
    gray = cv2.cvtColor(sampled, cv2.COLOR_BGR2GRAY) if sampled.ndim == 3 else sampled
    small = cv2.resize(gray, (9, 8), interpolation=cv2.INTER_AREA)
    # v6.62 Benchmark BC3a：無分支 u8.dot(_DHASH_POW2) 取代布林花式索引拷貝（1,377.00->1,018.49ms 快 1.35x、0-bit 誤差）
    bits = int((small[:, 1:] > small[:, :-1]).ravel().view(np.uint8).dot(_DHASH_POW2))
    return f"{bits:016x}"


_PHASH_TLS = threading.local()


def fast_phash(
    frame_bgr: np.ndarray,
    roi: Optional[Tuple[int, int, int, int]] = (20, 120, 680, 1080),
) -> str:
    """步長預降採樣 64-bit DCT 感知雜湊（v6.55 Benchmark AV4a：O(N) np.partition(31) 取代 np.median＋預配置 32x32 dst=，再快 1.39x、0-bit 誤差）。"""
    if frame_bgr is None or frame_bgr.size == 0:
        return ""
    sub = _crop_sub(frame_bgr, roi)
    h, w = sub.shape[:2]
    step = 8 if (h >= 256 and w >= 256) else (4 if (h >= 128 and w >= 128) else 1)
    sampled = np.ascontiguousarray(sub[::step, ::step])
    bufs = getattr(_PHASH_TLS, "bufs", None)
    if bufs is None:
        bufs = (
            np.empty((32, 32), dtype=np.uint8),
            np.empty((32, 32), dtype=np.float32),
            np.empty((32, 32), dtype=np.float32),
        )
        _PHASH_TLS.bufs = bufs
    small_u8, small_f32, dct_buf = bufs
    if sampled.ndim == 3:
        # v6.61 Benchmark BB2a：預配置 TLS gray_buf 供 cvtColor(..., dst=) 原地寫入（2,545.86->2,364.07ms 再快 1.08x、0-bit 誤差）
        sh_g, sw_g = sampled.shape[:2]
        gray_buf = getattr(_PHASH_TLS, "gray_buf", None)
        if gray_buf is None or gray_buf.shape != (sh_g, sw_g):
            gray_buf = np.empty((sh_g, sw_g), dtype=np.uint8)
            _PHASH_TLS.gray_buf = gray_buf
        cv2.cvtColor(sampled, cv2.COLOR_BGR2GRAY, dst=gray_buf)
        gray = gray_buf
    else:
        gray = sampled
    cv2.resize(gray, (32, 32), dst=small_u8, interpolation=cv2.INTER_AREA)
    np.copyto(small_f32, small_u8)
    cv2.dct(small_f32, dst=dct_buf)
    low = dct_buf[:8, :8].reshape(-1)
    med = float(np.partition(low[1:], 31)[31])
    # v6.62 Benchmark BC3a：無分支 u8.dot(_DHASH_POW2) 取代布林花式索引（快 1.35x、0-bit 誤差）
    bits = int((low > med).view(np.uint8).dot(_DHASH_POW2))
    return f"{bits:016x}"


def hash_hamming(h1: str, h2: str) -> int:
    """計算兩個 64-bit 16 進位雜湊字串之漢明距離。"""
    if not h1 or not h2 or len(h1) != len(h2):
        return 64
    try:
        return (int(h1, 16) ^ int(h2, 16)).bit_count()
    except ValueError:
        return 64


def sobel_gradient_match(
    frame_bgr: np.ndarray,
    tpl_bgr: np.ndarray,
    roi: Optional[Tuple[int, int, int, int]] = None,
) -> Tuple[float, Tuple[int, int]]:
    """1/2 降採樣 Sobel 梯度幅值輪廓比對（~0.35 ms，對季節換色與亮度偏移高度穩健）。"""
    if frame_bgr is None or tpl_bgr is None or frame_bgr.size == 0 or tpl_bgr.size == 0:
        return 0.0, (0, 0)
    sub = _crop_sub(frame_bgr, roi)
    ox, oy = (roi[0], roi[1]) if roi is not None else (0, 0)
    sh, sw = sub.shape[:2]
    th, tw = tpl_bgr.shape[:2]
    if sh < th or sw < tw or th < 12 or tw < 12:
        return 0.0, (0, 0)

    # v6.47 Benchmark AN1b + v6.55 Benchmark AV1a：先轉灰階再降採樣＋TLS 64-bit 模板梯度快取＋原地 magnitude（再快 1.05x、0 座標誤差）
    sub_g = cv2.resize(cv2.cvtColor(sub, cv2.COLOR_BGR2GRAY), (sw // 2, sh // 2), interpolation=cv2.INTER_AREA)
    if sub_g.shape[0] < (th // 2) or sub_g.shape[1] < (tw // 2):
        return 0.0, (0, 0)

    tpl_cache: Dict[Tuple[int, int, int], np.ndarray] = getattr(_PHASH_TLS, "sobel_tpl_cache", None)
    if tpl_cache is None:
        tpl_cache = {}
        _PHASH_TLS.sobel_tpl_cache = tpl_cache
    c_tpl = np.ascontiguousarray(tpl_bgr)
    mv_tpl = memoryview(c_tpl).cast("B")
    mid_tpl = len(mv_tpl) >> 1
    tk = (
        th,
        tw,
        ((zlib.crc32(mv_tpl[:mid_tpl]) & 0xFFFFFFFF) << 32) | (zlib.crc32(mv_tpl[mid_tpl:]) & 0xFFFFFFFF),
    )
    t_mag = tpl_cache.get(tk)
    if t_mag is None:
        tpl_g = cv2.resize(cv2.cvtColor(tpl_bgr, cv2.COLOR_BGR2GRAY), (tw // 2, th // 2), interpolation=cv2.INTER_AREA)
        tgx = cv2.Sobel(tpl_g, cv2.CV_32F, 1, 0, ksize=3)
        tgy = cv2.Sobel(tpl_g, cv2.CV_32F, 0, 1, ksize=3)
        cv2.magnitude(tgx, tgy, tgx)
        t_mag = tgx
        if len(tpl_cache) >= 64:
            tpl_cache.clear()
        tpl_cache[tk] = t_mag

    sgx = cv2.Sobel(sub_g, cv2.CV_32F, 1, 0, ksize=3)
    sgy = cv2.Sobel(sub_g, cv2.CV_32F, 0, 1, ksize=3)
    cv2.magnitude(sgx, sgy, sgx)
    res = cv2.matchTemplate(sgx, t_mag, cv2.TM_CCOEFF_NORMED)
    if not cv2.checkRange(res, quiet=True)[0]:
        cv2.patchNaNs(res, 0.0)
        mn_v, mv, _, ml = cv2.minMaxLoc(res)
        if not (np.isfinite(mn_v) and np.isfinite(mv)):
            res = np.nan_to_num(res, nan=0.0, posinf=0.0, neginf=0.0)
            _, mv, _, ml = cv2.minMaxLoc(res)
    else:
        _, mv, _, ml = cv2.minMaxLoc(res)
    cx = ox + int(ml[0]) * 2 + tw // 2
    cy = oy + int(ml[1]) * 2 + th // 2
    return float(mv), (cx, cy)


_SSIM_K1D = cv2.getGaussianKernel(7, 1.5, cv2.CV_32F)


def local_ssim(patch_a: np.ndarray, patch_b: np.ndarray) -> float:
    """輕量級局部結構相似度（v6.54 Benchmark AU1a：NumPy 原地 out= 重用緩衝＋float32 常數免升階，2,467.55->973.93ms 再快 2.53x、0.0 誤差）。"""
    if patch_a is None or patch_b is None or patch_a.size == 0 or patch_b.size == 0:
        return 0.0
    if patch_a.shape[:2] != patch_b.shape[:2]:
        patch_b = cv2.resize(patch_b, (patch_a.shape[1], patch_a.shape[0]), interpolation=cv2.INTER_AREA)
    ga = (cv2.cvtColor(patch_a, cv2.COLOR_BGR2GRAY) if patch_a.ndim == 3 else patch_a).astype(np.float32)
    gb = (cv2.cvtColor(patch_b, cv2.COLOR_BGR2GRAY) if patch_b.ndim == 3 else patch_b).astype(np.float32)
    c1 = np.float32((0.01 * 255.0) ** 2)
    c2 = np.float32((0.03 * 255.0) ** 2)
    two = np.float32(2.0)
    eps = np.float32(1e-6)
    mu1 = cv2.sepFilter2D(ga, -1, _SSIM_K1D, _SSIM_K1D)
    mu2 = cv2.sepFilter2D(gb, -1, _SSIM_K1D, _SSIM_K1D)
    tmp = np.empty_like(ga)

    np.multiply(ga, ga, out=tmp)
    sig1_sq = cv2.sepFilter2D(tmp, -1, _SSIM_K1D, _SSIM_K1D)
    np.multiply(gb, gb, out=tmp)
    sig2_sq = cv2.sepFilter2D(tmp, -1, _SSIM_K1D, _SSIM_K1D)
    np.multiply(ga, gb, out=tmp)
    sig12 = cv2.sepFilter2D(tmp, -1, _SSIM_K1D, _SSIM_K1D)

    np.multiply(mu1, mu2, out=tmp)
    np.subtract(sig12, tmp, out=sig12)
    np.multiply(mu1, mu1, out=ga)
    np.subtract(sig1_sq, ga, out=sig1_sq)
    np.multiply(mu2, mu2, out=gb)
    np.subtract(sig2_sq, gb, out=sig2_sq)

    np.multiply(tmp, two, out=tmp)
    np.add(tmp, c1, out=tmp)
    np.multiply(sig12, two, out=sig12)
    np.add(sig12, c2, out=sig12)
    np.multiply(tmp, sig12, out=tmp)

    np.add(ga, gb, out=ga)
    np.add(ga, c1, out=ga)
    np.add(sig1_sq, sig2_sq, out=sig1_sq)
    np.add(sig1_sq, c2, out=sig1_sq)
    np.multiply(ga, sig1_sq, out=ga)
    np.add(ga, eps, out=ga)

    np.divide(tmp, ga, out=tmp)
    return float(cv2.mean(tmp)[0])


_ORB_TLS = threading.local()


def orb_match_count(
    frame_bgr: np.ndarray,
    tpl_bgr: np.ndarray,
    roi: Optional[Tuple[int, int, int, int]] = None,
    nfeatures: int = 300,
) -> Tuple[int, Optional[Tuple[int, int]]]:
    """按需 ORB 特徵點比對（v6.47 Benchmark AN2a：執行緒複用 ORB/BFMatcher ＋模板描述子 64-bit 指紋快取，快 1.09x、0 誤差）。"""
    if frame_bgr is None or tpl_bgr is None or frame_bgr.size == 0 or tpl_bgr.size == 0:
        return 0, None
    sub = _crop_sub(frame_bgr, roi)
    ox, oy = (roi[0], roi[1]) if roi is not None else (0, 0)
    orb_cache = getattr(_ORB_TLS, "orb_cache", None)
    if orb_cache is None:
        orb_cache = {}
        _ORB_TLS.orb_cache = orb_cache
    tpl_cache = getattr(_ORB_TLS, "tpl_cache", None)
    if tpl_cache is None:
        tpl_cache = {}
        _ORB_TLS.tpl_cache = tpl_cache
    nf = int(nfeatures)
    pair = orb_cache.get(nf)
    if pair is None:
        if len(orb_cache) >= 8:
            orb_cache.clear()
        pair = (cv2.ORB_create(nfeatures=nf, fastThreshold=12), cv2.BFMatcher(cv2.NORM_HAMMING))
        orb_cache[nf] = pair
    orb, bf = pair
    mv = memoryview(np.ascontiguousarray(tpl_bgr))
    tkey = (tpl_bgr.shape[0], tpl_bgr.shape[1], nf, (zlib.crc32(mv) << 32) | zlib.adler32(mv))
    cached = tpl_cache.get(tkey)
    if cached is None:
        kp1, des1 = orb.detectAndCompute(cv2.cvtColor(tpl_bgr, cv2.COLOR_BGR2GRAY), None)
        cached = (len(kp1) if kp1 is not None else 0, des1)
        if len(tpl_cache) >= 32:
            tpl_cache.clear()
        tpl_cache[tkey] = cached
    kp1_n, des1 = cached
    kp2, des2 = orb.detectAndCompute(cv2.cvtColor(sub, cv2.COLOR_BGR2GRAY), None)
    if des1 is None or des2 is None or kp1_n < 4 or len(kp2) < 4:
        return 0, None
    raw_matches = bf.knnMatch(des1, des2, k=2)
    good_pts: List[Tuple[float, float]] = []
    for pair_m in raw_matches:
        if len(pair_m) == 2 and pair_m[0].distance < 0.75 * pair_m[1].distance:
            pt = kp2[pair_m[0].trainIdx].pt
            good_pts.append((float(pt[0]), float(pt[1])))
    if not good_pts:
        return 0, None
    cx = ox + int(round(float(np.median([p[0] for p in good_pts]))))
    cy = oy + int(round(float(np.median([p[1] for p in good_pts]))))
    return len(good_pts), (cx, cy)


# ==============================================================================
# 4. HUD 數值極速連通元件（CCA）＋ 字形餘弦矩陣辨識器（~0.5 ms）
# ==============================================================================

class HudDigitRecognizer:
    """專供固定字體白字 HUD（體力、倒數、隊列比例）使用之毫秒級字形辨識器。

    安全規範：
    - 嚴格雙門檻（最低餘弦相似度 >= 0.87 且 Top1-Top2 邊際 >= 0.05 且符合目標正則），任一不符立即回傳 None 退回 PaddleOCR！
    - 嚴禁使用於鑽石水位讀取或任何黑名單關鍵字檢查。
    """

    _PATTERNS: Dict[str, re.Pattern[str]] = {
        "integer": re.compile(r"^\d{1,4}$"),
        "timer": re.compile(r"^\d{1,2}:\d{2}(?::\d{2})?$"),
        "ratio": re.compile(r"^\d{1,3}/\d{1,3}$"),
    }

    def __init__(self, glyph_json_path: Optional[Path] = None) -> None:
        self.path = glyph_json_path or (PROJECT_ROOT / "templates" / "hud_glyphs.json")
        self.keys: List[str] = []
        self.matrix: Optional[np.ndarray] = None
        self._matrix_T: Optional[np.ndarray] = None
        self.glyph_size: Tuple[int, int] = (10, 16)
        self.load()

    def load(self) -> bool:
        if not self.path.exists():
            return False
        try:
            raw = json.loads(self.path.read_text(encoding="utf-8"))
            glyphs = raw.get("glyphs") or {}
            if len(glyphs) < 10:
                return False
            sz = raw.get("size") or [10, 16]
            self.glyph_size = (int(sz[0]), int(sz[1]))
            self.keys = sorted(glyphs.keys())
            self.matrix = np.array([glyphs[k] for k in self.keys], dtype=np.float32)
            self._matrix_T = np.ascontiguousarray(self.matrix.T)
            return True
        except Exception:
            self.keys = []
            self.matrix = None
            self._matrix_T = None
            return False

    @property
    def ready(self) -> bool:
        return self.matrix is not None and len(self.keys) >= 10

    _HUD_WHITE_LO = np.array([0, 0, 205], dtype=np.uint8)
    _HUD_WHITE_HI = np.array([180, 72, 255], dtype=np.uint8)
    _HUD_TLS = threading.local()

    def _extract_char_boxes(self, crop_bgr: np.ndarray) -> Tuple[np.ndarray, List[Tuple[int, int, int, int]]]:
        hsv = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2HSV)
        # v6.23 Benchmark P2a：OpenCV C++ SIMD cv2.inRange 直接輸出 0/255 二值圖（提速 1.51x、0/40 差異）
        bw = cv2.inRange(hsv, self._HUD_WHITE_LO, self._HUD_WHITE_HI)
        # v6.41 Benchmark AH1c：OpenCV 4.10 YACCLAB CCL_BBDT + CV_16U 取代預設 CV_32S（854.18->604.01ms 快 1.41x、0/60 差異）
        num, _, stats, _ = cv2.connectedComponentsWithStatsWithAlgorithm(bw, 8, cv2.CV_16U, cv2.CCL_BBDT)
        ch_h = bw.shape[0]
        # v6.65 Benchmark BF2a：stats[1:num].tolist() 單次 C 層轉原生 Python int 取代逐筆標量拆箱（3,773.37->3,495.84ms 快 1.08x、0/40 差異）
        max_h = ch_h - 1
        max_w = ch_h * 2
        raw: List[Tuple[int, int, int, int, int]] = [
            (x, y, w, h, area)
            for x, y, w, h, area in stats[1:num].tolist()
            if area >= 3 and w >= 2 and h >= 2 and h <= max_h and w <= max_w
        ]
        raw.sort(key=lambda b: b[0])

        # 合併垂直對齊的冒號兩點 ':'
        merged: List[Tuple[int, int, int, int, int]] = []
        for x, y, w, h, area in raw:
            if merged:
                px, py, pw, ph, pa = merged[-1]
                if abs((px + pw * 0.5) - (x + w * 0.5)) <= 3.5 and max(w, pw) <= 8 and max(h, ph) <= 8:
                    nx0, ny0 = min(x, px), min(y, py)
                    nx1, ny1 = max(x + w, px + pw), max(y + h, py + ph)
                    merged[-1] = (nx0, ny0, nx1 - nx0, ny1 - ny0, area + pa)
                    continue
            merged.append((x, y, w, h, area))

        boxes: List[Tuple[int, int, int, int]] = []
        for x, y, w, h, area in merged:
            if (h >= 8 and area >= 8) or (4 <= h <= 14 and w <= 7 and area >= 6):
                boxes.append((x, y, w, h))

        # 過寬黏連字元依垂直投影谷底二分（v6.51 AR4b 驗證 NumPy sum(axis=0) 較 cv2.reduce 快 3.6x，保留）
        final_boxes: List[Tuple[int, int, int, int]] = []
        for x, y, w, h in boxes:
            if h >= 10 and w > h * 1.18 and w >= 15:
                sub_bw = bw[y : y + h, x : x + w]
                proj = sub_bw.sum(axis=0)
                ml, mr = max(3, int(w * 0.30)), min(w - 3, int(w * 0.70))
                if mr > ml:
                    sx = ml + int(np.argmin(proj[ml:mr]))
                    final_boxes.append((x, y, sx, h))
                    final_boxes.append((x + sx, y, w - sx, h))
                    continue
            final_boxes.append((x, y, w, h))
        return bw, final_boxes

    def _segment_chars_matrix(self, crop_bgr: np.ndarray) -> np.ndarray:
        """v6.51 Benchmark AR4a：TLS 預配置 resize/normalize dst= 並直寫連續 (N, gw*gh) 矩陣免 np.stack（237.87->221.09ms 快 1.08x、誤差 0.0）。"""
        bw, final_boxes = self._extract_char_boxes(crop_bgr)
        n = len(final_boxes)
        gw, gh = self.glyph_size
        if n == 0:
            return np.empty((0, gw * gh), dtype=np.float32)

        buf = getattr(self._HUD_TLS, "glyph_buf", None)
        if buf is None or buf[0].shape != (gh, gw):
            buf = (np.empty((gh, gw), dtype=np.uint8), np.empty((gh, gw), dtype=np.float32))
            self._HUD_TLS.glyph_buf = buf
        rbuf, nbuf = buf
        mat = np.empty((n, gw * gh), dtype=np.float32)
        cnt = 0
        for x, y, w, h in final_boxes:
            cv2.resize(bw[y : y + h, x : x + w], (gw, gh), dst=rbuf, interpolation=cv2.INTER_AREA)
            # v6.57 Benchmark AX1a：OpenCV 4.10 原生短路 cv2.hasNonZero 取代 countNonZero > 0（312.24->243.93ms 快 1.28x、0 誤差）
            if cv2.hasNonZero(rbuf):
                cv2.normalize(rbuf, nbuf, 1.0, 0.0, cv2.NORM_L2, dtype=cv2.CV_32F)
                mat[cnt] = nbuf.reshape(-1)
                cnt += 1
        return mat[:cnt]

    def _segment_chars(self, crop_bgr: np.ndarray) -> List[np.ndarray]:
        mat = self._segment_chars_matrix(crop_bgr)
        return [mat[i] for i in range(mat.shape[0])]

    def recognize(
        self,
        crop_bgr: np.ndarray,
        kind: str = "integer",
        min_sim: float = 0.87,
        min_margin: float = 0.05,
    ) -> Tuple[Optional[str], float, float]:
        """辨識單行 HUD 數值；成功回傳 (字串, 最低相似度, 耗時ms)，低信心回傳 (None, 最低相似度, 耗時ms)。"""
        t0 = time.perf_counter()
        if not self.ready or crop_bgr is None or crop_bgr.size == 0:
            return None, 0.0, (time.perf_counter() - t0) * 1000.0
        assert self.matrix is not None

        mat_in = self._segment_chars_matrix(crop_bgr)
        if mat_in.shape[0] == 0:
            return None, 0.0, (time.perf_counter() - t0) * 1000.0

        # v6.46 Benchmark AM3b + v6.51 AR4a：直接矩陣相乘 _matrix_T ＋單趟 tolist() 找 Top-1/Top-2
        mat_t = self._matrix_T if self._matrix_T is not None else self.matrix.T
        sims = mat_in @ mat_t
        worst_sim = 2.0
        worst_margin = 2.0
        keys = self.keys
        chars: List[str] = []
        for row in sims.tolist():
            b1 = -2.0
            b2 = -2.0
            bi = 0
            for j, v in enumerate(row):
                if v > b1:
                    b2 = b1
                    b1 = v
                    bi = j
                elif v > b2:
                    b2 = v
            if b1 < worst_sim:
                worst_sim = b1
            m = b1 - b2
            if m < worst_margin:
                worst_margin = m
            chars.append(keys[bi])
        cand = "".join(chars)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0

        pat = self._PATTERNS.get(kind)
        if worst_sim >= min_sim and worst_margin >= min_margin and (pat is None or pat.match(cand)):
            return cand, worst_sim, elapsed_ms
        return None, worst_sim, elapsed_ms


def fast_color_excess_ratio(
    patch_bgr: np.ndarray,
    primary_ch: int,
    ref_ch: int,
    diff_gt: int,
    val_gt: int,
) -> float:
    """v6.25/v6.26 Benchmark R3a+S3：OpenCV C++ uint8 飽和減法＋THRESH_BINARY 計算按鈕主色佔比（數學誤差 0.00）。

    精確等價於 `float(((patch[:,:,primary_ch].astype(int16) - patch[:,:,ref_ch].astype(int16) > diff_gt) & (patch[:,:,primary_ch] > val_gt)).mean())`
    （要求 diff_gt >= 0，因 uint8 飽和減法將負差截斷為 0，且 THRESH_BINARY 採嚴格大於 >，結果與 int16 位元級完全一致）。
    """
    if patch_bgr is None or patch_bgr.size == 0:
        return 0.0
    # v6.31 Benchmark X3：cv2.extractChannel 僅抽取目標 2 通道取代 cv2.split 全拆 3 通道（249.84->123.18ms 快 2.03x、誤差 0.0）
    # v6.44 Benchmark AK1a：subtract / 2x threshold / bitwise_and 全改原地 dst=r / dst=p 免 4 次堆積配置（769.06->685.12ms 再快 1.12x、誤差 0.0）
    p = cv2.extractChannel(patch_bgr, int(primary_ch))
    r = cv2.extractChannel(patch_bgr, int(ref_ch))
    cv2.subtract(p, r, dst=r)
    cv2.threshold(r, int(diff_gt), 255, cv2.THRESH_BINARY, dst=r)
    cv2.threshold(p, int(val_gt), 255, cv2.THRESH_BINARY, dst=p)
    cv2.bitwise_and(r, p, dst=r)
    return cv2.countNonZero(r) / float(p.size)


def fast_green_dual_excess_ratio(
    patch_bgr: np.ndarray,
    diff_r_gt: int = 35,
    diff_b_gt: int = 25,
    val_g_gt: int = 130,
) -> float:
    """v6.52 Benchmark AS3a：3 次 cv2.extractChannel ＋ 原地 uint8 飽和減法與門檻（1,550.54->454.85ms 快 3.41x，擊敗 cv2.split 2.90x，誤差 0.00）。

    精確等價於 `float(((g - r > diff_r_gt) & (g - b > diff_b_gt) & (g > val_g_gt)).mean())`（int16 精確語意）。
    """
    if patch_bgr is None or patch_bgr.size == 0:
        return 0.0
    b = cv2.extractChannel(patch_bgr, 0)
    g = cv2.extractChannel(patch_bgr, 1)
    r = cv2.extractChannel(patch_bgr, 2)
    cv2.subtract(g, r, dst=r)
    cv2.threshold(r, int(diff_r_gt), 255, cv2.THRESH_BINARY, dst=r)
    cv2.subtract(g, b, dst=b)
    cv2.threshold(b, int(diff_b_gt), 255, cv2.THRESH_BINARY, dst=b)
    cv2.bitwise_and(r, b, dst=r)
    cv2.threshold(g, int(val_g_gt), 255, cv2.THRESH_BINARY, dst=g)
    cv2.bitwise_and(r, g, dst=r)
    return float(cv2.countNonZero(r)) / float(r.size)


def fast_gray_mean(patch_bgr: np.ndarray) -> float:
    """v6.68 Benchmark BI3b：直接 3 通道 cv2.sumElems＋BT.601 線性加權取代 BGR2GRAY 配置與均值（737.64->294.12ms 快 2.51x，與 uint8 捨入差 <=0.34）。"""
    if patch_bgr is None or patch_bgr.size == 0:
        return 0.0
    if patch_bgr.ndim == 2:
        return float(cv2.sumElems(patch_bgr)[0]) / float(patch_bgr.size)
    s = cv2.sumElems(patch_bgr)
    return (0.114013671875 * s[0] + 0.58697509765625 * s[1] + 0.29901123046875 * s[2]) / float(
        patch_bgr.shape[0] * patch_bgr.shape[1]
    )


def fast_gray_std(patch_bgr: np.ndarray) -> float:
    """v6.26 Benchmark S2a：OpenCV C++ AVX2 cv2.meanStdDev 計算灰階標準差（快 19.07x、誤差 1.14e-13）。"""
    if patch_bgr is None or patch_bgr.size == 0:
        return 0.0
    gray = cv2.cvtColor(patch_bgr, cv2.COLOR_BGR2GRAY) if patch_bgr.ndim == 3 else patch_bgr
    _, sd = cv2.meanStdDev(gray)
    return float(sd[0, 0])


def fast_hsv_v_mean(patch_bgr: np.ndarray) -> float:
    """v6.53 Benchmark AT5b：免 BGR2HSV，直接以 OpenCV 原地 max(B,G,R)+cv2.mean 計算 HSV 明度 V 均值（888.94->365.60ms 快 2.43x、誤差 2.84e-14）。"""
    if patch_bgr is None or patch_bgr.size == 0:
        return 0.0
    if patch_bgr.ndim == 2:
        return float(cv2.mean(patch_bgr)[0])
    b = cv2.extractChannel(patch_bgr, 0)
    g = cv2.extractChannel(patch_bgr, 1)
    cv2.max(b, g, dst=b)
    cv2.extractChannel(patch_bgr, 2, dst=g)
    cv2.max(b, g, dst=b)
    return float(cv2.mean(b)[0])
